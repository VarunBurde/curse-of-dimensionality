import * as THREE from 'three';
import { cast, SOFT, type Outfit, type Plate } from './Warrior';

/**
 * What the forgetters of the open world wear: Ajita's own forgetting, so nobody is inside. Blank clay masks over
 * the dress of an old Indian army: quilted coats, four mirror plates, mail behind the neck, round shields.
 * No marks of any faith, no turbans, no crescents: they are nobody's people.
 */
const STEEL = 0x767a86,
  MAIL = 0x4c4e58,
  BRASS = 0xb98a42,
  CLAY = SOFT | 0xd8cbb6,
  DARK = SOFT | 0x1d1a24,
  LEATHER = SOFT | 0x4a2f22,
  LINEN = SOFT | 0x6a5f56,
  BONE = SOFT | 0xd9c9a6;
const HALF = Math.PI / 2;

/** A horn or a feather's stem: a tube along a curve that narrows to a point. */
function horn(points: [number, number, number][], thick: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))),
    rings = 14,
    round = 7,
    g = new THREE.TubeGeometry(curve, rings, thick, round),
    at = g.attributes.position,
    v = new THREE.Vector3();
  for (let i = 0; i <= rings; i++) {
    const c = curve.getPointAt(i / rings);
    for (let j = 0; j <= round; j++) {
      const n = i * (round + 1) + j;
      v.fromBufferAttribute(at, n).sub(c).multiplyScalar(1 - 0.94 * (i / rings) ** 1.4).add(c);
      at.setXYZ(n, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}
const tube = (top: number, foot: number, h: number, from = 0, long = Math.PI * 2, sides = 18) => new THREE.CylinderGeometry(top, foot, h, sides, 1, true, from, long);
const disc = (r: number, h = 1.6) => new THREE.CylinderGeometry(r, r, h, 22).rotateX(HALF);

/** Dyed cloth is duller than lacquered iron of the same colour. */
const dyed = (tint: number) => new THREE.Color(tint).lerp(new THREE.Color(0x2b2622), 0.32);

function suit(kind: number, tint: number): Map<string, THREE.BufferGeometry> {
  const all: Record<string, Plate[]> = {},
    on = (bone: string, ...p: Plate[]) => (all[bone] ??= []).push(...p),
    captain = kind === 2,
    heavy = captain || kind === 5,
    plated = kind === 0 || kind === 3 || heavy,
    coat = SOFT | dyed(tint).getHex(),
    // the lining and the sash: the coat's own colour, paler
    pale = SOFT | new THREE.Color(tint).lerp(new THREE.Color(0xe0c79a), 0.55).getHex();

  // The mask: smooth, a ridge for a nose, and no mouth.
  on('Head',
    [new THREE.SphereGeometry(11.4, 16, 12), DARK, [0, 3.5, -1]],
    [new THREE.SphereGeometry(9.8, 20, 14), CLAY, [0, 3.2, 4], undefined, [0.88, 1.16, 0.9]],
    [new THREE.CylinderGeometry(0.5, 1.2, 8, 6), CLAY, [0, 2.6, 12.7], [-0.12, 0, 0]],
    // (hollows, so the eyes burn in the dark)
    ...[-1, 1].map((s): Plate => [new THREE.SphereGeometry(1, 12, 8), DARK, [s * 3.9, 6, 11.6], [0, s * 0.3, s * 0.3], [3.3, 2, 2]])
  );
  if (plated) {
    const tall = kind === 3 ? 1.75 : captain ? 1.35 : 1.08,
      top = 8.5 + 12.7 * tall;
    on('Head',
      [new THREE.SphereGeometry(12.7, 20, 10, 0, Math.PI * 2, 0, HALF), STEEL, [0, 8.5, 0.6], undefined, [1, tall, 1]],
      [tube(12.9, 13.1, 2.4), BRASS, [0, 9, 0.6]],
      // mail hangs from it, open at the face
      [tube(12.6, 16.5, 15, Math.PI * 0.3, Math.PI * 1.4), MAIL, [0, 1.5, 0]],
      [tube(16.5, 17, 1.4, Math.PI * 0.3, Math.PI * 1.4), BRASS, [0, -6, 0]],
      [new THREE.BoxGeometry(1.7, 9, 1.1), BRASS, [0, 7, 14.2]],
      [new THREE.SphereGeometry(2.3, 10, 8), BRASS, [0, top + 0.6, 0.6]]
    );
    for (let i = 0; i < 4; i++) on('Head', [new THREE.TorusGeometry(12.8, 0.45, 5, 16, Math.PI), BRASS, [0, 8.5, 0.6], [0, (i * Math.PI) / 4, 0], [1, tall, 1]]);
    if (kind !== 5) on('Head', [new THREE.ConeGeometry(1.2, captain ? 9 : 12, 8), BRASS, [0, top + (captain ? 6 : 7.5), 0.6]]);
    // a captain is known from afar by three plumes
    if (captain) for (const s of [-1, 0, 1]) on('Head', [new THREE.SphereGeometry(1, 10, 8), s ? coat : pale, [s * 8, top + (s ? 7 : 15), -2], [0, 0, -s * 0.42], [2.9, s ? 12 : 13, 1.1]]);
    if (kind === 5) for (const s of [-1, 1]) on('Head', [horn([[s * 10, 13, 0], [s * 22, 14, 1], [s * 31, 23, 3], [s * 29, 36, 5]], 4.2), BONE, [0, 0, 0]], [new THREE.TorusGeometry(4.3, 1, 6, 14).rotateY(HALF), BRASS, [s * 14, 13.2, 0.3]]);
  } else if (kind === 1) {
    // the archer: a soft pointed cap, a scarf to the eyes, one feather
    on('Head', [new THREE.ConeGeometry(13, 24, 16, 1, true), coat, [0, 19, -2.5], [-0.28, 0, 0]], [new THREE.SphereGeometry(12.7, 18, 8, 0, Math.PI * 2, 0, HALF), coat, [0, 8.4, 0], undefined, [1.06, 1.22, 1.08]], [new THREE.TorusGeometry(12.4, 2, 7, 20).rotateX(HALF), pale, [0, 8.6, 0.6]],
      [tube(11, 13, 8.5), pale, [0, -4, 2]], [new THREE.SphereGeometry(1, 8, 8), BONE, [10, 21, -1], [0, 0, -0.35], [2.2, 12, 0.7]]);
  } else if (kind === 6) {
    // the shade: a deep hood, and what is left of a cloak
    on('Head', [new THREE.SphereGeometry(15, 16, 12, Math.PI * 0.8, Math.PI * 1.4), coat, [0, 6, -1.5], undefined, [0.95, 1.12, 1.05]], [new THREE.ConeGeometry(9, 24, 10, 1, true), coat, [0, 14, -14], [-1.05, 0, 0]]);
    for (let i = 0; i < 6; i++) on('Spine2', [new THREE.ConeGeometry(5.4, 50 + (i % 3) * 12, 4).rotateX(Math.PI), i % 2 ? DARK : coat, [(i - 2.5) * 6.4, -18 - (i % 3) * 5, -14 - (i % 2) * 2], [0.26, 0, (i - 2.5) * 0.08], [1, 1, 0.35]]);
  } else {
    // the murmurer goes about under a temple bell
    on('Head', [new THREE.LatheGeometry([[17, 0], [15.6, 3], [13.4, 9], [12, 16], [8, 22], [3, 24.5], [0, 25]].map(([x, y]) => new THREE.Vector2(x, y)), 22), BRASS, [0, 8, 0]], [new THREE.TorusGeometry(17, 1.3, 6, 24).rotateX(HALF), 0xffe2a0, [0, 8.4, 0]],
      [new THREE.TorusGeometry(3.4, 1, 6, 14), 0xffe2a0, [0, 36, 0]]);
    on('Hips', [tube(17, 31, 72), coat, [0, -32, 0], undefined, [1, 1, 0.85]], [tube(30.4, 31.3, 6), pale, [0, -65, 0], undefined, [1, 1, 0.85]]);
  }

  // A quilted coat, crossed at the breast.
  on('Spine2', [new THREE.SphereGeometry(17.8, 18, 12), coat, [0, 1, 1.5], undefined, [1.02, 1.02, 0.8]], [new THREE.TorusGeometry(9.4, 2.5, 7, 18).rotateX(HALF), pale, [0, 15.5, 0]]);
  on('Spine1', [tube(16.6, 15.8, 22), coat, [0, -3, 1], undefined, [1, 1, 0.8]]);
  if (plated) {
    const wide = heavy ? 10.5 : 8.6;
    for (const [z, face] of [[15.6, 1], [-13, -1]] as const) {
      if (face < 0 && !heavy) continue; // (the shield is there)
      on('Spine2', [disc(wide), STEEL, [0, 0, z]], [new THREE.TorusGeometry(wide, 0.9, 6, 24), BRASS, [0, 0, z + face * 0.5]], [new THREE.SphereGeometry(2.4, 10, 8), BRASS, [0, 0, z + face * 0.6]]);
    }
    for (const s of [-1, 1]) {
      on('Spine2', [new THREE.CylinderGeometry(6.6, 6.6, 1.4, 18).rotateZ(HALF), STEEL, [s * 17.8, -5, 1.5]], [new THREE.BoxGeometry(3, 19, 1), LEATHER, [s * 8.4, 10, 13], [-0.5, 0, s * 0.3]]);
      on('Spine1', [new THREE.BoxGeometry(12, 7, 1.2), STEEL, [s * 7, -1, 13.6], [0, s * 0.42, 0]]);
    }
    if (!heavy) {
      // a round shield slung behind, four bosses on it
      on('Spine2', [new THREE.SphereGeometry(25, 24, 6, 0, Math.PI * 2, 0, 0.78).rotateX(-HALF), LEATHER, [0, -3, 2.6]], [new THREE.TorusGeometry(17.5, 1.1, 6, 28), BRASS, [0, -3, -15.2]]);
      for (let i = 0; i < 4; i++) on('Spine2', [new THREE.SphereGeometry(2, 8, 6), BRASS, [Math.cos(i * HALF + 0.785) * 8, -3 + Math.sin(i * HALF + 0.785) * 8, -21]]);
    }
  } else if (kind === 1) {
    on('Spine2', [new THREE.CylinderGeometry(5.4, 4.4, 42, 10), LEATHER, [3, 0, -16], [0, 0, -0.42]], [new THREE.BoxGeometry(3.4, 40, 1), LEATHER, [0, 0, 15.4], [0, 0, 0.72]]);
    for (let i = 0; i < 4; i++) on('Spine2', [new THREE.ConeGeometry(1.7, 9, 4), BONE, [12 + (i % 2) * 3.4, 24 + (i > 1 ? 2 : 0), -14 - (i > 1 ? 3.5 : 0)], [0, 0, -0.42]]);
  }

  // A sash with its end hanging, and a coat skirt slit for the stride.
  on('Hips', [tube(17.4, 18, 8.5), pale, [0, 7, 0], undefined, [1, 1, 0.82]]);
  if (kind !== 7) {
    const long = captain ? 40 : kind === 6 ? 24 : 32,
      flare = heavy ? 28 : 25;
    on('Hips', [new THREE.BoxGeometry(6, long * 0.8, 0.9), pale, [6, 3 - long * 0.4, 17.5], [-0.14, 0, 0.05]]);
    for (let i = 0; i < 4; i++) {
      const from = i * HALF + 0.09;
      on('Hips', [tube(16.8, flare, long, from, HALF - 0.18, 6), coat, [0, 4 - long / 2, 0], undefined, [1, 1, 0.84]], [tube(flare - 0.4, flare + 0.5, captain ? 6 : 3.4, from, HALF - 0.18, 6), kind === 6 ? DARK : captain ? BRASS : pale, [0, 5 - long, 0], undefined, [1, 1, 0.85]]);
    }
  }
  for (const [side, s] of [['Left', 1], ['Right', -1]] as const) {
    on(side + 'Arm', [tube(7, 6, 24).rotateZ(HALF), coat, [s * 11, 0, 0]]);
    if (plated) {
      const r = heavy ? 11.5 : 8.8;
      on(side + 'Arm', [new THREE.SphereGeometry(r, 16, 7, 0, Math.PI * 2, 0, HALF), STEEL, [s * 2, 1, 0], [0, 0, -s * 0.35], [1.05, 0.85, 1.05]], [new THREE.TorusGeometry(r * 1.05, 0.9, 6, 20).rotateX(HALF), BRASS, [s * 2, 1.2, 0], [0, 0, -s * 0.35]]);
    }
    // arm guards that run past the elbow; the archer's are leather
    on(side + 'ForeArm', [tube(4.8, 6.2, 20, 0, Math.PI * 2, 12).rotateZ(s * HALF), plated ? STEEL : LEATHER, [s * 11, 0, 0]], [tube(5.2, 5.2, 1.8, 0, Math.PI * 2, 12).rotateZ(HALF), plated ? BRASS : pale, [s * 21, 0, 0]], [tube(6.5, 6.5, 1.8, 0, Math.PI * 2, 12).rotateZ(HALF), plated ? BRASS : pale, [s * 2, 0, 0]]);
    // full trousers, gathered into wraps
    const robe = kind === 7;
    // the coat goes with the thigh, or a long step comes through it
    on(side + 'UpLeg', [tube(11, 10.4, 34, 0, Math.PI * 2, 12), robe ? coat : LINEN, [0, -19, 0]], [tube(12, 14.5, robe ? 42 : 25, 0, Math.PI * 2, 12), coat, [0, robe ? -23 : -14, 0]]);
    on(side + 'Leg', [tube(10, 6.2, 18, 0, Math.PI * 2, 12), robe ? coat : LINEN, [0, -8, 0.5]], [tube(6.3, 5.4, 20, 0, Math.PI * 2, 12), heavy ? STEEL : LEATHER, [0, -26, 1]]);
    for (let i = 0; i < 3; i++) on(side + 'Leg', [tube(6.6 - i * 0.25, 6.5 - i * 0.25, 1.5, 0, Math.PI * 2, 12), heavy ? BRASS : pale, [0, -19 - i * 6, 1]]);
  }
  return cast(all, true);
}

const metal = (color: number, roughness = 0.35) => new THREE.MeshStandardMaterial({ color, metalness: 0.85, roughness });
function group(...parts: THREE.Mesh[]): THREE.Group {
  const g = new THREE.Group();
  g.add(...parts);
  for (const m of parts) m.castShadow = true;
  return g;
}
/** Blades lie in the plane of Y and Z, along +Z, as Swordplay holds them. */
function blade(draw: (s: THREE.Shape) => void): THREE.Mesh {
  const s = new THREE.Shape();
  draw(s);
  return new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.01, bevelSegments: 1, curveSegments: 14 }).translate(0, 0, -0.004).rotateY(-HALF),
    new THREE.MeshStandardMaterial({ color: 0xb4bcc8, metalness: 0.9, roughness: 0.4, emissive: 0x6a8cb0, emissiveIntensity: 0.12 }));
}
/** A short cross guard, a bow over the knuckles and a dish at the end: the hilt of a talwar. */
function hilt(): THREE.Mesh[] {
  const brass = metal(BRASS, 0.32);
  return [
    new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.17, 3, 8).translate(0, 0, 0.09), brass),
    new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.02, 0.27, 8).rotateX(HALF).translate(0, 0, -0.05), brass),
    new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.05, 0.022, 16).rotateX(HALF).translate(0, 0, -0.19), brass),
    new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.009, 5, 16, Math.PI).rotateZ(-HALF).rotateY(-HALF).rotateX(HALF).translate(0, -0.02, -0.05), brass),
  ];
}
function talwar(long: number, wide: number): THREE.Group {
  return group(blade((s) => {
    s.moveTo(0.1, -wide / 2);
    s.quadraticCurveTo(long * 0.62, -wide * 1.7, long, wide * 2.9);
    s.quadraticCurveTo(long * 0.72, wide * 0.55, long * 0.6, wide * 0.18);
    s.quadraticCurveTo(long * 0.35, -wide * 0.1, 0.1, wide / 2);
  }), ...hilt());
}
/** Straight and broad, broadest near its blunt end. */
function khanda(long: number, wide: number): THREE.Group {
  return group(blade((s) => {
    s.moveTo(0.1, -wide * 0.42);
    s.lineTo(long * 0.6, -wide * 0.4).quadraticCurveTo(long * 0.86, -wide * 0.72, long * 0.95, -wide * 0.55).lineTo(long, 0).lineTo(long * 0.95, wide * 0.55);
    s.quadraticCurveTo(long * 0.86, wide * 0.72, long * 0.6, wide * 0.4).lineTo(0.1, wide * 0.42);
  }), ...hilt(), new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.14, 8).rotateX(-HALF).translate(0, 0, -0.27), metal(BRASS)));
}
/** A dagger for punching: the fist closes on a bar between two rails. */
function katar(): THREE.Group {
  const brass = metal(BRASS);
  return group(
    blade((s) => s.moveTo(0.1, -0.075).quadraticCurveTo(0.5, -0.05, 0.86, 0).quadraticCurveTo(0.5, 0.05, 0.1, 0.075)),
    ...[-1, 1].map((e) => new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.34).translate(0, e * 0.07, -0.06), brass)),
    ...[0, 0.05].map((z) => new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 8).translate(0, 0, z), brass))
  );
}
/** A mace with a ribbed iron head as big as the one it is meant for. */
function gada(): THREE.Group {
  const head = metal(0x5f5d6a, 0.4),
    brass = metal(BRASS, 0.3);
  return group(
    new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.036, 1.75, 8).rotateX(HALF).translate(0, 0, 0.45), new THREE.MeshStandardMaterial({ color: 0x4a2218, roughness: 0.7 })),
    new THREE.Mesh(new THREE.SphereGeometry(0.31, 16, 12).scale(1, 1, 0.92).translate(0, 0, 1.5), head),
    ...[0, 1, 2, 3].map((i) => new THREE.Mesh(new THREE.TorusGeometry(0.305, 0.022, 5, 24).rotateX(HALF).rotateZ((i * Math.PI) / 4).scale(1, 1, 0.94).translate(0, 0, 1.5), brass)),
    new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.11, 0.1, 12).rotateX(HALF).translate(0, 0, 1.18), brass),
    new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 10).rotateX(HALF).translate(0, 0, 1.86), brass)
  );
}

/** Which clothes cover each part of the body: 0 bare and dark, 1 the coat, 2 trousers, 3 the mask. */
const zone = (bone: string) => (/Head/.test(bone) ? 3 : /(Left|Right)Leg/.test(bone) ? 2 : /Hips|UpLeg|Spine|Shoulder|Arm/.test(bone) ? 1 : 0);
function skin(body: THREE.SkinnedMesh, tint: number): THREE.MeshStandardMaterial {
  const g = body.geometry;
  if (!g.getAttribute('zone')) {
    const { skinIndex, skinWeight } = g.attributes,
      zones = new Float32Array(skinIndex.count);
    for (let i = 0; i < zones.length; i++) {
      let most = 0;
      for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, most)) most = k;
      zones[i] = zone(body.skeleton.bones[skinIndex.getComponent(i, most)].name);
    }
    g.setAttribute('zone', new THREE.BufferAttribute(zones, 1));
  }
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92 }),
    dyes = { value: [new THREE.Color(DARK - SOFT), dyed(tint), new THREE.Color(LINEN - SOFT), new THREE.Color(CLAY - SOFT)] };
  m.onBeforeCompile = (s) => {
    s.uniforms.dyes = dyes;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float zone;uniform vec3 dyes[4];varying vec3 dye;').replace('#include <begin_vertex>', '#include <begin_vertex>\ndye=dyes[int(zone+.5)];');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 dye;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=dye;');
  };
  m.customProgramCacheKey = () => 'under-the-coat';
  return m;
}

const made = new Map<string, Map<string, THREE.BufferGeometry>>();
export const DOUBT: Outfit = {
  suit(kind, tint) {
    const id = kind + ':' + tint;
    if (!made.has(id)) made.set(id, suit(kind, tint));
    return made.get(id)!;
  },
  skin,
  weapon: (kind) => (kind === 0 ? talwar(1.25, 0.075) : kind === 2 ? khanda(1.7, 0.13) : kind === 5 ? gada() : kind === 6 ? katar() : undefined),
};
