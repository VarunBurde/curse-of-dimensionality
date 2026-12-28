import * as THREE from 'three';
import { beside } from '../core/world/Globe';
import { ground } from '../core/world/Land';
import {
  ARCHES, BOWL, COILS, DIAL, DOME, DUCT, HERD, LEAP, MILL, PARTS, PILLAR, PILLARS, ROCKS, SHADE, SHADES, SNAKE, TOWER, WAYMARKS, WHEEL,
  ductTop, lieOf, type Waymark, type WaymarkKind,
} from '../core/world/Waymarks';
import { FINE, Kit, cityWall } from './CityArt';
import { Lanterns } from './Lanterns';

const LIT = 0xffc070,
  GOLD = 0xd8a83a,
  WHITE = 0xefe8d8,
  STONE = 0xb0a48e,
  SAND = 0xc9a678,
  ROSE = 0xc07a5c,
  DARK = 0x7d7366,
  SHADOW = 0x3a2a24,
  RED = 0xc23a22,
  SAFFRON = 0xf0902a,
  LEAF = 0x6f8f3e,
  FLAGS = [0x3f7fc0, 0xf4efe0, 0xd0402c, 0x4f9a54, 0xf0b83a];
type Lie = (x: number, z: number) => number;

/** A round bar from one point to another. */
function bar(k: Kit, shape: 'drum' | 'taper' | 'cone', hue: number, a: number[], b: number[], w: number, glow = false): void {
  const [x, y, z] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    l = Math.hypot(x, y, z);
  k.add(shape, hue, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, w, l, w, Math.atan2(x, z), Math.acos(y / l), 0, glow);
}
/** Half a hoop of cut stones over an opening, along x or `across` it. */
function vault(k: Kit, hue: number, x: number, y: number, z: number, wide: number, tall: number, thick: number, deep: number, across = false): void {
  const n = 9,
    at = (i: number): [number, number] => { const a = (i / n) * Math.PI; return [(Math.cos(a) * wide) / 2, Math.sin(a) * tall]; };
  for (let i = 0; i < n; i++) {
    const [u0, v0] = at(i),
      [u1, v1] = at(i + 1),
      u = (u0 + u1) / 2,
      v = y + (v0 + v1) / 2,
      a = Math.atan2(v1 - v0, u1 - u0),
      l = Math.hypot(u1 - u0, v1 - v0) + thick * 0.3;
    if (across) k.add('box', hue, x, v, z + u, deep, thick, l, 0, -a);
    else k.add('box', hue, x + u, v, z, l, thick, deep, 0, 0, a);
  }
}
/** A pot of gold on a point. */
const pot = (k: Kit, x: number, y: number, z: number, w: number): void => void k.add('drum', GOLD, x, y + w * 0.12, z, w * 0.6, w * 0.25, w * 0.6).add('dome', GOLD, x, y + w * 0.5, z, w, w * 0.55, w).add('cone', GOLD, x, y + w * 1.15, z, w * 0.34, w * 0.9, w * 0.34);
/** A long flag down a pole. */
const flag = (k: Kit, hue: number, x: number, y: number, z: number, wide: number, long: number, ry = 0): void => {
  for (let i = 0; i < 3; i++) k.add('box', i === 1 ? GOLD : hue, x + Math.cos(ry) * (wide * 0.5 + 0.3), y - long * (0.17 + i * 0.32), z - Math.sin(ry) * (wide * 0.5 + 0.3), wide * (1 - i * 0.16), long * 0.33, 0.14, ry);
};
const mill = (i: number): [number, number] => [(i - (MILL.many - 1) / 2) * MILL.apart, 9 * Math.sin(i * 2.2)];

/** What each has besides its blocks. */
const EXTRAS: Record<WaymarkKind, (k: Kit, on: Lie) => void> = {
  aqueduct: (k, on) => {
    const { span, spans, wide, gaps } = DUCT,
      from = (-span * spans) / 2;
    for (let i = 0; i <= spans; i++) {
      const x = from + i * span,
        top = ductTop(i),
        g = on(x, 0);
      k.add('box', ROSE, x, g + 0.6, 0, 5.4, 3, wide).add('box', 0xe0c79c, x, top - 2, 0, 5, 0.8, wide + 0.3);
      if (i === spans) break;
      if (!gaps.includes(i)) {
        vault(k, 0xe0c79c, x + span / 2, top - 7.2, 0, span - 4.6, 5, 1.1, wide - 1.6);
        // the walls of the channel, too low to stop a wheel
        for (const s of [-1, 1]) k.add('box', 0xe0c79c, x + span / 2, top + 0.14, s * (wide / 2 - 0.25), span, 0.3, 0.5);
        k.fine = true;
        for (let n = 0; n < 5; n++) k.add('box', DARK, x + 4 + n * 4.4, top - 0.8, 0, 0.18, 1.5, wide + 0.12);
        k.fine = false;
      } else {
        // where it broke: ragged ends, and what has come to live there
        for (const [d, l] of [[6.4, 1.6], [span - 0.4, 1.2]]) k.add('box', 0xb8906a, x + d, top - 0.7, -1.4, l, 1.1, 2.2, 0.2).add('box', 0xb8906a, x + d, top - 1.1, 1.8, l * 0.7, 0.8, 1.7, -0.3);
        for (let n = 0; n < 4; n++) k.add('bush', LEAF, x + 5.4 + (n % 2), top - 1.4 - n * 0.9, -2.6 + n * 1.7, 2.4, 2.8, 2.4, n);
      }
    }
  },
  stupa: (k, on) => {
    const { r, tall, plinth, gates } = DOME,
      top = plinth + tall;
    k.add('dome', WHITE, 0, plinth + tall / 2, 0, r * 2, tall, r * 2).add('drum', GOLD, 0, plinth + 1.2, 0, r * 2 + 0.9, 0.9, r * 2 + 0.9).add('drum', SAFFRON, 0, plinth + 2.3, 0, r * 2 + 0.5, 0.5, r * 2 + 0.5);
    k.add('box', RED, 0, top + 4.2, 0, 10.4, 0.7, 10.4).add('box', RED, 0, top - 0.6, 0, 10.4, 0.7, 10.4);
    for (let i = 0; i < 9; i++) k.add('drum', i % 2 ? RED : GOLD, 0, top + 5.4 + i * 1.7, 0, 9.6 - i * 0.92, 0.5, 9.6 - i * 0.92);
    pot(k, 0, top + 20, 0, 3);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2,
        c = Math.cos(a),
        s = Math.sin(a);
      k.add('arch', SHADOW, c * (r - 0.4), plinth + 5.4, s * (r - 0.4), 2, 3.4, 1.2, Math.PI / 2 - a);
      k.fine = true;
      k.add('dome', LIT, c * (r + 9.6), 1.5, s * (r + 9.6), 0.8, 0.7, 0.8, 0, 0, 0, true);
      k.fine = false;
    }
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const g = on(x * gates, z * gates),
        px = x * gates,
        pz = z * gates;
      for (const s of [-1, 1]) {
        k.add('box', WHITE, px + z * s * 10, g + 9.8, pz + x * s * 10, 3.4, 1, 3.4);
        for (const y of [11.5, 14.7, 17.9]) k.add('drum', GOLD, px + z * s * (y * 0.47 + 8.4), g + y - 0.6, pz + x * s * (y * 0.47 + 8.4), 2, 1.9, 2, x ? Math.PI / 2 : 0, Math.PI / 2);
        pot(k, px + z * s * 10, g + 17.9, pz + x * s * 10, 1.9);
      }
      k.add('drum', GOLD, px, g + 20, pz, 4, 0.6, 4, x ? Math.PI / 2 : 0, Math.PI / 2);
      // little flags all the way up to the top
      for (let i = 1; i < 26; i++) {
        const u = i / 26;
        k.add('box', FLAGS[i % 5], px * (1 - u), g + 18 + (top - g) * u - Math.sin(u * Math.PI) * 5, pz * (1 - u), x ? 1.3 : 0.1, 1.1, z ? 1.3 : 0.1);
      }
    }
  },
  stepwell: (k) => {
    const top = BOWL.stairs * BOWL.rise,
      out = BOWL.half + BOWL.stairs * BOWL.tread + BOWL.rim,
      c = out - 6;
    k.add('drum', 0x2f8a96, 0, 0.24, 0, 12.4, 0.2, 12.4).add('hoop', ROSE, 0, 0.3, 0, 12.8, 12.8, 8, 0, Math.PI / 2);
    for (const x of [-c, c])
      for (const z of [-c, c]) {
        k.add('box', WHITE, x, top + 9.2, z, 8.4, 0.6, 8.4).add('dome', ROSE, x, top + 11.7, z, 7.4, 4.6, 7.4);
        pot(k, x, top + 14, z, 1.7);
        for (const s of [-1, 1]) k.add('arch', SHADOW, x, top + 3.8, z + s * 3.3, 3.4, 6.4, 0.6).add('arch', SHADOW, x + s * 3.3, top + 3.8, z, 3.4, 6.4, 0.6, Math.PI / 2);
      }
    for (const s of [-1, 1])
      for (const e of [-1, 1])
        for (const t of [0, 1]) {
          const at = (u: number, v: number): [number, number] => (t ? [v, u] : [u, v]);
          // lamps by the ways in, and blind arches along the outside
          const [lx, lz] = at(e * (BOWL.door + 1.4), s * (out - 1.5));
          k.add('drum', WHITE, lx, top + 0.2, lz, 1.6, 0.5, 1.6).add('dome', LIT, lx, top + 0.8, lz, 1.4, 0.9, 1.4, 0, 0, 0, true);
          for (let i = 0; i < 8; i++) {
            const [x, z] = at(e * (BOWL.door + 6 + i * 7.6), s * (out - 0.2));
            k.add('arch', WHITE, x, top - 4.2, z, 4.6, 6.6, 0.6, (t * Math.PI) / 2).add('arch', SHADOW, x, top - 4.4, z, 3.5, 5.9, 0.8, (t * Math.PI) / 2);
          }
        }
  },
  pillars: (k, on) => {
    for (const [i, [x, z, top]] of PILLARS.entries()) {
      const g = on(x, z),
        whole = top === PILLAR.tall,
        y = whole ? top : g + top;
      k.add('box', STONE, x, g - 0.6, z, PILLAR.w + 1.5, 2, PILLAR.w + 1.5).add('drum', ROSE, x, g + 5, z, PILLAR.w + 0.35, 0.7, PILLAR.w + 0.35);
      if (whole) {
        k.add('drum', ROSE, x, y - 6, z, PILLAR.w + 0.35, 0.7, PILLAR.w + 0.35).add('taper', 0xe0c79c, x, y - 2, z, 7.6, 2.4, 7.6, 0, Math.PI).add('box', 0xe0c79c, x, y - 0.5, z, 8, 0.9, 8);
        for (const a of [0, 1]) k.add('box', SAND, x, y - 1.6, z, a ? 10.5 : 2, 1.3, a ? 2 : 10.5);
      } else k.add('cone', DARK, x + 0.8, y + 0.7, z, 2.8, 1.8, 2.6).add('bush', LEAF, x - 0.8, y + 0.4, z + 0.8, 3.4, 2.2, 3.4, i);
      if (i % 4 === 0) for (let n = 0; n < 5; n++) k.add('bush', LEAF, x + 2.3 * Math.cos(i + n * 0.3), g + 2 + n * 2.1, z + 2.3 * Math.sin(i + n * 0.3), 1.9, 2.8, 1.9, n);
    }
  },
  mills: (k, on) => {
    for (let i = 0; i < MILL.many; i++) {
      const [x, z] = mill(i),
        g = on(x, z),
        hue = [0x4b6fb8, RED, GOLD][i % 3];
      k.add('taper', WHITE, x, g + 11, z, 9.6, 23, 9.6).add('drum', hue, x, g + 15.4, z, 7.8, 1.1, 7.8).add('drum', hue, x, g + 3.2, z, 9.5, 0.7, 9.5);
      k.add('cone', hue, x, g + MILL.hub + 4.4, z, 9.6, 5.6, 9.6).add('drum', 0x5a3e2c, x, g + MILL.hub, z + 4.6, 1.1, 4.4, 1.1, 0, Math.PI / 2);
      k.add('arch', SHADOW, x, g + 2.2, z + 4.5, 2.2, 3.6, 0.8);
      pot(k, x, g + MILL.hub + 7, z, 1.3);
      for (const y of [8, 12]) for (const s of [-1, 1]) k.add('arch', LIT, x + s * (4.6 - y * 0.06), g + y, z, 1.1, 1.8, 0.7, Math.PI / 2, 0, 0, true);
    }
  },
  rocks: (k, on) => {
    for (const [i, [x, z, w, h]] of ROCKS.entries()) {
      const g = on(x, z),
        a = i * 1.7,
        c = Math.cos(a),
        s = Math.sin(a),
        hue = [0x8f8474, 0x7d7366, 0x9a8468][i % 3];
      k.add('dome', hue, x, g + h / 2 - 0.4, z, w, h + 0.8, w, a).add('drum', hue, x, g - 1.5, z, w, 3, w);
      // a hump, a lowered head and two horns, for those who look twice
      k.add('dome', hue, x + s * w * 0.12, g + h * 0.93, z + c * w * 0.12, w * 0.44, h * 0.2, w * 0.36, a);
      for (const e of [-1, 1]) {
        const hx = x + s * w * 0.32 + c * e * w * 0.13,
          hz = z + c * w * 0.32 - s * e * w * 0.13;
        bar(k, 'taper', 0xd9cdb4, [hx, g + h * 0.62, hz], [hx + c * e * w * 0.13 + s * w * 0.04, g + h * 0.9, hz - s * e * w * 0.13 + c * w * 0.04], w * 0.07);
      }
      if (i % 2) k.add('bush', LEAF, x - s * w * 0.46, g + 0.6, z - c * w * 0.46, 3.4, 2.6, 3.4, a);
    }
    // the mother wears a garland
    k.add('hoop', SAFFRON, 0, on(0, 0) + 12.5, 0, 14.2, 14.2, 20, 0, Math.PI / 2).add('hoop', RED, 0, on(0, 0) + 11.6, 0, 14.8, 14.8, 16, 0, Math.PI / 2);
  },
  lakeleap: (k, on) => drawLeap(k, on, LEAP.lakeleap, true),
  roadleap: (k, on) => drawLeap(k, on, LEAP.roadleap, false),
  arches: (k, on) => {
    const { many, apart, open, thick } = ARCHES;
    for (let i = 0; i < many; i++) {
      const x = (i - (many - 1) / 2) * apart,
        far = Math.abs(i - (many - 1) / 2),
        top = Math.max(on(x, open / 2), on(x, -open / 2), on(x, 0)) + 27 - far * 2,
        hue = i % 2 ? ROSE : SAND;
      vault(k, WHITE, x, top - 7.6, 0, open - 1, 5.6, 1, thick + 0.5, true);
      for (const s of [-1, 1]) {
        const z = s * (open / 2 + thick / 2),
          g = on(x, z);
        k.add('box', WHITE, x, g + 0.7, z, thick + 1, 2.4, thick + 1).add('dome', hue, x, top + 3.6, z, thick, 3.8, thick);
        for (const e of [-1, 1]) k.add('arch', SHADOW, x + (e * thick) / 2, (g + top) / 2, z, 1.8, 5, 0.4, Math.PI / 2);
        pot(k, x, top + 5.4, z, 1.5);
        flag(k, i % 2 ? SAFFRON : RED, x - thick / 2 - 0.4, top - 2, z + s * 3.4, 2.4, 9, Math.PI / 2);
      }
      k.add('dome', WHITE, x, top + 5.8, 0, thick + 0.6, 3, 9);
      pot(k, x, top + 7.2, 0, 2);
      // a bell in the middle of each
      k.add('drum', SHADOW, x, top - 3.4, 0, 0.16, 2.4, 0.16).add('taper', GOLD, x, top - 5.1, 0, 2, 1.9, 2).add('drum', GOLD, x, top - 6.1, 0, 2.3, 0.3, 2.3);
    }
  },
  elephants: (k, on) => {
    for (const n of [-1, 0, 1]) {
      const x = n * HERD.apart,
        g = on(x, 0),
        hide = [0x9a9084, 0x8a8178, 0xa3968a][n + 1],
        cloth = [RED, 0x35528f, 0x2f7a5a][n + 1];
      k.add('drum', hide, x, g + 19.4, 0, 13.4, 17, 13.6, 0, 0, Math.PI / 2).add('dome', hide, x + 10.8, g + 19.4, 0, 13.4, 4.8, 13.6, 0, 0, -Math.PI / 2).add('dome', hide, x - 10.6, g + 19.4, 0, 13.4, 4.4, 13.6, 0, 0, Math.PI / 2);
      k.add('drum', cloth, x - 1, g + 19.5, 0, 14, 10, 14.2, 0, 0, Math.PI / 2);
      for (const e of [-6, 4]) k.add('drum', GOLD, x + e, g + 19.5, 0, 14.3, 0.7, 14.5, 0, 0, Math.PI / 2);
      // head, brow, ears, eyes, tusks
      k.add('dome', hide, x + 18, g + 26, 0, 12, 6.4, 10).add('dome', hide, x + 18, g + 20, 0, 12, 6, 10, 0, Math.PI).add('dome', cloth, x + 18.2, g + 27.8, 0, 8, 3.2, 7);
      pot(k, x + 18, g + 29, 0, 1.6);
      for (const s of [-1, 1]) {
        k.add('drum', hide, x + 14.6, g + 22.4, s * 7.2, 9.6, 0.8, 11, s * 0.5, Math.PI / 2 - s * 0.12).add('drum', 0xb99a8c, x + 14.9, g + 22.2, s * 7.5, 6.6, 0.9, 8, s * 0.5, Math.PI / 2 - s * 0.12);
        k.add('dome', SHADOW, x + 21.4, g + 24.6, s * 4, 1.3, 0.8, 1.3, 0, (s * Math.PI) / 2);
        bar(k, 'taper', 0xf4ecd8, [x + 21, g + 20, s * 3], [x + 27, g + 16.6, s * 3.8], 1.5);
        bar(k, 'cone', 0xf4ecd8, [x + 26.6, g + 16.8, s * 3.75], [x + 31, g + 18, s * 3.4], 1.1);
        for (const a of [-9.5, 9.5]) k.add('drum', GOLD, x + a, g + 3.2, s * 5, 5.9, 0.7, 5.9).add('dome', hide, x + a, g + 16, s * 5, 5.8, 4.4, 5.8).add('drum', hide, x + a, g + 0.4, s * 5, 6.2, 2, 6.2);
      }
      const trunk = Array.from({ length: 8 }, (_, i) => [x + 24.4 + Math.sin((i - 0.6) * 0.62) * 2.2, g + 24 - i * 3.45, 0]);
      for (let i = 0; i < 7; i++) {
        const w = 4.9 - i * 0.42;
        bar(k, 'drum', hide, trunk[i], trunk[i + 1], w);
        k.add('dome', hide, trunk[i + 1][0], trunk[i + 1][1], 0, w, w * 0.3, w).add('drum', 0x6f675c, (trunk[i][0] + trunk[i + 1][0]) / 2, (trunk[i][1] + trunk[i + 1][1]) / 2, 0, w + 0.14, 0.25, w + 0.14);
      }
      k.add('box', hide, x + 21.4, g + 22.6, 0, 5, 4.4, 4.6);
      bar(k, 'taper', hide, [x - 12.4, g + 22, 0], [x - 14.6, g + 10, 0], 1.2);
      // the evening itself, under a small roof
      for (const a of [-4, 2]) for (const b of [-3, 3]) k.add('drum', GOLD, x + a, g + 32.4, b, 0.6, 6, 0.6);
      k.add('dome', cloth, x - 1, g + 37.6, 0, 9.4, 4.6, 8.4).add('drum', GOLD, x - 1, g + 35.4, 0, 9.8, 0.5, 8.8).add('dome', LIT, x - 1, g + 31.4, 0, 3.4, 3.4, 3.4, 0, 0, 0, true);
      pot(k, x - 1, g + 39.8, 0, 1.6);
    }
  },
  wheels: (k) => {
    const { r, hub, side, spokes, thick } = WHEEL;
    for (const z of [-side, side]) {
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2,
          c = Math.cos(a),
          s = Math.sin(a);
        if (hub + s * r < -5) continue;
        k.add('box', i % 2 ? 0xc8925a : 0xb87e48, c * r, hub + s * r, z, thick, r * 0.1345, thick, 0, 0, a);
        if (i % 3 === 0) k.add('drum', GOLD, c * r, hub + s * r, z, 1.7, thick + 0.4, 1.7, 0, Math.PI / 2);
        k.fine = true;
        k.add('box', 0x8a5836, c * (r - 1.9), hub + s * (r - 1.9), z, 0.4, 2.6, thick + 0.3, 0, 0, a);
        k.fine = false;
      }
      for (let i = 0; i < spokes; i++) {
        const a = ((i + 0.5) / spokes) * Math.PI * 2,
          c = Math.cos(a),
          s = Math.sin(a);
        bar(k, 'taper', 0xc8925a, [c * 3, hub + s * 3, z], [c * (r - 1.4), hub + s * (r - 1.4), z], 2.2);
        for (const at of [8, 13]) if (hub + s * at > -1) k.add('drum', GOLD, c * at, hub + s * at, z, 2.3, 0.6, 2.3, 0, 0, a - Math.PI / 2);
      }
      const o = Math.sign(z);
      k.add('drum', 0xb87e48, 0, hub, z, 8.6, thick + 1, 8.6, 0, Math.PI / 2).add('drum', GOLD, 0, hub, z, 5.6, thick + 1.8, 5.6, 0, Math.PI / 2).add('dome', RED, 0, hub, z + o * 3, 3.4, 1.6, 3.4, 0, (o * Math.PI) / 2);
    }
    for (let i = -4; i <= 4; i++) k.add('box', i % 2 ? GOLD : RED, 0, hub, i * 6, 3.2, 3.2, 0.8);
  },
  lamps: (k, on) => {
    const { tall, ring, posts } = TOWER;
    for (let i = 0; i < 8; i++) {
      const y = 1 + ((i + 1) * (tall - 5)) / 8,
        w = 9.5 - i * 0.85;
      k.add('drum', GOLD, 0, y, 0, w + 0.8, 0.7, w + 0.8);
      if (i < 7) for (const t of [0.3, 0.72]) {
        const n = 12,
          h = y + (t * (tall - 5)) / 8,
          l = w * 0.5 + 1.5;
        for (let j = 0; j < n; j++) {
          const a = ((j + (t > 0.5 ? 0.5 : 0)) / n) * Math.PI * 2,
            c = Math.cos(a),
            s = Math.sin(a);
          bar(k, 'drum', 0xb89a4a, [c * (w * 0.42), h - 0.7, s * (w * 0.42)], [c * l, h, s * l], 0.34);
          k.add('dome', LIT, c * l, h + 0.5, s * l, 1, 1, 1, 0, 0, 0, true);
        }
      }
    }
    k.add('taper', GOLD, 0, tall - 3, 0, 7, 2, 7, 0, Math.PI).add('dome', LIT, 0, tall, 0, 5, 4.4, 5, 0, 0, 0, true);
    for (const a of [0, 1.571, 3.142, 4.712]) k.add('drum', GOLD, Math.cos(a) * 2.7, tall, Math.sin(a) * 2.7, 0.4, 4.4, 0.4);
    k.add('cone', RED, 0, tall + 3.6, 0, 7.6, 3, 7.6);
    pot(k, 0, tall + 5, 0, 2);
    k.add('arch', SHADOW, 0, 3.6, 4.6, 2.6, 4.4, 0.9);
    for (let i = 0; i < posts; i++) {
      const a = (i / posts) * Math.PI * 2,
        x = Math.cos(a) * ring,
        z = Math.sin(a) * ring,
        g = on(x, z);
      k.add('box', STONE, x, g - 0.2, z, 3.4, 1.4, 3.4).add('drum', GOLD, x, g + 7, z, 2.9, 0.5, 2.9).add('taper', GOLD, x, g + 9.4, z, 3.6, 1, 3.6, 0, Math.PI).add('dome', LIT, x, g + 10.6, z, 2.2, 1.8, 2.2, 0, 0, 0, true);
    }
  },
  sundial: (k, on) => {
    const { boards, tread, rise, half, from } = DIAL,
      foot = on(from, 0),
      long = boards * tread,
      high = boards * rise,
      a = Math.atan2(high, long),
      mid = from + long / 2,
      edge = (u: number): number => 2.5 + 17 * (1 - Math.sqrt(1 - (u * 0.985) ** 2));
    for (const s of [-1, 1]) {
      // a white edge up both sides, and arches through its walls that lead nowhere
      k.add('box', WHITE, mid, foot + high / 2 + 0.28, s * (half - 0.35), Math.hypot(long, high), 0.5, 0.75, 0, 0, a);
      for (let i = 1; i < 6; i++) {
        const x = from + 14 + i * 9.4,
          h = ((x - 3 - from) / long) * high * 0.72;
        if (Math.abs(x - 10) > 4) k.add('arch', WHITE, x, foot + h / 2 - 0.4, s * half, 5.6, h, 0.5).add('arch', SHADOW, x, foot + h / 2 - 0.6, s * half, 4.4, h - 0.8, 0.7);
      }
      for (let i = 0; i < 13; i++) for (const e of [-1, 1]) k.add('box', i % 3 ? ROSE : GOLD, 10 + e * 2.55, edge((i + 1) / 13) - 0.35, s * (half + 1 + i * 2), 0.3, 0.7, i % 3 ? 0.3 : 0.8);
      pot(k, 10, edge(1), s * (half + 25), 2.6);
      k.add('drum', ROSE, from + long - 0.6, foot + high + 4, s * (half + 0.6), 0.8, 26, 0.8);
      pot(k, from + long - 0.6, foot + high + 17, s * (half + 0.6), 1.4);
      flag(k, SAFFRON, from + long - 0.6, foot + high + 16, s * (half + 0.6), 6, 6, Math.PI);
    }
    k.add('arch', WHITE, from + long, foot + 8, 0, 6.4, 14, 0.5, Math.PI / 2).add('arch', SHADOW, from + long, foot + 7.6, 0, 5, 12.6, 0.8, Math.PI / 2);
  },
  umbrellas: (k, on) => {
    for (const [i, [x, z, big]] of SHADES.entries()) {
      const g = on(x, z),
        l = SHADE.leg * big,
        t = g + SHADE.tall * big,
        hue = [GOLD, 0xd98a5a, 0xe8dcc8, 0xc9606a, 0x6fa8a0][i % 5];
      k.add('dome', hue, x, t + 1.2 + 3.4 * big, z, 13.2 * big, 6.8 * big, 13.2 * big).add('drum', WHITE, x, t + 1.6, z, 13.6 * big, 1, 13.6 * big).add('drum', WHITE, x, t + 1 + 6.7 * big, z, 3 * big, 0.7 * big, 3 * big);
      pot(k, x, t + 1.2 + 6.9 * big, z, 1.7 * big);
      for (const a of [-l, l]) for (const b of [-l, l]) {
        const f = on(x + a, z + b);
        k.add('box', WHITE, x + a, f - 0.2, z + b, 2.4 * big, 1.4, 2.4 * big).add('box', WHITE, x + a, t - 0.5, z + b, 2.7 * big, 1, 2.7 * big).add('dome', hue, x + a, t + 2.8, z + b, 3.2 * big, 2 * big, 3.2 * big);
      }
      // scalloped edges between the legs, above anybody's head
      for (const s of [-1, 1]) {
        vault(k, WHITE, x, t - 3.4 * big, z + s * l, l * 2 - 1.4 * big, 3 * big, 0.6 * big, 0.8 * big);
        vault(k, WHITE, x + s * l, t - 3.4 * big, z, l * 2 - 1.4 * big, 3 * big, 0.6 * big, 0.8 * big, true);
      }
    }
  },
  serpent: (k, on) => {
    const t = SNAKE.thick,
      hide = 0x5f8272,
      pale = 0x6f9482,
      pts = COILS.map((c) => [c.x, on(c.x, c.z) + c.y, c.z]);
    for (let i = 0; i < pts.length; i++) {
      if (i % 11 === 10) continue;
      const [x, y, z] = pts[i],
        q = pts[i + 1],
        // a crest, standing away from the bend
        m = (COILS[i].a + COILS[i + 1].a) / 2,
        c = [-Math.cos(m), Math.sin(m)],
        b = [(x + q[0]) / 2, (y + q[1]) / 2, (z + q[2]) / 2];
      bar(k, 'drum', i % 2 ? hide : pale, pts[i], q, t * 1.04);
      bar(k, 'cone', GOLD, [b[0] + c[0] * t * 0.42, b[1] + c[1] * t * 0.42, b[2]], [b[0] + c[0] * t * 0.86, b[1] + c[1] * t * 0.86, b[2]], 2.2);
      k.fine = true;
      bar(k, 'drum', GOLD, pts[i], [x + (q[0] - x) * 0.1, y + (q[1] - y) * 0.1, z + (q[2] - z) * 0.1], t * 1.1);
      k.fine = false;
    }
    const x = (SNAKE.humps / 2) * SNAKE.apart + 4,
      g = on(x, 0),
      neck = Array.from({ length: 7 }, (_, i) => [x + Math.sin(i * 0.6) * 3, g - 1 + i * 3.4, 0]);
    for (let i = 0; i < 6; i++) bar(k, 'drum', i % 2 ? hide : pale, neck[i], [neck[i + 1][0], neck[i + 1][1] + 0.3, 0], 6.8 - i * 0.35);
    // the hood, spread; a jewel on it; the head, and two bright eyes
    k.add('drum', hide, x + 1, g + 21, 0, 15.4, 3, 13, Math.PI / 2, Math.PI / 2).add('drum', 0xc9b48c, x + 2.3, g + 21, 0, 11, 0.8, 9.6, Math.PI / 2, Math.PI / 2).add('drum', GOLD, x + 2.6, g + 18.4, 0, 4, 0.6, 4, Math.PI / 2, Math.PI / 2);
    k.add('dome', hide, x + 4.6, g + 25.2, 0, 9.4, 3, 6).add('dome', hide, x + 4.6, g + 22.7, 0, 9, 2, 5.6, 0, Math.PI).add('dome', LIT, x + 5, g + 27, 0, 1.8, 1.5, 1.8, 0, 0, 0, true);
    for (const s of [-1, 1]) k.add('dome', LIT, x + 7.4, g + 25.2, s * 2, 1.3, 1.3, 1.3, 0, 0, 0, true);
    k.add('box', RED, x + 10.4, g + 23, 0, 4, 0.2, 0.5, 0, 0, -0.2);
  },
};
/** Masts, banners and painted boards; and on the higher mast whoever the leap is named for. */
function drawLeap(k: Kit, on: Lie, { long, high, over }: typeof LEAP.roadleap, heron: boolean): void {
  for (const s of [-1, 1]) {
    const lip = (-s * over) / 2,
      foot = -s * (over / 2 + long),
      z = s * LEAP.side,
      y = on(foot, z),
      a = Math.atan2(high, long);
    for (let i = 0; i < 4; i++) for (const e of [-1, 1]) {
      const u = 0.16 + i * 0.22;
      k.add('box', i % 2 ? WHITE : SAFFRON, foot + s * long * u, y + high * u + 0.36, z + e * 1.9, 0.9, 0.12, 4.6, e * 0.75 * s, 0, s * a);
    }
    for (const e of [-1, 1]) {
      const m = z + e * (LEAP.wide + 1.6),
        top = y + high + 15;
      k.add('box', ROSE, foot + s * long * 0.5, y + high / 2 - 0.5, z + e * (LEAP.wide + 0.1), Math.hypot(long, high), 0.9, 0.4, 0, 0, s * a);
      k.add('drum', GOLD, lip, top - 0.4, m, 2.2, 0.8, 2.2);
      flag(k, e > 0 ? SAFFRON : RED, lip, top - 1, m, 4.6, 11, s > 0 ? Math.PI : 0);
      if (e < 0) {
        pot(k, lip, top, m, 1.5);
        continue;
      }
      if (heron) {
        bar(k, 'drum', SHADOW, [lip, top, m], [lip, top + 3, m], 0.24);
        k.add('dome', WHITE, lip - s * 0.4, top + 3.9, m, 3.8, 1.8, 1.7);
        bar(k, 'taper', WHITE, [lip + s, top + 4, m], [lip + s * 1.7, top + 6.8, m], 0.6);
        bar(k, 'cone', SAFFRON, [lip + s * 1.6, top + 6.9, m], [lip + s * 4, top + 6.5, m], 0.5);
        for (const w of [-1, 1]) k.add('box', 0x9fb0b8, lip - s * 0.6, top + 5.6, m + w * 2.4, 2.4, 0.16, 5, 0, w * -0.6);
      } else {
        k.add('dome', 0x8a6a48, lip, top + 1.2, m, 2.2, 2.6, 2.2).add('dome', 0x8a6a48, lip, top + 3.2, m, 1.7, 1.7, 1.7).add('dome', 0xd9b48c, lip + s * 0.6, top + 3, m, 0.9, 1, 1.1);
        for (const w of [-1, 1]) k.add('drum', 0xd9b48c, lip, top + 3.3, m + w * 0.95, 0.7, 0.2, 0.7, 0, Math.PI / 2);
        bar(k, 'drum', 0x8a6a48, [lip - s, top + 0.6, m], [lip - s * 3, top + 4.4, m], 0.36);
        bar(k, 'drum', 0x8a6a48, [lip + s * 0.6, top + 1.8, m], [lip + s * 2.8, top + 3, m], 0.5);
      }
    }
  }
}
/** The highest point of each, near its middle: a found place's lantern is tied there. */
const TOPS: Record<WaymarkKind, (on: Lie) => [x: number, y: number, z: number]> = {
  aqueduct: () => [1, ductTop(DUCT.spans / 2), DUCT.wide / 2 - 0.2],
  stupa: () => [0, DOME.plinth + DOME.tall + 23, 0],
  stepwell: () => { const c = BOWL.half + BOWL.stairs * BOWL.tread + BOWL.rim - 6; return [c, BOWL.stairs * BOWL.rise + 15.6, c]; },
  pillars: () => { const [x, z] = PILLARS.filter((p) => p[2] === PILLAR.tall).reduce((a, b) => (Math.hypot(b[0], b[1]) < Math.hypot(a[0], a[1]) ? b : a)); return [x, PILLAR.tall, z]; },
  mills: (on) => { const [x, z] = mill(MILL.many >> 1); return [x, on(x, z) + MILL.hub + 8.4, z]; },
  rocks: (on) => [0, on(0, 0) + ROCKS[0][3] + 1, 0],
  lakeleap: (on) => mast(on, LEAP.lakeleap),
  roadleap: (on) => mast(on, LEAP.roadleap),
  arches: (on) => [0, Math.max(on(0, ARCHES.open / 2), on(0, -ARCHES.open / 2), on(0, 0)) + 36, 0],
  elephants: (on) => [-1, on(0, 0) + 42, 0],
  wheels: () => [0, WHEEL.hub + WHEEL.r + 1.6, WHEEL.side],
  lamps: () => [0, TOWER.tall + 7.6, 0],
  sundial: (on) => [DIAL.from + DIAL.boards * DIAL.tread - 0.6, on(DIAL.from, 0) + DIAL.boards * DIAL.rise + 19, DIAL.half + 0.6],
  umbrellas: (on) => [0, on(0, 0) + (SHADE.tall + 9.4) * SHADES[0][2] + 1.4, 0],
  serpent: (on) => { const x = (SNAKE.humps / 2) * SNAKE.apart + 4; return [x + 5, on(x, 0) + 28, 0]; },
};
/** The plain mast of a leap. */
const mast = (on: Lie, { long, high, over }: typeof LEAP.roadleap): [number, number, number] => [-over / 2, on(-(over / 2 + long), LEAP.side) + high + 17, LEAP.side - LEAP.wide - 1.6];
const topOf = (m: Waymark): { x: number; y: number; z: number } => {
  const [x, y, z] = TOPS[m.kind](lieOf(m)),
    a = (m.turn * Math.PI) / 2;
  return { x: x * Math.cos(a) + z * Math.sin(a), y, z: z * Math.cos(a) - x * Math.sin(a) };
};
const BLANK = new THREE.MeshBasicMaterial();
/** Six cloth sails on a wheel of spars, turning about z. */
function sails(k: Kit): THREE.BufferGeometry {
  k.move(0, 0, 0).add('dome', GOLD, 0, 0, 0.7, 2, 1.4, 2, 0, Math.PI / 2);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2,
      c = Math.cos(a),
      s = Math.sin(a),
      r = MILL.sail;
    bar(k, 'drum', 0x5a3e2c, [0, 0, 0], [c * r, s * r, 0], 0.4);
    for (let n = 0; n < 4; n++) {
      const at = r * (0.32 + n * 0.19),
        w = 3.6 - n * 0.55;
      k.add('box', n === 2 ? SAFFRON : WHITE, c * at - s * (w / 2 + 0.2), s * at + c * (w / 2 + 0.2), 0.1, r * 0.185, w, 0.1, 0, 0, a);
    }
  }
  return (k.build(BLANK, BLANK).children[0] as THREE.Mesh).geometry;
}

/** Beyond this they are under the edge of the world; beyond the second, their small stitching is not drawn. */
const FAR = 1500,
  CLOSE = 420;
interface Drawn {
  mark: Waymark;
  y: number;
  group: THREE.Group;
  fine: THREE.Object3D[];
  rotors?: THREE.InstancedMesh;
  at?: number[][];
}
/**
 * Draws the waymarks: two or three meshes each, and only those near enough to be seen. Each stands wherever it is closest to
 * the traveller, whichever side of the seam that is. They are built one at a time, one an update, the nearest first.
 *
 * `WorldArt` keeps one: `marks = new WaymarkArt(this.glow)`, adds `marks.group` to its own, calls `marks.update(x, z, t)`
 * every frame before anything returns early, and `marks.dispose()`.
 */
export class WaymarkArt {
  readonly group = new THREE.Group();
  private wall = cityWall();
  private kit = new Kit();
  private drawn: Drawn[] = [];
  private left = WAYMARKS.map((_, i) => i);
  private o = new THREE.Object3D();
  /** Over every place that has been found, and over the village: say which in `lanterns.found`. */
  readonly lanterns = new Lanterns(this.kit, WAYMARKS.map(topOf));
  constructor(private glow: THREE.MeshBasicMaterial) {
    this.group.add(this.lanterns.group);
    // (its grain is laid by the stone's own numbers, not the world's, which jump at the seam)
    const stone = this.wall.onBeforeCompile;
    this.wall.onBeforeCompile = (s, r) => {
      stone.call(this.wall, s, r);
      s.vertexShader = s.vertexShader.replace('vAt=(modelMatrix*at).xyz;', 'vAt=at.xyz;');
    };
    this.wall.customProgramCacheKey = () => 'stone-own';
  }
  update(x: number, z: number, t = 0): void {
    if (this.left.length) this.raise(x, z);
    // (what shines at night is dimmed by day: so much is it night)
    this.lanterns.update(x, z, t, Math.max(0, Math.min(1, (this.glow.color.r - 0.1) / 1.9)));
    for (const d of this.drawn) {
      const { mark: m, group: g } = d,
        px = beside(m.x, x),
        pz = beside(m.z, z),
        off = Math.hypot(px - x, pz - z) - m.r;
      g.visible = off < FAR;
      if (!g.visible) continue;
      g.position.set(px, d.y, pz);
      for (const f of d.fine) f.visible = off < CLOSE;
      if (d.rotors) this.turn(d, t);
    }
  }
  private raise(x: number, z: number): void {
    let at = 0,
      near = Infinity;
    for (let n = 0; n < this.left.length; n++) {
      const m = WAYMARKS[this.left[n]],
        d = Math.hypot(beside(m.x, x) - x, beside(m.z, z) - z);
      if (d < near) (near = d), (at = n);
    }
    const i = this.left.splice(at, 1)[0],
      mark = WAYMARKS[i],
      k = this.kit,
      on = lieOf(mark);
    k.move(0, 0, 0, (mark.turn * Math.PI) / 2);
    for (const [shape, hue, px, py, pz, w, h, d] of PARTS[i]) if (hue) k.add(shape, hue, px, py - h / 2, pz, w, h, shape === 'drum' ? w : d);
    EXTRAS[mark.kind](k, on);
    const group = k.build(this.wall, this.glow),
      d: Drawn = { mark, y: ground(mark.x, mark.z), group, fine: group.children.filter((o) => o.name === FINE) };
    if (mark.kind === 'mills') {
      const r = (d.rotors = new THREE.InstancedMesh(sails(k), this.wall, MILL.many));
      d.at = Array.from({ length: MILL.many }, (_, n) => { const [mx, mz] = mill(n); return [mx, on(mx, mz) + MILL.hub, mz + 6.6]; });
      r.castShadow = true;
      r.rotation.y = (mark.turn * Math.PI) / 2;
      this.turn(d, 0);
      r.computeBoundingSphere();
      group.add(r);
    }
    this.drawn.push(d);
    this.group.add(group);
    if (!this.left.length) this.kit.dispose();
  }
  /** Each mill at its own pace, as they never agree. */
  private turn({ rotors, at }: Drawn, t: number): void {
    for (let i = 0; i < at!.length; i++) {
      this.o.position.set(at![i][0], at![i][1], at![i][2]);
      this.o.rotation.z = -t * (0.55 + 0.13 * ((i * 5) % 4)) - i;
      this.o.updateMatrix();
      rotors!.setMatrixAt(i, this.o.matrix);
    }
    rotors!.instanceMatrix.needsUpdate = true;
  }
  dispose(): void {
    for (const d of this.drawn) d.group.traverse((o) => o instanceof THREE.Mesh && (o.geometry.dispose(), o instanceof THREE.InstancedMesh && o.dispose()));
    if (this.left.length) this.kit.dispose();
    this.wall.dispose();
    this.lanterns.dispose();
    this.group.removeFromParent();
  }
}
