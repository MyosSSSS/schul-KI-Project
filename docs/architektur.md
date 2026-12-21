# Architektur

## Überblick

~~~text
Browser
 +-- index.html ................ Screens & feste Element-IDs
 +-- src/main.ts ............... Einstieg, new App(#app)
 +-- src/ui/app.ts ............. Bildschirmlogik & Verdrahtung
 |     Menu / Lobby / HUD / Live-Rangliste / Ergebnisse / Import
 +-- src/game/engine.ts ........ Spiel-Loop (Countdown, Timing, Miss-Erkennung)
 |     +-- renderer.ts ......... Three.js-Szene (Pads, Notes, Kamera, Glow)
 |     +-- input.ts ............ Tastatur + Pointer (9 Pads)
 |     +-- scoring.ts .......... Windows, Combo, Leben, Grades
 |     +-- chart.ts ............ deterministische Chart-Generierung (Seed)
 +-- src/audio/
 |     +-- track.ts ............ GameTrack-Interface (Abstraktion)
 |     +-- synth.ts ............ "Neon Pulse" (prozedural, Web Audio)
 |     +-- importedTrack.ts .... AudioBuffer-Wiedergabe für .rhm-Maps
 |     +-- hitSounds.ts ........ gemeinsame Treffer-Sounds
 +-- src/game/rhm.ts ........... ZIP-Reader + .rhm-Map-Parser + Chart-Umsetzung
 +-- src/game/ramMaps.ts ....... RAM-Verwaltung importierter Maps
 +-- src/net/
 |     +-- protocol.ts ......... Nachrichtentypen, Validierung, Raumcodes
 |     +-- peer.ts ............. HostRoom / GuestRoom (PeerJS)
 +-- src/util/
       +-- rng.ts .............. mulberry32, randomSeed
       +-- storage.ts .......... Name/Bestwert (localStorage)
       +-- leaderboard.ts ...... lokale Top-10 (localStorage)
 +-- scripts/test-rhm.mjs ....... Parser-Test (Node 24, ohne Framework)
 +-- .github/workflows/ci.yml ... CI inkl. Statusdatei auf Branch ci-status
~~~

## Wichtige Schnittstellen

- **GameTrack** (src/audio/track.ts): start(at) / stop() / hit(judgment).
  Die Engine kennt nur dieses Interface – so spielen SynthTrack und
  ImportedTrack austauschbar im selben Loop.
- **Chart** (src/types.ts): id, title, bpm, duration, seed, notes[]
  plus optionale Metadaten (artist, difficulty, source).
- **Room** (src/net/protocol.ts): einheitliche Oberfläche für Host und Gast;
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


## Tests

scripts/test-rhm.mjs baut ein synthetisches .rhm-ZIP und prüft
parseRhm/chartFromRhm (Titel, Mapper, Schwierigkeit, Noten, Deflate,
Dubletten, Dauer, Fehlerfaelle). Der Test nutzt nur Node-Bordmittel und
natives Type-Stripping (Node 24 in der CI).
