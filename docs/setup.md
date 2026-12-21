# Setup

## Voraussetzungen

- **Windows** mit PowerShell (Windows 10/11: powershell ist vorinstalliert; PowerShell 7 / pwsh funktioniert auch)
- Ein moderner Browser (Chrome, Edge oder Firefox; Safari 16.4+)
- Für Multiplayer: Internetverbindung (PeerJS-Signalisierung + WebRTC)
- **Kein Node.js, kein npm, kein Build** – alle Dateien liegen fertig im Repo.

## Windows: start.bat

~~~text
1. Repository herunterladen (ZIP) oder klonen
2. start.bat doppelklicken
~~~

Das Skript:

1. Prüft, ob PowerShell verfügbar ist (powershell oder pwsh)
2. Startet serve.ps1 in einem eigenen Fenster (bindet nur an 127.0.0.1:5173)
3. Der Server öffnet http://localhost:5173 automatisch im Standardbrowser

Das Server-Fenster offen lassen, solange gespielt wird; zum Beenden einfach
das Fenster "PulseGrid Server" schließen.

## Alternativen ohne start.bat

~~~powershell
# Variante 1: Windows PowerShell
powershell -NoProfile -ExecutionPolicy Bypass -File serve.ps1

# Variante 2: PowerShell 7
pwsh -File serve.ps1
~~~

Danach im Browser öffnen: http://localhost:5173

Wichtig: index.html nicht direkt per Doppelklick (file://) öffnen –
Browser blockieren ES-Module und WebRTC-Zugriffe in diesem Fall.

## Hinweise

- Audio startet im Browser erst nach der ersten Nutzerinteraktion (Klick).
  PulseGrid erzeugt den AudioContext deshalb erst bei "Solo spielen",
  "Raum erstellen" oder "Raum beitreten".
- Für GitHub Pages benötigt ein privates Repository einen bezahlten GitHub-Plan;
  lokal über start.bat oder serve.ps1 gibt es diese Einschränkung nicht.
- Three.js und PeerJS werden nicht von einem CDN geladen, sondern liegen
  lokal unter vendor/.

## Tests & CI

- deno run tests/test-rhm.mjs prüft den .rhm-Parser mit einem synthetischen
  ZIP-Archiv (nur Browser-APIs). Benötigt Deno 2.
- deno run --allow-read tests/check-project.mjs prüft Projektstruktur, lokale
  Imports und dass keine Node/npm-Altlasten mehr vorhanden sind.
- Die GitHub-Actions-CI (.github/workflows/ci.yml) führt diese Prüfungen plus
  deno check src/main.js, eine PowerShell-Syntaxprüfung und einen
  Windows-Smoke-Test des Servers aus.
- Nach jedem Push auf main veröffentlicht die CI ihren Status auf den Branches
  ci-status (Datei ci-status.json) und ci-windows-status (Datei ci-windows.json).
