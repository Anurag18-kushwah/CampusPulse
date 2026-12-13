# CampusPulse — Live Demonstration & Viva Preparation Guide

**Use Case:** `UC06 — Serverless REST API with Canary Releases` (`IT317E DevOps Engineering`)  
**Live Frontend:** `https://main.daho2asq5lw8c.amplifyapp.com`  
**Live API:** `https://dlrsvully7.execute-api.us-east-1.amazonaws.com/dev`

---

## 1. Recommended 7–10 Minute Live Demonstration Sequence

1. **Architecture & Problem Statement (1 min)**
   - Open [`docs/architecture.md`](architecture.md) and [`docs/architecture-diagram.mmd`](architecture-diagram.mmd).
   - Explain why CampusPulse uses 5 decoupled Lambdas, 3 DynamoDB GSIs (zero `Scan`), and managed multi-AZ serverless networking without a custom VPC (`~$32.85/mo` NAT Gateway avoided).
2. **Student Feedback Submission & Validation (1.5 min)**
   - Open `https://main.daho2asq5lw8c.amplifyapp.com/feedback`.
   - Submit a live student feedback entry (e.g. `Cloud Computing & DevOps`, `Dr. Ananya Sharma`, `5` stars, optional student ID `2024CS042`).
   - Show that `POST /feedback` requires no student login (`201 Created`), sanitizes comments, and hashes `studentId` with SHA-256 (`studentId` omitted from API response).
   - Show invalid input rejection (`400 Validation failed`).
3. **API Security & Admin Cognito Login (1.5 min)**
   - Run `./scripts/verify-api.ps1 -ApiBaseUrl "https://dlrsvully7.execute-api.us-east-1.amazonaws.com/dev" -FrontendUrl "https://main.daho2asq5lw8c.amplifyapp.com"` to show unauthenticated `GET /feedback` and `GET /analytics` return `401`.
   - Sign in on `https://main.daho2asq5lw8c.amplifyapp.com/admin/login` using Cognito SRP (`Admin` group).
   - Explain defense-in-depth: API Gateway `CognitoAuthorizer` (`401`) + Lambda `authorizeAdmin()` checking `cognito:groups` (`403` for non-admin).
4. **Admin Dashboard, CRUD & GSI Queries (1.5 min)**
   - On `/admin/feedback`: filter by Subject (`SubjectCreatedAtIndex`), Faculty (`FacultyCreatedAtIndex`), edit rating (`PUT /feedback/{id}`), and delete the demo test entry (`DELETE /feedback/{id}`) to keep real data clean.
   - On `/admin/analytics`: show Recharts analytics powered by `GetAnalytics` querying `EntityCreatedAtIndex` with `ProjectionExpression` and returning live Lambda version metadata.
   - Optionally run requests in Postman using [`docs/CampusPulse.postman_collection.json`](CampusPulse.postman_collection.json).
5. **CI/CD, Lambda Versions/Aliases, Canary & Rollback (2 min)**
   - Show `.github/workflows/deploy-source.yml` + `infrastructure/pipeline.yaml`: GitHub Actions OIDC runs lint, tests, security scans, `sam build`, `sam package`, uploads `source/CampusPulse.zip` to S3, and triggers `CampusPulse-CICD-Pipeline` (`Source` -> `DeployDev` native CloudFormation `CREATE_UPDATE` — zero CodeBuild dependency).
   - Run `./scripts/canary-demo.ps1 -Environment dev -Region us-east-1` to display:
     - All 5 Lambda `:live` aliases (`CreateFeedback`/`GetFeedback`/`UpdateFeedback`/`DeleteFeedback` `v5`, `GetAnalytics` `v7`).
     - Native AWS CodeDeploy `CodeDeployDefault.LambdaCanary10Percent5Minutes` (`d-XF5F02XBN`–`d-L3XYD9XBN`, `d-RO8JIFYBN` `Succeeded`).
     - Controlled `ALARM_ACTIVE` automatic rollback (`d-T227E8XBN` stopped in `20.6s`, rollback `d-XC0I8UWBN` restored `100% v5`).
6. **Monitoring, Security & Cost Hygiene (1 min)**
   - Show CloudWatch Dashboard `CampusPulse-dev` + 8 `OK` alarms wired to confirmed SNS topic `CampusPulse-Alerts-dev`.
   - Show [`docs/COST_ESTIMATE.md`](COST_ESTIMATE.md) (`~$0.00–$0.01/mo` Free Tier) and [`scripts/cleanup-after-demo.ps1`](../scripts/cleanup-after-demo.ps1) (for post-evaluation teardown).

---

## 2. Design Trade-offs

| Decision | Chosen Option | Alternative Not Chosen | Rationale |
|---|---|---|---|
| **Networking** | Managed Serverless (No Custom VPC) | Lambdas in Private VPC + NAT GW | Backing services (DynamoDB, Cognito, API GW) are HTTPS endpoints; avoids `~$32.85/mo` NAT GW and ENI cold-start/IP limits. |
| **Database Access** | Single DynamoDB Table + 3 GSIs (`Query`) | Full-table `Scan` / RDS MySQL | `PAY_PER_REQUEST` costs `$0` idle and scales across 3 AZs; GSIs provide `O(log N)` sorted queries with `nextToken`. |
| **CI/CD Build Orchestration** | GitHub Actions OIDC (`sam build`/`package`) -> S3 -> CodePipeline (`Source` + `DeployDev` CFN) | CodeBuild inside CodePipeline | Account CodeBuild concurrency quota `L-9D07B6EF = 0.0` blocked builds (`AccountLimitExceededException`); moving packaging to GitHub Actions preserves native AWS CodePipeline + CloudFormation + CodeDeploy. |
| **Canary Deployment** | Native AWS CodeDeploy `Canary10Percent5Minutes` | `AllAtOnce` direct update | Shifts `10%` traffic for 5 minutes and automatically rolls back on CloudWatch `ALARM_ACTIVE` (`$0` cost for Lambda). |
| **Secrets & Encryption** | AWS-managed KMS (`$0/mo`), GitHub OIDC, 0 Secrets Manager secrets | Customer-managed CMK (`$1/mo`) + IAM access keys | No third-party DB passwords/API keys exist; OIDC eliminates static AWS keys in GitHub. |

---

## 3. Likely UC06 & AWS SAA-C03 Viva Questions & Answers

1. **Q: How do Lambda versions and aliases enable zero-downtime canary releases?**  
   **A:** Each deployment publishes an immutable numeric Lambda version (code + config snapshot). API Gateway invokes the mutable `:live` alias (`CreateFeedbackFunction:live`), never `$LATEST`. CodeDeploy updates the alias `RoutingConfig` (`AdditionalVersionWeights: {"<new>": 0.1}`) to send 10% of invocations to the new version and 90% to the stable version for 5 minutes before promoting to 100% or rolling back.
2. **Q: Why did you remove CodeBuild from CodePipeline, and does the solution still satisfy UC06?**  
   **A:** AWS account `723237626872` has CodeBuild quota `L-9D07B6EF = 0.0` (`AccountLimitExceededException`). GitHub Actions (OIDC) performs lint, tests, security scans, `sam validate`, `sam build`, and `sam package`, uploads `source/CampusPulse.zip` to S3, and triggers **AWS CodePipeline (`CampusPulse-CICD-Pipeline`)** which runs `Source` (S3) -> `DeployDev` (CloudFormation `CREATE_UPDATE`) -> **AWS CodeDeploy (`Canary10Percent5Minutes`)**. All mandatory UC06 AWS services remain genuinely active.
3. **Q: How does CodeDeploy know when to roll back automatically?**  
   **A:** Each Lambda `DeploymentGroup` attaches its per-function CloudWatch Error Alarm (`Errors >= 1` in 60s) with `AutoRollbackConfiguration` (`DEPLOYMENT_STOP_ON_ALARM`). When an alarm enters `ALARM` during the 5-minute bake window, CodeDeploy stops the deployment and executes `codeDeployRollback` (`LambdaAllAtOnce`) back to 100% of the previous stable version (verified live in `d-T227E8XBN` -> `d-XC0I8UWBN`).
4. **Q: Why do you validate authorization in both API Gateway and Lambda?**  
   **A:** Defense-in-depth (`CO5`). API Gateway `CognitoAuthorizer` rejects missing/expired/invalid JWTs (`401`) before Lambda is invoked, while `authorizeAdmin()` in `backend/shared/auth.js` verifies `"Admin"` membership in `cognito:groups` (`403` for non-admin authenticated users).
5. **Q: Why does DynamoDB use 3 GSIs instead of `Scan`?**  
   **A:** `Scan` reads every item in the table, consuming excess RCUs and degrading latency as data grows. `EntityCreatedAtIndex`, `SubjectCreatedAtIndex`, and `FacultyCreatedAtIndex` allow `Query` with `ScanIndexForward: false` (newest first) and `ExclusiveStartKey` (`nextToken`) pagination.
6. **Q: Why did you omit a custom VPC, and when would you add one?**  
   **A:** DynamoDB, Cognito, API Gateway, and CloudWatch are managed HTTPS services; non-VPC Lambdas run inside AWS-managed multi-AZ microVMs at `$0` network overhead. We would attach a VPC only if connecting to private resources like Amazon RDS, ElastiCache, or internal ALB endpoints (plus VPC Endpoints / NAT Gateways).
7. **Q: How is student privacy protected on public submissions?**  
   **A:** Optional `studentId` is one-way hashed with SHA-256 (`anon_<16-hex>`) before DynamoDB persistence, omitted from API responses, and redacted alongside `comments`, `authorization`, and tokens in CloudWatch JSON logs (`backend/shared/logger.js`).

*(Extended 32-question bank available in [`docs/viva-questions.md`](viva-questions.md).)*
