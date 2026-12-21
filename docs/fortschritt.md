# Fortschritt

## Erledigt

- [x] Repository-Setup: package.json, tsconfig, Vite, .gitignore, LICENSE
- [x] Kern-Typen (Chart, RunStats, NetStats, LobbyPlayer, ResultEntry)
- [x] Deterministische Chart-Generierung (mulberry32, Patterns, Sektionen)
- [x] Prozeduraler Song "Neon Pulse" (Kick/Snare/Hats/Bass/Pads/Lead + Delay)
- [x] 3D-Renderer: 9 Pads, fallende Würfel, Glow, Sternenfeld, Kamera-Shake
- [x] Eingabe: QWE/ASD/ZXC, Nummernblock, Maus/Touch per Raycast
- [x] Engine: Countdown, sample-genau Timing, Miss-Erkennung, Fail/Finish
- [x] Scoring: Windows, Combo-Multiplikator, Leben, Grades
- [x] Multiplayer: HostRoom/GuestRoom (PeerJS), Lobby, Ready, Start, Rematch
- [x] Live-Sync: Score-Broadcast alle 200 ms, Ergebnisverteilung, Timeout
- [x] UI: Menu, Lobby, HUD, Judge-Feedback, Countdown, Toasts, Ergebnisse
- [x] style.css: komplettes Neon-Theme, responsive
- [x] **Live-Rangliste im Song** (sortiert, inkl. eigener Position, HP-Balken)
- [x] **Lokale Bestenliste** (Top-10 im Menu, Löschen, Top-3-Hervorhebung)
- [x] **Rhythia-Import**: .rhm-ZIP-Parser, RAM-Liste, ImportedTrack, Solo-Start
- [x] start.bat (npm-Check, Install, Dev-Server, Browser-Autostart)
- [x] README + docs/ (Setup, Gameplay, Multiplayer, Import, Bestenliste,
      Architektur, Entscheidungen, Fortschritt)
- [x] Parser-Test (scripts/test-rhm.mjs) mit synthetischem .rhm-ZIP
- [x] CI: install, typecheck, Parser-Test und build bei jedem Push
- [x] CI-Statusdatei auf dem Branch ci-status (per API/MCP lesbar)

## Offen / Ideen

- [ ] Audio-Kalibrierungsoption (Input-Latenz) für importierte Maps
- [ ] SSPM-v2-Binär-Support
- [ ] Cover-Anzeige im Map-List-Item
- [ ] Rematch-Abstimmung der Gäste
- [ ] Optionaler GitHub-Pages-Deploy (benötigt privates Repo mit Pro-Plan)
