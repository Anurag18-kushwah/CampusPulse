# CampusPulse Security & DevSecOps Scan Report

**Scan Date:** `2026-12-12`  
**Repository:** `Anurag18-kushwah/CampusPulse` (`main` branch)  
**AWS Account:** `723237626872` (`us-east-1`)

> See also the comprehensive 15-point audit in [Security & DevSecOps Evidence](security-evidence.md).

---

## 1. Secret & Credential Scanning

- **Command Executed:** `git grep -n -E "AKIA[0-9A-Z]{16}|ASIA[0-9A-Z]{16}|aws_secret_access_key|SecretAccessKey|BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY|ghp_[0-9A-Za-z]{36}|github_pat_[0-9A-Za-z_]+" -- ':!docs/*' ':!*.md' ':!.github/workflows/deploy-source.yml'`
- **Result:** **0 matches** (exit code `1`).
- **Environment File Hygiene:** `.gitignore` ignores `.env`, `.env.local`, `.env.*` (with `!.env.example` and `!frontend/.env.example` exceptions). `git ls-files` confirms only `frontend/.env.example` is tracked.
- **GitHub Auth:** Primary CI/CD uses **GitHub Actions OIDC** (`token.actions.githubusercontent.com` -> `CampusPulse-GitHubActions-SourceRole`) with `id-token: write` and **zero long-lived AWS IAM access keys or GitHub PATs** stored in GitHub Secrets or CloudFormation.

---

## 2. Dependency Vulnerability Audit (`npm audit`)

### Backend (`backend/package.json`)
- **Production Runtime (`npm audit --omit=dev`):** **0 vulnerabilities** (`0` critical, `0` high).
  - Resolved `GHSA-mrhx-c7xc-m3w5` by upgrading `zod` from `3.25.76` to `^4.6.7`, updating `backend/shared/errorHandler.js` (`err.issues`) and `backend/shared/validation.js` (Zod v4 `error` handlers), and re-verifying all 21/21 backend unit/integration tests.
- **Full `npm audit` Findings (including `devDependencies`):** `3 vulnerabilities (1 moderate, 2 critical)` — `vitest` / `tinypool <= 2.1.1` (Critical) and `@vitest/mocker <= 4.1.11` (Moderate), which are test-runner devDependencies excluded from `sam build` Lambda packages.

### Frontend (`frontend/package.json`)
- **Production Runtime (`npm audit --omit=dev`):** **0 vulnerabilities**.
- **Full `npm audit` Findings (`devDependencies` only):** `3 vulnerabilities (1 moderate, 2 critical)` — `vitest` / `tinypool <= 2.1.1` and `@vitest/mocker <= 4.1.11`, excluded from `vite build` browser bundles.

---

## 3. IAM Least-Privilege & Encryption Controls

| Control | Implementation | Verification |
|---|---|---|
| **Permissions Boundary** | `CampusPulse-Deployer-PermissionsBoundary` attached to `CampusPulse-CloudFormation-DeployRole` | Explicitly `Deny`s `iam:CreateRole`, `iam:PutRolePolicy`, `iam:AttachRolePolicy`, `cloudformation:DeleteStack`. Verified on `campuspulse-iam-bootstrap`. |
| **Per-Lambda Isolation** | 5 dedicated IAM roles (`CreateFeedback`, `GetFeedback`, `UpdateFeedback`, `DeleteFeedback`, `GetAnalytics`) | Verified live via `aws lambda get-function-configuration`. |
| **Encryption at Rest** | DynamoDB KMS SSE (`alias/aws/dynamodb`, `02217cdd-2f27-42ca-bd5d-4709e37f6eb2`); S3 `PipelineArtifactsBucket` `AES256` | Verified live via `aws dynamodb describe-table` and `aws s3api get-bucket-encryption`. |
| **Encryption in Transit** | HTTPS enforced on API Gateway (`dlrsvully7`) and Amplify Hosting (`https://main.daho2asq5lw8c.amplifyapp.com`) | Verified live HTTPS `200` / `401` responses. |
| **API Auth & RBAC** | Cognito `AllowAdminCreateUserOnly: true`, API Gateway `CognitoAuthorizer`, Lambda `authorizeAdmin()` `"Admin"` group check | Verified unauthenticated `GET /feedback` and `GET /analytics` return HTTP `401`; non-Admin returns `403` in unit tests. |
