import { playHitSound } from "./hitSounds.js";
/**
 * Spielt die Audiodatei einer importierten Rhythia-Map als AudioBuffer
 * und erzeugt die gleichen Treffer-Sounds wie der SynthTrack.
 * Die Instanz lebt nur im Arbeitsspeicher und wird mit der Map verworfen.
 */
export class ImportedTrack {
    ctx;
    buffer;
    gain;
    source = null;
    constructor(ctx, buffer) {
        this.ctx = ctx;
        this.buffer = buffer;
        this.gain = ctx.createGain();
        this.gain.gain.value = 0.9;
        this.gain.connect(ctx.destination);
    }
    start(at) {
        const source = this.ctx.createBufferSource();
        source.buffer = this.buffer;
        source.connect(this.gain);
        const now = this.ctx.currentTime;
        this.gain.gain.cancelScheduledValues(now);
        this.gain.gain.setValueAtTime(0.9, now);
        source.start(at);
        this.source = source;
    }
    stop() {
        const now = this.ctx.currentTime;
        this.gain.gain.cancelScheduledValues(now);
        this.gain.gain.setValueAtTime(this.gain.gain.value, now);
        this.gain.gain.linearRampToValueAtTime(0.0001, now + 0.2);
        if (this.source) {
            try {
                this.source.stop(now + 0.25);
            }
            catch {
                // Quelle läuft bereits nicht mehr.
            }
            this.source = null;
        }
    }
    hit(judgment) {
        playHitSound(this.ctx, this.ctx.destination, judgment);
    }
}
