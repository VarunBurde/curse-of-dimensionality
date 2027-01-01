import { apart } from './Globe';
import type { Runner } from './Tag';

/** How near friends must be to be asked, seconds to answer, to hide, to be looked for, and to read how it ended. */
export const NEAR = 30,
  ANSWER = 20,
  HIDING = 25,
  SEEK = 150,
  SHOWN = 8;
/** Further from where it began than this, and a hider can be seen by name; so near must a seeker come to find one. */
export const WITHIN = 45,
  TOUCH = 1.7;
/** The seeker has gone: whoever looks instead counts this long. */
export const AGAIN = 10;
/** In the last minute whoever still hides rattles, so often. */
export const RATTLE = 12;
/** What there is to be: a jar, a basket, a flower pot, crates, a lamp. */
export const GUISES = ['a clay jar', 'a basket of fruit', 'a flower pot', 'a stack of crates', 'a street lamp'];
export const DECOYS = 18;

export type HideTold = { kind: 'asked' } | { kind: 'nobody' } | { kind: 'begun' } | { kind: 'found'; who: number } | { kind: 'takes'; who: number } | { kind: 'over'; left: boolean };

const PHASE = 1,
  SEEKER = 2,
  ASKER = 3,
  MASK = 4,
  UNTIL = 5,
  GO = 6,
  FOUND = 7,
  X = 8,
  Z = 9,
  LONG = 10;

/**
 * Hide and seek, for two or three. The hiders are things that stand about: a jar, a lamp. One shuts their eyes, counts, and
 * then must walk right up to each thing that might be somebody. Whoever is found helps to look. The host judges, as in Tag;
 * everyone else only says what they want, in a row of their own: how often they have asked, the round they answered, yes or
 * no, the round they left, and what they have become.
 */
export class Hide {
  /** round, phase (0 nothing, 1 asked, 2 playing, 3 over), seeker, asker, who plays, until, the go, who is found, where. */
  state = [0, 0, -1, -1, 0, 0, 0, 0, 0, 0];
  rows = [0, 1, 2].map(() => [0, 0, 0, 0, 0]);
  told: HideTold[] = [];
  private was = this.state;
  private seen = [0, 0, 0];
  /** How often each has begun as the seeker: they take turns. */
  private began = [0, 0, 0];

  get phase(): number {
    return this.state[PHASE];
  }
  get round(): number {
    return this.state[0];
  }
  get seeker(): number {
    return this.state[SEEKER];
  }
  get asker(): number {
    return this.state[ASKER];
  }
  get x(): number {
    return this.state[X];
  }
  get z(): number {
    return this.state[Z];
  }
  /** Asked for, or under way. */
  get active(): boolean {
    return this.phase === 1 || this.phase === 2;
  }
  has(slot: number): boolean {
    return !!(this.state[MASK] & (1 << slot));
  }
  plays(slot: number): boolean {
    return this.phase === 2 && this.has(slot);
  }
  asks(slot: number): boolean {
    return this.phase === 1 && this.has(slot) && slot !== this.asker && this.rows[slot][1] !== this.round;
  }
  found(slot: number): boolean {
    return !!(this.state[FOUND] & (1 << slot));
  }
  /** Still a thing among things. */
  hides(slot: number): boolean {
    return this.plays(slot) && slot !== this.seeker && !this.found(slot);
  }
  /** Looks for the others: whoever began it, and everybody found since. */
  seeks(slot: number): boolean {
    return this.plays(slot) && !this.hides(slot);
  }
  /** What this one is, as a number in GUISES; −1: themselves. */
  guise(slot: number): number {
    return this.hides(slot) ? (this.rows[slot][4] + this.round + slot * 2) % GUISES.length : -1;
  }
  /** Seconds until the seeker may look. */
  waits(now: number): number {
    return this.phase === 2 ? Math.max(0, this.state[GO] - now) : 0;
  }
  left(now: number): number {
    return Math.max(0, this.state[UNTIL] - now);
  }

  // ── what I want ────────────────────────────────────────────────────────
  challenge(slot: number): void {
    this.mine(slot, 0, this.rows[slot][0] + 1);
  }
  answer(slot: number, yes: boolean): void {
    this.mine(slot, 1, this.round);
    this.mine(slot, 2, +yes);
  }
  quit(slot: number): void {
    this.mine(slot, 3, this.round);
  }
  change(slot: number): void {
    this.mine(slot, 4, (this.rows[slot][4] + 1) % GUISES.length);
  }
  private mine(slot: number, at: number, v: number): void {
    this.rows[slot] = this.rows[slot].map((n, i) => (i === at ? v : n));
  }

  // ── the host's word ────────────────────────────────────────────────────
  /** `who`: everyone who is here and awake, by slot. Friends only watch for what has changed. */
  update(now: number, host: boolean, who: readonly (Runner | null)[]): void {
    for (let i = 0; i < 3; i++) {
      const asked = this.rows[i][0] > this.seen[i];
      this.seen[i] = this.rows[i][0];
      if (asked && host && !this.active) this.ask(i, now, who);
    }
    if (host) this.judge(now, who);
    this.tell();
  }
  private ask(by: number, now: number, who: readonly (Runner | null)[]): void {
    const a = who[by];
    if (!a) return;
    let mask = 0;
    who.forEach((p, i) => p && p.era === a.era && apart(p.x, p.z, a.x, a.z) <= NEAR && (mask |= 1 << i));
    if (many(mask) > 1) this.state = [this.round + 1, 1, -1, by, mask, now + ANSWER, 0, 0, a.x, a.z];
  }
  private judge(now: number, who: readonly (Runner | null)[]): void {
    const s = this.state,
      here = (i: number): boolean => this.has(i) && !!who[i] && this.rows[i][3] !== s[0];
    if (this.phase === 1) {
      let yes = 0,
        open = 0;
      for (let i = 0; i < 3; i++) {
        if (!here(i)) continue;
        if (i === this.asker || (this.rows[i][1] === s[0] && this.rows[i][2])) yes |= 1 << i;
        else if (this.rows[i][1] !== s[0]) open++;
      }
      if (!(yes & (1 << this.asker))) return this.set(PHASE, 0);
      if (open && now < s[UNTIL]) return;
      if (many(yes) < 2) return this.set(PHASE, 0);
      // (whoever asks looks first, unless one of the others has done it less often)
      const turn = (i: number) => this.began[i] + (i === this.asker ? 0 : 0.5),
        seeker = [0, 1, 2].filter((i) => yes & (1 << i)).reduce((a, b) => (turn(b) < turn(a) ? b : a));
      this.began[seeker]++;
      this.state = [s[0], 2, seeker, this.asker, yes, now + HIDING + SEEK, now + HIDING, 0, s[X], s[Z]];
    } else if (this.phase === 2) {
      let mask = 0,
        found = s[FOUND];
      for (let i = 0; i < 3; i++) if (here(i)) mask |= 1 << i;
      if (mask !== s[MASK]) this.set(MASK, mask);
      // (whoever looked has gone, and two still hide: the one who has looked less often takes over)
      const left = [0, 1, 2].filter((i) => this.hides(i));
      if (left.length > 1 && ![0, 1, 2].some((i) => this.seeks(i))) {
        const seeker = left.reduce((a, b) => (this.began[b] < this.began[a] ? b : a)),
          go = Math.max(s[GO], now + AGAIN);
        this.began[seeker]++;
        return void (this.state = this.state.map((n, i) => (i === SEEKER ? seeker : i === GO ? go : i === UNTIL ? go + SEEK : n)));
      }
      if (now >= s[GO]) for (let i = 0; i < 3; i++) {
        if (!this.hides(i)) continue;
        const p = who[i]!;
        // (whoever is found in this very moment begins to look in the next)
        for (let k = 0; k < 3; k++) {
          const a = who[k];
          if (this.seeks(k) && a && a.era === p.era && Math.abs(a.y - p.y) < 2.2 && apart(a.x, a.z, p.x, p.z) < TOUCH) found |= 1 << i;
        }
      }
      if (found !== s[FOUND]) this.set(FOUND, found);
      const seeking = [0, 1, 2].some((i) => this.seeks(i)),
        hiding = [0, 1, 2].some((i) => this.hides(i));
      if (!seeking || !hiding || now >= s[UNTIL]) {
        this.set(PHASE, 3);
        this.set(UNTIL, now + SHOWN);
      }
    } else if (this.phase === 3 && now >= s[UNTIL]) this.set(PHASE, 0);
  }
  private set(at: number, v: number): void {
    this.state = this.state.map((n, i) => (i === at ? v : n));
  }
  /** Every change is told once, on every screen. */
  private tell(): void {
    const a = this.was,
      b = this.state;
    if (a === b) return;
    this.was = b;
    const p = a[0] === b[0] ? a[PHASE] : 0,
      q = b[PHASE];
    if (q === 1 && p !== 1) this.told.push({ kind: 'asked' });
    if (q === 2 && p !== 2) this.told.push({ kind: 'begun' });
    if (q > 1) for (let i = 0; i < 3; i++) if (b[FOUND] & ~(a[0] === b[0] ? a[FOUND] : 0) & (1 << i)) this.told.push({ kind: 'found', who: i });
    if (q === 2 && p === 2 && a[SEEKER] !== b[SEEKER]) this.told.push({ kind: 'takes', who: b[SEEKER] });
    if (q === 3 && p !== 3) this.told.push({ kind: 'over', left: p === 2 && a[MASK] !== b[MASK] });
    if (!q && p === 1) this.told.push({ kind: 'nobody' });
  }

  // ── from friends ───────────────────────────────────────────────────────
  hear(v: unknown): void {
    if (!Array.isArray(v) || v.length !== LONG || !v.every(Number.isFinite)) return;
    const s = v as number[],
      whole = (n: number, from: number, to: number) => Number.isInteger(n) && n >= from && n <= to;
    if (!whole(s[0], 0, 1e9) || !whole(s[PHASE], 0, 3) || !whole(s[SEEKER], s[PHASE] > 1 ? 0 : -1, 2) || !whole(s[ASKER], -1, 2) || !whole(s[MASK], 0, 7) || !whole(s[FOUND], 0, 7)) return;
    if (s.some((n, i) => n !== this.state[i])) this.state = [...s];
  }
  /** `mine`: my own row, as the others still know it from before I left. I count on from there. */
  hearRow(i: number, v: unknown, mine = false): void {
    if (!Array.isArray(v) || v.length !== 5 || !v.every((n) => Number.isInteger(n) && n >= 0)) return;
    if (mine) this.mine(i, 0, Math.max(this.rows[i][0], v[0]));
    else this.rows[i] = v as number[];
  }
}
const many = (mask: number): number => (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);

/** The things that are only things, the same on every screen. `free`: whether something can stand there. */
export function decoys(round: number, x: number, z: number, free: (x: number, z: number) => boolean): { x: number; z: number; look: number; face: number }[] {
  const out: { x: number; z: number; look: number; face: number }[] = [],
    turn = (round * 1.7) % 6.28;
  for (let i = 0; i < 200 && out.length < DECOYS; i++) {
    const r = 5 + 35 * Math.sqrt(((i * 0.618 + round * 0.37) % 1)),
      a = turn + i * 2.4,
      p = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, look: (i * 3 + round) % GUISES.length, face: i };
    if (free(p.x, p.z) && out.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 3.5)) out.push(p);
  }
  return out;
}
