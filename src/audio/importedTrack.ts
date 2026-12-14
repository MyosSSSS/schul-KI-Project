import type { Judgment } from "../types";
import { playHitSound } from "./hitSounds";
import type { GameTrack } from "./track";

/**
 * Spielt die Audiodatei einer importierten Rhythia-Map als AudioBuffer
 * und erzeugt die gleichen Treffer-Sounds wie der SynthTrack.
 * Die Instanz lebt nur im Arbeitsspeicher und wird mit der Map verworfen.
 */
export class ImportedTrack implements GameTrack {
  private readonly ctx: AudioContext;
  private readonly buffer: AudioBuffer;
  private readonly gain: GainNode;
  private source: AudioBufferSourceNode | null = null;

  constructor(ctx: AudioContext, buffer: AudioBuffer) {
    this.ctx = ctx;
    this.buffer = buffer;

    this.gain = ctx.createGain();
    this.gain.gain.value = 0.9;
    this.gain.connect(ctx.destination);
  }

  start(at: number): void {
    const source = this.ctx.createBufferSource();
    source.buffer = this.buffer;
    source.connect(this.gain);

    const now = this.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setValueAtTime(0.9, now);

    source.start(at);
    this.source = source;
  }

  stop(): void {
    const now = this.ctx.currentTime;
    this.gain.gain.cancelScheduledValues(now);
    this.gain.gain.setValueAtTime(this.gain.gain.value, now);
    this.gain.gain.linearRampToValueAtTime(0.0001, now + 0.2);

    if (this.source) {
      try {
        this.source.stop(now + 0.25);
      } catch {
        // Quelle läuft bereits nicht mehr.
      }
      this.source = null;
    }
  }

  hit(judgment: Judgment): void {
    playHitSound(this.ctx, this.ctx.destination, judgment);
  }
}
