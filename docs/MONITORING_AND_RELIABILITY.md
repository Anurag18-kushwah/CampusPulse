# CampusPulse — Monitoring, Logging, Alerting & Reliability

**AWS Account:** `723237626872` | **Region:** `us-east-1` | **Stack:** `campuspulse-dev`  
**Audit Date:** `2026-12-13`

---

## 1. CloudWatch Observability Inventory (Verified Live)

### A. CloudWatch Dashboard & Tracing
- **Dashboard:** `CampusPulse-dev` (`https://us-east-1.console.aws.amazon.com/cloudwatch/home?region=us-east-1#dashboards:name=CampusPulse-dev`)
  - Tracks API Gateway `4XXError`, `5XXError`, `Count`, `Latency`; Lambda `Invocations`, `Errors`, `Duration` across all 5 functions; and health status of all 8 alarms.
- **AWS X-Ray Active Tracing:** Enabled on `API Gateway` stage `dev` (`tracingEnabled: true`) and all 5 Lambda functions (`Tracing: Active`).

### B. CloudWatch Log Groups & Structured Log Hygiene
- 5 dedicated log groups (`/aws/lambda/CampusPulse-{CreateFeedback,GetFeedback,UpdateFeedback,DeleteFeedback,GetAnalytics}-dev`) with **`RetentionInDays: 14`** in `dev` (`30` in `prod`).
- `backend/shared/logger.js` emits structured JSON logs and recursively redacts `authorization`, `password`, `token`, `idtoken`, `accesstoken`, `refreshtoken`, `comments`, `studentid`, and `secret` to `"[REDACTED]"`.
- API Gateway stage `dev` sets `dataTraceEnabled: false` so request bodies and JWT headers are never written to execution logs.

### C. CloudWatch Alarms (8 Alarms — All Verified `OK` & `ActionsEnabled: true`)

| Alarm Name | Metric / Namespace | Threshold & Period | `ActionsEnabled` | `AlarmActions` |
|---|---|---|---|---|
| `CampusPulse-CreateFeedback-Errors-dev` | `AWS/Lambda` `Errors` (`CreateFeedback-dev`) | `Sum >= 1` (1x 60s) | `true` | `CampusPulse-Alerts-dev` |
| `CampusPulse-CreateFeedback-Duration-dev` | `AWS/Lambda` `Duration` p95 (`CreateFeedback-dev`) | `p95 > 3000 ms` (2x 60s) | `true` | `CampusPulse-Alerts-dev` |
| `CampusPulse-GetFeedback-Errors-dev` | `AWS/Lambda` `Errors` (`GetFeedback-dev`) | `Sum >= 1` (1x 60s) | `true` | `CampusPulse-Alerts-dev` |
| `CampusPulse-UpdateFeedback-Errors-dev` | `AWS/Lambda` `Errors` (`UpdateFeedback-dev`) | `Sum >= 1` (1x 60s) | `true` | `CampusPulse-Alerts-dev` |
| `CampusPulse-DeleteFeedback-Errors-dev` | `AWS/Lambda` `Errors` (`DeleteFeedback-dev`) | `Sum >= 1` (1x 60s) | `true` | `CampusPulse-Alerts-dev` |
| `CampusPulse-GetAnalytics-Errors-dev` | `AWS/Lambda` `Errors` (`GetAnalytics-dev`) | `Sum >= 1` (1x 60s) | `true` | `CampusPulse-Alerts-dev` |
| `CampusPulse-Api5XX-dev` | `AWS/ApiGateway` `5XXError` (`CampusPulse-API-dev`, `dev`) | `Sum >= 1` (1x 60s) | `true` | `CampusPulse-Alerts-dev` |
| `CampusPulse-Api4XX-dev` | `AWS/ApiGateway` `4XXError` (`CampusPulse-API-dev`, `dev`) | `Sum >= 25` (1x 300s) | `true` | `CampusPulse-Alerts-dev` |

### D. SNS Topic & Confirmed Subscription
- **Alerts Topic:** `arn:aws:sns:us-east-1:723237626872:CampusPulse-Alerts-dev`
- **Email Subscription:** Verified **Confirmed** (`SubscriptionArn: arn:aws:sns:us-east-1:723237626872:CampusPulse-Alerts-dev:ed60d85d-c6ea-48c3-b878-695f18110496`, protocol `email`).

---

## 2. CodeDeploy Canary Rollback & Notification Configuration

Each Lambda function in `infrastructure/template-backend.yaml` binds its `DeploymentPreference` to:
- **Strategy:** `CodeDeployDefault.LambdaCanary10Percent5Minutes` (`90%` stable / `10%` candidate for 5 minutes)
- **Service Role:** `CampusPulse-CodeDeploy-Lambda-Role` (`AWSCodeDeployRoleForLambda` + `sns:Publish` on `CampusPulse-Alerts-*`)
- **Alarm Guard:** Per-function CloudWatch Error Alarm (`ignorePollAlarmFailure: false`)
- **Auto-Rollback Events:** `DEPLOYMENT_FAILURE`, `DEPLOYMENT_STOP_ON_ALARM`, `DEPLOYMENT_STOP_ON_REQUEST`
- **SNS Triggers:** `DeploymentFailure` and `DeploymentRollback` -> `CampusPulse-Alerts-dev`

---

## 3. Failure, Detection, Notification & Recovery Matrix

| Failure Scenario | Detection Mechanism | Notification Path | Automatic Rollback / Recovery | Verified Evidence |
|---|---|---|---|---|
| **1. Faulty Canary Lambda Release** (e.g., unhandled exception during `90/10` window) | Per-function CloudWatch Error Alarm (`Errors >= 1` in 60s) transitions `OK` -> `ALARM`; CodeDeploy polls alarm continuously (`ignorePollAlarmFailure: false`). | CloudWatch Alarm publishes to `CampusPulse-Alerts-dev` + CodeDeploy `DeploymentRollback` trigger publishes to `CampusPulse-Alerts-dev` (delivered to confirmed email subscription). | CodeDeploy immediately stops the canary deployment (`DEPLOYMENT_STOP_ON_ALARM`), triggers rollback deployment (`CodeDeployDefault.LambdaAllAtOnce`), and restores `:live` alias to `100%` previous stable version. | **Verified Live:** Controlled deployment `d-T227E8XBN` stopped within `20.6s` (`ALARM_ACTIVE` on `CampusPulse-GetAnalytics-Errors-dev`), rollback `d-XC0I8UWBN` `Succeeded`, restoring `:live` to `100% v5`. |
| **2. API Gateway 5XX Surge / Latency Spike** | `CampusPulse-Api5XX-dev` (`Sum >= 1`) or `CampusPulse-CreateFeedback-Duration-dev` (`p95 > 3000ms`). | Alarm transitions to `ALARM` -> `CampusPulse-Alerts-dev` confirmed email notification. | Isolate offending function via `CampusPulse-dev` dashboard + X-Ray traces; revert alias with `aws lambda update-alias` or redeploy stable commit via GitHub Actions + CodePipeline. | Alarms verified `OK`, `ActionsEnabled: true`, `AlarmActions: CampusPulse-Alerts-dev`. Direct `aws cloudwatch describe-alarm-history` (`CampusPulse-GetAnalytics-Errors-dev`, `2026-12-12T23:19:36+05:30`) confirms `HistoryItemType: Action`, `actionState: Succeeded` publishing to `CampusPulse-Alerts-dev` alongside `d-T227E8XBN` rollback. |
| **3. Abusive / Malformed Client Traffic** | `CampusPulse-Api4XX-dev` (`Sum >= 25` over 5 min) + API GW stage throttling (`25 RPS`, `50 burst`). | Alarm notifies `CampusPulse-Alerts-dev`. | API Gateway throttling sheds excess bursts (`429`); Zod validation (`400`) and CognitoAuthorizer (`401`/`403`) reject invalid/unauthenticated requests before hitting DynamoDB. | Live smoke tests confirm `400` on invalid `POST /feedback` and `401` on unauthenticated admin endpoints. |
| **4. CI/CD Deployment Failure** | GitHub Actions `deploy-dev` polls exact CodePipeline `pipelineExecutionId`; CloudFormation `CREATE_UPDATE` rolls back stack changes on failure. | GitHub Actions prints `list-action-executions` table and fails the workflow run. | CloudFormation preserves last known-good stack state (`UPDATE_ROLLBACK_COMPLETE`); existing `:live` aliases remain unaffected. | Verified `6a6336ac-54b3-47d9-a596-f2890bbd3887` succeeded cleanly across `Source` and `DeployDev`. |
