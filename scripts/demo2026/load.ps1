#requires -Version 7.3
param([switch]$IfEmpty)
$ErrorActionPreference = 'Stop'
$OutputEncoding = [Text.UTF8Encoding]::new($false)
Push-Location (Join-Path $PSScriptRoot '../..')
try {
    function Invoke-DemoSql([string]$database, [string]$sql) {
        $sql | docker compose --env-file .env -f infrastructure/compose/docker-compose.yml exec -T postgres sh -c 'exec psql -XAt -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$1"' sh $database
        if ($LASTEXITCODE -ne 0) { throw "Import failed in $database" }
    }
    if ($IfEmpty) {
        $ready = Invoke-DemoSql scheduling_db "select count(*) from doctors where license_number='VN-DEMO-0001';"
        if ($ready -ne '1') { throw 'Chưa có dữ liệu nền của bác sĩ demo.' }
        $busy = Invoke-DemoSql scheduling_db 'select exists(select from appointments) or (select count(*) from doctors)<>1 or (select count(*) from chairs)<>2 or (select count(*) from services)<>3;'
        $patientsExist = Invoke-DemoSql patient_db "select exists(select from patients where patient_code <> 'BN-DEMO-0001' and patient_code not like 'BN-DEMO26-%');"
        if ($busy -ne 'f' -or $patientsExist -ne 'f') {
            Write-Host 'Đã có dữ liệu. Giữ nguyên, bỏ qua nạp mẫu.'
            return
        }
    }
    $guard = @'
do $$ begin
 if exists(select from appointments) or (select count(*) from doctors)<>1
 or (select count(*) from chairs)<>2 or (select count(*) from services)<>3 then
  raise exception 'Use a clean local demo only';
 end if;
end $$;
'@
    Invoke-DemoSql scheduling_db $guard
    $rows = Get-Content "$PSScriptRoot/visits.sql" -Raw
    $patients = Get-Content "$PSScriptRoot/patients.sql" -Raw
    $catalog = Get-Content "$PSScriptRoot/catalog.sql" -Raw
    $schedule = Get-Content "$PSScriptRoot/scheduling.sql" -Raw
    Invoke-DemoSql patient_db "begin; $rows $patients commit;"
    Invoke-DemoSql scheduling_db "begin; lock table appointments in share row exclusive mode; $guard $catalog $rows $schedule commit;"
    Write-Host 'Đã nạp bộ mẫu 2026 với 6.280 lịch hẹn.'
} finally { Pop-Location }
