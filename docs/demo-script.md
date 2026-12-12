# CampusPulse 5–8 Minute Evaluation Demo Script & Troubleshooting Guide

## Part A: Live Evaluation Demo Script (5–8 Minutes)

### 1. Problem Statement & Architecture Introduction (~1 min)
- **Talk Track**: CampusPulse replaces manual paper/spreadsheet college feedback with an end-to-end serverless AWS platform (`React 19 + Vite 6 + Tailwind v4`, `AWS Amplify Hosting`, `API Gateway REST`, `5 Node.js 22.x Lambdas`, `DynamoDB + 3 GSIs`, `Cognito`, `CloudWatch`, `SNS`, `AWS CodeDeploy Canary10Percent5Minutes`, `GitHub Actions OIDC`, and `S3 + EventBridge + CodePipeline`).
- **Show**: [architecture.md](architecture.md) system & data flow diagrams.

### 2. Public Student Feedback Portal (~1.5 min)
- **Action**: Open the deployed Amplify HTTPS URL (`https://main.daho2asq5lw8c.amplifyapp.com/feedback`).
- **Action**: Select Subject (`Cloud Computing & DevOps`), Faculty (`Dr. Ananya Sharma`), Rating (`5` stars), Comments, and an optional Student Roll Number (`2024CS042`).
- **Expected Result**: Form submits `POST /feedback` without login, displays confirmation card with a generated UUID `feedbackId`, and stores `studentId` as a SHA-256 `anon_<16-hex>` hash (never returned in the response).
- **Action**: Attempt an invalid submission (e.g., empty rating or short comment) to show client + Zod backend validation (`HTTP 400`).

### 3. Protected Admin Login & RBAC (~1 min)
- **Action**: Open `/admin/login` and sign in with the Cognito Admin credentials (`Admin` group).
- **Expected Result**: Amplify Auth performs SRP authentication, verifies `cognito:groups` contains `"Admin"`, and redirects to `/admin/dashboard`.
- **Explain**: Unauthenticated `GET /feedback` or `GET /analytics` returns `HTTP 401` at API Gateway `CognitoAuthorizer`; non-Admin authenticated users receive `HTTP 403` from `authorizeAdmin()`.

### 4. Feedback Management (CRUD + GSI Pagination) (~1.5 min)
- **Action**: Navigate to `/admin/feedback`.
- **Action**: Filter by Subject (`SubjectCreatedAtIndex`), Faculty (`FacultyCreatedAtIndex`), Rating, or Search text, and inspect the record modal (`Eye` icon).
- **Action**: Edit a feedback record (`PUT /feedback/{id}`), save, and verify updated rating/comments persist; delete a test record (`DELETE /feedback/{id}`) and confirm deletion.
- **Expected Result**: Conditional DynamoDB updates/deletes succeed (`HTTP 200`); subsequent lookup of deleted record returns `HTTP 404`.

### 5. Real-Time Analytics Dashboard (~1 min)
- **Action**: Open `/admin/dashboard` and `/admin/analytics`.
- **Expected Result**: Recharts renders Rating Distribution, Subject-wise Average Rating, Faculty Performance, and Daily Submission Trends computed by `GetAnalytics` querying `EntityCreatedAtIndex` with projection.

### 6. Least-Privilege IAM, SAM IaC & CloudWatch Observability (~1 min)
- **Show**: [`infrastructure/bootstrap-roles.yaml`](../infrastructure/bootstrap-roles.yaml) (5 isolated Lambda roles + `CampusPulse-CloudFormation-DeployRole` with `CampusPulse-Deployer-PermissionsBoundary` denying `iam:CreateRole` and `cloudformation:DeleteStack`).
- **Show**: CloudWatch Dashboard (`CampusPulse-dev`), Lambda log groups (`/aws/lambda/CampusPulse-*-dev`), and 8 CloudWatch alarms wired to `CampusPulse-Alerts-dev`.
- **Show**: GitHub Actions OIDC CI/CD (`deploy-source.yml`) + CodePipeline S3/EventBridge trigger (`CampusPulse-CICD-Pipeline`), and native AWS CodeDeploy `Canary10Percent5Minutes` on `campuspulse-dev` (`live` aliases shifting 90/10 with automatic CloudWatch alarm rollback).

---

## Part B: Troubleshooting Guide

| Issue | Likely Cause | Fix |
|---|---|---|
| `AccessDenied` during `sam deploy` | Deployer IAM user lacks permissions or targets `prod` instead of `dev` | Attach `infrastructure/policies/deployer-iam-policy.json` (DEV-only) and ensure `bootstrap-roles.yaml` was deployed by an account admin. |
| `InvalidClientTokenId` / `NoCredentials` | AWS CLI credentials not configured or expired | Run `aws sts get-caller-identity` and configure valid IAM/SSO credentials for account `723237626872`, region `us-east-1`. |
| `401 Unauthorized` on `/feedback` GET or `/analytics` | Missing or expired Cognito ID token, or passing Access Token instead of ID Token | Ensure frontend uses `session.tokens.idToken` (contains `cognito:groups`) and `VITE_COGNITO_USER_POOL_ID` / `CLIENT_ID` match the deployed stack. |
| `403 Forbidden` after Cognito login | User exists in Cognito User Pool but is not in the `Admin` group | Run `aws cognito-idp admin-add-user-to-group --user-pool-id <pool> --username <email> --group-name Admin`. |
| CloudFront returns stale React UI or 404 on refresh | CloudFront cache not invalidated or SPA fallback missing | Run `aws cloudfront create-invalidation --distribution-id <id> --paths "/*"`; verify `CustomErrorResponses` maps 403/404 -> `/index.html` (200). |
| CORS error in browser console | `CORS_ALLOWED_ORIGIN` mismatch or `OPTIONS` blocked by authorizer | Confirm `AddDefaultAuthorizerToCorsPreflight: false` in `template.yaml` and `CorsAllowedOrigin` matches `*` or your CloudFront HTTPS URL. |
| CodePipeline fails at `Source` stage | CodeConnections GitHub connection is `PENDING` | Complete OAuth GitHub App authorization in AWS Console -> Developer Tools -> Connections so status is `Available`. |
| `sam build` fails with `EPERM` on npm cache | Restricted `AppData\Local\npm-cache` path | Set `$env:npm_config_cache` to a writable folder or run outside restricted sandbox. |
