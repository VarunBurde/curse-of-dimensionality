/**
 * The rules of the 6D chapter: true facts about six numbers, and the puzzles laid out as data so the tests can
 * prove each one solvable. No DOM, no Three.js.
 */

// ───────────── two homes, one step ─────────────

export const HOME_SIZE = 7;
export interface HomeRound {
  /** The two rooms: '#' is a wall. Row 0 is the far (north) side. */
  rooms: [string[], string[]];
  start: [number, number, number, number];
  goal: [number, number, number, number];
  /** Joined by the thread: a step moves both, and only both. */
  joined: boolean;
}
/** Both Ajitas at once: column and row of the one who left, then of the one who stayed. Four numbers here, six in a room with height. */
export type Pair = [number, number, number, number];
const OPEN = Array(HOME_SIZE).fill('.......') as string[];
export const HOME_ROUNDS: HomeRound[] = [
  { rooms: [OPEN, OPEN], start: [3, 6, 3, 6], goal: [1, 2, 5, 3], joined: false },
  { rooms: [['.......', '.......', '.....#.', '.......', '..#....', '.......', '.......'], ['.......', '#......', '....#..', '.......', '.......', '....#..', '.......']], start: [3, 6, 3, 6], goal: [4, 1, 3, 0], joined: true },
  { rooms: [['......#', '......#', '...#...', '..#....', '.......', '.......', '....#..'], ['.......', '.......', '.......', '...##.#', '.......', '#....#.', '.......']], start: [3, 6, 3, 6], goal: [0, 1, 3, 1], joined: true },
];
const freeCell = (room: string[], c: number, r: number) => c >= 0 && r >= 0 && c < HOME_SIZE && r < HOME_SIZE && room[r][c] !== '#';
/** One step of (dc, dr) for the first, the second, or both. A wall stops only the one it is in front of. */
export function stepPair(round: HomeRound, p: Pair, dc: number, dr: number, who: 0 | 1 | 'both'): Pair {
  const out: Pair = [...p];
  for (const i of [0, 1] as const) {
    if (who !== 'both' && who !== i) continue;
    const c = p[i * 2] + dc, r = p[i * 2 + 1] + dr;
    if (freeCell(round.rooms[i], c, r)) {
      out[i * 2] = c;
      out[i * 2 + 1] = r;
    }
  }
  return out;
}
export const pairHome = (round: HomeRound, p: Pair): boolean => round.goal.every((g, i) => g === p[i]);
export const DIRS: [number, number][] = [[0, -1], [0, 1], [-1, 0], [1, 0]];
/** Fewest steps from here to both marks, or Infinity. */
export function fewestSteps(round: HomeRound, from: Pair = round.start): number {
  const seen = new Set([from.join()]);
  let edge = [from];
  for (let n = 0; edge.length; n++) {
    const next: Pair[] = [];
    for (const p of edge) {
      if (pairHome(round, p)) return n;
      for (const [c, r] of DIRS)
        for (const who of round.joined ? (['both'] as const) : ([0, 1, 'both'] as const)) {
          const q = stepPair(round, p, c, r, who), k = q.join();
          if (!seen.has(k)) seen.add(k), next.push(q);
        }
    }
    edge = next;
  }
  return Infinity;
}

// ───────────── where, and how fast ─────────────

/** A thing that glides: two of its three places and two of its three speeds. (Both boats keep to the water: the last pair always match.) */
export interface Glide {
  x: number;
  z: number;
  vx: number;
  vz: number;
}
export interface FerryRound {
  /** Half the swing along x and z (m), and the seconds for one swing. */
  ax: number;
  az: number;
  period: number;
}
export const FERRY_ROUNDS: FerryRound[] = [
  { ax: 0, az: 0, period: 10 },
  { ax: 4, az: 0, period: 11 },
  { ax: 3.6, az: 2.2, period: 12 },
];
/** The raft's water: x from −half to half, z from −depth to depth, round the middle of the pool. */
export const POOL_HALF = 7;
export const POOL_DEEP = 5;
export const THRUST = 3;
/** Water with almost no grip: what little speed it takes each second. */
export const DRAG = 0.12;
export const NEAR_PLACE = 1.1;
export const NEAR_SPEED = 0.8;

export function ferryAt(round: FerryRound, t: number, out: Glide): Glide {
  const w = (2 * Math.PI) / round.period, a = w * t;
  out.x = round.ax * Math.sin(a);
  out.z = round.az * Math.cos(a);
  out.vx = round.ax * w * Math.cos(a);
  out.vz = -round.az * w * Math.sin(a);
  return out;
}
export function glideStep(g: Glide, px: number, pz: number, dt: number): void {
  const keep = Math.exp(-DRAG * dt);
  g.vx = g.vx * keep + px * THRUST * dt;
  g.vz = g.vz * keep + pz * THRUST * dt;
  g.x += g.vx * dt;
  g.z += g.vz * dt;
  if (Math.abs(g.x) > POOL_HALF) (g.x = Math.sign(g.x) * POOL_HALF), (g.vx *= -0.3);
  if (Math.abs(g.z) > POOL_DEEP) (g.z = Math.sign(g.z) * POOL_DEEP), (g.vz *= -0.3);
}
export const placeGap = (a: Glide, b: Glide): number => Math.hypot(a.x - b.x, a.z - b.z);
export const speedGap = (a: Glide, b: Glide): number => Math.hypot(a.vx - b.vx, a.vz - b.vz);
/** Two boats are at one point of phase space only when place and speed both agree. */
export const together = (a: Glide, b: Glide): boolean => placeGap(a, b) < NEAR_PLACE && speedGap(a, b) < NEAR_SPEED;

// ───────────── fifteen turns ─────────────

export const AXES = ['X', 'Y', 'Z', 'W', 'V', 'U'];
/** Every pair of six directions is a plane to turn in: 6·5/2. */
export const PLANES: [number, number][] = AXES.flatMap((_, i) => AXES.slice(i + 1).map((_, k) => [i, i + 1 + k] as [number, number]));
/** Which way each of the key's three parts points: +(axis+1) or −(axis+1). */
export type Key6 = [number, number, number];
export const KEY_PARTS = ['SHAFT', 'TOOTH', 'WING'];
/** The keyhole: shaft along X, tooth up Y, wing along Z. */
export const KEY_FITS: Key6 = [1, 2, 3];
/** A quarter turn carrying direction `a` to `b` (and b to −a). Every other direction stays still. */
export const turnKey = (k: Key6, a: number, b: number): Key6 =>
  k.map((v) => {
    const axis = Math.abs(v) - 1, s = Math.sign(v);
    return axis === a ? s * (b + 1) : axis === b ? -s * (a + 1) : v;
  }) as Key6;
export const keyFits = (k: Key6): boolean => k.every((v, i) => v === KEY_FITS[i]);
export const KEY_ROUNDS: Key6[] = [
  [4, 2, 3],
  [6, 2, 5],
  [-1, 4, 3],
];
export function fewestTurns(from: Key6): number {
  const seen = new Set([from.join()]);
  let edge = [from];
  for (let n = 0; edge.length; n++) {
    const next: Key6[] = [];
    for (const k of edge) {
      if (keyFits(k)) return n;
      for (let a = 0; a < 6; a++)
        for (let b = 0; b < 6; b++) {
          if (a === b) continue;
          const q = turnKey(k, a, b), s = q.join();
          if (!seen.has(s)) seen.add(s), next.push(q);
        }
    }
    edge = next;
  }
  return Infinity;
}

// ───────────── the ladder and the crooked gate ─────────────

export interface Ladder {
  x: number;
  z: number;
  /** The way its lantern end points: 0 is +x, a quarter turn is +z. */
  a: number;
}
export interface LadderRound {
  /** The lanes: open rectangles (x0, x1, z0, z1). Everything else is wall. */
  open: [number, number, number, number][];
  start: Ladder;
  /** Out when its middle is past this line (z less than). */
  out: number;
  /** The lantern end has to come out first. */
  lanternFirst: boolean;
}
export const LADDER = 4.4;
export const LADDER_ROUNDS: LadderRound[] = [
  // In from the west, round one corner, out to the north
  { open: [[-9, 1, -1, 1], [-1, 1, -9, 1]], start: { x: -6, z: 0, a: 0 }, out: -5.5, lanternFirst: false },
  // The same corner with a bay beyond it: straight round brings the wrong end out first
  { open: [[-9, 6, -1, 1], [-1, 1, -9, 1]], start: { x: -6, z: 0, a: Math.PI }, out: -5.5, lanternFirst: true },
];
/** Is every part of the ladder in the open? */
export function ladderFree(round: LadderRound, x: number, z: number, a: number): boolean {
  const c = Math.cos(a), s = Math.sin(a);
  for (let i = -8; i <= 8; i++) {
    const px = x + (c * LADDER * i) / 16, pz = z + (s * LADDER * i) / 16;
    if (!round.open.some(([x0, x1, z0, z1]) => px >= x0 && px <= x1 && pz >= z0 && pz <= z1)) return false;
  }
  return true;
}
/** Move and turn, sliding along whatever it touches. Returns whether anything was stopped. */
export function ladderStep(round: LadderRound, l: Ladder, dx: number, dz: number, da: number): boolean {
  let stopped = false;
  const n = Math.max(1, Math.ceil(Math.max(Math.hypot(dx, dz) / 0.05, Math.abs(da) / 0.03)));
  for (let i = 0; i < n; i++) {
    if (da) {
      const a = l.a + da / n;
      // A turn that touches a wall is let slip a little sideways, as hands would
      const slip = [[0, 0], [0.04, 0], [-0.04, 0], [0, 0.04], [0, -0.04]].find(([x, z]) => ladderFree(round, l.x + x, l.z + z, a));
      if (slip) (l.x += slip[0]), (l.z += slip[1]), (l.a = a);
      else stopped = true;
    }
    if (dx) ladderFree(round, l.x + dx / n, l.z, l.a) ? (l.x += dx / n) : (stopped = true);
    if (dz) ladderFree(round, l.x, l.z + dz / n, l.a) ? (l.z += dz / n) : (stopped = true);
  }
  return stopped;
}
/** Does the lantern lead, if the way out is north? */
export const lanternLeads = (l: Ladder): boolean => Math.sin(l.a) < -0.8;
export const ladderOut = (round: LadderRound, l: Ladder): boolean => l.z < round.out && (!round.lanternFirst || lanternLeads(l));

// ───────────── the butterfly's wing ─────────────

export type Landing = 'grass' | 'wall' | 'pond' | 'tree';
/** Lorenz's three equations of 1963 (σ 10, ρ 28, β 8/3), one step by Runge–Kutta. */
export function lorenzStep(p: number[], h: number): void {
  const f = (x: number, y: number, z: number): [number, number, number] => [10 * (y - x), x * (28 - z) - y, x * y - (8 / 3) * z];
  const [x, y, z] = p, a = f(x, y, z), b = f(x + (h / 2) * a[0], y + (h / 2) * a[1], z + (h / 2) * a[2]);
  const c = f(x + (h / 2) * b[0], y + (h / 2) * b[1], z + (h / 2) * b[2]), d = f(x + h * c[0], y + h * c[1], z + h * c[2]);
  for (let i = 0; i < 3; i++) p[i] += (h / 6) * (a[i] + 2 * b[i] + 2 * c[i] + d[i]);
}
export const KITE_STEP = 0.01;
export const KITE_STEPS = 1500;
/** A hair's width: the kite's own space is about 40 across. */
export const HAIR = 0.0005;
export const KITE_START = [-2.7, 3.7, 28.2];
/** Two tiny choices make four nudges: ring the chime or not, open the window or not. */
export const nudged = (chime: number, window: number): number[] => [KITE_START[0] + chime * HAIR, KITE_START[1] + window * HAIR, KITE_START[2]];
/** Where the kite is when the string goes slack decides where it falls. */
export const landingOf = (p: number[]): Landing => (p[0] < 0 ? (p[2] < 24 ? 'grass' : 'tree') : p[2] < 24 ? 'pond' : 'wall');
export function flight(chime: number, window: number): Landing {
  const p = nudged(chime, window);
  for (let i = 0; i < KITE_STEPS; i++) lorenzStep(p, KITE_STEP);
  return landingOf(p);
}

// ───────────── one line, two lives (as a being) ─────────────

export const MAP_W = 20;
export const MAP_H = 14;
/** Two roads of gates. While the other Ajita stands between `from` and `to`, this gate is open. */
export interface PairGate {
  /** Whose road it is on, and at which cell of it. */
  road: 0 | 1;
  at: number;
  from: number;
  to: number;
}
export interface MapRound {
  gates: PairGate[];
}
export const MAP_ROUNDS: MapRound[] = [
  { gates: [{ road: 0, at: 9, from: 8, to: 13 }] },
  { gates: [{ road: 0, at: 5, from: 6, to: 10 }, { road: 1, at: 11, from: 16, to: 18 }, { road: 0, at: 14, from: 0, to: 4 }] },
];
/** Cell (a, b) of the pair map: the first Ajita at a on their road while the second is at b on theirs. */
export const mapFree = (round: MapRound, a: number, b: number): boolean =>
  a >= 0 && b >= 0 && a < MAP_W && b < MAP_H && round.gates.every((g) => (g.road === 0 ? a !== g.at || (b >= g.from && b <= g.to) : b !== g.at || (a >= g.from && a <= g.to)));
/** Is there a way from start to goal through the cells `ok` allows? */
export function mapJoined(round: MapRound, ok: (a: number, b: number) => boolean = () => true): boolean {
  const seen = new Set<number>(), stack = [[0, 0]];
  while (stack.length) {
    const [a, b] = stack.pop()!, k = b * MAP_W + a;
    if (seen.has(k) || !mapFree(round, a, b) || !ok(a, b)) continue;
    if (a === MAP_W - 1 && b === MAP_H - 1) return true;
    seen.add(k);
    for (const [c, r] of DIRS) stack.push([a + c, b + r]);
  }
  return false;
}

// ───────────── three spins at once (as a being) ─────────────

/** Six directions hold three planes that share only a point: X with Y, Z with W, V with U. A turn in one never disturbs another. */
export const BEATS = 24;
export const SPIN_ROUNDS: [number, number, number][] = [
  [18, 12, 6],
  [15, 6, 21],
];
export const SPIN_MAX = 5;
/** The first beat (of 24 to a round) at which all three face you, or −1 if at these speeds they never do. */
export function facingBeat(phases: number[], speeds: number[]): number {
  for (let t = 1; t <= BEATS; t++) if (phases.every((p, i) => (p + speeds[i] * t) % BEATS === 0)) return t;
  return -1;
}

// ───────────── can they change places? (as a being) ─────────────

/** How far apart two people must stay. */
export const APART = 1;
export const SPACES = ['LINE', 'PAGE', 'SPACE'];
/**
 * Moves the arrow from one Ajita to the other, keeping them from touching. `dims` 1, 2 or 3 is where they live.
 * On a line the arrow can never get to the other side; on a page it goes round, and which way matters; in space it doesn't.
 */
export function moveArrow(arrow: number[], push: number[], dims: number): void {
  const was = arrow[0];
  for (let i = 0; i < 3; i++) arrow[i] = i < dims ? Math.max(-4, Math.min(4, arrow[i] + push[i])) : 0;
  if (dims === 1 && arrow[0] * Math.sign(was) < APART) {
    arrow[0] = Math.sign(was) * APART;
    return;
  }
  const len = Math.hypot(...arrow);
  if (len < APART) for (let i = 0; i < 3; i++) arrow[i] = len ? (arrow[i] * APART) / len : i === 0 ? APART : 0;
}
