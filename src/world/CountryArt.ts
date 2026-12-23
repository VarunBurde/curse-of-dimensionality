import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { WONDERS, type Wonder } from '../core/world/Countries';
import { ground } from '../core/world/Land';
import { randomStream } from '../core/roads/Crossing';
import type { Kit } from './CityArt';

const LIT = 0xffc070,
  STONE = 0xb0a48e,
  BRASS = 0xc08a3a;
/** What a wonder has besides the blocks that can be climbed. */
const EXTRAS: ((k: Kit) => void)[] = [
  (k) => {
    // fingertips, joints, the heel of the hand, and the lines of the palm
    k.add('dome', 0xa89c86, 0, 0.55, 0, 10.4, 2.6, 10.4);
    for (const [i, x] of [-2.5, -0.85, 0.8, 2.35].entries()) {
      const z = -2.7 + Math.abs(i - 1.3) * 0.3,
        top = [6.2, 7.6, 7.1, 5.4][i];
      k.add('dome', STONE, x, top + 0.35, z, 1.45, 0.9, 1.45);
      for (const f of [0.35, 0.68]) k.add('hoop', 0x8d8270, x, 3 + (top - 3) * f, z, 1.48, 1.48, 2, 0, Math.PI / 2);
    }
    k.add('dome', STONE, 3.6, 5.1, 0.9, 1.6, 0.9, 1.6).add('hoop', 0x8d8270, 0, 3.02, 0.6, 4, 4, 4, 0, Math.PI / 2).add('hoop', 0x8d8270, 0, 3.02, 0.6, 2.4, 2.4, 2.4, 0, Math.PI / 2);
  },
  (k) => {
    for (let i = 0; i < 7; i++) {
      const y = 4 + i * 0.5,
        z = 13 - i * 4.3;
      k.add('box', 0x2a2024, 0, y + 0.02, z, 6.9, 0.12, 1.5).add('box', 0xc23a22, 0, y - 1.05, z, 5.4, 0.34, 0.4);
      for (const s of [-1, 1]) k.add('drum', 0x2a2024, s * 2.3, 0.3, z, 0.95, 0.9, 0.95).add('box', 0x2a2024, s * 3.5, y + 0.14, z, 0.9, 0.16, 1.5, 0, 0, s * 0.3);
      for (const x of [-1.4, 0, 1.4]) k.add('taper', BRASS, x, y - 1.5, z, 0.34, 0.42, 0.34).add('box', 0xf3ead6, x, y - 1.95, z, 0.16, 0.5, 0.02);
    }
  },
  (k) => {
    // a face looking up: brow, nose, closed eyes, a smile, and long ears
    k.add('dome', STONE, 0, 1.6, 0, 8.6, 5.2, 6.8).add('dome', 0xa89c86, 7, 0.5, 0, 9, 2.8, 11).add('drum', STONE, 3.9, 1.3, 0, 3.4, 3, 3.4, 0, 0, 1.2);
    k.add('dome', 0xbdb19a, 1.5, 4.25, 0, 1.5, 1.5, 1.05).add('dome', 0xbdb19a, -0.9, 4.1, 0, 1.1, 0.5, 4);
    for (const s of [-1, 1]) k.add('dome', 0xbdb19a, 0.2, 4.05, s * 1.35, 0.9, 0.5, 1.5).add('box', 0x4f493f, 0.62, 4.1, s * 1.35, 0.1, 0.24, 1.3).add('dome', 0xa09480, 0.3, 2, s * 3.3, 2.6, 2.6, 0.8);
    k.add('dome', 0xa87a68, 2.75, 3.75, 0, 0.8, 0.44, 1.7).add('box', 0x4f493f, 2.78, 3.95, 0, 0.09, 0.1, 1.6);
    for (let i = 0; i < 44; i++) { const a = -1.5 + (i % 11) * 0.3, r = Math.floor(i / 11); k.add('dome', 0x6f675a, -2 - Math.cos(a) * (0.9 + r * 0.62), 3.7 - r * 0.72 - 0.4 * Math.abs(a), Math.sin(a) * (2 + r * 0.45), 0.85, 0.7, 0.85); }
  },
  (k) => {
    k.add('drum', 0x9a6a3e, 0, 7, 0, 2.9, 0.9, 2.9).add('drum', 0x4ab8d0, 0, 7.4, 0, 2.3, 0.14, 2.3, 0, 0, 0, true);
    for (let i = 0; i < 4; i++) for (let y = 0; y < 5; y++) { const a = (i * Math.PI) / 2, r = 7.1 - y * 1.15; k.add('arch', 0x5a3c24, Math.sin(a) * (r + 0.36), 0.55 + y * 1.1, Math.cos(a) * (r + 0.36), 1, 0.9, 0.1, a); }
  },
  (k) => {
    for (let i = 0; i < 11; i++) k.add('drum', 0xffe9b0, -2.9 + i * 0.58, 5.2, 0, 0.05, 9, 0.05, 0, 0, 0, true);
    for (const s of [-1, 1]) k.add('hoop', BRASS, s * 4, 8, 0.9, 1.4, 1.4, 1.4).add('dome', 0xb0a48e, s * 4.35, 10, 0, 0.9, 1.5, 1.6);
  },
  (k) => {
    for (const x of [-8, 0]) k.add('hoop', 0xb0a48e, x, 4.4, 1.5, 6, 6, 9).add('hoop', 0xb0a48e, x, 4.4, -1.5, 6, 6, 9);
    for (const x of [-12, -4, 4, 12]) for (const s of [-1, 1]) k.add('box', 0x8d8270, x, 7.8, s * 1.7, 2, 0.6, 0.24).add('box', 0x6f8a4a, x + 0.6, 5.6, s * 1.55, 0.9, 1.8, 0.12);
  },
  (k) => {
    // prow and keel, ribs, and a sail that is mostly holes
    k.add('cone', 0x6a3e24, 8.2, 1.7, 0, 4.4, 4.6, 3.6, 0, 0, -1.35).add('box', 0x3a2418, 0, 0.5, 0, 13.4, 0.4, 0.8);
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.add('box', 0x4a2c1a, -5.4 + i * 1.35, 1.5, s * 2.36, 0.22, 2.4, 0.14);
    k.add('box', 0x5a3420, -0.6, 8, 0, 0.24, 0.24, 7.4);
    for (let i = 0; i < 5; i++) k.add('box', 0xe0d2b4, -0.5, 6.4 - (i % 2) * 0.5, -2.9 + i * 1.45, 0.06, 3 - (i % 3) * 0.7, 1.2, 0, 0, 0.05);
    for (const s of [-1, 1]) k.add('drum', 0x2a2018, 2.7, 5.6, s * 1.1, 0.05, 9.4, 0.05, 0, s * 0.24, 0.72);
  },
  (k) => {
    k.add('hoop', LIT, 0, 5.9, 0.95, 7.9, 7.9, 6, 0, 0, 0, true).add('hoop', LIT, 0, 5.9, -0.95, 7.9, 7.9, 6, 0, 0, 0, true);
    for (const s of [-1, 1]) k.add('dome', 0x8fa84c, s * 5, 0.5, 1, 3, 1.4, 2.6);
  },
  (k) => {
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; k.add('hoop', 0xcfe0d8, Math.sin(a) * 6.32, 2, -Math.cos(a) * 6.32, 0.9, 0.9, 0.9, -a); }
    k.add('drum', LIT, 0, 1.03, 0, 1.4, 0.08, 1.4, 0, 0, 0, true);
  },
  (k) => {
    for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 2.2 + (i % 4) * 0.8; k.add('cone', i % 3 ? 0xa98cff : 0x7ae0ff, Math.cos(a) * r, 1.6 + (i % 3) * 0.7, Math.sin(a) * r, 0.5, 1.6 + (i % 4) * 0.5, 0.5, 0, Math.sin(a) * 0.6, -Math.cos(a) * 0.6, true); }
    for (let i = 0; i < 12; i++) { const a = i * 0.5236; k.add('dome', 0x4a4452, Math.cos(a) * 8, 0, Math.sin(a) * 8, 3.4, 1.1, 2.4, -a); }
  },
  (k) => {
    for (const s of [-1, 1]) for (const x of [-3.2, 3.2]) {
      k.add('drum', 0xd8a874, x, 2, s * 2.95, 4.2, 0.5, 4.2, 0, Math.PI / 2).add('hoop', 0x9a6238, x, 2, s * 3.24, 3.7, 3.7, 4).add('drum', 0x9a6238, x, 2, s * 3.24, 0.9, 0.3, 0.9, 0, Math.PI / 2);
      for (let i = 0; i < 8; i++) k.add('box', 0x9a6238, x, 2, s * 3.22, 0.18, 3.7, 0.12, 0, 0, (i * Math.PI) / 8);
    }
    k.add('dome', 0xd0a068, 0.6, 8, 0, 2.6, 0.7, 2.2);
    for (const z of [-1, 1]) k.add('arch', 0x5a3420, 0.6, 5.4, z * 1.82, 1.4, 2.2, 0.12);
  },
  (k) => {
    for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 1.8 + (i % 5) * 0.9; k.add('taper', 0x6a4c34, Math.cos(a) * r, 4.4, Math.sin(a) * r, 0.2 + (i % 3) * 0.1, 9.6, 0.2 + (i % 3) * 0.1, 0, 0.05 * Math.sin(i), 0.05 * Math.cos(i)); }
    // two swings (its crown grows with the woods, so that leaves part for the eye)
    for (const s of [-1, 1]) { for (const e of [-0.5, 0.5]) k.add('drum', 0xd8c8a0, s * 5.6 + e, 4.2, -2, 0.05, 7, 0.05); k.add('box', 0xa87c50, s * 5.6, 0.75, -2, 1.2, 0.1, 0.5); }
  },
];
export function drawWonder(k: Kit, w: Wonder): void {
  k.move(w.x, ground(w.x, w.z), w.z);
  for (const [shape, hue, x, y, z, wide, h, deep] of w.parts) if (hue) k.add(shape, hue, x, y - h / 2, z, wide, h, deep);
  EXTRAS[WONDERS.indexOf(w)](k);
}

/** A clump of bamboo: bare jointed canes that lean apart, feathered toward the top. */
export function growBamboo(height: number, leaf: number): { bark: THREE.BufferGeometry; leaves: THREE.BufferGeometry } {
  const rand = randomStream(77),
    canes: THREE.BufferGeometry[] = [],
    v: number[] = [],
    n: number[] = [],
    rgb: number[] = [],
    c = new THREE.Color(),
    paint = (g: THREE.BufferGeometry, hue: number): THREE.BufferGeometry => {
      const flat = g.index ? g.toNonIndexed() : g,
        many = flat.attributes.position.count,
        col = new Float32Array(many * 3);
      c.setHex(hue);
      for (let i = 0; i < many; i++) c.toArray(col, i * 3);
      flat.setAttribute('color', new THREE.BufferAttribute(col, 3));
      flat.deleteAttribute('uv');
      return flat;
    };
  for (let i = 0; i < 8; i++) {
    const a = rand() * 6.283,
      r = 0.25 + rand() * 0.9,
      tall = height * (0.75 + rand() * 0.45),
      lean = 0.03 + rand() * 0.09,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      at = (y: number): [number, number, number] => [x + Math.cos(a) * lean * y * (0.6 + y / tall), y, z + Math.sin(a) * lean * y * (0.6 + y / tall)];
    for (let j = 0; j < 7; j++) {
      const y = (j / 7) * tall,
        [px, , pz] = at(y + tall / 14);
      canes.push(paint(new THREE.CylinderGeometry(0.055, 0.062, tall / 7 - 0.03, 6).rotateZ(-Math.cos(a) * lean).rotateX(Math.sin(a) * lean).translate(px, y + tall / 14, pz), j % 2 ? 0x8fae4c : 0x7fa040));
    }
    for (let j = 0; j < 46; j++) {
      const y = tall * (0.42 + 0.62 * rand()),
        [px, , pz] = at(y),
        b = rand() * 6.283,
        out = 0.25 + rand() * 0.75,
        tip = [px + Math.cos(b) * (out + 0.5), y - 0.3 - rand() * 0.3, pz + Math.sin(b) * (out + 0.5)],
        root = [px + Math.cos(b) * out * 0.4, y, pz + Math.sin(b) * out * 0.4],
        wx = -Math.sin(b) * 0.09,
        wz = Math.cos(b) * 0.09;
      v.push(root[0] - wx, root[1], root[2] - wz, root[0] + wx, root[1], root[2] + wz, tip[0], tip[1], tip[2]);
      c.setHex(leaf).multiplyScalar(0.75 + 0.5 * rand());
      // (both ways round, to be seen from either side)
      v.push(root[0] + wx, root[1], root[2] + wz, root[0] - wx, root[1], root[2] - wz, tip[0], tip[1], tip[2]);
      for (let q = 0; q < 6; q++) (n.push(Math.cos(b) * 0.4, 0.9, Math.sin(b) * 0.4), rgb.push(c.r, c.g, c.b));
    }
  }
  const leaves = new THREE.BufferGeometry();
  leaves.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  leaves.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  leaves.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
  const bark = mergeGeometries(canes)!;
  canes.forEach((g) => g.dispose());
  return { bark, leaves };
}
