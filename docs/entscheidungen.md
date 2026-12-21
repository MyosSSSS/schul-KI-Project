# Entscheidungen (Decision Log)

| # | Entscheidung | Begründung | Alternativen |
|---|--------------|-------------|--------------|
| 1 | Kein Gameserver; Multiplayer über PeerJS/WebRTC | Schulprojekt: keine Hosting-Kosten, kein Betrieb, geringe Latenz durch P2P | WebSocket-Server, Firebase |
| 2 | Host-autoritative Runde | Ein Teilnehmer koordiniert Start, Live-Scores und Ergebnisse; kein Konsens nötig | Full-Mesh-Sync |
| 3 | Deterministische Charts aus Seed | Nur 32 Bit müssen übertragen werden; alle spielen exakt dasselbe Chart | Chart-Verschickung (größere Payload) |
| 4 | Prozeduraler Song "Neon Pulse" | Keine Lizenz-/Urheberrechtsprobleme; kleine Payload | Lizenzmusik einbetten |
| 5 | Three.js für 3D | Bewährt, TypeScript-typisiert, genügt für 9 Pads + Notes | Barebones-Canvas2D, Babylon |
| 6 | Vite als Build-Tool | Schneller Dev-Server, einfache TS-Integration | Webpack, CRA (veraltet) |
| 7 | .rhm-Import nur im RAM | Vermeidet dauerhaftes Kopieren fremder Songs; Umsetzung blieb schlank | IndexedDB-Cache, Upload-Server |
| 8 | Import nur solo | Fremde Audiodateien werden nicht übers Netz verschickt | Audio-Streaming an Gäste |
| 9 | Kein zusätzliches ZIP-npm-Paket | Modernes DecompressionStream reicht; weniger Angriffsfläche + kleinere Bundle | fflate, JSZip |
| 10 | Bestenliste in localStorage | Datenschutzfreundlich, kein Backend; Schul-Kontext | Server-Leaderboard |
| 11 | UI-Sprache Deutsch | Zielgruppe ist das Schulprojekt | i18n-System |
| 12 | start.bat statt Anleitung-only | Ein-Klick-Start für Schulklassen-Rechner | PowerShell-Skript |
| 13 | Parser-Test ohne Test-Framework | Node 24 führt TypeScript nativ aus; ein schlankes assert-Skript prüft .rhm ohne zusätzliche Abhängigkeiten | Vitest, Jest |
| 14 | CI-Status auf eigenem Branch | Der letzte CI-Lauf inkl. Logs ist per API/MCP unter ci-status.json lesbar, ohne main mit Status-Commits zu fuellen | Badge auf main, kein Reporting |

## Bewusst nicht (yet) umgesetzt

- Autoplay-Policy-Workaround für Hintergrund-Tabs
- SSPM v1/v2-Binarparsing (nur aktuelles .rhm-ZIP)
- Cover-Anzeige importierter Maps
- Rematch-Voting unter Gästen (derzeit Host-Entscheidung)
