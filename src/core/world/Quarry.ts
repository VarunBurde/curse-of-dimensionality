import { SEEDS, STEEDS, FOLK } from './Towns';
import { ASCENT_SITES, SEA, TOWNS, ground, terrainAt } from './Land';
import { CAMPS } from './Sites';
import { outside, type Solid } from './Solid';

/** What may be hunted. (The goats, the steeds, Gaurī and the golden deer are friends, and are not here.) */
export interface Sort {
  name: string;
  hp: number;
  /** How near someone standing still may come, and how fast it goes when it goes. */
  shy: number;
  fast: number;
  /** Turns on you instead of running. */
  fierce?: boolean;
  /** How wide it is to an arrow, and how high its back. */
  girth: number;
  tall: number;
  /** What each hunter takes from it, by the larder's numbers: [thing, how many]. */
  gives: [number, number][];
}
export const SORTS: Sort[] = [
  { name: 'Deer', hp: 3, shy: 7, fast: 11.4, girth: 0.75, tall: 1.6, gives: [[0, 2], [4, 1]] },
  { name: 'Boar', hp: 8, shy: 8, fast: 12.5, fierce: true, girth: 0.8, tall: 1.2, gives: [[1, 3], [4, 1]] },
  { name: 'Hare', hp: 1, shy: 5, fast: 12.2, girth: 0.5, tall: 0.6, gives: [[2, 1]] },
  { name: 'Junglefowl', hp: 1, shy: 4.5, fast: 7.6, girth: 0.5, tall: 0.6, gives: [[3, 1]] },
];
export const BEASTS = ['graze', 'flee', 'warn', 'charge', 'spent', 'dead'] as const;
export type Mood = (typeof BEASTS)[number];
export interface Beast {
  id: number;
  sort: number;
  herd: number;
  hx: number;
  hz: number;
  x: number;
  z: number;
  face: number;
  mood: Mood;
  /** Seconds in this mood. */
  t: number;
  /** Which of its lives this is: hurt done to the last one does not count against the next. */
  life: number;
  hp: number;
  /** Seconds since it was last struck, for the picture. */
  hurt: number;
  speed: number;
}
export interface Hunter {
  x: number;
  y: number;
  z: number;
  /** How fast they are going. */
  speed: number;
  loud?: boolean;
  gone?: boolean;
}

const far = (l: { x: number; z: number }[], x: number, z: number, r: number) => l.every((p) => Math.hypot(p.x - x, p.z - z) > r);
/** Open country: dry, not steep, and away from people, camps and hills of light. */
const wild = (x: number, z: number): boolean =>
  ground(x, z) > SEA + 1.4 && Math.abs(ground(x + 2, z) - ground(x - 2, z)) < 2.2 && Math.abs(ground(x, z + 2) - ground(x, z - 2)) < 2.2 && !TOWNS.some((t) => Math.hypot(x - t.x, z - t.z) < t.r + 10) && !ASCENT_SITES.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + 12) && far(CAMPS, x, z, 30);

/** Where each herd belongs: the same for everyone, spread over the whole land. */
export const HERDS: { sort: number; x: number; z: number; many: number }[] = [];
for (let i = 0; i < 260 && HERDS.length < 34; i++) {
  const a = i * 2.39996,
    r = 62 + 30 * Math.sqrt(i),
    x = Math.cos(a) * r,
    z = Math.sin(a) * r;
  if (Math.hypot(x, z) > 560 || !wild(x, z) || !far(HERDS, x, z, 48) || !far(STEEDS, x, z, 14) || !far(FOLK, x, z, 14) || !far(SEEDS, x, z, 4)) continue;
  const t = terrainAt(x, z),
    n = HERDS.length,
    // (sand and snow have their own: nothing runs there but hares, and what digs)
    sort = t === 'village' ? [0, 2, 3, 0, 1][n % 5] : [2, 1, 2][n % 3];
  HERDS.push({ sort, x, z, many: [4, 1, 3, 4][sort] });
}

/** Nobody nearer than this, and a herd stays where it belongs. */
const AWAKE = 110;
/** How long a carcass lies, and how far everyone must be before another comes. */
const LIES = 90,
  UNSEEN = 55;
export const TAKE = 2.4;

/** The wild game. One player, the host, decides where it runs; each adds up the hurt they did to it themselves. */
export class Quarry {
  readonly beasts: Beast[] = HERDS.flatMap((h, herd) =>
    Array.from({ length: h.many }, (_, i) => ({ sort: h.sort, herd, hx: h.x + Math.cos(i * 2.4) * 2.6 * Math.sqrt(i), hz: h.z + Math.sin(i * 2.4) * 2.6 * Math.sqrt(i), i }))
  ).map((b, id) => ({ id, sort: b.sort, herd: b.herd, hx: b.hx, hz: b.hz, x: b.hx, z: b.hz, face: id * 1.7, mood: 'graze' as Mood, t: (id * 1.3) % 4, life: 0, hp: SORTS[b.sort].hp, hurt: 9, speed: 0 }));
  /** Who has just fallen, for the sounds. */
  readonly fell: Beast[] = [];
  /** Hurt done, by player and beast, and to which life. */
  private done: Map<number, [life: number, harm: number]>[] = [new Map(), new Map(), new Map()];
  /** Whose share I have had. */
  private had = new Map<number, number>();
  private n = { nx: 0, nz: 0 };
  /** Seconds I have been here, and who was in the host's last word. */
  private here = 0;
  private named = new Set<number>();

  constructor(private near: (x: number, z: number) => Solid[]) {}

  /** Those who can be struck. */
  alive(b: Beast): boolean {
    return b.mood !== 'dead';
  }
  strike(b: Beast, by: number, much: number): void {
    if (!this.alive(b)) return;
    const was = this.done[by].get(b.id);
    this.done[by].set(b.id, [b.life, (was?.[0] === b.life ? was[1] : 0) + Math.min(much, b.hp)]);
    this.tally(b);
  }
  private tally(b: Beast, told = Infinity): void {
    let harm = 0;
    for (const d of this.done) {
      const v = d.get(b.id);
      if (v?.[0] === b.life) harm += v[1];
    }
    const hp = Math.max(0, Math.min(told, b.hp, SORTS[b.sort].hp - harm)); // (nobody heals because part of it has not been heard of)
    if (hp < b.hp) {
      b.hurt = 0;
      if (hp && b.mood !== 'charge') this.startle(b);
    }
    b.hp = hp;
    if (hp || b.mood === 'dead') return;
    b.mood = 'dead';
    b.t = b.speed = 0;
    this.fell.push(b);
  }
  /** One is frightened, and so are all of them; what is fierce comes for you. */
  private startle(b: Beast): void {
    if (SORTS[b.sort].fierce) {
      if (b.mood === 'graze' || b.mood === 'flee') (b.mood = 'warn'), (b.t = 0);
      return;
    }
    for (const o of this.beasts) if (o.herd === b.herd && this.alive(o) && o.mood !== 'flee') (o.mood = 'flee'), (o.t = 0);
  }

  /** Time passes for everyone; `host` says where they go. */
  update(dt: number, who: Hunter[], host = true): void {
    this.here += dt;
    for (const b of this.beasts) {
      b.hurt += dt;
      let near: Hunter | null = null,
        d = AWAKE;
      for (const p of who) {
        const l = p.gone ? Infinity : Math.hypot(p.x - b.x, p.z - b.z);
        if (l < d) (d = l), (near = p);
      }
      b.t += dt;
      if (b.mood === 'dead') {
        if (host && b.t > LIES && d > UNSEEN) this.born(b, b.life + 1);
        continue;
      }
      if (!host) {
        // (between two words from the host it runs on as it was)
        if (near && b.speed) this.go(b, b.speed, dt);
        continue;
      }
      if (!near) {
        if (b.mood !== 'graze' || b.x !== b.hx) this.born(b, b.life);
        continue;
      }
      this.live(b, near, d, dt);
    }
  }
  private born(b: Beast, life: number): void {
    if (life !== b.life) b.hp = SORTS[b.sort].hp;
    b.life = life;
    b.mood = 'graze';
    [b.x, b.z, b.t, b.speed] = [b.hx, b.hz, 0, 0];
  }
  private live(b: Beast, p: Hunter, d: number, dt: number): void {
    const s = SORTS[b.sort],
      // they hear you: a walk is quieter than a run, and nothing is louder than an engine
      heard = s.shy + p.speed * 0.9 + (p.loud ? 9 : 0),
      away = Math.atan2(b.x - p.x, b.z - p.z);
    switch (b.mood) {
      case 'graze': {
        if (d < heard && Math.abs(p.y - ground(b.x, b.z)) < 12) return this.startle(b);
        // a few steps, and a mouthful
        const step = b.t % 6 > 4.4;
        if (step && b.t % 6 - dt <= 4.4) b.face = Math.hypot(b.x - b.hx, b.z - b.hz) > 9 ? Math.atan2(b.hx - b.x, b.hz - b.z) : b.face + Math.sin(b.id * 7.3 + b.t) * 1.6;
        return this.go(b, step ? 0.9 : 0, dt);
      }
      case 'flee': {
        if (b.t > 3.2 && d > heard + 9) return this.settle(b);
        const swerve = b.sort === 2 ? 1.1 * Math.sin(b.t * 5 + b.id) : 0.3 * Math.sin(b.id * 3 + b.t * 1.4);
        this.turn(b, away + swerve, b.sort === 2 ? 11 : 6, dt);
        return this.go(b, s.fast * (b.t > 7 ? 0.72 : 1), dt); // (it cannot run for ever)
      }
      case 'warn':
        this.turn(b, away + Math.PI, 7, dt);
        this.go(b, 0, dt);
        if (b.t > 0.9) (b.mood = 'charge'), (b.t = 0);
        return;
      case 'charge':
        if (b.t < 0.35) this.turn(b, away + Math.PI, 4, dt);
        this.go(b, s.fast, dt);
        if (b.t > 1.5) (b.mood = 'spent'), (b.t = 0);
        return;
      case 'spent':
        this.go(b, 0, dt);
        if (b.t > 1.7) d < 24 ? ((b.mood = 'warn'), (b.t = 0)) : this.settle(b);
    }
  }
  private settle(b: Beast): void {
    b.mood = 'graze';
    b.t = 0;
    [b.hx, b.hz] = wild(b.x, b.z) ? [b.x, b.z] : [HERDS[b.herd].x, HERDS[b.herd].z];
  }
  private turn(b: Beast, to: number, rate: number, dt: number): void {
    const d = to - b.face;
    b.face += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * rate);
  }
  private go(b: Beast, speed: number, dt: number): void {
    b.speed = speed;
    if (!speed) return;
    const x = b.x + Math.sin(b.face) * speed * dt,
      z = b.z + Math.cos(b.face) * speed * dt,
      y = ground(x, z);
    if (y < SEA + 0.5 || y - ground(b.x, b.z) > speed * dt * 1.6 || this.near(x, z).some((s) => s.a < 0 && !s.off && s.y1 > y + 0.4 && s.y0 < y + 1 && outside(s, x, z, this.n) < 0.4)) {
      b.face += dt * 7;
      return;
    }
    b.x = x;
    b.z = z;
  }

  // ── what is taken from it ──────────────────────────────────────────────
  /** A carcass within reach whose share I have not had. */
  lying(x: number, y: number, z: number): Beast | null {
    return this.beasts.find((b) => b.mood === 'dead' && this.had.get(b.id) !== b.life && Math.hypot(b.x - x, b.z - z) < TAKE && Math.abs(ground(b.x, b.z) - y) < 2) ?? null;
  }
  mine(b: Beast): boolean {
    return this.had.get(b.id) !== b.life;
  }
  take(b: Beast): [number, number][] {
    this.had.set(b.id, b.life);
    return SORTS[b.sort].gives;
  }

  // ── between friends ────────────────────────────────────────────────────
  /** From the host: all that are not at home. */
  report(): number[] {
    const out: number[] = [];
    for (const b of this.beasts) if (b.life || b.mood !== 'graze' || b.x !== HERDS[b.herd].x || b.hp < SORTS[b.sort].hp) if (b.mood !== 'graze' || b.speed || b.hp < SORTS[b.sort].hp || b.life || Math.hypot(b.x - HERDS[b.herd].x, b.z - HERDS[b.herd].z) > 7) out.push(b.id, b.life, Math.round(b.x * 100) / 100, Math.round(b.z * 100) / 100, Math.round(b.face * 100) / 100, BEASTS.indexOf(b.mood), Math.round(b.speed * 10) / 10, b.hp);
    return out;
  }
  hear(v: number[]): void {
    if (v.length % 8 || !v.every(Number.isFinite)) return;
    this.named.clear();
    for (let i = 0; i < v.length; i += 8) {
      const b = this.beasts[v[i]],
        mood = BEASTS[v[i + 5]];
      if (!b || !mood || !Number.isInteger(v[i + 1]) || v[i + 1] < 0 || v[i + 1] > 1e6 || Math.hypot(v[i + 2], v[i + 3]) > 1e4) continue;
      this.named.add(b.id);
      if (v[i + 1] > b.life) this.born(b, v[i + 1]);
      if (b.life !== v[i + 1]) continue;
      const jump = Math.hypot(v[i + 2] - b.x, v[i + 3] - b.z) > 5;
      b.x += (v[i + 2] - b.x) * (jump ? 1 : 0.5);
      b.z += (v[i + 3] - b.z) * (jump ? 1 : 0.5);
      b.face = v[i + 4];
      b.speed = Math.max(0, Math.min(15, v[i + 6]));
      // (dead here before the host has heard of it: it stays dead)
      if (b.mood !== 'dead' && mood !== 'dead' && b.mood !== mood) (b.mood = mood), (b.t = 0);
      // (what lay here before I came has been shared out: nobody leaves and comes back for a second helping)
      if (this.here < 2 && mood === 'dead' && this.alive(b)) {
        this.had.set(b.id, b.life);
        this.tally(b, 0);
        this.fell.pop();
      } else this.tally(b, v[i + 7]);
    }
    // whoever is not spoken of stands grazing where it belongs
    for (const b of this.beasts) {
      if (this.named.has(b.id) || !this.alive(b) || b.hurt < 1) continue;
      b.mood = 'graze';
      b.speed = 0;
      if (Math.hypot(b.x - HERDS[b.herd].x, b.z - HERDS[b.herd].z) > 7.5) [b.x, b.z] = [b.hx, b.hz];
    }
  }
  /** The hurt I have done lately, for the host. */
  blows(slot: number): number[] {
    const out: number[] = [];
    for (const [id, [life, harm]] of this.done[slot]) if (this.beasts[id].life === life) out.push(id, life, harm);
    return out;
  }
  struck(slot: number, v: number[]): void {
    if (v.length % 3 || !v.every((n) => Number.isInteger(n) && n >= 0) || !this.done[slot]) return;
    for (let i = 0; i < v.length; i += 3) {
      const b = this.beasts[v[i]];
      if (!b || v[i + 1] !== b.life || (this.done[slot].get(b.id)?.[0] === b.life && this.done[slot].get(b.id)![1] >= v[i + 2])) continue;
      this.done[slot].set(b.id, [b.life, v[i + 2]]);
      this.tally(b);
    }
  }
}
