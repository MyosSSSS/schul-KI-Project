// Automatischer Parser-Test fuer echte Rhythia-Maps (.rhm).
// Baut im Speicher ein synthetisches ZIP-Archiv (map deflate-komprimiert,
// audio unkomprimiert, cover als Beifang) und prueft parseRhm/chartFromRhm.
// Laeuft mit Node 22.18+ oder 24 dank nativem Type-Stripping, ohne Framework.
import assert from "node:assert/strict";
import { crc32, deflateRawSync } from "node:zlib";
import { chartFromRhm, parseRhm } from "../src/game/rhm.ts";

function u16(value) {
  const buffer = Buffer.alloc(2);
  buffer.writeUInt16LE(value);
  return buffer;
}

function u32(value) {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32LE(value >>> 0);
  return buffer;
}

function makeZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const entry of entries) {
    const name = Buffer.from(entry.name, "utf8");
    const data = Buffer.from(entry.data);
    const method = entry.method;
    const compressed = method === 8 ? deflateRawSync(data) : data;
    const checksum = crc32(data);

    const local = Buffer.concat([
      u32(0x04034b50), u16(20), u16(0), u16(method), u16(0), u16(0),
      u32(checksum), u32(compressed.length), u32(data.length),
      u16(name.length), u16(0), name, compressed,
    ]);
    localParts.push(local);

    const central = Buffer.concat([
      u32(0x02014b50), u16(20), u16(20), u16(0), u16(method), u16(0), u16(0),
      u32(checksum), u32(compressed.length), u32(data.length),
      u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset), name,
    ]);
    centralParts.push(central);
    offset += local.length;
  }

  const central = Buffer.concat(centralParts);
  const eocd = Buffer.concat([
    u32(0x06054b50), u16(0), u16(0), u16(entries.length), u16(entries.length),
    u32(central.length), u32(offset), u16(0),
  ]);
  return Buffer.concat([...localParts, central, eocd]);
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

const audioBytes = Buffer.from(Array.from({ length: 256 }, (_, index) => index));
const archive = makeZip([
  { name: "map", data: Buffer.from(JSON.stringify(mapJson), "utf8"), method: 8 },
  { name: "audio", data: audioBytes, method: 0 },
  { name: "cover", data: Buffer.from([1, 2, 3]), method: 0 },
]);

const parsed = await parseRhm(new Uint8Array(archive));
assert.equal(parsed.map.title, "Test Map");
assert.deepEqual(parsed.map.mappers, ["Tester"]);
assert.equal(parsed.map.durationSec, 12);
assert.equal(parsed.map.difficultyName, "Test Hard");
assert.equal(parsed.map.notes.length, 5);
assert.deepEqual(Array.from(parsed.audio), Array.from(audioBytes));

const chart = chartFromRhm(parsed.map, "test.rhm", 12);
assert.equal(chart.id, "imported");
assert.equal(chart.title, "Test Map");
assert.equal(chart.artist, "Tester");
assert.equal(chart.difficulty, "Test Hard");
assert.equal(chart.bpm, 0);
assert.equal(chart.source, "imported");
assert.equal(chart.duration, 12);
assert.deepEqual(chart.notes.map((note) => note.time), [0, 0.5, 1, 1.5]);
assert.deepEqual(chart.notes.map((note) => note.pad), [0, 1, 8, 4]);
// Die doppelte Note bei 500 ms wurde entfernt (5 Notes in der Map, 4 im Chart).
assert.equal(chart.notes.length, 4);

// Ohne Map-Dauer gilt: Dauer = max(Audiolänge, letzte Note + 1 s).
const shortChart = chartFromRhm({ ...parsed.map, durationSec: 0 }, "test.rhm", 2);
assert.equal(shortChart.duration, 2.5);

// Eine längere deklarierte Map-Dauer gewinnt gegenüber Audio und letzter Note.
assert.equal(chartFromRhm(parsed.map, "test.rhm", 2).duration, 12);

// Fehlerfälle
await assert.rejects(() => parseRhm(new Uint8Array([1, 2, 3])), /zu klein/);

const noAudio = makeZip([{ name: "map", data: Buffer.from(JSON.stringify(mapJson), "utf8"), method: 8 }]);
await assert.rejects(() => parseRhm(new Uint8Array(noAudio)), /Audiodatei/);

const emptyMap = { ...mapJson, Notes: [] };
const noNotes = makeZip([
  { name: "map", data: Buffer.from(JSON.stringify(emptyMap), "utf8"), method: 8 },
  { name: "audio", data: audioBytes, method: 0 },
]);
await assert.rejects(() => parseRhm(new Uint8Array(noNotes)), /keine Notes/);

// Unbekanntes Komprimierungsverfahren (method 9)
const badMethod = makeZip([{ name: "map", data: Buffer.from(JSON.stringify(mapJson), "utf8"), method: 0 }]);
{
  const view = new DataView(badMethod.buffer, badMethod.byteOffset, badMethod.byteLength);
  // Methode im Local Header (Offset 8) und Central Directory (Offset +10) auf 9 setzen.
  view.setUint16(8, 9, true);
  const centralOffset = badMethod.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  view.setUint16(centralOffset + 10, 9, true);
  await assert.rejects(() => parseRhm(new Uint8Array(badMethod)), /Komprimierungsverfahren/);
}

console.log("rhm-Test OK:", chart.title, "-", chart.notes.length, "Notes,", chart.duration + " s");
