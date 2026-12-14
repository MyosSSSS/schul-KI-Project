# Bestenliste

PulseGrid hat drei Ebenen des Vergleichens:

## 1. Live-Rangliste im Song (Multiplayer)

- Position: oben rechts im Spielbildschirm
- Aktualisierung: alle 200 ms (Host-Broadcast)
- Spalten: Platz, Spieler, Score, Genauigkeit, Lebensbalken
- Die eigene Zeile ist hervorgehoben; bei unter 30 Leben wird der
  Balken rot und der Bildschirm vignettiert.
- Technik: Der Host sammelt alle Statistiken (eigenes Spiel + progress-
  Nachrichten der Gaeste), sortiert nach Score und sendet die Tabelle
  an alle. Der Gast ergaenzt seine eigenen, freshesten Werte.

## 2. Ergebnisrangliste nach dem Song

- Platz, Spieler (+ Grade S/A/B/C/D bzw. F bei Fail), Score,
  Genauigkeit, maximale Combo
- Im Multiplayer erscheint sie automatisch, sobald der Host die
  Ergebnisse verteilt (oder nach Ablauf von 8 Sekunden).

## 3. Lokale Top-10 (dauerhaft im Browser)

- Nach **jeder** Runde (Solo und Multiplayer) wird das eigene Ergebnis
  in eine Top-10 geschrieben: Name, Score, Genauigkeit, Combo, Song, Datum.
- Gespeichert unter dem localStorage-Schluel pulsegrid.leaderboard.v1.
- Im Hauptmenu im Panel **Bestenliste** sichtbar; die ersten drei
  Plaetze sind farblich markiert (Gold/Silber/Bronze).
- **Loeschen**-Button leert die Liste; daneben zeigt der Footer das
  absolute beste Ergebnis (pulsegrid.best.v1).

## Datenschutz

Alle Bestenlisten-Daten bleiben im lokalen Browser. Es gibt keine
Server-Speicherung und keine Uebertragung von Namen an Dritte; im
Multiplayer sichtbar ist nur der selbst gewaehlte Spielername.
