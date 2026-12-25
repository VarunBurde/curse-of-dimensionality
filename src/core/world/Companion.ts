import { girthOf, type Foe } from './Camps';
import type { FabledKind } from './Fabled';
import { FABLED } from './Fabled';
import { SEA, ground } from './Land';
import type { Realm } from './Realm';

/** What a creature does for the friend who called it, as its own tale would have it. */
export type Help = 'strike' | 'snare' | 'mend' | 'swift';
export const HELP: Record<FabledKind, Help> = {
  // guardians of gates, gold and hills
  griffin: 'strike', sphinx: 'strike', haetae: 'strike', yali: 'strike', lamassu: 'strike', cusith: 'strike',
  // those who tie up, bewilder, take hold of, or only look
  anansi: 'snare', kitsune: 'snare', ahuizotl: 'snare', boitata: 'snare',
  // those who heal, are born again, or bring good fortune
  phoenix: 'mend', simurgh: 'mend', qilin: 'mend', sarimanok: 'mend',
  // those nobody ever caught
  pegasus: 'swift', sleipnir: 'swift', firebird: 'swift', jackalope: 'swift',
};
export const DOES: Record<Help, string> = {
  strike: 'It strikes at whatever is after you.',
  snare: 'It holds whatever is after you, and leaves it open to your blows.',
  mend: 'It gives you back a heart every twelve seconds.',
  swift: 'You never tire beside it.',
};
/** How near a doubt must be for it to go for it; seconds between its blows; how hard they are; how long a snare holds one open. */
export const GUARDS = 13;
export const EVERY = 2.4;
export const HARD: Partial<Record<Help, number>> = { strike: 2, snare: 1 };
export const SNARED = 1;
/** Seconds between the hearts it gives back. */
export const MENDS = 12;
/** Left further behind than this, it is simply at your side again. */
const LOST = 40;

export interface Owner {
  x: number;
  y: number;
  z: number;
  face: number;
  speed: number;
  /** On a wall, fallen upward, or the size of a mouse: nothing can follow there. */
  odd: boolean;
}
const turn = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * One of the creatures, called to somebody's side. Everybody works out for themselves where it goes, from where its friend is and
 * what is after them: only who called whom is sent. An ascent is climbed as yourself, so there it waits below.
 */
export class Companion {
  x = 0;
  z = 0;
  face = 0;
  /** What it stands on or flies over, and how far off that it is. */
  y = 0;
  up = 0;
  speed = 0;
  /** It cannot be here just now, and comes back by itself. */
  waits = true;
  foe: Foe | null = null;
  readonly help: Help;
  private wing: boolean;
  /** How much room it needs beside you. */
  readonly wide: number;
  private side = 1;
  private look = 0;
  private cool = 0.6;
  private leap = 0;
  private mending = MENDS;
  private going = false;
  constructor(
    readonly kind: number,
    private realm: Realm
  ) {
    const f = FABLED[kind];
    this.help = HELP[f.kind];
    this.wing = !!f.wing;
    this.wide = ['simurgh', 'lamassu', 'sleipnir', 'pegasus'].includes(f.kind) ? 3.4 : f.kind === 'jackalope' ? 1.7 : 2.6;
  }
  private bars(o: Owner): boolean {
    return o.odd || !!this.realm.ascentAt(o.x, o.z) || (!this.wing && o.y - ground(o.x, o.z) > 14);
  }
  private spot(o: Owner, side: number): { x: number; z: number } {
    const a = o.face + side * 1.75;
    return { x: o.x + Math.sin(a) * this.wide, z: o.z + Math.cos(a) * this.wide };
  }
  private free(p: { x: number; z: number }): boolean {
    const y = ground(p.x, p.z);
    return !this.realm.built(p.x, p.z).some((s) => s.y1 > y + 0.5 && s.y0 < y + 1.8 && Math.hypot(s.x - p.x, s.z - p.z) < Math.max(s.hx, s.hz, s.r) + 0.8);
  }
  private quarry(o: Owner): Foe | null {
    if (!HARD[this.help]) return null;
    let best: Foe | null = null,
      near = GUARDS;
    for (const f of this.realm.camps.foes) {
      if (f.down || f.at < 0 || f.state === 'home') continue; // (it begins no fight)
      const d = Math.hypot(f.x - o.x, f.z - o.z) - girthOf(f) - (f === this.foe ? 2 : 0);
      if (d < near && Math.abs(ground(f.x, f.z) - o.y) < 5) (near = d), (best = f);
    }
    return best;
  }
  /** One frame. The doubt it strikes in this one, if it does. */
  update(dt: number, o: Owner): Foe | null {
    if (this.bars(o)) {
      this.waits = true;
      this.foe = null;
      return null;
    }
    if ((this.look -= dt) <= 0) {
      this.look = 0.3;
      if (!this.free(this.spot(o, this.side)) && this.free(this.spot(o, -this.side))) this.side *= -1;
    }
    const by = this.spot(o, this.side),
      fresh = this.waits || Math.hypot(o.x - this.x, o.z - this.z) > LOST;
    if (fresh) {
      this.x = by.x;
      this.z = by.z;
      this.face = o.face;
      this.speed = this.up = 0;
      this.waits = this.going = false;
    }
    this.cool -= dt;
    this.leap = Math.max(0, this.leap - dt);
    this.foe = this.quarry(o);
    let gx = by.x,
      gz = by.z,
      stop = 0.3;
    if (this.foe) {
      gx = this.foe.x;
      gz = this.foe.z;
      stop = 1.5 + girthOf(this.foe);
    }
    const dx = gx - this.x,
      dz = gz - this.z,
      d = Math.hypot(dx, dz),
      far = Math.hypot(o.x - this.x, o.z - this.z);
    // it does not fidget each time you turn round: it comes when you go somewhere, or crowd it
    this.going = this.foe ? d > stop : d > stop && (this.going || o.speed > 1 || far > this.wide + 2.5 || far < this.wide * 0.45);
    const want = this.going ? Math.min(60, Math.max(this.foe ? 9 : 2.5, o.speed, 0) + Math.max(0, d - 1) * 1.6) : 0;
    this.speed += (want - this.speed) * (1 - Math.exp(-9 * dt));
    const step = Math.min(this.speed * dt, Math.max(0, d - stop * 0.8));
    if (d > 0.01) {
      this.x += (dx / d) * step;
      this.z += (dz / d) * step;
    }
    if (d > 0.4 && (this.going || this.foe)) this.face += turn(Math.atan2(dx, dz) - this.face) * (1 - Math.exp(-8 * dt));
    if (!this.going && this.speed < 0.2) this.speed = 0;
    const floor = Math.max(ground(this.x, this.z), SEA - 0.25),
      high = this.wing ? Math.max(o.y - floor > 2 ? o.y - floor : 0, this.speed > 8 && !this.foe ? 1.4 : 0) : 0;
    this.y = floor;
    this.up += (high + (this.leap ? 0.7 * Math.sin((this.leap / 0.4) * Math.PI) : 0) - this.up) * (1 - Math.exp(-(this.leap ? 20 : 4) * dt));
    if (this.up < 0.02) this.up = 0;
    if (!this.foe || d > stop + 0.8 || this.cool > 0) return null;
    this.cool = EVERY;
    this.leap = 0.4;
    return this.foe;
  }
  /** What its blow does. Only whoever called it says so: friends hear of it through the realm. True if it told. */
  strike(f: Foe, by: number): boolean {
    const camps = this.realm.camps;
    if (this.help === 'snare') {
      if (camps.opens(f)) this.realm.unguard(f.id, SNARED);
    } else if (camps.guarded(f, this.x, this.z)) return false;
    this.realm.wound(f.id, by, HARD[this.help] ?? 0);
    return true;
  }
  /** Whether a heart is given back now, to somebody who has lost one. */
  mends(dt: number, hurt: boolean): boolean {
    if (this.help !== 'mend' || this.waits) return false;
    this.mending = Math.max(0, this.mending - dt);
    if (this.mending || !hurt) return false;
    this.mending = MENDS;
    return true;
  }
}
