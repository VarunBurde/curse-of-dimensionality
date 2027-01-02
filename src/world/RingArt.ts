import { RINGS, ROUND, gapsOf, stonesOf, type Ring } from '../core/world/Rings';
import { ground } from '../core/world/Land';
import type { Batch } from '../roads/Archipelago';

const FAR = 170, GREYS = [0x8f8b80, 0x7f7d76, 0x9a9486];
const ALL = RINGS.map((_, n) => stonesOf(n)), GAPS = RINGS.map((_, n) => gapsOf(n));
/** How far each stone that can be missing stands out of the ground, 0–1. */
const up = RINGS.map(() => [0, 1, 1]);

/** The stone rings: worn grey pillars; bare earth where one is gone; flowers and small flames once a ring is whole. */
export function drawRings(b: Batch, ring: Ring, done: number, t: number, dt: number, x: number, z: number, calm: boolean): void {
  for (let n = 0; n < RINGS.length; n++) {
    const r = RINGS[n];
    if (Math.hypot(r.x - x, r.z - z) > FAR) continue;
    const whole = (done >> n) & 1, here = ring.n === n;
    for (let i = 0; i < ALL[n].length; i++) {
      const s = ALL[n][i], g = GAPS[n].indexOf(s), floor = s.y0 + 0.5;
      let k = 1;
      if (g >= 0) {
        const to = whole || g === 0 || (here && s.off) ? 0 : 1;
        k = up[n][g] += calm ? to - up[n][g] : Math.max(-dt * 1.4, Math.min(dt * 1.4, to - up[n][g]));
      }
      const h = (s.y1 - floor) * k;
      if (h > 0.05) {
        b.add('crown', GREYS[i % 3], s.x, floor + h / 2 - 0.1, s.z, 0.44, h + 0.2, 0.36, i * 2.1);
        b.add('crown', 0x66793f, s.x, floor + 0.08, s.z, 0.5, 0.16, 0.46, i);
      }
      if (k > 0.5) continue;
      b.add('drum', 0xa98f68, s.x, floor + 0.02, s.z, 0.52, 0.05, 0.52);
      if (whole) b.add('ember', 0xffd27a, s.x, floor + 0.7 + (calm ? 0 : 0.08 * Math.sin(t * 2 + i)), s.z, 0.16, 0.3, 0.16, t * 0.6);
      else if (here && ring.full > 0) b.add('ring', 0xffe39a, s.x, floor + 0.09, s.z, 0.25 + 0.45 * ring.full, 1, 0.25 + 0.45 * ring.full);
    }
    if (!whole) continue;
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4, d = ROUND * 0.72 * Math.sqrt((i + 0.5) / 14), u = r.x + Math.cos(a) * d, v = r.z + Math.sin(a) * d, y = ground(u, v);
      b.add('leaf', 0x5f8a3c, u, y + 0.08, v, 0.14, 0.1, 0.14, i);
      b.add('leaf', [0xffffff, 0xffc86a, 0xf29ac0][i % 3], u, y + 0.2, v, 0.1, 0.07, 0.1, i);
    }
  }
}
