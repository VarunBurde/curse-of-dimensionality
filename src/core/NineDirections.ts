/**
 * The rules behind the 9D chapter (DOM-free, so they can be tested).
 *
 *  - The curse of dimensionality: nine dials of three settings make 3⁹ = 19,683 places. Searching one
 *    direction at a time takes at most 18 turns. (Bellman coined the phrase in 1957.)
 *  - Falling water: a drop of h metres lands at √(2gh), so half the speed needs a quarter of the height.
 *  - Light passing a mass turns by 4GM / c²b: the nearer it passes, the more it bends (Einstein 1915,
 *    measured at the 1919 eclipse). One star behind one mass can be seen twice, once on each side.
 *  - Almost all of a ball in nine directions is close to its skin: 1 − (3/4)⁹ = 92.5% in the outer quarter.
 */

// ───────────── the curse ─────────────

export const DIALS = 9;
export const SETTINGS = 3;
export const LAMPS = SETTINGS ** DIALS;
/** Two turns settle any dial, so eighteen settle them all. */
export const FLAMES = DIALS * 2;
export type Heard = 'nearer' | 'further' | 'same';

/** Settings a dial could still need, as bits (7: nothing known yet). */
export const UNKNOWN = 7;

/** The bell after one dial went from `from` to `to`, when `right` is where the lamp is. */
export const heard = (from: number, to: number, right: number): Heard => (to === right ? 'nearer' : from === right ? 'further' : 'same');

/** What is still possible for that dial once the bell has answered. */
export function learned(possible: number, from: number, to: number, answer: Heard): number {
  if (answer === 'nearer') return 1 << to;
  if (answer === 'further') return 1 << from;
  return possible & ~(1 << from) & ~(1 << to);
}

const bits = (m: number): number => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1);
export const lampsLeft = (possible: readonly number[]): number => possible.reduce((n, m) => n * bits(m), 1);

/** Is lamp `i` (its nine settings written in base three) still possible? */
export function lampPossible(i: number, possible: readonly number[]): boolean {
  for (let d = 0; d < DIALS; d++, i = Math.floor(i / SETTINGS)) if (!(possible[d] & (1 << i % SETTINGS))) return false;
  return true;
}

/** A hiding place that is far from where all the dials stand: at least six of the nine are wrong. */
export function hide(settings: readonly number[], random: () => number = Math.random): number[] {
  const place = settings.map((s) => (s + 1 + Math.floor(random() * 2)) % SETTINGS);
  for (let n = Math.floor(random() * 4); n > 0; n--) {
    const d = Math.floor(random() * DIALS);
    place[d] = settings[d];
  }
  return place;
}

// ───────────── falling water ─────────────

export const EARTH_G = 9.8;
export const PEG = 0.5;
export const landing = (h: number): number => Math.sqrt(2 * EARTH_G * h);

/** Each round: how high the river starts, and how fast each drop may land (one more drop than there are locks). */
export const FALL_ROUNDS: { height: number; limits: number[] }[] = [
  { height: 8, limits: [9, 9] },
  { height: 12, limits: [9, 9, 9] },
  // The seedlings below bear only half the speed, so the last drop may have only a quarter of the height
  { height: 9, limits: [9, 9, 4.5] },
];

/** The drops from the top to the ground, with locks at these heights (top first). */
export const drops = (height: number, locks: readonly number[]): number[] => [height, ...locks].map((h, i) => h - (locks[i] ?? 0));

/** The first drop that lands too fast (−1: she comes down gently). */
export const tooFast = (round: number, locks: readonly number[]): number =>
  drops(FALL_ROUNDS[round].height, locks).findIndex((h, i) => landing(h) > FALL_ROUNDS[round].limits[i]);

// ───────────── bent light ─────────────

export interface DarkStar {
  x: number;
  y: number;
  /** 4GM / c²: the light's turn, times how far off it passes. */
  bend: number;
}
export type LightEnd = 'lamp' | 'dark' | 'past';

/** Light closer than this to a dark star never comes out (√27 GM / c²). */
export const swallowR = (s: DarkStar): number => (Math.sqrt(27) * s.bend) / 4;

/** Light starts at (17, 0) and runs west; the lamp is at x = −20. */
export const STAR_AT: readonly [number, number] = [17, 0];
export const LAMP_AT_X = -20;
export const LAMP_R = 0.75;
export const AIM_MAX = 26;

/** Two rays each round: one over the dark star, one under it. */
export const LIGHT_ROUNDS: { lamp: number; dark: DarkStar[] }[] = [
  { lamp: 0, dark: [{ x: 0, y: 0, bend: 1.25 }] },
  { lamp: 2.6, dark: [{ x: 0, y: 0, bend: 1.25 }] },
  { lamp: 0, dark: [{ x: 5, y: 0, bend: 0.8 }, { x: -9, y: 0, bend: 0.8 }] },
];

/** A ray's path for an aim in degrees (0: straight at the lamp's side of the sky; + is up). */
export function trace(round: number, aim: number, step = 0.1): { path: [number, number][]; end: LightEnd } {
  const { lamp, dark } = LIGHT_ROUNDS[round], a = (aim * Math.PI) / 180;
  let [x, y] = STAR_AT, vx = -Math.cos(a), vy = Math.sin(a);
  const path: [number, number][] = [[x, y]];
  for (let i = 0; i < 900; i++) {
    for (const s of dark) {
      const dx = s.x - x, dy = s.y - y, r = Math.hypot(dx, dy);
      if (r < swallowR(s) * 0.75) return { path, end: 'dark' };
      const pull = (s.bend / 2 / r ** 3) * step;
      vx += dx * pull;
      vy += dy * pull;
    }
    const v = Math.hypot(vx, vy);
    vx /= v;
    vy /= v;
    x += vx * step;
    y += vy * step;
    path.push([x, y]);
    if (Math.hypot(x - LAMP_AT_X, y - lamp) < LAMP_R) return { path, end: 'lamp' };
    if (x < LAMP_AT_X - 3 || Math.abs(y) > 14) break;
  }
  return { path, end: 'past' };
}

// ───────────── all peel ─────────────

/** Seeds fall evenly through a ball of this many directions; catch this many of the twenty. */
export const PEEL_ROUNDS = [
  { n: 2, need: 7 },
  { n: 4, need: 12 },
  { n: 9, need: 17 },
];
export const SEEDS = 20;
/** The net reaches across a quarter of the ball's radius (shared out between players). */
export const NET = 0.25;

/** How far from the middle seed `i` of a burst appears (0..1), spread evenly by volume, in a mixed order. */
export const seedDepth = (n: number, i: number): number => ((((i * 7) % SEEDS) + 0.5) / SEEDS) ** (1 / n);

// ───────────── the ball in the middle ─────────────

/** Balls of radius 1 fill a box's corners; which count of directions makes the middle one reach this far? */
export const REACH_ROUNDS = [
  { reach: Math.sqrt(3) - 1, n: 3 },
  { reach: 1, n: 4 },
  { reach: 2, n: 9 },
];
export const N_MAX = 11;
