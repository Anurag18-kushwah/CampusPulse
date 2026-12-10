param(
  [Parameter(Mandatory = $true)]
  [string]$ApiBaseUrl
)

$ErrorActionPreference = "Stop"
$Base = $ApiBaseUrl.TrimEnd("/")

Write-Host "1. Testing public POST /feedback..." -ForegroundColor Cyan
$Payload = @{
  subject = "Cloud Computing & DevOps"
  faculty = "Dr. Ananya Sharma"
  rating = 5
  comments = "Automated integration verification check."
} | ConvertTo-Json

$CreateRes = Invoke-RestMethod -Uri "$Base/feedback" -Method Post -ContentType "application/json" -Body $Payload
Write-Host "Created feedbackId: $($CreateRes.feedback.feedbackId)" -ForegroundColor Green

Write-Host "2. Verifying unauthorized GET /feedback returns 401..." -ForegroundColor Cyan
try {
  Invoke-RestMethod -Uri "$Base/feedback" -Method Get
  throw "Expected 401 Unauthorized, but request succeeded!"
} catch {
  $StatusCode = $_.Exception.Response.StatusCode.value__
  if ($StatusCode -ne 401) {
    throw "Expected HTTP 401, got $StatusCode"
  }
  Write-Host "Confirmed HTTP 401 Unauthorized on unauthenticated GET /feedback." -ForegroundColor Green
}

Write-Host "3. Verifying unauthorized GET /analytics returns 401..." -ForegroundColor Cyan
try {
  Invoke-RestMethod -Uri "$Base/analytics" -Method Get
  throw "Expected 401 Unauthorized, but request succeeded!"
} catch {
  $StatusCode = $_.Exception.Response.StatusCode.value__
  if ($StatusCode -ne 401) {
    throw "Expected HTTP 401, got $StatusCode"
  }
  Write-Host "Confirmed HTTP 401 Unauthorized on unauthenticated GET /analytics." -ForegroundColor Green
}

Write-Host "Integration smoke checks passed!" -ForegroundColor Green
