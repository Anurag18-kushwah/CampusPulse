# CampusPulse Deployment & Operations Guide

## 1. Prerequisites
- Node.js 22+ (local 24.x verified) and npm 11+
- AWS CLI v2 configured (`aws sts get-caller-identity`)
- AWS SAM CLI 1.175+
- Docker Desktop (for SAM local invocation / testing)
- Git 2.5+

---

## 2. Local Development Setup

### Backend
```powershell
cd backend
npm ci
npm run lint
npm test
```

### Frontend
```powershell
cd frontend
npm ci
Copy-Item .env.example .env
# Edit .env with API URL and Cognito IDs after deploying dev stack
npm run lint
npm test
npm run dev
```

---

## 3. Deploying AWS Infrastructure with SAM

> **Important:** Ensure the deployer IAM identity has the permissions listed in `infrastructure/policies/deployer-iam-policy.json`, and review `docs/cost-guide.md` before deploying.

### Step 1: Validate & Build SAM Application
```powershell
sam validate -t infrastructure/template.yaml
sam build -t infrastructure/template.yaml
```

### Step 2: Deploy Development Stack (`campuspulse-dev`)
```powershell
sam deploy --config-file infrastructure/samconfig.toml --config-env dev --guided
```
Wait for `CREATE_COMPLETE` and capture stack outputs:
```powershell
aws cloudformation describe-stacks --stack-name campuspulse-dev --query "Stacks[0].Outputs" --output table
```

### Step 3: Deploy Production Stack (`campuspulse-prod`, with Canary)
```powershell
sam deploy --config-file infrastructure/samconfig.toml --config-env prod
```
This configures `DeploymentPreferenceType=Canary10Percent5Minutes`, DynamoDB PITR & Deletion Protection, and 30-day CloudWatch log retention.

---

## 4. Secure First-Administrator Creation (Cognito)

CampusPulse does **not** hardcode default admin passwords or allow public self-signup (`AllowAdminCreateUserOnly: true`).

Run the helper script with your deployed stack name and administrator email:
```powershell
./scripts/create-admin.ps1 -StackName campuspulse-dev -AdminEmail "admin@yourcollege.edu" -Region us-east-1
```
1. Cognito emails a one-time temporary password to `admin@yourcollege.edu`.
2. Open `/admin/login` in the web app.
3. Sign in with the temporary password; Cognito triggers `CONFIRM_SIGN_IN_WITH_NEW_PASSWORD_REQUIRED` and prompts you to set a permanent password.

---

## 5. Deploying Frontend to Private S3 + CloudFront

```powershell
# Build with production environment variables in frontend/.env.production
cd frontend
npm run build
cd ..

# Sync static assets to the private S3 bucket from stack outputs
aws s3 sync frontend/dist s3://<FrontendBucketName> --delete `
  --cache-control "public,max-age=31536000,immutable" --exclude "index.html"
aws s3 cp frontend/dist/index.html s3://<FrontendBucketName>/index.html `
  --cache-control "no-cache,no-store,must-revalidate"

# Invalidate CloudFront edge cache
aws cloudfront create-invalidation --distribution-id <CloudFrontDistributionId> --paths "/*"
```

---

## 6. SNS Email Subscription Setup
If you passed `AlertEmail=you@example.com` during deployment, check your inbox for the **AWS Notification - Subscription Confirmation** email and click **Confirm subscription**. Without confirmation, SNS will not deliver rollback or alarm emails.

---

## 7. Cleanup Guide (After Evaluation)
To avoid ongoing storage charges once the semester evaluation is complete:
1. Empty the private S3 buckets (frontend buckets and pipeline artifact bucket).
2. Disable DynamoDB deletion protection on `campuspulse-prod` if enabled:
   ```powershell
   aws dynamodb update-table --table-name CampusPulse-Feedback-prod --no-deletion-protection-enabled
   ```
3. Delete CloudFormation stacks:
   ```powershell
   aws cloudformation delete-stack --stack-name campuspulse-dev
   aws cloudformation delete-stack --stack-name campuspulse-prod
   aws cloudformation delete-stack --stack-name campuspulse-pipeline
   ```
