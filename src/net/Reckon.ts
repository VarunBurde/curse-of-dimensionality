import { SEA, ground } from '../core/world/Land';

/**
 * Where a friend is by now. Their word comes some fifteen times a second, and is a tenth of a second old when it comes: at 220
 * metres a second that is thirty metres behind them. So whoever goes fast also says when it was said and which way they are
 * going, and is drawn, and judged, where that has brought them since.
 *
 * Clocks are never compared: each runs its own, and the average way from one to the other, less half the round trip, is what
 * lies between them. What comes a little early or late is put back in its place by the same.
 */
/** Seconds by the sender's clock, and metres a second each way. Nothing at all from whoever is slow. */
export type Going = [at: number, vx: number, vy: number, vz: number] | [];
/** From this pace on it is worth saying. */
export const FAST = 8;
/** Never further ahead than this, in seconds: whoever is cut off comes to a stand there. */
const MOST = 0.4;
/** Nobody goes faster than this (a ramp throws at 236), nor turns, pushes or brakes harder. */
const TOP = 260,
  PUSH = 80;

export function isGoing(v: unknown): v is Going {
  if (!Array.isArray(v) || !v.every(Number.isFinite)) return false;
  return !v.length || (v.length === 4 && v[0] >= 0 && Math.hypot(v[1], v[3]) <= TOP && Math.abs(v[2]) <= TOP);
}

/** One friend's clock and course, as they are known here. */
export class Reckon {
  x = 0;
  y = 0;
  z = 0;
  vx = 0;
  vz = 0;
  private last: Going = [];
  /** How far my clock is ahead of theirs, with the way here: NaN until heard. */
  private apart = NaN;
  private many = 0;
  private odd = 0;
  private ax = 0;
  private az = 0;

  /** They said (or go on having said) they were at x, y, z and going like this. `lag`: seconds one way. False: they are slow, or say nothing. */
  tell(x: number, y: number, z: number, go: Going | undefined, now: number, lag: number): boolean {
    if (!go || go.length !== 4) {
      this.last = [];
      this.apart = NaN;
      return false;
    }
    const was = this.last,
      off = now - go[0];
    if (go !== was) {
      // (a clock that stood still for a moment, while a page was busy, is known by three words that are all late, or all early)
      const out = off - this.apart;
      this.odd = Math.abs(out) < 0.07 ? 0 : out * this.odd > 0 ? this.odd + Math.sign(out) : Math.sign(out);
      if (!(Math.abs(out) < 0.5) || Math.abs(this.odd) > 2) (this.apart = off), (this.many = this.odd = 0);
      this.apart += (off - this.apart) * Math.max(0.04, 1 / ++this.many);
      // (how they are turning, from what they said before)
      const t = was.length === 4 ? go[0] - was[0] : 0,
        k = t > 0.03 && t < 0.4 ? 1 / t : 0;
      let ax = k && (go[1] - was[1]!) * k,
        az = k && (go[3] - was[3]!) * k;
      if (Math.hypot(ax, az) > PUSH) ax = az = 0; // (a wall, not a bend)
      this.ax = ax;
      this.az = az;
      this.last = go;
    }
    const t = Math.max(0, Math.min(MOST, off - this.apart + Math.max(0, Math.min(0.25, lag)))),
      high = y - Math.max(SEA, ground(x, z));
    this.vx = go[1] + this.ax * t;
    this.vz = go[3] + this.az * t;
    this.x = x + (go[1] + (this.ax * t) / 2) * t;
    this.z = z + (go[3] + (this.az * t) / 2) * t;
    const low = Math.max(SEA, ground(this.x, this.z));
    this.y = high < 0.3 && go[2] < 3 ? low + Math.max(0, high) : Math.max(low, y + go[2] * t);
    if (t >= MOST) this.vx = this.vz = 0;
    return true;
  }
}
