# Entscheidungen (Decision Log)

| # | Entscheidung | Begründung | Alternativen |
|---|--------------|-------------|--------------|
| 1 | Kein Gameserver; Multiplayer über PeerJS/WebRTC | Schulprojekt: keine Hosting-Kosten, kein Betrieb, geringe Latenz durch P2P | WebSocket-Server, Firebase |
| 2 | Host-autoritative Runde | Ein Teilnehmer koordiniert Start, Live-Scores und Ergebnisse; kein Konsens nötig | Full-Mesh-Sync |
| 3 | Deterministische Charts aus Seed | Nur 32 Bit müssen übertragen werden; alle spielen exakt dasselbe Chart | Chart-Verschickung (größere Payload) |
| 4 | Prozeduraler Song "Neon Pulse" | Keine Lizenz-/Urheberrechtsprobleme; kleine Payload | Lizenzmusik einbetten |
| 5 | Three.js für 3D | Bewährt, genügt für 9 Pads + Notes; liegt als lokales ES-Modul in vendor/ | Barebones-Canvas2D, Babylon |
| 6 | Kein Node.js, kein npm, kein Build-Tool | Schulrechner ohne Node; direkt editierbares Browser-JS, kein Installationsschritt; Three.js/PeerJS lokal statt CDN | Vite, Webpack, CDN-Imports |
| 7 | .rhm-Import nur im RAM | Vermeidet dauerhaftes Kopieren fremder Songs; Umsetzung blieb schlank | IndexedDB-Cache, Upload-Server |
| 8 | Import nur solo | Fremde Audiodateien werden nicht übers Netz verschickt | Audio-Streaming an Gäste |
| 9 | Kein zusätzliches ZIP-Paket | Modernes DecompressionStream (deflate-raw) reicht; weniger Angriffsfläche | fflate, JSZip |
| 10 | Bestenliste in localStorage | Datenschutzfreundlich, kein Backend; Schul-Kontext | Server-Leaderboard |
| 11 | UI-Sprache Deutsch | Zielgruppe ist das Schulprojekt | i18n-System |
| 12 | start.bat + serve.ps1 statt Anleitung-only | Ein-Klick-Start auf Windows ohne Zusatzsoftware; PowerShell ist vorinstalliert; TcpListener braucht keine Adminrechte | Nur manuelle Server-Anleitung |
| 13 | Parser-Test ohne Test-Framework | tests/test-rhm.mjs nutzt nur Browser-APIs (Blob, CompressionStream, DecompressionStream, Response) und läuft in Deno 2 | Vitest, Jest (benötigen Node) |
| 14 | CI-Status auf eigenem Branch | Der letzte CI-Lauf inkl. Logs ist per API/MCP unter ci-status.json lesbar, ohne main mit Status-Commits zu füllen | Badge auf main, kein Reporting |
| 15 | CI ohne Node.js/npm | GitHub Actions mit Deno 2, pwsh und Windows-PowerShell-Smoke-Test; nur Werkzeuge, die zum Projekt passen | Node-basierte CI |
| 16 | Bibliotheken lokal statt CDN | Offline-/Schulnetz-tauglich, keine Drittanbieter-Anfragen zur Laufzeit; PeerJS als UMD global, Three.js als ES-Modul | CDN, Import Maps von unpkg |
| 17 | Hover-Gameplay ohne Klicken/Tastatur | Rhythia-Prinzip 1:1: Zeiger auf das Feld genügt, Treffer werden automatisch im Timing-Fenster ausgelöst; eingebauter Song ohne Akkorde | Klick-/Tastatur-Steuerung wie zuvor |

## Bewusst nicht (yet) umgesetzt

- Autoplay-Policy-Workaround für Hintergrund-Tabs
- SSPM v1/v2-Binärparsing (nur aktuelles .rhm-ZIP)
- Cover-Anzeige importierter Maps
- Rematch-Voting unter Gästen (derzeit Host-Entscheidung)
