import { DIMS, MIDDLE, type Place } from './Course';
import type { Run } from './Run';
import { LOOSE, tidyName } from './Share';

/** How many can race in one room, and how long everybody has to get ready. */
export const RACERS = 8,
  COUNT = 3000;
/** Whoever flies says so at every wall. After this long without a word they have frozen or gone, and nobody waits for them. */
export const SILENT = 20_000;
/** In the order people arrived: told apart from the walls, and from each other. */
export const RACER_HUES = [0xff9ad0, 0x8fdcff, 0xb6ff8a, 0xffb070, 0xc9a6ff, 0x7dffd8, 0xfff08a, 0xff8f8f] as const;

export interface Racer {
  id: string;
  name: string;
  hue: number;
  wins: number;
  /** The highest dimension they have seen: new worlds open slowly for everybody when they are new to one. */
  seen: number;
  /** Whether they were there when this race began, and still fly. */
  racing: boolean;
  alive: boolean;
  doors: number;
  score: number;
  dim: number;
  place: Place;
  /** When they were last heard of. */
  heard: number;
}
export type Hi = { name: string; wins: number; seen: number; race: number };
/** A race is called: which one, its walls, and how new the newest racer is. */
export type Go = { race: number; seed: number; known: number };
/** Where somebody is: race, walls, score, dimension, across, up, colour, and 1 while they fly. */
export type At = number[];
export interface Wire {
  hi(data: Hi, to?: string): void;
  go(data: Go): void;
  at(data: At): void;
}

const whole = (v: unknown, top: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= top;

/**
 * A room of racers, with nobody in charge: each tells the others about themselves alone, and each works out from that, in the same
 * way, who has won. Everything that comes in is checked, since anybody may send anything.
 */
export class Heat {
  readonly others = new Map<string, Racer>();
  readonly me: Racer;
  race = 0;
  go: Go | null = null;
  /** The race is decided: everybody has fallen, or the last one flying is ahead of all. */
  over = true;
  /** Somebody came, went, or changed. */
  onChange: () => void = () => {};
  onGo: (go: Go) => void = () => {};
  onFall: (r: Racer) => void = () => {};
  onOver: (winners: Racer[]) => void = () => {};
  private calledAt = -Infinity;
  private told = '';

  constructor(
    name: string,
    seen: number,
    private wire: Wire,
    private clock: () => number
  ) {
    this.me = this.racer('', name, seen);
  }
  private racer(id: string, name: string, seen: number): Racer {
    const taken = [...this.others.values()].map((r) => r.hue);
    return { id, name: tidyName(name), hue: id ? (RACER_HUES.find((h) => !taken.includes(h)) ?? RACER_HUES[0]) : 0xffc247, wins: 0, seen, racing: false, alive: false, doors: 0, score: 0, dim: 0, place: { ...MIDDLE }, heard: this.clock() };
  }
  get all(): Racer[] {
    return [this.me, ...this.others.values()];
  }
  get racers(): Racer[] {
    return this.all.filter((r) => r.racing);
  }

  private hi(to?: string): void {
    this.wire.hi({ name: this.me.name, wins: this.me.wins, seen: this.me.seen, race: this.race }, to);
  }
  rename(name: string): void {
    this.me.name = tidyName(name);
    this.hi();
  }
  /** Someone can be reached. */
  met(id: string): void {
    this.hi(id);
  }
  left(id: string): void {
    const r = this.others.get(id);
    if (!r) return;
    this.others.delete(id);
    this.onChange();
    this.settle();
  }

  hearHi(id: string, v: unknown): void {
    const d = v as Hi;
    if (!d || typeof d.name !== 'string' || !whole(d.wins, 9999) || !whole(d.seen, DIMS) || !whole(d.race, 1e6)) return;
    let r = this.others.get(id);
    if (!r) {
      if (this.others.size >= RACERS - 1) return;
      this.others.set(id, (r = this.racer(id, d.name, d.seen)));
    }
    r.name = tidyName(d.name);
    r.wins = d.wins;
    r.seen = d.seen;
    // (a race goes on there that began before I came: the next one is counted from it)
    if (d.race > this.race && this.over) this.race = d.race;
    this.onChange();
  }
  hearGo(id: string, v: unknown): void {
    const d = v as Go;
    if (!this.others.has(id) || !d || !whole(d.race, 1e6) || !whole(d.seed, 0xffffffff) || d.seed < 1 || !whole(d.known, DIMS)) return;
    // two people may call the same race in the same moment: everybody takes the one with the lower walls
    const same = d.race === this.race && !!this.go && d.seed < this.go.seed && this.clock() - this.calledAt < COUNT;
    if (d.race > this.race || same) this.begin(d);
  }
  hearAt(id: string, v: unknown): void {
    const r = this.others.get(id);
    if (!r || !Array.isArray(v) || v.length !== 8) return;
    const [race, doors, score, dim, x, y, c, alive] = v as unknown[];
    if (race !== this.race || !r.racing || !whole(doors, 1e5) || !whole(score, 1e8) || !whole(dim, DIMS - 1) || ![x, y, c].every((n) => whole(n, 2)) || !whole(alive, 1)) return;
    const fell = r.alive && !alive;
    r.heard = this.clock();
    if (!r.alive) return; // (nobody gets up again within a race)
    (r.doors = doors), (r.score = score), (r.dim = dim), (r.alive = !!alive);
    (r.place.x = x as number), (r.place.y = y as number), (r.place.c = c as number);
    if (fell) this.onFall(r);
    this.onChange();
    this.settle();
  }

  /** Call the next race. */
  call(seed = LOOSE + Math.floor(Math.random() * 1e9)): void {
    if (!this.over) return;
    const d: Go = { race: this.race + 1, seed, known: Math.min(...this.all.map((r) => r.seen)) };
    this.wire.go(d);
    this.begin(d);
  }
  private begin(d: Go): void {
    this.race = d.race;
    this.go = d;
    this.over = false;
    this.calledAt = this.clock();
    this.told = '';
    for (const r of this.all) (r.racing = r.alive = true), (r.doors = r.score = r.dim = 0), (r.place = { ...MIDDLE }), (r.heard = this.calledAt);
    this.onGo(d);
    this.onChange();
  }
  /** Tell the others where I am, when that has changed. */
  report(run: Run, alive = run.alive): void {
    const m = this.me;
    if (!m.racing || !m.alive) return;
    (m.doors = run.doors), (m.score = run.score), (m.dim = run.reached), (m.place = { ...run.place }), (m.alive = alive);
    const at: At = [this.race, m.doors, m.score, m.dim, m.place.x, m.place.y, m.place.c, +alive],
      said = at.join();
    if (said === this.told) return;
    this.told = said;
    this.wire.at(at);
    this.onChange();
    this.settle();
  }
  /** Now and then: see whether anybody has gone silent. */
  listen(): void {
    if (this.over) return;
    for (const r of this.others.values()) {
      if (!r.racing || !r.alive || this.clock() - r.heard < SILENT) continue;
      r.alive = false;
      this.onFall(r);
      this.onChange();
      this.settle();
    }
  }
  /** Furthest first; of two at the same wall, whoever has more points. */
  get order(): Racer[] {
    return this.racers.sort((a, b) => b.doors - a.doors || b.score - a.score || +b.alive - +a.alive);
  }
  private settle(): void {
    if (this.over) return;
    const o = this.order,
      flying = o.filter((r) => r.alive);
    // (the last one flying may go on for as long as they like, but nobody has to wait for that)
    if (flying.length > 1 || (flying.length === 1 && (o.length < 2 || flying[0] !== o[0] || o[0].doors === o[1].doors))) return;
    this.over = true;
    const winners = o.length > 1 ? o.filter((r) => r.doors === o[0].doors && r.score === o[0].score) : [];
    if (winners.includes(this.me)) this.me.wins++, this.hi();
    this.onOver(winners);
    this.onChange();
  }
}

/** A room's code, as it stands in a link after #race=. */
export const ROOM = /^#?race=([A-Z]{3,8}-\d{4})$/;
const WORDS = ['LOTUS', 'VEENA', 'GANGA', 'SURYA', 'MERU', 'AGNI', 'VAYU', 'PADMA', 'DEEPA', 'SOMA'];
export const newRoom = (roll = Math.random): string => `${WORDS[Math.floor(roll() * WORDS.length)]}-${Math.floor(1000 + roll() * 9000)}`;
