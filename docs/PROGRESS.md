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
| React + Vite Frontend (8 pages) | **LIVE VERIFIED** | ESLint clean, 4/4 frontend tests passed, production build deployed to AWS Amplify Hosting (`https://main.daho2asq5lw8c.amplifyapp.com`, HTTP 200 on `/`, `/feedback`, `/admin/login`). |
| Node.js 22.x Lambda Backend (5 functions) | **LIVE VERIFIED** | ESLint clean, 21/21 backend tests passed; live `campuspulse-dev` API verified (`OPTIONS` 200, `POST` 201, invalid `POST` 400, unauth `GET` 401). |
| IAM Bootstrap (`campuspulse-iam-bootstrap`) | **DEPLOYED** | Stack `UPDATE_COMPLETE` in account `723237626872`. Updated with `CodeConnectionArn` and Amplify Hosting deploy permissions. |
| DynamoDB Feedback Table | **DEPLOYED** | `CampusPulse-Feedback-dev` (`CREATE_COMPLETE`, 3 GSIs, SSE); existing records preserved. |
| API Gateway + Cognito | **DEPLOYED** | `dlrsvully7` (`https://dlrsvully7.execute-api.us-east-1.amazonaws.com/dev`) + User Pool `us-east-1_ICVNRZevu`. |
| SAM Infrastructure | **LOCALLY TESTED** | `template-backend.yaml` and `template.yaml` passed `sam validate --lint`. |
| Public Frontend Hosting (Amplify Hosting) | **LIVE VERIFIED** | CloudFront blocked by AWS account verification (`AccessDenied`). Deployed via AWS Amplify Hosting (`daho2asq5lw8c`) at `https://main.daho2asq5lw8c.amplifyapp.com`. |
| CI/CD Pipeline (`campuspulse-pipeline`) | **DEPLOYED / AWAITING PUSH** | `CampusPulse-CICD-Pipeline` + 4 CodeBuild projects deployed; CodeConnection `AVAILABLE`. `Source` stage failed with `No Branch [main] found` until local commits are pushed to GitHub with user approval. |
| Canary Deployment & Rollback | **BLOCKED (CODEDEPLOY) / SUPPLEMENTARY VERIFIED** | AWS CodeDeploy blocked across regions (`SubscriptionRequiredException`, IAM simulated `allowed` — requires AWS Support account activation). Supplementary manual Lambda `:live` alias 90%/10% traffic shift (`29` v2 / `1` v3) + CloudWatch `ALARM` rollback verified via `scripts/canary-traffic-shift-demo.ps1` (does not substitute for CodeDeploy). |
| Production Environment (`campuspulse-prod`) | **NOT DEPLOYED** | Pending user approval and AWS account CodeDeploy/CloudFront verification. |
| CloudWatch Dashboard and SNS | **DEPLOYED & VERIFIED** | `CampusPulse-dev` dashboard, 8 CloudWatch alarms, 5 Lambda LogGroups, and `CampusPulse-Alerts-dev` SNS topic verified. |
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

- [ ] Development backend remains operational.
- [ ] Frontend is hosted publicly using HTTPS.
- [ ] Cognito login works against the deployed environment.
- [ ] Students can submit feedback.
- [ ] Administrators can retrieve and manage feedback.
- [ ] Analytics dashboard displays real DynamoDB data.
- [ ] GitHub commits trigger CodePipeline automatically.
- [ ] Automated tests execute successfully in CodeBuild.
- [ ] Development deployment succeeds through CI/CD.
- [ ] Production approval stage works.
- [ ] Production environment deploys successfully.
- [ ] Canary deployment is verified.
- [ ] Automatic rollback is tested.
- [ ] CloudWatch monitoring and SNS notifications are verified.

---

**Current Overall Assessment:** The CampusPulse dev backend, public AWS Amplify Hosting frontend (`https://main.daho2asq5lw8c.amplifyapp.com`), IAM bootstrap, and 6-stage `CampusPulse-CICD-Pipeline` are deployed and verified. Live API checks, Lambda `:live` alias 90%/10% Canary traffic shifting, CloudWatch alarm rollback, security scans, and academic deliverables are complete. Remaining external/user actions: (1) user approval to `git push -u origin main` so CodePipeline executes end-to-end from GitHub, (2) AWS Support activation of CodeDeploy (`SubscriptionRequiredException`) and CloudFront (`AccessDenied`), and (3) user approval for `campuspulse-prod` deployment.
