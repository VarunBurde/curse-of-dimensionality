import { LINE, SPLINES, WIDTH, type Circuit } from '../core/world/Circuit';
import { beside } from '../core/world/Globe';
import type { Gate } from '../core/world/Race';
import { ground } from '../core/world/Land';
import type { Batch } from '../roads/Archipelago';

/** One gate: two cloth markers, and a chequered banner over the first and the last. Never changes the solids. */
function gate(b: Batch, g: Gate, next: boolean, finish: boolean, x: number, z: number): void {
  const p = { x: beside(g.x, x), z: beside(g.z, z), y: g.y, face: g.face };
  if (Math.hypot(x - p.x, z - p.z) > 115) return;
  const yellow = next ? 0xffb533 : 0x56dded;
  const dx = Math.cos(p.face), dz = -Math.sin(p.face);
  for (const side of [-1, 1]) {
    const u = p.x + WIDTH * side * dx, v = p.z + WIDTH * side * dz;
    const y = ground(u, v);
    b.add('block', 0x212732, u, y + 2, v, .12, 4, .12, p.face);
    b.add('dash', yellow, u, y + 1.8, v, .155, 3.1, .155, p.face);
    b.add('dash', yellow, u + dx * side * .35, y + 2.7, v + dz * side * .35, .64, 2.44, .045, p.face);
    for (let n = 0; n < 3; n++) b.add('block', 0x102439, u + dx * side * .35, y + 2.12 + n * .37, v + dz * side * .35, .68, .16, .062, p.face, -.33 * side);
    if (next) b.add('ember', 0xffebac, u, y + 4.22, v, .21, .36, .21);
  }
  if (finish) {
    for (let s = 0; s < 22; s++) for (let j = 0; j < 2; j++) {
      const l = WIDTH * ((s + .5) / 11 - 1);
      b.add('block', (s + j) % 2 ? 0x111524 : 0xffedd2, p.x + dx * l, p.y + 3.45 + j * .46, p.z + dz * l, WIDTH / 11, .46, .065, p.face);
    }
    b.add('dash', yellow, p.x, p.y + 3.01, p.z, 2 * WIDTH, .062, .065, p.face);
  }
}
/** The gates of a race while it is being made. */
export function drawMade(b: Batch, gates: readonly Gate[], x: number, z: number): void {
  gates.forEach((g, i) => gate(b, g, i === gates.length - 1, !i, x, z));
}
/** The next two gates; on the Kite Rally, gold chevrons follow the centreline around blind corners. */
export function drawRally(b: Batch, run: Circuit, x: number, z: number): void {
  for (let i = run.next; i <= Math.min(run.finish, run.next + 1); i++) gate(b, run.course[i], i === run.next, !i || i === run.finish, x, z);
  if (run.made) return; // (nobody laid a road between those)
  const first = Math.max(0, run.next - 1) * SPLINES;
  for (let i = first; i < Math.min(LINE.length - 1, first + SPLINES * 3); i += 2) {
    const p = LINE[i], q = LINE[i + 1], turn = Math.atan2(q.x - p.x, q.z - p.z);
    if (Math.hypot(x - p.x, z - p.z) > 70) continue;
    const color = i < run.next * SPLINES ? 0xffc154 : 0x7ce6ef;
    for (const s of [-1, 1]) b.add('dash', color, p.x + Math.cos(turn) * s * .26, p.y + .096, p.z - Math.sin(turn) * s * .26, .71, .04, .134, turn + s * .58);
  }
}
