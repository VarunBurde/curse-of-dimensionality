import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ARMS } from '../core/world/Arms';

/** Where the open world's arms are made. Each is modelled along +Z with its grip at the origin, a shaft thin enough for a fist, its edge toward −Y. */

/** The colours of a dimension's weapons: its metal and its light. */
const HUES: [metal: number, light: number][] = [
  [0xe6dcc4, 0xffd98a], [0x9cc0ae, 0x6affb0], [0xe6e0d2, 0xff7ab8], [0xc8b4a0, 0xffa050], [0xa4aecb, 0x8a9cff], [0xb8a6cc, 0xc07aff],
  [0xa8bc98, 0xa8ff6a], [0x9cb8cc, 0x5ad0ff], [0xd8f0ff, 0xc8f4ff], [0xaaa4bc, 0xff9a6a], [0xdcc0c8, 0xff9ac8], [0xe8d4a4, 0xfff0b0],
];
export const lightOf = (dim: number): number => HUES[dim]?.[1] ?? 0xffd98a;

const TAU = Math.PI * 2;
type V3 = [number, number, number];
/** A small tile of numbers 0–1, drawn once and shared by every weapon. */
function tile(n: number, f: (x: number, y: number) => number): THREE.DataTexture {
  const px = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) px.fill(Math.round(255 * f(x / n, y / n)), (y * n + x) * 4, (y * n + x) * 4 + 3), (px[(y * n + x) * 4 + 3] = 255);
  const t = new THREE.DataTexture(px, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
const folds = (x: number, y: number): number => Math.sin(TAU * (6 * x + 0.55 * Math.sin(TAU * (y + x)) + 0.3 * Math.sin(TAU * (3 * y - x))));
let grain: { steel: THREE.DataTexture; worn: THREE.DataTexture; chased: THREE.DataTexture } | undefined;
const textures = () =>
  (grain ??= {
    // steel folded many times over: wavering lines, hardly darker, that dull and shine as it turns
    steel: tile(128, (x, y) => 0.95 + 0.05 * folds(x, y)),
    worn: tile(128, (x, y) => 0.86 + 0.14 * folds(x, y)),
    // rows of petals beaten into brass
    chased: tile(64, (x, y) => Math.min(1, Math.abs(Math.sin(TAU * x)) * 0.7 + Math.abs(Math.sin(TAU * y + Math.cos(TAU * x))) * 0.5)),
  });

/** How a blade is drawn, in metres: `t` runs from its root to its point. */
interface Cut {
  len: number;
  /** Half its width, and how much wider it swells about `at`. */
  w: number;
  belly?: number;
  at?: number;
  /** Bent back toward +Y, as a share of its length; waves in it; teeth along its edge. */
  curve?: number;
  wave?: number;
  waves?: number;
  teeth?: number;
  /** The share of its length that narrows to the point; and whether it is cut off square instead. */
  tip?: number;
  square?: boolean;
  thick?: number;
  /** Sharp on both sides. */
  both?: boolean;
}
const middle = (c: Cut, t: number): number => (c.curve ?? 0) * c.len * t * t + (c.wave ?? 0) * Math.sin(t * (c.waves ?? 3) * TAU) * Math.sqrt(t);
const half = (c: Cut, t: number): number => {
  const tip = c.tip ?? 0.22,
    k = t > 1 - tip ? (1 - t) / tip : 1;
  return c.w * (1 + (c.belly ?? 0) * Math.exp(-(((t - (c.at ?? 0.7)) / 0.2) ** 2))) * (c.square ? 0.4 + 0.6 * k : Math.pow(k, 0.72));
};

/** Collects the parts of one weapon and joins them, one mesh for each stuff it is made of. */
class Anvil {
  readonly parts: Record<string, THREE.BufferGeometry[]> = { steel: [], brass: [], hilt: [], glow: [] };
  private tint = new THREE.Color();
  constructor(readonly dim: number) {}

  /** A part of one colour, turned and then set down. */
  put(stuff: 'steel' | 'brass' | 'hilt' | 'glow', g: THREE.BufferGeometry, hue = 0xffffff, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0], size: number | V3 = 1): this {
    const flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    flat.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), typeof size === 'number' ? new THREE.Vector3(size, size, size) : new THREE.Vector3(...size)));
    if (!flat.attributes.color) {
      const { r, g: gg, b } = this.tint.setHex(hue);
      flat.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: flat.attributes.position.count }, () => [r, gg, b]).flat(), 3));
    }
    this.parts[stuff].push(flat);
    return this;
  }
  /** Turned on a lathe along the shaft: radii at heights, with `n` flutes `k` deep. */
  turned(stuff: 'steel' | 'brass' | 'hilt' | 'glow', rows: [r: number, z: number][], hue?: number, n = 0, k = 0, seg = 20): this {
    const pos: number[] = [],
      uv: number[] = [],
      ix: number[] = [];
    rows.forEach(([r, z], j) => {
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * TAU,
          q = r * (1 + k * Math.cos(n * a));
        pos.push(Math.cos(a) * q, Math.sin(a) * q, z);
        uv.push((i / seg) * 6, j * 0.5);
        if (j && i < seg) {
          const p = (j - 1) * (seg + 1) + i,
            s = j * (seg + 1) + i;
          ix.push(p, p + 1, s, s, p + 1, s + 1);
        }
      }
    });
    return this.put(stuff, solid(pos, uv, ix), hue);
  }
  /** A blade from the ground up: a bevel to the edge, a hollow down its middle, bright where it is ground. */
  blade(c: Cut, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0]): this {
    const th = c.thick ?? 0.0075,
      ring: V3[] = c.both
        ? [[0, -1, 1.5], [1, -0.42, 0.9], [0.45, 0, 0.5], [1, 0.42, 0.9], [0, 1, 1.5], [-1, 0.42, 0.9], [-0.45, 0, 0.5], [-1, -0.42, 0.9]]
        : [[0, -1, 1.5], [1, -0.3, 0.9], [0.45, 0.15, 0.5], [1, 0.55, 0.8], [0.5, 1, 0.7], [-0.5, 1, 0.7], [-1, 0.55, 0.8], [-0.45, 0.15, 0.5], [-1, -0.3, 0.9]],
      n = 30,
      pos: number[] = [],
      uv: number[] = [],
      col: number[] = [],
      ix: number[] = [];
    ring.forEach((_, i) => {
      const base = pos.length / 3;
      for (let j = 0; j <= n; j++) {
        const t = j / n,
          h = half(c, t),
          y = middle(c, t),
          x = th * (1 - 0.55 * t) * Math.min(1, h / c.w + 0.05);
        for (const p of [ring[i], ring[(i + 1) % ring.length]]) {
          const saw = p[1] === -1 && c.teeth ? 1 + c.teeth * ((t * 11) % 1) * (t < 0.86 ? 1 : 0) : 1;
          pos.push(p[0] * x, y + p[1] * h * saw, t * c.len);
          uv.push(p[1] * 0.4, t * c.len * 7);
          col.push(p[2], p[2], p[2]);
        }
        if (j) {
          const a = base + j * 2 - 2;
          ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
        }
      }
    });
    return this.put('steel', solid(pos, uv, ix, col), 0, at, turn);
  }
  /** Marks of light let into both faces of a blade: one for each dimension. */
  runes(c: Cut, from = 0.12, to = 0.7, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0]): this {
    const n = Math.max(1, this.dim + 1),
      m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1)),
      p = new THREE.Vector3(),
      step = ((to - from) * c.len) / n;
    for (let i = 0; i < n; i++) {
      const t = from + ((i + 0.5) / n) * (to - from),
        y = middle(c, t) + (c.both ? 0 : 0.15 * half(c, t));
      p.set(0, y, t * c.len).applyMatrix4(m);
      const slope = Math.atan2(middle(c, t + 0.02) - middle(c, t - 0.02), 0.04 * c.len);
      this.put('glow', new THREE.OctahedronGeometry(1), undefined, [p.x, p.y, p.z], [turn[0] - slope, turn[1], turn[2]], [(c.thick ?? 0.0075) * 0.85, Math.min(0.007, half(c, t) * 0.3), step * 0.4]);
    }
    return this;
  }
  /** Cord wound round a handle. */
  wound(from: number, to: number, r: number, hue: number, turns = Math.round((to - from) / 0.016)): this {
    this.turned('hilt', [[r * 0.98, from], [r * 1.1, (from + to) / 2], [r * 0.98, to]], 0x2a1512, 0, 0, 12);
    const pts = Array.from({ length: turns * 7 + 1 }, (_, i) => {
      const u = i / (turns * 7),
        a = u * turns * TAU,
        q = r * (1.03 + 0.12 * Math.sin(Math.PI * u));
      return new THREE.Vector3(Math.cos(a) * q, Math.sin(a) * q, from + (to - from) * u);
    });
    return this.put('hilt', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 9, 0.0042, 4), hue);
  }
  bead(at: V3, r: number, stuff: 'glow' | 'brass' = 'glow'): this {
    return this.put(stuff, new THREE.SphereGeometry(r, 12, 8), undefined, at);
  }
  /** A pole: polished wood, wound where the hands go, bound in brass. */
  pole(from: number, to: number, r: number, grips: [number, number][], cord: number): this {
    const wood = this.dim === 6 ? 0x5d7a40 : this.dim === 8 ? 0x5a7484 : 0x54281a;
    this.turned('hilt', [[r * 0.9, from], [r, from + 0.1], [r * 1.05, (from + to) / 2], [r, to]], wood, 0, 0, 12);
    for (const [a, b] of grips) {
      this.wound(a, b, r * 1.12, cord);
      for (const z of [a, b]) this.turned('brass', [[r, z - 0.014], [r * 1.5, z - 0.008], [r * 1.5, z + 0.008], [r, z + 0.014]], undefined, 0, 0, 12);
    }
    // a foot of brass
    return this.turned('brass', [[0, from - 0.06], [r * 0.8, from - 0.03], [r * 1.5, from], [r * 1.2, from + 0.03], [r, from + 0.05]], undefined, 0, 0, 12);
  }
  done(): THREE.Group {
    const [metal, light] = HUES[this.dim] ?? [0xc4ccd6, 0xffd98a],
      glass = this.dim === 8,
      { steel, worn, chased } = textures(),
      stuff: Record<string, THREE.Material> = {
        // (crystal is not see-through: a second kind of material would be compiled, and felt, the first time it is taken up)
        steel: new THREE.MeshStandardMaterial({ color: metal, vertexColors: true, map: steel, roughnessMap: worn, metalness: glass ? 0.1 : 0.88, roughness: glass ? 0.08 : 0.36, emissive: light, emissiveIntensity: glass ? 0.22 : 0.035 }),
        brass: new THREE.MeshStandardMaterial({ color: 0xd09a48, vertexColors: true, metalness: 0.95, roughness: 0.34, bumpMap: chased, bumpScale: 0.6 }),
        hilt: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }),
        glow: new THREE.MeshBasicMaterial({ color: light, toneMapped: false }),
      },
      out = new THREE.Group();
    for (const [name, parts] of Object.entries(this.parts)) {
      if (!parts.length) {
        stuff[name].dispose();
        continue;
      }
      const mesh = new THREE.Mesh(mergeGeometries(parts)!, stuff[name]);
      parts.forEach((p) => p.dispose());
      mesh.name = name;
      mesh.castShadow = name !== 'glow';
      out.add(mesh);
    }
    return out;
  }
}
function solid(pos: number[], uv: number[], ix: number[], col?: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

// ── swords ───────────────────────────────────────────────────────────────
/** One drawing for each named sword, by dimension; −1 is the plain one. */
const SWORDS: Record<number, Cut> = {
  [-1]: { len: 0.94, w: 0.026, curve: 0.13, belly: 0.25, at: 0.78, tip: 0.24 }, // a talwar
  0: { len: 1.04, w: 0.021, tip: 0.75, both: true, thick: 0.01 }, // all of it going to one point
  1: { len: 0.92, w: 0.042, curve: 0.3, tip: 0.8 }, // a fang
  2: { len: 0.96, w: 0.036, square: true, tip: 0.05, thick: 0.004, both: true }, // paper-thin, cut off square
  4: { len: 0.98, w: 0.03, teeth: 0.4, tip: 0.2, belly: 0.1 }, // toothed like the wheel of a clock
  7: { len: 0.92, w: 0.03, belly: 0.85, at: 0.66, curve: 0.08, tip: 0.3 }, // broad as a fish
  9: { len: 0.98, w: 0.028, curve: 0.36, belly: 0.3, at: 0.6, tip: 0.35 }, // falling up
  11: { len: 1.04, w: 0.031, wave: 0.02, waves: 3.5, both: true, tip: 0.3 }, // in and out, like breath
};
function sword(a: Anvil, cord: number): void {
  const c = SWORDS[a.dim];
  a.blade(c, [0, 0, 0.09]);
  if (a.dim >= 0) a.runes(c, 0.08, a.dim === 0 ? 0.3 : 0.66, [0, 0, 0.09]);
  a.wound(-0.15, 0.055, 0.0185, cord);
  // the guard: two arms with buds at their ends, a tongue up each face of the blade, and a bow over the knuckles
  a.put('brass', new THREE.SphereGeometry(1, 14, 10), undefined, [0, 0, 0.075], undefined, [0.024, 0.036, 0.024]);
  for (const s of [-1, 1]) {
    a.put('brass', new THREE.CylinderGeometry(0.0075, 0.012, 0.075, 10), undefined, [0, s * 0.06, 0.08], [s * 0.2, 0, s > 0 ? 0 : Math.PI]);
    a.bead([0, s * 0.1, 0.08 + 0.008], 0.0135, 'brass');
    a.put('brass', new THREE.ConeGeometry(0.014, 0.075, 6), undefined, [s * 0.008, 0, 0.13], [Math.PI / 2, 0, 0], [1, 1, 0.45]);
  }
  a.put('brass', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -0.095, 0.085], [0, -0.092, 0.02], [0, -0.075, -0.08], [0, -0.02, -0.165]].map((p) => new THREE.Vector3(...(p as V3)))), 18, 0.0055, 6));
  // a dish for a pommel, and a bud on it
  a.turned('brass', [[0.012, -0.145], [0.02, -0.15], [0.044, -0.16], [0.047, -0.166], [0.03, -0.172], [0.018, -0.186], [0.013, -0.2], [0, -0.215]], undefined, 10, 0.05, 30);
  if (a.dim >= 0) a.bead([0, 0, -0.205], 0.0145);
}

// ── spears ───────────────────────────────────────────────────────────────
function spear(a: Anvil, cord: number): void {
  a.pole(-0.95, 0.98, 0.0165, [[-0.13, 0.13], [0.36, 0.62]], cord);
  a.turned('brass', [[0.017, 0.93], [0.03, 0.95], [0.024, 0.97], [0.034, 1.0], [0.036, 1.02], [0.02, 1.05], [0.013, 1.12]], undefined, 8, 0.07, 24);
  const leaf: Cut = { len: 0.4, w: 0.026, belly: 0.75, at: 0.32, tip: 0.6, both: true, thick: 0.011 },
    z: V3 = [0, 0, 1.06];
  if (a.dim === 2) {
    // a brush, wet with light
    a.turned('hilt', [[0.024, 1.08], [0.044, 1.16], [0.043, 1.24], [0.024, 1.34], [0.008, 1.41], [0, 1.44]], 0x1c1622, 9, 0.06, 36);
    a.turned('glow', [[0.026, 1.335], [0.0105, 1.41], [0, 1.45]], undefined, 9, 0.06, 36);
  } else if (a.dim === 6 || a.dim === 11) {
    a.blade(leaf, z).runes(leaf, 0.1, 0.7, z);
    for (const s of [-1, 1]) {
      const side: Cut = { len: 0.32, w: 0.017, curve: -0.12, belly: 0.4, at: 0.4, tip: 0.6, both: true, thick: 0.009 },
        out = a.dim === 11 ? 0.3 : 0.5;
      a.blade(side, [0, s * 0.075, 1.07], [-s * out, 0, s < 0 ? Math.PI : 0]);
      a.put('steel', new THREE.TorusGeometry(0.045, 0.0095, 6, 14, Math.PI / 2), undefined, [0, s * 0.03, 1.1], [0, Math.PI / 2, s > 0 ? Math.PI : -Math.PI / 2]);
    }
  } else {
    const head: Cut = a.dim === 1 ? { ...leaf, len: 0.46, w: 0.024, wave: 0.016, waves: 2, belly: 0.5 } : a.dim === 7 ? { ...leaf, len: 0.42, w: 0.03, teeth: 0.5, belly: 0.3 } : leaf;
    a.blade(head, z).runes(head, 0.1, 0.72, z);
    // the small circle at every point of the line
    if (a.dim === 5) for (let i = 0; i < 5; i++) a.put('glow', new THREE.TorusGeometry(0.036, 0.0035, 5, 22), undefined, [0, 0, 0.7 + i * 0.045]);
    if (a.dim === 7) for (const s of [-1, 1]) a.blade({ len: 0.17, w: 0.014, tip: 0.8, both: true }, [0, s * 0.02, 1.05], [-s * 1.1, 0, 0]);
  }
  // a tassel under the head
  a.turned('hilt', [[0.018, 0.93], [0.036, 0.9], [0.05, 0.82], [0.056, 0.76], [0.01, 0.775]], cord, 9, 0.16, 36);
}

// ── maces ────────────────────────────────────────────────────────────────
function mace(a: Anvil, cord: number): void {
  const mid = 0.74;
  a.pole(-0.3, 0.6, 0.0195, [[-0.22, 0.1]], cord);
  a.turned('brass', [[0.02, 0.52], [0.036, 0.54], [0.03, 0.56], [0.05, 0.585], [0.055, 0.6], [0.03, 0.62]], undefined, 10, 0.06, 30);
  const bud = (k: number): [number, number][] => [[0.03, -0.155], [0.085, -0.135], [0.135, -0.08], [0.155, -0.01], [0.145, 0.06], [0.1, 0.115], [0.05, 0.15], [0.03, 0.17]].map(([r, z]) => [r * k, mid + z * k]);
  const spikes = (n: number, r: number, l: number) => {
    for (let i = 0; i < n; i++) for (const row of [-1, 0, 1]) {
      const t = ((i + (row ? 0.5 : 0)) / n) * TAU,
        c = Math.cos(row * 0.62);
      a.put('steel', new THREE.ConeGeometry(0.017, l, 5).translate(0, l / 2, 0), undefined, [Math.cos(t) * r * c, Math.sin(t) * r * c, mid + Math.sin(row * 0.62) * r], [0, 0, t - Math.PI / 2]);
    }
  };
  switch (a.dim) {
    case 0: // the drum: two cups, mouth outward, joined at a point
      a.turned('steel', [[0, mid - 0.15], [0.15, mid - 0.15], [0.155, mid - 0.12], [0.09, mid - 0.05], [0.05, mid], [0.09, mid + 0.05], [0.155, mid + 0.12], [0.15, mid + 0.15], [0, mid + 0.15]], undefined, 0, 0, 32);
      for (const s of [-1, 1]) a.turned('brass', [[0.15, mid + s * 0.13 - 0.012], [0.166, mid + s * 0.13], [0.15, mid + s * 0.13 + 0.012]], undefined, 0, 0, 32);
      for (let i = 0; i < 8; i++) a.put('brass', new THREE.CylinderGeometry(0.004, 0.004, 0.25, 5), undefined, [Math.cos(i * 0.785) * 0.108, Math.sin(i * 0.785) * 0.108, mid], [Math.PI / 2, 0, 0]);
      a.bead([0, 0, mid], 0.056);
      break;
    case 3: // a peak, bound with gold
      a.put('steel', new THREE.DodecahedronGeometry(0.165, 0), undefined, [0, 0, mid - 0.01], [0.4, 0.3, 0], [1, 1, 1.1]);
      a.put('steel', new THREE.DodecahedronGeometry(0.1, 0), undefined, [0.04, -0.05, mid + 0.1], [0.9, 0.2, 0.5]);
      for (const z of [-0.09, 0.03]) a.turned('brass', [[0.14, mid + z - 0.012], [0.172, mid + z - 0.009], [0.172, mid + z + 0.009], [0.14, mid + z + 0.012]], undefined, 5, 0.03, 30);
      break;
    case 8:
      for (let i = 0; i < 9; i++) {
        const t = i * 2.4,
          up = i / 9;
        a.put('steel', new THREE.CylinderGeometry(0, 0.045, 0.1, 6).translate(0, 0.13, 0), undefined, [0, 0, mid], [Math.PI / 2 - 1.3 + up * 1.2, 0, t, ] as V3);
      }
      a.put('steel', new THREE.IcosahedronGeometry(0.135, 0), undefined, [0, 0, mid]);
      a.bead([0, 0, mid], 0.06);
      break;
    case 9: // wings that stand up from it
      a.turned('steel', bud(0.72), undefined, 8, 0.05, 40);
      for (let i = 0; i < 6; i++) a.blade({ len: 0.33, w: 0.052, curve: -0.3, tip: 0.6, thick: 0.013 }, [Math.cos(i * 1.047) * 0.085, Math.sin(i * 1.047) * 0.085, mid - 0.13], [0, 0, i * 1.047 + Math.PI / 2]);
      break;
    case 10: // a lotus with its petals shut
      a.turned('steel', bud(0.95), undefined, 8, 0.13, 64);
      for (let i = 0; i < 8; i++) a.put('brass', new THREE.SphereGeometry(1, 10, 8), undefined, [Math.cos(i * 0.785) * 0.1, Math.sin(i * 0.785) * 0.1, mid - 0.075], [0, 0, i * 0.785], [0.035, 0.034, 0.075]);
      break;
    default: // it has swollen, and is held in by hoops
      a.turned('steel', bud(1.12), undefined, 12, 0.045, 72);
      for (const [r, z] of [[0.168, -0.055], [0.178, 0.015], [0.15, 0.085]]) a.put('glow', new THREE.TorusGeometry(r, 0.005, 5, 44), undefined, [0, 0, mid + z]);
      spikes(6, 0.15, 0.06);
  }
  if (a.dim !== 8) a.turned('brass', [[0.05, mid + 0.14], [0.042, mid + 0.165], [0.02, mid + 0.18], [0.026, mid + 0.195], [0.012, mid + 0.22], [0, mid + 0.27]], undefined, 8, 0.06, 24);
  for (let i = 0; i <= Math.min(7, a.dim); i++) a.bead([Math.cos((i / (a.dim + 1)) * TAU) * 0.053, Math.sin((i / (a.dim + 1)) * TAU) * 0.053, 0.59], 0.0085);
}

// ── axes ─────────────────────────────────────────────────────────────────
interface Bit { reach: number; up: number; down: number; sweep?: number; curl?: number }
/** A cheek of steel widening from the shaft to a bright curved edge. */
function bit(a: Anvil, b: Bit, z: number, flip = false): void {
  const rows = 12,
    cols = 22;
  for (const side of [-1, 1]) {
    const pos: number[] = [],
      uv: number[] = [],
      col: number[] = [],
      ix: number[] = [];
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const v = j / rows,
          u = (i / cols) * 2 - 1,
          tall = 0.04 + ((u > 0 ? b.up : b.down) - 0.04) * v ** 1.9,
          y = -0.012 - b.reach * v * (1 - (b.curl ?? 0.3) * u * u * v),
          k = v > 0.8 ? 1.5 : v > 0.72 ? 0.55 : 0.85;
        pos.push(side * (v > 0.99 ? 0 : v > 0.8 ? 0.0055 * (1 - v) * 5 : 0.0055 + 0.017 * (1 - v / 0.8)), (flip ? -1 : 1) * y, z + u * tall + (b.sweep ?? 0) * v * v);
        uv.push(v * 1.1, u * 1.4);
        col.push(k, k, k);
        if (j && i < cols) {
          const p = (j - 1) * (cols + 1) + i,
            q = p + cols + 1;
          if (side > 0 !== flip) ix.push(p, q, p + 1, p + 1, q, q + 1);
          else ix.push(p, p + 1, q, q, p + 1, q + 1);
        }
      }
    a.put('steel', solid(pos, uv, ix, col));
  }
}
function axe(a: Anvil, cord: number): void {
  const z = 0.63,
    twin = a.dim === 4 || a.dim === 8,
    s: Bit = { 3: { reach: 0.29, up: 0.2, down: 0.3, curl: 0.18 }, 4: { reach: 0.22, up: 0.2, down: 0.2, curl: 0.12 }, 6: { reach: 0.27, up: 0.26, down: 0.19, curl: 0.55 }, 8: { reach: 0.24, up: 0.27, down: 0.27, curl: 0.35 }, 9: { reach: 0.27, up: 0.24, down: 0.12, sweep: 0.13, curl: 0.3 } }[a.dim] ?? { reach: 0.27, up: 0.24, down: 0.24 };
  a.pole(-0.4, 0.74, 0.0185, [[-0.33, -0.18], [-0.1, 0.12]], cord);
  bit(a, s, z);
  if (twin) bit(a, s, z, true);
  else if (a.dim === 3) a.put('steel', new THREE.BoxGeometry(0.055, 0.1, 0.075), undefined, [0, 0.055, z]).turned('brass', [[0.02, z - 0.07], [0.034, z - 0.05], [0.034, z + 0.05], [0.02, z + 0.07]]);
  else a.blade({ len: 0.2, w: 0.024, curve: a.dim === 9 ? 0.3 : -0.3, tip: 0.9, both: true, thick: 0.012 }, [0, 0.01, z], [-Math.PI / 2, 0, 0]);
  if (a.dim === 4) a.put('glow', new THREE.BoxGeometry(0.058, 0.058, 0.058), undefined, [0, 0, z], [0.6, 0.6, 0]);
  a.turned('brass', [[0.02, z - 0.1], [0.031, z - 0.08], [0.027, z - 0.05], [0.027, z + 0.05], [0.031, z + 0.08], [0.02, z + 0.1]], undefined, 6, 0.05, 24);
  a.turned('brass', [[0.019, 0.735], [0.027, 0.75], [0.016, 0.77], [0.02, 0.785], [0, 0.88]], undefined, 6, 0.06, 18);
  // its lights follow the curve of the edge
  const n = a.dim + 1;
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? (i / (n - 1)) * 1.3 - 0.65 : 0,
      v = 0.6,
      at: V3 = [0, -0.012 - s.reach * v * (1 - (s.curl ?? 0.3) * u * u * v), z + u * (0.04 + ((u > 0 ? s.up : s.down) - 0.04) * v ** 1.9) + (s.sweep ?? 0) * v * v];
    a.put('glow', new THREE.OctahedronGeometry(1), undefined, at, undefined, [0.0125, 0.009, 0.009]);
    if (twin) a.put('glow', new THREE.OctahedronGeometry(1), undefined, [0, -at[1], at[2]], undefined, [0.0125, 0.009, 0.009]);
  }
}

// ── bows ─────────────────────────────────────────────────────────────────
/** Where the string is tied. */
const NOCK = { y: -0.12, z: 0.78 };
function bow(a: Anvil, cord: number): THREE.Object3D[] {
  const wood = a.dim === 6 ? 0x6a8a48 : a.dim === 10 ? 0x8a4a5a : a.dim === 4 ? 0x3a4060 : 0x6a3420,
    deep = { 1: 0.02, 3: 0.075, 4: 0.1, 6: 0.06, 8: 0.05, 10: 0.09 }[a.dim] ?? 0.06;
  for (const s of [-1, 1]) {
    // each limb thins toward its tip, bends away, and comes back
    const path = new THREE.CatmullRomCurve3([[0, 0.0, 0.05], [0, deep * 0.7, 0.2], [0, deep, 0.4], [0, deep * 0.35, 0.6], [0, NOCK.y * 0.75, 0.73], [0, NOCK.y - 0.005, 0.79], [0, NOCK.y + 0.055, 0.865]].map((p) => new THREE.Vector3(p[0], p[1], s * p[2]))),
      n = 34,
      ring = 10,
      frames = Array.from({ length: n + 1 }, (_, i) => path.getPointAt(i / n)),
      pos: number[] = [],
      uv: number[] = [],
      ix: number[] = [];
    frames.forEach((p, i) => {
      const d = path.getTangentAt(i / n),
        k = 1 - 0.68 * (i / n);
      for (let j = 0; j <= ring; j++) {
        const t = (j / ring) * TAU,
          flat = Math.cos(t) * 0.021 * k,
          thick = Math.sin(t) * 0.0125 * k;
        pos.push(flat, p.y - d.z * thick, p.z + d.y * thick);
        uv.push(j / ring, i * 0.2);
        if (i && j < ring) {
          const q = (i - 1) * (ring + 1) + j,
            r = q + ring + 1;
          if (s > 0) ix.push(q, r, q + 1, q + 1, r, r + 1);
          else ix.push(q, q + 1, r, r, q + 1, r + 1);
        }
      }
    });
    a.put(a.dim === 8 ? 'steel' : 'hilt', solid(pos, uv, ix), wood);
    const on = (t: number) => path.getPointAt(t);
    for (const t of [0.3, 0.55]) a.put('brass', new THREE.TorusGeometry(0.0165, 0.0045, 6, 18), undefined, [0, on(t).y, on(t).z], [Math.atan2(-path.getTangentAt(t).y, path.getTangentAt(t).z), 0, 0], [1.1, 0.75, 1]);
    a.put('brass', new THREE.ConeGeometry(0.0095, 0.05, 8), undefined, [0, NOCK.y + 0.07, s * 0.885], [s * 1.05, 0, 0]);
    // leaves on the one cut from a tree, petals on the one cut from a lotus
    if (a.dim === 6 || a.dim === 3 || a.dim === 10)
      for (let i = 0; i < (a.dim === 10 ? 5 : 4); i++) {
        const p = a.dim === 10 ? on(0.98) : on(0.25 + i * 0.16);
        a.put(a.dim === 10 ? 'glow' : 'hilt', new THREE.SphereGeometry(1, 8, 6), a.dim === 3 ? 0x7a9a4a : 0x9ad05a, [((i % 2) * 2 - 1) * (a.dim === 10 ? 0.012 * i * 0.6 : 0.026), p.y + (a.dim === 10 ? 0.01 * i : 0.012), p.z], [0.5 * i, 0, 0.7 * ((i % 2) * 2 - 1)], a.dim === 10 ? [0.007, 0.02, 0.012] : [0.024, 0.004, 0.012]);
      }
    if (a.dim === 8) for (let i = 0; i < 3; i++) a.put('steel', new THREE.ConeGeometry(0.012, 0.09 - i * 0.02, 5), undefined, [0, on(0.3 + i * 0.2).y + 0.045, on(0.3 + i * 0.2).z], [s * 0.35, 0, 0]);
    if (a.dim === 4) a.put('brass', new THREE.TorusGeometry(0.05, 0.005, 6, 26), undefined, [0, on(0.42).y - 0.05, on(0.42).z], [0, Math.PI / 2, 0]);
    for (let i = 0; i <= Math.min(5, Math.ceil(a.dim / 2)); i++) a.bead([0, on(0.18 + i * 0.045).y + 0.0125, on(0.18 + i * 0.045).z], 0.0055);
  }
  a.wound(-0.065, 0.065, 0.019, cord);
  for (const s of [-1, 1]) a.turned('brass', [[0.018, s * 0.075 - 0.014], [0.027, s * 0.075 - 0.007], [0.027, s * 0.075 + 0.007], [0.018, s * 0.075 + 0.014]], undefined, 0, 0, 14);
  // two halves of string, and an arrow, moved as it is drawn
  const light = new THREE.MeshBasicMaterial({ color: lightOf(a.dim), toneMapped: false }),
    strings = ['up', 'down'].map((name) => {
      const line = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 1, 4).rotateX(Math.PI / 2).translate(0, 0, 0.5), light);
      line.name = name;
      return line;
    }),
    shaft = new Anvil(a.dim);
  shaft.turned('hilt', [[0.0055, 0], [0.0055, 0.8]], 0xc0a070, 0, 0, 6);
  shaft.blade({ len: 0.085, w: 0.014, tip: 0.85, both: true, thick: 0.005 }, [0, 0, 0.79]);
  for (let i = 0; i < 3; i++) shaft.put('hilt', new THREE.BoxGeometry(0.0015, 0.026, 0.11), cord, [Math.cos(i * 2.094) * 0.015, Math.sin(i * 2.094) * 0.015, 0.09], [0, 0, i * 2.094 + Math.PI / 2]);
  const arrow = new THREE.Group();
  // (built along +Z, it flies toward the bow's own +Y)
  arrow.add(shaft.done().rotateX(-Math.PI / 2));
  arrow.name = 'arrow';
  return [...strings, arrow];
}
/** Move the string and the arrow with the draw. */
/** `hum`: how far the string stands from where it rests, just after it was let go. */
export function drawBow(b: THREE.Object3D, draw: number, nocked: boolean, hum = 0): void {
  const y = -0.17 - 0.42 * draw * +nocked + hum;
  for (const n of ['up', 'down']) {
    const s = b.getObjectByName(n)!,
      z = n === 'up' ? NOCK.z : -NOCK.z;
    s.position.set(0, y, 0);
    s.scale.set(1, 1, Math.hypot(NOCK.y - y, z));
    s.rotation.set(Math.atan2(y - NOCK.y, z), 0, 0);
  }
  const arrow = b.getObjectByName('arrow')!;
  arrow.visible = nocked && draw > 0.05;
  arrow.position.set(0.018, y, 0);
}

// ── wheels ───────────────────────────────────────────────────────────────
/** Held by its rim, its middle out beyond the knuckles; it lies in the plane of the edge. */
function wheel(a: Anvil): void {
  const hub = 0.21,
    n = Math.max(6, a.dim + 1),
    R = 0.2,
    // turned in its own plane and then stood on edge
    ring = (rows: [number, number][], stuff: 'steel' | 'brass' | 'glow', k = 0, seg = 60) => {
      const one = new Anvil(a.dim);
      one.turned(stuff, rows, undefined, n, k, seg);
      a.put(stuff, one.parts[stuff][0], undefined, [0, 0, hub], [0, Math.PI / 2, 0]);
    };
  ring([[R + 0.006, -0.009], [R + 0.026, -0.0055], [R + 0.056, 0], [R + 0.026, 0.0055], [R + 0.006, 0.009]], 'steel', a.dim === 7 ? 0.05 : 0, a.dim === 7 ? n * 2 : 60);
  ring([[R - 0.014, 0], [R - 0.008, -0.012], [R + 0.004, -0.0135], [R + 0.012, 0], [R + 0.004, 0.0135], [R - 0.008, 0.012], [R - 0.014, 0]], 'brass');
  ring([[R + 0.017, -0.0095], [R + 0.021, -0.0095], [R + 0.021, 0.0095], [R + 0.017, 0.0095]], 'glow');
  for (let i = 0; i < n; i++) {
    const t = (i / n) * TAU + Math.PI / n,
      at: V3 = [0, Math.sin(t) * (R + 0.03), hub + Math.cos(t) * (R + 0.03)];
    // flames all leaning the way it turns, or petals
    a.blade(a.dim === 10 ? { len: 0.085, w: 0.03, tip: 0.75, both: true, thick: 0.006 } : { len: 0.1, w: 0.021, curve: 0.75, tip: 0.95, thick: 0.007 }, at, [-t, 0, 0]);
    // spokes, but not where the fist goes
    if (Math.abs(Math.PI - t) > 0.55) a.put('brass', new THREE.CylinderGeometry(0.0035, 0.007, R - 0.03, 6), undefined, [0, Math.sin(t) * (R / 2 + 0.01), hub + Math.cos(t) * (R / 2 + 0.01)], [Math.PI / 2 - t, 0, 0]);
  }
  ring([[0, -0.024], [0.016, -0.022], [0.036, -0.012], [0.042, 0], [0.036, 0.012], [0.016, 0.022], [0, 0.024]], 'brass', 0.08);
  a.bead([0, 0, hub], 0.027);
}

const CORDS = [0x8a2a1c, 0x1f6a4a, 0x9a2a5a, 0x8a4a1c, 0x2c3a7a, 0x5a2a7a, 0x4a7a2a, 0x1c5a7a, 0x4a7a8a, 0x8a3a2a, 0x9a3a5a, 0xa8702a];
export function forge(arm: number): THREE.Group {
  const { family, dim } = ARMS[arm],
    a = new Anvil(dim),
    cord = CORDS[dim] ?? 0x6a2a1c;
  if (family === 4) {
    const moving = bow(a, cord),
      g = a.done();
    return g.add(...moving);
  }
  [sword, spear, mace, axe, sword, wheel][family](a, cord);
  return a.done();
}
