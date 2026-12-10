# CampusPulse — Serverless Student Feedback & Analytics Platform

**CampusPulse** is a full-stack, production-grade AWS DevOps project built with **React + Vite + Tailwind CSS**, **Node.js 22.x AWS Lambda**, **API Gateway**, **DynamoDB**, **Cognito**, **S3 + CloudFront (OAC)**, **AWS SAM**, **CodePipeline**, **CodeBuild**, **CodeDeploy (`Canary10Percent5Minutes`)**, **CloudWatch**, and **SNS**.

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

- [Architecture & Data Flow](docs/architecture.md)
- [Deployment & First-Admin Guide](docs/deployment-guide.md)
- [CI/CD Pipeline Guide](docs/ci-cd-guide.md)
- [Canary Deployment & Rollback Demo](docs/canary-deployment.md)
- [Testing & Verification Guide](docs/testing-guide.md)
- [AWS Cost & Free-Tier Guide](docs/cost-guide.md)
- [32 Technical Viva Questions & Answers](docs/viva-questions.md)
- [Project Progress Report](docs/PROGRESS.md)

---

## Screenshots & Live Verification Evidence

*(Populate after deploying `campuspulse-dev` and `campuspulse-prod` stacks with user approval)*
- [ ] Student Feedback Submission Confirmation
- [ ] Admin Dashboard & Recharts Analytics
- [ ] CodePipeline 6-Stage Execution + Manual Approval
- [ ] CodeDeploy `Canary10Percent5Minutes` 90%/10% Alias Traffic Split
- [ ] CloudWatch Alarm & Automatic Rollback + SNS Email Notification
