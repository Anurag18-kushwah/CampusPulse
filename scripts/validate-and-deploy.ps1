param(
  [ValidateSet("dev", "prod")]
  [string]$Environment = "dev",

  [string]$Region = "us-east-1",
  [string]$ArtifactBucket = "campuspulse-pipeline-artifacts-723237626872-us-east-1",
  [switch]$Deploy
)

$ErrorActionPreference = "Stop"

Write-Host "=== 1. Environment & Toolchain Validation ===" -ForegroundColor Cyan
foreach ($cmd in @("aws", "sam", "node", "npm")) {
  if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
    throw "Required command '$cmd' not found in PATH."
  }
}

$Identity = aws sts get-caller-identity --output json | ConvertFrom-Json
Write-Host "AWS Identity: $($Identity.Arn) (Account $($Identity.Account))" -ForegroundColor Green

Write-Host "=== 2. Template Validation ===" -ForegroundColor Cyan
sam validate -t infrastructure/template-backend.yaml --lint
sam validate -t infrastructure/template.yaml --lint
aws cloudformation validate-template --template-body file://infrastructure/pipeline.yaml --region $Region | Out-Null
aws cloudformation validate-template --template-body file://infrastructure/bootstrap-roles.yaml --region $Region | Out-Null
Write-Host "All SAM and CloudFormation templates validated." -ForegroundColor Green

Write-Host "=== 3. SAM Build & Package ===" -ForegroundColor Cyan
sam build -t infrastructure/template-backend.yaml
sam package `
  --template-file .aws-sam/build/template.yaml `
  --s3-bucket $ArtifactBucket `
  --s3-prefix "sam-artifacts/$Environment" `
  --output-template-file packaged-template.yaml
Write-Host "Packaged template written to packaged-template.yaml" -ForegroundColor Green

if ($Deploy) {
  if ($Environment -eq "prod") {
    throw "Use .github/workflows/deploy-prod.yml (manual approval gate) for production deployments."
  }
  Write-Host "=== 4. SAM Deploy (campuspulse-$Environment) ===" -ForegroundColor Cyan
  sam deploy `
    --template-file packaged-template.yaml `
    --stack-name "campuspulse-$Environment" `
    --region $Region `
    --role-arn "arn:aws:iam::$($Identity.Account):role/CampusPulse-CloudFormation-DeployRole" `
    --capabilities CAPABILITY_AUTO_EXPAND `
    --parameter-overrides "Environment=$Environment DeploymentPreferenceType=Canary10Percent5Minutes LogRetentionDays=14 CorsAllowedOrigin=*" `
    --no-fail-on-empty-changeset
}
