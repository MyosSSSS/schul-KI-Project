# Setup

## Voraussetzungen

- **Node.js** ab Version 18 (empfohlen: aktuelle LTS von https://nodejs.org)
- Ein moderner Browser (Chrome, Edge oder Firefox; Safari 16.4+)
- Für Multiplayer: Internetverbindung (PeerJS-Signalisierung + WebRTC)

## Windows: start.bat

~~~text
1. Repository klonen oder herunterladen
2. start.bat doppelklicken
~~~

Das Skript:

1. Pruft, ob Node.js installiert ist
2. Installiert beim ersten Start die Abhangigkeiten (npm install)
3. Startet den Vite-Dev-Server in einem eigenen Fenster
4. Offnet nach kurzer Wartezeit http://localhost:5173 im Standardbrowser

## Manuell (alle Betriebssysteme)

~~~bash
npm install
npm run dev
~~~

Danach im Browser offnen: http://localhost:5173

## Produktions-Build

~~~bash
npm run build      # erstellt dist/
npm run preview    # serviert dist/ lokal
~~~

## Hinweise

- Audio startet im Browser erst nach der ersten Nutzerinteraktion (Klick).
  PulseGrid erzeugt den AudioContext deshalb erst bei "Solo spielen",
  "Raum erstellen" oder "Raum beitreten".
- Für GitHub Pages benotigt ein privates Repository einen paid GitHub-Plan;
  lokal uber start.bat oder npm run dev gibt es diese Einschrankung nicht.


## Tests & CI

- npm run test:rhm prüft den .rhm-Parser mit einem synthetischen ZIP-Archiv.
  Dafuer wird Node 22.18+ oder 24 benötigt (natives Type-Stripping).
- Die GitHub-Actions-CI (.github/workflows/ci.yml) führt npm install,
  npm run typecheck, npm run test:rhm und npm run build aus.
- Nach jedem Push auf main veröffentlicht die CI ihren Status unter dem
  Branch ci-status (Datei ci-status.json mit Ergebnissen und Logs).
