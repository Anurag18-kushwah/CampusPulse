# Canary Deployment & Automatic Rollback Guide

## 1. How CampusPulse Implements Genuine Lambda Canary Releases

Unlike simulated frontend delays, CampusPulse uses **AWS SAM `DeploymentPreference`**, **Lambda Published Versions**, **`live` Aliases**, **AWS CodeDeploy**, and **CloudWatch Alarms**:

- Every Lambda function in `infrastructure/template.yaml` specifies:
  - `AutoPublishAlias: live`
  - `DeploymentPreference.Type: !Ref DeploymentPreferenceType`
    - `dev`: `AllAtOnce` (fast developer iteration)
    - `prod`: `Canary10Percent5Minutes` (shifts 10% of `live` alias traffic to the new Lambda version for 5 minutes, then shifts the remaining 90% if alarms remain `OK`)
  - `DeploymentPreference.Alarms`: Per-function CloudWatch Error Alarm (`Errors >= 1` over 60 seconds on `:live` alias)
  - `DeploymentPreference.TriggerConfigurations`: Publishes `DeploymentFailure` and `DeploymentRollback` events to `CampusPulse-Alerts-prod` SNS topic.

---

## 2. Canary Deployment Sequence Diagram

```mermaid
sequenceDiagram
    participant CP as CodePipeline / CloudFormation
    participant L as AWS Lambda (live Alias)
    participant CD as AWS CodeDeploy
    participant CW as CloudWatch Error Alarm
    participant SNS as Amazon SNS Topic

    Note over L: Version 1 serves 100% of live traffic
    CP->>L: Publish Lambda Version 2
    CP->>CD: Start Deployment (Canary10Percent5Minutes)
    CD->>L: Update Alias RoutingConfig (90% v1 / 10% v2)
    Note over CD,CW: 5-Minute Canary Observation Window
    alt Alarms stay OK (0 Lambda Errors)
        CW-->>CD: State = OK
        CD->>L: Shift 100% of live traffic to Version 2
        Note over CD: Deployment Succeeded
    else Error Alarm triggers (Errors >= 1)
        CW->>CD: State = ALARM
        CD->>L: Rollback live alias to 100% Version 1
        CD->>SNS: Publish DeploymentRollback Notification
        CD-->>CP: Fail CloudFormation ChangeSet / Rollback Stack
    end
```

---

## 3. College Evaluation Demonstration Script (Live AWS)

### Step A: Show Baseline Version 1
```powershell
./scripts/canary-demo.ps1 -Environment prod -Region us-east-1
```
Point out:
- `live` alias points 100% to Version 1.
- `GetAnalytics` returns `runtimeInfo.functionVersion: "1"`.

### Step B: Trigger a Healthy Canary Release (Version 2)
1. Make a visible change (e.g., update a response message or log tag) and push to `main`.
2. CodePipeline runs `BuildAndTest` -> `DeployDev` -> waits at `ProductionApproval`.
3. Approve `ProductionApproval` in the AWS CodePipeline console.
4. During the 5-minute Canary window, run:
```powershell
aws lambda get-alias --function-name CampusPulse-CreateFeedback-prod --name live --region us-east-1
```
Observe `RoutingConfig.AdditionalVersionWeights: { "2": 0.1 }`, meaning **90% of traffic hits Version 1 and 10% hits Version 2**.
5. After 5 minutes with healthy CloudWatch alarms (`OK`), CodeDeploy shifts 100% to Version 2 (`AdditionalVersionWeights: {}`, `FunctionVersion: "2"`).

### Step C: Demonstrate Automatic Rollback on Unhealthy Version
1. Temporarily set a CloudWatch alarm to `ALARM` state (for safe evaluation testing without breaking production code) OR deploy a Canary test branch that throws an error on `/feedback`:
```powershell
# Safe alarm simulation during an active Canary window (or verify rollback trigger):
aws cloudwatch set-alarm-state `
  --alarm-name CampusPulse-CreateFeedback-Errors-prod `
  --state-value ALARM `
  --state-reason "College evaluation Canary rollback verification" `
  --region us-east-1
```
2. Observe CodeDeploy immediately abort the Canary, restore `live` alias to 100% Version 1, and send an email alert via `CampusPulse-Alerts-prod` SNS topic!
3. Reset alarm if simulated manually:
```powershell
aws cloudwatch set-alarm-state `
  --alarm-name CampusPulse-CreateFeedback-Errors-prod `
  --state-value OK `
  --state-reason "Reset after demo" `
  --region us-east-1
```

---

## 4. Verified Live DEV CodeDeploy Evidence (`campuspulse-dev`, `2026-12-12`)

- **Application:** `campuspulse-dev-ServerlessDeploymentApplication-3y9UHGgDf7YP`
- **Deployment Config:** `CodeDeployDefault.LambdaCanary10Percent5Minutes` (`10%` for `5 minutes`, `TimeBasedCanary`)
- **Promoted Canary Deployments (`Succeeded`):** `d-XF5F02XBN` (`CreateFeedback`), `d-3DZJ8WP1B` (`GetFeedback`), `d-OBJRK3XBN` (`UpdateFeedback`), `d-24Z7V4XBN` (`DeleteFeedback`), `d-L3XYD9XBN` (`GetAnalytics`)
- **Controlled `ALARM_ACTIVE` Rollback Verification:** `d-T227E8XBN` (`GetAnalytics` `90% v5 / 10% v6` -> `CampusPulse-GetAnalytics-Errors-dev` `ALARM` -> `Stopped` in 20s -> `100% v5` restored)
- **Inspection Command:** `./scripts/canary-demo.ps1 -Environment dev -Region us-east-1`
- See [`docs/cicd-and-canary-evidence.md`](cicd-and-canary-evidence.md) for full outputs.
