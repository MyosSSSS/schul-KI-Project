# PulseGrid

Ein Rhythia-inspiriertes 3x3-Rhythmusspiel für den Browser – mit Multiplayer,
Bestenliste und Import echter Rhythia-Maps (.rhm).

**Kein Node.js, kein npm, kein Build-Schritt:** Das Spiel besteht aus nativen
Browser-ES-Modulen; Three.js und PeerJS liegen lokal in vendor/.

![Status](https://img.shields.io/badge/status-Schulprojekt-blue)

## Features

- **3x3-Grid**: Fallende Würfel auf neun Feldern – Treffer per Hover (Mauszeiger oder Finger aufs Feld, kein Klicken)
- **Multiplayer**: Serverlose Runde über WebRTC/PeerJS, Host-Raum mit 5-stelligem Code
- **Live-Rangliste im Song**: Während des Songs sieht jeder, wer gerade vorn liegt
- **Bestenliste**: Lokale Top-10 aller Runden (localStorage), plus Ergebnisrangliste nach jedem Song
- **Rhythia-Map-Import**: Echte .rhm-Maps einlesen (Notes + Audiodatei), nur im RAM, solo spielbar
- **Eingebauter Song**: "Neon Pulse", komplett prozedural per Web Audio erzeugt (keine Lizenzkosten)
- **Deterministische Charts**: Der Host teilt nur einen Seed, alle Spieler erhalten dasselbe Chart

## Schnellstart (Windows)

1. Repository herunterladen (ZIP entpacken) oder klonen
2. Doppelklick auf **start.bat** – startet einen kleinen PowerShell-Server
   und öffnet http://127.0.0.1:5173 im Standardbrowser

Voraussetzungen: Windows mit PowerShell (ab Windows 10 vorinstalliert) und ein
moderner Browser. Es wird nichts installiert.

Alternativ serve.ps1 direkt starten:

~~~powershell
powershell -NoProfile -ExecutionPolicy Bypass -File serve.ps1
~~~

Oder den Ordner mit einem beliebigen statischen Webserver ausliefern. Wichtig ist nur, dass
index.html, src/, vendor/ und docs/ zusammen bleiben. Direktes Öffnen per
file:// funktioniert nicht, weil Browser ES-Module dort blockieren.

## Steuerung

- **Maus**: Mauszeiger über das Feld bewegen, auf das der Würfel fällt – Treffer kommen automatisch, ein Klick ist nicht nötig.
- **Touch**: Finger auf das Feld legen/halten und mitziehen – Treffer kommen ebenfalls automatisch.

Das Spiel folgt dem Rhythia-Prinzip: Es wird nur gehovert, nichts geklickt und keine Tasten gedrückt.

## Multiplayer

1. Spieler A: **Raum erstellen** – es erscheint ein Code wie K7X2M
2. Link kopieren und an Freunde schicken (oder Code weitergeben)
3. Spieler B: **Raum beitreten**, Code eingeben, **Bereit** drücken
4. Der Host startet die Runde – gespielt wird dasselbe deterministische Chart

Details: [docs/multiplayer.md](docs/multiplayer.md)

## Rhythia-Maps importieren

1. Im Hauptmenü unter **Rhythia-Maps** auf **.rhm-Map importieren** klicken
2. Eine echte Rhythia-Map auswählen (.rhm – ein ZIP mit map-JSON und Audiodatei)
3. Die Map erscheint in der Liste und lässt sich direkt solo spielen

Die importierte Map liegt **nur im Arbeitsspeicher**: Nach dem Neuladen der Seite
ist sie weg. Details und Einschränkungen: [docs/rhythia-import.md](docs/rhythia-import.md)

## Bestenliste

- Nach jeder Runde landet dein Ergebnis automatisch in der **lokalen Top-10**
  (Name, Score, Genauigkeit, Combo, Song).
- Im Song zeigt die **Live-Rangliste** oben rechts, wer aktuell vorne liegt
  (Score, Genauigkeit, Leben) – inklusive deiner eigenen Position.
- Nach dem Song sortiert die **Ergebnistafel** alle Spieler nach Score.

## Projektstruktur

~~~text
index.html                 UI-Markup (Screens: Menü, Lobby, Spiel, Ergebnis) + Einbindung der Module
start.bat                  Windows-Schnellstart (ruft serve.ps1 auf)
serve.ps1                  Lokaler Static-Server (PowerShell, nur 127.0.0.1:5173)
vendor/three.module.min.js Three.js r170 (lokal, kein CDN)
vendor/peerjs.min.js       PeerJS 1.5.4 (lokal, kein CDN)
src/main.js                Einstiegspunkt (Browser-ES-Modul)
src/ui/app.js              Bildschirmlogik: Menü, Lobby, HUD, Live-Rangliste, Import
src/game/                  Engine, Renderer (Three.js), Chart-Generierung, Scoring, .rhm-Parser
src/audio/                 Prozeduraler Song, importierte Audio-Tracks, Treffer-Sounds
src/net/                   PeerJS-Räume (Host/Gast) und Protokoll
src/util/                  RNG, localStorage, Bestenliste
tests/                     Parser-Test (Deno), Projektprüfung (Deno), Windows-Smoke-Test (PowerShell)
docs/                      Projekt-Dokumentation
~~~

## Entwicklung

Editieren und im Browser neu laden – ein Build-Schritt ist nicht nötig.
Für Multiplayer/Web-Audio bitte über start.bat bzw. HTTP ausliefern.

Tests (optional, ohne Node/npm – nur Deno 2 für die beiden Deno-Skripte):

~~~bash
deno run tests/test-rhm.mjs                 # prüft den .rhm-Parser (nur Browser-APIs)
deno run --allow-read tests/check-project.mjs  # prüft Struktur, Imports und Altlasten
~~~

Die CI (GitHub Actions) führt bei jedem Push auf main aus:

- deno run tests/test-rhm.mjs (Parser-Test mit synthetischem ZIP)
- deno check src/main.js (Syntax-/Modulprüfung)
- deno run --allow-read tests/check-project.mjs (Projektstruktur, lokale Imports, keine Altlasten)
- PowerShell-Syntaxprüfung für serve.ps1 und tests/windows-smoke.ps1 (pwsh)
- Windows-Smoke-Test: startet serve.ps1 und prüft die Auslieferung über HTTP

Konfiguration: [.github/workflows/ci.yml](.github/workflows/ci.yml)

Den jeweils letzten CI-Status (inklusive Logs) veröffentlicht die CI als
ci-status.json auf dem Branch ci-status (Windows-Smoke-Test: ci-windows.json
auf dem Branch ci-windows-status).

## Dokumentation

- [Setup](docs/setup.md)
- [Gameplay & Regeln](docs/gameplay.md)
- [Multiplayer-Protokoll](docs/multiplayer.md)
- [Rhythia-Import](docs/rhythia-import.md)
- [Bestenliste](docs/bestenliste.md)
- [Architektur](docs/architektur.md)
- [Entscheidungen](docs/entscheidungen.md)
- [Fortschritt](docs/fortschritt.md)

## Lizenz

MIT – siehe [LICENSE](LICENSE).
