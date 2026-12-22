/**
 * 1D rules. On a line nothing can pass, but a push can: beads meet head on and share it so that
 * momentum and energy both stay the same (elastic collisions).
 */
export interface Bead {
  x: number;
  v: number;
  m: number;
}
export const BEAD = 0.3;
const GAP = 2 * BEAD + 0.01;
/** Slower than this (against the push's own speed) and a bead counts as staying put. */
export const STILL = 0.02;

/** Each round: the row's masses, and how many beads must fly off its left and right ends. */
export const PUSHES: { row: number[]; left: number; right: number }[] = [
  { row: [1, 1, 1, 1, 1], left: 0, right: 1 }, // one in, one out
  { row: [1, 1, 1, 1, 1], left: 1, right: 2 }, // pushes from both ends go through each other
  { row: [1, 1, 3], left: 2, right: 3 }, // the heavy bead sends some of it back
  { row: Array<number>(15).fill(1), left: 2, right: 3 }, // the long line answers from its far end
];

/** `near` beads waiting on the left, the row about x = 0, `far` beads waiting on the right. */
export function lineUp(row: number[], near: number, far: number): Bead[] {
  const half = ((row.length - 1) / 2) * GAP, wait = half + 1.8;
  const out: Bead[] = [];
  for (let i = near - 1; i >= 0; i--) out.push({ x: -wait - i * GAP, v: 0, m: 1 });
  row.forEach((m, i) => out.push({ x: -half + i * GAP, v: 0, m }));
  for (let i = 0; i < far; i++) out.push({ x: wait + i * GAP, v: 0, m: 1 });
  return out;
}
export function strike(beads: Bead[], near: number, far: number, speed = 1): void {
  for (let i = 0; i < near; i++) beads[i].v = speed;
  for (let i = 0; i < far; i++) beads[beads.length - 1 - i].v = -speed;
}

/** Move the beads on by dt, meeting by meeting. Returns the last bead that was hit, or -1. */
export function advance(beads: Bead[], dt: number): number {
  let hit = -1;
  for (let guard = 0; guard < 2000; guard++) {
    let first = dt, at = -1;
    for (let i = 0; i + 1 < beads.length; i++) {
      const closing = beads[i].v - beads[i + 1].v;
      if (closing < 1e-9) continue;
      const t = Math.max(0, (beads[i + 1].x - beads[i].x - 2 * BEAD) / closing);
      if (t < first) [first, at] = [t, i];
    }
    for (const b of beads) b.x += b.v * first;
    dt -= first;
    if (at < 0) return hit;
    const a = beads[at], b = beads[at + 1], all = a.m + b.m;
    const va = ((a.m - b.m) * a.v + 2 * b.m * b.v) / all;
    b.v = ((b.m - a.m) * b.v + 2 * a.m * a.v) / all;
    a.v = va;
    hit = at + 1;
  }
  return hit;
}

/** How many beads leave each end, once every meeting is over. */
export function leaves(row: number[], near: number, far: number): { left: number; right: number } {
  const beads = lineUp(row, near, far);
  strike(beads, near, far);
  advance(beads, 1e6);
  return { left: beads.filter((b) => b.v < -STILL).length, right: beads.filter((b) => b.v > STILL).length };
}

/** Euler: the push that bends a line goes as 1 / (free length)², so the longest free piece decides. */
export const PROPS = [-3.5, 3.5];
export const LINE_END = 10.5;
export function pushNeeded(standing: readonly boolean[]): number {
  let from = -LINE_END, longest = 0;
  for (let i = 0; i <= PROPS.length; i++) {
    if (i < PROPS.length && !standing[i]) continue;
    const to = i < PROPS.length ? PROPS[i] : LINE_END;
    longest = Math.max(longest, to - from);
    from = to;
  }
  return ((2 * LINE_END) / longest) ** 2;
}
