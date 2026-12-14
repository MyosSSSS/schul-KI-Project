import type { Chart, ChartNote } from "../types";

/**
 * Parser für echte Rhythia-Maps (.rhm).
 *
 * Eine .rhm-Datei ist ein ZIP-Archiv mit den Einträgen "map" (JSON),
 * "audio" (rohe Audiodaten, meist MP3) und optional "cover" (Bild).
 * Siehe github.com/yo-ru/rhmParse für das Format.
 * Das Cover wird ignoriert, Audio und Notes werden verwendet.
 */

const SIG_LOCAL = 0x04034b50;
const SIG_CENTRAL = 0x02014b50;
const SIG_EOCD = 0x06054b50;
const SIG_EOCD64 = 0x06064b50;
const SIG_EOCD64_LOCATOR = 0x07064b50;

export interface RhmNote {
  time: number;
  x: number;
  y: number;
}

export interface RhmMap {
  title: string;
  songName: string;
  mappers: string[];
  durationSec: number;
  difficultyName: string;
  starRating: number;
  notes: RhmNote[];
}

export interface ParsedRhm {
  map: RhmMap;
  audio: Uint8Array;
}

interface ZipEntry {
  name: string;
  method: number;
  compSize: number;
  dataStart: number;
}

function u16(view: DataView, offset: number): number {
  return view.getUint16(offset, true);
}

function u32(view: DataView, offset: number): number {
  return view.getUint32(offset, true);
}

function u64(view: DataView, offset: number): number {
  return view.getUint32(offset, true) + view.getUint32(offset + 4, true) * 0x100000000;
}

function utf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

function findEocd(view: DataView, length: number): number {
  const min = Math.max(0, length - 22 - 65535);
  for (let i = length - 22; i >= min; i--) {
    if (u32(view, i) === SIG_EOCD) return i;
  }
  throw new Error("Kein gültiges ZIP-Archiv (.rhm erwartet).");
}

function readEntries(view: DataView, length: number): ZipEntry[] {
  const eocd = findEocd(view, length);
  let count = u16(view, eocd + 10);
  let cdOffset = u32(view, eocd + 16);

  // Minimaler ZIP64-Support für große Archive.
  if (count === 0xffff || cdOffset === 0xffffffff) {
    if (eocd >= 20 && u32(view, eocd - 20) === SIG_EOCD64_LOCATOR) {
      const eocd64 = u64(view, eocd - 12);
      if (u32(view, eocd64) === SIG_EOCD64) {
        count = u64(view, eocd64 + 32);
        cdOffset = u64(view, eocd64 + 48);
      }
    }
  }

  const entries: ZipEntry[] = [];
  let offset = cdOffset;
  for (let i = 0; i < count; i++) {
    if (offset + 46 > length || u32(view, offset) !== SIG_CENTRAL) break;

    const method = u16(view, offset + 10);
    const compSize = u32(view, offset + 20);
    const nameLen = u16(view, offset + 28);
    const extraLen = u16(view, offset + 30);
    const commentLen = u16(view, offset + 32);
    const localOffset = u32(view, offset + 42);
    const name = utf8(view.buffer as unknown as ArrayBuffer, 0) === "" ? "" : "";

    // Name aus den zentralen Verzeichnisbytes lesen.
    const nameBytes = new Uint8Array(view.buffer, view.byteOffset + offset + 46, nameLen);
    const entryName = utf8(nameBytes);

    if (localOffset + 30 <= length && u32(view, localOffset) === SIG_LOCAL) {
      const localNameLen = u16(view, localOffset + 26);
      const localExtraLen = u16(view, localOffset + 28);
      const dataStart = localOffset + 30 + localNameLen + localExtraLen;
      if (compSize !== 0xffffffff && dataStart + compSize <= length) {
        entries.push({ name: entryName, method, compSize, dataStart });
      }
    }

    offset += 46 + nameLen + extraLen + commentLen;
  }

  if (entries.length === 0) {
    throw new Error("Das ZIP-Archiv enthält keine lesbaren Einträge.");
  }
  return entries;
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("Dieser Browser unterstützt keine komprimierten ZIP-Einträge.");
  }
  const Ctor = DecompressionStream as unknown as new (format: string) => DecompressionStream;
  const copy = data.slice();
  const stream = new Blob([copy.buffer as ArrayBuffer])
    .stream()
    .pipeThrough(new Ctor("deflate-raw"));
  const buffer = await new Response(stream).arrayBuffer();
  return new Uint8Array(buffer);
}

function extractEntry(bytes: Uint8Array, entries: ZipEntry[], wanted: string): Uint8Array | null {
  for (const entry of entries) {
    if (entry.name.toLowerCase() !== wanted) continue;
    const raw = bytes.subarray(entry.dataStart, entry.dataStart + entry.compSize);
    if (entry.method === 0) return raw.slice();
    if (entry.method === 8) return inflateRaw(raw);
    throw new Error("Nicht unterstütztes ZIP-Komprimierungsverfahren.");
  }
  return null;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

function pickString(obj: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = obj[key];
    if (typeof value === "string") return value;
  }
  return "";
}

function pickNumber(obj: Record<string, unknown>, keys: string[]): number {
  for (const key of keys) {
    const value = obj[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
  }
  return 0;
}

function decodeMapJson(raw: Uint8Array): RhmMap {
  const data = asRecord(JSON.parse(utf8(raw)));

  const mappers: string[] = [];
  const rawMappers = data.Mappers ?? data.mappers;
  if (Array.isArray(rawMappers)) {
    for (const mapper of rawMappers) {
      if (typeof mapper === "string" && mapper.trim()) mappers.push(mapper.trim());
    }
  }

  const notes: RhmNote[] = [];
  const rawNotes = data.Notes ?? data.notes;
  if (Array.isArray(rawNotes)) {
    for (const item of rawNotes) {
      const note = asRecord(item);
      const time = pickNumber(note, ["Time", "time"]);
      const x = pickNumber(note, ["X", "x"]);
      const y = pickNumber(note, ["Y", "y"]);
      notes.push({ time, x, y });
    }
  }

  const durationMs = pickNumber(data, ["Duration", "duration"]);
  const starRating = pickNumber(data, ["StarRating", "starRating"]);
  const customDiff = pickString(data, ["CustomDifficultyName", "customDifficultyName"]);

  return {
    title: pickString(data, ["Title", "title"]),
    songName: pickString(data, ["SongName", "songName"]),
    mappers,
    durationSec: durationMs / 1000,
    difficultyName: customDiff,
    starRating,
    notes,
  };
}

/**
 * Parst die Bytes einer .rhm-Datei. Wirft eine Fehlermeldung auf Deutsch,
 * wenn die Datei kein gültiges Rhythia-Map-Archiv ist.
 */
export async function parseRhm(bytes: Uint8Array): Promise<ParsedRhm> {
  if (bytes.length < 22) throw new Error("Die Datei ist zu klein für eine .rhm-Map.");

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const entries = readEntries(view, bytes.byteLength);

  const mapRaw = extractEntry(bytes, entries, "map");
  if (!mapRaw) throw new Error("In der Map fehlt der 'map'-Eintrag.");

  const audio = extractEntry(bytes, entries, "audio");
  if (!audio) throw new Error("Die Map enthält keine Audiodatei.");

  const map = decodeMapJson(mapRaw);
  if (map.notes.length === 0) throw new Error("Die Map enthält keine Notes.");

  return { map, audio };
}

function dedupe(notes: ChartNote[]): ChartNote[] {
  const result: ChartNote[] = [];
  for (const note of notes) {
    const prev = result[result.length - 1];
    if (prev && prev.pad === note.pad && Math.abs(prev.time - note.time) < 0.001) continue;
    result.push(note);
  }
  return result;
}

/**
 * Wandelt eine geparste Rhythia-Map in ein PulseGrid-Chart um.
 * Die Sound-Space-Noten liegen auf einem 3x3-Grid (X/Y 0..2) und werden
 * direkt auf unsere 9 Pads gemappt; Bruchteile werden gerundet.
 */
export function chartFromRhm(map: RhmMap, fileName: string, audioDuration: number): Chart {
  const notes: ChartNote[] = [];
  for (const note of map.notes) {
    if (!Number.isFinite(note.time)) continue;
    const x = Math.min(2, Math.max(0, Math.round(note.x)));
    const y = Math.min(2, Math.max(0, Math.round(note.y)));
    notes.push({ time: note.time / 1000, pad: y * 3 + x });
  }
  notes.sort((a, b) => a.time - b.time || a.pad - b.pad);

  const last = notes.length > 0 ? notes[notes.length - 1]!.time : 0;
  const duration = Math.max(audioDuration || 0, map.durationSec || 0, last + 1);
  const title = map.title || map.songName || fileName.replace(/\.[^.]+$/, "") || "Importierte Map";

  return {
    id: "imported",
    title,
    bpm: 0,
    duration,
    seed: 0,
    notes: dedupe(notes),
    artist: map.mappers.join(", "),
    difficulty: map.difficultyName || (map.starRating > 0 ? map.starRating.toFixed(1) + " Sterne" : ""),
    source: "imported",
  };
}
