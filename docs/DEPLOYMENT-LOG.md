# CampusPulse Deployment Log

## 2026-12-12 — AWS Account Migration & Preflight (`723237626872`)

### Identity & Account Verification
- **Command:** `aws sts get-caller-identity --region us-east-1`
- **Verified Account:** `723237626872`
- **Verified Identity:** `arn:aws:iam::723237626872:user/CampusPulse-Admin` (`UserId: AIDA2QZCSMP4B64RAWP7I`)
- **Existing AWS State Checked (`us-east-1`):**
  - `aws cloudformation list-stacks` -> `[]` (no existing stacks)
  - `aws cloudfront list-distributions` -> none
  - `aws iam list-roles` (`CampusPulse*`) -> `[]`
  - `aws s3 ls` -> none
  - Attached IAM policies on `CampusPulse-Admin`: `AdministratorAccess`, `IAMUserChangePassword`, `AdministratorAccess-AWSElasticBeanstalk`, `AWSManagementConsoleAdministratorAccess`, `AdministratorAccess-Amplify`, `AWSAuditManagerAdministratorAccess`.

### Phase 1 — Repository & Account Reference Migration
Updated account-specific configuration and reference policies from `731246410146` / `User20-08-2026` to `723237626872` / `CampusPulse-Admin`:
- `infrastructure/samconfig.toml`: Updated `role_arn` for `[dev.deploy.parameters]` and `[prod.deploy.parameters]` to `arn:aws:iam::723237626872:role/CampusPulse-CloudFormation-DeployRole`.
- `infrastructure/policies/deployer-iam-policy.json`: Updated 7 account ARN/bucket references to `723237626872` (`campuspulse-frontend-dev-723237626872-us-east-1`).
- `infrastructure/policies/deployer-cicd-iam-policy.json`: Updated 14 account ARN/bucket references to `723237626872` (`campuspulse-pipeline-artifacts-723237626872-us-east-1`).
- `infrastructure/policies/readonly-inspector-policy.json`: Updated 19 account ARN/bucket references to `723237626872` and IAM user ARN to `arn:aws:iam::723237626872:user/CampusPulse-Admin`.
- `infrastructure/bootstrap-roles.yaml`: Added the minimum required `cloudformation:CreateChangeSet` permission on `arn:aws:cloudformation:${AWS::Region}:aws:transform/Serverless-2016-10-31` in both `CampusPulseDeployerBoundary` and `CampusPulseScopedCfnDeployPolicy` on `CloudFormationDeployRole` (resolving the SAM transform ChangeSet blocker identified in prior audit).
- `docs/cost-guide.md` and `docs/demo-script.md`: Updated target account reference to `723237626872`.

### Phase 2 — Validation & Preflight Results
- **JSON Validation (`ConvertFrom-Json`):** All 7 JSON files under `infrastructure/params/` and `infrastructure/policies/` passed.
- **TOML & YAML Validation (`tomllib` + `PyYAML`):** `infrastructure/samconfig.toml`, `infrastructure/template.yaml`, `infrastructure/bootstrap-roles.yaml`, and `infrastructure/pipeline.yaml` passed.
- **CloudFormation Template Validation (`aws cloudformation validate-template`):** `infrastructure/bootstrap-roles.yaml` and `infrastructure/pipeline.yaml` passed (`CAPABILITY_NAMED_IAM` confirmed for `bootstrap-roles.yaml`).
- **SAM Validation:**
  - `sam validate -t infrastructure/template.yaml --lint --region us-east-1`: Passed (`is a valid SAM Template`).
  - `sam validate -t infrastructure/bootstrap-roles.yaml --region us-east-1`: Passed (`is a valid SAM Template`).
  - `sam validate -t infrastructure/pipeline.yaml --region us-east-1`: Passed (`is a valid SAM Template`).
- **SAM Build:**
  - `sam build -t infrastructure/template.yaml`: `Build Succeeded` (Node.js 22.x `x86_64`, built `.aws-sam/build/template.yaml` for all 5 Lambda functions).
- **Backend Lint & Tests (`backend/`):**
  - `npm run lint`: Passed (0 errors).
  - `npm test` (`vitest run`): 5/5 test files passed, 21/21 tests passed (`createFeedback.test.js`, `getFeedback.test.js`, `getAnalytics.test.js`, `updateAndDeleteFeedback.test.js`, `feedbackLifecycle.integration.test.js`).
- **Frontend Lint, Tests & Production Build (`frontend/`):**
  - `npm run lint`: Passed (0 errors).
  - `npm test` (`vitest run`): 1/1 test file passed, 4/4 tests passed (`App.test.jsx`).
  - `npm run build` (`vite build`): Succeeded (`dist/index.html` 0.66 kB, CSS 32.66 kB, JS 981.85 kB).

### Phase 2 — CloudFront Account Eligibility Preflight (BLOCKER)
- **Check Executed:** `aws cloudfront create-distribution --distribution-config file://... --region us-east-1` (preflight probe with dummy non-existent `CachePolicyId` to trigger server-side CloudFront account check without creating resources).
- **AWS Response:**
  ```text
  aws: [ERROR]: An error occurred (AccessDenied) when calling the CreateDistribution operation: Your account must be verified before you can add new CloudFront resources. To verify your account, please contact AWS Support (https://console.aws.amazon.com/support/home#/) and include this error message.
  ```
- **Action Taken:** Stopped cleanly **before** deploying `campuspulse-iam-bootstrap` (Phase 3) or `campuspulse-dev` (Phase 5), leaving AWS account `723237626872` clean with zero partial CloudFormation stacks or unintended resources.
- **Required Next Step:** Account owner must contact AWS Support via `https://console.aws.amazon.com/support/home#/` including the exact CloudFront verification error message to verify account `723237626872` for CloudFront provisioning. Once verified, resume from Phase 3 (`campuspulse-iam-bootstrap`), Phase 5 (`sam deploy --config-file infrastructure/samconfig.toml --config-env dev`), Phase 6 (frontend S3 + CloudFront deploy), and Phase 7 (live end-to-end verification).

---

## 2026-12-12 (Pass 2) — CloudFront Recheck & IAM Bootstrap Deployment (`723237626872`)

### 1. Identity & Service Access Recheck
- **Identity (`aws sts get-caller-identity --region us-east-1`):** `arn:aws:iam::723237626872:user/CampusPulse-Admin` (`Account: 723237626872`).
- **CloudFront List (`aws cloudfront list-distributions --region us-east-1`):** `0` distributions.
- **CloudFront Provisioning Recheck (`aws cloudfront create-distribution`):** Still blocked with:
  ```text
  aws: [ERROR]: An error occurred (AccessDenied) when calling the CreateDistribution operation: Your account must be verified before you can add new CloudFront resources. To verify your account, please contact AWS Support (https://console.aws.amazon.com/support/home#/) and include this error message.
  ```
- **Other AWS Service Checks (`us-east-1`):** `dynamodb list-tables`, `lambda list-functions`, `cognito-idp list-user-pools`, `apigateway get-rest-apis`, and `sns list-topics` all succeeded cleanly (no existing CampusPulse resources).

### 2. Independent Infrastructure Deployed: `campuspulse-iam-bootstrap`
- **Command:** `aws cloudformation deploy --template-file infrastructure/bootstrap-roles.yaml --stack-name campuspulse-iam-bootstrap --capabilities CAPABILITY_NAMED_IAM --region us-east-1 --no-fail-on-empty-changeset`
- **Stack Status:** `CREATE_COMPLETE`
- **Verified Resources:**
  - `CampusPulseDeployerBoundary`: `arn:aws:iam::723237626872:policy/CampusPulse-Deployer-PermissionsBoundary`
  - `CloudFormationDeployRole`: `CampusPulse-CloudFormation-DeployRole` (Permissions Boundary `CampusPulse-Deployer-PermissionsBoundary` verified attached via `aws iam get-role`)
  - `CodeDeployLambdaRole`: `CampusPulse-CodeDeploy-Lambda-Role`
  - `CodeBuildServiceRole`: `CampusPulse-CodeBuild-Role`
  - `CodePipelineServiceRole`: `CampusPulse-CodePipeline-Role`
  - `CreateFeedbackLambdaRole`: `CampusPulse-Lambda-CreateFeedback-Role`
  - `GetFeedbackLambdaRole`: `CampusPulse-Lambda-GetFeedback-Role`
  - `UpdateFeedbackLambdaRole`: `CampusPulse-Lambda-UpdateFeedback-Role`
  - `DeleteFeedbackLambdaRole`: `CampusPulse-Lambda-DeleteFeedback-Role`
  - `GetAnalyticsLambdaRole`: `CampusPulse-Lambda-GetAnalytics-Role`

### 3. Re-verified Automated Tests & Builds
- **Backend (`backend/`):** `npm run lint` (0 errors); `npm test` (5/5 files, 21/21 tests passed).
- **Frontend (`frontend/`):** `npm run lint` (0 errors); `npm test` (1/1 file, 4/4 tests passed); `npm run build` succeeded (`dist/index.html` 0.66 kB, CSS 32.66 kB, JS 981.85 kB).

### 4. Deferred Until CloudFront Account Verification
- `campuspulse-dev` stack (`infrastructure/template.yaml`) deployment via `sam deploy --config-file infrastructure/samconfig.toml --config-env dev` was intentionally not executed because `FrontendDistribution` (`AWS::CloudFront::Distribution`) is still blocked by the AWS account verification error above.
- Once AWS Support verifies account `723237626872` for CloudFront, run:
  1. `sam deploy --config-file infrastructure/samconfig.toml --config-env dev --no-execute-changeset` (inspect changeset, then execute)
  2. Configure `frontend/.env.production` from `campuspulse-dev` stack outputs, `npm run build`, sync to `FrontendBucket`, and invalidate CloudFront
  3. Run `./scripts/create-admin.ps1 -StackName campuspulse-dev -AdminEmail "<admin-email>" -Region us-east-1`
  4. Run `./scripts/verify-api.ps1` and live browser/API E2E checks
