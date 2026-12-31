import { ground } from './Land';
import { CAMPS, CAMP_R, type Rank, type Shape } from './Sites';
import { BOLT, ECHO, LAIR_R, LANES, REACHES_FOR, SPREAD, WYRMS } from './Wyrms';
import { CHAMPIONS } from './Deeds';
import { BANDS } from './Journey';
export { CAMPS, CAMP_R, type Rank, type Shape };
import type { Realm } from './Realm';
import { drum, outside, type Solid } from './Solid';

/** Three pavilions round each fire: as solid as anything else you could bump into or stand on. */
const TENT_R = 1.9;
export const TENTS: { camp: number; a: number; solid: Solid }[] = CAMPS.flatMap((c, camp) =>
  [0, 1, 2].map((i) => {
    const a = i * 2.1 + camp + 0.6,
      x = c.x + Math.cos(a) * 8.5,
      z = c.z + Math.sin(a) * 8.5;
    return { camp, a, solid: drum(-1, 'house', x, ground(x, z) + 2.5, z, TENT_R, 3.2, { slick: true }) };
  })
);
export const STAMINA_OF: Record<Rank, number> = { 0: 6, 1: 4, 2: 12, 3: 6, 4: 34, 5: 12, 6: 4, 7: 5, 8: 110 };
/** Wind-up you can read, the blow itself, and the breath after it, by rank. */
const WIND: Record<Rank, number> = { 0: 0.7, 1: 1.1, 2: 1, 3: 0.85, 4: 0.95, 5: 1.25, 6: 0.6, 7: 1, 8: 0.92 };
export const REACH: Record<Rank, number> = { 0: 2.3, 1: 16, 2: 2.8, 3: 3.1, 4: 3.3, 5: 4.4, 6: 6.4, 7: 0, 8: 5.6 };
/** How near each likes to stand while it waits its turn, and its breath after a blow. */
const WAIT: Record<Rank, number> = { 0: 4.6, 1: 11, 2: 4.6, 3: 4.6, 4: 4.6, 5: 5.5, 6: 7, 7: 11, 8: 8 };
const REST: Record<Rank, number> = { 0: 0.85, 1: 1.3, 2: 1.1, 3: 0.85, 4: 1.5, 5: 2, 6: 1.2, 7: 1, 8: 0.85 };
/** Seconds each lasts, and how fast it runs. */
export const LASTS: Record<Shape, number> = { cut: 0.22, sweep: 0.22, slam: 0.22, wave: 0.6, leap: 0.36, arrow: 0.75 };
export const RUNS: Record<Shape, number> = { cut: 5, sweep: 3.5, slam: 5, wave: 13, leap: 20, arrow: 24 };
/** How far a murmurer's bell guards the others. */
export const WARD = 10;
/** How long a perfect dodge leaves one open. */
export const OPEN_FOR = 2.4;
export const PER_FOE = 4;
const ASLEEP = 1e6;
const REEL = 0.45;
/** How fast a blow sends back whoever it staggers (about half a metre in all), and from how near it must come. */
const KICK = 5.5;
const KICK_FROM = 5.5;

export const STATES = ['camp', 'chase', 'wind', 'strike', 'after', 'reel', 'home', 'held', 'calm', 'lifted'] as const;
export type State = (typeof STATES)[number];
export interface Foe {
  id: number;
  camp: number;
  kind: Rank;
  hx: number;
  hz: number;
  x: number;
  z: number;
  face: number;
  state: State;
  t: number;
  /** Which blow this is, so one blow hurts once. */
  blow: number;
  /** Player it is after, or −1. */
  at: number;
  /** Seconds since it fell, or 0. */
  down: number;
  /** Seconds of recoil left, for the picture. */
  hurt: number;
  /** Seconds before a blow can stagger it again: nobody is beaten by hammering one button. */
  steady: number;
  seen: number;
  /** Seconds it still goes after whoever shot it, away from its fire. */
  fury: number;
  /** Its whole strength this time. */
  most: number;
  /** How long it reels this time. */
  daze: number;
  /** A wyrm: past half its strength, and how many hoods stood when last counted. */
  roused: boolean;
  hoods: number;
  /** Felled by a blow of my own, not a friend's. */
  mine: boolean;
}
export interface Target {
  slot: number;
  x: number;
  y: number;
  z: number;
  down: boolean;
  /** Flat on a wall: not to be seen. Small: only from close by. */
  hidden?: boolean;
  small?: boolean;
}
/** How long each spell on a doubt lasts. */
const SPELL: Partial<Record<State, number>> = { held: 4, calm: 5, lifted: 1.6 };

export const FOES: { camp: number; kind: Rank; x: number; z: number }[] = CAMPS.flatMap((c, camp) =>
  c.who.map((kind, i) => {
    const a = (i / c.who.length) * Math.PI * 2 + camp;
    return { camp, kind, x: c.x + Math.cos(a) * 4.5, z: c.z + Math.sin(a) * 4.5 };
  })
);
// A champion stands alone, and only while someone has taken up its quest.
CHAMPIONS.forEach((c, i) => FOES.push({ camp: CAMPS.length + i, kind: 4, x: c.x, z: c.z + 5 }));
// …and the story's own bands, likewise.
export const BAND = CAMPS.length + CHAMPIONS.length;
BANDS.forEach((b, i) => b.who.forEach((kind, k) => FOES.push({ camp: BAND + i, kind, x: b.x + Math.cos(k * 1.3) * (b.who.length > 1 ? 4.5 : 0), z: b.z + Math.sin(k * 1.3) * (b.who.length > 1 ? 4.5 : 0) })));
// …and the three wyrms, each by its town, until it has given its word.
export const LAIR = BAND + BANDS.length;
WYRMS.forEach((w, i) => FOES.push({ camp: LAIR + i, kind: 8, x: w.x, z: w.z }));
/** Which wyrm this is, or −1. */
export const wyrmOf = (f: { camp: number }): number => f.camp - LAIR;
/** How far its body reaches out from its middle, and how high it stands. */
export const girthOf = (f: { kind: Rank }): number => (f.kind === 8 ? 1.7 : 0);
export const heightOf = (f: { kind: Rank }): number => (f.kind === 8 ? 5.5 : 2.6);
const strength = (f: { camp: number; kind: Rank }): number => (f.kind === 8 ? WYRMS[f.camp - LAIR].hp : STAMINA_OF[f.kind]);
/** Too great to be thrown about. */
const great = (f: { kind: Rank }): boolean => f.kind === 4 || f.kind === 8;
/** Light enough for a plain blow to push. */
const light = (f: { kind: Rank }): boolean => f.kind !== 2 && f.kind !== 5 && !great(f);
const roam = (f: { kind: Rank }): number => (f.kind === 8 ? LAIR_R : CAMP_R);
const home = (camp: number): { x: number; z: number } => CAMPS[camp] ?? CHAMPIONS[camp - CAMPS.length] ?? BANDS[camp - BAND] ?? WYRMS[camp - LAIR];
/** How far from its fire a doubt goes after an archer. */
const HUNT = 40;
/** Every third blow of a champion's falls all round it. */
const SLAM = 4.8;
export const slamOf = (f: { kind: Rank }): number => (f.kind === 8 ? 7.2 : SLAM);
const GREAT: Shape[] = ['slam', 'leap', 'wave'];

/**
 * The doubts. What hurts them lives in the realm's growing marks (each player adds up their own blows), so friends
 * striking together always count. Where they walk is decided by one player, the host, and told to the rest.
 */
export class Camps {
  readonly foes: Foe[] = FOES.map((f, id) => ({ id, camp: f.camp, kind: f.kind, hx: f.x, hz: f.z, x: f.x, z: f.z, face: id, state: 'camp', t: 0, blow: 0, at: -1, down: 0, hurt: 0, steady: 0, seen: 0, fury: 0, most: strength(f), daze: REEL, roused: false, hoods: 7, mine: false }));
  told: { kind: 'felled' | 'camp' | 'roused' | 'hood'; id: number }[] = [];

  /** A sound left behind, which they take for you. */
  echo: (Target & { left: number }) | null = null;
  private n = { nx: 0, nz: 0 };
  /** Those a doubt could go for just now. */
  private ring: Target[] = [];
  private readonly kicks = new Map<Foe, { dx: number; dz: number; speed: number }>();
  /** What each player had done to each of them when last looked at: whose has grown has just struck. */
  private readonly dealt = new Float64Array(FOES.length * PER_FOE);

  constructor(private realm: Realm) {}

  hp(f: Foe): number {
    return Math.max(0, Math.round(strength(f) * (1 + this.realm.rallied(f.camp) / 10)) + (f.camp < CAMPS.length ? 0 : this.realm.mended(f.camp)) - this.realm.harm(f.id));
  }
  open(f: Foe): boolean {
    return this.realm.opened(f.id);
  }
  /** Whether the band of this part of the story is beaten. */
  band(beat: number): boolean {
    return this.cleared(BAND + BANDS.findIndex((b) => b.beat === beat));
  }
  cleared(camp: number): boolean {
    return this.foes.every((f) => f.camp !== camp || this.hp(f) <= 0);
  }
  get won(): number {
    let n = 0;
    for (let c = 0; c < CAMPS.length; c++) n += +this.beaten(c);
    return n;
  }
  /** Sent home once, whether or not it has been called back since. */
  beaten(camp: number): boolean {
    return this.realm.rallied(camp) > 0 || this.cleared(camp);
  }
  /** The beaten camp whose fire is at hand, or −1. */
  ashes(x: number, z: number): number {
    return CAMPS.findIndex((c, i) => Math.hypot(c.x - x, c.z - z) < 2.8 && this.cleared(i));
  }
  /** After a save is read: the fallen are simply gone. */
  settle(): void {
    this.kicks.clear();
    for (const f of this.foes) {
      f.seen = this.realm.harm(f.id);
      this.striker(f, []);
      f.down = this.hp(f) <= 0 ? 99 : 0;
      f.hoods = this.hoods(f);
      f.roused = this.angry(f);
    }
  }

  update(dt: number, who: Target[], host: boolean): void {
    // Only the host moves foes. Dissipate the impulse through the normal
    // collision pass, including tents, stones and the edge of the camp.
    for (const [f, kick] of this.kicks) {
      if (!host || f.down || kick.speed < 0.35) {
        this.kicks.delete(f);
        continue;
      }
      const drag = Math.exp(-10 * dt);
      this.walk(f, kick.dx, kick.dz, kick.speed, (1 - drag) / 10);
      kick.speed *= drag;
    }
    if (this.echo && (this.echo.left -= dt) <= 0) this.echo = null;
    for (const f of this.foes) {
      if (f.camp >= CAMPS.length) {
        const c = CHAMPIONS[f.camp - CAMPS.length],
          awake = c ? this.realm.deed === c.deed : f.kind === 8 ? !this.realm.ally(wyrmOf(f)) : this.realm.beat === BANDS[f.camp - BAND].beat;
        if (!awake && !f.down) {
          f.down = ASLEEP;
          // (beaten in the middle of a blow, it must not go on holding the others' turn)
          f.at = -1;
          this.go(f, 'camp');
        }
        else if (awake && f.down === ASLEEP) {
          f.down = 0;
          this.go(f, 'camp');
        }
        if (f.down === ASLEEP) continue;
      }
      const harm = this.realm.harm(f.id);
      f.hurt = Math.max(0, f.hurt - dt);
      f.steady -= dt;
      if (harm > f.seen) {
        f.seen = harm;
        f.hurt = 0.16;
        if (host && this.hp(f) > 0 && f.state !== 'held' && f.state !== 'lifted' && (this.open(f) || f.state === 'calm' || (f.kind !== 2 && !great(f) && f.kind !== 5 && f.steady <= 0))) {
          this.go(f, 'reel');
          f.steady = 1.6;
        }
        const by = this.striker(f, who);
        // (the great and the heavy stand; a shockwave has already thrown it farther)
        if (host && by && f.state === 'reel' && this.hp(f) > 0 && light(f) && !this.kicks.has(f)) this.kicks.set(f, { dx: f.x - by.x, dz: f.z - by.z, speed: KICK });
        if (f.state === 'camp') this.go(f, 'chase');
        if (f.kind === 8 && this.hp(f) > 0) this.humbled(f, host);
        // shot from where none of them would look: they all come
        if (f.at < 0) for (const o of this.foes) if (o.camp === f.camp) o.fury = 7;
      }
      f.fury -= dt;
      if (f.down && f.camp < CAMPS.length && this.hp(f) > 0) {
        // called back: they gather at their fire, and let you make ready
        Object.assign(f, { x: f.hx, z: f.hz, down: 0, fury: 0, at: -1, most: this.hp(f) });
        this.go(f, 'camp');
        f.t = -3;
      }
      if (this.hp(f) <= 0) {
        const fell = !f.down;
        f.down += dt;
        if (fell) this.told.push({ kind: 'felled', id: f.id });
        if (fell && f.kind === 8) this.realm.befriend(wyrmOf(f));
        if (fell && f.camp < CAMPS.length && this.foes.every((o) => o.camp !== f.camp || o.down)) this.told.push({ kind: 'camp', id: f.camp });
        f.at = -1;
        continue;
      }
      f.t += dt;
      // (left alone, a wyrm licks its wounds: it is beaten in one fight or not at all)
      if (host && f.kind === 8 && f.state === 'camp' && f.t > 8 && this.hp(f) < f.most) {
        this.realm.evenOut(f.id);
        this.realm.mendCamp(f.camp, f.id);
        f.roused = false;
        f.hoods = 7;
      }
      if (host) this.think(f, dt, who);
    }
  }

  /** Whoever's blow this foe has felt since last time, if they stand near enough to have pushed it. */
  private striker(f: Foe, who: Target[]): Target | null {
    const i = f.id * PER_FOE;
    let by: Target | null = null;
    for (const p of who) if (p.slot >= 0 && this.realm.dealt(f.id, p.slot) > this.dealt[i + p.slot] && Math.hypot(p.x - f.x, p.z - f.z) < KICK_FROM) by = p;
    for (let s = 0; s < 3; s++) this.dealt[i + s] = this.realm.dealt(f.id, s);
    return by;
  }
  /** How many of its seven heads still stand up. */
  hoods(f: Foe): number {
    return Math.ceil((7 * this.hp(f)) / f.most);
  }
  /** A wyrm below half its strength: quicker, and in pairs of blows. */
  angry(f: Foe): boolean {
    return f.kind === 8 && this.hp(f) * 2 < f.most;
  }
  /** What a blow has done to a wyrm: a hood goes down, and with it whatever he was winding up; at half its strength it stops to roar. */
  private humbled(f: Foe, host: boolean): void {
    const hoods = this.hoods(f),
      bows = hoods < f.hoods && WYRMS[wyrmOf(f)].kind === 'naga',
      roars = this.angry(f) && !f.roused;
    f.hoods = hoods;
    f.roused = this.angry(f);
    if (bows) this.told.push({ kind: 'hood', id: f.id });
    if (roars) this.told.push({ kind: 'roused', id: f.id });
    if (!host || !(roars || bows) || (f.state === 'strike' && !roars)) return;
    this.go(f, 'reel');
    f.daze = roars ? 1.6 : 0.6;
  }
  private go(f: Foe, s: State): void {
    f.state = s;
    f.t = 0;
  }
  private think(f: Foe, dt: number, who: Target[]): void {
    const camp = home(f.camp),
      spell = SPELL[f.state];
    if (spell) return void (f.t > spell && this.go(f, f.state === 'lifted' ? 'reel' : 'chase'));
    if (this.open(f)) return void (f.state !== 'reel' && this.go(f, 'reel'));
    let best: Target | null = null,
      near = f.fury > 0 ? 60 : f.kind === 8 ? (f.state === 'camp' ? 21 : 40) : f.state === 'camp' ? 15 : 24;
    const sight = near,
      was = f.at;
    this.ring.length = 0;
    for (const p of who) {
      const d = Math.hypot(p.x - f.x, p.z - f.z);
      if (p.down || p.hidden || (p.small && d > 4) || Math.hypot(p.x - camp.x, p.z - camp.z) > (f.fury > 0 ? HUNT + 14 : roam(f) + 6) || Math.abs(p.y - ground(f.x, f.z)) > 5) continue;
      if (d < sight) this.ring.push(p);
      if (d < near) (near = d), (best = p);
    }
    if (f.kind === 8 && this.ring.length === 1 && f.state !== 'camp' && this.ring[0].slot >= 0) this.realm.evenOut(f.id, this.ring[0].slot);
    // A wyrm looks at one of you for a round of its blows, then at the next: each has a turn to dodge, and turns to strike.
    if (f.kind === 8 && this.ring.length > 1) {
      const kept = f.state === 'wind' || f.state === 'strike' ? this.ring.find((p) => p.slot === was) : undefined,
        round = Math.floor(f.blow / WYRMS[wyrmOf(f)].blows.length);
      best = kept ?? this.ring.sort((a, b) => a.slot - b.slot)[round % this.ring.length];
      near = Math.hypot(best.x - f.x, best.z - f.z);
    }
    if (this.echo && Math.hypot(this.echo.x - f.x, this.echo.z - f.z) < 24) (best = this.echo), (near = Math.hypot(best.x - f.x, best.z - f.z));
    f.at = best?.slot ?? -1;
    const committed = f.state === 'wind' || f.state === 'strike' || f.state === 'after' || f.state === 'reel';
    if (!best && !committed) {
      const d = Math.hypot(f.hx - f.x, f.hz - f.z);
      if (f.kind === 8 && f.state === 'camp') return this.prowl(f, dt);
      if (d < 0.4) return void (f.state !== 'camp' && this.go(f, 'camp'));
      if (f.state !== 'home') this.go(f, 'home');
      f.face = Math.atan2(f.hx - f.x, f.hz - f.z);
      return this.walk(f, f.hx - f.x, f.hz - f.z, 3, dt);
    }
    // (a leap or an arrow keeps its line at the last, so that a step aside is enough)
    const set = f.state === 'wind' && this.charge(f) > 0.75 && ['leap', 'arrow'].includes(this.shape(f));
    if (best && f.state !== 'strike' && f.state !== 'reel' && !set) {
      const to = Math.atan2(best.x - f.x, best.z - f.z) - f.face;
      f.face += Math.atan2(Math.sin(to), Math.cos(to)) * (1 - Math.exp(-(f.state === 'wind' ? 5 : 9) * dt));
    }
    switch (f.state) {
      case 'camp':
      case 'home':
        if (f.t < 0) return;
        // a champion lets you make ready first
        if (great(f) && f.state === 'camp' && f.t < 2.5) return;
        // one sees you, and they all know
        for (const o of this.foes) if (o.camp === f.camp && (o.state === 'camp' || o.state === 'home')) this.go(o, 'chase');
        return;
      case 'chase': {
        const p = best!,
          dx = p.x - f.x,
          dz = p.z - f.z,
          // Only one comes at each of you at a time; the others circle and wait their turn.
          // (Bows have a turn of their own.)
          turn = f.kind !== 7 && !this.foes.some((o) => o !== f && o.at === f.at && (o.kind === 1) === (f.kind === 1) && (o.state === 'wind' || o.state === 'strike' || (o.state === 'after' && this.chains(o)))) && f.t > (f.kind === 1 ? 1.1 : 0.5) + (f.id % 3) * 0.35,
          reach = this.reaches(f),
          keep = turn && f.kind !== 1 ? reach * 0.72 : WAIT[f.kind];
        if (turn && near < reach * 0.9) {
          // (a pair that was broken off is not taken up at its quick second half)
          if (f.kind !== 4 && this.chains(f)) f.blow++;
          return this.go(f, 'wind');
        }
        const s = f.id % 2 ? 1 : -1;
        if (near > keep + 0.4) this.walk(f, dx, dz, f.kind === 8 ? (this.angry(f) ? 9 : 7.2) : near > 8 ? 5.4 : 3.8, dt);
        else if (near < keep - 0.6) this.walk(f, -dx, -dz, f.kind === 7 ? 3.2 : 2.4, dt);
        else this.walk(f, -dz * s, dx * s, f.kind === 6 ? 4.2 : 1.5, dt);
        return;
      }
      case 'wind':
        if (f.t < this.windOf(f)) return;
        f.blow++;
        return this.go(f, 'strike');
      case 'strike':
        {
          const shape = this.shape(f);
          if (shape !== 'arrow' && shape !== 'wave') this.walk(f, Math.sin(f.face), Math.cos(f.face), RUNS[shape], dt);
          if (f.t > this.lasts(f)) this.go(f, 'after');
        }
        return;
      case 'after':
        // one blow leads into the next, unless whoever it was meant for has gone
        if (this.chains(f) && f.t > 0.3 && (great(f) || near < REACH[f.kind] * 1.7)) this.go(f, 'wind');
        else if (f.t > REST[f.kind] * (this.angry(f) ? 0.8 : 1)) this.go(f, 'chase');
        return;
      case 'reel':
        if (f.t < f.daze) return;
        f.daze = REEL;
        this.go(f, 'chase');
    }
  }
  /** With nobody to fight, it goes round and round before the town, where everyone can see it. */
  private prowl(f: Foe, dt: number): void {
    const a = Math.atan2(f.z - f.hz, f.x - f.hx) + 0.35,
      x = f.hx + Math.cos(a) * 11 - f.x,
      z = f.hz + Math.sin(a) * 11 - f.z,
      to = Math.atan2(x, z) - f.face;
    f.face += Math.atan2(Math.sin(to), Math.cos(to)) * (1 - Math.exp(-2.5 * dt));
    this.walk(f, x, z, 2.6, dt);
  }
  /** From how near its next blow is worth trying. */
  private reaches(f: Foe): number {
    return f.kind === 8 ? REACHES_FOR[this.pattern(f, f.blow + 1)] : REACH[f.kind];
  }
  private pattern(f: Foe, n: number): Shape {
    const { blows } = WYRMS[wyrmOf(f)];
    return blows[n % blows.length];
  }
  private walk(f: Foe, dx: number, dz: number, speed: number, dt: number): void {
    const l = Math.hypot(dx, dz);
    if (l < 1e-3) return;
    let x = f.x + (dx / l) * speed * dt,
      z = f.z + (dz / l) * speed * dt;
    // room for one another, and never far from the fire
    for (const o of this.foes) {
      if (o === f || o.camp !== f.camp || o.down) continue;
      const d = Math.hypot(x - o.x, z - o.z);
      if (d > 0.01 && d < 1.3) {
        x += ((x - o.x) / d) * (1.3 - d) * 0.5;
        z += ((z - o.z) / d) * (1.3 - d) * 0.5;
      }
    }
    for (const t of TENTS) {
      if (t.camp !== f.camp) continue;
      const d = outside(t.solid, x, z, this.n);
      if (d < 0.6) {
        // round it, not into it
        x += this.n.nx * (0.6 - d);
        z += this.n.nz * (0.6 - d);
      }
    }
    if (f.camp >= BAND || f.fury > 0) for (const s of this.realm.towns) {
      if (Math.abs(s.x - x) > 9 || Math.abs(s.z - z) > 9) continue;
      const d = outside(s, x, z, this.n);
      if (d < 0.7) (x += this.n.nx * (0.7 - d)), (z += this.n.nz * (0.7 - d));
    }
    for (const set of this.realm.stones)
      for (const s of set) {
        const d = outside(s, x, z, this.n);
        if (d < 0.5) {
          x += this.n.nx * (0.5 - d);
          z += this.n.nz * (0.5 - d);
        }
      }
    const c = home(f.camp),
      out = Math.hypot(x - c.x, z - c.z),
      // (one that ran out after an archer walks home again)
      far = f.fury > 0 ? HUNT : Math.max(roam(f), Math.hypot(f.x - c.x, f.z - c.z)),
      k = out > far ? far / out : 1;
    if (out > CAMP_R && ground(x, z) < -0.6) return;
    f.x = c.x + (x - c.x) * k;
    f.z = c.z + (z - c.z) * k;
  }

  /** Whether a weapon can open it again: a champion learns, and only a perfect dodge does so twice running. */
  opens(f: Foe): boolean {
    return !great(f) || this.realm.sinceOpen(f.id) > OPEN_FOR + 6;
  }
  /** Knocked aside by a motorbike: the light ones only.
   * shortcut: a guest's shove is undone by the host's next word, send it if that looks wrong. */
  shove(f: Foe, vx: number, vz: number): void {
    if (f.kind !== 2 && !great(f) && f.kind !== 5) this.walk(f, vx, vz, 24, 0.1);
  }
  /** Local blows apply damage here. When receiving a friend's shockwave,
   * the host supplies only the movement, as damage is already shared. */
  shockwave(x: number, y: number, z: number, radius: number, hit?: (f: Foe) => void): void {
    for (const f of this.foes) {
      if (f.down) continue;
      const dx = f.x - x, dz = f.z - z, d = Math.hypot(dx, dz);
      if (d > radius + girthOf(f) || Math.abs(this.realm.floor(f.x, f.z) - y) > 1.5 || this.hid(f, x, z)) continue;
      hit?.(f);
      if (f.kind === 2 || great(f) || f.kind === 5 || this.guarded(f, x, z)) continue;
      // On a direct hit there is no radial direction. Knock them backwards.
      const speed = 8 + 5 * Math.max(0, radius - d);
      this.kicks.set(f, d < 0.01 ? { dx: -Math.sin(f.face), dz: -Math.cos(f.face), speed } : { dx, dz, speed });
    }
  }
  /** A lasting gift was used here. Only the host says what it does to the doubts. */
  cast(power: number, x: number, z: number, reach: number): void {
    const to = ({ 0: 'reel', 1: 'calm', 5: 'held', 9: 'lifted', 19: 'reel' } as Record<number, State>)[power];
    if (power === 12) this.echo = { slot: -1, x, y: ground(x, z), z, down: false, left: 6 };
    if (!to) return;
    for (const f of this.foes) {
      if (f.down || Math.hypot(f.x - x, f.z - z) > reach || (f.kind === 8 && to !== 'reel')) continue; // (nobody lifts a dragon)
      this.go(f, to);
      if (f.kind === 8) continue;
      const d = Math.hypot(f.x - x, f.z - z);
      if (!power) this.walk(f, f.x - x, f.z - z, 6, 1);
      else if (power === 19 && d > 2.4) this.walk(f, x - f.x, z - f.z, d - 2.2, 1);
    }
  }
  /** Whether the blow now coming (or landing) falls all round. Jump over it, or be elsewhere. */
  slams(f: Foe): boolean {
    return this.shape(f) === 'slam';
  }
  /** The number of the blow now coming, or landing. */
  private nth(f: Foe): number {
    return f.state === 'wind' ? f.blow + 1 : f.blow;
  }
  /** Whether another blow follows this one at once: a champion's come in threes; a sword's or a spear's second leads into its third. */
  private chains(f: Foe): boolean {
    if (f.kind === 8) return this.angry(f) && f.blow % 2 === 1; // (angrier at half its strength)
    return f.kind === 4 ? f.blow % 3 > 0 : (f.kind === 0 || f.kind === 3) && f.blow % 3 === 2;
  }
  /** How the blow now coming (or landing) is swung: 0 straight, down or forward; 1 across; 2 back again. */
  style(f: Foe): 0 | 1 | 2 {
    const n = this.nth(f) % 3;
    if (f.kind === 8) return this.shape(f) === 'sweep' ? (this.nth(f) % 2 ? 1 : 2) : 0;
    if (f.kind === 0) return n === 2 ? 1 : n ? 0 : 2;
    if (f.kind === 4) return n as 0 | 1 | 2;
    return f.kind === 3 && !n ? 1 : f.kind === 2 && this.nth(f) % 2 === 0 ? 1 : 0;
  }
  /** What the blow now coming (or landing) looks like. Every third of a champion's is its great one: three kinds of champion, three kinds of blow. */
  shape(f: Foe): Shape {
    if (f.kind === 8) return this.pattern(f, this.nth(f));
    if (f.kind === 4) return this.nth(f) % 3 ? 'cut' : GREAT[f.camp % 3];
    return f.kind === 1 ? 'arrow' : f.kind === 5 ? 'wave' : f.kind === 6 ? 'leap' : this.style(f) ? 'sweep' : 'cut';
  }
  /** Whether it costs two hearts. */
  heavy(f: Foe): boolean {
    return f.kind === 2 || f.kind === 5 || (f.kind === 4 && this.shape(f) !== 'cut') || (f.kind === 8 && ['slam', 'leap', 'wave'].includes(this.shape(f)));
  }
  /** The murmurer whose bell guards this one, if any stands near. Strike the bell-ringer, and the guard is gone. */
  warder(f: Foe): Foe | null {
    if (f.kind === 7) return null;
    for (const o of this.foes) if (o.kind === 7 && o.camp === f.camp && !o.down && o.state !== 'reel' && !SPELL[o.state] && !this.open(o) && Math.hypot(o.x - f.x, o.z - f.z) < WARD) return o;
    return null;
  }
  /** Whether a tent stands between a doubt and this place. */
  hid(f: Foe, x: number, z: number): boolean {
    const dx = x - f.x,
      dz = z - f.z,
      l = dx * dx + dz * dz || 1;
    return TENTS.some(({ camp, solid }) => {
      const u = ((solid.x - f.x) * dx + (solid.z - f.z) * dz) / l;
      return camp === f.camp && u > 0 && u < 1 && Math.hypot(f.x + dx * u - solid.x, f.z + dz * u - solid.z) < TENT_R - 0.3;
    });
  }
  private windOf(f: Foe): number {
    // angrier at half its strength; quicker between linked blows
    return WIND[f.kind] * (f.kind === 4 ? (this.hp(f) * 2 < STAMINA_OF[4] ? 0.72 : 1) * (f.blow % 3 && this.shape(f) === 'cut' ? 0.65 : 1) : this.chains(f) ? 0.7 : 1);
  }
  /** 0 → 1 as a blow is wound up. */
  charge(f: Foe): number {
    return f.state === 'wind' ? Math.min(1, f.t / this.windOf(f)) : 0;
  }
  /** Seconds to impact, including the quicker swings inside a chain. */
  windLeft(f: Foe): number {
    return f.state === 'wind' ? Math.max(0, this.windOf(f) - f.t) : Infinity;
  }
  /** How long the blow now landing lasts, and how fast it runs. */
  lasts(f: Foe): number {
    const shape = this.shape(f),
      thunder = this.breath(f) === 2;
    return LASTS[shape] * (great(f) && shape === 'wave' ? 1.6 : 1) + (thunder && shape === 'wave' ? ECHO : 0) - (thunder && shape === 'arrow' ? LASTS.arrow * (1 - 1 / BOLT) : 0);
  }
  runs(f: Foe): number {
    const shape = this.shape(f);
    return RUNS[shape] * (shape === 'arrow' && this.breath(f) === 2 ? BOLT : 1);
  }
  /** Which wyrm's breath: 0 venom, 1 fire, 2 lightning; −1 for anybody else. */
  private breath(f: Foe): number {
    return f.kind === 8 ? wyrmOf(f) : -1;
  }
  /** Which ways its shot goes, from where it faces. */
  lanes(f: Foe): number {
    return this.breath(f) === 0 && !this.angry(f) ? LANES.length : 1;
  }
  /** Half the width of a leap or a shot, so far along its line. */
  half(f: Foe, along: number): number {
    return 0.6 + girthOf(f) * 0.4 + (this.breath(f) === 1 && this.shape(f) === 'arrow' ? along * SPREAD : 0);
  }
  /** Whether this foe's blow is landing on someone standing here. */
  lands(f: Foe, x: number, y: number, z: number, more = 0): boolean {
    const d = Math.hypot(x - f.x, z - f.z),
      shape = this.shape(f),
      going = f.state === 'strike',
      run = this.runs(f) * f.t;
    if (shape === 'wave') return going ? (Math.abs(d - run) < 0.7 + more * 0.5 || (this.breath(f) === 2 && f.t > ECHO && Math.abs(d - run + RUNS.wave * ECHO) < 0.7 + more * 0.5)) && y - ground(x, z) < 0.8 : d < REACH[f.kind] + more;
    if (shape === 'leap' || shape === 'arrow') {
      if (y - ground(x, z) > 1.7) return false;
      if (going && shape === 'leap') return d < 1.35 + girthOf(f) * 0.6 + more;
      for (let i = this.lanes(f) * +(shape === 'arrow') || 1; i--; ) {
        const way = f.face + LANES[i],
          along = (x - f.x) * Math.sin(way) + (z - f.z) * Math.cos(way),
          side = Math.abs((x - f.x) * Math.cos(way) - (z - f.z) * Math.sin(way)),
          half = this.half(f, along) + more * 0.3;
        if (going ? side < half && Math.abs(along - run) < 1.2 + more && !this.hid(f, x, z) : along > 0 && along < RUNS[shape] * LASTS[shape] && side < half + 0.3) return true;
      }
      return false;
    }
    if (shape === 'slam') return d < slamOf(f) + more && Math.abs(y - ground(f.x, f.z)) < 1.2;
    return !this.hid(f, x, z) && d < REACH[f.kind] + more && Math.abs(y - ground(f.x, f.z)) < 1.8 && (d < 0.8 || ((x - f.x) * Math.sin(f.face) + (z - f.z) * Math.cos(f.face)) / d > (shape === 'sweep' ? 0 : 0.6));
  }
  /** A captain's guard: only from behind, or once opened. A murmurer's: from every side, while it rings. */
  guarded(f: Foe, x: number, z: number): boolean {
    if (!this.open(f) && !SPELL[f.state] && this.warder(f)) return true;
    // (every other champion guards its front as a captain does)
    if ((f.kind !== 2 && !(f.kind === 4 && f.camp % 2)) || this.open(f) || SPELL[f.state]) return false;
    const d = Math.hypot(x - f.x, z - f.z) || 1;
    return ((x - f.x) * Math.sin(f.face) + (z - f.z) * Math.cos(f.face)) / d > -0.2;
  }

  // ── from host to friends ───────────────────────────────────────────────
  /** Those on the move: number, place, facing, state, time in it, blow, and whom they are after. */
  report(): number[] {
    const out: number[] = [];
    for (const f of this.foes) if (!f.down && (f.state !== 'camp' || f.kind === 8)) out.push(f.id, Math.round(f.x * 100) / 100, Math.round(f.z * 100) / 100, Math.round(f.face * 100) / 100, STATES.indexOf(f.state), Math.round(f.t * 100) / 100, f.blow, f.at);
    return out;
  }
  hear(v: number[]): void {
    if (v.length % 8 || !v.every(Number.isFinite)) return;
    const away = new Set<number>();
    for (let i = 0; i < v.length; i += 8) {
      const f = this.foes[v[i]],
        state = STATES[v[i + 4]];
      if (!f || !state || !Number.isInteger(v[i + 6]) || v[i + 6] < 0 || Math.hypot(v[i + 1], v[i + 2]) > 1e4) continue;
      away.add(f.id);
      const far = Math.hypot(v[i + 1] - f.x, v[i + 2] - f.z) > 4;
      f.x += (v[i + 1] - f.x) * (far ? 1 : 0.6);
      f.z += (v[i + 2] - f.z) * (far ? 1 : 0.6);
      f.face = v[i + 3];
      f.state = state;
      f.t = v[i + 5];
      f.blow = v[i + 6];
      f.at = v[i + 7];
    }
    for (const f of this.foes)
      if (!away.has(f.id) && !f.down) {
        f.state = 'camp';
        f.at = -1;
        f.x = f.hx;
        f.z = f.hz;
      }
  }
}
