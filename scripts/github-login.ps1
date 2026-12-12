# Meldet das GitHub-Werkzeug (gh) einmalig bei deinem GitHub-Konto an.
$gh = (Get-Command gh -ErrorAction SilentlyContinue).Source
if (-not $gh) {
  $gh = Get-ChildItem "$env:LOCALAPPDATA\Microsoft\WinGet\Packages" -Recurse -Filter gh.exe -ErrorAction SilentlyContinue |
    Select-Object -First 1 -ExpandProperty FullName
}
if (-not $gh) { Write-Host "GitHub CLI nicht gefunden." -ForegroundColor Red; exit 1 }

& $gh auth login --hostname github.com --git-protocol https --web
& $gh auth setup-git
& $gh auth status
