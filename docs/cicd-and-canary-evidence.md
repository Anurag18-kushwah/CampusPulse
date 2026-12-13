# CampusPulse — CI/CD & Native AWS CodeDeploy Canary Evidence

**Audit Date:** `2026-12-13`  
**AWS Account:** `723237626872` | **Region:** `us-east-1` | **Environment:** `campuspulse-dev`

---

## 1. CI/CD Architecture & End-to-End Flow (CodeBuild-Free)

```mermaid
flowchart LR
    GH[GitHub Push to main] -->|OIDC sts:AssumeRoleWithWebIdentity| GHA[GitHub Actions Workflow<br/>deploy-source.yml]
    GHA -->|1. Lint, Tests, Secret Scan, npm audit| Gate{Quality Gates}
    Gate -->|Pass| PKG[2. sam validate, sam build & sam package<br/>packaged-template.yaml + S3 ZIP]
    PKG -->|Upload Clean ZIP| S3[(S3: source/CampusPulse.zip<br/>Versioned + AES256)]
    GHA -->|3. StartPipelineExecution| CP[AWS CodePipeline<br/>CampusPulse-CICD-Pipeline]
    CP -->|Stage 1: S3Source| CP1[Succeeded]
    CP1 -->|Stage 2: DeployDev CFN CREATE_UPDATE| SAM[Deploy campuspulse-dev]
    SAM -->|New Lambda Version| CD[4. Native AWS CodeDeploy<br/>CodeDeployDefault.LambdaCanary10Percent5Minutes]
    CD -->|90% Stable / 10% Canary for 5 min| CW{CloudWatch Alarms OK?}
    CW -->|Yes| Prom[Promote :live Alias to 100%]
    CW -->|ALARM| Roll[Auto-Rollback :live to Stable + SNS Alert]
    SAM -->|Stack Outputs| Amp[5. Build React + Publish to AWS Amplify<br/>main.daho2asq5lw8c.amplifyapp.com]
    Amp --> Int[6. Live Integration & Alias Checks]
```

---

## 2. CI/CD Verification Status

### A. GitHub Actions (CI Quality Gates, SAM Packaging & Pipeline Orchestrator)
- **Authentication:** Passwordless GitHub OIDC (`https://token.actions.githubusercontent.com`) -> `CampusPulse-GitHubActions-SourceRole` (zero long-lived AWS keys).
- **Orchestration Design:** GitHub Actions runs ESLint, Vitest unit/integration tests, Vite production build check, secret scanning, `npm audit`, `sam validate --lint`, `sam build`, and `sam package`, uploads `source/CampusPulse.zip` (containing `packaged-template.yaml` and `infrastructure/params/dev-pipeline.json`) to S3, triggers **AWS CodePipeline (`CampusPulse-CICD-Pipeline`)**, waits for the exact `pipelineExecutionId`, publishes the React SPA to Amplify Hosting, and runs live integration + alias + alarm checks.
- **Previous Full-Suite Run:** `48971090811` (`https://github.com/Anurag18-kushwah/CampusPulse/actions/runs/48971090811`) — all 5 jobs succeeded.

### B. AWS CodePipeline (`CampusPulse-CICD-Pipeline` — Zero CodeBuild Actions)
- **Pipeline Stages (Verified via `aws codepipeline get-pipeline`):**
  1. `Source` (`S3Source` -> `SourceArtifact`)
  2. `DeployDev` (`DeployDevStack` CloudFormation `CREATE_UPDATE` consuming `SourceArtifact::packaged-template.yaml` + `SourceArtifact::infrastructure/params/dev-pipeline.json`)
- **Verified End-to-End Execution (`6a6336ac-54b3-47d9-a596-f2890bbd3887`):**
  - Triggered by `CampusPulse-GitHubActions-SourceRole` via `StartPipelineExecution`
  - `Source` (`S3Source`): **Succeeded**
  - `DeployDev` (`DeployDevStack`): **Succeeded** (`Stack campuspulse-dev was updated.`)
- **Historical CodeBuild Blocker Resolved:** AWS CodeBuild concurrency quota `L-9D07B6EF = 0.0` (Support Case `179709868000792`) previously blocked `BuildAndTest` with `AccountLimitExceededException`. Eliminating CodeBuild from `CampusPulse-CICD-Pipeline` resolved the blocker cleanly while keeping native AWS CodePipeline + CloudFormation + CodeDeploy active.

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
