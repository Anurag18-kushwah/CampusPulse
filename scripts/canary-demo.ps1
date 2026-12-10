param(
  [string]$Environment = "prod",
  [string]$Region = "us-east-1"
)

$ErrorActionPreference = "Stop"
$FunctionName = "CampusPulse-CreateFeedback-$Environment"

Write-Host "=== 1. Lambda Versions for $FunctionName ===" -ForegroundColor Cyan
aws lambda list-versions-by-function `
  --function-name $FunctionName `
  --region $Region `
  --query "Versions[*].{Version:Version,Description:Description,LastModified:LastModified}" `
  --output table

Write-Host "=== 2. 'live' Alias Routing Weights ===" -ForegroundColor Cyan
aws lambda get-alias `
  --function-name $FunctionName `
  --name live `
  --region $Region `
  --output json

Write-Host "=== 3. Recent CodeDeploy Deployments ===" -ForegroundColor Cyan
$Apps = aws codedeploy list-applications --region $Region --query "applications[?contains(@, 'campuspulse-$Environment')]" --output text
foreach ($App in ($Apps -split "\s+")) {
  if ($App) {
    Write-Host "Application: $App"
    $Deployments = aws codedeploy list-deployments --application-name $App --region $Region --output text
    foreach ($DepId in ($Deployments -split "\s+")) {
      if ($DepId) {
        aws codedeploy get-deployment `
          --deployment-id $DepId `
          --region $Region `
          --query "deploymentInfo.{Id:deploymentId,Status:status,Config:deploymentConfigName,Creator:creator,CreateTime:createTime,RollbackInfo:rollbackInformation}" `
          --output json
      }
    }
  }
}

Write-Host "=== 4. CloudWatch Alarm States ===" -ForegroundColor Cyan
aws cloudwatch describe-alarms `
  --alarm-name-prefix "CampusPulse-" `
  --region $Region `
  --query "MetricAlarms[*].{Name:AlarmName,State:StateValue,Reason:StateReason}" `
  --output table
