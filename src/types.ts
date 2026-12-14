export type Judgment = "perfect" | "great" | "good" | "miss";

export interface ChartNote {
  time: number;
  pad: number;
}

export interface Chart {
  id: string;
  title: string;
  bpm: number;
  duration: number;
  seed: number;
  notes: ChartNote[];
  artist?: string;
  difficulty?: string;
  source?: "generated" | "imported";
}

export interface RunStats {
  score: number;
  combo: number;
  maxCombo: number;
  accuracy: number;
  health: number;
  judged: number;
  total: number;
  perfect: number;
  great: number;
  good: number;
  miss: number;
  failed: boolean;
}

export interface ResultEntry {
  id: string;
  name: string;
  score: number;
  accuracy: number;
  maxCombo: number;
  failed: boolean;
}

export interface NetStats {
  score: number;
  combo: number;
  maxCombo: number;
  accuracy: number;
  health: number;
  progress: number;
  failed: boolean;
  finished: boolean;
}

export interface LobbyPlayer {
  id: string;
  name: string;
  isHost: boolean;
  ready: boolean;
}
