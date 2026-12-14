import type { Chart, Judgment, RunStats } from "../types";
import type { GameTrack } from "../audio/track";
import { SynthTrack } from "../audio/synth";
import { InputController } from "./input";
import { GameRenderer } from "./renderer";
import { ScoreState } from "./scoring";

const TRAVEL = 1.55;

export interface EngineCallbacks {
  onStats: (stats: RunStats, progress: number) => void;
  onJudgment: (judgment: Judgment, combo: number) => void;
  onCountdown: (value: number | "GO" | "") => void;
  onFinish: (stats: RunStats) => void;
}

export class GameEngine {
  private readonly renderer: GameRenderer;
  private readonly track: GameTrack;
  private readonly score: ScoreState;
  private readonly input: InputController;

  private phase: "countdown" | "playing" | "done" = "countdown";
  private raf = 0;
  private countdownEnds = 0;
  private audioStartAt = 0;
  private lastCountdown = 0;
  private lastStatsAt = 0;
  private lastResumeAt = 0;
  private disposed = false;

  constructor(
    container: HTMLElement,
    private readonly ctx: AudioContext,
    private readonly chart: Chart,
    private readonly callbacks: EngineCallbacks,
    track?: GameTrack,
  ) {
    this.renderer = new GameRenderer(container);
    this.track = track ?? new SynthTrack(ctx);
    this.score = new ScoreState(chart.notes.length);
    this.input = new InputController(
      container,
      (pad) => this.handlePad(pad),
      (x, y) => this.renderer.padFromScreen(x, y),
    );
    this.input.attach();
  }

  async start(countdownMs: number): Promise<void> {
    if (this.ctx.state === "suspended") {
      try {
        await this.ctx.resume();
      } catch {
        // Der Nutzer kann Audio später über einen Klick freigeben.
      }
    }
    this.countdownEnds = performance.now() + Math.max(800, countdownMs);
    this.lastCountdown = -1;
    this.clockNow();
    this.raf = requestAnimationFrame(this.tick);
  }

  private clockNow(): void {
    this.renderer.render();
  }

  private get songTime(): number {
    return this.ctx.currentTime - this.audioStartAt;
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();

    if (this.phase === "countdown") {
      const remaining = this.countdownEnds - now;
      if (remaining <= 0) {
        this.beginSong();
      } else {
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

  private beginSong(): void {
    this.phase = "playing";
    this.audioStartAt = this.ctx.currentTime + 0.08;
    this.track.start(this.audioStartAt);
    this.callbacks.onCountdown("GO");
    this.lastStatsAt = 0;
  }

  private handlePad(pad: number): void {
    if (this.phase !== "playing") return;
    const time = this.songTime;
    if (time < -0.1) return;

    const hit = this.score.tryHit(this.chart.notes, pad, time);
    if (!hit) {
      this.renderer.pulsePad(pad);
      return;
    }

    this.renderer.flashPad(pad, hit.judgment);
    this.track.hit(hit.judgment);
    this.callbacks.onJudgment(hit.judgment, this.score.combo);
    this.emitStats(true);
  }

  private emitStats(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastStatsAt < 55) return;
    this.lastStatsAt = now;

    const stats = this.score.snapshot();
    const progress = Math.max(0, Math.min(1, this.songTime / this.chart.duration));
    this.callbacks.onStats(stats, progress);
  }

  private finish(): void {
    if (this.phase === "done") return;
    this.phase = "done";

    this.score.finalize(this.chart.notes);
    this.track.stop();

    const stats = this.score.snapshot();
    this.callbacks.onStats(stats, 1);
    this.callbacks.onCountdown("");
    this.callbacks.onFinish(stats);
    this.dispose();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.input.detach();
    this.track.stop();
    this.renderer.dispose();
  }
}
