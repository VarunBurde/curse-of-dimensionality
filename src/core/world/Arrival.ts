import type { Explorer, Wish } from './Explorer';
import { ground } from './Land';

/** How a new traveller comes into the world: out of the sky south of the village, and down to Tārā on the scarf. */
const FROM = { z: 64, high: 62 }, TO = { x: 4, z: 15 };
/** Below this the scarf opens when asked; below the other it opens by itself. */
const MAY = 16, MUST = 10;

export class Arrival {
  /** Still in the air. */
  on = false;
  /** The scarf has been out. */
  open = false;
  private asked = false;

  begin(me: Explorer, gently = false): void {
    me.put(me.x, ground(me.x, FROM.z) + (gently ? MUST : FROM.high), FROM.z);
    me.face = Math.PI;
    me.grounded = false;
    me.mode = 'air';
    this.on = true;
    this.open = this.asked = false;
  }
  /** Before each step of the traveller. True at the moment the scarf opens. */
  steer(me: Explorer, w: Wish): boolean {
    if (!this.on) return false;
    if (me.grounded || (me.mode !== 'air' && me.mode !== 'glide')) return (this.on = false);
    // (who touches nothing is carried to her)
    const dx = TO.x - me.x, dz = TO.z - me.z, d = Math.hypot(dx, dz);
    if (Math.hypot(w.x, w.z) < 0.1 && d > 2) (w.x = dx / d), (w.z = dz / d);
    if (this.open) return false;
    const high = me.y - ground(me.x, me.z);
    this.asked ||= w.jump;
    w.jump = false;
    if (high > (this.asked ? MAY : MUST)) return false;
    me.mode = 'glide';
    me.did.push('glide');
    return (this.open = true);
  }
}
