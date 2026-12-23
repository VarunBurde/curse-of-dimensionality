import * as THREE from 'three';

/**
 * Character models for the expedition's doubts, their champions and the eleven guardians.
 * All procedural, low-poly and flat-shaded, with procedural animation driven by the
 * simulation state (wind-up, recoil, movement). The guardians are built from the real
 * geometry of their world: a trefoil knot, a rotating tesseract, a 5-cube, a 6-orthoplex,
 * the Fano plane, the E8 Petrie rings, nine orbits, a curled string and two branes.
 */
export interface FoePose {
  /** 0 → 1 while winding up an attack. */
  charge: number;
  /** Recoil from a blow, 0 → ~0.16. */
  hit: number;
  /** Seconds since the scene began. */
  t: number;
  /** Floor speed, for gait. */
  speed: number;
  /** A per-creature offset so a crowd does not move in lockstep. */
  seed: number;
  /** Guard broken: open to a deathblow. */
  broken?: number;
  /** Seconds since it was felled. */
  down?: number;
  /** Which way the last blow drove it, in the world: an angle like a facing. */
  push?: number;
  /** How the blow is swung: 0 straight, 1 across, 2 back again. */
  style?: 0 | 1 | 2;
}
export interface FoeRig {
  group: THREE.Group;
  update(p: FoePose): void;
  dispose(): void;
}

const TAU = Math.PI * 2;
const geos: THREE.BufferGeometry[] = [];
const keep = <T extends THREE.BufferGeometry>(g: T): T => (geos.push(g), g);

/** Shared building blocks: one geometry per shape for every creature. */
const G = {
  ico: keep(new THREE.IcosahedronGeometry(1, 0)),
  ico1: keep(new THREE.IcosahedronGeometry(1, 1)),
  dodeca: keep(new THREE.DodecahedronGeometry(1, 0)),
  cone: keep(new THREE.ConeGeometry(1, 1, 6)),
  cone4: keep(new THREE.ConeGeometry(1, 1, 4)),
  robe: keep(new THREE.ConeGeometry(1, 1, 9, 1, true)),
  capsule: keep(new THREE.CapsuleGeometry(0.5, 1, 3, 7)),
  box: keep(new THREE.BoxGeometry()),
  cyl: keep(new THREE.CylinderGeometry(1, 1, 1, 8)),
  edge: keep(new THREE.CylinderGeometry(1, 1, 1, 6).translate(0, 0.5, 0)),
  ring: keep(new THREE.TorusGeometry(1, 0.06, 6, 40)),
  arc: keep(new THREE.TorusGeometry(1, 0.05, 5, 24, Math.PI * 0.9)),
  sphere: keep(new THREE.SphereGeometry(1, 16, 12)),
  knot: keep(new THREE.TorusKnotGeometry(1, 0.3, 160, 14, 2, 3)),
  wing: keep(
    new THREE.ShapeGeometry(
      new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(1.6, 0.35), new THREE.Vector2(1.2, -0.25), new THREE.Vector2(0.2, -0.45)])
    ).rotateX(-Math.PI / 2)
  ),
  plane: keep(new THREE.RingGeometry(0.05, 3, 48, 14).rotateX(-Math.PI / 2)),
};

class Kit {
  readonly group = new THREE.Group();
  private mats: THREE.Material[] = [];
  private flash: THREE.MeshStandardMaterial[] = [];
  private owned: THREE.BufferGeometry[] = [];
  /** A geometry only this creature uses, freed with it. */
  own<T extends THREE.BufferGeometry>(g: T): T {
    this.owned.push(g);
    return g;
  }
  solid(colour: number, rough = 0.55, metal = 0.15): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({ color: colour, roughness: rough, metalness: metal, flatShading: true });
    this.mats.push(m);
    this.flash.push(m);
    return m;
  }
  glow(colour: number, opacity = 1): THREE.MeshBasicMaterial {
    const m = new THREE.MeshBasicMaterial({ color: colour, toneMapped: false, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
    this.mats.push(m);
    return m;
  }
  mesh(geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D = this.group, at: [number, number, number] = [0, 0, 0], scale: number | [number, number, number] = 1): THREE.Mesh {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...at);
    if (typeof scale === 'number') m.scale.setScalar(scale);
    else m.scale.set(...scale);
    m.castShadow = mat instanceof THREE.MeshStandardMaterial;
    parent.add(m);
    return m;
  }
  pivot(parent: THREE.Object3D = this.group, at: [number, number, number] = [0, 0, 0]): THREE.Group {
    const g = new THREE.Group();
    g.position.set(...at);
    parent.add(g);
    return g;
  }
  /** White-hot flash on every solid part when struck. */
  hit(amount: number): void {
    for (const m of this.flash) m.emissive.setScalar(Math.min(1, amount * 7));
  }
  dispose(): void {
    for (const m of this.mats) m.dispose();
    for (const g of this.owned) g.dispose();
    this.group.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
    });
    this.group.clear();
  }
}

// ── the rank and file ────────────────────────────────────────────────────

/** A hunched doubt with horns, burning eyes and heavy fists. It raises both arms to slam. */
function brute(): FoeRig {
  const k = new Kit();
  const hide = k.solid(0x4a1630),
    plate = k.solid(0x2a1a33, 0.4, 0.5),
    horn = k.solid(0xe8d6b0, 0.35),
    eye = k.glow(0xff5a3a);
  const body = k.pivot(k.group, [0, 1.0, 0]);
  k.mesh(G.dodeca, hide, body, [0, 0, 0], [0.62, 0.7, 0.55]);
  k.mesh(G.dodeca, plate, body, [0, 0.25, 0.08], [0.5, 0.35, 0.45]);
  const head = k.pivot(body, [0, 0.62, 0.18]);
  k.mesh(G.ico, plate, head, [0, 0, 0], 0.32);
  for (const s of [-1, 1]) {
    k.mesh(G.box, eye, head, [s * 0.12, 0.02, 0.27], [0.11, 0.04, 0.04]);
    const h = k.mesh(G.cone, horn, head, [s * 0.26, 0.22, -0.02], [0.08, 0.42, 0.08]);
    h.rotation.z = -s * 0.7;
    k.mesh(G.ico, plate, body, [s * 0.62, 0.42, 0], [0.3, 0.24, 0.3]);
  }
  const arms = [-1, 1].map((s) => {
    const shoulder = k.pivot(body, [s * 0.66, 0.32, 0]);
    k.mesh(G.capsule, hide, shoulder, [0, -0.42, 0], [0.32, 0.55, 0.32]);
    k.mesh(G.dodeca, plate, shoulder, [0, -0.95, 0.05], 0.26);
    return shoulder;
  });
  const legs = [-1, 1].map((s) => {
    const hip = k.pivot(k.group, [s * 0.28, 0.62, 0]);
    k.mesh(G.capsule, plate, hip, [0, -0.32, 0], [0.26, 0.38, 0.26]);
    return hip;
  });
  return {
    group: k.group,
    update({ charge, hit, t, speed, seed }) {
      const breathe = Math.sin(t * 3 + seed);
      body.scale.set(1 + 0.03 * breathe, 1 - 0.03 * breathe, 1);
      body.rotation.x = 0.25 - hit * 3 + charge * -0.35;
      body.position.y = 1.0 + 0.04 * breathe - charge * 0.12;
      const gait = Math.sin(t * 9 + seed) * Math.min(1, speed / 2);
      legs[0].rotation.x = gait * 0.6;
      legs[1].rotation.x = -gait * 0.6;
      for (const [i, a] of arms.entries()) {
        a.rotation.x = charge > 0 ? -2.6 * charge : (i ? -gait : gait) * 0.5 + 0.15 * breathe;
        a.rotation.z = (i ? -1 : 1) * (0.15 + charge * 0.2);
      }
      head.rotation.y = Math.sin(t * 0.9 + seed) * 0.3;
      k.hit(hit);
    },
    dispose: () => k.dispose(),
  };
}

/** A tall hooded archer whose robe drifts above the floor. It draws a bow of light. */
function archer(): FoeRig {
  const k = new Kit();
  const cloth = k.solid(0x3a1650),
    trim = k.solid(0xb88a3a, 0.35, 0.6),
    dark = k.glow(0x05020a),
    eye = k.glow(0xff76ce),
    bowGlow = k.glow(0xff9ae0);
  const body = k.pivot(k.group, [0, 0.2, 0]);
  const robe = k.mesh(G.robe, cloth, body, [0, 0.75, 0], [0.42, 1.5, 0.42]);
  (robe.material as THREE.Material).side = THREE.DoubleSide;
  k.mesh(G.cyl, trim, body, [0, 0.03, 0], [0.43, 0.04, 0.43]);
  const head = k.pivot(body, [0, 1.62, 0]);
  k.mesh(G.cone, cloth, head, [0, 0.12, -0.02], [0.26, 0.6, 0.26]);
  k.mesh(G.sphere, dark, head, [0, -0.02, 0.06], [0.17, 0.17, 0.14]);
  for (const s of [-1, 1]) k.mesh(G.ico, eye, head, [s * 0.06, 0, 0.17], 0.03);
  const bowArm = k.pivot(body, [0.18, 1.2, 0.2]);
  const bow = k.mesh(G.arc, bowGlow, bowArm, [0, 0, 0.3], [0.5, 0.5, 0.5]);
  bow.rotation.set(0, Math.PI / 2, Math.PI / 2 + Math.PI * 0.05);
  const arrow = k.mesh(G.box, bowGlow, bowArm, [0, 0, 0.2], [0.02, 0.02, 0.6]);
  return {
    group: k.group,
    update({ charge, hit, t, seed }) {
      body.position.y = 0.2 + 0.08 * Math.sin(t * 2 + seed);
      robe.rotation.y = Math.sin(t * 1.3 + seed) * 0.15;
      robe.scale.x = robe.scale.z = 0.42 * (1 + 0.06 * Math.sin(t * 4 + seed));
      body.rotation.x = -hit * 2.5;
      arrow.position.z = 0.2 - charge * 0.3;
      arrow.visible = charge > 0.05;
      bow.scale.setScalar(0.5 * (1 + charge * 0.2));
      head.rotation.y = Math.sin(t * 0.7 + seed) * 0.25;
      k.hit(hit);
    },
    dispose: () => k.dispose(),
  };
}

/** A manta-like wraith that skims just off your floor, trailing tendrils. */
function skimmer(): FoeRig {
  const k = new Kit();
  const skin = k.solid(0x2b2060, 0.4, 0.3),
    membrane = k.glow(0x9b7bff, 0.55),
    core = k.glow(0xd7c4ff);
  const body = k.pivot(k.group, [0, 1.1, 0]);
  k.mesh(G.sphere, skin, body, [0, 0, 0], [0.45, 0.16, 0.7]);
  k.mesh(G.ico1, core, body, [0, 0.08, 0.15], 0.13);
  const wings = [-1, 1].map((s) => {
    const w = k.pivot(body, [s * 0.3, 0, 0]);
    const m = k.mesh(G.wing, membrane, w, [0, 0, 0], [s, 1, 1]);
    (m.material as THREE.Material).side = THREE.DoubleSide;
    return w;
  });
  const tail: THREE.Object3D[] = [];
  let parent: THREE.Object3D = body;
  for (let i = 0; i < 6; i++) {
    const seg = k.pivot(parent, [0, 0, i ? -0.22 : -0.6]);
    k.mesh(G.cone4, skin, seg, [0, 0, -0.1], [0.06 * (1 - i / 7), 0.25, 0.06 * (1 - i / 7)]).rotation.x = -Math.PI / 2;
    tail.push(seg);
    parent = seg;
  }
  return {
    group: k.group,
    update({ charge, hit, t, seed }) {
      const flap = Math.sin(t * 6 + seed) * (0.45 + charge * 0.5);
      wings[0].rotation.z = flap;
      wings[1].rotation.z = -flap;
      body.position.y = 1.1 + 0.15 * Math.sin(t * 2.4 + seed);
      body.rotation.x = -charge * 0.5 - hit * 3;
      tail.forEach((s, i) => (s.rotation.y = Math.sin(t * 5 - i * 0.7 + seed) * 0.35));
      k.hit(hit);
    },
    dispose: () => k.dispose(),
  };
}

/** A doubt-lord: armoured, crowned, cloaked, with a great blade. Tinted per act. */
function champion(tint: number): FoeRig {
  const k = new Kit();
  const armour = k.solid(0x2a2236, 0.35, 0.7),
    cloth = k.solid(tint, 0.7),
    gold = k.solid(0xf6bc57, 0.3, 0.9),
    eye = k.glow(0xfff1a8),
    edge = k.glow(tint);
  const body = k.pivot(k.group, [0, 1.15, 0]);
  k.mesh(G.dodeca, armour, body, [0, 0, 0], [0.6, 0.75, 0.48]);
  const cape = k.mesh(G.robe, cloth, body, [0, -0.35, -0.18], [0.75, 1.5, 0.5]);
  (cape.material as THREE.Material).side = THREE.DoubleSide;
  const head = k.pivot(body, [0, 0.82, 0.05]);
  k.mesh(G.ico, armour, head, [0, 0, 0], [0.28, 0.34, 0.28]);
  k.mesh(G.box, eye, head, [0, 0.03, 0.25], [0.24, 0.04, 0.04]);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    k.mesh(G.cone, gold, head, [Math.sin(a) * 0.24, 0.36, Math.cos(a) * 0.24], [0.05, 0.28 + (i % 2) * 0.12, 0.05]);
  }
  for (const s of [-1, 1]) k.mesh(G.dodeca, gold, body, [s * 0.62, 0.48, 0], [0.32, 0.22, 0.32]);
  const arm = k.pivot(body, [0.65, 0.35, 0.05]);
  k.mesh(G.capsule, armour, arm, [0, -0.4, 0], [0.26, 0.5, 0.26]);
  const blade = k.pivot(arm, [0, -0.85, 0.1]);
  k.mesh(G.box, gold, blade, [0, 0, 0], [0.1, 0.1, 0.5]);
  k.mesh(G.box, armour, blade, [0, 0, 0.95], [0.05, 0.22, 1.4]);
  k.mesh(G.box, edge, blade, [0, 0.12, 0.95], [0.02, 0.03, 1.4]);
  const off = k.pivot(body, [-0.65, 0.35, 0.05]);
  k.mesh(G.capsule, armour, off, [0, -0.4, 0], [0.26, 0.5, 0.26]);
  const legs = [-1, 1].map((s) => {
    const hip = k.pivot(k.group, [s * 0.25, 0.7, 0]);
    k.mesh(G.capsule, armour, hip, [0, -0.36, 0], [0.26, 0.45, 0.26]);
    return hip;
  });
  return {
    group: k.group,
    update({ charge, hit, t, speed, seed }) {
      const breathe = Math.sin(t * 2.2 + seed);
      body.position.y = 1.15 + 0.03 * breathe;
      body.rotation.x = 0.08 - hit * 2.5;
      cape.rotation.x = 0.15 + 0.1 * Math.sin(t * 2 + seed) + Math.min(0.4, speed * 0.1);
      const gait = Math.sin(t * 7 + seed) * Math.min(1, speed / 2);
      legs[0].rotation.x = gait * 0.5;
      legs[1].rotation.x = -gait * 0.5;
      arm.rotation.x = charge > 0 ? -2.8 * charge : -0.5 + 0.1 * breathe;
      off.rotation.x = gait * 0.4;
      k.hit(hit);
    },
    dispose: () => k.dispose(),
  };
}

// ── the guardians ────────────────────────────────────────────────────────

/** Edges of an n-dimensional polytope, projected to 3D through nested perspective,
 * spun in two planes that reach into the hidden directions. */
function polytope(k: Kit, verts: number[][], edges: [number, number][], colour: number, radius: number): (t: number, spin: number) => void {
  const n = verts[0].length;
  const rods = new THREE.InstancedMesh(G.edge, k.glow(colour), edges.length);
  const nodes = new THREE.InstancedMesh(G.ico1, k.glow(0xffffff), verts.length);
  k.group.add(rods, nodes);
  const p = verts.map(() => new THREE.Vector3());
  const tmp = new THREE.Object3D(),
    up = new THREE.Vector3(0, 1, 0),
    dir = new THREE.Vector3(),
    tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.7); // lean toward the overhead camera
  const v = new Array(n).fill(0);
  return (t, spin) => {
    verts.forEach((src, i) => {
      for (let j = 0; j < n; j++) v[j] = src[j];
      // Rotate in the planes (0, n−1) and (1, n−2): a turn that mixes seen and hidden axes.
      const a = t * 0.5 * spin,
        b = t * 0.33 * spin;
      [v[0], v[n - 1]] = [v[0] * Math.cos(a) - v[n - 1] * Math.sin(a), v[0] * Math.sin(a) + v[n - 1] * Math.cos(a)];
      [v[1], v[n - 2]] = [v[1] * Math.cos(b) - v[n - 2] * Math.sin(b), v[1] * Math.sin(b) + v[n - 2] * Math.cos(b)];
      for (let d = n - 1; d >= 3; d--) {
        const s = 3 / (3 - v[d] * 0.8);
        for (let j = 0; j < d; j++) v[j] *= s;
      }
      p[i].set(v[0], v[2] ?? 0, v[1]).multiplyScalar(radius).applyQuaternion(tilt);
      tmp.position.copy(p[i]);
      tmp.quaternion.identity();
      tmp.scale.setScalar(0.07 * radius);
      tmp.updateMatrix();
      nodes.setMatrixAt(i, tmp.matrix);
    });
    edges.forEach(([a, b], i) => {
      dir.subVectors(p[b], p[a]);
      const len = dir.length() || 1e-3;
      tmp.position.copy(p[a]);
      tmp.quaternion.setFromUnitVectors(up, dir.divideScalar(len));
      tmp.scale.set(0.025 * radius, len, 0.025 * radius);
      tmp.updateMatrix();
      rods.setMatrixAt(i, tmp.matrix);
    });
    rods.instanceMatrix.needsUpdate = nodes.instanceMatrix.needsUpdate = true;
  };
}
function cube(n: number): [number[][], [number, number][]] {
  const verts = Array.from({ length: 2 ** n }, (_, i) => Array.from({ length: n }, (_, j) => ((i >> j) & 1 ? 1 : -1) * 0.7));
  const edges: [number, number][] = [];
  for (let i = 0; i < verts.length; i++) for (let j = 0; j < n; j++) if (!((i >> j) & 1)) edges.push([i, i | (1 << j)]);
  return [verts, edges];
}
function orthoplex(n: number): [number[][], [number, number][]] {
  const verts = Array.from({ length: 2 * n }, (_, i) => Array.from({ length: n }, (_, j) => (j === i >> 1 ? (i & 1 ? -1.1 : 1.1) : 0)));
  const edges: [number, number][] = [];
  for (let i = 0; i < verts.length; i++) for (let j = i + 1; j < verts.length; j++) if (i >> 1 !== j >> 1) edges.push([i, j]);
  return [verts, edges];
}

/** A face at the heart of a guardian: a dark core, a crown and two burning eyes. */
function heart(k: Kit, colour: number, y: number, size = 0.5): THREE.Group {
  const g = k.pivot(k.group, [0, y, 0]);
  k.mesh(G.ico1, k.solid(0x150a1e, 0.3, 0.6), g, [0, 0, 0], size);
  k.mesh(G.ring, k.glow(colour), g, [0, 0, 0], size * 1.35).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) k.mesh(G.ico, k.glow(0xfff1a8), g, [s * size * 0.35, size * 0.15, size * 0.85], size * 0.12);
  return g;
}

function guardian(dim: number): FoeRig {
  const k = new Kit();
  let spin: (p: FoePose) => void = () => {};
  const g = k.group;
  switch (dim) {
    case 1: {
      // Rekhā: a serpent of discs that lives along a single line.
      const segs = Array.from({ length: 13 }, (_, i) => {
        const s = k.pivot(g, [0, 1.2, (i - 4) * -0.42]);
        k.mesh(G.cyl, k.solid(i % 2 ? 0x2b3a5c : 0x8fd6ff, 0.4, 0.4), s, [0, 0, 0], [0.55 - i * 0.03, 0.12, 0.55 - i * 0.03]).rotation.x = Math.PI / 2;
        return s;
      });
      const h = heart(k, 0x8fd6ff, 1.3, 0.45);
      h.position.z = 2;
      spin = ({ t, charge }) => segs.forEach((s, i) => (s.position.y = 1.2 + 0.25 * Math.sin(t * 4 - i * 0.6) * (1 + charge)));
      break;
    }
    case 2: {
      // Vṛtta: a closed curve of blades around one unblinking eye.
      const ring = k.pivot(g, [0, 1.4, 0]);
      k.mesh(G.ring, k.glow(0xffc04a), ring, [0, 0, 0], 1.4);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        const b = k.mesh(G.cone4, k.solid(0xdfe8ff, 0.2, 0.9), ring, [Math.cos(a) * 1.4, Math.sin(a) * 1.4, 0], [0.1, 0.6, 0.04]);
        b.rotation.z = a - Math.PI / 2;
      }
      const eye = k.mesh(G.sphere, k.solid(0xf2ecdf, 0.2), g, [0, 1.4, 0], 0.55);
      k.mesh(G.sphere, k.glow(0xff5a3a), eye, [0, 0, 0.85], 0.32);
      k.mesh(G.sphere, k.glow(0x000000), eye, [0, 0, 0.97], 0.16);
      spin = ({ t, charge }) => {
        ring.rotation.z = t * (0.8 + charge * 4);
        eye.rotation.y = Math.sin(t * 0.8) * 0.4;
      };
      break;
    }
    case 3: {
      // Granthi: a living trefoil knot, the one knot that truly holds in 3D.
      const knot = k.mesh(G.knot, k.solid(0x6a1f3a, 0.35, 0.5), g, [0, 1.6, 0], 0.8);
      const vein = k.mesh(G.knot, k.glow(0xff6a8a, 0.35), g, [0, 1.6, 0], 0.82);
      heart(k, 0xff6a8a, 1.6, 0.35);
      spin = ({ t, charge }) => {
        knot.rotation.set(t * 0.4, t * (0.6 + charge * 2), 0);
        vein.rotation.copy(knot.rotation);
      };
      break;
    }
    case 4:
    case 5:
    case 6: {
      // Caturbhuja: a tesseract · Pañcaka: a 5-cube · Ṣaḍaṅga: a 6-orthoplex, its six limbs the six axes.
      const [v, e] = dim === 6 ? orthoplex(6) : cube(dim);
      const colour = [0x6ff0ff, 0xffc04a, 0x7dff9a][dim - 4];
      const turn = polytope(k, v, e, colour, 1.6);
      const h = heart(k, colour, 0, 0.32);
      spin = ({ t, charge }) => {
        turn(t, 1 + charge * 3);
        h.rotation.y = t;
      };
      for (const c of g.children) c.position.y += 1.6;
      break;
    }
    case 7: {
      // Saptarṣi: seven seer masks on the seven points of the Fano plane, joined by its lines.
      const pts = [
        [0, 1.2], [-1.04, -0.6], [1.04, -0.6], [-0.52, 0.3], [0.52, 0.3], [0, -0.6], [0, 0],
      ];
      const frame = k.pivot(g, [0, 1.9, 0]);
      frame.scale.setScalar(1.4);
      for (const [x, y] of pts) {
        const m = k.pivot(frame, [x, y, 0]);
        k.mesh(G.sphere, k.solid(0xf2e6c8, 0.3, 0.2), m, [0, 0, 0], [0.22, 0.28, 0.12]);
        for (const s of [-1, 1]) k.mesh(G.box, k.glow(0x9ff6ff), m, [s * 0.08, 0.05, 0.11], [0.07, 0.02, 0.02]);
      }
      const line = k.glow(0x9ff6ff);
      for (const [a, b] of [[0, 1], [1, 2], [2, 0], [0, 5], [1, 4], [2, 3]]) {
        const [ax, ay] = pts[a],
          [bx, by] = pts[b];
        const r = k.mesh(G.cyl, line, frame, [(ax + bx) / 2, (ay + by) / 2, -0.05], [0.015, Math.hypot(bx - ax, by - ay), 0.015]);
        r.rotation.z = Math.atan2(bx - ax, by - ay) * -1;
      }
      k.mesh(G.ring, line, frame, [0, 0, -0.05], 0.6);
      spin = ({ t, charge }) => {
        frame.rotation.set(-0.75, Math.sin(t * (0.4 + charge * 2)) * 0.6, t * 0.3);
      };
      break;
    }
    case 8: {
      // Aṣṭamūrti: the 240 roots of E8, seen in its Petrie projection as 8 rings of 30.
      const rings = Array.from({ length: 8 }, (_, r) => {
        const ring = k.pivot(g, [0, 1.6, 0]);
        const dots = new THREE.InstancedMesh(G.ico, k.glow(r % 2 ? 0xffc04a : 0xff76ce), 30);
        const tmp = new THREE.Object3D();
        const radius = 0.35 + r * 0.17;
        for (let i = 0; i < 30; i++) {
          const a = (i / 30) * TAU;
          tmp.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
          tmp.scale.setScalar(0.035 + r * 0.004);
          tmp.updateMatrix();
          dots.setMatrixAt(i, tmp.matrix);
        }
        ring.add(dots);
        return ring;
      });
      heart(k, 0xffc04a, 1.6, 0.25);
      spin = ({ t, charge }) =>
        rings.forEach((r, i) => {
          r.rotation.y = t * (i % 2 ? 0.3 : -0.3) * (1 + i * 0.1) * (1 + charge * 3);
          r.rotation.x = Math.PI / 2 - 0.5 + Math.sin(t * 0.4) * 0.1;
        });
      break;
    }
    case 9: {
      // Navagraha: nine planets around a dark sun, each orbit tilted into a different plane.
      heart(k, 0xffa040, 1.6, 0.45);
      const orbits = Array.from({ length: 9 }, (_, i) => {
        const o = k.pivot(g, [0, 1.6, 0]);
        o.rotation.set((i * 0.7) % 1.4, i * 0.9, 0);
        const r = 0.8 + i * 0.12;
        k.mesh(G.ring, k.glow(0x5a4a7a, 0.5), o, [0, 0, 0], r).rotation.x = Math.PI / 2;
        k.mesh(G.ico1, k.solid([0xffd27a, 0xc0c0c0, 0xff6040, 0x9ff6ff, 0xe0b080, 0x7dff9a, 0xc59bff, 0x334466, 0x888888][i], 0.4, 0.3), o, [r, 0, 0], 0.09 + (i % 3) * 0.03);
        return o;
      });
      spin = ({ t, charge }) => orbits.forEach((o, i) => (o.children[1].position.set(Math.cos(t * (1.6 - i * 0.12) * (1 + charge * 2)) * (0.8 + i * 0.12), 0, Math.sin(t * (1.6 - i * 0.12) * (1 + charge * 2)) * (0.8 + i * 0.12))));
      break;
    }
    case 10: {
      // Kuṇḍalī: a serpent that is a string wound round a curled dimension (a (5, 2) torus knot).
      const curve = new THREE.CatmullRomCurve3(
        Array.from({ length: 120 }, (_, i) => {
          const a = (i / 120) * TAU * 2,
            r = 1 + 0.35 * Math.cos(2.5 * a);
          return new THREE.Vector3(r * Math.cos(a), 0.35 * Math.sin(2.5 * a), r * Math.sin(a));
        }),
        true
      );
      const tube = k.own(new THREE.TubeGeometry(curve, 300, 0.12, 8, true));
      const coil = k.mesh(tube, k.solid(0x1f5a4a, 0.35, 0.5), g, [0, 1.6, 0], 1);
      const shine = k.mesh(tube, k.glow(0x55e9d5, 0.3), g, [0, 1.6, 0], 1.02);
      const head = heart(k, 0x55e9d5, 1.6, 0.3);
      spin = ({ t, charge }) => {
        coil.rotation.y = t * (0.5 + charge * 2);
        coil.rotation.x = Math.sin(t * 0.6) * 0.3;
        shine.rotation.copy(coil.rotation);
        head.position.y = 1.6 + 0.15 * Math.sin(t * 2);
      };
      break;
    }
    default: {
      // Mahā-Brahmāṇḍa: two rippling branes with bubble universes rising between them.
      const sheet = k.glow(0x9ab8ff, 0.28);
      const branes = [0.4, 2.9].map((y) => {
        const geo = k.own(G.plane.clone());
        const m = k.mesh(geo, sheet, g, [0, y, 0], 0.5);
        (m.material as THREE.Material).side = THREE.DoubleSide;
        return m;
      });
      const base = (G.plane.attributes.position.array as Float32Array).slice();
      const bubbles = Array.from({ length: 9 }, (_, i) =>
        k.mesh(G.sphere, k.glow([0xff76ce, 0x6ff0ff, 0xffc04a][i % 3], 0.45), g, [Math.cos(i * 2.4) * 0.9, 1.6, Math.sin(i * 2.4) * 0.9], 0.12 + (i % 4) * 0.06)
      );
      heart(k, 0xffffff, 1.65, 0.4);
      spin = ({ t, charge }) => {
        for (const [j, b] of branes.entries()) {
          const pos = b.geometry.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < pos.count; i++) {
            const x = base[i * 3],
              z = base[i * 3 + 2];
            pos.setY(i, 0.25 * Math.sin(x * 1.3 + t * 2 + j) * Math.cos(z * 1.1 - t * 1.4) * (1 + charge));
          }
          pos.needsUpdate = true;
        }
        bubbles.forEach((b, i) => {
          b.position.y = 0.6 + ((t * 0.4 + i * 0.27) % 1) * 2.2;
          b.position.x = Math.cos(i * 2.4 + t * 0.3) * 0.9;
        });
      };
    }
  }
  return {
    group: g,
    update(p) {
      spin(p);
      const s = 1 + p.hit * 1.2 + p.charge * 0.08;
      g.scale.multiplyScalar(s); // on top of the size the arena just set
      k.hit(p.hit);
    },
    dispose: () => k.dispose(),
  };
}

const ACT_TINTS = [0x8a2440, 0x2d6a8a, 0x6a3a9a];
/** Build the model for a foe. `key` is k0–k2 (doubts), c0–c2 (act champions) or g1–g11 (guardians). */
export function buildFoe(key: string): FoeRig {
  const n = Number(key.slice(1));
  if (key[0] === 'g') return guardian(n);
  if (key[0] === 'c') return champion(ACT_TINTS[n] ?? ACT_TINTS[0]);
  return n === 1 ? archer() : n === 2 ? skimmer() : brute();
}
