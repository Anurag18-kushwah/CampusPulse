# CampusPulse — AWS Well-Architected Pillar Mapping & Networking Justification

**Use Case:** `UC06 — Serverless REST API with Canary Releases`  
**Architecture Profile:** 100% Managed Serverless (`AWS Amplify Hosting`, `Amazon API Gateway`, `AWS Lambda`, `Amazon DynamoDB`, `Amazon Cognito`, `Amazon S3`, `Amazon CloudWatch`, `Amazon SNS`, `AWS SAM / CloudFormation`)

---

## 1. Why VPC, Subnets, and Security Groups Are Not Required (and Would Harm This Design)

The generic `IT317E` evaluation rubric mentions *"Architecture diagram with AZs, subnets, data flow"* and *"Networking (VPC, SG, subnets) set up correctly"* because most course use cases (`UC01`–`UC05`, `UC07`, `UC12`, `UC13`) run EC2 instances, ALBs, ECS tasks, or RDS databases inside customer-managed VPCs.

For **CampusPulse (UC06 — Serverless REST API)**, placing Lambda functions inside a custom VPC is **unnecessary and counterproductive** for four verified architectural reasons:

1. **All Backing Services Are Public-Endpoint AWS Managed Services:**
   - CampusPulse uses **DynamoDB** (HTTPS endpoint over AWS backbone), **Cognito** (HTTPS OIDC/JWKS), **CloudWatch Logs / X-Ray**, and **API Gateway** — zero RDS databases, zero ElastiCache clusters, and zero private-subnet EC2 instances exist.
2. **AWS Lambda Runs Inside AWS-Managed Multi-AZ VPCs by Default:**
   - Non-VPC Lambda functions execute inside AWS-managed, multi-AZ isolated Firecracker microVM networks with automatic fault-tolerant scaling and zero ENI/subnet IP exhaustion risk.
3. **Avoiding Unnecessary NAT Gateway Cost (`~$32.85/month` Saved):**
   - A Lambda attached to private subnets needing outbound internet/AWS API access (e.g., Cognito JWKS verification) would require either a **NAT Gateway (`~$0.045/hr` = `~$32.85/mo` + data processing)** or multiple **VPC Interface Endpoints (`~$7.20/mo` each per AZ)**, violating Criterion 7 (Free Tier Cost Optimization).
4. **Access Control Is Enforced at Identity & API Layers Instead of IP Subnets:**
   - **Edge:** AWS Amplify Hosting (`HTTPS` only) + API Gateway (`HTTPS` only, `ThrottlingRateLimit: 25`, `ThrottlingBurstLimit: 50`).
   - **AuthN/AuthZ:** Cognito User Pool (`AllowAdminCreateUserOnly: true`) + API Gateway `CognitoAuthorizer` + Lambda `authorizeAdmin()` `"Admin"` group RBAC.
   - **Data Plane:** Per-function least-privilege IAM execution roles (`CampusPulse-Lambda-*-Role`) instead of coarse network-level security groups.

> **Note for Optional CloudFront Origin (`template.yaml`):** Even when S3 + CloudFront OAC is enabled, S3 remains completely private (`BlockPublicAcls/Policy = true`) and accepts `s3:GetObject` strictly from `cloudfront.amazonaws.com` conditioned on `AWS:SourceArn`.

---

## 2. High Availability (HA) & Scalability Decisions

| Layer | Multi-AZ / HA Design | Scalability & Concurrency Behavior |
|---|---|---|
| **Frontend (`AWS Amplify Hosting`)** | Managed CloudFront-backed CDN distribution across edge POPs | Scales automatically for static SPA assets without server capacity planning |
| **API (`Amazon API Gateway`)** | Regional API Gateway endpoint deployed across multiple AZs in `us-east-1` | Automatic scaling; protected against bursts/abuse by stage throttling (`25 RPS` steady, `50` burst) |
| **Compute (`AWS Lambda`)** | Managed multi-AZ execution across `us-east-1` Availability Zones | Scales per concurrent request (`256 MB`, `15s` timeout); immutable versions + `:live` alias allow zero-downtime `90/10` canary shifts and instant rollback |
| **Database (`Amazon DynamoDB`)** | Data synchronously replicated across 3 AZs within `us-east-1` by AWS | `PAY_PER_REQUEST` scales read/write capacity automatically for end-semester feedback spikes and drops to `$0` when idle; 3 GSIs eliminate `Scan` bottlenecks |
| **Auth (`Amazon Cognito`)** | Managed regional multi-AZ identity store | Scales automatically (`10,000` MAUs Free Tier) |

---

## 3. Mapping to All Six AWS Well-Architected Framework Pillars

### 1. Operational Excellence
- **Infrastructure as Code:** Entire stack defined declaratively in modular CloudFormation/SAM templates ([`bootstrap-roles.yaml`](../infrastructure/bootstrap-roles.yaml), [`template-backend.yaml`](../infrastructure/template-backend.yaml), [`template.yaml`](../infrastructure/template.yaml), [`pipeline.yaml`](../infrastructure/pipeline.yaml)).
- **Automated CI/CD & Quality Gates:** GitHub Actions OIDC pipeline ([`.github/workflows/deploy-source.yml`](../.github/workflows/deploy-source.yml)) enforces ESLint, 25 Vitest unit/integration tests, secret scanning, `npm audit`, `sam validate --lint`, `sam build`, live API/Amplify smoke checks, and `:live` weighted-alias canary validation on every `main` push.
- **Safe Rollouts & Runbooks:** `campuspulse-dev` uses native AWS CodeDeploy `CodeDeployDefault.LambdaCanary10Percent5Minutes` (`d-XF5F02XBN`..`d-L3XYD9XBN`), production workflow ([`.github/workflows/deploy-prod.yml`](../.github/workflows/deploy-prod.yml)) enforces a manual approval gate, and `docs/final-demo-checklist.md` documents repeatable verification and recovery.

### 2. Security
- **Identity & Least Privilege:** Separation of one-time admin bootstrap (`campuspulse-iam-bootstrap`) from deployments (`CampusPulse-CloudFormation-DeployRole` capped by `CampusPulse-Deployer-PermissionsBoundary` denying `iam:CreateRole` and `cloudformation:DeleteStack`), 5 per-function Lambda IAM roles, and passwordless GitHub Actions OIDC (`CampusPulse-GitHubActions-SourceRole`).
- **Defense-in-Depth Auth:** Cognito `AllowAdminCreateUserOnly: true` + API Gateway `CognitoAuthorizer` + Lambda `authorizeAdmin()` checking `cognito:groups` for `"Admin"`.
- **Data Protection & Privacy:** TLS 1.2+ in transit; DynamoDB SSE-KMS (`alias/aws/dynamodb`) and S3 `AES256` at rest; Zod validation + HTML tag stripping; SHA-256 `studentId` anonymization (`anon_<16-hex>`); structured JSON log redaction (`authorization`, `password`, `token`, `comments`, `studentId`).

### 3. Reliability
- **Fault Isolation:** Five decoupled Lambda functions ensure a bug or throttle in `GetAnalytics` cannot break public `POST /feedback` submissions.
- **Data Integrity:** Conditional DynamoDB writes (`attribute_not_exists(feedbackId)` on create; `attribute_exists(feedbackId)` on update/delete) prevent overwrites and phantom mutations. Prod template enables DynamoDB PITR (`PointInTimeRecoveryEnabled: true`) and `DeletionProtectionEnabled: true`.
- **Observability & Automated Rollback:** 8 CloudWatch alarms (`Errors >= 1`, `Api5XX >= 1`, `Api4XX >= 25`, `CreateFeedback p95 Duration > 3000ms`), `CampusPulse-dev` dashboard, X-Ray Active tracing, SNS `CampusPulse-Alerts-dev`, and verified native AWS CodeDeploy automatic rollback on `ALARM_ACTIVE` (`d-T227E8XBN` -> `100% v5` restored).

### 4. Performance Efficiency
- **Zero-Scan DynamoDB Access:** All list, filter, and analytics queries use GSIs (`EntityCreatedAtIndex`, `SubjectCreatedAtIndex`, `FacultyCreatedAtIndex`) with `ScanIndexForward: false` and `base64url` `nextToken` cursor pagination.
- **Projection & Caching:** `GetAnalytics` uses `ProjectionExpression` on `EntityCreatedAtIndex` to avoid fetching unneeded attributes; `backend/shared/auth.js` caches the Cognito JWKS verifier across warm Lambda invocations.
- **Modern Runtime & Edge:** Node.js 22.x (`x86_64`) with `--enable-source-maps`; Vite-minified React SPA served via Amplify CDN.

### 5. Cost Optimization
- **Zero Idle Compute:** 100% pay-per-use serverless (no EC2, RDS, ECS, or NAT Gateways).
- **Right-Sized & Free-Tier Aligned:** `256 MB` Lambda memory, DynamoDB `PAY_PER_REQUEST`, AWS-managed KMS keys (`$0/mo` vs `$1/mo` CMK), no unnecessary Secrets Manager secrets (`$0.40/mo` saved), `14`-day CloudWatch log retention in `dev` (`30` days in `prod`), and `30`-day S3 artifact/noncurrent-version lifecycle expiration.
- **Cleanup Hygiene:** Documented post-evaluation teardown procedure in [`docs/final-aws-resource-inventory.md`](final-aws-resource-inventory.md) to ensure `$0` ongoing charges after grading.

### 6. Sustainability
- **High Utilization Serverless Compute:** Multi-tenant Lambda microVMs and serverless DynamoDB consume compute/storage only during active student/admin requests, avoiding 24/7 idle EC2/RDS instances during semester breaks.
- **Data Lifecycle Minimization:** 14-day log retention, 30-day S3 object expiration, and DynamoDB `ProjectionExpression` reduce unnecessary storage and network data transfer.
