# Entscheidungen (Decision Log)

| # | Entscheidung | Begruendung | Alternativen |
|---|--------------|-------------|--------------|
| 1 | Kein Gameserver; Multiplayer ueber PeerJS/WebRTC | Schulprojekt: keine Hosting-Kosten, kein Betrieb, geringe Latenz durch P2P | WebSocket-Server, Firebase |
| 2 | Host-autoritative Runde | Ein Teilnehmer koordiniert Start, Live-Scores und Ergebnisse; kein Konsens noetig | Full-Mesh-Sync |
| 3 | Deterministische Charts aus Seed | Nur 32 Bit muessen uebertragen werden; alle spielen exakt dasselbe Chart | Chart-Verschickung (Payloadgrosser) |
| 4 | Prozeduraler Song "Neon Pulse" | Keine Lizenz-/Urheberrechtsprobleme; kleine Payload | Lizenzmusik einbetten |
| 5 | Three.js fuer 3D | Bewaehrt, TypeScript-typisiert, genuegt fuer 9 Pads + Notes | Barebones-Canvas2D, Babylon |
| 6 | Vite als Build-Tool | Schneller Dev-Server, einfache TS-Integration | Webpack, CRA (veraltet) |
| 7 | .rhm-Import nur im RAM | Vermeidet dauerhaftes Kopieren fremder Songs; Umsetzung blieb schlank | IndexedDB-Cache, Upload-Server |
| 8 | Import nur solo | Fremde Audiodateien werden nicht uebers Netz verschickt | Audio-Streaming an Gaeste |
| 9 | Kein zusaetzliches ZIP-npm-Paket | Modernes DecompressionStream reicht; weniger Angriffsflaeche + kleinere Bundle | fflate, JSZip |
| 10 | Bestenliste in localStorage | Datenschutzfreundlich, kein Backend; Schul-Kontext | Server-Leaderboard |
| 11 | UI-Sprache Deutsch | Zielgruppe ist das Schulprojekt | i18n-System |
| 12 | start.bat statt Anleitung-only | Ein-Klick-Start fuer Schulklassen-Rechner | PowerShell-Skript |

## Bewusst nicht (yet) umgesetzt

- Autoplay-Policy-Workaround fuer Hintergrund-Tabs
- SSPM v1/v2-Binarparsing (nur aktuelles .rhm-ZIP)
- Cover-Anzeige importierter Maps
- Rematch-Voting unter Gaesten (derzeit Host-Entscheidung)
