import { ground } from './Land';
import type { Realm } from './Realm';
import { drum, outside, type Solid } from './Solid';

/** Where Saṃśaya's doubts have set up camp, and who stands there: 0 a sword, 3 a spear, 2 a captain. */
export const CAMPS: { name: string; x: number; z: number; who: Rank[] }[] = [
  { name: 'The camp by the east road', x: 95, z: 22, who: [0, 0, 3] },
  { name: 'The camp under the west hill', x: -98, z: -46, who: [0, 3, 2] },
  { name: 'The camp on the snow road', x: -130, z: -95, who: [0, 0, 3, 2] },
  { name: 'The camp of the north shore', x: 175, z: -175, who: [0, 3, 3, 2] },
  { name: 'The camp past the oasis', x: 190, z: 165, who: [0, 0, 3, 3, 2] },
  { name: 'The camp at the south end', x: -80, z: 245, who: [0, 0, 3, 2, 2] },
];
export type Rank = 0 | 2 | 3;
export const CAMP_R = 24;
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
export const STAMINA_OF: Record<Rank, number> = { 0: 6, 3: 6, 2: 12 };
/** Wind-up you can read, the blow itself, and the breath after it, by rank. */
const WIND: Record<Rank, number> = { 0: 0.7, 3: 0.85, 2: 1 };
const REACH: Record<Rank, number> = { 0: 2.3, 3: 3.1, 2: 2.8 };
const BLOW = 0.22;
/** How long a perfect dodge leaves one open. */
export const OPEN_FOR = 2.4;
export const PER_FOE = 4;

export const STATES = ['camp', 'chase', 'wind', 'strike', 'after', 'reel', 'home'] as const;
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
}

export const FOES: { camp: number; kind: Rank; x: number; z: number }[] = CAMPS.flatMap((c, camp) =>
  c.who.map((kind, i) => {
    const a = (i / c.who.length) * Math.PI * 2 + camp;
    return { camp, kind, x: c.x + Math.cos(a) * 4.5, z: c.z + Math.sin(a) * 4.5 };
  })
);

/**
 * The doubts. What hurts them lives in the realm's growing marks (each player adds up their own blows), so friends
 * striking together always count. Where they walk is decided by one player, the host, and told to the rest.
 */
export class Camps {
  readonly foes: Foe[] = FOES.map((f, id) => ({ id, camp: f.camp, kind: f.kind, hx: f.x, hz: f.z, x: f.x, z: f.z, face: id, state: 'camp', t: 0, blow: 0, at: -1, down: 0, hurt: 0, steady: 0, seen: 0 }));
  told: { kind: 'felled' | 'camp'; id: number }[] = [];

  private n = { nx: 0, nz: 0 };

  constructor(private realm: Realm) {}

  hp(f: Foe): number {
    return Math.max(0, STAMINA_OF[f.kind] - this.realm.harm(f.id));
  }
  open(f: Foe): boolean {
    return this.realm.opened(f.id);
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
    for (const f of this.foes) {
      const harm = this.realm.harm(f.id);
      f.hurt = Math.max(0, f.hurt - dt);
      f.steady -= dt;
      if (harm > f.seen) {
        f.seen = harm;
        f.hurt = 0.16;
        if (host && this.hp(f) > 0 && (this.open(f) || (f.kind !== 2 && f.steady <= 0))) {
          this.go(f, 'reel');
          f.steady = 1.6;
        }
        if (f.state === 'camp') this.go(f, 'chase');
      }
      if (this.hp(f) <= 0) {
        const fell = !f.down;
        f.down += dt;
        if (fell) this.told.push({ kind: 'felled', id: f.id });
        if (fell && this.foes.every((o) => o.camp !== f.camp || o.down)) this.told.push({ kind: 'camp', id: f.camp });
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
    const camp = CAMPS[f.camp];
    if (this.open(f)) return void (f.state !== 'reel' && this.go(f, 'reel'));
    let best: Target | null = null,
      near = f.state === 'camp' ? 15 : 24;
    for (const p of who) {
      const d = Math.hypot(p.x - f.x, p.z - f.z);
      if (p.down || Math.hypot(p.x - camp.x, p.z - camp.z) > CAMP_R + 6 || Math.abs(p.y - ground(f.x, f.z)) > 5) continue;
      if (d < near) (near = d), (best = p);
    }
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
        if (f.t < WIND[f.kind]) return;
        f.blow++;
        return this.go(f, 'strike');
      case 'strike':
        this.walk(f, Math.sin(f.face), Math.cos(f.face), 5, dt);
        if (f.t > BLOW) this.go(f, 'after');
        return;
      case 'after':
        if (f.t > (f.kind === 2 ? 1.1 : 0.85)) this.go(f, 'chase');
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
    const c = CAMPS[f.camp],
      out = Math.hypot(x - c.x, z - c.z),
      k = out > CAMP_R ? CAMP_R / out : 1;
    f.x = c.x + (x - c.x) * k;
    f.z = c.z + (z - c.z) * k;
  }

  /** 0 → 1 as a blow is wound up. */
  charge(f: Foe): number {
    return f.state === 'wind' ? Math.min(1, f.t / WIND[f.kind]) : 0;
  }
  /** Whether this foe's blow is landing on someone standing here. */
  lands(f: Foe, x: number, y: number, z: number, more = 0): boolean {
    const d = Math.hypot(x - f.x, z - f.z);
    return d < REACH[f.kind] + more && Math.abs(y - ground(f.x, f.z)) < 1.8 && (d < 0.8 || ((x - f.x) * Math.sin(f.face) + (z - f.z) * Math.cos(f.face)) / d > 0.45);
  }
  /** A captain's guard: only from behind, or once opened. */
  guarded(f: Foe, x: number, z: number): boolean {
    if (f.kind !== 2 || this.open(f)) return false;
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
