# Rhythia-Maps importieren (.rhm)

PulseGrid kann echte Rhythia-Maps direkt im Browser lesen und spielbar machen.

## So geht's

1. Hauptmenu -> Panel **Rhythia-Maps**
2. **.rhm-Map importieren** klicken und eine oder mehrere .rhm-Dateien wahlen
3. Die Map erscheint in der Liste (Titel, Länge, Note-Anzahl)
4. **Spielen** startet die Map sofort solo

## Dateiformat

Eine .rhm-Datei ist ein ZIP-Archiv mit folgenden Einträgen:

| Eintrag | Inhalt |
|---------|--------|
| map | JSON: Metadaten + Notenliste |
| audio | Rohe Audiodatei (meist MP3) |
| cover | optionales Titelbild (wird ignoriert) |

Die Noten liegen im Sound-Space-3x3-Grid: X und Y sind 0..2,
die Zeit ist in Millisekunden. PulseGrid rundet Bruchteile auf das
nächste Feld und mappt X/Y direkt auf die 9 Pads des 3x3-Grids.
Doppelte Noten (gleiches Feld innerhalb von 1 ms) werden entfernt.

## Nur im Arbeitsspeicher

Importierte Maps werden **bewusst nicht gespeichert**:

- Die Audiodatei bleibt als dekodierter AudioBuffer im RAM.
- Beim Neuladen der Seite ist die Map weg.
- Es gibt keine Server-Speicherung und keinen Export.

Das halte das Projekt schlank und vermeidet es, fremde Songs
dauerhaft zu kopieren oder zu verteilen.

## Einschrankungen

- **Nur Solo**: Multiplayer läuft mit dem eingebauten Song, damit
  nicht fremde Audiodateien über das Netzwerk verschickt werden.
- **Kein .sspm**: Alte SSPM-v1/v2-Binaries werden nicht gelesen;
  unterstützt wird das aktuelle .rhm-ZIP-Format (und generische ZIPs
  mit map/audio-Einträgen).
- **Cover**: Titelbilder werden geparst, aber nicht angezeigt.
- **Alte Browser**: Für komprimierte ZIP-Einträge wird
  DecompressionStream benötigt (Chrome/Edge 80+, Firefox 113+,
  Safari 16.4+).

## Technische Details

- Parser: src/game/rhm.ts (eigener ZIP-Reader über Central Directory,
  Deflate via DecompressionStream, keine zusätzlichen Abhängigkeiten)
- RAM-Liste: src/game/ramMaps.ts
- Wiedergabe: src/audio/importedTrack.ts (AudioBufferSourceNode)
- UI-Anbindung: src/ui/app.ts (importMapFiles, renderMapList, playImportedMap)


## Automatischer Test

scripts/test-rhm.mjs baut im Speicher ein synthetisches .rhm-Archiv
(ZIP mit deflate-komprimiertem map-JSON, unkomprimiertem Audio und Cover)
und prüft:

- Parsen von Titel, Mappern, Schwierigkeit und Noten
- Dekompression über DecompressionStream
- Entfernen doppelter Noten und Runden von X/Y auf das 3x3-Grid
- Dauerberechnung aus Audiolaenge, Map-Dauer und letzter Note
- Fehlermeldungen bei zu kleinen Dateien, fehlendem Audio, leeren Maps
  und unbekanntem Komprimierungsverfahren

Der Test läuft in der CI mit Node 24 über npm run test:rhm.
