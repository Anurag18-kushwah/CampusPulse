# CampusPulse — Last-Minute Revision Sheet (Exam Day)

---

## 1. Two-Minute Project Introduction
> "CampusPulse is a serverless Student Feedback and Analytics Platform built on AWS for Use Case UC06 (*Serverless REST API with Canary Releases*). Students submit course and faculty ratings publicly at `/feedback` without registering, and any optional roll number is hashed with SHA-256 (`anon_<16-hex>`). Administrators log in via Amazon Cognito (`Admin` group RBAC) to filter feedback using three DynamoDB Global Secondary Indexes (`EntityCreatedAtIndex`, `SubjectCreatedAtIndex`, `FacultyCreatedAtIndex`), edit/delete entries, and view Recharts analytics.  
> All infrastructure is defined as Infrastructure as Code using AWS SAM and CloudFormation across three stacks (`campuspulse-iam-bootstrap`, `campuspulse-pipeline`, `campuspulse-dev`). Every push to `main` runs lint, 25 automated tests, security scans, and `sam package` in GitHub Actions via passwordless OIDC, uploads `source/CampusPulse.zip` to S3, and triggers `CampusPulse-CICD-Pipeline` (`Source` -> `DeployDev` CloudFormation). Lambda updates deploy via `:live` aliases and AWS CodeDeploy `Canary10Percent5Minutes`, automatically rolling back if any CloudWatch Error Alarm fires."

---

## 2. One-Minute Topic Summaries

- **Architecture (1 min):** Managed multi-AZ serverless in `us-east-1`. Frontend on AWS Amplify Hosting (`daho2asq5lw8c`), API on Regional API Gateway (`dlrsvully7`), 5 decoupled Node.js 22.x Lambdas (`:live` aliases), DynamoDB single-table (`CampusPulse-Feedback-dev`, `PAY_PER_REQUEST`, 3 GSIs, KMS SSE), Cognito (`us-east-1_ICVNRZevu`), CloudWatch + SNS + CodeDeploy Canary. **No custom VPC/NAT Gateway** because all backing services are managed HTTPS endpoints, saving `~$32.85/month`.
- **AWS Services (1 min):** All 7 mandatory UC06 services are active: API Gateway, Lambda, DynamoDB, CloudFormation/SAM, CodePipeline, CodeDeploy, and CloudWatch — plus Amplify Hosting, Cognito, S3, SNS, X-Ray, and AWS Budgets (`$5/month`).
- **Security (1 min):** Defense-in-depth: Cognito `AllowAdminCreateUserOnly: true` + API GW `CognitoAuthorizer` (`401`) + Lambda `authorizeAdmin()` (`403` for non-admin). Five per-Lambda IAM roles (least privilege), `CampusPulse-Deployer-PermissionsBoundary` denying IAM escalation and `DeleteStack`, GitHub OIDC (`0` static AWS keys), TLS 1.2+, DynamoDB KMS SSE, S3 `AES256` + Public Access Block, `0` prod `npm audit` vulnerabilities, `0` committed secrets, `logger.js` redaction.
- **CI/CD & Canary (1 min):** GitHub Actions (`49084074773`) runs quality gates + `sam build`/`package`, uploads `source/CampusPulse.zip` to S3, and triggers `CampusPulse-CICD-Pipeline` (`791985d2-94cc-4dd6-a4b2-c8fda0329fe2`: `Source` -> `DeployDev` `Succeeded`). CodeBuild was cleanly eliminated because the AWS account has a `0` CodeBuild concurrency quota. CodeDeploy `Canary10Percent5Minutes` (`d-RO8JIFYBN` `Succeeded`) shifts 10% for 5 min and auto-rolls back on `ALARM_ACTIVE` (`d-T227E8XBN` -> `d-XC0I8UWBN`).
- **Monitoring & Cost (1 min):** Dashboard `CampusPulse-dev`, 8 `OK` alarms (`ActionsEnabled: true`), 14-day redacted Lambda logs, Active X-Ray tracing, confirmed SNS email subscription (`MessageId: e9bde6bd...`). Free Tier cost is `~$0.00–$0.01/month` (`~$1.00–$1.05/mo` post-Free-Tier), guarded by `$5` `CampusPulse-Monthly-Budget` (`$0.00` actual spend) and `cleanup-after-demo.ps1` for post-demo teardown.

---

## 3. Most Important 25 Rapid Viva Questions

1. **Why DynamoDB over RDS?** Spiky feedback traffic, `$0` idle via `PAY_PER_REQUEST`, 3-AZ durability, no VPC/NAT GW needed.
2. **Why 3 GSIs instead of `Scan`?** `Scan` reads the whole table; GSIs (`Entity`, `Subject`, `Faculty` + `createdAt`) give sorted `Query` + `nextToken` pagination.
3. **Why 5 Lambdas instead of 1?** Per-function least-privilege IAM roles, isolated alarms, independent canary rollouts.
4. **Why no VPC?** All backing services are HTTPS endpoints; non-VPC Lambdas use AWS multi-AZ networks and save `~$32.85/mo` NAT GW cost.
5. **What is a Lambda alias vs version?** Version (`v5`, `v7`) is immutable snapshot; `:live` alias is mutable pointer supporting `90/10` weighted traffic.
6. **How does `Canary10Percent5Minutes` work?** 10% traffic goes to candidate version for 5 minutes; if alarms stay `OK`, promotes to 100%; else rolls back.
7. **How does CodeDeploy trigger rollback?** Attached CloudWatch Error Alarm (`Errors >= 1`) enters `ALARM` -> `ALARM_ACTIVE` stops deployment -> `codeDeployRollback` restores 100% stable version (`d-T227E8XBN` -> `d-XC0I8UWBN`).
8. **Why remove CodeBuild from CodePipeline?** Account CodeBuild quota `L-9D07B6EF = 0.0` (`AccountLimitExceededException`); moving build/package to GitHub Actions keeps CodePipeline (`Source` -> `DeployDev` CFN) + CodeDeploy genuinely working.
9. **Why GitHub OIDC instead of IAM keys?** Short-lived STS tokens scoped to repo + `main` branch; zero static credentials stored in GitHub.
10. **Difference between `401` and `403`?** `401` = unauthenticated / invalid JWT (API GW); `403` = valid JWT but not in `Admin` group (Lambda `authorizeAdmin()`).
11. **Difference between `400` and `404`?** `400` = Zod/JSON validation error; `404` = valid UUID not found in DynamoDB.
12. **How is student privacy protected?** Optional `studentId` hashed with SHA-256 (`anon_<16-hex>`), omitted from API response, redacted in logs.
13. **What is Permissions Boundary?** Max permission ceiling (`CampusPulse-Deployer-PermissionsBoundary`) blocking `iam:CreateRole` & `cloudformation:DeleteStack`.
14. **Why no Secrets Manager?** No DB passwords or 3rd-party API keys exist (`$0.40/secret/mo` saved); if needed later, use SSM `SecureString` (`$0`) or Secrets Manager.
15. **How does `nextToken` pagination work?** Base64url-encoded DynamoDB `LastEvaluatedKey` passed as `ExclusiveStartKey`.
16. **How are duplicate IDs prevented?** `randomUUID()` + `ConditionExpression: "attribute_not_exists(feedbackId)"`.
17. **What happens if DynamoDB throttles?** `PAY_PER_REQUEST` auto-scales; AWS SDK v3 retries transient throttles with exponential backoff.
18. **Why `dataTraceEnabled: false` on API Gateway?** Prevents logging sensitive `Authorization` JWTs or student feedback bodies.
19. **Why `TreatMissingData: notBreaching`?** Idle periods with 0 requests don't trigger false alarms or block canary deploys.
20. **How did you verify SNS without breaking prod?** Confirmed email subscription + alarm history `Succeeded` + non-disruptive `aws sns publish` (`MessageId: e9bde6bd...`).
21. **How does X-Ray help?** Traces end-to-end latency across API Gateway -> Lambda -> DynamoDB.
22. **What is `sam package` doing?** Uploads Lambda code zips to S3 and rewrites `CodeUri` in `packaged-template.yaml`.
23. **Estimated monthly cost?** `$0.00–$0.01/mo` Free Tier; `~$1.00–$1.05/mo` post-Free-Tier (CodePipeline V1 `$1/mo`).
24. **Why is cleanup deferred?** Rubric requires live demo during evaluation and resource deletion **after** grading (`cleanup-after-demo.ps1`).
25. **Top future improvements?** Deploy `campuspulse-prod` with MFA & custom ACM domain, DynamoDB Streams pre-aggregated analytics, backend `Idempotency-Key`.

---

## 4. Exact Resource Names & URLs

- **Live Frontend:** `https://main.daho2asq5lw8c.amplifyapp.com` (Amplify App `daho2asq5lw8c`)
- **Live API:** `https://dlrsvully7.execute-api.us-east-1.amazonaws.com/dev` (API ID `dlrsvully7`)
- **GitHub Repo:** `https://github.com/Anurag18-kushwah/CampusPulse` (`main`, commit `db5b331`, run `49084074773`)
- **CodePipeline:** `CampusPulse-CICD-Pipeline` (Execution `791985d2-94cc-4dd6-a4b2-c8fda0329fe2`)
- **CodeDeploy App:** `campuspulse-dev-ServerlessDeploymentApplication-3y9UHGgDf7YP` (`d-RO8JIFYBN` OK, `d-T227E8XBN` -> `d-XC0I8UWBN` rollback)
- **CFN Stacks:** `campuspulse-iam-bootstrap`, `campuspulse-pipeline`, `campuspulse-dev`
- **DynamoDB Table:** `CampusPulse-Feedback-dev` (`EntityCreatedAtIndex`, `SubjectCreatedAtIndex`, `FacultyCreatedAtIndex`)
- **Cognito User Pool:** `us-east-1_ICVNRZevu` (`Admin` group)
- **S3 Bucket:** `campuspulse-pipeline-artifacts-723237626872-us-east-1`
- **SNS Topic:** `CampusPulse-Alerts-dev` | **Dashboard:** `CampusPulse-dev` | **Budget:** `CampusPulse-Monthly-Budget` (`$5/mo`)

---

## 5. Ten Key Technical Terms to Know
1. **Canary Deployment** — Shifting 10% traffic to a new version for 5 min before 100% promotion.
2. **Lambda Alias (`:live`)** — Mutable pointer supporting weighted routing across immutable versions.
3. **OIDC** — OpenID Connect temporary STS authentication from GitHub Actions without IAM keys.
4. **GSI** — Global Secondary Index enabling fast `Query` on non-primary-key attributes.
5. **Permissions Boundary** — IAM guardrail capping the maximum permissions a role can ever exercise.
6. **RBAC** — Role-Based Access Control (`Admin` Cognito group).
7. **Idempotency / Conditional Write** — Preventing overwrites/phantom edits (`attribute_not_exists` / `attribute_exists`).
8. **CORS Preflight (`OPTIONS`)** — Browser security handshake before cross-origin JSON/Auth requests.
9. **X-Ray Tracing** — Distributed latency tracing across API Gateway, Lambda, and DynamoDB.
10. **Lifecycle Rule** — Automated 30-day S3 object/version expiration to avoid storage creep.

---

## 6. Five Mistakes to Avoid During Viva
1. **Do NOT say "we put Lambdas inside a VPC"** — explain why omitting a custom VPC saved `~$32.85/mo` and improved cold starts.
2. **Do NOT claim CodeBuild ran inside CodePipeline** — clearly explain the `L-9D07B6EF = 0` quota and how GitHub Actions + CodePipeline (`Source` -> `DeployDev`) solved it.
3. **Do NOT run `cleanup-after-demo.ps1 -Execute` before grading ends** — only show dry-run!
4. **Do NOT confuse `401` and `403`** — `401` = missing/bad token; `403` = authenticated non-Admin user.
5. **Do NOT leave `[DEMO]` feedback rows in DynamoDB** — delete your demo record live during the Admin Management step so real data stays clean.
