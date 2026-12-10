# CampusPulse CI/CD Pipeline Guide

## 1. Pipeline Architecture

CampusPulse automates build, testing, infrastructure packaging, dev deployment, manual production gating, Canary release, and CloudFront publishing using AWS CodeConnections, CodePipeline, CodeBuild, CloudFormation, and CodeDeploy.

```mermaid
flowchart LR
    GH[GitHub Repository] -->|CodeConnections Webhook| S1[Stage 1: Source]
    S1 --> S2[Stage 2: BuildAndTest<br/>ESLint · Vitest · SAM Validate & Package]
    S2 --> S3[Stage 3: DeployDev<br/>CFN Deploy + Frontend S3/CloudFront]
    S3 --> S4[Stage 4: ProductionApproval<br/>Manual Approval + SNS Alert]
    S4 --> S5[Stage 5: DeployProd<br/>CFN ChangeSet + CodeDeploy Canary10Percent5Minutes]
    S5 --> S6[Stage 6: PublishProdFrontend<br/>Build Prod Dist + S3 Sync + CF Invalidation]
```

---

## 2. GitHub & AWS CodeConnections Setup

1. Create a GitHub repository (e.g., `Anurag-kushwah/CampusPulse`) and push local commits:
   ```powershell
   git remote add origin https://github.com/Anurag-kushwah/CampusPulse.git
   git push -u origin main
   ```
2. In the **AWS Console -> Developer Tools -> Connections**, create a **GitHub** connection using the OAuth GitHub App flow (never paste PATs into source code).
3. Copy the resulting `ConnectionArn` (status `Available`).
4. Deploy `infrastructure/pipeline.yaml`:
   ```powershell
   aws cloudformation deploy `
     --template-file infrastructure/pipeline.yaml `
     --stack-name campuspulse-pipeline `
     --capabilities CAPABILITY_IAM CAPABILITY_NAMED_IAM `
     --parameter-overrides `
       GitHubOwner=Anurag-kushwah `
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
  - `sam validate` and `sam build`
  - `sam package` uploads Lambda deployment ZIPs to the pipeline artifact S3 bucket and emits `packaged-template.yaml`
  - Verifies `frontend` `npm run build` succeeds
- **Stage 3 (`DeployDev`)**: Deploys `campuspulse-dev` via CloudFormation (`infrastructure/params/dev.json`), then runs `buildspec-deploy-frontend.yml` to build the dev React bundle with dev outputs, sync to S3, invalidate CloudFront, and verify `OPTIONS /feedback`.
- **Stage 4 (`ProductionApproval`)**: Pauses for manual human sign-off and sends an SNS approval email.
- **Stage 5 (`DeployProd`)**: Uses `CHANGE_SET_REPLACE` + `CHANGE_SET_EXECUTE` on `campuspulse-prod` (`infrastructure/params/prod.json`), triggering CodeDeploy `Canary10Percent5Minutes` across all 5 Lambda `live` aliases, then publishes the production React bundle to the prod CloudFront distribution.
