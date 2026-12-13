# CampusPulse — Security & DevSecOps Evidence Report

**Audit Date:** `2026-12-13`  
**Repository:** `https://github.com/Anurag18-kushwah/CampusPulse` (`main`)  
**AWS Account:** `723237626872` | **Region:** `us-east-1`

---

## 1. 15-Point Security & DevSecOps Audit Summary

| # | Security Area | Status | Verified Implementation & AWS / File Evidence | Notes / Trade-offs |
|---|---|---|---|---|
| **1** | **IAM Least Privilege** | **Verified** | • `infrastructure/bootstrap-roles.yaml` (`campuspulse-iam-bootstrap`, `UPDATE_COMPLETE`) pre-creates 5 per-function Lambda roles:<br>  - `CampusPulse-Lambda-CreateFeedback-Role`: `dynamodb:PutItem` only<br>  - `CampusPulse-Lambda-GetFeedback-Role`: `dynamodb:GetItem` + `dynamodb:Query` on `index/*` only (no `Scan`)<br>  - `CampusPulse-Lambda-UpdateFeedback-Role`: `dynamodb:UpdateItem` only<br>  - `CampusPulse-Lambda-DeleteFeedback-Role`: `dynamodb:DeleteItem` only<br>  - `CampusPulse-Lambda-GetAnalytics-Role`: `dynamodb:Query` on `index/EntityCreatedAtIndex` only<br>• `CampusPulse-CodeDeploy-Lambda-Role` holds `AWSCodeDeployRoleForLambda` + `sns:Publish` scoped to `CampusPulse-Alerts-*`.<br>• `CampusPulse-CloudFormation-DeployRole` attaches `CampusPulse-Deployer-PermissionsBoundary` explicitly `Deny`ing `iam:CreateRole`, `iam:PutRolePolicy`, `iam:AttachRolePolicy`, `sts:AssumeRole`, `cloudformation:DeleteStack`. | Verified live Lambda & CodeDeploy role ARNs via AWS CLI (`d-XF5F02XBN`..`d-L3XYD9XBN` and `d-T227E8XBN`). |
| **2** | **GitHub Actions OIDC Auth** | **Verified** | • `infrastructure/pipeline.yaml` creates `GitHubOIDCProvider` (`https://token.actions.githubusercontent.com`, `aud: sts.amazonaws.com`) and `CampusPulse-GitHubActions-SourceRole`.<br>• Trust policy restricts `StringEquals` on `aud` and `sub` to `Anurag18-kushwah/CampusPulse` (`main` and `environment:production`). | Permissions scoped to `source/CampusPulse.zip`, `sam-artifacts/*`, `CampusPulse-CICD-Pipeline` (`StartPipelineExecution`, `GetPipelineExecution`, `GetPipelineState`, `ListActionExecutions`), `campuspulse-dev`/`prod` CFN stacks, `daho2asq5lw8c` Amplify app, and `CampusPulse-*-dev` Lambdas. Unused `codebuild:*` permissions removed from `CampusPulse-CodePipeline-Role`. |
| **3** | **No Long-Lived AWS Keys in GitHub** | **Verified** | • `.github/workflows/deploy-source.yml` and `.github/workflows/deploy-prod.yml` use `aws-actions/configure-aws-credentials@v4` with `id-token: write` (`role-to-assume`). Zero `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` secrets used. | Verified in workflow YAML files. |
| **4** | **No Hard-Coded Credentials** | **Verified** | • `git grep -n -E "AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|aws_secret_access_key|SecretAccessKey|BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|ghp_[0-9A-Za-z]{36}|github_pat_[0-9A-Za-z_]+" -- ':!docs/*' ':!*.md' ':!.github/workflows/deploy-source.yml'` exited `1` (**0 matches**).<br>• `git ls-files` for `.env*` returned only `frontend/.env.example`. | `.gitignore` excludes `.env`, `.env.*`, `*.pem`, `*.key`, `secrets.json`. |
| **5** | **Cognito Auth & Admin RBAC** | **Verified** | • `CampusPulseUserPool` (`us-east-1_ICVNRZevu`): `AllowAdminCreateUserOnly: true` (no public signup), password policy min 8 chars + upper/lower/number/symbol.<br>• API Gateway `CognitoAuthorizer` validates JWT on `/feedback` (`GET`) and `/feedback/{id}` (`GET`/`PUT`/`DELETE`) and `/analytics` (`GET`).<br>• Lambda `authorizeAdmin()` (`backend/shared/auth.js`) verifies `"Admin"` in `cognito:groups` (`403` for non-admin, `401` for missing/invalid token). | Live `OPTIONS /feedback` = `200`, unauth `GET /feedback` = `401`, unauth `GET /analytics` = `401` verified on `2026-12-12`. Unit tests verify `403` non-admin block. |
| **6** | **HTTPS / TLS in Transit** | **Verified** | • Frontend served exclusively over HTTPS via AWS Amplify Hosting (`https://main.daho2asq5lw8c.amplifyapp.com`).<br>• API served over HTTPS via API Gateway (`https://dlrsvully7.execute-api.us-east-1.amazonaws.com/dev`). | `template.yaml` CloudFront config also enforces `ViewerProtocolPolicy: redirect-to-https`. |
| **7** | **Encryption at Rest** | **Verified** | • DynamoDB `CampusPulse-Feedback-dev`: `SSEStatus: ENABLED`, `SSEType: KMS` (`arn:aws:kms:us-east-1:723237626872:key/02217cdd-2f27-42ca-bd5d-4709e37f6eb2`, `alias/aws/dynamodb`).<br>• S3 `campuspulse-pipeline-artifacts-723237626872-us-east-1`: `SSEAlgorithm: AES256`, `BlockPublicAcls/Policy/IgnorePublicAcls/RestrictPublicBuckets` all `true`. | Verified live via `aws dynamodb describe-table` and `aws s3api get-bucket-encryption` + `get-public-access-block`. |
| **8** | **KMS Usage & Key Policy** | **Evaluated (AWS-Managed Keys)** | • `aws kms list-aliases` shows AWS-managed keys `alias/aws/dynamodb` and `alias/aws/s3` (`$0/mo`).<br>• Zero customer-managed KMS keys (CMKs) created. | **AWS-Managed vs CMK:** AWS-managed keys automatically encrypt DynamoDB/S3 at rest at `$0/month` with AWS-controlled rotation/policy. A CMK adds `$1.00/month` per key plus API request charges and is only needed for cross-account sharing or custom key-policy rotation compliance. |
| **9** | **Secrets Manager / SSM Parameter Store** | **Evaluated (Not Needed Currently)** | • `aws secretsmanager list-secrets` returned `[]`; `aws ssm describe-parameters` returned `[]`.<br>• Lambda environment variables contain only non-secret identifiers (`FEEDBACK_TABLE_NAME`, `COGNITO_USER_POOL_ID`, `COGNITO_CLIENT_ID`, `ADMIN_GROUP_NAME`, `CORS_ALLOWED_ORIGIN`, `ENVIRONMENT`, `NODE_OPTIONS`). | **Decision:** No third-party API keys or DB passwords exist in CampusPulse. Moving public Cognito IDs or table names into Secrets Manager (`$0.40/secret/mo`) adds cost with zero security gain. If a secret `ANONYMIZATION_SALT` or external webhook secret is ever introduced, store it in **SSM Parameter Store Standard SecureString (`$0.00`)** or **Secrets Manager (`$0.40/mo` with rotation)**. |
| **10** | **Dependency Vulnerability Scanning (`npm audit`)** | **Verified (0 Prod Vulns)** | • **Frontend production (`npm audit --omit=dev`):** **0 vulnerabilities** (`exit 0`).<br>• **Backend production (`npm audit --omit=dev`):** **0 vulnerabilities** (`exit 0`) — upgraded `zod` to `^4.6.7`, resolving `GHSA-mrhx-c7xc-m3w5`.<br>• **Dev-only findings (`npm audit` full):** Both backend and frontend report `vitest` / `tinypool <=2.1.1` (2 critical) and `@vitest/mocker` (1 moderate) — dev/test runner only, excluded from `sam build` and `vite build` bundles. | `backend/shared/errorHandler.js` (`err.issues`) and `backend/shared/validation.js` (Zod v4 `error` callbacks) verified against all 21/21 backend tests. |
| **11** | **Static Code & Security Scanning** | **Verified** | • `backend`: `npm run lint` (`eslint .`) passed (0 errors).<br>• `frontend`: `npm run lint` (`eslint .`) passed (0 errors).<br>• `sam validate -t infrastructure/template-backend.yaml --lint` & `sam validate -t infrastructure/template.yaml --lint` passed.<br>• `aws cloudformation validate-template` passed on `pipeline.yaml` & `bootstrap-roles.yaml`. | Executed on `2026-12-12`. |
| **12** | **GitHub Repository Secret Scanning** | **Verified** | • Automated secret regex scan in CI ([`.github/workflows/deploy-source.yml`](../.github/workflows/deploy-source.yml) line 118) runs on every `main` push and fails the pipeline if any key pattern or `frontend/.env.local` is present. | Verified `0` matches locally and in GitHub Actions run `48971090811`. |
| **13** | **API Input Validation & Sanitization** | **Verified** | • `backend/shared/validation.js` enforces strict Zod schemas (`createFeedbackSchema`, `updateFeedbackSchema`, `feedbackIdSchema`, `listFeedbackQuerySchema`).<br>• `backend/shared/sanitize.js` strips control chars (`< 32` / `127`) and HTML tags (`<[^>]*>`) before length validation; hashes `studentId` with SHA-256 (`anon_<16-hex>`). | `POST /feedback` returns `400 Validation failed` with field-level details on invalid payloads (verified in unit tests and live API). |
| **14** | **CORS Configuration** | **Verified** | • API Gateway (`template-backend.yaml` / `template.yaml`) sets `AddDefaultAuthorizerToCorsPreflight: false` so `OPTIONS` preflight succeeds (`200`), and configures `DEFAULT_4XX` / `DEFAULT_5XX` GatewayResponses with `CorsAllowedOrigin`.<br>• `backend/shared/response.js` adds `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`, and CORS headers. | In `dev`, `CorsAllowedOrigin` is `*` for local + Amplify testing; in `prod`, restrict `CorsAllowedOrigin` parameter to the exact production frontend origin (`https://...`). |
| **15** | **CloudWatch Log Exposure & Retention** | **Verified** | • `backend/shared/logger.js` recursively redacts `authorization`, `password`, `token`, `idtoken`, `accesstoken`, `refreshtoken`, `comments`, `studentid`, and `secret` to `"[REDACTED]"`.<br>• API Gateway stage `dev` has `dataTraceEnabled: false` (never logs full HTTP request/response bodies).<br>• All 5 Lambda log groups enforce `RetentionInDays: 14` (`dev`) / `30` (`prod`). | Verified live via `aws apigateway get-stage` and `aws logs describe-log-groups`. |

---

## 2. Raw Verification Command Outputs (`2026-12-12`)

```text
=== Secret Scan ===
$ git grep -n -E "AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|aws_secret_access_key|SecretAccessKey|BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|ghp_[0-9A-Za-z]{36}|github_pat_[0-9A-Za-z_]+" -- ':!docs/*' ':!*.md' ':!.github/workflows/deploy-source.yml'
(exit 1 -> 0 matches)

=== Tracked .env files ===
$ git ls-files | Select-String '\.env'
frontend/.env.example

=== Backend npm audit --omit=dev ===
found 0 vulnerabilities (zod@^4.6.7 resolves GHSA-mrhx-c7xc-m3w5)

=== Frontend npm audit --omit=dev ===
found 0 vulnerabilities

=== AWS KMS / Secrets Manager / SSM ===
$ aws kms list-aliases --region us-east-1
alias/aws/dynamodb -> 02217cdd-2f27-42ca-bd5d-4709e37f6eb2
alias/aws/s3       -> 212d41f8-f55f-4e5d-82d2-7adb5a781f55
$ aws secretsmanager list-secrets --region us-east-1 -> []
$ aws ssm describe-parameters --region us-east-1 -> []
```
