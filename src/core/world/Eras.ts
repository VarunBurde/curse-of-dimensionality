import type { StorageLike } from '../ProgressStore';
import { ASCENT_SITES, SEA, TOWNS, ground } from './Land';
import type { Realm } from './Realm';
import { roadNear } from './Roads';
import { apart } from './Globe';
import { CAMPS, CAMP_R } from './Sites';

/** A hundred years back, now, and a hundred years on. */
export type Era = -1 | 0 | 1;
/** Light is slow in this land, as in George Gamow's tales of Mr Tompkins (1940): 800 km/h, in metres a second. The motorbike's
 * engine stops just short of it. Only a ramp throws you past (`Ramps.ts`). */
export const LIGHT = 800 / 3.6;
/** How fast the motorbike still goes once a time has been chosen. */
export const AFTER = 45;
/** Having touched it, you must fall back to this part of it before it can be touched again. */
const REST = 0.5;

export const ERAS: Record<Era, { name: string; under: string; go: string }> = {
  [-1]: { name: 'The past', under: 'A hundred years ago', go: 'To the past, a hundred years back.' },
  0: { name: 'The present', under: 'Your own time', go: 'Home, to your own time.' },
  1: { name: 'The future', under: 'A hundred years from now', go: 'To the future, a hundred years on.' },
};
export const STAY = 'Stay in this time, and ride on.';

export interface Plot {
  x: number;
  y: number;
  z: number;
  town: number;
}
/** One bare place outside each town where a tree could stand for two hundred years: level, dry, and in nobody's way. */
export function plots(realm: Realm): Plot[] {
  return TOWNS.map((t, town) => {
    for (let far = t.r + 9; far < t.r + 90; far += 4)
      for (let i = 0; i < 24; i++) {
        const a = i * 0.2618 + town,
          x = t.x + Math.cos(a) * far,
          z = t.z + Math.sin(a) * far,
          y = ground(x, z);
        if (y < SEA + 1.2 || roadNear(x, z) < 7) continue;
        if (ASCENT_SITES.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 22) || CAMPS.some((c) => Math.hypot(c.x - x, c.z - z) < CAMP_R + 14)) continue;
        let clear = true;
        for (let k = 0; k < 8 && clear; k++) {
          const px = x + Math.cos(k * 0.785) * 3,
            pz = z + Math.sin(k * 0.785) * 3;
          clear = Math.abs(ground(px, pz) - y) < 0.9 && !realm.built(px, pz).some((s) => Math.hypot(s.x - x, s.z - z) < Math.max(s.hx, s.hz, s.r) * 1.5 + 4);
        }
        if (clear) return { x, y, z, town };
      }
    throw new Error(`nowhere to plant outside ${t.name}`);
  });
}

export const ERAS_KEY = 'cod.eras';
/** What a plot's mark says: nothing, a sapling planted in the past, and its fruit taken in the future. */
export const PLANTED = 1,
  TASTED = 2;
export type EraTold = { kind: 'planted' | 'tasted'; i: number; mine: boolean };

/**
 * The motorbike at the speed of light. It opens the past and the future, each player for themselves; friends in another time
 * still see one another. What is planted in the past has grown by the present and is a giant in the future, for everyone:
 * the marks only ever grow, so friends' marks merge in any order.
 */
export class Eras {
  era: Era = 0;
  readonly plots: Plot[];
  marks: number[];
  told: EraTold[] = [];
  private last: number[];
  private armed = true;
  private met = false;
  private mine = new Set<number>();

  constructor(private realm: Realm) {
    this.plots = plots(realm);
    this.marks = this.plots.map(() => 0);
    this.last = [...this.marks];
  }

  /** The two other times. */
  get others(): Era[] {
    return ([-1, 0, 1] as Era[]).filter((e) => e !== this.era);
  }
  /** Once a frame, with how fast my own motorbike goes (0: not on it). True in the frame it touches the speed of light. */
  touches(speed: number): boolean {
    if (speed < LIGHT * REST) this.armed = true;
    if (!this.armed || speed < LIGHT) return false;
    this.armed = false;
    return true;
  }

  get planted(): number {
    return this.marks.filter((m) => m >= PLANTED).length;
  }
  get tasted(): number {
    return this.marks.filter((m) => m >= TASTED).length;
  }
  /** Whether there is something to do here in this time. */
  private wants(i: number): boolean {
    return !this.realm.hidden(this.plots[i].x, this.plots[i].z) && (this.era < 0 ? !this.marks[i] : this.era > 0 && this.marks[i] === PLANTED);
  }
  /** The nearest place with something to do in this time, or −1. */
  nearest(x: number, z: number): number {
    let best = -1,
      d0 = Infinity;
    this.plots.forEach((p, i) => {
      const d = apart(p.x, p.z, x, z);
      if (d < d0 && this.wants(i)) (best = i), (d0 = d);
    });
    return best;
  }
  /** The one in reach of a hand, or −1. */
  reach(x: number, y: number, z: number): number {
    const i = this.nearest(x, z),
      p = this.plots[i];
    return p && Math.hypot(p.x - x, p.z - z) < 3.4 && Math.abs(p.y - y) < 2.5 ? i : -1;
  }
  /** Plant it, or take its fruit. */
  act(i: number): boolean {
    if (!this.plots[i] || !this.wants(i)) return false;
    this.marks[i] = this.era < 0 ? PLANTED : TASTED;
    this.mine.add(i);
    return true;
  }
  /** How tall what stands here is in this time, in metres (0: nothing yet). */
  height(i: number, era: Era = this.era): number {
    return this.marks[i] ? [1.3, 7, 21][era + 1] : 0;
  }

  /** Whatever grew, by me or a friend, is told once. */
  tell(): void {
    this.marks.forEach((m, i) => {
      if (m === this.last[i]) return;
      this.last[i] = m;
      this.told.push({ kind: m >= TASTED ? 'tasted' : 'planted', i, mine: this.mine.delete(i) });
    });
  }
  merge(v: unknown): void {
    if (!Array.isArray(v) || v.length !== this.marks.length) return;
    v.forEach((m, i) => {
      if ((m === PLANTED || m === TASTED) && m > this.marks[i]) this.marks[i] = m;
    });
  }
  /** A friend's: what already stood when we met is not news. */
  hear(v: unknown): void {
    this.merge(v);
    if (this.met) return;
    this.met = true;
    this.last = [...this.marks];
  }
  load(store: StorageLike | null): void {
    try {
      this.merge(JSON.parse(store?.getItem(ERAS_KEY) ?? 'null'));
    } catch {
      /* unreadable: nothing planted yet */
    }
    this.last = [...this.marks];
  }
  save(store: StorageLike | null): void {
    if (this.planted) store?.setItem(ERAS_KEY, JSON.stringify(this.marks));
  }
}
