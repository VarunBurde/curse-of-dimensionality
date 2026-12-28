import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SPAN, beside, wrap } from '../core/world/Globe';
import { ALOFT, FLOCKS, HERDS, NATURE, Roaming, THERMAL, flight, kite, startles, type Flock, type Herd, type HerdKind, type Rider } from '../core/world/Herds';
import { SEA, ground } from '../core/world/Land';
import { OUTLANDS, PLAINS, outAt } from '../core/world/Outland';
import { LAMP_TALL, lampsOf, type Lamp } from '../core/world/Roadside';
import type { Weather } from '../core/world/Weather';
import type { Batch } from '../roads/Archipelago';
import { roadGlow } from './OutlandArt';

type Spot = { x: number; y: number; z: number };

/** How far off a herd is drawn and moves, where it changes to its simpler self, and how far out birds are seen. */
const SEEN = 340,
  LIVE = 640,
  CLOSE = 75,
  BIRDS = 420,
  HIGH = 520;
/** Room for this many of one kind at once: near and far. */
const NEAR = 40,
  FAR = 90;

// ── bodies ──────────────────────────────────────────────────────────────
/**
 * Every beast and bird is one small mesh that bends in its shader. Each corner knows its joint:
 * `limb`: the joint's x and y, when in the round this leg swings, and what it is (0 trunk, 1 foreleg, 2 hind leg, 3 neck, 4 wing);
 * `knee`: the second joint's x and y, 1 for what lies past it, and the leg's turn in a gallop.
 * `gait`, one for each animal: where it is in its round, how far from a walk to a run (or how far the wings are folded), the neck's
 * bend (or how high the wings beat), and how wide the legs swing.
 */
type Joint = { at: [number, number, number, number]; knee?: [number, number, number, number] };
const STILL: Joint = { at: [0, 0, 0, 0] };
class Mould {
  private parts: THREE.BufferGeometry[] = [];
  private c = new THREE.Color();
  add(g: THREE.BufferGeometry, hue: number, on: Joint = STILL, under = hue): void {
    const flat = g,
      n = flat.attributes.position.count,
      col = new Float32Array(n * 3),
      limb = new Float32Array(n * 4),
      knee = new Float32Array(n * 4),
      nor = flat.attributes.normal;
    for (let i = 0; i < n; i++) {
      // (paler, or darker, below)
      this.c.setHex(under !== hue && nor.getY(i) < -0.35 ? under : hue).toArray(col, i * 3);
      limb.set(on.at, i * 4);
      if (on.knee) knee.set(on.knee, i * 4);
    }
    flat.deleteAttribute('uv');
    flat.setAttribute('color', new THREE.BufferAttribute(col, 3));
    flat.setAttribute('limb', new THREE.BufferAttribute(limb, 4));
    flat.setAttribute('knee', new THREE.BufferAttribute(knee, 4));
    this.parts.push(flat);
  }
  /** An egg, stretched along x, y and z. */
  egg(hue: number, x: number, y: number, z: number, a: number, b: number, c: number, on?: Joint, under?: number, fine = 1, lean = 0): void {
    this.add(new THREE.SphereGeometry(1, fine > 1 ? 12 : fine ? 9 : 7, fine > 1 ? 8 : fine ? 6 : 4).scale(a, b, c).rotateZ(lean).translate(x, y, z), hue, on, under);
  }
  /** A tapering limb between two points. */
  bone(hue: number, a: [number, number, number], b: [number, number, number], r0: number, r1: number, on?: Joint, sides = 6, flat = 1): void {
    const from = new THREE.Vector3(...a),
      way = new THREE.Vector3(...b).sub(from),
      l = way.length(),
      g = new THREE.CylinderGeometry(r1, r0, l, sides, 1, true).scale(1, 1, flat).translate(0, l / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())).translate(...a);
    this.add(g, hue, on);
  }
  done(): THREE.BufferGeometry {
    const g = mergeGeometries(this.parts.map((p) => (p.index ? p.toNonIndexed() : p)))!;
    for (const p of this.parts) p.dispose();
    this.parts = [];
    return g;
  }
}
interface Form {
  /** Body length between the legs, its half depth, the leg up to the shoulder, neck, how steeply it is held, head. */
  len: number;
  girth: number;
  leg: number;
  neck: number;
  lift: number;
  head: number;
  coat: number;
  under: number;
  legs: number;
  /** How thick the legs are, beside the body. */
  stout?: number;
  coats: number[];
  /** Radians the neck comes down by to graze. */
  down: number;
  size?: number;
}
const FORMS: Record<HerdKind, Form> = {
  blackbuck: { len: 0.72, girth: 0.21, leg: 0.6, neck: 0.42, lift: 1, head: 0.27, coat: 0x6a4a34, under: 0xf2ead8, legs: 0xd8c4a4, coats: [0xffffff, 0xffe8c8, 0x8a7a70, 0xffeed8], down: 1.9, size: 1.15 },
  nilgai: { len: 1.1, girth: 0.35, leg: 0.88, neck: 0.62, lift: 0.85, head: 0.42, coat: 0x7c8088, under: 0x9aa0a4, legs: 0x5a5c62, coats: [0xffffff, 0xe8d8c8, 0xf4dcc0, 0xd8dce4], down: 1.75 },
  camel: { len: 1.25, girth: 0.42, leg: 1.2, neck: 1.1, lift: 0.72, head: 0.46, coat: 0xb8946a, under: 0xd0b48c, legs: 0xa88660, coats: [0xffffff, 0xf0dcc4, 0xffecd0, 0xe0c8a8], down: 1.25, size: 1.1 },
  horse: { len: 1.12, girth: 0.34, leg: 0.88, neck: 0.72, lift: 0.88, head: 0.5, coat: 0x86603f, under: 0x76523a, legs: 0x4a3228, coats: [0xffffff, 0xc8a890, 0xf8dcb8, 0x8a7468, 0xffffff], down: 1.75 },
  elephant: { len: 1.7, girth: 0.95, leg: 1.35, neck: 0.5, lift: 0.25, head: 0.95, coat: 0x7d7772, under: 0x6e6864, legs: 0x75706a, stout: 1.2, coats: [0xffffff, 0xf0e8e0, 0xe4dcd8], down: 0.2, size: 1.05 },
  yak: { len: 1.15, girth: 0.46, leg: 0.62, neck: 0.3, lift: 0.1, head: 0.46, coat: 0x3c2f26, under: 0x2c221c, legs: 0x2c221c, coats: [0xffffff, 0xd8c8b8, 0xfff0e0], down: 0.7, size: 1.1 },
  khur: { len: 0.98, girth: 0.3, leg: 0.72, neck: 0.52, lift: 0.85, head: 0.44, coat: 0xc9a27a, under: 0xf4ecdc, legs: 0xf0e4d0, coats: [0xffffff, 0xfff0e0, 0xf0dcc8], down: 1.75 },
  chital: { len: 0.78, girth: 0.22, leg: 0.58, neck: 0.42, lift: 1, head: 0.28, coat: 0xa8683a, under: 0xf0e2cc, legs: 0xc09468, coats: [0xffffff, 0xffe8d0, 0xe8d0b8], down: 1.9, size: 1.15 },
};
/** Feet on y = 0, facing +x. `fine`: close by; without it, little more than an outline that walks. */
function beastOf(kind: HerdKind, fine: boolean): THREE.BufferGeometry {
  const f = FORMS[kind],
    m = new Mould(),
    y = f.leg + f.girth * 0.7,
    L = f.len / 2,
    G = f.girth,
    n = fine ? 1 : 0,
    big = kind === 'elephant';
  // trunk: chest, belly, haunch
  m.egg(f.coat, 0, y, 0, L * 1.35 + G * 0.35, G * 0.95, G * 0.8, STILL, f.under, fine ? 2 : 0);
  if (fine) {
    m.egg(f.coat, L * 0.78, y + G * 0.03, 0, G * 1.12, G * 1.08, G * 0.84, STILL, f.under);
    m.egg(f.coat, -L * 0.82, y + G * 0.08, 0, G * 1.14, G * 1.04, G * 0.88, STILL, f.under);
  }
  // legs, walking one after another; in a run the fore pair, then the hind
  [[1, 1, 0, 0], [1, -1, Math.PI, 0.45], [-1, 1, Math.PI * 1.5, 2.7], [-1, -1, Math.PI / 2, 3.1]].forEach(([fx, s, walk, bound]) => {
    const hx = fx * L * 0.86,
      hy = y - G * 0.25,
      ky = f.leg * 0.5,
      kx = hx + (fx < 0 ? -0.07 : 0.02) * f.leg,
      z = s * G * 0.48,
      sort = fx > 0 ? 1 : 2,
      thick = G * 0.3 * (f.stout ?? 1),
      upper: Joint = { at: [hx, hy, walk, sort], knee: [kx, ky, 0, bound] },
      lower: Joint = { at: [hx, hy, walk, sort], knee: [kx, ky, 1, bound] };
    if (!fine) return m.bone(f.legs, [hx, hy, z], [hx, 0, z], thick, thick * 0.4, upper, 3);
    m.bone(f.coat, [hx, hy + G * 0.1, z], [kx, ky, z], thick * 1.25, thick * (big ? 0.95 : 0.55), upper);
    m.bone(f.legs, [kx, ky, z], [hx, 0.02, z], thick * (big ? 0.95 : 0.52), thick * (big ? 1 : 0.42), lower);
    if (!big) m.bone(0x1e1814, [hx, 0.09, z], [hx + 0.02, 0, z], thick * 0.42, thick * 0.56, lower);
  });
  // neck and head: a joint at the shoulder; the head keeps level as the neck goes down
  const sx = L * 0.95 + G * 0.35,
    sy = y + G * 0.3,
    px = sx + Math.cos(f.lift) * f.neck,
    py = sy + Math.sin(f.lift) * f.neck,
    H = f.head,
    neck: Joint = { at: [sx - G * 0.25, sy, 0, 3], knee: [px, py, 0, 0] },
    head: Joint = { at: [sx - G * 0.25, sy, 0, 3], knee: [px, py, 1, 0] };
  m.bone(f.coat, [sx - G * 0.45, sy - G * 0.2, 0], [px, py, 0], G * (big ? 0.7 : 0.62), H * (big ? 0.4 : 0.3), neck, fine ? 8 : 4, 0.78);
  if (big) {
    m.egg(f.coat, px + H * 0.15, py + H * 0.05, 0, H * 0.5, H * 0.56, H * 0.46, head, undefined, n);
    // trunk, ears, tusks
    m.bone(f.coat, [px + H * 0.45, py - H * 0.05, 0], [px + H * 0.72, py - H * 0.85, 0], H * 0.2, H * 0.13, head, fine ? 7 : 4);
    m.bone(f.coat, [px + H * 0.72, py - H * 0.85, 0], [px + H * 0.6, py - H * 1.55, 0], H * 0.13, H * 0.07, head, fine ? 7 : 4);
    for (const s of [-1, 1]) {
      m.egg(f.under, px - H * 0.18, py - H * 0.02, s * H * 0.56, H * 0.34, H * 0.5, H * 0.07, head, undefined, n);
      if (fine) m.bone(0xeae0cc, [px + H * 0.42, py - H * 0.35, s * H * 0.2], [px + H * 0.95, py - H * 0.55, s * H * 0.26], H * 0.06, H * 0.02, head);
    }
    m.bone(f.legs, [-L * 1.35 - G * 0.2, y + G * 0.2, 0], [-L * 1.4 - G * 0.32, y - G * 0.9, 0], 0.05, 0.03, STILL, 4);
    return m.done();
  }
  m.egg(f.coat, px + H * 0.1, py - H * 0.04, 0, H * 0.36, H * 0.26, H * 0.22, head, undefined, n);
  m.bone(f.coat, [px + H * 0.2, py - H * 0.04, 0], [px + H * 0.82, py - H * 0.42, 0], H * 0.2, H * 0.13, head, fine ? 7 : 4, 0.85);
  if (!fine) {
    if (kind === 'camel') m.egg(f.coat, -0.05, y + G * 0.95, 0, G * 0.95, G * 0.75, G * 0.55, STILL, undefined, 0);
    return m.done();
  }
  m.egg(kind === 'horse' || kind === 'nilgai' ? 0x2a211c : f.under, px + H * 0.84, py - H * 0.43, 0, H * 0.13, H * 0.12, H * 0.12, head, undefined, 0);
  for (const s of [-1, 1]) {
    m.bone(f.coat, [px - H * 0.06, py + H * 0.16, s * H * 0.14], [px - H * 0.12, py + H * 0.48, s * H * (kind === 'horse' || kind === 'khur' ? 0.17 : 0.36)], H * 0.08, 0.004, head, 4);
    m.egg(0x120e0c, px + H * 0.24, py + H * 0.05, s * H * 0.19, H * 0.05, H * 0.05, H * 0.03, head, undefined, 0);
  }
  const horn = (hue: number, ...to: [number, number, number][]): void => {
    for (const s of [-1, 1]) {
      let a: [number, number, number] = [px + H * 0.06, py + H * 0.18, s * H * 0.09];
      to.forEach((t, i) => {
        const b: [number, number, number] = [px + t[0] * H, py + t[1] * H, s * t[2] * H];
        m.bone(hue, a, b, H * 0.07 * (1 - i / to.length) + 0.004, H * 0.07 * (1 - (i + 1) / to.length) + 0.004, head, 4);
        a = b;
      });
    }
  };
  const tail = (hue: number, long: number, thick: number): void => m.bone(hue, [-L * 1.3 - G * 0.25, y + G * 0.45, 0], [-L * 1.45 - G * 0.45, y + G * 0.45 - long, 0], thick, thick * 0.6, STILL, 5);
  switch (kind) {
    case 'blackbuck':
      // horns in a screw, and white about the eye
      horn(0x2e2620, [-0.12, 0.62, 0.3], [-0.02, 0.95, 0.2], [-0.24, 1.35, 0.44], [-0.16, 1.7, 0.36], [-0.36, 2.1, 0.6]);
      m.egg(0xf2ead8, -L * 1.3 - G * 0.2, y, 0, G * 0.35, G * 0.6, G * 0.5);
      tail(0x5a3f2c, 0.16, 0.03);
      break;
    case 'chital':
      horn(0xc8b08c, [-0.4, 0.7, 0.4], [-0.35, 1.4, 0.75], [0.1, 1.95, 0.6]);
      for (let i = 0; i < 10; i++) m.egg(0xf6ead6, ((i % 5) - 2) * 0.17, y + G * (i < 5 ? 0.52 : 0.2), (i % 2 ? 1 : -1) * G * (i < 5 ? 0.62 : 0.76), 0.032, 0.028, 0.02, STILL, undefined, 0);
      m.egg(0xf6ead6, -L * 1.3 - G * 0.2, y, 0, G * 0.35, G * 0.55, G * 0.5);
      tail(0xa8683a, 0.2, 0.035);
      break;
    case 'nilgai':
      horn(0x1e1a18, [0.02, 0.62, 0.16]);
      // (the blue bull slopes from the shoulder, and has a tuft at the throat)
      m.egg(f.coat, L * 0.62, y + G * 0.5, 0, G * 0.75, G * 0.6, G * 0.5);
      m.bone(0x1e1a18, [sx + f.neck * 0.3, sy + f.neck * 0.12, 0], [sx + f.neck * 0.36, sy - f.neck * 0.2, 0], 0.05, 0.01, neck, 4);
      tail(0x3a3a3e, 0.5, 0.045);
      break;
    case 'camel':
      m.egg(f.coat, -0.05, y + G * 0.92, 0, G * 1.02, G * 0.82, G * 0.55);
      m.egg(0xa87c4c, -0.05, y + G * 1.5, 0, G * 0.4, G * 0.26, G * 0.3, STILL, undefined, 0);
      tail(0xa87c4c, 0.55, 0.05);
      break;
    case 'horse':
    case 'khur': {
      const mane = kind === 'horse' ? 0x2a1e18 : 0x6a4a34;
      for (let i = 0; i < 5; i++) {
        const u = 0.12 + i * 0.2;
        m.egg(mane, sx - G * 0.3 + (px - sx + G * 0.1) * u, sy + G * 0.35 + (py - sy) * u + 0.02, 0, 0.12, 0.13, 0.045, neck, undefined, 0);
      }
      m.bone(mane, [-L * 1.3 - G * 0.25, y + G * 0.5, 0], [-L * 1.5 - G * 0.7, y - G * 0.4, 0], 0.045, 0.1, STILL, 5);
      m.bone(mane, [-L * 1.5 - G * 0.7, y - G * 0.4, 0], [-L * 1.45 - G * 0.75, y - G * (kind === 'horse' ? 1.7 : 1), 0], 0.1, 0.02, STILL, 5);
      // (the wild ass has a dark line all along its back)
      if (kind === 'khur') m.egg(mane, 0, y + G * 0.88, 0, L * 1.5, 0.05, 0.05, STILL, undefined, 0);
      break;
    }
    case 'yak':
      horn(0xd8ccb4, [0, 0.35, 0.62], [0.16, 0.85, 0.72]);
      m.egg(f.coat, L * 0.65, y + G * 0.5, 0, G * 0.85, G * 0.62, G * 0.6);
      // hair down to the knees
      m.add(new THREE.CylinderGeometry(G * 0.95, G * 1.06, f.leg * 0.8, 12, 1, true).scale(1.75, 1, 0.82).translate(0, y - G * 0.3 - f.leg * 0.3, 0), f.under);
      m.egg(0x4a3a2e, -L * 1.5 - G * 0.4, y - G * 0.35, 0, 0.12, 0.36, 0.12);
      break;
  }
  return m.done();
}

const PLUME: Record<'crane' | 'parakeet' | 'kite', { len: number; span: number; deep: number; body: number; wing: number; tip: number; legs: number; neck: number; tail: number }> = {
  crane: { len: 0.42, span: 1.15, deep: 0.42, body: 0xd4d8dc, wing: 0xdfe3e6, tip: 0x2c3036, legs: 0.62, neck: 0.62, tail: 0.24 },
  parakeet: { len: 0.17, span: 0.36, deep: 0.16, body: 0x5fb83a, wing: 0x4aa33a, tip: 0x2f7f5a, legs: 0, neck: 0.05, tail: 0.38 },
  kite: { len: 0.32, span: 0.92, deep: 0.36, body: 0x6b4c34, wing: 0x7a5a3e, tip: 0x2e2420, legs: 0, neck: 0.08, tail: 0.4 },
};
/** A bird with its wings spread, facing +x, at its own middle (its feet are `legs` below). */
function birdOf(kind: keyof typeof PLUME): THREE.BufferGeometry {
  const p = PLUME[kind],
    m = new Mould(),
    crane = kind === 'crane',
    L = p.len;
  m.egg(p.body, 0, 0, 0, L, L * 0.42, L * 0.38);
  if (crane) {
    // a long neck, black below the red crown, and long legs that trail in the air
    const neck: Joint = { at: [L * 0.8, 0.06, 0, 5] };
    m.bone(p.body, [L * 0.7, 0.04, 0], [L * 0.95, p.neck * 0.55, 0], 0.075, 0.045, neck, 6);
    m.bone(0x3a3c42, [L * 0.95, p.neck * 0.55, 0], [L * 1.0, p.neck, 0], 0.046, 0.04, neck, 6);
    m.egg(0xc03a2c, L * 1.08, p.neck + 0.03, 0, 0.085, 0.06, 0.052, neck, undefined, 0);
    m.bone(0x8a8468, [L * 1.2, p.neck + 0.02, 0], [L * 1.2 + 0.2, p.neck - 0.01, 0], 0.024, 0.004, neck, 4);
    for (const s of [-1, 1]) m.bone(0xb0705c, [-0.06, -0.1, s * 0.07], [-0.06, -p.legs, s * 0.07], 0.02, 0.014, { at: [-0.06, -0.1, 0, 6] }, 4);
  } else {
    m.egg(p.body, L * 0.95, L * 0.18, 0, L * 0.42, L * 0.36, L * 0.34, STILL, undefined, 0);
    m.bone(kind === 'parakeet' ? 0xd0402e : 0x2a2420, [L * 1.25, L * 0.18, 0], [L * 1.62, L * 0.02, 0], L * 0.14, 0.004, STILL, 4);
  }
  const sheet = (hue: number, on: Joint, ...v: number[]): void => {
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    m.add(g, hue, on);
  };
  const T = L * 0.7;
  if (kind === 'kite') sheet(p.wing, STILL, -T, 0, 0, -T - p.tail, 0, -0.17, -T - p.tail * 0.75, 0, 0, -T, 0, 0, -T - p.tail * 0.75, 0, 0, -T - p.tail, 0, 0.17);
  else sheet(kind === 'parakeet' ? 0x3f9f6a : p.tip, STILL, -T, 0, -0.05, -T, 0, 0.05, -T - p.tail, 0, 0);
  for (const s of [-1, 1]) {
    const w: Joint = { at: [0, 0.03, 0, 4] },
      d = p.deep,
      S = p.span,
      x0 = d * 0.52,
      // (the outer half has fingers of its own colour)
      a = [x0, 0.03, 0.03 * s],
      b = [x0 - d, 0.03, 0.03 * s],
      c = [x0 + d * 0.08, 0.03, S * 0.52 * s],
      e = [x0 - d * 0.92, 0.03, S * 0.5 * s],
      f = [x0 - d * 0.28, 0.03, S * s],
      g = [x0 - d * 0.8, 0.03, S * 0.86 * s];
    sheet(p.wing, w, ...a, ...b, ...c, ...b, ...e, ...c);
    sheet(p.tip, w, ...c, ...e, ...f, ...e, ...g, ...f);
  }
  return m.done();
}

const BEND = /* glsl */ `
attribute vec4 limb, knee, gait;
vec2 swung(vec2 p,float a){ float c=cos(a),s=sin(a); return vec2(p.x*c-p.y*s,p.x*s+p.y*c); }
// \`at\` 1 for a point, 0 for a direction
vec3 bent(vec3 p,float at){
  float sort=limb.w;
  if(sort>.5&&sort<2.5){
    float t=gait.x+mix(limb.z,knee.w,gait.y), fore=sort<1.5?1.:-1.;
    float fold=knee.z*gait.w*(.45+gait.y*1.1)*max(0.,cos(t))*-1.;
    p.xy=swung(p.xy-knee.xy*at,fold)+knee.xy*at;
    p.xy=swung(p.xy-limb.xy*at,gait.w*sin(t)+gait.y*.12*fore)+limb.xy*at;
  } else if(sort>2.5&&sort<3.5){
    p.xy=swung(p.xy-knee.xy*at,-gait.z*knee.z*.42)+knee.xy*at;
    p.xy=swung(p.xy-limb.xy*at,gait.z)+limb.xy*at;
  } else if(sort>3.5&&sort<4.5){
    // a wing: up and down about the shoulder, the tip a little behind; folded, it lies back along the body
    float z=abs(p.z), side=p.z<0.?-1.:1.;
    if(at>.5){
      float beat=gait.z*sin(gait.x-z*1.1)+.12*gait.w;
      p.x-=gait.y*z*.72; z*=mix(1.,.16,gait.y);
      p.y+=z*sin(beat)-gait.y*z*.5; p.z=side*z*cos(beat);
    }
  } else if(sort>4.5&&sort<5.5) p.xy=swung(p.xy-limb.xy*at,-1.02*(1.-gait.y)+gait.w*gait.y)+limb.xy*at;
  else if(sort>5.5) p.xy=swung(p.xy-limb.xy*at,-1.45*(1.-gait.y))+limb.xy*at;
  return p;
}`;
const bend = (sh: { vertexShader: string }): void => {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\n' + BEND)
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=bent(objectNormal,0.);')
    .replace('#include <begin_vertex>', 'vec3 transformed=bent(position,1.);');
};

/** All of one kind that are in sight, drawn in one go. */
class Crowd {
  readonly mesh: THREE.InstancedMesh;
  private gait: THREE.InstancedBufferAttribute;
  n = 0;
  constructor(scene: THREE.Scene, g: THREE.BufferGeometry, m: THREE.Material, depth: THREE.Material | null, most: number) {
    this.mesh = new THREE.InstancedMesh(g, m, most);
    this.gait = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('gait', this.gait);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; // (they are never where they were)
    this.mesh.receiveShadow = !!depth;
    if (depth) (this.mesh.castShadow = true), (this.mesh.customDepthMaterial = depth);
    this.mesh.count = 0;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }
  put(o: THREE.Object3D, c: THREE.Color, step: number, run: number, nose: number, wide: number): void {
    if (this.n >= this.gait.count) return;
    o.updateMatrix();
    o.matrix.toArray(this.mesh.instanceMatrix.array, this.n * 16);
    c.toArray(this.mesh.instanceColor!.array, this.n * 3);
    const a = this.gait.array,
      i = this.n++ * 4;
    a[i] = step;
    a[i + 1] = run;
    a[i + 2] = nose;
    a[i + 3] = wide;
  }
  commit(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n)
      for (const a of [this.mesh.instanceMatrix, this.mesh.instanceColor!, this.gait]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, this.n * a.itemSize);
        a.needsUpdate = true;
      }
    this.n = 0;
  }
  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}

// ── what the wind carries ───────────────────────────────────────────────
/** By country, the plains last: colour, how many of all, size in metres, wind along x and z, how fast it falls, how high it reaches. */
type Air = [hue: number, share: number, size: number, vx: number, vz: number, fall: number, high: number];
const AIR: Air[] = [
  [0xdd9a62, 0.8, 0.05, 9, 2.4, 0, 2.4], // sand, low and fast
  [0xf4f8fc, 1, 0.045, 3.2, 1.2, 1.1, 9], // snow off the slopes
  [0xe8e2a0, 0.45, 0.03, 0.5, 0.3, 0.12, 6], // pollen between the pines
  [0xfffdf2, 0.5, 0.05, 3.6, 1.5, 0.05, 5], // thistledown
  [0xff8a4a, 0.4, 0.035, 0.9, 0.5, -0.9, 7], // sparks going up
  [0xe6dcc6, 0.6, 0.04, 7.5, -2, 0, 1.8], // salt dust
  [0xffb6cc, 0.8, 0.06, 1.5, 0.8, 0.5, 6], // petals
  [0xe0a070, 0.55, 0.04, 5, 1.6, 0, 3.4], // red dust
  [0xf6e6a8, 0.7, 0.05, 4.4, 1.4, 0.1, 4], // chaff
  [0xf8f4dc, 0.25, 0.04, 2, 0.8, 0.08, 5],
];
const BOX = 48,
  MOTES = 700;

/**
 * What lives past the sea: herds, birds, what the wind carries, and the lights along the roads at night. Only to be seen.
 *
 * For WorldView: `draw(b, dt, this.realm.clock, me, night, this.me.weather, figures, calm)`. The third number must be the SHARED
 * world clock (`realm.clock`, not the view's own `t`), or friends would not see the same herds in the same place.
 */
export class OutlandLife {
  private skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  private plume = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  private depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  private crowds = new Map<string, Crowd>();
  private roaming: Roaming[] = [];
  private flocks = new Map<Flock, { u: number; way: number }>();
  private near: Flock[] = [];
  private riders: Rider[] = [];
  private before: { x: number; z: number; on: boolean }[] = [];
  private many = 0;
  /** Where the lists of what is close by were last made. */
  private listX = 1e9;
  private listZ = 0;
  private o = new THREE.Object3D();
  private c = new THREE.Color();
  private bird = { x: 0, y: 0, z: 0, face: 0, up: 0 };
  private wheel = { x: 0, y: 0, z: 0, face: 0 };
  private poles: THREE.InstancedMesh;
  private stands: THREE.InstancedMesh;
  private pools: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private lights: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private motes: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private glass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 });
  private lit = { value: 0 };
  private lampX = 1e9;
  private lampZ = 0;
  private air = 0;
  private drift = new THREE.Vector3();

  constructor(private scene: THREE.Scene) {
    for (const m of [this.skin, this.plume, this.depth]) {
      m.onBeforeCompile = bend;
      m.customProgramCacheKey = () => 'outland-beast';
    }
    this.o.rotation.order = 'YXZ';
    // lamps: a pole with an arm over the road and a lantern on it; a low stone lamp; and the light of both
    const lit = this.lit;
    this.glass.onBeforeCompile = (sh) => {
      sh.uniforms.uLit = lit;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float pane; varying float vPane;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPane=pane;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vPane; uniform float uLit;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vPane*uLit*vec3(3.4,1.75,.62);');
    };
    this.glass.customProgramCacheKey = () => 'outland-lamp';
    this.poles = this.fixed(poleOf(), this.glass, 96);
    this.stands = this.fixed(standOf(), this.glass, 120);
    this.poles.castShadow = this.stands.castShadow = true;
    this.pools = this.fixed(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), poolSkin(lit), 90) as typeof this.pools;
    this.pools.renderOrder = 3;
    this.lights = new THREE.Points(new THREE.BufferGeometry(), lightSkin(lit));
    const most = lampsOf().length;
    this.lights.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(most * 3), 3));
    this.lights.geometry.setAttribute('wide', new THREE.BufferAttribute(new Float32Array(most), 1));
    this.motes = new THREE.Points(new THREE.BufferGeometry(), moteSkin(scene));
    const seed = new Float32Array(MOTES * 3);
    for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    this.motes.geometry.setAttribute('position', new THREE.BufferAttribute(seed, 3));
    for (const p of [this.lights, this.motes]) {
      p.frustumCulled = false;
      p.visible = false;
      p.renderOrder = 4;
      // (points are measured in what is really drawn, whatever size that is just now)
      p.onBeforeRender = (r) => void (p.material.uniforms.uTall.value = r.getRenderTarget()?.height ?? r.domElement.height);
      scene.add(p);
    }
  }
  private fixed(g: THREE.BufferGeometry, m: THREE.Material, most: number): THREE.InstancedMesh {
    const mesh = new THREE.InstancedMesh(g, m, most);
    mesh.count = 0;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }
  private crowd(kind: HerdKind | keyof typeof PLUME, near: boolean): Crowd {
    const key = kind + +near;
    let c = this.crowds.get(key);
    if (!c) this.crowds.set(key, (c = kind in PLUME ? new Crowd(this.scene, birdOf(kind as keyof typeof PLUME), this.plume, null, 160) : new Crowd(this.scene, beastOf(kind as HerdKind, near), this.skin, near ? this.depth : null, near ? NEAR : FAR)));
    return c;
  }

  /** `riders`: everybody who is about (me too), so that herds part for friends as well. */
  draw(_b: Batch, dt: number, clock: number, me: Spot, night: number, weather: Weather, riders?: readonly ({ x: number; z: number } | null)[], calm = false): void {
    const out = me.x * me.x + me.z * me.z > 500 * 500,
      dark = Math.min(1, Math.max(night, 0.62 * weather.cloud));
    this.lit.value = roadGlow.value = THREE.MathUtils.smoothstep(dark, 0.12, 0.75);
    this.ride(dt, me, riders);
    this.lamps(me, out);
    this.blow(dt, clock, me, night, weather, out, calm);
    if (out) {
      if (Math.hypot(wrap(me.x - this.listX), wrap(me.z - this.listZ)) > 40) this.list(me, clock);
      this.herds(dt, clock, me);
      this.birds(dt, clock, me, night, weather);
    } else if (this.roaming.length) (this.roaming.length = 0), (this.listX = 1e9);
    for (const c of this.crowds.values()) c.commit();
  }

  /** How everybody moves, from where they were. */
  private ride(dt: number, me: Spot, all: readonly ({ x: number; z: number } | null)[] = [me]): void {
    this.many = 0;
    for (let i = 0; i < all.length; i++) {
      const f = all[i],
        was = (this.before[i] ??= { x: 0, z: 0, on: false });
      if (!f) {
        was.on = false;
        continue;
      }
      const r = (this.riders[this.many++] ??= { x: 0, z: 0, vx: 0, vz: 0 }),
        dx = wrap(f.x - was.x),
        dz = wrap(f.z - was.z),
        // (a leap across the land is no ride)
        real = was.on && dt > 0 && Math.hypot(dx, dz) < 60,
        k = Math.min(1, dt * 12);
      r.x = f.x;
      r.z = f.z;
      r.vx = real ? r.vx + (dx / dt - r.vx) * k : 0;
      r.vz = real ? r.vz + (dz / dt - r.vz) * k : 0;
      was.x = f.x;
      was.z = f.z;
      was.on = true;
    }
  }

  private list(me: Spot, clock: number): void {
    this.listX = me.x;
    this.listZ = me.z;
    const far = (h: { x: number; z: number }): number => Math.hypot(wrap(h.x - me.x), wrap(h.z - me.z));
    for (let i = this.roaming.length - 1; i >= 0; i--) if (far(this.roaming[i].herd) > LIVE + 60) this.roaming.splice(i, 1);
    for (const h of HERDS) if (far(h) < LIVE && !this.roaming.some((r) => r.herd === h)) this.roaming.push(new Roaming(h, clock));
    this.near.length = 0;
    for (const f of FLOCKS) if (far(f) < BIRDS + 80) this.near.push(f);
    for (const f of this.flocks.keys()) if (far(f) > BIRDS + 200) this.flocks.delete(f);
  }

  private herds(dt: number, clock: number, me: Spot): void {
    const { o, c } = this,
      step = Math.min(0.05, dt);
    for (const r of this.roaming) {
      const h: Herd = r.herd,
        hx = beside(h.x, me.x),
        hz = beside(h.z, me.z);
      if (Math.hypot(hx - me.x, hz - me.z) > LIVE) continue;
      r.step(step, clock, this.riders, this.many);
      const f = FORMS[h.kind],
        N = NATURE[h.kind],
        // (one round of the legs covers this much ground)
        stride = f.leg * 2.1;
      for (let i = 0; i < h.n; i++) {
        const x = hx + r.x[i],
          z = hz + r.z[i],
          far = Math.hypot(x - me.x, z - me.z);
        if (far > SEEN) continue;
        const near = far < CLOSE,
          y = ground(x, z),
          fx = Math.sin(r.face[i]),
          fz = Math.cos(r.face[i]),
          v = r.speed[i],
          run = Math.max(0, Math.min(1, (v - N.walk * 2) / (N.run * 0.5))),
          at = (r.gone[i] / (stride * (1 + 1.5 * run))) * 6.283 + i * 1.3,
          young = h.n > 5 && i % 5 === 4,
          size = (f.size ?? 1) * (young ? 0.62 : 0.92 + 0.16 * (((i * 7 + h.seed) % 10) / 10)) * Math.min(1, (SEEN - far) / 30),
          // head down to graze, up to look, stretched out to run
          nose = r.eats[i] ? -f.down + 0.06 * Math.sin(clock * 2.2 + i) : v > 0.1 ? -0.12 - 0.34 * run + 0.07 * Math.sin(at * 2) : 0.1 * Math.sin(clock * 0.6 + i * 2);
        o.position.set(x, y + (run ? run * 0.13 * f.leg * (0.5 + 0.5 * Math.sin(at - 1)) : 0) - 0.02, z);
        o.scale.setScalar(size);
        const lean = near || run ? Math.atan2(ground(x + fx * 0.8, z + fz * 0.8) - y, 0.8) : 0;
        o.rotation.set(0, r.face[i] - Math.PI / 2, lean + run * 0.09 * Math.sin(at + 0.6));
        this.settled(r, i, nose);
        this.crowd(h.kind, near).put(o, c.setHex(f.coats[(i * 3 + h.seed) % f.coats.length]), at, run, this.neck, Math.min(1, v / 0.6) * (0.34 + 0.34 * run));
      }
    }
  }
  /** Necks go up and down in their own time. */
  private necks = new WeakMap<Roaming, Float32Array>();
  private neck = 0;
  private settled(r: Roaming, i: number, to: number): void {
    let n = this.necks.get(r);
    if (!n) this.necks.set(r, (n = new Float32Array(r.herd.n).fill(to)));
    this.neck = n[i] += (to - n[i]) * (to > n[i] ? 0.11 : 0.045);
  }

  private birds(dt: number, clock: number, me: Spot, night: number, weather: Weather): void {
    const { o, c, bird: at } = this;
    c.setRGB(1, 1, 1);
    for (const f of this.near) {
      let up = this.flocks.get(f);
      const who = !up || up.u > ALOFT[f.kind as 'crane'] ? startles(f, this.riders, this.many) : null;
      if (who) {
        // away from whoever it is, and forward with them: so that they are seen to go
        const v = Math.hypot(who.vx, who.vz),
          ax = wrap(f.x - who.x) / 40 + (v > 1 ? (who.vx / v) * 0.9 : 0),
          az = wrap(f.z - who.z) / 40 + (v > 1 ? (who.vz / v) * 0.9 : 0);
        this.flocks.set(f, (up = { u: 0, way: Math.atan2(ax, az) }));
      }
      if (up) up.u += dt;
      const fx = beside(f.x, me.x),
        fz = beside(f.z, me.z),
        off = Math.hypot(fx - me.x, fz - me.z),
        u = up && up.u <= ALOFT[f.kind as 'crane'] ? up.u : 0;
      // (parakeets in a tree are only to be heard; at night they stay in it)
      if (off > BIRDS || (f.kind === 'parakeet' && (!u || night > 0.8))) continue;
      const p = PLUME[f.kind],
        base = Math.max(SEA, ground(f.x, f.z)),
        crowd = this.crowd(f.kind, true),
        big = f.kind === 'crane' ? 1.35 : 1.5;
      for (let i = 0; i < f.n; i++) {
        flight(f, i, u, up?.way ?? 0, at);
        if (f.kind === 'parakeet' && !at.up) continue;
        const sits = 1 - at.up,
          x = fx + at.x,
          z = fz + at.z;
        o.position.set(x, (sits > 0.99 ? Math.max(SEA - 0.3, ground(x, z)) : base) + at.y + p.legs * big * 0.97, z);
        o.rotation.set(at.up * 0.3 * Math.sin(u * 0.9 + i), at.face - Math.PI / 2, 0);
        o.scale.setScalar(big * Math.min(1, (BIRDS - off) / 30));
        const quick = f.kind === 'crane' ? 6.5 : 15,
          glide = Math.min(1, Math.max(0.12, 0.65 + 1.3 * Math.sin(u * 0.8 + i * 0.4)));
        crowd.put(o, c, u * quick + i * 1.7, sits, at.up * (f.kind === 'crane' ? 0.62 : 0.85) * (u < 2.5 ? 1 : glide), sits > 0.99 && Math.sin(clock * 0.4 + i * 2.3) > 0.2 ? -1.9 : 0);
      }
    }
    if (night > 0.5 || weather.rain > 0.4) return;
    const n = SPAN / THERMAL,
      cx = Math.floor((wrap(me.x) + SPAN / 2) / THERMAL),
      cz = Math.floor((wrap(me.z) + SPAN / 2) / THERMAL),
      k = this.wheel;
    for (let dz = -1; dz <= 1; dz++)
      for (let dx = -1; dx <= 1; dx++) {
        const cell = ((cz + dz + n) % n) * n + ((cx + dx + n) % n);
        for (let i = 0; i < 3; i++) {
          if (!kite(cell, i, clock, k)) continue;
          const x = beside(k.x, me.x),
            z = beside(k.z, me.z),
            far = Math.hypot(x - me.x, z - me.z);
          if (far > HIGH || x * x + z * z < 760 * 760) continue;
          o.position.set(x, Math.max(SEA, ground(x, z)) * 0.3 + 6 + k.y, z);
          o.rotation.set(0.34 * (((cell + i) % 2) * 2 - 1) * 0.5, k.face - Math.PI / 2, 0);
          o.scale.setScalar(2.1 * Math.min(1, (HIGH - far) / 60));
          // (they hardly ever beat their wings)
          this.crowd('kite', true).put(o, c, clock * 7 + i, 0, 0.42 * Math.max(0, Math.sin(clock * 0.31 + cell + i * 2) - 0.86) * 5, 1);
        }
      }
  }

  // ── lights ────────────────────────────────────────────────────────────
  private lamps(me: Spot, out: boolean): void {
    const on = out || me.x * me.x + me.z * me.z > 400 * 400,
      { poles, stands, pools, lights, lit } = this;
    poles.visible = stands.visible = on;
    pools.visible = lights.visible = on && lit.value > 0.01;
    if (!on || Math.hypot(me.x - this.lampX, me.z - this.lampZ) < 16) return;
    this.lampX = me.x;
    this.lampZ = me.z;
    let a = 0,
      b = 0,
      p = 0,
      l = 0;
    const { o } = this,
      at = lights.geometry.attributes.position as THREE.BufferAttribute,
      wide = lights.geometry.attributes.wide as THREE.BufferAttribute;
    for (const lamp of lampsOf()) {
      const x = beside(lamp.x, me.x),
        z = beside(lamp.z, me.z),
        far = Math.hypot(x - me.x, z - me.z),
        road = lamp.sort === 'road';
      if (far > (lamp.sort === 'beacon' ? 1500 : road ? 1000 : 520)) continue;
      const reach = road ? 1.5 : 0,
        lx = x + Math.sin(lamp.face) * reach,
        lz = z + Math.cos(lamp.face) * reach,
        ly = lamp.y + (road ? LAMP_TALL - 0.55 : lamp.sort === 'ring' ? 1.28 : 0);
      at.setXYZ(l, lx, ly, lz);
      wide.setX(l++, road ? 1.5 : lamp.sort === 'ring' ? 1 : 3.4);
      if (lamp.sort === 'beacon') continue;
      if (far < 380) {
        const mesh = road ? poles : stands,
          i = road ? a : b;
        if (i < mesh.instanceMatrix.count) {
          o.position.set(x, lamp.y - 0.1, z);
          o.rotation.set(0, lamp.face - Math.PI / 2, 0);
          o.scale.setScalar(1);
          o.updateMatrix();
          mesh.setMatrixAt(i, o.matrix);
          road ? a++ : b++;
        }
      }
      if (far < 330 && p < pools.instanceMatrix.count) {
        // (light lies on the ground as the ground lies)
        const r = road ? 15 : 6.5,
          cx = x + Math.sin(lamp.face) * (road ? 5.5 : 0.8),
          cz = z + Math.cos(lamp.face) * (road ? 5.5 : 0.8),
          e = r * 0.6;
        o.position.set(cx, ground(cx, cz) + 0.12, cz);
        this.tilt(o, (ground(cx + e, cz) - ground(cx - e, cz)) / (2 * e), (ground(cx, cz + e) - ground(cx, cz - e)) / (2 * e));
        o.scale.set(r * 2, 1, r * 2);
        o.updateMatrix();
        pools.setMatrixAt(p++, o.matrix);
      }
    }
    poles.count = a;
    stands.count = b;
    pools.count = p;
    poles.instanceMatrix.needsUpdate = stands.instanceMatrix.needsUpdate = pools.instanceMatrix.needsUpdate = true;
    lights.geometry.setDrawRange(0, l);
    at.needsUpdate = wide.needsUpdate = true;
  }
  private up = new THREE.Vector3();
  private tilt(o: THREE.Object3D, gx: number, gz: number): void {
    o.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, this.up.set(-gx, 1, -gz).normalize());
  }

  // ── wind ──────────────────────────────────────────────────────────────
  private blow(dt: number, _clock: number, me: Spot, night: number, weather: Weather, out: boolean, calm: boolean): void {
    const m = this.motes,
      u = m.material.uniforms,
      { land, much } = outAt(me.x, me.z),
      inside = land && much > 0.35,
      a = AIR[inside ? OUTLANDS.indexOf(land) : OUTLANDS.length],
      // (rain washes it all down; snow and dust have their own storm)
      want = !out || me.x * me.x + me.z * me.z < 900 * 900 ? 0 : (inside ? Math.min(1, (much - 0.35) * 2.2) : Math.max(0, 1 - much * 2.6)) * (1 - Math.min(1, weather.rain * 1.6)) * (calm ? 0.5 : 1);
    this.air += (want - this.air) * Math.min(1, dt * 1.6);
    m.visible = this.air > 0.01;
    if (!m.visible) return;
    const gust = 0.7 + 0.9 * weather.wind;
    // (each country's own wind, added up, so that nothing jumps when it turns; and always within one box)
    this.drift.set(mod(this.drift.x + a[3] * gust * dt, BOX), mod(this.drift.y - a[5] * dt, 12), mod(this.drift.z + a[4] * gust * dt, BOX));
    (u.uDrift.value as THREE.Vector3).copy(this.drift);
    (u.uMe.value as THREE.Vector3).set(me.x, me.y, me.z);
    (u.uHue.value as THREE.Color).lerp(this.c.setHex(a[0]), Math.min(1, dt * 2));
    u.uSize.value += (a[2] - u.uSize.value) * Math.min(1, dt * 2);
    u.uHigh.value += (a[6] - u.uHigh.value) * Math.min(1, dt * 2);
    u.uMuch.value = this.air * a[1];
    u.uDark.value = a === AIR[4] ? 0 : 0.8 * night;
    u.uClock.value = mod(u.uClock.value + dt, 600);
  }

  /** I have gone over the seam: what is remembered comes along. */
  shift(dx: number, dz: number): void {
    // (herds and birds are kept by their own places; the lamps are set out anew for the next picture, and the wind's box goes evenly
    // into the way round)
    this.lampX = 1e9;
    this.listX += dx;
    this.listZ += dz;
  }
  dispose(): void {
    for (const c of this.crowds.values()) c.dispose();
    for (const m of [this.poles, this.stands, this.pools]) m.removeFromParent(), m.geometry.dispose(), m.dispose();
    for (const m of [this.lights, this.motes]) m.removeFromParent(), m.geometry.dispose(), m.material.dispose();
    for (const m of [this.skin, this.plume, this.depth, this.glass, this.pools.material]) m.dispose();
    roadGlow.value = 0;
  }
}
const mod = (v: number, n: number): number => v - n * Math.floor(v / n);

/** A lamp's own parts, `pane` 1 where it shines. */
function lampParts(parts: [THREE.BufferGeometry, number, number?][]): THREE.BufferGeometry {
  const c = new THREE.Color();
  return mergeGeometries(
    parts.map(([g, hue, pane = 0]) => {
      const f = g.index ? g.toNonIndexed() : g,
        n = f.attributes.position.count;
      f.deleteAttribute('uv');
      c.setHex(hue);
      f.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
      f.setAttribute('pane', new THREE.BufferAttribute(new Float32Array(n).fill(pane), 1));
      return f;
    })
  )!;
}
/** A pole of dark wood on a stone foot, its arm out over the road (+x) and a brass lantern hung from it. */
function poleOf(): THREE.BufferGeometry {
  const T = LAMP_TALL,
    wood = 0x4a372a,
    brass = 0x9a6a30;
  return lampParts([
    [new THREE.CylinderGeometry(0.26, 0.36, 0.7, 6).translate(0, 0.35, 0), 0xa89f8c],
    [new THREE.CylinderGeometry(0.07, 0.12, T, 6).translate(0, T / 2 + 0.3, 0), wood],
    [new THREE.BoxGeometry(1.9, 0.09, 0.09).translate(0.72, T + 0.12, 0), wood],
    [new THREE.BoxGeometry(1.05, 0.07, 0.07).rotateZ(0.75).translate(0.36, T - 0.22, 0), wood],
    [new THREE.ConeGeometry(0.34, 0.3, 6).translate(1.5, T - 0.08, 0), brass],
    [new THREE.CylinderGeometry(0.23, 0.17, 0.46, 6).translate(1.5, T - 0.46, 0), 0xffd9a0, 1],
    [new THREE.CylinderGeometry(0.2, 0.12, 0.12, 6).translate(1.5, T - 0.75, 0), brass],
  ]);
}
/** A low stone lamp, as they stand in rows about a temple. */
function standOf(): THREE.BufferGeometry {
  return lampParts([
    [new THREE.CylinderGeometry(0.24, 0.32, 0.22, 6).translate(0, 0.1, 0), 0xa89f8c],
    [new THREE.CylinderGeometry(0.1, 0.15, 0.8, 6).translate(0, 0.6, 0), 0xa89f8c],
    [new THREE.CylinderGeometry(0.32, 0.12, 0.2, 8).translate(0, 1.08, 0), 0xb58a4a],
    [new THREE.OctahedronGeometry(0.13).scale(1, 1.7, 1).translate(0, 1.33, 0), 0xffd9a0, 1],
  ]);
}
/** Lamplight on the ground: whatever lies there is seen better, and warmer. */
const poolSkin = (lit: { value: number }): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -12,
    blending: THREE.CustomBlending,
    blendSrc: THREE.DstColorFactor,
    blendDst: THREE.OneFactor,
    uniforms: { uLit: lit },
    vertexShader: 'varying vec2 vAt; varying float vFar; void main(){ vAt=uv*2.-1.; vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.); vFar=length(p.xyz); gl_Position=projectionMatrix*p; }',
    fragmentShader: 'uniform float uLit; varying vec2 vAt; varying float vFar; void main(){ float d=dot(vAt,vAt); float k=max(0.,1.-d); gl_FragColor=vec4(vec3(2.5,1.5,.62)*k*k*uLit*(1.-smoothstep(200.,320.,vFar)),1.); }',
  });
/**
 * The lights themselves, as they are seen from far off. The globe falls away so soon that lamps would sink behind it a few hundred
 * metres out; these are held up on its rim instead, so that the road ahead is written along the horizon.
 */
const lightSkin = (lit: { value: number }): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uLit: lit, uTall: { value: 700 } },
    vertexShader: /* glsl */ `
      attribute float wide; uniform float uTall; varying float vK;
      void main(){
        vec4 p=viewMatrix*vec4(position,1.); float far=length(p.xyz);
        // what the bend of the world will take away, and how much of that is given back
        float flat2=dot(position.xz-cameraPosition.xz,position.xz-cameraPosition.xz), d=sqrt(flat2)+.001;
        float high=max(1.,cameraPosition.y-(position.y-5.)), rim=2.*sqrt(high/5200.);
        float falls=flat2/5200., seen=(cameraPosition.y-position.y+falls)/d;
        p.xyz+=viewMatrix[1].xyz*max(0.,seen-rim+.003)*d;
        float s=wide*uTall*projectionMatrix[1][1]*.5/max(1.,-p.z);
        gl_PointSize=clamp(s,wide*3.4,90.);
        vK=(1.-smoothstep(620.,wide>3.?1450.:980.,far))*smoothstep(3.,26.,far);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: 'uniform float uLit; varying float vK; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=dot(q,q); if(d>1.) discard; float k=1.-d; gl_FragColor=vec4((vec3(1.,.56,.2)*k*k*.6+vec3(1.,.86,.6)*pow(k,14.)*1.6)*uLit*vK,1.); }',
  });
/** Motes in a box that comes along: each stands in the world, and wraps round as one goes. */
const moteSkin = (scene: THREE.Scene): THREE.ShaderMaterial =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uDrift: { value: new THREE.Vector3() }, uMe: { value: new THREE.Vector3() }, uHue: { value: new THREE.Color(PLAINS.earth) }, uFog: { value: scene.fog?.color ?? new THREE.Color(1, 1, 1) }, uSize: { value: 0.05 }, uHigh: { value: 4 }, uMuch: { value: 0 }, uDark: { value: 0 }, uClock: { value: 0 }, uTall: { value: 700 } },
    vertexShader: /* glsl */ `
      uniform vec3 uDrift,uMe; uniform float uSize,uHigh,uMuch,uClock,uTall; varying float vK;
      void main(){
        vec3 box=vec3(${BOX}.,12.,${BOX}.), at=position*box+uDrift;
        at.xz+=.7*vec2(sin(uClock*.9+position.y*40.),cos(uClock*.7+position.x*40.));
        vec3 rel=mod(at-vec3(uMe.x,0.,uMe.z)+box*.5,box)-box*.5;
        float up=mod(at.y,12.)/12.*uHigh;
        vec4 p=viewMatrix*vec4(uMe.x+rel.x,uMe.y+.05+up,uMe.z+rel.z,1.);
        float far=length(rel.xz), some=step(fract(position.x*91.7+position.z*37.3),uMuch);
        vK=some*(1.-smoothstep(14.,23.,far))*smoothstep(2.,5.,-p.z)*smoothstep(0.,.12,up/uHigh)*(1.-smoothstep(.75,1.,up/uHigh))*.6;
        gl_PointSize=vK>0.?clamp(uSize*(.6+.9*fract(position.y*53.))*uTall*projectionMatrix[1][1]/max(.5,-p.z),1.,3.6):0.;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: 'uniform vec3 uHue,uFog; uniform float uDark; varying float vK; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=dot(q,q); if(d>1.||vK<=0.) discard; gl_FragColor=vec4(mix(uHue,uFog*.7,uDark),vK*(1.-d*d)*(1.-.6*uDark)); }',
  });
