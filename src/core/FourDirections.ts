/**
 * The rules of the 4D chapter: true facts about four directions, and the puzzles laid out as data so the
 * tests can prove each one solvable. No DOM, no Three.js.
 */
import type { Vec4 } from './mathND';

// ───────────── the clap that will not end ─────────────

/** Sound is slowed to this (m/s), and one unit of W counts as this many metres, so both can be seen. */
export const SOUND = 6;
export const W_METRES = 10;
/** How long a clap itself lasts. */
export const CLAP = 0.25;
/** The ear calls it quiet below this share of a clap's own loudness. */
export const QUIET = 0.03;
/** Further away than this a clap is too faint. */
export const HEARD = 8;
/** Clean claps further apart than this are not one call. */
export const LATE = 4.5;
export const CLAPS_NEEDED = 3;

/**
 * How loud a clap still is, as a share of its front, `since` seconds after that front passed a listener r metres
 * away. In an even number of space directions a wave leaves a tail that fades as (t² − r²)^(−(n−1)/2); in an odd
 * number, from three up, it passes and is gone (Hadamard).
 */
export function tail(since: number, r: number, n = 4): number {
  if (since < 0) return 0;
  if (since <= CLAP) return 1;
  if (n % 2 && n >= 3) return 0;
  const p = (2 * r) / SOUND;
  return ((CLAP * (CLAP + p)) / (since * (since + p))) ** ((n - 1) / 2);
}

export interface EarRound {
  /** Where the gate listens, along W. */
  w: number;
  /** A drum beats all through this round. */
  drum: boolean;
}
export const EAR = { x: 0, z: -8 };
export const EAR_ROUNDS: EarRound[] = [
  { w: 0, drum: false },
  { w: -0.9, drum: false },
  { w: 0.6, drum: true },
];
export const DRUM = { x: 6, z: -4, w: 0.6, period: 11 };
export const earDistance = (x: number, z: number, w: number, round: EarRound): number =>
  Math.hypot(x - EAR.x, z - EAR.z, (w - round.w) * W_METRES);

export type EarEvent = 'clean' | 'smeared' | 'faint' | 'same' | 'late' | 'open' | 'done';
interface Heard {
  r: number;
  front: number;
  by: number;
  told: boolean;
}

/** The gate's ear: three clean claps in a row, each arriving after the last one's tail has died away. */
export class Ear {
  round = 0;
  count = 0;
  private claps: Heard[] = [];
  private lastClean = -Infinity;
  private lastBy = -1;
  private beat = NaN;

  constructor(private n = 4) {}

  get place(): EarRound {
    return EAR_ROUNDS[Math.min(this.round, EAR_ROUNDS.length - 1)];
  }
  get done(): boolean {
    return this.round >= EAR_ROUNDS.length;
  }

  clap(x: number, z: number, w: number, at: number, by: number): void {
    const r = earDistance(x, z, w, this.place);
    this.claps.push({ r, front: at + r / SOUND, by, told: false });
  }

  /** The tails still sounding at the ear (leaving out the clap `but`). */
  noise(now: number, but?: Heard): number {
    let sum = 0;
    for (const c of this.claps) if (c !== but && c.r <= HEARD) sum += tail(now - c.front, c.r, this.n);
    return sum;
  }

  /** Is a clap (or the drum) still on its way to the ear? */
  coming(now: number): boolean {
    return this.claps.some((c) => c.front > now && c.r <= HEARD);
  }

  goTo(round: number): void {
    this.round = round;
    this.count = 0;
    this.claps.length = 0;
    this.lastClean = -Infinity;
    this.lastBy = -1;
    this.beat = NaN;
  }

  /** Has the drum just been struck? */
  drumBeat(now: number): boolean {
    if (this.done || !this.place.drum) return false;
    if (Number.isNaN(this.beat)) this.beat = now + 1.5;
    if (now < this.beat) return false;
    this.clap(DRUM.x, DRUM.z, DRUM.w, now, -1);
    this.beat = now + DRUM.period;
    return true;
  }

  /** What the ear makes of the next clap to reach it, if one just has. `team` players must take turns. */
  step(now: number, team = 1): EarEvent | null {
    if (this.done) return null;
    this.claps = this.claps.filter((c) => now - c.front < 12);
    let next: Heard | undefined;
    for (const c of this.claps) if (!c.told && c.front <= now && (!next || c.front < next.front)) next = c;
    if (!next) return null;
    next.told = true;
    if (next.by < 0) return null;
    if (next.r > HEARD) return 'faint';
    if (this.noise(next.front, next) > QUIET) {
      this.count = 0;
      return 'smeared';
    }
    if (team > 1 && this.count > 0 && next.by === this.lastBy) return 'same';
    const late = this.count > 0 && next.front - this.lastClean > LATE;
    this.count = late ? 1 : this.count + 1;
    this.lastClean = next.front;
    this.lastBy = next.by;
    if (this.count < CLAPS_NEEDED) return late ? 'late' : 'clean';
    this.goTo(this.round + 1);
    return this.done ? 'done' : 'open';
  }
}

// ───────────── eight walls ─────────────

/** A tesseract has eight cells for walls: six close our three directions, and these two close W. */
export const WALL_W = 1.5;
export const CORE_SPEED = 0.9;
/** A wall can be shut only when the core is this near it, and coming. */
export const CATCH = 0.65;
export const BOUNCES = 2;
export interface Core {
  w: number;
  v: number;
}
export function coreStep(c: Core, dt: number, shutNeg: boolean, shutPos: boolean): 'out' | 'bounce' | null {
  c.w += c.v * Math.min(dt, 0.1);
  const side = Math.sign(c.w);
  if (Math.abs(c.w) < WALL_W) return null;
  if (side > 0 ? shutPos : shutNeg) {
    c.w = side * WALL_W;
    c.v = -side * Math.abs(c.v);
    return 'bounce';
  }
  c.w = 0; // it slips out along W, and the temple draws it back to the middle
  return 'out';
}
export const canShut = (c: Core, playerW: number, side: -1 | 1): boolean =>
  c.v * side > 0 && WALL_W - c.w * side <= CATCH && WALL_W - playerW * side <= 0.3;

// ───────────── the double spin ─────────────

export const SPIN_MIN = 0.5;
/** Two planes that share only a point, both turning at one speed (either way round). */
export const evenSpin = (a: number, b: number): boolean => Math.min(Math.abs(a), Math.abs(b)) >= SPIN_MIN && Math.abs(Math.abs(a) - Math.abs(b)) < 0.05;

/** Turn p by angle a in the XW plane and by angle b in YZ, the plane that never touches it. */
export function spinPoint(p: Vec4, a: number, b: number, out: Vec4): void {
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
  const { x, y, z, w } = p;
  out.x = x * ca - w * sa;
  out.w = x * sa + w * ca;
  out.y = y * cb - z * sb;
  out.z = y * sb + z * cb;
}

// ───────────── left sandal, right sandal ─────────────

/** Quarter turns the sandal starts with: flat on the ground, over its toe-to-heel line, and through W. */
export const SANDAL_START: [number, number, number] = [1, 0, 0];

/** Where the sandal's own x, y and z point in our space (columns of a 3×3), after its three turns (angles). */
export function sandalFrame(flat: number, over: number, w: number, out: number[]): void {
  const cf = Math.cos(flat), sf = Math.sin(flat), co = Math.cos(over), so = Math.sin(over), cw = Math.cos(w);
  // Turning through W takes x out of our space: only cos(w) of it is left here
  out[0] = cf * co * cw;
  out[1] = so * cw;
  out[2] = -sf * co * cw;
  out[3] = -cf * so;
  out[4] = co;
  out[5] = sf * so;
  out[6] = sf;
  out[7] = 0;
  out[8] = cf;
}
const frame: number[] = Array(9).fill(0);
/** Does it sit on the right footprint after these quarter turns? */
export function sandalFit(flat: number, over: number, w: number): 'fits' | 'upside-down' | 'no' {
  const q = Math.PI / 2;
  sandalFrame(flat * q, over * q, w * q, frame);
  const is = (y: number) => [-1, 0, 0, 0, y, 0, 0, 0, 1].every((v, i) => Math.abs(v - frame[i]) < 1e-6);
  return is(1) ? 'fits' : is(-1) ? 'upside-down' : 'no';
}
