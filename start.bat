@echo off
setlocal
title PulseGrid
cd /d "%~dp0"

echo ==========================================
echo   PulseGrid - Spiel starten
echo ==========================================
echo.

set "PWSH="
where powershell >nul 2>nul
if not errorlevel 1 set "PWSH=powershell"
if not defined PWSH (
  where pwsh >nul 2>nul
  if not errorlevel 1 set "PWSH=pwsh"
)
if not defined PWSH (
  echo [Fehler] PowerShell wurde nicht gefunden.
  echo Bitte starte einen beliebigen lokalen Webserver in diesem Ordner
  echo und oeffne die Seite im Browser.
  echo.
  pause
  exit /b 1
)

if not exist "%~dp0serve.ps1" (
  echo [Fehler] serve.ps1 fehlt im Projektordner.
  echo.
  pause
  exit /b 1
)

echo Starte lokalen Server auf http://127.0.0.1:5173 ...
echo Der Server laeuft in einem eigenen Fenster und oeffnet den Browser.
echo.
start "PulseGrid Server" %PWSH% -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1"

echo Zum Beenden einfach das Fenster "PulseGrid Server" schliessen.
echo.
exit /b 0
