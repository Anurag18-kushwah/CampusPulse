# CampusPulse CI/CD Pipeline Guide

## 1. Pipeline Architecture

CampusPulse automates packaging, build, testing, infrastructure packaging, DEV deployment, live DEV integration checks, manual production gating, and Canary release using **GitHub Actions (OIDC)**, **Amazon S3 (versioned + EventBridge)**, **Amazon EventBridge**, **AWS CodePipeline**, **CodeBuild**, **CloudFormation**, and **CodeDeploy**.

```mermaid
flowchart LR
    GH[GitHub main Push / Manual Dispatch] -->|GitHub Actions OIDC| S3[(S3: source/CampusPulse.zip<br/>Versioned + AES-256)]
    S3 -->|EventBridge Object Created| S1[Stage 1: Source<br/>S3Source Poll=false]
    S1 --> S2[Stage 2: BuildAndTest<br/>ESLint · Vitest · SAM Validate & Package]
    S2 --> S3Stage[Stage 3: DeployDev<br/>CFN Deploy campuspulse-dev]
    S3Stage --> S4[Stage 4: IntegrationTest<br/>Live DEV API & Amplify Smoke Tests]
    S4 --> S5[Stage 5: ProductionApproval<br/>Manual Approval + SNS Alert]
    S5 --> S6[Stage 6: DeployProd<br/>CFN ChangeSet + CodeDeploy Canary10Percent5Minutes]
```

---

## 2. GitHub Actions OIDC → S3 Source Setup

1. [`.github/workflows/deploy-source.yml`](../.github/workflows/deploy-source.yml) runs on push to `main` or `workflow_dispatch`:
   - Packages a clean ZIP (`/tmp/CampusPulse.zip`) excluding `.git`, `.github`, `node_modules`, `.aws-sam`, `frontend/dist`, `.env*` (preserving `frontend/.env.example`), and key/log files.
   - Authenticates to AWS via **GitHub OIDC** (`aws-actions/configure-aws-credentials@v4`, zero long-lived IAM access keys) assuming `arn:aws:iam::723237626872:role/CampusPulse-GitHubActions-SourceRole`.
   - Uploads `source/CampusPulse.zip` with `AES256` encryption to `campuspulse-pipeline-artifacts-723237626872-us-east-1`.
2. [`infrastructure/pipeline.yaml`](../infrastructure/pipeline.yaml) provisions:
   - `GitHubOIDCProvider` (`https://token.actions.githubusercontent.com`, audience `sts.amazonaws.com`).
   - `GitHubActionsSourceRole` (`CampusPulse-GitHubActions-SourceRole`) restricted by `StringEquals` on `aud: sts.amazonaws.com` and `sub` (`repo:Anurag18-kushwah/CampusPulse:ref:refs/heads/main` and GitHub's immutable subject `repo:Anurag18-kushwah@191970849/CampusPulse@1493717268:ref:refs/heads/main`), with `s3:PutObject` scoped solely to `source/CampusPulse.zip`.
   - `PipelineArtifactsBucket` with S3 Versioning (`Enabled`), EventBridge notifications (`EventBridgeEnabled: true`), and 30-day object/noncurrent-version expiration.
   - `S3SourcePipelineTriggerRule` (`CampusPulse-S3Source-PipelineTrigger`) matching `aws.s3` `Object Created` on `source/CampusPulse.zip` to start `CampusPulse-CICD-Pipeline` once per upload.
3. Deploy `campuspulse-pipeline`:
   ```powershell
   aws cloudformation deploy `
     --template-file infrastructure/pipeline.yaml `
     --stack-name campuspulse-pipeline `
     --region us-east-1 `
     --capabilities CAPABILITY_NAMED_IAM
   ```

---

## 3. Pipeline Stage Details

- **Stage 1 (`Source`)**: `S3Source` (`AWS` / `S3` / `1`) pulls `source/CampusPulse.zip` into `SourceArtifact` with `PollForSourceChanges: "false"`, triggered once per upload by EventBridge rule `CampusPulse-S3Source-PipelineTrigger` (verified `Succeeded` in `b5728f0b-95b3-4f66-80a3-31898ebaa759`).
- **Stage 2 (`BuildAndTest`)**: CodeBuild runs `buildspec.yml` *(currently blocked in AWS CodePipeline by account concurrency quota `L-9D07B6EF = 0.0`; all build/lint/test/security checks execute cleanly on GitHub Actions OIDC `.github/workflows/deploy-source.yml`)*:
  - `npm ci` in `backend/` and `frontend/`
  - `npm run lint` and `npm test` (fails pipeline immediately on any error)
  - `sam validate --lint` and `sam build`
  - `sam package` uploads Lambda deployment ZIPs to the pipeline artifact S3 bucket and emits `packaged-template.yaml`
  - Verifies `frontend` `npm run build` succeeds
- **Stage 3 (`DeployDev`)**: Deploys backend SAM stack `campuspulse-dev` via CloudFormation (`infrastructure/template-backend.yaml`, `DeploymentPreferenceType=Canary10Percent5Minutes`) triggering **native AWS CodeDeploy `CodeDeployDefault.LambdaCanary10Percent5Minutes`**. Dev frontend is hosted on AWS Amplify Hosting (`daho2asq5lw8c`), published automatically by GitHub Actions.
- **Stage 4 (`IntegrationTest`)**: Runs live Amplify & API Gateway smoke tests (`GET` Amplify `/` and `/feedback` `200`, `OPTIONS /feedback` CORS, `POST /feedback` `201`, invalid payload `400`, unauthorized `GET /feedback` and `GET /analytics` `401`).
- **Stage 5 (`ProductionApproval`)**: Pauses for manual human sign-off (CodePipeline `ManualApproval` + GitHub Actions `environment: production` in `.github/workflows/deploy-prod.yml`).
- **Stage 6 (`DeployProd`)**: Held intentionally pending approval; uses `CHANGE_SET_REPLACE` + `CHANGE_SET_EXECUTE` on `campuspulse-prod` with `Canary10Percent5Minutes`.
