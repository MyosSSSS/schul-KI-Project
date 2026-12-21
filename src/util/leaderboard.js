const KEY = "pulsegrid.leaderboard.v1";
const MAX_ENTRIES = 10;
function readRaw() {
    try {
        return window.localStorage.getItem(KEY);
    }
    catch {
        return null;
    }
}
function writeRaw(value) {
    try {
        window.localStorage.setItem(KEY, value);
    }
    catch {
        // Storage kann in privaten Browsermodi blockiert sein.
    }
}
function isValidEntry(value) {
    if (typeof value !== "object" || value === null)
        return false;
    const entry = value;
    return (typeof entry.name === "string" &&
        typeof entry.score === "number" &&
        typeof entry.accuracy === "number" &&
        typeof entry.maxCombo === "number" &&
        typeof entry.song === "string" &&
        typeof entry.timestamp === "number");
}
function sortByScore(entries) {
    return entries.slice().sort((a, b) => b.score - a.score || b.accuracy - a.accuracy);
}
export function loadLeaderboard() {
    const raw = readRaw();
    if (!raw)
        return [];
    try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed))
            return [];
        return sortByScore(parsed.filter(isValidEntry).map((entry) => ({ ...entry })));
    }
    catch {
        return [];
    }
}
export function addLeaderboardEntry(entry) {
    const entries = loadLeaderboard();
    entries.push({ ...entry, score: Math.round(entry.score) });
    const trimmed = sortByScore(entries).slice(0, MAX_ENTRIES);
    writeRaw(JSON.stringify(trimmed));
    return trimmed;
}
export function clearLeaderboard() {
    writeRaw("[]");
}
