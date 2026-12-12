# CampusPulse Technical Viva Questions & Answers (32 Q&As)

### 1. Why did you choose a serverless architecture for CampusPulse instead of EC2 or ECS?
A college feedback system has spiky traffic (high during end-semester evaluations, near-zero during breaks). Serverless AWS Lambda, API Gateway, and DynamoDB on-demand scale automatically with zero idle server cost, eliminate OS patching, and fit well within AWS Free Tier limits.

### 2. Why did you separate the backend into five distinct Lambda functions instead of one monolithic Lambda?
Each endpoint (`CreateFeedback`, `GetFeedback`, `UpdateFeedback`, `DeleteFeedback`, `GetAnalytics`) has its own least-privilege IAM policy, independent CloudWatch Error Alarm, and independent CodeDeploy Canary deployment lifecycle. For example, `CreateFeedback` only has `dynamodb:PutItem` permission and cannot read, update, or delete records.

### 3. How does `CreateFeedback` protect student privacy?
Students do not need to register or log in. If they optionally provide a roll number (`studentId`), `backend/shared/sanitize.js` hashes it irreversibly with SHA-256 (`anon_<16-hex>`) before storing it in DynamoDB, and `POST /feedback` never returns `studentId` or logs comment text (`backend/shared/logger.js` redacts `comments`, `studentId`, `token`, and `password`).

### 4. Why do you use Zod in the Lambda backend if React already validates the form?
Frontend validation improves UX, but anyone can call `POST /feedback` directly with `curl` or Postman. Zod validates and coerces every request server-side (`createFeedbackSchema`, `updateFeedbackSchema`, `listFeedbackQuerySchema`) and returns structured HTTP 400 error details.

### 5. Explain your DynamoDB table design and why you added three GSIs.
`feedbackId` (UUID) is the Partition Key for O(1) `GetItem`, `UpdateItem`, and `DeleteItem`. Because DynamoDB does not allow efficient ordered queries across all items without a Partition Key, we created three GSIs:
- `EntityCreatedAtIndex` (`entityType` HASH, `createdAt` RANGE) for newest-first pagination and analytics queries without full-table `Scan`.
- `SubjectCreatedAtIndex` (`subject` HASH, `createdAt` RANGE) for subject-filtered queries.
- `FacultyCreatedAtIndex` (`faculty` HASH, `createdAt` RANGE) for faculty-filtered queries.

### 6. Why should you avoid DynamoDB `Scan` in production?
`Scan` reads every item in the table, consuming high read capacity units (RCUs) and degrading latency linearly as data grows. `Query` jumps directly to the matching partition key and reads items in `createdAt` descending order (`ScanIndexForward: false`).

### 7. How is pagination implemented in `GET /feedback`?
`GetFeedback` passes DynamoDB's `LastEvaluatedKey` encoded as a URL-safe Base64 (`base64url`) `nextToken` query parameter, which is decoded and passed back as `ExclusiveStartKey` on the next page request.

### 8. How do you prevent race conditions or phantom updates/deletes in DynamoDB?
`CreateFeedback` uses `ConditionExpression: "attribute_not_exists(feedbackId)"`. `UpdateFeedback` and `DeleteFeedback` use `ConditionExpression: "attribute_exists(feedbackId)"`, which throws `ConditionalCheckFailedException` if the record does not exist—mapped cleanly to HTTP 404 by `handleHandlerError`.

### 9. Why do you verify Cognito Admin membership inside Lambda when API Gateway already has a Cognito Authorizer?
Defense in depth. API Gateway's `CognitoAuthorizer` checks that the JWT is valid and issued by our User Pool, but it does not automatically block a non-Admin Cognito user from calling admin routes. `authorizeAdmin(event)` in `backend/shared/auth.js` inspects `cognito:groups` (and falls back to `aws-jwt-verify` when needed) and returns HTTP `403 Forbidden` if `"Admin"` is missing.

### 10. How does the first administrator get created without hardcoding passwords?
`CampusPulseUserPool` sets `AllowAdminCreateUserOnly: true`. The operator runs `./scripts/create-admin.ps1`, which invokes `aws cognito-idp admin-create-user` and `admin-add-user-to-group --group-name Admin`. Cognito emails a temporary password, and `/admin/login` handles `CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED` on first sign-in.

### 11. What is the difference between an ID Token and an Access Token in Cognito?
The ID Token contains user identity claims like `email` and `cognito:groups`, which API Gateway's Cognito Authorizer passes to Lambda in `event.requestContext.authorizer.claims`. That is why Axios attaches the Cognito `idToken` in `Authorization: Bearer <idToken>`.

### 12. What is AWS SAM and how does it relate to CloudFormation?
AWS SAM (Serverless Application Model) is an open-source framework whose `Transform: AWS::Serverless-2016-10-31` expands concise definitions (`AWS::Serverless::Function`, `AWS::Serverless::Api`) into standard CloudFormation resources (`AWS::Lambda::Function`, `AWS::Lambda::Alias`, `AWS::CodeDeploy::DeploymentGroup`, `AWS::ApiGateway::RestApi`) during deployment.

### 13. Explain `Canary10Percent5Minutes` in detail.
When a new Lambda version (e.g., Version 2) is published, SAM's `AutoPublishAlias: live` + `DeploymentPreference: Canary10Percent5Minutes` instructs CodeDeploy to shift **10%** of `live` alias traffic to Version 2 while **90%** stays on Version 1 for **5 minutes**. If all linked CloudWatch alarms stay in `OK` state, CodeDeploy shifts 100% to Version 2. If any alarm triggers `ALARM`, CodeDeploy immediately shifts 100% back to Version 1.

### 14. Why are Lambda Versions immutable, and why do we need an Alias (`live`)?
A Lambda Version is an immutable snapshot of code + configuration. An Alias (`live`) is a mutable pointer that supports weighted traffic splitting (`RoutingConfig.AdditionalVersionWeights`) between two versions. API Gateway invokes the `live` alias ARN so traffic shifting requires zero API Gateway changes.

### 15. How does CloudWatch trigger an automatic rollback during a Canary release?
Each Lambda function has an `AWS::CloudWatch::Alarm` monitoring `AWS/Lambda` `Errors` on the `:live` alias (`Threshold: 1`, `Period: 60`, `EvaluationPeriods: 1`). This alarm is listed under `DeploymentPreference.Alarms`. CodeDeploy polls the alarm state throughout the 5-minute Canary window and rolls back immediately if it enters `ALARM`.

### 16. How are Deployment Rollbacks notified to the team?
Each function's `DeploymentPreference.TriggerConfigurations` subscribes to `DeploymentFailure` and `DeploymentRollback` events targeting the `AlertsTopic` SNS ARN, and CloudWatch alarms also list `AlertsTopic` in `AlarmActions`.

### 17. Why do we use separate `dev` and `prod` stacks?
`dev` uses `AllAtOnce` deployment, 14-day log retention, and deletion protection disabled so developers can iterate rapidly and tear down safely. `prod` uses `Canary10Percent5Minutes`, DynamoDB Point-in-Time Recovery (PITR), deletion protection enabled, and 30-day log retention.

### 18. Why is the CI/CD pipeline defined in a separate `infrastructure/pipeline.yaml` template?
Separating the pipeline stack (`campuspulse-pipeline`) from application stacks (`campuspulse-dev`, `campuspulse-prod`) prevents the pipeline from destroying or recreating itself whenever application code changes.

### 19. How does CampusPulse authenticate CI/CD to AWS without storing long-lived AWS IAM access keys or GitHub PATs?
CampusPulse uses **GitHub Actions OIDC (`token.actions.githubusercontent.com`)** assuming `CampusPulse-GitHubActions-SourceRole` (scoped via `aud: sts.amazonaws.com` and `sub` to `Anurag18-kushwah/CampusPulse`), eliminating static IAM access keys. For AWS CodePipeline, `infrastructure/pipeline.yaml` uses versioned S3 (`source/CampusPulse.zip`) + EventBridge (`CampusPulse-S3Source-PipelineTrigger`) and also retains support for AWS CodeConnections OAuth.

### 20. How do GitHub Actions and AWS CodePipeline divide CI/CD work in this account?
GitHub Actions (`.github/workflows/deploy-source.yml`) runs ESLint, 25 Vitest unit/integration tests, secret scanning, `npm audit`, `sam validate --lint`, `sam build`, DEV SAM deployment (triggering native CodeDeploy `Canary10Percent5Minutes`), Amplify Hosting publish, and live API/UI integration checks. AWS CodePipeline (`CampusPulse-CICD-Pipeline`) triggers Stage 1 (`S3Source`) via EventBridge; Stage 2 (`BuildAndTest`) is defined in `buildspec.yml` and awaits an AWS CodeBuild concurrency quota increase (`L-9D07B6EF` is currently `0.0`).

### 21. Why did you add a `ManualApproval` stage before `DeployProd`?
Continuous delivery to production benefits from a human gate after verifying `dev` integration tests, ensuring team sign-off before initiating a production Canary rollout and notifying reviewers via SNS.

### 22. How does CloudFront access the private S3 frontend bucket securely?
The S3 bucket blocks all public access (`BlockPublicAcls`, `BlockPublicPolicy`, etc.). CloudFront uses an **Origin Access Control (OAC)** (`SigningProtocol: sigv4`), and the S3 bucket policy allows `s3:GetObject` only from `Service: cloudfront.amazonaws.com` conditioned on `AWS:SourceArn` matching our CloudFront Distribution ARN.

### 23. How do React Router client-side routes (like `/admin/dashboard`) work on S3 + CloudFront without returning 404?
`FrontendDistribution` configures `CustomErrorResponses` mapping HTTP `403` and `404` from S3 to HTTP `200` serving `/index.html`, allowing React Router to handle the route client-side.

### 24. Why do we invalidate CloudFront after deploying the frontend, and why do we set different `Cache-Control` headers for `index.html` vs JS/CSS assets?
Vite hashes JS/CSS filenames (`index-BQqUarwW.js`), so they can be cached long-term (`max-age=31536000,immutable`). `index.html` references those hashed filenames, so it uses `no-cache,no-store,must-revalidate` plus a CloudFront `/*` invalidation so users immediately see new releases.

### 25. Why did you set `LogRetentionDays` on every Lambda LogGroup?
By default, Lambda creates CloudWatch Log Groups with "Never expire" retention, which accumulates storage charges indefinitely. Explicitly defining `AWS::Logs::LogGroup` with `RetentionInDays` (14 in dev, 30 in prod) enforces automatic cleanup.

### 26. How does `buildspec-deploy-frontend.yml` avoid hardcoding API URLs or Cognito IDs?
It queries `aws cloudformation describe-stacks` for the target stack (`campuspulse-dev` or `campuspulse-prod`), reads `ApiUrl`, `UserPoolId`, `UserPoolClientId`, `FrontendBucketName`, and `CloudFrontDistributionId` from `Outputs`, writes `frontend/.env.production` dynamically at build time, builds React, syncs S3, and invalidates CloudFront.

### 27. What happens if someone sends HTML or `<script>` tags inside feedback comments?
`sanitizeText` in `backend/shared/sanitize.js` strips control characters and HTML tags (`<[^>]*>`) before Zod length checks and DynamoDB storage, and React automatically escapes rendered JSX text.

### 28. Why did you choose `Node.js 22.x` for AWS Lambda even though local development uses `Node.js 24.x`?
`nodejs22.x` is the current LTS Lambda runtime supported by AWS SAM and AWS Lambda. We avoided Node-24-only syntax/APIs and configured `"engines": { "node": ">=22.0.0" }` plus CodeBuild `nodejs: 22` so runtime behavior matches production.

### 29. How do you ensure the CloudFront + API integration avoids CORS errors?
`CampusPulseApi` configures `Cors` (`AllowOrigin`, `AllowHeaders`, `AllowMethods`) with `AddDefaultAuthorizerToCorsPreflight: false` (so `OPTIONS` preflight does not fail Cognito auth), and `backend/shared/response.js` returns matching CORS headers on every Lambda response.

### 30. What is the difference between CloudFormation `CREATE_UPDATE` (dev) and `CHANGE_SET_REPLACE` + `CHANGE_SET_EXECUTE` (prod)?
`CREATE_UPDATE` applies changes directly in dev, whereas `CHANGE_SET_REPLACE` + `CHANGE_SET_EXECUTE` generates an inspectable change set before modifying production resources and triggering CodeDeploy Canary shifts.

### 31. How did you minimize AWS costs in this project?
100% serverless (no EC2, no ECS, no NAT Gateways), DynamoDB `PAY_PER_REQUEST`, CloudFront `PriceClass_100`, 14/30-day CloudWatch log retention, 30-day S3 artifact expiration, and SNS alerts only on failures/approvals.

### 32. If an error occurs in production after a Canary deployment has already completed to 100%, how do you recover?
We can either point the Lambda `live` alias back to the previous published version (`aws lambda update-alias --function-name ... --name live --function-version <prev>`) for instant rollback in seconds, or revert the commit in GitHub and let CodePipeline redeploy the healthy version.
