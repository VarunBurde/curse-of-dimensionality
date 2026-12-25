import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Procedural animals built from smooth, shaded parts: a body, tapering legs with hooves or paws, a neck,
 * a head with muzzle, ears and eyes, and each kind's own marks (the zebu's hump and dewlap, the yak's
 * skirt of hair, the camel's hump, antlers, horns, a beard, a tail with its tuft). Feet on y = 0, facing +x.
 */

export type Beast = 'cow' | 'goat' | 'snowgoat' | 'dog' | 'camel' | 'yak' | 'deer' | 'bird' | 'boar' | 'hare' | 'fowl';

interface Plan {
  len: number; // body length
  girth: number; // body radius
  leg: number; // leg length (shoulder to ground)
  neck: number; // neck length
  lift: number; // neck angle up from level, radians
  head: number; // head length
  coat: number;
  belly: number;
  hoof: number;
}

const PLANS: Record<Exclude<Beast, 'bird' | 'fowl'>, Plan> = {
  cow: { len: 1.05, girth: 0.32, leg: 0.62, neck: 0.32, lift: 0.5, head: 0.42, coat: 0xece4d4, belly: 0xf6f0e4, hoof: 0x2a2420 },
  goat: { len: 0.62, girth: 0.2, leg: 0.42, neck: 0.26, lift: 0.9, head: 0.28, coat: 0xcfc2a6, belly: 0xe8dcc4, hoof: 0x2a2420 },
  snowgoat: { len: 0.66, girth: 0.24, leg: 0.42, neck: 0.24, lift: 0.85, head: 0.27, coat: 0xf2f0ea, belly: 0xffffff, hoof: 0x3a3028 },
  dog: { len: 0.5, girth: 0.15, leg: 0.32, neck: 0.18, lift: 0.75, head: 0.24, coat: 0xc08a50, belly: 0xe8c898, hoof: 0x3a2a1a },
  camel: { len: 1.15, girth: 0.34, leg: 1.05, neck: 0.85, lift: 0.75, head: 0.4, coat: 0xd2a868, belly: 0xe2bc84, hoof: 0x5a4430 },
  yak: { len: 1.1, girth: 0.4, leg: 0.5, neck: 0.22, lift: 0.25, head: 0.4, coat: 0x33281f, belly: 0x2a201a, hoof: 0x1a1410 },
  deer: { len: 0.75, girth: 0.2, leg: 0.62, neck: 0.4, lift: 1.05, head: 0.3, coat: 0xa8703c, belly: 0xf0e0c8, hoof: 0x2a2018 },
  boar: { len: 0.72, girth: 0.31, leg: 0.34, neck: 0.14, lift: 0.02, head: 0.46, coat: 0x3b2e27, belly: 0x54443a, hoof: 0x181210 },
  hare: { len: 0.24, girth: 0.105, leg: 0.19, neck: 0.07, lift: 0.95, head: 0.17, coat: 0xa88a64, belly: 0xf0e6d4, hoof: 0x8a6e50 },
};

const mat = (c: number, r = 0.8) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
function put(g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): THREE.Mesh {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.castShadow = o.receiveShadow = true;
  g.add(o);
  return o;
}
/** A tapering limb from a to b. */
function limbTo(g: THREE.Object3D, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, m: THREE.Material): void {
  const d = b.clone().sub(a),
    o = put(g, new THREE.CylinderGeometry(r1, r0, d.length(), 10), m, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
}

/** No part of an animal moves by itself, so each material needs only one mesh. */
function joined(g: THREE.Group): THREE.Group {
  const by = new Map<THREE.Material, THREE.BufferGeometry[]>();
  g.updateMatrixWorld(true);
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const part = o.geometry.applyMatrix4(o.matrixWorld);
    by.get(o.material)?.push(part) ?? by.set(o.material, [part]);
  });
  g.clear();
  for (const [m, parts] of by) put(g, mergeGeometries(parts)!, m, 0, 0, 0);
  return g;
}

export function beast(kind: Beast, coat?: number): THREE.Group {
  const g = new THREE.Group();
  if (kind === 'bird' || kind === 'fowl') return joined(bird(g, coat ?? 0x3a7fd0, kind === 'fowl'));
  const p = PLANS[kind],
    fur = mat(coat ?? p.coat, kind === 'yak' || kind === 'snowgoat' ? 1 : 0.75),
    pale = mat(p.belly),
    hoof = mat(p.hoof, 0.5),
    dark = mat(0x141010, 0.3),
    horn = mat(kind === 'yak' ? 0xe8dcc4 : 0xd8c8a4, 0.5);
  const y = p.leg + p.girth * 0.75; // the spine's height
  // body: a capsule along x, a little deeper at the chest
  const body = put(g, new THREE.CapsuleGeometry(p.girth, p.len, 6, 16), fur, 0, y, 0, 0, 0, Math.PI / 2);
  body.scale.set(1.08, 1, 0.92);
  put(g, new THREE.SphereGeometry(p.girth * 0.85, 14, 10), pale, -p.len * 0.05, y - p.girth * 0.35, 0).scale.set(1.6, 0.6, 0.9);
  // legs: upper and lower, front and back, hooves
  for (const fx of [p.len * 0.42, -p.len * 0.42])
    for (const sz of [-1, 1]) {
      const top = new THREE.Vector3(fx, y - p.girth * 0.3, sz * p.girth * 0.55),
        knee = new THREE.Vector3(fx + (fx < 0 ? -0.04 : 0.02), p.leg * 0.48, sz * p.girth * 0.52),
        foot = new THREE.Vector3(fx, 0.05, sz * p.girth * 0.5);
      limbTo(g, top, knee, p.girth * 0.42, p.girth * 0.24, fur);
      limbTo(g, knee, foot, p.girth * 0.2, p.girth * 0.14, kind === 'deer' || kind === 'goat' ? pale : fur);
      put(g, new THREE.CylinderGeometry(p.girth * 0.14, p.girth * 0.17, 0.08, 8), hoof, foot.x, 0.04, foot.z);
    }
  // neck and head
  const shoulder = new THREE.Vector3(p.len * 0.55, y + p.girth * 0.15, 0),
    poll = shoulder.clone().add(new THREE.Vector3(Math.cos(p.lift) * p.neck, Math.sin(p.lift) * p.neck, 0));
  limbTo(g, shoulder, poll, p.girth * 0.62, p.girth * 0.42, fur);
  const head = new THREE.Group();
  head.position.copy(poll);
  head.rotation.z = -0.55 + (kind === 'camel' ? 0.25 : 0);
  g.add(head);
  put(head, new THREE.SphereGeometry(p.head * 0.42, 14, 10), fur, p.head * 0.2, 0, 0).scale.set(1.3, 0.95, 0.85);
  put(head, new THREE.CapsuleGeometry(p.head * 0.22, p.head * 0.45, 4, 10), fur, p.head * 0.62, -p.head * 0.08, 0, 0, 0, Math.PI / 2).scale.set(1, 1, 0.9);
  put(head, new THREE.SphereGeometry(p.head * 0.2, 10, 8), kind === 'dog' ? dark : pale, p.head * 0.95, -p.head * 0.1, 0).scale.set(0.8, 0.8, 1);
  for (const s of [-1, 1]) {
    put(head, new THREE.SphereGeometry(p.head * 0.06, 8, 6), dark, p.head * 0.42, p.head * 0.12, s * p.head * 0.3);
    const ear = put(head, new THREE.SphereGeometry(p.head * 0.16, 8, 6), fur, p.head * 0.05, p.head * 0.22, s * p.head * 0.38, s * 0.6, 0, kind === 'dog' ? 0.9 : 0.2);
    ear.scale.set(0.5, kind === 'dog' ? 1.3 : 0.9, 1.6);
  }
  // each kind's own marks
  if (kind === 'cow' || kind === 'yak') {
    for (const s of [-1, 1]) {
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.05, p.head * 0.3, s * p.head * 0.25), new THREE.Vector3(0.02, p.head * 0.55, s * p.head * 0.7), new THREE.Vector3(0.12, p.head * (kind === 'yak' ? 0.85 : 0.75), s * p.head * (kind === 'yak' ? 0.55 : 0.5)));
      put(head, new THREE.TubeGeometry(curve, 8, p.head * 0.06, 6), horn, 0, 0, 0);
    }
  }
  if (kind === 'cow') {
    put(g, new THREE.SphereGeometry(p.girth * 0.55, 12, 10), fur, p.len * 0.38, y + p.girth * 0.75, 0).scale.set(1, 0.9, 0.7); // the zebu's hump
    put(g, new THREE.SphereGeometry(p.girth * 0.5, 10, 8), pale, p.len * 0.6, y - p.girth * 0.55, 0).scale.set(0.9, 1.2, 0.35); // the dewlap
  }
  if (kind === 'yak') {
    // the long skirt of hair, almost to the ground
    const skirt = new THREE.CylinderGeometry(p.girth * 1.15, p.girth * 1.3, p.leg * 0.85, 24, 3, true),
      sp = skirt.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < sp.count; i++) if (sp.getY(i) < 0) sp.setY(i, sp.getY(i) - 0.06 * Math.abs(Math.sin(Math.atan2(sp.getZ(i), sp.getX(i)) * 11)));
    skirt.computeVertexNormals();
    const s = put(g, skirt, new THREE.MeshStandardMaterial({ color: p.coat, roughness: 1, side: THREE.DoubleSide }), 0, y - p.girth * 0.2 - p.leg * 0.35, 0);
    s.scale.set(1.5, 1, 0.85);
    put(g, new THREE.SphereGeometry(p.girth * 0.6, 12, 10), fur, p.len * 0.35, y + p.girth * 0.55, 0).scale.set(1.2, 0.9, 0.8);
  }
  if (kind === 'camel') put(g, new THREE.SphereGeometry(p.girth * 0.85, 14, 10), fur, -0.02, y + p.girth * 0.75, 0).scale.set(1.25, 1, 0.8);
  if (kind === 'goat' || kind === 'snowgoat') {
    for (const s of [-1, 1]) {
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.02, p.head * 0.3, s * p.head * 0.14), new THREE.Vector3(-p.head * 0.35, p.head * 0.8, s * p.head * 0.2), new THREE.Vector3(-p.head * 0.6, p.head * 0.55, s * p.head * 0.25));
      put(head, new THREE.TubeGeometry(curve, 8, p.head * 0.05, 5), horn, 0, 0, 0);
    }
    put(head, new THREE.ConeGeometry(p.head * 0.09, p.head * 0.35, 6), fur, p.head * 0.78, -p.head * 0.38, 0, 0, 0, Math.PI); // the beard
  }
  if (kind === 'deer') {
    const antler = mat(0xd8c4a0, 0.6);
    for (const s of [-1, 1]) {
      const main = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.02, p.head * 0.35, s * p.head * 0.16), new THREE.Vector3(-p.head * 0.2, p.head * 1.4, s * p.head * 0.7), new THREE.Vector3(p.head * 0.3, p.head * 2.0, s * p.head * 0.55));
      put(head, new THREE.TubeGeometry(main, 10, p.head * 0.04, 5), antler, 0, 0, 0);
      for (const t of [0.45, 0.75]) {
        const a = main.getPoint(t);
        limbTo(head, a, a.clone().add(new THREE.Vector3(p.head * 0.35, p.head * 0.35, 0)), p.head * 0.035, p.head * 0.015, antler);
      }
    }
    for (let i = 0; i < 6; i++) put(g, new THREE.SphereGeometry(p.girth * 0.1, 6, 5), pale, (i % 3) * 0.18 - 0.15, y + p.girth * 0.85, (i < 3 ? -1 : 1) * p.girth * 0.35); // spots
  }
  if (kind === 'boar') {
    for (const s of [-1, 1]) put(head, new THREE.ConeGeometry(p.head * 0.055, p.head * 0.34, 6), horn, p.head * 0.8, p.head * 0.02, s * p.head * 0.2, s * 0.35, 0, -0.35);
    // a ridge of bristles, tall at the shoulder
    for (let i = 0; i < 9; i++) put(g, new THREE.ConeGeometry(0.045, 0.24 - i * 0.012, 5), dark, p.len * 0.55 - i * 0.12, y + p.girth * 1.0, 0, 0, 0, 0.55);
    put(g, new THREE.SphereGeometry(p.girth * 0.95, 14, 10), fur, p.len * 0.3, y + p.girth * 0.12, 0).scale.set(1, 1.05, 0.95);
  }
  if (kind === 'hare') {
    for (const s of [-1, 1]) put(head, new THREE.SphereGeometry(0.03, 8, 8), fur, -0.035, 0.17, s * 0.035, s * 0.18, 0, 0.35).scale.set(0.7, 4.2, 0.9);
    put(g, new THREE.SphereGeometry(0.05, 8, 6), mat(0xffffff, 1), -p.len * 0.9, y + 0.03, 0);
    for (const s of [-1, 1]) put(g, new THREE.SphereGeometry(0.085, 10, 8), fur, -p.len * 0.45, y - 0.05, s * 0.07).scale.set(1.2, 1.1, 0.7);
  }
  // tail with a tuft
  const tailRoot = new THREE.Vector3(-p.len * 0.6, y + p.girth * 0.2, 0),
    tailTip = tailRoot.clone().add(kind === 'dog' ? new THREE.Vector3(-0.15, 0.25, 0) : new THREE.Vector3(-0.08, -p.leg * (kind === 'deer' || kind === 'goat' || kind === 'snowgoat' ? 0.15 : 0.7), 0));
  limbTo(g, tailRoot, tailTip, p.girth * 0.12, p.girth * 0.06, fur);
  if (kind !== 'dog' && kind !== 'deer') put(g, new THREE.SphereGeometry(p.girth * 0.16, 8, 6), kind === 'cow' ? dark : fur, tailTip.x, tailTip.y, 0).scale.set(0.8, 1.6, 0.8);
  return joined(g);
}

/** A little bird: a plump body, folded wings, a fanned tail, a beak and bright eyes. Feet at y = 0. */
function bird(g: THREE.Group, coat: number, cock = false): THREE.Group {
  const plume = mat(coat, 0.6),
    breast = mat(new THREE.Color(coat).lerp(new THREE.Color(0xf4e4c8), 0.6).getHex(), 0.7),
    beakM = mat(0xf0a030, 0.4),
    eye = mat(0x101010, 0.2);
  put(g, new THREE.SphereGeometry(0.16, 14, 10), plume, 0, 0.24, 0).scale.set(1.35, 1, 0.95);
  put(g, new THREE.SphereGeometry(0.12, 12, 8), breast, 0.06, 0.2, 0).scale.set(1.1, 1, 0.9);
  put(g, new THREE.SphereGeometry(0.1, 12, 10), plume, 0.17, 0.36, 0);
  put(g, new THREE.ConeGeometry(0.035, 0.1, 8), beakM, 0.29, 0.35, 0, 0, 0, -Math.PI / 2);
  for (const s of [-1, 1]) {
    put(g, new THREE.SphereGeometry(0.018, 6, 5), eye, 0.23, 0.39, s * 0.06);
    put(g, new THREE.SphereGeometry(0.11, 10, 6), plume, -0.02, 0.27, s * 0.12, 0, 0, -0.2).scale.set(1.5, 0.45, 0.35);
    put(g, new THREE.CylinderGeometry(0.008, 0.008, 0.12, 4), beakM, 0.02, 0.06, s * 0.05);
  }
  put(g, new THREE.ConeGeometry(0.09, 0.26, 8), plume, -0.26, 0.28, 0, 0, 0, -Math.PI / 2 - 0.35).scale.set(1, 1, 0.3);
  if (cock) {
    // a comb, wattles, a golden neck and a sickle tail
    const red = mat(0xc8281e, 0.6),
      gold = mat(0xe09a30, 0.6),
      sickle = mat(0x1c3a34, 0.35);
    for (let i = 0; i < 3; i++) put(g, new THREE.SphereGeometry(0.03, 7, 6), red, 0.13 + i * 0.045, 0.465 - Math.abs(i - 1) * 0.012, 0).scale.set(0.9, 1.3, 0.4);
    put(g, new THREE.SphereGeometry(0.026, 7, 6), red, 0.25, 0.3, 0).scale.set(0.7, 1.5, 0.6);
    put(g, new THREE.SphereGeometry(0.1, 12, 8), gold, 0.12, 0.3, 0).scale.set(1, 1.25, 0.95);
    for (let i = 0; i < 4; i++) put(g, new THREE.TorusGeometry(0.17 + i * 0.02, 0.018, 5, 10, 1.9), sickle, -0.27, 0.3, (i - 1.5) * 0.035, 0, 0, 0.7 + i * 0.1);
  }
  return g;
}
