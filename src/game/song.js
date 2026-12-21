export const SONG = {
    id: "neon-pulse",
    title: "Neon Pulse",
    artist: "PulseGrid Synth",
    bpm: 140,
    bars: 32,
    beatsPerBar: 4,
};
export const BEAT_SECONDS = 60 / SONG.bpm;
export const TOTAL_BEATS = SONG.bars * SONG.beatsPerBar;
export const LEAD_IN_BEATS = 8;
export const SONG_DURATION = TOTAL_BEATS * BEAT_SECONDS;
