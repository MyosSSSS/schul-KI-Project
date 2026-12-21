import { SONG } from "../game/song.js";
import { cleanName, emptyStats, entryFromStats, isRecord, randomCode, sanitizeStats, } from "./protocol.js";
const Peer = globalThis.Peer;
const MAX_PLAYERS = 8;
function peerErrorType(error) {
    if (isRecord(error) && typeof error.type === "string")
        return error.type;
    return "";
}
function peerErrorMessage(error) {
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
    if (error instanceof Error && error.message)
        return error.message;
    return "Unbekannter Netzwerkfehler.";
}
function openPeer(id) {
    return new Promise((resolve, reject) => {
        let peer;
        try {
            peer = id ? new Peer(id) : new Peer();
        }
        catch (error) {
            reject(error instanceof Error ? error : new Error("PeerJS konnte nicht gestartet werden."));
            return;
        }
        let settled = false;
        let timer = 0;
        const finish = (error) => {
            if (settled)
                return;
            settled = true;
            if (timer)
                window.clearTimeout(timer);
            peer.off("open", onOpen);
            peer.off("error", onError);
            if (error) {
                try {
                    peer.destroy();
                }
                catch {
                    // Peer ist bereits geschlossen.
                }
                reject(error);
            }
            else {
                resolve(peer);
            }
        };
        const onOpen = () => finish(null);
        const onError = (error) => finish(new Error(peerErrorMessage(error)));
        peer.on("open", onOpen);
        peer.on("error", onError);
        timer = window.setTimeout(() => finish(new Error("PeerJS-Zeitüberschreitung.")), 15000);
    });
}
function parsePlayers(value) {
    if (!Array.isArray(value))
        return [];
    const players = [];
    for (const entry of value) {
        if (!isRecord(entry) || typeof entry.id !== "string")
            continue;
        players.push({
            id: entry.id,
            name: cleanName(entry.name),
            isHost: entry.isHost === true,
            ready: entry.ready === true,
        });
    }
    return players;
}
function parseScores(value) {
    if (!Array.isArray(value))
        return [];
    const scores = [];
    for (const entry of value) {
        if (!isRecord(entry) || typeof entry.id !== "string")
            continue;
        scores.push({
            id: entry.id,
            name: cleanName(entry.name),
            stats: sanitizeStats(entry.stats),
        });
    }
    return scores;
}
function parseEntries(value) {
    if (!Array.isArray(value))
        return [];
    const entries = [];
    for (const entry of value) {
        if (!isRecord(entry) || typeof entry.id !== "string")
            continue;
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
export class HostRoom {
    isHost = true;
    selfId = "";
    code = "";
    name;
    events;
    peer = null;
    conns = new Map();
    players = new Map();
    progress = new Map();
    finished = new Map();
    selfStats = null;
    playing = false;
    closed = false;
    scoreTimer = null;
    finishTimer = null;
    startTimer = null;
    constructor(name, events) {
        this.name = cleanName(name);
        this.events = events;
    }
    async host() {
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
            if (this.closed)
                return;
            try {
                peer.reconnect();
            }
            catch {
                this.events.onError("Verbindung zum PeerJS-Server verloren.");
            }
        });
        this.publishLobby();
        return this.code;
    }
    async createPeerWithCode() {
        for (let attempt = 0; attempt < 6; attempt++) {
            const code = randomCode();
            try {
                const peer = await openPeer("pg-" + code);
                this.code = code;
                return peer;
            }
            catch (error) {
                if (peerErrorType(error) === "unavailable-id")
                    continue;
                throw error;
            }
        }
        throw new Error("Es konnte kein freier Raumcode erzeugt werden.");
    }
    attach(connection) {
        connection.on("data", (raw) => this.handleGuestMessage(connection, raw));
        connection.on("close", () => this.removeGuest(connection.peer));
        connection.on("error", () => this.removeGuest(connection.peer));
    }
    handleGuestMessage(connection, raw) {
        if (!isRecord(raw) || typeof raw.t !== "string")
            return;
        const message = raw;
        switch (message.t) {
            case "hello": {
                if (this.conns.has(connection.peer))
                    return;
                if (this.players.size >= MAX_PLAYERS) {
                    this.sendTo(connection, { t: "error", message: "Der Raum ist voll." });
                    window.setTimeout(() => connection.close(), 300);
                    return;
                }
                const player = {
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
                if (!player || player.isHost)
                    return;
                player.ready = message.ready === true;
                this.publishLobby();
                break;
            }
            case "progress": {
                if (!this.playing)
                    return;
                this.progress.set(connection.peer, sanitizeStats(message.stats));
                break;
            }
            case "finished": {
                if (!this.playing)
                    return;
                const player = this.players.get(connection.peer);
                if (!player)
                    return;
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
    removeGuest(id) {
        if (!this.conns.has(id) && !this.players.has(id))
            return;
        this.conns.delete(id);
        this.players.delete(id);
        this.progress.delete(id);
        this.finished.delete(id);
        if (this.playing) {
            this.broadcastScores();
            this.maybeFinish();
        }
        else {
            this.publishLobby();
        }
    }
    sendTo(connection, message) {
        if (!connection.open)
            return;
        try {
            connection.send(message);
        }
        catch {
            // Verbindung wurde in der Zwischenzeit geschlossen.
        }
    }
    sendAll(message) {
        for (const connection of this.conns.values()) {
            this.sendTo(connection, message);
        }
    }
    playersArray() {
        return Array.from(this.players.values(), (player) => ({ ...player }));
    }
    publishLobby() {
        const players = this.playersArray();
        this.sendAll({ t: "lobby", players });
        this.events.onLobby(players);
    }
    setReady() {
        // Der Host ist immer bereit.
    }
    startGame(seed) {
        if (this.playing || this.closed || !this.peer)
            return;
        this.playing = true;
        this.finished.clear();
        this.progress.clear();
        this.selfStats = null;
        const payload = {
            seed: seed >>> 0 || 1,
            countdown: 3800,
            songId: SONG.id,
        };
        this.sendAll({ t: "start", ...payload });
        this.scoreTimer = window.setInterval(() => this.broadcastScores(), 200);
        this.startTimer = window.setTimeout(() => {
            this.startTimer = null;
            if (!this.closed)
                this.events.onStart(payload);
        }, 150);
    }
    updateSelf(stats) {
        if (!this.playing)
            return;
        this.selfStats = sanitizeStats(stats);
    }
    finishSelf(stats) {
        if (!this.playing)
            return;
        const clean = sanitizeStats(stats);
        clean.finished = true;
        this.selfStats = clean;
        this.finished.set(this.selfId, entryFromStats(this.selfId, this.name, clean));
        this.maybeFinish();
    }
    sendProgress() {
        // Der Host verteilt die Statistiken zentral über broadcastScores.
    }
    broadcastScores() {
        if (!this.playing)
            return;
        const scores = [];
        for (const player of this.players.values()) {
            const stats = player.id === this.selfId
                ? this.selfStats ?? emptyStats()
                : this.progress.get(player.id) ?? emptyStats();
            scores.push({ id: player.id, name: player.name, stats });
        }
        this.sendAll({ t: "scores", scores });
        this.events.onScores(scores);
    }
    maybeFinish() {
        if (!this.playing)
            return;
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
    emitResults() {
        if (!this.playing)
            return;
        this.playing = false;
        this.stopTimers();
        const entries = [];
        for (const player of this.players.values()) {
            const entry = this.finished.get(player.id);
            entries.push(entry ?? {
                id: player.id,
                name: player.name,
                score: 0,
                accuracy: 0,
                maxCombo: 0,
                failed: true,
            });
        }
        entries.sort((a, b) => b.score - a.score);
        this.sendAll({ t: "results", entries });
        this.events.onResults(entries);
    }
    rematch() {
        if (this.closed)
            return;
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
    stopTimers() {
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
    leave() {
        if (this.closed)
            return;
        this.closed = true;
        this.playing = false;
        this.stopTimers();
        for (const connection of this.conns.values()) {
            try {
                connection.close();
            }
            catch {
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
            }
            catch {
                // Peer ist bereits zerstört.
            }
            this.peer = null;
        }
    }
}
export class GuestRoom {
    isHost = false;
    selfId = "";
    code = "";
    name;
    events;
    peer = null;
    conn = null;
    closed = false;
    lastProgressAt = 0;
    constructor(name, events) {
        this.name = cleanName(name);
        this.events = events;
    }
    async join(code) {
        this.code = code.trim().toUpperCase();
        const peer = await openPeer();
        this.peer = peer;
        this.selfId = peer.id;
        const connection = peer.connect("pg-" + this.code, {
            reliable: true,
            serialization: "json",
        });
        this.conn = connection;
        await new Promise((resolve, reject) => {
            let settled = false;
            let timer = 0;
            const finish = (error) => {
                if (settled)
                    return;
                settled = true;
                if (timer)
                    window.clearTimeout(timer);
                connection.off("open", onOpen);
                connection.off("error", onError);
                peer.off("error", onError);
                if (error)
                    reject(error);
                else
                    resolve();
            };
            const onOpen = () => finish(null);
            const onError = (error) => finish(new Error(peerErrorMessage(error)));
            connection.on("open", onOpen);
            connection.on("error", onError);
            peer.on("error", onError);
            timer = window.setTimeout(() => finish(new Error("Zeitüberschreitung: Raum nicht gefunden.")), 15000);
        });
        connection.on("data", (raw) => this.handleHostMessage(raw));
        connection.on("close", () => this.events.onClosed("Die Verbindung zum Host wurde getrennt."));
        peer.on("error", (error) => this.events.onError(peerErrorMessage(error)));
        this.send({ t: "hello", name: this.name });
    }
    handleHostMessage(raw) {
        if (!isRecord(raw) || typeof raw.t !== "string")
            return;
        const message = raw;
        switch (message.t) {
            case "lobby":
                this.events.onLobby(parsePlayers(message.players));
                break;
            case "start": {
                const payload = {
                    seed: typeof message.seed === "number" ? message.seed >>> 0 : 1,
                    countdown: typeof message.countdown === "number"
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
                this.events.onError(typeof message.message === "string" ? message.message : "Unbekannter Fehler.");
                break;
            default:
                break;
        }
    }
    send(message) {
        const connection = this.conn;
        if (!connection || !connection.open)
            return;
        try {
            connection.send(message);
        }
        catch {
            // Verbindung wurde in der Zwischenzeit geschlossen.
        }
    }
    setReady(ready) {
        this.send({ t: "ready", ready });
    }
    startGame() {
        // Nur der Host startet Runden.
    }
    updateSelf() {
        // Der Host sammelt die Statistiken über progress und finished.
    }
    sendProgress(stats) {
        const now = performance.now();
        if (now - this.lastProgressAt < 120)
            return;
        this.lastProgressAt = now;
        this.send({ t: "progress", stats });
    }
    finishSelf(stats) {
        this.send({ t: "finished", stats });
    }
    rematch() {
        // Rematch wird vom Host ausgelöst.
    }
    leave() {
        if (this.closed)
            return;
        this.closed = true;
        if (this.conn) {
            try {
                this.conn.close();
            }
            catch {
                // Bereits geschlossen.
            }
            this.conn = null;
        }
        if (this.peer) {
            try {
                this.peer.destroy();
            }
            catch {
                // Peer ist bereits zerstört.
            }
            this.peer = null;
        }
    }
}
