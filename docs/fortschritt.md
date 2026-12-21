# Fortschritt

## Erledigt

- [x] Repository-Setup: .gitignore, LICENSE
- [x] Datenformen (Chart, RunStats, NetStats, LobbyPlayer, ResultEntry)
- [x] Deterministische Chart-Generierung (mulberry32, Patterns, Sektionen)
- [x] Prozeduraler Song "Neon Pulse" (Kick/Snare/Hats/Bass/Pads/Lead + Delay)
- [x] 3D-Renderer: 9 Pads, fallende Würfel, Glow, Sternenfeld, Kamera-Shake
- [x] Eingabe: Hover per Maus/Touch (Raycast aufs 3D-Feld, kein Klicken – Rhythia-Prinzip)
- [x] Hover-Highlight auf dem aktiven Feld, Crosshair-Cursor, eingebauter Song ohne Akkorde
- [x] Engine: Countdown, sample-genau Timing, Miss-Erkennung, Fail/Finish
- [x] Scoring: Windows, Combo-Multiplikator, Leben, Grades
- [x] Multiplayer: HostRoom/GuestRoom (PeerJS), Lobby, Ready, Start, Rematch
- [x] Live-Sync: Score-Broadcast alle 200 ms, Ergebnisverteilung, Timeout
- [x] UI: Menü, Lobby, HUD, Judge-Feedback, Countdown, Toasts, Ergebnisse
- [x] style.css: komplettes Neon-Theme, responsiv
- [x] **Live-Rangliste im Song** (sortiert, inkl. eigener Position, HP-Balken)
- [x] **Lokale Bestenliste** (Top-10 im Menü, Löschen, Top-3-Hervorhebung)
- [x] **Rhythia-Import**: .rhm-ZIP-Parser, RAM-Liste, ImportedTrack, Solo-Start
- [x] **Umstellung auf reines Browser-JavaScript**: keine TypeScript-Quellen, kein Build-Schritt, Three.js und PeerJS lokal in vendor/
- [x] **start.bat + serve.ps1**: PowerShell-Server ohne Node/npm, öffnet den Browser automatisch
- [x] README + docs/ (Setup, Gameplay, Multiplayer, Import, Bestenliste,
      Architektur, Entscheidungen, Fortschritt)
- [x] Parser-Test (tests/test-rhm.mjs) mit synthetischem .rhm-ZIP, nur Browser-APIs
- [x] Projektprüfung (tests/check-project.mjs) in Deno
- [x] **CI ohne Node/npm**: Deno 2 (Parser-Test, deno check, Projektprüfung),
      pwsh-Syntaxprüfung und Windows-Smoke-Test des Servers
- [x] CI-Statusdatei auf dem Branch ci-status (per API/MCP lesbar)
- [x] Windows-Smoke-Status auf dem Branch ci-windows-status

## Offen / Ideen

- [ ] Audio-Kalibrierungsoption (Input-Latenz) für importierte Maps
- [ ] SSPM-v2-Binär-Support
- [ ] Cover-Anzeige im Map-List-Item
- [ ] Rematch-Abstimmung der Gäste
- [ ] Optionaler GitHub-Pages-Deploy (benötigt privates Repo mit Pro-Plan)
