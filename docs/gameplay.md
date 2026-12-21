# Gameplay & Regeln

## Grundprinzip

PulseGrid ist ein 3x3-Rhythmusspiel im Stil von Rhythia:
Notes fallen als leuchtende Würfel auf ein Grid aus neun Feldern.
Statt zu klicken oder Tasten zu drücken, bewegst du den Zeiger über das
Feld, auf das der Würfel fällt. Liegt der Zeiger im richtigen Moment auf
dem passenden Feld, wird die Note automatisch getroffen – Punkte und
Combo gibt es ohne jeden Klick.

## Steuerung

- **Maus**: Mauszeiger über das Zielfeld bewegen (Raycast auf das 3D-Feld).
  Kein Klick nötig – das aktuell gehoverte Feld leuchtet stärker.
- **Touch**: Finger auf das Feld legen/halten und mitziehen; beim Loslassen
  endet der Hover.
- **Tastatur**: entfällt – die früheren Tasten QWE/ASD/ZXC sind durch das
  reine Hover-Gameplay ersetzt.

## Timing-Fenster

Ein Treffer wird automatisch ausgelöst, sobald der Zeiger auf dem passenden
Feld liegt und die Note das Trefferfenster erreicht. Wer den Zeiger
rechtzeitig positioniert hat (bis 45 ms vor der Note), bekommt PERFEKT.
Kommt der Zeiger später auf dem Feld an, wird entsprechend schlechter
bewertet:

| Urteil | Zeiger-Ankunft | Punkte |
|--------|----------------|--------|
| PERFEKT | bis 45 ms vor bis 45 ms nach der Note (oder früher positioniert) | 300 |
| SUPER | 45–90 ms zu spät | 200 |
| GUT | 90–140 ms zu spät | 100 |
| DANEBEN | Zeiger nicht auf dem Feld (ab 140 ms) | 0, Combo-Verlust, -7.5 Leben |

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

Weil ein einzelner Zeiger immer nur ein Feld gleichzeitig hoveren kann,
verzichtet der eingebaute Song auf Akkorde (gleichzeitige Notes auf
verschiedenen Feldern) – so bleibt jede Runde rein per Hover spielbar.
Importierte Maps mit Akkorden bleiben spielbar, erfordern aber einen sehr
schnellen Schlenker zwischen den Feldern.

## Bestenliste

- **Live im Song** (Multiplayer): sortierte Rangliste aller Spieler
  mit Score, Genauigkeit und Leben, aktualisiert mehrfach pro Sekunde.
- **Nach dem Song**: Ergebnisrangliste mit Platz, Grade, Score, Genauigkeit, Combo.
- **Dauerhaft lokal**: Top-10 über alle Runden im Browser (localStorage),
  siehe bestenliste.md.
