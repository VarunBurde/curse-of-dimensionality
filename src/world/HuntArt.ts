import { beside } from '../core/world/Globe';
import type { Treasure } from '../core/world/Hunt';
import { ground } from '../core/world/Land';
import type { Batch } from '../roads/Archipelago';

/** Small painted chests with a light over each. Who looks for one sees it only from close by. */
export function drawChests(b: Batch, list: readonly Treasure[], t: number, x: number, z: number, far: number): void {
  for (const c of list) {
    const u = beside(c.x, x), v = beside(c.z, z);
    if (Math.hypot(u - x, v - z) > far) continue;
    const y = ground(u, v);
    b.add('block', 0x8a4b2a, u, y + 0.26, v, 0.9, 0.52, 0.58);
    b.add('block', 0xa65c33, u, y + 0.62, v, 0.96, 0.24, 0.64);
    for (const s of [-0.3, 0.3]) b.add('block', 0xe0ac45, u + s, y + 0.39, v, 0.09, 0.74, 0.68);
    b.add('dash', 0xffd97a, u, y + 0.5, v, 0.2, 0.22, 0.7);
    b.add('ember', 0xffe39a, u, y + 1.35 + 0.12 * Math.sin(t * 2.4), v, 0.24, 0.42, 0.24, t);
  }
}
