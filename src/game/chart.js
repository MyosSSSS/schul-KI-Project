import { mulberry32 } from "../util/rng.js";
import { BEAT_SECONDS, LEAD_IN_BEATS, SONG, SONG_DURATION, TOTAL_BEATS } from "./song.js";
const PATTERNS = [
    [1, 0, 1, 0, 1, 1, 0, 1],
    [1, 0, 0, 1, 0, 1, 1, 0],
    [1, 1, 0, 1, 0, 0, 1, 0],
    [1, 0, 1, 1, 0, 1, 0, 1],
    [0, 1, 1, 0, 1, 0, 1, 1],
    [1, 0, 1, 0, 1, 0, 1, 1],
    [1, 1, 0, 0, 1, 1, 0, 1],
    [1, 0, 0, 1, 1, 0, 1, 1],
];
function pushNote(notes, time, pad) {
    if (time < 0 || time > SONG_DURATION)
        return;
    notes.push({ time, pad });
}
export function generateChart(seed) {
    const safeSeed = seed >>> 0 || 1;
    const rand = mulberry32(safeSeed ^ 0x9e3779b9);
    const notes = [];
    const firstBeat = LEAD_IN_BEATS;
    const endBeat = TOTAL_BEATS - 2;
    let lastPad = 4;
    for (let bar = Math.floor(firstBeat / 4); bar < SONG.bars - 1; bar++) {
        const section = Math.min(3, Math.floor(bar / 8));
        const pattern = PATTERNS[Math.floor(rand() * PATTERNS.length)];
        const skipChance = section === 0 ? 0.4 : section === 1 ? 0.12 : 0;
        for (let step = 0; step < 8; step++) {
            const beat = bar * 4 + step * 0.5;
            if (beat < firstBeat || beat >= endBeat)
                continue;
            if (pattern[step] !== 1)
                continue;
            if (rand() < skipChance)
                continue;
            let pad = Math.floor(rand() * 9);
            if (pad === lastPad && rand() < 0.65) {
                pad = (pad + 1 + Math.floor(rand() * 8)) % 9;
            }
            lastPad = pad;
            const time = beat * BEAT_SECONDS;
            pushNote(notes, time, pad);
            const chordChance = section >= 2 ? 0.22 : section === 1 ? 0.1 : 0.04;
            if (rand() < chordChance) {
                let second = Math.floor(rand() * 9);
                if (second === pad)
                    second = (second + 4) % 9;
                pushNote(notes, time, second);
            }
            if (section === 2 && step % 2 === 1 && rand() < 0.18 && beat + 0.5 < endBeat) {
                const ghostPad = (pad + 2 + Math.floor(rand() * 3)) % 9;
                pushNote(notes, time + BEAT_SECONDS * 0.5, ghostPad);
            }
        }
    }
    notes.sort((a, b) => a.time - b.time || a.pad - b.pad);
    const deduped = [];
    for (const note of notes) {
        const prev = deduped[deduped.length - 1];
        if (prev && prev.pad === note.pad && Math.abs(prev.time - note.time) < 0.001)
            continue;
        deduped.push(note);
    }
    return {
        id: SONG.id,
        title: SONG.title,
        bpm: SONG.bpm,
        duration: SONG_DURATION,
        seed: safeSeed,
        notes: deduped,
    };
}
