param(
  [Parameter(Mandatory = $true)]
  [string]$ApiBaseUrl,

  [string]$FrontendUrl = "",
  [string]$CloudFrontUrl = "",
  [switch]$ReadOnly
)

$ErrorActionPreference = "Stop"
$Base = $ApiBaseUrl.TrimEnd("/")
$ResolvedFrontendUrl = if ($FrontendUrl) { $FrontendUrl } else { $CloudFrontUrl }

if ($ResolvedFrontendUrl) {
  $FeBase = $ResolvedFrontendUrl.TrimEnd("/")
  Write-Host "0. Testing HTTPS frontend SPA routes ($FeBase)..." -ForegroundColor Cyan
  foreach ($Route in @("/", "/feedback", "/admin/login")) {
    $FeResp = Invoke-WebRequest -Uri "$FeBase$Route" -Method Get -UseBasicParsing
    if ($FeResp.StatusCode -ne 200) {
      throw "Expected Frontend $Route HTTP 200, got $($FeResp.StatusCode)"
    }
    Write-Host "   GET $Route -> HTTP 200" -ForegroundColor Green
  }
}

Write-Host "1. Testing CORS preflight OPTIONS /feedback..." -ForegroundColor Cyan
$CorsResp = Invoke-WebRequest -Uri "$Base/feedback" -Method Options -UseBasicParsing
if ($CorsResp.StatusCode -ne 200 -and $CorsResp.StatusCode -ne 204) {
  throw "Expected CORS OPTIONS 200/204, got $($CorsResp.StatusCode)"
}
Write-Host "Confirmed OPTIONS /feedback returned HTTP $($CorsResp.StatusCode)." -ForegroundColor Green

if ($ReadOnly) {
  Write-Host "2. Skipping write POST /feedback (-ReadOnly enabled)." -ForegroundColor Yellow
} else {
  Write-Host "2. Testing public POST /feedback..." -ForegroundColor Cyan
  $Payload = @{
    subject = "Cloud Computing & DevOps"
    faculty = "Dr. Ananya Sharma"
    rating = 5
    comments = "Automated integration verification check."
  } | ConvertTo-Json

  $CreateRes = Invoke-RestMethod -Uri "$Base/feedback" -Method Post -ContentType "application/json" -Body $Payload
  Write-Host "Created feedbackId: $($CreateRes.feedback.feedbackId)" -ForegroundColor Green
}

Write-Host "3. Verifying invalid payload rejection (HTTP 400)..." -ForegroundColor Cyan
$BadPayload = @{
  subject = "A"
  faculty = "B"
  rating = 9
  comments = "bad"
} | ConvertTo-Json

try {
  Invoke-RestMethod -Uri "$Base/feedback" -Method Post -ContentType "application/json" -Body $BadPayload | Out-Null
  throw "Expected 400 Bad Request, but request succeeded!"
} catch {
  $StatusCode = $_.Exception.Response.StatusCode.value__
  if ($StatusCode -ne 400) {
    throw "Expected HTTP 400, got $StatusCode"
  }
  Write-Host "Confirmed HTTP 400 Validation failed on invalid POST /feedback." -ForegroundColor Green
}

Write-Host "4. Verifying unauthorized GET /feedback returns 401..." -ForegroundColor Cyan
try {
  Invoke-RestMethod -Uri "$Base/feedback" -Method Get | Out-Null
  throw "Expected 401 Unauthorized, but request succeeded!"
} catch {
  $StatusCode = $_.Exception.Response.StatusCode.value__
  if ($StatusCode -ne 401) {
    throw "Expected HTTP 401, got $StatusCode"
  }
  Write-Host "Confirmed HTTP 401 Unauthorized on unauthenticated GET /feedback." -ForegroundColor Green
}

Write-Host "5. Verifying unauthorized GET /analytics returns 401..." -ForegroundColor Cyan
try {
  Invoke-RestMethod -Uri "$Base/analytics" -Method Get | Out-Null
  throw "Expected 401 Unauthorized, but request succeeded!"
} catch {
  $StatusCode = $_.Exception.Response.StatusCode.value__
  if ($StatusCode -ne 401) {
    throw "Expected HTTP 401, got $StatusCode"
  }
  Write-Host "Confirmed HTTP 401 Unauthorized on unauthenticated GET /analytics." -ForegroundColor Green
}

Write-Host "6. Verifying unauthorized GET/PUT/DELETE /feedback/{id} return 401..." -ForegroundColor Cyan
foreach ($Method in @("Get", "Put", "Delete")) {
  try {
    Invoke-RestMethod -Uri "$Base/feedback/test-verify-id" -Method $Method | Out-Null
    throw "Expected 401 Unauthorized on $Method /feedback/{id}, but request succeeded!"
  } catch {
    $StatusCode = $_.Exception.Response.StatusCode.value__
    if ($StatusCode -ne 401) {
      throw "Expected HTTP 401 on $Method /feedback/{id}, got $StatusCode"
    }
    Write-Host "Confirmed HTTP 401 Unauthorized on unauthenticated $Method /feedback/{id}." -ForegroundColor Green
  }
}

Write-Host "Integration smoke checks passed!" -ForegroundColor Green
