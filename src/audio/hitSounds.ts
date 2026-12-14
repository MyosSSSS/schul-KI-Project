import type { Judgment } from "../types";

/**
 * Spielt den kurzen Treffer-Sound für ein Urteil.
 * Wird vom SynthTrack und vom ImportedTrack genutzt, damit sich
 * importierte Maps genauso anfühlen wie der eingebaute Song.
 */
export function playHitSound(ctx: AudioContext, destination: AudioNode, judgment: Judgment): void {
  if (ctx.state !== "running") return;

  const now = ctx.currentTime;
  const freq =
    judgment === "perfect" ? 1174.66 : judgment === "great" ? 880 : judgment === "good" ? 659.25 : 110;
  const length = judgment === "miss" ? 0.2 : 0.09;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = judgment === "miss" ? "sine" : "triangle";
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(judgment === "miss" ? 0.2 : 0.12, now + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
  osc.connect(gain);
  gain.connect(destination);
  osc.start(now);
  osc.stop(now + length + 0.05);
}
