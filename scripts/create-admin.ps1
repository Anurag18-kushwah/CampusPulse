param(
  [Parameter(Mandatory = $true)]
  [string]$StackName,

  [Parameter(Mandatory = $true)]
  [string]$AdminEmail,

  [string]$Region = "us-east-1"
)

$ErrorActionPreference = "Stop"

Write-Host "Fetching Cognito User Pool ID from stack $StackName..."
$UserPoolId = aws cloudformation describe-stacks `
  --stack-name $StackName `
  --region $Region `
  --query "Stacks[0].Outputs[?OutputKey=='UserPoolId'].OutputValue" `
  --output text

if (-not $UserPoolId -or $UserPoolId -eq "None") {
  throw "Could not resolve UserPoolId from stack $StackName"
}

Write-Host "Creating Cognito user $AdminEmail in pool $UserPoolId (temporary password will be prompted/emailed by Cognito)..."
aws cognito-idp admin-create-user `
  --user-pool-id $UserPoolId `
  --username $AdminEmail `
  --user-attributes Name=email,Value=$AdminEmail Name=email_verified,Value=true `
  --region $Region

Write-Host "Adding $AdminEmail to Cognito 'Admin' group..."
aws cognito-idp admin-add-user-to-group `
  --user-pool-id $UserPoolId `
  --username $AdminEmail `
  --group-name Admin `
  --region $Region

Write-Host "Done. Check $AdminEmail for the Cognito temporary password and sign in at /admin/login to set your permanent password."
