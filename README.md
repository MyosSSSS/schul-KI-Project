# PulseGrid

Ein Rhythia-inspiriertes 3x3-Rhythmusspiel für den Browser – mit Multiplayer,
Bestenliste und Import echter Rhythia-Maps (.rhm).

![Status](https://img.shields.io/badge/status-Schulprojekt-blue)

## Features

- **3x3-Grid**: Fallende Würfel auf neun Feldern, getippt per Tastatur, Maus oder Touch
- **Multiplayer**: Serverlose Runde über WebRTC/PeerJS, Host-Raum mit 5-stelligem Code
- **Live-Rangliste im Song**: Während des Songs sieht jeder, wer gerade vorn liegt
- **Bestenliste**: Lokale Top-10 aller Runden (localStorage), plus Ergebnisrangliste nach jedem Song
- **Rhythia-Map-Import**: Echte .rhm-Maps einlesen (Notes + Audiodatei), nur im RAM, solo spielbar
- **Eingebauter Song**: "Neon Pulse", komplett prozedural per Web Audio erzeugt (keine Lizenzkosten)
- **Deterministische Charts**: Der Host teilt nur einen Seed, alle Spieler erhalten dasselbe Chart

## Schnellstart (Windows)

1. [Node.js](https://nodejs.org) installieren (LTS reicht)
2. Doppelklick auf **start.bat** – installiert beim ersten Mal die Abhangigkeiten,
   startet den Dev-Server und öffnet http://localhost:5173 im Browser

Alternativ manuell:

~~~bash
npm install
npm run dev
~~~

## Steuerung

| Taste | Feld |
|-------|------|
| Q W E / A S D / Z X C | 3x3-Grid (auch Nummernblock 7-9 / 4-6 / 1-3) |
| Maus / Touch | Direkt auf die Felder tippen |

## Multiplayer

1. Spieler A: **Raum erstellen** – es erscheint ein Code wie K7X2M
2. Link kopieren und an Freunde schicken (oder Code weitergeben)
3. Spieler B: **Raum beitreten**, Code eingeben, **Bereit** drucken
4. Der Host startet die Runde – gespielt wird denselben deterministischen Chart

Details: [docs/multiplayer.md](docs/multiplayer.md)

## Rhythia-Maps importieren

1. Im Hauptmenu unter **Rhythia-Maps** auf **.rhm-Map importieren** klicken
2. Eine echte Rhythia-Map auswählen (.rhm – ein ZIP mit map-JSON und Audiodatei)
3. Die Map erscheint in der Liste und lässt sich direkt solo spielen

Die importierte Map liegt **nur im Arbeitsspeicher**: Nach dem Neuladen der Seite
ist sie weg. Details und Einschrankungen: [docs/rhythia-import.md](docs/rhythia-import.md)

## Bestenliste

- Nach jeder Runde landet dein Ergebnis automatisch in der **lokalen Top-10**
  (Name, Score, Genauigkeit, Combo, Song).
- Im Song zeigt die **Live-Rangliste** oben rechts, wer aktuell vorne liegt
  (Score, Genauigkeit, Leben) – inklusive deiner eigenen Position.
- Nach dem Song sortiert die **Ergebnistafel** alle Spieler nach Score.

## Projektstruktur

~~~text
index.html            UI-Markup (Screens: Menu, Lobby, Spiel, Ergebnis)
vite.config.ts        Fester Dev-Port 5173 und relatives Build-Basisverzeichnis
start.bat             Windows-Schnellstart (npm install + Dev-Server + Browser)
scripts/test-rhm.mjs  Automatischer Parser-Test für .rhm-Dateien (CI)
src/main.ts           Einstiegspunkt
src/ui/app.ts         Bildschirmlogik: Menu, Lobby, HUD, Live-Rangliste, Import
src/game/             Engine, Renderer (Three.js), Chart-Generierung, Scoring
src/audio/            Prozeduraler Song, importierte Audio-Tracks, Treffer-Sounds
src/net/              PeerJS-Raume (Host/Gast) und Protokoll
src/util/             RNG, localStorage, Bestenliste
docs/                 Projekt-Dokumentation
~~~

## Entwicklung

~~~bash
npm run dev         # Dev-Server mit Hot Reload
npm run build       # Produktions-Build nach dist/
npm run typecheck   # TypeScript-Prüfung
~~~

Zusätzlich gibt es einen Parser-Test für echte .rhm-Maps:

~~~bash
npm run test:rhm    # prüft den .rhm-Parser (Node 22.18+ oder 24)
~~~

Die CI (GitHub Actions) führt bei jedem Push auf main aus:
npm install, npm run typecheck, npm run test:rhm und npm run build.
Konfiguration: [.github/workflows/ci.yml](.github/workflows/ci.yml)

Den jeweils letzten CI-Status (inklusive Logs) veröffentlicht die CI als
ci-status.json auf dem Branch ci-status.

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
