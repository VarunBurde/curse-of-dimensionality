import * as THREE from 'three';
import { randomStream } from '../core/roads/Crossing';
import { AHEAD, type Course } from '../core/story/Course';
import { stoneSkin } from '../render/ArenaWorld';
import { desertPalace, monastery, mudHut, nagaraTemple, shrine } from '../render/Buildings';
import { floraMaterials, growTree, type TreeKind } from '../render/Flora';
import type { Batch } from './Archipelago';

/** What stands round each climb: its trees, its rock, and the building on its islands. */
interface Look {
  tree: TreeKind;
  rock: number;
  /** How tall the pillars of rock are against their width: needles or mesas. */
  slim: number;
  land: () => THREE.Group;
}
const LOOKS: Look[] = [
  { tree: 'broad', rock: 0xa08a78, slim: 1, land: nagaraTemple },
  { tree: 'palm', rock: 0x7f9490, slim: 0.8, land: () => shrine('jain', 0xd8c8a0) },
  { tree: 'pine', rock: 0xb8ada0, slim: 0.62, land: () => shrine('taoist', 0xb84a3a) },
  { tree: 'palm', rock: 0xc09468, slim: 1.35, land: desertPalace },
  { tree: 'broad', rock: 0x8a82a8, slim: 0.8, land: nagaraTemple },
  { tree: 'pine', rock: 0x94a6b4, slim: 0.9, land: monastery },
  { tree: 'mango', rock: 0x7c8a68, slim: 1.2, land: () => mudHut(6) },
  { tree: 'pine', rock: 0xa9b4bc, slim: 0.75, land: () => shrine('sufi', 0x4aa0a8) },
  { tree: 'broad', rock: 0xa2715a, slim: 1.35, land: desertPalace },
  { tree: 'pine', rock: 0x78708a, slim: 0.62, land: monastery },
  { tree: 'mango', rock: 0xa08a9c, slim: 0.9, land: () => shrine('jain', 0xe8c0d0) },
  { tree: 'palm', rock: 0x6f86a0, slim: 1, land: nagaraTemple },
];

/** A crag, unit radius and height, its top at y = 0: split columns of rock, broken into ledges. */
function stack(): THREE.BufferGeometry {
  const around = 40,
    g = new THREE.CylinderGeometry(1, 0.9, 1, around, 22).translate(0, -0.5, 0),
    p = g.attributes.position,
    rand = randomStream(88),
    column = Array.from({ length: 11 }, () => ({ out: 0.8 + 0.3 * rand(), steps: [rand(), rand(), rand()].sort() }));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      r = Math.hypot(x, z);
    if (r < 0.01) continue;
    const u = (Math.atan2(x, z) / (Math.PI * 2) + 1) % 1,
      c = column[Math.floor(u * 11 + 0.35 * Math.sin(y * 7)) % 11 | 0] ?? column[0],
      depth = -y,
      ledge = c.steps.filter((s) => depth > s * 0.8).length * 0.07,
      crack = 0.09 * Math.pow(Math.abs(Math.cos(u * 11 * Math.PI)), 8),
      k = (c.out + ledge - crack + 0.03 * Math.sin(u * 61 + y * 47)) * (y > -0.001 ? 0.94 : 1) + 0.3 * Math.max(0, depth - 0.8);
    p.setXYZ(i, x * k, y, z * k);
  }
  return g;
}

/**
 * The depth in 2.5D: play stays on its line, so everything behind it and in front of it is free to be scenery.
 * Rock islands with trees and temples at three distances, cloth and pillars on the far edge of the stairs.
 */
export class ClimbScenery {
  private group = new THREE.Group();
  private owned: { dispose(): void }[] = [];
  private wind = { value: 0 };

  constructor(
    private scene: THREE.Scene,
    course: Course,
    dim: number,
    low: number,
    leafHex: number,
    stone: Batch
  ) {
    const look = LOOKS[dim],
      rand = randomStream(7001 + dim * 131);
    const isles: { x: number; y: number; z: number; r: number }[] = [];
    const heightAt = (x: number, z: number): number => {
      let y = 0,
        near = Infinity;
      for (const n of course.route) {
        const d = Math.hypot(n.x - x, n.z - z);
        if (d < near) (near = d), (y = n.y);
      }
      return y;
    };
    const clear = (x: number, z: number, r: number, from: number): boolean =>
      course.pieces.every((p) => Math.hypot(Math.max(0, Math.abs(p.x - x) - p.a), Math.max(0, Math.abs(p.z - z) - p.c)) > from + r) &&
      isles.every((q) => Math.hypot(q.x - x, q.z - z) > (q.r + r) * 1.1);
    // Rows: close behind the stairs, the middle ground, the far islands, and low rock in front of the lens.
    const rows = [
      { every: 11, out: -13, spread: 8, r: 2.2, lift: -3.5, from: 5 },
      { every: 17, out: -28, spread: 14, r: 5, lift: -4, from: 8 },
      { every: 30, out: -62, spread: 30, r: 11, lift: -2, from: 16 },
      { every: 19, out: 6.4, spread: 1.4, r: 1.3, lift: -4.4, from: 3 },
    ];
    course.legs.forEach((l) => {
      const [fx, fz] = AHEAD[l.dir],
        end = Number.isFinite(l.len) ? l.len : Math.abs(course.exit.x - l.x) + Math.abs(course.exit.z - l.z);
      for (const row of rows)
        for (let f = rand() * row.every; f < end; f += row.every * (0.7 + 0.6 * rand())) {
          const side = row.out + Math.sign(row.out) * rand() * row.spread,
            x = l.x + fx * f - fz * side,
            z = l.z + fz * f + fx * side,
            r = row.r * look.slim * (0.75 + 0.6 * rand());
          if (!clear(x, z, r, row.from)) continue;
          const y = heightAt(l.x + fx * f, l.z + fz * f) + row.lift + (row.out > 0 ? 0 : (rand() - 0.4) * (4 + row.r));
          isles.push({ x, y, z, r });
        }
    });

    // ── rock ──
    const rock = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }),
      geo = stack(),
      o = new THREE.Object3D(),
      c = new THREE.Color();
    stoneSkin(rock);
    const rocks = new THREE.InstancedMesh(geo, rock, isles.length);
    isles.forEach((s, i) => {
      o.position.set(s.x, s.y, s.z);
      o.scale.set(s.r, s.y - low + 3, s.r * (0.85 + 0.3 * rand()));
      o.rotation.set(0, rand() * 6.3, 0);
      o.updateMatrix();
      rocks.setMatrixAt(i, o.matrix);
      rocks.setColorAt(i, c.setHex(look.rock).multiplyScalar(0.8 + 0.35 * rand()));
    });
    rocks.receiveShadow = rocks.castShadow = true;
    // Turf on the crown, a little over the edge.
    const turf = new THREE.CylinderGeometry(0.93, 0.99, 0.35, 26, 1).translate(0, 0.05, 0),
      grass = new THREE.MeshStandardMaterial({ roughness: 1 }),
      caps = new THREE.InstancedMesh(turf, grass, isles.length),
      blade = new THREE.Color(leafHex).lerp(new THREE.Color(0x56702f), 0.6).multiplyScalar(0.6);
    isles.forEach((s, i) => {
      o.position.set(s.x, s.y, s.z);
      o.scale.set(s.r * 0.98, 1, s.r * 0.98);
      o.rotation.set(0, 0, 0);
      o.updateMatrix();
      caps.setMatrixAt(i, o.matrix);
      caps.setColorAt(i, c.copy(blade).multiplyScalar(0.8 + 0.4 * rand()));
    });
    stoneSkin(grass);
    caps.receiveShadow = true;
    this.group.add(caps);
    this.owned.push(turf, grass, caps);
    this.group.add(rocks);
    this.owned.push(geo, rock, rocks);

    // ── a building on some of the wide ones ──
    const homes = isles.filter((s) => s.r > 3.6 * look.slim).filter((_, i) => i % 3 === 0).slice(0, 7);
    if (homes.length) {
      const house = look.land(),
        box = new THREE.Box3().setFromObject(house),
        wide = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
      homes.forEach((s, i) => {
        const g = i ? house.clone() : house,
          k = (s.r * 1.5) / wide;
        g.scale.setScalar(k);
        g.position.set(s.x, s.y - box.min.y * k, s.z);
        g.rotation.y = rand() * 6.3;
        this.group.add(g);
      });
      house.traverse((m) => {
        if (!(m instanceof THREE.Mesh)) return;
        this.owned.push(m.geometry, ...(Array.isArray(m.material) ? m.material : [m.material]));
      });
    }

    // ── trees: on the islands, and in planters on the far edge of the stairs ──
    const mats = floraMaterials(),
      leaf = new THREE.Color(leafHex).lerp(new THREE.Color(0x6a8a3c), 0.3).getHex(),
      kinds = [0, 1, 2].map((i) => growTree(look.tree, 40 + dim * 3 + i, 4.5, leaf, 0x4a3426, 0.55, 1.35)),
      stands: THREE.Matrix4[][] = [[], [], []];
    const plant = (x: number, y: number, z: number, k: number) => {
      o.position.set(x, y - 0.1, z);
      o.scale.setScalar(k);
      o.rotation.set(0, rand() * 6.3, 0);
      o.updateMatrix();
      stands[Math.floor(rand() * 3)].push(o.matrix.clone());
    };
    isles.forEach((s) => {
      if (homes.includes(s)) {
        for (let i = 0; i < 3; i++) {
          const a = rand() * 6.3;
          plant(s.x + Math.cos(a) * s.r * 0.84, s.y, s.z + Math.sin(a) * s.r * 0.84, 0.4 + s.r * 0.05);
        }
        return;
      }
      const n = 1 + Math.floor(Math.min(4, s.r * 0.55));
      for (let i = 0; i < n; i++) {
        const a = rand() * 6.3,
          d = n > 1 ? s.r * 0.6 * Math.sqrt(rand()) : 0;
        plant(s.x + Math.cos(a) * d, s.y, s.z + Math.sin(a) * d, (0.45 + 0.35 * rand()) * (0.8 + s.r * 0.07));
      }
    });

    // ── the far edge of the stairs ──
    const cloths: THREE.Matrix4[] = [];
    let turn = dim;
    for (const n of course.route) {
      if (n.act !== 'go') continue;
      const [fx, fz] = AHEAD[n.dir],
        x = n.x + fz * 1.95,
        z = n.z - fx * 1.95;
      const floor = course.pieces.find((p) => p.look === 'floor' && Math.abs(p.y + p.b - n.y) < 0.05 && Math.abs(p.x - x) < p.a - 0.1 && Math.abs(p.z - z) < p.c - 0.1);
      if (!floor || course.mirrors.some((m) => x > m.x0 - 2 && x < m.x1 + 2 && z > m.z0 - 2 && z < m.z1 + 2)) continue;
      const what = turn++ % 4,
        y = n.y;
      if (what === 0) {
        // A pole of cloth, blown along the way.
        stone.add('drum', 0x6b4a30, x, y + 2.4, z, 0.055, 4.8, 0.055);
        stone.add('crown', 0xd8a848, x, y + 4.9, z, 0.13, 0.26, 0.13);
        o.position.set(x, y + 3.2, z);
        o.rotation.set(0, Math.atan2(-fz, fx), 0);
        o.scale.set(1, 1, 1);
        o.updateMatrix();
        cloths.push(o.matrix.clone());
      } else if (what === 1) {
        // Two pillars and a lintel: a gate to nowhere.
        for (const s of [-1.1, 1.1]) {
          stone.add('block', 0x8f8377, x + fx * s, y + 0.2, z + fz * s, 0.62, 0.4, 0.62);
          stone.add('drum', 0xa99a86, x + fx * s, y + 1.7, z + fz * s, 0.2, 2.7, 0.2);
          stone.add('block', 0xb9aa93, x + fx * s, y + 3.1, z + fz * s, 0.6, 0.22, 0.6);
        }
        stone.add('block', 0xb9aa93, x, y + 3.4, z, Math.abs(fx) * 3 + 0.5, 0.4, Math.abs(fz) * 3 + 0.5);
        stone.add('block', 0x8f8377, x, y + 3.68, z, Math.abs(fx) * 3.3 + 0.36, 0.16, Math.abs(fz) * 3.3 + 0.36);
        stone.add('ember', 0xffb34d, x, y + 2.75, z, 0.09, 0.2, 0.09);
        stone.add('drum', 0x5a4030, x, y + 3.05, z, 0.015, 0.4, 0.015);
      } else if (what === 2) {
        stone.add('drum', 0x8f7a66, x, y + 0.24, z, 0.5, 0.48, 0.5);
        stone.add('drum', 0x3a2c22, x, y + 0.49, z, 0.42, 0.02, 0.42);
        plant(x, y + 0.5, z, 0.42);
      } else {
        // A broken pillar, a fallen drum.
        stone.add('block', 0x8f8377, x, y + 0.15, z, 0.7, 0.3, 0.7);
        stone.add('drum', 0xa99a86, x, y + 0.9, z, 0.24, 1.3, 0.24, 0, 0.05);
        stone.add('drum', 0x9a8c7a, x + fx * 0.9, y + 0.23, z + fz * 0.9, 0.23, 0.7, 0.23, 0.4, Math.PI / 2);
      }
    }
    kinds.forEach((parts, i) => {
      for (const [g, m] of [[parts.bark, mats.bark], [parts.leaves, mats.leaves]] as const) {
        const mesh = new THREE.InstancedMesh(g, m, stands[i].length);
        stands[i].forEach((at, j) => mesh.setMatrixAt(j, at));
        mesh.receiveShadow = true;
        mesh.castShadow = true;
        this.group.add(mesh);
        this.owned.push(g, mesh);
      }
    });
    this.owned.push(mats.bark, mats.leaves);

    // ── cloth in the wind ──
    const cloth = new THREE.PlaneGeometry(1.5, 2.6, 10, 6).translate(0.78, 0, 0),
      dye = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.85, color: new THREE.Color(leafHex).lerp(new THREE.Color(0xc8452c), 0.45) });
    const tone: number[] = [];
    for (let i = 0; i < cloth.attributes.position.count; i++) {
      const y = cloth.attributes.position.getY(i),
        edge = Math.abs(y) > 0.8 ? 1 : 0;
      tone.push(...(edge ? [1.7, 1.25, 0.6] : [0.85, 0.8, 0.8]));
    }
    cloth.setAttribute('color', new THREE.Float32BufferAttribute(tone, 3));
    dye.vertexColors = true;
    dye.onBeforeCompile = (s) => {
      s.uniforms.uWind = this.wind;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uWind;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float go=uWind*3.1+float(gl_InstanceID)*1.7, far=position.x/1.5;
          transformed.z+=(sin(position.x*3.4-go)*.2+sin(position.x*1.7+position.y*1.3-go*.7)*.16)*far;
          transformed.y-=.1*far*far+.05*sin(go*.6)*far;`
        );
    };
    const flags = new THREE.InstancedMesh(cloth, dye, cloths.length);
    cloths.forEach((m, i) => flags.setMatrixAt(i, m));
    flags.castShadow = true;
    this.group.add(flags);
    this.owned.push(cloth, dye, flags);
    scene.add(this.group);
  }

  update(t: number): void {
    this.wind.value = t;
  }

  dispose(): void {
    for (const o of this.owned) o.dispose();
    this.scene.remove(this.group);
  }
}
