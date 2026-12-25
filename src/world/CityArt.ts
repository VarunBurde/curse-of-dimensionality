import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CANAL, SEA, TOWNS, ground } from '../core/world/Land';
import { HOUSES, PLANTER, PLANTERS, SQUARES, WORKS, type House } from '../core/world/Cities';
import { stoneSkin } from '../render/ArenaWorld';

const arch = (): THREE.BufferGeometry => {
  // a pointed window, one wide, one tall, one deep
  const s = new THREE.Shape();
  s.moveTo(-0.5, -0.5).lineTo(-0.5, 0.12).quadraticCurveTo(-0.46, 0.36, 0, 0.5).quadraticCurveTo(0.46, 0.36, 0.5, 0.12).lineTo(0.5, -0.5);
  return new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -0.5);
};
/** A clump of loose leaves, one across: each a bent diamond, seen from both sides. */
const bush = (): THREE.BufferGeometry => {
  const at: number[] = [],
    o = new THREE.Object3D(),
    v = new THREE.Vector3();
  for (let i = 0; i < 30; i++) {
    const y = 1 - (i / 29) * 1.7,
      r = Math.sqrt(1 - y * y),
      a = i * 2.4;
    o.position.set(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(0.36);
    o.rotation.set(Math.sin(i * 5.1) * 0.9 + 0.5, -a + 1.57, Math.sin(i * 3.7) * 0.8, 'YXZ');
    o.updateMatrix();
    const [foot, left, tip, right] = [[0, -0.2, 0], [-0.13, 0, 0.03], [0, 0.22, -0.05], [0.13, 0, 0.03]].map(([x, y2, z]) => v.set(x, y2, z).applyMatrix4(o.matrix).toArray());
    at.push(...foot, ...tip, ...left, ...foot, ...right, ...tip, ...foot, ...left, ...tip, ...foot, ...tip, ...right);
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.computeVertexNormals();
  return g;
};
const shapes = () => ({
  box: new THREE.BoxGeometry(), drum: new THREE.CylinderGeometry(0.5, 0.5, 1, 20), taper: new THREE.CylinderGeometry(0.36, 0.5, 1, 14), cone: new THREE.ConeGeometry(0.5, 1, 14),
  dome: new THREE.SphereGeometry(0.5, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 2, 1).translate(0, -0.5, 0), hoop: new THREE.TorusGeometry(0.5, 0.022, 6, 32), arch: arch(), bush: bush(),
});
type Shape = keyof ReturnType<typeof shapes>;

export const FINE = 'fine';
/** Builds a city out of simple coloured shapes, into two meshes: what is lit by the sun, and what shines at night. */
export class Kit {
  private solid: THREE.BufferGeometry[] = [];
  private shine: THREE.BufferGeometry[] = [];
  private small: THREE.BufferGeometry[] = [];
  /** What is added while this is on is too small to see from another town, and is not drawn from there. */
  fine = false;
  private base = shapes();
  private o = new THREE.Object3D();
  private at = new THREE.Object3D();
  private c = new THREE.Color();
  constructor(private lanterns?: THREE.Vector3[]) {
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
    (glow ? this.shine : this.fine ? this.small : this.solid).push(g);
    return this;
  }
  /** A lantern: lit glass in a dark frame, with a cap, so it is one by day too. */
  lantern(x: number, y: number, z: number, w: number): this {
    if (this.lanterns) this.lanterns.push(this.at.localToWorld(new THREE.Vector3(x, y, z)));
    this.add('box', LIT, x, y, z, w, w * 1.5, w, Math.PI / 4, 0, 0, true).add('cone', IRON, x, y + w * 1.4, z, w * 2.3, w * 1.25, w * 2.3).add('box', IRON, x, y - w * 0.8, z, w * 1.15, w * 0.2, w * 1.15, Math.PI / 4);
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) this.add('box', IRON, x + a * w * 0.7, y, z + b * w * 0.7, w * 0.16, w * 1.5, w * 0.16, Math.PI / 4);
    return this;
  }
  /** The same window, barred and with a sill, on all four walls of a box this wide and deep. */
  windows(hue: number, trim: number, W: number, D: number, y: number, n: number, w: number, h: number, lit: (i: number) => boolean, shutter = 0): void {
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
        this.fine = true;
        this.add('box', trim, x, y, z, 0.05, h * 0.94, 0.22, ry).add('box', trim, x, y - h * 0.06, z, w, 0.05, 0.22, ry).add('box', trim, x, y - h * 0.6, z, w * 1.7, 0.1, 0.4, ry);
        if (shutter) for (const s of [-1, 1]) this.add('box', shutter, x + Math.cos(ry) * s * w * 1.02, y - h * 0.12, z - Math.sin(ry) * s * w * 1.02, w * 0.56, h * 0.76, 0.16, ry);
        this.fine = false;
      }
    }
  }
  build(wall: THREE.Material, glow: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    for (const [parts, m] of [[this.solid, wall], [this.shine, glow], [this.small, wall]] as const) {
      if (!parts.length) continue;
      const mesh = new THREE.Mesh(mergeGeometries(parts)!, m);
      mesh.castShadow = mesh.receiveShadow = m === wall;
      if (parts === this.small) mesh.name = FINE;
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
  IRON = 0x3a3230,
  DARK = 0x2a2630;
const SHUTTERS = [0x3f6f6a, 0xe0c070, 0x5a3f6a, 0x8a3a34],
  DOORS = [0x2f6f78, 0x8a3a2c, 0x6a4428, 0x3f5f3a, 0xb0702c],
  FRUIT = [0xf0a83a, 0xd8482f, 0x7fa040, 0x8a4fa0];
/** A door on the side that faces the street, with two steps up to it and a lantern over it. */
function door(k: Kit, b: House, i: number, trim: number, s = 1): void {
  k.fine = true;
  const y = 0.5 + 1.25 * s,
    z = b.hz * 0.95;
  k.move(b.x, ground(b.x, b.z), b.z, (b.turn * Math.PI) / 2);
  k.add('box', 0xb0a594, 0, 0.12, b.hz + 0.35, 2.7 * s, 0.24, 1.1).add('box', 0xb0a594, 0, 0.25, b.hz + 0.1, 2.1 * s, 0.5, 0.7);
  k.add('arch', trim, 0, y, z, 1.7 * s, 2.55 * s, 0.4).add('arch', DOORS[i % DOORS.length], 0, y - 0.05, z, 1.3 * s, 2.3 * s, 0.5);
  k.add('box', DARK, 0, y - 0.15 * s, z + 0.24, 0.04, 2 * s, 0.05);
  for (const h of [-0.7, 0.2]) k.add('box', 0xc08a3a, 0, y + h * s, z + 0.25, 1.2 * s, 0.07, 0.04);
  for (const e of [-1, 1]) k.add('drum', 0xd9a441, e * 0.16 * s, y - 0.25, z + 0.28, 0.13, 0.06, 0.13, 0, Math.PI / 2);
  const top = y + 1.6 * s;
  k.add('box', 0x3a3230, 0, top + 0.3, z + 0.3, 0.06, 0.06, 0.7).lantern(0, top, z + 0.55, 0.22);
  k.fine = false;
}
/** A door, and what the people inside have put out: a stall under an awning, pots, a bench, crates, or a creeper up the wall. */
function front(k: Kit, b: House, i: number, trim: number): void {
  door(k, b, i, trim);
  k.fine = true;
  const s = i % 2 ? 1 : -1,
    at = b.hx * 0.62,
    z = b.hz,
    kind = i % 4;
  if (i % 3 !== 2) {
    const hue = [0xc8452f, 0x2f7f8c, 0xd99a2b, 0x7a4fa0][kind];
    for (let n = 0; n < 6; n++) k.add('box', n % 2 ? 0xf4ead2 : hue, s * at + (n - 2.5) * 0.36, 3.02, z + 0.5, 0.36, 0.05, 1.45, 0, 0.36).add('box', n % 2 ? 0xf4ead2 : hue, s * at + (n - 2.5) * 0.36, 2.66, z + 1.18, 0.36, 0.24, 0.04);
    k.add('box', 0x7a5636, s * at, 0.4, z + 0.45, 1.9, 0.8, 0.7).add('box', 0xa87c50, s * at, 0.82, z + 0.45, 2.05, 0.07, 0.85);
    for (let n = 0; n < 3; n++) {
      const x = s * at + (n - 1) * 0.62;
      if (kind === 1) for (let q = 0; q < 3; q++) k.add('drum', GAY[(n + q + i) % 5], x, 0.95 + (q === 2 ? 0.17 : 0), z + 0.45 + (q === 2 ? 0 : q - 0.5) * 0.24, 0.2, 0.55, 0.2, 0, 0, Math.PI / 2); // rolled cloth
      else if (kind === 3) k.add('dome', 0xb9603a, x, 1.03, z + 0.45, 0.36, 0.36, 0.36).add('drum', 0xa04f30, x, 0.95, z + 0.45, 0.3, 0.2, 0.3).add('drum', 0xb9603a, x, 1.22, z + 0.45, 0.18, 0.1, 0.18);
      else {
        k.add('drum', 0x8a6238, x, 0.93, z + 0.45, 0.52, 0.16, 0.52);
        for (let q = 0; q < 5; q++) k.add('dome', FRUIT[(n + i) % 4], x + (q ? Math.cos(q * 1.571) * 0.13 : 0), q ? 1.05 : 1.12, z + 0.45 + (q ? Math.sin(q * 1.571) * 0.13 : 0), 0.19, 0.12, 0.19);
      }
    }
  }
  if (kind === 0) k.add('box', 0x8a6238, -s * at, 0.46, z + 0.3, 1.7, 0.08, 0.5).add('box', 0x6d4a2c, -s * at - 0.65, 0.22, z + 0.3, 0.1, 0.44, 0.44).add('box', 0x6d4a2c, -s * at + 0.65, 0.22, z + 0.3, 0.1, 0.44, 0.44);
  else if (kind === 2) k.add('box', 0x9a7044, -s * at, 0.35, z + 0.4, 0.75, 0.7, 0.7, 0.1).add('box', 0x86603a, -s * at + 0.8, 0.28, z + 0.36, 0.6, 0.56, 0.6, -0.2).add('box', 0xa87c50, -s * at + 0.06, 0.95, z + 0.4, 0.55, 0.5, 0.55, 0.5);
  else for (let n = 0; n < 3; n++) {
    const x = -s * at + (n - 1) * 0.66,
      tall = 0.42 + ((n + i) % 3) * 0.12;
    k.add('taper', 0xb0583a, x, tall / 2, z + 0.32, 0.5, tall, 0.5, 0, Math.PI).add('drum', 0x5a4030, x, tall - 0.02, z + 0.32, 0.44, 0.06, 0.44).add('bush', 0x5f9a48, x, tall + 0.2, z + 0.32, 0.74, 0.7, 0.74, n).add('bush', 0x3f7034, x, tall + 0.14, z + 0.32, 0.56, 0.5, 0.56, n + 2);
    for (let q = 0; q < 4; q++) k.add('dome', [0xe04f7a, 0xf4ead2, 0xf0a83a][(n + i) % 3], x + Math.cos(q * 1.6 + n) * 0.22, tall + 0.42, z + 0.32 + Math.sin(q * 1.6 + n) * 0.22, 0.12, 0.1, 0.12);
  }
  // a creeper in flower, up the corner
  if (kind === 1) for (let n = 0; n < 16; n++) {
    const up = n / 15,
      x = -s * (b.hx * 0.86 - Math.abs(Math.sin(n * 2.4)) * (0.3 + 1.1 * up));
    k.add('bush', n % 3 ? 0x5f9a48 : 0xe0508a, x, 0.5 + up * Math.min(4.4, b.h - 1.6), z * 0.95 + 0.1, 1.05 - 0.25 * up, 0.95, 0.55, 0, 0, n);
  }
  k.fine = false;
}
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
      k.windows(LIT, 0xf3ead6, W * 0.95, D * 0.95, 0.75 + step * (f + 0.55), 3, 0.62, step * 0.56, (n) => some(n + f * 5), f ? SHUTTERS[i % SHUTTERS.length] : 0);
      k.add('box', 0xf3ead6, 0, 0.7 + step * f, 0, W, 0.14, D);
    }
    // a hanging balcony over the water, and four little cupolas
    const bx = Math.sin(face) * (D / 2 + 0.3),
      bz = Math.cos(face) * (D / 2 + 0.3);
    k.add('box', 0xf3ead6, bx, 0.75 + step, bz, 2.4, 0.16, 1, face).add('box', 0x8a5a3c, bx, 1.2 + step, bz, 2.3, 0.7, 0.9, face).add('box', 0xf3ead6, bx, 2.9 + step, bz, 2.5, 0.14, 1.1, face);
    k.add('box', 0xf3ead6, 0, H - 0.1, 0, W, 0.2, D).add('box', 0xb8643f, 0, H, 0, W - 0.8, 0.04, D - 0.8);
    // roof gardens, washing lines and awnings
    for (let n = 0; n < 5; n++) if (some(n)) k.add('box', 0x9a5a3a, -W / 2 + 0.7 + n * 1.3, H + 0.2, -D / 2 + 0.6, 0.6, 0.4, 0.6).add('bush', 0x5f9a48, -W / 2 + 0.7 + n * 1.3, H + 0.65, -D / 2 + 0.6, 1.1, 1, 1.1, n);
    if (i % 3 === 0) {
      for (const x of [-1, 1]) k.add('drum', 0x6d4a2c, x * 1.7, H + 1.1, 1.8, 0.1, 2.2, 0.1);
      k.add('box', [0x3f6fc0, 0xf0c040, 0xd8542f][i % 7 % 3], 0, H + 2.2, 1, 3.6, 0.06, 2.2, 0, 0.25);
    } else if (i % 3 === 1) {
      k.add('box', 0x6d4a2c, 0, H + 1.8, 0.6, W * 0.8, 0.04, 0.04);
      for (const x of [-1, 1]) k.add('drum', 0x6d4a2c, x * W * 0.4, H + 0.9, 0.6, 0.08, 1.8, 0.08);
      for (let n = 0; n < 5; n++) k.add('box', [0xf0ece2, 0xd8542f, 0x3f8a8a, 0xf0c040, 0xc9606a][(n + i) % 5], (n - 2) * 1.05, H + 1.35, 0.6, 0.8, 0.9, 0.04);
    }
    if (i % 2) for (const s of [-1, 1]) k.add('drum', 0xf3ead6, s * (W / 2 - 0.5), H + 0.5, W / 2 - 0.5, 0.75, 1, 0.75).add('drum', 0xf3ead6, s * (W / 2 - 0.5), H + 1.02, W / 2 - 0.5, 1.2, 0.1, 1.2).add('dome', 0xd9a441, s * (W / 2 - 0.5), H + 1.35, W / 2 - 0.5, 1.1, 0.7, 1.1);
    front(k, b, i, 0xf3ead6);
  } else if (b.kind === 'bell') {
    k.add('box', 0xe8dcc8, 0, (H - 5) / 2, 0, W * 0.94, H - 5, D * 0.94);
    for (let y = 3; y < H - 7; y += 3.6) k.add('box', 0xc9606a, 0, y, 0, W, 0.35, D).windows(LIT, 0xc9606a, W * 0.94, D * 0.94, y + 1.8, 1, 0.8, 1.9, () => true);
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.add('box', 0xe8dcc8, x * (W / 2 - 0.4), H - 2.9, z * (D / 2 - 0.4), 0.8, 4.6, 0.8).add('cone', 0xd9a441, x * (W / 2 - 0.4), H + 0.7, z * (D / 2 - 0.4), 0.7, 1.4);
    k.add('box', 0xc9606a, 0, H - 5, 0, W, 0.4, D).add('box', 0xc9606a, 0, H - 0.3, 0, W, 0.6, D);
    k.add('taper', 0xd9a441, 0, H - 2.6, 0, 2.3, 2.4, 2.3).add('drum', 0xd9a441, 0, H - 3.8, 0, 2.6, 0.3, 2.6);
    door(k, b, i, 0xc9606a);
  } else if (b.kind === 'sky') {
    const hue = SKY_HUES[i % SKY_HUES.length],
      trim = i % SKY_HUES.length === 2 ? 0x4b6fb8 : 0xf0ece0;
    k.add('box', hue, 0, H / 2, 0, W * 0.96, H - 0.2, D * 0.96);
    k.windows(LIT, trim, W * 0.96, D * 0.96, 1.7, 2, 0.8, 1.9, some);
    if (H > 5.5) k.windows(LIT, trim, W * 0.96, D * 0.96, H - 1.6, 4, 0.42, 1, (n) => some(n + 2));
    k.add('box', trim, 0, H - 0.12, 0, W, 0.24, D).add('box', 0x9fb4d8, 0, H, 0, W - 0.7, 0.04, D - 0.7);
    // a brass half-globe with a slit for looking out
    if (i % 3 === 0) k.add('dome', 0xc08a3a, -W / 4, H + 0.75, -D / 4, 2.4, 1.5, 2.4).add('box', DARK, -W / 4, H + 1, -D / 4 + 0.9, 0.3, 1, 0.9);
    front(k, b, i, trim);
  } else if (b.kind === 'observatory') {
    for (let f = 0; f < 3; f++) {
      const y = (H / 3) * f;
      k.add('box', [0xb9604a, 0xc87058, 0xd48a6c][f], 0, y + H / 6, 0, W * 0.95, H / 3, D * 0.95).add('box', 0xf0e2c8, 0, y + H / 3 - 0.2, 0, W, 0.4, D);
      k.windows(LIT, 0xf0e2c8, W * 0.95, D * 0.95, y + H / 6 - 0.1, 5 + f, 1.3 - f * 0.2, 3.9 - f * 0.5, some);
    }
    k.add('drum', 0xf0e2c8, -W / 4, H + 0.3, -D / 4, 5, 0.6, 5).add('dome', 0x35528f, -W / 4, H + 1.9, -D / 4, 4.8, 2.6, 4.8).add('drum', 0xc08a3a, -W / 4 + 1.6, H + 2.6, -D / 4 + 1.6, 0.6, 4.4, 0.6, Math.PI / 4, 0.95);
    door(k, b, i, 0xf0e2c8, 1.4);
  } else if (b.kind === 'mill') {
    k.add('box', 0xf0ece2, 0, H / 2, 0, W * 0.94, H - 0.3, D * 0.94).add('box', 0x7a2f2a, 0, H - 0.9, 0, W * 0.98, 1.4, D * 0.98).add('box', 0xd9a441, 0, H - 0.1, 0, W, 0.2, D);
    for (let y = 2; y < H - 3; y += 3.4) k.windows(LIT, DARK, W * 0.94, D * 0.94, y, 1, 0.8, 1.3, some);
    front(k, b, i, 0xd9a441);
  } else {
    k.add('box', 0x9a8d7c, 0, 1, 0, W * 0.98, 2.4, D * 0.98).add('box', 0xf0ece2, 0, H / 2 + 0.6, 0, W * 0.93, H - 1.3, D * 0.93).add('box', 0x7a2f2a, 0, H - 0.55, 0, W * 0.96, 0.8, D * 0.96).add('box', 0xe0c890, 0, H - 0.08, 0, W, 0.16, D);
    k.windows(LIT, DARK, W * 0.95, D * 0.95, Math.max(H * 0.52, 3.02), 2, 0.7, 1.2, some); // (clear of the stone foot)
    // strings of flags from a pole on the roof
    k.add('drum', 0x6d4a2c, 0, H + 1.4, 0, 0.12, 2.8, 0.12);
    for (let a = 0; a < 4; a++) for (let j = 1; j < 6; j++) k.add('box', [0x3f6fc0, 0xf0ece2, 0xc8402f, 0x4f9a50, 0xe8c040][j - 1], Math.cos(a * 1.57 + 0.78) * j * 0.6, H + 2.7 - j * 0.45, Math.sin(a * 1.57 + 0.78) * j * 0.6, 0.42, 0.34, 0.03, -a * 1.57 - 0.78);
    front(k, b, i, 0xe0c890);
  }
}

/** Bridges, decks, trunks, the great dial, and lamps along the ways of one town. */
export function dress(k: Kit, town: number): void {
  const c = TOWNS[town],
    lamp = (x: number, z: number, y = ground(x, z)) => k.move(x, y, z).add('drum', 0x3a3230, 0, 1.3, 0, 0.12, 2.6, 0.12).lantern(0, 2.78, 0, 0.24);
  for (const w of WORKS) {
    if (w.look === 'house' || Math.hypot(w.x - c.x, w.z - c.z) > c.r) continue;
    const h = w.y1 - w.y0;
    k.move(w.x, w.y1, w.z);
    if (town === 0 && w.look === 'plank') {
      // A timber horse with red bindings and a painted chevron.
      const width = w.hx * 2, depth = w.hz * 2;
      k.add('box', 0x70422a, 0, -0.3, 0, width - 0.14, 0.32, depth - 0.09);
      for (let j = -1; j <= 1; j++) k.add('box', j ? 0xb4763f : 0xcc9253, 0, -0.085, j * depth / 3, width, 0.17, depth / 3 - 0.014);
      for (const s of [-1, 1]) {
        const x = s * (w.hx - 0.32);
        k.add('box', 0x573523, x, -h / 2 - 0.1, 0, 0.32, h - 0.2, depth * 0.74);
        k.add('box', 0xae3122, x, -0.22, 0, 0.21, 0.46, depth + 0.02);
        for (const e of [-1, 1]) {
          k.add('box', 0xffcc65, x + e * 0.08, -0.22, 0, 0.026, 0.468, depth + 0.028);
          k.add('box', 0xffdd85, e * 0.1, -0.3, s * (depth / 2 - 0.04), 0.244, 0.047, 0.024, 0, 0, -e * 0.6);
        }
      }
    } else if (w.look === 'wood') {
      k.add('drum', 0x8a6446, 0, -h / 2, 0, w.r * 2, h, w.r * 2);
      for (let i = 0; i < 7; i++) k.add('taper', 0x7d5a40, Math.cos(i * 0.9) * w.r * 0.95, ground(w.x, w.z) - w.y1 + 1.9, Math.sin(i * 0.9) * w.r * 0.95, 1.2, 5, 1.2, -i * 0.9, 0, 0.16);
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
        if (i % 2) k.lantern(x, -0.95, z, 0.3);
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
        for (const e of [-1, 1]) k.add('box', 0xb8a890, e * 2.1, -1.6, s * 0.9, 0.8, 2.6, 0.8).add('drum', 0x3a3230, e * long * 0.46, 1.2, s * 1.6, 0.12, 1, 0.12).lantern(e * long * 0.46, 1.86, s * 1.6, 0.22);
      }
    }
  }
  PLANTERS.filter((p) => p.town === town).forEach((p, i) => {
    const d = PLANTER * 2;
    k.move(p.x, ground(p.x, p.z), p.z, i).add('drum', 0xc8b8a0, 0, 0.1, 0, d, 1, d).add('drum', 0xe0d2ba, 0, 0.56, 0, d * 1.08, 0.12, d * 1.08).add('drum', 0x5a4030, 0, 0.6, 0, d * 0.86, 0.06, d * 0.86);
    if (i % 2) k.add('taper', 0x6d4f38, 0, 1.6, 0, 0.2, 2.2, 0.2);
    if (i % 2) for (let q = 0; q < 7; q++) k.add('bush', [0x4a7f3a, 0x5f9a48, 0x3f7034][q % 3], q ? Math.cos(q * 1.047) * 0.55 : 0, 2.9 + (q ? 0.2 * Math.sin(q * 2.1) : 0.4), q ? Math.sin(q * 1.047) * 0.55 : 0, 1.5, 1.2, 1.5, q);
    for (let q = 0; q < 9; q++) k.add('bush', q % 3 ? 0x5f9a48 : 0x3f7034, Math.cos(q * 0.698) * 0.52, 0.76, Math.sin(q * 0.698) * 0.52, 0.72, 0.6, 0.72, q).add('dome', GAY[(q + i) % 5], Math.cos(q * 0.698 + 0.2) * 0.6, 1, Math.sin(q * 0.698 + 0.2) * 0.6, 0.14, 0.1, 0.14);
  });
  square(k, town);
  if (town === 3) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) lamp(c.x + x * 9.6, c.z + z * 9.6);
    // moored boats
    for (const [x, z, a] of [[CANAL, 7, 0], [-CANAL, -9, 0], [8, -CANAL, 1.57], [-21, CANAL, 1.57], [CANAL, 36, 0], [-CANAL, 34, 0]]) boat(k, c.x + x, c.z + z, a);
  } else if (town < 3) for (const a of [0.6, 1.1, 2.1, 2.65, 3.7, 4.2, 5.2, 5.75]) {
    // the older towns light their lanterns too, clear of their walls and roads
    // Leave the starting line and the turns of the village run clear.
    const row = town === 0 ? 23 : 17;
    const x = c.x + Math.cos(a) * row,
      z = c.z + Math.sin(a) * row;
    if (HOUSES.every((h) => Math.abs(h.x - x) > h.hx + 1 || Math.abs(h.z - z) > h.hz + 1)) lamp(x, z);
  } else if (town > 3 && town < 7) for (let i = 0; i < 10; i++) lamp(c.x + Math.cos(i * 0.628 + 0.2) * 24, c.z + Math.sin(i * 0.628 + 0.2) * 24);
}
const GAY = [0xd8482f, 0xf0a83a, 0x2f8f8a, 0xe8dcc8, 0x7a4fa0];
/** The middle of a town: its centrepiece, flags on strings to poles round about, and what the stalls have to sell. */
function square(k: Kit, town: number): void {
  const s = SQUARES.find((q) => q.town === town);
  if (s) {
    const d = s.r * 2,
      stone = [0xd8b48a, 0xe6cfa0, 0xe9e6dc, 0, 0, 0, 0xb8a890, 0xb0aca6][town];
    k.move(s.x, ground(s.x, s.z), s.z).add('drum', stone, 0, 0, 0, d, 1, d).add('drum', stone, 0, 0.47, 0, d * 1.04, 0.1, d * 1.04);
    let top = 5.2;
    if (town === 0 || town === 7) {
      // trunk and hanging roots; the crown of the living one grows with the woods
      k.add('taper', 0x6d4f38, 0, 2.7, 0, 1.5, 5, 1.5);
      for (let i = 0; i < 9; i++) k.add('taper', 0x7d5a40, Math.cos(i * 0.7) * 0.62, 1.2 + (i % 3) * 0.3, Math.sin(i * 0.7) * 0.62, 0.34, 1.9 + (i % 3) * 0.6, 0.34, -i * 0.7, 0, 0.16);
      for (let i = 0; i < 7; i++) {
        const a = i * 0.9,
          long = 2.6 + (i % 3) * 0.6;
        k.add('taper', 0x6d4f38, Math.cos(a) * long * 0.36, 4.8 + long * 0.3, Math.sin(a) * long * 0.36, 0.34, long, 0.34, -a, 0, -0.85);
      }
    } else if (town === 1) {
      k.add('drum', 0x3f9fb4, 0, 0.53, 0, d * 0.84, 0.06, d * 0.84).add('drum', 0xc9606a, 0, 1.1, 0, 1.3, 1.3, 1.3).add('drum', stone, 0, 1.8, 0, 2.7, 0.22, 2.7).add('drum', 0x3f9fb4, 0, 1.92, 0, 2.4, 0.05, 2.4);
      k.add('drum', 0xc9606a, 0, 2.6, 0, 0.6, 1.5, 0.6).add('drum', stone, 0, 3.4, 0, 1.4, 0.16, 1.4).add('drum', 0x3f9fb4, 0, 3.49, 0, 1.2, 0.05, 1.2).add('dome', 0xd8a040, 0, 3.8, 0, 0.6, 0.7, 0.6);
      for (let i = 0; i < 8; i++) k.add('drum', 0xbfe6ee, Math.cos(i * 0.785) * 1.28, 1.2, Math.sin(i * 0.785) * 1.28, 0.05, 1.3, 0.05);
      top = 4.2;
    } else if (town === 2) {
      k.add('box', stone, 0, 0.9, 0, 3, 0.8, 3).add('dome', 0xf4f0e6, 0, 2, 0, 2.7, 1.5, 2.7).add('box', 0xd8a040, 0, 3.1, 0, 0.9, 0.6, 0.9);
      for (let i = 0; i < 7; i++) k.add('drum', 0xd8a040, 0, 3.5 + i * 0.17, 0, 0.8 - i * 0.1, 0.12, 0.8 - i * 0.1);
      for (let i = 0; i < 4; i++) k.add('drum', 0xc8402f, Math.cos(i * 1.571) * 1.95, 1, Math.sin(i * 1.571) * 1.95, 0.42, 0.8, 0.42).add('drum', 0xd8a040, Math.cos(i * 1.571) * 1.95, 1, Math.sin(i * 1.571) * 1.95, 0.46, 0.1, 0.46);
    } else {
      k.add('taper', 0x8a6446, 0, 3.6, 0, 0.7, 7, 0.7).add('drum', 0xd8a040, 0, 7.2, 0, 0.5, 0.3, 0.5);
      k.add('box', 0x3a3230, 0.3, 7.6, 0, 4.4, 0.1, 0.1).add('cone', 0xd8482f, 2.7, 7.6, 0, 0.6, 0.9, 0.16, 0, 0, -Math.PI / 2).add('arch', 0xe8dcc8, -1.7, 7.6, 0, 1.2, 1.2, 0.08, 0, 0, Math.PI / 2);
      top = 6.6;
    }
    // flags on five strings (nobody has hung any in the lost city for a hundred years)
    if (town !== 7) for (let i = 0; i < 5; i++) {
      const a = i * 1.2566 + 0.55,
        x = Math.cos(a) * 12.5,
        z = Math.sin(a) * 12.5,
        low = ground(s.x + x, s.z + z) - ground(s.x, s.z);
      k.add('drum', 0x5a4636, x, low + 1.9, z, 0.13, 3.8, 0.13).add('drum', GAY[i], x, low + 3.85, z, 0.24, 0.14, 0.24);
      k.lantern(x, low + 4.17, z, .31);
      for (let n = 1; n < 15; n++) {
        const u = n / 15,
          y = top + (low + 3.7 - top) * u - 1.1 * 4 * u * (1 - u) * 0.6;
        k.add('box', GAY[(n + i) % 5], x * u, y - 0.17, z * u, 0.36, 0.32, 0.02, -a, 0, 0.1 * Math.sin(n * 2.3)).add('box', 0x3a3230, x * u, y, z * u, 0.86, 0.02, 0.02, -a);
      }
    }
  }
  if (town === 7) return;
  // baskets, jars and rolled cloth at each end of the stalls
  HOUSES.filter((b) => b.town === town && b.kind === 'stall').forEach((b, n) => {
    for (const e of [-1, 1]) for (let i = 0; i < 3; i++) {
      const across = b.hx + 0.55,
        along = (i - 1) * 0.85,
        x = b.x + (b.turn % 2 ? along : e * across),
        z = b.z + (b.turn % 2 ? e * across : along);
      k.move(x, ground(x, z), z);
      if ((n + i + e) % 3 === 0) k.add('dome', 0xb9603a, 0, 0.42, 0, 0.55, 0.5, 0.55).add('drum', 0xa04f30, 0, 0.18, 0, 0.5, 0.36, 0.5).add('drum', 0xb9603a, 0, 0.7, 0, 0.26, 0.14, 0.26);
      else {
        k.add('drum', 0xa87c50, 0, 0.2, 0, 0.66, 0.4, 0.66).add('hoop', 0x7a5636, 0, 0.4, 0, 0.68, 0.68, 0.68, 0, Math.PI / 2);
        const ripe = [0xf0a83a, 0xd8482f, 0x7fa040, 0x8a4fa0][(n * 2 + i + e + 4) % 4];
        for (let q = 0; q < 6; q++) k.add('dome', ripe, q ? Math.cos(q * 1.257) * 0.17 : 0, q ? 0.44 : 0.54, q ? Math.sin(q * 1.257) * 0.17 : 0, 0.2, 0.1, 0.2);
      }
    }
  });
}
export function boat(k: Kit, x: number, z: number, ry: number): void {
  k.move(x, SEA, z, ry).add('box', 0x3a2a2a, 0, 0.12, 0, 1.2, 0.5, 4.2).add('box', 0xa87c50, 0, 0.36, 0, 0.95, 0.06, 4);
  for (const s of [-1, 1]) k.add('box', 0x3a2a2a, 0, 0.55, s * 2.6, 0.7, 0.35, 1.5, 0, -s * 0.5).add('box', 0xc8402f, 0, 0.6, s * 0.9, 1.1, 0.1, 0.4);
}
