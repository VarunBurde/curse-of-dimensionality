import { apart, gap } from './Globe';
import { MOST } from './Ramps';
import { STARTS } from './StartLine';

/** How near a friend must be to be asked, and the circle that catches: how far to each side, and up and down. */
export const NEAR = 30,
  CIRCLE = 3,
  REACH = 3.5;
/** Further than this between two words from somebody, and they have travelled: nothing was passed on the way. On wheels, that is
 * more than they could ride in a third of a second. */
const LEAP = 40;
const leap = (pace = 0): number => Math.max(LEAP, Math.min(MOST, pace) * 0.35);
/** Seconds to answer, to play, to run before "it" may move (at the start, and after each catch), and to read how it ended. */
export const ANSWER = 20,
  PLAY = 300,
  START = 10,
  GRACE = 2.5,
  SHOWN = 25;
/** On the open road everybody waits for the start, whoever is it as well: seconds. */
export const READY = 6;
/** Out of the circle by no more than this, and then clear of it again: a close call. It earns this many seconds of second wind,
 * and there is not another for a while, so that nobody plays for them. */
export const SECOND_WIND = 4,
  RESTED = 14;
/** So long must they stay clear: one late word at speed looks like a leap away. */
const CLEAR = 0.4;
const margin = (pace = 0): number => 2 + Math.min(7, Math.max(0, pace - 14) * 0.04);
/** Whoever is it runs this much faster, or nobody would ever be caught. */
export const ZEAL = 1.15;

/** On wheels or wings whoever is it reaches further, or two who pass at 700 km/h would never touch: 3 m on foot, 12 at the most. */
export const reach = (pace = 0): number => CIRCLE + Math.min(9, Math.max(0, pace - 14) * 0.05);
/** The most a motorbike or a car does for those who run, in metres a second: whoever is it has all 799 km/h, and gains on them. */
export const FLEET = 700 / 3.6;
/** Caught at speed, a rider keeps this much of it and rolls on; slower than `ROLLS`, or on foot, they stand and count. */
export const KEPT = 0.55,
  ROLLS = 20;

export interface Runner {
  x: number;
  y: number;
  z: number;
  /** The time they are in (−1 the past, 0 now, 1 the future). */
  era: number;
  /** Metres a second, over the ground. */
  pace?: number;
  /** The machine or beast they sit on, driving or behind; −1 or nothing on their own feet. */
  aboard?: number;
}
/** Whether these two share a saddle. Nobody catches there: who is it has to get down first, or let the other down. */
export const together = (a: Runner | null, b: Runner | null): boolean => !!a && !!b && a !== b && (a.aboard ?? -1) >= 0 && a.aboard === b.aboard;
export type Phase = 0 | 1 | 2 | 3;
export type TagTold =
  | { kind: 'asked' }
  | { kind: 'nobody' }
  | { kind: 'off' }
  | { kind: 'begun'; it: number }
  /** `by` is −1 when nobody caught them: whoever was it went home. */
  | { kind: 'caught'; it: number; by: number }
  /** A runner was right beside the circle, and got away. */
  | { kind: 'close'; who: number }
  | { kind: 'over'; it: number };

const PHASE = 1,
  IT = 2,
  ASKER = 3,
  MASK = 4,
  UNTIL = 5,
  HELD = 6,
  PLACE = 7,
  CLOSE = 8,
  WIND = 11,
  LONG = 14;
/** The one true line about a game that is worth reading after it. */
export type Highlight = { kind: 'free' | 'close' | 'run'; who: number; much: number };
const count = (mask: number): number => (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);

/**
 * Tag, for two or three. One is "it", with a small circle round them: whoever it reaches is caught, and is it from then on.
 * It is played over the whole world, with everything anyone has: wheels, wings, powers, the map, other times.
 * Whoever is it when the time is up has lost, and so has whoever is it and leaves the other alone after the go.
 * The host judges, so that every screen agrees; everyone else only says what they want, in a row of their own: how often they have challenged, the round they answered, yes or no, and the round they left.
 */
export class Tag {
  /** round, phase (0 nothing, 1 asked, 2 playing, 3 over), it, asker, who plays, until, it stands still until (once it is over: less
   * than 0 if somebody left, and minus that who did, as a mask; an older game takes it for a time long past), where on the open
   * road it starts (0: right here), and by slot how many close calls, and until when each has their second wind. */
  state = [0, 0, -1, -1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  /** By slot: how many challenges, the round answered, yes or no, the round left, and 1 if the last challenge was for the open road. */
  rows = [0, 1, 2].map(() => [0, 0, 0, 0]);
  /** The host's own count when a game is over, so that no screen can show another: round, then by slot catches, seconds as it,
   * km/h, and the longest escape in seconds. */
  tally: number[] = [];
  /** By slot: how many games each has lost since this world was opened. The host counts. */
  losses = [0, 0, 0];
  /** What each friend was last called: whoever has left is still named in the result. */
  names = ['', '', ''];
  told: TagTold[] = [];
  /** For the score, by slot: how many each has caught in this game (or the last one). */
  catches = [0, 0, 0];
  /** How fast each has been, in km/h, and the longest each has gone without being it (both for when the game is over). */
  tops = [0, 0, 0];
  runs = [0, 0, 0];
  private free = [0, 0, 0];
  private counted = -1;
  private spent = [0, 0, 0];
  private since = 0;
  private seen = [0, 0, 0];
  private was = [...this.state];
  /** Where everyone was when last judged (NaN: not known). */
  private last = [0, 1, 2].map(() => ({ x: NaN, y: 0, z: 0 }));
  /** 0 not clear of it yet since the last catch, 1 clear, 2 right beside the circle; and when the last close call was. */
  private beside = [0, 0, 0];
  private brushed = [0, 0, 0];
  /** When each last shared a saddle with whoever is it. */
  private shared = [-GRACE, -GRACE, -GRACE];
  private slipped = [-RESTED, -RESTED, -RESTED];
  /** How often each has begun as it: they take turns. */
  private began = [0, 0, 0];

  get phase(): Phase {
    return this.state[PHASE] as Phase;
  }
  get it(): number {
    return this.state[IT];
  }
  get asker(): number {
    return this.state[ASKER];
  }
  /** Who ended the game that is over by leaving it, as a mask; 0 if the time ran out. */
  get leavers(): number {
    return this.phase === 3 ? Math.max(0, -this.state[HELD]) : 0;
  }
  /** Who has lost the game that is over: whoever is it, but −1 if a runner left them with nobody to catch. */
  get loser(): number {
    return !this.leavers || this.leavers & (1 << this.it) ? this.it : -1;
  }
  /** Asked for, or played, on the open road. */
  get road(): boolean {
    return this.phase > 0 && this.state[PLACE] > 0;
  }
  /** Which of the `STARTS` it begins at. */
  get place(): number {
    return this.state[PLACE] - 1;
  }
  /** Seconds between the yes and the go. */
  get opens(): number {
    return this.road ? READY : START;
  }
  /** Before the go. */
  opening(now: number): boolean {
    return this.phase === 2 && this.left(now) > PLAY;
  }
  /** Seconds of second wind left. */
  wind(slot: number, now: number): number {
    return this.plays(slot) && this.it !== slot ? Math.max(0, this.state[WIND + slot] - now) : 0;
  }
  closes(slot: number): number {
    return this.state[CLOSE + slot] ?? 0;
  }
  /** What to say of the game that is over, if anything of it is worth saying. */
  get highlight(): Highlight | null {
    const who = [0, 1, 2].filter((i) => this.has(i));
    if (who.length < 2) return null;
    const top = (of: (i: number) => number) => who.reduce((a, b) => (of(b) > of(a) ? b : a)),
      dodger = top((i) => this.closes(i)),
      runner = top((i) => this.runs[i]);
    if (this.runs[runner] >= PLAY - 1) return { kind: 'free', who: runner, much: PLAY };
    if (this.closes(dodger) >= 3) return { kind: 'close', who: dodger, much: this.closes(dodger) };
    return this.runs[runner] >= 45 ? { kind: 'run', who: runner, much: this.runs[runner] } : null;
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

  /** This friend is here, by this name: a new one in the place of another has lost nothing yet. */
  meet(slot: number, name: string): void {
    if (this.names[slot] && this.names[slot] !== name) this.losses[slot] = 0;
    this.names[slot] = name;
  }

  // ── what I want ────────────────────────────────────────────────────────
  challenge(slot: number, road = false): void {
    const [n, ...rest] = this.rows[slot];
    this.rows[slot] = [n + 1, ...rest.slice(0, 3), ...(road ? [1] : [])];
  }
  answer(slot: number, yes: boolean): void {
    this.rows[slot] = [this.rows[slot][0], this.state[0], +yes, ...this.rows[slot].slice(3)];
  }
  quit(slot: number): void {
    this.rows[slot] = [...this.rows[slot].slice(0, 3), this.state[0], ...this.rows[slot].slice(4)];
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
      if (this.phase === 2) who.forEach((p, i) => p && (this.fast[i] = Math.max(this.fast[i], Math.min(MOST, p.pace ?? 0) * 3.6)));
      who.forEach((p, i) => {
        const l = this.last[i];
        (l.x = p ? p.x : NaN), (l.y = p?.y ?? 0), (l.z = p?.z ?? 0);
      });
    }
    this.tell();
    if (this.phase !== 3 || this.counted === this.state[0]) return;
    if (host) {
      if (this.loser >= 0) this.losses[this.loser]++;
      this.tops = this.fast.map(Math.round);
      this.tally = [this.state[0], ...this.catches, ...this.spent, ...this.tops, ...this.runs].map((n) => Math.round(n * 10) / 10);
    } else if (this.tally[0] !== this.state[0]) return;
    this.counted = this.state[0];
    [this.catches, this.spent, this.tops, this.runs] = [1, 4, 7, 10].map((k) => this.tally.slice(k, k + 3));
  }
  /** Whether the host's own count of the last game is in. */
  get settled(): boolean {
    return this.counted === this.state[0];
  }
  private ask(by: number, now: number, who: readonly (Runner | null)[]): void {
    const a = who[by];
    if (!a) return;
    // (everybody is taken to the open road, so there it does not matter where they are)
    const road = this.rows[by][4] === 1;
    let mask = 0;
    who.forEach((p, i) => p && (road || apart(p.x, p.z, a.x, a.z) <= NEAR) && (mask |= 1 << i));
    if (count(mask) < 2) return;
    const n = STARTS.length;
    if (road) this.at = (this.at + 1 + (Math.floor(now * 977) % (n - 1))) % n; // (never the same place twice running)
    this.state = [this.state[0] + 1, 1, this.it, by, mask, now + ANSWER, 0, road ? this.at + 1 : 0, 0, 0, 0, 0, 0, 0];
  }
  private at = 0;
  private fast = [0, 0, 0];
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
      // whoever asks is it first, unless one of the others has begun as it less often: all take their turn
      const turn = (i: number) => this.began[i] + (i === s[ASKER] ? 0 : 0.5),
        it = [0, 1, 2].filter((i) => yes & (1 << i)).reduce((a, b) => (turn(b) < turn(a) ? b : a)),
        go = now + this.opens;
      this.began[it]++;
      this.fast = [0, 0, 0];
      this.beside = [0, 0, 0];
      this.slipped = [-RESTED, -RESTED, -RESTED];
      this.state = [s[0], 2, it, s[ASKER], yes, go + PLAY, go, s[PLACE], 0, 0, 0, 0, 0, 0];
    } else if (this.phase === 2) {
      let mask = 0;
      for (let i = 0; i < 3; i++) if (this.has(i) && who[i] && this.rows[i][3] !== s[0]) mask |= 1 << i;
      if (count(mask) < 2) return this.opening(now) ? this.set(0) : this.end(now, s[MASK] & ~mask);
      if (mask !== s[MASK]) {
        this.state = [...s];
        this.state[MASK] = mask;
        // (it went home: the next of them is it)
        if (!(mask & (1 << this.it))) (this.state[IT] = [0, 1, 2].find((i) => mask & (1 << i))!), (this.state[HELD] = Math.max(s[HELD], now + GRACE)), (this.beside = [0, 0, 0]);
      }
      if (now >= this.state[UNTIL]) return this.end(now, 0);
      // (once one of them is down, the other has as long to get away as after a catch)
      for (let i = 0; i < 3; i++) if (i !== this.it && together(who[i], who[this.it])) (this.shared[i] = now), (this.beside[i] = 0);
      if (now < this.state[HELD]) return;
      const a = who[this.it]!;
      const circle = reach(a.pace);
      let best = -1,
        d0 = circle;
      for (let i = 0; i < 3; i++) {
        const p = who[i];
        if (i === this.it || !p || !this.has(i) || now - this.shared[i] < GRACE) continue;
        if (p.era !== a.era) {
          this.beside[i] = 0;
          continue;
        }
        const d = this.passed(i, p, a);
        if (d <= d0) (best = i), (d0 = d);
        else if (d > circle) this.slip(i, p, a, d - circle, now);
      }
      if (best < 0) return;
      this.beside = [0, 0, 0];
      this.state = [...this.state];
      this.state[IT] = best;
      this.state[HELD] = now + GRACE;
      this.state[WIND + best] = 0;
    } else if (this.phase === 3 && now >= s[UNTIL]) this.set(0);
  }
  /** Whether a runner who was right beside the circle has got clear of it: `off` is how far outside it they have been since the
   * last word. Whoever stepped out of this place by the map has not slipped away from anybody. */
  private slip(i: number, p: Runner, a: Runner, off: number, now: number): void {
    const edge = margin(a.pace),
      gone = apart(p.x, p.z, this.last[i].x, this.last[i].z) >= leap(p.pace) || apart(a.x, a.z, this.last[this.it].x, this.last[this.it].z) >= leap(a.pace);
    if (gone) this.beside[i] = 0;
    if (off <= edge) this.beside[i] &&= 2;
    if (off < edge * 2 + 2) this.brushed[i] = now;
    if (off < edge * 2 + 2) return;
    const was = this.beside[i];
    if (was === 2 && now - this.brushed[i] < CLEAR) return;
    this.beside[i] = 1;
    if (was !== 2 || now - this.slipped[i] < RESTED) return;
    this.slipped[i] = now;
    this.state = [...this.state];
    this.state[CLOSE + i]++;
    this.state[WIND + i] = now + SECOND_WIND;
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
    if (apart(p.x, p.z, l.x, l.z) < leap(p.pace) && apart(a.x, a.z, m.x, m.z) < leap(a.pace)) {
      (dx = gap(m.x, l.x) - x), (dy = l.y - m.y - y), (dz = gap(m.z, l.z) - z);
      k = Math.max(0, Math.min(1, -(x * dx + z * dz) / (dx * dx + dz * dz || 1)));
    }
    return Math.abs(y + dy * k) > REACH ? Infinity : Math.hypot(x + dx * k, z + dz * k);
  }
  private end(now: number, left: number): void {
    this.set(3);
    this.state[UNTIL] = now + SHOWN;
    this.state[HELD] = left ? -left : 0;
  }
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
    if (q === 2 && p === 2 && a[0] === b[0]) for (let i = 0; i < 3; i++) if (b[CLOSE + i] > a[CLOSE + i]) this.told.push({ kind: 'close', who: i });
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
      this.runs = [0, 0, 0];
      this.tops = [0, 0, 0];
      this.free = [0, 1, 2].map(() => b[HELD]);
      return;
    }
    if (a[PHASE] !== 2 || b[PHASE] < 2) return;
    if (a[IT] !== b[IT]) {
      // (never before the go: whoever was it may leave while they still wait for it)
      const at = Math.max(this.since, b[HELD] - GRACE);
      this.runs[b[IT]] = Math.max(this.runs[b[IT]], at - this.free[b[IT]]);
      this.free[a[IT]] = at;
      this.spent[a[IT]] += Math.max(0, at - this.since);
      this.since = at;
      if (by >= 0) this.catches[by]++;
    }
    if (b[PHASE] !== 3) return;
    const end = b[UNTIL] - SHOWN;
    this.spent[b[IT]] += Math.max(0, end - this.since);
    for (let i = 0; i < 3; i++) if (i !== b[IT]) this.runs[i] = Math.max(this.runs[i], end - this.free[i]);
  }

  // ── from friends ───────────────────────────────────────────────────────
  hear(v: unknown): void {
    if (!Array.isArray(v) || (v.length !== 7 && v.length !== LONG) || !v.every(Number.isFinite)) return;
    const s = v as number[],
      slot = (n: number) => [-1, 0, 1, 2].includes(n);
    if (![0, 1, 2, 3].includes(s[PHASE]) || !slot(s[IT]) || !slot(s[ASKER]) || !Number.isInteger(s[MASK]) || s[MASK] < 0 || s[MASK] > 7 || (s[PHASE] > 1 && s[IT] < 0)) return;
    if (s[HELD] < 0 && (!Number.isInteger(s[HELD]) || s[HELD] < -7)) return;
    if (s.slice(PLACE, WIND).some((n) => !Number.isInteger(n) || n < 0) || (s[PLACE] ?? 0) > STARTS.length) return;
    // (a friend with an older game says only the first seven)
    this.state = [...s, 0, 0, 0, 0, 0, 0, 0].slice(0, LONG);
  }
  hearTally(v: unknown): void {
    if (Array.isArray(v) && v.length === 13 && v.every((n) => Number.isFinite(n) && n >= 0)) this.tally = v as number[];
  }
  hearLosses(v: unknown): void {
    if (Array.isArray(v) && v.length === 3 && v.every((n) => Number.isInteger(n) && n >= 0)) this.losses = v as number[];
  }
  /** `mine`: my own row, as the others still know it from before I left (or from whoever had my place). I count on from there,
   * or they would take my next challenge for an old one. */
  hearRow(i: number, v: unknown, mine = false): void {
    if (Array.isArray(v) && (v.length === 4 || v.length === 5) && v.every((n) => Number.isInteger(n) && n >= 0)) this.rows[i] = mine ? [Math.max(this.rows[i][0], v[0]), ...this.rows[i].slice(1)] : (v as number[]);
  }
}
