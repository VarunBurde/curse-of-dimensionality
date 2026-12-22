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
