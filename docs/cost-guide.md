# CampusPulse AWS Resource & Cost Estimation Guide

**Target Region:** `us-east-1` (N. Virginia)  
**Account:** `723237626872`  
**Budget Profile:** College / Student Free-Tier Optimized Serverless Architecture  
**Last Audited:** `2026-12-12`

---

## 1. AWS Pricing Calculator Assumptions & Monthly Estimate

**Assumed Demo / Academic Usage Profile (Dev Environment):**
- ~1,000 student feedback submissions & admin API calls/month (~200ms avg Lambda duration at 256 MB = ~50 GB-sec/month)
- < 1 MB DynamoDB table + 3 GSIs (~2,000 RRUs + ~500 WRUs/month)
- < 10 MB S3 artifact storage + < 50 MB Lambda log ingestion/month
- < 50 MB Amplify static hosting transfer/month
- < 10 Cognito admin MAUs/month
- `0` NAT Gateways, `0` EC2/RDS instances, `0` customer-managed KMS keys, `0` Secrets Manager secrets

| Service | Live Resource / Configuration | Estimated Monthly Usage | Free Tier Eligibility | Estimated Monthly Cost (Within Free Tier) | Estimated Monthly Cost (Post-12-Month Free Tier) |
|---|---|---|---|---|---|
| **AWS Lambda** (x5) | `CampusPulse-*-dev`, Node.js 22.x, 256 MB, `:live` alias | ~1,000 invocations, ~50 GB-sec | **Always Free:** 1M requests + 400,000 GB-sec/mo | **\$0.00** | **\$0.00** |
| **Amazon DynamoDB** | `CampusPulse-Feedback-dev`, `PAY_PER_REQUEST`, 3 GSIs, AWS-managed KMS SSE | < 1 MB storage, ~2,000 RRUs, ~500 WRUs | **Always Free:** 25 GB storage (on-demand requests billed at \$0.25/M RRUs, \$1.25/M WRUs) | **\$0.00 – \$0.01** | **\$0.00 – \$0.01** |
| **Amazon API Gateway** | `CampusPulse-API-dev` (`dlrsvully7`), Regional REST API | ~1,000 API calls | **12-Month Free:** 1M REST API calls/mo; then \$3.50/M | **\$0.00** | **\$0.00 – \$0.01** |
| **Amazon Cognito** | `CampusPulse-Users-dev` (`us-east-1_ICVNRZevu`) | < 10 MAUs | **Always Free:** 10,000 MAUs (Essentials/Lite) | **\$0.00** | **\$0.00** |
| **AWS Amplify Hosting** | `CampusPulse-dev` (`daho2asq5lw8c`), pre-built static deploy | < 5 MB stored, < 50 MB served | **Free Tier:** 5 GB stored + 15 GB served/mo | **\$0.00** | **\$0.00 – \$0.01** |
| **Amazon S3** | `campuspulse-pipeline-artifacts-*` & SAM bucket (`AES256`, 30d lifecycle) | < 10 MB | **12-Month Free:** 5 GB Standard; then \$0.023/GB | **\$0.00** | **\$0.00 – \$0.01** |
| **AWS CodePipeline** | `CampusPulse-CICD-Pipeline` (V1) | 1 active pipeline | **12-Month Free:** 1 active pipeline/mo; then \$1.00/active pipeline/mo | **\$0.00** | **\$1.00** |
| **AWS CodeBuild** | 4 projects defined (`BUILD_GENERAL1_SMALL`, currently quota `0.0`) | 0 min (quota-blocked) | **Always Free:** 100 build min/mo | **\$0.00** | **\$0.00** |
| **AWS CodeDeploy** | Native Lambda `CodeDeployDefault.LambdaCanary10Percent5Minutes` | Dev canary deployments | Free for AWS Lambda deployments | **\$0.00** | **\$0.00** |
| **Amazon CloudWatch** | `CampusPulse-dev` dashboard, 8 Alarms, 5 Log Groups (14d retention) | 8 alarms, 1 dashboard, < 50 MB logs | **Always Free:** 10 alarm metrics, 3 dashboards, 5 GB log ingestion | **\$0.00** | **\$0.00** |
| **Amazon SNS** | `CampusPulse-Alerts-dev`, `CampusPulse-Pipeline-Approvals` | < 100 emails | **Always Free:** 1,000 email notifications/mo | **\$0.00** | **\$0.00** |
| **AWS KMS & Secrets Manager** | AWS-managed keys (`alias/aws/dynamodb`, `alias/aws/s3`); 0 CMKs, 0 secrets | Default AWS-managed SSE only | **\$0.00** (avoids \$1.00/mo/CMK & \$0.40/mo/secret) | **\$0.00** | **\$0.00** |
| **Amazon CloudFront** | Defined in `template.yaml` (`PriceClass_100`, not deployed) | 0 requests | **Always Free:** 1 TB transfer + 10M requests/mo | **\$0.00** | **\$0.00** |

### Total Estimated Monthly Cost
- **Within AWS Free Tier:** **\$0.00 – \$0.01 / month**
- **After 12-Month Free Tier:** **~\$1.00 – \$1.05 / month** (almost entirely the \$1.00/month CodePipeline V1 active pipeline charge).

---

## 2. Explicit Cost-Saving Design Decisions
1. **Zero NAT Gateways & Zero VPC Lambda:** Lambdas run outside a VPC, saving ~\$32.85/month per NAT Gateway.
2. **Zero EC2 / ECS / EKS / RDS:** 100% serverless pay-per-use compute and storage.
3. **DynamoDB `PAY_PER_REQUEST`:** Avoids provisioned capacity hourly charges during idle study periods.
4. **CloudWatch Log Retention (`14` days dev / `30` days prod):** Prevents indefinite log storage growth.
5. **AWS-Managed KMS Keys & Zero Unnecessary Secrets:** Avoids \$1.00/month per CMK and \$0.40/month per Secrets Manager secret since no runtime secrets exist.
6. **S3 Artifact Lifecycle (30 days):** Automatically expires old `source/CampusPulse.zip` versions and SAM packages.

---

## 3. Resource Tagging & Post-Demo Hygiene

- **Tagging Audit:** `FeedbackTable`, `CampusPulseUserPool`, and `AlertsTopic` carry `Project=CampusPulse`, `Environment=dev`, and `Owner=Anurag-Kushwah`; 5 Lambda functions, API Gateway `dlrsvully7`, `CampusPulse-Pipeline-Approvals`, 8 CloudWatch alarms, 5 Lambda log groups, CodePipeline, and Amplify app `daho2asq5lw8c` are tagged with `Project=CampusPulse`, `Environment=dev`, `Owner=ProjectOwner`, and `ManagedBy=CloudFormation`/`Amplify`. S3 `PipelineArtifactsBucket` (`InvalidTag: System tags cannot be removed by requester`) and CFN stack tags are skipped safely. See [AWS Resource Inventory & Tag Audit](final-aws-resource-inventory.md).
- **Post-Demo Cleanup:** Per IT317E Evaluation Guideline 6, delete all AWS resources **after** final evaluation using the step-by-step teardown commands in [final-aws-resource-inventory.md](final-aws-resource-inventory.md#3-safe-post-demo-cleanup-checklist-execute-only-after-final-evaluation).
