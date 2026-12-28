import { HALF, SPAN, apart, wrap } from './Globe';
import { SEA, ground } from './Land';
import { HIGHWAYS, HIGHWAY_HALF, LANDING, LINKS, OUTLANDS, highwayNear } from './Outland';
import { PARTS, WAYMARKS, turned, waymarkNear } from './Waymarks';

/** What stands beside the highways, and where. The same for everybody, always. */

/** An even throw of the dice, 0–1, for a whole number. */
export const luck = (n: number): number => {
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
};

/** Which country a road is passing, though it may only pass by: its number in OUTLANDS, or the plains' (their length). */
export function passing(x: number, z: number, reach = 240): number {
  let best = OUTLANDS.length,
    near = reach;
  for (let i = 0; i < OUTLANDS.length; i++) {
    const c = OUTLANDS[i],
      d = apart(x, z, c.x, c.z) - c.r;
    if (d < near) (near = d), (best = i);
  }
  return best;
}

/** Trees stand in rows along about a third of each loop, in stretches of 480 m. `loop` is its number among the highways. */
export const rowsAt = (loop: number, along: number): boolean => luck(loop * 40 + Math.floor((wrap(along) + HALF) / 480) + 11) < 0.36;

// ---- lamps ----
/** Metres from one pair of lamps to the next; how far each stands from the middle of the road; and how high its light hangs. */
export const LAMP_APART = 96,
  LAMP_SIDE = HIGHWAY_HALF + 3.4,
  LAMP_TALL = 6.4;
export interface Lamp {
  x: number;
  /** The ground under it (or, for a beacon, what it stands on). */
  y: number;
  z: number;
  /** Which way its arm reaches: over the road. */
  face: number;
  /** One on a pole by the road; a low one round a waymark; or the light on a waymark's highest place, seen from far off. */
  sort: 'road' | 'ring' | 'beacon';
}
function light(): Lamp[] {
  const out: Lamp[] = [],
    pair = (x: number, z: number, tx: number, tz: number): void => {
      const l = Math.hypot(tx, tz);
      for (const s of [-1, 1]) {
        const nx = (-tz / l) * s,
          nz = (tx / l) * s,
          px = wrap(x + nx * LAMP_SIDE),
          pz = wrap(z + nz * LAMP_SIDE);
        // (none in another road, none in the middle of a waymark, none in the water)
        if (highwayNear(px, pz) < LAMP_SIDE - 0.6 || waymarkNear(px, pz, 2)) continue;
        const y = ground(px, pz);
        if (y > SEA + 1) out.push({ x: px, y, z: pz, face: Math.atan2(-nx, -nz), sort: 'road' });
      }
    };
  for (const h of HIGHWAYS) {
    if (h.kind === 'link') continue;
    // (the points are 20 m apart, or nearly)
    const steps = Math.round(((h.points.length - 1) * (h.kind === 'ring' ? 19.2 : 20)) / LAMP_APART);
    for (let i = 0; i < steps; i++) {
      const u = ((i + 0.125) / steps) * (h.points.length - 1),
        k = Math.floor(u),
        [ax, az] = h.points[k],
        [bx, bz] = h.points[k + 1];
      pair(ax + (bx - ax) * (u - k), az + (bz - az) * (u - k), bx - ax, bz - az);
    }
  }
  for (const l of LINKS) for (let r = LANDING + 60; r < l.end - 20; r += LAMP_APART) pair(l.ux * r, l.uz * r, l.ux, l.uz);
  WAYMARKS.forEach((w, i) => {
    const r = w.r + 3,
      n = Math.max(8, Math.min(24, Math.round((2 * Math.PI * r) / 24)));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * 2 * Math.PI,
        x = wrap(w.x + Math.cos(a) * r),
        z = wrap(w.z + Math.sin(a) * r),
        y = ground(x, z);
      if (highwayNear(x, z) > HIGHWAY_HALF + 3 && y > SEA + 0.8 && y - ground(w.x, w.z) < 6) out.push({ x, y, z, face: Math.atan2(-Math.cos(a), -Math.sin(a)), sort: 'ring' });
    }
    let top = PARTS[i][0];
    for (const p of PARTS[i]) if (p[1] && p[3] > top[3]) top = p;
    const [x, z] = turned(w.turn, top[2], top[4]);
    out.push({ x: wrap(w.x + x), y: ground(w.x, w.z) + top[3] + 0.8, z: wrap(w.z + z), face: 0, sort: 'beacon' });
  });
  return out;
}
let lamps: Lamp[] | undefined;
/** Every lamp of the outland. (Worked out when it is first asked for.) */
export const lampsOf = (): readonly Lamp[] => (lamps ??= light());

/** Whether a stone gate spans loop `loop` at `along` (24 m steps): four times round the world, clear of crossings and of waymarks. */
export function gateAt(loop: number, step: number, x: number, z: number): boolean {
  const n = SPAN / 24;
  return (((step - loop * 13 - 7) % (n / 4)) + n / 4) % (n / 4) === 0 && !waymarkNear(x, z, 60) && HIGHWAYS.every((h, i) => i === loop || h.points.every((p) => apart(p[0], p[1], x, z) > 60));
}
