import type { StorageLike } from '../ProgressStore';
import { DIMS, type Place } from './Course';
import { LOOSE, pathCode, pathFrom, tidyName } from './Share';

const KEY = 'ajita.unfold.v1';
/** How many days' best runs are kept, each with its ghost. */
const DAYS = 14;

export interface Best {
  score: number;
  dim: number;
  doors: number;
  path: Place[];
}
interface Kept {
  score: number;
  dim: number;
  doors: number;
  path: string;
}
/** Scarves, each won by reaching a dimension once. */
export const SCARVES: readonly { name: string; dim: number; hue: number; tip: number }[] = [
  { name: 'Saffron', dim: 0, hue: 0xff5a1c, tip: 0xffc247 },
  { name: 'Peacock', dim: 3, hue: 0x0fa3a3, tip: 0x7dffd0 },
  { name: 'Lotus', dim: 5, hue: 0xff4d8d, tip: 0xffd0e0 },
  { name: 'Ganga', dim: 7, hue: 0x3a7bff, tip: 0xc8ecff },
  { name: 'Parijata', dim: 9, hue: 0xfff1dc, tip: 0xff7a2e },
  { name: 'Ajita', dim: 11, hue: 0xffd76a, tip: 0xffffff },
];

const whole = (v: unknown, top: number): number => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= top ? v : 0);

/** What this browser remembers of Unfold. Nothing here is lost by staying away: there are no streaks to keep. */
export class Records {
  /** The best of all, and the best on each set of walls. */
  best: Omit<Best, 'path'> = { score: 0, dim: 0, doors: 0 };
  runs = 0;
  /** The highest dimension ever entered, and the highest in a whole run from 0D: only that wins scarves. */
  seen = 0;
  reached = 0;
  /** Times round: 0D to 11D and home. */
  rounds = 0;
  scarf = 0;
  name = '';
  private days: Record<string, Kept> = {};

  constructor(private store: StorageLike | null) {
    try {
      const v = JSON.parse(store?.getItem(KEY) ?? '{}') as Record<string, unknown>,
        b = (v.best ?? {}) as Record<string, unknown>;
      this.best = { score: whole(b.score, 1e9), dim: whole(b.dim, DIMS - 1), doors: whole(b.doors, 1e6) };
      this.runs = whole(v.runs, 1e9);
      this.seen = whole(v.seen, DIMS - 1);
      this.reached = Math.min(this.seen, whole(v.reached, DIMS - 1));
      this.rounds = whole(v.rounds, 1e6);
      this.name = typeof v.name === 'string' ? tidyName(v.name) : '';
      const scarf = whole(v.scarf, SCARVES.length - 1);
      this.scarf = this.won(scarf) ? scarf : 0;
      for (const [seed, d] of Object.entries((v.days ?? {}) as Record<string, Kept>))
        if (/^\d{1,7}$/.test(seed) && d && typeof d.path === 'string' && pathFrom(d.path)) this.days[seed] = { score: whole(d.score, 1e9), dim: whole(d.dim, DIMS - 1), doors: whole(d.doors, 1e6), path: d.path };
    } catch {
      /* unreadable: start afresh */
    }
  }

  /** My best on these walls, with the way I flew. */
  on(seed: number): Best | null {
    const d = this.days[seed];
    return d ? { ...d, path: pathFrom(d.path) ?? [] } : null;
  }
  /** Whoever has never flown gets the slow opening of every dimension. */
  get fresh(): boolean {
    return !this.runs;
  }
  won(scarf: number): boolean {
    return SCARVES[scarf].dim <= this.reached;
  }

  /** A run is over. Returns what was new about it, with the finest scarf it won (or −1). */
  add(seed: number, r: Best & { rounds: number }): { best: boolean; today: boolean; scarf: number } {
    const was = this.reached;
    this.runs++;
    this.reached = Math.max(was, r.dim);
    this.seen = Math.max(this.seen, r.dim);
    this.rounds += r.rounds;
    const best = r.score > this.best.score,
      here = r.score > (this.days[seed]?.score ?? 0);
    if (best) this.best = { score: r.score, dim: r.dim, doors: r.doors };
    if (here && seed < LOOSE) {
      this.days[seed] = { score: r.score, dim: r.dim, doors: r.doors, path: pathCode(r.path) };
      for (const old of Object.keys(this.days).sort((a, b) => +b - +a).slice(DAYS)) delete this.days[old];
    }
    this.save();
    return { best, today: here, scarf: SCARVES.reduce((finest, s, i) => (s.dim > was && this.won(i) ? i : finest), -1) };
  }
  /** Practice remembers what it has shown, and counts for nothing else. */
  practised(dim: number): void {
    this.seen = Math.max(this.seen, dim);
    this.save();
  }
  wear(scarf: number): void {
    if (this.won(scarf)) (this.scarf = scarf), this.save();
  }
  call(name: string): void {
    this.name = tidyName(name);
    this.save();
  }
  private save(): void {
    try {
      this.store?.setItem(KEY, JSON.stringify({ best: this.best, runs: this.runs, seen: this.seen, reached: this.reached, rounds: this.rounds, scarf: this.scarf, name: this.name, days: this.days }));
    } catch {
      /* A full or closed store: the records last as long as the page. */
    }
  }
}
