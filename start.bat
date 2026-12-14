@echo off
setlocal
title PulseGrid
cd /d "%~dp0"

echo ==========================================
echo   PulseGrid - Spiel starten
echo ==========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [Fehler] Node.js wurde nicht gefunden.
  echo Bitte installiere Node.js von https://nodejs.org
  echo und starte dieses Skript erneut.
  echo.
  pause
  exit /b 1
)

if not exist node_modules (
  echo Installiere Abhaengigkeiten ^(nur beim ersten Start^) ...
  call npm install
  if errorlevel 1 (
    echo [Fehler] npm install ist fehlgeschlagen.
    pause
    exit /b 1
  )
  echo.
)

echo Starte Entwicklungsserver ...
start "PulseGrid Server" cmd /k npm run dev

echo Warte kurz, bis der Server bereit ist ...
timeout /t 4 /nobreak >nul

echo Oeffne http://localhost:5173 im Browser ...
start "" http://localhost:5173

echo.
echo Der Server laeuft im Fenster "PulseGrid Server".
echo Zum Beenden einfach beide Fenster schliessen.
echo.
timeout /t 3 >nul
exit /b 0
