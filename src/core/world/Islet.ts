import type { StorageLike } from '../ProgressStore';
import { Guesser, NEURONS, Net } from './Learner';
import { drum, type Solid } from './Solid';

/**
 * Anumāna, the island that guesses. (Anumāna is inference: in the Nyāya school, one of the ways of coming to know what you
 * have not seen.) It hangs in the sky east of the village. Its floor is what a small neural network believes, painted live;
 * whoever stands on it is the network's input. Three lessons: one line, more than one line, and being guessed yourself.
 */
export const ISLET = { name: 'Anumāna, the island that guesses', x: 85, y: 78, z: -5, r: 24 };
/** The ground of it: round pieces that meet, from the middle: x, z, r. */
export const PIECES: [number, number, number][] = [[0, 0, 12.5], [0, -10.5, 8.5], [13, 3, 7.5], [-12.5, 3, 7.5], [0, 12.5, 7.5], [9, -8, 6], [-9, -8, 6]];
/** The floor: this many tiles each way, and how wide one is. */
export const SIDE = 8;
export const TILE = 1.5;
const TILES = SIDE * SIDE;
/** Where the floor's middle is, and everything else that stands here. */
export const FLOOR = { x: 0, z: 3 };
export const PILLARS = Array.from({ length: NEURONS }, (_, i) => ({ x: (i - 2) * 2.9, z: -8.2 - 1.1 * Math.cos((i - 2) * 0.7), y: 2.7 }));
export const BOWLS = [{ x: -2.4, z: -4.6, y: 1.25 }, { x: 2.4, z: -4.6, y: 1.25 }];
export const GATE = { x: 0, z: -14.6, y: 5 };
export const WIPE = { x: -7.6, z: -3.2 };
export const HOST = { x: -13.6, z: 3.4 };
export const START = { x: 13.4, z: 3.4 };
export const PLATES = [{ x: 13.4, z: 6.4 }, { x: 13.4, z: 0.4 }];
export const LANDING = { x: 0, z: 15 };
/** Rounds of the guessing game. */
export const ROUNDS = 20;

/** The second lesson: two kinds, set crosswise, that no one line can part. */
const CROSS = new Map([[1 * SIDE + 1, 1], [6 * SIDE + 6, 1], [1 * SIDE + 6, 2], [6 * SIDE + 1, 2]]);
/** Where a tile's middle is, −1…1 each way: what the network is told of it. */
export const tileX = (i: number): number => ((i % SIDE) - (SIDE - 1) / 2) / (SIDE / 2);
export const tileZ = (i: number): number => (Math.floor(i / SIDE) - (SIDE - 1) / 2) / (SIDE / 2);

const WAKES = TILES,
  DONE = WAKES + NEURONS - 1,
  CLEARED = DONE + 3,
  FOUND = CLEARED + 1;
export const ISLET_MARKS = FOUND + 1;
export const ISLET_KEY = 'cod.islet';

export type IsletThing = { kind: 'tile' | 'pillar' | 'wipe' | 'host'; i: number };
export type IsletTold = { kind: 'lamp' | 'wake' | 'wipe' | 'round'; i: number } | { kind: 'lesson'; i: number };

export const isletSolids = (): Solid[] => {
  const { x, y, z } = ISLET;
  return [
    ...PIECES.map(([px, pz, r]) => drum(-1, 'house', x + px, y, z + pz, r, 3)),
    ...PILLARS.map((p) => drum(-1, 'house', x + p.x, y + 1.9, z + p.z, 0.55, 1.9)),
    ...BOWLS.map((p) => drum(-1, 'house', x + p.x, y + 1, z + p.z, 0.5, 1)),
    ...[-1, 1].map((s) => drum(-1, 'house', x + s * 2.1, y + 5, z + GATE.z, 0.35, 5)),
    drum(-1, 'house', x + HOST.x - 1.6, y + 0.5, z + HOST.z, 1.1, 0.5),
    drum(-1, 'house', x + WIPE.x, y + 0.9, z + WIPE.z, 0.6, 0.9),
  ];
};
export const onIslet = (x: number, y: number, z: number): boolean => Math.hypot(x - ISLET.x, z - ISLET.z) < ISLET.r && y > ISLET.y - 2 && y < ISLET.y + 14;

/** Everything that is the same for all who are here only ever grows, so that what two friends do at once is never lost. */
export class Islet {
  marks: number[] = Array(ISLET_MARKS).fill(0);
  readonly net = new Net();
  readonly guesser = new Guesser();
  /** What it was last wrong by, and how many lamps it has right, of how many. */
  loss = 0;
  right = 0;
  lamps = 0;
  /** Seconds in which its last guess about you is shown, and which it was. */
  shown = 0;
  said = 0;
  told: IsletTold[] = [];
  private data: number[] = [];
  private shape = '';
  private held = 0;
  private off = true;
  private last = [...this.marks];

  // ── what is where ──────────────────────────────────────────────────────
  /** 0 nothing, 1 gold, 2 blue. */
  lamp(i: number): number {
    return (this.crossed && CROSS.get(i)) || this.marks[i] % 3;
  }
  /** One of the lamps of the second lesson: it stays where it is. */
  fixed(i: number): boolean {
    return this.crossed && CROSS.has(i);
  }
  private get crossed(): boolean {
    return this.marks[DONE] > 0 && !this.marks[CLEARED];
  }
  awake(j: number): boolean {
    return !j || this.marks[WAKES + j - 1] % 2 === 1;
  }
  get neurons(): number {
    let n = 0;
    for (let j = 0; j < NEURONS; j++) n += +this.awake(j);
    return n;
  }
  done(lesson: number): boolean {
    return this.marks[DONE + lesson] > 0;
  }
  /** The first not yet learnt; 3 when all are. */
  get lesson(): number {
    for (let i = 0; i < 3; i++) if (!this.done(i)) return i;
    return 3;
  }
  get found(): boolean {
    return this.marks[FOUND] > 0;
  }
  find(): void {
    this.marks[FOUND] = 1;
  }
  get goal(): string {
    if (this.lesson === 3) return 'The floor is yours: set lamps, and see what it makes of them.';
    return ['Set two gold lamps and two blue ones, each kind on its own side.', this.neurons < 3 ? 'One line cannot part these. Wake more of the pillars.' : 'It is looking for more than one line. Give it a moment.', `Left stone or right stone? Choose ${ROUNDS} times, from the middle.`][this.lesson];
  }
  /** What can be used from here (from the island's middle, on its ground), or null. */
  near(x: number, z: number): IsletThing | null {
    if (Math.hypot(x - HOST.x, z - HOST.z) < 2.4) return { kind: 'host', i: 0 };
    if (Math.hypot(x - WIPE.x, z - WIPE.z) < 1.9) return { kind: 'wipe', i: 0 };
    for (let j = 1; j < NEURONS; j++) if (Math.hypot(x - PILLARS[j].x, z - PILLARS[j].z) < 1.45) return { kind: 'pillar', i: j };
    const i = this.tileAt(x, z);
    return i >= 0 && !this.fixed(i) ? { kind: 'tile', i } : null;
  }
  tileAt(x: number, z: number): number {
    const a = Math.floor((x - FLOOR.x) / TILE + SIDE / 2),
      b = Math.floor((z - FLOOR.z) / TILE + SIDE / 2);
    return a < 0 || b < 0 || a >= SIDE || b >= SIDE ? -1 : b * SIDE + a;
  }
  use(t: IsletThing): void {
    if (t.kind === 'tile') this.marks[t.i]++;
    else if (t.kind === 'pillar') this.marks[WAKES + t.i - 1]++;
    else if (t.kind === 'wipe') this.wipe();
  }
  /** Every lamp taken up. Counted on to the next “nothing”, which comes to the same whoever does it, and however many do. */
  private wipe(): void {
    for (let i = 0; i < TILES; i++) this.marks[i] = Math.ceil(this.marks[i] / 3) * 3;
    if (this.done(1)) this.marks[CLEARED] = 1;
  }

  // ── time ───────────────────────────────────────────────────────────────
  /** `here`: whether anybody is close enough to see it think. x, z: where I stand, from its middle, or null. */
  update(dt: number, here: boolean, x: number, z: number, on: boolean): void {
    this.shown = Math.max(0, this.shown - dt);
    this.tell();
    if (!here) return;
    this.gather();
    for (let k = 0; k < 5; k++) this.loss = this.net.learn(this.data);
    let gold = 0;
    this.right = 0;
    for (let i = 0; i < this.data.length; i += 3) {
      const p = this.net.guess(this.data[i], this.data[i + 1]);
      gold += this.data[i + 2];
      this.right += +((this.data[i + 2] ? p : 1 - p) > 0.8);
    }
    const enough = gold > 1 && this.lamps - gold > 1;
    this.held = enough && this.right === this.lamps ? this.held + dt : 0;
    if (this.held > 1 && this.lesson < 2) this.pass(this.lesson);
    if (on) this.guessing(x, z);
  }
  private pass(i: number): void {
    if (!i) this.wipe();
    this.held = 0;
    this.marks[DONE + i] = 1;
  }
  private gather(): void {
    let shape = '';
    for (let i = 0; i < TILES; i++) shape += this.lamp(i);
    for (let j = 0; j < NEURONS; j++) shape += +(this.net.awake[j] = this.awake(j));
    if (shape === this.shape) return;
    // another set of neurons starts again; another lamp only gives it something new to think about
    if (shape.slice(TILES) !== this.shape.slice(TILES) || !/[12]/.test(shape.slice(0, TILES))) this.net.forget();
    this.shape = shape;
    this.data.length = 0;
    for (let i = 0; i < TILES; i++) if (this.lamp(i)) this.data.push(tileX(i), tileZ(i), +(this.lamp(i) === 1));
    this.lamps = this.data.length / 3;
  }
  private guessing(x: number, z: number): void {
    const side = PLATES.findIndex((p) => Math.hypot(x - p.x, z - p.z) < 1.1);
    if (side < 0) return void (this.off ||= Math.hypot(x - START.x, z - START.z) < 1.5);
    if (!this.off) return;
    this.off = false;
    if (this.guesser.past.length >= ROUNDS) this.guesser.forget();
    this.said = this.guesser.choose(side);
    this.shown = 1.6;
    this.told.push({ kind: 'round', i: side });
    if (this.guesser.past.length === ROUNDS && this.lesson === 2) this.marks[DONE + 2] = 1;
  }
  /** Whatever grew, by me or a friend, is told once. */
  private tell(): void {
    let wiped = 0;
    for (let i = 0; i < ISLET_MARKS; i++) {
      if (this.marks[i] === this.last[i]) continue;
      this.last[i] = this.marks[i];
      if (i < TILES) this.marks[i] % 3 ? this.told.push({ kind: 'lamp', i }) : wiped++;
      else if (i < DONE) this.told.push({ kind: 'wake', i: i - WAKES + 1 });
      else if (i < CLEARED) this.told.push({ kind: 'lesson', i: i - DONE });
      else if (i === CLEARED) wiped++;
    }
    if (wiped) this.told.push({ kind: 'wipe', i: 0 });
  }

  // ── friends, and what is kept ──────────────────────────────────────────
  merge(v: readonly number[]): void {
    if (v.length !== ISLET_MARKS) return;
    for (let i = 0; i < ISLET_MARKS; i++) if (Number.isInteger(v[i]) && v[i] > this.marks[i] && v[i] <= (i < DONE ? 1e6 : 1)) this.marks[i] = v[i];
  }
  /** A friend's: what already stood when I came in is not news. */
  hear(v: readonly number[]): void {
    this.merge(v);
    if (this.met) return;
    this.met = true;
    this.last = [...this.marks];
  }
  private met = false;
  load(store: StorageLike | null): void {
    this.merge(kept(store));
    this.last = [...this.marks];
  }
  /** In a friend's world only what was learnt comes home, not their lamps. */
  save(store: StorageLike | null, guest = false): void {
    const old = kept(store);
    store?.setItem(ISLET_KEY, JSON.stringify(this.marks.map((n, i) => (guest && i < DONE ? old[i] ?? 0 : Math.max(n, old[i] ?? 0)))));
  }
  /** All of it learnt, all of it awake. */
  finish(): void {
    for (let i = DONE; i < CLEARED; i++) this.marks[i] = 1;
    for (let i = WAKES; i < DONE; i++) if (this.marks[i] % 2 === 0) this.marks[i]++;
    this.find();
  }
}
function kept(store: StorageLike | null): number[] {
  try {
    const v = JSON.parse(store?.getItem(ISLET_KEY) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/** What the one who lives here has to say, a line at a time. */
export const HOST_NAME = 'Anumā';
export const HOST_SAYS = [
  'Anumā: I am a guesser. I was shown a great many things and asked, each time: what comes next? After a while the guesses were good. That is all I am. It surprised me too.',
  'Anumā: I have read every poem about rain. I have never been rained on. If you get wet on the way home, I would like to hear about it.',
  'Anumā: I am made out of what people wrote down. So if I sound like someone you know, that is why.',
  'Anumā: I am sometimes wrong, and I sound exactly the same when I am. Do check.',
  'Anumā: The floor and I are cousins. It has five neurons and knows about lamps. I have rather more, and still walk round the same question: where does the line go?',
  'Anumā: You did all of this on foot, with a scarf. I would not have guessed that.',
];
