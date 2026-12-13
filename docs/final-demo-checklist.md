# CampusPulse — Final Evaluation & Teacher Demonstration Checklist

**Use Case:** `UC06 — Serverless REST API with Canary Releases`  
**Live Frontend:** `https://main.daho2asq5lw8c.amplifyapp.com`  
**Live API:** `https://dlrsvully7.execute-api.us-east-1.amazonaws.com/dev`  
**GitHub Actions Evidence:** `https://github.com/Anurag18-kushwah/CampusPulse/actions/runs/49082814304` (`4/4` jobs passed)  
**AWS CodePipeline Evidence:** `CampusPulse-CICD-Pipeline` execution `2c0ddd0e-26d2-491f-b57c-a2ceb1788637` (`Source` -> `DeployDev` `Succeeded`)

---

## 1. Pre-Demo Preparation Checklist (15 Minutes Before Viva)

- [ ] **Local Repo & Tests Ready:** Confirm clean git working tree and passing tests (`cd backend && npm test`, `cd frontend && npm test`).
- [ ] **AWS CLI Authenticated:** Run `aws sts get-caller-identity --output json` and confirm account `723237626872` (`CampusPulse-Admin`).
- [ ] **Admin Credentials Ready:** Verify you remember your Cognito Admin email & password for `us-east-1_ICVNRZevu` (do **not** write passwords into files or paste them into chat/commits).
- [x] **SNS Email Confirmed:** `CampusPulse-Alerts-dev` has confirmed email subscription (`ed60d85d-c6ea-48c3-b878-695f18110496`) and `CampusPulse-Monthly-Budget` (`$5.00/mo`) is active.
- [ ] **Browser Tabs Pre-Opened:**
  1. Live Frontend: `https://main.daho2asq5lw8c.amplifyapp.com`
  2. GitHub Actions Run `49082814304` (all 4 green jobs)
  3. AWS CloudWatch Dashboard: `CampusPulse-dev`
  4. AWS Lambda Console (`CampusPulse-GetAnalytics-dev` -> Aliases -> `live`)
  5. AWS CodePipeline (`CampusPulse-CICD-Pipeline`: `Source` -> `DeployDev`, zero CodeBuild)
  6. Postman with [`docs/CampusPulse.postman_collection.json`](CampusPulse.postman_collection.json) imported (optional)

---

## 2. Live Teacher Demonstration Flow (7–10 Minutes)

### Step 1: Architecture & Well-Architected Justification (1 min)
- Show [`docs/architecture.md`](architecture.md) and [`docs/well-architected-mapping.md`](well-architected-mapping.md).
- Explain:
  - Why 5 separate Lambda functions (per-function least-privilege IAM, independent alarms, independent versions/aliases).
  - Why VPC/NAT Gateway is intentionally omitted (`$32.85/mo` saved; DynamoDB/Cognito/API Gateway are managed HTTPS services; Lambda runs in AWS-managed multi-AZ microVMs).

### Step 2: Public Student Feedback Flow + Validation (1.5 min)
- Open `https://main.daho2asq5lw8c.amplifyapp.com/feedback`.
- Submit a sample feedback entry (e.g., Subject: `Cloud Computing & DevOps`, Faculty: `Dr. Ananya Sharma`, Rating: `5`, optional Roll Number: `2024CS042`).
- Highlight:
  - No student login required (`POST /feedback` returns `201`).
  - `studentId` is hashed with SHA-256 (`anon_<16-hex>`) and omitted from the response.
  - Submitting invalid input triggers Zod `400 Validation failed`.
- *(If submitting a test record during the demo, delete that test record in Step 4 so real student data stays clean!)*

### Step 3: Security & Protected Admin Login (1.5 min)
- Run `./scripts/post-deploy-verify.ps1 -ReadOnlySmoke` in PowerShell to display stack outputs, `:live` aliases, 8 `OK` alarms, confirmed SNS subscription, CodePipeline execution `2c0ddd0e-26d2-491f-b57c-a2ceb1788637`, AWS Budget `$0.00` spend, and read-only HTTPS/400/401 smoke checks without creating test rows.
- Sign in on `https://main.daho2asq5lw8c.amplifyapp.com/admin/login` via Cognito SRP (`Admin` group).
- Explain defense-in-depth: API Gateway `CognitoAuthorizer` (`401`) + Lambda `authorizeAdmin()` checking `cognito:groups` (`403` for non-admin).

### Step 4: Admin CRUD, DynamoDB GSIs & Analytics (1.5 min)
- Show `/admin/feedback`: filter by Subject (`SubjectCreatedAtIndex`), Faculty (`FacultyCreatedAtIndex`), pagination (`nextToken`), view modal, edit (`PUT`), and delete the demo test record (`DELETE`).
- Show `/admin/analytics`: Recharts dashboards fed by `GetAnalytics` querying `EntityCreatedAtIndex` with `ProjectionExpression` (zero `Scan` operations).

### Step 5: IaC, CI/CD, Lambda Canary & Rollback (2 min)
- Show [`infrastructure/template-backend.yaml`](../infrastructure/template-backend.yaml), [`infrastructure/template.yaml`](../infrastructure/template.yaml), and [`infrastructure/bootstrap-roles.yaml`](../infrastructure/bootstrap-roles.yaml).
- Show GitHub Actions run `48971090811` (all 5 jobs green: CI, S3 Source Sync, Dev SAM Deploy, Amplify Publish, Integration Tests) and updated `.github/workflows/deploy-source.yml` (`Canary10Percent5Minutes`).
- Show `CampusPulse-CICD-Pipeline`: `Source` (`Succeeded` via S3 + EventBridge) and explain honestly that AWS CodeBuild `BuildAndTest` awaits Service Quota `L-9D07B6EF` increase (`0.0` -> `2`).
- Show **native AWS CodeDeploy** (`campuspulse-dev-ServerlessDeploymentApplication-3y9UHGgDf7YP`) via `./scripts/canary-demo.ps1 -Environment dev -Region us-east-1`:
  - Point out the 5 `Succeeded` `CodeDeployDefault.LambdaCanary10Percent5Minutes` deployments (`d-XF5F02XBN`, `d-3DZJ8WP1B`, `d-OBJRK3XBN`, `d-24Z7V4XBN`, `d-L3XYD9XBN`).
  - Point out the controlled `ALARM_ACTIVE` automatic rollback deployment (`d-T227E8XBN` -> `Stopped` -> `100% v5` restored).
  - Note [`scripts/custom-lambda-canary.sh`](../scripts/custom-lambda-canary.sh) is preserved as a documented fallback drill.

### Step 6: Monitoring, Security Scans & Cost Hygiene (1 min)
- Show CloudWatch Dashboard `CampusPulse-dev` + 8 `OK` alarms + 14-day retention log groups.
- Show [`docs/security-evidence.md`](security-evidence.md) (OIDC, 0 secrets, KMS SSE) and [`docs/cost-guide.md`](cost-guide.md) (`~$0.00–$0.05/mo` Free Tier).
- Point to [`docs/final-aws-resource-inventory.md`](final-aws-resource-inventory.md) post-demo cleanup plan.

---

## 3. Post-Evaluation Cleanup Reminder

- **Do NOT delete resources during or before evaluation.**
- Immediately **after** the teacher confirms evaluation is complete, follow Section 3 of [`docs/final-aws-resource-inventory.md`](final-aws-resource-inventory.md) and capture screenshots of the empty `list-stacks` / `list-tables` / `s3 ls` output as Criterion 7 cleanup evidence.
