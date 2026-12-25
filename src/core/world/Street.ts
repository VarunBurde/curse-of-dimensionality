import { outside } from './Solid';
import { ground } from './Land';
import type { Realm } from './Realm';

/** A villager keeps a place in the story even while giving a car room.
 * All offsets are relative to that place. After the tail passes, walk back. */
export class Sidestep {
  x = 0;
  z = 0;
  speed = 0;
  face = 0;
  private towardX = 0;
  private towardZ = 0;
  private wait = 0;
  private normal = { nx: 0, nz: 0 };

  avoid(r: Realm, x: number, z: number, car: { x: number; y: number; z: number; face: number; speed: number }, reverse: boolean, horn: boolean): void {
    const sx = Math.sin(car.face), sz = Math.cos(car.face),
      dx = x - car.x, dz = z - car.z, side = dx * sz - dz * sx,
      ahead = (dx * sx + dz * sz) * (reverse ? -1 : 1);
    if (ahead < -2.6 || ahead > 3.6 + car.speed * .65 + (horn ? 6 : 0) || Math.abs(side) > 1.87) return;
    const y = ground(x, z);
    if (Math.abs(y - car.y) > 2.5) return;
    const length = (side >= 0 ? 2.35 : -2.35) - side;
    let tx = sz * length, tz = -sx * length;
    // Don't run through a wall or step off a bank. Try the other side.
    const near = r.near(x, z);
    for (let i = 0; i < 2; i++) {
      let safe = Math.abs(ground(x + tx, z + tz) - y) < .7;
      for (const s of near) {
        if (s.off || s.paint || s.y1 < y + .35 || s.y0 > y + 1.5) continue;
        if (outside(s, x + tx, z + tz, this.normal) < .35 || outside(s, x + tx * .5, z + tz * .5, this.normal) < .25) {
          safe = false;
          break;
        }
      }
      if (safe) {
        this.towardX = tx;
        this.towardZ = tz;
        this.wait = .64;
        return;
      }
      tx = -sz * (length + 2 * side);
      tz = sx * (length + 2 * side);
    }
  }

  update(dt: number): void {
    this.wait = Math.max(0, this.wait - dt);
    const dx = (this.wait ? this.towardX : 0) - this.x, dz = (this.wait ? this.towardZ : 0) - this.z;
    const dist = Math.hypot(dx, dz), step = Math.min(dist, dt * (this.wait ? 5.8 : 1.74));
    this.speed = step / Math.max(.001, dt);
    if (!step) return;
    this.x += dx * (step / dist);
    this.z += dz * (step / dist);
    this.face = Math.atan2(dx, dz);
  }
}
