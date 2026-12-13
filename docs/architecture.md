# CampusPulse Architecture & Data Flow

## 1. Problem Statement & Proposed Solution

### Problem Statement
College departments often collect student feedback via disconnected paper forms or static spreadsheets, making it difficult to track subject-wise and faculty-wise trends, enforce privacy, or safely roll out backend updates without interrupting submissions.

### Proposed Solution
**CampusPulse** is a fully serverless AWS student feedback and analytics platform (`UC06 — Serverless REST API with Canary Releases`):
- **Public Student Submission (`POST /feedback`)**: Frictionless, no-registration feedback form with Zod schema validation, HTML/control-character sanitization, and optional SHA-256 student ID anonymization.
- **Protected Administrator Console**: Amazon Cognito authentication + `Admin` group RBAC enforced at both API Gateway (`CognitoAuthorizer`) and Lambda (`authorizeAdmin`).
- **Efficient DynamoDB Access**: Single-table design (`CampusPulse-Feedback-<env>`) with 3 Global Secondary Indexes (`EntityCreatedAtIndex`, `SubjectCreatedAtIndex`, `FacultyCreatedAtIndex`) using `Query` + continuation tokens instead of full-table `Scan`.
- **CodeBuild-Free CI/CD & Zero-Downtime Canary Releases**: GitHub Actions (OIDC) runs quality gates, security scans, `sam validate`, `sam build`, and `sam package`, uploads `source/CampusPulse.zip` to S3, triggers `CampusPulse-CICD-Pipeline` (`Source` -> `DeployDev` native CloudFormation), and AWS CodeDeploy shifts traffic (`Canary10Percent5Minutes`) across immutable Lambda versions via `:live` aliases guarded by CloudWatch Error Alarms and SNS notifications.

---

## 2. System Architecture & CI/CD Diagram

Editable Mermaid source: [`docs/architecture-diagram.mmd`](architecture-diagram.mmd)

```mermaid
flowchart TB
    subgraph Users["Public & Admin Users (HTTPS / TLS 1.2+)"]
        Student["Student Browser"]
        Admin["Admin Browser"]
    end

    subgraph Region["AWS Region: us-east-1 (Managed Multi-AZ Serverless — No Custom VPC Required)"]
        subgraph EdgeAuth["Frontend Hosting & Identity"]
            Amp["AWS Amplify Hosting (Managed Multi-AZ CDN)\nhttps://main.daho2asq5lw8c.amplifyapp.com"]
            Cognito["Amazon Cognito User Pool\nus-east-1_ICVNRZevu + Admin Group"]
        end

        subgraph APILayer["API Layer (Regional Multi-AZ)"]
            APIGW["Amazon API Gateway REST API\ndlrsvully7 (/dev) + CognitoAuthorizer"]
        end

        subgraph Compute["AWS Lambda (Managed Multi-AZ Firecracker MicroVMs, Node.js 22.x)"]
            L1["CreateFeedback:live (v5)"]
            L2["GetFeedback:live (v5)"]
            L3["UpdateFeedback:live (v5)"]
            L4["DeleteFeedback:live (v5)"]
            L5["GetAnalytics:live (v7)"]
        end

        subgraph Canary["Traffic Shifting & Auto-Rollback"]
            CD["AWS CodeDeploy\nCodeDeployDefault.LambdaCanary10Percent5Minutes\n(90% Stable / 10% Canary for 5 min)"]
        end

        subgraph Data["Persistence (Synchronous 3-AZ Replication)"]
            DDB[("Amazon DynamoDB: CampusPulse-Feedback-dev\nKMS SSE + 3 GSIs")]
        end

        subgraph Observability["Monitoring, Logging & Alerts"]
            CW["Amazon CloudWatch\nDashboard CampusPulse-dev + 8 Alarms + 5 Log Groups + X-Ray"]
            SNS["Amazon SNS\nCampusPulse-Alerts-dev (Confirmed Email)"]
        end

        subgraph CICD["CodeBuild-Free AWS Deployment Pipeline"]
            S3Art[("S3 Artifact Bucket (AES256 + Versioned)\nsource/CampusPulse.zip + sam-artifacts/dev/*")]
            CP["AWS CodePipeline: CampusPulse-CICD-Pipeline\n1. Source (S3Source)\n2. DeployDev (CloudFormation CREATE_UPDATE)"]
            CFN["AWS CloudFormation / SAM\ncampuspulse-dev + Permissions Boundary"]
        end
    end

    subgraph GitHub["GitHub Actions CI/CD (OIDC Passwordless Auth)"]
        GHA["deploy-source.yml\nLint, Tests, Scans, SAM Build/Package,\nS3 Upload, Trigger & Track CodePipeline,\nAmplify Deploy & Live Integration Checks"]
    end

    Student -->|HTTPS SPA| Amp
    Admin -->|HTTPS SPA| Amp
    Admin -->|SRP Sign-In -> JWT| Cognito
    Student -->|POST /feedback| APIGW
    Admin -->|GET/PUT/DELETE + Bearer JWT| APIGW
    APIGW -->|Validate JWT| Cognito
    APIGW --> L1 & L2 & L3 & L4 & L5
    L1 & L2 & L3 & L4 & L5 --> DDB
    L1 & L2 & L3 & L4 & L5 --> CW
    CW -->|ALARM_ACTIVE| CD
    CD -->|90/10 Shift & Rollback| L1 & L2 & L3 & L4 & L5
    CW -->|Alarm Notification| SNS
    CD -->|Failure/Rollback Trigger| SNS

    GHA -->|OIDC PutObject| S3Art
    GHA -->|StartPipelineExecution| CP
    S3Art -->|SourceArtifact| CP
    CP -->|CREATE_UPDATE| CFN
    CFN -->|Deploy & Canary| CD
    GHA -->|Build & Publish SPA| Amp
    GHA -->|Post-Deploy Smoke Checks| APIGW
```

> **Networking & VPC Note:** CampusPulse intentionally runs outside a custom VPC (no NAT Gateways or EC2 security groups). All backing services (DynamoDB, Cognito, API Gateway, Amplify) are managed HTTPS endpoints, and Lambda executes inside AWS-managed multi-AZ Firecracker microVMs across `us-east-1`. See [Well-Architected Mapping](well-architected-mapping.md) for full justification (`~$32.85/month` NAT Gateway cost avoided).

---

## 3. Data Flow Diagram

```mermaid
sequenceDiagram
    actor Student
    actor Admin
    participant Amp as AWS Amplify Hosting (React SPA)
    participant Cog as Amazon Cognito
    participant API as API Gateway REST API
    participant Lam as AWS Lambda (:live Alias)
    participant DDB as DynamoDB + 3 GSIs

    Student->>Amp: Open HTTPS /feedback
    Amp-->>Student: Serve React SPA
    Student->>API: POST /feedback (JSON payload)
    API->>Lam: Invoke CreateFeedbackFunction:live
    Lam->>Lam: Zod validation, sanitizeText, SHA-256 studentId
    Lam->>DDB: PutItem (Condition: attribute_not_exists)
    DDB-->>Lam: 201 Created
    Lam-->>Student: Return sanitized feedbackId

    Admin->>Amp: Open HTTPS /admin/login
    Admin->>Cog: SRP Sign-In (Amplify Auth)
    Cog-->>Admin: JWT ID Token (cognito:groups: ["Admin"])
    Admin->>API: GET /feedback or GET /analytics + Bearer JWT
    API->>Cog: Validate JWT signature & expiry
    API->>Lam: Invoke GetFeedback / GetAnalytics:live
    Lam->>Lam: authorizeAdmin() verifies "Admin" group
    Lam->>DDB: Query GSI (Entity/Subject/FacultyCreatedAtIndex)
    DDB-->>Lam: Paginated items / projected analytics
    Lam-->>Admin: 200 OK JSON response
```

---

## 4. Well-Architected Pillar Mapping (Summary)

| Pillar | CampusPulse Architectural Implementation |
|---|---|
| **Operational Excellence** | 100% IaC (`bootstrap-roles.yaml`, `template-backend.yaml`, `template.yaml`, `pipeline.yaml`), automated GitHub Actions OIDC CI/CD + `CampusPulse-CICD-Pipeline`, native CodeDeploy `Canary10Percent5Minutes`, runbooks & scripts. |
| **Security** | Per-Lambda least-privilege IAM roles, `CampusPulse-Deployer-PermissionsBoundary`, passwordless GitHub OIDC, Cognito `AllowAdminCreateUserOnly` + API GW `CognitoAuthorizer` + Lambda `authorizeAdmin()`, TLS 1.2+, DynamoDB KMS SSE, S3 `AES256`, log redaction. |
| **Reliability** | 5 decoupled single-purpose Lambdas, synchronous 3-AZ DynamoDB replication, conditional writes, 8 CloudWatch alarms + X-Ray tracing + SNS confirmed alerts, automated `ALARM_ACTIVE` CodeDeploy rollback. |
| **Performance Efficiency** | Zero-`Scan` DynamoDB GSI queries with `nextToken` pagination, `ProjectionExpression` in `GetAnalytics`, JWKS verifier caching across warm invocations, Node.js 22.x + Vite-minified CDN SPA. |
| **Cost Optimization** | Pay-per-use serverless (`PAY_PER_REQUEST`, 256 MB Lambdas, no VPC/NAT Gateway), AWS-managed KMS (`$0/mo`), 14d dev log retention, 30d S3 artifact lifecycle, documented post-demo teardown (`scripts/cleanup-after-demo.ps1`). |
| **Sustainability** | Compute/storage consumed only during active requests (`0` idle EC2/RDS instances), bounded log/artifact retention, minimal payload projections. |

Full justification: [`docs/well-architected-mapping.md`](well-architected-mapping.md).

---

## 5. AWS Services & Responsibilities

| AWS Service | Purpose in CampusPulse | Security / Cost Control |
|---|---|---|
| **AWS Amplify Hosting** | Active public HTTPS React SPA hosting (`https://main.daho2asq5lw8c.amplifyapp.com`) | Managed CDN + SPA 200 rewrite; zero CloudFront account blocker |
| **Amazon S3 + CloudFront OAC** | Optional edge hosting defined in `infrastructure/template.yaml` | Retained in IaC for portability |
| **Amazon API Gateway** | REST API endpoints (`POST/GET/PUT/DELETE /feedback`, `GET /analytics`) | Cognito Authorizer + stage throttling (`25 RPS` / `50 burst`) |
| **AWS Lambda** | 5 single-purpose Node.js 22.x functions | `256 MB`, `:live` alias, least-privilege IAM per function |
| **Amazon DynamoDB** | Feedback storage with 3 GSIs | `PAY_PER_REQUEST` billing, KMS SSE, PITR in `prod` |
| **Amazon Cognito** | Admin user pool, SRP auth, password reset, `Admin` group | `AllowAdminCreateUserOnly: true`, strong password policy |
| **AWS SAM & CloudFormation** | Reproducible IaC for `dev`, `pipeline`, and `iam-bootstrap` stacks | Parameterized templates + `samconfig.toml` |
| **GitHub Actions (OIDC) + S3** | Lint, unit tests, security scans, `sam build`/`sam package`, upload `source/CampusPulse.zip`, trigger & track CodePipeline, live smoke tests | Zero long-lived IAM keys; S3 `AES256`, versioning, 30-day lifecycle |
| **AWS CodePipeline** | Native AWS deployment orchestration (`Source` -> `DeployDev` CloudFormation) without CodeBuild dependency | Consumes pre-packaged SAM artifact (`packaged-template.yaml`) |
| **AWS CodeDeploy (Lambda)** | Native `CodeDeployDefault.LambdaCanary10Percent5Minutes` (`90/10` for 5 min) active on `campuspulse-dev` | Automatic rollback on CloudWatch Error Alarm (`ALARM_ACTIVE`) + SNS triggers |
| **Amazon CloudWatch** | Structured JSON logs, `CampusPulse-dev` dashboard, 8 metric alarms, X-Ray tracing | `14`-day (`dev`) / `30`-day (`prod`) log retention |
| **Amazon SNS** | Confirmed email alerts on Canary rollback, failure, and CloudWatch alarms | Triggered only on anomalies/approvals |
