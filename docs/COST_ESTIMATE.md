# CampusPulse — AWS Cost Estimate & Resource Hygiene

**Region:** `us-east-1` (N. Virginia) | **Account:** `723237626872` | **Audit Date:** `2026-12-13`

> **Transparency Note:** No fabricated AWS Cost Explorer figures or synthetic Pricing Calculator exports are claimed. Monthly cost estimates below are calculated directly from published AWS `us-east-1` on-demand rates applied to CampusPulse's verified resource configurations and academic demo traffic assumptions.

---

## 1. AWS Services Used, Usage Assumptions & Monthly Cost Estimate

### Assumed Academic Demo Workload
- **Traffic:** ~1,000 API requests/month (~300 student submissions, ~700 admin reads/analytics), < 50 MB frontend assets served, < 50 MB CloudWatch logs ingested, < 15 MB S3 artifacts stored, < 10 Cognito Admin MAUs.
- **Free Tier Note:** Free Tier allowances depend on the account's 12-month Free Tier eligibility window (`12-Month Free` vs `Always Free`). Both scenarios are shown explicitly below.

| AWS Service | Verified Configuration | Main Cost Driver | Free Tier Allowance | Est. Monthly Cost (Within 12-Mo Free Tier) | Est. Monthly Cost (Post-12-Mo Free Tier) |
|---|---|---|---|---|---|
| **AWS Lambda (x5)** | `nodejs22.x`, `256 MB`, `15s` timeout (`Create/Get/Update/DeleteFeedback`, `GetAnalytics`) | Request count (`$0.20/1M`) + GB-sec (`$0.0000166667/GB-s`) | **Always Free:** 1M requests + 400,000 GB-sec/mo | **\$0.00** | **\$0.00** |
| **Amazon API Gateway** | Regional REST API `dlrsvully7` (`/dev`), throttling `25 RPS / 50 burst` | REST API calls (`$3.50/1M` calls) | **12-Month Free:** 1M REST API calls/mo | **\$0.00** | **\$0.00 – \$0.01** |
| **Amazon DynamoDB** | `CampusPulse-Feedback-dev`, `PAY_PER_REQUEST`, 3 GSIs, AWS-managed KMS SSE | On-demand WRUs (`$1.25/1M`) & RRUs (`$0.25/1M`), storage (`$0.25/GB-mo` after 25 GB) | **Always Free:** 25 GB storage (requests billed on-demand) | **\$0.00 – \$0.01** | **\$0.00 – \$0.01** |
| **Amazon Cognito** | User Pool `us-east-1_ICVNRZevu` (`AllowAdminCreateUserOnly: true`) | Monthly Active Users (MAUs) | **Always Free:** 10,000 MAUs | **\$0.00** | **\$0.00** |
| **AWS Amplify Hosting** | App `daho2asq5lw8c`, static bundle built in GitHub Actions (0 Amplify build min) | Storage (`$0.023/GB`) + data served (`$0.15/GB`) | **12-Month Free:** 5 GB stored + 15 GB served/mo | **\$0.00** | **\$0.00 – \$0.01** |
| **Amazon S3 (x2)** | `campuspulse-pipeline-artifacts-723237626872-us-east-1` (`AES256`, 30d lifecycle) + SAM bucket | GB-month (`$0.023/GB`) + PUT/GET requests | **12-Month Free:** 5 GB + 2,000 PUT + 20,000 GET/mo | **\$0.00** | **\$0.00 – \$0.01** |
| **Amazon CloudWatch** | Dashboard `CampusPulse-dev`, 8 Alarms, 5 Log Groups (`14`-day retention) | Log ingestion (`$0.50/GB`), alarms after 10 free (`$0.10`), dashboards after 3 free (`$3.00`) | **Always Free:** 10 alarms, 3 dashboards, 5 GB log ingestion | **\$0.00** | **\$0.00** |
| **Amazon SNS** | `CampusPulse-Alerts-dev` (1 confirmed email sub), `CampusPulse-Pipeline-Approvals` | Email deliveries (`$2.00/100k` after 1,000 free) | **Always Free:** 1,000 email notifications/mo | **\$0.00** | **\$0.00** |
| **AWS CodePipeline** | `CampusPulse-CICD-Pipeline` (V1, 2 stages) | Active pipeline/month (`$1.00/mo`) | **12-Month Free:** 1 active pipeline/mo | **\$0.00** | **\$1.00** |
| **AWS CodeDeploy** | Native Lambda `Canary10Percent5Minutes` | Free for AWS Lambda | Always \$0 | **\$0.00** | **\$0.00** |
| **AWS CodeBuild** | Unused (eliminated from pipeline; account quota `0.0`) | Build minutes (`$0.005/min` after 100 free) | **Always Free:** 100 build min/mo | **\$0.00** | **\$0.00** |
| **KMS & Secrets Manager** | AWS-managed keys (`$0`); `0` CMKs, `0` Secrets Manager secrets | CMK `$1.00/mo`; Secret `$0.40/mo` | \$0 (not provisioned) | **\$0.00** | **\$0.00** |
| **Total Estimated Cost** | | | | **\$0.00 – \$0.01 / mo** | **~\$1.00 – \$1.05 / mo** |

### AWS Pricing Calculator Calculation Method
To reproduce this estimate in the **AWS Pricing Calculator** (`https://calculator.aws`):
1. Select **Region:** `US East (N. Virginia) us-east-1`.
2. Add **AWS Lambda:** `5` functions, `x86_64`, `256 MB` memory, `1,000` requests/mo, `200 ms` avg duration.
3. Add **Amazon API Gateway:** REST API, `1,000` requests/mo.
4. Add **Amazon DynamoDB:** On-Demand capacity, `1 GB` storage (under 25 GB Free Tier), `500` WRUs + `2,000` RRUs/mo.
5. Add **AWS CodePipeline:** `1` V1 pipeline (`$1.00/mo` after Free Tier).
6. Add **CloudWatch / Cognito / S3 / SNS:** enter `50 MB` logs, `8` standard alarms, `1` dashboard, `10` MAUs, `0.02 GB` S3 storage.

---

## 2. Active Billing Guardrail & Cost-Control Recommendations

- **Active AWS Budget Alert (`CampusPulse-Monthly-Budget`):** Configured on `2026-12-13` (`BudgetLimit: $5.00 USD/month`, `ACTUAL > 80%` and `FORECASTED > 100%` email notifications; `$0.00` cost within AWS Budgets' 2-budget free allowance). Current AWS Budgets `CalculatedSpend.ActualSpend`: **`$0.00 USD`**. *(Note: `ce:GetCostAndUsage` is not enabled for the IAM user on this account; cost visibility is tracked via AWS Budgets + Billing Console.)*
1. **No Custom VPC / NAT Gateway (`~$32.85/month` saved):** Serverless HTTPS integration avoids NAT Gateways (`~$0.045/hr`) and VPC Interface Endpoints (`~$7.20/mo` per AZ).
2. **DynamoDB `PAY_PER_REQUEST`:** Zero fixed RCU/WCU charges during semester breaks while scaling instantaneously during peak feedback collection.
3. **Bounded Retention:** `14`-day CloudWatch log retention in `dev` (`30` days in `prod`) and `30`-day S3 object + noncurrent-version expiration on `PipelineArtifactsBucket`.
4. **Zero Idle Compute & Zero Unnecessary Paid Security Primitives:** AWS-managed KMS encryption (`$0/mo`) instead of CMKs (`$1/mo`), and zero Secrets Manager secrets (`$0.40/mo` saved) because no third-party secrets exist.

---

## 3. Resource Tagging & Safe Post-Demo Cleanup Strategy

- **Tagging:** Template-managed resources (`CampusPulse-Feedback-dev`, Cognito `us-east-1_ICVNRZevu`, `CampusPulse-Alerts-dev`) carry `Project=CampusPulse`, `Environment=dev`, `Owner=Anurag-Kushwah`; Lambdas, API GW `dlrsvully7`, alarms, log groups, CodePipeline, and Amplify carry `Project=CampusPulse`, `Environment=dev`, `Owner=ProjectOwner`, `ManagedBy=CloudFormation`/`Amplify`. Protected AWS system tags on S3 (`aws:cloudformation:*`) are documented in [`docs/final-aws-resource-inventory.md`](final-aws-resource-inventory.md).
- **Cleanup Strategy (After Final Evaluation Only):**
  - Do **not** delete resources before grading completes.
  - Use [`scripts/cleanup-after-demo.ps1`](../scripts/cleanup-after-demo.ps1) (dry-run by default; requires `-Execute -ConfirmDeleteFeedbackData` and interactive confirmation, and exports `CampusPulse-Feedback-dev` to `campuspulse-feedback-backup.json` before deleting stacks in reverse dependency order: Amplify -> empty S3 bucket -> `campuspulse-pipeline` -> `campuspulse-dev` -> `campuspulse-iam-bootstrap`).
