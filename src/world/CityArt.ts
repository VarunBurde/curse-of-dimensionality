import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CANAL, SEA, TOWNS, ground } from '../core/world/Land';
import { WORKS, type House } from '../core/world/Cities';
import { stoneSkin } from '../render/ArenaWorld';

const arch = (): THREE.BufferGeometry => {
  // a pointed window, one wide, one tall, one deep
  const s = new THREE.Shape();
  s.moveTo(-0.5, -0.5).lineTo(-0.5, 0.12).quadraticCurveTo(-0.46, 0.36, 0, 0.5).quadraticCurveTo(0.46, 0.36, 0.5, 0.12).lineTo(0.5, -0.5);
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -0.5);
};
const shapes = () => ({
  box: new THREE.BoxGeometry(), drum: new THREE.CylinderGeometry(0.5, 0.5, 1, 20), taper: new THREE.CylinderGeometry(0.36, 0.5, 1, 14), cone: new THREE.ConeGeometry(0.5, 1, 14),
  dome: new THREE.SphereGeometry(0.5, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 2, 1).translate(0, -0.5, 0), hoop: new THREE.TorusGeometry(0.5, 0.022, 6, 32), arch: arch(),
});
type Shape = keyof ReturnType<typeof shapes>;

/** Builds a city out of simple coloured shapes, into two meshes: what is lit by the sun, and what shines at night. */
export class Kit {
  private solid: THREE.BufferGeometry[] = [];
  private shine: THREE.BufferGeometry[] = [];
  private base = shapes();
  private o = new THREE.Object3D();
  private at = new THREE.Object3D();
  private c = new THREE.Color();
  constructor() {
    this.at.add(this.o);
  }
  /** Everything after this is placed from here. */
  move(x: number, y: number, z: number, ry = 0): this {
    this.at.position.set(x, y, z);
    this.at.rotation.y = ry;
    return this;
  }
  add(shape: Shape, hue: number, x: number, y: number, z: number, w: number, h = w, d = w, ry = 0, rx = 0, rz = 0, glow = false): this {
    const src = this.base[shape],
      g = src.index ? src.toNonIndexed() : src.clone(),
      n = g.attributes.position.count,
      col = new Float32Array(n * 3);
    this.o.position.set(x, y, z);
    this.o.rotation.set(rx, ry, rz, 'YXZ');
    this.o.scale.set(w, h, d);
    this.at.updateMatrixWorld(true);
    g.applyMatrix4(this.o.matrixWorld);
    this.c.setHex(hue);
    for (let i = 0; i < n; i++) this.c.toArray(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.deleteAttribute('uv');
    (glow ? this.shine : this.solid).push(g);
    return this;
  }
  /** The same window on all four walls of a box this wide and deep. */
  windows(hue: number, trim: number, W: number, D: number, y: number, n: number, w: number, h: number, lit: (i: number) => boolean): void {
    for (let side = 0; side < 4; side++) {
      const ry = (side * Math.PI) / 2,
        wide = side % 2 ? D : W,
        out = (side % 2 ? W : D) / 2;
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n - 0.5) * wide * 0.92,
          x = Math.cos(ry) * u + Math.sin(ry) * out,
          z = -Math.sin(ry) * u + Math.cos(ry) * out;
        this.add('arch', trim, x, y, z, w * 1.35, h * 1.16, 0.12, ry);
        this.add('arch', hue, x, y - 0.02, z, w, h, 0.18, ry, 0, 0, lit(side * n + i));
      }
    }
  }
  build(wall: THREE.Material, glow: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    for (const [parts, m] of [[this.solid, wall], [this.shine, glow]] as const) {
      if (!parts.length) continue;
      const mesh = new THREE.Mesh(mergeGeometries(parts)!, m);
      mesh.castShadow = mesh.receiveShadow = m === wall;
      g.add(mesh);
      parts.forEach((p) => p.dispose());
      parts.length = 0;
    }
    return g;
  }
  dispose(): void {
    for (const g of Object.values(this.base)) g.dispose();
  }
}

export const cityWall = (): THREE.MeshStandardMaterial => {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, color: new THREE.Color(1.5, 1.42, 1.34) });
  stoneSkin(m);
  return m;
};

const CANAL_HUES = [0xd98a5a, 0xc9606a, 0xe6c07a, 0x6fa8a0, 0x7f8fc4, 0xe8dcc8, 0xb87a9a],
  SKY_HUES = [0x4b6fb8, 0x7fa4d8, 0xe9e6dc, 0x35528f],
  LIT = 0xffc070,
  DARK = 0x2a2630;
export const DRAWN = ['canal', 'bell', 'sky', 'observatory', 'mill', 'wind'];

/** One of the newer cities' buildings. Its roof is flat and exactly where feet meet it; anything above is only trimming. */
export function raise(k: Kit, b: House, i: number): void {
  const W = b.hx * 2,
    D = b.hz * 2,
    H = b.h,
    some = (n: number) => (n * 7 + i * 3) % 5 < 3;
  k.move(b.x, ground(b.x, b.z), b.z);
  k.add('box', 0x8d8478, 0, -0.4, 0, W, 2, D);
  if (b.kind === 'canal') {
    const hue = CANAL_HUES[i % CANAL_HUES.length],
      floors = Math.max(2, Math.round((H - 1) / 2.7)),
      step = (H - 0.9) / floors,
      face = (b.turn * Math.PI) / 2;
    k.add('box', hue, 0, H / 2, 0, W * 0.95, H - 0.3, D * 0.95);
    for (let f = 0; f < floors; f++) {
      k.windows(LIT, 0xf3ead6, W * 0.95, D * 0.95, 0.75 + step * (f + 0.55), 3, 0.62, step * 0.56, (n) => some(n + f * 5));
      k.add('box', 0xf3ead6, 0, 0.7 + step * f, 0, W, 0.14, D);
    }
    // a hanging balcony over the water, and four little cupolas
    const bx = Math.sin(face) * (D / 2 + 0.3),
      bz = Math.cos(face) * (D / 2 + 0.3);
    k.add('box', 0xf3ead6, bx, 0.75 + step, bz, 2.4, 0.16, 1, face).add('box', 0x8a5a3c, bx, 1.2 + step, bz, 2.3, 0.7, 0.9, face).add('box', 0xf3ead6, bx, 2.9 + step, bz, 2.5, 0.14, 1.1, face);
    k.add('box', 0xf3ead6, 0, H - 0.1, 0, W, 0.2, D).add('box', 0xb8643f, 0, H, 0, W - 0.8, 0.04, D - 0.8);
    // roof gardens, washing lines and awnings
    for (let n = 0; n < 5; n++) if (some(n)) k.add('box', 0x9a5a3a, -W / 2 + 0.7 + n * 1.3, H + 0.2, -D / 2 + 0.6, 0.6, 0.4, 0.6).add('dome', 0x4f8a3f, -W / 2 + 0.7 + n * 1.3, H + 0.75, -D / 2 + 0.6, 0.9, 0.8, 0.9);
    if (i % 3 === 0) {
      for (const x of [-1, 1]) k.add('drum', 0x6d4a2c, x * 1.7, H + 1.1, 1.8, 0.1, 2.2, 0.1);
      k.add('box', [0x3f6fc0, 0xf0c040, 0xd8542f][i % 7 % 3], 0, H + 2.2, 1, 3.6, 0.06, 2.2, 0, 0.25);
    } else if (i % 3 === 1) {
      k.add('box', 0x6d4a2c, 0, H + 1.8, 0.6, W * 0.8, 0.04, 0.04);
      for (const x of [-1, 1]) k.add('drum', 0x6d4a2c, x * W * 0.4, H + 0.9, 0.6, 0.08, 1.8, 0.08);
      for (let n = 0; n < 5; n++) k.add('box', [0xf0ece2, 0xd8542f, 0x3f8a8a, 0xf0c040, 0xc9606a][(n + i) % 5], (n - 2) * 1.05, H + 1.35, 0.6, 0.8, 0.9, 0.04);
    }
    if (i % 2) for (const s of [-1, 1]) k.add('drum', 0xf3ead6, s * (W / 2 - 0.5), H + 0.5, W / 2 - 0.5, 0.75, 1, 0.75).add('dome', 0xd9a441, s * (W / 2 - 0.5), H + 1.35, W / 2 - 0.5, 1.1, 0.7, 1.1);
  } else if (b.kind === 'bell') {
    k.add('box', 0xe8dcc8, 0, (H - 5) / 2, 0, W * 0.94, H - 5, D * 0.94);
    for (let y = 3; y < H - 5; y += 3.6) k.add('box', 0xc9606a, 0, y, 0, W, 0.35, D).windows(LIT, 0xc9606a, W * 0.94, D * 0.94, y + 1.8, 1, 0.8, 1.9, () => true);
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.add('box', 0xe8dcc8, x * (W / 2 - 0.4), H - 2.9, z * (D / 2 - 0.4), 0.8, 4.6, 0.8).add('cone', 0xd9a441, x * (W / 2 - 0.4), H + 0.7, z * (D / 2 - 0.4), 0.7, 1.4);
    k.add('box', 0xc9606a, 0, H - 5, 0, W, 0.4, D).add('box', 0xc9606a, 0, H - 0.3, 0, W, 0.6, D);
    k.add('taper', 0xd9a441, 0, H - 2.6, 0, 2.3, 2.4, 2.3).add('drum', 0xd9a441, 0, H - 3.8, 0, 2.6, 0.3, 2.6);
  } else if (b.kind === 'sky') {
    const hue = SKY_HUES[i % SKY_HUES.length],
      trim = i % SKY_HUES.length === 2 ? 0x4b6fb8 : 0xf0ece0;
    k.add('box', hue, 0, H / 2, 0, W * 0.96, H - 0.2, D * 0.96);
    k.windows(LIT, trim, W * 0.96, D * 0.96, 1.7, 2, 0.8, 1.9, some);
    if (H > 5.5) k.windows(LIT, trim, W * 0.96, D * 0.96, H - 1.6, 4, 0.42, 1, (n) => some(n + 2));
    k.add('box', trim, 0, H - 0.12, 0, W, 0.24, D).add('box', 0x9fb4d8, 0, H, 0, W - 0.7, 0.04, D - 0.7);
    // a brass half-globe with a slit for looking out
    if (i % 3 === 0) k.add('dome', 0xc08a3a, -W / 4, H + 0.75, -D / 4, 2.4, 1.5, 2.4).add('box', DARK, -W / 4, H + 1, -D / 4 + 0.9, 0.3, 1, 0.9);
  } else if (b.kind === 'observatory') {
    for (let f = 0; f < 3; f++) {
      const y = (H / 3) * f;
      k.add('box', [0xb9604a, 0xc87058, 0xd48a6c][f], 0, y + H / 6, 0, W * 0.95, H / 3, D * 0.95).add('box', 0xf0e2c8, 0, y + H / 3 - 0.2, 0, W, 0.4, D);
      k.windows(LIT, 0xf0e2c8, W * 0.95, D * 0.95, y + H / 6 - 0.1, 4 + f, 1.3 - f * 0.2, 3.9 - f * 0.5, some);
    }
    k.add('drum', 0xf0e2c8, -W / 4, H + 0.3, -D / 4, 5, 0.6, 5).add('dome', 0x35528f, -W / 4, H + 1.9, -D / 4, 4.8, 2.6, 4.8).add('drum', 0xc08a3a, -W / 4 + 1.6, H + 2.6, -D / 4 + 1.6, 0.6, 4.4, 0.6, Math.PI / 4, 0.95);
  } else if (b.kind === 'mill') {
    k.add('box', 0xf0ece2, 0, H / 2, 0, W * 0.94, H - 0.3, D * 0.94).add('box', 0x7a2f2a, 0, H - 0.9, 0, W * 0.98, 1.4, D * 0.98).add('box', 0xd9a441, 0, H - 0.1, 0, W, 0.2, D);
    for (let y = 2; y < H - 3; y += 3.4) k.windows(LIT, DARK, W * 0.94, D * 0.94, y, 1, 0.8, 1.3, some);
  } else {
    k.add('box', 0x9a8d7c, 0, 1, 0, W * 0.98, 2.4, D * 0.98).add('box', 0xf0ece2, 0, H / 2 + 0.6, 0, W * 0.93, H - 1.3, D * 0.93).add('box', 0x7a2f2a, 0, H - 0.55, 0, W * 0.96, 0.8, D * 0.96).add('box', 0xe0c890, 0, H - 0.08, 0, W, 0.16, D);
    k.windows(LIT, DARK, W * 0.95, D * 0.95, H * 0.52, 2, 0.7, 1.2, some);
    // strings of flags from a pole on the roof
    k.add('drum', 0x6d4a2c, 0, H + 1.4, 0, 0.12, 2.8, 0.12);
    for (let a = 0; a < 4; a++) for (let j = 1; j < 6; j++) k.add('box', [0x3f6fc0, 0xf0ece2, 0xc8402f, 0x4f9a50, 0xe8c040][j - 1], Math.cos(a * 1.57 + 0.78) * j * 0.6, H + 2.7 - j * 0.45, Math.sin(a * 1.57 + 0.78) * j * 0.6, 0.42, 0.34, 0.03, -a * 1.57 - 0.78);
  }
}

/** Bridges, decks, trunks, the great dial, and lamps along the ways of one town. */
export function dress(k: Kit, town: number): void {
  const c = TOWNS[town],
    lamp = (x: number, z: number, y = ground(x, z)) => k.move(x, y, z).add('drum', 0x3a3230, 0, 1.3, 0, 0.12, 2.6, 0.12).add('box', LIT, 0, 2.75, 0, 0.24, 0.36, 0.24, 0.78, 0, 0, true).add('cone', 0x3a3230, 0, 3.08, 0, 0.55, 0.3, 0.55);
  for (const w of WORKS) {
    if (w.look === 'house' || Math.hypot(w.x - c.x, w.z - c.z) > c.r) continue;
    const h = w.y1 - w.y0;
    k.move(w.x, w.y1, w.z);
    if (w.look === 'wood') {
      k.add('drum', 0x8a6446, 0, -h / 2, 0, w.r * 2, h, w.r * 2);
      for (let i = 0; i < 7; i++) k.add('taper', 0x7d5a40, Math.cos(i * 0.9) * w.r * 0.95, -h + 7.2, Math.sin(i * 0.9) * w.r * 0.95, 1.2, 5, 1.2, -i * 0.9, 0, 0.16);
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4,
          tilt = 0.75 + (i % 3) * 0.2,
          long = 6.5 + (i % 4);
        k.add('taper', 0x7d5a40, Math.cos(a) * (1.2 + (Math.sin(tilt) * long) / 2), -4.6 + (i % 3) * 1.2 + (Math.cos(tilt) * long) / 2, Math.sin(a) * (1.2 + (Math.sin(tilt) * long) / 2), 0.7, long, 0.7, -a, 0, -tilt);
      }
    } else if (w.r) {
      if (w.look === 'light') {
        // a round instrument with marks, and a pin that throws its shadow over them
        k.add('drum', 0xe8d2b4, 0, -h / 2, 0, w.r * 2, h, w.r * 2).add('drum', 0xb9604a, 0, -0.12, 0, w.r * 2.04, 0.14, w.r * 2.04).add('drum', 0xc08a3a, 0, 1.6, 0, 0.16, 3.2, 0.16);
        for (let i = 0; i < 24; i++) k.add('box', 0x7a3a30, Math.cos(i * 0.2618) * w.r * 0.8, 0.02, Math.sin(i * 0.2618) * w.r * 0.8, i % 6 ? 0.7 : 1.6, 0.04, 0.09, -i * 0.2618);
        for (let i = 0; i < 3; i++) k.add('hoop', 0xc08a3a, 0, 3.4, 0, 3.4, 3.4, 3.4, i * 1.05, i === 1 ? 1.2 : 0.3);
        continue;
      }
      k.add('drum', 0xa87c50, 0, -h / 2, 0, w.r * 2, h, w.r * 2).add('hoop', 0x6d4a2c, 0, -0.08, 0, w.r * 2.02, w.r * 2.02, w.r * 2.02, 0, Math.PI / 2);
      if (w.r > 2) for (let i = 0; i < 6; i++) {
        const a = i * 1.047 + 0.52,
          x = Math.cos(a) * (w.r - 0.15),
          z = Math.sin(a) * (w.r - 0.15);
        k.add('drum', 0x6d4a2c, x, 0.5, z, 0.12, 1, 0.12);
        if (i % 2) k.add('box', LIT, x, -0.9, z, 0.32, 0.46, 0.32, 0.6, 0, 0, true);
      }
    } else if (w.look === 'light') {
      k.add('box', 0xe8d2b4, 0, -h / 2, 0, w.hx * 2, h, w.hz * 2);
      for (const s of [-1, 1]) k.add('box', 0xc87058, s * (w.hx + 0.2), 0.25 - h / 2, 0, 0.4, h + 0.7, w.hz * 2);
    } else {
      const long = Math.max(w.hx, w.hz) * 2,
        ry = w.hx > w.hz ? 0 : Math.PI / 2;
      if (town === 4) {
        k.add('box', 0xa87c50, 0, -h / 2, 0, w.hx * 2, h, w.hz * 2);
        for (let i = -4; i <= 4; i++) k.add('box', 0x7a5636, ry ? 0 : (i / 9) * long, 0.02, ry ? (i / 9) * long : 0, 0.12, 0.05, 1.8, ry);
        continue;
      }
      k.move(w.x, w.y1, w.z, ry);
      k.add('box', 0xd8c8b0, 0, -h / 2, 0, long, h, 3.4);
      for (const s of [-1, 1]) {
        k.add('box', 0xc9606a, 0, 0.35, s * 1.6, long, 0.7, 0.22).add('box', 0xf3ead6, 0, 0.74, s * 1.6, long, 0.1, 0.34);
        for (const e of [-1, 1]) k.add('box', 0xb8a890, e * 2.1, -1.6, s * 0.9, 0.8, 2.6, 0.8).add('drum', 0x3a3230, e * long * 0.46, 1.2, s * 1.6, 0.12, 1, 0.12).add('box', LIT, e * long * 0.46, 1.8, s * 1.6, 0.22, 0.32, 0.22, 0.78, 0, 0, true);
      }
    }
  }
  if (town === 3) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) lamp(c.x + x * 9.6, c.z + z * 9.6);
    // moored boats
    for (const [x, z, a] of [[CANAL, 7, 0], [-CANAL, -9, 0], [8, -CANAL, 1.57], [-21, CANAL, 1.57], [CANAL, 36, 0], [-CANAL, 34, 0]]) boat(k, c.x + x, c.z + z, a);
  } else if (town > 3 && town < 7) for (let i = 0; i < 10; i++) lamp(c.x + Math.cos(i * 0.628 + 0.2) * 24, c.z + Math.sin(i * 0.628 + 0.2) * 24);
}
export function boat(k: Kit, x: number, z: number, ry: number): void {
  k.move(x, SEA, z, ry).add('box', 0x3a2a2a, 0, 0.12, 0, 1.2, 0.5, 4.2).add('box', 0xa87c50, 0, 0.36, 0, 0.95, 0.06, 4);
  for (const s of [-1, 1]) k.add('box', 0x3a2a2a, 0, 0.55, s * 2.6, 0.7, 0.35, 1.5, 0, -s * 0.5).add('box', 0xc8402f, 0, 0.6, s * 0.9, 1.1, 0.1, 0.4);
}
