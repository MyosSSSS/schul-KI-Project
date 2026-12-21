import { SynthTrack } from "../audio/synth.js";
import { InputController } from "./input.js";
import { GameRenderer } from "./renderer.js";
import { ScoreState } from "./scoring.js";
const TRAVEL = 1.55;
export class GameEngine {
    ctx;
    chart;
    callbacks;
    renderer;
    track;
    score;
    input;
    phase = "countdown";
    raf = 0;
    countdownEnds = 0;
    audioStartAt = 0;
    lastCountdown = 0;
    lastStatsAt = 0;
    lastResumeAt = 0;
    disposed = false;
    constructor(container, ctx, chart, callbacks, track) {
        this.ctx = ctx;
        this.chart = chart;
        this.callbacks = callbacks;
        this.renderer = new GameRenderer(container);
        this.track = track ?? new SynthTrack(ctx);
        this.score = new ScoreState(chart.notes.length);
        this.input = new InputController((x, y) => this.renderer.padFromScreen(x, y), (pad) => this.renderer.setHoveredPad(pad));
        this.input.attach();
    }
    async start(countdownMs) {
        if (this.ctx.state === "suspended") {
            try {
                await this.ctx.resume();
            }
            catch {
                // Der Nutzer kann Audio später über einen Klick freigeben.
            }
        }
        this.countdownEnds = performance.now() + Math.max(800, countdownMs);
        this.lastCountdown = -1;
        this.clockNow();
        this.raf = requestAnimationFrame(this.tick);
    }
    clockNow() {
        this.renderer.render();
    }
    get songTime() {
        return this.ctx.currentTime - this.audioStartAt;
    }
    tick = () => {
        if (this.disposed)
            return;
        const now = performance.now();
        if (this.phase === "countdown") {
            const remaining = this.countdownEnds - now;
            if (remaining <= 0) {
                this.beginSong();
            }
            else {
                const value = Math.max(1, Math.min(3, Math.ceil(remaining / 1000)));
                if (value !== this.lastCountdown) {
                    this.lastCountdown = value;
                    this.callbacks.onCountdown(value);
                }
                this.renderer.render();
            }
        }
        if (this.phase === "playing") {
            if (this.ctx.state === "suspended" && now - this.lastResumeAt > 1000) {
                this.lastResumeAt = now;
                void this.ctx.resume();
            }
            const time = this.songTime;
            this.updateHover(time);
            const missed = this.score.update(this.chart.notes, time);
            if (missed.length > 0) {
                for (const note of missed) {
                    this.renderer.flashPad(note.pad, "miss");
                }
                this.callbacks.onJudgment("miss", this.score.combo);
            }
            this.renderer.render(this.chart.notes, time, this.score.judged, TRAVEL);
            this.emitStats(false);
            if (this.score.failed) {
                this.finish();
                return;
            }
            if (time > this.chart.duration + 0.5) {
                this.finish();
                return;
            }
        }
        if (!this.disposed) {
            this.raf = requestAnimationFrame(this.tick);
        }
    };
    beginSong() {
        this.phase = "playing";
        this.audioStartAt = this.ctx.currentTime + 0.08;
        this.track.start(this.audioStartAt);
        this.callbacks.onCountdown("GO");
        this.lastStatsAt = 0;
    }
    updateHover(time) {
        if (time < -0.1)
            return;
        const pad = this.input.hoveredPad;
        if (pad === null)
            return;
        let hitAny = false;
        for (;;) {
            const hit = this.score.tryHover(this.chart.notes, pad, time);
            if (!hit)
                break;
            this.renderer.flashPad(pad, hit.judgment);
            this.track.hit(hit.judgment);
            this.callbacks.onJudgment(hit.judgment, this.score.combo);
            hitAny = true;
        }
        if (hitAny) {
            this.emitStats(true);
        }
    }
    emitStats(force) {
        const now = performance.now();
        if (!force && now - this.lastStatsAt < 55)
            return;
        this.lastStatsAt = now;
        const stats = this.score.snapshot();
        const progress = Math.max(0, Math.min(1, this.songTime / this.chart.duration));
        this.callbacks.onStats(stats, progress);
    }
    finish() {
        if (this.phase === "done")
            return;
        this.phase = "done";
        this.score.finalize(this.chart.notes);
        this.track.stop();
        const stats = this.score.snapshot();
        this.callbacks.onStats(stats, 1);
        this.callbacks.onCountdown("");
        this.callbacks.onFinish(stats);
        this.dispose();
    }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        cancelAnimationFrame(this.raf);
        this.input.detach();
        this.track.stop();
        this.renderer.dispose();
    }
}
