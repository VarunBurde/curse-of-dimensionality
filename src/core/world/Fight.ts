import type { Explorer } from './Explorer';
import type { Realm } from './Realm';
import type { Foe } from './Camps';

export type Fought = 'swing' | 'hit' | 'heavy' | 'clang' | 'dodge' | 'perfect' | 'hurt' | 'down' | 'up' | 'wake';
const SWING = 0.4;
const FINISH = 0.62;
const BITE = 0.13; // into a swing, when it lands
export const ROLL = 0.46;
const SAFE = 0.36;
const REACH = 2.7;
/** Seconds lying down before you wake by yourself: at once when alone, later when a friend could come. */
const ALONE = 2.4;
const HELPED = 12;
export const LIFT = 1.4;

/** One traveller's sword, dodge and hearts. Only you decide whether you were hit, on your own screen. */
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
  /** What the last blow touched, for the sparks. */
  struck: Foe | null = null;
  private queued = false;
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

  /** Four hearts, and one more for every camp sent home. */
  get most(): number {
    return 4 + this.realm.camps.won;
  }
  get able(): boolean {
    const m = this.me;
    return !this.down && !m.small && !m.flip && (m.mode === 'walk' || m.mode === 'air');
  }
  /** Whether anyone is after you. */
  get hunted(): boolean {
    return this.realm.camps.foes.some((f) => !f.down && f.at === this.me.slot);
  }

  /** Before the body moves. `x`/`z`: where the player is steering. */
  update(dt: number, w: { x: number; z: number; strike: boolean; dodge: boolean }): void {
    const m = this.me;
    this.safe = Math.max(0, this.safe - dt);
    if (this.down) return this.lie(dt);
    this.calm += dt;
    if (this.calm > 5 && this.hp < this.most) {
      this.calm = 3.5;
      this.hp++;
    }
    if (!this.able) this.swing = this.roll = 0;
    if (w.dodge && this.able && m.grounded && !this.roll && !m.tired) this.tumble(w.x, w.z);
    if (this.roll) this.rolling(dt);
    else if (w.strike && this.able) {
      if (!this.swing) this.cut();
      else if (this.swing < 0.3) this.queued = true;
    }
    if (this.swing) this.swinging(dt);
    else if ((this.linger -= dt) < 0) this.combo = 0;
    m.pace = this.swing ? 2.2 : Infinity;
    this.suffer();
  }

  private cut(): void {
    const m = this.me,
      f = this.nearest(4.8);
    this.combo = (this.combo % 3) + 1;
    this.swing = this.combo === 3 ? FINISH : SWING;
    this.bitten = this.queued = false;
    // The blade finds whoever is closest, and the feet follow it.
    if (f) {
      m.face = Math.atan2(f.x - m.x, f.z - m.z);
      const gap = Math.hypot(f.x - m.x, f.z - m.z) - 1.5;
      if (gap > 0.1 && m.grounded) m.dash = { x: Math.sin(m.face) * (gap / 0.14), z: Math.cos(m.face) * (gap / 0.14), t: 0.14 };
    }
    this.did.push('swing');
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
    const full = this.combo === 3 ? FINISH : SWING;
    this.swing = Math.max(0, this.swing - dt);
    if (!this.bitten && full - this.swing >= BITE) {
      this.bitten = true;
      this.bite();
    }
    if (this.swing) return;
    this.linger = 0.5;
    if (this.queued) this.cut();
  }
  private bite(): void {
    const m = this.me,
      camps = this.realm.camps,
      heavy = this.combo === 3;
    for (const f of camps.foes) {
      const dx = f.x - m.x,
        dz = f.z - m.z,
        d = Math.hypot(dx, dz);
      if (f.down || d > REACH + (heavy ? 0.4 : 0) || Math.abs(this.realm.floor(f.x, f.z) - m.y) > 2 || (d > 0.8 && (dx * Math.sin(m.face) + dz * Math.cos(m.face)) / d < 0.3)) continue;
      this.struck = f;
      if (camps.guarded(f, m.x, m.z)) {
        this.did.push('clang');
        continue;
      }
      this.realm.wound(f.id, m.slot, (heavy ? 2 : 1) * (camps.open(f) ? 2 : 1));
      this.did.push(heavy ? 'heavy' : 'hit');
    }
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
    for (const f of c.foes) {
      if (f.down || f.state !== 'strike' || this.seen.get(f.id) === f.blow || !c.lands(f, m.x, m.y, m.z)) continue;
      this.seen.set(f.id, f.blow);
      if (this.safe) continue;
      this.hp = Math.max(0, this.hp - (f.kind === 2 ? 2 : 1));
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
  private lie(dt: number): void {
    const m = this.me;
    this.down += dt;
    m.pace = 0;
    let near = false;
    for (const f of m.friends) near ||= !f.down && Math.hypot(f.x - m.x, f.y - m.y, f.z - m.z) < 2.6;
    this.lift = Math.max(0, Math.min(1, this.lift + (near ? dt / LIFT : -dt)));
    if (this.lift >= 1) return this.rise(2, 'up');
    if (this.down < (m.friends.some((f) => !f.down) ? HELPED : ALONE)) return;
    m.put(3, this.realm.floor(3, 12), 12);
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
