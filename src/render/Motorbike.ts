import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** A slice across a body: how far along, how high its middle is, half its width and half its height. */
type Slice = [z: number, y: number, w: number, h: number];
type P3 = [number, number, number];
const REAR = -0.64,
  FRONT = 0.66,
  HUB = 0.31;
/** How far the front lifts in a rush. */
const REARED = 0.5;

/** A smooth, slightly squared body through slices from back to front. */
function loft(slices: Slice[], square = 2.6): THREE.BufferGeometry {
  const n = 22,
    p = 2 / square,
    at: number[] = [],
    tri: number[] = [];
  const bend = (v: number): number => Math.sign(v) * Math.abs(v) ** p;
  for (const [z, y, w, h] of slices) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    at.push(bend(Math.cos(a)) * w, y + bend(Math.sin(a)) * h, z);
  }
  for (let r = 0; r + 1 < slices.length; r++) for (let i = 0; i < n; i++) {
    const a = r * n + i,
      b = r * n + ((i + 1) % n);
    tri.push(a, b, a + n, b, b + n, a + n);
  }
  for (const [r, out] of [[0, false], [slices.length - 1, true]] as const) {
    const c = at.length / 3;
    at.push(0, slices[r][1], slices[r][0]);
    for (let i = 0; i < n; i++) {
      const a = r * n + i,
        b = r * n + ((i + 1) % n);
      if (out) tri.push(c, a, b);
      else tri.push(c, b, a);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(tri);
  g.computeVertexNormals();
  return g;
}
/** A panel seen from the side, `x` out from the middle. Points are [along, up]. */
function plate(points: [number, number][], x: number, thick: number, bevel = 0.006): THREE.BufferGeometry {
  const s = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }).rotateY(-Math.PI / 2).translate(x + thick / 2, 0, 0);
}
const tube = (pts: P3[], r: number): THREE.BufferGeometry => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 20, r, 8);
/** A round bar along x. */
const pin = (r: number, long: number, sides = 20): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, long, sides).rotateZ(Math.PI / 2);
const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d);
/** A brake disc with a petalled edge, and holes. */
function petals(): THREE.BufferGeometry {
  const s = new THREE.Shape(),
    n = 96;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2,
      r = 0.132 + 0.0065 * Math.cos(a * 10);
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  s.holes.push(new THREE.Path().absarc(0, 0, 0.084, 0, Math.PI * 2, true));
  for (let i = 0; i < 20; i++) s.holes.push(new THREE.Path().absarc(Math.cos((i * Math.PI) / 10) * 0.11, Math.sin((i * Math.PI) / 10) * 0.11, 0.0065, 0, Math.PI * 2, true));
  return new THREE.ExtrudeGeometry(s, { depth: 0.005, bevelEnabled: false, curveSegments: 6 }).rotateY(Math.PI / 2);
}

/**
 * One player's motorbike: rides ground, walls and water, and folds its wheels flat to fly. Faces +Z, wheels at y = 0.
 * Built after a TVS Apache RTR 160 of 2013 in black and orange, with no maker's marks: beast-eyed lamp in a small cowl,
 * scooped tank, low clip-on bars, stepped seat, six-spoke wheels, petal disc, belly pan.
 */
export class Motorbike {
  readonly group = new THREE.Group();
  /** Turned by speed, pitch and lean, about the wheels. */
  private body = new THREE.Group();
  private fork = new THREE.Group();
  /** What stays on the ground while the springs work: the lower fork with its wheel, and the back wheel on its arm. */
  private slider = new THREE.Group();
  private arm = new THREE.Group();
  private wheels: THREE.Group[] = [];
  private hubs: THREE.Group[] = [];
  private jets: THREE.Mesh[] = [];
  private brake: THREE.MeshBasicMaterial;
  readonly bars = [new THREE.Object3D(), new THREE.Object3D()];
  private lean = 0;
  private yaw?: number;
  private open = 0;
  private spun = 0;
  private reared = 0;
  private skid = 0;
  private whirl = 0;
  private whirling = false;
  private was = 0;

  /** `glow`: the colour it burns when it flies, by which friends tell theirs apart. */
  constructor(glow: string, trim = '#ff5a08') {
    const std = (color: THREE.ColorRepresentation, metalness: number, roughness: number) => new THREE.MeshStandardMaterial({ color, metalness, roughness }),
      lit = (color: THREE.ColorRepresentation) => new THREE.MeshBasicMaterial({ color, toneMapped: false }),
      gloss = std(0x0b0b0e, 0.35, 0.2),
      orange = std(trim, 0.25, 0.28),
      matt = std(0x17181b, 0.25, 0.62),
      rubber = std(0x101012, 0, 0.92),
      steel = std(0xaab2bc, 1, 0.26),
      engine = std(0x4a4d52, 0.75, 0.42),
      seat = std(0x141416, 0, 0.88),
      glass = std(0x20262c, 0.2, 0.08),
      eye = lit(0xfff4d6),
      amber = std(0xff9a20, 0, 0.35),
      flame = lit(glow);
    this.brake = lit(0xff2a1c);
    // Parts are gathered by what they hang on and what they are made of, and each heap is drawn in one go.
    const heaps = new Map<THREE.Object3D, Map<THREE.Material, THREE.BufferGeometry[]>>();
    const add = (to: THREE.Object3D, m: THREE.Material, g: THREE.BufferGeometry, x = 0, y = 0, z = 0): void => {
      const mine = heaps.get(to) ?? heaps.set(to, new Map()).get(to)!,
        flat = g.index ? g.toNonIndexed() : g;
      if (flat !== g) g.dispose();
      flat.deleteAttribute('uv');
      flat.translate(x, y, z);
      mine.get(m)?.push(flat) ?? mine.set(m, [flat]);
    };
    const { body, fork, slider, arm } = this;
    this.group.add(body);
    body.rotation.order = 'YXZ';
    fork.position.set(0, 0.84, 0.42);
    body.add(fork, arm);
    fork.add(slider);
    const wheel = (to: THREE.Object3D, z: number, y: number, wide: number): THREE.Group => {
      const pivot = new THREE.Group(),
        w = new THREE.Group();
      pivot.position.set(0, y, z);
      pivot.add(w);
      to.add(pivot);
      add(w, rubber, new THREE.TorusGeometry(HUB - wide, wide, 12, 40).rotateY(Math.PI / 2));
      add(w, gloss, new THREE.CylinderGeometry(0.222, 0.222, wide * 1.5, 36, 1, true).rotateZ(Math.PI / 2));
      for (const s of [-1, 1]) {
        add(w, gloss, new THREE.TorusGeometry(0.214, 0.012, 6, 40).rotateY(Math.PI / 2), s * wide * 0.72);
        // the orange line round the rim
        add(w, orange, new THREE.TorusGeometry(0.226, 0.005, 5, 44).rotateY(Math.PI / 2), s * wide * 0.86);
      }
      for (let i = 0; i < 6; i++) add(w, gloss, new THREE.CylinderGeometry(0.011, 0.021, 0.18, 6).scale(1.25, 1, 1).translate(0, 0.125, 0).rotateX((i * Math.PI) / 3));
      add(w, gloss, pin(0.042, wide * 1.9));
      add(w, steel, pin(0.013, wide * 3.4));
      this.wheels.push(w);
      this.hubs.push(pivot);
      return w;
    };

    // ── behind ──
    const back = wheel(arm, REAR, HUB, 0.062);
    add(back, engine, pin(0.076, 0.09), -0.012);
    add(back, steel, pin(0.088, 0.008), 0.075);
    for (const s of [-1, 1]) {
      add(arm, matt, tube([[s * 0.092, HUB, REAR], [s * 0.1, 0.33, -0.35], [s * 0.09, 0.37, -0.1]], 0.021));
      // gas shocks, with their springs
      const foot = new THREE.Vector3(s * 0.112, 0.36, REAR + 0.05),
        head = new THREE.Vector3(s * 0.105, 0.68, -0.42),
        coil: P3[] = [];
      for (let i = 0; i <= 48; i++) {
        const k = 0.08 + (i / 48) * 0.6,
          a = (i / 48) * Math.PI * 14;
        coil.push([foot.x + (head.x - foot.x) * k + Math.cos(a) * 0.022, foot.y + (head.y - foot.y) * k, foot.z + (head.z - foot.z) * k + Math.sin(a) * 0.022]);
      }
      add(body, orange, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(coil.map((p) => new THREE.Vector3(...p))), 150, 0.0055, 5));
      add(body, steel, tube([[foot.x, foot.y, foot.z], [head.x, head.y, head.z]], 0.011));
      add(body, matt, tube([[s * 0.108, 0.57, -0.49], [head.x, head.y, head.z]], 0.02));
    }
    add(arm, matt, box(0.018, 0.05, 0.5), 0.1, 0.36, -0.36); // the chain, covered
    add(arm, matt, new THREE.CylinderGeometry(0.345, 0.345, 0.11, 24, 1, true, Math.PI * 0.42, Math.PI * 0.4).rotateZ(Math.PI / 2), 0, HUB, REAR);

    // ── frame and engine ──
    add(body, matt, tube([[0, 0.84, 0.42], [0, 0.76, 0.2], [0, 0.7, -0.15], [0, 0.72, -0.5]], 0.026));
    for (const s of [-1, 1]) {
      add(body, matt, tube([[0, 0.8, 0.41], [s * 0.05, 0.55, 0.36], [s * 0.09, 0.27, 0.24], [s * 0.1, 0.25, -0.06], [s * 0.1, 0.42, -0.2], [s * 0.09, 0.7, -0.2]], 0.015));
      add(body, engine, pin(s > 0 ? 0.095 : 0.085, 0.05, 28), s * 0.115, 0.345, s > 0 ? -0.02 : 0.03);
      add(body, steel, pin(0.05, 0.014, 24), s * 0.146, 0.345, s > 0 ? -0.02 : 0.03);
      // rear-set pegs, levers, and the friend's pegs
      add(body, steel, plate([[-0.14, 0.33], [-0.22, 0.37], [-0.3, 0.52], [-0.27, 0.52], [-0.18, 0.34]], s * 0.125, 0.01, 0.002));
      add(body, rubber, pin(0.013, 0.09), s * 0.18, 0.345, -0.2);
      add(body, steel, tube([[s * 0.15, 0.345, -0.18], [s * 0.155, 0.31, -0.05]], 0.007));
      add(body, matt, tube([[s * 0.11, 0.62, -0.4], [s * 0.13, 0.47, -0.47]], 0.012));
      add(body, rubber, pin(0.012, 0.08), s * 0.17, 0.47, -0.47);
    }
    add(body, engine, loft([[-0.2, 0.36, 0.08, 0.08], [-0.12, 0.35, 0.1, 0.11], [0.1, 0.34, 0.1, 0.1], [0.18, 0.35, 0.07, 0.06]], 4));
    for (let i = 0; i < 8; i++) add(body, i % 2 ? steel : engine, box(0.19 - (i % 2) * 0.03, 0.011, 0.19 - (i % 2) * 0.03).rotateX(0.32), 0, 0.455 + i * 0.022, 0.13 + i * 0.0075);
    add(body, engine, box(0.15, 0.05, 0.15).rotateX(0.32), 0, 0.645, 0.195);
    // belly pan
    for (const s of [-1, 1]) {
      add(body, gloss, plate([[-0.17, 0.2], [0.24, 0.21], [0.37, 0.4], [0.31, 0.42], [0.2, 0.3], [-0.14, 0.27]], s * 0.115, 0.012));
      add(body, orange, plate([[0.0, 0.225], [0.23, 0.232], [0.33, 0.375], [0.31, 0.38], [0.215, 0.262], [0.02, 0.25]], s * 0.124, 0.008, 0.002));
    }
    // exhaust: down the front, under, and up at the right
    add(body, steel, tube([[-0.03, 0.6, 0.27], [-0.05, 0.5, 0.38], [-0.07, 0.3, 0.34], [-0.1, 0.225, 0.12], [-0.13, 0.24, -0.14], [-0.15, 0.3, -0.34]], 0.019));
    const pipe = new THREE.Vector3(0, 0.27, -0.96).normalize(),
      turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), pipe);
    add(body, gloss, new THREE.CylinderGeometry(0.044, 0.05, 0.44, 22).applyQuaternion(turn), -0.17, 0.385, -0.56);
    add(body, steel, new THREE.CylinderGeometry(0.035, 0.045, 0.04, 22).applyQuaternion(turn), -0.17, 0.45, -0.79);
    add(body, steel, plate([[-0.4, 0.33], [-0.68, 0.41], [-0.68, 0.45], [-0.4, 0.375]], -0.222, 0.006, 0.002));

    // ── tank, seat, tail ──
    add(body, gloss, loft([[-0.14, 0.79, 0.07, 0.055], [-0.06, 0.8, 0.105, 0.09], [0.06, 0.82, 0.145, 0.115], [0.2, 0.835, 0.165, 0.125], [0.31, 0.835, 0.155, 0.115], [0.39, 0.825, 0.11, 0.085], [0.43, 0.82, 0.06, 0.05]], 2.7));
    add(body, steel, new THREE.CylinderGeometry(0.036, 0.036, 0.012, 24), 0, 0.958, 0.2);
    // two stripes over the tank
    for (const s of [-1, 1]) {
      const over: [number, number][] = [[-0.12, 0.842], [-0.06, 0.889], [0.06, 0.934], [0.2, 0.959], [0.31, 0.949], [0.39, 0.909]];
      add(body, orange, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(over.map(([z, y]) => new THREE.Vector3(s * 0.052, y - 0.004, z))), 26, 0.011, 6));
      // the scoops: swept forward past the fork, open to the wind
      add(body, gloss, plate([[0.02, 0.76], [0.2, 0.84], [0.42, 0.86], [0.52, 0.78], [0.44, 0.64], [0.3, 0.6], [0.24, 0.68]], s * 0.172, 0.022));
      add(body, orange, plate([[0.14, 0.77], [0.3, 0.81], [0.47, 0.79], [0.42, 0.68], [0.33, 0.64], [0.35, 0.73], [0.26, 0.755]], s * 0.187, 0.01, 0.003));
      add(body, matt, plate([[0.38, 0.755], [0.445, 0.77], [0.41, 0.695], [0.37, 0.69]], s * 0.195, 0.008, 0));
      // below the seat, and the tail
      add(body, gloss, plate([[-0.06, 0.72], [-0.02, 0.6], [-0.2, 0.52], [-0.34, 0.62], [-0.36, 0.74]], s * 0.105, 0.016));
      add(body, orange, plate([[-0.08, 0.69], [-0.07, 0.62], [-0.2, 0.555], [-0.27, 0.6]], s * 0.115, 0.01, 0.003));
      add(body, gloss, plate([[-0.3, 0.74], [-0.34, 0.64], [-0.62, 0.72], [-0.88, 0.86], [-0.84, 0.9], [-0.6, 0.81]], s * 0.1, 0.02));
      add(body, orange, plate([[-0.42, 0.715], [-0.44, 0.69], [-0.63, 0.748], [-0.83, 0.862], [-0.64, 0.785]], s * 0.112, 0.01, 0.003));
      // grab rails
      add(body, steel, tube([[s * 0.09, 0.8, -0.5], [s * 0.135, 0.85, -0.6], [s * 0.125, 0.905, -0.78], [s * 0.07, 0.91, -0.84]], 0.011));
      add(body, amber, new THREE.SphereGeometry(0.022, 12, 8).scale(1.3, 0.8, 1), s * 0.15, 0.77, -0.8);
      add(body, matt, pin(0.007, 0.08), s * 0.1, 0.77, -0.8);
    }
    add(body, seat, loft([[-0.44, 0.78, 0.105, 0.045], [-0.38, 0.775, 0.12, 0.045], [-0.2, 0.765, 0.13, 0.042], [-0.08, 0.775, 0.09, 0.045], [-0.03, 0.79, 0.06, 0.035]], 3));
    add(body, seat, loft([[-0.8, 0.875, 0.07, 0.022], [-0.74, 0.865, 0.09, 0.038], [-0.54, 0.83, 0.105, 0.048], [-0.42, 0.81, 0.105, 0.045], [-0.38, 0.795, 0.08, 0.03]], 3));
    add(body, matt, loft([[-0.88, 0.875, 0.06, 0.016], [-0.7, 0.8, 0.09, 0.03], [-0.4, 0.73, 0.095, 0.04]], 3));
    for (const s of [-1, 1]) add(body, this.brake, box(0.05, 0.014, 0.012).rotateZ(s * 0.35), s * 0.03, 0.872, -0.892);
    add(body, matt, plate([[-0.76, 0.79], [-0.94, 0.57], [-0.92, 0.55], [-0.72, 0.77]], 0, 0.1, 0.003));
    add(body, gloss, box(0.17, 0.09, 0.006).rotateX(0.6), 0, 0.62, -0.92);

    // ── fork, bars, lamp ── (about the head of the frame)
    const front = wheel(slider, FRONT - 0.42, HUB - 0.84, 0.05),
      fy = HUB - 0.84,
      fz = FRONT - 0.42;
    add(front, steel, petals(), 0.062);
    add(front, matt, pin(0.085, 0.008), 0.064);
    add(slider, orange, box(0.035, 0.085, 0.045).rotateX(-0.3), 0.078, fy + 0.07, fz - 0.115);
    for (const s of [-1, 1]) {
      add(slider, matt, tube([[s * 0.092, fy, fz], [s * 0.092, fy + 0.27, fz - 0.115]], 0.024));
      add(fork, steel, tube([[s * 0.092, fy + 0.25, fz - 0.105], [s * 0.092, 0.13, -0.035]], 0.0165));
      add(fork, matt, tube([[s * 0.092, 0.115, -0.03], [s * 0.2, 0.13, -0.045], [s * 0.34, 0.125, -0.115]], 0.013));
      add(fork, rubber, pin(0.0185, 0.12, 12).rotateY(s * 0.42), s * 0.32, 0.127, -0.103);
      add(fork, steel, pin(0.014, 0.014, 12).rotateY(s * 0.42), s * 0.385, 0.125, -0.132);
      add(fork, steel, tube([[s * 0.21, 0.135, -0.02], [s * 0.3, 0.132, -0.045], [s * 0.36, 0.125, -0.085]], 0.005));
      add(fork, matt, tube([[s * 0.19, 0.14, -0.04], [s * 0.23, 0.24, -0.015], [s * 0.27, 0.29, -0.02]], 0.006));
      add(fork, gloss, new THREE.SphereGeometry(0.052, 18, 12).scale(1.25, 0.72, 0.35), s * 0.29, 0.31, -0.02);
      add(fork, steel, new THREE.CircleGeometry(0.043, 20).scale(1.25, 0.7, 1).rotateY(Math.PI), s * 0.29, 0.31, -0.04);
      add(fork, amber, new THREE.SphereGeometry(0.021, 12, 8).scale(1.4, 0.8, 1), s * 0.165, 0.0, 0.1);
      // the eyes: slanted down to the middle
      add(fork, eye, box(0.062, 0.013, 0.02).rotateZ(s * 0.42).rotateY(s * 0.35), s * 0.058, 0.082, 0.222);
      add(fork, orange, plate([[0.0, 0.02], [0.05, 0.13], [0.17, 0.12], [0.21, 0.07], [0.1, 0.075]], s * 0.122, 0.008, 0.003));
      const i = s > 0 ? 0 : 1;
      this.bars[i].position.set(s * 0.32, 0.127, -0.103);
      fork.add(this.bars[i]);
    }
    for (const y of [0.115, 0.0]) add(fork, matt, box(0.23, 0.022, 0.06), 0, y, -0.025);
    // the little cowl, its lamp and its screen
    add(fork, gloss, loft([[-0.0, 0.05, 0.1, 0.07], [0.07, 0.045, 0.13, 0.1], [0.15, 0.03, 0.125, 0.1], [0.205, 0.015, 0.1, 0.082], [0.232, 0.005, 0.07, 0.055]], 2.4));
    add(fork, eye, new THREE.SphereGeometry(0.052, 22, 12).scale(1.25, 0.8, 0.35), 0, 0.0, 0.225);
    add(fork, glass, plate([[0.04, 0.12], [0.17, 0.11], [0.08, 0.23], [0.045, 0.235]], 0, 0.13, 0.008));
    add(fork, matt, box(0.15, 0.06, 0.03).rotateX(-0.7), 0, 0.17, 0.02);
    add(fork, eye, box(0.05, 0.022, 0.004).rotateX(-0.7), 0.03, 0.182, 0.0);
    // mudguard
    add(slider, gloss, arch(HUB + 0.018, 0.055, -0.75, 1.0), 0, fy, fz);
    add(slider, orange, arch(HUB + 0.024, 0.014, -0.7, 0.92), 0, fy, fz);

    // what burns when it flies or rushes
    for (const s of [-1, 1]) {
      const j = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.5, 10, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.25), flame);
      j.position.set(s * 0.17, s < 0 ? 0.455 : 0.42, -0.8);
      body.add(j);
      this.jets.push(j);
    }
    for (const [to, mine] of heaps) for (const [m, list] of mine) {
      const o = new THREE.Mesh(mergeGeometries(list), m);
      list.forEach((g) => g.dispose());
      o.castShadow = m instanceof THREE.MeshStandardMaterial;
      to.add(o);
    }
  }

  /** `pitch`: nose above level. `spin`: heading on a wall. `rush`, `skid`, `whirl`: what it is up to. */
  pose(dt: number, t: number, speed: number, pitch: number, spin: number, fly: boolean, ridden: boolean, rush = false, skid = false, whirl = false, ride: { lean: number; squat: number; pull: number } | null = null): void {
    const y = this.group.rotation.y,
      d = Math.atan2(Math.sin(y - (this.yaw ?? y)), Math.cos(y - (this.yaw ?? y))) / Math.max(dt, 1e-3),
      damp = THREE.MathUtils.damp;
    this.yaw = y;
    // (my own is told how it leans and sits; a friend's is read from how it turns)
    this.lean = ride ? damp(this.lean, ride.lean, 20, dt) : damp(this.lean, THREE.MathUtils.clamp(-d * Math.min(1, speed / 14) * 0.36, -0.8, 0.8), 7, dt);
    const sit = ride?.squat ?? 0,
      // it rears a little as it pulls, and dives on its fork as it brakes
      dive = ride ? THREE.MathUtils.clamp(ride.pull, -30, 26) * 0.0046 : 0;
    this.open = damp(this.open, +fly, 7, dt);
    this.reared = damp(this.reared, +(rush && !fly) * REARED, rush ? 9 : 5, dt);
    this.skid = damp(this.skid, +skid, 8, dt);
    if (whirl && !this.whirling) this.whirl = 1;
    this.whirling = whirl;
    this.whirl = Math.max(0, this.whirl - dt / 0.6);
    // slows on the last of the turn
    const round = Math.PI * 2 * (1 - this.whirl * this.whirl) * +(this.whirl > 0);
    // (reared up or flying, there is no ground for the wheels to keep to)
    const keep = (1 - this.open) * (1 - this.reared / REARED);
    this.slider.position.y = THREE.MathUtils.clamp(-(sit * 0.8 + FRONT * dive) * keep, -0.1, 0.1);
    this.arm.position.y = THREE.MathUtils.clamp(-(sit * 0.8 + REAR * dive) * keep, -0.1, 0.1);
    this.body.rotation.set(-pitch - this.reared - dive, 0, 0);
    this.body.rotateY(spin + round);
    this.body.rotateZ(this.lean * (1 + 0.35 * this.skid) + (ridden ? 0 : 0.2));
    // (reared up, it stands on its back wheel; spinning, it turns about the front one)
    this.body.position.set(0, (fly ? 0.12 * Math.sin(t * 2.3) : 0) - REAR * Math.sin(this.reared) + sit * 0.8, REAR * (1 - Math.cos(this.reared)));
    this.fork.rotation.y = THREE.MathUtils.clamp(-this.lean * (0.5 - 1.3 * this.skid), -0.5, 0.5);
    this.spun += (speed / HUB) * dt;
    this.wheels.forEach((w, i) => {
      w.rotation.x = this.spun;
      this.hubs[i].rotation.z = (this.open * Math.PI) / 2;
    });
    this.brake.color.setHex(speed < this.was - 0.02 || !ridden || speed < 1 ? 0xff2a1c : 0x8a1410);
    this.was = speed;
    for (const j of this.jets) {
      const k = ridden && (this.open > 0.05 || rush) ? (0.35 + Math.min(1, speed / 26) + this.open * 0.5) * (0.85 + 0.15 * Math.sin(t * 60)) : 0;
      j.visible = k > 0;
      j.scale.set(0.8 + 0.4 * this.open, 0.8 + 0.4 * this.open, Math.max(k, 0.01));
    }
  }
  /** The tilt a rider shares. */
  tilt(out: THREE.Quaternion): THREE.Quaternion {
    return out.copy(this.body.quaternion);
  }
  /** Where its middle has been moved to, for whoever sits on it. */
  get shift(): THREE.Vector3 {
    return this.body.position;
  }
  dispose(): void {
    this.group.traverse((o) => o instanceof THREE.Mesh && (o.geometry.dispose(), (o.material as THREE.Material).dispose()));
    this.group.removeFromParent();
  }
}

/** A strip bent round a wheel, from `from` (0 is straight up, forward is positive) for `long` round. */
function arch(r: number, half: number, from: number, long: number): THREE.BufferGeometry {
  const n = 16,
    slices: Slice[] = [];
  for (let i = 0; i <= n; i++) slices.push([i / n, 0, half * (0.75 + 0.25 * Math.sin((i / n) * Math.PI)), 0.007]);
  const g = loft(slices, 3),
    p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const a = from + p.getZ(i) * long,
      // the edges hang a little lower than the middle
      up = r + p.getY(i) - 0.25 * Math.abs(p.getX(i)) ** 1.4;
    p.setXYZ(i, p.getX(i), Math.cos(a) * up, Math.sin(a) * up);
  }
  g.computeVertexNormals();
  return g;
}
