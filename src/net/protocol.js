const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function randomCode(length = 5) {
    let result = "";
    for (let i = 0; i < length; i++) {
        result += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    return result;
}
export function cleanName(raw) {
    if (typeof raw !== "string")
        return "Spieler";
    const cleaned = raw
        .replace(/[^\p{L}\p{N} _-]/gu, "")
        .trim()
        .slice(0, 16);
    return cleaned.length >= 2 ? cleaned : "Spieler";
}
function clampNumber(value, fallback, min, max) {
    if (typeof value !== "number" || !Number.isFinite(value))
        return fallback;
    return Math.min(max, Math.max(min, value));
}
export function sanitizeStats(raw) {
    const data = (typeof raw === "object" && raw !== null ? raw : {});
    return {
        score: Math.round(clampNumber(data.score, 0, 0, 99999999)),
        combo: Math.round(clampNumber(data.combo, 0, 0, 9999)),
        maxCombo: Math.round(clampNumber(data.maxCombo, 0, 0, 9999)),
        accuracy: clampNumber(data.accuracy, 100, 0, 100),
        health: clampNumber(data.health, 100, 0, 100),
        progress: clampNumber(data.progress, 0, 0, 1),
        failed: data.failed === true,
        finished: data.finished === true,
    };
}
export function emptyStats() {
    return {
        score: 0,
        combo: 0,
        maxCombo: 0,
        accuracy: 100,
        health: 100,
        progress: 0,
        failed: false,
        finished: false,
    };
}
export function entryFromStats(id, name, raw) {
    const stats = sanitizeStats(raw);
    return {
        id,
        name: cleanName(name),
        score: stats.score,
        accuracy: stats.accuracy,
        maxCombo: stats.maxCombo,
        failed: stats.failed,
    };
}
export function isRecord(value) {
    return typeof value === "object" && value !== null;
}
