export interface Point {
  x: number;
  z: number;
}
export interface Orders {
  x: number;
  z: number;
  attack: boolean;
  dodge: boolean;
  cast: boolean;
  spell: number;
}
export interface Fighter extends Point {
  face: number;
  health: number;
  ward: number;
  flash: number;
  roll: number;
  sprint: number;
  swing: number;
  combo: number;
  cooldown: number;
  spell: number;
  decoy: number;
  lureX: number;
  lureZ: number;
}
export interface Enemy extends Point {
  kind: number; // guard, archer, king, lancer
  health: number;
  max: number;
  wait: number;
  wind: number;
  aimX: number;
  aimZ: number;
  hit: number;
  attack: number;
  bound: number;
}
export interface Shot extends Point {
  dx: number;
  dz: number;
  life: number;
}
export const RADIUS = 9;
export const MAX_HP = 8;
export const LAMP_HP = 12;
export const SPELL_TIME = 10;
export const WAVE_COUNT = [5, 5, 4];
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const centre = { x: 0, z: 0 };

function limit(p: Point, radius = RADIUS): void {
  const scale = radius / (Math.hypot(p.x, p.z) || 1);
  if (scale < 1) {
    p.x *= scale;
    p.z *= scale;
  }
}
function advance(p: Point, goal: Point, amount: number): void {
  const f = amount / (distance(p, goal) || 1);
  p.x += (goal.x - p.x) * f;
  p.z += (goal.z - p.z) * f;
  limit(p);
}

function fighter(slot: number): Fighter {
  return {
    x: slot === 0 ? 0 : slot === 1 ? -2 : 2,
    z: 2,
    face: 0,
    health: MAX_HP,
    ward: 0,
    flash: 0,
    roll: 0,
    sprint: 0,
    swing: 0,
    combo: 0,
    cooldown: 0,
    spell: 3,
    decoy: 0,
    lureX: 0,
    lureZ: 0,
  };
}

export const idleOrders = (): Orders => ({ x: 0, z: 0, attack: false, dodge: false, cast: false, spell: 3 });

/** One simulation owned by the room host. All damage is resolved here,
 * including the lamp, old shots in flight, decoys and the reflected blade. */
export class Temple {
  fighters: (Fighter | null)[] = [fighter(0), null, null];
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  lamp = LAMP_HP;
  slow = 0;
  rally = 0;
  won = false;
  lost = false;
  time = 0;
  kills = 0;

  constructor(
    readonly leg: number,
    public wave = 0
  ) {
    this.summon();
  }

  private summon(): void {
    const king = this.leg === 2;
    const size = king ? [4, 5, 6, 4][this.wave] : 3 + this.wave + this.leg;
    for (let i = 0; i < size; i++) {
      const a = (2 * Math.PI * i) / size + this.wave * 0.6;
      const kind =
        king && this.wave === 3 && i === 0
          ? 2
          : (this.wave >= 2 || king) && i % 4 === 0
            ? 3
            : (i % 3 === 1 && (this.leg || this.wave)) || (king && i === 2)
              ? 1
              : 0;
      const health = kind === 2 ? 88 : kind === 1 ? 6 : kind === 3 ? 10 : 7 + this.leg;
      this.enemies.push({
        x: Math.sin(a) * 8,
        z: -Math.cos(a) * 8,
        kind,
        health,
        max: health,
        wait: 0.6 + i * 0.23,
        wind: 0,
        aimX: 0,
        aimZ: 0,
        hit: 0,
        attack: 0,
        bound: 0,
      });
    }
  }

  private hurt(e: Enemy, amount: number): void {
    e.health -= amount;
    e.hit = 0.16;
  }

  private cast(p: Fighter): void {
    p.cooldown = SPELL_TIME;
    switch (p.spell) {
      case 3:
        p.flash = Math.max(p.flash, 1);
        break;
      case 4:
        p.flash = 5;
        break;
      case 5:
        this.shots = [];
        p.health = Math.min(MAX_HP, p.health + 3);
        break;
      case 6:
        p.lureX = p.x;
        p.lureZ = p.z;
        p.decoy = 6;
        break;
      case 8:
        p.ward = 4;
        break;
      case 9:
        this.slow = 6;
        break;
      case 10:
        this.lamp = Math.min(LAMP_HP, this.lamp + 4);
        p.health = MAX_HP;
        break;
    }
    const reflection = { x: -p.x, z: -p.z };
    for (const e of this.enemies) {
      switch (p.spell) {
        case 0:
          this.hurt(e, 2);
          advance(e, p, -4);
          break;
        case 1:
          e.bound = 4;
          e.wind = 0;
          e.wait = 0.5;
          break;
        case 2:
          this.hurt(e, 3);
          break;
        case 3:
          if (distance(p, e) < 5) this.hurt(e, 6);
          if (distance(reflection, e) < 5) this.hurt(e, 6);
          break;
        case 7:
          this.hurt(e, 2);
          advance(e, centre, distance(e, centre) * 0.85);
          break;
        case 11:
          this.hurt(e, e.kind === 2 ? 14 : e.health);
          break;
      }
    }
  }

  private control(dt: number, p: Fighter, o: Orders): void {
    p.swing = Math.max(0, p.swing - dt);
    p.flash = Math.max(0, p.flash - dt);
    p.roll = Math.max(0, p.roll - dt);
    p.sprint = Math.max(0, p.sprint - dt);
    p.decoy = Math.max(0, p.decoy - dt);
    p.cooldown = Math.max(0, p.cooldown - dt);
    if (!p.health) return;
    const mag = Math.hypot(o.x, o.z);
    if (mag && !p.sprint) p.face = Math.atan2(o.x, o.z);
    if (o.dodge && !p.roll) {
      p.roll = 1.15;
      p.sprint = 0.21;
      p.flash = Math.max(p.flash, 0.46);
    }
    if (mag || p.sprint) {
      const stride = (p.sprint ? 19 : 5.8) * dt;
      p.x += Math.sin(p.face) * stride;
      p.z += Math.cos(p.face) * stride;
      limit(p);
    }
    if (o.cast && !p.cooldown) {
      p.spell = o.spell;
      this.cast(p);
    }
    if (!o.attack || p.swing || p.sprint) return;
    p.combo = (p.combo + 1) % 3;
    const finisher = p.combo === 0;
    p.swing = finisher ? 0.62 : 0.38;
    let nearest = 3.5;
    for (const e of this.enemies) {
      const d = distance(p, e);
      const shadow = Math.hypot(-p.x - e.x, -p.z - e.z);
      if (d < nearest && !mag) {
        p.face = Math.atan2(e.x - p.x, e.z - p.z);
        nearest = d;
      }
      if (Math.min(d, shadow) > (finisher ? 3.3 : 2.65)) continue;
      this.hurt(e, (finisher ? 3 : 1) + (d < 2.65 && shadow < 2.65 ? 1 : 0));
      if (finisher && e.kind !== 2) advance(e, d < shadow ? p : { x: -p.x, z: -p.z }, -1.3);
    }
  }

  private damage(p: Fighter): void {
    if (p.flash || !p.health) return;
    if (p.ward) p.ward--;
    else p.health--;
    p.flash = 0.85;
  }

  private enemy(dt: number, e: Enemy): void {
    e.hit = Math.max(0, e.hit - dt);
    e.bound = Math.max(0, e.bound - dt);
    if (e.bound) return;
    if (e.wind > 0) {
      e.wind = Math.max(0, e.wind - dt);
      if (e.wind) return;
      const aim = { x: e.aimX, z: e.aimZ };
      if (e.kind === 3) {
        // A lance cuts the whole marked line, even if its target has moved.
        const dx = aim.x - e.x,
          dz = aim.z - e.z;
        const hit = (p: Point) => {
          const f = Math.max(0, Math.min(1, ((p.x - e.x) * dx + (p.z - e.z) * dz) / (dx * dx + dz * dz || 1)));
          return Math.hypot(p.x - e.x - f * dx, p.z - e.z - f * dz) < 1.05;
        };
        for (const p of this.fighters) if (p && hit(p)) this.damage(p);
        if (this.leg === 1 && hit(centre)) this.lamp--;
        e.x = aim.x;
        e.z = aim.z;
      } else if (e.kind !== 1) {
        const radius = e.kind === 2 ? 3.45 : 1.9;
        for (const p of this.fighters) if (p && distance(p, aim) < radius) this.damage(p);
        if (this.leg === 1 && distance(centre, aim) < 1.1) this.lamp--;
      }
      if (e.kind === 1 || e.kind === 2) {
        const king = e.kind === 2,
          count = king ? (e.health < e.max / 2 ? 16 : 10) : this.wave >= 2 ? 3 : 1;
        const angle = Math.atan2(aim.x - e.x, aim.z - e.z);
        for (let i = 0; i < count; i++) {
          const a = angle + (king ? (2 * Math.PI * i) / count : (i - (count - 1) / 2) * 0.26),
            speed = king ? 4.7 : 6.5;
          this.shots.push({ x: e.x, z: e.z, dx: speed * Math.sin(a), dz: speed * Math.cos(a), life: 3.6 });
        }
      }
      e.wait = e.kind === 1 ? 2.1 : e.kind === 2 ? (e.health < e.max / 2 ? 0.65 : 1.15) : 1.35;
      e.attack++;
      return;
    }
    let target: Point | null = this.leg === 1 ? centre : null;
    let best = target ? distance(e, target) + 1 : Infinity;
    for (const p of this.fighters) {
      if (!p?.health) continue;
      if (p.decoy) {
        target = { x: p.lureX, z: p.lureZ };
        break;
      }
      const d = distance(e, p);
      if (d < best) {
        target = p;
        best = d;
      }
    }
    if (!target) return;
    const d = distance(e, target),
      range = [1.45, 8.5, 3.2, 6.5][e.kind];
    e.wait = Math.max(0, e.wait - dt);
    if (d > range) advance(e, target, (e.kind === 2 ? 3.25 : 1.75 + 0.18 * this.wave) * dt);
    else if (!e.wait) {
      e.wind = [0.78, 0.93, 1.08, 1.24][e.kind];
      e.aimX = target.x;
      e.aimZ = target.z;
      if (e.kind === 3) {
        const end = { x: target.x, z: target.z };
        advance(end, e, -2);
        e.aimX = end.x;
        e.aimZ = end.z;
      }
    } else if (e.kind === 1 && d < 5) advance(e, target, -1.35 * dt);
  }

  tick(dt: number, orders: (Orders | null)[]): void {
    if (this.won || this.lost) return;
    this.time += dt;
    this.slow = Math.max(0, this.slow - dt);
    for (let i = 0; i < 3; i++) {
      const input = orders[i];
      if (!input) this.fighters[i] = null;
      else this.control(dt, (this.fighters[i] ??= fighter(i)), input);
    }
    if (this.rally) {
      this.rally = Math.max(0, this.rally - dt);
      if (!this.rally) this.summon();
      return;
    }
    const step = dt * (this.slow ? 0.25 : 1);
    this.enemies = this.enemies.filter((e) => {
      if (e.health > 0) return true;
      this.kills++;
      return false;
    });
    for (const e of this.enemies) {
      for (const other of this.enemies) {
        if (other !== e && distance(e, other) < 1.24) advance(e, other, -step * 0.85);
      }
      this.enemy(step, e);
    }
    this.shots = this.shots.filter((s) => {
      s.x += s.dx * step;
      s.z += s.dz * step;
      s.life -= step;
      for (const p of this.fighters) {
        if (p?.health && distance(p, s) < 0.66) {
          this.damage(p);
          return false;
        }
      }
      if (this.leg === 1 && distance(s, centre) < 0.6) {
        this.lamp--;
        return false;
      }
      return s.life > 0 && distance(s, centre) < 10;
    });
    if (this.lamp <= 0 || !this.fighters.some((p) => p?.health)) this.lost = true;
    else if (!this.enemies.length) {
      this.shots.length = 0;
      if (this.wave + 1 === WAVE_COUNT[this.leg]) this.won = true;
      else {
        this.wave++;
        this.rally = 2.5;
        this.lamp = Math.min(LAMP_HP, this.lamp + 3);
        for (const p of this.fighters) if (p) p.health = Math.min(MAX_HP, p.health + 3);
      }
    }
  }

  /** Compact numeric snapshot for SharedWorld. Keys and lengths are fixed
   * by our own templates. No guest-supplied object can become a combatant. */
  pack(): number[] {
    const data = [this.wave, this.lamp, this.time, this.slow, this.rally, this.kills, +this.won, +this.lost];
    for (const p of this.fighters) {
      data.push(p ? 1 : 0);
      if (p) data.push(...Object.values(p));
    }
    data.push(this.enemies.length);
    for (const e of this.enemies) data.push(...Object.values(e));
    data.push(this.shots.length);
    for (const s of this.shots) data.push(...Object.values(s));
    return data;
  }

  unpack(data: number[]): void {
    if (data.length < 13 || data.length > 1400 || !data.every(Number.isFinite)) return;
    const [wave, lamp, time, slow, rally, kills, won, lost] = data;
    let i = 8;
    const read = <T extends object>(template: T): T => {
      const out = { ...template };
      for (const k of Object.keys(out)) Object.assign(out, { [k]: data[i++] });
      return out;
    };
    const people = [0, 1, 2].map((slot) => (data[i++] ? read(fighter(slot)) : null));
    const n = data[i++];
    if (!Number.isInteger(n) || n < 0 || n > 12) return;
    const enemies = Array.from({ length: n }, () =>
      read({
        x: 0,
        z: 0,
        kind: 0,
        health: 0,
        max: 0,
        wait: 0,
        wind: 0,
        aimX: 0,
        aimZ: 0,
        hit: 0,
        attack: 0,
        bound: 0,
      })
    );
    const m = data[i++];
    if (!Number.isInteger(m) || m < 0 || m > 100) return;
    const shots = Array.from({ length: m }, () => read({ x: 0, z: 0, dx: 0, dz: 0, life: 0 }));
    if (i !== data.length) return;
    Object.assign(this, {
      wave,
      lamp,
      time,
      slow,
      rally,
      kills,
      won: !!won,
      lost: !!lost,
      fighters: people,
      enemies,
      shots,
    });
  }
}
