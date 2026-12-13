<#
.SYNOPSIS
  Safe post-demonstration cleanup script for CampusPulse.
  DO NOT RUN until final evaluation and viva grading are completely finished.
#>
param(
  [string]$Region = "us-east-1",
  [string]$ArtifactBucket = "campuspulse-pipeline-artifacts-723237626872-us-east-1",
  [string]$AmplifyAppId = "daho2asq5lw8c",
  [switch]$ConfirmDeleteFeedbackData,
  [switch]$Execute
)

$ErrorActionPreference = "Stop"

Write-Host "=== CampusPulse Post-Demo Cleanup ===" -ForegroundColor Yellow
if (-not $Execute) {
  Write-Host "DRY RUN ONLY (pass -Execute after final grading to delete resources)." -ForegroundColor Cyan
  Write-Host "Planned steps:"
  Write-Host "  1. Check/export DynamoDB table CampusPulse-Feedback-dev (protected unless -ConfirmDeleteFeedbackData is passed)"
  Write-Host "  2. Delete Amplify App $AmplifyAppId"
  Write-Host "  3. Empty versioned S3 bucket $ArtifactBucket"
  Write-Host "  4. Delete CloudFormation stacks: campuspulse-pipeline -> campuspulse-dev -> campuspulse-iam-bootstrap"
  Write-Host "  5. Delete AWS Budget CampusPulse-Monthly-Budget"
  exit 0
}

if (-not $ConfirmDeleteFeedbackData) {
  throw "Refusing to delete CampusPulse-Feedback-dev without -ConfirmDeleteFeedbackData. Export feedback records first or pass -ConfirmDeleteFeedbackData explicitly."
}

$ConfirmText = Read-Host "Type DELETE_CAMPUSPULSE_DEV to permanently remove all dev AWS resources"
if ($ConfirmText -ne "DELETE_CAMPUSPULSE_DEV") {
  throw "Cleanup aborted."
}

Write-Host "1. Exporting DynamoDB items to local backup before deletion..." -ForegroundColor Cyan
aws dynamodb scan --table-name CampusPulse-Feedback-dev --region $Region --output json | Set-Content "campuspulse-feedback-backup.json" -Encoding UTF8

Write-Host "2. Deleting Amplify App $AmplifyAppId..." -ForegroundColor Cyan
aws amplify delete-app --app-id $AmplifyAppId --region $Region

Write-Host "3. Emptying versioned S3 bucket $ArtifactBucket..." -ForegroundColor Cyan
$Versions = aws s3api list-object-versions --bucket $ArtifactBucket --region $Region --output json | ConvertFrom-Json
$ToDelete = @()
if ($Versions.Versions) { $ToDelete += $Versions.Versions | ForEach-Object { @{ Key = $_.Key; VersionId = $_.VersionId } } }
if ($Versions.DeleteMarkers) { $ToDelete += $Versions.DeleteMarkers | ForEach-Object { @{ Key = $_.Key; VersionId = $_.VersionId } } }
if ($ToDelete.Count -gt 0) {
  $TempJson = Join-Path $env:TEMP "campuspulse-empty-bucket.json"
  @{ Objects = $ToDelete; Quiet = $true } | ConvertTo-Json -Depth 4 | Set-Content $TempJson -Encoding Ascii
  aws s3api delete-objects --bucket $ArtifactBucket --delete "file://$TempJson" --region $Region | Out-Null
}

foreach ($Stack in @("campuspulse-pipeline", "campuspulse-dev", "campuspulse-iam-bootstrap")) {
  Write-Host "4. Deleting CloudFormation stack $Stack..." -ForegroundColor Cyan
  aws cloudformation delete-stack --stack-name $Stack --region $Region
  aws cloudformation wait stack-delete-complete --stack-name $Stack --region $Region
}

Write-Host "5. Removing AWS Budget CampusPulse-Monthly-Budget (if present)..." -ForegroundColor Cyan
$AccountId = (aws sts get-caller-identity --query "Account" --output text)
aws budgets delete-budget --account-id $AccountId --budget-name CampusPulse-Monthly-Budget --region $Region 2>$null

Write-Host "Cleanup complete. Verify with: aws cloudformation list-stacks --stack-status-filter CREATE_COMPLETE UPDATE_COMPLETE --region $Region" -ForegroundColor Green
