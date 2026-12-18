#requires -Version 7.3
$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    docker compose version
    if ($LASTEXITCODE) { throw 'Cần Docker Compose v2.' }
    & ./scripts/bootstrap.ps1
    docker compose --env-file .env -f infrastructure/compose/docker-compose.yml up --build --wait --wait-timeout 600 -d
    if ($LASTEXITCODE) { throw 'Không khởi động được Docker Compose.' }
    & ./scripts/demo2026/load.ps1 -IfEmpty
    Write-Host 'Mở http://localhost:3000 và đăng nhập bằng manager@antam.local để xem thống kê.'
} finally { Pop-Location }
