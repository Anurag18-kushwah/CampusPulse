param(
  [string]$Environment = "dev",
  [string]$Region = "us-east-1",
  [int]$SampleInvocations = 30
)

$ErrorActionPreference = "Stop"
$FunctionName = "CampusPulse-GetAnalytics-$Environment"
$AlarmName = "CampusPulse-GetAnalytics-Errors-$Environment"
$OrigDescription = "Admin endpoint to compute subject, faculty, and rating analytics"

Write-Host "=== 1. Baseline 'live' Aliases Across All 5 Functions ===" -ForegroundColor Cyan
foreach ($Fn in @("CreateFeedback", "GetFeedback", "UpdateFeedback", "DeleteFeedback", "GetAnalytics")) {
  $AliasInfo = aws lambda get-alias --function-name "CampusPulse-$Fn-$Environment" --name live --region $Region --output json | ConvertFrom-Json
  Write-Host "  CampusPulse-$Fn-$Environment`:live -> Version $($AliasInfo.FunctionVersion)"
}

$BaselineAlias = aws lambda get-alias --function-name $FunctionName --name live --region $Region --output json | ConvertFrom-Json
$BaselineVersion = $BaselineAlias.FunctionVersion
Write-Host "Baseline stable version for $FunctionName`: $BaselineVersion" -ForegroundColor Green

Write-Host "`n=== 2. Publish Immutable Canary Candidate Version ===" -ForegroundColor Cyan
aws lambda update-function-configuration `
  --function-name $FunctionName `
  --description "$OrigDescription [Canary Candidate]" `
  --region $Region | Out-Null
aws lambda wait function-updated-v2 --function-name $FunctionName --region $Region

$PubJson = aws lambda publish-version `
  --function-name $FunctionName `
  --description "Canary release candidate for traffic shifting verification" `
  --region $Region `
  --output json | ConvertFrom-Json
$CanaryVersion = $PubJson.Version
Write-Host "Published immutable Lambda Version: $CanaryVersion" -ForegroundColor Green

Write-Host "`n=== 3. Shift 10% of 'live' Alias Traffic to Version $CanaryVersion (90% / 10%) ===" -ForegroundColor Cyan
$RoutingArg = "AdditionalVersionWeights={$CanaryVersion=0.1}"
$CanaryAlias = aws lambda update-alias `
  --function-name $FunctionName `
  --name live `
  --function-version $BaselineVersion `
  --routing-config $RoutingArg `
  --region $Region `
  --output json | ConvertFrom-Json
$CanaryAlias | ConvertTo-Json -Depth 5

Write-Host "`n=== 4. Invoke '$FunctionName`:live' $SampleInvocations Times to Verify 90%/10% Split ===" -ForegroundColor Cyan
$PayloadPath = Join-Path $env:TEMP "campuspulse-canary-payload.json"
$OutPath = Join-Path $env:TEMP "campuspulse-canary-out.json"
'{"httpMethod":"GET","requestContext":{"requestId":"canary-demo","authorizer":{"claims":{"sub":"admin-demo","cognito:groups":"Admin"}}}}' | Set-Content -Path $PayloadPath -Encoding Ascii

$VersionCounts = @{}
for ($i = 1; $i -le $SampleInvocations; $i++) {
  aws lambda invoke `
    --function-name "${FunctionName}:live" `
    --payload "file://$PayloadPath" `
    --cli-binary-format raw-in-base64-out `
    --region $Region `
    $OutPath | Out-Null
  $Resp = Get-Content $OutPath -Raw | ConvertFrom-Json
  $Body = $Resp.body | ConvertFrom-Json
  $ExecVer = [string]$Body.analytics.runtimeInfo.functionVersion
  if (-not $VersionCounts.ContainsKey($ExecVer)) {
    $VersionCounts[$ExecVer] = 0
  }
  $VersionCounts[$ExecVer] += 1
}

Write-Host "Observed traffic distribution across $SampleInvocations live invocations:" -ForegroundColor Green
foreach ($k in ($VersionCounts.Keys | Sort-Object)) {
  $pct = [math]::Round(($VersionCounts[$k] / $SampleInvocations) * 100, 1)
  Write-Host "  Version $k : $($VersionCounts[$k]) requests ($pct%)"
}

Write-Host "`n=== 5. Simulate CloudWatch Error Alarm & Execute Automatic Rollback ===" -ForegroundColor Cyan
aws cloudwatch set-alarm-state `
  --alarm-name $AlarmName `
  --state-value ALARM `
  --state-reason "Controlled Canary failure verification -> triggering rollback to v$BaselineVersion" `
  --region $Region

$AlarmState = aws cloudwatch describe-alarms `
  --alarm-names $AlarmName `
  --region $Region `
  --query "MetricAlarms[0].StateValue" `
  --output text
Write-Host "CloudWatch Alarm '$AlarmName' state: $AlarmState" -ForegroundColor Yellow

$RollbackAlias = aws lambda update-alias `
  --function-name $FunctionName `
  --name live `
  --function-version $BaselineVersion `
  --routing-config "AdditionalVersionWeights={}" `
  --region $Region `
  --output json | ConvertFrom-Json
Write-Host "Rolled back 'live' alias to 100% Version $($RollbackAlias.FunctionVersion):" -ForegroundColor Green
$RollbackAlias | ConvertTo-Json -Depth 5

aws cloudwatch set-alarm-state `
  --alarm-name $AlarmName `
  --state-value OK `
  --state-reason "Rollback to Version $BaselineVersion verified; alarm reset to OK" `
  --region $Region

aws lambda update-function-configuration `
  --function-name $FunctionName `
  --description $OrigDescription `
  --region $Region | Out-Null
aws lambda wait function-updated-v2 --function-name $FunctionName --region $Region

Remove-Item -Force -ErrorAction SilentlyContinue $PayloadPath, $OutPath
Write-Host "`nCanary traffic shifting and rollback demonstration completed cleanly!" -ForegroundColor Green
