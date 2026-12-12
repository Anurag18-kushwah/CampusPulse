# CampusPulse — Serverless Student Feedback & Analytics Platform

**CampusPulse** is a full-stack, production-grade AWS DevOps project built with **React + Vite + Tailwind CSS**, **Node.js 22.x AWS Lambda**, **API Gateway**, **DynamoDB**, **Cognito**, **AWS Amplify Hosting** (with optional **S3 + CloudFront OAC** in IaC), **AWS SAM**, **CodePipeline**, **CodeBuild**, **CodeDeploy (`Canary10Percent5Minutes`) / Lambda Weighted Aliases**, **CloudWatch**, and **SNS**.

---

## Key Features

- **Public Student Feedback Portal (`/feedback`)**: No mandatory registration; subject/faculty selection, 1–5 star ratings, Zod validation, HTML sanitization, and optional SHA-256 anonymized student IDs.
- **Protected Administrator Console (`/admin/*`)**: Amazon Cognito SRP authentication, password reset, `Admin` group RBAC enforced at both API Gateway and Lambda.
- **Full CRUD & DynamoDB GSI Pagination**: Query feedback by recency, subject, or faculty using `EntityCreatedAtIndex`, `SubjectCreatedAtIndex`, and `FacultyCreatedAtIndex` with continuation tokens (`nextToken`).
- **Interactive Analytics (`/admin/analytics`)**: Recharts visualizations for rating distributions, subject averages, faculty performance, and daily submission trends.
- **Genuine Lambda Canary Deployments**: Production deploys publish immutable Lambda versions, shift 10% of `live` alias traffic for 5 minutes via CodeDeploy, monitor CloudWatch error alarms, automatically roll back on failure, and notify via SNS.

---

## Project Structure

```text
CampusPulse/
├── frontend/                   # React + Vite + Tailwind + Amplify + Recharts SPA
│   ├── src/
│   │   ├── components/         # StarRating, ConfirmDialog, ProtectedRoute, etc.
│   │   ├── config/             # Environment config & academic catalogs
│   │   ├── context/            # AuthContext (Cognito) & ToastContext
│   │   ├── layouts/            # PublicLayout & AdminLayout (responsive sidebar)
│   │   ├── pages/              # 8 application pages
│   │   └── services/           # Axios API clients with JWT interceptor
│   ├── package.json
│   └── vite.config.js
├── backend/                    # Node.js 22.x Lambda functions & shared utilities
│   ├── functions/
│   │   ├── createFeedback/     # POST /feedback (Public)
│   │   ├── getFeedback/        # GET /feedback, GET /feedback/{id} (Admin)
│   │   ├── updateFeedback/     # PUT /feedback/{id} (Admin)
│   │   ├── deleteFeedback/     # DELETE /feedback/{id} (Admin)
│   │   └── getAnalytics/       # GET /analytics (Admin)
│   ├── shared/                 # Auth, DynamoDB client, Zod schemas, sanitization, logger
│   └── package.json
├── infrastructure/
│   ├── template.yaml           # AWS SAM template (API, Lambdas, DDB, Cognito, CF, CW, SNS)
│   ├── pipeline.yaml           # CodeConnections + CodePipeline + CodeBuild + Approval
│   ├── samconfig.toml          # Dev (AllAtOnce) & Prod (Canary10Percent5Minutes) profiles
│   ├── params/                 # dev.json & prod.json CloudFormation parameters
│   └── policies/               # Least-privilege deployer IAM policy reference
├── tests/
│   ├── unit/backend/           # Backend Vitest unit tests
│   └── integration/            # End-to-end backend lifecycle integration tests
├── scripts/                    # create-admin.ps1, canary-demo.ps1, verify-api.ps1
├── docs/                       # Architecture, CI/CD, Canary, Testing, Cost, Viva, Progress
├── buildspec.yml               # CodeBuild lint, test, SAM validate/build/package
└── buildspec-deploy-frontend.yml
```

---

## Quick Start (Local Development & Testing)

### 1. Backend Lint & Tests
```powershell
cd backend
npm install
npm run lint
npm test
```

### 2. Frontend Lint, Tests & Build
```powershell
cd frontend
npm install
npm run lint
npm test
npm run build
```

### 3. AWS SAM Validation & Build
```powershell
sam validate -t infrastructure/template.yaml
sam build -t infrastructure/template.yaml
```

---

## Documentation Index

- [Final 70-Mark Evaluation Matrix](docs/final-evaluation-matrix.md)
- [CI/CD & Native CodeDeploy Canary Evidence](docs/cicd-and-canary-evidence.md)
- [Well-Architected Pillar Mapping & VPC Justification](docs/well-architected-mapping.md)
- [Security & DevSecOps Evidence](docs/security-evidence.md)
- [AWS Resource Inventory, Tag Audit & Cleanup Plan](docs/final-aws-resource-inventory.md)
- [Cost Estimation & Resource Management](docs/cost-estimation.md)
- [Final Teacher Demo Checklist](docs/final-demo-checklist.md)
- [Architecture & Data Flow](docs/architecture.md)
- [UC06 Evaluation Mapping & Evidence](docs/uc06-evaluation-evidence.md)
- [Security & DevSecOps Scan Report](docs/security-scan-report.md)
- [Postman API Collection](docs/CampusPulse.postman_collection.json)
- [IAM Security & Least-Privilege Model](docs/security-and-iam.md)
- [Deployment, Environment & First-Admin Guide](docs/deployment-guide.md)
- [CI/CD Pipeline Guide](docs/ci-cd-guide.md)
- [Canary Deployment & Rollback Demo](docs/canary-deployment.md)
- [Testing & Verification Guide](docs/testing-guide.md)
- [AWS Cost & Free-Tier Guide](docs/cost-guide.md)
- [5–10 Minute Demo Script & Troubleshooting](docs/demo-script.md)
- [32 Technical Viva Questions & Answers](docs/viva-questions.md)
- [Project Progress Report](docs/PROGRESS.md)

---

## Live Deployment & Verification Evidence (`campuspulse-dev`)

- **Public HTTPS Frontend (AWS Amplify Hosting):** `https://main.daho2asq5lw8c.amplifyapp.com`
- **Dev API Gateway Endpoint:** `https://dlrsvully7.execute-api.us-east-1.amazonaws.com/dev`
- **CI/CD Pipeline:**
  - **Primary Working CI/CD (GitHub Actions OIDC):** Run `48971090811` (`https://github.com/Anurag18-kushwah/CampusPulse/actions/runs/48971090811`) — **ALL 5 JOBS PASSED** (CI Quality Gates, S3 Source Sync, Dev SAM Deploy, Amplify Hosting Publish, Custom Weighted-Alias Canary + Live Integration Tests).
  - **AWS CodePipeline (`CampusPulse-CICD-Pipeline`):** S3 Source (`source/CampusPulse.zip` via EventBridge) verified **Succeeded** (`b5728f0b-95b3-4f66-80a3-31898ebaa759`, `2a03ded0-748a-4753-bece-bb24e6438dd5`); `BuildAndTest` blocked by AWS account CodeBuild concurrency quota `0.0` (`L-9D07B6EF`).
- [x] Student Feedback Submission & API Smoke Checks (`200` / `201` / `400` / `401`)
- [x] Authenticated Cognito Admin Live Verification (`USER_PASSWORD_AUTH` + `POST`, `GET` list, `GET` by ID, `PUT`, `GET /analytics` `totalFeedback=9`, `averageRating=4.89`, `DELETE` cleanup of `e3aecbb3-0963-4b8e-996f-d7c67df237ca`; existing data untouched)
- [x] Public HTTPS Frontend Live Browser Verification (`/`, `/feedback`, `/admin/login`, `/admin/dashboard` redirect across desktop & mobile)
- [x] **Native AWS CodeDeploy `CodeDeployDefault.LambdaCanary10Percent5Minutes` Verified Live on `campuspulse-dev`:** 5 `Succeeded` canary deployments (`d-XF5F02XBN`, `d-3DZJ8WP1B`, `d-OBJRK3XBN`, `d-24Z7V4XBN`, `d-L3XYD9XBN`, `90/10` -> `100%` `v4`/`v5`) + controlled `ALARM_ACTIVE` automatic rollback (`d-T227E8XBN` -> `100% v5`)
- [x] Custom Native Lambda `:live` Weighted-Alias Canary Fallback (`scripts/custom-lambda-canary.sh`) & Controlled CloudWatch `ALARM` Rollback
- [x] GitHub Actions CI/CD End-to-End Execution on Dev (`48971090811`)
- [ ] Production Stack (`campuspulse-prod`) (held intentionally pending manual approval)
