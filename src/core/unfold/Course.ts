/**
 * The walls of Unfold: one unbroken flight from 0D to 11D. A wall in n dimensions has three places along each direction you can
 * steer in, and (as a rule) one door. So 2D has 3 places to look, 3D has 9, 4D has 27 and 5D has 81: the curse of dimensionality,
 * counted exactly. From 6D on each world keeps the plain wall and changes one law instead.
 *
 * Everything lies on the beat, and the same seed gives everybody the same walls.
 */
export interface Place {
  /** Across and up: 0, 1 or 2. */
  x: number;
  y: number;
  /** Along the fourth direction (seen as a colour) and the fifth (seen as a shape): 0, 1 or 2. */
  c: number;
  s: number;
}
/** A way through. A colour or a shape of −1 lets any through. */
export type Door = Place;
/** `ring` and `bead` only teach the beat and never end a run; `stone` has no door and must be struck on the beat. */
export type Kind = 'ring' | 'bead' | 'wall' | 'stone';
export interface Wall {
  /** Its place in the whole run, and among the walls that can end it (−1 for the others). */
  index: number;
  count: number;
  at: number;
  /** Seconds from the start of the run. */
  t: number;
  dim: number;
  kind: Kind;
  doors: Door[];
  /** The mirrored self must get through as well. */
  twin: boolean;
  /** The left edge is the right edge, and the top the bottom. */
  wraps: boolean;
  /** Which directions there are to look in. */
  rows: boolean;
  glass: boolean;
  shapes: boolean;
  /** What pulls at you after this wall: one place this way. */
  pull: { x: number; y: number } | null;
}
export interface Stretch {
  n: number;
  dim: number;
  loop: number;
  /** The way home from 11D to 0D: rings only. */
  home: boolean;
  /** In beats: where it opens, where its first wall stands, and where the next one opens. */
  from: number;
  first: number;
  to: number;
  /** Seconds at `from`, and for each beat. */
  t: number;
  beat: number;
  walls: Wall[];
}

interface Plan {
  bpm: number;
  walls: number;
  /** Beats between one wall and the next. */
  every: number;
  /** The most that must be pressed between two walls. */
  most: number;
}
/** One for each dimension, 0D to 11D. */
export const PLAN: readonly Plan[] = [
  { bpm: 104, walls: 3, every: 1, most: 1 },
  { bpm: 108, walls: 4, every: 1, most: 1 },
  { bpm: 112, walls: 9, every: 2, most: 1 },
  { bpm: 114, walls: 11, every: 2, most: 2 },
  { bpm: 116, walls: 11, every: 2, most: 2 },
  { bpm: 118, walls: 11, every: 2, most: 2 },
  { bpm: 122, walls: 10, every: 2, most: 2 },
  { bpm: 126, walls: 16, every: 1, most: 1 },
  { bpm: 128, walls: 12, every: 2, most: 2 },
  { bpm: 130, walls: 12, every: 2, most: 2 },
  { bpm: 132, walls: 24, every: 1, most: 1 },
  { bpm: 138, walls: 16, every: 2, most: 2 },
];
export const DIMS = PLAN.length;
/** Beats in which one dimension opens into the next: longer the first time it is ever seen. */
export const LEAD = 4,
  FIRST_LEAD = 8;
/** In 10D every wall is two, this far apart: short tubes rather than sheets. */
const TUBE = 0.3;
const FASTER = 0.12;

/** mulberry32: small, fast, and the same everywhere. */
export function dice(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fits = (d: Door, p: Place): boolean => d.x === p.x && d.y === p.y && (d.c < 0 || d.c === p.c) && (d.s < 0 || d.s === p.s);
/** Whether whoever stands here gets through (for stone that is a matter of when, not where). */
export function through(w: Wall, p: Place): boolean {
  if (w.kind !== 'wall') return true;
  return w.doors.some((d) => fits(d, p)) && (!w.twin || w.doors.some((d) => fits(d, { ...p, x: 2 - p.x })));
}
const across = (a: number, b: number, wraps: boolean): number => {
  const d = Math.abs(a - b);
  return wraps ? Math.min(d, 3 - d) : d;
};
/** Presses from one place to another. Colour and shape only turn one way. */
export function presses(a: Place, b: Door, wraps: boolean): number {
  return across(a.x, b.x, wraps) + across(a.y, b.y, wraps) + (b.c < 0 ? 0 : (b.c - a.c + 3) % 3) + (b.s < 0 ? 0 : (b.s - a.s + 3) % 3);
}
/** All the places at a wall where somebody could be, and through how many of them there is a way. */
export function chances(w: Wall): { open: number; all: number } {
  let open = 0,
    all = 0;
  for (let x = 0; x < 3; x++) for (let y = w.rows ? 0 : 1; y < (w.rows ? 3 : 2); y++) for (let c = 0; c < (w.glass ? 3 : 1); c++) for (let s = 0; s < (w.shapes ? 3 : 1); s++) {
    all++;
    if (through(w, { x, y, c, s })) open++;
  }
  return { open, all };
}
export function pulled(p: Place, pull: Wall['pull']): Place {
  if (!pull) return p;
  const to = (v: number, d: number) => Math.min(2, Math.max(0, v + d));
  return { ...p, x: to(p.x, pull.x), y: to(p.y, pull.y) };
}
export const MIDDLE: Readonly<Place> = { x: 1, y: 1, c: 0, s: 0 };
const PULLS = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];

export class Course {
  readonly stretches: Stretch[] = [];
  readonly walls: Wall[] = [];
  private counted = 0;

  /**
   * `known` is the highest dimension this player has seen: what is new to them opens more slowly. Where a run starts and how
   * slowly things open never changes the walls themselves.
   */
  constructor(
    readonly seed: number,
    private known = 0,
    private start = 0
  ) {
    this.grow();
  }

  /** The stretch that holds this moment, making as many as are needed. */
  at(t: number): Stretch {
    for (;;) {
      const last = this.stretches[this.stretches.length - 1];
      if (t < last.t + (last.to - last.from) * last.beat) break;
      this.grow();
    }
    let i = this.stretches.length - 1;
    while (i && this.stretches[i].t > t) i--;
    return this.stretches[i];
  }
  beatAt(t: number): number {
    const s = this.at(t);
    return s.from + (t - s.t) / s.beat;
  }
  /** The wall with this number, which may not have been built yet. */
  wall(i: number): Wall {
    while (this.walls.length <= i) this.grow();
    return this.walls[i];
  }

  private grow(): void {
    const before = this.stretches[this.stretches.length - 1],
      n = before ? before.n + 1 : this.start;
    // 0D … 11D, the way home, then 1D … 11D again and home again, faster each time
    const lap = n < 13 ? n : ((n - 13) % 12) + 1,
      loop = n < 13 ? 0 : 1 + Math.floor((n - 13) / 12),
      home = lap === 12,
      dim = home ? 0 : lap,
      plan = PLAN[home ? 11 : dim],
      beat = 60 / (plan.bpm * (1 + FASTER * loop)),
      from = before ? before.to : 0,
      lead = home ? 2 : dim < 2 ? 3 : !loop && dim > this.known ? FIRST_LEAD : LEAD,
      s: Stretch = { n, dim, loop, home, from, first: from + lead, to: 0, t: before ? before.t + (before.to - before.from) * before.beat : 0, beat, walls: [] };
    if (home) for (let i = 0; i < DIMS; i++) this.put(s, { dim: DIMS - 1 - i, kind: 'ring' }, s.first + i);
    else this.fill(s, plan, dice(Math.imul(this.seed + 1, 0x9e3779b1) ^ Math.imul(n + 1, 0x85ebca6b)));
    // (always on a whole beat: the tubes of 10D end between two, and all that follows would stand beside its music)
    s.to = Math.floor(s.walls[s.walls.length - 1].at) + 1;
    this.stretches.push(s);
  }

  private put(s: Stretch, w: Partial<Wall> & { kind: Kind }, at: number): Wall {
    const real = w.kind === 'wall' || w.kind === 'stone',
      wall: Wall = { index: this.walls.length, count: real ? this.counted++ : -1, at, t: s.t + (at - s.from) * s.beat, dim: s.dim, doors: [], twin: false, wraps: false, rows: s.dim > 2, glass: false, shapes: false, pull: null, ...w };
    s.walls.push(wall);
    this.walls.push(wall);
    return wall;
  }

  private fill(s: Stretch, plan: Plan, roll: () => number): void {
    const d = s.dim,
      pick = (n: number) => Math.floor(roll() * n),
      wraps = d === 7 || d === 10 || d === 11,
      most = plan.most + (s.loop && plan.every > 1 ? 1 : 0);
    /** Where somebody who got through the last wall may stand now; the first of them is the way the course itself goes. */
    let here: Place[] = [{ ...MIDDLE }],
      stones = 0,
      pull = PULLS[pick(4)];
    for (let i = 0; i < plan.walls; i++) {
      const at = s.first + i * plan.every;
      if (d < 2) {
        this.put(s, { kind: d ? 'bead' : 'ring' }, at);
        continue;
      }
      if ((d === 8 || d === 11) && stones < 2 && (d === 8 ? i === 0 || roll() < 0.5 : roll() < 0.3)) {
        stones++;
        this.put(s, { kind: 'stone', wraps, glass: d === 11 }, at);
        // (a second tap at a stone already struck turns your colour: that one may be yours as well)
        if (d === 11) here = here.flatMap((p) => [p, { ...p, c: (p.c + 1) % 3 }]);
        continue;
      }
      stones = 0;
      const glass = d === 4 || d === 5 || d === 11,
        shapes = d === 5,
        // the first walls of a new direction move in that direction alone
        fresh = (d === 4 || d === 5) && i < 3 && !s.loop,
        twin = d === 6;
      let doors: Door[] = [];
      for (let tries = 0; ; tries++) {
        const from = here[0],
          to: Place = fresh
            ? { ...from, c: d === 4 ? (from.c + 1) % 3 : from.c, s: d === 5 ? (from.s + 1) % 3 : from.s }
            : { x: twin ? (roll() < 0.85 ? pick(2) * 2 : 1) : pick(3), y: d > 2 ? pick(3) : 1, c: glass ? pick(3) : 0, s: shapes ? pick(3) : 0 };
        doors = [{ ...to, c: glass ? to.c : -1, s: shapes ? to.s : -1 }];
        const far = presses(from, doors[0], wraps);
        // (a wall that asks for nothing is dull; once in a while it is a breath)
        if (!fresh && tries < 60 && (far > most || (far === 0 && (tries < 30 || i === 0)))) continue;
        if (twin) {
          if (to.x !== 1) doors.push({ ...doors[0], x: 2 - to.x });
          // doors whose mirror is shut: they look like a way, and are not
          for (let k = 0; k < 2; k++) {
            const y = (to.y + 1 + k) % 3,
              x = pick(2) * 2;
            if (roll() < 0.75) doors.push({ x, y, c: -1, s: -1 });
          }
        } else if (d === 3 || d === 8 || d === 9) {
          // now and then a second door, or a whole row of them
          const r = roll(),
            upright = roll() < 0.5;
          if (r < 0.2) for (let k = 0; k < 3; k++) (k !== (upright ? to.y : to.x)) && doors.push({ x: upright ? to.x : k, y: upright ? k : to.y, c: -1, s: -1 });
          else if (r < 0.4) {
            const o = { x: pick(3), y: pick(3), c: -1, s: -1 };
            if (!fits(o, to)) doors.push(o);
          }
        }
        // whichever door was taken last time, this wall can still be reached in time
        const w = { kind: 'wall', doors, twin } as Wall,
          open = doors.filter((o) => through(w, { ...o, c: Math.max(0, o.c), s: Math.max(0, o.s) }));
        if (tries < 200 && here.some((p) => Math.min(...open.map((o) => presses(p, o, wraps))) > most + 1)) continue;
        break;
      }
      const wall = this.put(s, { kind: 'wall', doors, twin, wraps, glass, shapes }, at);
      if (d === 10) this.put(s, { kind: 'wall', doors, twin, wraps, glass, shapes }, at + TUBE), i++;
      if (d === 9) {
        if (i % 3 === 2) pull = PULLS[(PULLS.indexOf(pull) + 1 + pick(3)) % 4];
        if (i < plan.walls - 1) wall.pull = pull;
      }
      here = doors
        .map((o) => ({ x: o.x, y: o.y, c: Math.max(0, o.c), s: Math.max(0, o.s) }))
        .filter((p) => through(wall, p))
        .map((p) => pulled(p, wall.pull));
    }
  }
}
