import { BEATS, CHAPTERS } from './Journey';
import type { Explorer } from './Explorer';
import type { Realm } from './Realm';
import { outside } from './Solid';
import type { Foe } from './Camps';
import { ARMS, stretch, BOW, FAMILIES, fly, loose, type Family, type Shot, BELT } from './Arms';
import { BIKE } from './Towns';

export type Fought = 'swing' | 'hit' | 'heavy' | 'clang' | 'dodge' | 'perfect' | 'hurt' | 'down' | 'up' | 'wake' | 'turned' | 'returned';
export const ROLL = 0.46;
const SAFE = 0.36;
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
  private safe = 0;
  private calm = 0;
  private clever = false;
  private seen = new Map<number, number>();

  constructor(
    private realm: Realm,
    private me: Explorer
  ) {}

  /** Four hearts, and one more for every camp sent home and every chapter of the story told, up to twelve. */
  get most(): number {
    return Math.min(12, 4 + this.realm.camps.won + (BEATS[this.realm.beat]?.chapter ?? CHAPTERS.length));
  }
  get able(): boolean {
    const m = this.me;
    return !this.down && !m.small && !m.flip && (m.mode === 'walk' || m.mode === 'air' || !!m.pillion);
  }
  /** Whether anyone is after you. */
  get hunted(): boolean {
    return this.realm.camps.foes.some((f) => !f.down && f.at === this.me.slot);
  }

  /** Before the body moves. `x`/`z`: where the player is steering. */
  update(dt: number, w: { x: number; z: number; strike: boolean; dodge: boolean; aim?: { x: number; y: number; z: number }; eye?: { x: number; y: number; z: number } | null }): void {
    const m = this.me;
    m.chased = this.hunted;
    this.roused = Math.max(0, this.roused - dt);
    this.twice = Math.max(0, this.twice - dt);
    this.stay = Math.max(0, this.stay - dt);
    if ((this.shieldT -= dt) <= 0) this.shield = 0;
    for (let i = this.echoes.length - 1; i >= 0; i--) {
      const e = this.echoes[i];
      if ((e.t -= dt) > 0) continue;
      this.echoes.splice(i, 1);
      if (!e.f.down) this.realm.wound(e.f.id, m.slot, e.much);
    }
    if (w.aim) this.aim = w.aim;
    this.focus(w.eye ?? null);
    this.flights(dt);
    this.safe = Math.max(0, this.safe - dt);
    if (this.down) return this.lie(dt);
    this.calm += dt;
    if (this.calm > 5 && this.hp < this.most) {
      this.calm = 3.5;
      this.hp++;
    }
    if (!this.able) this.swing = this.roll = 0;
    // On your own motorbike the blow is the machine's: it spins about its front wheel.
    this.whirl = Math.max(-0.5, this.whirl - dt);
    if (w.strike && m.mode === 'ride' && m.steed >= BIKE && !m.hold && this.whirl <= -0.5) {
      this.whirl = WHIRL;
      this.did.push('swing');
    }
    if (this.whirl > 0 && m.mode === 'ride') this.sweep();
    if (w.dodge && this.able && m.grounded && !this.roll && !m.tired) this.tumble(w.x, w.z);
    if (this.roll) {
      // a blow asked for in a roll comes as you rise; after a perfect one, at once
      this.queued ||= w.strike;
      this.rolling(dt);
      if (this.queued && (!this.roll || this.clever)) {
        this.roll = m.dash.t = 0;
        this.cut();
      }
    } else if (w.strike && this.able) {
      if (!this.swing) this.cut();
      else if (this.swing < 0.3) this.queued = true;
    }
    if (this.swing) this.swinging(dt);
    else {
      this.biting = false;
      if ((this.linger -= dt) < 0) this.combo = 0;
    }
    m.pace = this.swing ? this.with.pace : this.aiming && this.with.flies ? 4.4 : Infinity;
    this.ram();
    this.suffer();
  }

  private aim: { x: number; y?: number; z: number } | null = null;
  private eye: { x: number; y: number; z: number } | null = null;
  /** While the aim is held (`eye` is where you look from): whom it is on. A blade keeps to one, a bow goes wherever the middle of the view does. */
  aiming = false;
  locked: Foe | null = null;
  private focus(eye: { x: number; y: number; z: number } | null): void {
    const m = this.me,
      a = this.aim;
    this.aiming = !!eye && !!a && !this.down && this.able;
    this.eye = eye;
    m.gaze = null;
    if (!this.aiming) return void (this.locked = null);
    const was = this.locked;
    if (this.with.flies) this.locked = this.onLine();
    else if (!was || was.down || Math.hypot(was.x - m.x, was.z - m.z) > LOCK + 6) this.locked = this.sighted(LOCK);
    const f = this.with.flies ? null : this.locked;
    m.gaze = f ? Math.atan2(f.x - m.x, f.z - m.z) : Math.atan2(a!.x, a!.z);
  }
  /** Whoever the middle of the view is on. */
  private onLine(): Foe | null {
    const a = this.aim!,
      e = this.eye!,
      l = Math.hypot(a.x, a.y ?? 0, a.z) || 1;
    let best: Foe | null = null,
      off = 1.1;
    for (const f of this.realm.camps.foes) {
      if (f.down || Math.hypot(f.x - this.me.x, f.z - this.me.z) > this.reach) continue;
      const dx = f.x - e.x,
        dy = this.realm.floor(f.x, f.z) + 1.2 - e.y,
        dz = f.z - e.z,
        on = (dx * a.x + dy * (a.y ?? 0) + dz * a.z) / l,
        d = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - on * on));
      if (on > 0 && d < off) (off = d), (best = f);
    }
    return best;
  }
  get with(): Family {
    return FAMILIES[ARMS[this.arm].family];
  }
  /** The moment a blow lands, for things that are not doubts. */
  biting = false;
  get trait(): number {
    return ARMS[this.arm].dim;
  }
  get reach(): number {
    return this.with.reach * (this.trait === 1 || this.with.flies ? stretch(this.trait) : 1);
  }
  /** Take up another: whatever was under way is let go. One not yet carried goes into a free place, or `place`, or that of the one in hand. */
  take(arm: number, place = this.belt.length < BELT ? this.belt.length : this.belt.indexOf(this.arm)): void {
    if (!this.belt.includes(arm)) this.belt[Math.min(place, this.belt.length)] = arm;
    this.arm = arm;
    this.swing = this.combo = 0;
    this.queued = false;
  }
  /** The next weapon carried, or the one before. */
  after(by: number): number {
    const n = this.belt.length;
    return (((this.belt.indexOf(this.arm) + by) % n) + n) % n;
  }
  private cut(): void {
    const m = this.me,
      far = this.with.flies,
      span = this.reach + (this.trait === 7 ? 7 : 2.1),
      held = this.locked,
      f = far ? (this.aiming ? held : this.sighted()) : held ? (Math.hypot(held.x - m.x, held.z - m.z) < span ? held : null) : this.nearest(span);
    this.combo = (this.combo % 3) + 1;
    this.swing = this.with.swing[this.combo - 1];
    this.bitten = this.queued = false;
    // The blade finds whoever is closest, and the feet follow it.
    if (f) {
      m.face = Math.atan2(f.x - m.x, f.z - m.z);
      const gap = Math.hypot(f.x - m.x, f.z - m.z) - (this.reach - 1.2);
      if (!far && gap > 0.1 && m.grounded && !m.pillion) m.dash = { x: Math.sin(m.face) * (gap / 0.14), z: Math.cos(m.face) * (gap / 0.14), t: 0.14 };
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
      const d = Math.hypot(f.x - this.me.x, f.z - this.me.z);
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
      heavy = this.combo === 3 && !arm.flies;
    if (arm.flies) {
      const f = this.aiming ? this.locked : this.sighted(),
        x = m.x + Math.sin(m.face) * 0.5,
        z = m.z + Math.cos(m.face) * 0.5,
        y = m.y + 1.3;
      let dx = Math.sin(m.face),
        dy = 0,
        dz = Math.cos(m.face);
      if (f) {
        const d = Math.hypot(f.x - x, f.z - z) || 1;
        [dx, dy, dz] = [(f.x - x) / d, (this.realm.floor(f.x, f.z) + 1.2 - y) / d, (f.z - z) / d];
        m.face = Math.atan2(dx, dz);
      } else if (this.aiming) {
        // to where the middle of the view meets the far distance, not beside it
        const a = this.aim!,
          e = this.eye!,
          l = Math.hypot(a.x, a.y ?? 0, a.z) || 1,
          to = [e.x + (a.x / l) * 45 - x, e.y + ((a.y ?? 0) / l) * 45 - y, e.z + (a.z / l) * 45 - z],
          d = Math.hypot(...to);
        [dx, dy, dz] = [to[0] / d, to[1] / d, to[2] / d];
      }
      this.shots.push(loose(ARMS[this.arm].family, this.trait, x, y, z, dx, dy, dz));
      return;
    }
    for (const f of camps.foes) {
      const dx = f.x - m.x,
        dz = f.z - m.z,
        d = Math.hypot(dx, dz);
      if (f.down || d > this.reach + (m.pillion ? 0.8 : 0) + (heavy ? 0.4 : 0) + (m.great ? 0.9 : 0) || Math.abs(this.realm.floor(f.x, f.z) - m.y) > 2 || (d > 0.8 && !m.pillion && (dx * Math.sin(m.face) + dz * Math.cos(m.face)) / d < (heavy ? 0.1 : arm.wide))) continue;
      if (camps.hid(f, m.x, m.z)) continue;
      if (heavy && arm.breaks && camps.guarded(f, m.x, m.z) && camps.opens(f)) this.realm.unguard(f.id);
      this.harm(f, arm.harm[this.combo - 1], heavy, m.x, m.z);
    }
  }
  /** One blow on one doubt, coming from x, z. */
  private harm(f: Foe, much: number, heavy: boolean, x: number, z: number, trait = this.trait): void {
    const camps = this.realm.camps;
    this.struck = f;
    const { combo, me } = this;
    if (trait !== 2 && camps.guarded(f, x, z)) return void this.did.push('clang');
    if (trait === 3) much++;
    if ((trait === 6 && combo === 2) || (trait === 9 && !me.grounded) || (trait === 10 && combo === 3)) much *= 2;
    much = (much + +(this.roused > 0)) * (camps.open(f) ? 2 : 1) * (me.great ? 2 : 1) * (this.twice ? 2 : 1);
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
        if (Math.hypot(x + dx * u - f.x, z + dz * u - f.z) > 0.85 || s.y < y - 0.2 || s.y > y + 2.6) continue;
        s.hit.add(f.id);
        this.harm(f, FAMILIES[s.family].harm[0], false, x - s.vx, z - s.vz, s.dim);
        if (s.family === BOW && s.dim !== 1) {
          live = false;
          break;
        }
      }
      if (s.family === BOW && s.y < this.realm.floor(s.x, s.z)) live = false;
      if (this.realm.near(s.x, s.z).some((w) => w.a < 0 && !w.off && s.y > w.y0 && s.y < w.y1 && outside(w, s.x, s.z, this.n) < 0)) live = false;
      if (!live) this.shots.splice(i, 1);
    }
  }
  /** Seconds left of the motorbike's spin, then below nothing until it can spin again. */
  whirl = -0.5;
  private sweep(): void {
    const m = this.me,
      now = this.realm.clock;
    for (const f of this.realm.camps.foes) {
      if (f.down || Math.hypot(f.x - m.x, f.z - m.z) > 3.1 || Math.abs(this.realm.floor(f.x, f.z) - m.y) > 2 || now - (this.rammed.get(f.id) ?? -9) < 1) continue;
      this.rammed.set(f.id, now);
      this.harm(f, 2, true, m.x, m.z);
    }
  }
  /** A motorbike at speed is a blow of its own. */
  private ram(): void {
    const m = this.me;
    if (m.mode !== 'ride' || m.steed < BIKE || m.speed < 11) return;
    const now = this.realm.clock;
    for (const f of this.realm.camps.foes) {
      if (f.down || Math.hypot(f.x - m.x, f.z - m.z) > 1.7 || Math.abs(this.realm.floor(f.x, f.z) - m.y) > 1.5 || now - (this.rammed.get(f.id) ?? -9) < 1.2) continue;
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
    this.safe = SAFE;
    this.swing = 0;
    this.queued = this.clever = false;
    this.did.push('dodge');
  }
  /** A hard landing at a run goes over into a roll. Only on open ground: no ledge is wide enough. */
  tuck(): boolean {
    const m = this.me;
    if (!this.able || this.down || this.roll || m.on || m.speed < 3) return false;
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
    // Out of a blow at the last moment: whoever threw it is left open.
    for (const f of c.foes) {
      if (f.down || !(f.state === 'strike' || (f.state === 'wind' && c.charge(f) > 0.8)) || !c.lands(f, m.x, m.y, m.z, 1.6)) continue;
      this.realm.unguard(f.id);
      this.clever = true;
    }
    if (this.clever) this.did.push('perfect');
  }

  /** Blows that land on me. */
  private suffer(): void {
    const m = this.me,
      c = this.realm.camps;
    if (m.ghost > 0 || m.mode === 'flat' || this.away) return;
    for (const f of c.foes) {
      if (f.down || f.state !== 'strike' || this.seen.get(f.id) === f.blow || !c.lands(f, m.x, m.y, m.z)) continue;
      this.seen.set(f.id, f.blow);
      if (this.safe) continue;
      // an arrow met by a swing goes back where it came from
      if (this.swing && c.shape(f) === 'arrow' && ((f.x - m.x) * Math.sin(m.face) + (f.z - m.z) * Math.cos(m.face)) / (Math.hypot(f.x - m.x, f.z - m.z) || 1) > 0.3) {
        this.realm.wound(f.id, m.slot, 4);
        this.struck = f;
        this.did.push('returned');
        continue;
      }
      if (this.shield > 0) {
        this.shield--;
        this.safe = 0.4;
        this.did.push('turned');
        continue;
      }
      this.hp = Math.max(0, this.hp - (c.heavy(f) ? 2 : 1));
      if (this.stay) this.hp = Math.max(1, this.hp);
      this.calm = 0;
      this.safe = 0.7;
      this.swing = 0;
      if (m.mode === 'ride') m.dismount();
      m.dash = { x: Math.sin(f.face) * 6, z: Math.cos(f.face) * 6, t: 0.16 };
      this.did.push(this.hp ? 'hurt' : 'down');
      if (!this.hp) {
        this.down = 0.001;
        this.lift = this.roll = 0;
        m.pace = 0;
      }
      return;
    }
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
