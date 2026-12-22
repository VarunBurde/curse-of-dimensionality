import { WEAPONS, type Weapon } from '../roads/Duel';
import { randomStream } from '../roads/Crossing';
import { meet, raise, steady, steel, sway, type Blade, type Poise } from '../roads/Blade';
import { MOVE, fade, flair, rankOf, sharpen, show, sting, timing, type Flair } from '../roads/Style';
import { FOCUS_TIME, PERFECT, ROLL_TIME } from '../roads/Temple';
import { KISSING, cross, gravityPower, loopsCanHold } from './Laws';
import { ROOMS, actOf, offAxes, pieces, roomPlan, worldFor, type Puzzle, type World } from './Worlds';

/** The floor radius, how far the large off-floor axes reach, and the circumference of a curled axis. */
/** The floor grows act by act: the world opens up as you go deeper. */
export const FLOORS = [9, 12, 15];
export const REACH = 5;
export const CURL = 2.4;
export { ROOMS };
export const WAVES = 2;
export const MAX_HP = 10;
export const BREATH = 100;
export const LATCH = 12;
export const SPELL_TIME = 10;
const BODY = 0.7;
const ENEMY_R = [0.8, 0.7, 0.75, 1.6];

/** The seven duel weapons, plus a beam that exists only where a cross product does. */
export const BEAM = WEAPONS.length;
export const ARMS: Weapon[] = [
  ...WEAPONS,
  { name: 'Saptarṣi beam · cross product', reach: 10, arc: -1, damage: 3, swing: 0.7, knock: 0.6, shot: 0, uses: 12, colour: 0x9ff6ff },
];
/** Spell groups by the road siddhi chosen (same as the duel's quick-cast groups). */
export const SPELL_GROUP: Record<number, 'blast' | 'heal' | 'guard' | 'control'> = {
  0: 'blast', 2: 'blast', 3: 'blast', 7: 'blast', 11: 'blast',
  5: 'heal', 10: 'heal',
  4: 'guard', 6: 'guard', 8: 'guard',
  1: 'control', 9: 'control',
};

export interface ExpOrders {
  x: number;
  z: number;
  /** −1, 0 or 1 along the chosen off-floor axis. */
  shift: number;
  /** Index into offAxes(world). */
  axis: number;
  attack: boolean;
  dodge: boolean;
  cast: boolean;
  spell: number;
  guard: boolean;
  /** Strike is physically held (its rhythm sharpens a cut). */
  hold: boolean;
}
export const idleExp = (): ExpOrders => ({ x: 0, z: 0, shift: 0, axis: 0, attack: false, dodge: false, cast: false, spell: 3, guard: false, hold: false });

export interface Hero extends Blade, Flair {
  p: number[];
  face: number;
  hp: number;
  breath: number;
  ward: number;
  flash: number;
  roll: number;
  swing: number;
  combo: number;
  /** Seconds left to land the riposte a perfect dodge earned. */
  focus: number;
  cooldown: number;
  spell: number;
  weapon: number;
  uses: number;
  down: number;
  revive: number;
  axis: number;
  /** Distance walked round the chosen curled axis without turning back (winding), or the angle
   * swept round a stake. */
  wind: number;
  /** Last bearing from the room's stake, for the loop puzzle. */
  orbit: number;
}
export interface Foe extends Poise {
  p: number[];
  aim: number[];
  kind: number; // brute, archer, skimmer, guardian
  hp: number;
  max: number;
  wait: number;
  hit: number;
  bound: number;
  phase: number;
}
/** Posture each kind can lose before it breaks: brute, archer, skimmer, champion or guardian. */
export const FOE_POISE = [55, 40, 50, 150];
export interface Bolt {
  p: number[];
  v: number[];
  life: number;
  friendly: number;
  dmg: number;
}
export interface Item {
  p: number[];
  kind: number; // fruit, herb, weapon, relic
  w: number;
}
/** A puzzle piece: 0 anchor lamp, 1 visitor from one dimension up, 2 hidden seal, 3 sigil, 4 winding,
 * 5 bead (d: its socket), 6 stake, 7 ring to hold (d[0]: progress), 8 shard (d: its drift),
 * 9 arrow to turn (d: its direction), 10 lantern (d: where it goes home). */
export const BEAD = 5, STAKE = 6, RING = 7, SHARD = 8, ARROW = 9, LANTERN = 10;
export const HOLD_TIME = 12;
export const RING_R = 2;
export interface Mark {
  p: number[];
  d: number[];
  kind: number;
  lit: number;
  phase: number;
}
export const VISITOR_R = 1.6;
export const SEAL_R = 1.6;
export interface Well {
  p: number[];
  mass: number;
}

/** One expedition, simulated by the room host in true n-dimensional space.
 * Distances, slices, gravity and every hit use all n coordinates. */
export class Expedition {
  readonly world: World;
  readonly n: number;
  readonly axes: number[];
  heroes: (Hero | null)[] = [null, null, null];
  foes: Foe[] = [];
  bolts: Bolt[] = [];
  items: Item[] = [];
  marks: Mark[] = [];
  wells: Well[] = [];
  wave = 0;
  rally = 0;
  slow = 0;
  time = 0;
  kills = 0;
  relics = 0;
  pickups = 0;
  /** Counts snares that slipped because no loop can hold in this dimension. */
  slipped = 0;
  /** Counts near misses at a puzzle (a visitor struck while thin, a beam that found one sigil). */
  thin = 0;
  won = false;
  lost = false;
  /** Recent happenings for effects and sound, five numbers each: seq, type, x, z, value.
   * Types: 0 foe hit, 1 foe falls, 2 hero hurt, 3 pickup, 4 puzzle answers, 5 siddhi cast, 6 guardian shifts,
   * 7 a champion or guardian enters a new phase (value: the phase)., 8 perfect dodge (slot),
   * 9 deflect (slot), 10 block (slot), 11 guard broken (slot), 12 a perilous attack begins, 13 posture broken,
   * 14 deathblow, 16 a heart won back (slot), 17 a sharpened cut (slot). */
  events: number[] = [];
  seq = 0;
  private rand: () => number;
  private choke = [0, 0, 0];

  constructor(
    readonly dim: number,
    public room = 0,
    seed = 1,
    /** Hearts and breath, raised by sādhana in a solo game (co-op always plays the base values). */
    readonly maxHp = MAX_HP,
    readonly maxBreath = BREATH
  ) {
    this.world = worldFor(dim);
    this.n = this.world.space;
    this.axes = offAxes(this.world);
    this.rand = randomStream(seed * 7919 + dim * 101 + room * 13);
    this.relics = room;
    this.heroes[0] = this.hero(0);
    this.enter();
  }

  private emit(type: number, p: readonly number[], value = 0): void {
    this.events.push(++this.seq, type, p[0], this.n > 1 ? p[1] : 0, value);
    if (this.events.length > 120) this.events.splice(0, 5);
  }

  // ── geometry ────────────────────────────────────────────────────────────
  private curled(i: number): boolean {
    return this.world.curled.includes(i);
  }
  /** b − a along one axis; across a curled axis, the short way round. */
  delta(a: readonly number[], b: readonly number[], i: number): number {
    let d = b[i] - a[i];
    if (this.curled(i)) d -= CURL * Math.round(d / CURL);
    return d;
  }
  /** Distance off the floor: how far apart two things are in every hidden direction. */
  gap(a: readonly number[], b: readonly number[]): number {
    let s = 0;
    for (const i of this.axes) s += this.delta(a, b, i) ** 2;
    return Math.sqrt(s);
  }
  dist(a: readonly number[], b: readonly number[]): number {
    let s = 0;
    for (let i = 0; i < this.n; i++) s += this.delta(a, b, i) ** 2;
    return Math.sqrt(s);
  }
  /** The radius of the slice a ball of radius r shows on your floor: √(r² − gap²), or 0. */
  slice(r: number, from: readonly number[], to: readonly number[]): number {
    const g = this.gap(from, to);
    return g < r ? Math.sqrt(r * r - g * g) : 0;
  }
  private keep(p: number[]): void {
    const FLOOR = this.floor;
    if (this.n === 1) p[0] = Math.max(-FLOOR, Math.min(FLOOR, p[0]));
    else {
      const r = Math.hypot(p[0], p[1]);
      if (r > FLOOR) {
        p[0] *= FLOOR / r;
        p[1] *= FLOOR / r;
      }
    }
    for (const i of this.axes) {
      if (this.curled(i)) p[i] -= CURL * Math.round(p[i] / CURL);
      else p[i] = Math.max(-REACH, Math.min(REACH, p[i]));
    }
  }
  private move(p: number[], to: readonly number[], amount: number): void {
    const d = this.dist(p, to) || 1;
    for (let i = 0; i < this.n; i++) p[i] += (this.delta(p, to, i) * amount) / d;
    this.keep(p);
  }
  /** On a line nothing passes anything: stop a body at whoever is in its way. */
  private line(p: number[], from: number, self: object): void {
    if (this.n !== 1) return;
    const others: number[][] = [];
    for (const h of this.heroes) if (h && h.p !== p) others.push(h.p);
    for (const f of this.foes) if (f !== self && f.p !== p) others.push(f.p);
    for (const m of this.marks) if ((m.kind === BEAD || m.kind === LANTERN) && !m.lit && m.p !== p) others.push(m.p);
    for (const o of others) {
      if (from <= o[0] && p[0] > o[0] - 1.2) p[0] = Math.max(from, o[0] - 1.2);
      if (from >= o[0] && p[0] < o[0] + 1.2) p[0] = Math.min(from, o[0] + 1.2);
    }
  }
  private zero = (): number[] => new Array(this.n).fill(0);
  /** A uniformly random point of the n-dimensional arena (so in high dimensions, almost always far out). */
  private anywhere(floor = this.floor - 1): number[] {
    const p = this.zero();
    const r = floor * Math.sqrt(this.rand()),
      a = this.rand() * Math.PI * 2;
    p[0] = this.n === 1 ? floor * (2 * this.rand() - 1) : r * Math.sin(a);
    if (this.n > 1) p[1] = r * Math.cos(a);
    const big = this.axes.filter((i) => !this.curled(i));
    if (big.length) {
      const g = big.map(() => this.normal());
      const len = Math.hypot(...g) || 1;
      const rad = REACH * 0.9 * this.rand() ** (1 / big.length);
      big.forEach((i, k) => (p[i] = (g[k] / len) * rad));
    }
    for (const i of this.world.curled) p[i] = (this.rand() - 0.5) * CURL;
    return p;
  }
  private normal(): number {
    return Math.sqrt(-2 * Math.log(1 - this.rand())) * Math.cos(2 * Math.PI * this.rand());
  }

  // ── rooms and waves ────────────────────────────────────────────────────
  private hero(slot: number): Hero {
    const p = this.zero();
    p[0] = this.n === 1 ? -7 + slot * 1.4 : (slot - 1) * 1.6;
    if (this.n > 1) p[1] = 4;
    return {
      p, face: Math.PI, hp: this.maxHp, breath: this.maxBreath, ward: 0, flash: 0, roll: 0, swing: 0, combo: 0, focus: 0,
      cooldown: 0, spell: 3, weapon: 0, uses: 0, down: 0, revive: 0, axis: 0, wind: 0, orbit: 0, ...steel(), ...flair(),
    };
  }
  get boss(): boolean {
    return this.room === ROOMS - 1;
  }
  /** The doubt-champion's room at the end of each act. */
  get champion(): boolean {
    return roomPlan(this.world, this.room).kind === 'champion';
  }
  get act(): number {
    return actOf(this.room);
  }
  get floor(): number {
    return FLOORS[this.act];
  }

  private enter(): void {
    this.wave = 0;
    this.stage = 0;
    // Every room is entered from its south door, the party in order.
    this.heroes.forEach((h, i) => {
      if (h) (h.p = this.hero(i).p), (h.wind = 0);
    });
    this.foes = [];
    this.bolts = [];
    this.items = [];
    this.marks = [];
    this.wells = [];
    const plan = roomPlan(this.world, this.room);
    if (plan.puzzle) this.puzzle(plan.puzzle, pieces(this.world, this.room));
    const wells = this.boss ? 1 : this.act + (this.champion ? 1 : 0);
    for (let i = 0; i < wells && this.n > 1; i++) {
      const p = this.anywhere(6);
      for (const a of this.axes) p[a] *= 0.3;
      this.wells.push({ p, mass: 7 });
    }
    // A weapon in every room; the cross-product beam appears where one exists.
    const w = this.marks.some((m) => m.kind === 3) ? BEAM : 1 + Math.floor(this.rand() * (WEAPONS.length - 1));
    this.items.push({ p: this.anywhere(6), kind: 2, w });
    this.spawn();
  }

  /** Lay out this room's puzzle. */
  private puzzle(kind: Puzzle, count: number): void {
    const mark = (p: number[], k: number, d = this.zero(), phase = this.rand() * 6.3) => this.marks.push({ p, d, kind: k, lit: 0, phase });
    const tier2 = roomPlan(this.world, this.room).tier > 1;
    const big = this.axes.filter((i) => !this.curled(i));
    if (kind === 'anchors') {
      // Two lamps far apart along a hidden axis: on the two branes in 11D, on the floor in 1D and 2D.
      const axis = this.world.brane >= 0 ? this.world.brane : big.length ? big[0] : -1;
      for (const side of [-1, 1]) {
        const p = this.zero();
        p[0] = this.n === 1 ? side * 8 : side * 5;
        if (this.n > 1) p[1] = -3;
        if (axis >= 0) p[axis] = side * (axis === this.world.brane ? REACH : 3.5);
        mark(p, 0);
      }
      if (count > 2) {
        // A third lamp between them, out along a second hidden axis where there is one.
        const p = this.zero();
        if (this.n > 1) p[1] = 5;
        const other = big.find((i) => i !== axis);
        if (other !== undefined) p[other] = 3.5;
        mark(p, 0);
      }
    } else if (kind === 'visitor') {
      for (let i = 0; i < count; i++) {
        const p = this.zero();
        p[0] = this.n === 1 ? -6 + (12 * (i + 0.5)) / count : 5.5 * Math.sin(i * 2.1 + 0.5);
        if (this.n > 1) p[1] = 5.5 * Math.cos(i * 2.1 + 0.5) - 1;
        mark(p, 1);
      }
    } else if (kind === 'seal') {
      for (let i = 0; i < count; i++) mark(this.anywhere(6), 2);
    } else if (kind === 'beam') {
      // Two sigils on the line aim × axis through a centre: one beam from the right spot hits both.
      const face = (Math.PI / 4) * Math.floor(this.rand() * 8);
      const axis = big[Math.floor(this.rand() * big.length)];
      const aim = this.zero(),
        up = this.zero();
      aim[0] = Math.sin(face);
      aim[1] = Math.cos(face);
      up[axis] = 1;
      const c = cross(aim, up);
      for (const side of [-1, 1]) {
        const p = this.zero();
        p[1] = -1;
        for (let i = 0; i < this.n; i++) p[i] += side * 3.5 * c[i];
        mark(p, 3);
      }
    } else if (kind === 'push') {
      // A bead rolls in a groove at its own hidden level: reach that level, then shove it home.
      const bead = this.zero(),
        socket = this.zero();
      if (this.n === 1) (bead[0] = -3), (socket[0] = tier2 ? 8 : 6);
      else {
        const side = this.rand() < 0.5 ? -1 : 1;
        bead[0] = side * 2;
        bead[1] = 1;
        socket[0] = -side * (tier2 ? 6 : 4);
        socket[1] = -5;
      }
      for (const i of big) bead[i] = socket[i] = (this.rand() * 2 - 1) * 2.5;
      mark(bead, BEAD, socket, 0);
    } else if (kind === 'loop') {
      // A stake that runs through every hidden direction: a loop on the floor links it.
      // In 2D it is a wandering wisp a loop can snare (Jordan); in 3D a stake through the hidden axis.
      const p = this.zero();
      p[1] = -2;
      mark(p, STAKE, this.zero(), count);
    } else if (kind === 'hold') {
      const p = this.anywhere(5);
      mark(p, RING, this.zero(), tier2 ? 1 : 0); // phase 1: it drifts through the hidden axes too
    } else if (kind === 'shards') {
      for (let i = 0; i < count; i++) {
        const d = Array.from({ length: this.n }, () => this.normal());
        const len = Math.hypot(...d) || 1;
        mark(this.anywhere(), SHARD, d.map((v) => (v / len) * (tier2 ? 1.1 : 0.7)));
      }
    } else if (kind === 'turn') {
      // An arrow pointing partly into hidden directions. Each turn is a rotation in one plane.
      for (let i = 0; i < count; i++) {
        const p = this.zero();
        p[0] = count > 1 ? (i ? 4 : -4) : 0;
        p[1] = -2;
        const d = this.zero();
        const used = [...this.axes].sort(() => this.rand() - 0.5).slice(0, Math.min(this.axes.length, 1 + count + (tier2 ? 1 : 0)));
        d[0] = this.rand() * 0.4 - 0.2;
        for (const a of used) d[a] = (this.rand() < 0.5 ? -1 : 1) * (0.5 + this.rand());
        const len = Math.hypot(...d);
        mark(p, ARROW, d.map((v) => v / len));
      }
    } else if (kind === 'escort') {
      const p = this.zero(),
        home = this.zero();
      if (this.n === 1) (p[0] = -2), (home[0] = this.floor - 1.5);
      else {
        p[1] = 3;
        home[1] = -this.floor + 2.5;
        home[0] = (this.rand() * 2 - 1) * 3;
      }
      for (const i of big.slice(0, 2)) home[i] = (this.rand() * 2 - 1) * 3;
      mark(p, LANTERN, home, 0);
    } else mark(this.zero(), 4, this.zero(), count); // phase: loops to wind
  }

  /** How far an arrow lies in your world: its component along the floor's X. */
  static readonly ARROW_DONE = 0.985;

  /** The puzzle's progress from 0 to 1, for the meter and for companions to remark on. */
  progress(): number {
    if (!this.marks.length) return 0;
    if (this.solved) return 1;
    let sum = 0;
    for (const m of this.marks) {
      if (m.lit) sum += 1;
      else if (m.kind === RING) sum += m.d[0];
      else if (m.kind === STAKE) sum += Math.min(1, Math.max(0, ...this.heroes.map((h) => (h ? Math.abs(h.wind) : 0))) / (Math.PI * 2 * m.phase));
      else if (m.kind === ARROW) sum += Math.max(0, m.d[0]);
      else if (m.kind === LANTERN) sum += Math.max(0, 1 - this.dist(m.p, m.d) / 16);
      else if (m.kind === BEAD) sum += Math.max(0, 1 - Math.hypot(this.delta(m.p, m.d, 0), this.n > 1 ? this.delta(m.p, m.d, 1) : 0) / 12);
      else if (m.kind === 4) sum += Math.min(1, Math.max(0, ...this.heroes.map((h) => (h ? Math.abs(h.wind) : 0))) / (CURL * m.phase));
    }
    return sum / this.marks.length;
  }

  /** The arrow a hero stands on, if any: there Q / E turn the arrow instead of moving you. */
  arrowUnder(h: Hero): Mark | null {
    for (const m of this.marks)
      if (m.kind === ARROW && !m.lit && Math.hypot(this.delta(h.p, m.p, 0), this.n > 1 ? this.delta(h.p, m.p, 1) : 0) < 1.5) return m;
    return null;
  }

  /** Each tick: the new puzzles that move or fill. */
  private work(dt: number): void {
    const live = this.heroes.filter((h): h is Hero => !!h && !h.down);
    for (const m of this.marks) {
      if (m.lit) continue;
      if (m.kind === BEAD) {
        if (Math.hypot(this.delta(m.p, m.d, 0), this.n > 1 ? this.delta(m.p, m.d, 1) : 0) < 0.8) {
          m.lit = 1;
          this.emit(4, m.p, 1);
        }
      } else if (m.kind === STAKE) {
        if (this.n === 2) {
          m.p[0] = 3.5 * Math.sin(this.time * 0.21);
          m.p[1] = 3 * Math.sin(this.time * 0.13) - 1;
        }
        for (const h of live) {
          const dx = this.delta(m.p, h.p, 0),
            dz = this.delta(m.p, h.p, 1),
            a = Math.atan2(dx, dz);
          let turn = a - h.orbit;
          turn -= Math.PI * 2 * Math.round(turn / (Math.PI * 2));
          if (Math.hypot(dx, dz) > 0.8 && Math.abs(turn) < 1) h.wind += turn;
          h.orbit = a;
          if (Math.abs(h.wind) >= Math.PI * 2 * m.phase) m.lit = 1;
        }
      } else if (m.kind === RING) {
        // The ring wanders the floor; the harder ring also drifts along a hidden axis.
        m.p[0] = (this.n === 1 ? 5 : 4) * Math.sin(this.time * 0.17);
        if (this.n > 1) m.p[1] = 3 * Math.cos(this.time * 0.13) - 1;
        const a = this.axes.find((i) => !this.curled(i));
        if (m.phase && a !== undefined) m.p[a] = 3 * Math.sin(this.time * 0.3);
        const inside = (p: readonly number[]) =>
          Math.hypot(this.delta(m.p, p, 0), this.n > 1 ? this.delta(m.p, p, 1) : 0) < RING_R && this.gap(m.p, p) < 1;
        const holders = live.filter((h) => inside(h.p)).length;
        const contested = this.foes.some((f) => inside(f.p));
        m.d[0] = holders && !contested ? m.d[0] + (dt * (1 + 0.5 * (holders - 1))) / HOLD_TIME : Math.max(0, m.d[0] - (holders ? 0 : dt * 0.02));
        if (m.d[0] >= 1) m.lit = 1;
      } else if (m.kind === SHARD) {
        // Shy light: while it pulses it slips away from the nearest hero, along the hidden axis
        // where it is already furthest off (along the floor where there is none) until a wall stops it.
        const near = live.reduce<Hero | null>((b, h) => (!b || this.dist(h.p, m.p) < this.dist(b.p, m.p) ? h : b), null);
        if (near && this.dist(near.p, m.p) < 3 && Math.sin(this.time * 1.3 + m.phase) > 0) {
          let axis = this.n > 1 ? 1 : 0,
            far = -1;
          for (const i of this.axes) {
            const d = Math.abs(this.delta(near.p, m.p, i));
            if (d > far && !this.curled(i)) (far = d), (axis = i);
          }
          if (axis < 2) axis = Math.abs(this.delta(near.p, m.p, 0)) > Math.abs(this.n > 1 ? this.delta(near.p, m.p, 1) : 0) ? 0 : 1;
          const away = Math.sign(this.delta(near.p, m.p, axis)) || 1;
          m.p[axis] += away * 1.8 * dt;
        }
        for (let i = 0; i < this.n; i++) {
          m.p[i] += m.d[i] * dt;
          if (this.curled(i)) continue;
          const edge = i < 2 ? this.floor - 1 : REACH;
          if (Math.abs(m.p[i]) > edge) (m.p[i] = Math.sign(m.p[i]) * edge), (m.d[i] = -m.d[i]);
        }
        this.keep(m.p);
        const h = live.find((o) => this.dist(o.p, m.p) < 1);
        if (h) {
          m.lit = 1;
          h.breath = Math.min(this.maxBreath, h.breath + 12);
          this.emit(3, m.p, 0);
        }
      } else if (m.kind === ARROW) {
        if (m.d[0] >= Expedition.ARROW_DONE) {
          m.lit = 1;
          this.emit(4, m.p, 1);
        }
      } else if (m.kind === LANTERN) {
        const near = live.some((h) => this.dist(h.p, m.p) < 3.5);
        const afraid = this.foes.some((f) => this.dist(f.p, m.p) < 3);
        if (near && !afraid) {
          const old = m.p[0];
          this.move(m.p, m.d, Math.min(this.dist(m.p, m.d), 1.1 * dt));
          this.line(m.p, old, m);
        }
        if (this.dist(m.p, m.d) < 0.5) m.lit = 1;
      }
    }
  }

  /** How far a visitor from one dimension up is from your world right now. */
  visitorDepth(m: Mark): number {
    return 2.3 * Math.sin(0.75 * this.time + m.phase);
  }

  private spawn(): void {
    const count = this.boss || this.champion ? 2 + this.wave + this.act : 3 + this.act + this.wave + Math.floor(this.dim / 4);
    if ((this.boss || this.champion) && this.wave === 0) this.foes.push(this.foe(3));
    for (let i = 0; i < count; i++) {
      const kind = this.n >= 3 && i % 4 === 3 ? 2 : i % 3 === 1 ? 1 : 0;
      this.foes.push(this.foe(kind));
    }
    for (let i = 0; i < 2; i++) this.items.push({ p: this.anywhere(), kind: 0, w: 0 });
    if (this.wave || this.boss) this.items.push({ p: this.anywhere(), kind: 1, w: 0 });
  }

  /** On a line a newcomer cannot appear on top of anyone: it takes the next free place ahead of
   * everything, or behind everything if the line is full ahead. */
  private freeSpot(): number {
    const xs = [...this.heroes.filter((h) => h).map((h) => h!.p[0]), ...this.foes.map((f) => f.p[0]), ...this.marks.filter((m) => (m.kind === BEAD || m.kind === LANTERN) && !m.lit).map((m) => m.p[0])];
    const front = Math.max(2, ...xs) + 1.3;
    return front <= this.floor - 0.5 ? front + this.rand() * Math.min(1, this.floor - 0.5 - front) : Math.min(...xs) - 1.3;
  }

  private foe(kind: number): Foe {
    const p = this.anywhere();
    if (this.n === 1) p[0] = this.freeSpot();
    else if (kind === 3) (p[0] = 0), (p[1] = -5);
    else {
      const r = Math.hypot(p[0], p[1]) || 1;
      p[0] *= (this.floor * 0.8) / r;
      p[1] *= (this.floor * 0.8) / r;
    }
    if (kind === 3 && this.world.brane >= 0) p[this.world.brane] = REACH;
    const a = this.act;
    const hp = kind === 3 ? (this.boss ? 36 + 5 * this.dim : 16 + 3 * this.dim + 6 * a) : kind === 1 ? 5 + a : kind === 2 ? 6 + a : 7 + a;
    // The first wave holds back while the room's title card plays.
    return { p, aim: this.zero(), kind, hp, max: hp, wait: (this.wave ? 1 : 3.5) + this.rand(), wind: 0, hit: 0, bound: 0, phase: 4, posture: 0, broken: 0 };
  }

  /** How a champion fights: Act I's charges, Act II's casts from afar, Act III's shifts between
   * slices. The guardian (style 3) does all of it. Ordinary doubts have no style. */
  style(f: Foe): number {
    return f.kind !== 3 ? -1 : this.boss ? 3 : this.act;
  }

  // ── combat ─────────────────────────────────────────────────────────────
  private hurt(f: Foe, amount: number, from: readonly number[], knock: number): void {
    f.hp -= amount;
    f.hit = 0.16;
    this.emit(0, f.p, amount);
    if (knock && f.kind !== 3) {
      const old = f.p[0];
      this.move(f.p, from, -knock);
      this.line(f.p, old, f);
    }
  }
  private shake(f: Foe, amount: number): void {
    if (f.hp > 0 && sway(f, amount, FOE_POISE[f.kind])) this.emit(13, f.p, f.kind);
  }
  /** Whether this foe's blow is a slam. A charger always slams; a shifter or guardian does up close. */
  private slams(f: Foe): boolean {
    const style = this.style(f);
    return f.kind === 3 && (style === 0 || (style >= 2 && this.dist(f.p, f.aim) < 3.2));
  }
  /** A hero is hurt. `by` is the blow's weight and maker, when it can be met with a blade: the
   * result is true if it was deflected. */
  private harm(h: Hero, amount = 1, dodgeable = true, by?: { weight: number; foe?: Foe; perilous?: boolean }): boolean {
    if (h.down) return false;
    const slot = this.heroes.indexOf(h);
    if (h.flash && !(by && h.parry && !by.perilous)) {
      if (dodgeable && h.roll > ROLL_TIME - PERFECT && !h.focus) {
        h.focus = FOCUS_TIME;
        this.slow = Math.max(this.slow, 1);
        this.emit(8, h.p, slot);
        show(h, MOVE.dodge, 80);
      }
      return false;
    }
    const outcome = by ? meet(h, by.weight, !!by.perilous) : 'hit';
    if (outcome !== 'hit') {
      this.emit({ deflect: 9, block: 10, break: 11 }[outcome], h.p, slot);
      if (outcome === 'deflect') show(h, MOVE.deflect, 70);
      if (outcome === 'deflect' && by?.foe) this.shake(by.foe, 40);
      return outcome === 'deflect';
    }
    if (dodgeable) sting(h, !h.ward);
    if (h.ward) h.ward--;
    else h.hp = Math.max(0, h.hp - amount);
    h.flash = 0.8;
    if (this.marks.some((m) => m.kind === STAKE && !m.lit)) h.wind = 0; // the rope is dropped
    this.emit(2, h.p, slot);
    if (!h.hp) h.down = 1;
    return false;
  }
  /** Unit vector along the floor facing, with no hidden part. */
  private facing(h: Hero): number[] {
    const d = this.zero();
    if (this.n === 1) d[0] = Math.sin(h.face) >= 0 ? 1 : -1;
    else (d[0] = Math.sin(h.face)), (d[1] = Math.cos(h.face));
    return d;
  }
  private nearestFoe(p: readonly number[], within: number): Foe | null {
    let best: Foe | null = null,
      d = within;
    for (const f of this.foes) {
      const e = this.dist(p, f.p);
      if (e < d) (d = e), (best = f);
    }
    return best;
  }

  private strike(h: Hero, still: boolean): void {
    const w = ARMS[h.weapon];
    h.combo = (h.combo + 1) % 3;
    const finisher = h.combo === 0;
    h.swing = w.swing * (finisher ? 1.3 : 1);
    const near = this.nearestFoe(h.p, w.shot ? 14 : w.reach + 3);
    if (near && still && h.weapon !== BEAM) h.face = Math.atan2(this.delta(h.p, near.p, 0), this.n > 1 ? this.delta(h.p, near.p, 1) : 0);
    const sharp = sharpen(h);
    const dmg = (w.damage + (finisher ? 1 : 0) + +sharp) * (h.focus ? 2 : 1);
    const blow = this.seq;
    let used = false;
    if (h.weapon === BEAM) {
      // The beam fires along aim × axis, both ways: sideways in 3D, into a hidden direction in 7D.
      const axis = this.zero();
      axis[this.axes[h.axis] ?? 2] = 1;
      const dir = cross(this.facing(h), axis);
      for (const f of this.foes) {
        const rel = Array.from({ length: this.n }, (_, i) => this.delta(h.p, f.p, i));
        const along = rel.reduce((s, v, i) => s + v * dir[i], 0);
        const off = Math.sqrt(Math.max(0, rel.reduce((s, v) => s + v * v, 0) - along * along));
        if (Math.abs(along) < w.reach && off < 1 + ENEMY_R[f.kind]) {
          this.hurt(f, dmg, h.p, w.knock);
          used = true;
        }
      }
      const sigils = this.marks.filter((m) => m.kind === 3);
      if (sigils.length && !sigils.every((m) => m.lit)) {
        const hit = sigils.filter((m) => {
          const rel = Array.from({ length: this.n }, (_, i) => this.delta(h.p, m.p, i));
          const along = rel.reduce((s, v, i) => s + v * dir[i], 0);
          return Math.abs(along) < w.reach && rel.reduce((s, v) => s + v * v, 0) - along * along < 1.1 ** 2;
        });
        if (hit.length === sigils.length) for (const m of sigils) m.lit = 1;
        else if (hit.length) this.thin++;
      }
      used = true;
    } else if (w.shot) {
      const aim = near ? Array.from({ length: this.n }, (_, i) => this.delta(h.p, near.p, i)) : this.facing(h);
      const len = Math.hypot(...aim) || 1;
      this.bolts.push({ p: [...h.p], v: aim.map((v) => (v / len) * w.shot), life: 1.4, friendly: 1, dmg });
      used = true;
    } else {
      const face = this.facing(h);
      // On a line a blow carries through a bead to whatever touches its far side (Newton's cradle).
      const cradle = this.n === 1 && this.marks.some((m) => (m.kind === BEAD || m.kind === LANTERN) && !m.lit && Math.abs(m.p[0] - h.p[0]) < 1.4 && Math.sign(m.p[0] - h.p[0]) === face[0]) ? 2.6 : 0;
      for (const f of this.foes) {
        const d = this.dist(h.p, f.p);
        if (d > w.reach + ENEMY_R[f.kind] + cradle) continue;
        const fl = Math.hypot(this.delta(h.p, f.p, 0), this.n > 1 ? this.delta(h.p, f.p, 1) : 0) || 1;
        const cos = (this.delta(h.p, f.p, 0) * face[0] + (this.n > 1 ? this.delta(h.p, f.p, 1) * face[1] : 0)) / fl;
        if (fl > 0.6 && cos < w.arc) continue;
        used = true;
        if (f.broken) {
          // Its posture is broken: one blow ends it, or takes a quarter of a great foe's life.
          f.broken = 0;
          this.emit(14, f.p, this.heroes.indexOf(h));
          show(h, MOVE.deathblow, 120);
          this.hurt(f, f.kind === 3 ? Math.max(dmg, Math.ceil(f.max / 4)) : f.hp, h.p, 0);
          h.flash = Math.max(h.flash, 0.6);
          h.posture = 0;
          this.slow = Math.max(this.slow, 0.5);
          continue;
        }
        this.shake(f, (finisher ? 22 : 11) * (h.focus ? 2 : 1));
        this.hurt(f, dmg, h.p, w.knock * (finisher ? 1.6 : 1));
      }
    }
    // A visitor from one dimension up can be caught only while its slice is near its widest.
    for (const m of this.marks) {
      if (m.kind !== 1 || m.lit) continue;
      const depth = this.visitorDepth(m);
      if (Math.abs(depth) >= VISITOR_R || this.dist(h.p, m.p) > Math.max(2.4, w.reach) + Math.sqrt(VISITOR_R ** 2 - depth ** 2)) continue;
      if (Math.abs(depth) < 0.6) m.lit = 1;
      else this.thin++;
    }
    if (this.seq !== blow) {
      // It found someone: style rises, and a heart just lost can come back.
      const slot = this.heroes.indexOf(h);
      show(h, finisher ? MOVE.finisher : MOVE.cut, finisher ? 55 : 35);
      if (sharp) {
        show(h, MOVE.edge, 50);
        this.emit(17, h.p, slot);
      }
      if (h.mend) {
        h.mend = 0;
        h.hp = Math.min(this.maxHp, h.hp + 1);
        this.emit(16, h.p, slot);
      }
    }
    if (used) h.focus = 0;
    if (used && h.weapon && --h.uses <= 0) h.weapon = 0;
  }

  private cast(h: Hero, slot: number): void {
    h.cooldown = SPELL_TIME;
    show(h, MOVE.spell, 60);
    this.emit(5, h.p, ['blast', 'heal', 'guard', 'control'].indexOf(SPELL_GROUP[h.spell] ?? 'blast'));
    switch (SPELL_GROUP[h.spell] ?? 'blast') {
      case 'blast':
        for (const f of this.foes) if (this.dist(h.p, f.p) < 5) this.hurt(f, 4, h.p, 2);
        break;
      case 'heal':
        h.hp = Math.min(this.maxHp, h.hp + 4);
        h.breath = Math.min(this.maxBreath, h.breath + 30);
        this.heroes.forEach((o, i) => {
          if (o && i !== slot && o.down && this.dist(o.p, h.p) < 4) Object.assign(o, { down: 0, hp: 4, revive: 0 });
        });
        break;
      case 'guard':
        h.ward = 3;
        break;
      case 'control':
        this.slow = 5;
        // A snare is a loop. Only in 2D and 3D can a loop hold anything.
        if (loopsCanHold(this.n)) {
          for (const f of this.foes) if (f.kind !== 3) f.bound = 3;
        } else this.slipped++;
        break;
    }
  }

  private control(dt: number, h: Hero, o: ExpOrders, slot: number): void {
    for (const k of ['swing', 'flash', 'roll', 'focus'] as const) h[k] = Math.max(0, h[k] - dt);
    h.cooldown = Math.max(0, h.cooldown - dt * (1 + 0.25 * rankOf(h)));
    fade(h, dt);
    timing(h, o.hold, h.swing);
    const axisNow = this.axes.length ? Math.max(0, Math.min(this.axes.length - 1, o.axis | 0)) : 0;
    if (axisNow !== h.axis) h.wind = 0;
    h.axis = axisNow;
    raise(h, o.guard && !h.down && h.roll <= 0.95, dt);
    if (h.down) return;
    h.breath = Math.max(0, h.breath - dt);
    if (!h.breath && (this.time % 2.5) < dt) this.harm(h, 1, false);
    if (h.stun) return;
    const mx = Math.sign(o.x),
      mz = this.n > 1 ? Math.sign(o.z) : 0;
    const moving = mx || mz;
    if (moving && !(h.roll > 0.95)) h.face = Math.atan2(mx, mz);
    if (o.dodge && !h.roll) {
      h.roll = ROLL_TIME;
      h.flash = Math.max(h.flash, 0.45);
    }
    const dash = h.roll > 0.95;
    const old = h.p[0];
    if (moving || dash) {
      const step = (dash ? 18 : h.guard ? 2.6 : 5.8) * dt;
      h.p[0] += Math.sin(h.face) * step;
      if (this.n > 1) h.p[1] += Math.cos(h.face) * step;
    }
    const axis = this.axes[h.axis];
    const arrow = axis !== undefined && o.shift ? this.arrowUnder(h) : null;
    if (arrow && axis !== undefined) {
      // A rotation in the plane of X and the chosen axis: it keeps the arrow's length.
      const t = Math.sign(o.shift) * 1.2 * dt,
        c = Math.cos(t),
        s = Math.sin(t);
      const x = arrow.d[0],
        y = arrow.d[axis];
      arrow.d[0] = c * x - s * y;
      arrow.d[axis] = s * x + c * y;
    } else if (axis !== undefined && o.shift) {
      h.p[axis] += Math.sign(o.shift) * 3.4 * dt;
      if (this.curled(axis)) h.wind = Math.sign(o.shift) === Math.sign(h.wind) || !h.wind ? h.wind + Math.sign(o.shift) * 3.4 * dt : 0;
    }
    this.keep(h.p);
    this.shove(h);
    this.line(h.p, old, h);
    if (o.cast && !h.cooldown) {
      h.spell = o.spell;
      this.cast(h, slot);
    }
    if (o.attack && !h.swing && !dash && !h.guard) this.strike(h, !moving);
    // Pick things up by touching them in every dimension.
    this.items = this.items.filter((it) => {
      if (this.dist(h.p, it.p) > 1.3) return true;
      this.pickups++;
      this.emit(3, it.p, it.kind);
      if (it.kind === 0) h.breath = Math.min(this.maxBreath, h.breath + 40);
      else if (it.kind === 1) h.hp = Math.min(this.maxHp, h.hp + 4);
      else if (it.kind === 2) {
        h.weapon = it.w;
        h.uses = ARMS[it.w].uses;
      } else this.relics++;
      return false;
    });
  }

  /** A hero touching a bead (in every dimension) pushes it along the floor. */
  private shove(h: Hero): void {
    for (const m of this.marks) {
      if (m.kind !== BEAD || m.lit) continue;
      const g = this.gap(h.p, m.p);
      if (g >= 1.2) continue;
      const dx = this.delta(h.p, m.p, 0),
        dz = this.n > 1 ? this.delta(h.p, m.p, 1) : 0,
        fl = Math.hypot(dx, dz);
      const need = Math.sqrt(1.44 - g * g);
      if (fl >= need) continue;
      const old = m.p[0],
        ux = fl ? dx / fl : Math.sin(h.face) >= 0 ? 1 : -1,
        uz = fl ? dz / fl : 0;
      m.p[0] = h.p[0] + ux * need;
      if (this.n > 1) m.p[1] = h.p[1] + uz * need;
      this.keep(m.p);
      this.line(m.p, old, m);
    }
  }

  /** Pull toward a well. In n space directions the pull falls as 1/r^(n−1);
   * beyond the size of a curl only the large directions count. */
  private pull(p: readonly number[], out: number[], scale: number): void {
    for (const w of this.wells) {
      const r = Math.max(0.6, this.dist(p, w.p));
      const large = this.n - this.world.curled.length;
      const power = this.world.curled.length && r > CURL ? gravityPower(large) : gravityPower(this.n);
      const a = (w.mass * scale) / r ** power;
      for (let i = 0; i < this.n; i++) out[i] += (this.delta(p, w.p, i) / r) * a;
    }
  }
  private force: number[] = [];

  private foeTurn(dt: number, f: Foe): void {
    f.hit = Math.max(0, f.hit - dt);
    f.bound = Math.max(0, f.bound - dt);
    steady(f, dt, f.hp / f.max);
    if (f.bound || f.broken) return;
    let target: Hero | null = null,
      best = Infinity;
    for (const h of this.heroes) {
      if (!h || h.down) continue;
      const d = this.dist(f.p, h.p);
      if (d < best) (best = d), (target = h);
    }
    if (!target) return;
    const style = this.style(f);
    if (f.kind === 3 && style >= 2) {
      f.phase -= dt;
      if (f.phase <= 0) {
        // The shifter and the guardian step sideways along a hidden axis (in 11D, to the other brane).
        f.phase = this.boss ? 7 : 3.5;
        this.emit(6, f.p);
        const axis = this.world.brane >= 0 ? this.world.brane : this.axes[Math.floor(this.rand() * this.axes.length)];
        if (axis !== undefined) f.p[axis] = this.world.brane === axis ? -f.p[axis] || REACH : (this.rand() * 2 - 1) * REACH * 0.8;
        else if (!this.boss && this.foes.length < 6) this.foes.push(this.foe(0)); // nowhere hidden to go: it calls a doubt
        if (f.hp < f.max / 2 && this.wells.length < 3 && this.n > 1) this.wells.push({ p: [...f.p], mass: 6 });
      }
    }
    if (f.wind > 0) {
      f.wind = Math.max(0, f.wind - dt);
      if (f.wind) return;
      // Charger: always leaps and slams. Caster: always a ring of shots. Shifter and guardian: by range.
      const slam = this.slams(f);
      if (f.kind === 3 && style === 0) {
        const old = f.p[0];
        f.p = [...f.aim];
        this.line(f.p, old, f);
      }
      if (f.kind === 1 || (f.kind === 3 && !slam)) {
        const count = f.kind === 3 ? (style === 1 ? 12 : 8) : 1;
        for (let i = 0; i < count; i++) {
          let v: number[];
          if (i === 0) {
            v = Array.from({ length: this.n }, (_, k) => this.delta(f.p, f.aim, k));
          } else if (style === 1 && f.kind === 3) {
            // A ring of shots round the floor, every one of them in your world.
            v = this.zero();
            v[0] = Math.sin((i / count) * Math.PI * 2);
            if (this.n > 1) v[1] = Math.cos((i / count) * Math.PI * 2);
          } else v = Array.from({ length: this.n }, () => this.normal()); // a spray in random n-D directions
          const len = Math.hypot(...v) || 1;
          const speed = f.kind === 3 ? 5 : 6.5;
          this.bolts.push({ p: [...f.p], v: v.map((x) => (x / len) * speed), life: 3.4, friendly: 0, dmg: 1 });
        }
      } else {
        const r = slam ? 2.6 : f.kind === 2 ? 1.7 : 1.9;
        for (const h of this.heroes) if (h && this.dist(h.p, f.aim) < r) this.harm(h, slam ? 2 : 1, true, { weight: 34, foe: f, perilous: slam });
        if (f.kind === 2) f.p = [...f.aim];
      }
      f.wait = f.kind === 1 ? 2.2 : f.kind === 3 ? (f.hp < f.max / 2 ? 1.1 : 1.7) + (style === 1 ? 0.3 : 0) : 1.4;
      return;
    }
    f.wait = Math.max(0, f.wait - dt);
    const range = f.kind === 3 ? [3.2, 7, 4][Math.min(2, style)] : [1.6, 7, 2.6][f.kind];
    const old = f.p[0];
    if (f.kind === 2 && best > 2.2) {
      // A skimmer shadows you a little way off the floor, where it shows only a thin slice.
      const goal = [...target.p];
      const axis = this.axes[0];
      goal[axis] += target.p[axis] > 0 ? -1.5 : 1.5;
      this.move(f.p, goal, 3.4 * dt);
    } else if (best > range) {
      // Only so many equal balls can touch one ball: the kissing number of this dimension.
      const crowd = this.foes.filter((o) => o !== f && this.dist(o.p, target!.p) < range + 0.4).length;
      if (crowd < KISSING[this.n].value) this.move(f.p, target.p, (f.kind === 3 ? 2.6 : 2 + 0.15 * this.act) * dt);
    } else if (!f.wait) {
      f.wind = [0.8, 0.9, 0.7, 1.1][f.kind];
      f.aim = [...target.p];
      if (this.slams(f)) this.emit(12, f.p, f.kind);
    } else if ((f.kind === 1 || (f.kind === 3 && style === 1)) && best < 4) this.move(f.p, target.p, -1.4 * dt);
    this.force = this.zero();
    this.pull(f.p, this.force, 0.12);
    for (let i = 0; i < this.n; i++) f.p[i] += this.force[i] * dt;
    this.keep(f.p);
    this.line(f.p, old, f);
  }

  tick(dt: number, orders: (ExpOrders | null)[]): void {
    if (this.won || this.lost) return;
    this.time += dt;
    this.slow = Math.max(0, this.slow - dt);
    for (let i = 0; i < 3; i++) {
      const o = orders[i];
      if (!o) this.heroes[i] = null;
      else this.control(dt, (this.heroes[i] ??= this.hero(i)), o, i);
    }
    // Revive: stand on a fallen friend (in every dimension) for 2.5 s.
    for (const h of this.heroes) {
      if (!h?.down) continue;
      const helper = this.heroes.some((o) => o && o !== h && !o.down && this.dist(o.p, h.p) < 1.6);
      h.revive = helper ? h.revive + dt : 0;
      if (h.revive > 2.5) Object.assign(h, { down: 0, hp: 5, revive: 0, flash: 1 });
    }
    for (const h of this.heroes) {
      if (!h || h.down) continue;
      this.force = this.zero();
      this.pull(h.p, this.force, 0.1);
      const old = h.p[0];
      for (let i = 0; i < this.n; i++) h.p[i] += this.force[i] * dt;
      this.keep(h.p);
      this.line(h.p, old, h);
    }
    this.heroes.forEach((h, i) => {
      if (!h) return;
      const core = this.wells.some((w) => this.dist(h.p, w.p) < 0.9);
      this.choke[i] = core ? this.choke[i] + dt : 0;
      if (this.choke[i] > 1) (this.choke[i] = 0), this.harm(h, 1, false);
    });
    this.work(dt);
    for (const m of this.marks) {
      if (m.kind > 4) continue;
      const touch = this.heroes.some((h) => h && !h.down && this.dist(h.p, m.p) < (m.kind === 2 ? 0.7 : 1.4));
      if (m.kind === 0) m.lit = touch ? LATCH : Math.max(0, m.lit - dt);
      else if (m.kind === 2 && touch) m.lit = 1;
      else if (m.kind === 4 && this.heroes.some((h) => h && Math.abs(h.wind) >= CURL * m.phase)) m.lit = 1;
    }
    if (this.rally) {
      this.rally = Math.max(0, this.rally - dt);
      if (!this.rally) this.enter();
      return;
    }
    const step = dt * (this.slow ? 0.3 : 1);
    this.foes = this.foes.filter((f) => {
      if (f.hp > 0) return true;
      this.kills++;
      this.emit(1, f.p, f.kind);
      if (this.rand() < 0.3) this.items.push({ p: [...f.p], kind: this.rand() < 0.5 ? 0 : 1, w: 0 });
      return false;
    });
    for (const f of this.foes) this.foeTurn(step, f);
    this.phases();
    this.bolts = this.bolts.filter((b) => {
      // Shots fall freely in the wells: real orbits in 2D and 3D, spirals above.
      this.force = this.zero();
      this.pull(b.p, this.force, 1);
      for (let i = 0; i < this.n; i++) {
        b.v[i] += this.force[i] * step;
        b.p[i] += b.v[i] * step;
      }
      for (const i of this.world.curled) b.p[i] -= CURL * Math.round(b.p[i] / CURL);
      b.life -= step;
      if (this.wells.some((w) => this.dist(b.p, w.p) < 0.45)) return false;
      if (b.friendly) {
        const f = this.foes.find((e) => this.dist(e.p, b.p) < ENEMY_R[e.kind] + 0.3);
        if (f) {
          this.hurt(f, b.dmg, b.p, 0.6);
          return false;
        }
      } else {
        const h = this.heroes.find((p) => p && !p.down && this.dist(p.p, b.p) < BODY);
        if (h) {
          if (!this.harm(h, b.dmg, true, { weight: 14 })) return false;
          Object.assign(b, { v: b.v.map((x) => -1.6 * x), friendly: 1, dmg: 2, life: 2 });
          return true;
        }
      }
      return b.life > 0 && Math.hypot(b.p[0], this.n > 1 ? b.p[1] : 0) < this.floor + 3;
    });
    if (this.bolts.length > 90) this.bolts.splice(0, this.bolts.length - 90);
    const living = this.heroes.filter((h) => h && !h.down).length;
    if (!living) {
      this.lost = true;
      return;
    }
    if (this.foes.length) return;
    if (this.wave + 1 < (this.boss ? 3 : WAVES)) {
      this.wave++;
      this.spawn();
      return;
    }
    if (this.boss) {
      this.won = true;
      return;
    }
    const ready = this.solved || !this.marks.length;
    const relic = this.items.some((it) => it.kind === 3);
    if (ready && !relic && this.relics === this.room) {
      this.emit(4, this.heroes.find((h) => h)?.p ?? this.zero());
      const p = this.zero();
      if (this.n > 1) p[1] = -1;
      for (const i of this.axes) if (!this.curled(i)) p[i] = (this.rand() * 2 - 1) * 2;
      this.items.push({ p, kind: 3, w: 0 });
    }
    // With the echo taken, the north door opens; walk through it to the next room.
    if (this.relics > this.room && this.heroes.some((h) => h && !h.down && this.atDoor(h.p))) {
      this.room++;
      this.rally = 1.2;
      for (const h of this.heroes) {
        if (!h) continue;
        if (h.down) Object.assign(h, { down: 0, hp: 4 });
        h.hp = Math.min(this.maxHp, h.hp + 3);
        h.breath = Math.min(this.maxBreath, h.breath + 30);
      }
    }
  }

  /** A champion or guardian changes as it weakens: at two thirds and one third of its life it
   * calls doubts to its side; the guardian's last phase also bends space with another well. */
  private stage = 0;
  private phases(): void {
    const f = this.foes.find((e) => e.kind === 3);
    if (!f) return;
    const now = f.hp < f.max / 3 ? 2 : f.hp < (f.max * 2) / 3 ? 1 : 0;
    if (now <= this.stage) return;
    this.stage = now;
    this.emit(7, f.p, now);
    const adds = this.boss ? 1 + now : 1;
    for (let i = 0; i < adds; i++) {
      const add = this.foe(this.n >= 3 && i % 2 ? 2 : i % 2);
      for (let k = 0; k < this.n; k++) add.p[k] = f.p[k] + (k < 2 ? (this.rand() - 0.5) * 4 : 0);
      this.keep(add.p);
      this.foes.push(add);
    }
    if (now === 2 && this.boss && this.n > 1 && this.wells.length < 4) this.wells.push({ p: [...f.p].map((v, k) => (k < 2 ? -v * 0.5 : v)), mass: 6 });
  }

  /** The room's exit: the north door (on a line, its far end). It spans every hidden level. */
  get door(): number[] {
    const p = this.zero();
    if (this.n === 1) p[0] = this.floor - 0.8;
    else p[1] = -this.floor + 0.8;
    return p;
  }
  get doorOpen(): boolean {
    return this.relics > this.room && !this.rally && !this.won;
  }
  atDoor(p: readonly number[]): boolean {
    const d = this.door;
    return Math.hypot(this.delta(p, d, 0), this.n > 1 ? this.delta(p, d, 1) : 0) < 1.5;
  }

  /** Every piece of the room's puzzle done at once (the relic then rises once the room is clear). */
  get solved(): boolean {
    return this.marks.length > 0 && this.marks.every((m) => m.lit > 0);
  }

  // ── network snapshot ───────────────────────────────────────────────────
  private put(out: number[], o: object): void {
    for (const v of Object.values(o)) {
      if (Array.isArray(v)) out.push(...v);
      else out.push(v);
    }
  }
  /** Fixed-shape numbers for SharedWorld. Templates come from our own factories, never from a peer. */
  pack(): number[] {
    const out = [this.room, this.wave, this.rally, this.slow, this.time, this.kills, this.relics, this.pickups, this.slipped, this.thin, +this.won, +this.lost];
    for (const h of this.heroes) {
      out.push(h ? 1 : 0);
      if (h) this.put(out, h);
    }
    for (const list of [this.foes, this.bolts, this.items, this.marks, this.wells] as object[][]) {
      out.push(list.length);
      for (const o of list) this.put(out, o);
    }
    out.push(this.seq, this.events.length, ...this.events);
    return out;
  }

  unpack(data: number[]): void {
    if (data.length < 14 || data.length > 6000 || !data.every(Number.isFinite)) return;
    let i = 12;
    const n = this.n;
    const read = <T extends object>(template: T): T => {
      const out = { ...template } as Record<string, unknown>;
      for (const [k, v] of Object.entries(out)) {
        if (Array.isArray(v)) out[k] = data.slice(i, (i += n));
        else out[k] = data[i++];
      }
      return out as T;
    };
    const heroes = [0, 1, 2].map((s) => (data[i++] ? read(this.hero(s)) : null));
    const z = this.zero();
    const lists: object[][] = [];
    const templates: object[] = [
      { p: z, aim: z, kind: 0, hp: 0, max: 0, wait: 0, wind: 0, hit: 0, bound: 0, phase: 0, posture: 0, broken: 0 },
      { p: z, v: z, life: 0, friendly: 0, dmg: 0 },
      { p: z, kind: 0, w: 0 },
      { p: z, d: z, kind: 0, lit: 0, phase: 0 },
      { p: z, mass: 0 },
    ];
    for (const t of templates) {
      const count = data[i++];
      if (!Number.isInteger(count) || count < 0 || count > 100) return;
      lists.push(Array.from({ length: count }, () => read(t)));
    }
    const seq = data[i++],
      len = data[i++];
    if (!Number.isInteger(len) || len < 0 || len > 120 || len % 5) return;
    const events = data.slice(i, (i += len));
    if (i !== data.length) return;
    this.seq = seq;
    this.events = events;
    const [room, wave, rally, slow, time, kills, relics, pickups, slipped, thin, won, lost] = data;
    if (!Number.isInteger(room) || room < 0 || room >= ROOMS) return;
    Object.assign(this, { room, wave, rally, slow, time, kills, relics, pickups, slipped, thin, won: !!won, lost: !!lost, heroes });
    [this.foes, this.bolts, this.items, this.marks, this.wells] = lists as [Foe[], Bolt[], Item[], Mark[], Well[]];
  }
}
