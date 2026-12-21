# Architektur

## Überblick

PulseGrid ist ein reines Browser-Projekt ohne Build-Schritt: native
ES-Module, Three.js und PeerJS lokal in vendor/. Es gibt weder Node.js
noch npm, TypeScript oder einen Bundler.

~~~text
Browser
 +-- index.html ................. Screens, feste Element-IDs, CSS-Link, PeerJS-Script
 +-- src/style.css .............. Neon-Theme (wird direkt geladen)
 +-- src/main.js ................ Einstieg, new App(#app)
 +-- src/ui/app.js .............. Bildschirmlogik & Verdrahtung
 |     Menü / Lobby / HUD / Live-Rangliste / Ergebnisse / Import
 +-- src/game/engine.js ......... Spiel-Loop (Countdown, Timing, Miss-Erkennung)
 |     +-- renderer.js .......... Three.js-Szene (Pads, Notes, Kamera, Glow)
 |     +-- input.js ............. Hover-Eingabe per Pointer (9 Pads, kein Klick)
 |     +-- scoring.js ........... Windows, Combo, Leben, Grades
 |     +-- chart.js ............. deterministische Chart-Generierung (Seed)
 |     +-- song.js .............. Song-Konstanten (BPM, Takte, Dauer)
 +-- src/audio/
 |     +-- track.js ............. GameTrack (gemeinsame Schnittstelle)
 |     +-- synth.js ............. "Neon Pulse" (prozedural, Web Audio)
 |     +-- importedTrack.js ..... AudioBuffer-Wiedergabe für .rhm-Maps
 |     +-- hitSounds.js ......... gemeinsame Treffer-Sounds
 +-- src/game/rhm.js ............ ZIP-Reader + .rhm-Map-Parser + Chart-Umsetzung
 +-- src/game/ramMaps.js ........ RAM-Verwaltung importierter Maps
 +-- src/net/
 |     +-- protocol.js .......... Nachrichtenformate, Validierung, Raumcodes
 |     +-- peer.js .............. HostRoom / GuestRoom (PeerJS)
 +-- src/util/
       +-- rng.js ............... mulberry32, randomSeed
       +-- storage.js ........... Name/Bestwert (localStorage)
       +-- leaderboard.js ....... lokale Top-10 (localStorage)
 +-- vendor/
 |     +-- three.module.min.js .. Three.js r170 (ES-Modul, lokal)
 |     +-- peerjs.min.js ........ PeerJS 1.5.4 (UMD-Bundle, global Peer)
 +-- serve.ps1 .................. Lokaler Static-Server (PowerShell, TcpListener, 127.0.0.1)
 +-- start.bat .................. Windows-Schnellstart (ruft serve.ps1 auf)
 +-- tests/test-rhm.mjs ......... Parser-Test (Deno 2, nur Browser-APIs)
 +-- tests/check-project.mjs .... Struktur- und Import-Prüfung (Deno 2)
 +-- tests/ci-status.mjs ........ CI-Statusdatei (Deno 2)
 +-- tests/windows-smoke.ps1 .... Server-Smoke-Test (Windows PowerShell)
 +-- .github/workflows/ci.yml ... CI (Deno + pwsh + Windows-Smoke), Status auf Branch ci-status
~~~

## Wichtige Schnittstellen

- **GameTrack** (src/audio/track.js): start(at) / stop() / hit(judgment).
  Die Engine kennt nur diese Schnittstelle – so spielen SynthTrack und
  ImportedTrack austauschbar im selben Loop.
- **Chart-Objekt** (erzeugt von src/game/chart.js und src/game/rhm.js):
  id, title, bpm, duration, seed, notes[] plus optionale Metadaten
  (artist, difficulty, source). Die früheren TypeScript-Typen wurden
  entfernt; die Datenformen sind hier dokumentiert.
- **Room** (src/net/protocol.js): einheitliche Oberfläche für Host und Gast;
  die UI unterscheidet nur über isHost.

## Timing

- Songzeit = AudioContext.currentTime - audioStartAt (sample-genau,
  unabhängig von rAF-Jitter)
- Notes werden über einen Cursor in ScoreState als "verpasst" markiert,
  sobald songTime > note.time + 140 ms
- Renderer positioniert Notes aus der Fallhöhe progressiv zur songTime

## Multiplayer-Datenfluss

Host ist autoritativ: Lobby-Zustand, Rundenstart (Seed), Score-Broadcast
(200 ms) und Ergebnisverteilung laufen ausschließlich über ihn. Gäste
senden nur ready/progress/finished. Details: multiplayer.md

## Rendering

Three.js mit ACESFilmicToneMapping, Emissive-Pads, additive Glows,
Sternenfeld und Kamera-Shake bei Miss. Aufgelöst wird über
ResizeObserver; dispose() räumt Geometrien, Materialien und Texturen ab.

## Ohne Node.js / Build

- Die Module werden unter ihren echten Pfaden vom statischen Server geladen.
- src/game/renderer.js importiert Three.js relativ aus
  ../../vendor/three.module.min.js.
- src/net/peer.js nutzt das globale Peer, das vendor/peerjs.min.js
  per klassischem Script-Tag vor dem Modul-Einstieg lädt.
- Es gibt keine Transpilation, kein Bundling und keine node_modules.

## Tests

tests/test-rhm.mjs baut ein synthetisches .rhm-ZIP (mit CompressionStream
"deflate-raw" und eigener CRC32-Implementierung) und prüft parseRhm/chartFromRhm
(Titel, Mapper, Schwierigkeit, Noten, Deflate, Dubletten, Dauer, Fehlerfälle).
Der Test nutzt ausschließlich Browser-APIs und läuft in Deno 2.

tests/check-project.mjs prüft die Projektstruktur (Dateien vorhanden, lokale
Imports auflösbar, keine TypeScript-/Node-/npm-Altlasten, index.html bindet
CSS, PeerJS und main.js lokal ein). Die CI führt zusätzlich deno check
src/main.js, eine PowerShell-Syntaxprüfung für serve.ps1 und
tests/windows-smoke.ps1 sowie einen echten Windows-Smoke-Test des Servers aus.
