import { BEAT_SECONDS, SONG } from "../game/song";
import type { Judgment } from "../types";

interface TrackEvent {
  time: number;
  play: (when: number) => void;
}

const CHORDS: ReadonlyArray<ReadonlyArray<number>> = [
  [110.0, 220.0, 261.63, 329.63],
  [87.31, 174.61, 220.0, 261.63],
  [130.81, 261.63, 329.63, 392.0],
  [98.0, 196.0, 246.94, 293.66],
];

const BASS_PATTERN: ReadonlyArray<readonly [number, number]> = [
  [0, 0.42],
  [1.5, 0.3],
  [2, 0.42],
  [3.25, 0.55],
];

export class SynthTrack {
  private readonly ctx: AudioContext;
  private readonly master: GainNode;
  private readonly music: GainNode;
  private readonly sfx: GainNode;
  private readonly delay: DelayNode;
  private readonly noise: AudioBuffer;
  private events: TrackEvent[] = [];
  private timer: number | null = null;
  private startedAt = 0;
  private pointer = 0;
  private running = false;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 18;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.006;
    compressor.release.value = 0.22;
    compressor.connect(ctx.destination);

    this.master = ctx.createGain();
    this.master.gain.value = 0.72;
    this.master.connect(compressor);

    this.music = ctx.createGain();
    this.music.gain.value = 0.9;
    this.music.connect(this.master);

    this.sfx = ctx.createGain();
    this.sfx.gain.value = 0.55;
    this.sfx.connect(this.master);

    this.delay = ctx.createDelay(1);
    this.delay.delayTime.value = BEAT_SECONDS * 0.5;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.24;
    const wet = ctx.createGain();
    wet.gain.value = 0.16;
    this.delay.connect(feedback);
    feedback.connect(this.delay);
    this.delay.connect(wet);
    wet.connect(this.music);

    this.noise = this.createNoise(ctx);
  }

  private createNoise(ctx: AudioContext): AudioBuffer {
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  start(at: number): void {
    this.stopTimer();
    this.buildEvents();
    this.startedAt = at;
    this.pointer = 0;
    this.running = true;

    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(0.72, now);

    this.timer = window.setInterval(() => this.pump(), 200);
    this.pump();
  }

  stop(): void {
    this.running = false;
    this.stopTimer();
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(this.master.gain.value, now);
    this.master.gain.linearRampToValueAtTime(0.0001, now + 0.2);
  }

  hit(judgment: Judgment): void {
    if (this.ctx.state !== "running") return;

    const now = this.ctx.currentTime;
    const freq =
      judgment === "perfect" ? 1174.66 : judgment === "great" ? 880 : judgment === "good" ? 659.25 : 110;
    const length = judgment === "miss" ? 0.2 : 0.09;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = judgment === "miss" ? "sine" : "triangle";
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(judgment === "miss" ? 0.2 : 0.12, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    osc.connect(gain);
    gain.connect(this.sfx);
    osc.start(now);
    osc.stop(now + length + 0.05);
  }

  private stopTimer(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  private pump(): void {
    if (!this.running) return;
    const horizon = this.ctx.currentTime + 2;
    while (this.pointer < this.events.length) {
      const event = this.events[this.pointer]!;
      const when = this.startedAt + event.time;
      if (when > horizon) break;
      this.pointer++;
      if (when < this.ctx.currentTime - 0.03) continue;
      event.play(Math.max(when, this.ctx.currentTime + 0.005));
    }
  }

  private buildEvents(): void {
    const events: TrackEvent[] = [];
    const add = (time: number, play: (when: number) => void): void => {
      events.push({ time, play });
    };

    const kick = (when: number): void => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(155, when);
      osc.frequency.exponentialRampToValueAtTime(44, when + 0.13);
      gain.gain.setValueAtTime(0.9, when);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.32);
      osc.connect(gain);
      gain.connect(this.music);
      osc.start(when);
      osc.stop(when + 0.36);
    };

    const noiseHit = (
      when: number,
      duration: number,
      filterType: BiquadFilterType,
      filterFreq: number,
      peak: number,
      q = 0.8,
    ): void => {
      const source = this.ctx.createBufferSource();
      source.buffer = this.noise;
      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, when);
      filter.Q.value = q;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(peak, when);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.music);
      source.start(when);
      source.stop(when + duration + 0.02);
    };

    const snare = (when: number): void => noiseHit(when, 0.16, "bandpass", 1800, 0.32, 0.9);
    const hat = (when: number, level: number): void => noiseHit(when, 0.035, "highpass", 7200, level);
    const crash = (when: number): void => noiseHit(when, 0.55, "highpass", 4200, 0.12);

    const bass = (freq: number, when: number, duration: number): void => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(freq, when);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(260, when);
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(0.22, when + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.music);
      osc.start(when);
      osc.stop(when + duration + 0.05);
    };

    const pad = (freq: number, when: number, duration: number): void => {
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(950, when);
      filter.frequency.linearRampToValueAtTime(1500, when + duration * 0.5);
      filter.Q.value = 0.6;

      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.linearRampToValueAtTime(0.035, when + 0.35);
      gain.gain.setValueAtTime(0.035, when + duration - 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
      filter.connect(gain);
      gain.connect(this.music);

      for (const detune of [-6, 6]) {
        const osc = this.ctx.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(freq, when);
        osc.detune.setValueAtTime(detune, when);
        osc.connect(filter);
        osc.start(when);
        osc.stop(when + duration + 0.05);
      }
    };

    const lead = (freq: number, when: number, duration: number, level: number): void => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(freq, when);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(2800, when);
      filter.Q.value = 1.2;
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(level, when + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.music);
      gain.connect(this.delay);
      osc.start(when);
      osc.stop(when + duration + 0.05);
    };

    for (let bar = 0; bar < SONG.bars; bar++) {
      const barTime = bar * SONG.beatsPerBar * BEAT_SECONDS;
      const chord = CHORDS[bar % CHORDS.length]!;
      const section = Math.floor(bar / 8);

      for (const beat of [0, 2]) {
        add(barTime + beat * BEAT_SECONDS, kick);
      }
      for (const beat of [1, 3]) {
        add(barTime + beat * BEAT_SECONDS, snare);
      }
      for (let step = 0; step < 8; step++) {
        const level = step % 2 === 0 ? 0.12 : 0.07;
        add(barTime + step * 0.5 * BEAT_SECONDS, (when) => hat(when, level));
      }

      for (const [beat, duration] of BASS_PATTERN) {
        const freq = chord[0];
        add(barTime + beat * BEAT_SECONDS, (when) => bass(freq, when, duration));
      }

      for (const freq of chord.slice(1)) {
        add(barTime, (when) => pad(freq, when, 4 * BEAT_SECONDS));
      }

      if (bar >= 2) {
        for (let step = 0; step < 8; step++) {
          const freq = chord[(step + bar) % chord.length]! * 2;
          const accent = step % 2 === 0;
          const level = section === 3 ? 0.075 : 0.055;
          add(barTime + step * 0.5 * BEAT_SECONDS, (when) =>
            lead(freq, when, accent ? 0.24 : 0.14, accent ? level : level * 0.7),
          );
        }
      }

      if (bar % 8 === 0) {
        add(barTime, crash);
      }
    }

    events.sort((a, b) => a.time - b.time);
    this.events = events;
  }
}
