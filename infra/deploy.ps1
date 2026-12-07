param(
  [string]$ResourceGroup = "rg-hermanosjota-prod",
  [string]$Location = "brazilsouth",
  [string]$ImageTag = "latest"
)

$ErrorActionPreference = "Stop"

function Read-DotEnvMap {
  param([string]$Path)
  $map = @{}
  if (-not (Test-Path $Path)) { return $map }
  foreach ($rawLine in Get-Content $Path) {
    $line = $rawLine.Trim()
    if (-not $line -or $line.StartsWith("#")) { continue }
    $idx = $line.IndexOf("=")
    if ($idx -lt 1) { continue }
    $key = $line.Substring(0, $idx).Trim()
    $val = $line.Substring($idx + 1).Trim()
    if (($val.StartsWith('"') -and $val.EndsWith('"')) -or ($val.StartsWith("'") -and $val.EndsWith("'"))) {
      $val = $val.Substring(1, $val.Length - 2)
    }
    $map[$key] = $val
  }
  return $map
}

$repoRoot = Split-Path -Parent $PSScriptRoot
$backendEnv = Read-DotEnvMap (Join-Path $repoRoot "backend\.env")
$clientEnv = Read-DotEnvMap (Join-Path $repoRoot "client\.env")

$mongoUri = if ($env:MONGO_URI) { $env:MONGO_URI } else { $backendEnv["MONGO_URI"] }
$jwtSecret = if ($env:JWT_SECRET) { $env:JWT_SECRET } else { $backendEnv["JWT_SECRET"] }
$recaptchaSecret = if ($env:RECAPTCHA_SECRET) { $env:RECAPTCHA_SECRET } else { $backendEnv["RECAPTCHA_SECRET"] }
$recaptchaSiteKey = if ($env:REACT_APP_RECAPTCHA_SITE_KEY) { $env:REACT_APP_RECAPTCHA_SITE_KEY } else { $clientEnv["REACT_APP_RECAPTCHA_SITE_KEY"] }
$cartoApiKey = if ($env:REACT_APP_CARTO_API_KEY) { $env:REACT_APP_CARTO_API_KEY } else { $clientEnv["REACT_APP_CARTO_API_KEY"] }
$cartoSecretName = if ($env:CARTO_SECRET_NAME) { $env:CARTO_SECRET_NAME } else { $clientEnv["CARTO_SECRET_NAME"] }

if ($cartoApiKey -and -not $cartoSecretName) {
  throw "Falta CARTO_SECRET_NAME (en variable de entorno o client/.env) para referenciar REACT_APP_CARTO_API_KEY de forma segura."
}

if (-not $mongoUri -or -not $jwtSecret -or -not $recaptchaSecret -or -not $recaptchaSiteKey) {
  throw "Faltan secretos requeridos (MONGO_URI, JWT_SECRET, RECAPTCHA_SECRET, REACT_APP_RECAPTCHA_SITE_KEY) en variables de entorno o archivos .env."
}

foreach ($ns in @("Microsoft.App", "Microsoft.OperationalInsights", "Microsoft.ManagedIdentity")) {
  $state = az provider show --namespace $ns --query registrationState -o tsv
  if ($state -ne "Registered") {
    Write-Host "Registrando provider $ns..."
    az provider register --namespace $ns --wait | Out-Null
  }
}

Write-Host "Asegurando Resource Group $ResourceGroup en $Location..."
az group create --name $ResourceGroup --location $Location -o none

$backendImage = "ghcr.io/marianoinsa/hermanosjota-backend:$ImageTag"
$clientImage = "ghcr.io/marianoinsa/hermanosjota-client:$ImageTag"
$templateFile = Join-Path $PSScriptRoot "main.bicep"

Write-Host "Desplegando infraestructura Bicep ($ImageTag)..."
$tmpParams = [System.IO.Path]::GetTempFileName()
try {
  @{
    location         = @{ value = $Location }
    backendImage     = @{ value = $backendImage }
    clientImage      = @{ value = $clientImage }
    mongoUri         = @{ value = $mongoUri }
    jwtSecret        = @{ value = $jwtSecret }
    recaptchaSecret  = @{ value = $recaptchaSecret }
    recaptchaSiteKey = @{ value = $recaptchaSiteKey }
    cartoApiKey      = @{ value = $(if ($cartoApiKey) { $cartoApiKey } else { "" }) }
    cartoSecretName  = @{ value = $(if ($cartoSecretName) { $cartoSecretName } else { "" }) }
  } | ConvertTo-Json -Depth 4 | Set-Content -Path $tmpParams -Encoding UTF8

  $outputs = az deployment group create `
    --resource-group $ResourceGroup `
    --template-file $templateFile `
    --parameters "@$tmpParams" `
    --query "properties.outputs" `
    -o json | ConvertFrom-Json
} finally {
  Remove-Item -Path $tmpParams -Force -ErrorAction SilentlyContinue
}

if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

[PSCustomObject]@{
  clientUrl           = $outputs.clientUrl.value
  backendFqdn         = $outputs.backendFqdn.value
  oidcClientId        = $outputs.oidcClientId.value
  oidcPrincipalId     = $outputs.oidcPrincipalId.value
  environmentName     = $outputs.environmentName.value
} | ConvertTo-Json
