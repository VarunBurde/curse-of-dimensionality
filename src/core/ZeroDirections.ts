/** The First Sound: a point has nowhere to go, but it can feel time. */

// ── I · resonance: small pushes, in a bell's own rhythm, grow into a great swing
export interface Bell {
  x: number;
  v: number;
  /** Seconds there and back. */
  period: number;
}
export const PUSH = 0.2;
/** It strikes when it swings this far. */
export const RINGS = 1;
/** Which bells hang in the dark, and which of them must ring (the other must not). */
export const BELL_ROUNDS: readonly { periods: readonly number[]; want: number }[] = [
  { periods: [2.6], want: 0 },
  { periods: [2.6, 1.7], want: 0 },
  { periods: [2.6, 1.7], want: 1 },
];
export const hang = (round: number): Bell[] => BELL_ROUNDS[round].periods.map((period, i) => ({ x: i ? -0.15 : 0.15, v: 0, period }));
export function bellStep(b: Bell, dt: number): void {
  const w = (2 * Math.PI) / b.period;
  b.v += (-w * w * b.x - 0.1 * b.v) * dt;
  b.x += b.v * dt;
}
/** −1: a push from the warm side toward the cold; +1: the other way. Every bell in the room feels it. */
export function pushBell(b: Bell, way: -1 | 1): boolean {
  const good = b.v * way > 0;
  b.v += (way * PUSH * 2 * Math.PI) / b.period;
  return good;
}
/** A hand laid on the bells. */
export function hush(b: Bell): void {
  b.x *= 0.35;
  b.v *= 0.35;
}

// ── II · Fourier: one rich hum is a sum of pure notes, and can be taken apart again
export const LOW = 1;
export const HIGH = 2.2;
export const HUMS: readonly { notes: readonly number[]; loud: readonly number[] }[] = [
  { notes: [1.75], loud: [1] },
  { notes: [1.25, 1.875], loud: [1, 1] },
  { notes: [1.2, 1.5, 1.62], loud: [1, 0.8, 0.45] }, // two nearly the same, one of them quiet
];
export const CATCH = 0.03;
/** How strongly a hidden note answers yours. */
export const answers = (mine: number, note: number): number => 1 / (1 + ((mine - note) / CATCH) ** 2);
/** The note you are on, among those still hidden (−1: none). */
export function noteAt(round: number, caught: readonly boolean[], mine: number): number {
  let best = -1;
  HUMS[round].notes.forEach((n, i) => {
    if (!caught[i] && Math.abs(n - mine) <= CATCH && (best < 0 || Math.abs(n - mine) < Math.abs(HUMS[round].notes[best] - mine))) best = i;
  });
  return best;
}
/** What is left of the hum when the caught notes are taken away. */
export const hum = (round: number, caught: readonly boolean[], t: number): number =>
  HUMS[round].notes.reduce((sum, n, i) => sum + (caught[i] ? 0 : HUMS[round].loud[i] * Math.sin(2 * Math.PI * n * t)), 0);

// ── The human's pool: two waves from two places can cancel at one spot, never everywhere
/** Height at distance `a` from the first source and `b` from the second, whose wave is `phase` late. */
export const twoWaves = (a: number, b: number, k: number, wt: number, phase: number): number => (Math.sin(k * a - wt) + Math.sin(k * b - wt + phase)) / 2;
