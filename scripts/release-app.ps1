# Baut eine neue App-Version und veröffentlicht sie als GitHub Release.
# Die installierte App findet das Release über „Nach Updates suchen“ und installiert es.
#
# Aufruf (im Projektordner):
#   powershell -ExecutionPolicy Bypass -File .\scripts\release-app.ps1 -Version 1.0.1 -Notes "Was ist neu"
#
# Ablauf: Version in mobile/app.json setzen → APK in der Expo-Cloud bauen (EAS) →
#         APK herunterladen → GitHub Release v<Version> mit angehängter APK anlegen.
param(
  [Parameter(Mandatory = $true)][string]$Version,
  [string]$Notes = "Neue Version von Release Radar."
)
# „Continue“: Externe Programme (npx, gh, git) schreiben Fortschritt auf stderr – das ist kein Fehler.
# Ob ein Schritt geklappt hat, prüfen wir jeweils über $LASTEXITCODE.
$ErrorActionPreference = 'Continue'
$root = Split-Path $PSScriptRoot -Parent
$mobile = Join-Path $root 'mobile'
$appJson = Join-Path $mobile 'app.json'

if ($Version -notmatch '^\d+\.\d+\.\d+$') { throw "Version muss wie 1.0.1 aussehen." }

$gh = (Get-Command gh -ErrorAction SilentlyContinue).Source
if (-not $gh) {
  $gh = Get-ChildItem "$env:LOCALAPPDATA\Microsoft\WinGet\Packages" -Recurse -Filter gh.exe -ErrorAction SilentlyContinue |
    Select-Object -First 1 -ExpandProperty FullName
}
if (-not $gh) { throw "GitHub CLI (gh) nicht gefunden." }

$tag = "v$Version"
& $gh release view $tag --repo westwarddev/ai-release-radar 2>&1 | Out-Null
if ($LASTEXITCODE -eq 0) { throw "Release $tag gibt es schon – bitte eine höhere Version wählen." }

# 1. Version in app.json setzen (ohne BOM speichern)
$text = [IO.File]::ReadAllText($appJson)
$text = [regex]::Replace($text, '"version":\s*"[^"]+"', "`"version`": `"$Version`"", 1)
[IO.File]::WriteAllText($appJson, $text, (New-Object System.Text.UTF8Encoding $false))
Write-Host "Version $Version eingetragen." -ForegroundColor Green

# 2. APK in der Expo-Cloud bauen und auf das Ergebnis warten
Push-Location $mobile
try {
  Write-Host "APK wird in der Expo-Cloud gebaut (dauert meist 10–20 Minuten) …" -ForegroundColor Cyan
  $json = npx.cmd --yes eas-cli@28.3.0 build --platform android --profile preview --non-interactive --wait --json
  if ($LASTEXITCODE -ne 0) { throw "EAS-Build fehlgeschlagen." }
} finally { Pop-Location }
$build = ($json | Out-String | ConvertFrom-Json) | Select-Object -First 1
$apkUrl = $build.artifacts.buildUrl
if (-not $apkUrl) { $apkUrl = $build.artifacts.applicationArchiveUrl }
if (-not $apkUrl) { throw "Keine APK-Adresse im Build-Ergebnis gefunden." }

# 3. APK herunterladen
$dist = Join-Path $root 'dist'
New-Item -ItemType Directory -Force $dist | Out-Null
$apk = Join-Path $dist "release-radar-$Version.apk"
Invoke-WebRequest -Uri $apkUrl -OutFile $apk -UseBasicParsing -ErrorAction Stop
Write-Host ("APK geladen: {0:N1} MB" -f ((Get-Item $apk).Length / 1MB)) -ForegroundColor Green

# 4. Versionsänderung committen und GitHub Release mit APK veröffentlichen
git -C $root add mobile/app.json
git -C $root commit -m "Release $tag" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" | Out-Null
git -C $root push | Out-Null
& $gh release create $tag $apk --repo westwarddev/ai-release-radar --title "Release Radar $Version" --notes $Notes
if ($LASTEXITCODE -ne 0) { throw "GitHub Release konnte nicht angelegt werden." }
Write-Host "Fertig: Release $tag ist veröffentlicht. Die App findet es unter Einstellungen → App → Prüfen." -ForegroundColor Green
