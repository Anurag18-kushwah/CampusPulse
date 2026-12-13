# CampusPulse — Slide-by-Slide Presenter Script (12–14 Minutes)

**Presentation:** `presentation/CampusPulse_Final_Evaluation.pptx` (20 Slides)  
**Target Pace:** ~35–45 seconds per slide (~13 minutes total, leaving room for live demo & viva)

---

### Slide 1 — Title Slide
- **Duration:** 30s
- **What to Point At:** Project title, UC06 badge, live Amplify & API URLs.
- **Speak (English):** "Good morning Sir/Ma'am. My name is [Your Name], and I am presenting CampusPulse — our serverless student feedback and analytics platform built for Use Case UC06: Serverless REST API with Canary Releases. It is live on AWS using API Gateway, five Lambda functions, DynamoDB, Cognito, CloudFormation/SAM, CodePipeline, CodeDeploy, and CloudWatch."
- **Hinglish Samajh:** Examiner ko seedha batana hai ki ye UC06 (Serverless REST API with Canary Releases) project hai, aur saare live AWS resources already deployed aur working hain.
- **Technical Terms:** **Serverless** (AWS manages servers/OS automatically), **Canary Release** (rolling out a new version to 10% of users first before 100%).
- **Transition:** "Let me start with the exact problem CampusPulse solves."

---

### Slide 2 — Problem Statement
- **Duration:** 40s
- **What to Point At:** Left card (Feedback problems), Right card (Canary release risk).
- **Speak (English):** "In many colleges, student feedback is still collected using paper forms or static spreadsheets. That makes filtering by subject or faculty slow, and collecting plain roll numbers raises privacy concerns. On the DevOps side, updating a live API all at once is risky — if a new Lambda deployment has a bug, 100% of users are affected immediately. We needed a low-cost, zero-downtime platform."
- **Hinglish Samajh:** Yahan do problems connect karni hain: pehli college feedback ki (manual forms, privacy, slow analytics) aur doosri UC06 DevOps problem (all-at-once deployment mein 100% users crash face karte hain).
- **Technical Terms:** **All-at-Once Deployment** (100% traffic switches immediately), **Full-table Scan** (reading every row in a database).
- **Transition:** "Here is how CampusPulse solves both problems together."

---

### Slide 3 — Proposed Solution
- **Duration:** 40s
- **What to Point At:** Three columns — Student Portal, Admin Console, Canary CI/CD.
- **Speak (English):** "CampusPulse has three parts. First, a public student portal at `/feedback` where students submit ratings without creating an account, and any optional roll number is hashed with SHA-256. Second, an administrator console protected by Amazon Cognito where faculty or admins filter feedback and view analytics. Third, an automated CI/CD pipeline that deploys updates using AWS CodeDeploy Canary releases with automatic rollback."
- **Hinglish Samajh:** Teen pillars dikhane hain: Student ke liye bina login ke fast form, Admin ke liye Cognito-protected dashboard, aur DevOps ke liye automated Canary + rollback pipeline.
- **Technical Terms:** **SHA-256** (one-way cryptographic hash), **RBAC** (Role-Based Access Control).
- **Transition:** "Next, let's look at our specific functional and non-functional objectives."

---

### Slide 4 — Objectives and Scope
- **Duration:** 35s
- **What to Point At:** Functional objectives (left) and Scope boundary note (right).
- **Speak (English):** "Our functional goals are five decoupled Lambda endpoints behind API Gateway, three DynamoDB Global Secondary Indexes for fast queries, Cognito Admin authorization, and a React frontend. Non-functionally, we focused on multi-AZ availability, least-privilege IAM, GitHub OIDC without static AWS keys, and Free Tier cost control. Currently our dev stack `campuspulse-dev` is live, while `campuspulse-prod` is intentionally held."
- **Hinglish Samajh:** Clear batao ki 5 Lambdas, 3 GSIs, Cognito aur OIDC CI/CD hamare goals the. Honestly mention karo ki `dev` live hai aur `prod` intentionally hold pe hai taaki extra cost na aaye.
- **Technical Terms:** **GSI** (Global Secondary Index), **OIDC** (OpenID Connect temporary token auth).
- **Transition:** "Now I'll walk through the complete AWS system architecture."

---

### Slide 5 — System Architecture
- **Duration:** 55s
- **What to Point At:** Trace left-to-right: Student/Admin -> Amplify -> API Gateway -> 5 Lambdas `:live` -> DynamoDB -> CloudWatch/SNS -> CodeDeploy; then bottom CI/CD flow.
- **Speak (English):** "This diagram shows our complete deployed architecture in `us-east-1`. Students and Admins load the React SPA over HTTPS from AWS Amplify Hosting. Public `POST /feedback` calls go through API Gateway `dlrsvully7` to `CreateFeedbackFunction:live` and write to DynamoDB. Admin requests authenticate via Cognito, pass the JWT to API Gateway's `CognitoAuthorizer`, and invoke the protected Lambdas. All Lambdas emit logs and metrics to CloudWatch, which guards CodeDeploy canary shifts and alerts via SNS. Notice we intentionally omit a custom VPC and NAT Gateway because DynamoDB, Cognito, and API Gateway are managed HTTPS services — saving about $32.85 per month."
- **Hinglish Samajh:** Left se right flow trace karo: Browser -> Amplify -> API Gateway -> Lambda `:live` -> DynamoDB. Aur sabse important viva point: humne custom VPC isliye nahi banaya kyunki saari services managed HTTPS hain aur NAT Gateway ke ~$32.85/month bachte hain.
- **Technical Terms:** **Managed Multi-AZ** (AWS replicates across Availability Zones automatically), **NAT Gateway** (paid VPC internet gateway).
- **Transition:** "Let's summarize the exact AWS services we used and why each was chosen."

---

### Slide 6 — AWS Services Used
- **Duration:** 40s
- **What to Point At:** Table rows for API Gateway, Lambda, DynamoDB, CodePipeline, CodeDeploy, CloudWatch.
- **Speak (English):** "Every mandatory UC06 AWS service is implemented. Amplify hosts the frontend; API Gateway handles routing and throttling at 25 requests per second; five Node.js 22.x Lambdas run business logic; DynamoDB stores feedback on-demand; Cognito manages Admin login; SAM and CloudFormation define infrastructure as code; CodePipeline orchestrates deployment; CodeDeploy runs `Canary10Percent5Minutes`; CloudWatch and SNS handle alarms and alerts; and AWS Budgets guards billing."
- **Hinglish Samajh:** Table ke through examiner ko dikhao ki UC06 ki har mandatory service (API GW, Lambda, DDB, SAM/CFN, CodePipeline, CodeDeploy, CloudWatch) real mein use hui hai.
- **Technical Terms:** **Throttling** (rate-limiting traffic bursts), **IaC** (Infrastructure as Code).
- **Transition:** "Let's look closely at the application request flow for students and admins."

---

### Slide 7 — Application Workflow
- **Duration:** 40s
- **What to Point At:** Left card (Student flow) and Right card (Admin flow).
- **Speak (English):** "When a student submits feedback, `CreateFeedback` validates fields using Zod, strips any HTML tags, hashes any optional roll number with SHA-256, and performs a conditional `PutItem` so duplicate IDs can never overwrite data. The response omits `studentId`. On the admin side, signing in through Cognito SRP gives a JWT containing `cognito:groups: ['Admin']`. Both API Gateway and our Lambda `authorizeAdmin` helper verify this before running GSI queries."
- **Hinglish Samajh:** Student submission mein Zod validation + HTML strip + SHA-256 privacy + conditional PutItem hota hai. Admin side pe Cognito JWT milta hai aur double-check (API GW + Lambda) hota hai.
- **Technical Terms:** **SRP** (Secure Remote Password protocol), **Conditional Write** (DynamoDB write only if condition passes).
- **Transition:** "Now let's review the frontend pages implemented in React."

---

### Slide 8 — Frontend and Application Features
- **Duration:** 35s
- **What to Point At:** Route table (left) and accessibility/quality card (right).
- **Speak (English):** "Our frontend is built with React 19, Vite, and Tailwind CSS across eight routes. Public routes include the landing page, `/feedback` with interactive star ratings, and `/admin/login` with Cognito password-reset support. Protected `/admin/*` routes use `ProtectedRoute` and provide KPI cards, Recharts graphs, search and GSI filters, view/edit/delete modals, and proper ARIA accessibility labels."
- **Hinglish Samajh:** 8 routes hain: 3 public aur 5 protected admin pages. Recharts se graphs aur Tailwind se responsive mobile + desktop UI bana hai.
- **Technical Terms:** **SPA** (Single Page Application), **ARIA** (Accessible Rich Internet Applications attributes).
- **Transition:** "Behind this frontend are five single-purpose Lambda functions."

---

### Slide 9 — Backend and API Design
- **Duration:** 40s
- **What to Point At:** 5 Lambda functions table and error/logging cards.
- **Speak (English):** "Instead of one monolithic Lambda, we split the backend into five single-purpose Node.js 22.x functions: `CreateFeedback`, `GetFeedback`, `UpdateFeedback`, `DeleteFeedback`, and `GetAnalytics`. This gives each function its own least-privilege IAM role and its own CloudWatch error alarm. Every function returns standardized HTTP codes — 200, 201, 400, 401, 403, 404, 500 — and `logger.js` automatically redacts tokens, passwords, comments, and `studentId` from CloudWatch logs."
- **Hinglish Samajh:** Ek badi Lambda ki jagah 5 alag Lambdas isliye banayi kyunki har ek ko alag least-privilege IAM role aur alag CloudWatch alarm milta hai. Logs mein sensitive fields `[REDACTED]` ho jaate hain.
- **Technical Terms:** **Single-Purpose Lambda** (one function per responsibility), **Log Redaction** (masking sensitive fields before logging).
- **Transition:** "Next is how those Lambdas query DynamoDB efficiently."

---

### Slide 10 — Database Design
- **Duration:** 40s
- **What to Point At:** GSI table on the right (`EntityCreatedAtIndex`, `SubjectCreatedAtIndex`, `FacultyCreatedAtIndex`).
- **Speak (English):** "We use a single DynamoDB table `CampusPulse-Feedback-dev` with `feedbackId` as the partition key and `PAY_PER_REQUEST` billing. To avoid expensive full-table `Scan` operations, we defined three Global Secondary Indexes: `EntityCreatedAtIndex` for newest-first listing and analytics projections, `SubjectCreatedAtIndex` for subject filters, and `FacultyCreatedAtIndex` for faculty filters. Pagination uses DynamoDB `LastEvaluatedKey` encoded as a base64url `nextToken`."
- **Hinglish Samajh:** Scan poori table padhta hai jo slow aur costly hota hai. Isliye humne 3 GSIs banaye taaki newest-first listing aur subject/faculty filter fast `Query` se ho, `nextToken` pagination ke saath.
- **Technical Terms:** **Partition Key** (primary lookup hash), **ProjectionExpression** (fetching only required columns).
- **Transition:** "Let's look at how security and IAM are enforced across every layer."

---

### Slide 11 — Authentication and Security
- **Duration:** 40s
- **What to Point At:** Dual auth, Permissions Boundary, GitHub OIDC, DevSecOps scan card.
- **Speak (English):** "Security follows defense-in-depth. Cognito disables public sign-ups via `AllowAdminCreateUserOnly: true`. Each Lambda role permits only the exact DynamoDB action it needs — for example, `CreateFeedback` only allows `PutItem`. CloudFormation uses a Permissions Boundary that explicitly denies creating IAM roles or deleting stacks. GitHub Actions uses OIDC with zero stored AWS access keys. DynamoDB uses KMS encryption, S3 uses AES256, and `npm audit --omit=dev` shows zero production vulnerabilities."
- **Hinglish Samajh:** Har layer pe security hai: Cognito mein sirf Admin user create kar sakta hai, har Lambda ka apna limited IAM role hai, GitHub Actions mein koi static AWS key nahi hai (OIDC use hota hai), aur encryption + `npm audit` clean hai.
- **Technical Terms:** **Permissions Boundary** (maximum permission ceiling on a role), **SSE** (Server-Side Encryption).
- **Transition:** "All of these roles and services are defined as Infrastructure as Code."

---

### Slide 12 — Infrastructure as Code
- **Duration:** 35s
- **What to Point At:** 4 templates table + PowerShell scripts card.
- **Speak (English):** "All infrastructure is declarative across four templates: `bootstrap-roles.yaml` for fixed IAM roles, `template-backend.yaml` for the active dev backend, `pipeline.yaml` for CodePipeline and OIDC, and `template.yaml` for a portable CloudFront setup. Parameters in `samconfig.toml` and JSON parameter files keep deployments repeatable, supported by PowerShell automation scripts for validation, smoke checks, and post-demo cleanup."
- **Hinglish Samajh:** Kuch bhi manual console click se nahi banaya — 3 active CloudFormation stacks (`iam-bootstrap`, `dev`, `pipeline`) templates se deploy hote hain aur PowerShell scripts se repeatable verification hoti hai.
- **Technical Terms:** **AWS SAM** (Serverless Application Model transform over CloudFormation), **Parameterization** (reusing templates across dev/prod).
- **Transition:** "Now let's examine how our CI/CD pipeline deploys these templates automatically."

---

### Slide 13 — CI/CD Pipeline
- **Duration:** 45s
- **What to Point At:** Top pipeline row (GitHub -> Actions -> S3 -> CodePipeline -> Amplify) and bottom Canary split.
- **Speak (English):** "Here is our automated CI/CD flow. Pushing to `main` triggers GitHub Actions using OIDC. It runs ESLint, 25 unit and integration tests, secret scanning, `npm audit`, `sam validate --lint`, `sam build`, and `sam package`, then uploads a versioned `CampusPulse.zip` to S3 and triggers `CampusPulse-CICD-Pipeline`. Note an important real-world engineering decision: our AWS account has a zero CodeBuild concurrency quota, so instead of leaving CodePipeline blocked, we moved build/packaging to GitHub Actions while keeping AWS CodePipeline's `Source` and native CloudFormation `DeployDev` stages active — verified in run `49084074773` and execution `791985d2`."
- **Hinglish Samajh:** Yahan honestly aur confidently batana hai ki AWS account mein CodeBuild quota `0` tha, isliye humne build/test/package GitHub Actions (OIDC) mein kiya aur S3 ke through AWS CodePipeline (`Source` + `DeployDev` CloudFormation) se deploy karwaya — dono tools saath kaam kar rahe hain.
- **Technical Terms:** **Artifact Versioning** (S3 keeps every uploaded ZIP version), **sam package** (uploads Lambda code zips to S3 and rewrites template URIs).
- **Transition:** "When CloudFormation updates a Lambda function, CodeDeploy handles the canary rollout."

---

### Slide 14 — Deployment Strategy (Canary & Rollback)
- **Duration:** 45s
- **What to Point At:** `:live` alias box (left) and Canary/Rollback evidence table (bottom).
- **Speak (English):** "Each Lambda uses `AutoPublishAlias: live`, so API Gateway always calls the `:live` alias rather than `$LATEST`. During deployment, AWS CodeDeploy applies `CodeDeployDefault.LambdaCanary10Percent5Minutes`: it shifts 10% of traffic to the new candidate version while keeping 90% on the stable version for 5 minutes. We verified five successful canary promotions (`d-XF5F02XBN` through `d-L3XYD9XBN` plus `d-RO8JIFYBN`). We also tested rollback in deployment `d-T227E8XBN`: when `CampusPulse-GetAnalytics-Errors-dev` entered `ALARM`, CodeDeploy stopped the deployment in 20.6 seconds and automatically rolled `:live` back to 100% version 5."
- **Hinglish Samajh:** API Gateway hamesha `:live` alias ko call karta hai. CodeDeploy 5 minute ke liye 10% traffic naye version pe bhejta hai. Humne live canary promotion bhi verify kiya aur `d-T227E8XBN` mein alarm trigger karke 20.6 seconds mein automatic rollback bhi prove kiya.
- **Technical Terms:** **Immutable Version** (read-only Lambda snapshot v1, v2...), **Weighted Alias** (splitting traffic 90/10 across two versions).
- **Transition:** "This rollback relies directly on our CloudWatch monitoring and SNS alerts."

---

### Slide 15 — Monitoring and Alerts
- **Duration:** 35s
- **What to Point At:** 8-alarm table (left) and SNS verification card (right).
- **Speak (English):** "We have a `CampusPulse-dev` CloudWatch dashboard, Active X-Ray tracing, five 14-day log groups, and eight alarms — one error alarm per Lambda, one p95 latency alarm, and API Gateway 4XX and 5XX alarms. All eight alarms are in `OK` state with actions pointing to `CampusPulse-Alerts-dev`, which has a confirmed email subscription. Both CloudWatch alarm action history and a non-disruptive `sns publish` test (`MessageId e9bde6bd...`) succeeded."
- **Hinglish Samajh:** 8 alarms `OK` hain, X-Ray active hai, aur `CampusPulse-Alerts-dev` pe confirmed email subscription hai. Alarm history aur safe SNS publish test dono verified hain.
- **Technical Terms:** **p95 Latency** (95th percentile response time), **X-Ray Tracing** (distributed request trace across API GW -> Lambda -> DynamoDB).
- **Transition:** "Let's look at cost optimization and resource hygiene."

---

### Slide 16 — Cost Optimization
- **Duration:** 35s
- **What to Point At:** Monthly estimate table (`$0.00-$0.01/mo` Free Tier) and `$5` Budget card.
- **Speak (English):** "CampusPulse is designed for Free Tier efficiency. With pay-per-request DynamoDB, 256 MB Lambdas, 14-day logs, 30-day S3 expiration, and no VPC NAT Gateway, estimated monthly cost for academic usage is $0.00 to $0.01 within Free Tier, or around $1.00 to $1.05 afterward due to CodePipeline. We also created a $5/month `CampusPulse-Monthly-Budget` with 80% actual and 100% forecasted alerts, showing $0.00 actual spend, and prepared `cleanup-after-demo.ps1` to back up data and delete resources after grading."
- **Hinglish Samajh:** Kyunki poora stack serverless hai aur NAT Gateway nahi hai, cost Free Tier mein lagbhag $0.00-$0.01/month hai. $5 ka AWS Budget bhi laga hai aur viva ke baad safe cleanup script ready hai.
- **Technical Terms:** **PAY_PER_REQUEST** (zero idle database charges), **Lifecycle Rule** (auto-expiring old S3 artifacts after 30 days).
- **Transition:** "Next, here is our testing and validation summary."

---

### Slide 17 — Testing and Validation
- **Duration:** 35s
- **What to Point At:** Test results table and Postman coverage card.
- **Speak (English):** "Every layer has automated verification: 21/21 backend Vitest unit and integration tests pass, 4/4 frontend Vitest tests and the Vite production build pass, ESLint and `npm audit` pass with zero issues, and `sam validate --lint` passes. For live verification, we have an updated Postman collection covering CRUD, GSI filters, and 400/401/404 cases, plus our PowerShell smoke script confirming live HTTP 200, 400, and 401 responses."
- **Hinglish Samajh:** 21 backend tests + 4 frontend tests + lint + security scan + live smoke tests + Postman collection sab verified hain.
- **Technical Terms:** **Smoke Test** (quick non-destructive health/auth check on live URLs), **Vitest** (fast JavaScript unit/integration test runner).
- **Transition:** "Let's see how this maps directly to all 70 marks of the UC06 rubric."

---

### Slide 18 — UC06 Evaluation Mapping (70 Marks)
- **Duration:** 40s
- **What to Point At:** 9-criterion table; highlight Criteria 1-6 & 8 complete, Criteria 7 & 9 pending post-demo cleanup & live viva.
- **Speak (English):** "Mapping honestly against all nine criteria in `ESE_UseCases.xlsx` totaling 70 marks: Criteria 1 through 6 and Criterion 8 are verified complete with live AWS and GitHub evidence. Criterion 7 (Cost & Hygiene) has cost estimates, tagging, and the $5 budget verified, with only final resource deletion deferred until after evaluation as instructed. Criterion 9 (7 marks) is what we are demonstrating live today."
- **Hinglish Samajh:** Examiner ko transparent aur accurate mapping dikhao: 9 mein se saari technical cheezein complete hain, sirf cleanup (grading ke baad) aur aaj ka live demo/viva pending hai.
- **Technical Terms:** **Rubric Traceability** (linking every grading factor to concrete evidence).
- **Transition:** "Here is the exact sequence I will demonstrate live now."

---

### Slide 19 — Live Demonstration Plan
- **Duration:** 25s
- **What to Point At:** 4 demonstration blocks.
- **Speak (English):** "In the live demo, I will show: first, submitting a student feedback entry and validation on Amplify; second, running our read-only smoke verification and logging into the Cognito Admin dashboard to filter and clean up the demo record; third, showing GitHub Actions run `49084074773`, CodePipeline `791985d2`, and CodeDeploy canary/rollback evidence; and finally CloudWatch alarms, SNS, and the AWS Budget."
- **Hinglish Samajh:** Ye slide live demo se pehle roadmap set karti hai taaki examiner ko pata ho aap step-by-step kya dikhane wale ho.
- **Technical Terms:** **Read-Only Smoke Check** (verifying endpoints without modifying database records).
- **Transition:** "Before switching to the live browser and terminal, let me briefly summarize our achievements and future scope."

---

### Slide 20 — Conclusion and Future Scope
- **Duration:** 35s
- **What to Point At:** Achievements (left) and Limitations/Future Scope (right).
- **Speak (English):** "To conclude, CampusPulse delivers a secure, cost-effective serverless student feedback system fulfilling all five UC06 tasks — CRUD API, AWS SAM IaC, Lambda versions and `:live` aliases, CodeDeploy `Canary10Percent5Minutes` with automatic rollback, and automated CodePipeline delivery. Future enhancements include Cognito MFA, a custom domain with ACM TLS, DynamoDB Streams archival to S3/Athena, and scheduled semester reports. Thank you — I am ready to start the live demonstration and answer your questions."
- **Hinglish Samajh:** Confidently summarize karo ki UC06 ke paancho tasks live proven hain, aur realistic future scope bata kar live demo pe switch karo.
- **Technical Terms:** **ACM** (AWS Certificate Manager for custom HTTPS certs), **MFA** (Multi-Factor Authentication).
- **Transition:** "Let me now open the live CampusPulse application in the browser."
