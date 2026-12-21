# Gameplay & Regeln

## Grundprinzip

PulseGrid ist ein 3x3-Rhythmusspiel im Stil von Rhythia/Sound Space:
Notes fallen als leuchtende Würfel auf ein Grid aus neun Feldern.
Triffst du ein Feld, sobald der Würfel die Trefferlinie erreicht,
gibt es Punkte und Combo.

## Steuerung

- **Tastatur**: Q W E / A S D / Z X C (oder Nummernblock 7-9 / 4-6 / 1-3)
- **Maus / Touch**: Direkt auf ein Feld tippen (Raycast auf das 3D-Feld)

## Timing-Fenster

| Urteil | Fenster | Punkte |
|--------|---------|--------|
| PERFEKT | +/- 45 ms | 300 |
| SUPER | +/- 90 ms | 200 |
| GUT | +/- 140 ms | 100 |
| DANEBEN | verpasst | 0, Combo-Verlust, -7.5 Leben |

Der Score wird mit Combo multipliziert: bis zu +150 % bei Combo 100+.

## Leben

- Start: 100
- Treffer heilen leicht (PERFEKT +0.8, SUPER +0.35, GUT -0.5)
- Verpasste Notes kosten 7.5
- Bei 0 Leben ist die Runde vorbei (gescheitert, Grade F)

## Grades

| Genauigkeit | Grade |
|-------------|-------|
| >= 98 % | S |
| >= 94 % | A |
| >= 88 % | B |
| >= 80 % | C |
| darunter | D |

## Songs

- **Neon Pulse** (eingebaut): 140 BPM, 32 Takte, ca. 55 Sekunden,
  komplett per Web Audio synthetisiert – keine Fremd-Lizenz nötig.
- **Importierte Rhythia-Maps**: eigene Audiodatei + Notes aus der .rhm-Datei,
  siehe rhythia-import.md.

## Charts

Der eingebaute Song erzeugt Charts deterministisch aus einem Seed
(mulberry32-RNG). Im Multiplayer teilt der Host nur den Seed, damit
alle Teilnehmer dasselbe Chart spielen.

## Bestenliste

- **Live im Song** (Multiplayer): sortierte Rangliste aller Spieler
  mit Score, Genauigkeit und Leben, aktualisiert mehrfach pro Sekunde.
- **Nach dem Song**: Ergebnisrangliste mit Platz, Grade, Score, Genauigkeit, Combo.
- **Dauerhaft lokal**: Top-10 über alle Runden im Browser (localStorage),
  siehe bestenliste.md.
