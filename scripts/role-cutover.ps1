param(
    [Parameter(Mandatory = $true)]
    [string]$MappingPath,

    [string]$BaseUrl = "http://localhost:8080",

    [string]$AdminToken = $env:CLINIC_ADMIN_TOKEN,

    [switch]$Apply
)

$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest

if ([string]::IsNullOrWhiteSpace($AdminToken)) {
    throw "Set CLINIC_ADMIN_TOKEN or pass -AdminToken. The token is never printed."
}
if (-not (Test-Path -LiteralPath $MappingPath -PathType Leaf)) {
    throw "Mapping file not found: $MappingPath"
}

$base = $BaseUrl.TrimEnd('/')
$headers = @{ Authorization = "Bearer $AdminToken" }
$staffRoleNames = @("SUPER_ADMIN", "CLINIC_MANAGER", "DOCTOR", "RECEPTIONIST", "ASSISTANT")
$allRoleNames = @($staffRoleNames + "PATIENT")

function Invoke-ClinicApi {
    param(
        [Parameter(Mandatory = $true)][ValidateSet("GET", "PUT")][string]$Method,
        [Parameter(Mandatory = $true)][string]$Path,
        [object]$Body
    )

    $request = @{
        Method      = $Method
        Uri         = "$base$Path"
        Headers     = $headers
        ErrorAction = "Stop"
    }
    if ($PSBoundParameters.ContainsKey("Body")) {
        $request.ContentType = "application/json"
        $request.Body = ConvertTo-Json -InputObject $Body -Depth 8 -Compress
    }
    Invoke-RestMethod @request
}

function Get-SortedRoleSet {
    param([object[]]$Roles)
    @($Roles | ForEach-Object { ([string]$_).Trim().ToUpperInvariant() } | Sort-Object -Unique)
}

function Test-RoleSetEqual {
    param([object[]]$Left, [object[]]$Right)
    $leftKey = [string]::Join(",", (Get-SortedRoleSet $Left))
    $rightKey = [string]::Join(",", (Get-SortedRoleSet $Right))
    return $leftKey -ceq $rightKey
}

function Assert-NonEmptyGuid {
    param([string]$Value, [string]$Field, [int]$RowNumber)
    $parsed = [guid]::Empty
    if (-not [guid]::TryParse($Value, [ref]$parsed) -or $parsed -eq [guid]::Empty) {
        throw "Mapping row $RowNumber has an invalid $Field."
    }
    $parsed.ToString()
}

$rows = @(Import-Csv -LiteralPath $MappingPath)
if ($rows.Count -eq 0) {
    throw "Mapping file is empty."
}
$requiredColumns = @("PatientId", "StaffAccountId", "PatientAccountId", "ExpectedStaffRoles")
$actualColumns = @($rows[0].PSObject.Properties.Name)
foreach ($column in $requiredColumns) {
    if ($actualColumns -notcontains $column) {
        throw "Mapping file must contain columns: $($requiredColumns -join ', ')."
    }
}

$seenPatientIds = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
$seenStaffIds = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
$seenPatientAccountIds = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::OrdinalIgnoreCase)
$preflight = [System.Collections.Generic.List[object]]::new()
$rowNumber = 1

foreach ($row in $rows) {
    $rowNumber++
    $patientId = Assert-NonEmptyGuid ([string]$row.PatientId) "PatientId" $rowNumber
    $staffAccountId = Assert-NonEmptyGuid ([string]$row.StaffAccountId) "StaffAccountId" $rowNumber
    $patientAccountId = Assert-NonEmptyGuid ([string]$row.PatientAccountId) "PatientAccountId" $rowNumber
    if ($staffAccountId -eq $patientAccountId) {
        throw "Mapping row $rowNumber must use a separate staff and patient account."
    }
    if (-not $seenPatientIds.Add($patientId) -or -not $seenStaffIds.Add($staffAccountId) -or -not $seenPatientAccountIds.Add($patientAccountId)) {
        throw "Mapping row $rowNumber repeats a patient or account ID. Each account can appear only once in a cutover file."
    }

    $staffRoles = @(([string]$row.ExpectedStaffRoles -split ";") | ForEach-Object { $_.Trim().ToUpperInvariant() } | Where-Object { $_ })
    $uniqueStaffRoles = @($staffRoles | Sort-Object -Unique)
    $invalidStaffRoles = @($staffRoles | Where-Object { $staffRoleNames -notcontains $_ })
    if ($staffRoles.Count -eq 0 -or $staffRoles.Count -ne $uniqueStaffRoles.Count -or $invalidStaffRoles.Count -gt 0) {
        throw "Mapping row $rowNumber must list a unique, non-empty set of staff roles separated by semicolons."
    }

    $source = Invoke-ClinicApi -Method GET -Path "/api/v1/admin/users/$staffAccountId"
    $target = Invoke-ClinicApi -Method GET -Path "/api/v1/admin/users/$patientAccountId"
    $link = Invoke-ClinicApi -Method GET -Path "/api/v1/patients/$patientId/account-link"
    $sourceRoles = Get-SortedRoleSet @($source.roles)
    $targetRoles = Get-SortedRoleSet @($target.roles)
    $mixedRoles = @($staffRoles + "PATIENT")

    if ($source.status -ne "ACTIVE" -or $target.status -ne "ACTIVE") {
        throw "Mapping row $rowNumber contains a non-active account. Resolve account status before cutover."
    }
    if (-not (Test-RoleSetEqual $targetRoles @("PATIENT"))) {
        throw "Mapping row $rowNumber target account must have exactly the PATIENT role."
    }
    if (-not (Test-RoleSetEqual $sourceRoles $mixedRoles) -and -not (Test-RoleSetEqual $sourceRoles $staffRoles)) {
        throw "Mapping row $rowNumber source account roles differ from ExpectedStaffRoles plus optional PATIENT. Review the mapping."
    }
    if ($link.userId -ne $staffAccountId -and $link.userId -ne $patientAccountId) {
        throw "Mapping row $rowNumber patient link is neither the listed old nor new account. Refusing to overwrite it."
    }

    $preflight.Add([pscustomobject]@{
        PatientId       = $patientId
        StaffAccountId  = $staffAccountId
        PatientAccountId = $patientAccountId
        StaffRoles      = $staffRoles
        SourceRoles     = $sourceRoles
        LinkUserId      = [string]$link.userId
    })
}

Write-Host "Read-only preflight passed for $($preflight.Count) mapping row(s)."
foreach ($entry in $preflight) {
    $roleAction = if ($entry.SourceRoles -contains "PATIENT") { "remove PATIENT role" } else { "roles already repaired" }
    $linkAction = if ($entry.LinkUserId -eq $entry.StaffAccountId) { "transfer patient link" } else { "patient link already transferred" }
    Write-Host "Patient $($entry.PatientId): $roleAction; $linkAction."
}

if (-not $Apply) {
    Write-Host "Dry run only. Review the mapping and rerun with -Apply to execute the two audited, compare-and-set operations."
    return
}

$confirmation = Read-Host "Type APPLY to proceed with the reviewed account cutover"
if ($confirmation -cne "APPLY") {
    Write-Host "No changes made."
    return
}

foreach ($entry in $preflight) {
    if ($entry.SourceRoles -contains "PATIENT") {
        $body = @{
            expectedRoles = @($entry.SourceRoles)
            staffRoles    = @($entry.StaffRoles)
        }
        Invoke-ClinicApi -Method PUT -Path "/api/v1/admin/users/$($entry.StaffAccountId)/patient-role-remediation" -Body $body | Out-Null
    }
    if ($entry.LinkUserId -eq $entry.StaffAccountId) {
        $body = @{
            expectedUserId = $entry.StaffAccountId
            newUserId      = $entry.PatientAccountId
        }
        Invoke-ClinicApi -Method PUT -Path "/api/v1/patients/$($entry.PatientId)/account-link" -Body $body | Out-Null
    }

    $verifiedSource = Invoke-ClinicApi -Method GET -Path "/api/v1/admin/users/$($entry.StaffAccountId)"
    $verifiedLink = Invoke-ClinicApi -Method GET -Path "/api/v1/patients/$($entry.PatientId)/account-link"
    if (-not (Test-RoleSetEqual @($verifiedSource.roles) $entry.StaffRoles) -or $verifiedLink.userId -ne $entry.PatientAccountId) {
        throw "Post-cutover verification failed for patient $($entry.PatientId). Keep the audit trail and rerun preflight before retrying."
    }
    Write-Host "Verified patient $($entry.PatientId)."
}

Write-Host "All mapping rows were applied and verified. Revoke/re-authenticate affected users and validate staff and patient access independently."
