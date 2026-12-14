import type { Judgment } from "../types";

/**
 * Gemeinsame Schnittstelle für die Audio-Wiedergabe während einer Runde.
 * Implementierungen: SynthTrack (prozeduraler Song) und ImportedTrack
 * (importierte Rhythia-Map mit echter Audiodatei).
 */
export interface GameTrack {
  /** Plant den Start des Songs zur gegebenen AudioContext-Zeit. */
  start(at: number): void;
  /** Blendet den Song aus und stoppt die Wiedergabe. */
  stop(): void;
  /** Spielt den Treffer-Sound für ein Urteil. */
  hit(judgment: Judgment): void;
}
