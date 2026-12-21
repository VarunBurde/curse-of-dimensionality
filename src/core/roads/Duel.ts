import { ROADS } from './Atlas';
import { RADIUS, type Point } from './Temple';

/** Weapons wait on racks at the rim of the court and change every few seconds.
 * Walking over one swaps it for whatever you hold. Index 0 is bare hands. */
export interface Weapon {
  name: string;
  reach: number; // melee radius (0 for thrown weapons)
  arc: number; // minimum cosine to the target; -1 hits all around
  damage: number;
  swing: number; // seconds between blows
  knock: number;
  shot: number; // projectile speed (0 for melee)
  uses: number; // blows before it breaks (0 = never)
  colour: number;
}
export const WEAPONS: Weapon[] = [
  { name: 'Muṣṭi · bare hands', reach: 1.8, arc: 0.3, damage: 1, swing: 0.45, knock: 0.6, shot: 0, uses: 0, colour: 0xf6bc57 },
  { name: 'Nandaka · Viṣṇu’s sword', reach: 2.7, arc: -0.1, damage: 2, swing: 0.5, knock: 0.9, shot: 0, uses: 14, colour: 0xdfe8ff },
  { name: 'Kaumodakī · Viṣṇu’s mace', reach: 2.4, arc: 0.1, damage: 3, swing: 0.72, knock: 2.6, shot: 0, uses: 9, colour: 0xffc04a },
  { name: 'Triśūla · Śiva’s trident', reach: 3.8, arc: 0.8, damage: 2, swing: 0.5, knock: 1.4, shot: 0, uses: 12, colour: 0x6ff0ff },
  { name: 'Sudarśana · Kṛṣṇa’s discus', reach: 0, arc: 0, damage: 2, swing: 0.8, knock: 0.8, shot: 13, uses: 8, colour: 0xff8a3c },
  { name: 'Gāṇḍīva · Arjuna’s bow', reach: 0, arc: 0, damage: 1, swing: 0.6, knock: 0.3, shot: 19, uses: 14, colour: 0x9dff8a },
  { name: 'Vajra · Indra’s thunderbolt', reach: 3.3, arc: -1, damage: 2, swing: 0.8, knock: 3, shot: 0, uses: 6, colour: 0xc59bff },
];
export const DUEL_HP = 12;
export const WINS = 3;
export const SPELL_CD = 8;
export const CHAKRA = 100;
export const SPELL_COST = 25;
export const SUBS = 4;
const SUB_REGEN = 6;
export const SWAP_TIME = 7;
export const RACKS = 4;
export const RACK_RADIUS = 8.3;
export const READY = 2.4;
/** Hits are checked against where the attacker saw the target, at most this far back. */
export const MAX_REWIND = 0.3;
const SPELLS = ROADS.length;
const HISTORY = 40;

export interface DuelOrders {
  x: number;
  z: number;
  attack: boolean;
  dodge: boolean;
  cast: boolean;
  spell: number;
  guard: boolean;
  charge: boolean;
  ult: boolean;
  /** Seconds the sender's view lags the host (for rewinding hit checks). */
  lag: number;
}
export const idleDuel = (): DuelOrders => ({
  x: 0, z: 0, attack: false, dodge: false, cast: false, spell: 0, guard: false, charge: false, ult: false, lag: 0,
});

export interface DuelFighter extends Point {
  face: number;
  health: number;
  ward: number;
  flash: number;
  roll: number;
  sprint: number;
  swing: number;
  weapon: number;
  uses: number;
  bound: number;
  slow: number;
  decoy: number;
  lureX: number;
  lureZ: number;
  cast: number;
  spell: number;
  gap: number;
  chakra: number;
  subs: number;
  stun: number;
  guard: number;
  charging: number;
  ult: number;
  swapped: number; // substitution flash, for effects
  cd: number[];
}
export interface DuelShot extends Point {
  dx: number;
  dz: number;
  life: number;
  owner: number;
  weapon: number;
}
const KEYS = ['x', 'z', 'face', 'health', 'ward', 'flash', 'roll', 'sprint', 'swing', 'weapon', 'uses', 'bound', 'slow', 'decoy', 'lureX', 'lureZ', 'cast', 'spell', 'gap', 'chakra', 'subs', 'stun', 'guard', 'charging', 'ult', 'swapped'] as const;
const SHOT_KEYS = ['x', 'z', 'dx', 'dz', 'life', 'owner', 'weapon'] as const;
const TIMERS = ['swing', 'flash', 'roll', 'sprint', 'decoy', 'bound', 'slow', 'gap', 'cast', 'stun', 'ult', 'swapped'] as const;
const HEAD = 8 + RACKS;
const FIGHTER_LEN = KEYS.length + SPELLS;

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
function limit(p: Point): void {
  const scale = (RADIUS - 0.4) / (Math.hypot(p.x, p.z) || 1);
  if (scale < 1) {
    p.x *= scale;
    p.z *= scale;
  }
}
function push(p: Point, from: Point, amount: number): void {
  const d = distance(p, from) || 1;
  p.x += ((p.x - from.x) / d) * amount;
  p.z += ((p.z - from.z) / d) * amount;
  limit(p);
}
export const rackAt = (i: number): Point => {
  const a = Math.PI / 4 + (i * Math.PI) / 2;
  return { x: Math.sin(a) * RACK_RADIUS, z: Math.cos(a) * RACK_RADIUS };
};
const RACK_POINTS = Array.from({ length: RACKS }, (_, i) => rackAt(i));

function fighter(slot: number): DuelFighter {
  return {
    x: 0,
    z: slot ? -4 : 4,
    face: slot ? 0 : Math.PI,
    health: DUEL_HP,
    ward: 0,
    flash: 1,
    roll: 0,
    sprint: 0,
    swing: 0,
    weapon: 0,
    uses: 0,
    bound: 0,
    slow: 0,
    decoy: 0,
    lureX: 0,
    lureZ: 0,
    cast: 0,
    spell: 0,
    gap: 0,
    chakra: 30,
    subs: SUBS,
    stun: 0,
    guard: 0,
    charging: 0,
    ult: 0,
    swapped: 0,
    cd: new Array(SPELLS).fill(0),
  };
}

/** A best-of-five 1v1 owned by the room host (or the solo player against the bot). */
export class Duel {
  fighters: DuelFighter[] = [fighter(0), fighter(1)];
  shots: DuelShot[] = [];
  racks: number[] = new Array(RACKS).fill(0);
  score = [0, 0];
  round = 0;
  time = 0;
  pause = 0;
  winner = -1;
  swap = SWAP_TIME;
  /** Countdown before each round; nobody moves until it ends. */
  ready = READY;
  private history = [new Float64Array(3 * HISTORY), new Float64Array(3 * HISTORY)];
  private head = 0;
  private past = { x: 0, z: 0 };

  constructor(private rng: () => number = Math.random) {
    this.restock();
  }

  private restock(): void {
    for (let i = 0; i < RACKS; i++) {
      const old = this.racks[i];
      let w = 1 + Math.floor(this.rng() * (WEAPONS.length - 1));
      if (w === old) w = (w % (WEAPONS.length - 1)) + 1;
      this.racks[i] = w;
    }
    this.swap = SWAP_TIME;
  }

  private newRound(): void {
    this.fighters = [fighter(0), fighter(1)];
    this.shots = [];
    this.history[0].fill(0);
    this.history[1].fill(0);
    this.ready = READY;
    this.restock();
  }

  /** Where fighter i stood `lag` seconds ago (reuses one object). */
  rewound(i: number, lag: number): Point {
    const f = this.fighters[i];
    if (lag <= 0) return f;
    const want = this.time - Math.min(lag, MAX_REWIND),
      h = this.history[i];
    for (let k = 1; k <= HISTORY; k++) {
      const j = ((this.head - k + HISTORY) % HISTORY) * 3;
      if (h[j] && h[j] <= want) {
        this.past.x = h[j + 1];
        this.past.z = h[j + 2];
        return this.past;
      }
    }
    return f;
  }

  /** Weapon blows can be guarded from the front; siddhis cannot. */
  private hurt(q: DuelFighter, amount: number, from: Point, knock: number, blockable = false): boolean {
    if (!q.health || q.flash) return false;
    const d = distance(q, from) || 1;
    if (blockable && q.guard && (Math.sin(q.face) * (from.x - q.x) + Math.cos(q.face) * (from.z - q.z)) / d > 0.2) {
      push(q, from, knock * 0.3);
      q.chakra = Math.max(0, q.chakra - 4 * amount);
      return false;
    }
    if (q.ward) q.ward--;
    else q.health = Math.max(0, q.health - amount);
    q.flash = 0.4;
    q.stun = 0.3 + 0.06 * amount;
    q.chakra = Math.min(CHAKRA, q.chakra + 4);
    const p = this.fighters[1 - this.fighters.indexOf(q)];
    p.chakra = Math.min(CHAKRA, p.chakra + 6);
    if (knock) push(q, from, knock);
    return true;
  }

  private castSpell(i: number, s: number, lag: number): void {
    const p = this.fighters[i],
      q = this.fighters[1 - i],
      at = this.rewound(1 - i, lag);
    p.cd[s] = SPELL_CD;
    p.chakra -= SPELL_COST;
    p.gap = 0.8;
    p.cast = 1;
    p.spell = s;
    switch (s) {
      case 0: // Praṇava
        if (distance(p, at) < 6) this.hurt(q, 2, p, 4);
        break;
      case 1: // Nāgapāśa
        if (!q.flash) q.bound = 1.6;
        break;
      case 2: // Garuḍa’s feathers
        this.hurt(q, 2, q, 0);
        break;
      case 3: // Saṃjñā and Chāyā: beside you and at your reflection
        if (distance(p, at) < 3.5 || Math.hypot(-p.x - at.x, -p.z - at.z) < 3.5) this.hurt(q, 4, p, 1);
        break;
      case 4: // Antardhāna
        p.flash = 3;
        break;
      case 5: // Mārkaṇḍeya’s hour
        p.health = Math.min(DUEL_HP, p.health + 3);
        this.shots = this.shots.filter((t) => t.owner === i);
        break;
      case 6: // Māyā’s double
        p.decoy = 5;
        p.lureX = p.x;
        p.lureZ = p.z;
        break;
      case 7: // Gaṅgā’s descent: fold the rival to the centre
        if (this.hurt(q, 2, q, 0)) {
          q.x *= 0.15;
          q.z *= 0.15;
        }
        break;
      case 8: // Karṇa’s kavaca
        p.ward = 3;
        break;
      case 9: // Govardhana
        if (!q.flash) q.slow = 4;
        break;
      case 10: // Padma
        p.health = Math.min(DUEL_HP, p.health + 4);
        break;
      case 11: // Pralaya: a finisher
        this.hurt(q, q.health <= 4 ? q.health : 2, p, 0);
        break;
    }
  }

  private control(dt: number, i: number, o: DuelOrders): void {
    const p = this.fighters[i],
      q = this.fighters[1 - i];
    for (const k of TIMERS) p[k] = Math.max(0, p[k] - dt);
    for (let s = 0; s < SPELLS; s++) p.cd[s] = Math.max(0, p.cd[s] - dt);
    p.subs = Math.min(SUBS, p.subs + dt / SUB_REGEN);
    p.chakra = Math.min(CHAKRA, p.chakra + 4 * dt);
    p.guard = p.charging = 0;
    if (!p.health || p.bound) return;
    if (p.stun) {
      // Substitution: vanish from a combo and reappear behind the attacker.
      if (o.dodge && p.subs >= 1 && q.health) {
        p.subs -= 1;
        p.stun = 0;
        p.flash = 0.6;
        p.swapped = 0.5;
        p.x = q.x - Math.sin(q.face) * 1.7;
        p.z = q.z - Math.cos(q.face) * 1.7;
        limit(p);
        p.face = Math.atan2(q.x - p.x, q.z - p.z);
      }
      return;
    }
    const k = p.slow ? 0.45 : 1,
      mag = Math.hypot(o.x, o.z);
    if (o.charge && !mag && !p.sprint) {
      p.charging = 1;
      p.chakra = Math.min(CHAKRA, p.chakra + 30 * dt);
      return;
    }
    if (o.ult && p.chakra >= CHAKRA && !p.gap && !p.sprint) {
      const at = this.rewound(1 - i, o.lag);
      p.chakra = 0;
      p.ult = 1.3;
      p.gap = 1;
      p.flash = Math.max(p.flash, 0.8);
      p.face = Math.atan2(at.x - p.x, at.z - p.z);
      if (distance(p, at) < 4.5) this.hurt(q, 6, p, 5);
      return;
    }
    if (o.guard && !p.sprint) p.guard = 1;
    if (mag && !p.sprint) p.face = Math.atan2(o.x, o.z);
    if (o.dodge && !p.roll) {
      // Standing still, a dash chases the rival down.
      if (!mag && q.health) p.face = Math.atan2(q.x - p.x, q.z - p.z);
      p.roll = 0.9;
      p.sprint = 0.2;
      p.flash = Math.max(p.flash, 0.35);
    }
    if (mag || p.sprint) {
      const stride = (p.sprint ? 19 : p.guard ? 2.4 : 6) * dt * k;
      p.x += Math.sin(p.face) * stride;
      p.z += Math.cos(p.face) * stride;
      limit(p);
    }
    const s = o.spell;
    if (p.guard) return;
    if (o.cast && Number.isInteger(s) && s >= 0 && s < SPELLS && !p.gap && !p.cd[s] && p.chakra >= SPELL_COST)
      this.castSpell(i, s, o.lag);
    if (!o.attack || p.swing || p.sprint) return;
    const w = WEAPONS[p.weapon],
      at = this.rewound(1 - i, o.lag),
      aim = q.decoy ? { x: q.lureX, z: q.lureZ } : at;
    if (q.health && distance(p, aim) < 8) p.face = Math.atan2(aim.x - p.x, aim.z - p.z);
    p.swing = w.swing / k;
    if (w.shot) {
      const fx = Math.sin(p.face),
        fz = Math.cos(p.face);
      this.shots.push({ x: p.x + fx * 0.6, z: p.z + fz * 0.6, dx: fx * w.shot, dz: fz * w.shot, life: 1.4, owner: i, weapon: p.weapon });
    } else {
      const d = distance(p, at),
        cos = d ? (Math.sin(p.face) * (at.x - p.x) + Math.cos(p.face) * (at.z - p.z)) / d : 1;
      if (d < w.reach && (w.arc <= -1 || cos >= w.arc)) this.hurt(q, w.damage, p, w.knock, true);
    }
    if (p.weapon && --p.uses <= 0) p.weapon = 0;
  }

  tick(dt: number, orders: DuelOrders[]): void {
    if (this.winner >= 0) return;
    this.time += dt;
    if (this.pause) {
      this.pause = Math.max(0, this.pause - dt);
      if (!this.pause) this.newRound();
      return;
    }
    if (this.ready) {
      this.ready = Math.max(0, this.ready - dt);
      return;
    }
    for (let i = 0; i < 2; i++) this.control(dt, i, orders[i] ?? idleDuel());
    this.swap -= dt;
    if (this.swap <= 0) this.restock();
    for (const p of this.fighters) {
      if (!p.health) continue;
      for (let r = 0; r < RACKS; r++) {
        if (this.racks[r] && distance(p, RACK_POINTS[r]) < 1.25) {
          p.weapon = this.racks[r];
          p.uses = WEAPONS[p.weapon].uses;
          this.racks[r] = 0;
        }
      }
    }
    this.shots = this.shots.filter((t) => {
      t.x += t.dx * dt;
      t.z += t.dz * dt;
      t.life -= dt;
      const q = this.fighters[1 - t.owner];
      if (q.health && distance(q, t) < 0.75) {
        const w = WEAPONS[t.weapon];
        this.hurt(q, w.damage, { x: t.x - t.dx, z: t.z - t.dz }, w.knock, true);
        return false;
      }
      return t.life > 0 && Math.hypot(t.x, t.z) < RADIUS + 1;
    });
    this.head = (this.head + 1) % HISTORY;
    for (let i = 0; i < 2; i++) {
      const h = this.history[i],
        j = this.head * 3;
      h[j] = this.time;
      h[j + 1] = this.fighters[i].x;
      h[j + 2] = this.fighters[i].z;
    }
    const down = this.fighters.findIndex((p) => !p.health);
    if (down >= 0) {
      const w = 1 - down;
      if (++this.score[w] >= WINS) this.winner = w;
      this.round++;
      this.pause = 2.6;
    }
  }

  pack(): number[] {
    const data = [this.time, this.round, this.score[0], this.score[1], this.pause, this.winner, this.swap, this.ready, ...this.racks];
    for (const p of this.fighters) {
      for (const k of KEYS) data.push(p[k]);
      data.push(...p.cd);
    }
    data.push(this.shots.length);
    for (const t of this.shots) for (const k of SHOT_KEYS) data.push(t[k]);
    return data;
  }

  /** Accepts only arrays shaped exactly like pack() output. */
  unpack(data: number[]): boolean {
    const base = HEAD + 2 * FIGHTER_LEN;
    if (data.length < base + 1 || !data.every(Number.isFinite)) return false;
    const n = data[base];
    if (!Number.isInteger(n) || n < 0 || n > 60 || data.length !== base + 1 + n * SHOT_KEYS.length) return false;
    const weapon = (w: number) => (Number.isInteger(w) && w >= 0 && w < WEAPONS.length ? w : 0);
    [this.time, this.round, this.score[0], this.score[1], this.pause, this.winner, this.swap, this.ready] = data;
    this.racks = data.slice(8, HEAD).map(weapon);
    let i = HEAD;
    for (const p of this.fighters) {
      for (const k of KEYS) p[k] = data[i++];
      p.weapon = weapon(p.weapon);
      p.spell = Math.max(0, Math.min(SPELLS - 1, Math.round(p.spell)));
      p.cd = data.slice(i, (i += SPELLS));
    }
    i++;
    this.shots = Array.from({ length: n }, () => {
      const t = { x: 0, z: 0, dx: 0, dz: 0, life: 0, owner: 0, weapon: 0 };
      for (const k of SHOT_KEYS) t[k] = data[i++];
      t.owner = t.owner ? 1 : 0;
      t.weapon = weapon(t.weapon);
      return t;
    });
    return true;
  }
}

/** Easy, Normal, Hard: how often the bot re-thinks, swings, dodges and casts. */
export const LEVELS = [
  { name: 'Easy', think: 0.5, attack: 0.15, dodge: 0.08, cast: 0.25, spacing: 1.2, sub: 0.3, guard: 0.05 },
  { name: 'Normal', think: 0.22, attack: 0.5, dodge: 0.35, cast: 0.9, spacing: 1, sub: 1.5, guard: 0.3 },
  { name: 'Hard', think: 0.06, attack: 0.95, dodge: 0.7, cast: 2.2, spacing: 0.85, sub: 5, guard: 0.6 },
];

/** An opponent that arms up at the rim, keeps its weapon's range, dodges
 * telegraphed blows and casts what fits. Higher levels decide faster. */
export class Bot {
  readonly out = idleDuel();
  private wait = 0;
  private side = 1;
  constructor(public level = 1) {}

  decide(d: Duel, i: number, dt: number, rng: () => number = Math.random): DuelOrders {
    const L = LEVELS[this.level] ?? LEVELS[1],
      out = this.out,
      p = d.fighters[i],
      q = d.fighters[1 - i];
    out.attack = out.dodge = out.cast = out.ult = out.guard = out.charge = false;
    if (!p.health || !q.health || d.pause || d.ready) {
      out.x = out.z = 0;
      return out;
    }
    const w = WEAPONS[p.weapon],
      tx = q.decoy ? q.lureX : q.x,
      tz = q.decoy ? q.lureZ : q.z,
      dist = Math.hypot(tx - p.x, tz - p.z);
    this.wait -= dt;
    if (this.wait <= 0) {
      this.wait = L.think * (0.6 + 0.8 * rng());
      if (rng() < 0.25) this.side = -this.side;
      let gx = tx,
        gz = tz,
        want = (w.shot ? 6 : w.reach * 0.7) * L.spacing;
      if ((!p.weapon || p.uses <= 2) && dist > 2.2) {
        let best = Infinity;
        for (let r = 0; r < RACKS; r++) {
          const dr = distance(p, RACK_POINTS[r]);
          if (d.racks[r] && dr < best) {
            best = dr;
            gx = RACK_POINTS[r].x;
            gz = RACK_POINTS[r].z;
            want = 0;
          }
        }
      }
      const dx = gx - p.x,
        dz = gz - p.z,
        dd = Math.hypot(dx, dz) || 1;
      if (dd > want + 0.3) {
        out.x = dx / dd;
        out.z = dz / dd;
      } else if (w.shot && dd < want - 1.5) {
        out.x = -dx / dd;
        out.z = -dz / dd;
      } else {
        out.x = (-dz / dd) * this.side;
        out.z = (dx / dd) * this.side;
      }
    }
    out.attack = (w.shot ? dist < 11 : dist < w.reach) && rng() < L.attack;
    const threat = WEAPONS[q.weapon];
    const telegraph = q.swing > threat.swing - 0.12 && dist < (threat.shot ? 4 : threat.reach + 0.6);
    const incoming = d.shots.some((t) => t.owner !== i && distance(t, p) < 2.4);
    out.dodge = !p.roll && (telegraph || incoming) && rng() < L.dodge;
    if (p.stun) out.dodge = p.subs >= 1 && rng() < L.sub * dt;
    out.guard = telegraph && !out.dodge && rng() < L.guard;
    if (dist > 7 && p.chakra < 60 && !incoming && rng() < L.guard) {
      out.charge = true;
      out.x = out.z = 0;
    }
    out.ult = p.chakra >= CHAKRA && dist < 4 && rng() < L.cast * dt * 4;
    if (!p.gap && p.chakra >= SPELL_COST && rng() < L.cast * dt) {
      const ready = (s: number) => !p.cd[s];
      const pick =
        p.health <= 5 && ready(10) ? 10
        : p.health <= 5 && ready(5) ? 5
        : q.health <= 4 && ready(11) ? 11
        : dist < 3.5 && ready(3) ? 3
        : dist < 6 && ready(0) ? 0
        : [1, 2, 7, 8, 9, 4, 6].filter(ready)[Math.floor(rng() * 7)];
      if (pick !== undefined) {
        out.cast = true;
        out.spell = pick;
      }
    }
    return out;
  }
}
