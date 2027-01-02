import { WORLD_R } from './Land';
import { gap } from './Globe';
import { WAYMARKS } from './Waymarks';
import { WHOLE } from './Rings';

/**
 * Which places of the outland have been found: one bit for each of `WAYMARKS`, in their order (which must therefore never
 * change; new ones go at the end).
 */
export const EVERY_PLACE = 2 ** WAYMARKS.length - 1;
/** In the same number of a save, from this bit on: the stone rings that are whole. (Room for seven more places below it.) */
export const RING_AT = 22;
/** This near its edge, a place has been come to. Each has a highway within it: whoever drives past has been there. */
export const COME_BY = 80;
/** What a save says was found: from an old one, or anything that is no such number, nothing. */
export const foundIn = (v: unknown): number => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < 2 ** 31 ? (v as number) & (EVERY_PLACE | (WHOLE << RING_AT)) : 0);
export const howMany = (bits: number): number => {
  let n = 0;
  for (let i = 0; i < WAYMARKS.length; i++) n += (bits >> i) & 1;
  return n;
};
/** My own world, after a visit to a friend's: what it had, and whatever was found there while I was with them. */
export const broughtHome = (mine: unknown, now: number, base: number): number => foundIn(mine) | (foundIn(now) & ~base);

/** The places come to on the way from here to there, as bits: all of a stride counts, however fast. */
export function comeBy(ax: number, az: number, bx: number, bz: number): number {
  if (bx * bx + bz * bz < WORLD_R * WORLD_R) return 0;
  const dx = gap(ax, bx),
    dz = gap(az, bz),
    long = dx * dx + dz * dz,
    // (further than anything goes between two pictures: they were set down here, and saw nothing on the way)
    leapt = long > 120 * 120;
  let out = 0;
  for (let i = 0; i < WAYMARKS.length; i++) {
    const w = WAYMARKS[i],
      x = gap(w.x, bx),
      z = gap(w.z, bz),
      u = leapt || !long ? 0 : Math.max(0, Math.min(1, (x * dx + z * dz) / long));
    if (Math.hypot(x - dx * u, z - dz * u) < w.r + COME_BY) out |= 1 << i;
  }
  return out;
}

/** Seconds before the same country says its name again, and before another does. */
export const SAME_AGAIN = 600,
  NEXT_NAME = 25;
/** A country is entered this far in, and must be kept to this long: a corner cut is no visit. */
const INSIDE = 0.6,
  STAY = 0.8;
/**
 * When a country of the outland says its name. Weaving along a border, one is still in whichever country came last; at 700
 * km/h, one name in every four or five countries is enough. A name that could not be said is said later, if one is still there.
 */
export class Borders {
  private at = '';
  private since = 0;
  private last = -Infinity;
  private said = new Map<string, number>();
  /** The name to say now, or ''. `free`: it can be read at this moment. */
  cross(name: string, much: number, now: number, free = true): string {
    if (!name || much < INSIDE) return (this.at = ''), '';
    if (name !== this.at) (this.at = name), (this.since = now);
    if (!free || now - this.since < STAY || now - this.last < NEXT_NAME || now - (this.said.get(name) ?? -Infinity) < SAME_AGAIN) return '';
    this.said.set(name, now);
    this.last = now;
    return name;
  }
}
