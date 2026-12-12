# CampusPulse — Evaluation Presentation Slide Deck

> **Target Environment:** AWS DEV (`us-east-1`, Account `731246410146`)  
> **Note:** Live DEV URLs and live API test outputs will be populated immediately upon DEV stack deployment (`campuspulse-dev`).

---

## Slide 1: Title & Project Overview
- **Project:** CampusPulse — Serverless Student Feedback & Analytics Platform
- **Domain:** Cloud Computing / AWS Serverless / DevSecOps
- **Core Stack:** React 19 + Vite 6 + Tailwind CSS v4 | Node.js 22.x AWS Lambda | API Gateway | DynamoDB | Amazon Cognito | S3 + CloudFront OAC | AWS SAM | CloudWatch & SNS

---

## Slide 2: Problem Statement
- Traditional college feedback relies on paper forms or static spreadsheets.
- **Pain Points:**
  - Poor student participation when registration is required.
  - No real-time aggregation across subjects, faculty, or time.
  - Risk of exposing student identity in unredacted logs/databases.
  - Lack of role-based access control, auditability, or safe deployment pipelines.

---

## Slide 3: Proposed Solution
- **Frictionless Public Feedback Portal (`/feedback`):** Zero-login submission with Zod validation, HTML/control-character sanitization, and optional SHA-256 student ID hashing.
- **Protected Admin Console (`/admin/*`):** Amazon Cognito SRP authentication + `Admin` group RBAC enforced at API Gateway and Lambda.
- **Query-Optimized NoSQL (`FeedbackTable`):** Single-table DynamoDB design with 3 GSIs (`EntityCreatedAtIndex`, `SubjectCreatedAtIndex`, `FacultyCreatedAtIndex`) — zero `Scan` calls.
- **Least-Privilege IaC & Observability:** Pre-bootstrapped IAM roles with Permissions Boundary, CloudWatch alarms, dashboard, and SNS alerts.

---

## Slide 4: Main Features
1. **Student Submission Flow:** Subject/faculty dropdowns + custom input, 1–5 star rating widget, 5–1000 char comments, optional roll number anonymization, instant UUID confirmation.
2. **Admin Dashboard & Analytics:** KPI cards, Rating Distribution, Subject Averages, Faculty Performance bar chart, and 14-day Trend area chart (`Recharts`).
3. **Feedback Management:** Multi-filter search (`subject`, `faculty`, `rating`, `search`), cursor pagination (`nextToken`), view modal, inline update (`PUT`), and confirmed delete (`DELETE`).
4. **Operational Resilience:** Structured JSON logging with PII redaction, X-Ray active tracing, 8 CloudWatch alarms, and Canary-ready `live` Lambda aliases.

---

## Slide 5: System Architecture Diagram
```mermaid
flowchart LR
    Student[Student Browser] -->|HTTPS| CF[Amazon CloudFront + OAC]
    Admin[Admin Browser] -->|HTTPS| CF
    CF -->|React SPA| S3[(Private S3 Bucket)]
    Admin -->|SRP Auth / JWT| Cognito[Cognito User Pool + Admin Group]
    Student -->|POST /feedback| APIGW[API Gateway REST]
    Admin -->|GET/PUT/DELETE + JWT| APIGW
    APIGW -->|Cognito Authorizer| Cognito
    APIGW --> L1[CreateFeedback Lambda]
    APIGW --> L2[GetFeedback Lambda]
    APIGW --> L3[UpdateFeedback Lambda]
    APIGW --> L4[DeleteFeedback Lambda]
    APIGW --> L5[GetAnalytics Lambda]
    L1 & L2 & L3 & L4 & L5 --> DDB[(DynamoDB + 3 GSIs)]
    L1 & L2 & L3 & L4 & L5 --> CW[CloudWatch Logs, Metrics & Alarms]
    CW --> CD[CodeDeploy]
    CW --> SNS[SNS Alerts Topic]
```

---

## Slide 6: AWS Services Used
| Service | Role in CampusPulse |
|---|---|
| **Amazon S3 + CloudFront (OAC)** | Private static SPA hosting (`BlockPublicAcls/Policy`) served over HTTPS with SPA 403/404 fallback |
| **Amazon API Gateway** | REST API (`POST/GET/PUT/DELETE /feedback`, `GET /analytics`), throttling (25 RPS / 50 burst), Cognito Authorizer |
| **AWS Lambda (Node.js 22.x)** | 5 single-purpose functions (`256 MB`, `15s` timeout, X-Ray Active, `live` alias) |
| **Amazon DynamoDB** | On-demand (`PAY_PER_REQUEST`) table with SSE encryption and 3 GSIs |
| **Amazon Cognito** | Admin-only User Pool (`AllowAdminCreateUserOnly: true`), `Admin` group, SRP auth |
| **AWS SAM & CloudFormation** | Parameterized IaC (`infrastructure/template.yaml`) + IAM bootstrap (`bootstrap-roles.yaml`) |
| **CloudWatch & SNS** | Structured JSON logs, `CampusPulse-dev` dashboard, 8 alarms, email alert topic |

---

## Slide 7: Frontend & Backend Stack
- **Frontend (`frontend/`):** React 19, Vite 6, Tailwind CSS v4, React Router v7, Axios (JWT interceptor), AWS Amplify v6 Auth, Recharts, Lucide icons.
- **Backend (`backend/`):** Node.js 22 ESM, AWS SDK v3 (`@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`), `zod`, `aws-jwt-verify`.
- **Shared Backend Modules:** `auth.js`, `dynamodb.js`, `validation.js`, `sanitize.js`, `response.js`, `errorHandler.js`, `logger.js`, `constants.js`.

---

## Slide 8: Authentication & RBAC Flow
1. Admin signs in at `/admin/login` using Amplify `signIn()` (Cognito SRP).
2. First-time admins created via `scripts/create-admin.ps1` complete `CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED`.
3. Frontend attaches `Authorization: Bearer <idToken>` via Axios request interceptor.
4. API Gateway `CognitoAuthorizer` validates JWT signature and expiration.
5. Lambda `authorizeAdmin()` verifies `cognito:groups` contains `"Admin"` (returns `401` if missing/invalid, `403` if non-admin).

---

## Slide 9: Database Design (DynamoDB)
- **Table:** `CampusPulse-Feedback-<env>` | **Partition Key:** `feedbackId` (UUID string)
- **Attributes:** `feedbackId`, `entityType` (`"FEEDBACK"`), `subject`, `faculty`, `rating`, `comments`, `studentId` (`"anonymous"` or `anon_<sha256_16>`), `createdAt`, `updatedAt`.
- **3 Global Secondary Indexes (`ProjectionType: ALL`):**
  - `EntityCreatedAtIndex` (`PK: entityType`, `SK: createdAt`) — chronological listing & analytics projection
  - `SubjectCreatedAtIndex` (`PK: subject`, `SK: createdAt`) — subject-filtered queries
  - `FacultyCreatedAtIndex` (`PK: faculty`, `SK: createdAt`) — faculty-filtered queries
- Conditional writes (`attribute_not_exists(feedbackId)` on create; `attribute_exists(feedbackId)` on update/delete).

---

## Slide 10: API Architecture
| Method & Path | Auth | Handler | Key Behaviour |
|---|---|---|---|
| `POST /feedback` | Public (`NONE`) | `CreateFeedbackFunction` | Zod validation, HTML strip, SHA-256 `studentId`, `201 Created` |
| `GET /feedback` | Cognito + `Admin` | `GetFeedbackFunction` | GSI query (`subject`, `faculty`, `rating`, `search`), base64url `nextToken` |
| `GET /feedback/{id}` | Cognito + `Admin` | `GetFeedbackFunction` | UUID validation, `GetCommand`, `404` if missing |
| `PUT /feedback/{id}` | Cognito + `Admin` | `UpdateFeedbackFunction` | Partial update with `UpdateExpression` & `404` conditional check |
| `DELETE /feedback/{id}` | Cognito + `Admin` | `DeleteFeedbackFunction` | Conditional delete (`404` if missing) |
| `GET /analytics` | Cognito + `Admin` | `GetAnalyticsFunction` | Paginated `EntityCreatedAtIndex` projection & aggregation |

---

## Slide 11: Security & IAM Least-Privilege Model
- **Separation of Duties:** Account Admin runs `infrastructure/bootstrap-roles.yaml` (`campuspulse-iam-bootstrap`) once.
- **Permissions Boundary (`CampusPulse-Deployer-PermissionsBoundary`):** Attached to `CampusPulse-CloudFormation-DeployRole`; explicitly `Deny`s `iam:CreateRole`, `iam:PutRolePolicy`, `iam:AttachRolePolicy`, `sts:AssumeRole`, and `cloudformation:DeleteStack`.
- **Per-Lambda Least Privilege:** Each of the 5 functions has its own fixed role (e.g., `CreateFeedback` has `dynamodb:PutItem` only; `GetAnalytics` has `dynamodb:Query` on `EntityCreatedAtIndex` only).
- **Scoped DEV Deployer:** `User20-08-2026` can deploy only `campuspulse-dev` (not `prod`), with `iam:PassRole` conditioned on `iam:PassedToService: cloudformation.amazonaws.com`.

---

## Slide 12: Deployment Process
1. **One-Time IAM Bootstrap (`campuspulse-iam-bootstrap`):** Status `CREATE_COMPLETE` in `us-east-1`.
2. **Local Validation & Build:** ESLint, Vitest, Vite production build, `sam validate --lint`, `sam build`.
3. **DEV Stack Deploy:** `sam deploy --config-file infrastructure/samconfig.toml --config-env dev` using `CampusPulse-CloudFormation-DeployRole`.
4. **Frontend Publish:** Build `frontend/dist` with DEV stack outputs (`ApiUrl`, `UserPoolId`, `UserPoolClientId`), sync to private `FrontendBucket`, invalidate CloudFront.
5. **Admin Bootstrap:** Run `scripts/create-admin.ps1` to create Cognito Admin user.
*(CI/CD via `infrastructure/pipeline.yaml` and `prod` Canary deploys are documented and intentionally deferred.)*

---

## Slide 13: Testing Results
- **Backend ESLint:** 0 errors
- **Backend Unit & Integration Tests (Vitest):** 5/5 test files, 21/21 tests passed
- **Frontend ESLint:** 0 errors
- **Frontend Component Tests (Vitest + RTL):** 1/1 test file, 4/4 tests passed
- **Frontend Production Build (`vite build`):** Succeeded (`dist/index.html`, CSS `32.66 kB`, JS `981.85 kB`)
- **SAM Validation & Build:** `sam validate --lint` and `sam build` succeeded
- **Live AWS DEV Verification:** *(Pending Account Admin IAM policy update & DEV deployment)*

---

## Slide 14: Challenges & Solutions
1. **SAM `ChangeSetCreateComplete` Failure (`aws-sam-cli-managed-default`):**
   - *Root Cause:* `ChangeSet` `InitialCreation` failed because `User20-08-2026` lacked `cloudformation:CreateChangeSet` on `arn:aws:cloudformation:us-east-1:aws:transform/Serverless-2016-10-31` (and lacked `cloudformation:DescribeStackResource` singular).
   - *Solution:* Audited exact CloudFormation `DescribeChangeSet` reason and added minimum scoped transform and `DescribeStackResource` permissions to `deployer-iam-policy.json`.
2. **CloudFront Distribution Tagging Under Fixed Role:**
   - *Root Cause:* `Tags` on `AWS::CloudFront::Distribution` invokes `cloudfront:CreateDistributionWithTags`, absent from the pre-created `CampusPulse-CloudFormation-DeployRole`.
   - *Solution:* Removed `Tags` from `FrontendDistribution` in `infrastructure/template.yaml` so CloudFormation uses `cloudfront:CreateDistribution`.
3. **4XX/5XX API Gateway CORS:**
   - *Solution:* Added `GatewayResponses` (`DEFAULT_4XX` / `DEFAULT_5XX`) CORS headers to `CampusPulseApi` so browser clients receive clean `401` errors instead of opaque CORS blocks.

---

## Slide 15: Future Scope & Conclusion
- **Future Scope:** Enable GitHub + CodeConnections OAuth to activate `infrastructure/pipeline.yaml`, promote to `prod` with `Canary10Percent5Minutes`, add department-level multi-tenancy and CSV/PDF export.
- **Conclusion:** CampusPulse demonstrates a secure, cost-efficient, observable, and fully tested serverless AWS architecture built with strict least-privilege IAM guardrails.
