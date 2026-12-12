# Meldet das Expo-Werkzeug (EAS) einmalig bei deinem Expo-Konto an – über den Browser.
Set-Location (Join-Path (Split-Path $PSScriptRoot -Parent) 'mobile')
npx.cmd --yes eas-cli@28.3.0 login
npx.cmd --yes eas-cli@28.3.0 whoami
