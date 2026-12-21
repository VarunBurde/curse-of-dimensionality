import { meet, raise, steady, steel, sway, type Blade, type Poise } from './Blade';
import { AGNI, BOONS, HANUMAN, INDRA, KALA, MOVE, SARASVATI, SOMA, VARUNA, VAYU, YAMA, fade, flair, rankOf, sharpen, show, sting, timing, type Flair } from './Style';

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
  guard: boolean;
  /** Strike is physically held (for the standoff). */
  hold: boolean;
  /** Launch the foes around you, and follow them up. */
  rise: boolean;
  /** Pull a foe in, or throw one already close. */
  reach: boolean;
  /** Turn the battle back three seconds. */
  rewind: boolean;
}
export interface Fighter extends Point, Blade, Flair {
  face: number;
  health: number;
  ward: number;
  flash: number;
  roll: number;
  sprint: number;
  swing: number;
  combo: number;
  /** Seconds left to land the riposte a perfect dodge earned. */
  focus: number;
  cooldown: number;
  spell: number;
  decoy: number;
  lureX: number;
  lureZ: number;
  /** Standoff: 0 out of it, rising to 1 with a hand on the hilt, 2 drew in time. */
  draw: number;
  /** Height off the floor, and its speed. */
  y: number;
  vy: number;
  /** Cuts landed in this leap: the fourth slams. */
  aloft: number;
  /** Seconds until Rise and Reach are ready again. */
  rise: number;
  reach: number;
  boons: number;
  /** Has chosen a boon at these shrines. */
  chosen: number;
}
export interface Enemy extends Point, Poise {
  kind: number; // guard, archer, king, lancer
  health: number;
  max: number;
  wait: number;
  aimX: number;
  aimZ: number;
  hit: number;
  attack: number;
  bound: number;
  y: number;
  vy: number;
}
export interface Shot extends Point {
  dx: number;
  dz: number;
  life: number;
  /** Turned back by a deflect: it now hurts foes. */
  friendly: number;
}
/** Posture each kind can lose before it breaks: guard, archer, king, lancer. */
export const POISE = [55, 40, 170, 70];
/** Attacks no guard can stop: every lance, and each third blow of the king. */
export const perilous = (e: Enemy): boolean => e.kind === 3 || (e.kind === 2 && e.attack % 3 === 2);
export const RADIUS = 9;
export const MAX_HP = 8;
export const LAMP_HP = 16;
export const SPELL_TIME = 10;
export const ROLL_TIME = 1.15;
/** A blow that lands this soon after the dodge began makes it a perfect dodge. */
export const PERFECT = 0.3;
/** How long a perfect dodge's double-damage riposte waits to be used. */
export const FOCUS_TIME = 2.5;
export const WAVE_COUNT = [5, 5, 4];
export const RISE_TIME = 3;
export const REACH_TIME = 1.5;
/** Where the three gifts stand between waves. */
export const SHRINES: readonly Point[] = [{ x: -4.5, z: -1.5 }, { x: 0, z: -3 }, { x: 4.5, z: -1.5 }];
const DRAFT_TIME = 20;
const GRAVITY = 9;
/** Above this, blows along the floor pass beneath. */
const CLEAR = 0.9;
/** Rewind: a snapshot each tenth of a second, three seconds of them. */
const TICK = 0.1,
  MEMORY = 30;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const centre = { x: 0, z: 0 };
const has = (p: Fighter, boon: number): boolean => !!(p.boons & (1 << boon));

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
    focus: 0,
    cooldown: 0,
    spell: 3,
    decoy: 0,
    lureX: 0,
    lureZ: 0,
    draw: 0,
    y: 0,
    vy: 0,
    aloft: 0,
    rise: 0,
    reach: 0,
    boons: 0,
    chosen: 0,
    ...steel(),
    ...flair(),
  };
}

export const idleOrders = (): Orders => ({ x: 0, z: 0, attack: false, dodge: false, cast: false, spell: 3, guard: false, hold: false, rise: false, reach: false, rewind: false });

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
  /** 0 none, 1 waiting for every hero to hold Strike, 2 waiting for the foe, 3 the lunge. */
  standoff = 0;
  standT = 0;
  time = 0;
  kills = 0;
  /** Recent happenings, five numbers each (seq, type, x, z, value), in the expedition's format:
   * 0 foe hit (damage), 1 foe felled (kind, 3 = king), 2 hero hit (slot), 8 perfect dodge (slot),
   * 9 deflect (slot), 10 block (slot), 11 guard broken (slot), 12 a perilous attack begins, 13 posture broken,
   * 14 deathblow, 15 the standoff's lunge, 16 a heart won back (slot), 17 a sharpened cut (slot), 18 a slam (slot),
   * 19 a foe pulled in or thrown (slot), 20 launched (slot), 21 time turns back, 22 a boon taken (slot). */
  events: number[] = [];
  seq = 0;
  /** Rewinds left, and whether time is running backwards now. */
  turns = 1;
  turning = 0;
  /** Seconds left to choose a boon; 0 when none are offered. */
  draft = 0;
  offers = [0, 0, 0];
  /** Offer boons between waves. */
  drafts = false;
  private past: number[][] = [];
  private clock = 0;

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
        posture: 0,
        broken: 0,
        y: 0,
        vy: 0,
      });
    }
    this.past.length = 0; // never turn back into another wave
  }

  /** Open the battle with a standoff: hold Strike, and let go as the foe lunges. */
  challenge(): void {
    this.standoff = 1;
    this.standT = 5;
  }

  private faceOff(dt: number, orders: (Orders | null)[]): void {
    this.standT -= dt;
    const here = this.fighters.flatMap((p, i) => (p && orders[i] ? [{ p, o: orders[i]!, i }] : []));
    const lose = (p: Fighter) => {
      p.draw = 0;
      p.health = Math.max(1, p.health - 3);
      p.flash = 1;
      this.emit(2, p, this.fighters.indexOf(p));
    };
    if (this.standoff === 1) {
      // A real hold, so the tap that began the battle cannot count as flinching.
      for (const { p, o } of here) p.draw = o.hold ? Math.min(1, p.draw + dt * 2.5) : 0;
      if (here.length && here.every(({ p }) => p.draw === 1)) {
        this.standoff = 2;
        this.standT = 1.4 + Math.random() * 2.2;
        for (const { p, i } of here) {
          const e = this.enemies[i];
          Object.assign(p, { x: i ? (i === 1 ? -3 : 3) : 0, z: 2.6, face: Math.PI });
          if (e) Object.assign(e, { x: p.x, z: -2.2 });
        }
      } else if (this.standT <= 0) this.standoff = 0; // nobody took the challenge: just fight
      return;
    }
    const lunging = this.standoff === 3;
    for (const { p, o, i } of here) {
      if (p.draw !== 1) continue;
      const e = this.enemies[i];
      if (lunging && e) advance(e, p, Math.min(distance(e, p) - 1.3, 9 * dt));
      if (o.hold) continue;
      if (!lunging) {
        lose(p); // drew too soon
        continue;
      }
      p.draw = 2;
      p.flash = 1;
      // Your own foe falls, and a quick hand takes the next one too.
      const next = this.standT > 0.3 ? this.enemies.find((f, j) => !here.some((h) => h.i === j) && f.health > 0 && f.kind !== 2) : undefined;
      for (const f of [e, next]) if (f && f.kind !== 2) this.deathblow(p, f);
    }
    const waiting = here.some(({ p }) => p.draw === 1);
    if (!lunging && waiting && this.standT <= 0) {
      this.standoff = 3;
      this.standT = 0.6;
      for (const { p, i } of here) if (p.draw === 1) this.emit(15, this.enemies[i] ?? p, i);
    } else if (!waiting || (lunging && this.standT <= 0)) {
      for (const { p } of here) if (p.draw === 1) lose(p);
      this.standoff = 0;
      for (const p of this.fighters) if (p) p.draw = 0;
      for (const e of this.enemies) e.wait = Math.max(e.wait, 0.9);
    }
  }

  private deathblow(p: Fighter, e: Enemy): void {
    e.broken = 0;
    this.emit(14, e, this.fighters.indexOf(p));
    this.hurt(e, e.kind === 2 ? Math.ceil(e.max / 3) : e.health);
    p.flash = Math.max(p.flash, 0.6);
    p.posture = 0;
    this.slow = Math.max(this.slow, 0.5);
    show(p, MOVE.deathblow, 120);
    if (has(p, YAMA)) for (const f of this.enemies) if (f !== e && f.health > 0 && distance(e, f) < 4) this.hurt(f, 4);
  }

  private shake(e: Enemy, amount: number): void {
    if (e.health > 0 && sway(e, amount, POISE[e.kind])) this.emit(13, e, e.kind);
  }

  private emit(type: number, p: Point, value: number): void {
    this.events.push(++this.seq, type, p.x, p.z, value);
    if (this.events.length > 120) this.events.splice(0, 5);
  }

  private hurt(e: Enemy, amount: number): void {
    e.health -= amount;
    e.hit = 0.16;
    this.emit(0, e, amount);
  }

  private cast(p: Fighter): void {
    p.cooldown = SPELL_TIME;
    show(p, MOVE.spell, 60);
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
    p.focus = Math.max(0, p.focus - dt);
    p.rise = Math.max(0, p.rise - dt);
    p.reach = Math.max(0, p.reach - dt * (has(p, HANUMAN) ? 2 : 1));
    // Style feeds the siddhi: at SSS it returns nearly three times as fast.
    p.cooldown = Math.max(0, p.cooldown - dt * (1 + 0.25 * rankOf(p)));
    fade(p, dt, has(p, SARASVATI) ? 0.5 : 1);
    timing(p, o.hold, p.swing);
    if (p.y || p.vy) {
      p.vy -= GRAVITY * dt;
      p.y = Math.max(0, p.y + p.vy * dt);
      if (!p.y) p.vy = p.aloft = 0;
    }
    raise(p, o.guard && !p.sprint && p.health > 0, dt);
    if (!p.health || p.stun) return;
    const mag = Math.hypot(o.x, o.z);
    if (mag && !p.sprint) p.face = Math.atan2(o.x, o.z);
    if (o.dodge && !p.roll) {
      p.roll = has(p, VAYU) ? ROLL_TIME / 2 : ROLL_TIME;
      p.sprint = 0.21;
      p.flash = Math.max(p.flash, 0.46);
    }
    if (mag || p.sprint) {
      const stride = (p.sprint ? 19 : p.guard ? 2.6 : 5.8) * dt;
      p.x += Math.sin(p.face) * stride;
      p.z += Math.cos(p.face) * stride;
      limit(p);
    }
    if (o.cast && !p.cooldown) {
      p.spell = o.spell;
      this.cast(p);
    }
    if (p.swing || p.sprint || p.guard) return;
    if (o.rise && !p.rise && !p.y) return this.launch(p);
    if (o.reach && !p.reach) return this.grab(p, !mag);
    if (!o.attack) return;
    const sharp = sharpen(p);
    if (p.y) return this.airCut(p, sharp);
    p.combo = (p.combo + 1) % 3;
    const finisher = p.combo === 0;
    p.swing = finisher ? 0.62 : 0.38;
    const power = p.focus ? 2 : 1;
    let nearest = 3.5,
      hit = false;
    for (const e of this.enemies) {
      const d = distance(p, e);
      const shadow = Math.hypot(-p.x - e.x, -p.z - e.z);
      if (d < nearest && !mag) {
        p.face = Math.atan2(e.x - p.x, e.z - p.z);
        nearest = d;
      }
      if (e.health <= 0 || e.y > 2.2 || Math.min(d, shadow) > (finisher ? 3.3 : 2.65)) continue;
      p.focus = 0;
      hit = true;
      if (e.broken) {
        this.deathblow(p, e);
        continue;
      }
      this.shake(e, power * (finisher ? 22 : 11) * (sharp ? 1.6 : 1));
      this.hurt(e, power * ((finisher ? 3 : 1) + (d < 2.65 && shadow < 2.65 ? 1 : 0) + +sharp + +has(p, AGNI)));
      if (e.y) e.vy = Math.max(e.vy, 2.5);
      if (finisher && e.kind !== 2) advance(e, d < shadow ? p : { x: -p.x, z: -p.z }, -1.3);
    }
    if (hit) this.landed(p, finisher ? MOVE.finisher : MOVE.cut, finisher ? 55 : 35, sharp);
  }

  /** A hero's blow found someone: style rises, and a heart just lost can come back. */
  private landed(p: Fighter, move: number, points: number, sharp = false): void {
    const slot = this.fighters.indexOf(p);
    show(p, move, points);
    if (sharp) {
      show(p, MOVE.edge, 50);
      this.emit(17, p, slot);
    }
    if (!p.mend) return;
    p.mend = 0;
    p.health = Math.min(MAX_HP, p.health + (has(p, SOMA) ? 2 : 1));
    this.emit(16, p, slot);
  }

  /** The king is too heavy to lift, and nothing lifts or drags a foe in a perilous attack. */
  private rooted = (e: Enemy): boolean => e.kind === 2 || (e.wind > 0 && perilous(e));

  private launch(p: Fighter): void {
    p.rise = RISE_TIME;
    p.swing = 0.4;
    p.combo = 0;
    let hit = false;
    for (const e of this.enemies) {
      if (e.health <= 0 || distance(p, e) > 2.9) continue;
      hit = true;
      this.shake(e, 15);
      this.hurt(e, 1 + +has(p, AGNI));
      if (this.rooted(e)) continue;
      e.wind = 0;
      e.vy = 7;
      p.vy = 6.8;
    }
    if (!hit) return;
    this.emit(20, p, this.fighters.indexOf(p));
    this.landed(p, MOVE.rise, 70);
  }

  /** Cuts in the air hold everyone up; the fourth brings them all down. */
  private airCut(p: Fighter, sharp: boolean): void {
    p.swing = 0.3;
    const aloft = this.enemies.filter((e) => e.health > 0 && e.y && Math.abs(e.y - p.y) < 2.4 && distance(p, e) < 3.2);
    const slam = p.aloft === 3 || !aloft.length;
    p.combo = slam ? 0 : 1 + (p.aloft % 2);
    if (slam) {
      p.vy = -18;
      p.swing = 0.5;
    } else {
      p.aloft++;
      p.vy = Math.max(p.vy, 3);
    }
    const bonus = +sharp + +has(p, AGNI) + (has(p, INDRA) ? 2 : 0);
    for (const e of aloft) {
      p.face = Math.atan2(e.x - p.x, e.z - p.z);
      e.vy = slam ? -18 : Math.max(e.vy, 3);
      this.shake(e, slam ? 25 : 9);
      this.hurt(e, (slam ? 4 : 1) + bonus);
    }
    if (slam) {
      // The landing shakes everyone standing near.
      for (const e of this.enemies) {
        if (aloft.includes(e) || e.health <= 0 || distance(p, e) > 3.2) continue;
        this.shake(e, 30);
        this.hurt(e, 2 + bonus);
      }
      this.emit(18, p, this.fighters.indexOf(p));
    }
    if (aloft.length) this.landed(p, slam ? MOVE.slam : MOVE.air, slam ? 90 : 55, sharp);
  }

  private grab(p: Fighter, still: boolean): void {
    let e: Enemy | null = null,
      best = 8.5;
    for (const f of this.enemies) {
      const d = distance(p, f),
        ahead = ((f.x - p.x) * Math.sin(p.face) + (f.z - p.z) * Math.cos(p.face)) / (d || 1);
      if (f.health > 0 && d < best && (still || ahead > 0.4 || d < 1.6)) {
        best = d;
        e = f;
      }
    }
    if (!e) return;
    p.reach = REACH_TIME;
    p.swing = 0.25;
    p.face = Math.atan2(e.x - p.x, e.z - p.z);
    this.emit(19, e, this.fighters.indexOf(p));
    if (e.broken && best < 3) return this.deathblow(p, e);
    if (this.rooted(e)) {
      // Too heavy to move: it is you who flies.
      advance(p, e, Math.max(0, best - 1.8));
      p.flash = Math.max(p.flash, 0.25);
      return show(p, MOVE.pull, 45);
    }
    e.wind = 0;
    e.wait = Math.max(e.wait, 0.7);
    if (best > 2.4) {
      advance(e, p, best - 1.5);
      if (p.y) Object.assign(e, { y: p.y, vy: 3 });
      return show(p, MOVE.pull, 45);
    }
    const from = { x: e.x, z: e.z },
      strong = has(p, HANUMAN);
    advance(e, p, -5);
    if (e.y) e.vy = -18;
    for (const f of this.enemies) {
      // Whoever stands in the way goes down with it.
      if (f === e || f.health <= 0) continue;
      const dx = e.x - from.x,
        dz = e.z - from.z,
        k = Math.max(0, Math.min(1, ((f.x - from.x) * dx + (f.z - from.z) * dz) / (dx * dx + dz * dz || 1)));
      if (Math.hypot(f.x - from.x - k * dx, f.z - from.z - k * dz) > 1.4) continue;
      this.shake(f, 30);
      this.hurt(f, strong ? 4 : 2);
    }
    this.shake(e, 25);
    this.hurt(e, strong ? 6 : 3);
    this.landed(p, MOVE.hurl, 80);
  }

  /** Every hero may take one of three gifts; the next wave waits for them. */
  private choose(dt: number, orders: (Orders | null)[]): void {
    this.draft = Math.max(0, this.draft - dt);
    let waiting = false;
    this.fighters.forEach((p, slot) => {
      const o = orders[slot];
      if (!p || !o) return;
      const at = SHRINES.findIndex((s) => distance(s, p) < 1.5);
      if (!p.chosen && at >= 0 && o.hold && !p.held) {
        p.boons |= 1 << this.offers[at];
        p.chosen = 1;
        this.emit(22, SHRINES[at], slot);
      }
      waiting ||= !p.chosen;
    });
    if (waiting && this.draft) return;
    this.draft = 0;
    this.rally = 1;
  }

  private offer(): void {
    const pool = [...BOONS.keys()].filter((b) => !this.fighters.every((p) => !p || has(p, b)));
    if (pool.length < 3) return;
    for (let i = 0; i < 3; i++) this.offers[i] = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    for (const p of this.fighters) if (p) p.chosen = 0;
    this.rally = 0;
    this.draft = DRAFT_TIME;
  }

  /** Begin turning the battle back. False if there is no rewind left, or nothing to return to. */
  private turnBack(): boolean {
    if (!this.turns || this.past.length < 8) return false;
    this.turns--;
    this.turning = 1;
    this.clock = 0;
    this.emit(21, centre, 0);
    return true;
  }
  private replay(dt: number): void {
    // Three seconds run back in about half a second.
    for (this.clock += dt * 6; this.clock >= TICK && this.past.length; this.clock -= TICK) {
      const { seq, events, turns, time } = this;
      this.unpack(this.past.pop()!);
      Object.assign(this, { seq, events, turns, time, turning: 1 });
    }
    if (this.past.length) return;
    this.turning = this.clock = 0;
    this.slow = Math.max(this.slow, 1);
    for (const p of this.fighters) if (p) p.flash = Math.max(p.flash, 1);
  }

  /** A blow reaches a hero. Returns true if it was deflected. */
  private damage(p: Fighter, from: Enemy | null, weight = 34): boolean {
    if (!p.health || p.y > CLEAR) return false;
    const slot = this.fighters.indexOf(p),
      danger = !!from && perilous(from);
    if (p.flash && !(p.parry && !danger)) {
      if (p.roll > ROLL_TIME - PERFECT && !p.focus) {
        p.focus = FOCUS_TIME;
        this.slow = Math.max(this.slow, 1);
        this.emit(8, p, slot);
        show(p, MOVE.dodge, 80);
        if (has(p, KALA)) p.health = Math.min(MAX_HP, p.health + 1);
      }
      return false;
    }
    const outcome = meet(p, weight, danger);
    if (outcome !== 'hit') {
      this.emit({ deflect: 9, block: 10, break: 11 }[outcome], p, slot);
      if (outcome === 'deflect') {
        show(p, MOVE.deflect, 70);
        if (from) this.shake(from, 40);
        if (has(p, VARUNA))
          for (const e of this.enemies)
            if (e.health > 0 && distance(p, e) < 3.5) {
              this.shake(e, 15);
              this.hurt(e, 2);
            }
      }
      return outcome === 'deflect';
    }
    sting(p, !p.ward);
    if (p.ward) p.ward--;
    else p.health--;
    p.flash = 0.85;
    this.emit(2, p, slot);
    return false;
  }

  private enemy(dt: number, e: Enemy): void {
    e.hit = Math.max(0, e.hit - dt);
    e.bound = Math.max(0, e.bound - dt);
    steady(e, dt, e.health / e.max);
    if (e.y || e.vy) {
      e.vy -= GRAVITY * dt;
      e.y = Math.max(0, e.y + e.vy * dt);
      if (!e.y) {
        e.vy = 0;
        e.wait = Math.max(e.wait, 0.8);
      }
      return;
    }
    if (e.bound || e.broken) return;
    if (e.wind > 0) {
      e.wind = Math.max(0, e.wind - dt);
      if (e.wind) {
        // A swordsman follows you with its eyes until it commits.
        const prey = e.wind > 0.3 && (e.kind === 0 || e.kind === 2) ? this.prey(e) : null;
        if (prey && prey !== centre) {
          const reach = Math.min(1, (e.kind === 2 ? 4.6 : 2.4) / (distance(e, prey) || 1));
          e.aimX = e.x + (prey.x - e.x) * reach;
          e.aimZ = e.z + (prey.z - e.z) * reach;
        }
        return;
      }
      const aim = { x: e.aimX, z: e.aimZ };
      if (e.kind === 3) {
        // A lance cuts the whole marked line, even if its target has moved.
        const dx = aim.x - e.x,
          dz = aim.z - e.z;
        const hit = (p: Point) => {
          const f = Math.max(0, Math.min(1, ((p.x - e.x) * dx + (p.z - e.z) * dz) / (dx * dx + dz * dz || 1)));
          return Math.hypot(p.x - e.x - f * dx, p.z - e.z - f * dz) < 1.05;
        };
        for (const p of this.fighters) if (p && hit(p)) this.damage(p, e);
        if (this.leg === 1 && hit(centre)) this.lamp--;
        e.x = aim.x;
        e.z = aim.z;
      } else if (e.kind !== 1) {
        const radius = e.kind === 2 ? 3.45 : 1.9;
        for (const p of this.fighters) if (p && distance(p, aim) < radius) this.damage(p, e, e.kind === 2 ? 45 : 34);
        if (this.leg === 1 && distance(centre, aim) < 1.1) this.lamp--;
      }
      if (e.kind === 1 || e.kind === 2) {
        const king = e.kind === 2,
          count = king ? (e.health < e.max / 2 ? 16 : 10) : this.wave >= 2 ? 3 : 1;
        const angle = Math.atan2(aim.x - e.x, aim.z - e.z);
        for (let i = 0; i < count; i++) {
          const a = angle + (king ? (2 * Math.PI * i) / count : (i - (count - 1) / 2) * 0.26),
            speed = king ? 4.7 : 6.5;
          this.shots.push({ x: e.x, z: e.z, dx: speed * Math.sin(a), dz: speed * Math.cos(a), life: 3.6, friendly: 0 });
        }
      }
      e.attack++;
      // Guards strike in threes: two quick blows, then a breath.
      e.wait = e.kind === 1 ? 2.1 : e.kind === 2 ? (e.health < e.max / 2 ? 0.65 : 1.15) : e.kind === 0 && this.leg !== 1 && e.attack % 3 ? 0.15 : 1.5;
      return;
    }
    const target = this.prey(e);
    if (!target) return;
    const d = distance(e, target),
      range = [1.45, 8.5, 3.2, 6.5][e.kind];
    e.wait = Math.max(0, e.wait - dt);
    if (d > range) advance(e, target, (e.kind === 2 ? 3.25 : 1.75 + 0.18 * this.wave) * dt);
    else if (!e.wait) {
      // Two blades at a time may commit against a hero; the rest circle.
      if (target !== centre && e.kind !== 1 && e.kind !== 2 && this.enemies.filter((o) => o.wind && o.kind !== 1).length > 1) {
        advance(e, { x: e.x + target.z - e.z, z: e.z - target.x + e.x }, 0.9 * dt);
        return;
      }
      e.wind = e.kind === 0 && this.leg !== 1 && e.attack % 3 ? 0.56 : [0.78, 0.93, 1.08, 1.24][e.kind];
      e.aimX = target.x;
      e.aimZ = target.z;
      if (e.kind === 3) {
        const end = { x: target.x, z: target.z };
        advance(end, e, -2);
        e.aimX = end.x;
        e.aimZ = end.z;
      }
      if (perilous(e)) this.emit(12, e, e.kind);
    } else if (e.kind === 1 && d < 5) advance(e, target, -1.35 * dt);
  }

  /** What this foe is after: a decoy, the nearest hero, or the lamp. */
  private prey(e: Enemy): Point | null {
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
    return target;
  }

  tick(dt: number, orders: (Orders | null)[]): void {
    if (this.won || this.lost) return;
    if (this.turning) return this.replay(dt);
    if (orders.some((o) => o?.rewind) && !this.rally && !this.draft && this.turnBack()) return;
    this.time += dt;
    this.slow = Math.max(0, this.slow - dt);
    if (this.draft) this.choose(dt, orders);
    for (let i = 0; i < 3; i++) {
      const input = orders[i];
      if (!input) this.fighters[i] = null;
      else {
        const p = (this.fighters[i] ??= fighter(i));
        if (!this.standoff) this.control(dt, p, input);
      }
    }
    if (this.standoff) {
      this.faceOff(dt, orders);
      return;
    }
    if (this.draft) return;
    if (this.rally) {
      this.rally = Math.max(0, this.rally - dt);
      if (!this.rally) this.summon();
      return;
    }
    if ((this.clock += dt) >= TICK) {
      this.clock = 0;
      this.past.push(this.pack());
      if (this.past.length > MEMORY) this.past.shift();
    }
    const step = dt * (this.slow ? 0.25 : 1);
    this.enemies = this.enemies.filter((e) => {
      if (e.health > 0) return true;
      this.kills++;
      this.emit(1, e, e.kind === 2 ? 3 : 0);
      return false;
    });
    for (const e of this.enemies) {
      for (const other of this.enemies) {
        if (other !== e && distance(e, other) < 1.7) advance(e, other, -step * 0.85);
      }
      this.enemy(step, e);
    }
    this.shots = this.shots.filter((s) => {
      s.x += s.dx * step;
      s.z += s.dz * step;
      s.life -= step;
      if (s.friendly) {
        const e = this.enemies.find((f) => f.health > 0 && distance(f, s) < 1);
        if (!e) return s.life > 0 && distance(s, centre) < 10;
        this.shake(e, 20);
        this.hurt(e, 2);
        return false;
      }
      for (const p of this.fighters) {
        if (p?.health && p.y <= CLEAR && distance(p, s) < 0.66) {
          if (!this.damage(p, null, 14)) return false;
          Object.assign(s, { dx: -1.6 * s.dx, dz: -1.6 * s.dz, life: 2, friendly: 1 });
          return true;
        }
      }
      if (this.leg === 1 && distance(s, centre) < 0.6) {
        this.lamp--;
        return false;
      }
      return s.life > 0 && distance(s, centre) < 10;
    });
    if (this.lamp <= 0 || !this.fighters.some((p) => p?.health)) this.lost = !this.turnBack();
    else if (!this.enemies.length) {
      this.shots.length = 0;
      if (this.wave + 1 === WAVE_COUNT[this.leg]) this.won = true;
      else {
        this.wave++;
        this.rally = 2.5;
        this.lamp = Math.min(LAMP_HP, this.lamp + 5);
        for (const p of this.fighters) if (p) p.health = Math.min(MAX_HP, p.health + 3);
        if (this.drafts) this.offer();
      }
    }
  }

  /** Compact numeric snapshot for SharedWorld. Keys and lengths are fixed
   * by our own templates. No guest-supplied object can become a combatant. */
  pack(): number[] {
    const data = [this.wave, this.lamp, this.time, this.slow, this.rally, this.kills, +this.won, +this.lost, this.standoff, this.standT, this.turns, this.turning, this.draft, ...this.offers];
    for (const p of this.fighters) {
      data.push(p ? 1 : 0);
      if (p) data.push(...Object.values(p));
    }
    data.push(this.enemies.length);
    for (const e of this.enemies) data.push(...Object.values(e));
    data.push(this.shots.length);
    for (const s of this.shots) data.push(...Object.values(s));
    data.push(this.seq, this.events.length, ...this.events);
    return data;
  }

  unpack(data: number[]): void {
    if (data.length < 21 || data.length > 1400 || !data.every(Number.isFinite)) return;
    const [wave, lamp, time, slow, rally, kills, won, lost, standoff, standT, turns, turning, draft, ...offers] = data.slice(0, 16);
    let i = 16;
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
        posture: 0,
        broken: 0,
        y: 0,
        vy: 0,
      })
    );
    const m = data[i++];
    if (!Number.isInteger(m) || m < 0 || m > 100) return;
    const shots = Array.from({ length: m }, () => read({ x: 0, z: 0, dx: 0, dz: 0, life: 0, friendly: 0 }));
    const seq = data[i++],
      size = data[i++];
    if (!Number.isInteger(size) || size < 0 || size > 120 || size % 5) return;
    const events = data.slice(i, (i += size));
    if (i !== data.length) return;
    Object.assign(this, {
      seq,
      events,
      wave,
      lamp,
      time,
      slow,
      rally,
      kills,
      standoff,
      standT,
      turns,
      turning,
      draft,
      offers,
      won: !!won,
      lost: !!lost,
      fighters: people,
      enemies,
      shots,
    });
  }
}
