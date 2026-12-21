// Baut die ci-status.json aus Umgebungsvariablen und Logdateien (Deno, kein Python/Node).
// Aufruf: deno run --allow-env --allow-read --allow-write tests/ci-status.mjs <ausgabedatei>

const out = Deno.args[0];
if (!out) {
  console.error("Ausgabedatei fehlt.");
  Deno.exit(1);
}

const logNames = ["rhmtest", "jscheck", "structure", "pssyntax"];
const logs = {};
for (const name of logNames) {
  try {
    const text = await Deno.readTextFile("ci-" + name + ".log");
    logs[name] = text.slice(-15000);
  } catch {
    logs[name] = "";
  }
}

const status = {
  commit: Deno.env.get("COMMIT") ?? "",
  deno: Deno.env.get("DENO_OUTCOME") ?? "",
  rhmtest: Deno.env.get("RHMTEST_OUTCOME") ?? "",
  jscheck: Deno.env.get("JSCHECK_OUTCOME") ?? "",
  structure: Deno.env.get("STRUCTURE_OUTCOME") ?? "",
  pssyntax: Deno.env.get("PSSYNTAX_OUTCOME") ?? "",
  time: new Date().toISOString(),
  logs,
};

await Deno.writeTextFile(out, JSON.stringify(status, null, 2));
console.log("CI-Status geschrieben: " + out);
