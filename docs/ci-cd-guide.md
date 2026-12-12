# CampusPulse CI/CD Pipeline Guide

## 1. Pipeline Architecture

CampusPulse automates build, testing, infrastructure packaging, DEV deployment, live DEV integration checks, manual production gating, Canary release, and CloudFront publishing using AWS CodeConnections, CodePipeline, CodeBuild, CloudFormation, and CodeDeploy.

```mermaid
flowchart LR
    GH[GitHub Repository] -->|CodeConnections Webhook| S1[Stage 1: Source]
    S1 --> S2[Stage 2: BuildAndTest<br/>ESLint · Vitest · SAM Validate & Package]
    S2 --> S3[Stage 3: DeployDev<br/>CFN Deploy + Frontend S3/CloudFront]
    S3 --> S4[Stage 4: IntegrationTest<br/>Live DEV API & CloudFront Smoke Tests]
    S4 --> S5[Stage 5: ProductionApproval<br/>Manual Approval + SNS Alert]
    S5 --> S6[Stage 6: DeployProd<br/>CFN ChangeSet + CodeDeploy Canary10Percent5Minutes + Prod Frontend]
```

---

## 2. GitHub & AWS CodeConnections Setup

1. Create a GitHub repository (`Anurag18-kushwah/CampusPulse`) and push local commits:
   ```powershell
   git remote add origin https://github.com/Anurag18-kushwah/CampusPulse.git
   git push -u origin main
   ```
2. In the **AWS Console -> Developer Tools -> Connections**, create a **GitHub** connection using the OAuth GitHub App flow (never paste PATs into source code).
3. Copy the resulting `ConnectionArn` (status `Available`).
4. Ensure the one-time IAM bootstrap stack (`infrastructure/bootstrap-roles.yaml`) has been deployed by an account admin with `CodeConnectionArn=<YOUR_CONNECTION_ARN>`.
5. Deploy `infrastructure/pipeline.yaml` (no `CAPABILITY_IAM` needed because all roles are pre-created in `bootstrap-roles.yaml`):
   ```powershell
   aws cloudformation deploy `
     --template-file infrastructure/pipeline.yaml `
     --stack-name campuspulse-pipeline `
     --parameter-overrides `
       GitHubOwner=Anurag18-kushwah `
       GitHubRepo=CampusPulse `
       GitHubBranch=main `
       CodeConnectionArn=<YOUR_CONNECTION_ARN> `
       ApprovalNotificationEmail=<YOUR_EMAIL>
   ```

---

## 3. Pipeline Stage Details

- **Stage 1 (`Source`)**: `CodeStarSourceConnection` pulls `main` into `SourceArtifact` on every push.
- **Stage 2 (`BuildAndTest`)**: CodeBuild runs `buildspec.yml`:
  - `npm ci` in `backend/` and `frontend/`
  - `npm run lint` and `npm test` (fails pipeline immediately on any error)
  - `sam validate --lint` and `sam build`
  - `sam package` uploads Lambda deployment ZIPs to the pipeline artifact S3 bucket and emits `packaged-template.yaml`
  - Verifies `frontend` `npm run build` succeeds
- **Stage 3 (`DeployDev`)**: Deploys backend SAM stack `campuspulse-dev` via CloudFormation (`infrastructure/params/dev-pipeline.json`, `packaged-template.yaml`). Dev frontend is hosted on AWS Amplify Hosting (`daho2asq5lw8c`), with `buildspec-deploy-frontend.yml` available for automated Amplify builds/publishes.
- **Stage 4 (`IntegrationTest`)**: CodeBuild runs `buildspec-integration-test.yml` against the live `campuspulse-dev` stack (`GET` Amplify `/` and `/feedback` `200`, `OPTIONS /feedback` CORS, `POST /feedback` `201`, invalid payload `400`, unauthorized `GET /feedback` and `GET /analytics` `401`).
- **Stage 5 (`ProductionApproval`)**: Pauses for manual human sign-off and sends an SNS approval email.
- **Stage 6 (`DeployProd`)**: Uses `CHANGE_SET_REPLACE` + `CHANGE_SET_EXECUTE` on `campuspulse-prod` (`infrastructure/params/prod-pipeline.json`), triggering CodeDeploy `Canary10Percent5Minutes` across all 5 Lambda `live` aliases, then publishes the production React bundle to the prod CloudFront distribution.
