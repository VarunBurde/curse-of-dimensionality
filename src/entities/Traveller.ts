import * as THREE from 'three';
import type { Look } from '../core/world/People';
import { blend, clothe, dye, shade, spun } from './Clothes';

/** Ajita's costume and face, built once in the Ch03 rig's bind pose. Dimensions
 * here are centimetres. +Z faces the player, and the left hand extends along +X.
 * Every part shares one skinned mesh, including the shadow on the temple floor. */
export type Point = [x: number, y: number, z: number];
export type Ring = [y: number, radiusX: number, radiusZ: number, centreX?: number, centreZ?: number];
/** One bone, two and how far toward the second, or up to four with their shares. */
export type Joint = string | [first: string, second: string, blend: number] | { [bone: string]: number };
export type Skin = Joint | ((x: number, y: number, z: number) => Joint);

const midnight = 0x101b34,
  indigo = 0x1f425e,
  teal = 0x087782;
const gold = 0xffc663,
  bronze = 0xb36b32,
  leather = 0x53271f,
  red = 0xaa2114;
const skin = 0xc4744b,
  hair = 0x1c1222,
  ink = 0x100c18,
  jade = 0x51ffe3;
const tau = Math.PI * 2;

export class Tailor {
  private positions: number[] = [];
  private colours: number[] = [];
  private bones: number[] = [];
  private weights: number[] = [];
  private triangles: number[] = [];
  private lids: number[] = [];
  private effort: [index: number, dy: number][] = [];
  private surfaces: number[] = [];
  /** The second colour of a printed cloth, and its kind (see Clothes). */
  private prints: number[] = [];
  private print: [number, number, number, number] = [0, 0, 0, 0];
  private readonly ids = new Map<string, number>();
  private readonly tint = new THREE.Color();
  private readonly offset = new THREE.Vector3();

  constructor(skeleton: THREE.Skeleton, private hero = false) {
    skeleton.bones.forEach((b, i) => this.ids.set(b.name.replace('mixamorig', ''), i));
  }

  private vertex(x: number, y: number, z: number, colour: number, joint: Skin, lid = false): void {
    this.positions.push(x * 0.01, y * 0.01, z * 0.01);
    this.tint.setHex(colour).toArray(this.colours, this.colours.length);
    // Bake the material before the costume is dyed for another player.
    if (this.hero) this.surfaces.push(
      colour === gold || colour === bronze ? 1 : colour === jade ? 2 :
      colour === teal || colour === indigo || colour === midnight ? 3 :
      colour === hair || colour === 0x302134 || colour === 0x302037 ? 4 : 0
    );
    const weight = typeof joint === 'function' ? joint(x, y, z) : joint;
    this.lids.push(0, lid ? (144.4 - y) * 0.0097 : 0, 0);
    this.prints.push(...this.print);
    if (typeof weight === 'object' && !Array.isArray(weight)) {
      const shares = Object.entries(weight);
      for (let k = 0; k < 4; k++) {
        this.bones.push(shares[k] ? this.ids.get(shares[k][0])! : 0);
        this.weights.push(shares[k]?.[1] ?? 0);
      }
      return;
    }
    const [a, b, t] = typeof weight === 'string' ? ([weight, weight, 0] as const) : weight;
    const i = this.ids.get(a),
      j = this.ids.get(b);
    if (i === undefined || j === undefined) throw new Error('Missing traveller joint ' + a + ' or ' + b);
    this.bones.push(i, j, 0, 0);
    this.weights.push(1 - t, t, 0, 0);
  }

  /** What is sewn from now on is this kind of cloth, printed in this colour. */
  cloth(kind: number, hue = 0): this {
    const { r, g, b } = this.tint.setHex(hue);
    this.print = [r, g, b, kind];
    return this;
  }
  /** A loose piece: rows of as many points each. */
  sheet(rows: Point[][], colour: number, joint: Skin, lid = false): void {
    const n = rows[0].length;
    rows.forEach((row, r) =>
      row.forEach(([x, y, z], i) => {
        const v = this.positions.length / 3;
        this.vertex(x, y, z, colour, joint, lid);
        if (r && i) this.triangles.push(v - n - 1, v - 1, v - n, v - n, v - 1, v);
      })
    );
  }

  /** Join rings into a continuous tailored surface. Sleeves are turned out along the arms. */
  form(rows: Ring[], colour: number, joint: Skin, arm = 0, pleat = 0): void {
    const n = pleat ? 48 : 24,
      start = this.positions.length / 3;
    rows.forEach(([y, w, d, cx = 0, cz = 0], r) => {
      for (let i = 0; i < n; i++) {
        const a = (tau * i) / n;
        const f = 1 + pleat * Math.cos(12 * a + r * 0.46);
        const x = cx + Math.sin(a) * w * f,
          z = cz + Math.cos(a) * d * f;
        if (arm) this.vertex(arm * y, 127.1 - arm * x, z, colour, joint);
        else this.vertex(x, y, z, colour, joint);
        if (!r) continue;
        const u = start + (r - 1) * n + i,
          v = start + (r - 1) * n + ((i + 1) % n);
        this.triangles.push(u, v, u + n, u + n, v, v + n);
      }
    });
  }

  // Bake trinkets and facial features into the same vertex buffers as the clothes.
  private attach(g: THREE.BufferGeometry, colour: number, joint: Skin, lid = false): void {
    const start = this.positions.length / 3;
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      this.offset.fromBufferAttribute(pos, i);
      this.vertex(this.offset.x, this.offset.y, this.offset.z, colour, joint, lid);
    }
    for (let i = 0; i < (g.index?.count ?? pos.count); i++)
      this.triangles.push(start + (g.index ? g.index.getX(i) : i));
    g.dispose();
  }

  oval(at: Point, size: Point, colour: number, joint: Skin, tilt = 0, lid = false): void {
    const g = new THREE.SphereGeometry(1, 16, 12);
    g.scale(...size)
      .rotateZ(tilt)
      .translate(...at);
    this.attach(g, colour, joint, lid);
  }

  cord(path: Point[], radius: number, colour: number, joint: Skin): void {
    const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)));
    this.attach(new THREE.TubeGeometry(curve, path.length * 4, radius, 6), colour, joint);
  }

  /** A swept shape with a taper at either end, for hair, brows and chased metal. */
  sweep(path: Point[], radius: number, colour: number, joint: Skin, taper = 0.94): void {
    const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)));
    const n = path.length * 4, g = new THREE.TubeGeometry(curve, n, radius, 8);
    const pos = g.attributes.position, centre = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      curve.getPointAt(i / n, centre);
      const k = taper * (1 - Math.sin(Math.PI * i / n) ** 0.55);
      for (let j = 0; j <= 8; j++) {
        const v = i * 9 + j;
        this.offset.fromBufferAttribute(pos, v).lerp(centre, k);
        pos.setXYZ(v, this.offset.x, this.offset.y, this.offset.z);
      }
    }
    this.attach(g, colour, joint);
  }

  /** Keep the rig's individually weighted fingers for grasping and shadow play. */
  hands(source: THREE.BufferGeometry): void {
    const { position, skinIndex, skinWeight } = source.attributes;
    const index = source.index!;
    const used = new Map<number, number>();
    for (let i = 0; i < index.count; i += 3) {
      const tri = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      if (tri.some((j) => Math.abs(position.getX(j)) < 0.536)) continue;
      for (const j of tri) {
        if (!used.has(j)) {
          used.set(j, this.positions.length / 3);
          this.positions.push(position.getX(j), position.getY(j), position.getZ(j));
          this.tint.setHex(skin).toArray(this.colours, this.colours.length);
          if (this.hero) this.surfaces.push(0);
          this.lids.push(0, 0, 0);
          this.prints.push(0, 0, 0, 0);
          for (let k = 0; k < 4; k++) {
            this.bones.push(skinIndex.getComponent(j, k));
            this.weights.push(skinWeight.getComponent(j, k));
          }
        }
        this.triangles.push(used.get(j)!);
      }
    }
  }

  /** Bake the second expression only where the brows and lips move. */
  expression(draw: () => void, offset: (x: number) => number): void {
    const start = this.positions.length;
    draw();
    for (let i = start; i < this.positions.length; i += 3) {
      this.effort.push([i + 1, offset(Math.abs(this.positions[i]) * 100) * 0.01]);
    }
  }

  /** Everything sewn so far in one colour, from now on in another. */
  redye(from: number, to: number): void {
    const [r, g, b] = this.tint.setHex(from).toArray(),
      into = this.tint.setHex(to).toArray();
    for (let i = 0; i < this.colours.length; i += 3) if (Math.abs(this.colours[i] - r) + Math.abs(this.colours[i + 1] - g) + Math.abs(this.colours[i + 2] - b) < 1e-4) for (let k = 0; k < 3; k++) this.colours[i + k] = into[k];
  }

  /** Nothing whiter than cotton: the sun does the rest. */
  soften(most: number): void {
    for (let i = 0; i < this.colours.length; i += 3) {
      const k = most / Math.max(most, this.colours[i], this.colours[i + 1], this.colours[i + 2]);
      for (let j = 0; j < 3; j++) this.colours[i + j] *= k;
    }
    for (let i = 0; i < this.prints.length; i++) if (i % 4 < 3) this.prints[i] = Math.min(most, this.prints[i]);
  }

  finish(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.weights, 4));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.bones, 4));
    if (this.prints.some((v) => v)) g.setAttribute('print', new THREE.Float32BufferAttribute(this.prints, 4));
    if (this.hero) g.setAttribute('surface', new THREE.Uint8BufferAttribute(this.surfaces, 1));
    g.morphTargetsRelative = true;
    g.morphAttributes.position = [new THREE.Float32BufferAttribute(this.lids, 3)];
    if (this.effort.length) {
      const delta = new Float32Array(this.positions.length);
      for (const [i, dy] of this.effort) delta[i] = dy;
      g.morphAttributes.position.push(new THREE.BufferAttribute(delta, 3));
    }
    g.setIndex(this.triangles);
    g.computeVertexNormals();
    return g;
  }
}

function face(b: Tailor): void {
  const head = 'Head';
  b.form(
    [
      [128, 5, 4],
      [136, 4, 4.6],
      [141, 5, 5],
    ],
    skin,
    (_, y) => blend('Neck', head, (y - 131) / 7)
  );
  b.form(
    [
      [134.8, 0.2, 0.3, 0, 5],
      [135.5, 3.1, 4.4, 0, 3.5],
      [137.6, 6.2, 6.2, 0, 2.1],
      [140.4, 8.4, 8.1, 0, 0.9],
      [143.5, 9.5, 9.2],
      [146, 9.9, 9.6, 0, -0.7],
      [151, 9.7, 10, 0, -1.2],
      [155, 7.1, 8, 0, -1.5],
      [158, 0.1, 0.1],
    ],
    skin,
    head
  );
  // A curved, almond-shaped lid follows the cheek. The iris sits under the
  // lash, with its own corneal highlight. All four layers share the blink.
  for (const side of [-1, 1]) {
    b.oval([9.25 * side, 142.6, 0], [1.58, 2.5, 1.05], skin, head, -side * 0.23);
    b.oval([9.8 * side, 142.5, 0.76], [0.7, 1.4, 0.47], 0x914026, head, -side * 0.3);
    b.oval([9.9 * side, 140.4, 0.78], [0.8, 0.8, 0.64], gold, head);
    b.sweep([[9.9 * side, 140.4, 0.78], [10 * side, 138.6, 0.88], [10.1 * side, 136.9, 0.93]], 0.84, gold, head);
    b.oval([10.1 * side, 138.3, 1.36], [0.47, 0.8, 0.46], jade, head);
    const eye = (wide: number, high: number, lift: number, out: number, colour: number, iris = false) => {
      const rows: Point[][] = [];
      for (let j = 0; j <= 6; j++) {
        const row: Point[] = [];
        for (let i = 0; i <= 18; i++) {
          const u = i / 9 - 1, v = j / 3 - 1;
          const x = (iris ? 3.91 : 4.03) + wide * u;
          const arch = Math.max(0, 1 - u * u) ** (iris ? 0.5 : 0.8);
          const y = 144.41 + lift + 0.085 * (x - 4) + high * v * arch * (v < 0 && !iris ? 0.76 : 1);
          const z = 9.18 * Math.sqrt(1 - (x / 9.8) ** 2) + out + 0.39 * (1 - ((x - 4) / 2.5) ** 2 - (y - 144.4) ** 2 * 0.45);
          row.push([side * x, y, z]);
        }
        rows.push(side > 0 ? row : row.reverse());
      }
      b.sheet(rows, colour, head, true);
    };
    eye(2.66, 1.27, 0.15, 0.24, ink);
    eye(2.33, 1, 0, 0.31, 0xffeed4);
    eye(1.01, 0.99, 0.08, 0.38, 0x552315, true);
    eye(0.72, 0.83, 0.21, 0.44, ink, true);
    b.oval([3.91 * side - 0.32, 144.97, 9.27 + side * 0.14], [0.24, 0.23, 0.17], 0xfffcee, head, 0, true);
    b.expression(
      () => b.sweep([[side * 1.24, 146.35, 8.96], [side * 3.55, 147.12, 8.57], [side * 5.48, 147.31, 7.59], [side * 7.56, 146.82, 5.84]], 0.41, hair, head),
      x => 0.22 * (x - 5.7)
    );
    b.sweep([[side * 4.9, 142.3, 7.91], [side * 6.1, 142.6, 7.15], [side * 7.3, 142.98, 5.92]], 0.15, 0xa24e36, head);
  }
  b.form([[141.25, 0.24, 0.26, 0, 9.39], [141.68, 1.06, 0.93, 0, 9.29], [142.14, 0.87, 1.25, 0, 9.36], [143.6, 0.58, 0.68, 0, 8.97], [145.2, 0.48, 0.5, 0, 8.6]], 0xcb794e, head);
  b.sweep([[-0.97, 141.65, 9.54], [-0.49, 141.49, 9.92], [0, 141.36, 9.8], [0.56, 141.52, 9.86], [0.94, 141.65, 9.54]], 0.14, 0x8d4227, head);
  b.expression(() => {
    b.sweep([[-2.24, 139.75, 8.61], [-0.8, 139.44, 9.04], [0, 139.42, 9.1], [2.24, 139.84, 8.61]], 0.19, 0x662223, head);
    b.sweep([[-1.35, 139.19, 8.7], [0, 139.06, 9.01], [1.35, 139.19, 8.7]], 0.18, 0xd98262, head);
  }, x => 0.06 - 0.123 * x * x);
  b.oval([0, 148.3, 8.85], [0.5, 1.38, 0.3], 0xffa039, head);
  b.oval([0, 146.58, 9.03], [0.3, 0.3, 0.26], red, head);
}

function topknot(b: Tailor): void {
  const head = 'Head';
  // Windswept locks pulled up into a knot, with a gold comb at the nape.
  b.oval([0, 148.4, -4.1], [10.62, 11.84, 10.8], hair, head);
  b.oval([0, 154.6, -1.55], [10.98, 7.14, 11.27], hair, head, -0.1);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const line: Point[] = [
        [-2.2, 150.7 + i * 0.6, 9.3 - i * 0.45],
        [s * (5.9 + i * 0.7), 152.1 + i * 0.73, 8.2 - i * 1.01],
        [s * (10.18 - 0.48 * i), 147.8 + i * 2.4, -1],
        [s * (8.8 - i * 0.63), 149.3 + i * 1.85, -10.2],
        [s * 1.3, 160.7, -8.5],
      ];
      b.sweep(line, 1.55, i % 2 ? 0x302037 : hair, head, 0.85);
      b.sweep(line.map(([x, y, z]) => [x * 1.08, y + 0.77, z * 1.08]), 0.18, 0x503044, head);
    }
    b.sweep([[s * 9.2, 150, 4], [s * 9.42, 146, 3.9], [s * 8.86, 142, 4.45], [s * 9.39, 139.5, 5.8]], 0.88, hair, head);
    for (let j = 0; j < 4; j++) {
      b.sweep([[s * (2 + 1.9 * j), 137.4, -7], [s * (1 + 2.7 * j), 144.5, -14.8 + j * j * 0.51], [s * (1.2 + j * 2.17), 152, -14.91 + j * j * 0.45], [s * 2.2, 161, -7]], 1.6, j % 2 ? 0x302134 : hair, head);
    }
    b.sweep([[s * 8.4, 153.9, -9], [s * 5.2, 154.2, -13.94], [0, 152.6, -15.76]], 0.54, gold, head, 0.46);
  }
  b.sweep([[-3.8, 154.2, 8.54], [1.5, 151.82, 10.1], [6.8, 150.1, 7.11], [7.52, 146.81, 6.54]], 1.06, 0x261628, head);
  b.sweep([[-3, 153, 8.82], [-6.61, 150.16, 7.3], [-8.68, 147, 6.08], [-8.18, 144.6, 6.2]], 0.76, hair, head);
  b.oval([0, 152.6, -15.67], [1.43, 1.93, 0.65], gold, head);
  b.oval([0, 152.6, -16.2], [0.89, 1.29, 0.41], jade, head);
  b.form([[157, 5.4, 5.6, 0, -6.3], [161.8, 5.36, 5.58, 0, -6.3]], red, head);
  b.form([[160.26, 5.5, 5.7, 0, -6.3], [161.1, 5.5, 5.7, 0, -6.3]], gold, head);
  b.oval([0, 164.1, -6.9], [7.1, 4.94, 6.5], hair, head, -0.25);
  for (let i = -1; i <= 1; i++) {
    const y = 164 + i * 2;
    b.sweep([[-6.4, y - 2, -7], [-2, y - 1, -13.4], [4.8, y + 0.2, -12], [6.75, y, -6], [1, y - 0.8, -0.45], [-6.4, y - 2, -7]], 1.27, i ? 0x39253b : hair, head, 0.68);
  }
  b.cord([[-9.6, 159, -6.6], [1, 162, -7.6], [10.6, 165, -8.6]], 0.39, gold, head);
  b.oval([10.7, 165, -8.6], [1.36, 1.27, 1.35], gold, head);
  b.oval([11.6, 165.3, -8.7], [0.94, 0.9, 0.93], jade, head);
}

function dress(b: Tailor): void {
  const torso: Skin = (_, y) =>
    y < 113 ? blend('Hips', 'Spine1', (y - 104) / 9) : blend('Spine1', 'Spine2', (y - 113) / 9);
  b.form(
    [
      [91, 14, 11],
      [99, 12.6, 9],
      [107, 12.94, 9.35],
      [112, 14, 9.8],
      [120, 15.95, 10.94],
      [126, 17, 10.9],
      [129, 14, 8.9],
      [131.8, 6, 5.8],
    ],
    indigo,
    torso
  );
  // Cross-body leather harness. Its clasp recalls the spark and its first orbit.
  for (const side of [-1, 1]) {
    const strap: Point[] = [
      [-11, 103, 5 * side],
      [-5, 111, 8.6 * side],
      [0, 117, 10.15 * side],
      [5, 123, 10 * side],
      [9, 129, 7.1 * side],
      [10, 131, 0],
    ];
    for (const dir of [-1, 1]) {
      b.sweep([[0, 115, side * 11.4], [dir * 7, 117, side * 10.08], [dir * 11.6, 122.8, side * 7.94], [dir * 12.4, 128, side * 7.2]], 1.09, gold, torso, 0.7);
      b.sweep([[0, 110.8, side * 10.02], [dir * 7.8, 113.3, side * 8.61], [dir * 13.6, 117.9, side * 5.8]], 0.61, bronze, torso);
    }
    b.cord(strap, 1.92, leather, torso);
    b.cord(
      strap.map(([x, y, z]) => [x + 0.85, y - 0.65, z + side * 1.23]),
      0.21,
      gold,
      torso
    );
    for (let j = 0; j < 8; j++) {
      const a = j * tau / 8;
      b.oval([4 * Math.sin(a), 117 + 4 * Math.cos(a), side * 11.41], [0.95, 2.18, 0.88], gold, torso, -a);
    }
    b.oval([0, 117, 11.36 * side], [3.75, 3.75, 1.17], bronze, torso);
    b.oval([0, 117, 11.8 * side], [3.05, 3.05, 1.15], gold, torso);
    b.oval([0, 117, 12.5 * side], [2.24, 2.24, 1.03], teal, torso);
    b.oval([0, 117, 13.18 * side], [1.12, 1.55, 0.57], jade, torso);
  }
  // Overlapping silk panels turn with the thighs. Each hem is longer on
  // the outside and behind. Leave a vent between them for the running knee.
  for (const s of [-1, 1]) {
    const leg = s === 1 ? 'LeftUpLeg' : 'RightUpLeg';
    const silk: Skin = (_, y) => blend(leg, 'Hips', (y - 84) / 16);
    const arc = (t: number, bias = 0, out = 0): Point[] => Array.from({ length: 33 }, (_, i) => {
      const a = i * Math.PI / 32, c = Math.cos(a), w = Math.sin(a);
      const hip = 7.4 + 0.2 * t, fold = (0.38 + t * 0.41) * Math.cos(a * 12 + t);
      const x = hip * (1 - c ** 6) + (8.85 + t * 0.87 + fold + out) * w;
      const y = 101 - (23.5 + 6 * w - 4 * c) * t + bias;
      return [s * x, y, (12.5 + 1.95 * t + fold + out) * c];
    });
    b.sheet([0, 0.16, 0.39, 0.57, 0.76, 0.9, 1].map(t => arc(t)), teal, silk);
    for (const [y, width, hue] of [[0, 1.14, gold], [1.09, 2.27, midnight], [3.15, 0.46, gold]]) {
      b.sheet([arc(1, y, 0.22), arc(1, y + width, 0.23)], hue, silk);
    }
    const braid = [0, 0.22, 0.48, 0.69, 0.82, 1].map(t => arc(t, 0, 0.25));
    for (const i of [0, 16, 32]) b.cord(braid.map(row => row[i]), i === 16 ? 0.48 : 0.29, gold, silk);
    for (const i of [0, 32]) {
      const d = i === 0 ? 1 : -1;
      b.sweep([braid[1][i + 2 * d], braid[3][i + 2 * d], braid[4][i + 4 * d], braid[5][i + 8 * d]], 0.53, gold, silk);
    }
  }
  // A broad waist wrap and a buckled, bevelled belt.
  b.form([[95.3, 16.8, 13.7], [98, 17.2, 13.9], [100, 16.4, 13.5], [105.8, 14.9, 11.3]], red, 'Hips', 0, 0.018);
  b.form([[98, 17.6, 14.3], [99.3, 17.7, 14.3], [104.3, 15.8, 12.6], [105, 15.3, 12.1]], leather, 'Hips');
  b.form([[103.6, 16.3, 13], [104.5, 15.89, 12.71]], gold, 'Hips');
  for (const s of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      const a = i * 0.53;
      b.oval([16.8 * Math.sin(a), 101, s * 13.43 * Math.cos(a)], [0.95, 0.95, 0.95], bronze, 'Hips');
    }
    b.oval([0, 101.2, 13.7 * s], [4.75, 3.66, 1.55], gold, 'Hips');
    b.oval([0, 101.2, 14.44 * s], [3.82, 2.88, 1.31], midnight, 'Hips');
    b.oval([0, 101.2, 15.38 * s], [1.82, 1.91, 0.85], jade, 'Hips');
  }
  b.form([[90.1, 3.7, 2.9, -14.2, -10.3], [91, 5.74, 4.5, -14, -10.3], [99, 5.64, 4.4, -13.9, -10.3], [100.2, 4.8, 2.8, -13.9, -10.3]], leather, 'Hips');
  b.oval([-14, 97, -13.8], [5.25, 3.71, 1.4], 0x813c20, 'Hips');
  b.oval([-14, 95.7, -15], [1.15, 1.15, 0.62], gold, 'Hips');
}

function limbs(b: Tailor, side: number): void {
  const prefix = side > 0 ? 'Left' : 'Right';
  const thigh = prefix + 'UpLeg',
    shin = prefix + 'Leg',
    foot = prefix + 'Foot';
  const leg: Skin = (_, y) => (y > 85 ? blend(thigh, 'Hips', (y - 86) / 15) : blend(shin, thigh, (y - 51) / 13));
  const ring = (y: number, w: number, d: number, z = 0): Ring => [
    y,
    w,
    d,
    side * (10.5 - 3.5 * THREE.MathUtils.clamp((y - 20) / 70, 0, 1)),
    z,
  ];
  b.form(
    [
      ring(35, 4.2, 4.2),
      ring(42, 5.48, 5.48),
      ring(46, 8.2, 8.2),
      ring(54, 7.1, 7.6),
      ring(58, 6.9, 7),
      ring(63, 8, 9),
      ring(72, 8.45, 9.65),
      ring(83, 6.84, 7.81),
      ring(94, 5.62, 7),
    ],
    midnight,
    leg,
    0,
    0.05
  );
  b.form(
    [
      ring(7, 4.5, 5),
      ring(13, 4.1, 5),
      ring(17, 5.4, 6),
      ring(20, 4.87, 5.6),
      ring(29, 6.4, 6.3, -1),
      ring(39, 6.7, 6.6, -1),
      ring(42, 7.5, 7.8, -1),
      ring(43.5, 5.82, 6.08, -0.5),
    ],
    leather,
    shin
  );
  for (const y of [15, 19, 36, 41]) {
    const radius = y === 41 ? 7.68 : y === 36 ? 6.95 : 5.43;
    const z = y > 30 ? -1 : 0;
    b.form(
      [
        ring(y - 1.42, radius - 0.86, radius - 0.56, z),
        ring(y - 1.29, radius, radius + 0.36, z),
        ring(y, radius, radius + 0.36, z),
        ring(y + 0.18, radius - 0.68, radius - 0.3, z),
      ],
      y === 41 || y === 15 ? gold : bronze,
      shin
    );
  }
  // A shaped greave and a strap wrapping the calf.
  b.form([ring(20, 5.2, 6), ring(24, 6.1, 6.71, -0.6), ring(32, 6.96, 7.08, -0.91), ring(36, 7.16, 7.18, -1)], midnight, shin);
  for (const d of [-1, 1]) {
    b.sweep([[side * 10, 21, d * 5.5], [side * 15.98, 27, d * 2.4 - 0.7], [side * 15.8, 34, -d * 3.49 - 1]], 0.86, bronze, shin, 0.33);
    b.sweep([[side * 10, 20.8, d * 5.78], [side * 10, 30, d * 7.13 - 1], [side * 9.62, 36.4, d * 7.41 - 1]], 1.21, bronze, shin);
  }
  b.oval([side * 10.2, 30, 6.52], [1.72, 3.91, 0.68], bronze, shin);
  b.oval([side * 10.2, 30, 7.22], [0.96, 2.1, 0.37], gold, shin);
  const sole: Skin = (_x, _y, z) => blend(foot, prefix + 'ToeBase', (z - 10) / 6);
  b.form([ring(0.18, 0.01, 0.01, 5.2), ring(0.3, 5.44, 12.61, 5.2), ring(2.55, 5.65, 12.65, 5.2)], ink, sole);
  b.form(
    [
      ring(2.48, 5.68, 12.61, 5.2),
      ring(5.56, 5.8, 12.28, 5.15),
      ring(7.35, 5.5, 10.4, 4.1),
      ring(10, 5.2, 7, 1.3),
      ring(14, 4.68, 5.66),
      ring(16, 4.34, 4.54),
    ],
    leather,
    sole
  );
  b.form([ring(2.5, 5.82, 12.8, 5.2), ring(3.25, 5.85, 12.75, 5.2)], bronze, sole);

  const upper = prefix + 'Arm',
    lower = prefix + 'ForeArm';
  const arm: Skin = (x) =>
    Math.abs(x) < 19 ? blend('Spine2', upper, (Math.abs(x) - 6) / 12) : blend(upper, lower, (Math.abs(x) - 30) / 8);
  b.form(
    [
      [7, 4, 7],
      [11, 6.1, 7.28],
      [14, 6.6, 7.3],
      [20, 6.1, 6.35],
      [25, 5.34, 5.67],
      [32, 4.31, 4.52],
      [34, 4.33, 4.31],
      [40, 4.4, 4.4],
      [50, 3.24, 3],
      [54.9, 2.72, 2.47],
    ],
    midnight,
    arm,
    side
  );
  // Three nested leaves of lacquered armour with a polished lip. The
  // sword shoulder has less coverage so the arm can reach across the body.
  for (let i = 0; i < (side > 0 ? 3 : 2); i++) {
    const x = 20 - i * 4.1, r = 7.8 + i * 0.91;
    b.form([[x - 6.5, r - 3, r - 2], [x - 4, r - 0.2, r], [x - 1.1, r, r + 0.7], [x, r - 0.4, r]], i === 1 ? teal : midnight, arm, side);
    b.form([[x - 1.42, r + 0.02, r + 0.67], [x - 1.2, r + 0.35, r + 0.96], [x - 0.33, r + 0.19, r + 0.56], [x, r - 0.32, r + 0.12]], i === 1 ? bronze : gold, arm, side);
  }
  for (const d of [-1, 1]) {
    b.oval([side * 15, 127.4, d * 9.03], [2.32, 2.53, 0.97], gold, arm);
    b.oval([side * 15, 127.4, d * 9.77], [1.37, 1.58, 0.66], jade, arm);
    const line: Point[] = [[side * 40, 127.1, d * 5.27], [side * 44.7, 127.1, d * 4.96], [side * 51, 127.1, d * 3.92]];
    b.sweep(line, 1.66, bronze, lower);
    b.sweep(line.map(([x, y, z]) => [x, y, z + d * 1.17]), 0.7, gold, lower);
  }
  b.form(
    [
      [22.6, 5.96, 6.35],
      [23.63, 5.9, 6.28],
    ],
    bronze,
    upper,
    side
  );
  b.form(
    [
      [37.5, 4.94, 5.3],
      [42, 5.02, 5.16],
      [51.4, 3.66, 3.79],
      [54.6, 3.46, 3.75],
    ],
    leather,
    lower,
    side
  );
  for (const x of [38, 41, 51, 54]) {
    const r = x < 50 ? 5.27 : 4.03;
    b.form(
      [
        [x - 0.74, r - 0.7, r - 0.52],
        [x - 0.6, r, r + 0.2],
        [x + 0.6, r, r + 0.2],
        [x + 0.74, r - 0.7, r - 0.52],
      ],
      x === 41 ? bronze : gold,
      lower,
      side
    );
  }
  if (side < 0) {
    b.oval([-53, 128, -4.1], [1.7, 1.9, 1.75], gold, lower);
    b.oval([-53, 128, -5.46], [0.93, 1, 0.68], jade, lower);
  }
}

/** Somebody's own face and hair, on the same bones. */
function visage(b: Tailor, p: Look): void {
  const head = 'Head',
    w = p.wide,
    // the chin comes down from the mouth as the jaw grows longer
    y = (v: number) => (v < 143 ? 143 - (143 - v) * p.long : v),
    lip = shade(p.skin, 0.62),
    crease = shade(p.skin, 0.78),
    fur = p.hair;
  b.form([[128, 5, 4], [136, 4.2 * w, 4.6], [141, 5 * w, 5]], p.skin, (_, v) => blend('Neck', head, (v - 131) / 7));
  b.form(
    [[y(134.8), 0.2, 0.3, 0, 5], [y(135.5), 3.3 * w, 4.4, 0, 3.5], [y(137.6), 6.5 * w, 6.3, 0, 2.1], [y(140.4), 8.6 * w, 8.1, 0, 0.9], [143.5, 9.5 * w, 9.2], [146, 9.9 * w, 9.6, 0, -0.7], [151, 9.7 * w, 10, 0, -1.2], [155, 7.1 * w, 8, 0, -1.5], [158, 0.1, 0.1]],
    p.skin,
    head
  );
  const e = p.eyes;
  for (const side of [-1, 1]) {
    b.oval([9.45 * w * side, 142.6, 0], [1.58, 2.5, 1.05], p.skin, head, -side * 0.23);
    const x = 4.1 * w * side;
    b.oval([x, 144.5, 8.02], [2.3 * e, 1.24 * e, 1.15], ink, head, 0.1 * side, true);
    b.oval([x, 144.3, 8.18], [2.12 * e, 1.1 * e, 1.18], 0xfff2dc, head, 0.1 * side, true);
    b.oval([x * 0.92, 144.36, 8.95], [1.08 * e, 1.1 * e, 0.47], 0x3e2014, head, 0, true);
    b.oval([x * 0.92, 144.45, 9.31], [0.72 * e, 0.86 * e, 0.22], ink, head, 0, true);
    b.oval([x * 0.92 - 0.32, 144.95, 9.57], [0.27, 0.27, 0.13], 0xffffff, head, 0, true);
    b.cord([[1.7 * side, 146.4 + e, 8.95], [4 * w * side, 147.4 + e, 8.38], [6.9 * w * side, 146.7 + e, 6.6]], p.old ? 0.62 : 0.46, p.old ? fur : 0x1c161c, head);
    b.oval([side * 6 * w, 141.4, 6.6], [1.9, 1.3, 1.1], shade(p.skin, 1.06), head, 0.08 * side);
    if (p.old) {
      b.cord([[2.4 * side, 142.6, 8.7], [4.4 * w * side, 142.2, 8.1], [6.4 * w * side, 142.8, 6.7]], 0.17, crease, head);
      b.cord([[2.1 * side, 141.6, 9.1], [3.5 * side, y(139.8), 8.6], [3.6 * side, y(138.2), 7.9]], 0.17, crease, head);
    }
    if (p.glasses) {
      const ring: Point[] = Array.from({ length: 13 }, (_, i) => [x + Math.cos((i / 12) * tau) * 2.9, 144.4 + Math.sin((i / 12) * tau) * 2.6, 9.9]);
      b.cord(ring, 0.24, 0x3a2a1a, head);
      b.cord([[x + 2.9 * side, 144.8, 9.7], [9.3 * w * side, 144.8, 5], [9.8 * w * side, 144, 0]], 0.2, 0x3a2a1a, head);
    }
  }
  if (p.wear === 'sari') {
    b.oval([0, 148.4, 8.9], [0.75, 0.75, 0.4], 0xb02a24, head);
    for (const s of [-1, 1]) (b.oval([10 * w * s, 139.8, 0.4], [0.7, 0.8, 0.6], gold, head), b.oval([10 * w * s, 137.9, 0.4], [1.1, 1.5, 1.1], gold, head));
  }
  if (p.glasses) b.cord([[-1.4 * w, 144.9, 10], [0, 145.3, 10.3], [1.4 * w, 144.9, 10]], 0.2, 0x3a2a1a, head);
  if (p.old) for (const v of [149.2, 150.6]) b.cord([[-4, v, 8.35], [0, v + 0.35, 8.75], [4, v, 8.35]], 0.15, crease, head);
  b.oval([0, 143.4, 8.9], [0.75 * p.nose, 2.3, 0.9], p.skin, head);
  b.oval([0, 141.9, 9.3], [1.15 * p.nose, 1.05 * p.nose, 1.25 * p.nose], shade(p.skin, 1.04), head);
  b.cord([[-2.3 * w, y(139.6), 8.6], [0, y(139.2), 8.95], [2.3 * w, y(139.6), 8.6]], 0.34, lip, head);
  if (p.beard === 'moustache' || p.beard === 'long') for (const s of [-1, 1]) b.cord([[0, 140.5, 9.6], [2.4 * s, 140.3, 9.3], [4.6 * s, p.beard === 'long' ? 138.6 : 141.2, 8]], 0.72, fur, head);
  if (p.beard === 'short' || p.beard === 'long') {
    const deep = p.beard === 'long' ? 9 : 1.2;
    b.form([[y(135) - deep, 0.4, 0.4, 0, 6.5], [y(135) - deep * 0.55, 3.2 * w, 2.4, 0, 6], [y(135.4), 5.4 * w, 4.6, 0, 4.2], [y(138), 7.7 * w, 6.9, 0, 2.2], [y(138.9), 8.4 * w, 7.5, 0, 1.3]], fur, head);
    for (const s of [-1, 1]) b.oval([8.7 * w * s, 141.8, 2.6], [0.95, 3.4, 2.4], fur, head);
  }
  headwear(b, p);
}

function headwear(b: Tailor, p: Look): void {
  const head = 'Head', w = p.wide, fur = p.hair;
  const cap = (hue: number, big = 1) => {
    b.oval([0, 148, -4.5], [10.6 * w * big, 11.9 * big, 10.7 * big], hue, head);
    b.oval([0, 153, -1.7], [10.8 * w * big, 7.4 * big, 11.6 * big], hue, head);
  };
  const back = (hue: number) => b.oval([0, 145.5, -5], [10.1 * w, 8.5, 8.6], hue, head);
  switch (p.style) {
    case 'bald':
      b.oval([0, 150.4, -2], [9.75 * w, 8.6, 10], p.skin, head);
      if (p.old) for (const s of [-1, 1]) b.oval([8.8 * w * s, 144.4, -3], [1.6, 3, 4.4], fur, head);
      break;
    case 'short':
      cap(fur, 0.985);
      for (const s of [-1, 1]) b.cord([[1.5 * s, 153, 8.6], [6 * s, 152.6, 7.2], [9.4 * w * s, 149, 3.4], [9.5 * w * s, 145.4, 1.6]], 1.5, fur, head);
      b.cord([[-6, 152.4, 7.4], [-1, 155.4, 8.4], [5, 154, 7.6]], 1.9, fur, head);
      break;
    case 'curls':
      for (let i = 0; i < 46; i++) {
        const a = i * 2.4,
          v = 1 - (i / 46) * 1.25,
          r = Math.sqrt(Math.max(0, 1 - v * v)),
          z = Math.sin(a) * r;
        if (z > 0.55 && v < 0.5) continue; // not over the face
        b.oval([Math.cos(a) * r * 10.6 * w, 149 + v * 10, z * 10.6 - 1.8], [3.5, 3.3, 3.5], i % 3 ? fur : shade(fur, 1.5), head);
      }
      back(fur);
      break;
    case 'braid':
    case 'bun':
    case 'knot':
      cap(fur);
      // parted in the middle
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.cord([[s * 0.5, 154.4 + i, 7.6 - i * 2.4], [s * (6 + i), 152.4 + i * 0.6, 6 - i * 2.2], [s * 9.9 * w, 147, 1.6 - i * 2]], 1.35, i % 2 ? shade(fur, 1.4) : fur, head);
      if (p.style === 'braid') {
        const down: Skin = (_, v) => (v > 132 ? blend('Neck', head, (v - 128) / 8) : 'Spine2');
        // over the shoulder, where it can be seen
        for (let i = 0; i < 12; i++) b.oval([8.6 + (i % 2 ? 0.5 : -0.5), 145 - i * 2.9, -7 + Math.min(17.6, i * 3.4)], [2.9 - i * 0.1, 2.4, 2.6 - i * 0.08], i % 2 ? shade(fur, 1.5) : fur, down);
        b.oval([8.6, 109.6, 10.9], [2.1, 1.5, 1.9], p.cloth, 'Spine2');
        b.oval([8.6, 106.4, 10.9], [1.3, 2.8, 1.3], fur, 'Spine2');
      } else if (p.style === 'bun') {
        b.oval([0, 148, -15.6], [6, 5.8, 4.6], fur, head);
        b.cord([[-5, 146, -13.6], [0, 143.6, -16.6], [5, 146, -13.6]], 0.8, p.cloth, head);
        for (let i = 0; i < 6; i++) b.oval([Math.cos(i) * 5.4, 148 + Math.sin(i) * 5.2, -15], [1.15, 1.15, 0.9], 0xfff4e0, head);
      } else b.oval([0, 162, -5], [6, 5, 5.6], fur, head);
      break;
    case 'turban':
      back(fur);
      for (let i = 0; i < 6; i++) {
        const lift = 149.4 + i * 1.75,
          r = 11.9 - Math.abs(i - 1.5) * 0.75;
        b.cord(Array.from({ length: 13 }, (_, k): Point => [Math.cos((k / 12) * tau) * r * w, lift + Math.sin((k / 12) * tau + i * 0.9) * 1.7, Math.sin((k / 12) * tau) * r - 1.4]), 2.05, i % 2 ? shade(p.cloth, 0.82) : p.cloth, head);
      }
      b.oval([0, 156, -1.6], [8.6 * w, 5.6, 8.8], p.cloth, head);
      b.cord([[-6, 151, -11], [-8, 143, -13], [-7, 134, -12.4]], 1.7, p.cloth, (_, v) => blend('Spine2', head, (v - 131) / 9));
      break;
    case 'shawl':
      cap(p.cloth, 1.09);
      for (const s of [-1, 1]) {
        b.cord([[s * 3, 158.6, 7.2], [s * 9.6 * w, 154, 6.2], [s * 11.2 * w, 146, 3.4], [s * 9.4 * w, 137, 2.4], [s * 7.6, 131, 4]], 2.2, p.cloth, (_, v) => blend('Spine2', head, (v - 129) / 9));
        b.cord([[s * 0.4, 155.8, 8.4], [s * 6.4 * w, 153, 7.3], [s * 9.2 * w, 148, 4.4]], 1, fur, head);
      }
      b.form([[118, 15.5, 12.4, 0, -1], [124, 16.8, 12, 0, -1], [129.5, 14, 11, 0, -1], [134, 9.6, 9.2, 0, -1.4], [138, 9.4, 8.6, 0, -3.4]], p.cloth, (_, v) => blend('Spine2', 'Neck', (v - 128) / 8), 0, 0.03);
      b.form([[118, 15.7, 12.6, 0, -1], [119.6, 16, 12.7, 0, -1]], gold, 'Spine2', 0, 0.03);
      break;
    case 'cap':
      back(fur);
      b.form([[149, 10.6 * w, 11.2, 0, -1.4], [152, 10.9 * w, 11.5, 0, -1.4], [157, 9.7 * w, 10.4, 0, -1.8], [160, 5.6 * w, 6.4, 0, -2], [161, 0.2, 0.2, 0, -2]], p.cloth, head);
      b.form([[148.6, 10.9 * w, 11.5, 0, -1.4], [151.6, 11.2 * w, 11.8, 0, -1.4]], shade(p.cloth, 0.6), head);
      for (let i = 0; i < 10; i++) b.oval([Math.cos((i / 10) * tau) * 11.1 * w, 150.2, Math.sin((i / 10) * tau) * 11.7 - 1.4], [0.7, 0.7, 0.7], gold, head);
      break;
    case 'straw':
      back(fur);
      b.form([[150.6, 22, 22, 0, -1], [152, 21.4, 21.4, 0, -1], [155, 12.4, 12.6, 0, -1], [160, 7.6, 7.8, 0, -1], [164, 0.3, 0.3, 0, -1]], p.cloth, head, 0, 0.012);
      b.form([[150.4, 21.6, 21.6, 0, -1], [153.6, 11.6, 11.8, 0, -1]], shade(p.cloth, 0.6), head);
      b.form([[154.4, 12.7, 12.9, 0, -1], [156.4, 11.6, 11.8, 0, -1]], 0xa03a2a, head);
  }
}

/** What moves in a face: the lids are in the mesh, and the mouth opens in front of the lips. */
export interface Face {
  mesh: THREE.SkinnedMesh;
  /** 0 shut, 1 wide open. */
  speak(open: number): void;
}
const MOUTH = new THREE.SphereGeometry(1, 14, 8),
  DARK = new THREE.MeshStandardMaterial({ color: 0x3a1210, roughness: 0.6 });
const people = new Map<string, THREE.BufferGeometry>();
/** Dress a cloned body as one particular person. Each is sewn once and kept. */
export function dressPerson(body: THREE.Object3D, p: Look): Face | undefined {
  const mesh = body.getObjectByName('Ch03') as THREE.SkinnedMesh | undefined;
  if (!mesh?.isSkinnedMesh) return;
  const key = JSON.stringify(p);
  let g = people.get(key);
  if (!g) {
    const b = new Tailor(mesh.skeleton);
    b.hands(mesh.geometry);
    b.redye(skin, p.skin);
    clothe(b, p);
    b.cloth(0);
    visage(b, { ...p, cloth: dye(p.cloth) });
    b.soften(0.52);
    people.set(key, (g = b.finish()));
  }
  mesh.geometry = g;
  mesh.material = spun;
  mesh.updateMorphTargets();
  const at = mesh.skeleton.bones.findIndex((b) => b.name.endsWith('Head')),
    mouth = new THREE.Mesh(MOUTH, DARK),
    // from the tailor's measure to the bone's own
    fit = new THREE.Matrix4().multiplyMatrices(mesh.skeleton.boneInverses[at], mesh.bindMatrix),
    low = 143 - (143 - 139.2) * p.long;
  mouth.matrixAutoUpdate = mouth.visible = false;
  mesh.skeleton.bones[at].add(mouth);
  const place = new THREE.Vector3(0, low * 0.01, 0.0872),
    size = new THREE.Vector3(),
    level = new THREE.Quaternion();
  return {
    mesh,
    speak(open) {
      if (!(mouth.visible = open > 0.06)) return;
      mouth.matrix.compose(place, level, size.set(0.017 * p.wide - 0.004 * open, 0.0115 * open, 0.005)).premultiply(fit);
      mouth.matrixWorldNeedsUpdate = true;
    },
  };
}

let wardrobe: THREE.BufferGeometry | undefined,
  bare: THREE.BufferGeometry | undefined;

/** Cloth dyes per co-op player (midnight, indigo, teal); the first is the traveller's own. Same cut,
 * so friends read as different people at a glance without new art. */
const DYES = [
  [midnight, indigo, teal],
  [0x3b1420, 0x7a2430, 0xd0782a], // maroon and saffron
  [0x14301f, 0x2f6a3e, 0xe8dcc0], // forest and ivory
  // Earth's villagers wear the same cut in their own village colours (never a co-op player's).
  [0x4a2a16, 0xa8682e, 0xf0e2c0], // ochre and homespun
  [0x1d2a4a, 0x3a5aa0, 0xe0c060], // indigo and turmeric
  [0x4a1a3a, 0xa03a6a, 0xf2d0a0], // rose
  [0x2a2622, 0xe8e2d0, 0xc0402a], // white with a red border
  [0x2a3a1a, 0x7a8a3a, 0xe8c87a], // olive and wheat
  [0x3a1a10, 0xc0502a, 0xf4e0b0], // terracotta
];
/** The first village dye (looks VILLAGE … VILLAGE+5). */
export const VILLAGE = 3;
const dyed: THREE.BufferGeometry[] = [];

/** The traveller's costume in player `look`'s dyes (shared per look). Call after dressTraveller. */
export function dyedWardrobe(look: number): THREE.BufferGeometry | undefined {
  if (!wardrobe || !DYES[look]) return wardrobe;
  if (!look) return wardrobe;
  if (dyed[look]) return dyed[look];
  const g = wardrobe.clone(),
    colours = g.getAttribute('color') as THREE.BufferAttribute,
    from = DYES[0].map((h) => new THREE.Color(h)),
    to = DYES[look].map((h) => new THREE.Color(h)),
    c = new THREE.Color();
  for (let i = 0; i < colours.count; i++) {
    c.fromBufferAttribute(colours, i);
    const k = from.findIndex((f) => Math.abs(f.r - c.r) + Math.abs(f.g - c.g) + Math.abs(f.b - c.b) < 1e-4);
    if (k >= 0) colours.setXYZ(i, to[k].r, to[k].g, to[k].b);
  }
  return (dyed[look] = g);
}
const woven = new THREE.MeshStandardMaterial({
  vertexColors: true,
  metalness: 0,
  roughness: 0.67,
  side: THREE.DoubleSide,
});
// Keep a single skinned draw. The brocade is woven in bind space so the
// pattern stretches with the skirt. Fade fine details before they shimmer.
woven.onBeforeCompile = (sh) => {
  const varying = 'varying float vSurface; varying vec3 vCut;';
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float surface; ' + varying)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurface = surface; vCut = position * 100.;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', '#include <common>\n' + varying)
    .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
      if (vSurface == 1.) {
        metalnessFactor = .38;
        roughnessFactor = .29;
        diffuseColor.rgb *= 1.23;
      } else if (vSurface == 2.) {
        roughnessFactor = .17;
        totalEmissiveRadiance += diffuseColor.rgb * .43;
      } else if (vSurface == 3.) {
        vec2 q = vec2(vCut.x + .58 * vCut.z, vCut.y);
        vec2 d = abs(fract(q / vec2(5.2, 6.4)) - .5);
        float w = length(fwidth(q));
        float thread = 1. - smoothstep(.04, .1 + w * .1, abs(d.x + d.y - .37));
        diffuseColor.rgb *= .92 + .22 * thread * (1. - smoothstep(.5, 2., w));
        diffuseColor.rgb *= .85 + .15 * smoothstep(0., 5., abs(vCut.y - 96.));
        roughnessFactor = .54;
      } else if (vSurface == 4.) {
        roughnessFactor = .48;
      }`)
    .replace('#include <opaque_fragment>', `
      float edge = 1. - saturate(dot(normal, normalize(vViewPosition)));
      float sky = smoothstep(-.65, .65, normal.y);
      outgoingLight += edge * edge * (.016 + .09 * sky) * (vSurface == 1. ? vec3(1.8, 1.2, .42) : vec3(.62, .79, 1.));
      #include <opaque_fragment>`);
};
/** Only replace the cloned traveller's mesh. Earth residents still own their original appearance. */
export function dressTraveller(body: THREE.Object3D): THREE.SkinnedMesh | undefined {
  const mesh = body.getObjectByName('Ch03') as THREE.SkinnedMesh | undefined;
  if (!mesh?.isSkinnedMesh) return;
  bare ??= mesh.geometry;
  if (!wardrobe) {
    const b = new Tailor(mesh.skeleton, true);
    b.hands(mesh.geometry);
    face(b);
    topknot(b);
    dress(b);
    limbs(b, -1);
    limbs(b, 1);
    wardrobe = b.finish();
  }
  mesh.geometry = wardrobe;
  mesh.material = woven;
  mesh.updateMorphTargets();
  return mesh;
}

/** The second and third players are the traveller's own brothers or sisters, twins or triplets: one face, one skin, one colour of hair.
 * They are told apart by their outline from afar, and by how they wear their hair and what is dyed which colour. */
const PLAIN: Look = { skin, hair, style: 'knot', cloth: 0, beard: '', wide: 1, long: 1, nose: 1, eyes: 1, old: false, girth: 1, coat: [0, 0, 0], wear: 'kurta', print: 'plain', has: '' };
const FRIENDS: Look[] = [
  { ...PLAIN, style: 'straw', cloth: 0xdcb566 },
  { ...PLAIN, style: 'curls', cloth: 0xe8dcc0 },
];
const friends: THREE.BufferGeometry[] = [];
/** Dress player `slot` (0 is Ajita, who stays as they are). Call after dressTraveller. */
export function dressFriend(mesh: THREE.SkinnedMesh, slot: number): void {
  const p = FRIENDS[slot - 1];
  if (!p || !bare) return;
  if (!friends[slot]) {
    const b = new Tailor(mesh.skeleton, true);
    b.hands(bare);
    dress(b);
    limbs(b, -1);
    limbs(b, 1);
    DYES[0].forEach((from, i) => b.redye(from, DYES[slot][i]));
    face(b);
    headwear(b, p);
    if (slot === 2) {
      // a short cape over the shoulders, and a band to hold the curls
      const over: Skin = (_, y) => blend('Spine2', 'Neck', (y - 129) / 8);
      b.form([[112, 24, 15.5, 0, -1], [118, 22.5, 14.8, 0, -1], [125, 18.5, 12.6, 0, -1], [130, 11.5, 9.6, 0, -1], [134, 7.4, 7.2, 0, -1]], DYES[2][2], over, 0, 0.03);
      b.form([[111.4, 24.5, 15.9, 0, -1], [113.4, 24.1, 15.7, 0, -1]], gold, over, 0, 0.03);
      b.form([[150.2, 10.9, 11.1, 0, -0.6], [152.6, 10.7, 10.9, 0, -0.8]], DYES[2][1], 'Head');
    }
    friends[slot] = b.finish();
  }
  mesh.geometry = friends[slot];
  mesh.updateMorphTargets();
}
