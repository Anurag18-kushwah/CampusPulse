param(
  [string]$Environment = "dev",
  [string]$Region = "us-east-1"
)

$ErrorActionPreference = "Stop"

Write-Host "=== 1. Lambda Versions & 'live' Aliases (All 5 Functions) ===" -ForegroundColor Cyan
foreach ($Fn in @("CreateFeedback", "GetFeedback", "UpdateFeedback", "DeleteFeedback", "GetAnalytics")) {
  $FunctionName = "CampusPulse-$Fn-$Environment"
  $Alias = aws lambda get-alias --function-name $FunctionName --name live --region $Region --output json | ConvertFrom-Json
  $Weights = if ($Alias.RoutingConfig -and $Alias.RoutingConfig.AdditionalVersionWeights) {
    ($Alias.RoutingConfig.AdditionalVersionWeights | ConvertTo-Json -Compress)
  } else {
    "{}"
  }
  Write-Host "  $FunctionName`:live -> v$($Alias.FunctionVersion) | AdditionalVersionWeights=$Weights" -ForegroundColor Green
}

Write-Host "`n=== 2. Lambda Versions for CampusPulse-GetAnalytics-$Environment ===" -ForegroundColor Cyan
aws lambda list-versions-by-function `
  --function-name "CampusPulse-GetAnalytics-$Environment" `
  --region $Region `
  --query "Versions[*].{Version:Version,Description:Description,LastModified:LastModified}" `
  --output table

Write-Host "=== 3. Native AWS CodeDeploy Applications, Groups & Recent Deployments ===" -ForegroundColor Cyan
$Apps = aws deploy list-applications --region $Region --query "applications[?contains(@, 'campuspulse-$Environment')]" --output text
foreach ($App in ($Apps -split "\s+")) {
  if ($App) {
    Write-Host "Application: $App" -ForegroundColor Yellow
    $Groups = (aws deploy list-deployment-groups --application-name $App --region $Region --output json | ConvertFrom-Json).deploymentGroups
    foreach ($Dg in $Groups) {
      if ($Dg) {
        Write-Host "  DeploymentGroup: $Dg"
        $Deployments = (aws deploy list-deployments --application-name $App --deployment-group-name $Dg --region $Region --output json | ConvertFrom-Json).deployments
        foreach ($DepId in $Deployments) {
          if ($DepId) {
            aws deploy get-deployment `
              --deployment-id $DepId `
              --region $Region `
              --query "deploymentInfo.{Id:deploymentId,Status:status,Config:deploymentConfigName,Creator:creator,CreateTime:createTime,CompleteTime:completeTime,Error:errorInformation}" `
              --output json
          }
        }
      }
    }
  }
}

Write-Host "`n=== 4. CloudWatch Alarm States ===" -ForegroundColor Cyan
aws cloudwatch describe-alarms `
  --alarm-name-prefix "CampusPulse-" `
  --region $Region `
  --query "MetricAlarms[*].{Name:AlarmName,State:StateValue,Reason:StateReason}" `
  --output table
