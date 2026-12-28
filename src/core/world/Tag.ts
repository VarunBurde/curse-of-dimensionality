import { apart, gap } from './Globe';

/** How near a friend must be to be asked, and the circle that catches: how far to each side, and up and down. */
export const NEAR = 30,
  CIRCLE = 3,
  REACH = 3.5;
/** Further than this between two words from somebody, and they have travelled: nothing was passed on the way. */
const LEAP = 40;
/** Seconds to answer, to play, to run before "it" may move (at the start, and after each catch), and to read how it ended. */
export const ANSWER = 20,
  PLAY = 300,
  START = 10,
  GRACE = 2.5,
  SHOWN = 7;
/** Whoever is it runs this much faster, or nobody would ever be caught. */
export const ZEAL = 1.15;

/** On wheels or wings whoever is it reaches further, or two who pass at 700 km/h would never touch: 3 m on foot, 12 at the most. */
export const reach = (pace = 0): number => CIRCLE + Math.min(9, Math.max(0, pace - 14) * 0.05);
/** The most a motorbike or a car does for those who run, in metres a second: whoever is it has all 799 km/h, and gains on them. */
export const FLEET = 700 / 3.6;

export interface Runner {
  x: number;
  y: number;
  z: number;
  /** The time they are in (−1 the past, 0 now, 1 the future). */
  era: number;
  /** Metres a second, over the ground. */
  pace?: number;
}
export type Phase = 0 | 1 | 2 | 3;
export type TagTold =
  | { kind: 'asked' }
  | { kind: 'nobody' }
  | { kind: 'off' }
  | { kind: 'begun'; it: number }
  /** `by` is −1 when nobody caught them: whoever was it went home. */
  | { kind: 'caught'; it: number; by: number }
  | { kind: 'over'; it: number };

const PHASE = 1,
  IT = 2,
  ASKER = 3,
  MASK = 4,
  UNTIL = 5,
  HELD = 6;
const count = (mask: number): number => (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);

/**
 * Tag, for two or three. One is "it", with a small circle round them: whoever it reaches is caught, and is it from then on.
 * It is played over the whole world, with everything anyone has: wheels, wings, powers, the map, other times.
 * Whoever is it when the time is up has lost. The host judges, so that every screen agrees; everyone else only says what they
 * want, in a row of their own: how often they have challenged, the round they answered, yes or no, and the round they left.
 */
export class Tag {
  /** round, phase (0 nothing, 1 asked, 2 playing, 3 over), it, asker, who plays, until, it stands still until. */
  state = [0, 0, -1, -1, 0, 0, 0];
  rows = [0, 1, 2].map(() => [0, 0, 0, 0]);
  told: TagTold[] = [];
  /** For the score, by slot: how many each has caught in this game (or the last one). */
  catches = [0, 0, 0];
  private spent = [0, 0, 0];
  private since = 0;
  private seen = [0, 0, 0];
  private was = [...this.state];
  /** Where everyone was when last judged (NaN: not known). */
  private last = [0, 1, 2].map(() => ({ x: NaN, y: 0, z: 0 }));

  get phase(): Phase {
    return this.state[PHASE] as Phase;
  }
  get it(): number {
    return this.state[IT];
  }
  get asker(): number {
    return this.state[ASKER];
  }
  /** Asked, or playing. */
  has(slot: number): boolean {
    return !!(this.state[MASK] & (1 << slot));
  }
  plays(slot: number): boolean {
    return this.phase === 2 && this.has(slot);
  }
  /** Asked by a friend, and still to answer. */
  asks(slot: number): boolean {
    return this.phase === 1 && this.has(slot) && slot !== this.asker && this.rows[slot][1] !== this.state[0];
  }
  left(now: number): number {
    return Math.max(0, this.state[UNTIL] - now);
  }
  /** Seconds this one has been it in this game, or was in the last one. */
  heldFor(slot: number, now: number): number {
    return this.spent[slot] + (this.phase === 2 && this.it === slot ? Math.max(0, now - this.since) : 0);
  }
  /** Seconds "it" must still stand. */
  waits(now: number): number {
    return this.phase === 2 ? Math.max(0, this.state[HELD] - now) : 0;
  }

  // ── what I want ────────────────────────────────────────────────────────
  challenge(slot: number): void {
    this.rows[slot] = [this.rows[slot][0] + 1, ...this.rows[slot].slice(1)];
  }
  answer(slot: number, yes: boolean): void {
    this.rows[slot] = [this.rows[slot][0], this.state[0], +yes, this.rows[slot][3]];
  }
  quit(slot: number): void {
    this.rows[slot] = [...this.rows[slot].slice(0, 3), this.state[0]];
  }

  // ── the host's word ────────────────────────────────────────────────────
  /** `who`: everyone who is here and awake, by slot. Friends only watch for what has changed. */
  update(now: number, host: boolean, who: readonly (Runner | null)[]): void {
    for (let i = 0; i < 3; i++) {
      const n = this.rows[i][0],
        asked = n > this.seen[i];
      this.seen[i] = n;
      if (asked && host && (this.phase === 0 || this.phase === 3)) this.ask(i, now, who);
    }
    if (host) {
      this.judge(now, who);
      who.forEach((p, i) => {
        const l = this.last[i];
        (l.x = p ? p.x : NaN), (l.y = p?.y ?? 0), (l.z = p?.z ?? 0);
      });
    }
    this.tell();
  }
  private ask(by: number, now: number, who: readonly (Runner | null)[]): void {
    const a = who[by];
    if (!a) return;
    let mask = 0;
    who.forEach((p, i) => p && apart(p.x, p.z, a.x, a.z) <= NEAR && (mask |= 1 << i));
    if (count(mask) < 2) return;
    this.state = [this.state[0] + 1, 1, this.it, by, mask, now + ANSWER, 0];
  }
  private judge(now: number, who: readonly (Runner | null)[]): void {
    const s = this.state;
    if (this.phase === 1) {
      let yes = 0,
        open = 0;
      for (let i = 0; i < 3; i++) {
        if (!this.has(i) || !who[i] || this.rows[i][3] === s[0]) continue;
        if (i === s[ASKER] || (this.rows[i][1] === s[0] && this.rows[i][2])) yes |= 1 << i;
        else if (this.rows[i][1] !== s[0]) open++;
      }
      if (!(yes & (1 << s[ASKER]))) return this.set(0);
      if (open && now < s[UNTIL]) return;
      if (count(yes) < 2) return this.set(0);
      // whoever asks is it first; asking again after a game they began as it, somebody else is
      const others = [0, 1, 2].filter((i) => yes & (1 << i) && i !== s[ASKER]),
        it = this.first === s[ASKER] ? others[0] : s[ASKER];
      this.first = it;
      this.state = [s[0], 2, it, s[ASKER], yes, now + START + PLAY, now + START];
    } else if (this.phase === 2) {
      let mask = 0;
      for (let i = 0; i < 3; i++) if (this.has(i) && who[i] && this.rows[i][3] !== s[0]) mask |= 1 << i;
      if (count(mask) < 2) return this.set(0);
      if (mask !== s[MASK]) {
        this.state = [...s];
        this.state[MASK] = mask;
        // (it went home: the next of them is it)
        if (!(mask & (1 << this.it))) (this.state[IT] = [0, 1, 2].find((i) => mask & (1 << i))!), (this.state[HELD] = now + GRACE);
      }
      if (now >= this.state[UNTIL]) {
        this.set(3);
        this.state[UNTIL] = now + SHOWN;
        return;
      }
      if (now < this.state[HELD]) return;
      const a = who[this.it]!;
      let best = -1,
        d0 = reach(a.pace);
      for (let i = 0; i < 3; i++) {
        const p = who[i];
        if (i === this.it || !p || !this.has(i) || p.era !== a.era) continue;
        const d = this.passed(i, p, a);
        if (d <= d0) (best = i), (d0 = d);
      }
      if (best < 0) return;
      this.state = [...this.state];
      this.state[IT] = best;
      this.state[HELD] = now + GRACE;
    } else if (this.phase === 3 && now >= s[UNTIL]) this.set(0);
  }
  /** How near this one came to whoever is it since the last word (on a motorbike that can be twenty metres ago); Infinity if above or below. */
  private passed(i: number, p: Runner, a: Runner): number {
    const l = this.last[i],
      m = this.last[this.it],
      x = gap(a.x, p.x),
      y = p.y - a.y,
      z = gap(a.z, p.z);
    let k = 0,
      dx = 0,
      dy = 0,
      dz = 0;
    if (apart(p.x, p.z, l.x, l.z) < LEAP && apart(a.x, a.z, m.x, m.z) < LEAP) {
      (dx = gap(m.x, l.x) - x), (dy = l.y - m.y - y), (dz = gap(m.z, l.z) - z);
      k = Math.max(0, Math.min(1, -(x * dx + z * dz) / (dx * dx + dz * dz || 1)));
    }
    return Math.abs(y + dy * k) > REACH ? Infinity : Math.hypot(x + dx * k, z + dz * k);
  }
  private first = -1;
  private set(phase: Phase): void {
    this.state = [...this.state];
    this.state[PHASE] = phase;
  }
  /** Every change is told once, on every screen. */
  private tell(): void {
    const a = this.was,
      b = this.state;
    if (a === b) return;
    this.was = b;
    const p = a[PHASE],
      q = b[PHASE],
      by = b[MASK] & (1 << a[IT]) ? a[IT] : -1;
    this.score(a, b, by);
    if (q === 1 && (p !== 1 || a[0] !== b[0])) this.told.push({ kind: 'asked' });
    else if (q === 2 && p !== 2) this.told.push({ kind: 'begun', it: b[IT] });
    else if (q === 2 && a[IT] !== b[IT]) this.told.push({ kind: 'caught', it: b[IT], by });
    else if (q === 3 && p !== 3) this.told.push({ kind: 'over', it: b[IT] });
    else if (!q && p === 1) this.told.push({ kind: 'nobody' });
    else if (!q && p === 2) this.told.push({ kind: 'off' });
  }

  /** Counted on every screen from the host's own times, so that all of them show the same score. */
  private score(a: number[], b: number[], by: number): void {
    if (b[PHASE] === 2 && (a[PHASE] !== 2 || a[0] !== b[0])) {
      this.catches = [0, 0, 0];
      this.spent = [0, 0, 0];
      this.since = b[HELD];
      return;
    }
    if (a[PHASE] !== 2 || b[PHASE] < 2) return;
    if (a[IT] !== b[IT]) {
      const at = b[HELD] - GRACE;
      this.spent[a[IT]] += Math.max(0, at - this.since);
      this.since = at;
      if (by >= 0) this.catches[by]++;
    }
    if (b[PHASE] === 3) this.spent[b[IT]] += Math.max(0, b[UNTIL] - SHOWN - this.since);
  }

  // ── from friends ───────────────────────────────────────────────────────
  hear(v: unknown): void {
    if (!Array.isArray(v) || v.length !== 7 || !v.every(Number.isFinite)) return;
    const s = v as number[],
      slot = (n: number) => [-1, 0, 1, 2].includes(n);
    if (![0, 1, 2, 3].includes(s[PHASE]) || !slot(s[IT]) || !slot(s[ASKER]) || !Number.isInteger(s[MASK]) || s[MASK] < 0 || s[MASK] > 7 || (s[PHASE] > 1 && s[IT] < 0)) return;
    this.state = [...s];
  }
  hearRow(i: number, v: unknown): void {
    if (Array.isArray(v) && v.length === 4 && v.every((n) => Number.isInteger(n) && n >= 0)) this.rows[i] = v as number[];
  }
}
