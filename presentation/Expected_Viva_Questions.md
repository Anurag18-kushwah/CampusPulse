# CampusPulse — Expected Examiner Viva Questions & Answers (64 Questions)

Grouped across all 15 UC06 & AWS SAA-C03 evaluation topics. Every answer reflects **only** what is genuinely implemented and verified in CampusPulse.

---

## 1. Project Introduction & Problem Statement (Q1–Q4)

**Q1. What is CampusPulse and which UC06 problem does it solve?**  
- **Short Answer:** CampusPulse is a serverless student feedback and analytics platform on AWS built for UC06 (*Serverless REST API with Canary Releases*). It replaces manual spreadsheets with a fast feedback API and deploys updates safely via 10% canary releases.  
- **Deep Explanation:** It separates public student submission (`POST /feedback`) from protected admin operations (`GET/PUT/DELETE /feedback`, `GET /analytics`) and uses Lambda `:live` aliases + CodeDeploy `Canary10Percent5Minutes` so bad releases never hit 100% of users.  
- **CampusPulse Example:** `https://main.daho2asq5lw8c.amplifyapp.com/feedback` submits directly to `dlrsvully7` (`/dev`).  
- **Follow-up:** *Who are the two user roles?* Public Students (unauthenticated) and Cognito `Admin` users.

**Q2. Why shouldn't students be forced to register or log in before submitting feedback?**  
- **Short Answer:** Requiring student login lowers response rates and exposes identity. CampusPulse allows frictionless submission while still letting students optionally enter a roll number that gets SHA-256 hashed.  
- **Deep Explanation:** Public `POST /feedback` has `Authorizer: NONE` on API Gateway, protected by stage throttling (`25 RPS / 50 burst`) and strict Zod validation.  
- **CampusPulse Example:** `anonymizeStudentId()` in `backend/shared/sanitize.js` hashes `studentId` into `anon_<16-hex>` before DynamoDB storage.  
- **Follow-up:** *How do you prevent spam without login?* API Gateway throttling (`25 RPS`), strict payload schema limits, and `CampusPulse-Api4XX-dev` alarm.

**Q3. What are the core deliverables required for UC06?**  
- **Short Answer:** A CRUD API using API Gateway + Lambda + DynamoDB, an AWS SAM/CloudFormation template, Lambda versions and aliases, CodeDeploy canary deployment (`Canary10Percent5Minutes`), automated CodePipeline delivery, a Postman collection, and a README.  
- **Deep Explanation:** All five UC06 tasks map to `infrastructure/template-backend.yaml`, `infrastructure/pipeline.yaml`, `docs/CampusPulse.postman_collection.json`, and `README.md`.  
- **CampusPulse Example:** CodeDeploy `d-RO8JIFYBN` (`Succeeded`) and `d-T227E8XBN` (`ALARM_ACTIVE` rollback).  
- **Follow-up:** *Is everything in one environment?* `campuspulse-dev` is live; `campuspulse-prod` is parameterized in SAM/CI but intentionally not deployed to save cost.

**Q4. What are the main limitations of the current implementation?**  
- **Short Answer:** Production (`campuspulse-prod`) is held un-deployed, CloudFront/S3 frontend in `template.yaml` was replaced by Amplify Hosting due to account CloudFront restrictions, and CodeBuild was replaced by GitHub Actions due to an AWS account quota of `0`.  
- **Deep Explanation:** Being transparent about account constraints shows real engineering problem-solving while keeping every mandatory AWS service (CodePipeline, CloudFormation, CodeDeploy, Lambda, DynamoDB, API GW, CloudWatch) genuinely active.  
- **CampusPulse Example:** `CampusPulse-CICD-Pipeline` runs `Source` (S3) -> `DeployDev` (CloudFormation) without CodeBuild.  
- **Follow-up:** *How would you enable prod?* Run `.github/workflows/deploy-prod.yml` with `DEPLOY_PROD` confirmation and GitHub Environment approval.

---

## 2. Architecture & Request Flow (Q5–Q8)

**Q5. Walk through the request flow when a student submits feedback.**  
- **Short Answer:** Browser -> Amplify Hosting SPA -> `POST /feedback` on API Gateway (`dlrsvully7`) -> `CreateFeedbackFunction:live` -> Zod validation + HTML strip + SHA-256 hash -> DynamoDB `PutItem` -> HTTP `201`.  
- **Deep Explanation:** `CreateFeedback` generates a UUID v4 `feedbackId`, sets `entityType = "FEEDBACK"`, enforces `attribute_not_exists(feedbackId)`, logs a redacted summary to CloudWatch, and returns the record without `studentId`.  
- **CampusPulse Example:** `backend/functions/createFeedback/index.js`.  
- **Follow-up:** *What happens if `comments` contains `<script>` tags?* `sanitizeText()` strips `<[^>]*>` HTML tags before checking the 5–1000 character length.

**Q6. Walk through the request flow when an admin views analytics.**  
- **Short Answer:** Admin signs in via Cognito SRP -> gets JWT ID token -> calls `GET /analytics` with `Bearer <idToken>` -> API GW `CognitoAuthorizer` validates JWT -> `GetAnalyticsFunction:live` checks `Admin` group -> queries `EntityCreatedAtIndex` with `ProjectionExpression` -> returns aggregated JSON.  
- **Deep Explanation:** `GetAnalytics` paginates through all `FEEDBACK` items in `EntityCreatedAtIndex` projecting only 6 fields (`feedbackId, subject, faculty, rating, comments, createdAt`) and also attaches `runtimeInfo.functionVersion` so the UI displays the serving Lambda version.  
- **CampusPulse Example:** `AdminDashboardPage.jsx` displays `Lambda Version: 7 (dev)`.  
- **Follow-up:** *Why include `functionVersion` in analytics output?* It lets us visually prove which Lambda version is serving requests during canary traffic shifting.

**Q7. Why did you omit a custom VPC, subnets, and security groups?**  
- **Short Answer:** CampusPulse uses only managed HTTPS AWS services (DynamoDB, Cognito, API Gateway, CloudWatch, Amplify)—there is no RDS or private EC2 instance. Non-VPC Lambdas run inside AWS-managed multi-AZ microVMs and avoid a `~$32.85/month` NAT Gateway.  
- **Deep Explanation:** Putting Lambda in a private VPC without a NAT Gateway or VPC Interface Endpoints (`~$7.20/mo` per AZ each) blocks outbound calls to Cognito JWKS/DynamoDB. Since IAM + Cognito + TLS secure all access, omitting a custom VPC improves cold starts, cost, and simplicity.  
- **CampusPulse Example:** Documented in `docs/well-architected-mapping.md`.  
- **Follow-up:** *When would you add a VPC?* If we added Amazon RDS, ElastiCache, or an internal private microservice.

**Q8. How does CampusPulse map to the AWS Well-Architected Framework?**  
- **Short Answer:** Operational Excellence (IaC + OIDC CI/CD + canary), Security (least-privilege IAM + Cognito + KMS/TLS), Reliability (3-AZ DynamoDB + 5 isolated Lambdas + auto-rollback), Performance (3 GSIs + JWKS cache), Cost (`PAY_PER_REQUEST` + no NAT GW), and Sustainability (zero idle servers).  
- **Deep Explanation:** Every architectural choice balances reliability and Free Tier efficiency.  
- **CampusPulse Example:** `docs/well-architected-mapping.md` maps all 6 pillars explicitly.  
- **Follow-up:** *Which pillar drove splitting into 5 Lambdas?* Reliability (fault isolation) and Security (per-function least-privilege IAM).

---

## 3. AWS Services & Service Selection (Q9–Q12)

**Q9. Why did you choose DynamoDB instead of Amazon RDS (MySQL/PostgreSQL)?**  
- **Short Answer:** Student feedback traffic is spiky around semester-end and near-zero during breaks. DynamoDB `PAY_PER_REQUEST` scales automatically across 3 AZs and costs `$0` when idle, whereas RDS charges hourly for an always-on instance and requires a VPC/subnets.  
- **Deep Explanation:** Feedback records fit a simple document/key-value access pattern (`feedbackId`, `subject`, `faculty`, `createdAt`) with no complex multi-table joins.  
- **CampusPulse Example:** `CampusPulse-Feedback-dev` costs `~$0.00–$0.01/month` vs `~$12–$15+/month` for a single-AZ `db.t3.micro` RDS + NAT Gateway.  
- **Follow-up:** *What if complex SQL joins were needed later?* Then RDS Aurora Serverless v2 or exporting DynamoDB Streams to S3 + Athena would be appropriate.

**Q10. Why use AWS Amplify Hosting instead of EC2 or S3+CloudFront?**  
- **Short Answer:** EC2 requires OS patching and costs hourly; Amplify Hosting gives managed HTTPS CDN delivery and automatic React SPA routing out of the box, and bypassed an account-level CloudFront block while keeping `template.yaml`'s S3+CloudFront OAC portable.  
- **Deep Explanation:** Our GitHub Actions workflow builds `frontend/dist` and deploys it via `aws amplify create-deployment` / `start-deployment` so zero Amplify build minutes are billed.  
- **CampusPulse Example:** `https://main.daho2asq5lw8c.amplifyapp.com` (App ID `daho2asq5lw8c`).  
- **Follow-up:** *Does SPA routing `/feedback` work on direct refresh?* Yes, Amplify serves `200` for SPA routes as verified in `post-deploy-verify.ps1`.

**Q11. Why did you choose API Gateway REST API instead of a Lambda Function URL?**  
- **Short Answer:** API Gateway provides native Cognito JWT authorization (`CognitoAuthorizer`), stage-level rate throttling (`25 RPS / 50 burst`), CORS preflight handling, CloudWatch `4XX/5XX` metrics, and X-Ray integration across all 5 Lambdas behind one unified URL.  
- **Deep Explanation:** Lambda Function URLs only support `NONE` or `AWS_IAM` auth—they cannot validate Cognito user pools natively per route.  
- **CampusPulse Example:** `CampusPulse-API-dev` (`dlrsvully7`) routes `/feedback`, `/feedback/{id}`, and `/analytics`.  
- **Follow-up:** *REST API vs HTTP API?* SAM `AWS::Serverless::Api` integrates seamlessly with Cognito User Pool authorizers and API Gateway `5XXError`/`4XXError` stage alarms.

**Q12. Why use Amazon SNS instead of SES or polling CloudWatch manually?**  
- **Short Answer:** CloudWatch Alarms and CodeDeploy `TriggerConfigurations` integrate natively with SNS topics to push instant email alerts when an alarm fires or a canary deployment rolls back.  
- **Deep Explanation:** SES requires domain/sandbox verification for custom app emails; SNS takes one topic ARN and a confirmed email subscription at `$0` for the first 1,000 emails/month.  
- **CampusPulse Example:** `CampusPulse-Alerts-dev` has a confirmed email subscription (`ed60d85d-c6ea...`).  
- **Follow-up:** *What triggers SNS?* CloudWatch alarms (`ALARM` state) and CodeDeploy `DeploymentFailure`/`DeploymentRollback` events.

---

## 4. Lambda & Serverless Computing (Q13–Q16)

**Q13. Why split the API into 5 separate Lambda functions instead of 1 monolith Lambda?**  
- **Short Answer:** Each function gets its own least-privilege IAM role, independent memory/timeout tuning, independent CloudWatch Error Alarm, and independent CodeDeploy canary deployment group.  
- **Deep Explanation:** A bug in `GetAnalytics` cannot break student submissions on `CreateFeedback`, and `CreateFeedback` never receives `dynamodb:DeleteItem` permissions.  
- **CampusPulse Example:** `CampusPulse-CreateFeedback-Role` only has `dynamodb:PutItem`; `DeleteFeedback-Role` only has `dynamodb:DeleteItem`.  
- **Follow-up:** *Is code duplicated across the 5 functions?* No—shared validation, auth, sanitization, logging, and DynamoDB client live in `backend/shared/`.

**Q14. How do Lambda versions and aliases work together?**  
- **Short Answer:** A Lambda version (e.g., `v5`, `v7`) is an immutable snapshot of code and environment variables, while an alias (`:live`) is a mutable pointer that can route weighted traffic across two versions.  
- **Deep Explanation:** API Gateway points to `${Function.Alias}` (`:live`), never `$LATEST`. When `AutoPublishAlias: live` runs, SAM publishes a new numbered version and lets CodeDeploy shift `:live` weights gradually.  
- **CampusPulse Example:** `GetAnalytics:live` points to `v7`; the other four `:live` aliases point to `v5`.  
- **Follow-up:** *Can you modify code inside version 5?* No, published versions are immutable.

**Q15. How does the system scale when 500 students submit feedback simultaneously?**  
- **Short Answer:** API Gateway and Lambda automatically spin up concurrent Firecracker microVM execution environments per request, while DynamoDB `PAY_PER_REQUEST` absorbs write spikes without pre-provisioned RCU/WCU limits.  
- **Deep Explanation:** API Gateway stage throttling (`25 RPS`, `50 burst`) protects downstream quotas and prevents runaway bills from abuse; if higher steady concurrency were needed for an entire university, we'd raise `ThrottlingRateLimit` in `template-backend.yaml`.  
- **CampusPulse Example:** `CreateFeedbackFunction` has `MemorySize: 256`, `Timeout: 15`, and X-Ray `Tracing: Active`.  
- **Follow-up:** *What happens if requests exceed `50` burst?* API Gateway returns `429 Too Many Requests` without invoking Lambda.

**Q16. How do you mitigate Lambda cold starts?**  
- **Short Answer:** Using Node.js 22.x (fast startup), keeping dependency bundles minimal, omitting unnecessary VPC ENI attachment, and caching both the DynamoDB DocumentClient and Cognito JWKS verifier outside the handler.  
- **Deep Explanation:** Variables initialized at module scope (`cachedVerifier` in `auth.js`, `cachedDocClient` in `dynamodb.js`) persist across warm invocations in the same execution environment.  
- **CampusPulse Example:** `backend/shared/auth.js` caches `CognitoJwtVerifier` keyed by `${userPoolId}:${clientId}`.  
- **Follow-up:** *Did you enable Provisioned Concurrency?* No—Provisioned Concurrency adds fixed hourly cost and isn't needed for academic traffic.

---

## 5. API Gateway & REST APIs (Q17–Q20)

**Q17. What is the difference between HTTP 400, 401, 403, 404, and 500 in CampusPulse?**  
- **Short Answer:** `400` = invalid JSON/Zod input; `401` = missing/invalid/expired JWT; `403` = valid JWT but user is not in Cognito `Admin` group; `404` = `feedbackId` not found in DynamoDB; `500` = unhandled server/AWS error.  
- **Deep Explanation:** `401` is authentication failure (who are you?), whereas `403` is authorization failure (you are authenticated, but lack `Admin` privilege).  
- **CampusPulse Example:** `tests/unit/backend/getFeedback.test.js` explicitly asserts `403` for non-admin users; `verify-api.ps1` tests `400` and `401`.  
- **Follow-up:** *Which HTTP status triggers `CampusPulse-Api5XX-dev`?* `500`-level errors (`5XXError >= 1`).

**Q18. How is CORS configured and why does `OPTIONS /feedback` not require auth?**  
- **Short Answer:** Browsers send an unauthenticated `OPTIONS` preflight before cross-origin `Authorization` or `Content-Type: application/json` calls. Setting `AddDefaultAuthorizerToCorsPreflight: false` allows `OPTIONS` to return `200` with CORS headers.  
- **Deep Explanation:** `template-backend.yaml` also configures `DEFAULT_4XX` and `DEFAULT_5XX` GatewayResponses with `CorsAllowedOrigin` so even `401` error responses include CORS headers for the React UI.  
- **CampusPulse Example:** `CorsAllowedOrigin` is `*` in `dev` and parameterized so `prod` can restrict it to the exact Amplify/CloudFront domain.  
- **Follow-up:** *What security headers do Lambda responses add?* `X-Content-Type-Options: nosniff` and `Cache-Control: no-store` in `backend/shared/response.js`.

**Q19. Why is `dataTraceEnabled` set to `false` on the API Gateway stage?**  
- **Short Answer:** `dataTraceEnabled: true` logs full HTTP request/response headers and bodies to CloudWatch, which would expose admin JWT Bearer tokens and raw student comments.  
- **Deep Explanation:** Keeping `dataTraceEnabled: false` while enabling `loggingLevel: INFO` / `metricsEnabled: true` / `tracingEnabled: true` preserves observability without leaking credentials.  
- **CampusPulse Example:** Verified live via `aws apigateway get-stage` (`dataTraceEnabled: false`).  
- **Follow-up:** *How do Lambdas avoid logging secrets?* `backend/shared/logger.js` redacts `authorization`, `password`, `token`, `comments`, and `studentId`.

**Q20. How does API Gateway handle invalid UUIDs or malformed JSON?**  
- **Short Answer:** `parseJsonBody()` throws `BadRequestError` (HTTP `400`) on empty/invalid JSON, and `feedbackIdSchema` enforces `.uuid()` validation (`400`) before DynamoDB is even called.  
- **Deep Explanation:** Catching malformed IDs early saves DynamoDB read/write units and avoids leaking stack traces.  
- **CampusPulse Example:** `backend/shared/validation.js` and `errorHandler.js`.  
- **Follow-up:** *What happens if a valid UUID doesn't exist in DynamoDB?* DynamoDB returns empty / `ConditionalCheckFailedException`, mapped cleanly to `404 Not Found`.

---

## 6. DynamoDB, Keys & GSIs (Q21–Q25)

**Q21. Why use GSIs instead of DynamoDB `Scan`?**  
- **Short Answer:** `Scan` reads every item in the table regardless of filters, consuming high RCUs and slowing down as data grows. `Query` on a GSI reads only matching partitions in sorted `createdAt` order.  
- **Deep Explanation:** Our 3 GSIs (`EntityCreatedAtIndex`, `SubjectCreatedAtIndex`, `FacultyCreatedAtIndex`) all use `createdAt` as the Sort Key with `ScanIndexForward: false` for newest-first pagination.  
- **CampusPulse Example:** `GET /feedback?subject=Cloud%20Computing%20%26%20DevOps` queries `SubjectCreatedAtIndex` directly.  
- **Follow-up:** *Why doesn't `GetAnalytics-Role` even have `dynamodb:Scan` permission?* To enforce zero-Scan architecture via IAM itself!

**Q22. Explain your DynamoDB Partition Key, Sort Key, and GSI key design.**  
- **Short Answer:** The base table uses `feedbackId` (UUID v4) as the Partition Key for `O(1)` point lookups (`GetItem`, `UpdateItem`, `DeleteItem`). The three GSIs use `entityType`, `subject`, or `faculty` as PK and `createdAt` (ISO-8601) as SK.  
- **Deep Explanation:** Because `feedbackId` is a random UUID, base table writes distribute evenly with zero hot partitions. Meanwhile `EntityCreatedAtIndex` (`entityType = "FEEDBACK"`) gives a chronological global feed for `GetFeedback` and `GetAnalytics`.  
- **CampusPulse Example:** `infrastructure/template-backend.yaml` lines 80–118.  
- **Follow-up:** *At very large scale (millions of rows), what would you change on `EntityCreatedAtIndex`?* Shard `entityType` (e.g., `FEEDBACK#2026-12` or `FEEDBACK#0..9`) to avoid a single GSI partition bottleneck.

**Q23. How does cursor pagination (`nextToken`) work?**  
- **Short Answer:** DynamoDB returns `LastEvaluatedKey` when a page hits `Limit`. `GetFeedback` base64url-encodes that JSON key as `nextToken`, and the frontend passes `?nextToken=...` back as `ExclusiveStartKey` to fetch the next page.  
- **Deep Explanation:** Unlike SQL `OFFSET`, cursor pagination never scans and discards skipped rows, keeping latency constant regardless of page depth.  
- **CampusPulse Example:** Tested in `tests/unit/backend/getFeedback.test.js` and `tests/integration/feedbackLifecycle.integration.test.js`.  
- **Follow-up:** *What if a user tampers with `nextToken`?* `JSON.parse` failure returns `400 Invalid nextToken`.

**Q24. What happens if DynamoDB throttles or a duplicate `feedbackId` occurs?**  
- **Short Answer:** AWS SDK v3 automatically retries transient DynamoDB throttling (`ProvisionedThroughputExceededException` / `ThrottlingException`) with exponential backoff, and `PutItem` uses `ConditionExpression: "attribute_not_exists(feedbackId)"` to guarantee zero overwrites.  
- **Deep Explanation:** Because `CampusPulse-Feedback-dev` uses `PAY_PER_REQUEST`, DynamoDB scales instantaneously up to thousands of RPS without manual capacity planning; if duplicate UUID ever collided, `ConditionalCheckFailedException` rejects overwriting the existing record.  
- **CampusPulse Example:** `createFeedback/index.js` line 42 (`ConditionExpression: "attribute_not_exists(feedbackId)"`).  
- **Follow-up:** *How do you prevent duplicate clicks from submitting twice in the UI?* `StudentFeedbackPage.jsx` disables the Submit button while `submitting` is `true` and switches immediately to the confirmation view on `201`. *(Idempotency keys could also be added on the backend if offline retry queues were introduced.)*

**Q25. How is DynamoDB data protected at rest and against accidental deletion?**  
- **Short Answer:** Server-Side Encryption is enabled using AWS-managed KMS (`alias/aws/dynamodb`) at `$0/month`, and `template-backend.yaml` sets `DeletionProtectionEnabled: true` and `PointInTimeRecoveryEnabled: true` automatically when `Environment == prod`.  
- **Deep Explanation:** In `dev`, deletion protection is `false` so post-demo cleanup (`cleanup-after-demo.ps1`) can back up records and tear down the stack cleanly.  
- **CampusPulse Example:** Verified live via `aws dynamodb describe-table` (`SSEStatus: ENABLED`, `SSEType: KMS`).  
- **Follow-up:** *Why AWS-managed KMS instead of a Customer Managed Key (CMK)?* AWS-managed KMS costs `$0/month` vs `$1.00/month` per CMK while still encrypting all table and GSI data at rest.

---

## 7. Cognito, Authentication, Authorization & RBAC (Q26–Q29)

**Q26. What is the difference between authentication and authorization in CampusPulse?**  
- **Short Answer:** Authentication verifies identity ("who are you?") via Amazon Cognito SRP login and JWT issuance. Authorization verifies permissions ("what can you do?") by checking `"Admin"` in `cognito:groups` before allowing CRUD or analytics.  
- **Deep Explanation:** Even if someone created a regular Cognito user without the `Admin` group, API Gateway might validate their JWT (`401` passed), but Lambda `authorizeAdmin()` rejects them with `403 Forbidden`.  
- **CampusPulse Example:** `backend/shared/auth.js` lines 57–78.  
- **Follow-up:** *Why can't students just sign up on Cognito?* `AllowAdminCreateUserOnly: true` blocks public user registration.

**Q27. How does the Cognito `Admin` group work end-to-end?**  
- **Short Answer:** An admin user is provisioned via `scripts/create-admin.ps1` (`admin-create-user` + `admin-add-user-to-group --group-name Admin`). On sign-in, Cognito embeds `"cognito:groups": ["Admin"]` inside the signed JWT ID token, which `authorizeAdmin()` verifies.  
- **Deep Explanation:** `parseCognitoGroups()` handles both JSON arrays (`["Admin"]`) and API Gateway stringified claim formats (`"[Admin]"`).  
- **CampusPulse Example:** `us-east-1_ICVNRZevu` has the `Admin` group (`Precedence: 1`).  
- **Follow-up:** *What happens if a token is expired or forged?* API Gateway `CognitoAuthorizer` rejects it with `401 Unauthorized` before Lambda runs.

**Q28. How does the frontend store and attach Cognito tokens?**  
- **Short Answer:** AWS Amplify Auth (`aws-amplify/auth`) manages the Cognito SRP session (`fetchAuthSession()`), and an Axios request interceptor fetches the current `idToken` dynamically and attaches `Authorization: Bearer <idToken>` on protected API calls.  
- **Deep Explanation:** Public `POST /feedback` does not require a token, while `GET/PUT/DELETE /feedback` and `GET /analytics` attach it automatically and redirect to `/admin/login` on `401`.  
- **CampusPulse Example:** `frontend/src/services/api.js` and `frontend/src/context/AuthContext.jsx`.  
- **Follow-up:** *Do you hardcode Cognito passwords in frontend code?* Never—admin sign-in uses live SRP authentication.

**Q29. Does CampusPulse support password reset and temporary passwords?**  
- **Short Answer:** Yes. `AdminLoginPage.jsx` supports Cognito's `NEW_PASSWORD_REQUIRED` challenge on first login and `resetPassword` / `confirmResetPassword` via email verification code.  
- **Deep Explanation:** Cognito enforces a strong password policy (min 8 chars, uppercase, lowercase, number, symbol).  
- **CampusPulse Example:** `frontend/src/pages/AdminLoginPage.jsx` handles `login`, `new_password`, `forgot`, and `confirm_reset` modes.  
- **Follow-up:** *Who can create new admins?* Only an account administrator via AWS CLI / `scripts/create-admin.ps1`.

---

## 8. IAM, Roles, Policies & Least Privilege (Q30–Q34)

**Q30. How do Lambda functions access DynamoDB securely without any hardcoded keys?**  
- **Short Answer:** Each Lambda function assumes its own dedicated IAM execution role via AWS STS temporary credentials—zero AWS access keys exist in code or environment variables.  
- **Deep Explanation:** `bootstrap-roles.yaml` creates five separate IAM roles (`CampusPulse-Lambda-CreateFeedback-Role`, etc.) scoped strictly to the exact DynamoDB action (`PutItem`, `GetItem`/`Query`, `UpdateItem`, `DeleteItem`, or `Query` on `EntityCreatedAtIndex`) and its own CloudWatch Log Group ARN.  
- **CampusPulse Example:** `infrastructure/bootstrap-roles.yaml` lines 166–318.  
- **Follow-up:** *Why separate IAM roles from `template-backend.yaml` into `bootstrap-roles.yaml`?* So day-to-day CI/CD deployers never need `iam:CreateRole` or `iam:PutRolePolicy` permissions.

**Q31. What is a Permissions Boundary and how does CampusPulse use it?**  
- **Short Answer:** A Permissions Boundary (`CampusPulse-Deployer-PermissionsBoundary`) sets the maximum permission ceiling on `CampusPulse-CloudFormation-DeployRole`. Even if a template tried to escalate privileges, the boundary explicitly denies `iam:CreateRole`, `iam:AttachRolePolicy`, `sts:AssumeRole`, and `cloudformation:DeleteStack`.  
- **Deep Explanation:** Separating bootstrap IAM admin setup from deployment roles follows AWS security best practices against CI/CD privilege escalation.  
- **CampusPulse Example:** `infrastructure/bootstrap-roles.yaml` lines 27–161.  
- **Follow-up:** *Can CloudFormation deploy role delete the stack?* No, `cloudformation:DeleteStack` is explicitly denied in the boundary.

**Q32. Why use GitHub OIDC instead of storing AWS Access Keys in GitHub Secrets?**  
- **Short Answer:** Static IAM user keys never expire automatically and can leak. With OIDC, GitHub exchanges a short-lived signed JWT with AWS STS (`AssumeRoleWithWebIdentity`) for temporary credentials scoped strictly to our repo (`Anurag18-kushwah/CampusPulse`) and `main` branch.  
- **Deep Explanation:** `GitHubOIDCProvider` trusts `https://token.actions.githubusercontent.com`, and `CampusPulse-GitHubActions-SourceRole` enforces `StringEquals` on `aud: sts.amazonaws.com` and `sub: repo:Anurag18-kushwah/CampusPulse:ref:refs/heads/main`.  
- **CampusPulse Example:** `.github/workflows/deploy-source.yml` uses `id-token: write` and `aws-actions/configure-aws-credentials@v4`.  
- **Follow-up:** *Can a fork PR assume this role?* No—the `sub` condition rejects pull requests from forks or other repos.

**Q33. Do you use AWS Secrets Manager or SSM Parameter Store? Why or why not?**  
- **Short Answer:** Neither is provisioned currently (`aws secretsmanager list-secrets` returns `[]`) because CampusPulse has zero database passwords or third-party API keys—Cognito IDs and table names are non-secret identifiers, saving `$0.40/secret/month`.  
- **Deep Explanation:** If an external webhook key or custom `ANONYMIZATION_SALT` secret is introduced in the future, we would store it in SSM Parameter Store (`SecureString`, `$0.00`) or Secrets Manager (`$0.40/mo` with rotation)—we never invent fake secrets just to check a box.  
- **CampusPulse Example:** Documented honestly in `docs/security-evidence.md`.  
- **Follow-up:** *What protects `studentId` hashing currently?* `ANONYMIZATION_SALT` env var (default `"campuspulse-v1"`) + one-way SHA-256; could be moved to SSM `SecureString` if cross-rotation is desired.

**Q34. How do you ensure no secrets are accidentally committed to Git?**  
- **Short Answer:** `.gitignore` blocks `.env*`, `*.pem`, `*.key`, and `secrets.json`, and our CI workflow runs an automated `git grep` secret regex scan (`AKIA...`, `ASIA...`, private keys) plus `test ! -f frontend/.env.local` on every push.  
- **Deep Explanation:** `git ls-files` for `.env*` returns only `frontend/.env.example`.  
- **CampusPulse Example:** `.github/workflows/deploy-source.yml` lines 115–124.  
- **Follow-up:** *What about vulnerable npm packages?* CI runs `npm audit --omit=dev --audit-level=critical` on both backend and frontend (`0` prod vulnerabilities).

---

## 9. AWS SAM & CloudFormation (Q35–Q38)

**Q35. What is the relationship between AWS SAM and AWS CloudFormation?**  
- **Short Answer:** AWS SAM is an extension of CloudFormation (`Transform: AWS::Serverless-2016-10-31`). When deployed, CloudFormation transforms concise `AWS::Serverless::Function` resources into standard Lambda versions, `:live` aliases, IAM permissions, API Gateway resources, and CodeDeploy deployment groups.  
- **Deep Explanation:** That single `DeploymentPreference: Type: Canary10Percent5Minutes` property in SAM automatically generates a `AWS::CodeDeploy::Application` and 5 `AWS::CodeDeploy::DeploymentGroup` resources.  
- **CampusPulse Example:** `infrastructure/template-backend.yaml` uses `CAPABILITY_AUTO_EXPAND`.  
- **Follow-up:** *How do you validate templates before deploying?* `sam validate -t infrastructure/template-backend.yaml --lint` and `aws cloudformation validate-template`.

**Q36. Why are there multiple YAML templates in `infrastructure/`?**  
- **Short Answer:** Separation of least-privilege concerns: `bootstrap-roles.yaml` creates fixed IAM roles once; `pipeline.yaml` deploys CI/CD & S3 artifacts; `template-backend.yaml` deploys the active `campuspulse-dev` backend; and `template.yaml` preserves a portable full stack with optional CloudFront OAC.  
- **Deep Explanation:** Splitting IAM bootstrap from application stacks prevents CI/CD from ever modifying its own IAM permissions.  
- **CampusPulse Example:** 3 active stacks: `campuspulse-iam-bootstrap`, `campuspulse-pipeline`, `campuspulse-dev`.  
- **Follow-up:** *How do you deploy to dev vs prod?* Using `infrastructure/samconfig.toml` and `params/dev-pipeline.json` vs `params/prod-pipeline.json`.

**Q37. What happens during `sam build` and `sam package`?**  
- **Short Answer:** `sam build` copies source code and installs production-only `node_modules` into `.aws-sam/build/` (excluding devDependencies like `vitest`). `sam package` zips each function bundle, uploads it to S3 (`sam-artifacts/dev/`), and outputs `packaged-template.yaml` with `s3://` `CodeUri` references.  
- **Deep Explanation:** CloudFormation `CREATE_UPDATE` inside CodePipeline cannot upload local relative paths like `../backend`, so `sam package` is essential before passing `packaged-template.yaml` to CodePipeline.  
- **CampusPulse Example:** `.github/workflows/deploy-source.yml` runs `sam build` + `sam package` and zips `packaged-template.yaml` into `source/CampusPulse.zip`.  
- **Follow-up:** *What happens if `template` hasn't changed?* CloudFormation `CREATE_UPDATE` completes cleanly with no unnecessary Lambda replacements.

**Q38. Are all AWS resources in IaC, or was anything created outside CloudFormation?**  
- **Short Answer:** All backend, IAM, and pipeline resources are 100% CloudFormation/SAM. Only AWS Amplify app `daho2asq5lw8c` (used as frontend CDN while CloudFront was account-blocked) and the `$5` `CampusPulse-Monthly-Budget` were provisioned separately via AWS CLI/console and documented in our inventory.  
- **Deep Explanation:** `template.yaml` still defines S3+CloudFront OAC in IaC for full portability; `cleanup-after-demo.ps1` cleanly removes Amplify, Budget, S3, and all 3 stacks.  
- **CampusPulse Example:** `docs/final-aws-resource-inventory.md` lists every resource and its stack/CLI origin.  
- **Follow-up:** *Why didn't you deploy `template.yaml` directly?* Account `723237626872` blocked CloudFront distribution creation initially, so `template-backend.yaml` + Amplify delivered the working HTTPS frontend cleanly.

---

## 10. GitHub Actions, OIDC & CodePipeline (Q39–Q43)

**Q39. Why do you use both GitHub Actions and AWS CodePipeline?**  
- **Short Answer:** AWS account `723237626872` has a CodeBuild concurrency quota of `0` (`L-9D07B6EF = 0.0`, `AccountLimitExceededException`). Moving lint/tests/SAM packaging to GitHub Actions (OIDC) while keeping AWS CodePipeline (`Source` -> `DeployDev` CloudFormation) satisfies the combined CI/CD + mandatory CodePipeline requirement reliably.  
- **Deep Explanation:** GitHub Actions uploads `source/CampusPulse.zip` to S3, calls `start-pipeline-execution` once, and polls that exact `pipelineExecutionId` until `Succeeded` before publishing Amplify and running live smoke tests.  
- **CampusPulse Example:** Run `49084074773` -> CodePipeline `791985d2-94cc-4dd6-a4b2-c8fda0329fe2` (`Succeeded`).  
- **Follow-up:** *Why did you disable the EventBridge S3 trigger rule?* To guarantee GitHub Actions triggers **exactly one** CodePipeline execution and tracks its exact execution ID without duplicate/superseded runs.

**Q40. What are the stages inside `CampusPulse-CICD-Pipeline`?**  
- **Short Answer:** Two stages: `Source` (`S3Source` reading `source/CampusPulse.zip` into `SourceArtifact`) and `DeployDev` (`DeployDevStack` CloudFormation `CREATE_UPDATE` consuming `SourceArtifact::packaged-template.yaml` and `dev-pipeline.json`).  
- **Deep Explanation:** Zero CodeBuild actions exist in the pipeline, so it never hits the `L-9D07B6EF = 0` quota limit.  
- **CampusPulse Example:** Verified via `aws codepipeline get-pipeline` and `791985d2-94cc-4dd6-a4b2-c8fda0329fe2`.  
- **Follow-up:** *What happens if `DeployDev` fails?* CloudFormation rolls back, CodePipeline marks `DeployDev` `Failed`, and GitHub Actions prints the `list-action-executions` summary table and fails the workflow.

**Q41. Why did `CampusPulse-CodePipeline-Role` need `cloudformation:UpdateStack`?**  
- **Short Answer:** CodePipeline's CloudFormation `CREATE_UPDATE` action calls `CreateStack` on a new stack but `UpdateStack` on an existing stack (`campuspulse-dev`), plus `CreateChangeSet` on the SAM Serverless transform. We added those permissions safely via `bootstrap-roles.yaml`.  
- **Deep Explanation:** We also removed unused `codebuild:StartBuild`/`BatchGetBuilds` permissions from `CodePipelineServiceRole` for tighter least privilege.  
- **CampusPulse Example:** Commit `54357d0` updated `campuspulse-iam-bootstrap` and `campuspulse-pipeline` via inspected `Modify` change sets with zero deletions.  
- **Follow-up:** *Did updating those stacks replace any DynamoDB or Cognito resources?* No, both change sets had `Replacement: False` across all modified resources.

**Q42. How is artifact versioning handled in S3?**  
- **Short Answer:** `PipelineArtifactsBucket` has `VersioningConfiguration: Status: Enabled`, `SSEAlgorithm: AES256`, all 4 Public Access Block flags `true`, and a 30-day lifecycle expiration for current and noncurrent object versions.  
- **Deep Explanation:** Every `source/CampusPulse.zip` upload gets a unique S3 Version ID (e.g., `A001yMz7qqJDw.uDxR_E5Lw2fMP3IgQS`), ensuring CodePipeline tracks the exact immutable artifact revision.  
- **CampusPulse Example:** `infrastructure/pipeline.yaml` lines 52–77.  
- **Follow-up:** *How do you keep S3 storage cost near `$0`?* `ExpireOldArtifacts` deletes artifacts and noncurrent versions after 30 days.

**Q43. How is production deployment protected if pushed to `main`?**  
- **Short Answer:** `main` only deploys `campuspulse-dev`. Production requires manually dispatching `.github/workflows/deploy-prod.yml`, typing `DEPLOY_PROD`, and passing a GitHub `production` environment manual approval gate.  
- **Deep Explanation:** Keeping `campuspulse-prod` separate prevents accidental production mutations and avoids duplicate resource costs during evaluation.  
- **CampusPulse Example:** `.github/workflows/deploy-prod.yml` uses `environment: production` and `Canary10Percent5Minutes`.  
- **Follow-up:** *Why wasn't `campuspulse-prod` deployed?* Held intentionally to keep evaluation costs minimal while demonstrating full canary releases on `campuspulse-dev`.

---

## 11. CodeDeploy, Canary Deployment & Rollback (Q44–Q48)

**Q44. What does `CodeDeployDefault.LambdaCanary10Percent5Minutes` do?**  
- **Short Answer:** It shifts 10% of invocations on the Lambda `:live` alias to the new version while keeping 90% on the stable version for 5 minutes. If no CloudWatch alarm triggers during those 5 minutes, it shifts 100% to the new version.  
- **Deep Explanation:** CodeDeploy updates `RoutingConfig.AdditionalVersionWeights` on `:live`, polls the attached CloudWatch alarm continuously (`ignorePollAlarmFailure: false`), and promotes or rolls back automatically.  
- **CampusPulse Example:** `d-RO8JIFYBN` ran `23:58:41` -> `00:03:44` (`5m02s`) and `Succeeded`.  
- **Follow-up:** *Does CodeDeploy charge extra for Lambda deployments?* No, AWS CodeDeploy is completely free (`$0.00`) for AWS Lambda.

**Q45. What happens if the canary version throws errors during the 5-minute bake?**  
- **Short Answer:** The per-function CloudWatch Error Alarm (`Errors >= 1` in 60s) enters `ALARM` state; CodeDeploy detects `ALARM_ACTIVE`, stops the canary deployment, and executes an automatic rollback (`codeDeployRollback`) restoring 100% of traffic to the previous stable version.  
- **Deep Explanation:** `AutoRollbackConfiguration` enables `DEPLOYMENT_FAILURE`, `DEPLOYMENT_STOP_ON_ALARM`, and `DEPLOYMENT_STOP_ON_REQUEST`, and `TriggerConfigurations` publish `DeploymentFailure` and `DeploymentRollback` events to `CampusPulse-Alerts-dev`.  
- **CampusPulse Example:** Verified in `d-T227E8XBN`: stopped in `20.6s` (`ALARM_ACTIVE`), rollback `d-XC0I8UWBN` restored `100% v5`.  
- **Follow-up:** *Does CloudFormation also roll back if CodeDeploy fails?* Yes, CloudFormation sees the Lambda alias update fail and rolls back the stack change.

**Q46. Why is Canary deployment safer than Blue-Green or All-at-Once for a student API?**  
- **Short Answer:** All-at-Once exposes 100% of users immediately to bugs. Canary exposes only 10% first, limiting blast radius while collecting real traffic telemetry against CloudWatch alarms before full promotion.  
- **Deep Explanation:** Blue-Green for serverless is effectively instant 100% switch unless weighted, whereas Canary tests a small live slice automatically over 5 minutes with zero extra idle compute.  
- **CampusPulse Example:** `dev-pipeline.json` sets `DeploymentPreferenceType: Canary10Percent5Minutes`.  
- **Follow-up:** *When would you use `Linear10PercentEvery1Minute`?* When you want gradual 10% increments every minute over 10 minutes instead of a single 10% -> 100% jump.

**Q47. What is `scripts/custom-lambda-canary.sh` and why is it still in the repo?**  
- **Short Answer:** It was built earlier as a fallback weighted-alias canary script before CodeDeploy access was unlocked on the account. Now native AWS CodeDeploy is primary, and `custom-lambda-canary.sh` is kept as a manual `workflow_dispatch` fallback drill.  
- **Deep Explanation:** Keeping both clearly labeled avoids confusion: native `CodeDeployDefault.LambdaCanary10Percent5Minutes` runs on every deployment, while the custom script can test 90/10 weighted routing on demand.  
- **CampusPulse Example:** `docs/cicd-and-canary-evidence.md` Section 4 documents this distinction.  
- **Follow-up:** *Which one fulfills UC06 task 4?* Native AWS CodeDeploy `CodeDeployDefault.LambdaCanary10Percent5Minutes`.

**Q48. During a `90/10` canary split, what do API callers actually experience?**  
- **Short Answer:** Roughly 9 out of 10 requests execute the stable version (`v4`/`v5`) and 1 out of 10 requests execute the candidate version (`v5`/`v7`), with zero dropped connections because API Gateway always targets the same `:live` alias ARN.  
- **Deep Explanation:** During `d-XF5F02XBN`–`d-L3XYD9XBN`, live checks confirmed `GET /` `200`, `OPTIONS /feedback` `200`, and `GET /analytics` `401` throughout the `90/10` window.  
- **CampusPulse Example:** `docs/cicd-and-canary-evidence.md` Section 3B.  
- **Follow-up:** *How can an admin verify which version served `/analytics`?* The JSON response includes `analytics.runtimeInfo.functionVersion`.

---

## 12. CloudWatch, Alarms, SNS & X-Ray (Q49–Q53)

**Q49. How do you monitor API and Lambda failures?**  
- **Short Answer:** Through the `CampusPulse-dev` CloudWatch Dashboard, 8 Metric Alarms (`Errors >= 1` on all 5 Lambdas, `CreateFeedback` p95 `Duration > 3000ms`, API GW `5XXError >= 1` and `4XXError >= 25`), 5 structured JSON Log Groups (14-day retention), and Active X-Ray tracing.  
- **Deep Explanation:** All 8 alarms are in `OK` state with `ActionsEnabled: true` targeting `CampusPulse-Alerts-dev`.  
- **CampusPulse Example:** Verified via `aws cloudwatch describe-alarms` and `post-deploy-verify.ps1`.  
- **Follow-up:** *Why set Lambda error threshold to `>= 1`?* For low-to-medium academic traffic, even a single unhandled 5xx error during a canary window should halt rollout immediately.

**Q50. How do you verify SNS notifications work without breaking the live app?**  
- **Short Answer:** First, `CampusPulse-Alerts-dev` has a confirmed email subscription (`ed60d85d...`). Second, `aws cloudwatch describe-alarm-history` shows `actionState: Succeeded` during `d-T227E8XBN`. Third, we ran a non-disruptive `aws sns publish` returning `MessageId: e9bde6bd-c9a4-504c-9726-85259d6dab85`.  
- **Deep Explanation:** Using `aws sns publish` tests topic delivery cleanly without forcing a production-impacting error or interfering with CodeDeploy state.  
- **CampusPulse Example:** Documented in `docs/MONITORING_AND_RELIABILITY.md`.  
- **Follow-up:** *What happens if an email subscription stays `PendingConfirmation`?* SNS will not deliver emails until the recipient clicks the confirmation link—ours is confirmed.

**Q51. What does AWS X-Ray show in CampusPulse?**  
- **Short Answer:** End-to-end distributed latency traces from API Gateway stage `dev` -> Lambda cold start/init -> handler execution -> DynamoDB `PutItem`/`Query` subsegments.  
- **Deep Explanation:** X-Ray `Tracing: Active` is enabled in `Globals.Function` and `TracingEnabled: true` on `CampusPulseApi` stage `dev`, with `xray:PutTraceSegments`/`PutTelemetryRecords` in each Lambda IAM role.  
- **CampusPulse Example:** `infrastructure/template-backend.yaml` line 60 & `bootstrap-roles.yaml` line 189.  
- **Follow-up:** *Does X-Ray add cost?* First 100,000 traces recorded/month are in the Always Free tier.

**Q52. Why is CloudWatch log retention set to 14 days in `dev`?**  
- **Short Answer:** Keeping logs indefinitely (`Never expire`) accumulates storage charges forever. Setting `RetentionInDays: 14` in `dev` (`30` in `prod`) balances debugging visibility with cost hygiene.  
- **Deep Explanation:** All 5 Log Groups are explicitly created in `template-backend.yaml` (`DependsOn` on each Lambda) so retention is enforced from day one.  
- **CampusPulse Example:** `/aws/lambda/CampusPulse-*-dev` all have `RetentionInDays: 14`.  
- **Follow-up:** *What if a Lambda creates its own log group before CFN?* `DependsOn: CreateFeedbackLogGroup` ensures CFN creates the log group with 14-day retention first.

**Q53. What is `TreatMissingData: notBreaching` on the alarms and why use it?**  
- **Short Answer:** When nobody calls the API (e.g. overnight), CloudWatch receives zero data points for `Errors`. Setting `notBreaching` treats missing periods as `OK` instead of triggering false `INSUFFICIENT_DATA` / `ALARM` noise.  
- **Deep Explanation:** That ensures CodeDeploy canary deployments don't stall just because an endpoint had idle minutes.  
- **CampusPulse Example:** Observed in `describe-alarm-history` (`TreatMissingData: notBreaching`).  
- **Follow-up:** *When would you use `breaching`?* For heartbeat/health-check metrics where silence itself means outage.

---

## 13. Testing, Validation & Error Handling (Q54–Q57)

**Q54. How do you validate user input on both frontend and backend?**  
- **Short Answer:** The React form validates required fields and character lengths before submitting, and the backend independently enforces strict Zod schemas (`createFeedbackSchema`, `updateFeedbackSchema`) after stripping HTML tags and control characters.  
- **Deep Explanation:** Never trust client-side validation alone—someone calling `curl` or Postman directly still hits backend Zod validation and receives `400 Validation failed` with field-level details.  
- **CampusPulse Example:** `backend/shared/validation.js` & `StudentFeedbackPage.jsx`.  
- **Follow-up:** *What characters/lengths are allowed for `comments`?* 5 to 1000 characters after trimming and stripping HTML tags.

**Q55. What automated tests exist and what do they cover?**  
- **Short Answer:** 21 backend Vitest tests (unit tests for all 5 Lambdas + end-to-end CRUD/GSI/RBAC integration lifecycle) and 4 frontend Vitest tests (`App.test.jsx`), plus ESLint, Vite build, `sam validate --lint`, and live smoke checks.  
- **Deep Explanation:** Backend tests mock DynamoDB/Cognito cleanly so they run in ~5 seconds on every push, while GitHub Actions and `post-deploy-verify.ps1` verify real deployed endpoints afterward.  
- **CampusPulse Example:** `tests/integration/feedbackLifecycle.integration.test.js` runs create -> paginate -> filter -> update -> analytics -> delete.  
- **Follow-up:** *What does the Postman collection test?* Public `OPTIONS`/`POST` (`201`/`400`), unauthenticated `401` on all admin routes, and authenticated CRUD + Subject/Faculty GSIs + `400`/`404` edge cases.

**Q56. How does `UpdateFeedback` handle partial updates vs empty payloads?**  
- **Short Answer:** `updateFeedbackSchema` marks `subject`, `faculty`, `rating`, and `comments` optional, then adds a Zod `.refine()` requiring at least one of those four fields to be present (`400` otherwise).  
- **Deep Explanation:** It builds a dynamic DynamoDB `UpdateExpression` only for provided fields plus `updatedAt`, guarded by `ConditionExpression: "attribute_exists(feedbackId)"`.  
- **CampusPulse Example:** `backend/functions/updateFeedback/index.js` and `validation.js` lines 34–53.  
- **Follow-up:** *Can someone update `createdAt` or `studentId` via `PUT`?* No, `updateFeedbackSchema` rejects/ignores unallowed fields.

**Q57. How does `post-deploy-verify.ps1 -ReadOnlySmoke` avoid polluting DynamoDB during demos?**  
- **Short Answer:** Passing `-ReadOnlySmoke` runs all Amplify SPA route checks (`200`), CORS `OPTIONS` (`200`), invalid payload (`400`), and unauthenticated admin checks (`401`) while skipping the valid `POST /feedback` write.  
- **Deep Explanation:** During live demo we submit one `[DEMO]` feedback item via the UI and delete it in Admin Feedback Management so real student records remain untouched.  
- **CampusPulse Example:** `scripts/verify-api.ps1` `-ReadOnly` switch.  
- **Follow-up:** *Can you also run a full authenticated CRUD test via CLI?* Yes, `scripts/verify-admin-live.ps1` runs authenticated `POST -> GET -> PUT -> GET /analytics -> DELETE`.

---

## 14. Cost Optimization & AWS Free Tier (Q58–Q60)

**Q58. What is the estimated monthly cost and what is the main cost driver?**  
- **Short Answer:** `$0.00–$0.01/month` within the 12-month AWS Free Tier for ~1,000 academic demo requests/month, or `~$1.00–$1.05/month` after Free Tier ends—driven almost entirely by CodePipeline V1's `$1.00/active pipeline/month` fee.  
- **Deep Explanation:** Lambda (`1M` reqs Always Free), CloudWatch (`10` alarms / `3` dashboards Always Free), Cognito (`10k` MAUs Always Free), CodeDeploy (`$0` for Lambda), and AWS Budgets (`2` budgets free) all remain `$0.00`.  
- **CampusPulse Example:** `docs/COST_ESTIMATE.md` and live `CampusPulse-Monthly-Budget` (`ActualSpend: $0.0`).  
- **Follow-up:** *How did you verify Cost Explorer?* `ce:GetCostAndUsage` is not enabled for this IAM user on the account, so we monitor via AWS Budgets + Billing Console and document the Pricing Calculator methodology transparently.

**Q59. What billing guardrails and resource hygiene controls are active?**  
- **Short Answer:** A `$5.00/month` AWS Budget (`CampusPulse-Monthly-Budget`) with `80%` actual and `100%` forecasted email alerts, `14`-day CloudWatch log retention, `30`-day S3 artifact lifecycle expiration, consistent `Project`/`Environment`/`Owner` tags, and `cleanup-after-demo.ps1`.  
- **Deep Explanation:** `cleanup-after-demo.ps1` defaults to dry-run and requires `-Execute -ConfirmDeleteFeedbackData` plus typing `DELETE_CAMPUSPULSE_DEV` to prevent accidental deletion before grading.  
- **CampusPulse Example:** `aws budgets describe-budgets` confirms `CampusPulse-Monthly-Budget` (`$0.0` actual spend).  
- **Follow-up:** *Why didn't you re-tag `PipelineArtifactsBucket`?* AWS rejects modifying `aws:cloudformation:*` system tags via `PutBucketTagging`.

**Q60. What happens to resources after the viva?**  
- **Short Answer:** Per evaluation guidelines, all AWS resources will be deleted **after** grading using `scripts/cleanup-after-demo.ps1 -Execute -ConfirmDeleteFeedbackData`, which first exports DynamoDB feedback to `campuspulse-feedback-backup.json` and then deletes Amplify, S3 objects/versions, all 3 CloudFormation stacks, and the AWS Budget.  
- **Deep Explanation:** Deleting stacks in reverse dependency order (`pipeline -> dev -> iam-bootstrap`) after emptying the versioned S3 bucket guarantees clean `$0` teardown.  
- **CampusPulse Example:** `scripts/cleanup-after-demo.ps1`.  
- **Follow-up:** *Why must you empty the S3 bucket before deleting `campuspulse-pipeline`?* CloudFormation cannot delete a non-empty or versioned S3 bucket.

---

## 15. Limitations, Scalability & Future Scope (Q61–Q64)

**Q61. How would you prevent duplicate submissions if a student clicks Submit twice or has flaky Wi-Fi?**  
- **Short Answer:** Currently the UI disables the submit button while loading and switches to a receipt screen on `201`. To add backend idempotency, we could pass an `Idempotency-Key` header (UUID per form session) and check/store it in DynamoDB with TTL (e.g., AWS Lambda Powertools Idempotency).  
- **Deep Explanation:** Right now each `POST /feedback` generates a fresh `randomUUID()` `feedbackId`, so two separate API requests create two items. Being honest about UI-level protection vs future backend idempotency is the accurate answer.  
- **CampusPulse Example:** `StudentFeedbackPage.jsx` `disabled={submitting}` + `createFeedback/index.js` `randomUUID()`.  
- **Follow-up:** *Would DynamoDB TTL help?* Yes, an idempotency record with 24-hour TTL keeps storage clean.

**Q62. How does `GetAnalytics` scale if the table grows to 500,000 feedback items?**  
- **Short Answer:** Currently `GetAnalytics` loops over all items in `EntityCreatedAtIndex` with `ProjectionExpression`—great for a college (`<10,000` items), but at `500,000+` items it would hit Lambda's 15s timeout. At that scale, we would maintain incremental pre-aggregated counters via **DynamoDB Streams + Lambda** (or export to S3 + Athena).  
- **Deep Explanation:** Stream-based aggregation updates a single `SUMMARY#GLOBAL` item on every `PutItem`/`UpdateItem`/`DeleteItem` so `GET /analytics` becomes an `O(1)` `GetItem` read.  
- **CampusPulse Example:** Currently `getAnalytics/index.js` pages `EntityCreatedAtIndex` cleanly with `ProjectionExpression`.  
- **Follow-up:** *Why not add DynamoDB Streams now?* Over-engineering for academic scale adds complexity and cost; keeping the API fast with `ProjectionExpression` is optimal for current scope.

**Q63. How would you support multiple college departments with separate admin permissions?**  
- **Short Answer:** Add Cognito groups per department (e.g., `Admin-CSE`, `Admin-IT`), store `department` on feedback items, add a `DepartmentCreatedAtIndex` GSI, and scope `authorizeAdmin()` by matching the user's `cognito:groups` claim against the requested department.  
- **Deep Explanation:** That reuses our exact Cognito RBAC + GSI pattern without changing the core serverless stack.  
- **CampusPulse Example:** Extends `backend/shared/auth.js` (`parseCognitoGroups`).  
- **Follow-up:** *Could you also add Cognito MFA?* Yes, `MfaConfiguration: OPTIONAL` or `ON` in `CampusPulseUserPool`.

**Q64. If given one more month, what top 3 improvements would you build?**  
- **Short Answer:** 1) Deploy `campuspulse-prod` with strict `CorsAllowedOrigin` + custom domain/ACM TLS + Cognito MFA; 2) Add DynamoDB Streams incremental analytics + automated CSV/PDF semester reports; 3) Add backend `Idempotency-Key` support and AWS WAF rate-limiting rules on API Gateway.  
- **Deep Explanation:** Each builds directly on our existing IaC templates (`template-backend.yaml` / `template.yaml`) without rewriting the architecture.  
- **CampusPulse Example:** `template-backend.yaml` already parameterizes `Environment=prod`, `CorsAllowedOrigin`, and `DeletionProtectionEnabled` / PITR.  
- **Follow-up:** *Why wasn't WAF added already?* AWS WAF costs `$5+/month` base + `$1/rule`, which would exceed our Free Tier budget.
