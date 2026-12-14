# Multiplayer-Protokoll

PulseGrid nutzt **PeerJS** (WebRTC DataChannels) und kommt komplett ohne
eigene Server aus. Der Host autoritativ verwaltet den Raum.

## Rollen

- **Host**: erstellt einen Peer mit der ID pg-RAUMCODE (5 Zeichen aus
  A-Z ohne I/O plus 2-9), akzeptiert bis zu 7 Gaste und startet Runden.
- **Gast**: verbindet sich direkt auf den Host-Peer.

## Nachrichtenrichtung

Gast an Host (ClientMessage):

| t | Inhalt | Zweck |
|---|--------|-------|
| hello | name | Am Raum anmelden |
| ready | bool | Bereit-Status umschalten |
| progress | stats | Live-Statistiken wahrend des Songs |
| finished | stats | Endstatistik nach dem Song |

Host an Gaste (HostMessage):

| t | Inhalt | Zweck |
|---|--------|-------|
| lobby | players[] | Lobby-Zustand (Name, Host, bereit) |
| start | seed, countdown, songId | Rundenstart mit Chart-Seed |
| scores | scores[] | Live-Rangliste alle 200 ms |
| results | entries[] | Endrangliste nach der Runde |
| error | message | Verstaendliche Fehlermeldung |

## Ablauf einer Runde

~~~text
Gast                      Host
 |--- hello (Name) ------->|
 |<-- lobby (Spieler) -----|
 |--- ready: true -------->|
 |<-- start (seed) --------|
 |   [beide generieren aus dem Seed dasselbe Chart]
 |--- progress (Stats) --->|
 |<-- scores (Rangliste) --|  (alle 200 ms)
 |--- finished (Stats) --->|
 |<-- results (Tabelle) ---|
~~~

## Determinismus

Der Host schickt nur einen 32-Bit-Seed. Beide Seiten generieren daraus
mit mulberry32 dasselbe Chart (Notenreihenfolge, Pads, Akkorde).
Score und Genauigkeit werden lokal je Spieler berechnet und nur als
Zusammenfassung geteilt – dadurch bleibt der Host die Instanz, die die
Ergebnisse sammelt und die Rangliste baut.

## Robustheit

- Verbindungsabbruche: Der Host entfernt den Spieler aus Lobby und Rangliste.
- Zeitablauf: 8 Sekunden nach dem ersten "finished" wird die Rangliste
  auch ohne alle Spieler veröffentlicht.
- PeerJS-Fehler (Raum nicht gefunden, Server nicht erreichbar, WebRTC
  fehlt) werden als deutsche Toast-Meldungen angezeigt.

## Einschrankung

Importierte Rhythia-Maps werden bewusst **nicht** im Multiplayer geteilt
(audiodatei + Urheberrecht + Payloadgroesse). Multiplayer laeuft immer
mit dem eingebauten Song "Neon Pulse".
