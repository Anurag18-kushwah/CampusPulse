# CampusPulse IAM Security & Least-Privilege Architecture

## 1. Privilege-Escalation Prevention Model

CampusPulse separates **one-time admin bootstrap** from **day-to-day DEV deployment** and **CI/CD pipeline execution** so that neither human deployers nor automated pipelines can create arbitrary IAM roles or escalate privileges:

| Artifact | Purpose | Key Guardrails |
|---|---|---|
| `infrastructure/bootstrap-roles.yaml` | One-time Account Admin stack (`campuspulse-iam-bootstrap`) | Pre-creates fixed Lambda execution roles, CodeDeploy role, CodeBuild role, CodePipeline role, and `CampusPulse-CloudFormation-DeployRole` with `CampusPulse-Deployer-PermissionsBoundary`. |
| `CampusPulse-Deployer-PermissionsBoundary` | IAM Permissions Boundary on `CampusPulse-CloudFormation-DeployRole` | Explicitly `Deny`s `iam:CreateRole`, `iam:DeleteRole`, `iam:PutRolePolicy`, `iam:AttachRolePolicy`, `iam:DetachRolePolicy`, `iam:UpdateAssumeRolePolicy`, `iam:PutRolePermissionsBoundary`, `iam:DeleteRolePermissionsBoundary`, and `cloudformation:DeleteStack`. |
| `infrastructure/policies/deployer-iam-policy.json` | Human deployer DEV-only policy | Restricted strictly to `campuspulse-dev`, `CampusPulse-*-dev`, `CampusPulse-Feedback-dev`, `CampusPulse-Alerts-dev`, and `campuspulse-frontend-dev-*`. Cannot deploy or modify `prod`. `iam:PassRole` is restricted to the 5 pre-created Lambda roles (`lambda.amazonaws.com`) and CodeDeploy role (`codedeploy.amazonaws.com`). |
| `infrastructure/policies/deployer-cicd-iam-policy.json` | CI/CD pipeline stack deployer policy | Scoped to `campuspulse-pipeline`, `CampusPulse-*` CodeBuild projects, `CampusPulse-CICD-Pipeline`. Restricts `codeconnections:PassConnection` and `codestar-connections:PassConnection` with `PassedToService: codepipeline.amazonaws.com` and `iam:PassRole` to pre-created CI/CD roles. |
| `infrastructure/policies/readonly-inspector-policy.json` | Read-only audit policy | Allows `Describe*` / `List*` / `Get*` inspection of CampusPulse stacks, Lambdas, DynamoDB, Cognito, S3, and CloudWatch with zero write permissions. |

---

## 2. Per-Function Lambda Least Privilege

Each Lambda function assumes its own dedicated pre-created IAM role from `bootstrap-roles.yaml`:

- `CampusPulse-Lambda-CreateFeedback-Role`: `dynamodb:PutItem` only on `CampusPulse-Feedback-*` (no read, update, or delete).
- `CampusPulse-Lambda-GetFeedback-Role`: `dynamodb:GetItem` on table + `dynamodb:Query` on `index/*` only (no `dynamodb:Scan`, no writes).
- `CampusPulse-Lambda-UpdateFeedback-Role`: `dynamodb:UpdateItem` only on `CampusPulse-Feedback-*`.
- `CampusPulse-Lambda-DeleteFeedback-Role`: `dynamodb:DeleteItem` only on `CampusPulse-Feedback-*`.
- `CampusPulse-Lambda-GetAnalytics-Role`: `dynamodb:Query` only on `index/EntityCreatedAtIndex`.

---

## 3. Application & Edge Security Controls

1. **Private S3 + CloudFront OAC**: `FrontendBucket` enables all 4 `PublicAccessBlockConfiguration` flags; `FrontendBucketPolicy` permits `s3:GetObject` only from `cloudfront.amazonaws.com` conditioned on `AWS:SourceArn` matching `FrontendDistribution`.
2. **Defense-in-Depth Admin Auth**: API Gateway `CognitoAuthorizer` validates Cognito JWT signatures and expiration; Lambda `authorizeAdmin()` independently verifies `"Admin"` group membership (`cognito:groups`), returning HTTP `403` for non-admin authenticated users and `401` for missing/invalid tokens.
3. **Input Validation & Privacy**: Zod validates all payloads; `sanitizeText()` strips HTML tags and control characters; optional `studentId` values are SHA-256 hashed (`anon_<16-hex>`); structured logs redact `authorization`, `password`, `token`, `comments`, and `studentId`.
## 4. Audit Findings & Minimum Required DEV Policy Updates

During live AWS inspection on `2026-12-11` (`User20-08-2026`), the following exact gaps were identified:

1. **Missing SAM Transform Permission on `CampusPulse-Dev-Deployer-Policy`** (Root Cause of `sam deploy` Failure):
   - **Evidence**: ChangeSet `InitialCreation` on `aws-sam-cli-managed-default` failed with:
     `User: arn:aws:iam::731246410146:user/User20-08-2026 is not authorized to perform: cloudformation:CreateChangeSet on resource: arn:aws:cloudformation:us-east-1:aws:transform/Serverless-2016-10-31`
   - **Why Required**: Both `aws-sam-cli-managed-default` and `infrastructure/template.yaml` declare `Transform: AWS::Serverless-2016-10-31`. CloudFormation requires the caller to hold `cloudformation:CreateChangeSet` on that transform ARN.
   - **Minimum Change**: Allow `cloudformation:CreateChangeSet` on `arn:aws:cloudformation:us-east-1:aws:transform/Serverless-2016-10-31` in `CampusPulse-Dev-Deployer-Policy`.

2. **Missing Singular `cloudformation:DescribeStackResource` Permission**:
   - **Evidence**: `aws cloudformation describe-stack-resource --stack-name aws-sam-cli-managed-default --logical-resource-id SamCliSourceBucket` returned `AccessDenied`.
   - **Why Required**: SAM CLI's `resolve_managed_bucket()` calls `DescribeStackResource` (singular), whereas `CampusPulse-Dev-Deployer-Policy` and `CampusPulse-ReadOnly-Inspector-Policy` only included `DescribeStackResources` (plural).
   - **Minimum Change**: Add `cloudformation:DescribeStackResource` to `CFNDevAppOnly` in `CampusPulse-Dev-Deployer-Policy` (scoped to `campuspulse-dev/*` and `aws-sam-cli-managed-default/*`).

3. **CloudFront Distribution Tagging Scope (`CampusPulse-CloudFormation-DeployRole`)**:
   - **Evidence**: The deployed `CampusPulse-CloudFormation-DeployRole` and `CampusPulse-Deployer-PermissionsBoundary` allow `cloudfront:CreateDistribution` and `cloudfront:TagResource`, but not `cloudfront:CreateDistributionWithTags`, which CloudFormation calls when `Tags` is set on `AWS::CloudFront::Distribution`.
   - **Fix Applied in IaC**: Removed `Tags` from `FrontendDistribution` in `infrastructure/template.yaml` so CloudFormation calls `cloudfront:CreateDistribution` without needing to recreate or alter the bootstrap IAM role/boundary.
