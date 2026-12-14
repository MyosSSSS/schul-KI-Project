import type { LobbyPlayer, NetStats, ResultEntry } from "../types";

export interface StartPayload {
  seed: number;
  countdown: number;
  songId: string;
}

export interface RemoteScore {
  id: string;
  name: string;
  stats: NetStats;
}

export type ClientMessage =
  | { t: "hello"; name: string }
  | { t: "ready"; ready: boolean }
  | { t: "progress"; stats: unknown }
  | { t: "finished"; stats: unknown };

export type HostMessage =
  | { t: "lobby"; players: LobbyPlayer[] }
  | ({ t: "start" } & StartPayload)
  | { t: "scores"; scores: RemoteScore[] }
  | { t: "results"; entries: ResultEntry[] }
  | { t: "error"; message: string };

export interface RoomEvents {
  onLobby: (players: LobbyPlayer[]) => void;
  onStart: (payload: StartPayload) => void;
  onScores: (scores: RemoteScore[]) => void;
  onResults: (entries: ResultEntry[]) => void;
  onError: (message: string) => void;
  onClosed: (message: string) => void;
}

export interface Room {
  readonly isHost: boolean;
  readonly selfId: string;
  readonly code: string;
  setReady: (ready: boolean) => void;
  startGame: (seed: number) => void;
  updateSelf: (stats: NetStats) => void;
  sendProgress: (stats: NetStats) => void;
  finishSelf: (stats: NetStats) => void;
  rematch: () => void;
  leave: () => void;
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function randomCode(length = 5): string {
  let result = "";
  for (let i = 0; i < length; i++) {
    result += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return result;
}

export function cleanName(raw: unknown): string {
  if (typeof raw !== "string") return "Spieler";
  const cleaned = raw
    .replace(/[^\p{L}\p{N} _-]/gu, "")
    .trim()
    .slice(0, 16);
  return cleaned.length >= 2 ? cleaned : "Spieler";
}

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

export function sanitizeStats(raw: unknown): NetStats {
  const data = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  return {
    score: Math.round(clampNumber(data.score, 0, 0, 99999999)),
    combo: Math.round(clampNumber(data.combo, 0, 0, 9999)),
    maxCombo: Math.round(clampNumber(data.maxCombo, 0, 0, 9999)),
    accuracy: clampNumber(data.accuracy, 100, 0, 100),
    health: clampNumber(data.health, 100, 0, 100),
    progress: clampNumber(data.progress, 0, 0, 1),
    failed: data.failed === true,
    finished: data.finished === true,
  };
}

export function emptyStats(): NetStats {
  return {
    score: 0,
    combo: 0,
    maxCombo: 0,
    accuracy: 100,
    health: 100,
    progress: 0,
    failed: false,
    finished: false,
  };
}

export function entryFromStats(id: string, name: string, raw: unknown): ResultEntry {
  const stats = sanitizeStats(raw);
  return {
    id,
    name: cleanName(name),
    score: stats.score,
    accuracy: stats.accuracy,
    maxCombo: stats.maxCombo,
    failed: stats.failed,
  };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
