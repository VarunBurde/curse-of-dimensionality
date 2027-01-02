import { ground } from './Land';
import { drum, type Solid } from './Solid';

/** Rings of nine old stones with one gone. Nothing points to them: whoever stands still in the gap is the missing stone.
 * Each friend who comes near opens another gap, so there is a place for everybody. Saved by number: add new ones at the end. */
export const RINGS = [[130, -53], [106, 142], [250, -68], [205, 205], [160, 289], [-376, 120], [320, -104], [-110, -533]].map(([x, z]) => ({ x, z }));
export const ROUND = 3.2, TALL = 1.5;
const SEATS = 9, EACH = SEATS / 3;
/** How near a friend must be to count, how near the middle of a gap one stands, and for how long. */
const CLOSE = 25, STAND = 0.9, HOLD = 1.6;
export const WHOLE = 2 ** RINGS.length - 1;

export const STONES: Solid[] = RINGS.flatMap((ring, n) => Array.from({ length: SEATS }, (_, i) => {
  const a = ((i + n * 0.37) / SEATS) * 2 * Math.PI, x = ring.x + Math.cos(a) * ROUND, z = ring.z + Math.sin(a) * ROUND;
  return drum(-1, 'stone', x, ground(x, z) + TALL - ((i * 7 + n) % 4) * 0.12, z, 0.42, TALL + 0.5);
}));
export const stonesOf = (n: number): Solid[] => STONES.slice(n * SEATS, (n + 1) * SEATS);
/** The three that can be missing, in the order they go. */
const GAPS = RINGS.map((_, n) => stonesOf(n).filter((_, i) => i % EACH === 0));
export const gapsOf = (n: number): readonly Solid[] => GAPS[n];

export interface Stander { x: number; y: number; z: number }
const at = (s: Solid, p: Stander, r: number): boolean => Math.hypot(p.x - s.x, p.z - s.z) < r && Math.abs(p.y - ground(s.x, s.z)) < 0.8;

/** The ring somebody is at, and how long its gaps have all been filled. */
export class Ring {
  /** Which ring is near me (−1: none), how many gaps it has now, and how far it is to being whole, 0–1. */
  n = -1;
  gaps = 1;
  get full(): number {
    return Math.min(1, this.held / HOLD);
  }
  private held = 0;
  /** `who`: everyone on their feet, me first. True in the moment the ring is whole. */
  step(dt: number, who: readonly Stander[], done: number): boolean {
    const me = who[0],
      n = me ? RINGS.findIndex((r) => Math.hypot(r.x - me.x, r.z - me.z) < CLOSE) : -1;
    if (n !== this.n) (this.n = n), (this.held = 0);
    if (n < 0) return false;
    const whole = (done >> n) & 1, r = RINGS[n];
    let here = 0,
      filled = 0;
    for (const p of who) if (Math.hypot(p.x - r.x, p.z - r.z) < CLOSE) here++;
    this.gaps = whole ? 3 : Math.min(3, here);
    for (let i = 0; i < 3; i++) {
      const s = GAPS[n][i];
      let near = false,
        stood = false;
      for (const p of who) (near ||= at(s, p, 1.2)), (stood ||= at(s, p, STAND));
      // (a stone never comes up under anybody)
      s.off = i < this.gaps || near;
      if (i < this.gaps && stood) filled++;
    }
    if (whole) return false;
    this.held = filled === this.gaps ? this.held + dt : 0;
    return this.held >= HOLD;
  }
}
