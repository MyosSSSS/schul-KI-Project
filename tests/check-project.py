#!/usr/bin/env python3
"""Statische Pruefung fuer das reine Browser-Projekt (ohne Node/npm)."""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
errors = []


def require_file(rel, min_size=1):
    path = ROOT / rel
    if not path.is_file():
        errors.append("Fehlt: " + rel)
    elif path.stat().st_size < min_size:
        errors.append("Zu klein (" + str(path.stat().st_size) + " Bytes): " + rel)
    return path


for rel in [
    "index.html", "start.bat", "serve.ps1", "README.md",
    "src/main.js", "src/style.css", "src/ui/app.js",
    "src/game/engine.js", "src/game/renderer.js", "src/game/rhm.js",
    "src/audio/synth.js", "src/net/peer.js", "src/net/protocol.js",
    "vendor/three.module.min.js", "vendor/peerjs.min.js",
    "docs/setup.md", "docs/architektur.md", "tests/test-rhm.mjs",
    "tests/windows-smoke.ps1", ".github/workflows/ci.yml",
]:
    require_file(rel, 100)
require_file("vendor/three.module.min.js", 500000)
require_file("vendor/peerjs.min.js", 50000)

# Verbotene Altlasten (Node/npm/Bundler)
for rel in [
    "package.json", "package-lock.json", "bun.lock", "bun.lockb",
    "tsconfig.json", "vite.config.ts", "vite.config.js", "node_modules",
    "scripts/test-rhm.mjs", ".github/workflows/migrate.yml",
]:
    if (ROOT / rel).exists():
        errors.append("Altlast noch vorhanden: " + rel)

# Keine TypeScript-Quellen mehr
for path in sorted((ROOT / "src").rglob("*.ts")) + sorted((ROOT / "src").rglob("*.tsx")):
    errors.append("TypeScript-Datei noch vorhanden: " + path.relative_to(ROOT).as_posix())

# index.html: lokale Pfade und Reihenfolge
index = (ROOT / "index.html").read_text(encoding="utf-8")
for needle in [
    'href="./src/style.css"',
    'src="./vendor/peerjs.min.js"',
    'type="module" src="./src/main.js"',
]:
    if needle not in index:
        errors.append("index.html: erwarteter Verweis fehlt: " + needle)
if "main.ts" in index:
    errors.append("index.html verweist noch auf TypeScript")
if re.search(r'(?:src|href)="https?://', index):
    errors.append("index.html laedt externe Skripte/Styles (soll lokal sein)")

# JS-Importe pruefen (relativ, Zieldatei existiert, keine .ts-Endung)
import_re = re.compile(r'(?:from\s+|import\s+)["\']([^"\']+)["\']')
module_files = sorted(list((ROOT / "src").rglob("*.js")) + list((ROOT / "tests").rglob("*.mjs")))
for path in module_files:
    text = path.read_text(encoding="utf-8")
    for spec in import_re.findall(text):
        if spec.startswith("."):
            target = (path.parent / spec).resolve()
            if not target.exists():
                errors.append(path.relative_to(ROOT).as_posix() + ": Importziel fehlt: " + spec)
            if spec.endswith(".ts"):
                errors.append(path.relative_to(ROOT).as_posix() + ": TS-Import: " + spec)
        else:
            errors.append(path.relative_to(ROOT).as_posix() + ": Bare-Import (nicht erlaubt): " + spec)

# start.bat / serve.ps1 / Smoke-Test: kein Node/npm mehr
for rel in ["start.bat", "serve.ps1", "tests/windows-smoke.ps1"]:
    path = ROOT / rel
    if path.is_file():
        text = path.read_text(encoding="utf-8", errors="replace").lower()
        if re.search(r"(?<![a-z])(node|npm|npx|yarn|pnpm)(?![a-z])", text):
            errors.append(rel + " enthaelt noch Node/npm-Verweise")

# Vendor-Dateien muessen vollstaendig wirken
peer = (ROOT / "vendor/peerjs.min.js").read_text(encoding="utf-8", errors="replace")
if "Peer" not in peer:
    errors.append("vendor/peerjs.min.js sieht ungueltig aus")
three = (ROOT / "vendor/three.module.min.js").read_text(encoding="utf-8", errors="replace")
if "REVISION" not in three:
    errors.append("vendor/three.module.min.js sieht ungueltig aus")

if errors:
    print("Projektpruefung FEHLGESCHLAGEN:")
    for error in errors:
        print(" - " + error)
    sys.exit(1)

print("Projektpruefung OK: " + str(len(module_files)) + " JS-Dateien, keine Node/npm-Altlasten, alle Importe lokal aufloesbar.")
