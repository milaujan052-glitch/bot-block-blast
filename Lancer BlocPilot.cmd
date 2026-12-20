@echo off
setlocal
cd /d "%~dp0"
set "BP_ROOT=%~dp0"
set "BP_RUNTIME=%LOCALAPPDATA%\BlocPilot\runtime-42.11.18-x64"
if exist "%BP_RUNTIME%\electron.exe" goto launch
echo Premier lancement de BlocPilot - preparation du moteur Windows...
powershell.exe -NoProfile -NonInteractive -Command ^
  "$ErrorActionPreference='Stop';" ^
  "$work=Join-Path $env:TEMP ([guid]::NewGuid().ToString());" ^
  "$null=New-Item -ItemType Directory -Path $work;" ^
  "try {" ^
  "$archive=Join-Path $work 'electron.zip';" ^
  "$url='https://github.com/electron/electron/releases/download/v42.11.18/electron-v42.11.18-win32-x64.zip';" ^
  "$ProgressPreference='SilentlyContinue';" ^
  "Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $archive;" ^
  "if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne '95db2e9cdbe61d292f28ba42e863518b605115a79e6aebb3c21d5a99b28f35ba') {throw 'Archive Electron invalide'};" ^
  "$runtime=Join-Path $work 'runtime';" ^
  "Expand-Archive -LiteralPath $archive -DestinationPath $runtime;" ^
  "$null=New-Item -ItemType Directory -Force -Path (Split-Path $env:BP_RUNTIME);" ^
  "Move-Item -LiteralPath $runtime -Destination $env:BP_RUNTIME" ^
  "} finally {Remove-Item -LiteralPath $work -Recurse -Force}"
if errorlevel 1 goto failed
:launch
if "%BP_TRAIN%"=="1" goto train
start "" "%BP_RUNTIME%\electron.exe" "%BP_ROOT%desktop"
exit /b
:train
echo Lancement des simulations. Cela peut prendre plusieurs minutes.
set "ELECTRON_RUN_AS_NODE=1"
"%BP_RUNTIME%\electron.exe" "%BP_ROOT%training\train.cjs"
if not errorlevel 1 exit /b 0
echo Echec de l'entrainement. La version actuelle est conservee.
pause
exit /b 1
:failed
echo Echec de la preparation. Verifie la connexion a GitHub.
pause
exit /b 1
