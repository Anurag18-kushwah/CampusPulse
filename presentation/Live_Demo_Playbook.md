# CampusPulse — Live Demonstration Playbook

**Live Frontend:** https://main.daho2asq5lw8c.amplifyapp.com  
**Live API:** https://dlrsvully7.execute-api.us-east-1.amazonaws.com/dev  
**Repository:** https://github.com/Anurag18-kushwah/CampusPulse (Commit `db5b331`)  
**AWS Region:** `us-east-1` (`N. Virginia`) | **Account:** `723237626872`

> **SAFETY RULES DURING DEMO:**
> - **NEVER** run `scripts/cleanup-after-demo.ps1 -Execute` before final grading is completed.
> - **NEVER** delete or overwrite real student feedback items; label any live demo entry with `[DEMO]` and delete ONLY that `[DEMO]` entry during Section C.
> - **NEVER** trigger a live CloudWatch alarm or force a new canary deployment during the exam.

---

## Section A — Student Feedback Flow (Public)

1. **What to Open:** Browser tab with `https://main.daho2asq5lw8c.amplifyapp.com`
2. **Exact URL / Navigation:** Click **"Submit Student Feedback"** (or open `https://main.daho2asq5lw8c.amplifyapp.com/feedback`).
3. **Command (Optional Network Inspection):** Keep browser DevTools (`F12` -> **Network** tab, filter `feedback`) open if examiner wants to see the `POST /feedback` HTTP `201` JSON response.
4. **What to Click / Type:**
   - **Subject:** `Cloud Computing & DevOps`
   - **Faculty:** `Dr. Ananya Sharma`
   - **Rating:** Click `5` stars
   - **Comments:** `[DEMO] Live UC06 evaluation feedback submission test.`
   - **Student Roll Number (Optional):** `2024DEMO01`
   - Click **"Submit Feedback"**
5. **Expected Output:**
   - Green confirmation screen **"Feedback Submitted Successfully"** with a UUID `Reference ID`.
   - In DevTools Network tab: `POST https://dlrsvully7.execute-api.us-east-1.amazonaws.com/dev/feedback` returns **`201 Created`**, and the response JSON omits `studentId`.
   - *(Optional DynamoDB check in AWS Console -> DynamoDB -> Tables -> `CampusPulse-Feedback-dev` -> Explore table items -> verify `studentId` is stored as `anon_<16-hex>`).*
6. **What to Say:** *"Students don't need to log in. When I submit, API Gateway invokes `CreateFeedbackFunction:live`, validates the payload with Zod, strips any HTML, hashes the roll number with SHA-256 into `anon_...`, and stores it in DynamoDB with a conditional `PutItem`."*
7. **What This Proves:** End-to-end public HTTPS SPA -> API Gateway -> Lambda -> DynamoDB CRUD (`Create`) + student privacy protection.
8. **Backup Option:** If internet is slow, show `docs/CampusPulse.postman_collection.json` or the `curl` command from `README.md`, or GitHub Actions run `49084074773` integration test logs showing `POST /feedback` -> `201`.

---

## Section B — Validation & API Security Checks

1. **What to Open:**
   - Browser `/feedback` page (for frontend validation) + PowerShell terminal in `c:\Users\anura\Downloads\CampusPulse`.
2. **Exact URL / Command:**
   - On `/feedback`, click **"Submit Another Feedback"**, leave fields blank or type 2 chars in comments, and click Submit (shows client validation).
   - In PowerShell, run the **read-only** verification script:
     ```powershell
     .\scripts\post-deploy-verify.ps1 -ReadOnlySmoke
     ```
3. **What to Click / Type:** Run the single PowerShell command above.
4. **Expected Output:**
   - Frontend shows inline red `role="alert"` validation errors.
   - Terminal prints:
     - `GET / -> HTTP 200`, `GET /feedback -> HTTP 200`, `GET /admin/login -> HTTP 200`
     - `Confirmed OPTIONS /feedback returned HTTP 200.`
     - `Confirmed HTTP 400 Validation failed on invalid POST /feedback.`
     - `Confirmed HTTP 401 Unauthorized on unauthenticated GET /feedback.`
     - `Confirmed HTTP 401 Unauthorized on unauthenticated GET /analytics.`
     - `Confirmed HTTP 401 Unauthorized on unauthenticated Get/Put/Delete /feedback/{id}.`
     - Plus stack statuses, 5 `:live` aliases, 8 `OK` alarms, confirmed SNS subscription, CodePipeline `Succeeded`, and `$5` Budget (`0.0` actual spend).
5. **What to Say:** *"Notice the clear distinction between validation and authentication: sending malformed input to public `POST /feedback` is rejected by Zod with `400 Bad Request`, while calling any admin route without a Cognito JWT is blocked at API Gateway with `401 Unauthorized`."*
6. **What This Proves:** Input sanitization/validation (`400`), unauthenticated access protection (`401`), live AWS resource health, and cost guardrail in one non-destructive command.
7. **Backup Option:** Run `.\scripts\verify-api.ps1 -ApiBaseUrl "https://dlrsvully7.execute-api.us-east-1.amazonaws.com/dev" -ReadOnly` alone if AWS CLI credentials are unavailable on the room machine.

---

## Section C — Admin Authentication & Dashboard

1. **What to Open:** `https://main.daho2asq5lw8c.amplifyapp.com/admin/login`
2. **Exact URL / Navigation:** Public header -> **"Admin Portal"** -> redirects to `/admin/login`.
3. **Command:** None (UI login).
4. **What to Click / Type:**
   - Enter your Cognito Admin email & password (never display or store password in files).
   - Click **"Sign In"**.
   - On `/admin/dashboard`: point out the 4 KPI cards (`Total Feedback`, `Average Rating`, `Most Reviewed Subject`, `Lambda Version`), charts, and recent `[DEMO]` entry.
   - Click **"Feedback Management"** (`/admin/feedback`):
     - Filter by Subject (`Cloud Computing & DevOps`) -> uses `SubjectCreatedAtIndex`.
     - Filter by Faculty (`Dr. Ananya Sharma`) -> uses `FacultyCreatedAtIndex`.
     - Click the **Edit (Pencil)** icon on your `[DEMO]` entry, change rating to `4`, click **"Save Changes"** (`PUT /feedback/{id}`).
     - Click the **Delete (Trash)** icon on your `[DEMO]` entry and confirm (`DELETE /feedback/{id}`) to keep real student data clean!
   - Click **"Analytics"** (`/admin/analytics`): show trend area chart, pie chart, faculty bars, and `Serving Lambda Version: v7 (dev)`.
5. **Expected Output:** Dashboard KPIs, filtered table rows, toast notifications on update/delete, and Recharts visualizations with `v7` runtime info.
6. **What to Say:** *"Admin login uses Amazon Cognito SRP authentication. Cognito issues a JWT containing `cognito:groups: ['Admin']`. API Gateway verifies the JWT signature, and each Lambda independently checks the `Admin` group via `authorizeAdmin()`. Listing and filtering query DynamoDB GSIs with `nextToken` pagination—zero full-table Scans."*
7. **What This Proves:** Cognito authentication, Admin RBAC, GSI querying, full CRUD (`Read`, `Update`, `Delete`), and `GetAnalytics` Lambda live version visibility.
8. **Backup Option:** If you don't have the Admin password handy at the podium, explain the Cognito SRP + RBAC flow in `backend/shared/auth.js` and `infrastructure/template-backend.yaml`, and show the passing RBAC integration test output (`tests/integration/feedbackLifecycle.integration.test.js`) + `docs/CampusPulse.postman_collection.json`.

---

## Section D — AWS Infrastructure Console Tour

1. **What to Open:** AWS Management Console (`us-east-1` N. Virginia).
2. **Exact Console Navigation & Resource Names:**
   - **CloudFormation -> Stacks:** `campuspulse-iam-bootstrap`, `campuspulse-pipeline`, `campuspulse-dev` (all `UPDATE_COMPLETE`).
   - **Lambda -> Functions:** `CampusPulse-CreateFeedback-dev`, `GetFeedback-dev`, `UpdateFeedback-dev`, `DeleteFeedback-dev`, `GetAnalytics-dev` -> click `GetAnalytics-dev` -> **Aliases** -> `live` (`Version: 7`).
   - **API Gateway -> APIs -> `CampusPulse-API-dev` (`dlrsvully7`):** Show `/feedback` (`POST` Auth=None, `GET` Auth=CognitoAuthorizer), `/feedback/{id}`, `/analytics`, and **Authorizers**.
   - **DynamoDB -> Tables -> `CampusPulse-Feedback-dev`:** Show `feedbackId` PK, **Indexes** tab (`EntityCreatedAtIndex`, `SubjectCreatedAtIndex`, `FacultyCreatedAtIndex`), and **Additional settings** (`AWS owned/managed KMS` SSE).
   - **Cognito -> User pools -> `CampusPulse-Users-dev` (`us-east-1_ICVNRZevu`):** Show **Users** and **Groups** (`Admin`).
   - **AWS Amplify -> `CampusPulse-dev` (`daho2asq5lw8c`):** Show `main` branch URL `https://main.daho2asq5lw8c.amplifyapp.com`.
   - **Amazon S3 -> `campuspulse-pipeline-artifacts-723237626872-us-east-1`:** Show `source/CampusPulse.zip` (Versioning Enabled, AES256, Lifecycle rule `ExpireOldArtifacts` 30 days).
3. **Command (Fast Alternative):** Already printed by `.\scripts\post-deploy-verify.ps1 -ReadOnlySmoke`.
4. **What to Say:** *"Every core backend and pipeline resource is provisioned from our SAM/CloudFormation templates—no manual console configuration."*
5. **What This Proves:** IaC reproducibility and genuine implementation of all AWS services.
6. **Backup Option:** Use `.\scripts\post-deploy-verify.ps1 -ReadOnlySmoke` output in terminal.

---

## Section E — CI/CD Pipeline (GitHub Actions + CodePipeline)

1. **What to Open:**
   - GitHub: `https://github.com/Anurag18-kushwah/CampusPulse/actions/runs/49084074773`
   - AWS Console: **CodePipeline -> Pipelines -> `CampusPulse-CICD-Pipeline`**
2. **Exact Navigation:** Open run `49084074773` (4 green jobs) and CodePipeline **History** showing execution `791985d2-94cc-4dd6-a4b2-c8fda0329fe2`.
3. **Command (Optional):** Show `.github/workflows/deploy-source.yml` (no `AWS_ACCESS_KEY_ID` anywhere; uses `aws-actions/configure-aws-credentials@v4` with OIDC `role-to-assume`).
4. **What to Click:** Click `CI Quality Gates, Security & SAM Build` and `Upload Artifact & Deploy Dev via CodePipeline` in GitHub; click `Source` (`S3Source`) and `DeployDev` (`DeployDevStack`) in CodePipeline.
5. **Expected Output:** All 4 GitHub jobs `success`; CodePipeline `Source` `Succeeded` and `DeployDev` `Succeeded` (`Stack campuspulse-dev was updated.`).
6. **What to Say:** *"GitHub Actions authenticates passwordlessly via OIDC—no long-lived IAM keys are stored in GitHub. It runs lint, 25 tests, secret scan, `npm audit`, `sam validate`, `sam build`, and `sam package`, uploads `source/CampusPulse.zip` to S3, and triggers `CampusPulse-CICD-Pipeline`. Because our account has a zero CodeBuild concurrency quota, eliminating CodeBuild and passing the pre-packaged SAM template directly to CodePipeline's native CloudFormation action keeps the full AWS pipeline working reliably."*
7. **What This Proves:** Automated commit-triggered CI/CD, artifact versioning, OIDC security, and working CodePipeline orchestration.
8. **Backup Option:** Show `docs/cicd-and-canary-evidence.md` and `aws codepipeline get-pipeline-state --name CampusPulse-CICD-Pipeline --region us-east-1`.

---

## Section F — Canary Deployment & Rollback Evidence

1. **What to Open:** PowerShell terminal + AWS Console **CodeDeploy -> Applications -> `campuspulse-dev-ServerlessDeploymentApplication-3y9UHGgDf7YP`**.
2. **Exact Navigation / Command:**
   ```powershell
   .\scripts\canary-demo.ps1 -Environment dev -Region us-east-1
   ```
   *(Read-only inspection script — does NOT deploy or trigger rollback!)*
3. **What to Click (Console):** Open Deployment Group `campuspulse-dev-GetAnalyticsFunctionDeploymentGroup-bJtLYfLyRWYQ` -> click `d-RO8JIFYBN` (`Succeeded`) and `d-T227E8XBN` (`Stopped` due to `ALARM_ACTIVE`) + `d-XC0I8UWBN` (`Succeeded` rollback).
4. **Expected Output:** Terminal lists all 5 `:live` aliases (`v5`/`v7`), CodeDeploy deployments `d-RO8JIFYBN` (`CodeDeployDefault.LambdaCanary10Percent5Minutes`, `Succeeded`) and `d-T227E8XBN` (`Stopped`, `ALARM_ACTIVE: <CampusPulse-GetAnalytics-Errors-dev>`) -> `d-XC0I8UWBN` (`Succeeded`), and all 8 alarms `OK`.
5. **What to Say:** *"When CloudFormation updates a Lambda, CodeDeploy shifts 10% of `:live` traffic to the new version for 5 minutes while monitoring the function's CloudWatch Error Alarm. Here is `d-RO8JIFYBN` completing the 5-minute canary bake, and here is our verified rollback `d-T227E8XBN` where an active alarm stopped deployment in 20.6 seconds and CodeDeploy automatically rolled `:live` back to 100% version 5."*
6. **What This Proves:** UC06 tasks 3, 4, and 5 (Lambda versions/aliases, `Canary10Percent5Minutes`, traffic shifting, and alarm-driven automatic rollback).
7. **Backup Option:** Show `docs/cicd-and-canary-evidence.md` Section 3 table directly.

---

## Section G — Monitoring & Notifications

1. **What to Open:** AWS Console **CloudWatch -> Dashboards -> `CampusPulse-dev`** and **CloudWatch -> Alarms -> All alarms** + **SNS -> Topics -> `CampusPulse-Alerts-dev`**.
2. **Exact Navigation / Command:** Click `CampusPulse-GetAnalytics-Errors-dev` -> **History** tab (shows `Action` -> `Succeeded` to `CampusPulse-Alerts-dev`). Also open your email inbox to show the delivered SNS verification email (`MessageId: e9bde6bd-c9a4-504c-9726-85259d6dab85`, subject `CampusPulse Pre-Exam SNS Delivery Verification`).
3. **What to Say:** *"We monitor API Gateway 4XX/5XX, Lambda errors across all five functions, and `CreateFeedback` p95 latency. All eight alarms have `ActionsEnabled: true` pointing to `CampusPulse-Alerts-dev`, which has a confirmed email subscription. Both historical alarm notifications and our non-disruptive SNS publish test succeeded."*
4. **What This Proves:** Proactive observability, X-Ray tracing, alarm thresholds/actions, and verified SNS alerting.
5. **Backup Option:** Show `docs/MONITORING_AND_RELIABILITY.md` and `aws cloudwatch describe-alarm-history --alarm-name CampusPulse-GetAnalytics-Errors-dev --max-records 3`.

---

## Section H — Cost & Post-Demo Cleanup

1. **What to Open:** AWS Console **Billing and Cost Management -> Budgets** (`CampusPulse-Monthly-Budget`) + editor open to `docs/COST_ESTIMATE.md` and `scripts/cleanup-after-demo.ps1`.
2. **Exact Command (DRY RUN ONLY):**
   ```powershell
   .\scripts\cleanup-after-demo.ps1
   ```
3. **Expected Output:** Prints `DRY RUN ONLY` and lists the 5 ordered steps (DynamoDB backup, Amplify delete, empty S3, delete stacks `pipeline -> dev -> iam-bootstrap`, delete AWS Budget).
4. **What to Say:** *"Because everything is pay-per-use serverless without a NAT Gateway, estimated Free Tier cost is $0.00 to $0.01/month. Our $5 AWS Budget currently reports $0.00 actual spend. After evaluation is completely finished, I will run `cleanup-after-demo.ps1 -Execute -ConfirmDeleteFeedbackData` to back up DynamoDB and delete all resources safely."*
5. **What This Proves:** Cost optimization, Free Tier awareness, resource tagging, and safe teardown readiness without destroying live demo resources early.

---

## 2-Minute Emergency Demo Path (If Time Is Short)

1. **0:00–0:35 (Live App):** Open `https://main.daho2asq5lw8c.amplifyapp.com/feedback` -> submit `[DEMO]` feedback -> show `201` confirmation screen.
2. **0:35–1:15 (Terminal All-in-One):** Run `.\scripts\post-deploy-verify.ps1 -ReadOnlySmoke` -> proves live SPA routes (`200`), invalid payload rejection (`400`), unauthenticated admin protection (`401`), `:live` aliases, 8 `OK` alarms, confirmed SNS, CodePipeline `Succeeded`, and `$5` Budget (`$0.00` spend).
3. **1:15–2:00 (Canary & Rollback):** Run `.\scripts\canary-demo.ps1 -Environment dev -Region us-east-1` -> shows `Canary10Percent5Minutes` (`d-RO8JIFYBN` `Succeeded`) and `ALARM_ACTIVE` rollback (`d-T227E8XBN` -> `d-XC0I8UWBN`).
