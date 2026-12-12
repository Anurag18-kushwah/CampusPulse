# CampusPulse — AWS Cost Estimation & Resource Management

**Target Region:** `us-east-1` (N. Virginia)  
**AWS Account:** `723237626872`  
**Audit Date:** `2026-12-12`

> **Transparency Note:** No AWS Cost Explorer billing figures are fabricated here. Estimates below are derived from published AWS `us-east-1` pricing models applied to CampusPulse's verified configurations and realistic academic demo usage.

---

## 1. Pricing Models & Per-Service Cost Analysis

| AWS Service | Live Resource / Configuration | Pricing Model | Assumed Academic Demo Usage | Free Tier Coverage | Est. Monthly Cost (Within Free Tier) | Est. Monthly Cost (Post-12-Month Free Tier) |
|---|---|---|---|---|---|---|
| **AWS Lambda** (x5) | `CampusPulse-CreateFeedback-dev`, `GetFeedback-dev`, `UpdateFeedback-dev`, `DeleteFeedback-dev`, `GetAnalytics-dev` (`nodejs22.x`, `256 MB`, `15s` timeout, `:live` alias) | Pay-per-request + GB-second compute (`$0.20/1M` requests, `$0.0000166667/GB-sec`) | ~1,000 invocations/mo, ~200ms avg = ~50 GB-sec | **Always Free:** 1M requests + 400,000 GB-sec/mo | **\$0.00** | **\$0.00** |
| **Amazon API Gateway** | `CampusPulse-API-dev` (`dlrsvully7`, Regional REST API, stage `dev`) | Pay-per-request (`$3.50/1M` REST calls) | ~1,000 API calls/mo | **12-Month Free:** 1M REST API calls/mo | **\$0.00** | **\$0.00 – \$0.01** |
| **Amazon DynamoDB** | `CampusPulse-Feedback-dev` (`PAY_PER_REQUEST`, 3 GSIs: `EntityCreatedAtIndex`, `SubjectCreatedAtIndex`, `FacultyCreatedAtIndex`, AWS-managed KMS SSE) | **On-Demand (`PAY_PER_REQUEST`)** (`$1.25/1M` WRUs, `$0.25/1M` RRUs, `$0.25/GB-mo` after 25 GB) vs Provisioned WCU/RCU | < 1 MB storage, ~500 WRUs, ~2,000 RRUs/mo | **Always Free:** 25 GB storage (requests billed on-demand at fractions of a cent) | **\$0.00 – \$0.01** | **\$0.00 – \$0.01** |
| **Amazon Cognito** | `CampusPulse-Users-dev` (`us-east-1_ICVNRZevu`, `Admin` group) | Per Monthly Active User (MAU) | < 10 admin MAUs/mo | **Always Free:** 10,000 MAUs (Essentials/Lite) | **\$0.00** | **\$0.00** |
| **AWS Amplify Hosting** | `CampusPulse-dev` (`daho2asq5lw8c`), pre-built static artifact deploy | Per GB stored (`$0.023/GB`) & GB served (`$0.15/GB`) + build minutes (0 used; built in GitHub Actions) | < 5 MB stored, < 50 MB served/mo | **Free Tier:** 5 GB stored + 15 GB served/mo | **\$0.00** | **\$0.00 – \$0.01** |
| **Amazon S3** (x2) | `campuspulse-pipeline-artifacts-723237626872-us-east-1` (`AES256`, versioning, 30d lifecycle) & `aws-sam-cli-managed-default-samclisourcebucket-ll5qalwdcrtx` | Per GB-month (`$0.023/GB` Standard) + PUT/GET requests | < 15 MB stored, ~20–50 artifact uploads/mo | **12-Month Free:** 5 GB Standard + 2,000 PUTs + 20,000 GETs | **\$0.00** | **\$0.00 – \$0.01** |
| **Amazon CloudWatch** | Dashboard `CampusPulse-dev`, 8 Metric Alarms, 5 Lambda Log Groups (`14`-day retention) | Per alarm (`$0.10/alarm` after 10 free), dashboard (`$3/mo` after 3 free), log ingestion (`$0.50/GB`) | 8 alarms, 1 dashboard, < 50 MB logs/mo | **Always Free:** 10 alarm metrics, 3 dashboards, 5 GB log ingestion + 5 GB log archive | **\$0.00** | **\$0.00** |
| **Amazon SNS** | `CampusPulse-Alerts-dev`, `CampusPulse-Pipeline-Approvals` | Per 100k email notifications (`$2.00/100k` after 1,000 free) | < 100 email alerts/mo | **Always Free:** 1,000 email notifications/mo | **\$0.00** | **\$0.00** |
| **AWS CodePipeline** | `CampusPulse-CICD-Pipeline` (V1) | Per active pipeline/month (`$1.00/active pipeline/mo` after 12-mo free) | 1 active pipeline | **12-Month Free:** 1 active pipeline/mo | **\$0.00** | **\$1.00** |
| **AWS CodeBuild** | 4 projects (`BUILD_GENERAL1_SMALL`, quota `0.0`) | Per build minute (`$0.005/min` after 100 free) | 0 min (quota `0.0`; CI runs on GitHub Actions) | **Always Free:** 100 build min/mo | **\$0.00** | **\$0.00** |
| **AWS CodeDeploy** | Native Lambda `CodeDeployDefault.LambdaCanary10Percent5Minutes` | **Free for AWS Lambda deployments** | Dev canary deployments | Always \$0 for AWS Lambda | **\$0.00** | **\$0.00** |
| **KMS & Secrets Manager** | AWS-managed keys (`alias/aws/dynamodb`, `alias/aws/s3`); `0` CMKs, `0` secrets | CMK `$1.00/key/mo`; Secrets Manager `$0.40/secret/mo` | Not provisioned (not needed) | \$0 for AWS-managed encryption | **\$0.00** | **\$0.00** |

**Total Estimated Monthly Cost:**
- **Within 12-Month AWS Free Tier:** **\$0.00 – \$0.01 / month**
- **Post-12-Month Free Tier:** **~\$1.00 – \$1.05 / month** (predominantly CodePipeline V1 active pipeline fee if retained).

---

## 2. Pay-Per-Request vs. Provisioned Capacity Justification

- **DynamoDB `PAY_PER_REQUEST` vs. Provisioned RCU/WCU:** College student feedback arrives in sharp end-of-semester spikes separated by weeks of near-zero traffic. `PAY_PER_REQUEST` charges \$0 for idle periods and auto-scales instantaneously without throttling or capacity tuning.
- **Zero VPC / Zero NAT Gateway:** Placing Lambdas in a private VPC with a NAT Gateway would cost **~\$32.85/month** plus data transfer; running Lambdas outside a VPC over TLS to DynamoDB/Cognito saves 100% of that fixed cost.
- **S3 Lifecycle & CloudWatch Retention:** `PipelineArtifactsBucket` expires current and noncurrent object versions after **30 days**, and Lambda log groups expire logs after **14 days** (`dev`) / **30 days** (`prod`) to prevent unbounded storage accumulation.

---

## 3. Resource Tagging Audit & Safe Guidance

- **Template-Managed Stateful Resources (`Project=CampusPulse`, `Environment=dev`, `Owner=Anurag-Kushwah`):** `CampusPulse-Feedback-dev` (DynamoDB), `us-east-1_ICVNRZevu` (Cognito User Pool), `CampusPulse-Alerts-dev` (SNS); `API Gateway Stage dev` carries `Project=CampusPulse`, `Environment=dev`.
- **Direct CLI-Tagged Resources (`Project=CampusPulse`, `Environment=dev`, `Owner=ProjectOwner`, `ManagedBy=CloudFormation`/`Amplify`):** 5 Lambda functions, API Gateway REST API `dlrsvully7`, `CampusPulse-Pipeline-Approvals`, 8 CloudWatch alarms, 5 Lambda log groups, CodePipeline `CampusPulse-CICD-Pipeline`, and Amplify app `daho2asq5lw8c` (`ManagedBy=Amplify`).
- **Documented Tagging Boundaries:** `CampusPulse-CloudFormation-DeployRole` intentionally omits `dynamodb:ListTagsOfResource` and `cognito-idp:UntagResource`, and S3 `PipelineArtifactsBucket` carries AWS-managed `aws:cloudformation:*` system tags that AWS rejects modifying via `PutBucketTagging` (`InvalidTag: System tags cannot be removed by requester`). Those resources and CFN stack-level tags are documented in [`docs/final-aws-resource-inventory.md`](final-aws-resource-inventory.md) rather than forcing risky stack updates.

---

## 4. Post-Evaluation Cleanup Reminder

Per IT317E Evaluation Guideline 6, **do not delete any AWS resource before teacher evaluation and viva**. After grading is complete, execute the full ordered teardown in [`docs/final-aws-resource-inventory.md`](final-aws-resource-inventory.md#3-safe-post-demo-cleanup-checklist-execute-only-after-final-evaluation).
