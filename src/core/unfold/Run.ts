import { Course, MIDDLE, chances, presses, pulled, through, type Place, type Stretch, type Wall } from './Course';

export type Act = 'left' | 'right' | 'up' | 'down' | 'tap' | 'alt';
export type Told =
  | { kind: 'move'; dx: number; dy: number; round: boolean }
  | { kind: 'bump'; dx: number; dy: number }
  | { kind: 'colour' | 'shape' | 'swing' }
  | { kind: 'pull'; dx: number; dy: number }
  /** A beat struck: how far off it was, in seconds. */
  | { kind: 'strike'; wall: Wall; off: number }
  | { kind: 'pass'; wall: Wall; close: boolean; points: number }
  | { kind: 'open'; stretch: Stretch }
  | { kind: 'fell'; wall: Wall };

/** A beat counts as struck this long before it and after it; within PERFECT it is worth twice as much. */
export const EARLY = 0.2,
  LATE = 0.16,
  PERFECT = 0.055;
/** The last press this close to a wall, without which it would have stopped you, doubles what the wall is worth. */
export const CLOSE = 0.22;
/** After a strike, the next one needs this long: hammering the key breaks no stone. */
const REST = 0.26;
/** What pulls at you in 9D does so this many beats after the wall. */
const PULL_AFTER = 0.4;

/** One flight. It only knows the time and what is pressed: who draws it and who flies it does not matter. */
export class Run {
  readonly course: Course;
  t = 0;
  place: Place = { ...MIDDLE };
  alive = true;
  score = 0;
  /** Walls behind you that could have ended it, and close calls among them. */
  doors = 0;
  close = 0;
  /** The decimal logarithm of how many blind guesses it would take to get this far. */
  odds = 0;
  /** Where you stood at each of those walls. */
  readonly path: Place[] = [];
  fell: Wall | null = null;
  stretch: Stretch;
  /** The highest dimension entered. */
  reached: number;
  readonly did: Told[] = [];
  private next = 0;
  private struck = -1;
  private struckOff = 0;
  private swung = -9;
  private changed = -9;
  private before: Place = { ...MIDDLE };
  private due: { t: number; pull: NonNullable<Wall['pull']> } | null = null;

  constructor(
    seed: number,
    known = 0,
    readonly start = 0
  ) {
    this.course = new Course(seed, known, start);
    this.stretch = this.course.at(0);
    this.reached = this.stretch.dim;
    this.did.push({ kind: 'open', stretch: this.stretch });
  }

  get beat(): number {
    return this.course.beatAt(this.t);
  }
  /** The wall that comes next. */
  get ahead(): Wall {
    return this.course.wall(this.next);
  }
  /** The last stretch or the one before it home: 0D … 11D and back is a whole round. */
  get rounds(): number {
    return this.stretch.loop;
  }

  /** On to this many seconds after the start. */
  advance(to: number): void {
    while (this.alive) {
      const w = this.ahead,
        strikes = w.kind !== 'wall',
        judged = w.t + (strikes ? LATE : 0),
        opens = this.stretch.t + (this.stretch.to - this.stretch.from) * this.stretch.beat,
        first = Math.min(judged, this.due?.t ?? Infinity, opens);
      if (first > to) break;
      this.t = Math.max(this.t, first);
      if (this.due && first === this.due.t) this.drag();
      else if (first === judged) this.judge(w);
      else this.open();
    }
    if (this.alive) this.t = Math.max(this.t, to);
  }

  private open(): void {
    this.stretch = this.course.at(this.stretch.t + (this.stretch.to - this.stretch.from) * this.stretch.beat + 1e-6);
    this.reached = Math.max(this.reached, this.stretch.dim);
    // every world begins in the middle of itself
    this.place = { ...MIDDLE };
    this.before = { ...MIDDLE };
    this.changed = -9;
    this.did.push({ kind: 'open', stretch: this.stretch });
  }

  private drag(): void {
    const { pull } = this.due!,
      to = pulled(this.place, pull);
    this.due = null;
    if (to.x === this.place.x && to.y === this.place.y) return;
    this.place = to;
    this.before = { ...to };
    this.did.push({ kind: 'pull', dx: pull.x, dy: pull.y });
  }

  private judge(w: Wall): void {
    const worth = 10 * Math.max(1, w.dim) * (1 + this.stretch.loop),
      struck = this.struck === w.index;
    this.next++;
    if (w.kind === 'ring' || w.kind === 'bead') {
      const points = struck ? (Math.abs(this.struckOff) <= PERFECT ? 10 : 5) * (1 + this.stretch.loop) : 0;
      this.score += points;
      this.did.push({ kind: 'pass', wall: w, close: struck && Math.abs(this.struckOff) <= PERFECT, points });
      return;
    }
    if (w.kind === 'stone' ? !struck : !through(w, this.place)) {
      this.alive = false;
      this.fell = w;
      this.did.push({ kind: 'fell', wall: w });
      return;
    }
    const close = w.kind === 'stone' ? Math.abs(this.struckOff) <= PERFECT : w.t - this.changed <= CLOSE && !through(w, this.before),
      points = worth * (close ? 2 : 1);
    this.score += points;
    this.doors++;
    if (close) this.close++;
    if (w.kind === 'wall') {
      const { open, all } = chances(w);
      this.odds += Math.log10(all / open);
    }
    this.path.push({ ...this.place });
    if (w.pull) this.due = { t: w.t + PULL_AFTER * this.stretch.beat, pull: w.pull };
    this.did.push({ kind: 'pass', wall: w, close, points });
  }

  /** Something is pressed, now. `late` is how long ago it was meant: what is heard comes a little after it is played. */
  act(a: Act, late = 0): void {
    if (!this.alive) return;
    const w = this.ahead,
      p = this.place,
      was = { ...p };
    if (a === 'tap' || a === 'alt') {
      // (what breaks a stone is only that: it must not leave you in another colour than you chose)
      if (a === 'tap' && w.kind !== 'wall' && this.struck !== w.index) {
        const off = this.t - late - w.t;
        if (this.t - this.swung > REST && off >= -EARLY) {
          this.struck = w.index;
          this.struckOff = off;
          this.did.push({ kind: 'strike', wall: w, off });
        } else this.did.push({ kind: 'swing' });
        this.swung = this.t;
      } else if (a === 'tap' && this.colours) (p.c = (p.c + 1) % 3), this.did.push({ kind: 'colour' });
      if (a === 'alt' && this.shapes) (p.s = (p.s + 1) % 3), this.did.push({ kind: 'shape' });
    } else {
      const dx = a === 'left' ? -1 : a === 'right' ? 1 : 0,
        dy = a === 'up' ? 1 : a === 'down' ? -1 : 0;
      if (this.stretch.dim < 2 || this.stretch.home || (dy && this.stretch.dim < 3)) return;
      let x = p.x + dx,
        y = p.y + dy;
      const round = x < 0 || x > 2 || y < 0 || y > 2;
      if (round && !this.wraps) return void this.did.push({ kind: 'bump', dx, dy });
      (x = (x + 3) % 3), (y = (y + 3) % 3);
      (p.x = x), (p.y = y);
      this.did.push({ kind: 'move', dx, dy, round });
    }
    if (was.x === p.x && was.y === p.y && was.c === p.c && was.s === p.s) return;
    // (several presses in the last moment are one close call: what counts is where you were before them)
    if (this.t - this.changed > CLOSE) this.before = was;
    this.changed = this.t;
  }

  get colours(): boolean {
    return !this.stretch.home && (this.stretch.dim === 4 || this.stretch.dim === 5 || this.stretch.dim === 11);
  }
  get shapes(): boolean {
    return !this.stretch.home && this.stretch.dim === 5;
  }
  get wraps(): boolean {
    return !this.stretch.home && (this.stretch.dim === 7 || this.stretch.dim === 10 || this.stretch.dim === 11);
  }
}

/** The shortest way from here to through this wall, one press at a time. For the tests, and for the run that plays behind the title. */
export function wayTo(run: Run, w: Wall): Act[] {
  if (w.kind !== 'wall') return [];
  const p = run.place,
    way = w.doors
      .filter((d) => through(w, { x: d.x, y: d.y, c: Math.max(0, d.c), s: Math.max(0, d.s) }))
      .sort((a, b) => presses(p, a, w.wraps) - presses(p, b, w.wraps))[0],
    acts: Act[] = [];
  const along = (from: number, to: number, less: Act, more: Act) => {
    let d = to - from;
    if (w.wraps && Math.abs(d) === 2) d = -Math.sign(d);
    for (let i = 0; i < Math.abs(d); i++) acts.push(d < 0 ? less : more);
  };
  along(p.x, way.x, 'left', 'right');
  along(p.y, way.y, 'down', 'up');
  if (way.c >= 0) for (let i = 0; i < (way.c - p.c + 3) % 3; i++) acts.push('tap');
  if (way.s >= 0) for (let i = 0; i < (way.s - p.s + 3) % 3; i++) acts.push('alt');
  return acts;
}
