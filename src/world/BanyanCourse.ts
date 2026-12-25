import { BANYAN, type BanyanRun } from '../core/world/BanyanRun';
import { ground } from '../core/world/Land';
import type { Batch } from '../roads/Archipelago';

const gold = 0xffca63, pearl = 0xfff3c4, blue = 0x75edff;
const ghost = { x: 0, y: 0, z: 0 };

/** A brass hoop with a sun at the crown. The following hoop is a thin rim,
 * so a runner can line up the turn before crossing the current one. */
function hoop(b: Batch, index: number, preview: boolean, t: number): void {
  const g = BANYAN[index], from = BANYAN[index - 1] ?? g, to = BANYAN[index + 1] ?? g;
  const yaw = index && to !== g ? Math.atan2(to.x - from.x, to.z - from.z) : 0;
  const x = g.x, z = g.z, y = g.y + 1.04, r = g.step === 'jump' ? 1.66 : 2.06;
  const cos = Math.cos(yaw), sin = Math.sin(yaw), colour = g.step === 'jump' ? 0xff9960 : gold;
  b.add('ring', preview ? 0xafc5c9 : colour, x, y, z, r, 1, r, yaw, 0, Math.PI / 2);
  if (preview) return;
  b.add('ring', pearl, x, y, z, r - 0.1, 1, r - 0.1, yaw, 0, Math.PI / 2);
  for (let k = -5; k <= 5; k++) {
    const a = k * Math.PI / 8, u = Math.sin(a) * (r + 0.08), v = Math.cos(a) * (r + 0.08);
    b.add('ember', k % 2 ? colour : pearl, x + cos * u, y + v, z - sin * u, 0.075, k % 2 ? 0.1 : 0.19, 0.075, yaw, -a);
  }
  b.star(pearl, x, y + r + 0.13, z, 0.38 + Math.sin(t * 4) * 0.04);
  if (g.step === 'start' || g.step === 'finish') {
    for (const side of [-1, 1]) {
      b.add('drum', 0x794633, x + side * 2.28, g.y + 1.24, z, 0.05, 2.5, 0.05);
      b.add('jewel', gold, x + side * 2.28, g.y + 2.62, z, 0.11, 0.19, 0.11);
      b.add('block', 0xa22b25, x + side * 2.52, g.y + 1.79, z, 0.48, 1.13, 0.05);
      b.add('dash', gold, x + side * 2.52, g.y + 1.35, z, 0.48, 0.04, 0.06);
      b.add('ember', gold, x + side * 2.52, g.y + 1.87, z, 0.12, 0.23, 0.04);
    }
  }
}

export function drawBanyan(b: Batch, run: BanyanRun, player: { x: number; z: number }, camera: number, time: number, calm: boolean): void {
  const t = calm ? 0 : time, n = run.next;
  hoop(b, n, false, t);
  if (!n) return;
  if (n + 1 < BANYAN.length) hoop(b, n + 1, true, t);
  // Dots follow the intended arc through the air. A pair of chevrons on
  // the ground marks the takeoff point for the high rings.
  const a = BANYAN[n - 1], p = run.target, dx = p.x - a.x, dz = p.z - a.z;
  const yaw = Math.atan2(dx, dz);
  for (let j = 1; j < 11; j++) {
    const u = j / 11, x = a.x + dx * u, z = a.z + dz * u;
    const rise = p.step === 'jump' ? Math.max(0, Math.sin((u - 0.55) * 3.5)) * 1.5 : 0;
    const size = 0.055 + Math.max(0, Math.cos(t * 6 - j * 0.8)) * 0.044;
    b.add('ember', pearl, x, ground(x, z) + 0.16 + rise, z, size, size, size * 1.6, yaw);
  }
  if (p.step === 'jump') for (const side of [-1, 1]) {
    const x = p.x - Math.sin(yaw) * 3.8 + side * Math.cos(yaw) * 0.45;
    const z = p.z - Math.cos(yaw) * 3.8 - side * Math.sin(yaw) * 0.45;
    b.add('dash', gold, x, ground(x, z) + 0.08, z, 1.12, 0.05, 0.17, yaw + side * 0.6);
  }
  if (!run.best || !run.ghost(run.elapsed, ghost)) return;
  // Running neck and neck, the light should be by the shoulder, clear of
  // the player's face. Ease it back to the recorded line as they separate.
  const side = Math.max(0, 1 - Math.hypot(player.x - ghost.x, player.z - ghost.z) / 2);
  for (let j = 0; j < (calm ? 1 : 9); j++) {
    if (!run.ghost(run.elapsed - j * 0.045, ghost)) continue;
    const x = ghost.x + side * Math.cos(camera), z = ghost.z - side * Math.sin(camera);
    if (!j) b.star(blue, x, ghost.y + 1.15, z, 0.31);
    else b.add('ember', blue, x, ghost.y + 1.15, z, 0.083 - j * 0.009);
  }
}
