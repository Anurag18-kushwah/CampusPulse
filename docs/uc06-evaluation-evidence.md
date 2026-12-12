# UC06 Academic Evaluation Mapping & Evidence Report

**Assigned Use Case:** `UC06 – Serverless REST API with Canary Releases`  
**Course / Rubric:** `IT317E DevOps Engineering` (`ESE_UseCases.xlsx` — Total **70 Marks**)  
**AWS Account:** `723237626872` | **Region:** `us-east-1`

---

> **Updated Final Audit (`2026-12-12` post-account-upgrade):** AWS CodeDeploy is now **UNBLOCKED and LIVE VERIFIED** on `campuspulse-dev`. See [`docs/final-evaluation-matrix.md`](final-evaluation-matrix.md) and [`docs/cicd-and-canary-evidence.md`](cicd-and-canary-evidence.md) for the authoritative 70-mark matrix and native CodeDeploy deployment IDs (`d-XF5F02XBN`–`d-L3XYD9XBN`, rollback `d-T227E8XBN`).

## 1. Clear Distinction of Implementation, Workarounds & Blockers

1. **Native AWS CodeDeploy Canary (`CodeDeployDefault.LambdaCanary10Percent5Minutes`) — LIVE VERIFIED ON `campuspulse-dev` (POST-UPGRADE)**
   - Defined in IaC (`infrastructure/template-backend.yaml` & `infrastructure/template.yaml`: `AutoPublishAlias: live`, `DeploymentPreference.Type: Canary10Percent5Minutes`, per-Lambda CloudWatch Error Alarms, and SNS `DeploymentFailure`/`DeploymentRollback` triggers using `CampusPulse-CodeDeploy-Lambda-Role`).
   - **Verified Live (`2026-12-12`):** All 5 Lambda deployments (`d-XF5F02XBN`, `d-3DZJ8WP1B`, `d-OBJRK3XBN`, `d-24Z7V4XBN`, `d-L3XYD9XBN`) shifted `90/10` for 5 minutes and promoted `:live` to `100%` `v4`/`v5` (`Succeeded`). Controlled `ALARM_ACTIVE` automatic rollback (`d-T227E8XBN`) stopped within 20s and restored `CampusPulse-GetAnalytics-dev:live` to `100% v5`.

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
| **4. CodeDeploy Canary (`Canary10Percent5Minutes`)** | `DeploymentPreference` in `infrastructure/template-backend.yaml` & `infrastructure/template.yaml` + `CampusPulse-CodeDeploy-Lambda-Role` | **VERIFIED LIVE (`campuspulse-dev`):** `d-XF5F02XBN`, `d-3DZJ8WP1B`, `d-OBJRK3XBN`, `d-24Z7V4XBN`, `d-L3XYD9XBN` (`Succeeded`); rollback `d-T227E8XBN` (`ALARM_ACTIVE` -> `100% v5`) | **Verified Live** |
| **5. CodePipeline Automation & Traffic Shifting** | `.github/workflows/deploy-source.yml`, `.github/workflows/deploy-prod.yml`, `infrastructure/pipeline.yaml`, `scripts/custom-lambda-canary.sh` | GitHub Actions run `48971090811` (all 5 jobs **SUCCESS**); CodePipeline execution `2a03ded0-748a-4753-bece-bb24e6438dd5` `Source` **SUCCEEDED**; CodeBuild `BuildAndTest` **BLOCKED** by account concurrency quota `0.0` (`L-9D07B6EF`) | **GitHub Actions Verified / CodeBuild Quota Blocked** |
| **Supporting Tools (SAM CLI, Postman, Git)** | `docs/CampusPulse.postman_collection.json`, `infrastructure/samconfig.toml`, Git `main` | `sam validate --lint` passed; Postman collection & verification scripts ready | **Verified** |
| **Public Frontend Hosting (Additional Req.)** | `frontend/` (React 19 + Vite 6 + Tailwind v4), `buildspec-deploy-frontend.yml` | CloudFront blocked (`AccessDenied: account verification`); **AWS Amplify Hosting** live at `https://main.daho2asq5lw8c.amplifyapp.com` | **Verified Live** |

---

## 3. Authoritative Evaluation Matrix Reference

> See [`docs/final-evaluation-matrix.md`](final-evaluation-matrix.md) for the authoritative 70-mark rubric evaluation across all 9 criteria (updated after native AWS CodeDeploy unblocking, `zod@^4.6.7` security remediation, and safe resource tagging).

Summary of remaining external dependencies (outside code/repo control):
- **AWS CodeBuild Concurrency Quota (`L-9D07B6EF = 0.0`):** Support Case **`179709868000792`** (`CASE_OPENED`, requested `2.0`). GitHub Actions OIDC remains the active end-to-end CI/CD pipeline.
- **SNS Email Subscriptions (`0` confirmed):** `CampusPulse-Alerts-dev` and `CampusPulse-Pipeline-Approvals` await owner email subscription & inbox confirmation.
- **Optional CloudFront / `campuspulse-prod`:** Amplify Hosting (`https://main.daho2asq5lw8c.amplifyapp.com`) serves the public HTTPS frontend; `campuspulse-prod` is intentionally withheld pending owner approval.

---

## 4. AWS Support & Service Quota Status (Account `723237626872`)

1. **AWS CodeBuild Concurrent Builds Quota (`L-9D07B6EF`) — `CASE_OPENED`:** Quota increase from `0.0` to `2` in `us-east-1` has already been requested (`RequestId: 5c38ed2c31b144e093e928db5f631c0bONLJBoLE`, AWS Support Case **`179709868000792`**, status `CASE_OPENED` on `2026-12-12`). Do not submit duplicate requests while AWS Support reviews it.
2. *(Resolved on `2026-12-12` after account upgrade)* **AWS CodeDeploy** is active (`d-XF5F02XBN`–`d-L3XYD9XBN` and rollback `d-T227E8XBN` verified live).
3. **Amazon CloudFront (optional — Amplify Hosting is active):** Previously returned `AccessDenied: Your account must be verified before you can add new CloudFront resources.`; Amplify Hosting (`daho2asq5lw8c`) fulfills public HTTPS SPA hosting.

---

## 5. Post-Demo Cleanup Plan (Do NOT Execute Until After Final Viva)

1. Empty S3 buckets (`campuspulse-pipeline-artifacts-723237626872-us-east-1`, `aws-sam-cli-managed-default-samclisourcebucket-ll5qalwdcrtx`).
2. Delete Amplify app: `aws amplify delete-app --app-id daho2asq5lw8c --region us-east-1`.
3. If `campuspulse-prod` was deployed, disable DynamoDB deletion protection (`aws dynamodb update-table --table-name CampusPulse-Feedback-prod --no-deletion-protection-enabled --region us-east-1`) and delete `campuspulse-prod`.
4. Delete stacks in reverse order: `campuspulse-pipeline`, `campuspulse-dev`, `campuspulse-iam-bootstrap`.
