@echo off
setlocal
cd /d "%~dp0"
set "BP_TRAIN=1"
call "Lancer BlocPilot.cmd"
if errorlevel 1 exit /b 1
echo Bilan disponible dans le dossier resultats.
pause
