# CampusPulse Security & DevSecOps Scan Report

**Scan Date:** 2026-12-12  
**Repository:** `Anurag18-kushwah/CampusPulse` (`main` branch)  
**AWS Account:** `723237626872` (`us-east-1`)

---

## 1. Secret & Credential Scanning

- **Command Executed:** `git grep -n -E "AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|aws_secret_access_key|BEGIN (RSA )?PRIVATE KEY"`
- **Result:** **0 matches** (`NO_SECRETS_FOUND`).
- **Environment File Hygiene:** `.gitignore` ignores `.env`, `.env.local`, `.env.*` (with `!.env.example` and `!frontend/.env.example` exceptions). `frontend/.env.local` is untracked and never committed or packaged into CodeBuild `SourceArtifact`.
- **GitHub Auth:** Uses AWS CodeConnections OAuth (`arn:aws:codeconnections:us-east-1:723237626872:connection/377c22bd-5af9-448e-9aee-315658584757`, status `AVAILABLE`, replacing `e593a685-cf41-4055-8ec6-ad083b244ba1`) — zero GitHub Personal Access Tokens stored in code or CloudFormation.

---

## 2. Dependency Vulnerability Audit (`npm audit`)

### Backend (`backend/package.json`)
- **Production Runtime (`npm audit --omit=dev --audit-level=critical`):** **0 critical** vulnerabilities.
- **Full `npm audit` Findings (including devDependencies):**
  - `zod < 4.6.6` (**High**, `GHSA-mrhx-c7xc-m3w5`): Memory exhaustion risk on oversized constrained collections (CampusPulse bounds all strings with `.max(120)`/`.max(1000)` and arrays are not used in request bodies; major upgrade to Zod v4 deferred to avoid breaking Zod v3 error shape).
  - `vitest` / `tinypool <= 2.1.1` (**Critical**, dev-only) & `@vitest/mocker` (**Moderate**, dev-only): Not bundled into AWS Lambda deployment artifacts (`sam build` installs production dependencies only).

### Frontend (`frontend/package.json`)
- **Production Runtime (`npm audit --omit=dev`):** **0 vulnerabilities**.
- **Full `npm audit` Findings (devDependencies only):**
  - `vitest` / `tinypool <= 2.1.1` (**Critical**, dev-only) & `@vitest/mocker` (**Moderate**, dev-only): Test-runner only; excluded from `vite build` browser bundle.

---

## 3. IAM Least-Privilege & Encryption Controls

| Control | Implementation | Verification |
|---|---|---|
| **Permissions Boundary** | `CampusPulse-Deployer-PermissionsBoundary` attached to `CampusPulse-CloudFormation-DeployRole` | Explicitly `Deny`s `iam:CreateRole`, `iam:PutRolePolicy`, `iam:AttachRolePolicy`, `cloudformation:DeleteStack`. Verified on live stack `campuspulse-iam-bootstrap`. |
| **Per-Lambda Isolation** | 5 dedicated IAM roles (`CreateFeedback`, `GetFeedback`, `UpdateFeedback`, `DeleteFeedback`, `GetAnalytics`) | Verified `CreateFeedback` has `dynamodb:PutItem` only; `GetAnalytics` has `dynamodb:Query` on `EntityCreatedAtIndex` only. |
| **Encryption at Rest** | DynamoDB `SSESpecification: SSEEnabled: true`; S3 `PipelineArtifactsBucket` AES-256 (`SSEAlgorithm: AES256`) | Verified in `template-backend.yaml`, `template.yaml`, and `pipeline.yaml`. |
| **Encryption in Transit** | HTTPS enforced on API Gateway (`https://dlrsvully7.execute-api.us-east-1.amazonaws.com/dev`) and Amplify Hosting (`https://main.daho2asq5lw8c.amplifyapp.com`) | Verified live HTTPS responses (`200` / `201` / `400` / `401`). |
| **API Auth & RBAC** | Cognito `AllowAdminCreateUserOnly: true`, API Gateway `CognitoAuthorizer`, and Lambda `authorizeAdmin()` `Admin` group check | Verified unauthenticated `GET /feedback` and `GET /analytics` return HTTP `401`; non-Admin returns `403` in unit tests. |
