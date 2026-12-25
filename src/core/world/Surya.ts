import type { Explorer } from './Explorer';
import type { Fight } from './Fight';
import type { Realm } from './Realm';
import { girthOf } from './Camps';

/** Seconds of sun a traveller can hold, and the least it takes to begin. */
export const SUN = 45;
/** …and how much longer, for whoever has learnt all the island of guesses can teach. */
export const INSIGHT = 15;
export const LEAST = 12;
/** How far the first flash reaches, and how near a brother or sister must burn to feed yours. */
export const FLASH = 9;
export const TWIN_SUNS = 14;

/**
 * Sūrya form: once all twelve lights burn, they can burn in you. Faster feet, higher leaps, flight without the scarf, blows
 * that throw light, and no breath to run out of. It lasts as long as the sun in you does, and fills again by itself.
 * An ascent is still climbed as yourself: there the light only shows.
 */
export class Surya {
  on = false;
  left = SUN;
  /** Seconds since it last began, for the picture. */
  since = 99;
  /** Set by the island. */
  wise = false;
  constructor(
    private realm: Realm,
    private me: Explorer,
    private fight: Fight
  ) {}
  get most(): number {
    return SUN + (this.wise ? INSIGHT : 0);
  }
  get won(): boolean {
    return this.realm.lights === 12;
  }
  /** Two suns side by side burn half as fast. */
  get twinned(): boolean {
    for (const f of this.me.friends) if (f.blaze && !f.away && Math.hypot(f.x - this.me.x, f.z - this.me.z) < TWIN_SUNS) return true;
    return false;
  }
  /** Why it will not begin here and now, or '' if it will. */
  get barred(): '' | 'dark' | 'hill' | 'busy' | 'spent' {
    const m = this.me;
    if (!this.won) return 'dark';
    if (this.realm.ascentAt(m.x, m.z)) return 'hill';
    if (this.fight.down || m.small || m.flip || m.pillion || m.mode === 'flat' || m.mode === 'ride') return 'busy';
    return this.left < LEAST ? 'spent' : '';
  }
  /** Begin, or let go of it. What stood in the way, if anything did. */
  turn(): Surya['barred'] {
    if (this.on) {
      this.end();
      return '';
    }
    const no = this.barred;
    if (no) return no;
    const m = this.me;
    this.on = m.blaze = true;
    this.since = 0;
    m.tired = false;
    m.stamina = m.most;
    this.fight.awaken();
    for (const f of this.realm.camps.foes) {
      const dx = f.x - m.x,
        dz = f.z - m.z,
        d = Math.hypot(dx, dz) || 1;
      if (f.down || d > FLASH + girthOf(f) || Math.abs(this.realm.floor(f.x, f.z) - m.y) > 5) continue;
      this.realm.wound(f.id, m.slot, 3);
      this.realm.camps.shove(f, (dx / d) * 12, (dz / d) * 12);
    }
    return '';
  }
  /** (In the air, the scarf opens under you: nobody falls for having burnt out.) */
  end(): void {
    this.on = this.me.blaze = false;
  }
  /** Before the body moves. True in the frame it burns out by itself. */
  update(dt: number): boolean {
    const m = this.me;
    this.since += dt;
    if (!this.on) {
      this.left = Math.min(this.most, this.left + dt);
      return false;
    }
    this.left = Math.max(0, this.left - dt * (this.twinned ? 0.5 : 1));
    if (!this.left || this.fight.down || m.small || m.flip || m.mode === 'flat') {
      this.end();
      return true;
    }
    m.blaze = !this.realm.ascentAt(m.x, m.z);
    return false;
  }
}
