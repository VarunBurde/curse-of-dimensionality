import type { Batch } from '../roads/Archipelago';
import { BOWLS, FLOOR, GATE, HOST, ISLET, LANDING, PIECES, PILLARS, PLATES, SIDE, START, TILE, WIPE, tileX, tileZ, type Islet } from '../core/world/Islet';
import { NEURONS } from '../core/world/Learner';
import type { Kit } from './CityArt';

/** What it believes: blue, through undecided plaster, to gold. The lamps differ in shape as well: gold is a flame, blue a drop. */
const BLUE = [0x2c, 0x62, 0xb0],
  MIDST = [0xcf, 0xc6, 0xb2],
  GOLD = [0xf0, 0xa8, 0x24];
const mix = (p: number): number => {
  const k = Math.min(1, Math.abs(p - 0.5) * 2),
    to = p > 0.5 ? GOLD : BLUE;
  return (Math.round(MIDST[0] + (to[0] - MIDST[0]) * k) << 16) | (Math.round(MIDST[1] + (to[1] - MIDST[1]) * k) << 8) | Math.round(MIDST[2] + (to[2] - MIDST[2]) * k);
};
const STONE = 0xc9b48e,
  PALE = 0xe2d3b0,
  COPPER = 0xa8653a,
  VERDIGRIS = 0x5f9c8c;
/** Tiles each way on the small picture over a pillar. */
const PANE = 6;

/** What stands still: the ground, its roots, the five pillars, the two bowls, the gate. */
export function drawIslet(kit: Kit): void {
  kit.move(ISLET.x, ISLET.y, ISLET.z);
  PIECES.forEach(([x, z, r], i) => {
    kit.add('drum', 0xa9b36c, x, -0.18 - i * 0.004, z, r * 2, 0.36, r * 2);
    kit.add('drum', STONE, x, -0.95, z, r * 1.96, 1.2, r * 1.96);
    kit.add('drum', PALE, x, -0.5, z, r * 2.02, 0.14, r * 2.02);
    // below, rock that narrows to a root, course under course
    let y = -1.5,
      w = r * 1.9;
    for (let k = 0; k < 4; k++) {
      const h = r * (0.34 + 0.12 * k);
      kit.add('taper', [0x9a8468, 0x8a755c, 0x7b6852, 0x6b5a48][k], x + Math.sin(i * 2 + k) * 0.5, y - h / 2, z + Math.cos(i * 3 + k) * 0.5, w, h, w, i + k, Math.PI);
      y -= h * 0.96;
      w *= 0.72;
    }
    kit.add('cone', 0x5d4f41, x + Math.sin(i * 2 + 3) * 0.5, y - r * 0.35, z + Math.cos(i * 3 + 3) * 0.5, w, r * 0.75, w, i, Math.PI);
  });
  // green along the rim, where nobody has to walk
  for (let i = 0; i < 54; i++) {
    const [x, z, r] = PIECES[i % PIECES.length],
      a = i * 2.4,
      px = x + Math.cos(a) * r * 0.95,
      pz = z + Math.sin(a) * r * 0.95;
    if (PIECES.some(([qx, qz, q], n) => n !== i % PIECES.length && Math.hypot(px - qx, pz - qz) < q + 0.2) || Math.hypot(px - LANDING.x, pz - LANDING.z) < 5) continue;
    kit.add('bush', [0x6d8f48, 0x86a654, 0xc98f5a][i % 3], px, 0.3, pz, 1.5 + (i % 4) * 0.25, 1, 1.4, a);
    if (i % 3 === 0) kit.add('bush', 0x5f7f42, px, -0.8, pz, 1.3, 2.2, 1.2, a);
  }
  // turf that is not all one green, small flowers, and a way of flat stones from where one lands
  for (let i = 0; i < 46; i++) {
    const [x, z, r] = PIECES[i % PIECES.length],
      a = i * 2.4 + 1,
      d = r * (0.25 + 0.6 * ((i * 0.618) % 1)),
      px = x + Math.cos(a) * d,
      pz = z + Math.sin(a) * d;
    if (Math.abs(px - FLOOR.x) < 7.2 && Math.abs(pz - FLOOR.z) < 7.2) continue;
    kit.add('drum', [0x97a95c, 0xbcbf7a, 0xa0a45c][i % 3], px, 0.004 + (i % 9) * 0.001, pz, 2.2 + (i % 4) * 0.7, 0.012, 1.7 + (i % 3) * 0.6, a);
    for (let k = 0; k < 3; k++) kit.add('bush', [0xf2ead0, 0xe8a24a, 0x7fa0dc][(i + k) % 3], px + Math.cos(a + k * 2) * 0.7, 0.09, pz + Math.sin(a + k * 2) * 0.7, 0.24, 0.2, 0.24, k);
    kit.add('bush', 0x7f9a4c, px, 0.12, pz, 0.8, 0.42, 0.8, a);
  }
  const slab = (x: number, z: number, i: number): Kit => kit.add('drum', i % 2 ? PALE : STONE, x, 0.035, z, 1.05 + (i % 3) * 0.12, 0.07, 0.95, i);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++) slab(s * (6.9 + (i % 2) * 0.12), 9.6 - i * 2.1, i);
    for (let i = 0; i < 4; i++) slab(s * (2.9 + i * 1.15), 13.4 - i * 0.95, i);
    for (let i = 0; i < 3; i++) slab(s * (8.5 + i * 1.25), 3.4, i);
  }
  // the floor is set in a copper frame
  const w = SIDE * TILE;
  kit.add('box', 0x6f6250, FLOOR.x, 0.01, FLOOR.z, w + 0.7, 0.05, w + 0.7);
  for (const s of [-1, 1]) {
    kit.add('box', COPPER, FLOOR.x + (s * (w + 0.5)) / 2, 0.05, FLOOR.z, 0.22, 0.1, w + 0.72);
    kit.add('box', COPPER, FLOOR.x, 0.05, FLOOR.z + (s * (w + 0.5)) / 2, w + 0.72, 0.1, 0.22);
  }
  for (const p of PILLARS) {
    kit.add('drum', PALE, p.x, 0.12, p.z, 1.5, 0.24, 1.5);
    kit.add('taper', STONE, p.x, 0.62, p.z, 1.15, 0.8, 1.15);
    kit.add('drum', 0xd8c49a, p.x, 1.75, p.z, 0.78, 1.7, 0.78);
    for (const y of [1.05, 2.5]) kit.add('drum', COPPER, p.x, y, p.z, 0.92, 0.1, 0.92);
    kit.add('taper', STONE, p.x, 2.85, p.z, 1.1, 0.6, 1.1, 0, Math.PI);
    kit.add('box', PALE, p.x, 3.24, p.z, 1.24, 0.18, 1.24);
    // the frame of its picture, leaning to whoever stands on the floor
    kit.add('box', COPPER, p.x, 4.28, p.z, 1.86, 1.86, 0.1, 0, -0.18);
  }
  for (const p of BOWLS) {
    kit.add('taper', STONE, p.x, 0.45, p.z, 0.95, 0.9, 0.95);
    kit.add('taper', COPPER, p.x, 1.1, p.z, 1.15, 0.42, 1.15, 0, Math.PI);
  }
  // the gate: two posts, a double lintel, and between them the place of the answer
  for (const s of [-1, 1]) {
    kit.add('drum', PALE, s * 2.1, 0.2, GATE.z, 1.2, 0.4, 1.2);
    kit.add('drum', STONE, s * 2.1, 3.6, GATE.z, 0.62, 6.8, 0.62);
    for (const y of [1.2, 3.4, 5.6]) kit.add('drum', COPPER, s * 2.1, y, GATE.z, 0.74, 0.12, 0.74);
    for (const y of [7.2, 8.5]) kit.add('dome', VERDIGRIS, s * (y > 8 ? 2.9 : 3.5), y + 0.42, GATE.z, 0.42, 0.4, 0.42);
  }
  kit.add('box', PALE, 0, 7.2, GATE.z, 7.4, 0.44, 0.7);
  kit.add('box', STONE, 0, 7.85, GATE.z, 0.5, 0.86, 0.5);
  kit.add('box', PALE, 0, 8.5, GATE.z, 6.2, 0.4, 0.62);
  kit.add('hoop', COPPER, 0, GATE.y, GATE.z, 2.3, 2.3, 2.3);
  // the stone that clears the floor
  kit.add('drum', STONE, WIPE.x, 0.45, WIPE.z, 1.05, 0.9, 1.05);
  kit.add('dome', VERDIGRIS, WIPE.x, 1.3, WIPE.z, 1.15, 0.9, 1.15);
  // where the one who lives here lives
  kit.add('drum', PALE, HOST.x - 1.6, 0.5, HOST.z, 2.2, 1, 2.2);
  kit.add('drum', COPPER, HOST.x - 1.6, 0.94, HOST.z, 2.32, 0.1, 2.32);
  // the two stones to choose between, and the one to choose from
  PLATES.forEach((p, i) => kit.add('drum', i ? 0x3f6fae : 0xd99a30, p.x, 0.05, p.z, 2.2, 0.1, 2.2));
  kit.add('drum', PALE, START.x, 0.04, START.z, 1.7, 0.08, 1.7);
  kit.add('drum', PALE, LANDING.x, 0.03, LANDING.z, 4.2, 0.06, 4.2);
  kit.add('hoop', COPPER, LANDING.x, 0.08, LANDING.z, 3.6, 3.6, 1, 0, Math.PI / 2);
}

/** How much of a wire carries: thickness and colour from a weight. */
const wire = (b: Batch, w: number, x: number, y: number, z: number, x1: number, y1: number, z1: number, t: number, still: boolean): void => {
  const dx = x1 - x,
    dy = y1 - y,
    dz = z1 - z,
    l = Math.hypot(dx, dy, dz),
    k = Math.min(1, Math.abs(w) / 6),
    c = w > 0 ? 0xf0a824 : 0x5a94e0;
  b.add('dash', c, (x + x1) / 2, (y + y1) / 2, (z + z1) / 2, 0.02 + 0.09 * k, 0.02 + 0.09 * k, l, Math.atan2(dx, dz), 0, -Math.asin(dy / l));
  if (still || k < 0.04) return;
  const u = (t * 0.5 + (x1 + z) * 0.13) % 1;
  b.add('ember', 0xfff4dc, x + dx * u, y + dy * u, z + dz * u, 0.05 + 0.08 * k);
};

/** What moves: the floor it paints, its lamps, the wires, and the one who lives here. `at`: whose place it is asked about. */
export function liveIslet(b: Batch, l: Islet, at: { x: number; y: number; z: number }, t: number, dt: number, calm: boolean): void {
  const { x: X, y: Y, z: Z } = ISLET,
    n = l.net,
    ix = Math.max(-1.2, Math.min(1.2, (at.x - X - FLOOR.x) / ((SIDE * TILE) / 2))),
    iz = Math.max(-1.2, Math.min(1.2, (at.z - Z - FLOOR.z) / ((SIDE * TILE) / 2))),
    here = l.tileAt(at.x - X, at.z - Z);
  for (let i = 0; i < SIDE * SIDE; i++) {
    const u = tileX(i),
      v = tileZ(i),
      x = X + FLOOR.x + (u * SIDE * TILE) / 2,
      z = Z + FLOOR.z + (v * SIDE * TILE) / 2,
      p = n.guess(u, v),
      k = l.lamp(i);
    b.add('block', mix(p), x, Y + 0.045, z, TILE - 0.07, 0.05, TILE - 0.07);
    if (k === 1) {
      b.add('crown', 0x8a4f22, x, Y + 0.15, z, 0.22, 0.18, 0.22);
      b.add('ember', 0xffb52e, x, Y + 0.5 + (calm ? 0 : 0.03 * Math.sin(t * 7 + i)), z, 0.13, 0.27, 0.13, t);
    } else if (k === 2) {
      b.add('crown', 0x2a4a68, x, Y + 0.15, z, 0.22, 0.18, 0.22);
      b.add('ball', 0x3f86e6, x, Y + 0.42, z, 0.18);
    }
    if (k && l.fixed(i)) b.add('ring', 0xfff4dc, x, Y + 0.09, z, 0.5);
    if (i === here) b.add('ring', 0xffffff, x, Y + 0.1, z, 0.62);
  }
  // its five neurons: each shows the one line it draws, and hangs on the wires that make it
  for (let j = 0; j < NEURONS; j++) {
    const p = PILLARS[j],
      on = l.awake(j),
      px = X + p.x,
      pz = Z + p.z;
    for (let i = 0; i < PANE * PANE; i++) {
      const u = ((i % PANE) - (PANE - 1) / 2) / (PANE / 2),
        v = (Math.floor(i / PANE) - (PANE - 1) / 2) / (PANE / 2);
      // (its far side is up: seen from the floor, the picture and the floor agree)
      b.add('dash', on ? mix(0.5 + 0.5 * n.answers(j, u, v)) : 0x5d574e, px + u * 0.84, Y + 4.28 - v * 0.83, pz + 0.075 + v * 0.15, 0.265, 0.265, 0.03, 0, 0, -0.18);
    }
    if (!on) continue;
    BOWLS.forEach((s, k) => wire(b, n.w[j * 4 + k], X + s.x, Y + 1.5, Z + s.z, px, Y + 3.3, pz + 0.3, t, calm));
    wire(b, n.w[j * 4 + 3], px, Y + 5.2, pz, X + GATE.x, Y + GATE.y, Z + GATE.z, t + 0.4, calm);
  }
  // the bowls hold where you stand, east and south; the gate holds what it makes of that
  BOWLS.forEach((s, k) => b.add('jewel', mix(0.5 + 0.4 * (k ? iz : ix)), X + s.x, Y + 1.55, Z + s.z, 0.24, 0.3, 0.24, calm ? 0 : t));
  const p = n.guess(ix, iz);
  b.add('ball', mix(p), X + GATE.x, Y + GATE.y, Z + GATE.z, 0.55 + 0.25 * Math.abs(p - 0.5));
  if (l.shown > 0) b.add('ring', l.guesser.past.at(-1) === l.said ? 0xffffff : 0xff8a6a, X + PLATES[l.said].x, Y + 0.14, Z + PLATES[l.said].z, 1.15 + 0.5 * (1 - l.shown / 1.6));
  host(b, X + HOST.x - 1.6, Y + 1, Z + HOST.z, at, calm ? 0 : t, dt);
}

let turned = 0;
/** Anumā: palm-leaf pages, written by other people, going round a small light with nobody in the middle. */
function host(b: Batch, x: number, y: number, z: number, at: { x: number; y: number; z: number }, t: number, dt: number): void {
  const near = Math.hypot(at.x - x, at.z - z) < 5,
    want = Math.atan2(at.x - x, at.z - z);
  turned += Math.atan2(Math.sin(want - turned), Math.cos(want - turned)) * Math.min(1, dt * 3);
  const cy = y + 1.35 + 0.06 * Math.sin(t * 1.3);
  b.add('ember', 0xfff0c0, x, cy, z, 0.17, 0.3, 0.17, t * 0.6);
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < 9; i++) {
      // for whoever comes close the pages part, and it looks out
      const a = (i / 9) * Math.PI * 2 + t * (0.35 - r * 0.13) * (r % 2 ? -1 : 1),
        d = Math.atan2(Math.sin(a - turned), Math.cos(a - turned)),
        part = near ? Math.sign(d || 1) * Math.max(0, 0.75 - Math.abs(d)) : 0,
        q = a + part,
        far = 0.62 + 0.1 * Math.sin(r * 2 + 1),
        h = cy + (r - 1) * 0.42 + 0.04 * Math.sin(t * 2 + i);
      b.add('block', i % 3 ? 0xe6cf98 : 0xd2b476, x + Math.sin(q) * far, h, z + Math.cos(q) * far, 0.4, 0.2, 0.018, q, 0, (r - 1) * -0.35);
      for (const e of [-0.045, 0, 0.045]) b.add('dash', 0x4a2f1c, x + Math.sin(q) * (far + 0.012), h + e, z + Math.cos(q) * (far + 0.012), 0.3 - ((i + r) % 3) * 0.05, 0.012, 0.018, q, 0, (r - 1) * -0.35);
    }
}
