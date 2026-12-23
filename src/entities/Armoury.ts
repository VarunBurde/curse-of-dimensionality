import * as THREE from 'three';
import { ARMS } from '../core/world/Arms';
import { ACROSS, BACK, CHOP, forgeSword, REST, THRUST, type Hold, type Stance } from './Swordplay';

/** The colours of a dimension's weapons: its metal and its light. */
const HUES: [metal: number, light: number][] = [
  [0xf4ead0, 0xffd98a], [0x7fb89a, 0x6affb0], [0xe8d8b0, 0xff7ab8], [0xc08a4a, 0xffa050], [0xa8b4d8, 0x8a9cff], [0xc8a8e8, 0xc07aff],
  [0x8ab070, 0xa8ff6a], [0x88b8d8, 0x5ad0ff], [0xd8f0ff, 0xc8f4ff], [0xb0a0d0, 0xff9a6a], [0xf0c0d0, 0xff9ac8], [0xffe0a0, 0xfff0b0],
];
export const lightOf = (dim: number): number => HUES[dim]?.[1] ?? 0xffd98a;

const Z = (g: THREE.BufferGeometry) => g.rotateX(Math.PI / 2);
/** Every weapon is modelled along +Z with its grip at the origin, a shaft thin enough for a fist. */
export function forge(arm: number): THREE.Group {
  const { family, dim } = ARMS[arm],
    [metal, light] = HUES[dim] ?? [0xe8eef6, 0xffd98a];
  const g = new THREE.Group(),
    steel = new THREE.MeshStandardMaterial({ color: metal, metalness: dim === 8 ? 0.2 : 0.9, roughness: dim === 8 ? 0.05 : 0.24, emissive: light, emissiveIntensity: dim < 0 ? 0.06 : 0.16, transparent: dim === 8, opacity: dim === 8 ? 0.72 : 1 }),
    brass = new THREE.MeshStandardMaterial({ color: 0xc98f3c, metalness: 1, roughness: 0.32 }),
    wood = new THREE.MeshStandardMaterial({ color: dim === 6 ? 0x5a7a3a : 0x5a2a1c, roughness: 0.75 }),
    glow = new THREE.MeshBasicMaterial({ color: light, toneMapped: false });
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, y, z);
    o.castShadow = true;
    g.add(o);
    return o;
  };
  const shaft = (from: number, to: number, r = 0.017) => {
    add(Z(new THREE.CylinderGeometry(r, r * 1.12, to - from, 9)), wood, 0, 0, (from + to) / 2);
    for (const z of [from, -0.12, 0.12]) add(Z(new THREE.CylinderGeometry(r * 1.45, r * 1.45, 0.02, 10)), brass, 0, 0, z);
  };
  /** The mark of its dimension: as many lights as fit, set where the hand does not go. */
  const marks = (z: number, r: number, n = Math.min(8, dim + 1)) => {
    for (let i = 0; i < n; i++) add(new THREE.OctahedronGeometry(0.014), glow, Math.cos((i / n) * 6.283) * r, Math.sin((i / n) * 6.283) * r, z);
  };
  switch (family) {
    case 0: {
      if (dim < 0) return forgeSword(1.02, 0.06);
      const s = forgeSword(1.0 + 0.02 * (dim % 5), dim === 2 ? 0.04 : 0.055 + 0.006 * (dim % 4));
      (s.children[0] as THREE.Mesh).material = steel;
      g.add(s);
      add(new THREE.OctahedronGeometry(0.03), glow, 0, 0, -0.23);
      marks(0.11, 0.075);
      break;
    }
    case 1: {
      shaft(-0.95, 1.05);
      const prong = (x: number, l: number) => add(Z(new THREE.ConeGeometry(0.035, l, 4)).scale(1, 0.4, 1), steel, x, 0, 1.05 + l / 2);
      prong(0, 0.34);
      if (dim === 6 || dim === 11) {
        for (const x of [-0.1, 0.1]) prong(x, 0.24);
        add(new THREE.TorusGeometry(0.1, 0.012, 6, 14, Math.PI).rotateX(-Math.PI / 2), steel, 0, 0, 1.08);
      } else if (dim === 2) add(Z(new THREE.ConeGeometry(0.05, 0.2, 12)), glow, 0, 0, 1.2);
      add(Z(new THREE.CylinderGeometry(0.036, 0.03, 0.08, 10)), brass, 0, 0, 1.03);
      marks(0.94, 0.04);
      break;
    }
    case 2: {
      shaft(-0.32, 0.62, 0.02);
      const round = dim === 8 ? new THREE.IcosahedronGeometry(0.17, 0) : dim === 0 ? new THREE.CylinderGeometry(0.17, 0.17, 0.2, 18) : new THREE.SphereGeometry(0.17, 20, 14);
      add(round, steel, 0, 0, 0.74);
      if (dim !== 8) for (let i = 0; i < 6; i++) add(new THREE.TorusGeometry(0.172, 0.011, 5, 26).rotateY(Math.PI / 2).rotateZ((i * Math.PI) / 6), brass, 0, 0, 0.74);
      add(Z(new THREE.ConeGeometry(0.05, 0.12, 10)), brass, 0, 0, 0.95);
      marks(0.58, 0.05);
      break;
    }
    case 3: {
      shaft(-0.42, 0.72, 0.019);
      const s = new THREE.Shape();
      s.moveTo(0, -0.07);
      s.quadraticCurveTo(0.14, -0.08, 0.26, -0.24);
      s.quadraticCurveTo(0.38, 0, 0.26, 0.24);
      s.quadraticCurveTo(0.14, 0.08, 0, 0.07);
      const head = new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 10 });
      // the edge leads the swing: across the shaft, toward −Y
      head.translate(0, 0, -0.007).rotateY(Math.PI / 2).rotateX(Math.PI / 2);
      add(head, steel, 0, 0, 0.62);
      if (dim === 4 || dim === 8) add(head.clone().rotateZ(Math.PI), steel, 0, 0, 0.62);
      add(Z(new THREE.ConeGeometry(0.03, 0.16, 8)), brass, 0, 0, 0.8);
      marks(0.4, 0.035);
      break;
    }
    case 4: {
      const pts = [[-0.12, -0.78], [0.03, -0.62], [0.05, -0.3], [0, 0], [0.05, 0.3], [0.03, 0.62], [-0.12, 0.78]].map(([y, z]) => new THREE.Vector3(0, y, z));
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.015, 7), dim === 8 ? steel : wood);
      add(Z(new THREE.CylinderGeometry(0.021, 0.021, 0.16, 10)), brass);
      for (const z of [-0.78, 0.78]) add(new THREE.OctahedronGeometry(0.032), glow, 0, -0.12, z);
      marks(0.3, 0.03, Math.min(4, dim + 1));
      // two halves of string, and an arrow, moved as it is drawn
      for (const n of ['up', 'down']) {
        const line = add(Z(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 4)).translate(0, 0, 0.5), glow);
        line.name = n;
        line.castShadow = false;
      }
      const arrow = new THREE.Group();
      arrow.name = 'arrow';
      arrow.add(new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.8, 6).translate(0, 0.4, 0), wood), new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.07, 6).translate(0, 0.83, 0), steel));
      g.add(arrow);
      break;
    }
    default: {
      // a wheel held by its rim, its middle out beyond the knuckles
      const hub = new THREE.Vector3(0, 0, 0.21);
      add(new THREE.TorusGeometry(0.2, 0.014, 7, 40), brass, hub.x, hub.y, hub.z).rotation.y = Math.PI / 2;
      add(new THREE.RingGeometry(0.2, 0.255, 40), steel, hub.x, hub.y, hub.z).rotation.y = Math.PI / 2;
      steel.side = THREE.DoubleSide;
      const n = Math.max(3, dim);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.PI / n;
        add(new THREE.ConeGeometry(0.022, 0.09, 4).rotateX(a + Math.PI / 2), steel, 0, Math.sin(-a) * 0.27, hub.z + Math.cos(-a) * 0.27);
      }
      add(new THREE.OctahedronGeometry(0.035), glow, hub.x, hub.y, hub.z);
    }
  }
  return g;
}
/** Move the string and the arrow with the draw. */
export function drawBow(bow: THREE.Object3D, draw: number, nocked: boolean): void {
  const y = -0.17 - 0.42 * draw * +nocked;
  for (const n of ['up', 'down']) {
    const s = bow.getObjectByName(n)!,
      z = n === 'up' ? 0.78 : -0.78;
    s.position.set(0, y, 0);
    s.scale.set(1, 1, Math.hypot(-0.12 - y, z));
    s.rotation.set(Math.atan2(0.12 + y, z), 0, 0);
  }
  const arrow = bow.getObjectByName('arrow')!;
  arrow.visible = nocked && draw > 0.05;
  arrow.position.set(0.018, y, 0);
}

// ── how each is carried and swung ────────────────────────────────────────
// (right upper arm, right forearm, left upper arm, left forearm, blade, twist, lean, weight of each arm)
/** Upright at the side, like a guard at a gate. */
const SPEAR: Stance = [-0.45, -0.85, 0.2, -0.22, -0.05, 1, 0.4, -0.9, 0.1, 0.1, -0.7, 0.6, 0.03, 1, 0.14, 0.05, 0.02, 0.9, 0];
/** Over the shoulder. */
const HEAVY: Stance = [-0.4, -0.72, 0.52, -0.02, 0.72, 0.5, 0.4, -0.9, 0.1, 0.1, -0.7, 0.6, -0.22, 0.62, -0.72, 0.08, 0.03, 1, 0];
const ARCHER: Stance = [-0.45, -0.85, 0.1, -0.1, -0.5, 0.8, 0.45, -0.8, 0.3, 0.2, -0.45, 0.85, 0.25, 0.9, 0.3, -0.1, 0.02, 0.4, 0.9];
const WHEEL: Stance = [-0.5, -0.82, 0.15, -0.35, -0.35, 0.85, 0.4, -0.9, 0.1, 0.1, -0.7, 0.6, -0.25, 0.25, 0.92, 0.06, 0.02, 0.95, 0];
/** Two hands, from far back over the shoulder, down through whatever is there. */
const HEW: readonly Stance[] = [
  [-0.75, 0.35, -0.3, 0.05, 0.8, -0.35, 0.05, 0.25, 0.75, -0.75, 0.55, 0.05, -0.5, 0.55, -0.67, -0.85, -0.12, 1, 1],
  [-0.4, 0.05, 0.92, 0.1, 0.05, 1, 0.3, -0.05, 0.93, -0.25, 0, 0.95, 0.1, 0.25, 0.96, 0.05, 0.18, 1, 1],
  [0.2, -0.55, 0.8, 0.35, -0.6, 0.6, 0.65, -0.6, 0.45, 0.15, -0.6, 0.75, 0.75, -0.6, 0.28, 0.75, 0.32, 1, 1],
];
const UNHEW: readonly Stance[] = [HEW[2], [-0.3, -0.05, 0.95, 0.1, 0.1, 1, 0.4, -0.1, 0.9, -0.15, 0.05, 0.95, 0.15, 0.3, 0.94, 0, 0.12, 1, 1], [-0.85, 0.3, 0.15, -0.35, 0.65, 0.2, 0.25, 0.1, 0.9, -0.7, 0.35, 0.4, -0.7, 0.68, -0.2, -0.7, 0, 1, 1]];
/** Side on, the bow arm straight, the string to the cheek; then loosed, the hand flying back. */
const SHOOT: readonly Stance[] = [
  [-0.55, -0.25, 0.75, 0.75, 0.1, 0.65, 0.55, 0, 0.84, 0.42, 0.04, 0.9, 0.1, 0.99, 0, -0.55, 0, 1, 1],
  [-0.92, 0.12, -0.2, 0.85, 0.12, 0.5, 0.58, 0.05, 0.82, 0.5, 0.05, 0.86, 0.1, 0.99, 0, -0.95, 0, 1, 1],
  [-0.95, 0.05, -0.3, -0.5, 0.4, -0.2, 0.58, 0.05, 0.82, 0.5, 0.05, 0.86, 0.16, 0.95, 0.25, -0.9, 0.02, 1, 1],
];
/** Coiled across the chest, then flung flat from the wrist. */
const FLING: readonly Stance[] = [
  [0.35, -0.15, 0.85, 0.85, 0.1, -0.1, 0.5, -0.6, 0.3, 0.1, -0.6, 0.6, 0.85, 0.1, -0.45, 0.85, 0.06, 1, 0.6],
  [-0.4, 0.02, 0.92, -0.1, 0.05, 1, 0.6, -0.6, 0, 0.3, -0.7, 0.4, -0.05, 0.05, 1, 0, 0.14, 1, 0.6],
  [-0.96, 0.1, 0.25, -0.85, 0.15, 0.5, 0.6, -0.6, -0.2, 0.3, -0.7, 0.3, -0.95, 0.15, 0.2, -0.6, 0.12, 1, 0.6],
];
export interface Way {
  hold: Hold;
  rest: Stance;
  /** The three blows. */
  blows: readonly (readonly Stance[])[];
  /** When the blow lands, as a share of the swing; before it, the wind-up can be seen. */
  lands: number;
  /** Which light each blow leaves behind (−1 none): 0 across, 1 back, 2 from overhead. */
  arcs: number[];
  /** Carried on the back: where, and which way it points, in body space. */
  back: { at: [number, number, number]; to: [number, number, number] };
}
const slung = (x: number, y: number, z: number, tx: number, ty: number, tz: number): Way['back'] => ({ at: [x, y, z], to: [tx, ty, tz] });
export const WAYS: Way[] = [
  { hold: { off: -0.13 }, rest: REST, blows: [ACROSS, BACK, CHOP], lands: 0.33, arcs: [0, 1, 2], back: slung(-0.17, 0.2, -0.17, 0.5, -0.86, -0.04) },
  { hold: { off: 0.5 }, rest: SPEAR, blows: [THRUST, THRUST, ACROSS], lands: 0.39, arcs: [-1, -1, 0], back: slung(0.02, -0.12, -0.19, -0.42, 0.9, 0) },
  { hold: { off: -0.2 }, rest: HEAVY, blows: [HEW, UNHEW, CHOP], lands: 0.42, arcs: [0, 1, 2], back: slung(0.1, -0.28, -0.2, -0.4, 0.92, 0) },
  { hold: { off: -0.26 }, rest: HEAVY, blows: [HEW, UNHEW, CHOP], lands: 0.4, arcs: [0, 1, 2], back: slung(0.12, -0.2, -0.18, -0.45, 0.9, 0) },
  { hold: { bow: true }, rest: ARCHER, blows: [SHOOT, SHOOT, SHOOT], lands: 0.55, arcs: [-1, -1, -1], back: slung(0, -0.02, -0.17, -0.55, 0.83, 0) },
  { hold: {}, rest: WHEEL, blows: [FLING, FLING, FLING], lands: 0.3, arcs: [-1, -1, -1], back: slung(0.02, -0.25, -0.17, 0, 1, 0) },
];
/** Held high: this is yours now. */
export const LIFT: Stance = [-0.25, 0.95, 0.2, 0.02, 1, 0.12, 0.7, -0.75, 0.1, 0.3, -0.6, 0.6, 0.02, 1, 0.05, 0, -0.1, 1, 0.7];
