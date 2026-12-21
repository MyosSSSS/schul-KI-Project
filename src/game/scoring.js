export const WINDOWS = {
    perfect: 0.045,
    great: 0.09,
    good: 0.14,
};
const WEIGHTS = {
    perfect: 1,
    great: 0.75,
    good: 0.45,
    miss: 0,
};
const POINTS = {
    perfect: 300,
    great: 200,
    good: 100,
    miss: 0,
};
export class ScoreState {
    total;
    judged;
    score = 0;
    combo = 0;
    maxCombo = 0;
    health = 100;
    failed = false;
    perfect = 0;
    great = 0;
    good = 0;
    miss = 0;
    weighted = 0;
    judgedCount = 0;
    cursor = 0;
    constructor(total) {
        this.total = total;
        this.judged = new Uint8Array(total);
    }
    tryHover(notes, pad, time) {
        if (this.failed)
            return null;
        let bestIndex = -1;
        let bestDelta = Number.POSITIVE_INFINITY;
        for (let i = this.cursor; i < notes.length; i++) {
            const note = notes[i];
            const delta = note.time - time;
            if (delta > WINDOWS.perfect)
                break;
            if (this.judged[i] || note.pad !== pad)
                continue;
            if (delta < -WINDOWS.good)
                continue;
            if (Math.abs(delta) < Math.abs(bestDelta)) {
                bestDelta = delta;
                bestIndex = i;
            }
        }
        if (bestIndex < 0)
            return null;
        const abs = Math.abs(bestDelta);
        const judgment = abs <= WINDOWS.perfect ? "perfect" : abs <= WINDOWS.great ? "great" : "good";
        this.judged[bestIndex] = 1;
        this.apply(judgment);
        return { index: bestIndex, judgment };
    }
    update(notes, time) {
        const missed = [];
        while (this.cursor < notes.length) {
            const note = notes[this.cursor];
            if (note.time + WINDOWS.good >= time)
                break;
            if (!this.judged[this.cursor]) {
                this.judged[this.cursor] = 1;
                this.apply("miss");
                missed.push(note);
            }
            this.cursor++;
        }
        return missed;
    }
    finalize(notes) {
        for (let i = 0; i < notes.length; i++) {
            if (!this.judged[i]) {
                this.judged[i] = 1;
                this.apply("miss");
            }
        }
    }
    apply(judgment) {
        this.judgedCount++;
        this.weighted += WEIGHTS[judgment];
        if (judgment === "miss") {
            this.miss++;
            this.combo = 0;
            this.health = Math.max(0, this.health - 7.5);
            if (this.health <= 0)
                this.failed = true;
        }
        else {
            if (judgment === "perfect")
                this.perfect++;
            else if (judgment === "great")
                this.great++;
            else
                this.good++;
            this.combo++;
            this.maxCombo = Math.max(this.maxCombo, this.combo);
            const multiplier = 1 + Math.min(this.combo, 100) * 0.015;
            this.score += Math.round(POINTS[judgment] * multiplier);
            const heal = judgment === "perfect" ? 0.8 : judgment === "great" ? 0.35 : -0.5;
            this.health = Math.max(0, Math.min(100, this.health + heal));
        }
    }
    get accuracy() {
        if (this.judgedCount === 0)
            return 100;
        return (this.weighted / this.judgedCount) * 100;
    }
    snapshot() {
        return {
            score: this.score,
            combo: this.combo,
            maxCombo: this.maxCombo,
            accuracy: this.accuracy,
            health: this.health,
            judged: this.judgedCount,
            total: this.total,
            perfect: this.perfect,
            great: this.great,
            good: this.good,
            miss: this.miss,
            failed: this.failed,
        };
    }
}
export function gradeFor(accuracy) {
    if (accuracy >= 98)
        return "S";
    if (accuracy >= 94)
        return "A";
    if (accuracy >= 88)
        return "B";
    if (accuracy >= 80)
        return "C";
    return "D";
}
