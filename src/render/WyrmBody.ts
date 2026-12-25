import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Wyrm } from '../core/world/Wyrms';
import type { Shape } from '../core/world/Sites';

/**
 * The long ones. A body is a string of overlapping rings that each follow the one before, so it always lies along the way it
 * came; Kāliya's front parts into seven necks, a dragon's rises to one maned head. Everything of one kind is one draw call.
 */
const RINGS = 26,
  GAP = 0.42,
  NECK = 8;

const c = new THREE.Color();
/** One colour over a shape, with no seams: ready to be joined with others. */
function dyed(g: THREE.BufferGeometry, hex: number, under?: number): THREE.BufferGeometry {
  const f = g.index ? g.toNonIndexed() : g,
    p = f.getAttribute('position'),
    out = new Float32Array(p.count * 3),
    b = new THREE.Color(under ?? hex);
  f.computeBoundingBox();
  const { min, max } = f.boundingBox!;
  for (let i = 0; i < p.count; i++) {
    const k = under === undefined ? 1 : THREE.MathUtils.smoothstep((p.getY(i) - min.y) / Math.max(1e-6, max.y - min.y), 0.24, 0.42);
    c.setHex(hex).lerp(b, 1 - k).toArray(out, i * 3);
  }
  f.setAttribute('color', new THREE.BufferAttribute(out, 3));
  f.deleteAttribute('uv');
  return f;
}
const ball = (w: number, h: number, d: number, x = 0, y = 0, z = 0, n = 14): THREE.BufferGeometry => new THREE.SphereGeometry(1, n, Math.round(n * 0.7)).scale(w, h, d).translate(x, y, z);
const cone = (r: number, h: number, x: number, y: number, z: number, rx: number, rz = 0, n = 7): THREE.BufferGeometry => new THREE.ConeGeometry(r, h, n).rotateX(rx).rotateZ(rz).translate(x, y, z);
const darker = (hex: number, k: number): number => new THREE.Color(hex).multiplyScalar(k).getHex();

/** A ring of the body, one across: belly plates below, a crest or a band above. */
function ring(w: Wyrm): THREE.BufferGeometry {
  const parts = [dyed(ball(1, 0.94, 1.5, 0, 0, 0, 16), w.back, w.belly), dyed(ball(1.015, 0.95, 0.24, 0, 0.012, 0.35, 16), darker(w.back, 0.55), darker(w.belly, 0.8))];
  if (w.kind === 'dragon') parts.push(dyed(cone(0.26, 1.05, 0, 1.12, -0.35, -0.7), w.belly), dyed(cone(0.16, 0.6, 0, 1, 0.55, -0.7), w.belly));
  return mergeGeometries(parts)!;
}
/** A cobra's head before its open hood, looking along +z. */
function hooded(w: Wyrm): THREE.BufferGeometry {
  const dark = darker(w.back, 0.5),
    parts = [
      dyed(ball(0.6, 0.74, 0.13, 0, -0.32, -0.12, 18), w.back),
      dyed(ball(0.5, 0.63, 0.08, 0, -0.34, -0.03, 18), w.belly),
      dyed(ball(0.2, 0.17, 0.36, 0, 0.12, 0.16), w.back),
      dyed(ball(0.17, 0.07, 0.29, 0, -0.03, 0.17), w.belly),
      dyed(cone(0.05, 0.2, 0, 0.36, 0.02, -0.3), 0xffc65c),
      dyed(ball(0.075, 0.075, 0.05, 0, 0.27, 0.1), 0xffc65c),
    ];
  for (let i = 0; i < 5; i++) parts.push(dyed(new THREE.BoxGeometry(0.5 - Math.abs(i - 1.5) * 0.06, 0.03, 0.03).translate(0, -0.05 - i * 0.15, 0.045), dark));
  for (const s of [-1, 1]) {
    parts.push(dyed(new THREE.TorusGeometry(0.12, 0.032, 6, 16).translate(s * 0.26, -0.18, 0.055), dark));
    parts.push(dyed(cone(0.018, 0.13, s * 0.07, -0.07, 0.42, Math.PI), 0xffffff));
    parts.push(dyed(new THREE.BoxGeometry(0.014, 0.01, 0.2).rotateY(s * 0.3).translate(s * 0.02, -0.03, 0.55), 0xd8304a));
  }
  return mergeGeometries(parts)!;
}
/** A dragon's: long jaws a little open, antlers, a mane streaming back, whiskers. */
function maned(w: Wyrm): THREE.BufferGeometry {
  const dark = darker(w.back, 0.6),
    mane = w.town === 1 ? 0xf0a03a : 0xf4f6fa,
    parts = [
      dyed(ball(0.46, 0.42, 0.56, 0, 0.05, 0), w.back),
      dyed(ball(0.31, 0.2, 0.62, 0, 0.08, 0.72), w.back),
      dyed(ball(0.26, 0.11, 0.56, 0, -0.24, 0.6).rotateX(0.16), w.belly),
      dyed(ball(0.2, 0.05, 0.44, 0, -0.13, 0.68).rotateX(0.1), 0xb02a3a),
      dyed(ball(0.14, 0.1, 0.12, 0, 0.23, 1.22), dark),
    ];
  for (const s of [-1, 1]) {
    parts.push(dyed(ball(0.17, 0.1, 0.2, s * 0.25, 0.32, 0.22).rotateZ(s * 0.05), dark));
    // antlers, a bough and two twigs
    parts.push(dyed(cone(0.07, 1.05, s * 0.26, 0.78, -0.38, -0.75, -s * 0.24), 0xe8d8b0));
    parts.push(dyed(cone(0.045, 0.45, s * 0.38, 0.82, -0.16, 0.2, -s * 0.5), 0xe8d8b0));
    parts.push(dyed(cone(0.04, 0.36, s * 0.42, 1.02, -0.5, 0.1, -s * 0.7), 0xe8d8b0));
    for (let i = 0; i < 4; i++) parts.push(dyed(cone(0.035, 0.13, s * 0.2, -0.05, 0.62 + i * 0.17, Math.PI), 0xffffff));
    for (let i = 0; i < 3; i++) parts.push(dyed(cone(0.03, 0.12, s * 0.17, -0.12, 0.66 + i * 0.16, 0), 0xffffff));
    parts.push(dyed(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(s * 0.2, 0.05, 1.18), new THREE.Vector3(s * 0.75, 0.02, 1.15), new THREE.Vector3(s * 1.0, -0.2, 0.5), new THREE.Vector3(s * 1.15, -0.05, -0.3)]), 14, 0.022, 5), mane));
  }
  for (let i = 0; i < 22; i++) {
    const a = (i / 21 - 0.5) * 4.6,
      long = 0.75 + 0.35 * Math.abs(Math.sin(i * 2.3));
    parts.push(dyed(new THREE.ConeGeometry(0.13, long, 5).translate(0, long / 2, 0).rotateX(-1.25 - 0.2 * Math.sin(i * 1.7)).translate(0, 0.34, -0.12).rotateZ(a), i % 3 ? mane : darker(mane, 0.82)));
  }
  return mergeGeometries(parts)!;
}
/** Its parts, made once for each wyrm and shared by every one of it there is (at its lair, and under each rider). */
const moulds = new Map<Wyrm, { ring: THREE.BufferGeometry; head: THREE.BufferGeometry; eyes: THREE.BufferGeometry; leg?: THREE.BufferGeometry; wing?: THREE.BufferGeometry }>();
function mould(w: Wyrm) {
  let m = moulds.get(w);
  if (!m) moulds.set(w, (m = { ring: ring(w), head: w.kind === 'naga' ? hooded(w) : maned(w), eyes: eyes(w), leg: w.kind === 'naga' ? undefined : leg(w), wing: w.town === 1 ? wing(w) : undefined }));
  return m;
}
const eyes = (w: Wyrm): THREE.BufferGeometry => mergeGeometries([-1, 1].map((s) => (w.kind === 'naga' ? ball(0.042, 0.05, 0.05, s * 0.15, 0.17, 0.32, 8) : ball(0.075, 0.08, 0.1, s * 0.31, 0.2, 0.33, 8))))!;
/** One leg with its claws, foot at y = 0, hip at y = 1. */
function leg(w: Wyrm): THREE.BufferGeometry {
  const parts = [dyed(ball(0.25, 0.42, 0.32, 0, 0.82, 0), w.back), dyed(new THREE.CylinderGeometry(0.15, 0.1, 0.65, 9).rotateX(0.35).translate(0, 0.36, 0.04), w.back), dyed(ball(0.17, 0.09, 0.24, 0, 0.08, 0.2), w.belly)];
  for (const x of [-0.12, 0, 0.12]) parts.push(dyed(cone(0.04, 0.22, x, 0.06, 0.5, Math.PI / 2), 0xf4ecd8));
  return mergeGeometries(parts)!;
}
/** The right wing, spread toward +x from the shoulder. */
function wing(w: Wyrm): THREE.BufferGeometry {
  const tips = [[1.5, 0.55, 0.35], [4.1, 0.5, -0.5], [3.5, 0.1, -2.1], [2.2, 0, -2.5], [0.7, 0, -2.1]] as const,
    v: number[] = [],
    root = [0, 0, 0];
  for (let i = 0; i < tips.length - 1; i++) {
    const [a, b] = [tips[i], tips[i + 1]],
      // (the edge between two fingers hangs in, like cloth)
      m = [((a[0] + b[0]) / 2) * 0.88, (a[1] + b[1]) / 2 - 0.12, ((a[2] + b[2]) / 2) * 0.88];
    v.push(...root, ...a, ...m, ...root, ...m, ...b);
  }
  const skin = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  skin.computeVertexNormals();
  const bone = (a: readonly number[], b: readonly number[], r: number) => {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    return dyed(new THREE.CylinderGeometry(r * 0.45, r, d.length(), 6).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), w.back);
  };
  return mergeGeometries([dyed(skin, darker(w.belly, 0.85)), bone(root, tips[0], 0.13), ...tips.slice(1).map((p) => bone(tips[0], p, 0.07))])!;
}

/** What it is doing this moment, from the fight or from whoever rides it. */
export interface WyrmPose {
  x: number;
  y: number;
  z: number;
  face: number;
  speed: number;
  /** Nose above level, and off the ground altogether. */
  pitch: number;
  fly: boolean;
  /** 0 → 1 as a blow is wound up; the blow itself, 1 → 0. */
  charge: number;
  strike: number;
  /** Which blow it is, from which side a sweep comes (1 or −1), and how far through the blow is (0 → 1). None: a plain bite. */
  shape?: Shape;
  side?: number;
  through?: number;
  /** Roaring, 1 → 0: head thrown up, and everything spread. */
  roar?: number;
  /** Struck just now; left open. */
  hurt: boolean;
  open: boolean;
  /** How many of its heads still stand up (7 for whoever has not been fought). */
  heads: number;
  /** It has yielded, and bows. */
  down: boolean;
  /** How far it has gone under water, in metres. */
  under?: number;
  lean?: number;
}

export class WyrmBody {
  readonly group = new THREE.Group();
  /** Where its foremost head is: what it breathes comes from there. */
  readonly mouth = new THREE.Vector3();
  private nodes = Array.from({ length: RINGS }, () => new THREE.Vector3(0, -999, 0));
  private o = new THREE.Object3D();
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.12, side: THREE.DoubleSide });
  private glow: THREE.MeshBasicMaterial;
  private rings: THREE.InstancedMesh;
  private necks: THREE.InstancedMesh;
  private heads: THREE.InstancedMesh;
  private eyes: THREE.InstancedMesh;
  private legs?: THREE.InstancedMesh;
  private wings?: THREE.Mesh[];
  /** Each head's own height and reach, following what it should be. */
  private rise: number[];
  private reach: number[];
  private lay: number[];
  /** How far its chest is up off the ground (below nothing: crouched). */
  private rear = 0;
  private chest = new THREE.Vector3();
  private seatAt = new THREE.Vector3();
  private stride = 0;
  private lost = true;

  constructor(
    readonly wyrm: Wyrm,
    readonly size: number
  ) {
    const n = wyrm.kind === 'naga' ? 7 : 1,
      make = (g: THREE.BufferGeometry, m: THREE.Material, many: number) => {
        const i = new THREE.InstancedMesh(g, m, many);
        i.frustumCulled = false;
        i.castShadow = i.receiveShadow = m === this.skin;
        this.group.add(i);
        return i;
      },
      cast = mould(wyrm);
    this.glow = new THREE.MeshBasicMaterial({ color: wyrm.breath, toneMapped: false });
    this.rings = make(cast.ring, this.skin, RINGS);
    this.necks = make(cast.ring, this.skin, n * NECK);
    this.heads = make(cast.head, this.skin, n);
    this.eyes = make(cast.eyes, this.glow, n);
    this.rise = Array(n).fill(1);
    this.reach = Array(n).fill(0);
    this.lay = Array(n).fill(0);
    if (cast.leg) this.legs = make(cast.leg, this.skin, 4);
    const span = cast.wing;
    if (!span) return;
    this.wings = [1, -1].map((s) => {
      const m = new THREE.Mesh(span, this.skin);
      m.scale.x = s;
      m.castShadow = true;
      this.group.add(m);
      return m;
    });
  }

  /** How thick it is at this ring, from the chest to the tip of the tail. */
  private girth(i: number): number {
    const u = i / (RINGS - 1);
    return this.size * (this.wyrm.kind === 'naga' ? 0.52 : 0.46) * Math.min(1, 0.82 + u * 1.4) * Math.max(0.07, 1 - u ** 2.1);
  }
  /** `floor`: the height of whatever is underfoot there. */
  pose(dt: number, t: number, p: WyrmPose, floor: (x: number, z: number) => number): void {
    const { nodes, o, a, b, size } = this,
      n = this.rise.length,
      naga = n > 1,
      sink = p.under ?? 0,
      shape = p.shape,
      leap = p.strike > 0 && shape === 'leap',
      through = p.through ?? 0,
      roar = p.roar ?? 0,
      sx = Math.sin(p.face),
      sz = Math.cos(p.face),
      lift = naga ? this.girth(0) * 0.92 : size * 0.95;
    this.stride += p.speed * dt;
    // up on its haunches before it slams, down on its belly before it leaps or bows
    const rear = leap ? 1.7 * Math.sin(through * Math.PI) : p.down ? -0.35 : shape === 'slam' ? p.charge * (naga ? 0.75 : 1.25) : shape === 'leap' || shape === 'wave' ? p.charge * (naga ? 0 : -0.42) : roar * 0.5;
    this.rear += (rear - this.rear) * (1 - Math.exp(-(p.strike ? 24 : 7) * dt));
    this.chest.set(p.x, p.y + lift + this.rear * size, p.z);
    // Each ring goes after the one before it. (Arrived from elsewhere, it lies straight out behind.)
    if (this.lost || nodes[0].distanceTo(this.chest) > 9) nodes.forEach((q, i) => q.set(this.chest.x - sx * i * GAP * size, this.chest.y, this.chest.z - sz * i * GAP * size));
    this.lost = false;
    nodes[0].copy(this.chest);
    for (let i = 1; i < RINGS; i++) {
      const q = nodes[i],
        r = this.girth(i),
        low = floor(q.x, q.z) + r * 0.9;
      if (p.fly) q.y = Math.max(low, q.y - dt * 0.4);
      else q.y += (low + (naga ? 0 : lift * 0.85 * Math.max(0, 1 - i / 16)) + this.rear * size * Math.max(0, 1 - i / (leap ? 16 : 6)) - q.y) * Math.min(1, dt * (leap ? 26 : 9));
      a.subVectors(q, nodes[i - 1]);
      // (turning where it stands, its shoulders come round with it, and it never rises out of its own back)
      if (i < 8) {
        const k = Math.min(1, dt * 11 * (1 - i / 8)) * a.length();
        a.x -= sx * k;
        a.z -= sz * k;
      }
      const l = a.length() || 1;
      q.copy(nodes[i - 1]).addScaledVector(a, (GAP * size) / l);
    }
    const sway = Math.min(1, 0.25 + p.speed / 9) * size;
    for (let i = 0; i < RINGS; i++) {
      const q = nodes[i],
        to = nodes[Math.max(0, i - 1)],
        r = this.girth(i),
        side = Math.sin(this.stride * 0.9 + t * 0.7 - i * 0.55) * 0.2 * sway * Math.min(1, i / 5),
        up = p.fly ? Math.sin(t * 2.6 - i * 0.5) * 0.24 * size * Math.min(1, i / 6) : 0;
      if (i) a.subVectors(to, q);
      else a.set(sx, Math.sin(p.pitch), sz);
      o.position.set(q.x + a.z * side * 2, q.y + up - sink, q.z - a.x * side * 2);
      b.copy(o.position).add(a);
      o.lookAt(b);
      if (p.lean) o.rotateZ(p.lean * 0.5 * Math.max(0, 1 - i / 9));
      // (the last of the tail is thin, but never a string of beads)
      o.scale.set(r, r, Math.max(r, GAP * size * 0.62));
      o.updateMatrix();
      this.rings.setMatrixAt(i, o.matrix);
    }

    // ── what rises in front ──
    const bowed = p.down,
      side = p.side ?? 1,
      flinch = p.hurt ? 0.35 : 0;
    for (let h = 0; h < n; h++) {
      const mid = (n - 1) / 2,
        off = h - mid,
        // they bow one by one, the outermost first
        rank = Math.abs(off) * 2 - +(off > 0),
        down = naga ? rank >= p.heads || (p.open && h % 2 === 0) : bowed || p.open,
        k = down ? 0 : p.charge,
        s = down ? 0 : p.strike,
        // the two or three heads in the middle do the biting
        bites = !naga || Math.abs(off) <= 1;
      let tall = naga ? (down ? 0.45 : 2.75 - Math.abs(off) * 0.24) : down ? 0.05 : 1.35,
        far = naga ? (down ? 1.55 : 0.55) : down ? 2.1 : 1.35,
        aside = naga ? off * (down ? 0.6 : 0.47) : 0;
      // Every blow has a body of its own, so that it can be read without looking at the ground.
      if (shape === 'sweep') {
        // laid right over to the side it comes from, and all the way across
        tall += k * (naga ? -0.55 : -0.3) - s * (naga ? 1.75 : 0.85);
        far += k * (naga ? 0.3 : 0) + s * (0.2 + (naga ? 2 : 1.3) * Math.sin(through * Math.PI));
        aside += side * (k * (naga ? 1.9 : 2.1) + s * 2.7 * Math.cos(through * Math.PI));
      } else if (shape === 'slam') {
        // as tall as it goes, then down: seven heads fall seven ways
        tall += k * 0.6 - s * (naga ? 2.2 : 0.95);
        far += k * -0.2 + s * (naga ? 3 * Math.cos(off * 0.85) - 0.55 : 1);
        aside = naga ? aside * (1 - 0.35 * k) * (1 - s) + s * 3 * Math.sin(off * 0.85) : 0;
      } else if (shape === 'wave') {
        // nose to the ground, breathing in; then up, with everything it has
        tall += k * -1.25 + s * 0.8;
        far += k * 0.35 - s * 0.3;
      } else if (shape === 'leap') {
        // flat, and looking along the line it will take
        tall += k * -0.95 + s * -0.2;
        far += k * 0.75 + s * 0.7;
      } else if (shape === 'arrow') {
        // high and far back, a mouthful; then all of it, out
        tall += k * 0.75 - s * (naga ? 0.35 : 0.25);
        far += k * (naga ? -0.55 : -0.5) + s * 1;
        aside *= 1 + 0.3 * k + 0.3 * s;
      } else if (k || s) {
        tall += bites ? k * (naga ? 0.35 : 0.4) - s * (naga ? 1.75 : 0.85) : -0.25 * s;
        far += bites ? k * -0.6 + s * (naga ? 2.5 : 1.45) : 0.2 * s;
      }
      if (!down) (tall += roar * 0.5), (aside *= 1 + roar * 0.45);
      far -= flinch;
      const follow = 1 - Math.exp(-(p.strike ? 24 : bowed ? 3.2 : 7) * dt);
      this.rise[h] += (tall - this.rise[h]) * follow;
      this.reach[h] += (far - this.reach[h]) * follow;
      this.lay[h] += (aside - this.lay[h]) * follow;
      const wide = this.lay[h] + (naga ? 0.09 * Math.sin(t * 1.5 + h * 1.9) : 0.12 * Math.sin(t * 1.1)),
        y1 = this.rise[h] * size + 0.08 * Math.sin(t * 1.9 + h * 1.3),
        z1 = this.reach[h] * size + (naga ? -Math.abs(off) * 0.1 : 0) * size,
        x1 = wide * size;
      // from the chest, back and up, then forward to the head
      for (let k = 0; k <= NECK; k++) {
        const u = k / NECK,
          v = 1 - u,
          x = 2 * v * u * x1 * 0.75 + u * u * x1,
          y = 2 * v * u * y1 * (naga ? 0.95 : 0.55) + u * u * y1,
          z = 2 * v * u * (naga ? -0.45 * size + z1 * 0.15 : Math.max(z1 * 0.72, size * 1.05)) + u * u * z1,
          tip = p.fly || !naga ? Math.sin(p.pitch) * z : 0;
        a.set(this.chest.x + sz * x + sx * z, this.chest.y + y + tip - sink, this.chest.z - sx * x + sz * z);
        if (k) {
          o.position.copy(b);
          o.lookAt(a);
          o.scale.setScalar((naga ? 0.27 : 0.44) * size * (1 - 0.3 * u) * (naga ? 1 - 0.25 * Math.sin(u * 3) : 1));
          o.updateMatrix();
          this.necks.setMatrixAt(h * NECK + k - 1, o.matrix);
        }
        b.copy(a);
      }
      o.position.copy(b);
      const splay = shape === 'slam' && naga ? off * 0.85 * s : shape === 'sweep' ? side * (k * 0.45 + s * 0.8 * Math.cos(through * Math.PI)) : naga ? off * 0.13 * (1 - s) : 0;
      o.rotation.set((down ? (naga ? 0.95 : 0.35) : (naga ? 0.12 - 0.3 * p.charge : -p.pitch * 0.7 + 0.08) + (shape === 'wave' ? k * 0.5 - s * 0.8 : 0) - roar * 0.75) - 0.35 * flinch, p.face + splay + 0.12 * Math.sin(t * 0.9 + h * 2.1), (p.lean ?? 0) * 0.35, 'YXZ');
      o.scale.setScalar(size * (naga ? 0.92 : 0.8));
      o.updateMatrix();
      this.heads.setMatrixAt(h, o.matrix);
      this.eyes.setMatrixAt(h, o.matrix);
      if (h === Math.floor(mid)) this.mouth.set(0, 0, naga ? 0.5 : 1.2).applyMatrix4(o.matrix);
    }
    // calm and spent, its eyes are only gold; winding up, they blaze
    this.glow.color.setHex(bowed ? 0x8a7440 : this.wyrm.breath).multiplyScalar(1 + p.charge * 1.6 + roar * 2);

    if (this.legs) {
      for (let i = 0; i < 4; i++) {
        const s = i % 2 ? 1 : -1,
          at = i < 2 ? 1 : 9,
          q = nodes[at],
          to = nodes[at - 1],
          face = Math.atan2(to.x - q.x, to.z - q.z),
          step = this.stride * 1.5 + (i === 0 || i === 3 ? 0 : Math.PI),
          moving = Math.min(1, p.speed / 3) * +!p.fly;
        o.position.set(q.x + Math.cos(face) * s * 0.42 * size, p.fly ? q.y - 0.62 * size : Math.max(floor(q.x, q.z), q.y - 1.05 * size) + 0.16 * size * Math.max(0, Math.sin(step)) * moving - sink, q.z - Math.sin(face) * s * 0.42 * size);
        o.rotation.set((p.fly || leap ? 0.95 : i < 2 ? Math.max(0, this.rear) * -0.7 : 0) + Math.cos(step) * 0.5 * moving, face, 0, 'YXZ');
        o.scale.set(size * 0.95, size * 0.95, size * 0.95);
        o.updateMatrix();
        this.legs.setMatrixAt(i, o.matrix);
      }
      this.legs.instanceMatrix.needsUpdate = true;
    }
    this.wings?.forEach((m, i) => {
      const s = i ? -1 : 1,
        q = nodes[2],
        beat = p.fly ? 0.15 + 0.62 * Math.sin(t * (4.6 + p.speed * 0.05)) : leap ? 0.35 : roar || shape === 'wave' ? 0.45 + 0.5 * (1 - Math.max(p.charge, p.strike, roar)) : 1.05 - 0.35 * this.rear + 0.05 * Math.sin(t * 1.3);
      m.position.set(q.x + sz * s * 0.3 * size, q.y + 0.35 * size - sink, q.z - sx * s * 0.3 * size);
      m.rotation.set(0, p.face - (p.fly ? 0 : s * 0.55), s * beat, 'YXZ');
      const k = size * (p.fly || leap ? 1.05 : 0.62 + 0.35 * Math.max(roar, shape === 'wave' ? p.charge : 0));
      m.scale.set(s * k, k, k);
    });
    for (const m of [this.rings, this.necks, this.heads, this.eyes]) m.instanceMatrix.needsUpdate = true;
    this.seatAt.copy(nodes[naga ? 2 : 3]);
    this.seatAt.y += this.girth(3) * 0.8;
  }
  /** A place along its back, from the chest (0) to the tip of the tail (25). */
  back(i: number): THREE.Vector3 {
    return this.nodes[i];
  }
  /** Where a rider sits: behind the heads, astride. */
  get seat(): THREE.Vector3 {
    return this.seatAt;
  }
  hide(): void {
    this.group.visible = false;
    this.lost = true;
  }
  dispose(): void {
    // (what they are made of is kept for the next time, and only leaves the graphics card)
    for (const m of [this.rings, this.necks, this.heads, this.eyes, this.legs]) (m?.geometry.dispose(), m?.dispose());
    this.wings?.[0].geometry.dispose();
    this.skin.dispose();
    this.glow.dispose();
    this.group.removeFromParent();
  }
}
