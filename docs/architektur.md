# Architektur

## Uberblick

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
 |     +-- importedTrack.ts .... AudioBuffer-Wiedergabe fuer .rhm-Maps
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
~~~

## Wichtige Schnittstellen

- **GameTrack** (src/audio/track.ts): start(at) / stop() / hit(judgment).
  Die Engine kennt nur dieses Interface – so spielen SynthTrack und
  ImportedTrack austauschbar im selben Loop.
- **Chart** (src/types.ts): id, title, bpm, duration, seed, notes[]
  plus optionale Metadaten (artist, difficulty, source).
- **Room** (src/net/protocol.ts): einheitliche Oberflaeche fuer Host und Gast;
  die UI unterscheidet nur ueber isHost.

## Timing

- Songzeit = AudioContext.currentTime - audioStartAt (sample-genau,
  unabhaengig von rAF-Jitter)
- Notes werden ueber einen Cursor in ScoreState als "verpasst" markiert,
  sobald songTime > note.time + 140 ms
- Renderer positioniert Notes aus der Fallhoehe progressiv zur songTime

## Multiplayer-Datenfluss

Host ist autoritativ: Lobby-Zustand, Rundenstart (Seed), Score-Broadcast
(200 ms) und Ergebnisverteilung laufen ausschliesslich ueber ihn. Gaeste
senden nur ready/progress/finished. Details: multiplayer.md

## Rendering

Three.js mit ACESFilmicToneMapping, Emissive-Pads, additive Glows,
Sternenfeld und Kamera-Shake bei Miss. Aufgeloest wird ueber
ResizeObserver; dispose() raeumt Geometrien, Materialien und Texturen ab.
