param([switch]$Clean, [switch]$NoBuild, [switch]$Reset)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$web = Join-Path $root 'frontend/web'
$composeFile = Join-Path $root 'infrastructure/compose/docker-compose.yml'
$envFile = Join-Path $root '.env'
if (-not (Test-Path -LiteralPath $envFile)) { throw 'Run scripts/bootstrap.ps1 first to create the local stack configuration.' }

$portValues = @{
    COMPOSE_PROJECT_NAME = 'phongkham-e2e'
    POSTGRES_HOST_PORT = '55433'
    RABBITMQ_HOST_PORT = '5674'
    RABBITMQ_MANAGEMENT_HOST_PORT = '15674'
    REDIS_HOST_PORT = '6381'
    MINIO_HOST_PORT = '19000'
    MINIO_CONSOLE_HOST_PORT = '19001'
    MAILPIT_SMTP_HOST_PORT = '11025'
    MAILPIT_UI_HOST_PORT = '18025'
    GATEWAY_HOST_PORT = '18081'
    WEB_HOST_PORT = '3001'
}
$previousValues = @{}
foreach ($name in $portValues.Keys) {
    $previousValues[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
    [Environment]::SetEnvironmentVariable($name, $portValues[$name], 'Process')
}
$previousBaseUrl = [Environment]::GetEnvironmentVariable('PLAYWRIGHT_BASE_URL', 'Process')
$previousBrowserChannel = [Environment]::GetEnvironmentVariable('PLAYWRIGHT_CHROMIUM_CHANNEL', 'Process')
if ([string]::IsNullOrWhiteSpace($previousBrowserChannel)) {
    $chromeInstalled = (Get-Command chrome.exe -ErrorAction SilentlyContinue) -or @(
        (Join-Path $env:ProgramFiles 'Google/Chrome/Application/chrome.exe'),
        (Join-Path ${env:ProgramFiles(x86)} 'Google/Chrome/Application/chrome.exe')
    ).Where({ Test-Path -LiteralPath $_ }).Count -gt 0
    $edgeInstalled = (Get-Command msedge.exe -ErrorAction SilentlyContinue) -or @(
        (Join-Path $env:ProgramFiles 'Microsoft/Edge/Application/msedge.exe'),
        (Join-Path ${env:ProgramFiles(x86)} 'Microsoft/Edge/Application/msedge.exe')
    ).Where({ Test-Path -LiteralPath $_ }).Count -gt 0
    if ($chromeInstalled) {
        $env:PLAYWRIGHT_CHROMIUM_CHANNEL = 'chrome'
    } elseif ($edgeInstalled) {
        $env:PLAYWRIGHT_CHROMIUM_CHANNEL = 'msedge'
    } else {
        throw 'Playwright needs Chromium, Chrome, or Edge. Install a browser or set PLAYWRIGHT_CHROMIUM_CHANNEL.'
    }
}

$composeArgs = @('-f', $composeFile, '--env-file', $envFile)
$testExitCode = 1
try {
    Push-Location $root
    try {
        if ($Reset) {
            & docker compose @composeArgs down --volumes --remove-orphans
            if ($LASTEXITCODE -ne 0) { throw "Could not reset the isolated E2E stack (exit $LASTEXITCODE)." }
        }
        if ($NoBuild) {
            & docker compose @composeArgs up -d --wait
        } else {
            & docker compose @composeArgs up -d --build --wait
        }
        if ($LASTEXITCODE -ne 0) { throw "E2E stack failed to start (exit $LASTEXITCODE)." }
    } finally { Pop-Location }

    $env:PLAYWRIGHT_BASE_URL = 'http://127.0.0.1:3001'
    Push-Location $web
    try {
        & node 'node_modules/@playwright/test/cli.js' test --workers=1
        $testExitCode = $LASTEXITCODE
    } finally { Pop-Location }

    if ($testExitCode -ne 0) { throw "Playwright E2E failed (exit $testExitCode). The isolated stack is left running for inspection." }
    if ($Clean) {
        Push-Location $root
        try {
            & docker compose @composeArgs down --volumes
            if ($LASTEXITCODE -ne 0) { throw "Could not clean the isolated E2E stack (exit $LASTEXITCODE)." }
        } finally { Pop-Location }
    }
} finally {
    [Environment]::SetEnvironmentVariable('PLAYWRIGHT_BASE_URL', $previousBaseUrl, 'Process')
    [Environment]::SetEnvironmentVariable('PLAYWRIGHT_CHROMIUM_CHANNEL', $previousBrowserChannel, 'Process')
    foreach ($name in $portValues.Keys) { [Environment]::SetEnvironmentVariable($name, $previousValues[$name], 'Process') }
}
