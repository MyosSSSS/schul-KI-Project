import Peer, { type DataConnection } from "peerjs";
import { SONG } from "../game/song";
import type { LobbyPlayer, NetStats, ResultEntry } from "../types";
import {
  cleanName,
  emptyStats,
  entryFromStats,
  isRecord,
  randomCode,
  sanitizeStats,
  type ClientMessage,
  type HostMessage,
  type RemoteScore,
  type Room,
  type RoomEvents,
  type StartPayload,
} from "./protocol";

const MAX_PLAYERS = 8;

function peerErrorType(error: unknown): string {
  if (isRecord(error) && typeof error.type === "string") return error.type;
  return "";
}

function peerErrorMessage(error: unknown): string {
  const type = peerErrorType(error);
  switch (type) {
    case "peer-unavailable":
      return "Raum nicht gefunden. Prüfe den Code.";
    case "network":
      return "Netzwerkfehler: Der PeerJS-Server ist nicht erreichbar.";
    case "server-error":
      return "Der PeerJS-Server meldet einen Fehler.";
    case "unavailable-id":
      return "Dieser Raumcode ist bereits vergeben.";
    case "browser-incompatible":
      return "Dieser Browser unterstützt WebRTC nicht.";
    default:
      break;
  }
  if (error instanceof Error && error.message) return error.message;
  return "Unbekannter Netzwerkfehler.";
}

function openPeer(id?: string): Promise<Peer> {
  return new Promise<Peer>((resolve, reject) => {
    let peer: Peer;
    try {
      peer = id ? new Peer(id) : new Peer();
    } catch (error) {
      reject(error instanceof Error ? error : new Error("PeerJS konnte nicht gestartet werden."));
      return;
    }

    let settled = false;
    let timer = 0;

    const finish = (error: Error | null): void => {
      if (settled) return;
      settled = true;
      if (timer) window.clearTimeout(timer);
      peer.off("open", onOpen);
      peer.off("error", onError);
      if (error) {
        try {
          peer.destroy();
        } catch {
          // Peer ist bereits geschlossen.
        }
        reject(error);
      } else {
        resolve(peer);
      }
    };

    const onOpen = (): void => finish(null);
    const onError = (error: unknown): void => finish(new Error(peerErrorMessage(error)));

    peer.on("open", onOpen);
    peer.on("error", onError);
    timer = window.setTimeout(() => finish(new Error("PeerJS-Zeitüberschreitung.")), 15000);
  });
}

function parsePlayers(value: unknown): LobbyPlayer[] {
  if (!Array.isArray(value)) return [];
  const players: LobbyPlayer[] = [];
  for (const entry of value) {
    if (!isRecord(entry) || typeof entry.id !== "string") continue;
    players.push({
      id: entry.id,
      name: cleanName(entry.name),
      isHost: entry.isHost === true,
      ready: entry.ready === true,
    });
  }
  return players;
}

function parseScores(value: unknown): RemoteScore[] {
  if (!Array.isArray(value)) return [];
  const scores: RemoteScore[] = [];
  for (const entry of value) {
    if (!isRecord(entry) || typeof entry.id !== "string") continue;
    scores.push({
      id: entry.id,
      name: cleanName(entry.name),
      stats: sanitizeStats(entry.stats),
    });
  }
  return scores;
}

function parseEntries(value: unknown): ResultEntry[] {
  if (!Array.isArray(value)) return [];
  const entries: ResultEntry[] = [];
  for (const entry of value) {
    if (!isRecord(entry) || typeof entry.id !== "string") continue;
    entries.push({
      id: entry.id,
      name: cleanName(entry.name),
      score: typeof entry.score === "number" ? Math.max(0, Math.round(entry.score)) : 0,
      accuracy: typeof entry.accuracy === "number" ? Math.min(100, Math.max(0, entry.accuracy)) : 0,
      maxCombo: typeof entry.maxCombo === "number" ? Math.max(0, Math.round(entry.maxCombo)) : 0,
      failed: entry.failed === true,
    });
  }
  return entries;
}

export class HostRoom implements Room {
  readonly isHost = true;
  selfId = "";
  code = "";

  private readonly name: string;
  private readonly events: RoomEvents;
  private peer: Peer | null = null;
  private readonly conns = new Map<string, DataConnection>();
  private readonly players = new Map<string, LobbyPlayer>();
  private readonly progress = new Map<string, NetStats>();
  private readonly finished = new Map<string, ResultEntry>();
  private selfStats: NetStats | null = null;
  private playing = false;
  private closed = false;
  private scoreTimer: number | null = null;
  private finishTimer: number | null = null;
  private startTimer: number | null = null;

  constructor(name: string, events: RoomEvents) {
    this.name = cleanName(name);
    this.events = events;
  }

  async host(): Promise<string> {
    const peer = await this.createPeerWithCode();
    this.peer = peer;
    this.selfId = peer.id;

    this.players.set(this.selfId, {
      id: this.selfId,
      name: this.name,
      isHost: true,
      ready: true,
    });

    peer.on("connection", (connection) => this.attach(connection));
    peer.on("error", (error) => this.events.onError(peerErrorMessage(error)));
    peer.on("disconnected", () => {
      if (this.closed) return;
      try {
        peer.reconnect();
      } catch {
        this.events.onError("Verbindung zum PeerJS-Server verloren.");
      }
    });

    this.publishLobby();
    return this.code;
  }

  private async createPeerWithCode(): Promise<Peer> {
    for (let attempt = 0; attempt < 6; attempt++) {
      const code = randomCode();
      try {
        const peer = await openPeer("pg-" + code);
        this.code = code;
        return peer;
      } catch (error) {
        if (peerErrorType(error) === "unavailable-id") continue;
        throw error;
      }
    }
    throw new Error("Es konnte kein freier Raumcode erzeugt werden.");
  }

  private attach(connection: DataConnection): void {
    connection.on("data", (raw: unknown) => this.handleGuestMessage(connection, raw));
    connection.on("close", () => this.removeGuest(connection.peer));
    connection.on("error", () => this.removeGuest(connection.peer));
  }

  private handleGuestMessage(connection: DataConnection, raw: unknown): void {
    if (!isRecord(raw) || typeof raw.t !== "string") return;
    const message = raw as unknown as ClientMessage;

    switch (message.t) {
      case "hello": {
        if (this.conns.has(connection.peer)) return;
        if (this.players.size >= MAX_PLAYERS) {
          this.sendTo(connection, { t: "error", message: "Der Raum ist voll." });
          window.setTimeout(() => connection.close(), 300);
          return;
        }
        const player: LobbyPlayer = {
          id: connection.peer,
          name: cleanName(message.name),
          isHost: false,
          ready: false,
        };
        this.conns.set(connection.peer, connection);
        this.players.set(connection.peer, player);
        this.publishLobby();
        break;
      }
      case "ready": {
        const player = this.players.get(connection.peer);
        if (!player || player.isHost) return;
        player.ready = message.ready === true;
        this.publishLobby();
        break;
      }
      case "progress": {
        if (!this.playing) return;
        this.progress.set(connection.peer, sanitizeStats(message.stats));
        break;
      }
      case "finished": {
        if (!this.playing) return;
        const player = this.players.get(connection.peer);
        if (!player) return;
        const stats = sanitizeStats(message.stats);
        stats.finished = true;
        this.progress.set(connection.peer, stats);
        this.finished.set(connection.peer, entryFromStats(connection.peer, player.name, stats));
        this.maybeFinish();
        break;
      }
      default:
        break;
    }
  }

  private removeGuest(id: string): void {
    if (!this.conns.has(id) && !this.players.has(id)) return;
    this.conns.delete(id);
    this.players.delete(id);
    this.progress.delete(id);
    this.finished.delete(id);

    if (this.playing) {
      this.broadcastScores();
      this.maybeFinish();
    } else {
      this.publishLobby();
    }
  }

  private sendTo(connection: DataConnection, message: HostMessage): void {
    if (!connection.open) return;
    try {
      connection.send(message);
    } catch {
      // Verbindung wurde in der Zwischenzeit geschlossen.
    }
  }

  private sendAll(message: HostMessage): void {
    for (const connection of this.conns.values()) {
      this.sendTo(connection, message);
    }
  }

  private playersArray(): LobbyPlayer[] {
    return Array.from(this.players.values(), (player) => ({ ...player }));
  }

  private publishLobby(): void {
    const players = this.playersArray();
    this.sendAll({ t: "lobby", players });
    this.events.onLobby(players);
  }

  setReady(): void {
    // Der Host ist immer bereit.
  }

  startGame(seed: number): void {
    if (this.playing || this.closed || !this.peer) return;
    this.playing = true;
    this.finished.clear();
    this.progress.clear();
    this.selfStats = null;

    const payload: StartPayload = {
      seed: seed >>> 0 || 1,
      countdown: 3800,
      songId: SONG.id,
    };

    this.sendAll({ t: "start", ...payload });
    this.scoreTimer = window.setInterval(() => this.broadcastScores(), 200);
    this.startTimer = window.setTimeout(() => {
      this.startTimer = null;
      if (!this.closed) this.events.onStart(payload);
    }, 150);
  }

  updateSelf(stats: NetStats): void {
    if (!this.playing) return;
    this.selfStats = sanitizeStats(stats);
  }

  finishSelf(stats: NetStats): void {
    if (!this.playing) return;
    const clean = sanitizeStats(stats);
    clean.finished = true;
    this.selfStats = clean;
    this.finished.set(this.selfId, entryFromStats(this.selfId, this.name, clean));
    this.maybeFinish();
  }

  sendProgress(): void {
    // Der Host verteilt die Statistiken zentral über broadcastScores.
  }

  private broadcastScores(): void {
    if (!this.playing) return;
    const scores: RemoteScore[] = [];
    for (const player of this.players.values()) {
      const stats =
        player.id === this.selfId
          ? this.selfStats ?? emptyStats()
          : this.progress.get(player.id) ?? emptyStats();
      scores.push({ id: player.id, name: player.name, stats });
    }
    this.sendAll({ t: "scores", scores });
    this.events.onScores(scores);
  }

  private maybeFinish(): void {
    if (!this.playing) return;
    if (this.finished.size >= this.players.size) {
      this.emitResults();
      return;
    }
    if (this.finishTimer === null) {
      this.finishTimer = window.setTimeout(() => {
        this.finishTimer = null;
        this.emitResults();
      }, 8000);
    }
  }

  private emitResults(): void {
    if (!this.playing) return;
    this.playing = false;
    this.stopTimers();

    const entries: ResultEntry[] = [];
    for (const player of this.players.values()) {
      const entry = this.finished.get(player.id);
      entries.push(
        entry ?? {
          id: player.id,
          name: player.name,
          score: 0,
          accuracy: 0,
          maxCombo: 0,
          failed: true,
        },
      );
    }
    entries.sort((a, b) => b.score - a.score);

    this.sendAll({ t: "results", entries });
    this.events.onResults(entries);
  }

  rematch(): void {
    if (this.closed) return;
    this.playing = false;
    this.stopTimers();
    this.finished.clear();
    this.progress.clear();
    this.selfStats = null;
    for (const player of this.players.values()) {
      player.ready = player.isHost;
    }
    this.publishLobby();
  }

  private stopTimers(): void {
    if (this.scoreTimer !== null) {
      window.clearInterval(this.scoreTimer);
      this.scoreTimer = null;
    }
    if (this.finishTimer !== null) {
      window.clearTimeout(this.finishTimer);
      this.finishTimer = null;
    }
    if (this.startTimer !== null) {
      window.clearTimeout(this.startTimer);
      this.startTimer = null;
    }
  }

  leave(): void {
    if (this.closed) return;
    this.closed = true;
    this.playing = false;
    this.stopTimers();
    for (const connection of this.conns.values()) {
      try {
        connection.close();
      } catch {
        // Bereits geschlossen.
      }
    }
    this.conns.clear();
    this.players.clear();
    this.progress.clear();
    this.finished.clear();
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // Peer ist bereits zerstört.
      }
      this.peer = null;
    }
  }
}

export class GuestRoom implements Room {
  readonly isHost = false;
  selfId = "";
  code = "";

  private readonly name: string;
  private readonly events: RoomEvents;
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private closed = false;
  private lastProgressAt = 0;

  constructor(name: string, events: RoomEvents) {
    this.name = cleanName(name);
    this.events = events;
  }

  async join(code: string): Promise<void> {
    this.code = code.trim().toUpperCase();
    const peer = await openPeer();
    this.peer = peer;
    this.selfId = peer.id;

    const connection = peer.connect("pg-" + this.code, {
      reliable: true,
      serialization: "json",
    });
    this.conn = connection;

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      let timer = 0;

      const finish = (error: Error | null): void => {
        if (settled) return;
        settled = true;
        if (timer) window.clearTimeout(timer);
        connection.off("open", onOpen);
        connection.off("error", onError);
        peer.off("error", onError);
        if (error) reject(error);
        else resolve();
      };

      const onOpen = (): void => finish(null);
      const onError = (error: unknown): void => finish(new Error(peerErrorMessage(error)));

      connection.on("open", onOpen);
      connection.on("error", onError);
      peer.on("error", onError);
      timer = window.setTimeout(
        () => finish(new Error("Zeitüberschreitung: Raum nicht gefunden.")),
        15000,
      );
    });

    connection.on("data", (raw: unknown) => this.handleHostMessage(raw));
    connection.on("close", () => this.events.onClosed("Die Verbindung zum Host wurde getrennt."));
    peer.on("error", (error) => this.events.onError(peerErrorMessage(error)));

    this.send({ t: "hello", name: this.name });
  }

  private handleHostMessage(raw: unknown): void {
    if (!isRecord(raw) || typeof raw.t !== "string") return;
    const message = raw as unknown as HostMessage;

    switch (message.t) {
      case "lobby":
        this.events.onLobby(parsePlayers(message.players));
        break;
      case "start": {
        const payload: StartPayload = {
          seed: typeof message.seed === "number" ? message.seed >>> 0 : 1,
          countdown:
            typeof message.countdown === "number"
              ? Math.min(10000, Math.max(1000, message.countdown))
              : 3800,
          songId: typeof message.songId === "string" ? message.songId : SONG.id,
        };
        this.events.onStart(payload);
        break;
      }
      case "scores":
        this.events.onScores(parseScores(message.scores));
        break;
      case "results":
        this.events.onResults(parseEntries(message.entries));
        break;
      case "error":
        this.events.onError(
          typeof message.message === "string" ? message.message : "Unbekannter Fehler.",
        );
        break;
      default:
        break;
    }
  }

  private send(message: ClientMessage): void {
    const connection = this.conn;
    if (!connection || !connection.open) return;
    try {
      connection.send(message);
    } catch {
      // Verbindung wurde in der Zwischenzeit geschlossen.
    }
  }

  setReady(ready: boolean): void {
    this.send({ t: "ready", ready });
  }

  startGame(): void {
    // Nur der Host startet Runden.
  }

  updateSelf(): void {
    // Der Host sammelt die Statistiken über progress und finished.
  }

  sendProgress(stats: NetStats): void {
    const now = performance.now();
    if (now - this.lastProgressAt < 120) return;
    this.lastProgressAt = now;
    this.send({ t: "progress", stats });
  }

  finishSelf(stats: NetStats): void {
    this.send({ t: "finished", stats });
  }

  rematch(): void {
    // Rematch wird vom Host ausgelöst.
  }

  leave(): void {
    if (this.closed) return;
    this.closed = true;
    if (this.conn) {
      try {
        this.conn.close();
      } catch {
        // Bereits geschlossen.
      }
      this.conn = null;
    }
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        // Peer ist bereits zerstört.
      }
      this.peer = null;
    }
  }
}
