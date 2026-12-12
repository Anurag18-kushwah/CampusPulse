# CampusPulse — AWS Resource Inventory, Tag Audit & Safe Post-Demo Cleanup Plan

**Audit Date:** `2026-12-12`  
**AWS Account:** `723237626872` | **Region:** `us-east-1`

> **CRITICAL SAFETY RULE:** Do **NOT** delete any AWS resource before the final IT317E teacher evaluation and viva are completed. This document records the current live inventory and provides a safe cleanup sequence for **after** final grading.

---

## 1. Live AWS Resource Inventory (`2026-12-12`)

### A. CloudFormation Stacks (3 Active Dev/CI Stacks; `campuspulse-prod` Intentionally Not Deployed)
| Stack Name | Status | Purpose | Template Source |
|---|---|---|---|
| `campuspulse-iam-bootstrap` | `UPDATE_COMPLETE` | Fixed IAM roles, Permissions Boundary, CodeDeploy/CodeBuild/CodePipeline roles | [`infrastructure/bootstrap-roles.yaml`](../infrastructure/bootstrap-roles.yaml) |
| `campuspulse-pipeline` | `UPDATE_COMPLETE` | S3 artifact bucket, GitHub OIDC provider & role, EventBridge trigger, CodeBuild projects, CodePipeline, Approval SNS topic | [`infrastructure/pipeline.yaml`](../infrastructure/pipeline.yaml) |
| `campuspulse-dev` | `UPDATE_COMPLETE` | Dev API Gateway, 5 Lambdas (`:live` aliases), DynamoDB table + 3 GSIs, Cognito User Pool + `Admin` group, 8 CloudWatch alarms, Dashboard, SNS topic | [`infrastructure/template-backend.yaml`](../infrastructure/template-backend.yaml) |
| `aws-sam-cli-managed-default` | Created by SAM CLI | Managed S3 source bucket for SAM deployments | Managed by `sam deploy` |

### B. Compute, API, Database, Auth & Frontend Resources
| Service | Resource Identifier / Name | Verified Configuration (`2026-12-12`) |
|---|---|---|
| **AWS Amplify Hosting** | `daho2asq5lw8c` (`CampusPulse-dev`) | Public HTTPS SPA: `https://main.daho2asq5lw8c.amplifyapp.com` (Latest job `5`: `SUCCEED`) |
| **Amazon API Gateway** | `dlrsvully7` (`CampusPulse-API-dev`, stage `dev`) | `https://dlrsvully7.execute-api.us-east-1.amazonaws.com/dev`, X-Ray tracing `true`, throttling `25 RPS / 50 burst`, `dataTraceEnabled: false` |
| **AWS Lambda (x5)** | `CampusPulse-CreateFeedback-dev` (`:live -> v4`)<br>`CampusPulse-GetFeedback-dev` (`:live -> v4`)<br>`CampusPulse-UpdateFeedback-dev` (`:live -> v4`)<br>`CampusPulse-DeleteFeedback-dev` (`:live -> v4`)<br>`CampusPulse-GetAnalytics-dev` (`:live -> v5`) | All `nodejs22.x`, `256 MB`, `15s` timeout, X-Ray `Active`, `DEPLOYMENT_STRATEGY=Canary10Percent5Minutes`, dedicated per-function IAM roles (`CampusPulse-Lambda-*-Role`) |
| **AWS CodeDeploy** | App `campuspulse-dev-ServerlessDeploymentApplication-3y9UHGgDf7YP`<br>5 DeploymentGroups (`campuspulse-dev-*DeploymentGroup-*`) | `CodeDeployDefault.LambdaCanary10Percent5Minutes`, service role `CampusPulse-CodeDeploy-Lambda-Role`, CloudWatch error alarms + auto-rollback + SNS triggers enabled |
| **Amazon DynamoDB** | `CampusPulse-Feedback-dev` | `ACTIVE`, `PAY_PER_REQUEST`, `ItemCount: 10` (table metric), KMS SSE (`alias/aws/dynamodb`), `DeletionProtection: false`, PITR `DISABLED` (`dev`), 3 `ACTIVE` GSIs (`EntityCreatedAtIndex`, `SubjectCreatedAtIndex`, `FacultyCreatedAtIndex`) |
| **Amazon Cognito** | User Pool `us-east-1_ICVNRZevu` (`CampusPulse-Users-dev`) / Client `2gdokq7ddof1c8vqpe96888s88` | `AllowAdminCreateUserOnly: true`, strong password policy, `Admin` group (`Precedence: 1`) |
| **Amazon S3 (x2)** | `campuspulse-pipeline-artifacts-723237626872-us-east-1`<br>`aws-sam-cli-managed-default-samclisourcebucket-ll5qalwdcrtx` | Artifact bucket: `AES256`, `Versioning: Enabled`, all 4 Public Access Block flags `true`, 30-day lifecycle expiration (current & noncurrent) |
| **Amazon CloudWatch** | Dashboard `CampusPulse-dev`<br>8 Alarms (`CampusPulse-*-dev`)<br>5 Log Groups (`/aws/lambda/CampusPulse-*-dev`) | All 8 alarms in `OK` state; all 5 log groups have `14`-day retention and active `2026/12/12` log streams |
| **Amazon SNS (x2)** | `CampusPulse-Alerts-dev`<br>`CampusPulse-Pipeline-Approvals` | Active topics; currently **0 subscriptions** attached |
| **AWS CodePipeline & CodeBuild** | `CampusPulse-CICD-Pipeline` + 4 CodeBuild projects | `Source` (`S3Source` via EventBridge `CampusPulse-S3Source-PipelineTrigger`) `Succeeded`; `BuildAndTest` blocked by `L-9D07B6EF` quota `0.0` |
| **AWS IAM** | 10+ CampusPulse roles & policies (`CampusPulse-*`, `GitHubOIDCProvider`) | Fixed least-privilege roles + `CampusPulse-Deployer-PermissionsBoundary` |

---

## 2. Resource Tag Audit (`Project`, `Environment`, `Owner`, `ManagedBy`)

Verified live via AWS CLI on `2026-12-12`:

| Resource | `Project=CampusPulse` | `Environment=dev` | `Owner` Tag | `ManagedBy` Tag | Notes |
|---|---|---|---|---|---|
| DynamoDB `CampusPulse-Feedback-dev` | Yes | Yes | `Anurag-Kushwah` | — | Defined in template `Tags`; left untouched to avoid CFN drift (`DeployRole` lacks `dynamodb:ListTagsOfResource`) |
| Cognito `us-east-1_ICVNRZevu` | Yes | Yes | `Anurag-Kushwah` | — | Defined in template `UserPoolTags`; left untouched to avoid CFN drift (`DeployRole` lacks `cognito-idp:UntagResource`) |
| SNS `CampusPulse-Alerts-dev` | Yes | Yes | `Anurag-Kushwah` | — | Defined in template `Tags`; left untouched to avoid CFN drift |
| Lambda Functions (x5) | Yes | Yes | `ProjectOwner` | `CloudFormation` | Applied safely via `aws lambda tag-resource` (no `Tags` in SAM template; zero drift) |
| API Gateway `dlrsvully7` (REST API) | Yes | Yes | `ProjectOwner` | `CloudFormation` | Applied safely via `aws apigateway tag-resource` (`Stage dev` keeps SAM-managed `Project`/`Environment`) |
| SNS `CampusPulse-Pipeline-Approvals` | Yes | Yes | `ProjectOwner` | `CloudFormation` | Applied safely via `aws sns tag-resource` |
| CloudWatch Alarms (x8) & LogGroups (x5) | Yes | Yes | `ProjectOwner` | `CloudFormation` | Applied safely via `cloudwatch tag-resource` & `logs tag-resource` |
| CodePipeline `CampusPulse-CICD-Pipeline` | Yes | Yes | `ProjectOwner` | `CloudFormation` | Applied safely via `aws codepipeline tag-resource` |
| Amplify App `daho2asq5lw8c` | Yes | Yes | `ProjectOwner` | `Amplify` | Applied safely via `aws amplify tag-resource` (provisioned outside CloudFormation) |
| S3 `PipelineArtifactsBucket` | — | — | — | — | Only `aws:cloudformation:*` system tags; `s3api put-bucket-tagging` rejected by AWS (`InvalidTag: System tags cannot be removed by requester`) |
| CloudFormation Stacks (x3) & CodeBuild | — | — | — | — | Skipped to avoid triggering stack updates across least-privilege IAM boundaries or mutating CodeBuild definitions |

**Documented Tagging Boundaries:**
- `CampusPulse-CloudFormation-DeployRole` intentionally omits `dynamodb:ListTagsOfResource` and `cognito-idp:UntagResource` (least privilege), and `PipelineArtifactsBucket` carries AWS-managed `aws:cloudformation:*` system tags that cannot be rewritten via `PutBucketTagging`. Those resources are documented as-is rather than forcing risky stack updates or IAM changes.

---

## 3. Safe Post-Demo Cleanup Checklist (Execute ONLY AFTER Final Evaluation)

> **Warning:** Run these commands **only after** your teacher completes grading and confirms you no longer need the live URLs. Criterion 7 (`Cost Awareness & Resource Hygiene`) awards marks for cleaning up resources after the final demo.

### Step 1: Verify No Production Stack Exists (or Disable Prod Deletion Protection First)
```powershell
aws cloudformation describe-stacks --stack-name campuspulse-prod --region us-east-1 2>$null
# Only if campuspulse-prod was ever deployed:
# aws dynamodb update-table --table-name CampusPulse-Feedback-prod --no-deletion-protection-enabled --region us-east-1
# aws cloudformation delete-stack --stack-name campuspulse-prod --region us-east-1
```

### Step 2: Delete AWS Amplify Hosting App
```powershell
aws amplify delete-app --app-id daho2asq5lw8c --region us-east-1
```

### Step 3: Empty Versioned S3 Buckets (Required Before Stack Deletion)
S3 buckets containing objects or object versions cannot be deleted by CloudFormation until emptied:
```powershell
# Empty versioned artifact bucket (including all versions & delete markers)
$bucket = "campuspulse-pipeline-artifacts-723237626872-us-east-1"
$versions = aws s3api list-object-versions --bucket $bucket --region us-east-1 --output json | ConvertFrom-Json
$items = @()
if ($versions.Versions) { $items += $versions.Versions | ForEach-Object { @{ Key = $_.Key; VersionId = $_.VersionId } } }
if ($versions.DeleteMarkers) { $items += $versions.DeleteMarkers | ForEach-Object { @{ Key = $_.Key; VersionId = $_.VersionId } } }
if ($items.Count -gt 0) {
  @{ Objects = $items; Quiet = $true } | ConvertTo-Json -Depth 4 | Set-Content "$env:TEMP\empty-artifacts.json" -Encoding Ascii
  aws s3api delete-objects --bucket $bucket --delete "file://$env:TEMP\empty-artifacts.json" --region us-east-1
}

# Empty SAM CLI managed bucket if removing aws-sam-cli-managed-default
aws s3 rm s3://aws-sam-cli-managed-default-samclisourcebucket-ll5qalwdcrtx --recursive --region us-east-1
```

### Step 4: Delete CloudFormation Stacks in Reverse Dependency Order
```powershell
aws cloudformation delete-stack --stack-name campuspulse-pipeline --region us-east-1
aws cloudformation wait stack-delete-complete --stack-name campuspulse-pipeline --region us-east-1

aws cloudformation delete-stack --stack-name campuspulse-dev --region us-east-1
aws cloudformation wait stack-delete-complete --stack-name campuspulse-dev --region us-east-1

aws cloudformation delete-stack --stack-name campuspulse-iam-bootstrap --region us-east-1
aws cloudformation wait stack-delete-complete --stack-name campuspulse-iam-bootstrap --region us-east-1

# Optional: remove SAM CLI managed stack
aws cloudformation delete-stack --stack-name aws-sam-cli-managed-default --region us-east-1
```

### Step 5: Verify Zero Remaining Resources (Screenshot for Criterion 7 Evidence)
```powershell
aws cloudformation list-stacks --stack-status-filter CREATE_COMPLETE UPDATE_COMPLETE --region us-east-1
aws s3 ls
aws dynamodb list-tables --region us-east-1
aws lambda list-functions --region us-east-1 --query "Functions[?starts_with(FunctionName,'CampusPulse')].FunctionName"
aws amplify list-apps --region us-east-1
```
