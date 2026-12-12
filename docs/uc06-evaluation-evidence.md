# UC06 Academic Evaluation Mapping & Evidence Report

**Assigned Use Case:** `UC06 – Serverless REST API with Canary Releases`  
**Course / Rubric:** `IT317E DevOps Engineering` (`ESE_UseCases.xlsx` — Total **70 Marks**)  
**AWS Account:** `723237626872` | **Region:** `us-east-1`

---

## 1. Clear Distinction of Implementation, Workarounds & Blockers

1. **CodeDeploy-Managed Canary (`Canary10Percent5Minutes`) — BLOCKED BY AWS ACCOUNT**
   - Defined in IaC (`infrastructure/template.yaml`: `AutoPublishAlias: live`, `DeploymentPreference.Type: Canary10Percent5Minutes`, per-Lambda CloudWatch Error Alarms, and SNS `DeploymentFailure`/`DeploymentRollback` triggers using `CampusPulse-CodeDeploy-Lambda-Role`).
   - **Root-Cause Investigation (`2026-12-12`):**
     - `aws deploy list-applications --region us-east-1` → `SubscriptionRequiredException: The AWS Access Key Id needs a subscription for the service`
     - `aws deploy list-applications --region us-west-2` → `SubscriptionRequiredException` (proves **not** regional)
     - `aws deploy get-deployment-config --deployment-config-name CodeDeployDefault.LambdaCanary10Percent5Minutes --region us-east-1` → `SubscriptionRequiredException`
     - `aws iam simulate-principal-policy` on `CampusPulse-Admin` (`AdministratorAccess`, no permissions boundary) → `allowed` for `codedeploy:CreateApplication`, `codedeploy:ListApplications`, `codedeploy:GetDeploymentConfig` (proves **not** IAM)
   - **Conclusion:** This is an **AWS account-level service activation/verification restriction** on account `723237626872`. Until AWS Support enables CodeDeploy, mandatory UC06 CodeDeploy Canary execution is **NOT satisfied**.

2. **Custom Native Lambda Weighted-Alias Canary & Rollback — VERIFIED LIVE (SUPPLEMENTARY / ALTERNATIVE TO CODEDEPLOY)**
   - `scripts/custom-lambda-canary.sh` (executed in GitHub Actions run `48971090811` job `150622689594` and controlled rollback test) demonstrated automated weighted-alias canary on `CampusPulse-GetAnalytics-dev:live`: shifted `90%` `v3` / `10%` `v4` (`AdditionalVersionWeights: {"4": 0.1}`), executed 30 live invocations (`27` `v3` / `3` `v4`, 0 errors), monitored `CampusPulse-Api5XX-dev` & `CampusPulse-GetAnalytics-Errors-dev` (`OK`), and promoted `:live` to `100%` `v4`. Controlled `ALARM` rollback simulation also passed (`90/10` -> `ALARM` -> `100% v3` verified via `get-alias` -> alarm reset to `OK`). *(Preserves earlier `scripts/canary-traffic-shift-demo.ps1` `29` v2 / `1` v3 evidence.)*
   - **Important:** This custom native Lambda weighted-alias canary verifies Lambda versions, aliases, weighted traffic splitting, and CloudWatch alarm rollback, **but is NOT AWS CodeDeploy and does not falsely claim CodeDeploy `Canary10Percent5Minutes` ran.**

3. **Authenticated Cognito Admin Live Verification — VERIFIED LIVE (`2026-12-12`)**
   - Cognito `USER_PASSWORD_AUTH` against User Pool `us-east-1_ICVNRZevu` succeeded.
   - Authenticated `POST /feedback`, `GET /feedback` (list), `GET /feedback/{id}`, `PUT /feedback/{id}`, `GET /analytics`, and `DELETE /feedback/{id}` all passed against live `campuspulse-dev`.
   - Test record ID `e3aecbb3-0963-4b8e-996f-d7c67df237ca` was successfully deleted after verification, leaving all existing DynamoDB records untouched.
   - Live `GET /analytics` observed `totalFeedback=9` and `averageRating=4.89`.

4. **Pipeline-Created Resources (`campuspulse-pipeline`) & Unified GitHub Actions CI/CD — DEPLOYED & VERIFIED**
   - `aws cloudformation deploy` updated `campuspulse-pipeline` with `GitHubOIDCProvider`, `CampusPulse-GitHubActions-SourceRole`, S3 versioning + EventBridge notifications, and `CampusPulse-S3Source-PipelineTrigger`.
   - Unified GitHub Actions workflow `.github/workflows/deploy-source.yml` run `48971090811` (`https://github.com/Anurag18-kushwah/CampusPulse/actions/runs/48971090811`) **SUCCEEDED across all 5 jobs** (CI Quality Gates, S3 Source Sync, Dev SAM Deploy, Amplify Hosting Publish, Custom Canary + Live Integration Tests).

5. **CodePipeline Execution Status — SOURCE SUCCEEDED (OIDC → S3 → EventBridge); BUILDANDTEST BLOCKED BY CODEBUILD QUOTA (`0.0`)**
   - Because GitHub CodeConnections failed with `[GitHub] No Branch [main] found for FullRepositoryName [Anurag18-kushwah/CampusPulse]` across both connections (`e593a685...` and `377c22bd...`), the pipeline `Source` stage was switched in `infrastructure/pipeline.yaml` to **GitHub Actions (OIDC) → S3 (`source/CampusPulse.zip`) → EventBridge (`CampusPulse-S3Source-PipelineTrigger`) → CodePipeline `S3Source` (`PollForSourceChanges: "false"`)**.
   - GitHub Actions workflow `.github/workflows/deploy-source.yml` run `48968568026` (`01ae697`) succeeded via OIDC (`CampusPulse-GitHubActions-SourceRole`, supporting GitHub's immutable subject `repo:Anurag18-kushwah@191970849/CampusPulse@1493717268:ref:refs/heads/main`) and uploaded `source/CampusPulse.zip` (`221,588` bytes, `AES256`, `VersionId: ciMUq.R1hXYOu3yy51EL7naX_yoXspBb`).
   - EventBridge triggered single CodePipeline execution `2a03ded0-748a-4753-bece-bb24e6438dd5`: **`Source` (`S3Source`) SUCCEEDED**.
   - **`BuildAndTest` (`CampusPulse-BuildAndTest`) FAILED** with `AccountLimitExceededException: Cannot have more than 0 builds in queue for the account. The account's limit of concurrently running builds is 0 for this build's environment type and compute type.` (`aws service-quotas list-service-quotas --service-code codebuild --region us-east-1` confirmed all CodeBuild concurrency quotas, including `L-9D07B6EF` Linux/Small, are `0.0` on account `723237626872`).

---

## 2. UC06 Requirement-to-Implementation Mapping

| UC06 Requirement | Implementation & Files | Live AWS Resource / Evidence | Status |
|---|---|---|---|
| **1. CRUD API (API Gateway + Lambda + DynamoDB)** | `backend/functions/*` (5 Lambdas), `backend/shared/*`, `infrastructure/template-backend.yaml` | `dlrsvully7` (`https://dlrsvully7.execute-api.us-east-1.amazonaws.com/dev`), `CampusPulse-Feedback-dev` (3 GSIs), Cognito `us-east-1_ICVNRZevu`; live `USER_PASSWORD_AUTH` + `POST`, `GET` list, `GET` by ID, `PUT`, `GET /analytics` (`totalFeedback=9`, `averageRating=4.89`), `DELETE` cleanup (`e3aecbb3-0963-4b8e-996f-d7c67df237ca`); existing data untouched | **Verified Live (Full CRUD + Auth)** |
| **2. Infrastructure as Code (AWS SAM / CloudFormation)** | `infrastructure/template.yaml`, `infrastructure/template-backend.yaml`, `infrastructure/bootstrap-roles.yaml`, `infrastructure/pipeline.yaml` | `campuspulse-iam-bootstrap` (`UPDATE_COMPLETE`), `campuspulse-dev` (`CREATE_COMPLETE`), `campuspulse-pipeline` (`CREATE_COMPLETE`) | **Verified Live** |
| **3. Lambda Aliases and Versions** | `AutoPublishAlias: live` in SAM templates | All 5 Dev Lambdas publish immutable versions (`2`, `3`) with `:live` alias | **Verified Live** |
| **4. CodeDeploy Canary (`Canary10Percent5Minutes`)** | `DeploymentPreference` in `infrastructure/template.yaml` + `CampusPulse-CodeDeploy-Lambda-Role` | **BLOCKED** by AWS account `SubscriptionRequiredException`. Supplementary Lambda `:live` 90/10 traffic shift & rollback verified via `scripts/canary-traffic-shift-demo.ps1` | **Blocked by AWS (CodeDeploy)** |
| **5. CodePipeline Automation & Traffic Shifting** | `.github/workflows/deploy-source.yml`, `.github/workflows/deploy-prod.yml`, `infrastructure/pipeline.yaml`, `scripts/custom-lambda-canary.sh` | GitHub Actions run `48971090811` (all 5 jobs **SUCCESS**); CodePipeline execution `2a03ded0-748a-4753-bece-bb24e6438dd5` `Source` **SUCCEEDED**; CodeBuild `BuildAndTest` **BLOCKED** by account concurrency quota `0.0` (`L-9D07B6EF`) | **GitHub Actions Verified / CodeBuild Quota Blocked** |
| **Supporting Tools (SAM CLI, Postman, Git)** | `docs/CampusPulse.postman_collection.json`, `infrastructure/samconfig.toml`, Git `main` | `sam validate --lint` passed; Postman collection & verification scripts ready | **Verified** |
| **Public Frontend Hosting (Additional Req.)** | `frontend/` (React 19 + Vite 6 + Tailwind v4), `buildspec-deploy-frontend.yml` | CloudFront blocked (`AccessDenied: account verification`); **AWS Amplify Hosting** live at `https://main.daho2asq5lw8c.amplifyapp.com` | **Verified Live** |

---

## 3. Rubric Evaluation & Honest Estimated Marks (Out of 70)

| # | Criterion | Max | Existing & Improved Work | Actual Evidence | Honest Est. |
|---|---|---|---|---|---|
| 1 | **Problem Understanding & Architecture Design** | 8 | Serverless architecture, Well-Architected justification, Mermaid diagrams updated for Amplify + CloudFront fallback | `docs/architecture.md`, `docs/presentation.md` | **7 / 8** |
| 2 | **Correct Implementation of AWS Services** | 12 | API Gateway, 5 Lambdas, DynamoDB (3 GSIs), Cognito (`USER_PASSWORD_AUTH` + full live CRUD + `totalFeedback=9`/`averageRating=4.89`), SNS, CloudWatch, CodePipeline S3 Source, Amplify working live; **deducted because mandatory CodeDeploy & optional CloudFront are blocked by AWS account verification** | Live API (`200/201/400/401` + authenticated CRUD cleanup `e3aecbb3-0963-4b8e-996f-d7c67df237ca`), Amplify (`200`), Lambda `:live` 90/10 custom canary | **10 / 12** |
| 3 | **Infrastructure as Code & Automation** | 10 | Modular CFN/SAM (`bootstrap-roles.yaml`, `template.yaml`, `template-backend.yaml`, `pipeline.yaml`, `params/*.json`, `samconfig.toml`) | All 3 stacks deployed via CFN/SAM; `campuspulse-dev` deployed via GitHub Actions `48971090811` | **9 / 10** |
| 4 | **CI/CD Pipeline & Deployment Strategy** | 10 | Full GitHub Actions OIDC CI/CD (`48971090811`, all 5 jobs green), CodePipeline `Source` (`2a03ded0`), custom weighted-alias canary (`90/10` -> `100% v4`) + controlled `ALARM` rollback verified; **deducted because AWS CodeBuild concurrency quota (`0.0`) & CodeDeploy are blocked** | Run `48971090811` + `2a03ded0` `Source` Succeeded + `scripts/custom-lambda-canary.sh` | **8 / 10** |
| 5 | **Security & DevSecOps Practices** | 8 | Permissions Boundary, 5 per-function Lambda roles, Cognito + Lambda RBAC, Zod sanitization, SHA-256 anonymization, SSE, OAuth CodeConnections, secret scan & `npm audit` | `0` secrets found, `0` critical runtime CVEs, `401` on unauth routes | **7 / 8** |
| 6 | **Monitoring, Logging & Reliability** | 7 | `CampusPulse-dev` dashboard, 8 CloudWatch alarms, structured redacted JSON logs (14/30d retention), X-Ray tracing, SNS `CampusPulse-Alerts-dev`, alarm `ALARM` -> rollback -> `OK` verified | `aws cloudwatch describe-alarms` verified | **6 / 7** |
| 7 | **Cost Awareness & Resource Hygiene** | 3 | Pay-per-request DynamoDB, zero NAT/EC2/RDS, log retention, 30-day S3 lifecycle, documented cleanup plan | `docs/cost-guide.md` (`~$0.00-$1.50/mo`) | **3 / 3** |
| 8 | **Documentation & Version Control** | 5 | Comprehensive `README.md`, `docs/*`, Postman collection, clean `.gitignore`, `main` pushed (`c75a743`) | `docs/CampusPulse.postman_collection.json`, `git ls-remote origin` | **5 / 5** |
| 9 | **Demonstration & Viva** | 7 | Live Amplify HTTPS portal (desktop & mobile verified), live authenticated Admin CRUD + analytics (`totalFeedback=9`, `averageRating=4.89`), 32 viva Q&As, demo script, canary & verification scripts ready | `docs/demo-script.md`, `docs/viva-questions.md`, `e3aecbb3-0963-4b8e-996f-d7c67df237ca` | **7 / 7** |
| | **TOTAL** | **70** | | | **62 / 70** |

---

## 4. Required AWS Support & Service Quota Actions (Account `723237626872`)

Open an AWS Support case (`Account and Billing` -> `Service Activation / Account Verification`) at `https://console.aws.amazon.com/support/home#/` for account `723237626872`, and request the following:
1. **AWS CodeBuild Concurrent Builds Quota (`L-9D07B6EF`):** Raise `Concurrently running builds for Linux/Small environment` in `us-east-1` from `0.0` to `2` (currently failing with `AccountLimitExceededException: Cannot have more than 0 builds in queue for the account. The account's limit of concurrently running builds is 0 for this build's environment type and compute type.`).
2. **AWS CodeDeploy:** `An error occurred (SubscriptionRequiredException) when calling the ListApplications operation: The AWS Access Key Id needs a subscription for the service`
3. **Amazon CloudFront (optional — Amplify Hosting is active):** `AccessDenied: Your account must be verified before you can add new CloudFront resources.`

---

## 5. Post-Demo Cleanup Plan (Do NOT Execute Until After Final Viva)

1. Empty S3 buckets (`campuspulse-pipeline-artifacts-723237626872-us-east-1`, `aws-sam-cli-managed-default-samclisourcebucket-ll5qalwdcrtx`).
2. Delete Amplify app: `aws amplify delete-app --app-id daho2asq5lw8c --region us-east-1`.
3. If `campuspulse-prod` was deployed, disable DynamoDB deletion protection (`aws dynamodb update-table --table-name CampusPulse-Feedback-prod --no-deletion-protection-enabled --region us-east-1`) and delete `campuspulse-prod`.
4. Delete stacks in reverse order: `campuspulse-pipeline`, `campuspulse-dev`, `campuspulse-iam-bootstrap`.
