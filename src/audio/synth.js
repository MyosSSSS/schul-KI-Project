import { BEAT_SECONDS, SONG } from "../game/song.js";
import { playHitSound } from "./hitSounds.js";
const CHORDS = [
    [110.0, 220.0, 261.63, 329.63],
    [87.31, 174.61, 220.0, 261.63],
    [130.81, 261.63, 329.63, 392.0],
    [98.0, 196.0, 246.94, 293.66],
];
const BASS_PATTERN = [
    [0, 0.42],
    [1.5, 0.3],
    [2, 0.42],
    [3.25, 0.55],
];
export class SynthTrack {
    ctx;
    master;
    music;
    sfx;
    delay;
    noise;
    events = [];
    timer = null;
    startedAt = 0;
    pointer = 0;
    running = false;
    constructor(ctx) {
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
    createNoise(ctx) {
        const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        return buffer;
    }
    start(at) {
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
    stop() {
        this.running = false;
        this.stopTimer();
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setValueAtTime(this.master.gain.value, now);
        this.master.gain.linearRampToValueAtTime(0.0001, now + 0.2);
    }
    hit(judgment) {
        playHitSound(this.ctx, this.sfx, judgment);
    }
    stopTimer() {
        if (this.timer !== null) {
            window.clearInterval(this.timer);
            this.timer = null;
        }
    }
    pump() {
        if (!this.running)
            return;
        const horizon = this.ctx.currentTime + 2;
        while (this.pointer < this.events.length) {
            const event = this.events[this.pointer];
            const when = this.startedAt + event.time;
            if (when > horizon)
                break;
            this.pointer++;
            if (when < this.ctx.currentTime - 0.03)
                continue;
            event.play(Math.max(when, this.ctx.currentTime + 0.005));
        }
    }
    buildEvents() {
        const events = [];
        const add = (time, play) => {
            events.push({ time, play });
        };
        const kick = (when) => {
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
        const noiseHit = (when, duration, filterType, filterFreq, peak, q = 0.8) => {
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
        const snare = (when) => noiseHit(when, 0.16, "bandpass", 1800, 0.32, 0.9);
        const hat = (when, level) => noiseHit(when, 0.035, "highpass", 7200, level);
        const crash = (when) => noiseHit(when, 0.55, "highpass", 4200, 0.12);
        const bass = (freq, when, duration) => {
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
        const pad = (freq, when, duration) => {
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
        const lead = (freq, when, duration, level) => {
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
            const chord = CHORDS[bar % CHORDS.length];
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
                    const freq = chord[(step + bar) % chord.length] * 2;
                    const accent = step % 2 === 0;
                    const level = section === 3 ? 0.075 : 0.055;
                    add(barTime + step * 0.5 * BEAT_SECONDS, (when) => lead(freq, when, accent ? 0.24 : 0.14, accent ? level : level * 0.7));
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
