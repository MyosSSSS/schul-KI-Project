import { GameEngine } from "../game/engine.js";
import { generateChart } from "../game/chart.js";
import { SONG } from "../game/song.js";
import { gradeFor } from "../game/scoring.js";
import { ImportedTrack } from "../audio/importedTrack.js";
import { GuestRoom, HostRoom } from "../net/peer.js";
import { cleanName, emptyStats, } from "../net/protocol.js";
import { chartFromRhm, parseRhm } from "../game/rhm.js";
import { addImportedMap, clearImportedMaps, findImportedMap, listImportedMaps, nextMapId, removeImportedMap, } from "../game/ramMaps.js";
import { addLeaderboardEntry, clearLeaderboard, loadLeaderboard, } from "../util/leaderboard.js";
import { randomSeed } from "../util/rng.js";
import { loadBest, loadName, saveBest, saveName } from "../util/storage.js";
const SCREENS = {
    menu: "screen-menu",
    lobby: "screen-lobby",
    game: "screen-game",
    results: "screen-results",
};
const JUDGMENT_LABELS = {
    perfect: "PERFEKT",
    great: "SUPER",
    good: "GUT",
    miss: "DANEBEN",
};
function formatScore(value) {
    return Math.round(value).toLocaleString("de-DE");
}
function formatAccuracy(value) {
    return value.toFixed(2).replace(".", ",") + " %";
}
function formatTime(seconds) {
    const total = Math.max(0, Math.round(seconds));
    const minutes = Math.floor(total / 60);
    const rest = total % 60;
    return minutes + ":" + String(rest).padStart(2, "0");
}
function errorText(error) {
    if (error instanceof Error && error.message)
        return error.message;
    return "Unbekannter Fehler.";
}
export class App {
    screen = "menu";
    name;
    room = null;
    engine = null;
    chart = null;
    audio = null;
    selfStats = null;
    lobbyPlayers = [];
    resultsShown = false;
    lastCombo = 0;
    toastTimer = 0;
    countdownTimer = 0;
    constructor(root) {
        root.classList.add("app-ready");
        this.name = cleanName(loadName() || "Spieler");
        const nameInput = this.el("name-input");
        nameInput.value = loadName();
        this.updateBest();
        this.renderMapList();
        this.renderLeaderboard();
        this.bind();
        this.applyHashInvite();
        this.showScreen("menu");
        window.addEventListener("beforeunload", () => {
            this.room?.leave();
            this.engine?.dispose();
        });
    }
    el(id) {
        const element = document.getElementById(id);
        if (!element)
            throw new Error("Element fehlt: " + id);
        return element;
    }
    bind() {
        this.click("btn-solo", () => this.startSolo());
        this.click("btn-host", () => void this.createRoom());
        this.click("btn-join-toggle", () => this.revealJoin());
        this.click("btn-join", () => void this.joinRoom());
        this.click("btn-copy", () => void this.copyInvite());
        this.click("btn-leave-lobby", () => this.resetToMenu());
        this.click("btn-ready", () => this.toggleReady());
        this.click("btn-start", () => this.hostStart());
        this.click("btn-again", () => this.again());
        this.click("btn-menu", () => this.resetToMenu());
        this.click("btn-clear-maps", () => {
            clearImportedMaps();
            this.renderMapList();
            this.toast("Alle importierten Maps entfernt.");
        });
        this.click("btn-clear-lb", () => {
            clearLeaderboard();
            this.renderLeaderboard();
            this.toast("Bestenliste gelöscht.");
        });
        const mapInput = this.el("map-input");
        mapInput.addEventListener("change", () => {
            const files = mapInput.files ? Array.from(mapInput.files) : [];
            mapInput.value = "";
            void this.importMapFiles(files);
        });
        this.el("map-list").addEventListener("click", (event) => {
            const target = event.target;
            const play = target.closest("button[data-play]");
            if (play) {
                const id = play.getAttribute("data-play");
                if (id)
                    this.playImportedMap(id);
                return;
            }
            const remove = target.closest("button[data-remove]");
            if (remove) {
                const id = remove.getAttribute("data-remove");
                if (id) {
                    removeImportedMap(id);
                    this.renderMapList();
                }
            }
        });
        const nameInput = this.el("name-input");
        nameInput.addEventListener("input", () => {
            saveName(nameInput.value.trim());
        });
        nameInput.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                this.startSolo();
            }
        });
        const codeInput = this.el("code-input");
        codeInput.addEventListener("input", () => {
            codeInput.value = codeInput.value
                .toUpperCase()
                .replace(/[^A-Z0-9]/g, "")
                .slice(0, 5);
        });
        codeInput.addEventListener("keydown", (event) => {
            if (event.key === "Enter") {
                event.preventDefault();
                void this.joinRoom();
            }
        });
        window.addEventListener("hashchange", () => this.applyHashInvite());
    }
    click(id, handler) {
        this.el(id).addEventListener("click", handler);
    }
    showScreen(next) {
        this.screen = next;
        for (const key of Object.keys(SCREENS)) {
            const section = document.getElementById(SCREENS[key]);
            if (section)
                section.classList.toggle("hidden", key !== next);
        }
        document.body.classList.toggle("in-game", next === "game");
    }
    ensureAudio() {
        if (!this.audio) {
            if (typeof window.AudioContext === "undefined") {
                throw new Error("Web Audio wird von diesem Browser nicht unterstützt.");
            }
            this.audio = new window.AudioContext();
        }
        if (this.audio.state === "suspended") {
            void this.audio.resume();
        }
        return this.audio;
    }
    readName() {
        const input = this.el("name-input");
        const name = cleanName(input.value);
        input.value = name;
        this.name = name;
        saveName(name);
        return name;
    }
    updateBest() {
        const best = loadBest();
        this.el("best-score").textContent = best > 0 ? formatScore(best) : "–";
    }
    setBusy(id, busy) {
        const button = this.el(id);
        button.disabled = busy;
        button.classList.toggle("busy", busy);
    }
    revealJoin() {
        this.el("join-row").classList.remove("hidden");
        const input = this.el("code-input");
        if (!input.value) {
            input.value = this.readHashCode();
        }
        input.focus();
        input.select();
    }
    hideJoinRow() {
        this.el("join-row").classList.add("hidden");
    }
    readHashCode() {
        const match = window.location.hash.match(/join=([A-Za-z0-9]{5})/i);
        return match ? match[1].toUpperCase() : "";
    }
    applyHashInvite() {
        if (this.screen !== "menu")
            return;
        const code = this.readHashCode();
        if (!code)
            return;
        this.el("code-input").value = code;
        this.el("join-row").classList.remove("hidden");
    }
    clearHash() {
        if (window.location.hash) {
            window.history.replaceState(null, "", window.location.pathname + window.location.search);
        }
    }
    toast(message) {
        const toast = this.el("toast");
        toast.textContent = message;
        toast.classList.add("show");
        if (this.toastTimer)
            window.clearTimeout(this.toastTimer);
        this.toastTimer = window.setTimeout(() => {
            toast.classList.remove("show");
            this.toastTimer = 0;
        }, 4200);
    }
    startSolo() {
        this.readName();
        try {
            this.ensureAudio();
        }
        catch (error) {
            this.toast(errorText(error));
            return;
        }
        this.room?.leave();
        this.room = null;
        this.lobbyPlayers = [];
        this.clearHash();
        this.beginRun(generateChart(randomSeed()), 3600);
    }
    async importMapFiles(files) {
        if (files.length === 0)
            return;
        this.readName();
        let ctx;
        try {
            ctx = this.ensureAudio();
        }
        catch (error) {
            this.toast(errorText(error));
            return;
        }
        for (const file of files) {
            try {
                const bytes = new Uint8Array(await file.arrayBuffer());
                const parsed = await parseRhm(bytes);
                const audioBuffer = await ctx.decodeAudioData(parsed.audio.slice().buffer);
                const chart = chartFromRhm(parsed.map, file.name, audioBuffer.duration);
                addImportedMap({
                    id: nextMapId(),
                    fileName: file.name,
                    title: chart.title,
                    artists: chart.artist ?? "",
                    difficulty: chart.difficulty ?? "",
                    durationSec: chart.duration,
                    noteCount: chart.notes.length,
                    chart,
                    audio: audioBuffer,
                });
                this.toast("\"" + chart.title + "\" importiert (" + chart.notes.length + " Notes).");
            }
            catch (error) {
                this.toast(file.name + ": " + errorText(error));
            }
        }
        this.renderMapList();
    }
    renderMapList() {
        const list = this.el("map-list");
        list.replaceChildren();
        const maps = listImportedMaps();
        this.el("btn-clear-maps").classList.toggle("hidden", maps.length === 0);
        if (maps.length === 0) {
            const empty = document.createElement("li");
            empty.className = "map-item empty";
            empty.textContent = "Noch keine Map importiert.";
            list.append(empty);
            return;
        }
        for (const map of maps) {
            const item = document.createElement("li");
            item.className = "map-item";
            const info = document.createElement("div");
            info.className = "map-info";
            const title = document.createElement("b");
            title.className = "map-title";
            title.textContent = map.title;
            const meta = document.createElement("span");
            meta.className = "map-meta";
            const parts = [formatTime(map.durationSec), map.noteCount + " Notes"];
            if (map.artists)
                parts.unshift(map.artists);
            if (map.difficulty)
                parts.push(map.difficulty);
            meta.textContent = parts.join(" · ");
            info.append(title, meta);
            const actions = document.createElement("div");
            actions.className = "map-actions";
            const play = document.createElement("button");
            play.type = "button";
            play.className = "btn small primary";
            play.dataset.play = map.id;
            play.textContent = "Spielen";
            const del = document.createElement("button");
            del.type = "button";
            del.className = "btn small ghost";
            del.dataset.remove = map.id;
            del.setAttribute("aria-label", "Map entfernen");
            del.textContent = "✕";
            actions.append(play, del);
            item.append(info, actions);
            list.append(item);
        }
    }
    playImportedMap(id) {
        if (this.room) {
            this.toast("Importierte Maps werden nur solo gespielt.");
            return;
        }
        const map = findImportedMap(id);
        if (!map)
            return;
        this.readName();
        let ctx;
        try {
            ctx = this.ensureAudio();
        }
        catch (error) {
            this.toast(errorText(error));
            return;
        }
        this.clearHash();
        this.beginRun(map.chart, 3600, new ImportedTrack(ctx, map.audio));
    }
    renderLeaderboard() {
        const entries = loadLeaderboard();
        const list = this.el("leaderboard-list");
        list.replaceChildren();
        this.el("btn-clear-lb").classList.toggle("hidden", entries.length === 0);
        this.el("lb-empty").classList.toggle("hidden", entries.length > 0);
        entries.forEach((entry, index) => {
            const item = document.createElement("li");
            item.className = "lb-row" + (index < 3 ? " lb-top" : "");
            const rank = document.createElement("span");
            rank.className = "lb-rank";
            rank.textContent = String(index + 1);
            const main = document.createElement("div");
            main.className = "lb-main";
            const name = document.createElement("span");
            name.className = "lb-name";
            name.textContent = entry.name;
            const song = document.createElement("span");
            song.className = "lb-song";
            song.textContent = entry.song;
            main.append(name, song);
            const score = document.createElement("span");
            score.className = "lb-score";
            score.textContent = formatScore(entry.score);
            const accuracy = document.createElement("span");
            accuracy.className = "lb-acc";
            accuracy.textContent = formatAccuracy(entry.accuracy);
            item.append(rank, main, score, accuracy);
            list.append(item);
        });
    }
    async createRoom() {
        this.readName();
        try {
            this.ensureAudio();
        }
        catch (error) {
            this.toast(errorText(error));
            return;
        }
        this.room?.leave();
        this.room = null;
        this.lobbyPlayers = [];
        this.setBusy("btn-host", true);
        const room = new HostRoom(this.name, this.roomEvents());
        this.room = room;
        try {
            await room.host();
            this.clearHash();
            this.showLobby();
            this.toast("Raum " + room.code + " erstellt.");
        }
        catch (error) {
            room.leave();
            if (this.room === room)
                this.room = null;
            this.toast(errorText(error));
            this.showScreen("menu");
        }
        finally {
            this.setBusy("btn-host", false);
        }
    }
    async joinRoom() {
        this.readName();
        const codeInput = this.el("code-input");
        const code = codeInput.value.trim().toUpperCase();
        if (!/^[A-Z0-9]{5}$/.test(code)) {
            this.toast("Bitte einen 5-stelligen Raumcode eingeben.");
            return;
        }
        try {
            this.ensureAudio();
        }
        catch (error) {
            this.toast(errorText(error));
            return;
        }
        this.room?.leave();
        this.room = null;
        this.lobbyPlayers = [];
        const room = new GuestRoom(this.name, this.roomEvents());
        this.room = room;
        this.setBusy("btn-join", true);
        this.toast("Verbinde mit Raum " + code + " …");
        try {
            await room.join(code);
            this.clearHash();
            this.showLobby();
        }
        catch (error) {
            room.leave();
            if (this.room === room)
                this.room = null;
            this.toast(errorText(error));
        }
        finally {
            this.setBusy("btn-join", false);
        }
    }
    roomEvents() {
        return {
            onLobby: (players) => this.onLobby(players),
            onStart: (payload) => this.onStart(payload),
            onScores: (scores) => this.updateLiveBoard(scores),
            onResults: (entries) => this.showResults(entries),
            onError: (message) => this.toast(message),
            onClosed: (message) => this.onRoomClosed(message),
        };
    }
    onLobby(players) {
        this.lobbyPlayers = players;
        if (!this.room || this.screen === "game")
            return;
        this.renderLobby();
    }
    showLobby() {
        if (!this.room) {
            this.showScreen("menu");
            return;
        }
        this.renderLobby();
    }
    renderLobby() {
        const room = this.room;
        if (!room)
            return;
        this.showScreen("lobby");
        this.el("room-code").textContent = room.code || "-----";
        this.el("player-count").textContent =
            this.lobbyPlayers.length > 0
                ? this.lobbyPlayers.length + "/8 Spieler"
                : "Verbinde …";
        this.el("lobby-song").textContent = SONG.title + " · " + SONG.bpm + " BPM";
        const list = this.el("player-list");
        list.replaceChildren();
        for (const player of this.lobbyPlayers) {
            const item = document.createElement("li");
            item.className = "player";
            if (player.id === room.selfId)
                item.classList.add("self");
            const badge = document.createElement("span");
            badge.className = "player-badge";
            if (player.isHost) {
                badge.textContent = "HOST";
                badge.classList.add("host");
            }
            else if (player.ready) {
                badge.textContent = "BEREIT";
                badge.classList.add("ready");
            }
            else {
                badge.textContent = "WARTET";
                badge.classList.add("waiting");
            }
            const name = document.createElement("span");
            name.className = "player-name";
            name.textContent = player.name + (player.id === room.selfId ? " (du)" : "");
            const state = document.createElement("span");
            state.className = "player-state";
            state.textContent = player.isHost ? "Host" : player.ready ? "Bereit" : "Nicht bereit";
            item.append(badge, name, state);
            list.append(item);
        }
        if (this.lobbyPlayers.length === 0) {
            const empty = document.createElement("li");
            empty.className = "player empty";
            empty.textContent = "Verbinde mit dem Raum …";
            list.append(empty);
        }
        const isHost = room.isHost;
        const readyButton = this.el("btn-ready");
        const startButton = this.el("btn-start");
        const hint = this.el("lobby-hint");
        readyButton.classList.toggle("hidden", isHost);
        startButton.classList.toggle("hidden", !isHost);
        if (isHost) {
            const waiting = this.lobbyPlayers.filter((player) => !player.isHost && !player.ready).length;
            startButton.disabled = waiting > 0;
            if (waiting > 0) {
                hint.textContent = waiting === 1 ? "1 Spieler ist noch nicht bereit." : waiting + " Spieler sind noch nicht bereit.";
            }
            else if (this.lobbyPlayers.length <= 1) {
                hint.textContent = "Allein spielen ist möglich – lade Freunde über den Link ein.";
            }
            else {
                hint.textContent = "Alle bereit. Du kannst die Runde starten.";
            }
        }
        else {
            const self = this.lobbyPlayers.find((player) => player.id === room.selfId);
            readyButton.textContent = self?.ready ? "Doch nicht bereit" : "Bereit";
            readyButton.classList.toggle("active", self?.ready === true);
            hint.textContent = "Warte auf den Host …";
        }
    }
    toggleReady() {
        const room = this.room;
        if (!room || room.isHost)
            return;
        const self = this.lobbyPlayers.find((player) => player.id === room.selfId);
        const next = !(self?.ready ?? false);
        if (self)
            self.ready = next;
        this.renderLobby();
        room.setReady(next);
    }
    hostStart() {
        const room = this.room;
        if (!room || !room.isHost)
            return;
        try {
            this.ensureAudio();
        }
        catch (error) {
            this.toast(errorText(error));
            return;
        }
        const button = this.el("btn-start");
        button.disabled = true;
        this.el("lobby-hint").textContent = "Die Runde startet …";
        room.startGame(randomSeed());
    }
    async copyInvite() {
        const room = this.room;
        if (!room)
            return;
        const link = window.location.origin + window.location.pathname + "#join=" + room.code;
        try {
            if (!navigator.clipboard)
                throw new Error("Clipboard nicht verfügbar.");
            await navigator.clipboard.writeText(link);
            this.toast("Einladungslink kopiert.");
            const button = this.el("btn-copy");
            button.textContent = "Kopiert!";
            window.setTimeout(() => {
                button.textContent = "Link kopieren";
            }, 1600);
        }
        catch {
            this.toast("Link: " + link);
        }
    }
    onStart(payload) {
        if (payload.songId !== SONG.id) {
            this.toast("Der Host hat einen unbekannten Song gewählt.");
            return;
        }
        this.beginRun(generateChart(payload.seed), payload.countdown);
    }
    beginRun(chart, countdown, track) {
        this.disposeEngine();
        this.resultsShown = false;
        this.selfStats = null;
        this.lastCombo = 0;
        this.chart = chart;
        this.showScreen("game");
        const stage = this.el("stage");
        stage.replaceChildren();
        this.resetGameUi();
        let ctx;
        try {
            ctx = this.ensureAudio();
        }
        catch (error) {
            this.toast(errorText(error));
            this.showScreen("menu");
            return;
        }
        this.engine = new GameEngine(stage, ctx, chart, {
            onStats: (stats, progress) => this.onStats(stats, progress),
            onJudgment: (judgment) => this.onJudgment(judgment),
            onCountdown: (value) => this.onCountdown(value),
            onFinish: (stats) => this.onFinish(stats),
        }, track);
        void this.engine.start(countdown);
    }
    resetGameUi() {
        this.el("hud-score").textContent = "0";
        this.el("hud-acc").textContent = "100,00 %";
        this.el("hud-combo").textContent = "0";
        this.el("hud-health").style.width = "100%";
        this.el("hud-progress").style.width = "0%";
        const bpmText = this.chart && this.chart.bpm > 0 ? " · " + this.chart.bpm + " BPM" : "";
        this.el("hud-song").textContent = (this.chart ? this.chart.title : SONG.title) + bpmText;
        const judge = this.el("judge");
        judge.className = "judge";
        judge.textContent = "";
        const countdown = this.el("countdown");
        countdown.textContent = "";
        countdown.className = "countdown";
        if (this.countdownTimer) {
            window.clearTimeout(this.countdownTimer);
            this.countdownTimer = 0;
        }
        const opponents = this.el("opponents");
        opponents.replaceChildren();
        opponents.classList.add("hidden");
        this.el("waiting").classList.add("hidden");
        this.el("screen-game").classList.remove("low-health");
    }
    onStats(stats, progress) {
        const net = {
            score: stats.score,
            combo: stats.combo,
            maxCombo: stats.maxCombo,
            accuracy: stats.accuracy,
            health: stats.health,
            progress,
            failed: stats.failed,
            finished: false,
        };
        this.selfStats = net;
        this.updateHud(stats);
        if (this.room) {
            if (this.room.isHost)
                this.room.updateSelf(net);
            else
                this.room.sendProgress(net);
        }
    }
    updateHud(stats) {
        this.el("hud-score").textContent = formatScore(stats.score);
        this.el("hud-acc").textContent = formatAccuracy(stats.accuracy);
        this.el("hud-combo").textContent = String(stats.combo);
        this.el("hud-health").style.width = Math.max(0, Math.min(100, stats.health)) + "%";
        this.el("hud-health").classList.toggle("low", stats.health < 30);
        this.el("screen-game").classList.toggle("low-health", stats.health < 30);
        if (stats.combo > this.lastCombo && stats.combo > 0) {
            const combo = this.el("hud-combo");
            combo.getAnimations().forEach((animation) => animation.cancel());
            combo.animate([
                { transform: "scale(1.35)", color: "#b6ff3d" },
                { transform: "scale(1)", color: "#f4f0ff" },
            ], { duration: 140, easing: "ease-out" });
        }
        this.lastCombo = stats.combo;
    }
    onJudgment(judgment) {
        const element = this.el("judge");
        element.textContent = JUDGMENT_LABELS[judgment];
        element.className = "judge " + judgment;
        element.getAnimations().forEach((animation) => animation.cancel());
        element.animate([
            { opacity: 0, transform: "translate(-50%, 14px) scale(0.88)" },
            { opacity: 1, transform: "translate(-50%, 0) scale(1.08)", offset: 0.25 },
            { opacity: 1, transform: "translate(-50%, -4px) scale(1)", offset: 0.68 },
            { opacity: 0, transform: "translate(-50%, -26px) scale(0.96)" },
        ], { duration: 580, easing: "cubic-bezier(.2,.8,.2,1)" });
    }
    onCountdown(value) {
        const element = this.el("countdown");
        if (this.countdownTimer) {
            window.clearTimeout(this.countdownTimer);
            this.countdownTimer = 0;
        }
        element.getAnimations().forEach((animation) => animation.cancel());
        if (value === "") {
            element.textContent = "";
            element.className = "countdown";
            return;
        }
        element.textContent = String(value);
        element.className = "countdown" + (value === "GO" ? " go" : "");
        element.animate([
            { opacity: 0, transform: "translate(-50%, -50%) scale(0.72)" },
            { opacity: 1, transform: "translate(-50%, -50%) scale(1.08)", offset: 0.28 },
            { opacity: 1, transform: "translate(-50%, -50%) scale(1)", offset: 0.7 },
            { opacity: 0, transform: "translate(-50%, -50%) scale(0.94)" },
        ], { duration: value === "GO" ? 620 : 800, easing: "cubic-bezier(.2,.8,.2,1)" });
        this.countdownTimer = window.setTimeout(() => {
            element.textContent = "";
            element.className = "countdown";
            this.countdownTimer = 0;
        }, value === "GO" ? 650 : 850);
    }
    onFinish(stats) {
        const net = {
            score: stats.score,
            combo: stats.combo,
            maxCombo: stats.maxCombo,
            accuracy: stats.accuracy,
            health: stats.health,
            progress: 1,
            failed: stats.failed,
            finished: true,
        };
        this.selfStats = net;
        this.engine = null;
        const entry = {
            name: this.name,
            score: stats.score,
            accuracy: stats.accuracy,
            maxCombo: stats.maxCombo,
            song: this.chart ? this.chart.title : SONG.title,
            failed: stats.failed,
            timestamp: Date.now(),
        };
        addLeaderboardEntry(entry);
        if (!this.room) {
            this.showResults([this.soloEntry(stats)]);
            return;
        }
        this.room.finishSelf(net);
        if (!this.resultsShown) {
            this.showWaiting();
        }
    }
    soloEntry(stats) {
        return {
            id: "solo",
            name: this.name,
            score: stats.score,
            accuracy: stats.accuracy,
            maxCombo: stats.maxCombo,
            failed: stats.failed,
        };
    }
    showWaiting() {
        this.showScreen("results");
        this.el("results-title").textContent = "Runde beendet";
        this.el("results-hint").textContent = "";
        const list = this.el("results-list");
        list.replaceChildren();
        const wrap = document.createElement("div");
        wrap.className = "result-empty";
        const spinner = document.createElement("div");
        spinner.className = "spinner";
        const text = document.createElement("p");
        text.textContent = "Warte auf die anderen Spieler …";
        wrap.append(spinner, text);
        list.append(wrap);
        this.el("btn-again").classList.add("hidden");
        this.el("btn-menu").classList.remove("hidden");
    }
    showResults(entries) {
        this.resultsShown = true;
        this.showScreen("results");
        const sorted = entries.slice().sort((a, b) => b.score - a.score);
        const selfId = this.room?.selfId ?? "solo";
        const selfEntry = sorted.find((entry) => entry.id === selfId) ??
            sorted.find((entry) => entry.name === this.name) ??
            sorted[0];
        this.el("results-title").textContent =
            selfEntry?.failed && sorted.length === 1 ? "Gescheitert" : "Runde beendet";
        const list = this.el("results-list");
        list.replaceChildren();
        const head = document.createElement("div");
        head.className = "result-head";
        for (const label of ["Platz", "Spieler", "Score", "Genauigkeit", "Combo"]) {
            const cell = document.createElement("span");
            cell.textContent = label;
            head.append(cell);
        }
        list.append(head);
        sorted.forEach((entry, index) => {
            const row = document.createElement("div");
            row.className = "result-row";
            if (entry.id === selfId)
                row.classList.add("self");
            const rank = document.createElement("span");
            rank.className = "result-rank";
            rank.textContent = String(index + 1);
            const name = document.createElement("span");
            name.className = "result-name";
            const nameText = document.createElement("span");
            nameText.textContent = entry.name + (entry.id === selfId ? " (du)" : "");
            const grade = document.createElement("span");
            grade.className = "grade";
            grade.textContent = entry.failed ? "F" : gradeFor(entry.accuracy);
            name.append(nameText, grade);
            const score = document.createElement("span");
            score.className = "result-score";
            score.textContent = formatScore(entry.score);
            const accuracy = document.createElement("span");
            accuracy.className = "result-acc";
            accuracy.textContent = formatAccuracy(entry.accuracy);
            const combo = document.createElement("span");
            combo.className = "result-combo";
            combo.textContent = entry.maxCombo + "x";
            row.append(rank, name, score, accuracy, combo);
            list.append(row);
        });
        if (sorted.length === 0) {
            const empty = document.createElement("div");
            empty.className = "result-empty";
            empty.textContent = "Keine Ergebnisse vorhanden.";
            list.append(empty);
        }
        if (selfEntry)
            saveBest(selfEntry.score);
        this.updateBest();
        const again = this.el("btn-again");
        if (!this.room || this.room.isHost) {
            again.classList.remove("hidden");
            again.textContent = this.room ? "Nochmal" : "Nochmal spielen";
        }
        else {
            again.classList.add("hidden");
        }
        const hint = this.el("results-hint");
        if (!this.room) {
            hint.textContent = "Bestes Ergebnis: " + formatScore(loadBest());
        }
        else if (this.room.isHost) {
            hint.textContent = "Nochmal startet eine neue Runde in diesem Raum.";
        }
        else {
            hint.textContent = "Warte auf den Host oder verlasse den Raum.";
        }
    }
    updateLiveBoard(scores) {
        const room = this.room;
        if (!room || this.screen !== "game")
            return;
        const rows = [
            { id: room.selfId, name: this.name, stats: this.selfStats ?? emptyStats(), self: true },
        ];
        for (const score of scores) {
            if (score.id === room.selfId)
                continue;
            rows.push({ id: score.id, name: score.name, stats: score.stats, self: false });
        }
        rows.sort((a, b) => b.stats.score - a.stats.score ||
            b.stats.accuracy - a.stats.accuracy ||
            a.name.localeCompare(b.name));
        const container = this.el("opponents");
        container.replaceChildren();
        container.classList.toggle("hidden", rows.length < 2);
        if (rows.length < 2)
            return;
        const head = document.createElement("div");
        head.className = "board-head";
        for (const label of ["#", "Spieler", "Score", "Acc", "HP"]) {
            const cell = document.createElement("span");
            cell.textContent = label;
            head.append(cell);
        }
        container.append(head);
        rows.forEach((row, index) => {
            const element = document.createElement("div");
            element.className = "board-row" + (row.self ? " self" : "");
            const rank = document.createElement("span");
            rank.className = "board-rank";
            rank.textContent = String(index + 1);
            const name = document.createElement("span");
            name.className = "board-name";
            name.textContent = row.name + (row.self ? " (du)" : "");
            const score = document.createElement("b");
            score.className = "board-score";
            score.textContent = formatScore(row.stats.score);
            const accuracy = document.createElement("span");
            accuracy.className = "board-acc";
            accuracy.textContent = formatAccuracy(row.stats.accuracy);
            const bar = document.createElement("span");
            bar.className = "board-bar";
            const fill = document.createElement("span");
            fill.className = "board-fill" + (row.stats.health < 30 ? " low" : "");
            fill.style.width = Math.max(0, Math.min(100, row.stats.health)) + "%";
            bar.append(fill);
            element.append(rank, name, score, accuracy, bar);
            container.append(element);
        });
    }
    again() {
        if (this.room) {
            if (this.room.isHost)
                this.room.rematch();
            return;
        }
        this.startSolo();
    }
    onRoomClosed(message) {
        if (!this.room)
            return;
        this.toast(message);
        const room = this.room;
        this.room = null;
        room.leave();
        this.disposeEngine();
        this.lobbyPlayers = [];
        this.resultsShown = false;
        this.showScreen("menu");
        this.updateBest();
        this.renderLeaderboard();
        this.renderMapList();
        this.hideJoinRow();
    }
    disposeEngine() {
        if (this.engine) {
            this.engine.dispose();
            this.engine = null;
        }
    }
    resetToMenu() {
        this.disposeEngine();
        const room = this.room;
        this.room = null;
        if (room)
            room.leave();
        this.lobbyPlayers = [];
        this.resultsShown = false;
        this.selfStats = null;
        this.chart = null;
        const opponents = this.el("opponents");
        opponents.replaceChildren();
        opponents.classList.add("hidden");
        this.el("waiting").classList.add("hidden");
        this.hideJoinRow();
        this.showScreen("menu");
        this.updateBest();
        this.renderLeaderboard();
        this.renderMapList();
    }
}
