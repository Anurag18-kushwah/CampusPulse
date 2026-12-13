param(
  [ValidateSet("dev", "prod")]
  [string]$Environment = "dev",

  [string]$Region = "us-east-1",
  [string]$PipelineName = "CampusPulse-CICD-Pipeline",
  [string]$AmplifyAppId = "daho2asq5lw8c",
  [switch]$ReadOnlySmoke
)

$ErrorActionPreference = "Stop"
$StackName = "campuspulse-$Environment"

Write-Host "=== 1. CloudFormation Stacks Inventory ===" -ForegroundColor Cyan
aws cloudformation list-stacks `
  --region $Region `
  --stack-status-filter CREATE_COMPLETE UPDATE_COMPLETE `
  --query "StackSummaries[?starts_with(StackName,'campuspulse') || starts_with(StackName,'aws-sam-cli')].{Stack:StackName,Status:StackStatus,Updated:LastUpdatedTime}" `
  --output table

Write-Host "=== 2. Stack Outputs ($StackName) ===" -ForegroundColor Cyan
$Outputs = aws cloudformation describe-stacks --stack-name $StackName --region $Region --query "Stacks[0].Outputs" --output json | ConvertFrom-Json
$Outputs | Format-Table OutputKey, OutputValue -AutoSize
$ApiUrl = ($Outputs | Where-Object { $_.OutputKey -eq "ApiUrl" }).OutputValue

Write-Host "=== 3. Lambda Live Aliases ===" -ForegroundColor Cyan
foreach ($Fn in @("CreateFeedback", "GetFeedback", "UpdateFeedback", "DeleteFeedback", "GetAnalytics")) {
  $Alias = aws lambda get-alias --function-name "CampusPulse-$Fn-$Environment" --name live --region $Region --output json | ConvertFrom-Json
  Write-Host ("  CampusPulse-{0}-{1}:live -> v{2}" -f $Fn, $Environment, $Alias.FunctionVersion) -ForegroundColor Green
}

Write-Host "=== 4. CloudWatch Alarms & SNS Subscriptions ===" -ForegroundColor Cyan
aws cloudwatch describe-alarms `
  --alarm-name-prefix "CampusPulse-" `
  --region $Region `
  --query "MetricAlarms[].{Alarm:AlarmName,State:StateValue,ActionsEnabled:ActionsEnabled}" `
  --output table

$AlertsTopic = ($Outputs | Where-Object { $_.OutputKey -eq "AlertsTopicArn" }).OutputValue
aws sns list-subscriptions-by-topic --topic-arn $AlertsTopic --region $Region --query "Subscriptions[].{Protocol:Protocol,Status:SubscriptionArn}" --output table

Write-Host "=== 5. CodePipeline Latest Execution & Canary Config ($PipelineName) ===" -ForegroundColor Cyan
aws codepipeline list-pipeline-executions --pipeline-name $PipelineName --max-items 2 --region $Region --output table
aws codepipeline get-pipeline-state --name $PipelineName --region $Region --query "stageStates[].{Stage:stageName,Status:latestExecution.status}" --output table

Write-Host "=== 6. AWS Budget Status ===" -ForegroundColor Cyan
$AccountId = (aws sts get-caller-identity --query "Account" --output text)
aws budgets describe-budgets --account-id $AccountId --region $Region --query "Budgets[].{Budget:BudgetName,Limit:BudgetLimit.Amount,Unit:BudgetLimit.Unit,ActualSpend:CalculatedSpend.ActualSpend.Amount}" --output table

if ($AmplifyAppId) {
  $Domain = aws amplify get-app --app-id $AmplifyAppId --region $Region --query "app.defaultDomain" --output text
  $FrontendUrl = "https://main.$Domain"
  Write-Host "=== 7. Live Smoke Checks ($FrontendUrl & $ApiUrl) ===" -ForegroundColor Cyan
  & "$PSScriptRoot/verify-api.ps1" -ApiBaseUrl $ApiUrl -FrontendUrl $FrontendUrl -ReadOnly:$ReadOnlySmoke
}
