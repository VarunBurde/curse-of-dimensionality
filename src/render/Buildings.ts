import * as THREE from 'three';
import { stoneSkin } from './ArenaWorld';

/**
 * Detailed procedural village buildings: the round mud-and-thatch hut and a Nāgara temple
 * (moulded plinth, pilastered sanctum, curving śikhara with its āmalaka and gold kalaśa, a pillared hall).
 * Blocks are instanced unit boxes, so the stone skin's worn arrises land on every edge.
 */

/** In a browser the walls take the triplanar stone skin; in tests (no images) they stay plain. */
const skin = (m: THREE.MeshStandardMaterial, edges = false): THREE.MeshStandardMaterial => {
  if (typeof document !== 'undefined' && typeof document.createElementNS === 'function') stoneSkin(m, undefined, edges);
  return m;
};

let cache: Record<string, THREE.MeshStandardMaterial> | null = null;
function mats(): Record<string, THREE.MeshStandardMaterial> {
  if (cache) return cache;
  const thatch = new THREE.MeshStandardMaterial({ color: 0xb08a4a, roughness: 1 });
  // straw: fine vertical streaks that sag with the cone, darker deep in each layer
  thatch.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStraw;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStraw = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vStraw;\nfloat strawHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        { float a = atan(vStraw.z, vStraw.x) * 60.0; float s = strawHash(vec2(floor(a), floor(vStraw.y * 7.0)));
          diffuseColor.rgb *= 0.62 + 0.5 * s * (0.6 + 0.4 * fract(a)); }`
      );
  };
  thatch.customProgramCacheKey = () => 'thatch';
  cache = {
    mud: skin(new THREE.MeshStandardMaterial({ color: 0xc99a68, roughness: 0.95 })),
    geru: skin(new THREE.MeshStandardMaterial({ color: 0x9c4a2e, roughness: 0.9 })),
    plinth: skin(new THREE.MeshStandardMaterial({ color: 0x8a7458, roughness: 0.95 })),
    wood: new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.85 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1c140e, roughness: 1 }),
    thatch,
    stone: skin(new THREE.MeshStandardMaterial({ color: 0xeed8b0, roughness: 0.88 }), true),
    stoneLathe: skin(new THREE.MeshStandardMaterial({ color: 0xe8cfa4, roughness: 0.88 })),
    gold: new THREE.MeshStandardMaterial({ color: 0xe0b040, metalness: 0.9, roughness: 0.3, emissive: 0x6a4808, emissiveIntensity: 0.25 }),
    saffron: new THREE.MeshStandardMaterial({ color: 0xf08a24, roughness: 0.8, side: THREE.DoubleSide }),
    sandstone: skin(new THREE.MeshStandardMaterial({ color: 0xe2b27a, roughness: 0.9 }), true),
    sandLathe: skin(new THREE.MeshStandardMaterial({ color: 0xe8c08a, roughness: 0.9 })),
    whitewash: skin(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }), true),
    whiteLathe: skin(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 })),
    maroon: new THREE.MeshStandardMaterial({ color: 0x7a1c24, roughness: 0.85 }),
    greyStone: skin(new THREE.MeshStandardMaterial({ color: 0xa6a8ae, roughness: 0.95 }), true),
    snow: new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.6 }),
    slate: new THREE.MeshStandardMaterial({ color: 0x3c4048, roughness: 0.8 }),
    tile: new THREE.MeshStandardMaterial({ color: 0xa8462e, roughness: 0.75 }),
    lacquer: new THREE.MeshStandardMaterial({ color: 0xa8281e, roughness: 0.55 }),
    jade: new THREE.MeshStandardMaterial({ color: 0x2e6b4f, roughness: 0.6, side: THREE.DoubleSide }),
    cloth: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
    produce: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }),
  };
  return cache;
}

/** Boxes as instances of one unit cube: add(cx, cy, cz, w, h, d, ry). */
class Blocks {
  private all: THREE.Matrix4[] = [];
  private o = new THREE.Object3D();
  add(x: number, y: number, z: number, w: number, h: number, d: number, ry = 0): void {
    this.o.position.set(x, y, z);
    this.o.scale.set(w, h, d);
    this.o.rotation.set(0, ry, 0);
    this.o.updateMatrix();
    this.all.push(this.o.matrix.clone());
  }
  /** A box tilted by `euler` (for roof slabs). */
  addTilted(at: THREE.Vector3, euler: THREE.Euler, w: number, h: number, d: number): void {
    this.all.push(new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromEuler(euler), new THREE.Vector3(w, h, d)));
  }
  mesh(material: THREE.Material): THREE.InstancedMesh {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, this.all.length);
    this.all.forEach((x, i) => m.setMatrixAt(i, x));
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}

/** A thatch skirt: an open cone whose lower edge is ragged and whose surface rolls in bundles. */
function thatchCone(r: number, h: number, seed: number): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(r, h, 40, 6, true),
    p = g.getAttribute('position') as THREE.BufferAttribute,
    v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = Math.atan2(v.z, v.x),
      low = (h / 2 - v.y) / h, // 0 at the tip, 1 at the edge
      k = 1 + 0.035 * Math.sin(a * 22 + seed) * low + 0.05 * low * low;
    v.x *= k;
    v.z *= k;
    if (low > 0.99) v.y -= 0.08 + 0.14 * Math.abs(Math.sin(a * 13 + seed * 3)) + 0.06 * Math.sin(a * 41);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** A lathe-turned column: base, fluted-looking shaft (by its profile), cushion capital. */
function column(h: number): THREE.LatheGeometry {
  const k = h / 2.8;
  const prof = [[0, 0], [0.32, 0], [0.32, 0.12], [0.26, 0.18], [0.24, 0.3], [0.2, 0.36], [0.19, 1.4], [0.2, 1.45], [0.19, 1.5], [0.18, 2.3], [0.22, 2.38], [0.3, 2.5], [0.3, 2.62], [0.34, 2.68], [0.34, 2.8], [0, 2.8]];
  return new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x * k, y * k)), 16);
}

/**
 * A round mud hut with a ragged three-layer thatch, eave posts, a framed door (facing +z) and two
 * latticed windows. Its foot is at the origin; walls of radius ~2.5, the roof ~5.6 m high.
 */
export function mudHut(seed: number, wall = 0xc99a68): THREE.Group {
  const m = mats(),
    g = new THREE.Group(),
    R = 2.45;
  const mud = wall === 0xc99a68 ? m.mud : skin(new THREE.MeshStandardMaterial({ color: wall, roughness: 0.95 }));
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    g.add(o);
    return o;
  };
  add(new THREE.CylinderGeometry(R + 0.35, R + 0.45, 0.35, 32), m.plinth, 0, 0.17, 0);
  add(new THREE.CylinderGeometry(R, R + 0.08, 2.3, 32), mud, 0, 1.5, 0);
  add(new THREE.CylinderGeometry(R + 0.09, R + 0.1, 0.45, 32, 1, true), m.geru, 0, 0.58, 0); // the red-earth dado
  const b = new Blocks();
  // door frame and lintel, and the dark doorway behind
  b.add(-0.62, 1.25, R + 0.04, 0.16, 1.8, 0.22);
  b.add(0.62, 1.25, R + 0.04, 0.16, 1.8, 0.22);
  b.add(0, 2.2, R + 0.06, 1.6, 0.2, 0.26);
  b.add(0, 0.38, R + 0.25, 1.5, 0.12, 0.6); // the step
  // two latticed windows, a third of the way round each side
  for (const s of [-1, 1]) {
    const a = s * 1.1,
      x = Math.sin(a) * (R + 0.03),
      z = Math.cos(a) * (R + 0.03);
    for (let i = -1; i <= 1; i++) b.add(x + Math.cos(a) * i * 0.16, 1.75, z - Math.sin(a) * i * 0.16, 0.05, 0.55, 0.06, a);
    b.add(x, 2.05, z, 0.62, 0.07, 0.1, a);
    b.add(x, 1.45, z, 0.62, 0.07, 0.1, a);
  }
  // eave posts carrying the overhang
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.45;
    b.add(Math.sin(a) * (R + 0.75), 1.35, Math.cos(a) * (R + 0.75), 0.14, 2.6, 0.14, a);
  }
  g.add(b.mesh(m.wood));
  const door = add(new THREE.PlaneGeometry(1.08, 1.7), m.dark, 0, 1.2, R + 0.02);
  door.castShadow = false;
  for (const s of [-1, 1]) {
    const a = s * 1.1,
      win = add(new THREE.PlaneGeometry(0.52, 0.55), m.dark, Math.sin(a) * (R + 0.015), 1.75, Math.cos(a) * (R + 0.015));
    win.rotation.y = a;
  }
  // thatch: a wide ragged skirt, a middle layer, a cap, and the bound top-knot
  add(thatchCone(3.55, 1.9, seed), m.thatch, 0, 3.35, 0);
  add(thatchCone(2.5, 1.7, seed + 1), m.thatch, 0, 4.25, 0);
  add(thatchCone(1.3, 1.15, seed + 2), m.thatch, 0, 5.0, 0);
  add(new THREE.CylinderGeometry(0.12, 0.2, 0.55, 8), m.thatch, 0, 5.75, 0);
  add(new THREE.TorusGeometry(0.2, 0.05, 6, 12).rotateX(Math.PI / 2), m.wood, 0, 5.6, 0);
  g.rotation.y = (seed % 7) * 0.05; // no two quite square to the lane
  return g;
}

/** The āmalaka: a ribbed stone cushion crowning the śikhara. */
function amalaka(r: number): THREE.BufferGeometry {
  const prof = [[0, -0.28], [0.7, -0.27], [0.95, -0.18], [1, 0], [0.95, 0.18], [0.7, 0.27], [0, 0.28]];
  const g = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x * r, y * r * 1.6)), 48),
    p = g.getAttribute('position') as THREE.BufferAttribute,
    v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.07 * Math.cos(Math.atan2(v.z, v.x) * 24);
    p.setXYZ(i, v.x * k, v.y, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * A Nāgara temple facing +z, centred on the origin, in the old temple's footprint: plinth 13.4 × 9.4,
 * sanctum 6 × 5 at z = −1.5, the spire's gold finial ~13 m up, a pillared hall and steps in front.
 */
export function nagaraTemple(): THREE.Group {
  const m = mats(),
    g = new THREE.Group(),
    b = new Blocks(),
    SZ = -1.5;
  // jagatī: the stepped and moulded platform
  b.add(0, 0.25, 0, 13.4, 0.5, 9.4);
  b.add(0, 0.58, 0, 12.8, 0.16, 8.8);
  b.add(0, 0.72, 0, 12.4, 0.12, 8.4);
  // the sanctum: core walls, a projecting ratha on each side, pilasters and a deep cornice
  b.add(0, 2.85, SZ, 6, 4.1, 5);
  for (const [x, z, w, d] of [[0, SZ + 2.6, 2.2, 0.35], [0, SZ - 2.6, 2.2, 0.35], [3.1, SZ, 0.35, 2], [-3.1, SZ, 0.35, 2]] as const) b.add(x, 2.85, z, w, 4.1, d);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(sx * 2.95, 2.85, SZ + sz * 2.45, 0.42, 4.1, 0.42);
  b.add(0, 1.05, SZ, 6.5, 0.4, 5.5); // the plinth moulding (vedībandha)
  b.add(0, 4.98, SZ, 6.7, 0.32, 5.7);
  b.add(0, 5.2, SZ, 6.3, 0.18, 5.3);
  // the śikhara: tiers narrowing along a curve, each with its central projection and a rib between
  const tiers = 10;
  let y = 5.3;
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers,
      w = 1.3 + 4.4 * Math.pow(Math.cos((t * Math.PI) / 2), 0.75),
      d = w * 0.86,
      h = 0.62 - t * 0.12;
    b.add(0, y + h / 2, SZ, w, h, d);
    b.add(0, y + h / 2, SZ, w * 0.42, h, d + 0.36);
    b.add(0, y + h / 2, SZ, w + 0.36, h, d * 0.42);
    b.add(0, y + h - 0.04, SZ, w + 0.14, 0.08, d + 0.14);
    y += h;
  }
  // the hall (maṇḍapa): a raised floor, six turned pillars, a slab roof stepping up in three
  b.add(0, 0.98, 2.7, 7, 0.4, 3.6);
  b.add(0, 3.9, 2.7, 7.4, 0.3, 4.0);
  b.add(0, 4.18, 2.7, 6.2, 0.26, 3.3);
  b.add(0, 4.42, 2.7, 4.8, 0.22, 2.5);
  b.add(0, 4.62, 2.7, 3.2, 0.2, 1.6);
  // the doorway's frame on the sanctum front
  b.add(-0.85, 2.3, SZ + 2.82, 0.3, 2.6, 0.18);
  b.add(0.85, 2.3, SZ + 2.82, 0.3, 2.6, 0.18);
  b.add(0, 3.7, SZ + 2.84, 2.1, 0.32, 0.22);
  // the steps up
  for (let i = 0; i < 3; i++) {
    const top = 0.42 + i * 0.27; // solid from the ground, rising to the hall floor
    b.add(0, top / 2, 5.4 - i * 0.55, 5 - i * 0.6, top, 1);
  }
  g.add(b.mesh(m.stone));
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, x: number, yy: number, z: number) => {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, yy, z);
    o.castShadow = o.receiveShadow = true;
    g.add(o);
    return o;
  };
  const col = column(2.7);
  for (const x of [-2.9, -1, 1, 2.9]) for (const z of [1.3, 4.1]) if (Math.abs(x) > 2 || z > 2) add(col, m.stoneLathe, x, 1.18, z);
  const door = add(new THREE.PlaneGeometry(1.4, 2.4), m.dark, 0, 2.4, SZ + 2.86);
  door.castShadow = false;
  add(amalaka(1.15), m.stoneLathe, 0, y + 0.42, SZ);
  const pot = new THREE.LatheGeometry(
    [[0, 0], [0.32, 0.02], [0.45, 0.2], [0.42, 0.42], [0.2, 0.55], [0.24, 0.62], [0.12, 0.7], [0.08, 1.05], [0.02, 1.25], [0, 1.3]].map(([x, yy]) => new THREE.Vector2(x, yy)),
    20
  );
  add(pot, m.gold, 0, y + 0.85, SZ);
  // a saffron pennant on a staff beside the finial
  add(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 6), m.wood, 0.35, y + 1.6, SZ);
  const flag = add(new THREE.PlaneGeometry(1.1, 0.5), m.saffron, 0.92, y + 2.5, SZ);
  flag.castShadow = false;
  return g;
}

// ───────────── shared pieces ─────────────

const meshOf = (g: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, ry = 0): THREE.Mesh => {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.rotation.y = ry;
  o.castShadow = o.receiveShadow = true;
  g.add(o);
  return o;
};
const lathe = (prof: number[][], segs = 24) => new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), segs);
/** An onion dome of radius r (foot at y = 0), with or without the swell. */
function dome(r: number, onion = true): THREE.LatheGeometry {
  const prof: number[][] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14,
      a = t * Math.PI * 0.5;
    const w = onion ? Math.sin(Math.PI * (0.18 + t * 0.82)) * (1.12 - t * 0.2) * (1 - t * t * 0.25) : Math.cos(a);
    prof.push([Math.max(0, w) * r, (onion ? t * 1.45 : Math.sin(a)) * r]);
  }
  prof.push([0, (onion ? 1.45 : 1) * r]);
  return lathe(prof, 28);
}
/** A gold finial: a stack of beads and a point. */
const finial = (h: number) => lathe([[0, 0], [0.12, 0], [0.16, 0.1], [0.06, 0.2], [0.13, 0.32], [0.05, 0.45], [0.09, 0.55], [0.02, 0.9], [0, 1]].map(([x, y]) => [x * h, y * h]), 12);
/** A dark doorway: a rectangle with a round (or pointed) arch on top, as a flat shape. */
function archway(w: number, h: number, pointed = false): THREE.ShapeGeometry {
  const s = new THREE.Shape(),
    r = w / 2;
  s.moveTo(-r, 0);
  s.lineTo(-r, h - r);
  if (pointed) s.quadraticCurveTo(-r, h, 0, h + r * 0.35), s.quadraticCurveTo(r, h, r, h - r);
  else s.absarc(0, h - r, r, Math.PI, 0, true);
  s.lineTo(r, 0);
  s.closePath();
  return new THREE.ShapeGeometry(s, 10);
}
/** A chhatri: four slim pillars under a small dome. */
function chhatri(r: number, domeMat: THREE.Material, pillarMat: THREE.Material): THREE.Group {
  const g = new THREE.Group(),
    m = mats(),
    b = new Blocks();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(sx * r * 0.7, r * 0.6, sz * r * 0.7, r * 0.16, r * 1.2, r * 0.16);
  b.add(0, r * 1.25, 0, r * 1.8, r * 0.12, r * 1.8);
  b.add(0, 0.04, 0, r * 1.7, 0.08, r * 1.7);
  g.add(b.mesh(pillarMat));
  meshOf(g, dome(r * 0.8), domeMat, 0, r * 1.3, 0);
  meshOf(g, finial(r * 0.6), m.gold, 0, r * 1.3 + r * 1.15, 0);
  return g;
}
/** A carved stone lattice window: frame, dark opening, a grid of bars. */
function jali(b: Blocks, g: THREE.Group, x: number, y: number, z: number, w: number, h: number, ry = 0): void {
  const c = Math.cos(ry),
    sn = Math.sin(ry),
    at = (u: number, v: number, d: number): [number, number, number] => [x + c * u + sn * d, y + v, z - sn * u + c * d];
  b.add(...at(0, h / 2 + 0.05, 0.04), w + 0.2, 0.1, 0.14, ry);
  b.add(...at(0, -h / 2 - 0.05, 0.04), w + 0.3, 0.12, 0.2, ry);
  for (let i = -2; i <= 2; i++) b.add(...at((i * w) / 5, 0, 0.03), 0.04, h, 0.05, ry);
  for (let j = -1; j <= 1; j++) b.add(...at(0, (j * h) / 3, 0.03), w, 0.04, 0.05, ry);
  const hole = meshOf(g, new THREE.PlaneGeometry(w, h), mats().dark, ...at(0, 0, 0.005));
  hole.rotation.y = ry;
  hole.castShadow = false;
}
/** Curved śikhara tiers on `b`, from y0, base width w0; returns the top's height. */
function shikhara(b: Blocks, z: number, y0: number, w0: number, tiers: number, tier: number): number {
  let y = y0;
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers,
      w = w0 * (0.24 + 0.76 * Math.pow(Math.cos((t * Math.PI) / 2), 0.75)),
      d = w * 0.86,
      h = tier * (1 - t * 0.2);
    b.add(0, y + h / 2, z, w, h, d);
    b.add(0, y + h / 2, z, w * 0.42, h, d + w0 * 0.065);
    b.add(0, y + h / 2, z, w + w0 * 0.065, h, d * 0.42);
    b.add(0, y + h - 0.02, z, w + w0 * 0.025, h * 0.13, d + w0 * 0.025);
    y += h;
  }
  return y;
}

/** Cloth on a grid that sags between its corners, its hem cut in scallops; colours in vertex colours. */
function sagCloth(w: number, d: number, sag: number, a: number, b = a, stripes = 0): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, d, 16, 12).rotateX(-Math.PI / 2),
    p = g.getAttribute('position') as THREE.BufferAttribute,
    col = new Float32Array(p.count * 3),
    ca = new THREE.Color(a),
    cb = new THREE.Color(b),
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / (w / 2),
      z = p.getZ(i) / (d / 2);
    p.setY(i, -sag * (1 - x * x) * (1 - z * z) - (Math.abs(z) > 0.99 ? 0.12 * Math.abs(Math.sin(x * 9)) : 0));
    c.copy(stripes && Math.floor((x + 1) * stripes) % 2 ? cb : ca).multiplyScalar(0.85 + 0.15 * (1 - z * z));
    c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

// ───────────── the village: walls, pillars, market ─────────────

/** A plastered court wall along +x (length len), its centre at the origin: plinth, body, tiled coping. */
export function courtWall(len: number): THREE.Group {
  const m = mats(),
    g = new THREE.Group(),
    b = new Blocks(),
    t = new Blocks();
  b.add(0, 0.2, 0, len + 0.1, 0.4, 0.7);
  b.add(0, 1.3, 0, len, 1.9, 0.5);
  b.add(0, 2.3, 0, len + 0.12, 0.12, 0.62);
  for (let x = -len / 2 + 1.2; x < len / 2 - 0.6; x += 2.4) b.add(x, 1.35, 0, 0.34, 1.9, 0.6); // pilasters
  t.add(0, 2.45, 0, len + 0.3, 0.16, 0.82);
  t.add(0, 2.58, 0, len + 0.1, 0.1, 0.4);
  g.add(b.mesh(m.whitewash), t.mesh(m.tile));
  return g;
}

/** A square stone pillar with a stepped base and capital, `h` tall. */
export function stonePillar(h: number, w = 0.9): THREE.Group {
  const g = new THREE.Group(),
    b = new Blocks();
  b.add(0, 0.15, 0, w * 1.3, 0.3, w * 1.3);
  b.add(0, 0.38, 0, w * 1.1, 0.16, w * 1.1);
  b.add(0, h / 2, 0, w, h - 0.6, w);
  b.add(0, h - 0.2, 0, w * 1.15, 0.14, w * 1.15);
  b.add(0, h - 0.06, 0, w * 1.3, 0.12, w * 1.3);
  g.add(b.mesh(mats().stone));
  return g;
}

/** A turned wooden post, `h` tall. */
export function woodPost(h: number): THREE.Mesh {
  const k = h / 3,
    geo = lathe([[0, 0], [0.22, 0], [0.22, 0.12], [0.15, 0.2], [0.13, 1.4], [0.17, 1.5], [0.13, 1.6], [0.12, 2.7], [0.2, 2.85], [0.2, 3], [0, 3]].map(([x, y]) => [x * k * 1.4, y * k]), 10);
  const o = new THREE.Mesh(geo, mats().wood);
  o.castShadow = o.receiveShadow = true;
  return o;
}

/** A market stall: plank counter, four posts, a sagging cloth canopy, baskets heaped with produce and pots. */
export function marketStall(cloth: number, seed: number): THREE.Group {
  const m = mats(),
    g = new THREE.Group(),
    b = new Blocks();
  b.add(0, 0.42, 0, 2.3, 0.84, 1.1);
  b.add(0, 0.9, 0.05, 2.5, 0.08, 1.3);
  for (let i = -2; i <= 2; i++) b.add(i * 0.48, 0.42, 0.56, 0.44, 0.78, 0.04);
  for (const sx of [-1.2, 1.2]) for (const sz of [-0.62, 0.62]) b.add(sx, 1.05, sz, 0.1, 2.1, 0.1);
  g.add(b.mesh(m.wood));
  meshOf(g, sagCloth(2.9, 1.7, 0.18, cloth, 0xf4ecd8, 3), m.cloth, 0, 2.12, 0);
  // baskets and their heaps
  const basket = lathe([[0.02, 0], [0.32, 0.02], [0.38, 0.22], [0.36, 0.24], [0.3, 0.05]], 16);
  const heap = new THREE.SphereGeometry(0.075, 6, 5),
    colours = [[0xf0a030, 0xe08020], [0xd94f3a, 0xb83a2a], [0x7aa83a, 0x5a8a2a], [0xe8d070, 0xc8a840]],
    c = new THREE.Color();
  let rnd = seed * 97 + 13;
  const rand = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
  const heaps: THREE.BufferGeometry[] = [];
  [-0.75, 0, 0.75].forEach((x, k) => {
    meshOf(g, basket, m.wood, x, 0.94, -0.1);
    const [ca, cb] = colours[(seed + k) % colours.length];
    for (let i = 0; i < 26; i++) {
      const a = rand() * 6.28,
        r = Math.sqrt(rand()) * 0.28,
        y = 0.94 + 0.2 + (0.28 - r) * 0.5 * rand();
      c.setHex(rand() < 0.5 ? ca : cb);
      const one = heap.clone().translate(x + Math.cos(a) * r, y, -0.1 + Math.sin(a) * r);
      const n = one.getAttribute('position').count,
        cc = new Float32Array(n * 3);
      for (let j = 0; j < n; j++) c.toArray(cc, j * 3);
      one.setAttribute('color', new THREE.BufferAttribute(cc, 3));
      heaps.push(one.toNonIndexed());
      one.dispose();
    }
  });
  const merged = heaps.length ? mergeAll(heaps) : null;
  if (merged) meshOf(g, merged, m.produce);
  const pot = lathe([[0, 0], [0.16, 0.01], [0.24, 0.14], [0.22, 0.3], [0.1, 0.38], [0.12, 0.44], [0.0, 0.44]], 14);
  meshOf(g, pot, m.geru, 1.45, 0, 0.5);
  meshOf(g, pot, m.geru, 1.55, 0, -0.1).scale.setScalar(0.8);
  return g;
}

function mergeAll(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let n = 0;
  for (const g of geos) n += g.getAttribute('position').count;
  const pos = new Float32Array(n * 3),
    nor = new Float32Array(n * 3),
    col = new Float32Array(n * 3);
  let o = 0;
  for (const g of geos) {
    pos.set(g.getAttribute('position').array as Float32Array, o);
    nor.set(g.getAttribute('normal').array as Float32Array, o);
    col.set(g.getAttribute('color').array as Float32Array, o);
    o += g.getAttribute('position').count * 3;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

/** The striped awning over the market lane (w across x, d along z), on four turned posts, its top at y. */
export function laneAwning(w: number, d: number, y: number): THREE.Group {
  const g = new THREE.Group();
  meshOf(g, sagCloth(w, d, 0.5, 0xc8402e, 0xf2e4c4, 9), mats().cloth, 0, y, 0);
  return g;
}

// ───────────── Marupur, the desert city ─────────────

/** A sandstone haveli, 5 × 5, door to +z: crenellated parapet, arched door, jalis, a jharokha, maybe a chhatri. */
export function desertHouse(seed: number, roofDome: boolean): THREE.Group {
  const m = mats(),
    g = new THREE.Group(),
    b = new Blocks(),
    sand = m.sandstone;
  b.add(0, 0.2, 0, 5.4, 0.4, 5.4);
  b.add(0, 1.9, 0, 5, 3.0, 5);
  b.add(0, 2.05, 0, 5.12, 0.12, 5.12); // the string course between floors
  b.add(0, 3.45, 0, 5.3, 0.14, 5.3);
  for (let i = 0; i < 8; i++) {
    const u = -2.3 + i * (4.6 / 7);
    for (const [x, z] of [[u, 2.55], [u, -2.55], [2.55, u], [-2.55, u]]) b.add(x, 3.78, z, 0.34, 0.5, 0.34);
  }
  b.add(0, 3.62, 2.55, 5.2, 0.18, 0.2);
  b.add(0, 3.62, -2.55, 5.2, 0.18, 0.2);
  b.add(2.55, 3.62, 0, 0.2, 0.18, 5.2);
  b.add(-2.55, 3.62, 0, 0.2, 0.18, 5.2);
  // door frame
  b.add(-0.68, 1.1, 2.56, 0.22, 2.0, 0.16);
  b.add(0.68, 1.1, 2.56, 0.22, 2.0, 0.16);
  b.add(0, 2.2, 2.56, 1.6, 0.26, 0.18);
  // jharokha: a projecting balcony on brackets, with a little roof
  const jx = seed % 2 ? 1.4 : -1.4;
  b.add(jx, 2.35, 2.85, 1.5, 0.14, 0.75);
  for (const s of [-0.55, 0.55]) b.add(jx + s, 2.18, 2.75, 0.14, 0.3, 0.4);
  for (const s of [-0.62, 0.62]) b.add(jx + s, 2.85, 3.1, 0.1, 0.9, 0.1);
  b.add(jx, 3.35, 2.9, 1.7, 0.12, 0.95);
  jali(b, g, jx, 2.85, 2.52, 0.9, 0.75);
  jali(b, g, seed % 2 ? -1.4 : 1.4, 1.4, 2.52, 0.6, 0.7);
  jali(b, g, 2.52, 1.4, 0, 0.6, 0.7, Math.PI / 2);
  jali(b, g, -2.52, 2.8, 0.6, 0.6, 0.7, -Math.PI / 2);
  g.add(b.mesh(sand));
  const door = meshOf(g, archway(1.1, 1.9), m.dark, 0, 0.4, 2.505);
  door.castShadow = false;
  if (roofDome) {
    const c = chhatri(1.0, m.whiteLathe, m.sandLathe);
    c.position.set(-1, 3.52, -1);
    g.add(c);
  }
  return g;
}

/** The palace of Marupur, centred on the origin, gate to −x: arcaded base, upper storey, onion dome, four towers. */
export function desertPalace(): THREE.Group {
  const m = mats(),
    g = new THREE.Group(),
    b = new Blocks();
  b.add(0, 0.3, 0, 10.2, 0.6, 10.2);
  b.add(0, 2.8, 0, 9.4, 4.4, 9.4);
  b.add(0, 5.1, 0, 9.8, 0.3, 9.8);
  for (let i = 0; i < 12; i++) {
    const u = -4.5 + i * (9 / 11);
    for (const [x, z] of [[u, 4.85], [u, -4.85], [4.85, u], [-4.85, u]]) b.add(x, 5.5, z, 0.4, 0.55, 0.4);
  }
  b.add(0, 6.5, 0, 6, 2.4, 6);
  b.add(0, 7.8, 0, 6.4, 0.25, 6.4);
  // the gate: a deep framed portal on the west face
  b.add(-4.85, 2.4, -1.4, 0.5, 4.2, 0.6);
  b.add(-4.85, 2.4, 1.4, 0.5, 4.2, 0.6);
  b.add(-4.85, 4.4, 0, 0.6, 0.5, 3.4);
  g.add(b.mesh(m.sandstone));
  // arcades: a row of arches on every face of the base, and the gate itself
  const arch = archway(0.9, 1.7, true);
  for (let i = 0; i < 5; i++) {
    const u = -3.4 + i * 1.7;
    for (const [x, z, ry] of [[u, 4.71, 0], [u, -4.71, Math.PI], [4.71, u, Math.PI / 2]] as const) {
      const a = meshOf(g, arch, m.dark, x, 1.6, z, ry);
      a.castShadow = false;
    }
    if (Math.abs(u) > 1.5) {
      const a = meshOf(g, arch, m.dark, -4.71, 1.6, u, -Math.PI / 2);
      a.castShadow = false;
    }
  }
  const gate = meshOf(g, archway(2.2, 3.4, true), m.dark, -4.62, 0.6, 0, -Math.PI / 2);
  gate.castShadow = false;
  for (let i = 0; i < 3; i++) for (const [x, z, ry] of [[-1.8 + i * 1.8, 3.01, 0], [-1.8 + i * 1.8, -3.01, Math.PI]] as const) {
    const a = meshOf(g, archway(0.6, 1.1, true), m.dark, x, 5.7, z, ry);
    a.castShadow = false;
  }
  meshOf(g, lathe([[0, 0], [2.9, 0], [2.9, 0.5], [2.6, 0.6], [0, 0.6]], 32), m.sandLathe, 0, 7.9, 0);
  meshOf(g, dome(2.6), m.whiteLathe, 0, 8.45, 0);
  meshOf(g, finial(1.6), m.gold, 0, 8.45 + 2.6 * 1.45 - 0.05, 0);
  for (const tx of [-1, 1]) for (const tz of [-1, 1]) {
    const x = tx * 4.4,
      z = tz * 4.4;
    meshOf(g, lathe([[0, 0], [1.0, 0], [1.0, 0.4], [0.85, 0.5], [0.8, 3], [0.9, 3.1], [0.78, 3.2], [0.72, 6.2], [0.95, 6.35], [0.95, 6.6], [0, 6.6]], 16), m.sandLathe, x, 0.6, z);
    const c = chhatri(0.95, m.whiteLathe, m.sandLathe);
    c.position.set(x, 7.2, z);
    g.add(c);
  }
  return g;
}

// ───────────── Himgiri, the snow city ─────────────

/** A stone-and-timber house, 4.4 × 4.4, door to +z: steep gabled roof under snow, a chimney, shuttered windows. */
export function snowHouse(seed: number): THREE.Group {
  const m = mats(),
    g = new THREE.Group(),
    b = new Blocks(),
    w = new Blocks(),
    sn = new Blocks();
  b.add(0, 0.25, 0, 4.7, 0.5, 4.7);
  b.add(0, 1.3, 0, 4.4, 2.1, 4.4);
  // timber upper storey band and corner posts
  w.add(0, 2.55, 0, 4.55, 0.4, 4.55);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) w.add(sx * 2.2, 1.3, sz * 2.2, 0.24, 2.6, 0.24);
  w.add(-0.6, 1.0, 2.22, 0.14, 1.6, 0.12);
  w.add(0.6, 1.0, 2.22, 0.14, 1.6, 0.12);
  w.add(0, 1.85, 2.22, 1.5, 0.16, 0.14);
  for (const [x, z, ry] of [[1.35, 2.22, 0], [-1.35, 2.22, 0], [2.22, 0, Math.PI / 2], [-2.22, 0.4, Math.PI / 2]] as const) {
    const c = Math.cos(ry),
      s = Math.sin(ry);
    for (const side of [-1, 1]) w.add(x + c * side * 0.42, 1.55, z - s * side * 0.42, 0.24, 0.75, 0.06, ry); // shutters
    w.add(x, 1.15, z + c * 0.05, 0.75, 0.08, 0.18, ry);
    const hole = meshOf(g, new THREE.PlaneGeometry(0.55, 0.65), m.dark, x + s * 0.01, 1.55, z + c * 0.01, ry);
    hole.castShadow = false;
  }
  // the steep roof: two slabs meeting at the ridge, a heavy blanket of snow on each, gables in timber
  const pitch = 0.95,
    half = 2.9,
    slab = half / Math.cos(pitch);
  for (const side of [-1, 1]) {
    const tilt = new THREE.Euler(0, 0, -side * pitch),
      mid = new THREE.Vector3(side * half * 0.5, 2.75 + Math.tan(pitch) * half * 0.5, 0);
    w.addTilted(mid, tilt, slab + 0.2, 0.16, 5.2);
    sn.addTilted(new THREE.Vector3(0, 0.2, 0).applyEuler(tilt).add(mid), tilt, slab + 0.1, 0.28, 5.25);
  }
  g.add(b.mesh(m.greyStone), w.mesh(m.wood), sn.mesh(m.snow));
  const gable = new THREE.Shape();
  gable.moveTo(-2.3, 0);
  gable.lineTo(2.3, 0);
  gable.lineTo(0, Math.tan(pitch) * 2.3);
  gable.closePath();
  const gg = new THREE.ExtrudeGeometry(gable, { depth: 4.3, bevelEnabled: false }).translate(0, 0, -2.15);
  meshOf(g, gg, m.wood, 0, 2.75, 0);
  // chimney with its own cap of snow
  const ch = new Blocks();
  ch.add(1.1 + (seed % 2) * 0.3, 4.9, -0.9, 0.55, 1.8, 0.55);
  g.add(ch.mesh(m.greyStone));
  const cap = new Blocks();
  cap.add(1.1 + (seed % 2) * 0.3, 5.86, -0.9, 0.7, 0.14, 0.7);
  g.add(cap.mesh(m.snow));
  const door = meshOf(g, new THREE.PlaneGeometry(1.06, 1.6), m.dark, 0, 1.0, 2.215);
  door.castShadow = false;
  return g;
}

/** A square frustum (a hip roof): base half-width a, top half-width t, height h. */
const hip = (a: number, t: number, h: number) => new THREE.CylinderGeometry(t * Math.SQRT2, a * Math.SQRT2, h, 4, 1).rotateY(Math.PI / 4);

/** The gompa, centred on the origin, door to +z: tapering whitewashed walls, the maroon penbe band, a two-tier gold roof. */
export function monastery(): THREE.Group {
  const m = mats(),
    g = new THREE.Group();
  // battered walls: a box whose top is drawn in
  const wall = new THREE.BoxGeometry(10, 6, 9, 1, 1, 1),
    p = wall.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * 0.93, p.getY(i), p.getZ(i) * 0.92);
  wall.computeVertexNormals();
  meshOf(g, wall, m.whiteLathe, 0, 3.4, 0);
  const b = new Blocks(),
    red = new Blocks(),
    gold = new Blocks();
  b.add(0, 0.2, 0, 11, 0.4, 10);
  for (let i = 0; i < 3; i++) b.add(0, 0.15 + i * 0.3, 5.3 - i * 0.55, 4.4 - i * 0.6, 0.3 + i * 0.6, 1);
  red.add(0, 6.6, 0, 9.6, 0.9, 8.6); // the penbe: a band of packed twigs, painted maroon
  red.add(0, 7.1, 0, 9.9, 0.12, 8.9);
  // the porch: red pillars, a beam, its own little roof
  for (const x of [-1.6, -0.55, 0.55, 1.6]) red.add(x, 1.9, 5.1, 0.28, 3, 0.28);
  red.add(0, 3.5, 5.1, 4, 0.3, 0.4);
  // trapezoid window frames in black, rows of them
  const win = new Blocks();
  for (const y of [2.2, 4.4]) for (const x of [-3.4, -1.9, 1.9, 3.4]) {
    win.add(x, y, 4.24 - (y - 0.4) * 0.06, 0.95, 1.05, 0.06);
  }
  for (const y of [2.2, 4.4]) for (const z of [-2.5, 0, 2.5]) for (const s of [-1, 1]) win.add(s * (4.72 - (y - 0.4) * 0.06), y, z, 0.06, 1.05, 0.9);
  // prayer wheels along the front
  for (let i = 0; i < 8; i++) gold.add(-4 + i * (8 / 7), 1.1, 4.95, 0.3, 0.55, 0.3);
  g.add(b.mesh(m.stone), red.mesh(m.maroon), win.mesh(m.dark), gold.mesh(m.gold));
  meshOf(g, hip(5.2, 2.6, 1.3), m.gold, 0, 7.85, 0);
  meshOf(g, hip(2.6, 2.4, 1.2), m.whiteLathe, 0, 9.1, 0);
  meshOf(g, hip(3.0, 0.3, 1.2), m.gold, 0, 10.3, 0);
  meshOf(g, hip(2.6, 0.2, 0.7), m.gold, 0, 4.0, 5.2).scale.set(0.85, 1, 0.35);
  meshOf(g, finial(1.8), m.gold, 0, 10.9, 0);
  const door = meshOf(g, new THREE.PlaneGeometry(1.6, 2.5), m.maroon, 0, 1.65, 4.32);
  door.castShadow = false;
  return g;
}

// ───────────── the island's four shrines (each about 3.2 across, front to +z) ─────────────

export type Tradition = 'jain' | 'taoist' | 'sufi' | 'christian';

export function shrine(kind: Tradition, tint: number): THREE.Group {
  const m = mats(),
    g = new THREE.Group(),
    b = new Blocks();
  b.add(0, 0.15, 0, 3.4, 0.3, 3.4);
  b.add(0, 0.36, 0, 3.1, 0.12, 3.1);
  if (kind === 'jain') {
    // a white marble shrine: pilastered cella, a curving śikhara, a pennant
    b.add(0, 1.3, -0.2, 2, 1.8, 1.8);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.add(sx * 0.98, 1.3, -0.2 + sz * 0.88, 0.2, 1.8, 0.2);
    b.add(0, 2.28, -0.2, 2.3, 0.16, 2.1);
    const top = shikhara(b, -0.2, 2.36, 2.0, 7, 0.32);
    for (let i = 0; i < 2; i++) b.add(0, 0.5 + i * 0.12, 1.3 - i * 0.3, 1.2, 0.12, 0.3);
    g.add(b.mesh(m.whitewash));
    meshOf(g, amalaka(0.42), m.whiteLathe, 0, top + 0.15, -0.2);
    meshOf(g, finial(0.6), m.gold, 0, top + 0.3, -0.2);
    const door = meshOf(g, archway(0.7, 1.1), m.dark, 0, 0.42, 0.71);
    door.castShadow = false;
    meshOf(g, new THREE.CylinderGeometry(0.02, 0.02, 1.2, 5), m.wood, 0.2, top + 0.7, -0.2);
    const flag = meshOf(g, new THREE.PlaneGeometry(0.5, 0.28), new THREE.MeshStandardMaterial({ color: tint, side: THREE.DoubleSide }), 0.46, top + 1.15, -0.2);
    flag.castShadow = false;
  } else if (kind === 'taoist') {
    // a lacquered hall: red columns, white walls, a jade-tiled roof with upturned eaves and a ridge
    g.add(b.mesh(m.stone));
    const w = new Blocks(),
      r = new Blocks();
    w.add(0, 1.2, -0.3, 2.2, 1.6, 1.6);
    for (const x of [-1.15, -0.4, 0.4, 1.15]) r.add(x, 1.2, 0.75, 0.16, 1.6, 0.16);
    for (const sx of [-1.15, 1.15]) r.add(sx, 1.2, -1.15, 0.16, 1.6, 0.16);
    r.add(0, 2.05, 0.75, 2.6, 0.14, 0.18);
    r.add(0, 2.05, -1.15, 2.6, 0.14, 0.18);
    g.add(w.mesh(m.whitewash), r.mesh(m.lacquer));
    meshOf(g, curvedRoof(3.4, 2.6, 1.1), m.jade, 0, 2.15, -0.2);
    const ridge = new Blocks();
    ridge.add(0, 3.3, -0.2, 2.2, 0.16, 0.2);
    for (const s of [-1, 1]) ridge.add(s * 1.15, 3.42, -0.2, 0.16, 0.3, 0.16);
    g.add(ridge.mesh(m.jade));
    meshOf(g, new THREE.SphereGeometry(0.16, 10, 8), m.gold, 0, 3.55, -0.2);
    const door = meshOf(g, new THREE.PlaneGeometry(0.8, 1.2), m.lacquer, 0, 1.0, 0.51);
    door.castShadow = false;
  } else if (kind === 'sufi') {
    // a dargāh: whitewashed cube with arched niches, a drum, an onion dome in the order's colour, four small minarets
    b.add(0, 1.3, 0, 2.4, 1.9, 2.4);
    b.add(0, 2.3, 0, 2.55, 0.12, 2.55);
    for (const [x, z] of [[1.15, 1.15], [-1.15, 1.15], [1.15, -1.15], [-1.15, -1.15]]) b.add(x, 2.5, z, 0.22, 0.3, 0.22);
    g.add(b.mesh(m.whitewash));
    const domeMat = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.45, metalness: 0.15 });
    meshOf(g, lathe([[0, 0], [0.85, 0], [0.85, 0.35], [0, 0.35]], 24), m.whiteLathe, 0, 2.36, 0);
    meshOf(g, dome(0.82), domeMat, 0, 2.7, 0);
    meshOf(g, finial(0.55), m.gold, 0, 2.7 + 0.82 * 1.45 - 0.03, 0);
    for (const [x, z] of [[1.25, 1.25], [-1.25, 1.25], [1.25, -1.25], [-1.25, -1.25]]) {
      meshOf(g, lathe([[0, 0], [0.16, 0], [0.13, 1.9], [0.18, 2.0], [0.12, 2.05], [0, 2.05]], 10), m.whiteLathe, x, 0.42, z);
      meshOf(g, dome(0.14), domeMat, x, 2.47, z);
    }
    for (const [ry, x, z] of [[0, 0, 1.205], [Math.PI / 2, 1.205, 0], [-Math.PI / 2, -1.205, 0]] as const) {
      const a = meshOf(g, archway(0.7, 1.25, true), m.dark, x, 0.45, z, ry);
      a.castShadow = false;
    }
  } else {
    // a stone chapel: a nave under a slate roof, a bell tower with its spire and cross, a rose window
    b.add(0, 1.15, -0.4, 2.0, 1.6, 2.4);
    for (const z of [-1.4, -0.4, 0.6]) for (const s of [-1, 1]) b.add(s * 1.08, 0.9, z, 0.22, 1.1, 0.3); // buttresses
    b.add(0, 1.9, 1.15, 0.9, 3.1, 0.9); // the tower, before the door
    b.add(0, 3.5, 1.15, 1.0, 0.12, 1.0);
    g.add(b.mesh(m.greyStone));
    const roof = new THREE.Shape();
    roof.moveTo(-1.2, 0);
    roof.lineTo(1.2, 0);
    roof.lineTo(0, 1.0);
    roof.closePath();
    meshOf(g, new THREE.ExtrudeGeometry(roof, { depth: 2.6, bevelEnabled: false }).translate(0, 0, -1.3), m.slate, 0, 1.95, -0.4);
    meshOf(g, hip(0.5, 0.02, 1.4), m.slate, 0, 4.25, 1.15);
    const cross = new Blocks();
    cross.add(0, 5.2, 1.15, 0.06, 0.55, 0.06);
    cross.add(0, 5.28, 1.15, 0.3, 0.06, 0.06);
    g.add(cross.mesh(m.gold));
    const belfry = meshOf(g, archway(0.4, 0.6), m.dark, 0, 2.7, 1.605);
    belfry.castShadow = false;
    const door = meshOf(g, archway(0.55, 0.95, true), m.dark, 0, 0.42, 1.605);
    door.castShadow = false;
    const rose = meshOf(g, new THREE.CircleGeometry(0.3, 20), new THREE.MeshStandardMaterial({ color: tint, emissive: tint, emissiveIntensity: 0.35 }), 0, 1.75, 0.805);
    rose.castShadow = false;
  }
  return g;
}

/** A Chinese hip roof with upturned eaves: base w × d, rising h, its corners lifted. */
function curvedRoof(w: number, d: number, h: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, 12, 12).rotateX(-Math.PI / 2),
    p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2,
      v = p.getZ(i) * 2, // −1…1
      e = Math.max(Math.abs(u), Math.abs(v) * 1.25),
      corner = Math.pow(Math.abs(u * v), 2);
    p.setXYZ(i, (u * w) / 2, h * (1 - Math.pow(Math.min(1, e), 0.6)) + 0.35 * corner, (v * d) / 2);
  }
  g.computeVertexNormals();
  return g;
}

// ───────────── land: peaks, cacti, prayer flags ─────────────

/** A mountain: a ridged, noisy cone, rock below and snow on the upper and gentler slopes (vertex colours). */
export function peak(r: number, h: number, seed: number): THREE.Mesh {
  const g = new THREE.ConeGeometry(r, h, 56, 28),
    p = g.getAttribute('position') as THREE.BufferAttribute,
    col = new Float32Array(p.count * 3),
    rock = new THREE.Color(0x6f7684),
    dark = new THREE.Color(0x4a505c),
    snow = new THREE.Color(0xf2f6fc),
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      a = Math.atan2(z, x),
      up = (y + h / 2) / h,
      ridge = Math.abs(Math.sin(a * 5 + seed)) * 0.16 + Math.abs(Math.sin(a * 13 + seed * 2.3)) * 0.07 + Math.sin(a * 29 + y * 0.7) * 0.03,
      k = 1 + ridge * (1 - up) * (0.4 + up);
    p.setXYZ(i, x * k, y + Math.sin(a * 7 + seed) * 0.04 * h * (1 - up), z * k);
    const line = 0.5 + 0.12 * Math.sin(a * 6 + seed) - ridge * 0.6;
    c.copy(dark).lerp(rock, Math.min(1, up * 1.6 + ridge)).lerp(snow, THREE.MathUtils.smoothstep(up, line, line + 0.08));
    c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: false }));
  o.castShadow = o.receiveShadow = true;
  return o;
}

/** A saguaro: a ribbed column with one or two arms, foot at the origin. */
export function cactus(h: number, arms: number): THREE.Group {
  const g = new THREE.Group(),
    m = new THREE.MeshStandardMaterial({ color: 0x4f8a44, roughness: 0.7 });
  const ribbed = (len: number, r: number) => {
    const geo = new THREE.CapsuleGeometry(r, len, 4, 16),
      p = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i)),
        k = 1 + 0.08 * Math.cos(a * 12);
      p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
    }
    geo.computeVertexNormals();
    return geo;
  };
  meshOf(g, ribbed(h, 0.2), m, 0, h / 2 + 0.1, 0);
  for (let k = 0; k < arms; k++) {
    const s = k ? -1 : 1,
      y = h * (0.4 + 0.15 * k);
    meshOf(g, ribbed(0.35, 0.13), m, s * 0.32, y, 0).rotation.z = Math.PI / 2;
    meshOf(g, ribbed(h * 0.35, 0.13), m, s * 0.5, y + h * 0.2, 0);
  }
  return g;
}

/** A string of prayer flags from a to b (sagging), cloth squares in the five colours. */
export function prayerFlags(a: THREE.Vector3, b: THREE.Vector3, count: number): THREE.Group {
  const g = new THREE.Group(),
    cols = [0x3a6fd0, 0xf4f8ff, 0xd94f3a, 0x4fae3e, 0xf2c14e].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, side: THREE.DoubleSide })),
    pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    pts.push(a.clone().lerp(b, u).add(new THREE.Vector3(0, -Math.sin(u * Math.PI) * 0.9, 0)));
  }
  const cord = new THREE.CatmullRomCurve3(pts);
  meshOf(g, new THREE.TubeGeometry(cord, 40, 0.015, 4), mats().wood);
  const flag = new THREE.PlaneGeometry(0.5, 0.6).translate(0, -0.3, 0);
  for (let i = 0; i < count; i++) {
    const at = cord.getPointAt((i + 0.5) / count),
      f = meshOf(g, flag, cols[i % 5], at.x, at.y, at.z);
    f.rotation.set(0.12 * Math.sin(i * 1.7), 0, 0.08 * Math.sin(i * 2.3));
    f.castShadow = false;
  }
  return g;
}

/** One block of worn temple stone, w × h × d, its foot at the origin. */
export function stoneBlock(w: number, h: number, d: number): THREE.InstancedMesh {
  const b = new Blocks();
  b.add(0, h / 2, 0, w, h, d);
  return b.mesh(mats().stone);
}
