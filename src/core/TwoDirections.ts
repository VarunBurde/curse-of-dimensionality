/**
 * 2D rules: a lamp, a flat screen, and you between them (similar triangles). Your shadow is
 * (lamp to screen) / (lamp to you) times your size, and slides that many times faster than you walk.
 */
export const LAMP_Z = 8.5;
export const SCREEN_Z = -6;
export const TALL = 1.85;
export const GROUND = 0.45;
export const MOST = 2.1;

export function shadowSize(z: number): number {
  return Math.max(1, Math.min(MOST, (LAMP_Z - SCREEN_Z) / Math.max(0.5, LAMP_Z - z)));
}
/** Where on the screen (the lamp stands at x = 0). */
export const shadowAt = (x: number, z: number) => x * shadowSize(z);
/** How high up the screen the shadow's head is. */
export const shadowTop = (z: number) => GROUND + TALL * shadowSize(z);

export const GATE_X = -6;
const GATE_HALF = 0.35, SHUT = 1;
/** One bell each side of the gate, too high for a small shadow. */
export const BELLS = [
  { x: -8.8, y: 3.75 },
  { x: -3.9, y: 3.95 },
];
/** Round 1: just ring. Round 2: ring, then go right under the gate. Round 3: ring the other bell, back left, as it sinks. */
export const ROUNDS = [
  { bell: 0, seconds: 0, sinks: false },
  { bell: 0, seconds: 8, sinks: false },
  { bell: 1, seconds: 7, sinks: true },
];

export function rings(bell: number, x: number, z: number): boolean {
  return Math.abs(shadowAt(x, z) - BELLS[bell].x) < 0.75 && shadowTop(z) >= BELLS[bell].y;
}
/** Height of the gap under the gate with `left` seconds to go. */
export function gapAt(round: number, left: number): number {
  const r = ROUNDS[Math.min(round, ROUNDS.length - 1)];
  if (left <= 0 || !r.seconds) return SHUT;
  return r.sinks ? SHUT + 2.3 * Math.min(1, left / r.seconds) : SHUT + 1.85 * Math.min(1, left);
}
/** Below this even the smallest shadow cannot get under. */
export const TOO_LOW = shadowTop(-5.1);
export function hitsGate(x: number, z: number, gap: number): boolean {
  return Math.abs(shadowAt(x, z) - GATE_X) < GATE_HALF + 0.25 * shadowSize(z) && shadowTop(z) > gap;
}
export function across(round: number, x: number, z: number): boolean {
  const sx = shadowAt(x, z);
  return round === 1 ? sx > GATE_X + 1.1 : sx < GATE_X - 1.1;
}
