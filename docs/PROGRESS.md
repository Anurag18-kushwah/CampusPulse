# CampusPulse Project Progress Report

**Last Updated:** 2026-12-12
**Target Region:** `us-east-1`
**AWS Account ID:** `723237626872`
**IAM Identity:** `arn:aws:iam::723237626872:user/CampusPulse-Admin`

---

## Status Legend

- **IMPLEMENTED**: Source code exists in the repository.
- **LOCALLY TESTED**: Local lint, unit/integration tests, or build passed.
- **CONFIGURED**: Infrastructure/IaC template and parameters are defined and validated.
- **DEPLOYED**: AWS resource exists and is verified in account `723237626872`.
- **LIVE VERIFIED**: Actual public HTTPS frontend and backend APIs tested end-to-end.
- **BLOCKED**: External permission, account verification, OAuth authorization, or human approval prevents execution.
- **NOT DEPLOYED**: Resource has not yet been created in AWS.

---

## Summary Status

| Component / Phase | Status | Notes |
|---|---|---|
| React + Vite Frontend (8 pages) | **LIVE VERIFIED** | ESLint clean (0 errors), 4/4 frontend tests passed, Vite build succeeded; live Amplify Hosting (`https://main.daho2asq5lw8c.amplifyapp.com`) verified across desktop & mobile (`/`, `/feedback` live submission `9df7e6fa-9521-4936-9800-520552399f9c`, `/admin/login`, `/admin/dashboard` redirect) with 0 console errors. |
| Node.js 22.x Lambda Backend (5 functions) | **LIVE VERIFIED** | ESLint clean (0 errors), 21/21 backend tests passed; live `campuspulse-dev` API verified for both public/unauth (`OPTIONS` 200, `POST` 201, invalid `POST` 400, unauth `401`) and **authenticated Cognito `USER_PASSWORD_AUTH` Admin CRUD** (`POST`, `GET` list, `GET` by ID, `PUT`, `GET /analytics` `totalFeedback=9`, `averageRating=4.89`, `DELETE` cleanup of `e3aecbb3-0963-4b8e-996f-d7c67df237ca`; existing data untouched). |
| IAM Bootstrap (`campuspulse-iam-bootstrap`) | **DEPLOYED** | Stack `UPDATE_COMPLETE` in account `723237626872`. `CampusPulse-CodePipeline-Role` and `CampusPulse-GitHubActions-SourceRole` configured with least privilege. |
| DynamoDB Feedback Table | **DEPLOYED** | `CampusPulse-Feedback-dev` (`ACTIVE`, `PAY_PER_REQUEST`, 3 `ACTIVE` GSIs, SSE); existing records preserved untouched after test cleanup. |
| API Gateway + Cognito | **LIVE VERIFIED** | `dlrsvully7` (`https://dlrsvully7.execute-api.us-east-1.amazonaws.com/dev`) + User Pool `us-east-1_ICVNRZevu` (`Admin` group); live `USER_PASSWORD_AUTH` Admin sign-in & JWT API authorization verified end-to-end. |
| SAM Infrastructure | **DEPLOYED (DEV)** | `template-backend.yaml` and `template.yaml` passed `sam validate --lint` and `sam build`; `campuspulse-dev` (`UPDATE_COMPLETE`) deployed via GitHub Actions SAM CI/CD. |
| Public Frontend Hosting (Amplify Hosting) | **LIVE VERIFIED** | CloudFront blocked by AWS account verification (`AccessDenied`). Deployed via AWS Amplify Hosting (`daho2asq5lw8c`, Job `2` `SUCCEED`) at `https://main.daho2asq5lw8c.amplifyapp.com`. |
| CI/CD Pipeline (GitHub Actions + `campuspulse-pipeline`) | **GITHUB ACTIONS VERIFIED / CODEBUILD QUOTA=0** | **Primary GitHub Actions CI/CD (`48971090811`):** All 5 jobs **SUCCESS** (CI, S3 Source Sync, Dev SAM Deploy, Amplify Publish, Custom Canary + Integration Tests). **CodePipeline (`2a03ded0-748a-4753-bece-bb24e6438dd5`):** `Source` **SUCCEEDED** via S3 + EventBridge; `BuildAndTest` blocked by AWS account CodeBuild concurrency quota `0.0` (`L-9D07B6EF`). |
| Canary Deployment & Rollback | **CUSTOM CANARY VERIFIED / CODEDEPLOY BLOCKED** | AWS CodeDeploy blocked in `us-east-1` (`SubscriptionRequiredException`, requires AWS Support). **Custom Native Lambda Weighted-Alias Canary (`scripts/custom-lambda-canary.sh`):** Verified live on `CampusPulse-GetAnalytics-dev:live` (`90% v3` / `10% v4`, 30 invocations `27 v3 / 3 v4`, alarms `OK`, promoted `100% v4`) plus controlled CloudWatch `ALARM` rollback (`90/10` -> `ALARM` -> `100% v3` -> `OK`). |
| Production Environment (`campuspulse-prod`) | **NOT DEPLOYED** | Pending user approval and AWS account CodeDeploy/CloudFront verification. |
| CloudWatch Dashboard and SNS | **DEPLOYED & VERIFIED** | `CampusPulse-dev` dashboard, 8 CloudWatch alarms (`OK`), 5 Lambda LogGroups (14d retention, active streams/metrics) verified; `CampusPulse-Alerts-dev` and `CampusPulse-Pipeline-Approvals` SNS topics exist (currently 0 email subscriptions attached). |
| Documentation & Academic Deliverables | **IMPLEMENTED** | Architecture, UC06 evaluation mapping (`docs/uc06-evaluation-evidence.md`), security report (`docs/security-scan-report.md`), Postman collection (`docs/CampusPulse.postman_collection.json`), cost guide, and viva guide complete. |

---

## 1. Verified AWS Deployment Details

**AWS Account:** `723237626872`
**Region:** `us-east-1`
**Dev CloudFormation Stack:** `campuspulse-dev`
**Stack Status:** `CREATE_COMPLETE`

### Deployed Backend Resources

| Resource | Verified Value |
|---|---|
| API Gateway URL | `https://dlrsvully7.execute-api.us-east-1.amazonaws.com/dev` |
| DynamoDB Table | `CampusPulse-Feedback-dev` |
| Cognito User Pool | `us-east-1_ICVNRZevu` |
| Cognito App Client ID | `2gdokq7ddof1c8vqpe96888s88` |
| SNS Alerts Topic | `arn:aws:sns:us-east-1:723237626872:CampusPulse-Alerts-dev` |
| CloudWatch Dashboard | `CampusPulse-dev` |

### API Endpoints

- `POST /feedback` — Submit feedback.
- `GET /feedback` — Retrieve feedback.
- `GET /feedback/{id}` — Retrieve a feedback record.
- `PUT /feedback/{id}` — Update a feedback record.
- `DELETE /feedback/{id}` — Delete a feedback record.
- `GET /analytics` — Retrieve analytics data.

The deployed backend has been tested with feedback submission, feedback retrieval and analytics requests.

---

## 2. Local Development and Testing

### Frontend

- React and Vite application with eight pages.
- ESLint validation completed with zero errors.
- Vitest frontend tests passed: 4/4.
- Production build completed successfully.

### Backend

- Five Node.js 22.x Lambda functions.
- DynamoDB integration.
- Cognito authentication and admin role checks.
- API Gateway integration.
- SNS notifications.
- CloudWatch monitoring configuration.
- Backend tests passed: 21/21 across five test files.

### SAM Validation

The following local validation tasks have passed:

- `sam validate --lint` for the full infrastructure template.
- `sam build` for the full infrastructure template.
- `sam validate --lint` for the backend-only template.
- `sam build` for the backend-only template.

Local validation does not mean every resource in the full template has been deployed to AWS.

---

## 3. Current AWS Blocker: CloudFront Account Verification

**Account:** `723237626872`

### Evidence

The CloudFront preflight check returned:

`AccessDenied: Your account must be verified before you can add new CloudFront resources.`

AWS instructed the account owner to contact AWS Support and include the exact error message.

### Impact

The full infrastructure template provisions:

- `AWS::CloudFront::Distribution`
- `AWS::CloudFront::OriginAccessControl`
- Private S3 frontend bucket.
- CloudFront origin access configuration.
- SPA routing and fallback behavior.

Until CloudFront resource creation is authorized, public frontend hosting cannot be completed using the current CloudFront architecture.

### Required Action

1. Contact AWS Support and request CloudFront account verification.
2. Wait for confirmation that CloudFront resource creation is enabled.
3. Recheck CloudFront permissions before attempting distribution creation.
4. Deploy frontend hosting infrastructure only after validating the deployment plan.

The IAM bootstrap and dev backend are already deployed. They do not need to be recreated to resolve the CloudFront restriction.

---

## 4. CI/CD Implementation Status

The repository contains the following CI/CD components:

- `infrastructure/pipeline.yaml`
- `buildspec.yml`
- `buildspec-integration-test.yml`
- `buildspec-deploy-frontend.yml`
- `infrastructure/params/dev-pipeline.json`
- `infrastructure/params/prod-pipeline.json`

### Intended Pipeline Stages

1. GitHub Source
2. Build and Unit Tests
3. Deploy Development
4. Integration Tests
5. Production Approval
6. Deploy Production

### Pending Tasks

- Correct and verify GitHub owner and repository configuration.
- Create and authorize GitHub CodeConnection.
- Verify CodePipeline and CodeBuild IAM permissions.
- Reconcile backend-only and full infrastructure templates.
- Ensure frontend deployment uses valid S3 bucket and CloudFront distribution outputs.
- Validate pipeline configuration before creating AWS resources.
- Create and execute the pipeline.
- Verify successful development deployment and integration tests.

**Important:** The pipeline is not yet deployed or operational in AWS. Infrastructure definitions and buildspec files alone do not establish a working CI/CD pipeline.

---

## 5. Canary Deployment and Production

The full SAM infrastructure template defines:

- Development deployment preference: `AllAtOnce`.
- Production deployment preference: `Canary10Percent5Minutes`.
- CodeDeploy Lambda deployment integration.
- Deployment failure and rollback alarm configuration.

The production stack `campuspulse-prod` has not yet been created.

Canary deployment is therefore configured in source code but not deployed or live verified.

Before production deployment:

1. Reconcile production parameters with the selected SAM template.
2. Confirm required IAM roles and policies.
3. Verify CodeDeploy deployment configuration.
4. Validate CloudWatch alarms and rollback triggers.
5. Review the CloudFormation change set.
6. Obtain approval before executing production changes.
7. Test deployment and rollback behavior.

---

## 6. Remaining Work

| Priority | Task | Status |
|---|---|---|
| 1 | Correct and validate infrastructure template differences | PENDING |
| 2 | Resolve AWS CloudFront account verification | BLOCKED |
| 3 | Complete private S3 and CloudFront frontend hosting | PENDING |
| 4 | Verify GitHub repository source configuration | PENDING |
| 5 | Create and authorize GitHub CodeConnection | PENDING |
| 6 | Verify CodeBuild and CodePipeline IAM permissions | PENDING |
| 7 | Create and test development CI/CD pipeline | PENDING |
| 8 | Verify frontend deployment and public HTTPS URL | PENDING |
| 9 | Execute integration tests through the pipeline | PENDING |
| 10 | Create production stack after review and approval | PENDING |
| 11 | Test Canary deployment and automatic rollback | PENDING |
| 12 | Perform end-to-end production verification | PENDING |

---

## 7. Final Project Completion Criteria

CampusPulse will be considered fully deployed only after all of the following are verified:

- [x] Development backend remains operational (`campuspulse-dev`).
- [x] Frontend is hosted publicly using HTTPS (`https://main.daho2asq5lw8c.amplifyapp.com`).
- [x] Cognito login (`USER_PASSWORD_AUTH`) works against the deployed environment.
- [x] Students can submit feedback (`POST /feedback` `201`, invalid `400`).
- [x] Administrators can retrieve, update, and delete feedback (`POST`, `GET` list, `GET` by ID, `PUT`, `DELETE` of `e3aecbb3-0963-4b8e-996f-d7c67df237ca` verified live; existing data untouched).
- [x] Analytics dashboard & API display real DynamoDB data (`GET /analytics` observed `totalFeedback=9`, `averageRating=4.89`).
- [x] GitHub commits trigger CI/CD automatically (`48971090811` all 5 jobs passed; CodePipeline S3 Source triggered via EventBridge).
- [ ] Automated tests execute successfully in AWS CodeBuild (blocked by AWS account CodeBuild concurrency quota `0.0`; executed cleanly on GitHub Actions runners instead).
- [x] Development deployment succeeds through CI/CD (GitHub Actions `deploy-dev` + `deploy-frontend` + `canary-and-integration-test`).
- [x] Production approval gate is configured (`.github/workflows/deploy-prod.yml` `environment: production` + `CampusPulse-CICD-Pipeline` `ProductionApproval`).
- [ ] Production environment deploys successfully (held intentionally pending manual approval).
- [x] Custom native Lambda weighted-alias canary deployment is verified (`90% v3` / `10% v4` -> `100% v4`; AWS CodeDeploy remains blocked by `SubscriptionRequiredException`).
- [x] Automatic weighted-alias rollback on CloudWatch `ALARM` is tested (`scripts/custom-lambda-canary.sh` controlled simulation).
- [x] CloudWatch monitoring (`CampusPulse-dev`, 8 alarms, 5 log groups) verified; SNS topics exist (email subscription optional).

---

**Current Overall Assessment:** CampusPulse Dev is **fully deployed, tested, and live-verified end-to-end**: public Amplify frontend (`https://main.daho2asq5lw8c.amplifyapp.com`), Dev backend API (`https://dlrsvully7.execute-api.us-east-1.amazonaws.com/dev`), authenticated Cognito `USER_PASSWORD_AUTH` Admin CRUD (`POST`, `GET` list, `GET` by ID, `PUT`, `GET /analytics` `totalFeedback=9` & `averageRating=4.89`, and `DELETE` cleanup of `e3aecbb3-0963-4b8e-996f-d7c67df237ca` with existing data untouched), unified GitHub Actions CI/CD (`48971090811`, all 5 jobs `SUCCESS`), and custom native Lambda weighted-alias canary + controlled CloudWatch `ALARM` rollback. Remaining items are purely AWS account-level service activations (`CodeBuild` concurrency quota `L-9D07B6EF`, `CodeDeploy` `SubscriptionRequiredException`, optional `CloudFront`), optional SNS email subscription, and explicit user approval before any `campuspulse-prod` deployment.
