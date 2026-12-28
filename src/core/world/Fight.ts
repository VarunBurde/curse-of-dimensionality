import { sunk } from './Globe';
import { BEATS, CHAPTERS } from './Journey';
import type { Explorer } from './Explorer';
import type { Realm } from './Realm';
import { outside } from './Solid';
import { girthOf, heightOf, type Foe } from './Camps';
import { ARMS, AXE, stretch, BOW, CHAKRA, FAMILIES, FISTS, RINGS_AT, fly, loose, type Family, type Shot, BELT } from './Arms';
import { FAST, LEASH, call, falls, homeward, hurl, soar, stick, type Thrown } from './Axe';
import { SORTS, type Beast } from './Quarry';
import { MAUL, WYRMS } from './Wyrms';
import { BIKE, giantRidden, wyrmRidden } from './Towns';
import { BLINDED, FAVOUR, GIANTS, THIRD, type Giant } from './Giants';

export type Fought = 'bolt' | 'beam' | 'swing' | 'hit' | 'heavy' | 'clang' | 'dodge' | 'swap' | 'perfect' | 'hurt' | 'down' | 'up' | 'wake' | 'turned' | 'returned' | 'throw' | 'stick' | 'call' | 'catch' | 'rings' | 'great' | 'game' | 'maul' | 'power' | 'risen' | 'saved' | 'plunge' | 'parry' | 'counter';
export const ROLL = 0.46;
export const PLUNGE = { speed: 11.5, min: 2.7, max: 4.35, recovery: 0.36 } as const;
const SAFE = 0.36;
export const PARRY = 0.22;
export const COUNTER = 1.15;
/** Seconds lying down before you wake by yourself: at once when alone, later when a friend could come. */
const ALONE = 2.4;
const HELPED = 12;
export const LIFT = 1.4;

/** How far away a held blade can pick someone out. */
const LOCK = 16;
/** How long the motorbike takes to spin round. */
export const WHIRL = 0.6;
/** One traveller's sword, dodge and hearts. Only you decide whether you were hit, on your own screen. */
/** From how near a friend can be lifted. */
export const helps = (riding: boolean): number => (riding ? 4.5 : 2.6);

export class Fight {
  hp = 4;
  /** Seconds left of a swing or a roll. */
  swing = 0;
  roll = 0;
  /** The dive winds up in the air. A positive radius lasts through recovery. */
  diving = false;
  shock = 0;
  get canDive(): boolean {
    const m = this.me;
    return this.able && !this.diving && !this.roll && !this.swing && !this.aiming && !this.bare && !this.with.flies &&
      m.mode === 'air' && m.vy < 0 && m.clearance > 0.35 && !m.feather && !m.tired && m.stamina >= 1;
  }
  combo = 0;
  /** Seconds lying down, and how far a friend has helped you up (0–1). */
  down = 0;
  lift = 0;
  did: Fought[] = [];
  /** Which arm is in hand. */
  arm = 0;
  /** The weapons carried, up to BELT of them; the one in hand is always among them. */
  belt: number[] = [0];
  readonly shots: Shot[] = [];
  /** Lasting gifts at work: blows a ball turns aside, seconds of doubled blows, seconds in which you cannot fall. */
  shield = 0;
  shieldT = 0;
  twice = 0;
  stay = 0;
  /** Seconds left of a good meal: two hearts more than you have. */
  fed = 0;
  /** The axe, while it is not in the hand. */
  thrown: Thrown | null = null;
  /** The throw is under way, but the axe has not left yet; how hard it will be. */
  private toss = -1;
  /** Seconds since it came back to the hand in which the next blow is a great one. */
  private ready = 0;
  /** Strike has been held for this long, and the great blow being struck. */
  charge = 0;
  private grand = false;
  private lunge: { t: number; hit: Set<number>; game: Set<number> } | null = null;
  /** Whether a wild tree's trunk is here: only the picture knows where they grow. */
  trunk: (x: number, y: number, z: number) => boolean = () => false;
  /** Something that stands you up again when you fall, if you carry it. */
  rescue: () => boolean = () => false;
  /** What of the wild game the last blow touched. */
  game: Beast | null = null;
  /** As the sun: how long strike has been held in the air, seconds left of the throw (for the picture), and until the next. */
  beam = 0;
  flare = 0;
  private bolt = 0;
  private echoes: { f: Foe; t: number; much: number }[] = [];
  /** Seconds left of the conch's call: blows land harder. */
  roused = 0;
  /** What the last blow touched, for the sparks. */
  struck: Foe | null = null;
  private queued = false;
  /** In a menu while friends play on: no blow lands. */
  away = false;
  private bitten = false;
  private linger = 0;
  /** Seconds left in which the next blow finds only a coat; and what puts me behind whoever struck. */
  primed = 0;
  swap: (f: Foe) => boolean = () => false;
  /** Seconds left of the inner fire, and how much it burns whoever strikes me. */
  ember = 0;
  heat = 0;
  private safe = 0;
  private calm = 0;
  private clever = false;
  /** A tap raises the blade once. Holding it keeps the target in sight. */
  guard = 0;
  private guardRest = 0;
  private opening: Foe | null = null;
  counterTime = 0;
  private seen = new Map<number, number>();

  constructor(
    private realm: Realm,
    private me: Explorer
  ) {}

  /** Four hearts, and one more for every camp sent home and every chapter of the story told, up to twelve. */
  get most(): number {
    return Math.min(12, 4 + this.realm.camps.won + (BEATS[this.realm.beat]?.chapter ?? CHAPTERS.length)) + (this.fed > 0 ? 2 : 0);
  }
  get able(): boolean {
    const m = this.me;
    return !this.down && !m.small && !m.flip && (m.mode === 'walk' || m.mode === 'air' || (!!m.pillion && !m.pillion.car));
  }
  /** I went over the world's seam: what I threw and shot goes along. */
  shift(dx: number, dz: number): void {
    for (const s of this.shots) (s.x += dx), (s.z += dz);
    if (this.thrown) (this.thrown.x += dx), (this.thrown.z += dz);
    (this.going.x += dx), (this.going.z += dz);
  }
  /** Whether anyone is after you. */
  get hunted(): boolean {
    return this.realm.camps.foes.some((f) => !f.down && f.at === this.me.slot);
  }

  get canParry(): boolean {
    return this.able && this.me.mode === 'walk' && this.me.grounded && !this.me.tired &&
      !this.hurls && !this.bare && !this.roll && !this.charge && !this.guardRest &&
      (!this.swing || (this.bitten && !this.shock && !this.lunge));
  }
  /** Only a blade met head-on can be turned. The wyrms are too large. */
  parryable(f: Foe): boolean {
    const m = this.me, shape = this.realm.camps.shape(f);
    const dx = f.x - m.x, dz = f.z - m.z;
    return f.kind !== 8 && (shape === 'cut' || shape === 'sweep') &&
      dx * Math.sin(m.face) + dz * Math.cos(m.face) > 0.25 * Math.hypot(dx, dz);
  }
  /** Keep the actual attacker, even when the roll ends closer to another foe. */
  get counter(): Foe | null {
    const f = this.opening, m = this.me, c = this.realm.camps;
    if (!f || !this.counterTime || f.down || !this.able || !m.grounded || m.mode !== 'walk' || this.swing ||
        this.with.flies || this.bare || (this.aiming && this.hurls) || !c.open(f)) return null;
    return Math.hypot(f.x - m.x, f.z - m.z) - girthOf(f) <= this.reach + 5 &&
      Math.abs(this.realm.floor(f.x, f.z) - m.y) < 1.8 && !c.hid(f, m.x, m.z) ? f : null;
  }
  private offerCounter(f: Foe): void {
    this.opening = f;
    this.counterTime = COUNTER;
  }

  /** Before the body moves. `x`/`z`: where the player is steering. */
  update(dt: number, w: { x: number; z: number; strike: boolean; dodge: boolean; parry?: boolean; held?: boolean; call?: boolean; aim?: { x: number; y: number; z: number }; eye?: { x: number; y: number; z: number } | null }): void {
    const m = this.me;
    m.chased = this.hunted;
    this.roused = Math.max(0, this.roused - dt);
    this.twice = Math.max(0, this.twice - dt);
    this.phoenix = Math.max(0, this.phoenix - dt);
    this.stay = Math.max(0, this.stay - dt);
    if (this.fed && (this.fed = Math.max(0, this.fed - dt)) === 0) this.hp = Math.min(this.hp, this.most);
    this.ready -= dt;
    if ((this.shieldT -= dt) <= 0) this.shield = 0;
    for (let i = this.echoes.length - 1; i >= 0; i--) {
      const e = this.echoes[i];
      if ((e.t -= dt) > 0) continue;
      this.echoes.splice(i, 1);
      if (!e.f.down) this.realm.wound(e.f.id, m.slot, e.much);
    }
    if (w.aim) this.aim = w.aim;
    this.radiate(dt, w.strike, !!w.held);
    this.focus(w.eye ?? null, dt);
    this.flights(dt);
    this.axe(dt, !!w.call);
    this.safe = Math.max(0, this.safe - dt);
    this.guardRest = Math.max(0, this.guardRest - dt);
    this.guard = Math.max(0, this.guard - dt);
    this.counterTime = Math.max(0, this.counterTime - dt);
    if (!this.able || m.mode !== 'walk') this.guard = this.counterTime = 0;
    this.primed = Math.max(0, this.primed - dt);
    this.ember = Math.max(0, this.ember - dt);
    if (this.down) return this.lie(dt);
    this.calm += dt;
    if (this.calm > 5 && this.hp < this.most) {
      this.calm = 3.5;
      this.hp++;
    }
    if (!this.able) this.swing = this.roll = this.shock = 0;
    if (this.diving && (!this.able || m.mode !== 'air')) this.diving = false;
    if (w.strike && this.canDive) {
      this.diving = true;
      this.queued = this.grand = false;
      this.charge = 0;
      m.vy = Math.min(m.vy, -PLUNGE.speed);
      m.spend(1);
      this.did.push('swing');
    }
    if (this.diving) {
      this.biting = false;
      m.pace = 4.2;
      this.suffer();
      return;
    }
    // On your own motorbike the blow is the machine's: it spins about its front wheel.
    const ally = WYRMS[wyrmRidden(m.steed)],
      giant = GIANTS[giantRidden(m.steed)],
      rest = ally ? MAUL[ally.kind].rest : giant ? giant.power.rest : 0.5;
    this.whirl = Math.max(-9, this.whirl - dt); // (time since the last one, whoever it was that struck)
    if (w.strike && !m.driving && m.mode === 'ride' && m.steed >= BIKE && !m.hold && this.whirl <= -rest) {
      this.whirl = WHIRL;
      if (giant) this.power(giant);
      this.did.push(giant ? 'power' : ally ? 'maul' : 'swing');
    }
    if (this.whirl > 0 && !m.driving && !giant && m.mode === 'ride') ally ? this.maul(MAUL[ally.kind]) : this.sweep();
    if (w.dodge && this.able && m.grounded && !this.roll && !m.tired) this.tumble(w.x, w.z);
    else if (w.parry && !w.strike && this.canParry) {
      this.guard = PARRY;
      this.guardRest = 0.55;
      this.swing = 0;
      this.queued = false;
    }
    if (this.roll) {
      // a blow asked for in a roll comes as you rise; after a perfect one, at once
      this.queued ||= w.strike;
      this.rolling(dt);
      if (this.queued && (!this.roll || this.clever)) {
        this.roll = m.dash.t = 0;
        this.cut();
      }
    } else if (w.strike && this.able) {
      if (!this.swing) this.aiming && this.with === FAMILIES[AXE] ? this.throwing(0) : this.cut();
      else if (this.swing < 0.3) this.queued = true;
    }
    if (this.swing) this.swinging(dt);
    else {
      this.biting = false;
      if ((this.linger -= dt) < 0) this.combo = 0;
    }
    if (!this.swing || this.combo !== 3) this.shock = 0;
    this.gather(dt, !!w.held && !this.guard);
    this.piercing(dt);
    m.pace = this.swing ? this.with.pace : this.charge > 0.12 ? 3.4 : this.aiming && !this.locked && !this.hunted && this.wild() ? 3.2 : this.aiming && this.with.flies ? 4.4 : Infinity;
    this.ram();
    this.suffer();
  }

  /** Run after movement so the blow and the landing occupy the same frame.
   * A glide, wall grab, swim or teleport interrupts the dive. */
  afterMove(): void {
    const m = this.me;
    if (!this.diving || (m.mode === 'air' && m.vy < 0)) return;
    this.diving = false;
    if (!this.able || !m.grounded || m.mode !== 'walk' || !(m.did.includes('land') || m.did.includes('thud'))) return;
    const force = Math.min(1, Math.max(0, (m.landingSpeed - PLUNGE.speed) / 12));
    this.shock = PLUNGE.min + (PLUNGE.max - PLUNGE.min) * force;
    this.combo = 3;
    this.biting = this.bitten = true;
    this.swing = PLUNGE.recovery;
    this.did.push('plunge');
    const damage = 2 + Math.round(2 * force);
    this.realm.camps.shockwave(m.x, m.y, m.z, this.shock, f => this.harm(f, damage, true, m.x, m.z));
    this.quarry(m.x, m.z, this.shock, damage);
  }

  private aim: { x: number; y?: number; z: number } | null = null;
  private eye: { x: number; y: number; z: number } | null = null;
  /** While the aim is held (`eye` is where you look from): whom it is on. A blade keeps to one, a bow goes wherever the middle of the view does. */
  aiming = false;
  locked: Foe | null = null;
  /** How whoever is aimed at is moving, and where it was. */
  private going = { x: 0, z: 0, vx: 0, vz: 0 };
  private focus(eye: { x: number; y: number; z: number } | null, dt: number): void {
    const m = this.me,
      a = this.aim;
    this.aiming = !!eye && !!a && !this.down && this.able;
    this.eye = eye;
    m.gaze = null;
    this.sees = null;
    if (!this.aiming) return void (this.locked = null);
    const was = this.locked;
    if (this.hurls) {
      this.locked = this.onLine();
      if (!this.locked) this.sees = this.hunt(this.span);
    }
    else if (!was || was.down || Math.hypot(was.x - m.x, was.z - m.z) > LOCK + 6) this.locked = this.sighted(LOCK);
    const g = this.going,
      on = this.locked;
    if (on && on === was && dt > 0) {
      const k = 1 - Math.exp(-10 * dt);
      g.vx += (Math.max(-9, Math.min(9, (on.x - g.x) / dt)) - g.vx) * k;
      g.vz += (Math.max(-9, Math.min(9, (on.z - g.z) / dt)) - g.vz) * k;
    } else g.vx = g.vz = 0;
    if (on) (g.x = on.x), (g.z = on.z);
    const f = this.hurls ? null : this.locked;
    m.gaze = f ? Math.atan2(f.x - m.x, f.z - m.z) : Math.atan2(a!.x, a!.z);
  }
  // ── the sun's own blows ────────────────────────────────────────────────
  /** All hearts back, and a moment in which nothing lands. */
  awaken(): void {
    this.hp = this.most;
    this.safe = Math.max(this.safe, 1.2);
  }
  /** Flying, strike throws light; held until it rings and let go, a beam that goes through everyone. (On foot it goes with the blade.) */
  private radiate(dt: number, strike: boolean, held: boolean): void {
    this.bolt = Math.max(0, this.bolt - dt);
    this.flare = Math.max(0, this.flare - dt);
    if (!this.me.blaze || this.down || this.away || this.me.mode !== 'carpet') return void (this.beam = 0);
    if (strike && !this.bolt) {
      this.bolt = 0.22;
      this.shine(false);
    }
    if (held) {
      const was = this.beam;
      this.beam += dt;
      if (was < RINGS_AT && this.beam >= RINGS_AT) this.did.push('rings');
      return;
    }
    if (this.beam >= RINGS_AT) this.shine(true);
    this.beam = 0;
  }
  /** Light from the hand, at whoever is nearest the middle of the view, or straight ahead. */
  private shine(full: boolean): void {
    const m = this.me,
      f = this.locked ?? this.sighted(42),
      a = this.aim ?? { x: Math.sin(m.face), z: Math.cos(m.face) },
      y = m.y + 1.3;
    let dx = a.x,
      dy = m.mode === 'carpet' ? (a.y ?? 0) + 0.1 : 0,
      dz = a.z;
    if (f) (dx = f.x - m.x), (dy = this.realm.floor(f.x, f.z) + heightOf(f) * 0.55 - y), (dz = f.z - m.z);
    const l = Math.hypot(dx, dy, dz) || 1,
      s = loose(BOW, -1, m.x + (dx / l) * 0.5, y, m.z + (dz / l) * 0.5, (dx / l) * 1.45, (dy / l) * 1.45, (dz / l) * 1.45);
    s.light = true;
    s.full = full;
    this.shots.push(s);
    this.flare = 0.3;
    if (m.mode === 'carpet') m.face = Math.atan2(dx, dz);
    this.did.push(full ? 'beam' : 'bolt');
  }
  // ── the great blows ────────────────────────────────────────────────────
  /** Strike held on after a blow: the weapon gathers, rings, and is let go. */
  private gather(dt: number, held: boolean): void {
    if (!this.able || this.roll || this.bare) return void (this.charge = 0);
    if (this.swing) return;
    if (held) {
      const was = this.charge;
      this.charge += dt;
      if (was < RINGS_AT && this.charge >= RINGS_AT) this.did.push('rings');
      return;
    }
    if (this.charge >= RINGS_AT) this.great();
    this.charge = 0;
  }
  private great(): void {
    if (ARMS[this.arm].family === AXE) return this.throwing(2);
    this.combo = 2;
    this.cut();
    this.grand = true;
  }
  /** What the great blow does as it lands. True if the ordinary one still follows. */
  private greatly(): boolean {
    const m = this.me,
      family = ARMS[this.arm].family;
    this.grand = false;
    if (this.with.flies) return true;
    if (family === 1 && !m.pillion) {
      m.dash = { x: Math.sin(m.face) * 27, z: Math.cos(m.face) * 27, t: 0.26 };
      this.lunge = { t: 0.28, hit: new Set(), game: new Set() };
      return false;
    }
    const quake = family === 2,
      wide = quake ? 5.6 : this.reach + 1.1;
    for (const f of this.realm.camps.foes) {
      if (f.down || Math.hypot(f.x - m.x, f.z - m.z) > wide + girthOf(f) || Math.abs(this.realm.floor(f.x, f.z) - m.y) > 2) continue;
      if (quake && this.realm.camps.opens(f)) this.realm.unguard(f.id);
      this.harm(f, quake ? 3 : 4, true, m.x, m.z);
      this.realm.camps.shove(f, f.x - m.x, f.z - m.z);
    }
    this.quarry(m.x, m.z, wide, 5);
    return false;
  }
  private piercing(dt: number): void {
    const l = this.lunge,
      m = this.me;
    if (!l) return;
    if ((l.t -= dt) <= 0) return void (this.lunge = null);
    for (const f of this.realm.camps.foes) {
      if (f.down || l.hit.has(f.id) || Math.hypot(f.x - m.x, f.z - m.z) > 1.7 + girthOf(f)) continue;
      l.hit.add(f.id);
      this.harm(f, 4, true, m.x - Math.sin(m.face), m.z - Math.cos(m.face));
    }
    for (const b of this.realm.quarry.beasts) if (!l.game.has(b.id) && this.realm.quarry.alive(b) && Math.hypot(b.x - m.x, b.z - m.z) < 1.9) (l.game.add(b.id), this.fell(b, 4));
  }

  // ── the axe ────────────────────────────────────────────────────────────
  /** The axe this hand would hold is somewhere else. */
  get bare(): boolean {
    return this.thrown?.arm === this.arm;
  }
  private throwing(might: number): void {
    this.toss = might;
    this.combo = 1;
    // (just caught, it is drawn back again before it goes: no faster by hand than by chopping)
    this.swing = this.with.swing[0] + Math.max(0, this.ready - 0.1);
    this.ready = 0;
    this.bitten = this.queued = false;
    if (this.aim) this.me.face = Math.atan2(this.aim.x, this.aim.z);
  }
  private readonly hand = { x: 0, y: 0, z: 0 };
  private palm(): { x: number; y: number; z: number } {
    const m = this.me,
      h = this.hand;
    // (the right one, held out to meet it)
    h.x = m.x - Math.cos(m.face) * 0.42 + Math.sin(m.face) * 0.4;
    h.y = m.y + 1.4;
    h.z = m.z + Math.sin(m.face) * 0.42 + Math.cos(m.face) * 0.4;
    return h;
  }
  private axe(dt: number, called: boolean): void {
    const a = this.thrown;
    if (!a) return;
    // so fast that it would be through a tree in one step: it goes in short ones
    const n = a.state === 'out' ? Math.ceil((dt * FAST) / 0.3) : 1;
    for (let i = 0; i < n && this.thrown === a && (!i || a.state === 'out'); i++) this.wing(a, dt / n, called && !i);
  }
  private wing(a: Thrown, dt: number, called: boolean): void {
    const m = this.me,
      to = this.palm(),
      far = Math.hypot(a.x - m.x, a.z - m.z);
    // carried off, or fallen: it is simply at your side again
    if (far > LEASH * 2 || this.down) return void (this.thrown = null);
    if (a.state !== 'back' && (called || far > LEASH || (m.mode === 'ride' && !m.pillion))) {
      const f = a.foe;
      call(a, to);
      this.did.push('call');
      // torn out of whoever it stood in, it leaves them reeling
      if (f && !f.down) {
        if (this.realm.camps.opens(f)) this.realm.unguard(f.id);
        a.hit.add(f.id);
        this.harm(f, 2, true, m.x, m.z, a.dim);
      }
    }
    if (a.state === 'stuck') {
      a.t += dt;
      if (!a.foe) return;
      if (a.foe.down) return this.drop(a);
      this.lodge(a, a.foe);
      return;
    }
    const { x, z } = a,
      live = a.state === 'out' ? soar(a, dt) : !homeward(a, dt, to);
    if (a.state === 'back' && !live) {
      const fists = this.bare;
      this.thrown = null;
      this.ready = 0.45;
      this.did.push('catch');
      // caught in the middle of a punch: the punch is over, and one still to land comes from the axe
      if (fists && this.swing) {
        const more = !this.bitten || this.queued;
        this.swing = this.combo = 0;
        this.queued = false;
        if (more) this.cut();
      }
      return;
    }
    // (over the hills, not through them)
    if (a.state === 'back') a.y = Math.max(a.y, this.realm.floor(a.x, a.z) + 0.5);
    const dx = a.x - x,
      dz = a.z - z,
      l = dx * dx + dz * dz || 1;
    for (const f of this.realm.camps.foes) {
      if (f.down || a.hit.has(f.id)) continue;
      const u = Math.max(0, Math.min(1, ((f.x - x) * dx + (f.z - z) * dz) / l)),
        y = this.realm.floor(f.x, f.z);
      if (Math.hypot(x + dx * u - f.x, z + dz * u - f.z) > 0.95 + girthOf(f) || a.y < y - 0.3 || a.y > y + heightOf(f)) continue;
      a.hit.add(f.id);
      const fends = a.dim !== 2 && this.realm.camps.guarded(f, x - dx, z - dz);
      this.harm(f, 2 + a.might, true, x - dx, z - dz, a.dim);
      if (a.state === 'back') continue;
      if (fends) return this.drop(a);
      // it stays in whoever is still standing, and goes on through whoever is not
      if (this.realm.camps.hp(f) > 0) {
        stick(a, f);
        this.lodge(a, f);
        return void this.did.push('stick');
      }
    }
    for (const b of this.realm.quarry.beasts) {
      if (!this.realm.quarry.alive(b) || a.hit.has(-1 - b.id)) continue;
      const u = Math.max(0, Math.min(1, ((b.x - x) * dx + (b.z - z) * dz) / l)),
        s = SORTS[b.sort],
        y = this.realm.floor(b.x, b.z);
      if (Math.hypot(x + dx * u - b.x, z + dz * u - b.z) > s.girth + 0.25 || a.y > y + s.tall + 0.5 || a.y < y - 0.3) continue;
      a.hit.add(-1 - b.id);
      this.fell(b, 4 + a.might);
    }
    if (a.state === 'back') return;
    if (this.blocked(a.x, a.y, a.z)) {
      // (its edge in the wall, its handle outside)
      a.x -= dx * 0.2;
      a.z -= dz * 0.2;
      stick(a);
      return void this.did.push('stick');
    }
    const y = this.realm.floor(a.x, a.z);
    if (a.y < y + 0.2) {
      a.y = y + 0.2;
      stick(a);
      this.did.push('stick');
    } else if (!live) this.drop(a);
  }
  /** In whoever it hit, on the side it came from, up hill and down. */
  private lodge(a: Thrown, f: Foe): void {
    const deep = 0.12 + girthOf(f) * 0.7;
    a.x = f.x - Math.sin(a.face) * deep;
    a.y = this.realm.floor(f.x, f.z) + (f.kind === 8 ? 2.1 : 1.35);
    a.z = f.z - Math.cos(a.face) * deep;
  }
  /** Is there a wall or a trunk here? */
  private blocked(x: number, y: number, z: number): boolean {
    for (const w of this.realm.near(x, z)) if (y > w.y0 && y < w.y1 && outside(w, x, z, this.n) < 0 && this.me.solid(w)) return true;
    return this.trunk(x, y, z);
  }
  /** How far along the middle of the view the first solid thing is, from beside you onward. */
  private sight(e: { x: number; y: number; z: number }, dx: number, dy: number, dz: number): number {
    const m = this.me;
    let t = Math.max(0, (m.x - e.x) * dx + (m.z - e.z) * dz) + 0.8;
    for (; t < 45; t += 0.3) {
      const x = e.x + dx * t,
        y = e.y + dy * t + sunk(t * Math.hypot(dx, dz)),
        z = e.z + dz * t;
      if (y < this.realm.floor(x, z) + 0.1 || this.blocked(x, y, z)) break;
    }
    return t;
  }
  /** Down to the ground where it is. */
  private drop(a: Thrown): void {
    stick(a);
    a.y = this.realm.floor(a.x, a.z) + 0.2;
    this.did.push('stick');
  }

  // ── the wild game ──────────────────────────────────────────────────────
  /** Something to creep up on: with the aim held, the feet go softly. */
  private wild(): boolean {
    for (const b of this.realm.quarry.beasts) if (this.realm.quarry.alive(b) && Math.hypot(b.x - this.me.x, b.z - this.me.z) < 32) return true;
    return false;
  }
  /** (A blow it never saw coming counts three times.) */
  private fell(b: Beast, much: number): void {
    this.realm.quarry.strike(b, this.me.slot, b.mood === 'graze' || (b.mood === 'wary' && b.t < 0.5) ? much * 3 : much);
    this.game = b;
    this.did.push('game');
  }
  /** A blow on everything wild within reach; with `wide`, only before you. */
  private quarry(x: number, z: number, reach: number, much: number, wide = -1): void {
    const q = this.realm.quarry,
      m = this.me;
    for (const b of q.beasts) {
      const dx = b.x - x,
        dz = b.z - z,
        d = Math.hypot(dx, dz);
      if (!q.alive(b) || d > reach + SORTS[b.sort].girth * 0.6 || Math.abs(this.realm.floor(b.x, b.z) - m.y) > 2 || (d > 0.8 && (dx * Math.sin(m.face) + dz * Math.cos(m.face)) / d < wide)) continue;
      this.fell(b, much);
    }
  }
  /** Whatever wild thing the middle of the view is on, or (with no eye) is nearest before you. */
  sees: Beast | null = null;
  private hunt(within: number): Beast | null {
    const m = this.me,
      a = this.aim,
      // (a blade has no crosshair: it only has to be the right way round)
      e = this.hurls ? this.eye : null;
    let best: Beast | null = null,
      least = e ? 1.2 : within;
    for (const b of this.realm.quarry.beasts) {
      if (!this.realm.quarry.alive(b)) continue;
      const far = Math.hypot(b.x - m.x, b.z - m.z);
      if (far > within) continue;
      let off = far;
      if (e && a) {
        const l = Math.hypot(a.x, a.y ?? 0, a.z) || 1,
          dx = b.x - e.x,
          dy = this.realm.floor(b.x, b.z) + SORTS[b.sort].tall * 0.6 - e.y - sunk(Math.hypot(dx, b.z - e.z)),
          dz = b.z - e.z,
          on = (dx * a.x + dy * (a.y ?? 0) + dz * a.z) / l;
        off = on > 0 ? Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - on * on)) : 99;
      } else if (a && (a.x * (b.x - m.x) + a.z * (b.z - m.z)) / ((Math.hypot(a.x, a.z) || 1) * (far || 1)) < 0.5) continue;
      if (off < least) (least = off), (best = b);
    }
    return best;
  }

  /** Whoever the middle of the view is on. */
  private onLine(): Foe | null {
    const a = this.aim!,
      e = this.eye!,
      l = Math.hypot(a.x, a.y ?? 0, a.z) || 1;
    let best: Foe | null = null,
      off = 1.1;
    for (const f of this.realm.camps.foes) {
      if (f.down || Math.hypot(f.x - this.me.x, f.z - this.me.z) > this.span) continue;
      const dx = f.x - e.x,
        dy = this.realm.floor(f.x, f.z) + (f.kind === 8 ? 2.4 : 1.2) - e.y - sunk(Math.hypot(dx, f.z - e.z)),
        dz = f.z - e.z,
        on = (dx * a.x + dy * (a.y ?? 0) + dz * a.z) / l,
        d = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - on * on)) - girthOf(f);
      if (on > 0 && d < off) (off = d), (best = f);
    }
    return best;
  }
  get with(): Family {
    return this.bare ? FISTS : FAMILIES[ARMS[this.arm].family];
  }
  /** Whether it is aimed over the shoulder: what flies, and an axe in the hand. */
  get hurls(): boolean {
    return !!this.with.flies || this.with === FAMILIES[AXE];
  }
  /** How far that goes. */
  private get span(): number {
    return this.with.flies ? this.reach : 30;
  }
  /** The moment a blow lands, for things that are not doubts. */
  biting = false;
  get trait(): number {
    return this.bare ? -1 : ARMS[this.arm].dim;
  }
  get reach(): number {
    return this.with.reach * (this.trait === 1 || this.with.flies ? stretch(this.trait) : 1);
  }
  /** Take up another: whatever was under way is let go. One not yet carried goes into a free place, or `place`, or that of the one in hand. */
  take(arm: number, place = this.belt.length < BELT ? this.belt.length : this.belt.indexOf(this.arm)): void {
    if (!this.belt.includes(arm)) this.belt[Math.min(place, this.belt.length)] = arm;
    this.arm = arm;
    this.diving = false;
    this.shock = 0;
    this.guard = this.counterTime = 0;
    this.swing = this.combo = this.charge = 0;
    this.toss = -1;
    this.grand = this.queued = false;
  }
  /** The next weapon carried, or the one before. */
  after(by: number): number {
    const n = this.belt.length;
    return (((this.belt.indexOf(this.arm) + by) % n) + n) % n;
  }
  private cut(): void {
    const m = this.me,
      counter = this.counter,
      far = this.with.flies,
      span = this.reach + (this.trait === 7 ? 7 : 2.1),
      held = this.locked,
      f = counter ?? (far || this.grand ? (this.aiming ? held : this.sighted()) : held ? (Math.hypot(held.x - m.x, held.z - m.z) - girthOf(held) < span ? held : null) : this.nearest(span)),
      prey = f ? null : this.hunt(far ? this.reach : span);
    // (straight out of the catch, it is already the great one)
    this.combo = counter || (this.ready > 0 && !this.bare && ARMS[this.arm].family === AXE) ? 3 : (this.combo % 3) + 1;
    this.guard = this.counterTime = 0;
    this.ready = 0;
    this.grand = false;
    this.toss = -1;
    this.swing = this.with.swing[this.combo - 1];
    this.bitten = this.queued = false;
    if (counter) {
      this.locked = this.aiming ? counter : null;
      this.did.push('counter');
    }
    const target = f ?? prey;
    if (target) {
      const dx = target.x - m.x, dz = target.z - m.z, distance = Math.hypot(dx, dz);
      m.face = Math.atan2(dx, dz);
      const gap = distance - (f ? girthOf(f) : 0) - (this.reach - 1.2);
      if (!far && gap > 0.1 && m.grounded && !m.pillion) {
        const t = counter ? Math.max(0.1, this.with.bite - 0.04) : 0.14;
        m.dash = { x: dx / distance * gap / t, z: dz / distance * gap / t, t, stop: true };
      }
    } else if (far && this.aim) m.face = Math.atan2(this.aim.x, this.aim.z);
    this.did.push('swing');
  }
  /** Whoever is nearest the middle of your view, in range. */
  private sighted(within = this.reach): Foe | null {
    const m = this.me,
      a = this.aim ?? { x: Math.sin(m.face), z: Math.cos(m.face) },
      l = Math.hypot(a.x, a.z) || 1;
    let best: Foe | null = null,
      most = 0.75;
    for (const f of this.realm.camps.foes) {
      const dx = f.x - m.x,
        dz = f.z - m.z,
        d = Math.hypot(dx, dz) || 1,
        dot = (dx * a.x + dz * a.z) / (d * l);
      if (!f.down && d < within && dot > most) (most = dot), (best = f);
    }
    return best ?? this.nearest(6);
  }
  private nearest(within: number): Foe | null {
    let best: Foe | null = null;
    for (const f of this.realm.camps.foes) {
      const d = Math.hypot(f.x - this.me.x, f.z - this.me.z) - girthOf(f);
      if (!f.down && d < within) (within = d), (best = f);
    }
    return best;
  }
  private swinging(dt: number): void {
    this.biting = false;
    const full = this.with.swing[this.combo - 1];
    this.swing = Math.max(0, this.swing - dt);
    if (!this.bitten && full - this.swing >= this.with.bite) {
      this.bitten = this.biting = true;
      this.bite();
    }
    if (this.swing) return;
    this.linger = 0.5;
    if (this.queued) this.cut();
  }
  private bite(): void {
    const m = this.me,
      camps = this.realm.camps,
      arm = this.with,
      heavy = this.combo === 3 && !arm.flies,
      full = this.grand;
    if (full) this.did.push('great');
    if (m.blaze && !arm.flies && this.toss < 0) this.shine(full);
    if (this.grand && !this.greatly()) return;
    if (arm.flies || this.toss >= 0) {
      const f = this.aiming ? this.locked : this.sighted(this.span),
        prey = f ? null : this.aiming ? this.sees : this.hunt(this.span),
        x = m.x + Math.sin(m.face) * 0.5,
        z = m.z + Math.cos(m.face) * 0.5,
        y = m.y + 1.3;
      let dx = Math.sin(m.face),
        dy = 0,
        dz = Math.cos(m.face);
      if (f) {
        // (ahead of one who is walking, and above one so far off that an axe would fall short)
        const v = this.toss >= 0 ? FAST : (ARMS[this.arm].family === BOW ? 38 : 20) * stretch(this.trait) * (full && ARMS[this.arm].family === BOW ? 1.5 : 1),
          lead = this.aiming ? Math.hypot(f.x - x, f.z - z) / v : 0,
          px = f.x + this.going.vx * lead - x,
          pz = f.z + this.going.vz * lead - z,
          flat = Math.hypot(px, pz) || 1,
          up = this.realm.floor(f.x, f.z) + (f.kind === 8 ? 1.9 : 1.2) - y,
          d = Math.hypot(flat, up);
        [dx, dy, dz] = [px / d, (up + (this.toss >= 0 ? falls(d) : 0)) / d, pz / d];
        m.face = Math.atan2(dx, dz);
      } else if (prey) {
        // (a little ahead of whatever is running)
        const far = Math.hypot(prey.x - x, prey.z - z) / 37,
          px = prey.x + Math.sin(prey.face) * prey.speed * far - x,
          pz = prey.z + Math.cos(prey.face) * prey.speed * far - z,
          d = Math.hypot(px, pz) || 1;
        [dx, dy, dz] = [px / d, (this.realm.floor(prey.x, prey.z) + SORTS[prey.sort].tall * 0.6 - y) / d, pz / d];
        m.face = Math.atan2(dx, dz);
      } else if (this.aiming) {
        // to whatever the middle of the view is on, near or far: from the hand that is not the way the eye looks
        const a = this.aim!,
          e = this.eye!,
          l = Math.hypot(a.x, a.y ?? 0, a.z) || 1,
          ax = a.x / l,
          ay = (a.y ?? 0) / l,
          az = a.z / l,
          far = this.sight(e, ax, ay, az),
          to = [e.x + ax * far - x, e.y + ay * far + sunk(far * Math.hypot(ax, az)) - y, e.z + az * far - z],
          d = Math.hypot(...to) || 1;
        [dx, dy, dz] = [to[0] / d, (to[1] + (this.toss >= 0 && far < 45 ? falls(d) : 0)) / d, to[2] / d];
      }
      if (this.toss >= 0) {
        this.thrown = hurl(this.arm, this.trait, x, y, z, dx, dy, dz, this.toss);
        this.toss = -1;
        return void this.did.push('throw');
      }
      const family = ARMS[this.arm].family,
        shot = loose(family, this.trait, x, y, z, dx, dy, dz);
      this.shots.push(shot);
      if (!full) return;
      if (family === BOW) return void Object.assign(shot, { full: true, vx: shot.vx * 1.5, vy: shot.vy * 1.5, vz: shot.vz * 1.5 });
      shot.full = true; // (the middle one is the great one)
      for (const a of [-0.34, 0.34]) this.shots.push(loose(CHAKRA, this.trait, x, y, z, dx * Math.cos(a) + dz * Math.sin(a), dy, dz * Math.cos(a) - dx * Math.sin(a)));
      return;
    }
    for (const f of camps.foes) {
      const dx = f.x - m.x,
        dz = f.z - m.z,
        d = Math.max(0, Math.hypot(dx, dz) - girthOf(f));
      if (f.down || d > this.reach + (m.pillion ? 0.8 : 0) + (heavy ? 0.4 : 0) + (m.great ? 0.9 : 0) || Math.abs(this.realm.floor(f.x, f.z) - m.y) > 2 || (d > 0.8 && !m.pillion && (dx * Math.sin(m.face) + dz * Math.cos(m.face)) / Math.hypot(dx, dz) < (heavy ? 0.1 : arm.wide))) continue;
      if (camps.hid(f, m.x, m.z)) continue;
      if (heavy && arm.breaks && camps.guarded(f, m.x, m.z) && camps.opens(f)) this.realm.unguard(f.id);
      this.harm(f, arm.harm[this.combo - 1], heavy, m.x, m.z);
    }
    this.quarry(m.x, m.z, this.reach + (heavy ? 0.4 : 0), arm.harm[this.combo - 1] + (heavy ? 1 : 0), heavy ? 0.1 : arm.wide);
  }
  /** One blow on one doubt, coming from x, z. */
  private harm(f: Foe, much: number, heavy: boolean, x: number, z: number, trait = this.trait): void {
    const camps = this.realm.camps;
    this.struck = f;
    const { combo, me } = this;
    if (trait !== 2 && camps.guarded(f, x, z)) return void this.did.push('clang');
    if (trait === 3) much++;
    if ((trait === 6 && combo === 2) || (trait === 9 && !me.grounded) || (trait === 10 && combo === 3)) much *= 2;
    much = (much + +(this.roused > 0)) * (camps.open(f) ? 2 : 1) * (me.great ? 2 : 1) * (this.twice ? 2 : 1) * (me.blaze ? 2 : 1);
    this.realm.wound(f.id, me.slot, much);
    if (trait === 0) this.echoes.push({ f, t: 0.45, much: Math.ceil(much / 2) });
    if (trait === 4) me.ghost = Math.max(me.ghost, 0.45);
    if (trait === 5 && combo === 3 && camps.opens(f)) this.realm.unguard(f.id);
    if (trait === 8) for (const o of camps.foes) if (o !== f && !o.down && Math.hypot(o.x - f.x, o.z - f.z) < 3.2) this.realm.wound(o.id, me.slot, 1);
    if (trait === 11 && camps.hp(f) <= 0) this.hp = Math.min(this.most, this.hp + 1);
    this.did.push(heavy ? 'heavy' : 'hit');
  }
  private n = { nx: 0, nz: 0 };
  /** What has left the hand. */
  private flights(dt: number): void {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i],
        { x, z } = s;
      let live = fly(s, dt, this.me);
      const dx = s.x - x,
        dz = s.z - z,
        l = dx * dx + dz * dz || 1;
      for (const f of this.realm.camps.foes) {
        if (f.down || s.hit.has(f.id)) continue;
        const u = Math.max(0, Math.min(1, ((f.x - x) * dx + (f.z - z) * dz) / l)),
          y = this.realm.floor(f.x, f.z);
        if (Math.hypot(x + dx * u - f.x, z + dz * u - f.z) > 0.85 + girthOf(f) || s.y < y - 0.2 || s.y > y + heightOf(f)) continue;
        s.hit.add(f.id);
        this.harm(f, FAMILIES[s.family].harm[0] + (s.full ? (s.family === BOW ? 3 : 1) : 0), !!s.full, x - s.vx, z - s.vz, s.light && s.full ? 2 : s.dim); // (no shield keeps out a beam)
        if (s.family === BOW && s.dim !== 1 && !s.full) {
          live = false;
          break;
        }
      }
      for (const b of this.realm.quarry.beasts) {
        if (!live || !this.realm.quarry.alive(b) || s.hit.has(-1 - b.id)) continue;
        const u = Math.max(0, Math.min(1, ((b.x - x) * dx + (b.z - z) * dz) / l)),
          g = SORTS[b.sort],
          y = this.realm.floor(b.x, b.z);
        if (Math.hypot(x + dx * u - b.x, z + dz * u - b.z) > g.girth || s.y < y - 0.3 || s.y > y + g.tall + 0.35) continue;
        s.hit.add(-1 - b.id);
        this.fell(b, s.full ? 6 : 2);
        if (s.family === BOW && !s.full) live = false;
      }
      if (s.family === BOW && s.y < this.realm.floor(s.x, s.z)) live = false;
      if (this.realm.near(s.x, s.z).some((w) => w.a < 0 && !w.off && s.y > w.y0 && s.y < w.y1 && outside(w, s.x, s.z, this.n) < 0)) live = false;
      if (!live) this.shots.splice(i, 1);
    }
  }
  /** Seven mouths, or one breath: everything before the wyrm you ride, once. */
  private maul(w: (typeof MAUL)['naga']): void {
    const m = this.me,
      now = this.realm.clock;
    for (const f of this.realm.camps.foes) {
      const d = Math.hypot(f.x - m.x, f.z - m.z);
      if (f.down || d > w.reach + girthOf(f) || this.ahead(f, d) < w.wide || Math.abs(this.realm.floor(f.x, f.z) - m.y) > 14 || now - (this.rammed.get(f.id) ?? -9) < WHIRL + 0.1) continue;
      this.rammed.set(f.id, now);
      this.harm(f, w.harm, true, m.x, m.z, 2); // (no shield is any use against it)
    }
    for (const b of this.realm.quarry.beasts) {
      const d = Math.hypot(b.x - m.x, b.z - m.z);
      if (this.realm.quarry.alive(b) && d < w.reach && this.ahead(b, d) > w.wide && Math.abs(this.realm.floor(b.x, b.z) - m.y) < 14) this.fell(b, 9);
    }
  }
  /** The cù-sìth's barks so far. */
  barks = 0;
  /** Seconds in which the phoenix would have me rise again. */
  phoenix = 0;
  /** What a giant does that no other can. */
  private power(g: Giant): void {
    const m = this.me,
      c = this.realm.camps,
      p = g.power,
      third = g.kind === 'cusith' && ++this.barks % 3 === 0,
      reach = third ? THIRD.reach : p.reach,
      off = (o: { x: number; z: number }): number => Math.hypot(o.x - m.x, o.z - m.z),
      level = (o: { x: number; z: number }): boolean => Math.abs(this.realm.floor(o.x, o.z) - m.y) < 14,
      sx = Math.sin(m.face),
      sz = Math.cos(m.face);
    let hit = c.foes.filter((f) => !f.down && level(f) && off(f) < reach + girthOf(f) && this.ahead(f, off(f)) >= p.wide).sort((a, b) => off(a) - off(b));
    if (g.kind === 'ahuizotl') hit.reverse();
    if (p.most) hit = hit.slice(0, p.most);
    for (const f of hit) {
      // (whoever faces the boitatá is looking at it)
      const stares = g.kind === 'boitata' && ((m.x - f.x) * Math.sin(f.face) + (m.z - f.z) * Math.cos(f.face)) / (off(f) || 1) > 0.3,
        opens = stares ? BLINDED.opens : (p.opens ?? 0),
        harm = third ? THIRD.harm : stares ? BLINDED.harm : g.kind === 'haetae' && f.at >= 0 ? p.harm * 2 : p.harm;
      if (harm) this.harm(f, harm, true, m.x, m.z, 2); // (no shield is any use against it)
      if (opens && c.opens(f)) this.realm.unguard(f.id, opens);
      if (p.push === 1) for (let k = 0; k < 2; k++) c.shove(f, f.x - m.x, f.z - m.z);
      else if (p.push) {
        const to = { x: m.x + sx * 5.5, z: m.z + sz * 5.5 };
        for (let k = 0; k < 10 && Math.hypot(to.x - f.x, to.z - f.z) > 2.6; k++) c.shove(f, to.x - f.x, to.z - f.z);
      }
    }
    if (p.harm) for (const b of this.realm.quarry.beasts) if (this.realm.quarry.alive(b) && off(b) < Math.min(reach, 15) && level(b) && this.ahead(b, off(b)) >= p.wide) this.fell(b, 9);
    if (g.kind === 'jackalope') {
      m.vy = 23;
      m.grounded = false;
      m.on = null;
    } else if (g.kind === 'sleipnir') {
      [m.vx, m.vz] = [sx * 62, sz * 62];
      m.rush = Math.max(m.rush, 1.2);
      m.ghost = Math.max(m.ghost, 0.9);
    }
    if (p.shared) this.favour(g);
  }
  /** The good a giant's power does, to whoever rides it and to friends beside it alike. */
  favour(g: Giant): void {
    if (this.down) return;
    if (g.kind === 'phoenix') this.phoenix = FAVOUR.risen;
    else if (g.kind === 'pegasus') this.me.brisk = Math.max(this.me.brisk, FAVOUR.tireless);
    else if (g.kind === 'qilin') (this.shield = Math.max(this.shield, FAVOUR.blows)), (this.shieldT = Math.max(this.shieldT, FAVOUR.blessed));
    else if (g.kind === 'simurgh') this.hp = Math.max(this.hp, Math.min(this.most, this.hp + FAVOUR.hearts));
    else if (g.kind === 'lamassu') this.safe = Math.max(this.safe, FAVOUR.gate);
    else if (g.kind === 'sarimanok') this.twice = Math.max(this.twice, FAVOUR.fortune);
  }
  private ahead(o: { x: number; z: number }, d: number): number {
    return d < 1 ? 1 : ((o.x - this.me.x) * Math.sin(this.me.face) + (o.z - this.me.z) * Math.cos(this.me.face)) / d;
  }
  /** Seconds left of the motorbike's spin, then below nothing until it can spin again. */
  whirl = -9;
  private sweep(): void {
    const m = this.me,
      now = this.realm.clock;
    for (const f of this.realm.camps.foes) {
      if (f.down || Math.hypot(f.x - m.x, f.z - m.z) > 3.1 || Math.abs(this.realm.floor(f.x, f.z) - m.y) > 2 || now - (this.rammed.get(f.id) ?? -9) < 1) continue;
      this.rammed.set(f.id, now);
      this.harm(f, 2, true, m.x, m.z);
    }
    for (const b of this.realm.quarry.beasts) if (this.realm.quarry.alive(b) && Math.hypot(b.x - m.x, b.z - m.z) < 3.1 && Math.abs(this.realm.floor(b.x, b.z) - m.y) < 2 && b.hurt > 0.8) this.fell(b, 3);
  }
  /** A motorbike at speed is a blow of its own. */
  private ram(): void {
    const m = this.me;
    if (m.mode !== 'ride' || m.steed < BIKE || m.speed < 11) return;
    const now = this.realm.clock;
    for (const b of this.realm.quarry.beasts) if (this.realm.quarry.alive(b) && Math.hypot(b.x - m.x, b.z - m.z) < 1.5 && Math.abs(this.realm.floor(b.x, b.z) - m.y) < 1.5 && b.hurt > 0.8) this.fell(b, 4);
    for (const f of this.realm.camps.foes) {
      if (f.down || Math.hypot(f.x - m.x, f.z - m.z) > (m.giant ? 3.4 : 1.7) + girthOf(f) || Math.abs(this.realm.floor(f.x, f.z) - m.y) > 1.5 || now - (this.rammed.get(f.id) ?? -9) < 1.2) continue;
      this.rammed.set(f.id, now);
      // the faster, the harder; a rush goes through a guard, and what is light is thrown out of the way
      if (m.rush && this.realm.camps.opens(f)) this.realm.unguard(f.id);
      this.harm(f, 2 + Math.floor((m.speed - 11) / 8) + (m.rush ? 2 : 0), true, m.x - m.vx, m.z - m.vz);
      this.realm.camps.shove(f, m.vx, m.vz);
    }
  }
  private rammed = new Map<number, number>();
  /** Hearts as they were (or as a friend's gift makes them), on your feet. */
  recall(hp: number): void {
    if (this.down) this.rise(hp, 'up');
    else this.hp = Math.min(this.most, Math.max(this.hp, hp));
  }

  private tumble(x: number, z: number): void {
    const m = this.me,
      l = Math.hypot(x, z);
    // no direction held: a step back
    const dx = l > 0.1 ? x / l : -Math.sin(m.face),
      dz = l > 0.1 ? z / l : -Math.cos(m.face);
    m.dash = { x: dx * 11, z: dz * 11, t: ROLL };
    if (l > 0.1) m.face = Math.atan2(dx, dz);
    m.spend(1.1);
    this.roll = ROLL;
    this.guard = this.counterTime = 0;
    this.safe = SAFE;
    this.swing = this.charge = 0;
    this.toss = -1;
    this.queued = this.clever = false;
    this.did.push('dodge');
  }
  /** A hard landing at a run goes over into a roll. Only on open ground: no ledge is wide enough. */
  tuck(): boolean {
    const m = this.me;
    if (!this.able || this.down || this.roll || this.shock || m.on || m.speed < 3) return false;
    m.dash = { x: Math.sin(m.face) * 9, z: Math.cos(m.face) * 9, t: ROLL };
    this.roll = ROLL;
    this.swing = 0;
    this.queued = this.clever = false;
    return true;
  }
  private rolling(dt: number): void {
    this.roll = Math.max(0, this.roll - dt);
    if (this.clever || !this.safe) return;
    const m = this.me,
      c = this.realm.camps;
    let by: Foe | null = null;
    // Out of a blow at the last moment: whoever threw it is left open.
    for (const f of c.foes) {
      if (f.down || !(f.state === 'strike' || (f.state === 'wind' && c.charge(f) > 0.8)) || !c.lands(f, m.x, m.y, m.z, 1.6)) continue;
      this.realm.unguard(f.id);
      this.clever = true;
      by = f;
    }
    if (!by) return;
    this.offerCounter(by);
    if (this.swapped(by)) this.roll = 0;
    else this.did.push('perfect');
  }

  /** The blow has found a coat, and nobody in it. */
  private swapped(f: Foe): boolean {
    if (!this.swap(f)) return false;
    this.offerCounter(f);
    this.guard = 0;
    this.diving = false;
    this.shock = 0;
    this.me.dash.t = 0;
    this.swing = this.charge = 0;
    this.safe = 0.7;
    this.struck = f;
    this.did.push('swap');
    return true;
  }
  /** Blows that land on me. */
  private suffer(): void {
    const m = this.me,
      c = this.realm.camps;
    if (m.ghost > 0 || m.mode === 'flat' || this.away) return;
    // a boar comes straight at you, and once
    for (const b of this.realm.quarry.beasts) {
      if (b.mood !== 'charge' || this.safe || Math.hypot(b.x - m.x, b.z - m.z) > 1.35 || Math.abs(this.realm.floor(b.x, b.z) - m.y) > 1.2) continue;
      this.wounded(1, b.face);
      return;
    }
    for (const f of c.foes) {
      if (f.down || f.state !== 'strike' || this.seen.get(f.id) === f.blow || !c.lands(f, m.x, m.y, m.z)) continue;
      this.seen.set(f.id, f.blow);
      if (this.safe) continue;
      if (this.guard && this.parryable(f)) {
        this.guard = 0;
        this.safe = 0.26;
        this.struck = f;
        this.realm.unguard(f.id);
        this.offerCounter(f);
        this.did.push('parry');
        return;
      }
      // an arrow met by a swing goes back where it came from
      if (this.swing && c.shape(f) === 'arrow' && ((f.x - m.x) * Math.sin(m.face) + (f.z - m.z) * Math.cos(m.face)) / (Math.hypot(f.x - m.x, f.z - m.z) || 1) > 0.3) {
        this.realm.wound(f.id, m.slot, 4);
        this.struck = f;
        this.did.push('returned');
        continue;
      }
      if (this.primed && this.able && this.swapped(f)) return;
      const burns = this.ember > 0;
      if (!this.wounded(c.heavy(f) && !burns ? 2 : 1, f.face)) continue;
      if (burns) this.realm.wound(f.id, m.slot, this.heat);
      return;
    }
  }
  /** A blow that has found me, going this way. False if something turned it aside. */
  private wounded(much: number, way: number): boolean {
    const m = this.me;
    if (this.shield > 0) {
      this.shield--;
      this.safe = 0.4;
      this.did.push('turned');
      return false;
    }
    this.hp = Math.max(0, this.hp - (m.blaze ? 1 : much));
    if (this.stay) this.hp = Math.max(1, this.hp);
    if (!this.hp && this.phoenix > 0) {
      // out of its own ash, as it does itself: once
      this.phoenix = 0;
      this.hp = this.most;
      this.safe = 1.6;
      this.did.push('risen');
      return false;
    }
    this.calm = 0;
    this.safe = m.blaze ? 1.4 : 0.7;
    this.guard = this.counterTime = 0;
    this.diving = false;
    this.shock = 0;
    this.swing = this.charge = 0;
    this.toss = -1;
    this.lunge = null;
    if (m.mode === 'ride') m.dismount();
    if (!m.blaze || !this.hp) m.furl();
    m.dash = { x: Math.sin(way) * 6, z: Math.cos(way) * 6, t: 0.16 };
    this.did.push(this.hp ? 'hurt' : 'down');
    if (!this.hp) {
      this.down = 0.001;
      this.lift = this.roll = 0;
      m.pace = 0;
    }
    return true;
  }
  /** Seconds before one who lies here wakes elsewhere: longer while somebody could still come. */
  get left(): number {
    const m = this.me;
    return Math.max(0, (m.friends.some((f) => !f.down && !f.away && Math.hypot(f.x - m.x, f.z - m.z) < 150) ? HELPED : ALONE) - this.down);
  }
  private lie(dt: number): void {
    const m = this.me;
    this.down += dt;
    m.pace = 0;
    // (long enough to know that you fell)
    if (this.down > 0.9 && this.down - dt <= 0.9 && this.rescue()) return this.rise(5, 'saved');
    // A friend standing by lifts you; one on a motorbike has you up behind them in a third of the time, from further off.
    let near = 0;
    for (const f of m.friends) if (!f.down && Math.hypot(f.x - m.x, f.y - m.y, f.z - m.z) < helps(f.mode === 'ride')) near = Math.max(near, f.mode === 'ride' ? 3 : 1);
    this.lift = Math.max(0, Math.min(1, this.lift + (near ? (dt * near) / LIFT : -dt)));
    if (this.lift >= 1) return this.rise(2, 'up');
    if (this.left > 0) return;
    // A champion nobody stands up to any more gets its strength back: it is beaten in one fight or not at all.
    if (!m.friends.some((f) => !f.down && Math.hypot(f.x - m.x, f.z - m.z) < 40)) this.realm.mend();
    // Somewhere you know, out of sight of whatever did it.
    const { x, z } = this.realm.haven(m.x, m.z, 32);
    m.put(x, this.realm.floor(x, z), z);
    this.rise(this.most, 'wake');
  }
  private rise(hp: number, how: Fought): void {
    this.hp = Math.min(hp, this.most);
    this.down = this.lift = 0;
    this.safe = 1.5;
    this.calm = 0;
    this.me.pace = Infinity;
    this.did.push(how);
  }
}
