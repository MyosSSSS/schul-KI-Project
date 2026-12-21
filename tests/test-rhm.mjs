// Automatischer Parser-Test fuer echte Rhythia-Maps (.rhm).
// Baut im Speicher ein synthetisches ZIP-Archiv (map deflate-komprimiert,
// audio unkomprimiert, cover als Beifang) und prueft parseRhm/chartFromRhm.
// Laeuft mit Deno 2 oder jedem modernen Browser - nur Web-APIs, kein Node.

import { chartFromRhm, parseRhm } from "../src/game/rhm.js";

function fail(message) {
  throw new Error(message);
}

function assert(condition, message) {
  if (!condition) fail("Assertion fehlgeschlagen: " + message);
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    fail(label + ": erwartet " + JSON.stringify(expected) + ", erhalten " + JSON.stringify(actual));
  }
}

function assertDeepEqual(actual, expected, label) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) fail(label + ": erwartet " + e + ", erhalten " + a);
}

async function assertRejects(fn, pattern, label) {
  let error = null;
  try {
    await fn();
  } catch (caught) {
    error = caught;
  }
  if (!error) fail(label + ": Fehler erwartet, aber keiner geworfen.");
  const text = error instanceof Error ? error.message : String(error);
  if (!pattern.test(text)) fail(label + ": Fehlermeldung '" + text + "' passt nicht zu " + pattern);
}

function utf8(text) {
  return new TextEncoder().encode(text);
}

function concat() {
  let total = 0;
  for (let i = 0; i < arguments.length; i++) total += arguments[i].length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (let i = 0; i < arguments.length; i++) {
    out.set(arguments[i], offset);
    offset += arguments[i].length;
  }
  return out;
}

function u16(value) {
  const bytes = new Uint8Array(2);
  new DataView(bytes.buffer).setUint16(0, value, true);
  return bytes;
}

function u32(value) {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value >>> 0, true);
  return bytes;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

async function deflateRaw(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  const buffer = await new Response(stream).arrayBuffer();
  return new Uint8Array(buffer);
}

async function makeZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const name = utf8(entry.name);
    const data = entry.data;
    const method = entry.method;
    const compressed = method === 8 ? await deflateRaw(data) : data;
    const checksum = crc32(data);

    const local = concat(
      u32(0x04034b50), u16(20), u16(0), u16(method), u16(0), u16(0),
      u32(checksum), u32(compressed.length), u32(data.length),
      u16(name.length), u16(0), name, compressed,
    );
    localParts.push(local);

    const central = concat(
      u32(0x02014b50), u16(20), u16(20), u16(0), u16(method), u16(0), u16(0),
      u32(checksum), u32(compressed.length), u32(data.length),
      u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset), name,
    );
    centralParts.push(central);
    offset += local.length;
  }

  const central = concat.apply(null, centralParts);
  const eocd = concat(
    u32(0x06054b50), u16(0), u16(0), u16(entries.length), u16(entries.length),
    u32(central.length), u32(offset), u16(0),
  );
  return concat.apply(null, localParts.concat([central, eocd]));
}

const mapJson = {
  OnlineId: null,
  OnlineStatus: null,
  LegacyId: "test-map",
  SongName: "Test Song",
  Mappers: ["Tester"],
  Title: "Test Map",
  Duration: 12000,
  Difficulty: 2,
  CustomDifficultyName: "Test Hard",
  StarRating: 4.5,
  Notes: [
    { Time: 0, X: 0, Y: 0 },
    { Time: 500, X: 1, Y: 0 },
    { Time: 500, X: 1, Y: 0 },
    { Time: 1000, X: 2, Y: 2 },
    { Time: 1500, X: 0.6, Y: 1.4 },
  ],
  AudioFileName: "audio.mp3",
  ImagePath: null,
};

const mapBytes = utf8(JSON.stringify(mapJson));
const audioBytes = new Uint8Array(256);
for (let i = 0; i < audioBytes.length; i++) audioBytes[i] = i;

const archive = await makeZip([
  { name: "map", data: mapBytes, method: 8 },
  { name: "audio", data: audioBytes, method: 0 },
  { name: "cover", data: new Uint8Array([1, 2, 3]), method: 0 },
]);

const parsed = await parseRhm(archive);
assertEqual(parsed.map.title, "Test Map", "Titel");
assertDeepEqual(parsed.map.mappers, ["Tester"], "Mapper");
assertEqual(parsed.map.durationSec, 12, "Dauer");
assertEqual(parsed.map.difficultyName, "Test Hard", "Schwierigkeit");
assertEqual(parsed.map.notes.length, 5, "Notenanzahl in der Map");
assertDeepEqual(Array.from(parsed.audio), Array.from(audioBytes), "Audio bytes");

const chart = chartFromRhm(parsed.map, "test.rhm", 12);
assertEqual(chart.id, "imported", "Chart-ID");
assertEqual(chart.title, "Test Map", "Chart-Titel");
assertEqual(chart.artist, "Tester", "Chart-Artist");
assertEqual(chart.difficulty, "Test Hard", "Chart-Schwierigkeit");
assertEqual(chart.bpm, 0, "Chart-BPM");
assertEqual(chart.source, "imported", "Chart-Quelle");
assertEqual(chart.duration, 12, "Chart-Dauer");
assertDeepEqual(chart.notes.map((note) => note.time), [0, 0.5, 1, 1.5], "Noten-Zeiten");
assertDeepEqual(chart.notes.map((note) => note.pad), [0, 1, 8, 4], "Noten-Pads");
assertEqual(chart.notes.length, 4, "Doppelte Note wurde entfernt");

// Ohne Map-Dauer gilt: Dauer = max(Audiolaenge, letzte Note + 1 s).
const shortChart = chartFromRhm({ ...parsed.map, durationSec: 0 }, "test.rhm", 2);
assertEqual(shortChart.duration, 2.5, "Dauer aus letzter Note");

// Eine laengere deklarierte Map-Dauer gewinnt gegenueber Audio und letzter Note.
assertEqual(chartFromRhm(parsed.map, "test.rhm", 2).duration, 12, "Map-Dauer gewinnt");

// Fehlerfaelle
await assertRejects(() => parseRhm(new Uint8Array([1, 2, 3])), /zu klein/, "zu kleine Datei");

const noAudio = await makeZip([{ name: "map", data: mapBytes, method: 8 }]);
await assertRejects(() => parseRhm(noAudio), /Audiodatei/, "fehlende Audiodatei");

const emptyMapBytes = utf8(JSON.stringify({ ...mapJson, Notes: [] }));
const noNotes = await makeZip([
  { name: "map", data: emptyMapBytes, method: 8 },
  { name: "audio", data: audioBytes, method: 0 },
]);
await assertRejects(() => parseRhm(noNotes), /keine Notes/, "leere Notenliste");

const badMethod = await makeZip([{ name: "map", data: mapBytes, method: 0 }]);
const badView = new DataView(badMethod.buffer, badMethod.byteOffset, badMethod.byteLength);
badView.setUint16(8, 9, true);
let centralOffset = -1;
for (let i = 0; i + 4 <= badMethod.length; i++) {
  if (badMethod[i] === 0x50 && badMethod[i + 1] === 0x4b && badMethod[i + 2] === 0x01 && badMethod[i + 3] === 0x02) {
    centralOffset = i;
    break;
  }
}
assert(centralOffset >= 0, "Central Directory gefunden");
badView.setUint16(centralOffset + 10, 9, true);
await assertRejects(() => parseRhm(badMethod), /Komprimierungsverfahren/, "unbekanntes Kompressionsverfahren");

console.log("rhm-Test OK: " + chart.title + " - " + chart.notes.length + " Notes, " + chart.duration + " s");
