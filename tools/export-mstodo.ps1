<#
  Sichert alle Listen und Aufgaben aus Microsoft To Do als JSON-Datei.

  Ablauf:
    1. Das Skript zeigt einen Code und die Adresse https://microsoft.com/devicelogin
    2. Du meldest dich dort selbst mit deinem Microsoft-Konto an und gibst den Code ein
    3. Das Skript liest (nur lesend!) alle Listen, Aufgaben, Schritte und Notizen
    4. Ergebnis: export\mstodo-export-<Datum>.json im Projektordner

  Aufruf:
    powershell -ExecutionPolicy Bypass -File .\tools\export-mstodo.ps1
#>
param(
    # Öffentliche Client-ID von "Microsoft Graph PowerShell" (keine eigene App-Registrierung nötig).
    [string]$ClientId = '14d82eec-204b-4c2f-b7e8-296a70dab67e',
    [string]$Tenant   = 'consumers',
    [string]$OutDir   = (Join-Path $PSScriptRoot '..\export')
)

$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$scope = 'Tasks.Read offline_access'
$authBase = "https://login.microsoftonline.com/$Tenant/oauth2/v2.0"

# --- 1. Anmeldung per Gerätecode ---------------------------------------------
$dc = Invoke-RestMethod -Method Post -Uri "$authBase/devicecode" -Body @{ client_id = $ClientId; scope = $scope }
Write-Host ''
Write-Host '==================================================================' -ForegroundColor Cyan
Write-Host " Bitte im Browser öffnen:  $($dc.verification_uri)" -ForegroundColor Cyan
Write-Host " und diesen Code eingeben: $($dc.user_code)" -ForegroundColor Yellow
Write-Host '==================================================================' -ForegroundColor Cyan
Write-Host ''

$token = $null
$deadline = (Get-Date).AddSeconds([int]$dc.expires_in)
while (-not $token -and (Get-Date) -lt $deadline) {
    Start-Sleep -Seconds ([int]$dc.interval)
    try {
        $token = Invoke-RestMethod -Method Post -Uri "$authBase/token" -Body @{
            grant_type  = 'urn:ietf:params:oauth:grant-type:device_code'
            client_id   = $ClientId
            device_code = $dc.device_code
        }
    } catch {
        $err = $null
        try { $err = ($_.ErrorDetails.Message | ConvertFrom-Json).error } catch {}
        if ($err -eq 'authorization_pending' -or $err -eq 'slow_down') { continue }
        throw "Anmeldung fehlgeschlagen: $($_.ErrorDetails.Message)"
    }
}
if (-not $token) { throw 'Zeit für die Anmeldung abgelaufen. Bitte Skript erneut starten.' }
Write-Host 'Angemeldet. Lese Daten ...' -ForegroundColor Green
$headers = @{ Authorization = "Bearer $($token.access_token)" }

# --- 2. Hilfsfunktion: alle Seiten einer Graph-Abfrage holen ----------------
function Get-GraphAll([string]$Url) {
    $items = @()
    while ($Url) {
        $r = Invoke-RestMethod -Headers $headers -Uri $Url
        $items += $r.value
        $Url = $r.'@odata.nextLink'
    }
    return ,$items
}

# --- 3. Listen und Aufgaben lesen ---------------------------------------------
$g = 'https://graph.microsoft.com/v1.0/me/todo'
$lists = Get-GraphAll "$g/lists"
$result = @()
$taskTotal = 0
$script:stepTotal = 0
foreach ($l in $lists) {
    $tasks = Get-GraphAll "$g/lists/$($l.id)/tasks?`$expand=checklistItems,linkedResources&`$top=100"
    $taskTotal += $tasks.Count
    # $expand liefert bei privaten Konten keine Schritte -> pro Aufgabe einzeln abfragen
    foreach ($t in $tasks) {
        if (-not ($t.PSObject.Properties.Name -contains 'checklistItems')) {
            $steps = Get-GraphAll "$g/lists/$($l.id)/tasks/$($t.id)/checklistItems"
            $t | Add-Member -NotePropertyName checklistItems -NotePropertyValue $steps -Force
            $script:stepTotal += $steps.Count
        } else { $script:stepTotal += @($t.checklistItems).Count }
    }
    Write-Host ("  {0,-35} {1,4} Aufgaben" -f $l.displayName, $tasks.Count)
    $result += [pscustomobject]@{
        id                = $l.id
        displayName       = $l.displayName
        wellknownListName = $l.wellknownListName
        isOwner           = $l.isOwner
        isShared          = $l.isShared
        tasks             = $tasks
    }
}

# --- 4. Speichern -------------------------------------------------------------
New-Item -ItemType Directory -Force $OutDir | Out-Null
$file = Join-Path (Resolve-Path $OutDir) ("mstodo-export-{0}.json" -f (Get-Date -Format 'yyyy-MM-dd_HHmm'))
$json = [pscustomobject]@{
    exportedAt = (Get-Date).ToString('o')
    source     = 'Microsoft To Do (Graph API v1.0)'
    lists      = $result
} | ConvertTo-Json -Depth 30
[IO.File]::WriteAllText($file, $json, (New-Object Text.UTF8Encoding($false)))

Write-Host ''
Write-Host "Fertig: $($lists.Count) Listen, $taskTotal Aufgaben, $($script:stepTotal) Schritte" -ForegroundColor Green
Write-Host "Gespeichert in: $file" -ForegroundColor Green
