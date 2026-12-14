const NAME_KEY = "pulsegrid.name.v1";
const BEST_KEY = "pulsegrid.best.v1";

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage kann in privaten Browsermodi blockiert sein.
  }
}

export function loadName(): string {
  return read(NAME_KEY) ?? "";
}

export function saveName(name: string): void {
  write(NAME_KEY, name);
}

export function loadBest(): number {
  const raw = read(BEST_KEY);
  const value = raw === null ? 0 : Number.parseInt(raw, 10);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function saveBest(score: number): void {
  if (score > loadBest()) {
    write(BEST_KEY, String(Math.round(score)));
  }
}
