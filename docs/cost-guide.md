# CampusPulse AWS Resource & Cost Estimation Guide

**Target Region:** `us-east-1` (N. Virginia)
**Account:** `723237626872`
**Budget Profile:** College / Student Free-Tier Optimized Serverless Architecture

---

## 1. Resource Inventory & Free-Tier Eligibility

| Resource | Configuration | AWS Free Tier (12-Month / Always Free) | Estimated Monthly Cost (College Demo Traffic) |
|---|---|---|---|
| **AWS Lambda** (x5 functions per env) | Node.js 22.x, 256 MB, `live` alias | **Always Free:** 1M requests + 400,000 GB-sec/month | **\$0.00** |
| **Amazon DynamoDB** (`FeedbackTable`) | `PAY_PER_REQUEST`, 3 GSIs, SSE | **Always Free:** 25 GB storage + 25 WCU/RCU equivalent (on-demand free tier covers ~200M requests? Note: On-Demand pays \$1.25/million WRU, \$0.25/million RRU â€” 1,000 demo requests < \$0.01) | **\$0.00 â€“ \$0.05** |
| **Amazon API Gateway** (REST API) | Regional REST API, 1 stage per env | 1M API calls/month for first 12 months; then \$3.50/million | **\$0.00** (or < \$0.01 post-free-tier) |
| **Amazon Cognito** (`UserPool`) | Standard tier, < 50 admins | **Always Free:** 10,000 MAUs (Essentials/Lite) | **\$0.00** |
| **Amazon S3** (Frontend + Pipeline Artifacts) | Private buckets, 30-day artifact lifecycle | 5 GB standard storage (12 months); then \$0.023/GB | **\$0.00 â€“ \$0.05** |
| **AWS Amplify Hosting** (Active Dev Frontend) | `CampusPulse-dev` (`daho2asq5lw8c`), pre-built static deploy | **Always Free (12-mo / Starter):** 15 GB served/mo + 5 GB stored; \$0.15/GB beyond free tier | **\$0.00** |
| **Amazon CloudFront** (Optional in `template.yaml`) | `PriceClass_100`, OAC (pending account verification) | **Always Free:** 1 TB data transfer out + 10M HTTP/HTTPS requests/month | **\$0.00** |
| **AWS CodePipeline** (V1/V2) | 1 pipeline | 1 active pipeline/month free for first 12 months (or \$1.00/active pipeline/month after free tier) | **\$0.00 â€“ \$1.00** |
| **AWS CodeBuild** | `BUILD_GENERAL1_SMALL` (Linux) | **Always Free:** 100 build minutes/month | **\$0.00** (stay under 100 mins/mo) |
| **AWS CodeDeploy** (Lambda) | `Canary10Percent5Minutes` | **\$0.00** (no extra charge for Lambda deployments) | **\$0.00** |
| **Amazon CloudWatch** | 8 Alarms, 1 Dashboard, 14/30d log retention | **Always Free:** 10 custom metrics/alarms + 3 dashboards + 5 GB log ingestion | **\$0.00** |
| **Amazon SNS** | Email notifications | **Always Free:** 1,000 email notifications/month | **\$0.00** |

### Total Estimated Monthly Cost
- **Within AWS Free Tier:** **\$0.00 â€“ \$0.10 / month**
- **Beyond 12-Month Free Tier (for 1 dev + 1 prod stack + 1 pipeline):** **~ \$1.00 â€“ \$1.50 / month** (primarily CodePipeline \$1.00/month + minimal S3/DynamoDB on-demand cents).

---

## 2. Explicit Cost-Saving Design Decisions
1. **Zero NAT Gateways & Zero VPC Lambda:** Lambdas run outside a VPC, saving ~\$32/month per NAT Gateway.
2. **Zero EC2 / ECS / EKS / RDS:** 100% serverless pay-per-use compute and storage.
3. **DynamoDB `PAY_PER_REQUEST`:** Avoids provisioned capacity hourly charges during idle study periods.
4. **CloudWatch Log Retention (`14` days dev / `30` days prod):** Prevents indefinite log storage growth.
5. **CloudFront `PriceClass_100`:** Lowest-cost edge locations while still serving HTTPS worldwide.
6. **S3 Artifact Lifecycle (30 days):** Automatically expires old CodePipeline ZIPs and SAM packages.

