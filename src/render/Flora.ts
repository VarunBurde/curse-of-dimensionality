import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Detailed procedural trees: tapered, bending limbs that split into twigs, with crowns of leaf cards
 * lit as one soft mass (each leaf's normal points out of its cluster, as the arena groves do).
 * Pure geometry with vertex colours, so a tree is two draws and the caller picks the materials.
 */

export type TreeKind = 'broad' | 'mango' | 'pine' | 'palm';

export interface TreeParts {
  bark: THREE.BufferGeometry;
  leaves: THREE.BufferGeometry;
  /** Where the leaf clusters sit (fruit, blossoms and glows can hang there). */
  tips: THREE.Vector3[];
  /** The crown's top, for framing. */
  height: number;
}

function stream(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A limb along a curve, its radius narrowing from r0 to r1, bark darkened in streaks. */
function limb(curve: THREE.Curve<THREE.Vector3>, r0: number, r1: number, colour: THREE.Color, rand: () => number, seg = 8, radial = 7): THREE.BufferGeometry {
  radial = Math.max(radial, Math.min(22, Math.round(5 + r0 * 16))); // a thick trunk needs more sides to stay round
  const frames = curve.computeFrenetFrames(seg, false),
    pos: number[] = [],
    nor: number[] = [],
    col: number[] = [],
    idx: number[] = [],
    p = new THREE.Vector3(),
    n = new THREE.Vector3(),
    streak = Array.from({ length: radial + 1 }, () => 0.68 + 0.32 * rand());
  streak[radial] = streak[0];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg,
      r = r0 + (r1 - r0) * t,
      c = curve.getPointAt(t);
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      n.copy(frames.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i], Math.sin(a)).normalize();
      p.copy(c).addScaledVector(n, r * (0.92 + 0.08 * Math.sin(a * 3 + i)));
      pos.push(p.x, p.y, p.z);
      nor.push(n.x, n.y, n.z);
      const k = streak[j] * (0.85 + 0.15 * Math.sin(t * 9 + j));
      col.push(colour.r * k, colour.g * k, colour.b * k);
    }
  }
  for (let i = 0; i < seg; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j,
        b = a + radial + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  // the same limb seen from far away: four sides, two lengths, from the points it has already
  const rings = [0, seg >> 1, seg].filter((r, i, all) => r !== all[i - 1]),
    sides = [0, 1, 2, 3, 4].map((k) => Math.round((radial * k) / 4)),
    far: number[] = [];
  for (let i = 1; i < rings.length; i++)
    for (let j = 1; j < 5; j++) {
      const [a, b] = [rings[i - 1], rings[i]].map((r) => r * (radial + 1)),
        [u, w] = [sides[j - 1], sides[j]];
      far.push(a + u, b + u, a + w, b + u, b + w, a + w);
    }
  g.userData.far = far;
  return g;
}

/** Limbs as one geometry, which keeps the far drawing of them all. */
export function joinLimbs(limbs: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = mergeGeometries(limbs)!,
    far: number[] = [];
  let base = 0;
  for (const l of limbs) {
    for (const i of (l.userData.far as number[] | undefined) ?? Array.from(l.index!.array)) far.push(base + i);
    base += l.attributes.position.count;
    l.dispose();
  }
  g.userData.far = far;
  return g;
}
/** A tree as it looks from far away: a third of the leaves, each larger, on simpler limbs. */
export function farTree(parts: { bark: THREE.BufferGeometry; leaves: THREE.BufferGeometry }): { bark: THREE.BufferGeometry; leaves: THREE.BufferGeometry } {
  if (!parts.leaves.index) return parts; // (bamboo is not made of leaf cards, and is light already)
  const bark = parts.bark.clone().setIndex((parts.bark.userData.far as number[] | undefined) ?? parts.bark.index),
    leaves = new THREE.BufferGeometry(),
    from = parts.leaves.attributes,
    each = 3,
    grow = 1.75,
    cards = Math.ceil(from.position.count / 4 / each),
    idx: number[] = [];
  for (const name of ['position', 'normal', 'color']) {
    const src = from[name] as THREE.BufferAttribute,
      out = new Float32Array(cards * 12);
    for (let c = 0; c < cards; c++) for (let v = 0; v < 4; v++) for (let k = 0; k < 3; k++) {
      const at = (n: number) => src.getComponent(c * each * 4 + n, k),
        mid = (at(0) + at(2)) / 2;
      out[c * 12 + v * 3 + k] = name === 'position' ? mid + (at(v) - mid) * grow : at(v);
    }
    leaves.setAttribute(name, new THREE.BufferAttribute(out, 3));
  }
  for (let b = 0; b < cards * 4; b += 4) idx.push(b, b + 1, b + 2, b, b + 2, b + 3, b, b + 2, b + 1, b, b + 3, b + 2);
  leaves.setIndex(idx);
  return { bark, leaves };
}

/** Collects leaf cards: a diamond of width w and length l, two-faced, normal out of its cluster centre. */
class Foliage {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private idx: number[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();
  private n = new THREE.Vector3();
  private c = new THREE.Color();

  /** One card at `at`, turned by (rx, ry, rz), lit as if on a ball round `centre`. */
  card(at: THREE.Vector3, rx: number, ry: number, rz: number, w: number, l: number, centre: THREE.Vector3, colour: THREE.Color, lift = 0.35): void {
    this.m.compose(at, this.q.setFromEuler(this.e.set(rx, ry, rz)), this.s.set(w, l, w));
    this.n.copy(at).sub(centre).normalize();
    this.n.y += lift;
    this.n.normalize();
    const base = this.pos.length / 3;
    for (const [x, y, z] of [[0, 0, 0], [0.5, 0.45, 0.1], [0, 1, 0], [-0.5, 0.45, 0.1]] as const) {
      this.v.set(x, y, z).applyMatrix4(this.m);
      this.pos.push(this.v.x, this.v.y, this.v.z);
      this.nor.push(this.n.x, this.n.y, this.n.z);
      this.col.push(colour.r, colour.g, colour.b);
    }
    // both windings, one normal: seen from either side the leaf shades with its crown
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3, base, base + 2, base + 1, base, base + 3, base + 2);
  }

  /** `count` cards in an ellipsoid round `centre`, darker inside and below, sun-warmed on top. */
  cluster(centre: THREE.Vector3, rx: number, ry: number, count: number, size: number, leaf: THREE.Color, rand: () => number, long = 1): void {
    for (let i = 0; i < count; i++) {
      const t = rand() * Math.PI * 2,
        u = rand() * 2 - 1,
        r = Math.cbrt(0.15 + 0.85 * rand()),
        s = Math.sqrt(1 - u * u);
      this.v.set(centre.x + Math.cos(t) * s * r * rx, centre.y + u * r * ry, centre.z + Math.sin(t) * s * r * rx);
      const k = 0.5 + 0.35 * rand() + 0.22 * u + 0.18 * r;
      this.c.copy(leaf).multiplyScalar(k);
      if (rand() < 0.08) this.c.lerp(new THREE.Color(0xb8a040), 0.35); // the odd yellowing leaf
      const z = size * (0.7 + 0.6 * rand());
      this.card(this.v.clone(), rand() * 6.3, rand() * 6.3, rand() * 6.3, z * 0.55, z * long, centre, this.c);
    }
  }

  finish(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    return g;
  }
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Leaf cards filling the given balls [x, y, z, r]: a crown for a tree whose trunk is built elsewhere. */
export function crown(balls: [number, number, number, number][], perBall: number, size: number, leafHex: number, seed = 1): THREE.BufferGeometry {
  const rand = stream(seed),
    fol = new Foliage(),
    leaf = new THREE.Color(leafHex);
  for (const [x, y, z, r] of balls) fol.cluster(V(x, y, z), r, r * 0.8, Math.round(perBall * r), size, leaf, rand);
  return fol.finish();
}
const bend = (a: THREE.Vector3, b: THREE.Vector3, lift: number, rand: () => number) =>
  new THREE.CatmullRomCurve3([a, a.clone().lerp(b, 0.5).add(V((rand() - 0.5) * 0.4 * a.distanceTo(b), lift, (rand() - 0.5) * 0.4 * a.distanceTo(b))), b]);

/**
 * A tree about `height` metres tall (the mango and pine read `height` as their own scale).
 * Its foot is at the origin; it is the same tree for the same seed.
 */
export function growTree(kind: TreeKind, seed: number, height = 4.5, leafHex = 0x4a7a2e, barkHex = 0x4a3426, density = 1, leafScale = 1): TreeParts {
  const rand = stream(seed * 9973 + 17),
    bark = new THREE.Color(barkHex),
    leaf = new THREE.Color(leafHex),
    limbs: THREE.BufferGeometry[] = [],
    fol = new Foliage(),
    tips: THREE.Vector3[] = [];
  const roots = (r: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rand();
      limbs.push(limb(bend(V(Math.cos(a) * r * 0.3, r * 1.6, Math.sin(a) * r * 0.3), V(Math.cos(a) * r * 2.6, -0.15, Math.sin(a) * r * 2.6), 0.1, rand), r * 0.55, r * 0.12, bark, rand, 4, 5));
    }
  };

  if (kind === 'broad' || kind === 'mango') {
    const big = kind === 'mango',
      h = height,
      r0 = big ? h * 0.075 : h * 0.06,
      fork = V((rand() - 0.5) * h * 0.08, h * (big ? 0.42 : 0.5), (rand() - 0.5) * h * 0.08);
    limbs.push(limb(bend(V(0, 0, 0), fork, 0, rand), r0, r0 * 0.7, bark, rand, 8, 9));
    roots(r0, big ? 6 : 4);
    const arms = big ? 6 : 4 + Math.floor(rand() * 2);
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * Math.PI * 2 + rand() * 0.6,
        out = h * (big ? 0.34 : 0.26) * (0.8 + 0.4 * rand()),
        end = fork.clone().add(V(Math.cos(a) * out, h * (big ? 0.22 : 0.26) * (0.7 + 0.5 * rand()), Math.sin(a) * out));
      limbs.push(limb(bend(fork, end, h * 0.04, rand), r0 * 0.55, r0 * 0.28, bark, rand, 6, 6));
      for (let j = 0; j < (big ? 3 : 2); j++) {
        const b = a + (rand() - 0.5) * 1.6,
          o = h * 0.14 * (0.7 + 0.6 * rand()),
          tip = end.clone().add(V(Math.cos(b) * o, h * 0.1 * (0.5 + rand()), Math.sin(b) * o));
        limbs.push(limb(bend(end, tip, 0.05, rand), r0 * 0.26, r0 * 0.08, bark, rand, 4, 5));
        tips.push(tip);
      }
    }
    const cr = h * (big ? 0.2 : 0.17),
      per = Math.round((big ? 420 : 130) * density);
    const ls = h * (big ? 0.028 : 0.05) * leafScale;
    for (const t of tips) fol.cluster(t, cr * (1.1 + 0.3 * rand()), cr * 0.75, per, ls, leaf, rand, big ? 1.5 : 1);
    // a closed crown over the top, so the sky does not show through the middle
    fol.cluster(fork.clone().add(V(0, h * (big ? 0.34 : 0.36), 0)), cr * 1.6, cr * 0.9, Math.round((big ? 1400 : 220) * density), ls, leaf, rand, big ? 1.5 : 1);
  } else if (kind === 'pine') {
    const h = height * 1.25,
      r0 = h * 0.04;
    limbs.push(limb(new THREE.LineCurve3(V(0, 0, 0), V(0, h, 0)), r0, r0 * 0.15, bark, rand, 6, 7));
    roots(r0, 3);
    const tiers = 7;
    for (let k = 0; k < tiers; k++) {
      const y = h * (0.22 + (k / tiers) * 0.72),
        reach = h * 0.3 * (1 - k / tiers) + h * 0.05,
        spokes = 7;
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2 + k * 0.7 + rand() * 0.3,
          dx = Math.cos(a),
          dz = Math.sin(a);
        // a drooping bough of needle sprays
        const sprays = Math.max(4, Math.round(9 * density));
        for (let s = 0; s < sprays; s++) {
          const f = (s + 0.5) / sprays,
            at = V(dx * reach * f, y - reach * 0.35 * f * f, dz * reach * f),
            centre = V(0, y + reach * 0.3, 0),
            c = leaf.clone().multiplyScalar(0.45 + 0.35 * rand() + 0.3 * (k / tiers) + 0.15 * f);
          for (let q = 0; q < 2; q++) fol.card(at.clone().add(V((rand() - 0.5) * 0.25, (rand() - 0.5) * 0.12, (rand() - 0.5) * 0.25)), Math.PI / 2 + (rand() - 0.5) * 0.9, -a + Math.PI / 2 + (q - 0.5) * 1.2, rand() * 0.6, reach * 0.3 * leafScale, reach * 0.42 * leafScale, centre, c, 0.5);
        }
      }
      tips.push(V(0, y, 0));
    }
    fol.cluster(V(0, h * 0.98, 0), h * 0.05, h * 0.06, 20, h * 0.05, leaf, rand, 1.6);
  } else {
    // palm: a leaning, ringed trunk and a crown of arching fronds
    const h = height * 1.3,
      lean = V((rand() - 0.5) * h * 0.25, h, (rand() - 0.5) * h * 0.25),
      curve = new THREE.CatmullRomCurve3([V(0, 0, 0), V(lean.x * 0.15, h * 0.5, lean.z * 0.15), lean]);
    for (let i = 0; i < 9; i++) {
      const a = curve.getPointAt(i / 9),
        b = curve.getPointAt((i + 1) / 9);
      limbs.push(limb(new THREE.LineCurve3(a, b), h * 0.045 * (1 - i * 0.04), h * 0.036 * (1 - i * 0.04), bark.clone().multiplyScalar(i % 2 ? 0.9 : 1.08), rand, 2, 8));
    }
    tips.push(lean.clone());
    const fronds = 11;
    for (let i = 0; i < fronds; i++) {
      const a = (i / fronds) * Math.PI * 2 + rand() * 0.3,
        len = h * (0.42 + 0.12 * rand()),
        dx = Math.cos(a),
        dz = Math.sin(a),
        rise = 0.35 + rand() * 0.25;
      for (let s = 0; s < 22; s++) {
        const f = (s + 1) / 22,
          at = lean.clone().add(V(dx * len * f, len * (rise * f - 0.75 * f * f), dz * len * f)),
          c = leaf.clone().multiplyScalar(0.55 + 0.4 * rand() + 0.15 * (1 - f));
        for (const side of [-1, 1]) fol.card(at, 0.6 * side, -a, side * (1.2 - 0.5 * f), len * 0.05, len * 0.28 * (1 - 0.6 * f), lean, c, 0.6);
      }
    }
  }
  const barkGeo = joinLimbs(limbs);
  const leaves = fol.finish();
  leaves.computeBoundingBox();
  return { bark: barkGeo, leaves, tips, height: leaves.boundingBox!.max.y };
}

/** Bark and leaves, ready to stand in a scene (shadows on; vertex-coloured materials shared per call site). */
export function treeMeshes(parts: TreeParts, bark: THREE.Material, leaves: THREE.Material): [THREE.Mesh, THREE.Mesh] {
  const b = new THREE.Mesh(parts.bark, bark),
    l = new THREE.Mesh(parts.leaves, leaves);
  for (const m of [b, l]) m.castShadow = m.receiveShadow = true;
  return [b, l];
}

/** The two materials every tree here is drawn with. */
export function floraMaterials(): { bark: THREE.MeshStandardMaterial; leaves: THREE.MeshStandardMaterial } {
  return {
    bark: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    leaves: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0 }),
  };
}

/**
 * Dithered see-through near the line from the camera to `focus` (a uniform holding the hero's chest):
 * (`over`: a skin the material already has, kept underneath.)
 * what stands between them dissolves into a screen-door pattern, so merged scenery never hides the hero.
 */
export function seeThrough(material: THREE.Material, focus: { value: THREE.Vector3 }, key: string, over?: THREE.Material['onBeforeCompile']): void {
  material.onBeforeCompile = (sh, renderer) => {
    over?.(sh, renderer);
    sh.uniforms.uFocus = focus;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldAt;')
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        { vec4 wa = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            wa = instanceMatrix * wa;
          #endif
          vWorldAt = (modelMatrix * wa).xyz; }`
      );
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldAt; uniform vec3 uFocus;')
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        { vec3 ab = uFocus - cameraPosition; float t = clamp(dot(vWorldAt - cameraPosition, ab) / dot(ab, ab), 0.0, 1.0);
          float d = length(vWorldAt - (cameraPosition + ab * t));
          float hide = (1.0 - smoothstep(1.0, 2.0, d)) * step(t, 0.9);
          // (seen from above, what one stands on is in nobody's way)
          float feet = uFocus.y - 0.45; if (cameraPosition.y > feet && vWorldAt.y < feet) hide = 0.0;
          vec2 cell = mod(floor(gl_FragCoord.xy), 4.0);
          float bayer = mod(cell.x * 2.0 + cell.y * 3.0 + cell.x * cell.y, 4.0) / 4.0;
          if (hide * 0.95 > bayer + 0.05) discard; }`
      );
  };
  material.customProgramCacheKey = () => 'see-through-' + key;
}
