// Statische Projektpruefung fuer das reine Browser-Projekt (ohne Node/npm/Python).
// Laeuft mit Deno 2:  deno run --allow-read tests/check-project.mjs

const ROOT = new URL("../", import.meta.url);
const decoder = new TextDecoder();
const errors = [];

async function readText(rel) {
  const bytes = await Deno.readFile(new URL(rel, ROOT));
  return decoder.decode(bytes);
}

async function statSize(rel) {
  try {
    const info = await Deno.stat(new URL(rel, ROOT));
    return info.isFile ? info.size : -1;
  } catch {
    return -1;
  }
}

async function exists(rel) {
  try {
    await Deno.stat(new URL(rel, ROOT));
    return true;
  } catch {
    return false;
  }
}

async function walk(rel, visit) {
  try {
    for await (const entry of Deno.readDir(new URL(rel, ROOT))) {
      const child = rel.replace(/\/+$/, "") + "/" + entry.name;
      if (entry.isDirectory) {
        if (entry.name === ".git") continue;
        await walk(child, visit);
      } else if (entry.isFile) {
        await visit(child);
      }
    }
  } catch (error) {
    if (!(error instanceof Deno.errors.NotFound)) throw error;
  }
}

const allFiles = [];
await walk(".", async (path) => {
  allFiles.push(path.replace(/^\.\//, ""));
});

// 1) Pflichtdateien
const required = [
  "index.html", "start.bat", "serve.ps1", "README.md",
  "src/main.js", "src/style.css", "src/ui/app.js",
  "src/game/engine.js", "src/game/renderer.js", "src/game/rhm.js",
  "src/audio/synth.js", "src/net/peer.js", "src/net/protocol.js",
  "vendor/three.module.min.js", "vendor/peerjs.min.js",
  "docs/setup.md", "docs/architektur.md", "tests/test-rhm.mjs",
  "tests/ci-status.mjs", "tests/windows-smoke.ps1", ".github/workflows/ci.yml",
];
for (const rel of required) {
  const size = await statSize(rel);
  if (size < 0) errors.push("Fehlt: " + rel);
  else if (size < 100) errors.push("Zu klein (" + size + " Bytes): " + rel);
}
for (const [rel, min] of [["vendor/three.module.min.js", 500000], ["vendor/peerjs.min.js", 50000]]) {
  const size = await statSize(rel);
  if (size < min) errors.push("Vendor-Datei zu klein (< " + min + "): " + rel + " (" + size + ")");
}

// 2) Verbotene Altlasten
const forbidden = [
  "package.json", "package-lock.json", "bun.lock", "bun.lockb",
  "tsconfig.json", "vite.config.ts", "vite.config.js", "node_modules",
  "scripts/test-rhm.mjs", "tests/check-project.py",
  ".github/workflows/migrate.yml",
];
for (const rel of forbidden) {
  if (await exists(rel)) errors.push("Altlast noch vorhanden: " + rel);
}

// 3) Weder TypeScript- noch Python-Dateien im Projekt
for (const rel of allFiles) {
  if (rel.startsWith("src/") && (rel.endsWith(".ts") || rel.endsWith(".tsx"))) {
    errors.push("TypeScript-Datei noch vorhanden: " + rel);
  }
  if (rel.endsWith(".py")) errors.push("Python-Datei noch vorhanden: " + rel);
}

// 4) index.html: lokale Pfade
const index = await readText("index.html");
for (const needle of [
  'href="./src/style.css"',
  'src="./vendor/peerjs.min.js"',
  'type="module" src="./src/main.js"',
]) {
  if (!index.includes(needle)) errors.push("index.html: erwarteter Verweis fehlt: " + needle);
}
if (index.includes("main.ts")) errors.push("index.html verweist noch auf TypeScript");
if (/(?:src|href)="https?:\/\//.test(index)) errors.push("index.html laedt externe Skripte/Styles");

// 5) JS-Importe: nur relativ, Ziele vorhanden, keine .ts-Endung
const importRe = /(?:from\s+|import\s+)["']([^"']+)["']/g;
const moduleFiles = allFiles.filter((rel) => (rel.startsWith("src/") || rel.startsWith("tests/")) && (rel.endsWith(".js") || rel.endsWith(".mjs")));
for (const rel of moduleFiles) {
  const text = await readText(rel);
  for (const match of text.matchAll(importRe)) {
    const spec = match[1];
    if (!spec.startsWith(".")) {
      errors.push(rel + ": Bare-Import (nicht erlaubt): " + spec);
      continue;
    }
    if (spec.endsWith(".ts")) errors.push(rel + ": TS-Import: " + spec);
    const target = new URL(spec, new URL(rel, ROOT));
    try {
      const info = await Deno.stat(target);
      if (!info.isFile) errors.push(rel + ": Importziel ist keine Datei: " + spec);
    } catch {
      errors.push(rel + ": Importziel fehlt: " + spec);
    }
  }
}

// 6) start.bat / serve.ps1 / Smoke-Test duerfen Node/npm nicht mehr verwenden
for (const rel of ["start.bat", "serve.ps1", "tests/windows-smoke.ps1"]) {
  const text = (await readText(rel)).toLowerCase();
  if (/(?<![a-z])(node|npm|npx|yarn|pnpm)(?![a-z])/.test(text)) {
    errors.push(rel + " enthaelt noch Node/npm-Verweise");
  }
}

// 7) CI ohne Python
const ci = (await readText(".github/workflows/ci.yml")).toLowerCase();
if (ci.includes("python")) errors.push("ci.yml enthaelt noch Python-Verweise");

// 8) Vendor-Dateien wirken vollstaendig
const peer = await readText("vendor/peerjs.min.js");
if (!peer.includes("Peer")) errors.push("vendor/peerjs.min.js wirkt ungueltig");
const three = await readText("vendor/three.module.min.js");
if (!three.includes("REVISION")) errors.push("vendor/three.module.min.js wirkt ungueltig");

if (errors.length > 0) {
  console.log("Projektpruefung FEHLGESCHLAGEN:");
  for (const error of errors) console.log(" - " + error);
  Deno.exit(1);
}

console.log("Projektpruefung OK: " + moduleFiles.length + " JS-Dateien, " + allFiles.length + " Dateien insgesamt, keine Node/npm/Python-Altlasten, alle Importe lokal aufloesbar.");
