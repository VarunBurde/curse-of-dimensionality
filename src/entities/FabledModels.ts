import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FabledKind } from '../core/world/Fabled';

/** x, y, z, half width, half height. */
type Ring = [number, number, number, number, number];
const X = new THREE.Vector3(1, 0, 0),
  Z = new THREE.Vector3(0, 0, 1);

/** Builds a body out of smooth tubes and balls, coloured as it goes. Everything looks towards +z. */
class Clay {
  private parts: THREE.BufferGeometry[] = [];
  private c = new THREE.Color();
  private d = new THREE.Color();
  constructor(
    private y = 0,
    private z = 0
  ) {}
  private put(g: THREE.BufferGeometry, hue: Float32Array): this {
    g.setAttribute('color', new THREE.BufferAttribute(hue, 3));
    g.deleteAttribute('uv');
    this.parts.push(g.translate(0, this.y, this.z));
    return this;
  }
  /** A tube through rings, softly curved: one colour above, one below. `cross`: it runs sideways. `end`: another colour towards the tip. */
  tube(top: number, under: number, rings: Ring[], o: { cross?: boolean; end?: number; bands?: number; round?: number } = {}): this {
    const n = (rings.length - 1) * 4,
      m = o.round ?? 12,
      curve = new THREE.CatmullRomCurve3(rings.map((r) => new THREE.Vector3(r[0], r[1], r[2])), false, 'centripetal'),
      pos: number[] = [],
      hue: number[] = [],
      idx: number[] = [],
      p = new THREE.Vector3(),
      t = new THREE.Vector3(),
      side = new THREE.Vector3(),
      up = new THREE.Vector3(),
      e = new THREE.Color();
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        q = u * (rings.length - 1),
        a = Math.min(rings.length - 2, Math.floor(q)),
        k = q - a,
        s = k * k * (3 - 2 * k),
        w = rings[a][3] + (rings[a + 1][3] - rings[a][3]) * s,
        h = rings[a][4] + (rings[a + 1][4] - rings[a][4]) * s;
      curve.getPoint(u, p);
      curve.getTangent(u, t);
      const ref = o.cross ? Z : X;
      side.copy(ref).addScaledVector(t, -ref.dot(t)).normalize();
      up.crossVectors(t, side);
      for (let j = 0; j < m; j++) {
        const b = (j / m) * Math.PI * 2,
          cx = Math.cos(b),
          cy = Math.sin(b);
        pos.push(p.x + side.x * cx * w + up.x * cy * h, p.y + side.y * cx * w + up.y * cy * h, p.z + side.z * cx * w + up.z * cy * h);
        this.c.setHex(under).lerp(this.d.setHex(top), THREE.MathUtils.smoothstep(cy, -0.75, 0.05));
        if (o.end !== undefined) this.c.lerp(e.setHex(o.end), THREE.MathUtils.smoothstep(u, 0.45, 0.95));
        if (o.bands && Math.floor(u * o.bands) % 2) this.c.multiplyScalar(0.72);
        this.c.toArray(hue, hue.length);
      }
      if (i) for (let j = 0; j < m; j++) {
        const a0 = (i - 1) * m + j,
          a1 = (i - 1) * m + ((j + 1) % m);
        idx.push(a0, a1, a0 + m, a1, a1 + m, a0 + m);
      }
    }
    // both ends closed with a point
    for (const at of [0, n]) {
      const r = rings[at ? rings.length - 1 : 0],
        c = pos.length / 3,
        from = at * m;
      pos.push(r[0], r[1], r[2]);
      hue.push(...hue.slice(from * 3, from * 3 + 3));
      for (let j = 0; j < m; j++) at ? idx.push(from + j, from + ((j + 1) % m), c) : idx.push(from + ((j + 1) % m), from + j, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return this.put(g, new Float32Array(hue));
  }
  ball(hex: number, x: number, y: number, z: number, w: number, h = w, d = w): this {
    const g = new THREE.SphereGeometry(1, 14, 10).scale(w, h, d).translate(x, y, z),
      hue = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < hue.length; i += 3) this.c.setHex(hex).toArray(hue, i);
    return this.put(g, hue);
  }
  /** What follows is built this much further up and forward. */
  shift(y: number, z: number): this {
    this.y += y;
    this.z += z;
    return this;
  }
  /** The same on both sides. */
  pair(make: (s: 1 | -1) => void): this {
    make(1);
    make(-1);
    return this;
  }
  eyes(x: number, y: number, z: number, r: number, hex = 0x1a120e): this {
    return this.pair((s) => this.ball(hex, s * x, y, z, r * 0.7, r, r).ball(0xffffff, s * (x + r * 0.45), y + r * 0.4, z + r * 0.6, r * 0.28));
  }
  /** A flat feather or leaf from one place to another, its broad side turned by `lie` to the sky (0) or the side (1). */
  plume(hex: number, end: number, a: [number, number, number], b: [number, number, number], wide: number, lie = 0): this {
    const mid = (k: number, y = 0): [number, number, number] => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + y, a[2] + (b[2] - a[2]) * k],
      w = lie ? 0.018 : wide,
      h = lie ? wide : 0.018,
      cross = Math.abs(b[0] - a[0]) > Math.hypot(b[1] - a[1], b[2] - a[2]);
    return this.tube(hex, hex, [[...a, w * 0.35, h * 0.35], [...mid(0.4, 0.02), w, h], [...mid(0.8, 0.01), w * 0.8, h * 0.8], [...b, 0.004, 0.004]], { end, round: 6, cross });
  }
  done(): THREE.BufferGeometry {
    const g = mergeGeometries(this.parts)!;
    this.parts.forEach((p) => p.dispose());
    return g;
  }
}

interface Leg { hip: THREE.Group; shin: THREE.Group; phase: number; hind: boolean }
export class FabledModel {
  readonly group = new THREE.Group();
  /** Bobs with the walk and the breath. */
  private trunk = new THREE.Group();
  private head = new THREE.Group();
  private tails: THREE.Group[] = [];
  private legs: Leg[] = [];
  private wings: { turn: THREE.Group; lie: THREE.Mesh }[] = [];
  private owned: THREE.BufferGeometry[] = [];
  private stride = 0;
  private look = 0;
  private open = 0;
  private spider = false;
  /** Great wings beat slowly. */
  beat = 9;

  constructor(readonly kind: FabledKind, private skin: THREE.Material, private shine: THREE.Material) {
    this.group.add(this.trunk);
    this.trunk.add(this.head);
    MAKE[kind]?.(this);
    this.group.traverse((o) => o instanceof THREE.Mesh && (o.castShadow = o.material === skin, o.receiveShadow = o.material === skin));
  }
  mesh(to: THREE.Object3D, c: Clay, bright = false): THREE.Mesh {
    const g = c.done(),
      m = new THREE.Mesh(g, bright ? this.shine : this.skin);
    this.owned.push(g);
    to.add(m);
    return m;
  }
  body(c: Clay, bright = false): this {
    this.mesh(this.trunk, c, bright);
    return this;
  }
  /** `y`, `z`: where the neck turns. What is built is built from there. */
  crown(y: number, z: number, c: Clay, bright?: Clay): this {
    this.head.position.set(0, y, z);
    this.mesh(this.head, c);
    if (bright) this.mesh(this.head, bright, true);
    return this;
  }
  tail(y: number, z: number, c: Clay, ry = 0, bright = false): this {
    const g = new THREE.Group();
    g.position.set(0, y, z);
    g.rotation.y = ry;
    g.userData.ry = ry;
    this.trunk.add(g);
    this.mesh(g, c, bright);
    this.tails.push(g);
    return this;
  }
  /** Pairs of legs: where each stands, how long, how thick, its colours, and what it ends in. */
  walk(at: { z: number; hind: boolean; x?: number; one?: boolean }[], high: number, thick: number, hue: number, low: number, foot: 'hoof' | 'paw' | 'claw', toe: number): this {
    at.forEach((p, n) => {
      for (const s of p.one ? [1] : [1, -1]) {
        const hip = new THREE.Group(),
          shin = new THREE.Group(),
          back = p.hind ? -1 : 1,
          knee = high * 0.5,
          upper = new Clay().tube(hue, hue, [[0, high * 0.16, 0, thick * 1.05, thick * 1.5], [0, -high * 0.12, back * thick * 0.35, thick * 0.92, thick * 1.25], [0, -knee * 0.75, back * thick * 0.5, thick * 0.6, thick * 0.7], [0, -knee, 0, thick * 0.52, thick * 0.58]], { end: low }),
          lower = new Clay().tube(low, low, [[0, 0.02, 0, thick * 0.52, thick * 0.58], [0, -knee * 0.35, back * thick * -0.18, thick * 0.4, thick * 0.44], [0, -knee * 0.82, 0, thick * 0.38, thick * 0.42], [0, -knee * 0.98, thick * 0.1, thick * 0.4, thick * 0.44]]);
        if (foot === 'hoof') lower.tube(toe, toe, [[0, -knee * 0.84, 0, thick * 0.4, thick * 0.42], [0, -knee, thick * 0.12, thick * 0.6, thick * 0.66]]);
        else if (foot === 'paw') {
          lower.ball(low, 0, -knee + thick * 0.34, thick * 0.35, thick * 0.72, thick * 0.36, thick * 0.95);
          for (const e of [-0.42, 0, 0.42]) lower.ball(toe, e * thick, -knee + thick * 0.2, thick * 1.18, thick * 0.13, thick * 0.12, thick * 0.24);
        } else for (const e of [-0.6, 0, 0.6]) lower.tube(low, low, [[0, -knee + thick * 0.5, 0, thick * 0.3, thick * 0.26], [e * thick, -knee + thick * 0.24, thick * 1.1, thick * 0.2, thick * 0.2], [e * thick * 1.5, -knee + 0.01, thick * 1.8, 0.004, 0.004]], { end: toe, round: 7 });
        hip.position.set(p.one ? 0 : s * (p.x ?? thick * 1.5), high, p.z);
        shin.position.y = -knee;
        hip.add(shin);
        this.trunk.add(hip);
        this.mesh(hip, upper);
        this.mesh(shin, lower);
        this.legs.push({ hip, shin, hind: p.hind, phase: (s > 0 ? 0 : Math.PI) + (p.hind ? 2.4 : 0) + (n % 2 && at.length > 2 ? 1.2 : 0) });
      }
    });
    return this;
  }
  /** A pair of wings: where they grow, how long and deep they are, and three colours from shoulder to tip. */
  wing(y: number, z: number, x: number, span: number, deep: number, hues: [number, number, number], bright = false): this {
    for (const s of [1, -1]) {
      const side = new THREE.Group(),
        turn = new THREE.Group(),
        c = new Clay();
      side.position.set(s * x, y, z);
      side.scale.x = s;
      side.add(turn);
      c.tube(hues[0], hues[0], [[0, 0, 0, 0.07, 0.05], [span * 0.35, 0.05, 0.1, 0.09, 0.05], [span * 0.72, 0.02, 0.02, 0.05, 0.035], [span * 0.92, 0, -deep * 0.2, 0.01, 0.01]], { cross: true, round: 8 });
      for (const [row, n, long, wide] of [[1, 11, 1, 0.1], [0, 9, 0.55, 0.1]] as const)
        for (let i = 0; i < n; i++) {
          const u = (i + 0.4) / n,
            from = span * (0.04 + 0.8 * u),
            out = u ** 2 * deep * 0.85,
            l = deep * long * (0.72 + 0.3 * Math.sin(u * 2.6));
          c.plume(hues[row], hues[row + 1], [from, 0.02 - row * 0.02, 0.03], [from + out, -0.03 - row * 0.02, 0.03 - l * (1 - 0.35 * u * u)], wide * (span / 1.6));
        }
      const lie = this.mesh(turn, c, bright);
      this.wings.push({ turn, lie });
      this.trunk.add(side);
    }
    return this;
  }
  /** Anansi's: eight of them, high at the knee. */
  crawl(): this {
    this.spider = true;
    for (let i = 0; i < 8; i++) {
      const s = i % 2 ? -1 : 1,
        a = (0.55 + Math.floor(i / 2) * 0.68) * s,
        hip = new THREE.Group(),
        shin = new THREE.Group();
      hip.position.set(Math.sin(a) * 0.26, 0.62, 0.12 + Math.cos(a) * 0.26);
      hip.rotation.y = a;
      this.mesh(hip, new Clay().tube(0x3a2418, 0x6a4428, [[0, 0, 0, 0.05, 0.05], [0, 0.32, 0.34, 0.06, 0.06], [0, 0.52, 0.62, 0.04, 0.04]], { bands: 5, round: 8 }));
      shin.position.set(0, 0.52, 0.62);
      this.mesh(shin, new Clay().tube(0x3a2418, 0x3a2418, [[0, 0, 0, 0.042, 0.042], [0, -0.5, 0.3, 0.034, 0.034], [0, -1.12, 0.42, 0.012, 0.012]], { bands: 6, round: 8, end: 0xe0a63a }));
      hip.add(shin);
      this.trunk.add(hip);
      this.legs.push({ hip, shin, hind: false, phase: (i % 4 < 2 ? 0 : Math.PI) + (i % 2) * Math.PI });
    }
    return this;
  }

  /** `to`: which way somebody close by is, from where it faces, or null. */
  update(dt: number, t: number, speed: number, up: number, to: number | null, calm: boolean): void {
    const go = Math.min(1, speed / 1.2),
      air = up > 0.05,
      ease = (k: number): number => 1 - Math.exp(-k * dt);
    this.stride += dt * speed * 3.4;
    const want = to === null ? (calm ? 0 : 0.35 * Math.sin(t * 0.4) * Math.sin(t * 0.13)) : Math.max(-1.05, Math.min(1.05, to));
    this.look += (want - this.look) * ease(4);
    this.head.rotation.set(calm ? 0 : 0.035 * Math.sin(t * 1.3), this.look, -this.look * 0.12, 'YXZ');
    this.trunk.position.y = (calm ? 0 : 0.012 * Math.sin(t * 1.7)) + (air ? 0 : 0.03 * go * Math.abs(Math.sin(this.stride)));
    this.tails.forEach((g, i) => (g.rotation.set(calm ? 0 : 0.06 * Math.sin(t * 1.1 + i), (g.userData.ry as number) + (calm ? 0 : (0.16 + 0.1 * go) * Math.sin(t * 1.5 + i * 0.5)), 0)));
    for (const l of this.legs) {
      const a = Math.sin(this.stride + l.phase),
        lift = Math.max(0, Math.cos(this.stride + l.phase));
      if (this.spider) {
        l.hip.rotation.x = -0.28 * go * lift;
        l.shin.rotation.x = 0.12 * go * a;
      } else {
        l.hip.rotation.x = air ? (l.hind ? 0.7 : -0.5) : -0.5 * go * a;
        l.shin.rotation.x = air ? (l.hind ? 0.5 : 1.1) : (l.hind ? 0.55 : 0.7) * go * lift;
      }
    }
    this.open += (+air - this.open) * ease(5);
    const o = this.open,
      beat = calm ? 0.2 : Math.sin(t * this.beat);
    for (const { turn, lie } of this.wings) {
      // shut, the wing lies back along the side with its feathers hanging; open, it beats
      turn.rotation.set(0, 1.32 * (1 - o), o * (0.15 + 0.62 * beat) + (1 - o) * 0.1, 'YXZ');
      turn.scale.x = 0.72 + 0.28 * o;
      lie.rotation.x = -1.2 * (1 - o);
    }
  }
  dispose(): void {
    this.group.removeFromParent();
    this.owned.forEach((g) => g.dispose());
  }
}

const four = (front: number, back: number, x?: number): { z: number; hind: boolean; x?: number }[] => [{ z: front, hind: false, x }, { z: back, hind: true, x }];

// ── heads: each on its own neck, which begins at nothing ───────────────────
const horse = (hue: number, under: number, mane: number, k = 1): Clay => {
  const c = new Clay();
  c.tube(hue, hue, [[0, -0.2, -0.22, 0.2 * k, 0.33 * k], [0, 0.12, 0.08, 0.15 * k, 0.27 * k], [0, 0.36, 0.34, 0.11 * k, 0.19 * k], [0, 0.47, 0.5, 0.09 * k, 0.12 * k]]);
  c.shift(-0.21, 0.14);
  c.tube(hue, under, [[0, 0.72, 0.27, 0.06 * k, 0.07 * k], [0, 0.66, 0.42, 0.112 * k, 0.15 * k], [0, 0.52, 0.64, 0.08 * k, 0.1 * k], [0, 0.4, 0.84, 0.07 * k, 0.078 * k], [0, 0.37, 0.9, 0.035, 0.035]], { end: under });
  c.pair((s) => c.tube(hue, hue, [[s * 0.055, 0.76, 0.33, 0.028, 0.02], [s * 0.07, 0.85, 0.33, 0.026, 0.016], [s * 0.065, 0.93, 0.345, 0.004, 0.004]], { round: 7 }));
  c.pair((s) => c.ball(0x241712, s * 0.04, 0.41, 0.89, 0.014)).eyes(0.096 * k, 0.665, 0.49, 0.03);
  for (let i = 0; i < 11; i++) {
    const u = i / 10;
    c.plume(mane, mane, [0, 0.2 + u * 0.6, -0.42 + u * 0.78], [(0.16 - 0.06 * u) * (i % 2 ? 1 : -1) * k, -0.1 + u * 0.62, -0.5 + u * 0.72], 0.075, 1);
  }
  return c;
};
const eagle = (hue: number, beak: number, eye: number): Clay => {
  const c = new Clay();
  c.tube(hue, hue, [[0, -0.16, -0.1, 0.2, 0.26], [0, 0.18, 0.06, 0.15, 0.17], [0, 0.42, 0.16, 0.125, 0.13]]);
  c.ball(hue, 0, 0.5, 0.22, 0.135, 0.13, 0.16);
  c.tube(beak, beak, [[0, 0.51, 0.32, 0.075, 0.075], [0, 0.51, 0.42, 0.055, 0.06], [0, 0.45, 0.51, 0.03, 0.032], [0, 0.37, 0.52, 0.004, 0.004]], { end: 0x3a2c20 });
  c.pair((s) => {
    c.ball(hue, s * 0.085, 0.575, 0.28, 0.05, 0.022, 0.08);
    c.plume(hue, 0x5a3a20, [s * 0.08, 0.58, 0.16], [s * 0.12, 0.76, 0.06], 0.035);
  });
  c.eyes(0.115, 0.535, 0.3, 0.026, eye);
  for (let i = 0; i < 16; i++) {
    const a = i * 0.393;
    c.plume(hue, hue, [Math.sin(a) * 0.12, 0.3, 0.1 + Math.cos(a) * 0.12], [Math.sin(a) * 0.24, 0.0, 0.02 + Math.cos(a) * 0.24], 0.06, 0);
  }
  return c;
};
/** A great cat's head, with curls or a mane. */
const lion = (hue: number, muzzle: number, mane: number, curls: number): Clay => {
  const c = new Clay();
  c.tube(hue, hue, [[0, -0.14, -0.14, 0.24, 0.28], [0, 0.12, 0.06, 0.2, 0.22], [0, 0.26, 0.18, 0.17, 0.17]]);
  c.ball(hue, 0, 0.33, 0.26, 0.2, 0.19, 0.2).ball(muzzle, 0, 0.26, 0.43, 0.125, 0.09, 0.11).ball(0x2a1a16, 0, 0.315, 0.525, 0.045, 0.03, 0.025).ball(muzzle, 0, 0.18, 0.4, 0.085, 0.045, 0.085);
  c.pair((s) => {
    c.ball(hue, s * 0.09, 0.435, 0.38, 0.07, 0.035, 0.055);
    c.ball(hue, s * 0.17, 0.5, 0.2, 0.06, 0.07, 0.03);
  }).eyes(0.09, 0.385, 0.425, 0.032);
  for (let i = 0; i < curls; i++) {
    const a = (i / curls) * Math.PI * 2,
      r = i % 2 ? 0.27 : 0.22;
    c.ball(mane, Math.sin(a) * r, 0.3 + Math.cos(a) * r, 0.1 - (i % 2) * 0.09, 0.085, 0.085, 0.09);
  }
  return c;
};
const person = (skin: number): Clay =>
  new Clay()
    .tube(skin, skin, [[0, -0.1, -0.05, 0.2, 0.22], [0, 0.12, 0.05, 0.11, 0.12], [0, 0.26, 0.1, 0.1, 0.1]])
    .ball(skin, 0, 0.42, 0.13, 0.145, 0.185, 0.155).ball(skin, 0, 0.32, 0.18, 0.1, 0.085, 0.1)
    .tube(skin, skin, [[0, 0.47, 0.265, 0.012, 0.012], [0, 0.4, 0.305, 0.024, 0.022], [0, 0.375, 0.28, 0.02, 0.014]], { round: 8 })
    .tube(0x8a4a3a, 0x8a4a3a, [[-0.045, 0.322, 0.262, 0.004, 0.004], [0, 0.318, 0.28, 0.011, 0.014], [0.045, 0.322, 0.262, 0.004, 0.004]], { cross: true, round: 6 })
    .pair(() => undefined).eyes(0.055, 0.435, 0.262, 0.021);

/** The body of a bird that stands: breast, back, legs and neck are the caller's to colour. */
const bird = (m: FabledModel, k: number, back: number, breast: number, leg: number): FabledModel =>
  m.body(new Clay().tube(back, breast, [[0, 1.0 * k, 0.42 * k, 0.05, 0.05], [0, 1.02 * k, 0.26 * k, 0.24 * k, 0.27 * k], [0, 0.92 * k, -0.08 * k, 0.27 * k, 0.28 * k], [0, 0.86 * k, -0.42 * k, 0.14 * k, 0.13 * k], [0, 0.88 * k, -0.6 * k, 0.03, 0.03]]))
    .walk([{ z: 0.02, hind: false, x: 0.13 * k }], 0.74 * k, 0.072 * k, breast, leg, 'claw', 0x2a2018);
const birdHead = (hue: number, throat: number, beak: number, crest: number, tip: number, k: number, bend = 0.16): Clay => {
  const c = new Clay();
  c.tube(hue, throat, [[0, -0.12 * k, -0.08 * k, 0.17 * k, 0.17 * k], [0, 0.12 * k, bend * k, 0.125 * k, 0.12 * k], [0, 0.28 * k, 0.1 * k, 0.09 * k, 0.09 * k], [0, 0.4 * k, 0.14 * k, 0.085 * k, 0.085 * k]]);
  c.shift(-0.24 * k, 0.03 * k);
  c.ball(hue, 0, 0.68 * k, 0.17 * k, 0.112 * k, 0.11 * k, 0.135 * k);
  c.tube(beak, beak, [[0, 0.68 * k, 0.26 * k, 0.04 * k, 0.045 * k], [0, 0.665 * k, 0.36 * k, 0.022 * k, 0.026 * k], [0, 0.62 * k, 0.42 * k, 0.003, 0.003]]);
  c.eyes(0.094 * k, 0.71 * k, 0.225 * k, 0.024 * k);
  for (let i = -2; i <= 2; i++) c.plume(crest, tip, [i * 0.016 * k, 0.76 * k, 0.12 * k], [i * 0.07 * k, (1.04 - Math.abs(i) * 0.05) * k, (-0.1 - Math.abs(i) * 0.02) * k], 0.032 * k, 0);
  return c;
};
/** Long feathers behind, spread or hanging. */
const train = (hues: number[], ends: number[], n: number, long: number, spread: number, rise: number, wide = 0.08): Clay => {
  const c = new Clay();
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0,
      l = long * (1 - 0.25 * u * u) * (0.85 + 0.15 * ((i * 0.618) % 1));
    c.tube(hues[i % hues.length], hues[i % hues.length], [[u * 0.05, 0, 0, 0.03, 0.02], [u * spread * 0.45, rise * 0.7, -l * 0.35, wide * 0.8, 0.02], [u * spread * 0.85, rise, -l * 0.72, wide, 0.02], [u * spread, rise * 0.55, -l, 0.01, 0.01]], { end: ends[i % ends.length], round: 6 });
    c.ball(ends[i % ends.length], u * spread * 0.92, rise * 0.84, -l * 0.84, wide * 0.95, 0.024, wide * 1.25);
  }
  return c;
};

const MAKE: Partial<Record<FabledKind, (m: FabledModel) => void>> = {
  griffin(m) {
    m.body(new Clay().tube(0xc48a42, 0xe0b878, [[0, 1.12, 0.72, 0.16, 0.2], [0, 1.1, 0.45, 0.29, 0.34], [0, 1.1, 0, 0.25, 0.28], [0, 1.12, -0.45, 0.25, 0.28], [0, 1.1, -0.72, 0.1, 0.13]]))
      .walk([{ z: 0.48, hind: false }], 1.02, 0.115, 0xc48a42, 0xe0a83a, 'claw', 0x2a1c12)
      .walk([{ z: -0.5, hind: true }], 1.02, 0.13, 0xc48a42, 0xc89250, 'paw', 0x2a1c12)
      .crown(1.28, 0.6, eagle(0xc4b8a0, 0xe8a828, 0xc87a10))
      .wing(1.3, 0.36, 0.2, 1.9, 0.95, [0x8a5a2c, 0x6d4420, 0x3a2414])
      .tail(1.14, -0.72, new Clay().tube(0xc48a42, 0xc48a42, [[0, 0, 0, 0.05, 0.05], [0, -0.3, -0.28, 0.035, 0.035], [0, -0.35, -0.62, 0.03, 0.03], [0, -0.12, -0.85, 0.028, 0.028]]).ball(0x5a3418, 0, -0.06, -0.92, 0.075, 0.1, 0.12));
  },
  sphinx(m) {
    const head = person(0xb8814e);
    // the striped cloth of a king
    head.ball(0x2f5aa0, 0, 0.5, 0.06, 0.185, 0.16, 0.17);
    head.pair((s) => { for (let i = 0; i < 7; i++) head.ball(i % 2 ? 0xe8b83a : 0x2f5aa0, s * (0.165 + i * 0.012), 0.5 - i * 0.075, 0.08 + i * 0.012, 0.06, 0.045, 0.085); });
    head.tube(0xe8b83a, 0xe8b83a, [[-0.15, 0.56, 0.16, 0.02, 0.02], [0, 0.585, 0.245, 0.024, 0.024], [0.15, 0.56, 0.16, 0.02, 0.02]], { cross: true, round: 8 });
    head.tube(0xe8b83a, 0xe8b83a, [[0, 0.58, 0.25, 0.02, 0.02], [0, 0.66, 0.3, 0.03, 0.018], [0, 0.7, 0.29, 0.005, 0.005]], { round: 8 });
    head.tube(0x2f5aa0, 0x2f5aa0, [[0, 0.24, 0.25, 0.022, 0.022], [0, 0.12, 0.28, 0.028, 0.028], [0, 0.07, 0.29, 0.02, 0.02]], { bands: 6, round: 8 });
    m.body(new Clay().tube(0xd2a760, 0xe6c98e, [[0, 1.02, 0.74, 0.14, 0.18], [0, 1.0, 0.45, 0.28, 0.33], [0, 1.0, 0, 0.24, 0.27], [0, 1.02, -0.45, 0.26, 0.29], [0, 1, -0.74, 0.1, 0.12]]).tube(0xe8b83a, 0x2f8f8a, [[0, 1.3, 0.42, 0.22, 0.1], [0, 1.12, 0.72, 0.24, 0.1], [0, 0.94, 0.8, 0.12, 0.05]], { bands: 7 }))
      .walk(four(0.48, -0.5), 0.94, 0.13, 0xd2a760, 0xd8b06c, 'paw', 0x4a3420)
      .crown(1.24, 0.56, head)
      .tail(1.06, -0.72, new Clay().tube(0xd2a760, 0xd2a760, [[0, 0, 0, 0.05, 0.05], [0, -0.32, -0.2, 0.035, 0.035], [0.12, -0.42, -0.5, 0.03, 0.03], [0.1, -0.18, -0.7, 0.028, 0.028]]).ball(0x6a4424, 0.09, -0.12, -0.74, 0.065, 0.09, 0.09));
  },
  phoenix(m) {
    bird(m, 1.15, 0xc8321e, 0xf0a02c, 0xd88a28)
      .crown(1.3, 0.34, birdHead(0xd83c1e, 0xf6b83a, 0xf0c850, 0xffc23a, 0xfff0a8, 1.15))
      .wing(1.24, 0.26, 0.2, 1.7, 0.95, [0xd83c1e, 0xf07a1e, 0xffc83a])
      .tail(1.02, -0.62, train([0xd8381e, 0xf08a24], [0xffd24a], 7, 1.9, 0.75, 0.22, 0.09));
  },
  pegasus(m) {
    m.body(new Clay().tube(0xcfc9c0, 0xb8b2ae, [[0, 1.32, 0.74, 0.12, 0.17], [0, 1.28, 0.48, 0.27, 0.33], [0, 1.26, 0, 0.29, 0.32], [0, 1.3, -0.46, 0.29, 0.32], [0, 1.3, -0.74, 0.12, 0.17]]))
      .walk(four(0.5, -0.54), 1.22, 0.105, 0xcfc9c0, 0xbab4ac, 'hoof', 0xc8a24a)
      .crown(1.5, 0.6, horse(0xcfc9c0, 0xb8a4a0, 0xd8cfb8))
      .wing(1.5, 0.34, 0.2, 2.1, 1.05, [0xd0ccc6, 0xc2c0c0, 0x7f96b8])
      .tail(1.42, -0.74, hairTail(0xd8cfb8, 0xc0b69c));
  },
  qilin(m) {
    const head = horse(0x3f9a86, 0xe8d09a, 0xe8802c, 0.95);
    head.pair((s) => {
      head.tube(0xe8c070, 0xe8c070, [[s * 0.05, 0.78, 0.36, 0.024, 0.024], [s * 0.12, 0.98, 0.24, 0.02, 0.02], [s * 0.2, 1.16, 0.22, 0.006, 0.006]], { round: 7 });
      head.tube(0xe8c070, 0xe8c070, [[s * 0.11, 0.95, 0.26, 0.016, 0.016], [s * 0.11, 1.06, 0.36, 0.005, 0.005]], { round: 6 });
      head.tube(0xf0d8a0, 0xf0d8a0, [[s * 0.05, 0.42, 0.86, 0.012, 0.012], [s * 0.2, 0.38, 0.9, 0.009, 0.009], [s * 0.28, 0.26, 0.8, 0.003, 0.003]], { round: 6 });
    });
    head.plume(0xe8802c, 0xf6c060, [0, 0.34, 0.8], [0, 0.1, 0.78], 0.05, 1);
    const body = new Clay().tube(0x3f9a86, 0xf0dca8, [[0, 1.12, 0.66, 0.11, 0.15], [0, 1.1, 0.42, 0.24, 0.28], [0, 1.1, 0, 0.23, 0.25], [0, 1.12, -0.42, 0.24, 0.27], [0, 1.12, -0.66, 0.1, 0.13]]);
    scales(body, 0x2c7a72, 0x74c4a0, 1.1, 0.25, 0.26, 0.5);
    for (let i = 0; i < 8; i++) body.plume(0xe8802c, 0xf6c060, [0, 1.35, 0.46 - i * 0.13], [0, 1.52, 0.32 - i * 0.13], 0.05, 1);
    m.body(body).walk(four(0.44, -0.46), 1.05, 0.09, 0x3f9a86, 0xe8c888, 'hoof', 0x7a4a2a).crown(1.28, 0.54, head).tail(1.2, -0.66, hairTail(0xe8802c, 0xf6c060));
    for (const [z, y] of [[0.44, 0.3], [-0.46, 0.3]]) m.body(new Clay().pair(() => undefined).plume(0xf08a30, 0xffd070, [0.14, y, z], [0.16, y + 0.34, z - 0.22], 0.05, 1).plume(0xf08a30, 0xffd070, [-0.14, y, z], [-0.16, y + 0.34, z - 0.22], 0.05, 1));
  },
  kitsune(m) {
    const head = foxHead(0xc4bcae, 0xcfc8bc, 0xd8402c);
    m.body(new Clay().tube(0xc4bcae, 0xcfc8bc, [[0, 0.64, 0.44, 0.08, 0.1], [0, 0.62, 0.28, 0.15, 0.18], [0, 0.62, 0, 0.13, 0.14], [0, 0.64, -0.28, 0.14, 0.16], [0, 0.64, -0.44, 0.06, 0.07]]).ball(0xcfc8bc, 0, 0.6, 0.4, 0.11, 0.15, 0.1).tube(0xc8321e, 0xc8321e, [[0, 0.88, 0.34, 0.09, 0.03], [0, 0.76, 0.47, 0.13, 0.03], [0, 0.6, 0.5, 0.07, 0.03]]))
      .walk(four(0.28, -0.32, 0.085), 0.58, 0.056, 0xc4bcae, 0x2c2624, 'paw', 0x1a1412)
      .crown(0.76, 0.38, head);
    // nine, in a fan
    for (let i = 0; i < 9; i++) {
      const u = i / 4 - 1,
        rise = 0.86 - 0.5 * Math.abs(u) + (i % 2) * 0.05;
      m.tail(0.7, -0.42, new Clay().tube(0xc4bcae, 0xcfc8bc, [[0, 0, 0, 0.03, 0.03], [0, rise * 0.45, -0.34, 0.085, 0.085], [0, rise * 0.95, -0.6, 0.12, 0.12], [0, rise * 1.32, -0.68, 0.075, 0.075], [0, rise * 1.55, -0.62, 0.005, 0.005]], { end: 0xe2582c }), -u * 1.15);
    }
  },
  haetae(m) {
    const head = lion(0x4f86b0, 0xe8dcc0, 0xe0a83a, 14);
    head.tube(0xe8c868, 0xe8c868, [[0, 0.5, 0.3, 0.035, 0.035], [0, 0.66, 0.34, 0.025, 0.025], [0, 0.76, 0.42, 0.004, 0.004]], { round: 8 });
    head.pair((s) => head.tube(0xffffff, 0xffffff, [[s * 0.07, 0.23, 0.5, 0.016, 0.016], [s * 0.075, 0.15, 0.52, 0.003, 0.003]], { round: 6 }));
    head.ball(0xe8b83a, 0, -0.08, 0.26, 0.07);
    const body = new Clay().tube(0x4f86b0, 0xe8dcc0, [[0, 0.88, 0.6, 0.18, 0.2], [0, 0.86, 0.38, 0.32, 0.34], [0, 0.84, 0, 0.29, 0.3], [0, 0.86, -0.38, 0.3, 0.31], [0, 0.86, -0.6, 0.12, 0.14]]);
    scales(body, 0x35648c, 0x86b4cc, 0.85, 0.31, 0.32, 0.44);
    m.body(body).walk(four(0.38, -0.4), 0.8, 0.15, 0x4f86b0, 0x5f94b8, 'paw', 0xf0e6c8).crown(1.1, 0.46, head)
      .tail(0.98, -0.58, new Clay().tube(0xe0a83a, 0xe0a83a, [[0, 0, 0, 0.07, 0.07], [0, 0.26, -0.18, 0.13, 0.13], [0, 0.52, -0.14, 0.1, 0.1], [0, 0.72, -0.02, 0.01, 0.01]], { end: 0xf4d480 }));
  },
  sleipnir(m) {
    m.body(new Clay().tube(0x8d95a0, 0xa9afb6, [[0, 1.42, 0.86, 0.13, 0.18], [0, 1.38, 0.56, 0.31, 0.37], [0, 1.36, 0, 0.32, 0.35], [0, 1.4, -0.54, 0.33, 0.36], [0, 1.4, -0.86, 0.13, 0.18]]))
      .walk([{ z: 0.66, hind: false }, { z: 0.34, hind: false, x: 0.24 }, { z: -0.34, hind: true, x: 0.24 }, { z: -0.66, hind: true }], 1.32, 0.115, 0x8d95a0, 0x5c636e, 'hoof', 0x23262c)
      .crown(1.62, 0.7, horse(0x8d95a0, 0x5c636e, 0xdfe6ee, 1.12))
      .tail(1.54, -0.84, hairTail(0xdfe6ee, 0xaab6c4));
  },
  cusith(m) {
    const head = foxHead(0x24482c, 0x466a42, 0x152e1c, 1.75);
    const body = new Clay().tube(0x24482c, 0x3c5e3c, [[0, 1.08, 0.78, 0.15, 0.17], [0, 1.04, 0.5, 0.28, 0.34], [0, 1.06, 0, 0.22, 0.25], [0, 1.08, -0.5, 0.23, 0.26], [0, 1.08, -0.78, 0.09, 0.11]]);
    // long rough hair along the back, the breast and the flanks
    for (let i = 0; i < 64; i++) {
      const z = 0.72 - (i / 63) * 1.45,
        a = -1.7 + ((i * 0.618) % 1) * 3.4,
        r = z > 0.2 ? 0.3 : 0.23;
      body.plume(i % 3 ? 0x20422a : 0x345a38, 0x152e1c, [Math.sin(a) * r, 1.07 + Math.cos(a) * r, z], [Math.sin(a) * (r + 0.1), 0.98 + Math.cos(a) * (r + 0.02), z - 0.24], 0.05, Math.abs(a) > 0.8 ? 1 : 0);
    }
    m.body(body).walk(four(0.52, -0.56, 0.17), 1.02, 0.1, 0x24482c, 0x1d3a26, 'paw', 0x12180f).crown(1.28, 0.66, head)
      // (plaited, as they say, and laid over the back)
      .tail(1.16, -0.76, new Clay().tube(0x20422a, 0x20422a, [[0, 0, 0, 0.07, 0.07], [0, 0.34, -0.26, 0.1, 0.1], [0, 0.62, -0.08, 0.09, 0.09], [0, 0.6, 0.2, 0.05, 0.05], [0, 0.5, 0.34, 0.01, 0.01]], { bands: 12 }));
  },
  simurgh(m) {
    const head = birdHead(0x2f7f8c, 0xe8b04a, 0xe8c060, 0xc8405a, 0xf0b84a, 1.5, 0.22);
    head.pair((s) => head.plume(0x2f7f8c, 0x8a4a9a, [s * 0.1, 1.08, 0.2], [s * 0.2, 1.26, 0.04], 0.05, 0));
    bird(m, 1.5, 0x2f7f8c, 0xe8b04a, 0xb8762c).crown(1.68, 0.42, head)
      .wing(1.6, 0.34, 0.26, 2.7, 1.35, [0x2f7f8c, 0x8a4a9a, 0xe8a83c])
      .tail(1.32, -0.8, train([0xc8405a, 0x2f7f8c, 0x8a4a9a], [0xf0b84a, 0x6fd0b8], 9, 2.8, 1.25, 0.42, 0.13));
  },
  yali(m) {
    const head = lion(0xb06a4a, 0xc88a64, 0xe0b450, 16);
    // the trunk, curled up at its end, and tusks
    head.tube(0xb06a4a, 0xd09a78, [[0, 0.33, 0.44, 0.095, 0.1], [0, 0.24, 0.62, 0.08, 0.085], [0, -0.02, 0.72, 0.062, 0.066], [0, -0.22, 0.76, 0.05, 0.053], [0, -0.3, 0.9, 0.042, 0.044], [0, -0.18, 1.0, 0.034, 0.036]], { bands: 18 });
    head.pair((s) => {
      head.tube(0xf6eed8, 0xf6eed8, [[s * 0.1, 0.22, 0.46, 0.03, 0.03], [s * 0.15, 0.12, 0.62, 0.024, 0.024], [s * 0.14, 0.2, 0.76, 0.004, 0.004]], { round: 8 });
      head.tube(0xe0b450, 0xe0b450, [[s * 0.1, 0.5, 0.22, 0.035, 0.035], [s * 0.2, 0.66, 0.14, 0.026, 0.026], [s * 0.18, 0.8, 0.2, 0.004, 0.004]], { round: 8 });
    });
    const body = new Clay().tube(0xb06a4a, 0xd09a78, [[0, 1.12, 0.66, 0.18, 0.22], [0, 1.08, 0.42, 0.31, 0.36], [0, 1.06, 0, 0.24, 0.27], [0, 1.08, -0.44, 0.27, 0.3], [0, 1.08, -0.68, 0.11, 0.13]]);
    // temple jewels: garlands over the breast and the back
    for (const [z, r] of [[0.5, 0.35], [0.12, 0.29], [-0.3, 0.29]]) for (let i = 0; i < 15; i++) { const a = -2.2 + (i / 14) * 4.4; body.ball(i % 3 ? 0xe8b83a : 0xc02c3a, Math.sin(a) * r, 1.08 + Math.cos(a) * (r + 0.03), z, 0.03); }
    m.body(body).walk(four(0.44, -0.48), 1.0, 0.135, 0xb06a4a, 0xb87450, 'paw', 0xf0e0b8).crown(1.3, 0.52, head)
      .tail(1.18, -0.66, new Clay().tube(0xb06a4a, 0xb06a4a, [[0, 0, 0, 0.055, 0.055], [0, 0.1, -0.3, 0.04, 0.04], [0, 0.5, -0.38, 0.035, 0.035], [0, 0.76, -0.2, 0.03, 0.03]]).ball(0xe0b450, 0, 0.84, -0.14, 0.09, 0.13, 0.09));
  },
  lamassu(m) {
    const head = person(0xb58a62);
    // the tall crown with three pairs of horns, and a beard in rows of curls
    head.tube(0xd8b45a, 0xd8b45a, [[0, 0.5, 0.1, 0.165, 0.165], [0, 0.66, 0.1, 0.17, 0.17], [0, 0.86, 0.1, 0.18, 0.18], [0, 0.9, 0.1, 0.12, 0.12]], { bands: 9, round: 16 });
    head.pair((s) => { for (let i = 0; i < 3; i++) head.tube(0xf0e0b0, 0xf0e0b0, [[s * 0.17, 0.52 + i * 0.09, 0.06, 0.02, 0.02], [s * 0.14, 0.52 + i * 0.09, 0.24, 0.02, 0.02], [s * 0.03, 0.57 + i * 0.09, 0.285, 0.005, 0.005]], { round: 7 }); });
    for (let j = 0; j < 6; j++) for (let i = -2; i <= 2; i++) head.ball(0x2e2420, i * (0.05 - j * 0.002), 0.285 - j * 0.062, 0.235 - Math.abs(i) * 0.022 + j * 0.006, 0.032, 0.036, 0.036);
    head.pair((s) => { for (let j = 0; j < 5; j++) head.ball(0x2e2420, s * 0.16, 0.47 - j * 0.07, 0.06, 0.05, 0.045, 0.07); });
    m.body(new Clay().tube(0xb09a7c, 0xcdbb9c, [[0, 1.42, 0.88, 0.18, 0.22], [0, 1.38, 0.58, 0.36, 0.42], [0, 1.36, 0, 0.35, 0.38], [0, 1.4, -0.56, 0.35, 0.39], [0, 1.4, -0.88, 0.14, 0.18]]))
      .walk([{ z: 0.62, hind: false }, { z: -0.6, hind: true }], 1.3, 0.15, 0xb09a7c, 0xa08a6c, 'hoof', 0x4a3c2c)
      // (the fifth, which is only there for whoever looks from the side)
      .walk([{ z: 0.2, hind: false, one: true }], 1.3, 0.13, 0xb09a7c, 0xa08a6c, 'hoof', 0x4a3c2c)
      .crown(1.72, 0.66, head).wing(1.66, 0.4, 0.28, 2.1, 1.1, [0xc8a860, 0x8a7458, 0x5f8f9a])
      .tail(1.5, -0.86, new Clay().tube(0xb09a7c, 0xb09a7c, [[0, 0, 0, 0.05, 0.05], [0, -0.4, -0.12, 0.035, 0.035], [0, -0.85, -0.1, 0.03, 0.03]]).ball(0x2e2420, 0, -0.95, -0.1, 0.07, 0.15, 0.07));
  },
  anansi(m) {
    const body = new Clay().tube(0x4a2e1c, 0x8a5a30, [[0, 0.66, 0.36, 0.1, 0.1], [0, 0.66, 0.14, 0.25, 0.2], [0, 0.66, -0.08, 0.12, 0.12]]);
    body.tube(0x4a2e1c, 0x7a4c28, [[0, 0.68, -0.08, 0.08, 0.08], [0, 0.82, -0.34, 0.34, 0.31], [0, 0.84, -0.7, 0.33, 0.3], [0, 0.76, -0.98, 0.04, 0.04]]);
    // the strips of a kente cloth across his back: gold, green, red
    [0xe8b02c, 0x2f8a4a, 0xc0302c, 0xe8b02c, 0x2f8a4a].forEach((c, i) => body.tube(c, c, [[-0.32, 0.9, -0.3 - i * 0.09, 0.035, 0.012], [0, 1.155, -0.3 - i * 0.09, 0.035, 0.012], [0.32, 0.9, -0.3 - i * 0.09, 0.035, 0.012]], { cross: true, round: 6, bands: 7 }));
    const head = new Clay().ball(0x5a3822, 0, 0.06, 0.1, 0.17, 0.15, 0.15);
    head.pair((s) => {
      head.ball(0xfff6e0, s * 0.07, 0.1, 0.22, 0.055).ball(0x1a120e, s * 0.07, 0.1, 0.268, 0.028);
      head.ball(0x1a120e, s * 0.15, 0.15, 0.13, 0.026).ball(0x1a120e, s * 0.05, 0.2, 0.17, 0.02);
      head.tube(0x3a2418, 0x3a2418, [[s * 0.06, -0.02, 0.22, 0.035, 0.035], [s * 0.07, -0.1, 0.27, 0.022, 0.022], [s * 0.03, -0.15, 0.25, 0.004, 0.004]], { round: 7 });
    }).tube(0x2a1a10, 0x2a1a10, [[-0.07, 0.015, 0.232, 0.005, 0.005], [0, -0.015, 0.252, 0.009, 0.009], [0.07, 0.015, 0.232, 0.005, 0.005]], { cross: true, round: 6 });
    m.body(body).crown(0.7, 0.36, head).crawl();
  },
  ahuizotl(m) {
    const head = foxHead(0x23262e, 0x3a3f4a, 0x23262e, 1.05);
    const body = new Clay().tube(0x23262e, 0x434956, [[0, 0.56, 0.5, 0.08, 0.1], [0, 0.52, 0.32, 0.16, 0.18], [0, 0.54, 0, 0.15, 0.16], [0, 0.56, -0.34, 0.16, 0.17], [0, 0.56, -0.5, 0.07, 0.08]]);
    for (let i = 0; i < 40; i++) {
      const a = -1.3 + ((i * 0.618) % 1) * 2.6,
        z = 0.44 - (i / 39) * 0.9;
      body.tube(0x23262e, 0x23262e, [[Math.sin(a) * 0.14, 0.55 + Math.cos(a) * 0.15, z, 0.018, 0.018], [Math.sin(a) * 0.21, 0.56 + Math.cos(a) * 0.23, z - 0.1, 0.002, 0.002]], { round: 5, end: 0x7ab0c0 });
    }
    // the tail that ends in a hand
    const tail = new Clay().tube(0x23262e, 0x434956, [[0, 0, 0, 0.06, 0.06], [0, 0.04, -0.34, 0.045, 0.045], [0, 0.4, -0.62, 0.038, 0.038], [0, 0.82, -0.5, 0.034, 0.034], [0, 0.98, -0.3, 0.034, 0.034]]);
    tail.ball(0x5a4a44, 0, 1.03, -0.23, 0.07, 0.04, 0.075);
    for (let i = -1; i <= 2; i++) tail.tube(0x5a4a44, 0x5a4a44, [[i * 0.033 - 0.016, 1.04, -0.17, 0.018, 0.018], [i * 0.042 - 0.02, 1.07, -0.08, 0.015, 0.015], [i * 0.045 - 0.022, 1.03, -0.01, 0.009, 0.009]], { round: 6 });
    tail.tube(0x5a4a44, 0x5a4a44, [[-0.06, 1.02, -0.24, 0.02, 0.02], [-0.13, 1.03, -0.19, 0.015, 0.015], [-0.15, 1.01, -0.13, 0.008, 0.008]], { round: 6 });
    m.body(body).walk(four(0.32, -0.34, 0.1), 0.5, 0.062, 0x23262e, 0x4a3c3a, 'paw', 0xb8a898).crown(0.66, 0.42, head).tail(0.62, -0.48, tail);
  },
  jackalope(m) {
    const head = new Clay().tube(0xa9845c, 0xe8dcc4, [[0, -0.06, -0.04, 0.09, 0.1], [0, 0.1, 0.05, 0.075, 0.08]]).ball(0xa9845c, 0, 0.17, 0.09, 0.085, 0.085, 0.11).ball(0xe8dcc4, 0, 0.14, 0.18, 0.05, 0.042, 0.045).ball(0x6a3a34, 0, 0.158, 0.222, 0.015, 0.011, 0.01).eyes(0.076, 0.195, 0.125, 0.021);
    head.pair((s) => {
      head.tube(0xa9845c, 0xe0b49c, [[s * 0.035, 0.24, 0.05, 0.02, 0.012], [s * 0.07, 0.4, 0.0, 0.036, 0.013], [s * 0.1, 0.56, -0.07, 0.004, 0.004]], { round: 8 });
      const horn = (a: [number, number, number], b: [number, number, number], r: number): unknown => head.tube(0x7a5a3a, 0x7a5a3a, [[...a, r, r], [...b, r * 0.4, r * 0.4]], { round: 6, end: 0xe8dcc0 });
      horn([s * 0.04, 0.24, 0.11], [s * 0.13, 0.44, 0.1], 0.015);
      horn([s * 0.13, 0.44, 0.1], [s * 0.12, 0.62, 0.14], 0.012);
      horn([s * 0.12, 0.42, 0.1], [s * 0.21, 0.55, 0.11], 0.01);
      horn([s * 0.09, 0.35, 0.105], [s * 0.11, 0.43, 0.2], 0.009);
    });
    m.body(new Clay().tube(0xa9845c, 0xe8dcc4, [[0, 0.32, 0.24, 0.07, 0.08], [0, 0.31, 0.12, 0.12, 0.13], [0, 0.35, -0.1, 0.15, 0.18], [0, 0.31, -0.28, 0.1, 0.11], [0, 0.3, -0.34, 0.03, 0.03]]))
      .walk([{ z: 0.16, hind: false, x: 0.07 }], 0.27, 0.036, 0xa9845c, 0xb8946c, 'paw', 0x3a2a1e)
      .walk([{ z: -0.18, hind: true, x: 0.11 }], 0.27, 0.062, 0xa9845c, 0xb8946c, 'paw', 0x3a2a1e)
      .crown(0.42, 0.2, head).tail(0.36, -0.32, new Clay().ball(0xfaf4e8, 0, 0.02, -0.03, 0.06));
  },
  sarimanok(m) {
    const head = birdHead(0xe8b020, 0xd83a5a, 0xf0a828, 0xd82c3a, 0x8a3ac0, 1.2, 0.1);
    head.ball(0xd82c3a, 0, 0.66, 0.36, 0.022, 0.06, 0.04);
    bird(m, 1.2, 0x1f9a6a, 0xe8b020, 0xe89a28).crown(1.36, 0.36, head)
      .wing(1.28, 0.28, 0.21, 1.5, 0.85, [0xd83a5a, 0x2a6ac8, 0xf0b428])
      .tail(1.06, -0.62, train([0xd82c3a, 0x2a6ac8, 0x1f9a6a, 0x8a3ac0], [0xf0b428, 0x3ac8c0], 9, 1.35, 0.7, 0.85, 0.1))
      // the fish it is always carved with, under one foot
      .body(new Clay().tube(0x4a9ac8, 0xe8f0f0, [[-0.16, 0.08, 0.5, 0.01, 0.02], [-0.16, 0.09, 0.34, 0.045, 0.075], [-0.16, 0.08, 0.12, 0.04, 0.065], [-0.16, 0.08, -0.04, 0.012, 0.02]]).plume(0x2a6ac8, 0xf0b428, [-0.16, 0.08, -0.02], [-0.16, 0.14, -0.2], 0.07, 1));
  },
  firebird(m) {
    bird(m, 1.05, 0xe86a14, 0xffb42c, 0xb87a28)
      .crown(1.18, 0.31, birdHead(0xf08018, 0xffc848, 0xe8c050, 0xff9a1e, 0xffe890, 1.05))
      .wing(1.12, 0.24, 0.18, 1.5, 0.85, [0xe85a10, 0xff9a1e, 0xffd850])
      // (each long feather is a lamp)
      .tail(0.94, -0.56, train([0xff8a14, 0xffa820], [0xffe27a], 9, 2.1, 1.35, 0.8, 0.1), 0, true);
  },
};
function hairTail(hue: number, end: number): Clay {
  const c = new Clay();
  for (let i = 0; i < 7; i++) {
    const u = i / 3 - 1;
    c.tube(hue, hue, [[u * 0.02, 0, 0, 0.035, 0.035], [u * 0.06, -0.12, -0.22, 0.05, 0.05], [u * 0.12, -0.52, -0.34 - 0.04 * Math.abs(u), 0.05, 0.05], [u * 0.14, -0.95 + 0.1 * Math.abs(u), -0.3, 0.005, 0.005]], { end, round: 6 });
  }
  return c;
}
function foxHead(hue: number, muzzle: number, ear: number, k = 1): Clay {
  const c = new Clay();
  c.tube(hue, muzzle, [[0, -0.1 * k, -0.08 * k, 0.12 * k, 0.13 * k], [0, 0.08 * k, 0.04 * k, 0.09 * k, 0.1 * k], [0, 0.17 * k, 0.1 * k, 0.085 * k, 0.09 * k]]);
  c.ball(hue, 0, 0.22 * k, 0.14 * k, 0.115 * k, 0.095 * k, 0.115 * k);
  c.tube(hue, muzzle, [[0, 0.21 * k, 0.18 * k, 0.085 * k, 0.07 * k], [0, 0.185 * k, 0.28 * k, 0.045 * k, 0.042 * k], [0, 0.175 * k, 0.37 * k, 0.024 * k, 0.024 * k]]).ball(0x1a1412, 0, 0.185 * k, 0.385 * k, 0.02 * k, 0.017 * k, 0.017 * k);
  c.pair((s) => {
    c.ball(muzzle, s * 0.075 * k, 0.18 * k, 0.16 * k, 0.055 * k, 0.05 * k, 0.07 * k);
    c.tube(hue, hue, [[s * 0.07 * k, 0.28 * k, 0.11 * k, 0.045 * k, 0.022 * k], [s * 0.085 * k, 0.37 * k, 0.095 * k, 0.032 * k, 0.016 * k], [s * 0.095 * k, 0.45 * k, 0.09 * k, 0.003, 0.003]], { round: 7, end: ear });
  }).eyes(0.066 * k, 0.24 * k, 0.225 * k, 0.018 * k, 0x2a1a0c);
  return c;
}
/** Rows of scales over a back and flanks. */
function scales(c: Clay, dark: number, light: number, y: number, w: number, h: number, far: number): void {
  for (let j = 0; j < 9; j++)
    for (let i = 0; i < 9; i++) {
      const a = -1.45 + ((i + (j % 2) * 0.5) / 8.5) * 2.9,
        z = far - (j / 8) * far * 2;
      c.ball((i + j) % 2 ? dark : light, Math.sin(a) * w * 0.985, y + Math.cos(a) * h * 0.985, z, 0.058, 0.058, 0.062);
    }
}
