# Vista previa local: base appgestion_preview, Stripe en modo test y webhook de Stripe CLI.
# Los secretos se leen de .env.local y no se imprimen.
# Uso, desde AppGestion:
#   powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\start-preview.ps1

$ErrorActionPreference = 'Stop'
$appRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$envFile = Join-Path $appRoot '.env.local'
$apiPort = 8081
$frontendPort = 4200
$databaseName = 'appgestion_preview'
$databasePort = 5432
$webhookEvents = @(
    'checkout.session.completed',
    'customer.subscription.created',
    'customer.subscription.updated',
    'customer.subscription.deleted',
    'invoice.paid',
    'invoice.payment_failed',
    'invoice.payment_action_required'
) -join ','

function Test-TcpPort([int]$Port) {
    $client = [System.Net.Sockets.TcpClient]::new()
    try {
        $result = $client.BeginConnect('127.0.0.1', $Port, $null, $null)
        if (-not $result.AsyncWaitHandle.WaitOne(700)) { return $false }
        $client.EndConnect($result)
        return $true
    } catch {
        return $false
    } finally {
        $client.Dispose()
    }
}

function Import-DotEnv([string]$Path) {
    foreach ($raw in Get-Content -LiteralPath $Path) {
        $line = $raw.Trim()
        if ($line.Length -eq 0 -or $line.StartsWith('#')) { continue }
        $eq = $line.IndexOf('=')
        if ($eq -lt 1) { continue }
        $name = $line.Substring(0, $eq).Trim()
        $value = $line.Substring($eq + 1).Trim()
        if ($value.Length -ge 2) {
            $quote = $value.Substring(0, 1)
            if (($quote -eq '"' -or $quote -eq "'") -and $value.EndsWith($quote)) {
                $value = $value.Substring(1, $value.Length - 2)
            }
        }
        [Environment]::SetEnvironmentVariable($name, $value, 'Process')
    }
}

function Assert-Filled([string]$Name) {
    $value = [Environment]::GetEnvironmentVariable($Name, 'Process')
    if ([string]::IsNullOrWhiteSpace($value)) {
        throw "Falta $Name en .env.local. Rellenalo en el editor, no en el chat."
    }
}

if (-not (Test-Path -LiteralPath $envFile)) {
    throw "No existe $envFile. Crealo junto a start-preview.ps1 y rellena DB_PASSWORD y las claves sk_test_."
}
Import-DotEnv $envFile
Assert-Filled 'DB_PASSWORD'
Assert-Filled 'STRIPE_SECRET_KEY'
Assert-Filled 'STRIPE_PRICE_MONTHLY'
Assert-Filled 'STRIPE_PRICE_YEARLY'

$stripeKey = [Environment]::GetEnvironmentVariable('STRIPE_SECRET_KEY', 'Process')
if ($stripeKey.StartsWith('sk_live_')) {
    throw 'STRIPE_SECRET_KEY es de produccion (sk_live_). Esta vista previa solo acepta sk_test_.'
}
if (-not $stripeKey.StartsWith('sk_test_') -or $stripeKey -match 'xxx|placeholder|changeme') {
    throw 'STRIPE_SECRET_KEY debe ser una clave de prueba sk_test_ real, no un ejemplo.'
}
foreach ($priceName in @('STRIPE_PRICE_MONTHLY', 'STRIPE_PRICE_YEARLY')) {
    $price = [Environment]::GetEnvironmentVariable($priceName, 'Process')
    if (-not $price.StartsWith('price_') -or $price -match 'xxx|placeholder|changeme') {
        throw "$priceName debe ser un price_ de prueba de Stripe, no un ejemplo."
    }
}

if (-not (Test-TcpPort $databasePort)) {
    throw "PostgreSQL no escucha en localhost:$databasePort."
}
if (Test-TcpPort $apiPort) {
    throw "El puerto $apiPort ya esta en uso. Deten la API anterior antes de arrancar la vista previa."
}
if (Test-TcpPort $frontendPort) {
    throw "El puerto $frontendPort ya esta en uso. Deten el frontend anterior antes de arrancar la vista previa."
}

$psql = Get-ChildItem 'C:\Program Files\PostgreSQL\*\bin\psql.exe' -ErrorAction SilentlyContinue |
    Sort-Object FullName -Descending |
    Select-Object -First 1 -ExpandProperty FullName
if (-not $psql) {
    throw 'No se encontro psql.exe en PostgreSQL.'
}

$dbUser = [Environment]::GetEnvironmentVariable('DB_USERNAME', 'Process')
if ([string]::IsNullOrWhiteSpace($dbUser)) { $dbUser = 'postgres' }
$env:PGPASSWORD = [Environment]::GetEnvironmentVariable('DB_PASSWORD', 'Process')
$exists = & $psql -h 127.0.0.1 -p $databasePort -U $dbUser -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname = '$databaseName'"
if ($LASTEXITCODE -ne 0) {
    throw 'PostgreSQL rechazo DB_USERNAME o DB_PASSWORD de .env.local. Corrigelo en el archivo.'
}
if ($exists.Trim() -ne '1') {
    & $psql -h 127.0.0.1 -p $databasePort -U $dbUser -d postgres -c "CREATE DATABASE $databaseName" | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw "No se pudo crear la base $databaseName."
    }
    Write-Host "Base $databaseName creada."
} else {
    Write-Host "Base $databaseName ya existe. No se toca la base appgestion."
}

$stripeCmd = Get-Command stripe -ErrorAction SilentlyContinue
if (-not $stripeCmd) {
    throw 'Falta Stripe CLI. Instala con: winget install Stripe.StripeCli. Luego, en otra ventana: stripe login'
}

$logDir = Join-Path $appRoot 'api\target'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$stripeOut = Join-Path $logDir 'stripe-listen.out.log'
$stripeErr = Join-Path $logDir 'stripe-listen.err.log'
Remove-Item $stripeOut, $stripeErr -ErrorAction SilentlyContinue
$stripeArgs = "listen --forward-to http://127.0.0.1:$apiPort/webhook/stripe --events $webhookEvents"
$stripeProcess = Start-Process -FilePath $stripeCmd.Source `
    -ArgumentList $stripeArgs `
    -WindowStyle Hidden `
    -RedirectStandardOutput $stripeOut `
    -RedirectStandardError $stripeErr `
    -PassThru

$webhookSecret = $null
$deadline = (Get-Date).AddSeconds(40)
while ((Get-Date) -lt $deadline -and -not $webhookSecret) {
    foreach ($logPath in @($stripeOut, $stripeErr)) {
        if (-not (Test-Path $logPath)) { continue }
        $text = Get-Content -Path $logPath -Raw -ErrorAction SilentlyContinue
        if ($text -match 'whsec_[A-Za-z0-9]+') {
            $webhookSecret = $Matches[0]
            break
        }
    }
    if (-not $webhookSecret) {
        if (-not (Get-Process -Id $stripeProcess.Id -ErrorAction SilentlyContinue)) { break }
        Start-Sleep -Milliseconds 400
    }
}
if (-not $webhookSecret) {
    if ($stripeProcess.Id) { Stop-Process -Id $stripeProcess.Id -Force -ErrorAction SilentlyContinue }
    throw 'Stripe CLI no entrego el secreto del webhook. Ejecuta stripe login y vuelve a lanzar este script. No pegues el secreto en el chat.'
}

$env:SPRING_PROFILES_ACTIVE = 'local'
$env:SPRING_DATASOURCE_URL = "jdbc:postgresql://127.0.0.1:$databasePort/$databaseName"
$env:DB_USERNAME = $dbUser
$env:PGUSER = $dbUser
$env:PGPASSWORD = [Environment]::GetEnvironmentVariable('DB_PASSWORD', 'Process')
$env:PORT = "$apiPort"
$env:FRONTEND_URL = 'http://localhost:4200'
$env:APP_SUBSCRIPTION_SKIP_CHECK = 'false'
$env:APP_DEV_LOG_EMAIL_LINKS = 'true'
$env:APP_AI_GEMINI_ENABLED = 'false'
$env:STRIPE_SUCCESS_URL = 'http://localhost:4200/subscription/success'
$env:STRIPE_CANCEL_URL = 'http://localhost:4200/subscription/cancel'
$env:STRIPE_SUBSCRIPTION_CANCEL_URL = 'http://localhost:4200/cuenta/suscripcion'
$env:STRIPE_PORTAL_RETURN_URL = 'http://localhost:4200/cuenta/suscripcion'
$env:STRIPE_WEBHOOK_SECRET = $webhookSecret
Remove-Item Env:GEMINI_API_KEY -ErrorAction SilentlyContinue

$apiOut = Join-Path $logDir 'preview-api.out.log'
$apiErr = Join-Path $logDir 'preview-api.err.log'
$apiProcess = Start-Process -FilePath $env:ComSpec `
    -ArgumentList @('/d', '/s', '/c', 'call mvnw.cmd -pl api spring-boot:run') `
    -WorkingDirectory $appRoot `
    -WindowStyle Hidden `
    -RedirectStandardOutput $apiOut `
    -RedirectStandardError $apiErr `
    -PassThru

$apiDeadline = (Get-Date).AddSeconds(180)
$apiUp = $false
while ((Get-Date) -lt $apiDeadline) {
    if (Test-TcpPort $apiPort) { $apiUp = $true; break }
    if (-not (Get-Process -Id $apiProcess.Id -ErrorAction SilentlyContinue)) { break }
    Start-Sleep -Milliseconds 500
}
if (-not $apiUp) {
    throw "La API no arranco en el puerto $apiPort. Revisa api\target\preview-api.err.log"
}

Remove-Item Env:DB_PASSWORD, Env:PGPASSWORD, Env:STRIPE_SECRET_KEY, Env:STRIPE_WEBHOOK_SECRET -ErrorAction SilentlyContinue
$webhookSecret = $null

$npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
if (-not $npm) { throw 'No se encontro npm.cmd.' }
$frontDir = Join-Path $appRoot 'frontend'
$frontOut = Join-Path $appRoot 'frontend\target'
New-Item -ItemType Directory -Force -Path $frontOut | Out-Null
$frontProcess = Start-Process -FilePath $env:ComSpec `
    -ArgumentList @('/d', '/s', '/c', "call `"$($npm.Source)`" start") `
    -WorkingDirectory $frontDir `
    -WindowStyle Hidden `
    -RedirectStandardOutput (Join-Path $frontOut 'preview-frontend.out.log') `
    -RedirectStandardError (Join-Path $frontOut 'preview-frontend.err.log') `
    -PassThru

$frontDeadline = (Get-Date).AddSeconds(180)
$frontUp = $false
while ((Get-Date) -lt $frontDeadline) {
    if (Test-TcpPort $frontendPort) { $frontUp = $true; break }
    if (-not (Get-Process -Id $frontProcess.Id -ErrorAction SilentlyContinue)) { break }
    Start-Sleep -Milliseconds 500
}
if (-not $frontUp) {
    throw "El frontend no arranco en el puerto $frontendPort. Revisa frontend\target\preview-frontend.err.log"
}

Write-Host ''
Write-Host 'Vista previa lista. Stripe queda en modo test y el webhook solo vive en el proceso de la API.'
Write-Host 'Frontend: http://localhost:4200'
Write-Host 'API:      http://127.0.0.1:8081'
Write-Host "Base:     $databaseName"
Write-Host 'Webhook:  http://127.0.0.1:8081/webhook/stripe'
Write-Host 'Logs:     api\target\preview-api.*.log, api\target\stripe-listen.*.log, frontend\target\preview-frontend.*.log'
