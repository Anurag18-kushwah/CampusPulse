# CampusPulse — CI/CD & Native AWS CodeDeploy Canary Evidence

**Audit Date:** `2026-12-12`  
**AWS Account:** `723237626872` | **Region:** `us-east-1` | **Environment:** `campuspulse-dev`

---

## 1. CI/CD Architecture & End-to-End Flow

```mermaid
flowchart LR
    GH[GitHub Push to main] -->|OIDC sts:AssumeRoleWithWebIdentity| GHA[GitHub Actions Workflow<br/>deploy-source.yml]
    GHA -->|1. Lint, 25 Tests, Secret Scan, npm audit| Gate{Quality Gates}
    Gate -->|Pass| SAM[2. sam validate --lint & sam deploy<br/>template-backend.yaml]
    SAM -->|New Lambda Version| CD[3. Native AWS CodeDeploy<br/>CodeDeployDefault.LambdaCanary10Percent5Minutes]
    CD -->|90% Stable / 10% Canary for 5 min| CW{CloudWatch Alarms OK?}
    CW -->|Yes| Prom[Promote :live Alias to 100%]
    CW -->|ALARM| Roll[Auto-Rollback :live to Stable + SNS Alert]
    SAM -->|Stack Outputs| Amp[4. Build React + Publish to AWS Amplify<br/>main.daho2asq5lw8c.amplifyapp.com]
    Amp --> Int[5. Live Integration & Alias Checks]
    GHA -->|Upload Clean ZIP| S3[(S3: source/CampusPulse.zip<br/>Versioned + AES256)]
    S3 -->|Object Created| EB[EventBridge Trigger]
    EB -->|StartPipelineExecution| CP[AWS CodePipeline<br/>CampusPulse-CICD-Pipeline]
    CP -->|Stage 1: S3Source| CP1[Succeeded]
    CP1 -->|Stage 2: BuildAndTest| CP2[Blocked: CodeBuild Quota L-9D07B6EF = 0.0]
```

---

## 2. CI/CD Verification Status

### A. GitHub Actions (Primary Working CI/CD — OIDC)
- **Authentication:** Passwordless GitHub OIDC (`https://token.actions.githubusercontent.com`) -> `CampusPulse-GitHubActions-SourceRole` (zero long-lived AWS keys).
- **Verified End-to-End Run:** `48971090811` (`https://github.com/Anurag18-kushwah/CampusPulse/actions/runs/48971090811`) — all 5 jobs succeeded:
  1. `CI Quality Gates, Security & SAM Build`
  2. `Sync Source ZIP to S3 (CodePipeline Source)`
  3. `Deploy Dev Backend Stack (SAM)`
  4. `Build & Publish Frontend to Amplify Hosting`
  5. `Custom Lambda Canary & Live Integration Tests`
- **Updated Workflow (`.github/workflows/deploy-source.yml`):** Now deploys `campuspulse-dev` with `DeploymentPreferenceType=Canary10Percent5Minutes` (native AWS CodeDeploy) and verifies `:live` aliases + CloudWatch alarms, preserving `scripts/custom-lambda-canary.sh` as a `workflow_dispatch` fallback drill.

### B. AWS CodePipeline & CodeBuild (`CampusPulse-CICD-Pipeline`)
- **Stage 1 (`Source` — `S3Source`):** **PASS / Succeeded** in executions `2a03ded0-748a-4753-bece-bb24e6438dd5` and `b5728f0b-95b3-4f66-80a3-31898ebaa759` via `source/CampusPulse.zip` + EventBridge rule `CampusPulse-S3Source-PipelineTrigger`.
- **Stage 2 (`BuildAndTest` — `CampusPulse-BuildAndTest`):** **BLOCKED** by AWS Service Quota:
  - Verified on `2026-12-12`: `aws service-quotas get-service-quota --service-code codebuild --quota-code L-9D07B6EF --region us-east-1` -> `Concurrently running builds for Linux/Small environment = 0.0` (all CodeBuild compute concurrency quotas are `0.0`).
  - Quota increase request (`DesiredValue: 2.0`, Request ID `5c38ed2c31b144e093e928db5f631c0bONLJBoLE`) is already submitted under AWS Support Case **`179709868000792`** (`Status: CASE_OPENED`).
  - Downstream CodePipeline stages (`DeployDev`, `IntegrationTest`, `ProductionApproval`, `DeployProd`) await AWS Support approval of `L-9D07B6EF` (`0.0` -> `2`).

---

## 3. Native AWS CodeDeploy `Canary10Percent5Minutes` Verification (`campuspulse-dev`)

After account upgrade on `2026-12-12`, AWS CodeDeploy became accessible (`aws deploy get-deployment-config --deployment-config-name CodeDeployDefault.LambdaCanary10Percent5Minutes --region us-east-1` returned `deploymentConfigId: 00000000-0000-0000-0000-000000000007`, `TimeBasedCanary: 10% for 5 minutes`).

### A. Provisioned CodeDeploy Resources
- **Application:** `campuspulse-dev-ServerlessDeploymentApplication-3y9UHGgDf7YP`
- **Service Role:** `arn:aws:iam::723237626872:role/CampusPulse-CodeDeploy-Lambda-Role` (`AWSCodeDeployRoleForLambda` + `sns:Publish` on `CampusPulse-Alerts-*`)
- **Deployment Groups (5, one per Lambda):**
  1. `campuspulse-dev-CreateFeedbackFunctionDeploymentGroup-0xS8LmlYtBzR` (Alarm: `CampusPulse-CreateFeedback-Errors-dev`)
  2. `campuspulse-dev-GetFeedbackFunctionDeploymentGroup-e3abyd0wzpC0` (Alarm: `CampusPulse-GetFeedback-Errors-dev`)
  3. `campuspulse-dev-UpdateFeedbackFunctionDeploymentGroup-7BMoBTnipcKI` (Alarm: `CampusPulse-UpdateFeedback-Errors-dev`)
  4. `campuspulse-dev-DeleteFeedbackFunctionDeploymentGroup-FmIjd3IMlYbR` (Alarm: `CampusPulse-DeleteFeedback-Errors-dev`)
  5. `campuspulse-dev-GetAnalyticsFunctionDeploymentGroup-bJtLYfLyRWYQ` (Alarm: `CampusPulse-GetAnalytics-Errors-dev`)
- **Auto-Rollback & SNS Triggers (verified on all 5 groups via `aws deploy get-deployment-group`):**
  - `AlarmConfiguration`: `enabled: true`, `ignorePollAlarmFailure: false`
  - `AutoRollbackConfiguration`: `enabled: true`, `events: ["DEPLOYMENT_FAILURE", "DEPLOYMENT_STOP_ON_ALARM", "DEPLOYMENT_STOP_ON_REQUEST"]`
  - `TriggerConfigurations`: `DeploymentFailure` & `DeploymentRollback` -> `arn:aws:sns:us-east-1:723237626872:CampusPulse-Alerts-dev`

### B. Live 90/10 Traffic Shifting & 5-Minute Canary Promotion Evidence (`2026-12-12`)
During `sam deploy` of `campuspulse-dev` (`UPDATE_COMPLETE`), AWS CodeDeploy executed all 5 `CodeDeployDefault.LambdaCanary10Percent5Minutes` deployments in parallel:

| Function | Deployment ID | Observed `90/10` Split (`InProgress`) | Start -> Complete (`+05:30`) | Final Status & `:live` Version |
|---|---|---|---|---|
| `CreateFeedback` | `d-XF5F02XBN` | `v3` (`90%`) / `v4` (`0.1` = `10%`) | `23:10:37.471` -> `23:15:39.820` | **Succeeded** -> `v4` (`100%`) |
| `GetFeedback` | `d-3DZJ8WP1B` | `v3` (`90%`) / `v4` (`0.1` = `10%`) | `23:10:37.953` -> `23:15:40.264` | **Succeeded** -> `v4` (`100%`) |
| `UpdateFeedback` | `d-OBJRK3XBN` | `v3` (`90%`) / `v4` (`0.1` = `10%`) | `23:10:37.204` -> `23:15:39.652` | **Succeeded** -> `v4` (`100%`) |
| `DeleteFeedback` | `d-24Z7V4XBN` | `v3` (`90%`) / `v4` (`0.1` = `10%`) | `23:10:36.726` -> `23:15:39.263` | **Succeeded** -> `v4` (`100%`) |
| `GetAnalytics` | `d-L3XYD9XBN` | `v4` (`90%`) / `v5` (`0.1` = `10%`) | `23:10:36.681` -> `23:15:39.157` | **Succeeded** -> `v5` (`100%`) |

During the active `90/10` window, live endpoint checks returned:
- Amplify `GET /`: `200`
- API Gateway `OPTIONS /feedback`: `200`
- API Gateway unauthenticated `GET /analytics`: `401`

### C. Controlled Native CodeDeploy Automatic Rollback Evidence (`d-T227E8XBN`)
1. Published candidate `v6` on `CampusPulse-GetAnalytics-dev` and started native CodeDeploy `CodeDeployDefault.LambdaCanary10Percent5Minutes` deployment **`d-T227E8XBN`** (`2026-12-12T23:19:26.269+05:30`).
2. Verified live `90/10` alias routing: `FunctionVersion: "5"`, `RoutingConfig.AdditionalVersionWeights: { "6": 0.1 }`.
3. Simulated CloudWatch Error Alarm: `aws cloudwatch set-alarm-state --alarm-name CampusPulse-GetAnalytics-Errors-dev --state-value ALARM`.
4. AWS CodeDeploy automatically stopped `d-T227E8XBN` within **20.6 seconds** (`completeTime: 2026-12-12T23:19:46.926+05:30`) and executed rollback deployment **`d-XC0I8UWBN`** (`Creator: codeDeployRollback`, `Config: CodeDeployDefault.LambdaAllAtOnce`, `Status: Succeeded`, `23:19:47.396` -> `23:19:49.369`):
   - `d-T227E8XBN` `status`: `"Stopped"`
   - `errorInformation.code`: `"ALARM_ACTIVE"`
   - `errorInformation.message`: `"One or more alarms have been activated according to the Amazon CloudWatch metrics you selected, and the affected deployments have been stopped. Activated alarms: <CampusPulse-GetAnalytics-Errors-dev>"`
5. Verified `CampusPulse-GetAnalytics-dev:live` automatically restored to **100% `FunctionVersion: "5"`** (`RoutingConfig` cleared) and reset `CampusPulse-GetAnalytics-Errors-dev` to `OK`.

---

## 4. Preserved Custom Weighted-Alias Fallback (Distinct From Native CodeDeploy)

- `scripts/custom-lambda-canary.sh` and `scripts/canary-traffic-shift-demo.ps1` remain in the repository as **documented fallback/verification scripts** (previously verified in GitHub Actions run `48971090811` with `27 v3 / 3 v4` invocations and controlled alarm rollback).
- They do **not** replace native AWS CodeDeploy; native CodeDeploy (`d-XF5F02XBN`–`d-L3XYD9XBN` and `d-T227E8XBN`) is the primary active canary strategy on `campuspulse-dev`.
