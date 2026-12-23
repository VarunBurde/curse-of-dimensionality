import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { FoePose, FoeRig } from './FoeModels';
import type { HumanAssets } from './HumanCharacter';
import { STAND, type Step } from './Footwork';
import { ACROSS, ACROSS_FEET, BACK, BACK_FEET, BladeTrail, BOW, CHOP, CHOP_FEET, forgeSword, disposeMeshes, GUARD, LOW, REST, SPRAWL, SwordBody, THRUST, THRUST_FEET, type Stance } from './Swordplay';

/** Armoured foes on the same skeleton as the hero's motion. Armour is built in centimetres and
 * hung on the bones, one merged mesh per bone. */

export type Plate = [geometry: THREE.BufferGeometry, colour: number, at: [number, number, number], turn?: [number, number, number], size?: [number, number, number]];
/** Added to a plate's colour: cloth, not metal. */
export const SOFT = 0x1000000;
/** Another set of clothes and weapons for the same fighters. */
export interface Outfit {
  suit(kind: number, tint: number): Map<string, THREE.BufferGeometry>;
  /** Nothing: the usual one. */
  weapon(kind: number): THREE.Group | undefined;
  /** The body under it, in the colours of what is worn there: at a bend some of it always shows. */
  skin(body: THREE.SkinnedMesh, tint: number): THREE.Material;
}
const BRASS = 0xc08a3a,
  IRON = 0x3c3a44;

const merged = new Map<string, Map<string, THREE.BufferGeometry>>();
function forge(kind: number, tint: number): Map<string, THREE.BufferGeometry> {
  const id = kind + ':' + tint;
  const known = merged.get(id);
  if (known) return known;
  const king = kind === 2 || kind === 5,
    archer = kind === 1;
  const suit: Record<string, Plate[]> = {};
  const on = (bone: string, ...p: Plate[]) => (suit[bone] ??= []).push(...p);
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d, 1, 1, 1);

  // Helmet: a ridged bowl, a flared neck guard, a scowling mask, and a crest that tells the ranks apart.
  on(
    'Head',
    [new THREE.SphereGeometry(12.5, 18, 9, 0, Math.PI * 2, 0, Math.PI * 0.52), archer ? 0x241a30 : tint, [0, 9.5, 1]],
    [new THREE.CylinderGeometry(12.8, 18.5, 9, 18, 3, true, Math.PI * 0.32, Math.PI * 1.36), IRON, [0, 5.5, 0]],
    [new THREE.CylinderGeometry(12.6, 12.9, 2.2, 18, 1, true), BRASS, [0, 9.4, 1]],
    [new THREE.SphereGeometry(9.6, 14, 10), 0x17141c, [0, 3.6, 4.2], undefined, [0.92, 1.05, 0.9]],
    [new THREE.ConeGeometry(2.1, 5.5, 5), 0x2a2430, [0, 3, 13], [1.2, 0, 0]]
  );
  for (let i = 0; i < 5; i++) on('Head', [new THREE.TorusGeometry(12.7, 0.5, 5, 14, Math.PI), i === 2 ? BRASS : IRON, [0, 9.5, 1], [0, ((i - 2) * Math.PI) / 5 + Math.PI / 2, 0]]);
  // The hammer hides behind a horned iron face; the shade wears a hood; the murmurer a tall bell for a hat.
  if (kind === 5) {
    for (const s of [-1, 1]) on('Head', [new THREE.ConeGeometry(3.4, 24, 7), 0xd8c8a8, [s * 15, 19, 1], [0, 0, -s * 0.75]]);
    on('Spine2', [new THREE.SphereGeometry(15, 14, 10), IRON, [0, -4, 6], undefined, [1.15, 1.1, 0.95]]);
    for (const s of ['Left', 'Right'] as const) on(s + 'Arm', [new THREE.SphereGeometry(12, 12, 8), IRON, [0, 4, 0]], [new THREE.ConeGeometry(3, 11, 6), BRASS, [0, 19, 0]]);
  } else if (kind === 6) {
    on('Head', [new THREE.ConeGeometry(16, 40, 9, 2, true), tint, [0, 13, -7], [-0.5, 0, 0]]);
    for (let i = 0; i < 5; i++) on('Spine2', [new THREE.ConeGeometry(4.5, 62, 4).rotateX(Math.PI), i % 2 ? 0x15101f : tint, [(i - 2) * 7, -22, -15 - (i % 2) * 2], [0.28, 0, (i - 2) * 0.07]]);
  } else if (kind === 7) {
    on('Head', [new THREE.CylinderGeometry(3, 15, 22, 16, 4, true), BRASS, [0, 24, 0]], [new THREE.SphereGeometry(4, 10, 8), 0xffe2a0, [0, 37, 0]], [new THREE.TorusGeometry(15, 1.6, 6, 22), 0xffe2a0, [0, 13, 0], [Math.PI / 2, 0, 0]]);
    on('Hips', [new THREE.CylinderGeometry(17, 31, 72, 18, 1, true), tint, [0, -32, 0], undefined, [1, 1, 0.85]]);
  } else if (archer) on('Head', [new THREE.ConeGeometry(15, 26, 14, 2, true), tint, [0, 15, -1], [-0.12, 0, 0]]);
  else {
    const r = kind === 2 ? 19 : kind === 3 ? 9 : 13;
    on('Head', [new THREE.TorusGeometry(r, king ? 1.7 : 1.3, 6, 22, Math.PI * 0.86), BRASS, [0, 17 + r * 0.72, 9], [0, 0, Math.PI * 1.07], [1, king ? 1.25 : 1, 0.6]]);
    if (king) for (const s of [-1, 0, 1]) on('Head', [new THREE.ConeGeometry(1.7, 17, 5), BRASS, [s * 6, 28, 6], [0, 0, -s * 0.22]]);
  }
  // Cuirass in overlapping bands.
  on('Spine2', [new THREE.SphereGeometry(18, 16, 12), tint, [0, 1, 1.5], undefined, [1.02, 1.02, 0.82]], [new THREE.TorusGeometry(9, 2.4, 7, 18), IRON, [0, 16, 0], [Math.PI / 2, 0, 0]]);
  for (let i = 0; i < 4; i++) on('Spine1', [new THREE.CylinderGeometry(16.4 - i * 0.5, 17.2 - i * 0.5, 4.6, 18, 1, true), i % 2 ? IRON : tint, [0, 5 - i * 5, 1], undefined, [1, 1, 0.78]]);
  on('Spine2', [new THREE.CylinderGeometry(3.6, 3.6, 1.6, 12), BRASS, [0, 3, 16.2], [Math.PI / 2, 0, 0]]);
  // Sash and a skirt of hanging plates.
  on('Hips', [new THREE.CylinderGeometry(16.5, 17.5, 7, 18, 1, true), king ? BRASS : 0x7a1f1c, [0, 7, 0], undefined, [1, 1, 0.8]]);
  const skirt = archer ? 12 : 9;
  for (let i = 0; i < skirt; i++)
    for (let row = 0; row < (king ? 4 : 3); row++) {
      const a = (i / skirt) * Math.PI * 2,
        r = 17.5 + row * 2.6;
      const g = box(12.4 + row, 8.4, 1.4).rotateX(-0.3).rotateY(a);
      on('Hips', [g, row % 2 ? IRON : tint, [Math.sin(a) * r, 1 - row * 7.4, Math.cos(a) * r * 0.86]]);
    }
  for (const [side, s] of [['Left', 1], ['Right', -1]] as const) {
    // The arms rest along ±X. These plates ride the outside of the shoulder.
    for (let i = 0; i < 4; i++) on(side + 'Arm', [box(8, 1.7, 19 + i * 1.4 + (king ? 5 : 0)), i % 2 ? IRON : tint, [s * (0 + i * 6.2), 9.2 - i * 0.6, 0], [0, 0, -s * 0.2]]);
    on(side + 'Arm', [box(2, 2.6, 21 + (king ? 5 : 0)), BRASS, [s * -4, 10.4, 0]]);
    on(side + 'ForeArm', [new THREE.CylinderGeometry(4.7, 5.8, 17, 10, 1, true).rotateZ((s * Math.PI) / 2), IRON, [s * 12, 0, 0]], [new THREE.CylinderGeometry(5.9, 5.9, 1.6, 10).rotateZ(Math.PI / 2), BRASS, [s * 4, 0, 0]]);
    on(side + 'Leg', [new THREE.CylinderGeometry(6.6, 5.2, 28, 10, 1, true), IRON, [0, -20, 1]], [new THREE.SphereGeometry(6.8, 10, 7), tint, [0, -2, 3.2], undefined, [1, 1.15, 0.8]]);
    on(side + 'UpLeg', [new THREE.CylinderGeometry(11, 9.2, 30, 10, 1, true), 0x1b1820, [0, -18, 0]]);
  }
  const out = cast(suit);
  merged.set(id, out);
  return out;
}

/** One coloured mesh for each bone. `mixed`: some of it is cloth, and says so in the colour's fourth number. */
export function cast(suit: Record<string, Plate[]>, mixed = false): Map<string, THREE.BufferGeometry> {
  const out = new Map<string, THREE.BufferGeometry>(),
    k = mixed ? 4 : 3;
  const m = new THREE.Matrix4(),
    e = new THREE.Euler(),
    q = new THREE.Quaternion(),
    c = new THREE.Color();
  for (const [bone, plates] of Object.entries(suit)) {
    const parts = plates.map(([g, colour, at, turn = [0, 0, 0], size = [1, 1, 1]]) => {
      const flat = g.index ? g.toNonIndexed() : g;
      flat.applyMatrix4(m.compose(new THREE.Vector3(...at), q.setFromEuler(e.set(...turn)), new THREE.Vector3(...size)));
      c.setHex(colour);
      const n = flat.attributes.position.count,
        rgb = new Float32Array(n * k);
      for (let i = 0; i < n; i++) {
        c.toArray(rgb, i * k);
        if (mixed) rgb[i * 4 + 3] = colour < SOFT ? 1 : 0;
      }
      flat.setAttribute('color', new THREE.BufferAttribute(rgb, k));
      return flat;
    });
    out.set(bone, mergeGeometries(parts)!);
    parts.forEach((p) => p.dispose());
  }
  return out;
}

function forgeSpear(): THREE.Group {
  const g = new THREE.Group();
  g.add(
    new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 2.7, 8).rotateX(Math.PI / 2).translate(0, 0, 0.35), new THREE.MeshStandardMaterial({ color: 0x4a2218, roughness: 0.7 })),
    new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.5, 4).scale(1, 1, 0.35).rotateX(Math.PI / 2).translate(0, 0, 1.93), new THREE.MeshStandardMaterial({ color: 0xe6edf5, metalness: 1, roughness: 0.2 })),
    new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 9, 1, true).rotateX(Math.PI / 2).translate(0, 0, 1.6), new THREE.MeshStandardMaterial({ color: 0xa3201c, roughness: 0.9, side: THREE.DoubleSide }))
  );
  for (const m of g.children) m.castShadow = true;
  return g;
}
/** A block of iron on a pole. */
function forgeHammer(): THREE.Group {
  const g = new THREE.Group(),
    iron = new THREE.MeshStandardMaterial({ color: 0x5a5866, metalness: 0.8, roughness: 0.4 });
  g.add(
    new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.9, 8).rotateX(Math.PI / 2).translate(0, 0, 0.6), new THREE.MeshStandardMaterial({ color: 0x4a2218, roughness: 0.7 })),
    new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.78, 0.4).translate(0, 0, 1.5), iron),
    ...[-1, 1].map((s) => new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.1, 8).translate(0, s * 0.42, 1.5), new THREE.MeshStandardMaterial({ color: BRASS, metalness: 0.8, roughness: 0.3 })))
  );
  for (const m of g.children) m.castShadow = true;
  return g;
}
/** A staff with a bell hung in a ring. */
function forgeBell(): THREE.Group {
  const g = new THREE.Group(),
    brass = new THREE.MeshStandardMaterial({ color: 0xffc860, metalness: 0.85, roughness: 0.25, emissive: 0x5a3408 });
  g.add(
    new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 2.1, 8).rotateX(Math.PI / 2).translate(0, 0, 0.35), new THREE.MeshStandardMaterial({ color: 0x4a2218, roughness: 0.7 })),
    new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 6, 22).rotateY(Math.PI / 2).translate(0, 0, 1.65), brass),
    new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.17, 0.27, 12).rotateX(Math.PI / 2).translate(0, 0, 1.65), brass)
  );
  for (const m of g.children) m.castShadow = true;
  return g;
}
function forgeBow(): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3([[-0.25, 0.95], [0.12, 0.6], [0.2, 0], [0.12, -0.6], [-0.25, -0.95]].map(([z, x]) => new THREE.Vector3(x, 0, z + 0.45)));
  g.add(
    new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.022, 6), new THREE.MeshStandardMaterial({ color: 0x5a2418, roughness: 0.45 })),
    new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1.9, 4).rotateZ(Math.PI / 2).translate(0, 0, 0.2), new THREE.MeshBasicMaterial({ color: 0xffd0ec }))
  );
  return g;
}

const RATE = 9;
/** Knees going from under it. */
const BUCKLE: Step = [0, 0.42, -0.05, 0.16, 0.1, -0.16, -0.12];
export function buildWarrior(assets: HumanAssets, kind: number, tint: number, outfit?: Outfit): FoeRig {
  const group = new THREE.Group(),
    body = SkeletonUtils.clone(assets.fighter.scene);
  const cloth = new THREE.MeshStandardMaterial({ color: 0x211d28, roughness: 0.88 }),
    plate = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.55, side: THREE.DoubleSide }),
    glare = ({ 1: 0xff76ce, 2: 0xffc860, 5: 0xff9a3a, 6: 0xb06aff, 7: 0xffe9b0 } as Record<number, number>)[kind] ?? 0xff4a2a,
    eye = new THREE.MeshBasicMaterial({ color: glare, toneMapped: false }),
    slit = new THREE.BoxGeometry(3.4, 0.9, 1);
  if (outfit) {
    plate.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(.92,roughnessFactor,vColor.a);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=vColor.a;');
    };
    plate.customProgramCacheKey = () => 'cloth-and-plate';
  }
  const under = [cloth],
    bones: Record<string, THREE.Object3D> = {};
  body.traverse((o) => {
    if ((o as THREE.Bone).isBone) bones[o.name.replace('mixamorig', '')] = o;
    if (o instanceof THREE.SkinnedMesh) {
      if (outfit) under.push((o.material = outfit.skin(o, tint) as THREE.MeshStandardMaterial));
      else o.material = cloth;
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
    }
  });
  for (const [bone, geometry] of (outfit ? outfit.suit(kind, tint) : forge(kind, tint))) {
    const m = new THREE.Mesh(geometry, plate);
    m.castShadow = m.receiveShadow = true;
    bones[bone]?.add(m);
  }
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(slit, eye);
    m.position.set(s * 3.7, 6, outfit ? 13.6 : 12.6);
    m.rotation.z = s * 0.3;
    bones.Head.add(m);
  }
  group.add(body);
  body.scale.multiplyScalar(1.12);

  const weapon = outfit?.weapon(kind) ?? (kind === 1 ? forgeBow() : kind === 3 ? forgeSpear() : kind === 5 ? forgeHammer() : kind === 7 ? forgeBell() : forgeSword(kind === 2 ? 1.7 : kind === 6 ? 0.85 : 1.25, kind === 2 ? 0.16 : 0.08));
  const sword = new SwordBody(group, body, weapon, kind === 1 ? { loose: true } : { off: kind === 3 || kind === 7 ? 0.55 : kind === 5 ? 0.3 : -0.13 });
  const trail = kind === 1 ? null : new BladeTrail(group, weapon, kind === 2 || kind === 5 ? 0xffb14a : kind === 6 ? 0xb06aff : 0xff7a5a, ({ 2: [0.7, 1.75], 3: [1.5, 2.15], 5: [1.1, 1.9], 6: [0.35, 0.9], 7: [1.2, 1.95] } as Record<number, [number, number]>)[kind] ?? [0.5, 1.3]);
  const mixer = new THREE.AnimationMixer(body);
  const act = (n: string) => {
    const a = mixer.clipAction(assets.fighter.clips.find((c) => c.name === n)!);
    a.setEffectiveWeight(0).play();
    return a;
  };
  const idle = act('idle'),
    walk = act('walk'),
    run = act('run');
  idle.time = Math.random() * 2;
  const swings = [kind === 3 ? THRUST : CHOP, ACROSS, BACK],
    paces = [kind === 3 ? THRUST_FEET : CHOP_FEET, ACROSS_FEET, BACK_FEET],
    ready: Stance = kind === 1 ? BOW : kind === 3 ? THRUST[0] : kind === 2 || kind === 7 ? GUARD : REST;
  let last = 0,
    px = NaN,
    pz = 0,
    speed = 0,
    wound = 0,
    blow = 0,
    hurt = 0,
    // how far a blow has thrown it, how fast it is going, and which way (in its own space)
    reel = 0,
    kick = 0,
    dx = 0,
    dz = -1,
    now = 0;

  return {
    group,
    update({ charge, hit, t, broken = 0, down = 0, push, style = 0 }: FoePose) {
      const dt = Math.min(0.05, Math.max(0, t - last));
      last = t;
      // Feet follow the ground really covered, so nobody slides.
      const moved = Number.isNaN(px) || !dt ? 0 : Math.hypot(group.position.x - px, group.position.z - pz) / dt;
      px = group.position.x;
      pz = group.position.z;
      speed = THREE.MathUtils.damp(speed, moved > 12 ? 0 : moved, 10, dt);
      const go = THREE.MathUtils.smoothstep(speed, 0.15, 1.2),
        fast = THREE.MathUtils.smoothstep(speed, 2.6, 5);
      idle.setEffectiveWeight(1 - go);
      walk.setEffectiveWeight(go * (1 - fast));
      run.setEffectiveWeight(go * fast);
      walk.timeScale = THREE.MathUtils.clamp(speed / 1.7, 0.6, 1.9);
      run.timeScale = THREE.MathUtils.clamp(speed / 4.6, 0.7, 1.5);
      sword.restore();
      mixer.update(down ? 0 : dt);

      if (wound > 0.75 && charge === 0 && !broken && !down) blow = 1;
      if (charge) now = style;
      wound = charge;
      const keys = swings[now],
        steps = paces[now];
      blow = Math.max(0, blow - dt / 0.42);
      if (hit > hurt + 0.02) {
        const a = push === undefined ? Math.PI : push - group.rotation.y;
        dx = Math.sin(a);
        dz = Math.cos(a);
        // the big ones only sway
        kick += (charge ? 3 : 6) * (kind === 2 || kind === 5 || group.scale.x > 1.5 ? 0.5 : 1);
      }
      hurt = hit;
      // a stiff spring: thrown over at once, back up a little too far, and still again
      kick += (-190 * reel - 15 * kick) * dt;
      reel = THREE.MathUtils.clamp(reel + kick * dt, -0.4, 0.4);
      sword.reel.x = dz * reel * 0.75;
      sword.reel.z = -dx * reel * 0.75;
      const still = down || broken ? 0 : 1 - go,
        buckling = down > 0 && down < 0.28;
      sword.legs?.ease(buckling ? 1 : down ? 0 : 0.4 + 0.6 * still, buckling ? 1 : still, dt);
      if (down) sword.toward(SPRAWL, 11, dt, BUCKLE);
      else if (broken) sword.toward(LOW, 12, dt, STAND);
      else if (kind === 1) sword.toward(charge ? BOW : REST, RATE, dt);
      else if (blow) sword.cut(keys, Math.min(1, (1 - blow) * 3), dt, steps);
      else sword.toward(charge ? keys[0] : ready, charge ? 9 : RATE, dt, charge ? steps[0] : STAND);
      group.updateWorldMatrix(true, true);
      sword.apply();
      trail?.update(dt, blow > 0.62, kind === 3 && !now);

      // Weight: sink into a wind-up, reel from a blow, drop when the guard is gone, then fall.
      // It goes over the way it was struck, faster as it goes, and lies still.
      const fall = Math.min(1, down * 1.7) ** 2,
        over = reel * 0.6 + fall * 1.5;
      body.rotation.x = dz * over + charge * 0.06 + (broken && !down ? 0.16 + 0.04 * Math.sin(t * 9) : 0);
      body.rotation.z = -dx * over;
      body.position.set(dx * Math.max(0, reel) * 0.5, -charge * 0.07 - (broken ? 0.1 : 0) + fall * 0.16 - Math.max(0, down - 1.1) * 0.9, dz * Math.max(0, reel) * 0.5 + (blow > 0.5 ? (1 - blow) * 0.7 : blow * 0.7));
      const glow = Math.min(1, hit * 6) ** 3 * 0.7;
      plate.emissive.setRGB(glow, glow * 0.8, glow * 0.6);
      for (const m of under) m.emissive.copy(plate.emissive).multiplyScalar(0.6);
      eye.color.setHex(down ? 0x000000 : glare);
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(body);
      body.traverse((o) => o instanceof THREE.SkinnedMesh && o.skeleton.dispose());
      for (const m of under) m.dispose();
      plate.dispose();
      eye.dispose();
      slit.dispose();
      trail?.dispose();
      disposeMeshes(weapon);
      group.removeFromParent();
    },
  };
}
