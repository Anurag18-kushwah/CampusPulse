param(
  [string]$StackName = "campuspulse-dev",
  [string]$Region = "us-east-1"
)

$ErrorActionPreference = "Stop"

Write-Host "=== Resolving Stack Outputs ($StackName) ===" -ForegroundColor Cyan
$Outputs = aws cloudformation describe-stacks --stack-name $StackName --region $Region --query "Stacks[0].Outputs" --output json | ConvertFrom-Json
$ApiUrl = ($Outputs | Where-Object { $_.OutputKey -eq "ApiUrl" }).OutputValue.TrimEnd("/")
$ClientId = ($Outputs | Where-Object { $_.OutputKey -eq "UserPoolClientId" }).OutputValue

$AdminEmail = Read-Host "Enter Cognito Admin Email"
$SecPass = Read-Host "Enter Cognito Admin Password" -AsSecureString
$Bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($SecPass)
$PlainPass = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($Bstr)
[System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($Bstr)

Write-Host "`n=== 1. Authenticating Admin via Cognito (USER_PASSWORD_AUTH) ===" -ForegroundColor Cyan
$AuthParams = @{ USERNAME = $AdminEmail; PASSWORD = $PlainPass } | ConvertTo-Json -Compress
$PlainPass = $null
$AuthJson = aws cognito-idp initiate-auth `
  --auth-flow USER_PASSWORD_AUTH `
  --client-id $ClientId `
  --auth-parameters $AuthParams `
  --region $Region `
  --output json | ConvertFrom-Json

$IdToken = $AuthJson.AuthenticationResult.IdToken
if (-not $IdToken) {
  throw "Failed to obtain Cognito IdToken"
}
$Headers = @{ Authorization = "Bearer $IdToken"; "Content-Type" = "application/json" }
Write-Host "Cognito Admin sign-in succeeded (JWT obtained in-memory; not logged)." -ForegroundColor Green

$CreatedId = $null
try {
  Write-Host "`n=== 2. Creating Identifiable Test Record via POST /feedback ===" -ForegroundColor Cyan
  $Body = @{
    subject = "Cloud Computing & DevOps"
    faculty = "Dr. Ananya Sharma"
    rating = 5
    comments = "[TEST-VERIFY] Automated authenticated CRUD verification record."
  } | ConvertTo-Json
  $CreateRes = Invoke-RestMethod -Uri "$ApiUrl/feedback" -Method Post -ContentType "application/json" -Body $Body
  $CreatedId = $CreateRes.feedback.feedbackId
  Write-Host "Created test record ID: $CreatedId" -ForegroundColor Green

  Write-Host "`n=== 3. Verifying Authenticated GET /feedback ===" -ForegroundColor Cyan
  $ListRes = Invoke-RestMethod -Uri "$ApiUrl/feedback?limit=5" -Method Get -Headers $Headers
  Write-Host "GET /feedback returned $($ListRes.count) items." -ForegroundColor Green

  Write-Host "`n=== 4. Verifying Authenticated GET /feedback/$CreatedId ===" -ForegroundColor Cyan
  $OneRes = Invoke-RestMethod -Uri "$ApiUrl/feedback/$CreatedId" -Method Get -Headers $Headers
  Write-Host "Fetched record subject: $($OneRes.feedback.subject)" -ForegroundColor Green

  Write-Host "`n=== 5. Verifying Authenticated PUT /feedback/$CreatedId ===" -ForegroundColor Cyan
  $UpdateBody = @{ rating = 4; comments = "[TEST-VERIFY] Updated during live Admin CRUD test." } | ConvertTo-Json
  $UpdRes = Invoke-RestMethod -Uri "$ApiUrl/feedback/$CreatedId" -Method Put -Headers $Headers -Body $UpdateBody
  Write-Host "Updated record rating to: $($UpdRes.feedback.rating)" -ForegroundColor Green

  Write-Host "`n=== 6. Verifying Authenticated GET /analytics ===" -ForegroundColor Cyan
  $AnRes = Invoke-RestMethod -Uri "$ApiUrl/analytics" -Method Get -Headers $Headers
  Write-Host "Analytics totalFeedback=$($AnRes.analytics.totalFeedback), averageRating=$($AnRes.analytics.averageRating)" -ForegroundColor Green
}
finally {
  if ($CreatedId) {
    Write-Host "`n=== 7. Cleaning Up Test Record via DELETE /feedback/$CreatedId ===" -ForegroundColor Cyan
    Invoke-RestMethod -Uri "$ApiUrl/feedback/$CreatedId" -Method Delete -Headers $Headers | Out-Null
    Write-Host "Deleted test record $CreatedId cleanly (existing data untouched)." -ForegroundColor Green
  }
  $IdToken = $null
  $Headers = $null
}

Write-Host "`nAll authenticated Admin live API checks PASSED!" -ForegroundColor Green
