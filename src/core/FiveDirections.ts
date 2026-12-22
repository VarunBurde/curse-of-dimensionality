/**
 * The rules of the 5D chamber: true facts about five directions, and the puzzles laid out as data so
 * the tests can prove each one solvable. No DOM, no Three.js.
 *
 * You are at (x, y, z, w, v). You see only the slice of a thing at your own w and v.
 */

/** A direction in five dimensions: x, y, z, w, v. */
export type Dir5 = [number, number, number, number, number];
export interface Hidden {
  w: number;
  v: number;
}

const clamp1 = (n: number) => Math.max(-1, Math.min(1, n));

/** Radius of the slice of a ball of radius r, seen dw and dv away from its centre along W and V. */
export function sliceRadius(r: number, dw: number, dv: number): number {
  return Math.sqrt(Math.max(0, r * r - dw * dw - dv * dv));
}

/** Turn d in the plane of axes a and b, in place. Nothing else changes, and its length never does. */
export function turn5(d: number[], a: number, b: number, angle: number): void {
  const c = Math.cos(angle), s = Math.sin(angle), x = d[a], y = d[b];
  d[a] = x * c - y * s;
  d[b] = x * s + y * c;
}

/** How long a rod of this length looks in our three directions. */
export const shadowLength = (d: Dir5, length: number): number => length * Math.hypot(d[0], d[1], d[2]);

/** Slide along W and V, unless a wall would appear where you stand. */
export function slideHidden(h: Hidden, dw: number, dv: number, blocked: (h: Hidden) => boolean): boolean {
  const next = { w: clamp1(h.w + dw), v: clamp1(h.v + dv) };
  if (blocked(next)) return false;
  h.w = next.w;
  h.v = next.v;
  return true;
}

// ───────────── I · the room 4D could not open ─────────────

/** The cells' walls run the whole length of W, and end here along V. */
export const CELL_TOP = 0.3;
export const cellSolid = (v: number): boolean => v <= CELL_TOP;
/** One cell for each player. */
export const CELLS = [
  { x: 1.4, z: 5.6 },
  { x: 7, z: 8.6 },
  { x: 7, z: 1.8 },
];

// ───────────── II · the stones that swell ─────────────

/** A round pillar: a ball in x, z, w and v, with a flat top. Its slice is a disc. */
export interface Stone {
  x: number;
  z: number;
  w: number;
  v: number;
  r: number;
}
export const STREAM: [number, number] = [-9, -2];
/** Smaller than this and nobody can stand on it. */
export const STAND = 0.5;
export const STONES: Stone[] = [
  { x: 0, z: -3.2, w: -0.5, v: -0.95, r: 1.5 },
  { x: 0.3, z: -5.5, w: 0.7, v: -0.2, r: 1.5 },
  { x: 0, z: -7.8, w: 0.1, v: 0.95, r: 1.5 },
];
export const stoneRadius = (s: Stone, h: Hidden): number => sliceRadius(s.r, h.w - s.w, h.v - s.v);

/** The stone under (x, z) for someone at h, or −1. */
export function standingOn(stones: Stone[], x: number, z: number, h: Hidden): number {
  return stones.findIndex((s) => {
    const r = stoneRadius(s, h);
    return r >= STAND && Math.hypot(x - s.x, z - s.z) <= r;
  });
}

/** Can you get over? The places in W and V where a stone holds you are one convex patch, so it is enough
 * that each step (bank to stone, stone to stone, stone to bank) works somewhere. */
export function crossable(stones: Stone[], [far, near]: [number, number], onlyV?: number): boolean {
  const somewhere = (ok: (h: Hidden) => boolean) => {
    for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) if (ok({ w: i / 20, v: onlyV ?? j / 20 })) return true;
    return false;
  };
  const first = stones[0], last = stones[stones.length - 1];
  return (
    somewhere((h) => stoneRadius(first, h) >= Math.max(STAND, near - first.z)) &&
    somewhere((h) => stoneRadius(last, h) >= Math.max(STAND, last.z - far)) &&
    stones.slice(1).every((b, i) => {
      const a = stones[i], gap = Math.hypot(a.x - b.x, a.z - b.z);
      return somewhere((h) => {
        const ra = stoneRadius(a, h), rb = stoneRadius(b, h);
        return ra >= STAND && rb >= STAND && ra + rb >= gap;
      });
    })
  );
}

// ───────────── III · the rod that looks too short ─────────────

/** How far the rod starts turned out of our space: into W, into V, and (for a team of three) aside. */
export const ROD_START = { w: 0.9, v: 0.8, side: 0.5 };
/** The rod in its own frame (axis 0 points up the ramp) after a turn aside, a turn into W and a turn into V.
 * Each turn is one player's, so each is kept as its own angle. */
export function rodAt(w: number, v: number, side: number, out: Dir5): Dir5 {
  out[0] = 1;
  out[1] = out[2] = out[3] = out[4] = 0;
  turn5(out, 0, 2, side);
  turn5(out, 0, 3, w);
  turn5(out, 0, 4, v);
  return out;
}
/** Within 6° of lying wholly in our space, along the ramp. */
export const rodReady = (d: Dir5): boolean => d[0] >= Math.cos(Math.PI / 30);

// ───────────── IV · round the hidden circle ─────────────

/** Kaluza and Klein's idea (not proven): momentum round the curled direction acts as electric charge, in whole
 * steps. In a steady magnetic field the path is an arc of radius p/(qB), so twice the turns, half the radius. */
export const LANTERN_RADIUS = 6;
/** How far a lantern flies before it fades. */
export const LANTERN_REACH = 12;
/** Where a lantern is after `s` metres. It sets out along −z; positive turns bend it toward +x. */
export function lanternAt(turns: number, s: number, out: { x: number; z: number }): void {
  if (!turns) {
    out.x = 0;
    out.z = -s;
    return;
  }
  const r = LANTERN_RADIUS / turns, a = s / Math.abs(r);
  out.x = r * (1 - Math.cos(a));
  out.z = -Math.abs(r) * Math.sin(a);
}
export const BELL_REACH = 0.6;
export const BELLS = [
  { x: -6, z: -6 },
  { x: 0, z: -9 },
  { x: 4.5, z: -2.6 },
];
export const PILLARS = [
  { x: 1.76, z: -4.24, r: 0.6 },
  { x: -3, z: -3, r: 0.6 },
];
/** What a lantern meets first: a bell (its index), or −1 for a pillar or nothing. */
export function bellHit(turns: number): number {
  const p = { x: 0, z: 0 };
  for (let s = 0; s <= LANTERN_REACH; s += 0.05) {
    lanternAt(turns, s, p);
    if (PILLARS.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < q.r)) return -1;
    const b = BELLS.findIndex((q) => Math.hypot(p.x - q.x, p.z - q.z) < BELL_REACH);
    if (b >= 0) return b;
  }
  return -1;
}

// ───────────── V · the moon that will not stay ─────────────

export interface Orbit {
  x: number;
  y: number;
  vx: number;
  vy: number;
}
/** One step under a pull of 1/r^power (2 in three space directions, 4 in five). Radius 1 at speed 1 is a circle
 * for every power; it is a stable one only below 3 (Ehrenfest). `thrust` pushes straight out. */
export function orbitStep(o: Orbit, power: number, dt: number, thrust: number): void {
  const total = Math.min(dt, 0.1), n = Math.max(1, Math.ceil(total * 240)), h = total / n;
  for (let i = 0; i < n; i++) {
    const r = Math.max(0.05, Math.hypot(o.x, o.y)), a = (thrust - r ** -power) / r;
    o.vx += o.x * a * h;
    o.vy += o.y * a * h;
    o.x += o.vx * h;
    o.y += o.vy * h;
  }
}

// ───────────── the regular shapes (the being's puzzles) ─────────────

export type Edge = [number, number];
/** The n-cube: corners are bit masks, and an edge changes one bit. */
export function cubeEdges(n: number): Edge[] {
  const out: Edge[] = [];
  for (let c = 0; c < 1 << n; c++) for (let b = 0; b < n; b++) if (!((c >> b) & 1)) out.push([c, c | (1 << b)]);
  return out;
}
/** The simplex: n + 1 corners, every one joined to every other. */
export function simplexEdges(n: number): Edge[] {
  const out: Edge[] = [];
  for (let a = 0; a <= n; a++) for (let b = a + 1; b <= n; b++) out.push([a, b]);
  return out;
}
/** The cross-polytope: corners 2i and 2i + 1 are opposite ends of axis i, the only pairs not joined. */
export function crossEdges(n: number): Edge[] {
  const out: Edge[] = [];
  for (let a = 0; a < 2 * n; a++) for (let b = a + 1; b < 2 * n; b++) if (a >> 1 !== b >> 1) out.push([a, b]);
  return out;
}
export const neighbours = (edges: Edge[], corner: number): number[] =>
  edges.filter((e) => e[0] === corner || e[1] === corner).map((e) => (e[0] === corner ? e[1] : e[0]));

/** These edges of the 5-cube are dark: they leave no five-step way across, and a seven-step one. */
export const DARK_EDGES: Edge[] = [
  [0, 1], [19, 23], [25, 29], [20, 21], [30, 31], [7, 23], [15, 31], [17, 21], [22, 23], [4, 5], [27, 31], [28, 29], [13, 29],
];
export const isDark = (a: number, b: number, dark = DARK_EDGES): boolean =>
  dark.some((e) => e[0] === Math.min(a, b) && e[1] === Math.max(a, b));

/** Fewest steps along lit edges from corner 0 to the opposite corner 31, or −1. */
export function cubeWalk(dark: Edge[]): number {
  const far = new Array<number>(32).fill(-1), queue = [0];
  far[0] = 0;
  for (const c of queue)
    for (let b = 0; b < 5; b++) {
      const n = c ^ (1 << b);
      if (far[n] < 0 && !isDark(c, n, dark)) {
        far[n] = far[c] + 1;
        queue.push(n);
      }
    }
  return far[31];
}
