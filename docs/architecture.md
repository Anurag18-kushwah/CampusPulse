# CampusPulse Architecture & Data Flow

## 1. Problem Statement & Proposed Solution

### Problem Statement
College departments often collect student feedback via disconnected paper forms or static spreadsheets, making it difficult to track subject-wise and faculty-wise trends, enforce privacy, or safely roll out backend updates without interrupting submissions.

### Proposed Solution
**CampusPulse** is a fully serverless AWS student feedback and analytics platform:
- **Public Student Submission (`POST /feedback`)**: Frictionless, no-registration feedback form with Zod schema validation, HTML/control-character sanitization, and optional SHA-256 student ID anonymization.
- **Protected Administrator Portal**: Amazon Cognito authentication + `Admin` group RBAC enforced at both API Gateway (`CognitoAuthorizer`) and Lambda (`authorizeAdmin`).
- **Efficient DynamoDB Access**: Single-table design (`CampusPulse-Feedback-<env>`) with 3 Global Secondary Indexes (`EntityCreatedAtIndex`, `SubjectCreatedAtIndex`, `FacultyCreatedAtIndex`) using `Query` + continuation tokens instead of full-table `Scan`.
- **Zero-Downtime Canary Releases**: Production Lambda aliases (`live`) shift traffic gradually via AWS CodeDeploy (`Canary10Percent5Minutes`) guarded by CloudWatch Error Alarms and SNS notifications.

---

## 2. System Architecture Diagram

```mermaid
flowchart LR
    Student[Student Browser] -->|HTTPS| Amp[AWS Amplify Hosting<br/>Active Public Frontend]
    Admin[Admin Browser] -->|HTTPS| Amp
    CF[CloudFront + Private S3 OAC<br/>Defined in template.yaml - Pending AWS Account Verification] -.->|Alternate CDN| S3[(Private S3 Bucket)]

    Admin -->|Auth / SRP / JWT| Cognito[Amazon Cognito User Pool + Admin Group]

    Student -->|POST /feedback| APIGW[Amazon API Gateway REST API]
    Admin -->|GET/PUT/DELETE + Bearer JWT| APIGW

    APIGW -->|Cognito Authorizer| Cognito
    APIGW --> L1[CreateFeedback Lambda]
    APIGW --> L2[GetFeedback Lambda]
    APIGW --> L3[UpdateFeedback Lambda]
    APIGW --> L4[DeleteFeedback Lambda]
    APIGW --> L5[GetAnalytics Lambda]

    L1 & L2 & L3 & L4 & L5 --> DDB[(Amazon DynamoDB + 3 GSIs)]
    L1 & L2 & L3 & L4 & L5 --> CW[Amazon CloudWatch Logs, Metrics & Alarms]
    CW -->|Alarm / Canary Failure| CD[AWS CodeDeploy / Lambda Alias Weighted Routing]
    CW -->|Alert| SNS[Amazon SNS Topic]
```

---

## 3. Data Flow Diagram

```mermaid
sequenceDiagram
    actor Student
    actor Admin
    participant CF as CloudFront + S3 (React SPA)
    participant Cog as Amazon Cognito
    participant API as API Gateway REST API
    participant Lam as AWS Lambda (live Alias)
    participant DDB as DynamoDB + 3 GSIs

    Student->>CF: Open HTTPS /feedback
    CF-->>Student: Serve React SPA
    Student->>API: POST /feedback (JSON payload)
    API->>Lam: Invoke CreateFeedbackFunction:live
    Lam->>Lam: Zod validation, sanitizeText, SHA-256 studentId
    Lam->>DDB: PutItem (Condition: attribute_not_exists)
    DDB-->>Lam: 201 Created
    Lam-->>Student: Return sanitized feedbackId

    Admin->>CF: Open HTTPS /admin/login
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

## 4. Application Data Flow Details

### Student Feedback Submission Flow
1. Student opens CloudFront URL and navigates to `/feedback`.
2. React validates subject, faculty, 1–5 rating, and comments (5–1000 chars), then sends `POST /feedback` via Axios.
3. API Gateway routes `POST /feedback` (public, `Authorizer: NONE`) to `CreateFeedbackFunction:live`.
4. `CreateFeedback` validates and sanitizes the payload with Zod, hashes optional `studentId` with SHA-256, generates a UUID `feedbackId`, and writes to DynamoDB with `ConditionExpression: attribute_not_exists(feedbackId)`.
5. Returns HTTP `201` with sanitized feedback summary (never returning `studentId`).

### Administrator Analytics & CRUD Flow
1. Administrator signs in on `/admin/login` using AWS Amplify Auth (`signIn`) against Amazon Cognito.
2. Cognito issues an ID token containing `cognito:groups: ["Admin"]`.
3. Axios interceptor attaches `Authorization: Bearer <idToken>` to `/feedback` and `/analytics` requests.
4. API Gateway `CognitoAuthorizer` validates the JWT signature and expiry; the Lambda function independently verifies `"Admin"` group membership via `authorizeAdmin(event)`.
5. `GetFeedback` selects `SubjectCreatedAtIndex`, `FacultyCreatedAtIndex`, or `EntityCreatedAtIndex` and paginates with base64url `nextToken` continuation keys.
6. `GetAnalytics` queries `EntityCreatedAtIndex` with attribute projection to compute total count, average rating, rating distribution, subject stats, faculty stats, and daily trends.

---

## 5. AWS Services & Responsibilities

| AWS Service | Purpose in CampusPulse | Security / Cost Control |
|---|---|---|
| **AWS Amplify Hosting** | Active public HTTPS React SPA hosting (`https://main.daho2asq5lw8c.amplifyapp.com`) | Built-in SPA 200 rewrite; zero CloudFront account blocker |
| **Amazon S3 + CloudFront OAC** | Optional edge hosting defined in `infrastructure/template.yaml` | Blocked in account `723237626872` until CloudFront verification |
| **Amazon API Gateway** | REST API endpoints (`POST/GET/PUT/DELETE /feedback`, `GET /analytics`) | Cognito Authorizer + stage throttling (25 RPS / 50 burst) |
| **AWS Lambda** | 5 single-purpose Node.js 22.x functions | 256 MB memory, `live` alias, least-privilege IAM per function |
| **Amazon DynamoDB** | Feedback storage with 3 GSIs | `PAY_PER_REQUEST` billing, SSE encryption, PITR in prod |
| **Amazon Cognito** | Admin user pool, SRP auth, password reset, `Admin` group | `AllowAdminCreateUserOnly: true`, strong password policy |
| **AWS SAM & CloudFormation** | Reproducible IaC for `dev` and `prod` stacks | Parameterized `template.yaml` + `samconfig.toml` |
| **AWS CodeConnections** | Secure GitHub OAuth integration | No PATs stored in repo or CloudFormation |
| **AWS CodePipeline & CodeBuild** | Automated lint, test, SAM build, dev deploy, approval, prod deploy | 30-day artifact expiration in S3 |
| **AWS CodeDeploy** | `Canary10Percent5Minutes` Lambda alias traffic shifting | Automatic rollback on CloudWatch Error Alarm |
| **Amazon CloudWatch** | Structured JSON logs, metrics dashboard, error/duration alarms | 14-day (dev) / 30-day (prod) log retention |
| **Amazon SNS** | Email alerts on Canary rollback, failure, and CloudWatch alarms | Triggered only on anomalies/approvals |
