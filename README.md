# CampusPulse — Serverless Student Feedback & Analytics Platform

**Use Case:** `UC06 — Serverless REST API with Canary Releases` (`IT317E DevOps Engineering`)  
**Live Frontend (AWS Amplify Hosting):** https://main.daho2asq5lw8c.amplifyapp.com  
**Live API Gateway Endpoint (`/dev`):** https://dlrsvully7.execute-api.us-east-1.amazonaws.com/dev

**CampusPulse** is a full-stack serverless AWS application built with **React + Vite + Tailwind CSS**, **Node.js 22.x AWS Lambda**, **Amazon API Gateway**, **Amazon DynamoDB**, **Amazon Cognito**, **AWS Amplify Hosting**, **AWS SAM / CloudFormation**, **GitHub Actions (OIDC)**, **AWS CodePipeline**, **AWS CodeDeploy (`Canary10Percent5Minutes`)**, **Amazon CloudWatch**, and **Amazon SNS**.

---

## 1. Problem Statement & Key Features

Departments need to collect candid student course/faculty feedback and analyze trends without maintaining always-on servers or risking downtime during API releases.

- **Public Student Role (`/feedback`):** No registration required; subject/faculty selection, 1–5 star rating, Zod schema validation (`400` on invalid input), HTML/control-character sanitization, and optional SHA-256 `studentId` anonymization (`anon_<16-hex>`).
- **Protected Admin Role (`/admin/*`):** Amazon Cognito SRP authentication with `Admin` group RBAC enforced at both API Gateway (`CognitoAuthorizer` -> `401`) and Lambda (`authorizeAdmin()` -> `403`).
- **GSI-Backed CRUD & Analytics (`/admin/feedback`, `/admin/analytics`):** Single-table DynamoDB (`CampusPulse-Feedback-dev`) with 3 GSIs (`EntityCreatedAtIndex`, `SubjectCreatedAtIndex`, `FacultyCreatedAtIndex`), cursor pagination (`nextToken`), and Recharts analytics.
- **Zero-Downtime Canary Releases:** Immutable Lambda versions behind `:live` aliases deployed via AWS CodeDeploy `CodeDeployDefault.LambdaCanary10Percent5Minutes` (`90/10` traffic shift for 5 minutes) with automated CloudWatch alarm rollback and confirmed SNS email notifications.

---

## 2. Architecture Diagram

Editable source: [`docs/architecture-diagram.mmd`](docs/architecture-diagram.mmd) | Detailed breakdown: [`docs/architecture.md`](docs/architecture.md)

```mermaid
flowchart LR
    Student[Student Browser] -->|HTTPS| Amp[AWS Amplify Hosting\nmain.daho2asq5lw8c.amplifyapp.com]
    Admin[Admin Browser] -->|HTTPS| Amp
    Admin -->|SRP Auth -> JWT| Cognito[Amazon Cognito\nus-east-1_ICVNRZevu + Admin Group]
    Student -->|POST /feedback| APIGW[API Gateway REST API\ndlrsvully7 /dev]
    Admin -->|GET/PUT/DELETE + Bearer JWT| APIGW
    APIGW -->|CognitoAuthorizer| Cognito
    APIGW -->|:live Aliases| Lambdas[5 Node.js 22.x Lambdas]
    Lambdas --> DDB[(DynamoDB + 3 GSIs\nKMS SSE)]
    Lambdas --> CW[CloudWatch Logs, 8 Alarms,\nDashboard & X-Ray]
    CW -->|ALARM_ACTIVE| CD[AWS CodeDeploy\nCanary10Percent5Minutes]
    CW -->|Alert| SNS[Amazon SNS\nConfirmed Email]
    GHA[GitHub Actions OIDC] -->|sam build & package -> S3 ZIP| S3[(S3 Artifact Bucket\nAES256 + Versioned)]
    GHA -->|StartPipelineExecution| CP[AWS CodePipeline\n1. Source S3 -> 2. DeployDev CFN]
    CP --> CD
```

*Networking note:* CampusPulse runs without a custom VPC or NAT Gateway (`~$32.85/month` saved) because DynamoDB, Cognito, API Gateway, and CloudWatch are managed HTTPS services and Lambda executes inside AWS-managed multi-AZ microVMs ([Well-Architected justification](docs/well-architected-mapping.md)).

---

## 3. AWS Services & Purpose

| AWS Service | Purpose |
|---|---|
| **AWS Amplify Hosting** | Public HTTPS React SPA distribution (`daho2asq5lw8c`) |
| **Amazon API Gateway** | REST API (`/feedback`, `/feedback/{id}`, `/analytics`), Cognito Authorizer, throttling (`25 RPS / 50 burst`) |
| **AWS Lambda** | 5 single-purpose Node.js 22.x functions (`256 MB`) with immutable versions and `:live` aliases |
| **Amazon DynamoDB** | `CampusPulse-Feedback-dev` (`PAY_PER_REQUEST`, 3 GSIs, AWS-managed KMS SSE) |
| **Amazon Cognito** | Admin user pool (`AllowAdminCreateUserOnly: true`), password policy, `Admin` group |
| **AWS SAM & CloudFormation** | Declarative IaC (`bootstrap-roles.yaml`, `template-backend.yaml`, `template.yaml`, `pipeline.yaml`) |
| **AWS CodePipeline + S3** | CodeBuild-free deployment pipeline (`Source` -> `DeployDev` CloudFormation `CREATE_UPDATE`) |
| **AWS CodeDeploy** | `CodeDeployDefault.LambdaCanary10Percent5Minutes` + `ALARM_ACTIVE` automatic rollback |
| **Amazon CloudWatch & SNS** | `CampusPulse-dev` dashboard, 8 metric alarms, 14-day log groups, X-Ray, confirmed SNS alerts |

---

## 4. Prerequisites & Repository Structure

- **Prerequisites:** Node.js `22+`, Python `3.12+`, AWS CLI `v2`, AWS SAM CLI, Git.
- **Structure:**
  - `frontend/` — React + Vite + Tailwind + Amplify Auth + Recharts SPA
  - `backend/` — 5 Lambda handlers (`createFeedback`, `getFeedback`, `updateFeedback`, `deleteFeedback`, `getAnalytics`) + `shared/`
  - `infrastructure/` — `template-backend.yaml`, `template.yaml`, `pipeline.yaml`, `bootstrap-roles.yaml`, `samconfig.toml`, `params/`, `policies/`
  - `tests/` — Backend Vitest unit/integration suites (`tests/unit/backend/`, `tests/integration/`)
  - `scripts/` — `validate-and-deploy.ps1`, `post-deploy-verify.ps1`, `verify-api.ps1`, `verify-admin-live.ps1`, `canary-demo.ps1`, `custom-lambda-canary.sh`, `cleanup-after-demo.ps1`
  - `docs/` — Gap audit, architecture, monitoring, cost estimate, security evidence, Postman collection, viva guide

---

## 5. Local Setup, Tests & SAM Deployment

### Local Setup & Test Commands
```powershell
# Backend lint & tests (21 tests)
cd backend
npm ci
npm run lint
npm test
npm audit --omit=dev --audit-level=critical

# Frontend lint, tests & production build check (4 tests)
cd ../frontend
npm ci
npm run lint
npm test
npm run build
npm audit --omit=dev --audit-level=critical
```

### Validate, Build, Package & Deploy (SAM)
```powershell
./scripts/validate-and-deploy.ps1 -Environment dev -Region us-east-1
# Add -Deploy to execute sam deploy directly on campuspulse-dev
```

---

## 6. CI/CD Workflow (CodeBuild-Free) & Canary Rollback

1. **GitHub Actions (`.github/workflows/deploy-source.yml`)** authenticates via **OIDC** (`CampusPulse-GitHubActions-SourceRole`, zero IAM keys).
2. **`ci` job:** Runs ESLint, backend & frontend unit/integration tests, Vite build check, YAML/JSON checks, secret scan, `npm audit`, `sam validate --lint`, `sam build`, and `sam package` (producing `packaged-template.yaml` + ZIP in `/tmp/CampusPulse.zip`).
3. **`deploy-dev` job:** Uploads `source/CampusPulse.zip` to `campuspulse-pipeline-artifacts-723237626872-us-east-1`, calls `aws codepipeline start-pipeline-execution` on **`CampusPulse-CICD-Pipeline`** (`Source` -> `DeployDev` native CloudFormation `CREATE_UPDATE`), and waits for that exact execution ID.
4. **Canary & Rollback:** CloudFormation invokes **AWS CodeDeploy (`CodeDeployDefault.LambdaCanary10Percent5Minutes`)** to route 10% of `:live` alias traffic to the new Lambda version for 5 minutes. If any attached CloudWatch Error Alarm triggers (`ALARM_ACTIVE`), CodeDeploy halts and executes `codeDeployRollback` back to 100% of the previous stable version (verified live in `d-T227E8XBN` -> `d-XC0I8UWBN`).
5. **`deploy-frontend` & `canary-and-integration-test`:** Publishes the React build to AWS Amplify (`daho2asq5lw8c`) and runs live HTTPS, CORS, CRUD validation, `401` auth checks, `:live` alias checks, and alarm state verification.

---

## 7. API Endpoints, Cognito Auth & Postman Collection

Collection: [`docs/CampusPulse.postman_collection.json`](docs/CampusPulse.postman_collection.json) (covers `OPTIONS`, `POST 201`, `POST 400`, unauth `401`, Admin `GET` list/filter by Subject & Faculty GSIs, `GET/PUT/DELETE 200`, invalid `PUT 400`, and missing ID `404`).

| Method & Path | Auth | Example / Notes |
|---|---|---|
| `POST /feedback` | Public | `curl -X POST https://dlrsvully7.execute-api.us-east-1.amazonaws.com/dev/feedback -H "Content-Type: application/json" -d '{"subject":"Cloud Computing & DevOps","faculty":"Dr. Ananya Sharma","rating":5,"comments":"Great session."}'` |
| `GET /feedback` | Cognito `Admin` JWT | Supports `?subject=...`, `?faculty=...`, `?limit=15`, `?nextToken=...` |
| `GET /feedback/{id}` | Cognito `Admin` JWT | Returns single feedback item (`404` if absent) |
| `PUT /feedback/{id}` | Cognito `Admin` JWT | Updates rating/comments (`400` on invalid payload) |
| `DELETE /feedback/{id}` | Cognito `Admin` JWT | Deletes record (`404` if absent) |
| `GET /analytics` | Cognito `Admin` JWT | Returns aggregate counts, averages, distributions, and Lambda `runtimeInfo` |

**Cognito Authentication (No Hardcoded Credentials):** Create/manage admin users via `./scripts/create-admin.ps1` (uses Cognito `AdminCreateUser` + `AdminAddUserToGroup` for `Admin`). Obtain a temporary JWT in PowerShell with `aws cognito-idp initiate-auth --auth-flow USER_PASSWORD_AUTH ...` or sign in through `/admin/login`.

---

## 8. Monitoring, Security, Cost & Cleanup

- **Monitoring & Reliability ([`docs/MONITORING_AND_RELIABILITY.md`](docs/MONITORING_AND_RELIABILITY.md)):** 8 CloudWatch alarms (`OK`, `ActionsEnabled: true`), `CampusPulse-dev` dashboard, 14-day redacted Lambda JSON logs, X-Ray tracing, and confirmed SNS email subscription on `CampusPulse-Alerts-dev`.
- **Security ([`docs/security-evidence.md`](docs/security-evidence.md)):** Per-function IAM roles, `CampusPulse-Deployer-PermissionsBoundary`, OIDC CI/CD, TLS 1.2+, DynamoDB KMS SSE (`alias/aws/dynamodb`), S3 `AES256` + Public Access Block, `0` prod `npm audit` vulnerabilities, `0` committed secrets.
- **Cost ([`docs/COST_ESTIMATE.md`](docs/COST_ESTIMATE.md)):** `~$0.00–$0.01/month` within AWS Free Tier (`~$1.00–$1.05/month` post-Free-Tier).
- **Post-Demo Cleanup (Execute ONLY After Final Grading):** Run `./scripts/cleanup-after-demo.ps1` (dry-run by default; pass `-Execute -ConfirmDeleteFeedbackData` after exporting/approving backup to delete Amplify, empty S3, and remove `campuspulse-pipeline` -> `campuspulse-dev` -> `campuspulse-iam-bootstrap`).

---

## 9. Troubleshooting & Verification Evidence

- **Troubleshooting:**
  - *401/403 on Admin API:* Ensure `Authorization: Bearer <IdToken>` (not AccessToken if checking `cognito:groups` claims) and user belongs to Cognito `Admin` group.
  - *CodeBuild Quota `0.0`:* Handled permanently by running build/package in GitHub Actions and keeping `CampusPulse-CICD-Pipeline` CodeBuild-free (`Source` + `DeployDev`).
- **Evidence Documents:**
  - [`docs/FINAL_EVALUATION_GAP_AUDIT.md`](docs/FINAL_EVALUATION_GAP_AUDIT.md)
  - [`docs/cicd-and-canary-evidence.md`](docs/cicd-and-canary-evidence.md)
  - [`docs/DEMO_AND_VIVA.md`](docs/DEMO_AND_VIVA.md)
  - [`docs/final-aws-resource-inventory.md`](docs/final-aws-resource-inventory.md)
