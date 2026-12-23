import { ground } from './Land';
import { CAMPS, CAMP_R, type Rank } from './Sites';
import { CHAMPIONS } from './Deeds';
import { BANDS } from './Journey';
export { CAMPS, CAMP_R, type Rank };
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
export const STAMINA_OF: Record<Rank, number> = { 0: 6, 3: 6, 2: 12, 4: 34 };
/** Wind-up you can read, the blow itself, and the breath after it, by rank. */
const WIND: Record<Rank, number> = { 0: 0.7, 3: 0.85, 2: 1, 4: 0.95 };
const REACH: Record<Rank, number> = { 0: 2.3, 3: 3.1, 2: 2.8, 4: 3.3 };
const BLOW = 0.22;
/** How long a perfect dodge leaves one open. */
export const OPEN_FOR = 2.4;
export const PER_FOE = 4;
const ASLEEP = 1e6;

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
const home = (camp: number): { x: number; z: number } => CAMPS[camp] ?? CHAMPIONS[camp - CAMPS.length] ?? BANDS[camp - BAND];
/** Every third blow of a champion's falls all round it. */
const SLAM = 4.8;

/**
 * The doubts. What hurts them lives in the realm's growing marks (each player adds up their own blows), so friends
 * striking together always count. Where they walk is decided by one player, the host, and told to the rest.
 */
export class Camps {
  readonly foes: Foe[] = FOES.map((f, id) => ({ id, camp: f.camp, kind: f.kind, hx: f.x, hz: f.z, x: f.x, z: f.z, face: id, state: 'camp', t: 0, blow: 0, at: -1, down: 0, hurt: 0, steady: 0, seen: 0 }));
  told: { kind: 'felled' | 'camp'; id: number }[] = [];

  /** A sound left behind, which they take for you. */
  echo: (Target & { left: number }) | null = null;
  private n = { nx: 0, nz: 0 };

  constructor(private realm: Realm) {}

  hp(f: Foe): number {
    return Math.max(0, STAMINA_OF[f.kind] - this.realm.harm(f.id));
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
    for (let c = 0; c < CAMPS.length; c++) n += +this.cleared(c);
    return n;
  }
  /** After a save is read: the fallen are simply gone. */
  settle(): void {
    for (const f of this.foes) {
      f.seen = this.realm.harm(f.id);
      f.down = this.hp(f) <= 0 ? 99 : 0;
    }
  }

  update(dt: number, who: Target[], host: boolean): void {
    if (this.echo && (this.echo.left -= dt) <= 0) this.echo = null;
    for (const f of this.foes) {
      if (f.camp >= CAMPS.length) {
        const c = CHAMPIONS[f.camp - CAMPS.length],
          awake = c ? this.realm.deed === c.deed : this.realm.beat === BANDS[f.camp - BAND].beat;
        if (!awake && !f.down) f.down = ASLEEP;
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
        if (host && this.hp(f) > 0 && f.state !== 'held' && f.state !== 'lifted' && (this.open(f) || f.state === 'calm' || (f.kind !== 2 && f.kind !== 4 && f.steady <= 0))) {
          this.go(f, 'reel');
          f.steady = 1.6;
        }
        if (f.state === 'camp') this.go(f, 'chase');
      }
      if (this.hp(f) <= 0) {
        const fell = !f.down;
        f.down += dt;
        if (fell) this.told.push({ kind: 'felled', id: f.id });
        if (fell && f.camp < CAMPS.length && this.foes.every((o) => o.camp !== f.camp || o.down)) this.told.push({ kind: 'camp', id: f.camp });
        f.at = -1;
        continue;
      }
      f.t += dt;
      if (host) this.think(f, dt, who);
    }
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
      near = f.state === 'camp' ? 15 : 24;
    for (const p of who) {
      const d = Math.hypot(p.x - f.x, p.z - f.z);
      if (p.down || p.hidden || (p.small && d > 4) || Math.hypot(p.x - camp.x, p.z - camp.z) > CAMP_R + 6 || Math.abs(p.y - ground(f.x, f.z)) > 5) continue;
      if (d < near) (near = d), (best = p);
    }
    if (this.echo && Math.hypot(this.echo.x - f.x, this.echo.z - f.z) < 24) (best = this.echo), (near = Math.hypot(best.x - f.x, best.z - f.z));
    f.at = best?.slot ?? -1;
    const committed = f.state === 'wind' || f.state === 'strike' || f.state === 'after' || f.state === 'reel';
    if (!best && !committed) {
      const d = Math.hypot(f.hx - f.x, f.hz - f.z);
      if (d < 0.4) return void (f.state !== 'camp' && this.go(f, 'camp'));
      if (f.state !== 'home') this.go(f, 'home');
      f.face = Math.atan2(f.hx - f.x, f.hz - f.z);
      return this.walk(f, f.hx - f.x, f.hz - f.z, 3, dt);
    }
    if (best && f.state !== 'strike' && f.state !== 'reel') {
      const to = Math.atan2(best.x - f.x, best.z - f.z) - f.face;
      f.face += Math.atan2(Math.sin(to), Math.cos(to)) * (1 - Math.exp(-(f.state === 'wind' ? 5 : 9) * dt));
    }
    switch (f.state) {
      case 'camp':
      case 'home':
        // a champion lets you make ready first
        if (f.kind === 4 && f.state === 'camp' && f.t < 2.5) return;
        // one sees you, and they all know
        for (const o of this.foes) if (o.camp === f.camp && (o.state === 'camp' || o.state === 'home')) this.go(o, 'chase');
        return;
      case 'chase': {
        const p = best!,
          dx = p.x - f.x,
          dz = p.z - f.z,
          // Only one comes at each of you at a time; the others circle and wait their turn.
          turn = !this.foes.some((o) => o !== f && o.at === f.at && (o.state === 'wind' || o.state === 'strike')) && f.t > 0.5 + (f.id % 3) * 0.35,
          keep = turn ? REACH[f.kind] * 0.72 : 4.6;
        if (turn && near < REACH[f.kind] * 0.85) return this.go(f, 'wind');
        const s = f.id % 2 ? 1 : -1;
        if (near > keep + 0.4) this.walk(f, dx, dz, near > 8 ? 5.4 : 3.8, dt);
        else if (near < keep - 0.6) this.walk(f, -dx, -dz, 2.4, dt);
        else this.walk(f, -dz * s, dx * s, 1.5, dt);
        return;
      }
      case 'wind':
        if (f.t < this.windOf(f)) return;
        f.blow++;
        return this.go(f, 'strike');
      case 'strike':
        this.walk(f, Math.sin(f.face), Math.cos(f.face), 5, dt);
        if (f.t > BLOW) this.go(f, 'after');
        return;
      case 'after':
        // a champion's blows come in threes
        if (f.kind === 4 && f.blow % 3 && f.t > 0.3) this.go(f, 'wind');
        else if (f.t > (f.kind === 4 ? 1.5 : f.kind === 2 ? 1.1 : 0.85)) this.go(f, 'chase');
        return;
      case 'reel':
        if (f.t > 0.45) this.go(f, 'chase');
    }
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
    if (f.camp >= BAND) for (const s of this.realm.towns) {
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
      k = out > CAMP_R ? CAMP_R / out : 1;
    f.x = c.x + (x - c.x) * k;
    f.z = c.z + (z - c.z) * k;
  }

  /** A lasting gift was used here. Only the host says what it does to the doubts. */
  cast(power: number, x: number, z: number, reach: number): void {
    const to = ({ 0: 'reel', 1: 'calm', 5: 'held', 9: 'lifted', 19: 'reel' } as Record<number, State>)[power];
    if (power === 12) this.echo = { slot: -1, x, y: ground(x, z), z, down: false, left: 6 };
    if (!to) return;
    for (const f of this.foes) {
      if (f.down || Math.hypot(f.x - x, f.z - z) > reach) continue;
      this.go(f, to);
      const d = Math.hypot(f.x - x, f.z - z);
      if (!power) this.walk(f, f.x - x, f.z - z, 6, 1);
      else if (power === 19 && d > 2.4) this.walk(f, x - f.x, z - f.z, d - 2.2, 1);
    }
  }
  /** Whether the blow now coming (or landing) falls all round. Jump over it, or be elsewhere. */
  slams(f: Foe): boolean {
    return f.kind === 4 && (f.state === 'wind' ? f.blow + 1 : f.blow) % 3 === 0;
  }
  private windOf(f: Foe): number {
    // angrier at half its strength; quicker between linked blows
    return WIND[f.kind] * (f.kind === 4 ? (this.hp(f) * 2 < STAMINA_OF[4] ? 0.72 : 1) * (f.blow % 3 && !this.slams(f) ? 0.65 : 1) : 1);
  }
  /** 0 → 1 as a blow is wound up. */
  charge(f: Foe): number {
    return f.state === 'wind' ? Math.min(1, f.t / this.windOf(f)) : 0;
  }
  /** Whether this foe's blow is landing on someone standing here. */
  lands(f: Foe, x: number, y: number, z: number, more = 0): boolean {
    const d = Math.hypot(x - f.x, z - f.z);
    if (this.slams(f)) return d < SLAM + more && Math.abs(y - ground(f.x, f.z)) < 1.2;
    return d < REACH[f.kind] + more && Math.abs(y - ground(f.x, f.z)) < 1.8 && (d < 0.8 || ((x - f.x) * Math.sin(f.face) + (z - f.z) * Math.cos(f.face)) / d > 0.45);
  }
  /** A captain's guard: only from behind, or once opened. */
  guarded(f: Foe, x: number, z: number): boolean {
    // (every other champion guards its front as a captain does)
    if ((f.kind !== 2 && !(f.kind === 4 && f.camp % 2)) || this.open(f) || SPELL[f.state]) return false;
    const d = Math.hypot(x - f.x, z - f.z) || 1;
    return ((x - f.x) * Math.sin(f.face) + (z - f.z) * Math.cos(f.face)) / d > -0.2;
  }

  // ── from host to friends ───────────────────────────────────────────────
  /** Those on the move: number, place, facing, state, time in it, blow, and whom they are after. */
  report(): number[] {
    const out: number[] = [];
    for (const f of this.foes) if (!f.down && f.state !== 'camp') out.push(f.id, Math.round(f.x * 100) / 100, Math.round(f.z * 100) / 100, Math.round(f.face * 100) / 100, STATES.indexOf(f.state), Math.round(f.t * 100) / 100, f.blow, f.at);
    return out;
  }
  hear(v: number[]): void {
    if (v.length % 8 || !v.every(Number.isFinite)) return;
    const away = new Set<number>();
    for (let i = 0; i < v.length; i += 8) {
      const f = this.foes[v[i]],
        state = STATES[v[i + 4]];
      if (!f || !state) continue;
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
