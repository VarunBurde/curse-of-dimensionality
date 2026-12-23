import * as THREE from 'three';
import { seeThrough } from '../render/Flora';
import { ShadowDouble } from './ShadowDouble';
import { Crossing, randomStream } from '../core/roads/Crossing';
import { ROADS, TONES } from '../core/roads/Atlas';
import { POISE, SHRINES, Temple, RADIUS, perilous } from '../core/roads/Temple';
import { POSTURE, type Blade, type Poise } from '../core/roads/Blade';
import { BOONS } from '../core/roads/Style';
import { Duel, RACKS, SWAP_TIME, WEAPONS, rackAt } from '../core/roads/Duel';
import { HumanCharacter, loadHumanAssets } from '../entities/HumanCharacter';
import { ARROW, BEAD, BEAM, FOE_POISE, Expedition, LANTERN, RING, RING_R, SEAL_R, SHARD, STAKE, VISITOR_R } from '../core/expedition/Expedition';
import { ArenaPost } from '../render/ArenaPost';
import { buildFoe, type FoeRig } from '../entities/FoeModels';
import { buildWarrior } from '../entities/Warrior';
import type { HumanAssets } from '../entities/HumanCharacter';
import { ArenaWorld, stoneSkin } from '../render/ArenaWorld';

const TAU = Math.PI * 2;
const GOLD = 0xf6bc57,
  INK = 0x18283b,
  SKY = 0x5ceaff,
  FIRE = 0xff484c;
const PLAYERS = [GOLD, SKY, 0xff74bf];
const SPELL_FLASH = 9;
const SPELL_COLOURS = [0xff8a3c, 0x7dff9a, 0xf6bc57, 0x6ff0ff];
interface Spark {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  max: number;
  c: number;
  size: number;
}
interface Wave {
  x: number;
  z: number;
  r: number;
  life: number;
  max: number;
  c: number;
}
interface Body {
  key: string;
  x: number;
  z: number;
  yaw: number;
  k: number;
}
/** Armour colours: guard, archer, king, lancer, then the three champions. */
const ARMOUR = [0x6e1f22, 0x4a2a66, 0x2a1a2e, 0x1f4a52, 0x8a2440, 0x2d6a8a, 0x6a3a9a];
const colours = [0x93b2a9, 0x9bb8ae, 0x96b2a6, 0x8da8a4];
const shapes = () => ({
  block: new THREE.BoxGeometry(),
  drum: new THREE.CylinderGeometry(1, 1, 1, 48),
  ball: new THREE.SphereGeometry(1, 28, 18),
  /** A ball too far off to be seen closely, or to throw its shadow anywhere near. */
  bead: new THREE.SphereGeometry(1, 16, 10),
  crown: new THREE.CylinderGeometry(0.42, 1, 1, 8),
  leaf: new THREE.DodecahedronGeometry(1),
  spray: new THREE.PlaneGeometry(1, 1.5, 1, 1).rotateZ(0.78),
  jewel: new THREE.OctahedronGeometry(1),
  ring: new THREE.RingGeometry(0.962, 1, 72).rotateX(-Math.PI / 2),
  dash: new THREE.BoxGeometry(),
  disc: new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2),
  ember: new THREE.OctahedronGeometry(1),
  blade: new THREE.RingGeometry(0.87, 1, 48, 1, 0, Math.PI * 1.57).rotateX(-Math.PI / 2),
  glass: new THREE.BoxGeometry(),
  thorn: new THREE.ConeGeometry(1, 1, 6),
  axe: new THREE.ExtrudeGeometry(axeHead(), { depth: 0.09, bevelSize: 0.025, bevelThickness: 0.03, bevelSegments: 1 }).translate(0, 0, -0.045),
});
/** Paraśurāma's axe, hung by its haft: one broad edge below, flared like a crescent. */
function axeHead(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.12, 0.55);
  s.lineTo(0.12, 0.55);
  s.quadraticCurveTo(0.2, 0.1, 0.72, 0);
  s.quadraticCurveTo(0, -0.95, -0.72, 0);
  s.quadraticCurveTo(-0.2, 0.1, -0.12, 0.55);
  return s;
}
type Shape = keyof ReturnType<typeof shapes>;

/** Reuse per-shape instance buffers across frames. The stonework goes in a
 * separate, static batch so a moving lamp never reuploads the whole coast. */
export class Batch {
  private meshes = new Map<Shape, THREE.InstancedMesh>();
  private lit = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  private edged = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  private canopy = new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide });
  private bright = new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide });
  private sheer = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false });
  private shade = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.38, depthWrite: false });
  private parts = shapes();
  private tmp = new THREE.Object3D();
  private colour = new THREE.Color();
  constructor(private scene: THREE.Scene) {
    stoneSkin(this.lit);
    stoneSkin(this.edged, undefined, true);
  }

  /** Whatever this draws between the camera and here dissolves, so that a tent never hides a fight. */
  seeThrough(focus: { value: THREE.Vector3 }): void {
    for (const [m, key] of [[this.lit, 'batch'], [this.edged, 'batch-edged']] as const) seeThrough(m, focus, key, m.onBeforeCompile);
  }
  begin(): void {
    for (const mesh of this.meshes.values()) mesh.count = 0;
  }

  add(key: Shape, c: number, x: number, y: number, z: number, w: number, h = w, d = w, ry = 0, rz = 0, rx = 0): void {
    let mesh = this.meshes.get(key);
    if (!mesh) {
      const material =
        key === 'spray' ? this.canopy : key === 'glass' ? this.sheer : key === 'disc' ? this.shade : ['ring', 'dash', 'ember', 'blade'].includes(key) ? this.bright : key === 'block' ? this.edged : this.lit;
      mesh = new THREE.InstancedMesh(this.parts[key], material, key === 'spray' ? 65536 : key === 'block' ? 4096 : 2048);
      mesh.frustumCulled = false;
      mesh.receiveShadow = mesh.castShadow = material === this.lit || material === this.edged || material === this.canopy;
      if (key === 'bead') mesh.castShadow = false;
      mesh.count = 0;
      this.scene.add(mesh);
      this.meshes.set(key, mesh);
    }
    const m = this.tmp;
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.rotation.set(rx, ry, rz, 'YXZ');
    m.updateMatrix();
    mesh.setMatrixAt(mesh.count, m.matrix);
    mesh.setColorAt(mesh.count++, this.colour.setHex(c));
  }

  /** Which way the camera looks, for what is always turned to it. */
  eye = 0;
  /** A four-pointed star of light, turned to the eye: the mark over whoever or whatever is wanted. */
  star(c: number, x: number, y: number, z: number, k: number): void {
    this.add('ember', c, x, y, z, k * 0.12, k, k * 0.12, this.eye);
    this.add('ember', c, x, y, z, k * 0.62, k * 0.12, k * 0.12, this.eye);
    this.add('ember', 0xffffff, x, y, z, k * 0.17, k * 0.17, k * 0.17, this.eye);
  }
  commit(): void {
    for (const mesh of this.meshes.values()) {
      if (!mesh.count) continue;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, 16 * mesh.count);
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) {
        mesh.instanceColor.clearUpdateRanges();
        mesh.instanceColor.addUpdateRange(0, 3 * mesh.count);
        mesh.instanceColor.needsUpdate = true;
      }
    }
  }
  dispose(): void {
    for (const m of this.meshes.values()) m.dispose();
    for (const g of Object.values(this.parts)) g.dispose();
    this.lit.dispose();
    this.edged.dispose();
    this.canopy.dispose();
    this.bright.dispose();
    this.shade.dispose();
    this.sheer.dispose();
  }
}

export class Archipelago {
  readonly scene = new THREE.Scene();
  /** The 2.5D camera: true perspective from a fixed tilt, so the arena has depth while play stays on the floor. */
  readonly deepCam = new THREE.PerspectiveCamera(42, 1, 0.3, 420);
  /** 0–1: a cinematic swoop. At 1 the camera sits low and swung round; it settles into play as this falls. */
  cine = 0;
  /** How far the camera has risen after a leap. */
  private soar = 0;
  get camera(): THREE.Camera {
    return this.deepCam;
  }
  private stone = new Batch(this.scene);
  private fx = new Batch(this.scene);
  private world?: ArenaWorld;
  private assets?: HumanAssets;
  /** Where each warrior stood last frame, so a felled one can fall there. */
  private shown: Body[] = [];
  private fallen: (Body & { down: number })[] = [];
  private heroes: (HumanCharacter | undefined)[] = [];
  private shadows: (ShadowDouble | undefined)[] = [];
  private alive = true;
  private t = 0;
  private last = -1;
  private hop = 0;
  private x = 0;
  private z = 0;
  private yaw = 0;
  private cx = 0;
  private cz = 0;
  private zoom = 0;
  private current: Crossing | null;
  private key = new THREE.DirectionalLight(0xffe6bb, 2.75);
  /** A shove of the lens along a blow; springs back on its own. */
  private kick = new THREE.Vector2();
  /** Camera shake strength, decays on its own. */
  shake = 0;
  private post?: ArenaPost;
  /** Pooled creature models by kind; `used` counts how many each kind has shown this frame. */
  private rigs = new Map<string, FoeRig[]>();
  private used = new Map<string, number>();
  private pose = { charge: 0, hit: 0, t: 0, speed: 0, seed: 0 };
  /** `w0`–`w6` are armoured warriors; until the human rig has loaded, simpler shapes stand in. */
  private rig(want: string): FoeRig {
    const n = Number(want[1]),
      key = want[0] !== 'w' || this.assets ? want : ['k0', 'k1', 'c2', 'k2', 'c0', 'c1', 'c2'][n];
    const list = this.rigs.get(key) ?? [];
    this.rigs.set(key, list);
    const i = this.used.get(key) ?? 0;
    this.used.set(key, i + 1);
    if (!list[i]) {
      list[i] = key[0] === 'w' ? buildWarrior(this.assets!, n > 3 ? 2 : n, ARMOUR[n]) : buildFoe(key);
      if (key[0] !== 'w') list[i].group.traverse((o) => (o.castShadow = o instanceof THREE.Mesh && !(o.material instanceof THREE.MeshBasicMaterial)));
      this.scene.add(list[i].group);
    }
    list[i].group.visible = true;
    return list[i];
  }
  private sparks: Spark[] = [];
  private waves: Wave[] = [];
  private seenSeq = -1;
  /** Impact strength for the lens (chromatic split, bloom swell). */
  punch = 0;
  warp = 0;
  /** A point for the camera to follow in a large arena, or null to frame the court. */
  follow: { x: number; z: number } | null = null;

  /** Open the court out into a wider terrace, for an expedition's later acts. */
  widen(radius: number): void {
    if (radius <= RADIUS) return;
    this.world?.dispose();
    this.court(radius);
  }

  constructor(
    private dim: number,
    readonly leg: number,
    map: Crossing | null
  ) {
    this.current = map;
    this.scene.add(this.key, this.key.target);
    this.key.castShadow = true;
    this.key.shadow.mapSize.setScalar(2048);
    Object.assign(this.key.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 0.5, far: 65 });
    this.key.shadow.camera.updateProjectionMatrix();
    this.key.shadow.bias = -0.0003;
    this.key.shadow.normalBias = 0.023;
    if (map) {
      this.world = new ArenaWorld(this.scene, this.key, dim, leg, Math.max(map.width, map.height) + 4, ROADS[dim].foliage, false);
      this.coast(map);
      this.last = map.state.at;
      this.cx = this.x = this.px(this.last);
      this.cz = this.z = this.pz(this.last);
    } else this.court(RADIUS);
    this.stone.commit();
    void loadHumanAssets()
      .then((assets) => {
        if (!this.alive) return;
        this.assets = assets;
        this.heroes[0] = new HumanCharacter(assets, map ? 1.68 : 2.12);
        if (!map) this.heroes[0].arm();
        this.scene.add(this.heroes[0].group);
      })
      .catch(() => {
        /* The guiding flame remains playable without the model. */
      });
  }

  private px(p: number): number {
    return 2 * (p % this.current!.width) - this.current!.width + 1;
  }
  private pz(p: number): number {
    return 2 * Math.floor(p / this.current!.width) - this.current!.height + 1;
  }

  private leafTone = new THREE.Color();
  private tree(x: number, z: number, k: number): void {
    const b = this.stone;
    b.add('leaf', 0x374b51, x, -0.62, z, 1.12 * k, 0.85 * k, 1.1 * k);
    b.add('crown', 0x602f26, x, 0.58 * k, z, 0.19 * k, 1.7 * k, 0.19 * k, 0, -0.15);
    for (let i = 0; i < 5; i++) {
      const a = (TAU * i) / 5;
      const c = i === 1 ? 0xffb65c : ROADS[this.dim].foliage;
      for (let j = 0; j < 90; j++) {
        const t = j * 2.39996 + i,
          u = 1 - (2 * j + 1) / 90,
          s = Math.sqrt(1 - u * u) * (0.55 + 0.45 * ((j * 7) % 5) / 4),
          f = (0.1 + 0.035 * ((j * 3) % 4)) * k;
        b.add('spray', this.leafTone.setHex(c).multiplyScalar(0.55 + 0.3 * (u + 1) * 0.5 + 0.09 * (j % 5)).getHex(),
          x + (Math.cos(a) * 0.55 + Math.cos(t) * s * 0.85) * k, (1.62 + 0.34 * Math.cos(a) + u * 0.62) * k, z + (Math.sin(a) * 0.53 + Math.sin(t) * s * 0.85) * k,
          f, f, f, t, j, j * 1.7);
      }
    }
  }

  private arch(x: number, z: number, k: number): void {
    const b = this.stone;
    for (const sign of [-1, 1]) {
      b.add('crown', 0xc87038, x + sign * 0.94 * k, 1.22 * k, z, 0.22 * k, 2.6 * k, 0.22 * k);
      for (const y of [0.16, 0.4, 2.24, 2.48])
        b.add('block', GOLD, x + sign * 0.94 * k, y * k, z, 0.41 * k, 0.14 * k, 0.42 * k);
    }
    b.add('block', 0xc84e2d, x, 2.58 * k, z, 2.9 * k, 0.25 * k, 0.52 * k);
    b.add('crown', INK, x, 2.86 * k, z, 1.93 * k, 0.48 * k, 0.7 * k);
    b.add('block', GOLD, x, 3.08 * k, z, 2.1 * k, 0.09 * k, 0.35 * k);
    b.add('crown', GOLD, x, 3.34 * k, z, 0.18 * k, 0.52 * k, 0.18 * k);
    b.add('ember', 0xffdd8b, x, 2.17 * k, z, 0.19 * k, 0.34 * k, 0.19 * k);
  }

  private coast(map: Crossing): void {
    const b = this.stone,
      rand = randomStream(781 + this.dim * 36 + this.leg);
    for (let p = 0; p < map.floor.length; p++) {
      const x = this.px(p),
        z = this.pz(p);
      if (!map.floor[p]) {
        if (!map.floor[p - map.width] && this.dim !== 8 && rand() < 0.12) this.tree(x, z, 0.32 + rand() * 0.23);
        else if (rand() < 0.28) {
          b.add('leaf', 0x477578, x, -0.69, z, 0.71, 0.18, 0.66);
          for (let i = 0; i < 5; i++) b.add('jewel', 0xff92b0, x, -0.46, z, 0.11, 0.28, 0.11, i * 1.257, 0.75);
        }
        continue;
      }
      if (map.seal[p] >= 0) continue;
      const thin = this.dim === 1 && Math.floor(p / map.width) % 2;
      if (thin) {
        b.add('dash', SKY, x, -0.18, z, 0.085, 0.04, 2.1);
        continue;
      }
      b.add('block', 0x304757, x, -0.74, z, 1.94, 1.13, 1.94);
      b.add('block', 0xcd8f46, x, -0.27, z, 1.99, 0.07, 1.99);
      b.add('block', colours[Math.floor(rand() * 4)], x, -0.11, z, 1.975, 0.22, 1.975);
      if (map.strands.has(p) || (this.dim === 9 && map.junctions.has(p))) {
        b.add('ring', this.dim === 1 ? SKY : INK, x, 0.03, z, 0.53, 1, 0.53);
        b.add('dash', INK, x, 0.023, z, 0.31, 0.025, 0.31, 0.785);
      } else {
        b.add('block', 0x658589, x, 0.004, z, 0.27, 0.015, 0.27, 0.785);
      }
      for (let j = 0; j < 4; j++) {
        if (map.floor[p + map.directions[j]] && !(j % 2 && x === (j === 1 ? map.width - 1 : 1 - map.width))) continue;
        const a = (j * TAU) / 4;
        b.add('block', 0x5e766d, x + 0.89 * Math.sin(a), 0.05, z - 0.89 * Math.cos(a), 1.79, 0.11, 0.12, a);
      }
    }
    this.arch(this.px(map.exit), this.pz(map.exit) - 0.45, 0.94);
    for (let i = 0; i < 62; i++) {
      const a = rand() * TAU,
        r = 1.22 + rand() * 0.32;
      const x = Math.sin(a) * (map.width + 1) * r,
        z = Math.cos(a) * (map.height + 1) * r;
      if (Math.abs(x) > map.width + 2 || Math.abs(z) > map.height + 4) this.tree(x, z, 0.6 + rand());
    }
  }

  private court(radius: number): void {
    this.world = new ArenaWorld(this.scene, this.key, this.dim, this.leg, radius, ROADS[this.dim].foliage);
  }

  private lamp(x: number, z: number, colour: number, k = 1): void {
    const b = this.fx,
      y = (1.28 + 0.14 * Math.sin(this.t * 3 + x)) * k;
    b.add('crown', 0x613b33, x, 0.25 * k, z, 0.4 * k, 0.5 * k, 0.4 * k);
    b.add('drum', GOLD, x, 0.57 * k, z, 0.34 * k, 0.18 * k, 0.34 * k);
    b.add('ember', colour, x, y, z, 0.33 * k, 0.69 * k, 0.33 * k, this.t);
    b.add('ring', colour, x, 0.08, z, 0.76 * k, 1, 0.76 * k);
    b.add('ring', colour, x, y, z, 0.66 * k, 1, 0.66 * k, this.t, 0.1, Math.PI / 2);
    b.add('disc', colour, x, 0.04, z, 1.08 * k, 1, 1.08 * k);
    for (let j = 0; j < 5; j++) {
      const a = this.t + j * 1.257;
      b.add('ember', colour, x + 0.53 * Math.cos(a), y + 0.3 * Math.sin(a * 2), z + 0.53 * Math.sin(a), 0.064);
    }
  }

  private double(slot: number, x: number, z: number): void {
    const hero = this.heroes[slot];
    if (!hero) return;
    let shadow = this.shadows[slot];
    if (!shadow) {
      shadow = this.shadows[slot] = new ShadowDouble(hero.group, [0x82a7ff, 0x53f8ff, 0xfa82d9][slot]);
      this.scene.add(shadow.group);
    }
    shadow.project(x, z);
  }

  private traveller(
    slot: number,
    x: number,
    z: number,
    face: number,
    speed: number,
    dt: number,
    cast: number,
    lift = 0,
    k = 1
  ): void {
    const b = this.fx,
      colour = PLAYERS[slot];
    b.add('disc', 0x060f19, x, 0.083, z, 0.56 * k, 1, 0.46 * k);
    b.add('ring', colour, x, 0.09, z, 0.71 * k, 1, 0.71 * k);
    const hero = this.heroes[slot];
    if (hero) {
      hero.group.visible = true;
      hero.group.position.set(x, lift + 0.08, z);
      hero.group.rotation.y = face;
      hero.group.scale.setScalar(k);
      hero.update(dt, speed, cast, lift > 0.1);
    } else {
      b.add('ember', colour, x, 0.96 + lift, z, 0.43, 0.88, 0.43, this.t);
      if (slot && !this.loading.has(slot)) {
        this.loading.add(slot);
        void loadHumanAssets()
          .then((assets) => {
            if (!this.alive) return;
            const other = new HumanCharacter(assets, this.current ? 1.68 : 2.12);
            if (!this.current) other.arm();
            other.setAccent('#' + colour.toString(16).padStart(6, '0'));
            this.heroes[slot] = other;
            this.scene.add(other.group);
          })
          .catch(() => {});
      }
    }
  }
  private loading = new Set<number>();

  private walk(dt: number, map: Crossing, slot: number, party: number[], overview: boolean): void {
    const b = this.fx,
      s = map.state;
    for (let p = 0; p < map.floor.length; p++) {
      if (map.seal[p] < 0) continue;
      const c = TONES[map.seal[p]],
        solid = map.solid(p);
      const x = this.px(p),
        z = this.pz(p);
      b.add('block', solid ? c : INK, x, solid ? -0.13 : -0.48, z, 1.96, 0.27, 1.96);
      for (let j = 0; j <= map.seal[p]; j++)
        b.add('dash', solid ? INK : c, x + 0.39 * (j - map.seal[p] / 2), solid ? 0.02 : -0.31, z, 0.17, 0.05, 1.08);
      if (!solid) b.add('ring', c, x, -0.3, z, 0.81, 1, 0.81);
    }
    if (map.leg === 1) this.lamp(this.px(map.start), this.pz(map.start), SKY);
    const targets = map.targets;
    for (let i = 0; i < map.lights.length; i++) {
      const p = map.lights[i],
        x = this.px(p),
        z = this.pz(p);
      if (s.lit & (1 << i)) b.add('ring', 0x56be91, x, 0.036, z, 0.46, 1, 0.46);
      else if (i !== s.cargo) {
        const active = targets.includes(p);
        this.lamp(x, z, active ? (this.dim === 6 && i % 2 ? SKY : GOLD) : 0x738499, active ? 1.25 : 0.64);
      }
    }
    const anchor = map.anchor;
    if (anchor >= 0) {
      const ax = this.px(anchor),
        az = this.pz(anchor);
      b.add('ring', 0xc784ff, ax, 0.06, az, 0.85, 1, 0.85);
      for (let i = 0; i < 4; i++)
        b.add('dash', 0xab53ff, ax, 0.074, az, 1.24, 0.03, 0.15, this.t * 0.24 + (i * Math.PI) / 4);
    }
    const exit = this.px(map.exit),
      ez = this.pz(map.exit);
    b.add('ring', s.lit === map.full ? 0xffffff : 0x697374, exit, 0.04, ez, 0.76, 1, 0.76);
    if (s.lit === map.full) b.add('ember', 0xfff8e9, exit, 1, ez, 0.55, 1.14, 0.55, this.t);
    const x = this.px(s.at),
      z = this.pz(s.at);
    if (s.at !== this.last) {
      this.hop = Math.hypot(this.x - x, this.z - z) > 2.6 ? 1 : 0;
      this.yaw = Math.atan2(x - this.x, z - this.z);
      this.last = s.at;
    }
    const speed = Math.hypot(x - this.x, z - this.z);
    this.hop = Math.max(0, this.hop - dt * 4.5);
    this.x = THREE.MathUtils.damp(this.x, x, 22, dt);
    this.z = THREE.MathUtils.damp(this.z, z, 22, dt);
    if (!map.floor[s.at]) b.add('block', GOLD, x, -0.11, z, 1.7, 0.22, 1.7);
    const k = this.dim === 10 && !s.mode ? 0.58 : 1;
    this.traveller(
      slot,
      this.x,
      this.z,
      this.yaw,
      Math.min(6, speed * 12),
      dt,
      s.mode === 1 ? 0.45 : 0,
      Math.sin(Math.PI * this.hop) * 0.63,
      k
    );
    if (s.cargo >= 0) b.add('ember', GOLD, this.x, 2.28, this.z, 0.29, 0.48, 0.29, this.t);
    if (s.other >= 0) {
      const a = this.px(s.other),
        c = this.pz(s.other);
      b.add('ring', SKY, a, 0.08, c, 0.73, 1, 0.73);
      if (s.other !== s.at) this.double(slot, a + this.x, c + this.z);
      else b.add('ember', SKY, a, 1.96, c, 0.15, 0.27, 0.15);
      if (this.dim !== 6) {
        b.add('dash', SKY, a, 0.03, 0, 0.04, 0.02, map.height * 2);
        b.add('dash', SKY, 0, 0.03, c, map.width * 2, 0.02, 0.04);
      }
    }
    if (this.dim === 7 || this.dim === 11) {
      b.add('ring', 0xf39afa, -x, 0.18, z, 0.64, 1, 0.64);
      if (this.dim === 7) b.add('ring', SKY, x, 0.18, -z, 0.64, 1, 0.64);
    }
    for (let i = 0; i < party.length; i++)
      if (i !== slot && party[i] >= 0) this.traveller(i, this.px(party[i]), this.pz(party[i]), 0, 0, dt, 0);
    this.cx = THREE.MathUtils.damp(this.cx, overview ? 0 : this.x, 8, dt);
    this.cz = THREE.MathUtils.damp(this.cz, overview ? 0 : this.z, 8, dt);
  }

  private fight(dt: number, arena: Temple, slot: number): void {
    const b = this.fx;
    this.react(arena, slot);
    this.shown.length = 0;
    if (arena.leg === 1) this.lamp(0, 0, GOLD, 1.5);
    arena.fighters.forEach((p, i) => {
      if (!p) return;
      if (!p.health) {
        b.add('ring', PLAYERS[i], p.x, 0.06, p.z, 0.76, 1, 0.76);
        return;
      }
      const x = p.x,
        z = p.z;
      const hero = this.heroes[i];
      const speed = hero ? Math.min(6, Math.hypot(x - hero.group.position.x, z - hero.group.position.z) / dt) : 0;
      this.traveller(i, x, z, p.face, speed, dt, p.cooldown > 9.5 ? 1 : 0, p.y || (p.sprint ? 0.3 : 0));
      hero?.duel(p.swing, !!p.guard, p.combo === 0, true);
      if (p.focus) {
        // A riposte is waiting: the next strike lands double.
        b.add('ring', 0xffffff, x, 0.13, z, 0.8 + p.focus * 0.5, 1, 0.8 + p.focus * 0.5);
        for (let j = 0; j < 3; j++) b.add('jewel', SKY, x + Math.sin(this.t * 6 + j * 2.1), 1.2, z + Math.cos(this.t * 6 + j * 2.1), 0.09, 0.22, 0.09);
      }
      if (p.flash || p.ward) {
        b.add('ring', p.ward ? GOLD : SKY, x, 0.4, z, 1.04, 1, 1.04, this.t, 0.34);
        b.add('ring', SKY, x, 1.12, z, 1.09, 1, 1.09, -this.t, -0.37);
      }
      this.stance(p, x, z, p.face);
      if (p.decoy) this.lamp(p.lureX, p.lureZ, SKY);
      // An independent silhouette across the plane of the temple.
      b.add('disc', 0x170c32, -x, 0.09, -z, 0.74, 1, 0.74);
      b.add('ring', 0x96baff, -x, 0.12, -z, 0.77, 1, 0.77);
      if (Math.hypot(x, z) > 0.3) this.double(i, 0, 0);
      if (p.swing > 0.1) {
        // The reflection strikes too: only its mark is drawn here.
        const r = p.combo === 0 ? 3.3 : 2.65;
        b.add('ring', 0x8ddaff, -x, 0.14, -z, r, 1, r);
      }
      if (p.cooldown > 9) {
        const r = 10 * (10 - p.cooldown);
        b.add('ring', ROADS[p.spell].foliage, x, 0.25, z, r, 1, r);
        b.add('ring', GOLD, -x, 0.2, -z, r * 0.7, 1, r * 0.7);
      }
    });
    if (arena.draft)
      SHRINES.forEach((s, i) => {
        const c = BOONS[arena.offers[i]]?.colour ?? GOLD,
          up = 1.5 + 0.12 * Math.sin(this.t * 2 + i);
        b.add('disc', 0x170c32, s.x, 0.09, s.z, 1.2, 1, 1.2);
        b.add('ring', c, s.x, 0.12, s.z, 1.4, 1, 1.4, this.t * 0.6);
        b.add('jewel', c, s.x, up, s.z, 0.34, 0.6, 0.34, this.t * 1.4);
        b.add('ring', c, s.x, up, s.z, 0.62, 1, 0.62, -this.t, 0.4);
        b.add('dash', c, s.x, 4.5, s.z, 0.05, 9, 0.05);
      });
    if (arena.turning) {
      const r = 10 - ((this.t * 14) % 10);
      b.add('ring', 0xc59bff, 0, 0.3, 0, r, 1, r);
      this.warp = Math.max(this.warp, 0.5);
    }
    for (const e of arena.enemies) {
      const x = e.x,
        z = e.z,
        boss = e.kind === 2,
        archer = e.kind === 1;
      const k = boss ? 1.64 : archer ? 0.84 : 1;
      const glow = e.bound ? SKY : e.kind === 3 ? GOLD : archer ? 0xff76ce : 0xff6347;
      // The model breathes, leans into its wind-up and recoils by itself; it faces its mark.
      const duel = arena.standoff === 3 ? 1 : arena.standoff === 2 && Math.abs(arena.standT - 0.7) < 0.12 ? 0.35 : 0; // a feint
      const charge = duel || (e.wind > 0 ? Math.max(0, 1 - e.wind / 1.1) : 0);
      const mark = e.wind > 0 ? { x: e.aimX, z: e.aimZ } : (arena.fighters[slot] ?? { x: 0, z: 0 });
      if (charge || e.bound) b.add('ring', glow, x, 0.09, z, 0.75 * k * (1 + charge * 0.6), 1, 0.75 * k * (1 + charge * 0.6), this.t * 2);
      const model = this.stand('w' + e.kind, x, z, Math.atan2(mark.x - x, mark.z - z), boss ? 1.5 : 1);
      // Knocked off its feet: it hangs on its back.
      model.group.position.y += e.y;
      model.group.rotation.set(e.y ? -Math.min(1.15, e.y * 0.9) : 0, model.group.rotation.y, 0, 'YXZ');
      if (e.y) b.add('disc', 0x060f19, x, 0.083, z, 0.7, 1, 0.6);
      Object.assign(this.pose, { charge, hit: e.hit, t: this.t, speed: e.wind > 0 || e.bound ? 0 : 2, seed: arena.enemies.indexOf(e) * 1.7, broken: e.broken, down: 0 });
      model.update(this.pose);
      const v = e.health / e.max;
      const top = (boss ? 4 : 2.6) + e.y;
      if (v < 1 || boss) this.bar(x, top, z, boss ? 2.4 : 1.2, v, glow);
      this.poise(e, POISE[e.kind], x, top, z, boss ? 2.4 : 1.2);
      if (e.wind > 0) {
        const hero = arena.fighters[slot];
        if (hero) this.threat(x, z, hero.x, hero.z);
        const r = boss ? 3.45 : archer ? 0.8 : 1.9;
        const c = perilous(e) ? 0xff1f2e : e.wind < 0.3 ? 0xffbb54 : FIRE;
        if (perilous(e)) b.add('ring', c, x, 0.2, z, 1.2 * k + e.wind, 1, 1.2 * k + e.wind);
        b.add('disc', FIRE, e.aimX, 0.155, e.aimZ, r, 1, r);
        b.add('ring', c, e.aimX, 0.18, e.aimZ, r, 1, r);
        b.add('ring', c, e.aimX, 0.19, e.aimZ, r * e.wind, 1, r * e.wind);
        if (archer)
          b.add(
            'dash',
            FIRE,
            (x + e.aimX) / 2,
            0.19,
            (z + e.aimZ) / 2,
            0.083,
            0.05,
            Math.hypot(x - e.aimX, z - e.aimZ),
            Math.atan2(x - e.aimX, z - e.aimZ)
          );
      }
    }
    for (const p of arena.shots) {
      b.add('ember', p.friendly ? SKY : 0xff6d43, p.x, 0.62, p.z, 0.31, 0.26, 0.48, Math.atan2(p.dx, p.dz));
      b.add('ember', 0xfff9cc, p.x, 0.76, p.z, 0.19);
      b.add('disc', FIRE, p.x, 0.07, p.z, 0.49, 1, 0.49);
    }
  }

  /** A raised guard, and the posture it has left: the bar grows from its middle as it wears away. */
  private stance(p: Blade, x: number, z: number, face: number, k = 1): void {
    const b = this.fx;
    if (p.guard) {
      const c = p.parry ? 0xffffff : 0x9fe8ff;
      if (p.parry) b.add('jewel', c, x + Math.sin(face) * 0.7, 1.45 * k, z + Math.cos(face) * 0.7, 0.05, 0.34 * k, 0.05);
      b.add('ring', c, x, 0.1, z, 0.95 * k, 1, 0.95 * k);
    }
    this.posture(x, 2.7 * k, z, 1.5, p.posture / POSTURE);
    if (p.stun) this.dazed(x, 2.5 * k, z, 0xffffff);
  }
  private bar(x: number, y: number, z: number, w: number, v: number, c: number): void {
    this.fx.add('dash', 0x140c12, x, y, z, w + 0.05, 0.1, 0.03);
    this.fx.add('dash', c, x - (1 - v) * w * 0.5, y, z + 0.04, w * v, 0.06, 0.03);
  }
  /** Place a foe's model and remember it, in case the next blow fells it. */
  private stand(key: string, x: number, z: number, yaw: number, k: number): FoeRig {
    const model = this.rig(key);
    model.group.position.set(x, 0.02, z);
    model.group.rotation.y = yaw;
    model.group.scale.setScalar(k);
    this.shown.push({ key, x, z, yaw, k });
    return model;
  }
  private fell(x: number, z: number): void {
    let best: Body | null = null,
      near = 1.6;
    for (const b of this.shown) {
      const d = Math.hypot(b.x - x, b.z - z);
      if (d < near && b.key[0] === 'w') [near, best] = [d, b];
    }
    if (best) this.fallen.push({ ...best, down: 0 });
  }
  /** The felled topple where they stood, lie a moment and sink away. */
  private bodies(dt: number): void {
    this.fallen = this.fallen.filter((b) => (b.down += dt) < 2);
    for (const b of this.fallen) {
      const model = this.rig(b.key);
      model.group.position.set(b.x, 0.02, b.z);
      model.group.rotation.y = b.yaw;
      model.group.scale.setScalar(b.k);
      model.update(Object.assign(this.pose, { charge: 0, hit: 0, t: this.t, speed: 0, seed: 0, broken: 0, down: b.down }));
    }
  }
  /** An attack is coming from outside the view: a red spearhead by the hero points at it. */
  private threat(x: number, z: number, hx: number, hz: number): void {
    const v = this.projected.set(x, 1, z).project(this.camera);
    if (Math.abs(v.x) < 0.96 && Math.abs(v.y) < 0.96 && v.z < 1) return;
    const a = Math.atan2(x - hx, z - hz),
      k = 1 + 0.12 * Math.sin(this.t * 18);
    this.fx.add('ember', 0xff1f2e, hx + Math.sin(a) * 1.5, 0.35, hz + Math.cos(a) * 1.5, 0.16 * k, 0.06, 0.55 * k, a);
  }
  private posture(x: number, y: number, z: number, w: number, worn: number): void {
    if (worn < 0.02) return;
    this.fx.add('dash', worn > 0.7 ? FIRE : 0xffa53c, x, y, z + 0.06, w * Math.min(1, worn), 0.05, 0.03);
  }
  private dazed(x: number, y: number, z: number, c: number): void {
    for (let j = 0; j < 4; j++) this.fx.add('jewel', c, x + Math.sin(this.t * 7 + j * 1.571) * 0.6, y, z + Math.cos(this.t * 7 + j * 1.571) * 0.6, 0.09, 0.16, 0.09);
  }
  /** A foe's posture, and the red mark over it while one blow would end it. */
  private poise(f: Poise, limit: number, x: number, y: number, z: number, w: number): void {
    this.posture(x, y - 0.13, z, w, f.posture / limit);
    if (!f.broken) return;
    const k = 0.24 + 0.05 * Math.sin(this.t * 14);
    this.fx.add('jewel', 0xff1f2e, x, y + 0.55, z, k, k * 1.5, k, this.t * 3);
    this.fx.add('ring', 0xff1f2e, x, 0.14, z, 1.3, 1, 1.3);
    this.dazed(x, y, z, 0xff1f2e);
  }

  /** Sparks flying out of a point: hits, kills, pickups. Pooled, drawn through the effects batch. */
  burst(x: number, z: number, c: number, count: number, speed = 5, y = 0.9, up = 3): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU,
        v = speed * (0.35 + Math.random()),
        life = 0.35 + Math.random() * 0.45;
      const s = this.sparks.length < 420 ? ({} as Spark) : this.sparks.shift()!;
      Object.assign(s, {
        x, y, z, c, life, max: life,
        vx: Math.cos(a) * v,
        vy: up * (0.4 + Math.random()),
        vz: Math.sin(a) * v,
        size: 0.06 + Math.random() * 0.09,
      });
      this.sparks.push(s);
    }
  }
  /** A ring that races outward along the floor. */
  shock(x: number, z: number, c: number, r: number, life = 0.45): void {
    if (this.waves.length > 40) this.waves.shift();
    this.waves.push({ x, z, r, life, max: life, c });
  }
  private effects(dt: number, calm: boolean): void {
    const b = this.fx;
    let n = 0;
    for (const s of this.sparks) {
      s.life -= dt;
      if (s.life <= 0) continue;
      s.vy -= 9 * dt;
      s.x += s.vx * dt;
      s.y = Math.max(0.05, s.y + s.vy * dt);
      s.z += s.vz * dt;
      s.vx *= Math.exp(-2.5 * dt);
      s.vz *= Math.exp(-2.5 * dt);
      // Streak along the flight path, as hot sparks do on camera: long while fast, a bead as they slow.
      const k = s.size * (0.4 + s.life / s.max),
        flat = Math.hypot(s.vx, s.vz),
        speed = Math.hypot(flat, s.vy);
      b.add('ember', s.c, s.x, s.y, s.z, k * 0.4, k * (1.2 + 0.08 * speed), k * 0.4, Math.atan2(s.vx, s.vz), 0, Math.atan2(flat, s.vy));
      this.sparks[n++] = s;
    }
    this.sparks.length = n;
    n = 0;
    for (const w of this.waves) {
      w.life -= dt;
      if (w.life <= 0) continue;
      const k = 1 - w.life / w.max,
        r = w.r * (0.15 + 0.85 * Math.sqrt(k));
      b.add('ring', w.c, w.x, 0.12 + k * 0.05, w.z, r, 1, r);
      if (k < 0.5) b.add('disc', w.c, w.x, 0.1, w.z, r * 0.95, 1, r * 0.95);
      this.waves[n++] = w;
    }
    this.waves.length = n;
    this.punch *= Math.exp(-6 * dt);
    this.warp *= Math.exp(-2 * dt);
    if (calm) this.punch = this.warp = 0;
  }

  /** Turn the simulation's event stream into impacts. */
  private react(ex: { seq: number; events: number[] }, slot: number): void {
    if (this.seenSeq < 0 || ex.seq < this.seenSeq) this.seenSeq = ex.seq;
    const e = ex.events;
    for (let i = 0; i < e.length; i += 5) {
      const seq = e[i],
        type = e[i + 1],
        x = e[i + 2],
        z = e[i + 3],
        v = e[i + 4];
      if (seq <= this.seenSeq) continue;
      this.seenSeq = seq;
      const push = { 0: 0.16, 2: v === slot ? 0.5 : 0, 9: 0.3, 11: 0.5, 14: 0.6 }[type] ?? 0;
      if (push) {
        const me = this.heroes[slot]?.group.position,
          dx = x - (me?.x ?? x),
          dz = z - (me?.z ?? z - 1),
          d = Math.hypot(dx, dz) || 1;
        this.kick.set((dx / d) * push, (d < 0.1 ? 1 : dz / d) * push);
      }
      switch (type) {
        case 0:
          this.burst(x, z, 0xffd27a, 9, 6);
          this.shock(x, z, 0xfff1c4, 1.1, 0.22);
          this.shake = Math.max(this.shake, 0.18);
          this.punch = Math.max(this.punch, 0.22);
          break;
        case 1: {
          const boss = v === 3;
          this.fell(x, z);
          this.burst(x, z, boss ? GOLD : 0xff6a4d, boss ? 70 : 26, boss ? 10 : 7, 1.1, 5);
          this.burst(x, z, 0x2a1a3a, 12, 3, 0.6, 2);
          this.shock(x, z, boss ? GOLD : 0xff9a6a, boss ? 7 : 3, boss ? 0.9 : 0.5);
          this.shake = Math.max(this.shake, boss ? 1.2 : 0.45);
          this.punch = Math.max(this.punch, boss ? 1 : 0.45);
          if (boss) this.warp = 0.9;
          break;
        }
        case 2:
          this.burst(x, z, FIRE, 14, 5);
          if (v === slot) {
            this.punch = 1;
            this.shake = Math.max(this.shake, 0.6);
          }
          break;
        case 3:
          this.burst(x, z, [0x7dff9a, 0xff8fc8, 0xdfe8ff, GOLD][v] ?? GOLD, 18, 2, 0.4, 7);
          this.shock(x, z, GOLD, 1.6, 0.4);
          if (v === 3) this.warp = 0.7;
          break;
        case 9:
          this.burst(x, z, 0xffe9a8, 26, 9, 1.1, 4);
          this.shock(x, z, 0xffffff, 2.4, 0.25);
          this.shake = Math.max(this.shake, 0.3);
          this.punch = Math.max(this.punch, 0.5);
          break;
        case 10:
          this.burst(x, z, 0xffb35c, 8, 5, 1.1, 2);
          this.shake = Math.max(this.shake, 0.12);
          break;
        case 11:
          this.shock(x, z, FIRE, 3, 0.5);
          this.shake = Math.max(this.shake, 0.7);
          this.punch = Math.max(this.punch, 0.8);
          break;
        case 13:
          this.shock(x, z, 0xff1f2e, 3.4, 0.5);
          this.burst(x, z, 0xffd27a, 30, 8, 1.4, 5);
          this.shake = Math.max(this.shake, 0.4);
          break;
        case 14:
          this.burst(x, z, 0xff1f2e, 60, 9, 1.3, 6);
          this.shock(x, z, 0xff1f2e, 6, 0.6);
          this.shake = Math.max(this.shake, 0.8);
          this.punch = 1;
          break;
        case 18:
          this.shock(x, z, GOLD, 4.5, 0.45);
          this.shock(x, z, 0xffffff, 2.6, 0.25);
          this.burst(x, z, 0xffd27a, 44, 9, 0.4, 7);
          this.shake = Math.max(this.shake, 0.8);
          this.punch = Math.max(this.punch, 0.7);
          break;
        case 19: {
          // A line of light from the hand to what it caught.
          const me = this.heroes[v]?.group.position;
          if (me) for (let k = 0; k <= 8; k++) this.burst(me.x + ((x - me.x) * k) / 8, me.z + ((z - me.z) * k) / 8, 0x8ddaff, 3, 1.2, 1.3, 0.5);
          this.shock(x, z, 0x8ddaff, 1.8, 0.3);
          break;
        }
        case 20:
          this.shock(x, z, 0x8ddaff, 3.4, 0.35);
          this.burst(x, z, 0xbfeaff, 34, 3, 0.4, 11);
          this.punch = Math.max(this.punch, 0.4);
          break;
        case 22:
          this.shock(x, z, GOLD, 4, 0.6);
          this.burst(x, z, GOLD, 40, 4, 0.5, 8);
          break;
        case 8:
          this.shock(x, z, SKY, 5, 0.6);
          this.burst(x, z, SKY, 24, 6, 0.8, 4);
          if (v === slot) this.warp = Math.max(this.warp, 0.45);
          break;
        case 4:
          this.shock(x, z, GOLD, 9, 1.1);
          this.burst(x, z, GOLD, 40, 6, 0.5, 6);
          this.warp = Math.max(this.warp, 0.5);
          break;
        case 5:
          this.shock(x, z, SPELL_COLOURS[v] ?? GOLD, 5.5, 0.6);
          this.burst(x, z, SPELL_COLOURS[v] ?? GOLD, 24, 4, 0.3, 6);
          break;
        case 6:
          this.burst(x, z, 0xc59bff, 30, 5, 1.5, 4);
          this.shock(x, z, 0xc59bff, 4, 0.6);
          break;
      }
    }
  }

  private projected = new THREE.Vector3();
  /** Screen position (CSS pixels) of a point in the arena, for floating numbers. */
  project(x: number, y: number, z: number, out: { x: number; y: number }, width: number, height: number): void {
    const v = this.projected.set(x, y, z).project(this.camera);
    out.x = (v.x * 0.5 + 0.5) * width;
    out.y = (-v.y * 0.5 + 0.5) * height;
  }

  /** An n-dimensional expedition seen from one player's floor: everything is drawn as the
   * slice it shows there, √(r² − gap²), and things just off the floor leave a faint ring. */
  private expedition(dt: number, ex: Expedition, slot: number): void {
    const b = this.fx,
      me = ex.heroes[slot] ?? ex.heroes.find((h) => h) ?? null;
    if (!me) return;
    this.react(ex, slot);
    this.shown.length = 0;
    const at = (p: number[]) => [p[0], ex.n > 1 ? p[1] : 0] as const;
    const seen = (r: number, p: number[]) => ex.slice(r, me.p, p) / r;
    const ghost = (r: number, p: number[], c: number) => {
      const g = ex.gap(me.p, p);
      if (g >= r && g < r + 3) {
        const [x, z] = at(p);
        b.add('ring', c, x, 0.06, z, r * 0.9, 1, r * 0.9, this.t);
      }
    };
    if (ex.n === 1) b.add('block', 0x9fd8ff, 0, 0.03, 0, 18.6, 0.04, 0.12);
    for (const w of ex.wells) {
      const k = seen(1.4, w.p),
        [x, z] = at(w.p);
      if (!k) ghost(1.4, w.p, 0x4b3a7a);
      else {
        b.add('disc', 0x05030c, x, 0.05, z, 1.4 * k, 1, 1.4 * k);
        for (let j = 1; j <= 3; j++) b.add('ring', 0x8d6bff, x, 0.07 + j * 0.01, z, 1.4 * k * (1 + j * 0.45), 1, 1.4 * k * (1 + j * 0.45), this.t * (j % 2 ? 1.5 : -1));
      }
    }
    for (const m of ex.marks) {
      const [x, z] = at(m.p);
      if (m.kind === 0) {
        const k = seen(1.4, m.p),
          c = m.lit ? GOLD : 0x7d8ea0;
        if (k) this.lamp(x, z, c, Math.max(0.35, k));
        else ghost(1.4, m.p, c);
      } else if (m.kind === 1) {
        // A ball from one dimension up, crossing your world: its slice swells and shrinks.
        const d = ex.visitorDepth(m),
          r = m.lit ? 0.6 : Math.sqrt(Math.max(0, VISITOR_R ** 2 - d * d));
        const c = m.lit ? GOLD : Math.abs(d) < 0.6 ? 0xfff3a0 : 0x8fd6ff;
        if (m.lit) this.lamp(x, z, GOLD, 0.6);
        else if (r > 0.05) {
          b.add('disc', c, x, 0.05, z, r, 1, r);
          b.add('leaf', c, x, 0.4 + r * 0.4, z, r * 0.6, r * 0.6, r * 0.6, this.t);
        } else b.add('ring', 0x31506a, x, 0.05, z, 0.3, 1, 0.3);
      } else if (m.kind === 2) {
        const k = seen(SEAL_R, m.p);
        if (m.lit) this.lamp(x, z, GOLD, Math.max(0.35, k));
        else if (k) {
          b.add('ring', 0xc59bff, x, 0.07, z, SEAL_R * k, 1, SEAL_R * k, this.t);
          b.add('disc', 0x2a1650, x, 0.04, z, SEAL_R * k, 1, SEAL_R * k);
          b.add('jewel', 0xc59bff, x, 0.6 + k, z, 0.3 * k, 0.5 * k, 0.3 * k, this.t);
        } else ghost(SEAL_R, m.p, 0x6a4b9c);
      } else if (m.kind === 3) {
        const k = seen(1, m.p),
          c = m.lit ? GOLD : 0x9ff6ff;
        if (k) {
          b.add('drum', 0x26364a, x, 0.4, z, 0.35 * k, 0.8, 0.35 * k);
          b.add('jewel', c, x, 1.1, z, 0.32 * k, 0.55 * k, 0.32 * k, this.t);
        } else ghost(1, m.p, c);
      } else if (m.kind === BEAD) {
        // The socket waits at the bead's own hidden level; the bead shows as a slice.
        const [sx, sz] = at(m.d),
          k = seen(0.9, m.p);
        b.add('ring', m.lit ? GOLD : 0x7dffd0, sx, 0.06, sz, 1, 1, 1, this.t);
        b.add('disc', 0x0b2a2a, sx, 0.04, sz, 0.9, 1, 0.9);
        if (m.lit) this.lamp(sx, sz, GOLD, 0.6);
        else if (k) {
          b.add('leaf', 0x7dffd0, x, 0.75 * k, z, 0.75 * k, 0.75 * k, 0.75 * k, this.t * 0.6);
          b.add('disc', 0x07141a, x, 0.05, z, 0.7 * k, 1, 0.7 * k);
        } else ghost(0.9, m.p, 0x7dffd0);
      } else if (m.kind === STAKE) {
        // A pillar through every hidden direction, and the loop walked round it so far.
        const done = m.lit ? 1 : ex.progress();
        b.add('drum', 0x3a2b4a, x, 1.4, z, 0.28, 2.8, 0.28);
        b.add('crown', GOLD, x, 2.95, z, 0.32, 0.4, 0.32);
        b.add('ring', 0x6a5a8a, x, 0.05, z, 3, 1, 3);
        const beads = Math.floor(done * 32);
        for (let i = 0; i < beads; i++) {
          const a = (i / 32) * Math.PI * 2;
          b.add('ember', m.lit ? GOLD : 0xffb3f0, x + Math.sin(a) * 3, 0.25, z + Math.cos(a) * 3, 0.09);
        }
      } else if (m.kind === RING) {
        const inSlice = ex.gap(me.p, m.p) < 1,
          c = m.lit ? GOLD : 0xffd27a;
        if (inSlice || m.lit) {
          b.add('ring', c, x, 0.07, z, RING_R, 1, RING_R, this.t * 0.4);
          b.add('disc', 0x2a1e08, x, 0.04, z, RING_R, 1, RING_R);
          b.add('disc', c, x, 0.05, z, RING_R * m.d[0], 1, RING_R * m.d[0]);
          for (let i = 0; i < 6; i++) {
            const a = this.t * 0.8 + (i * Math.PI) / 3;
            b.add('crown', c, x + Math.sin(a) * RING_R, 0.3, z + Math.cos(a) * RING_R, 0.08, 0.6, 0.08);
          }
        } else ghost(1, m.p, c);
      } else if (m.kind === SHARD) {
        const k = seen(0.9, m.p);
        if (k) {
          b.add('jewel', 0xa8f0ff, x, 1 + 0.2 * Math.sin(this.t * 4 + m.phase), z, 0.28 * k, 0.45 * k, 0.28 * k, this.t * 3);
          b.add('ring', 0xa8f0ff, x, 0.06, z, 0.6 * k, 1, 0.6 * k);
        } else ghost(0.9, m.p, 0x6fb6c8);
      } else if (m.kind === ARROW) {
        // How much of the arrow lies in your world: its X part. The ring is the part still elsewhere.
        const c = m.lit ? GOLD : 0xff9a5a,
          along = m.d[0],
          away = Math.sqrt(Math.max(0, 1 - along * along));
        b.add('drum', 0x2a2030, x, 0.1, z, 1.5, 0.2, 1.5);
        b.add('ring', c, x, 0.22, z, 1.5, 1, 1.5);
        b.add('dash', c, x + along * 1.3, 0.45, z, Math.abs(along) * 2.6 + 0.05, 0.12, 0.16);
        b.add('jewel', c, x + along * 2.6, 0.45, z, 0.22, 0.22, 0.22, Math.PI / 2);
        if (away > 0.02) b.add('ring', 0x9ff6ff, x, 0.45 + away, z, away * 1.3, 1, away * 1.3, this.t);
      } else if (m.kind === LANTERN) {
        const [hx, hz] = at(m.d),
          k = seen(1, m.p);
        if (ex.gap(me.p, m.d) < 1.5) b.add('ring', 0xfff1a8, hx, 0.06, hz, 1, 1, 1, this.t);
        else ghost(1, m.d, 0xfff1a8);
        if (k) this.lamp(x, z, m.lit ? GOLD : 0xfff1a8, Math.max(0.5, k));
        else ghost(1, m.p, 0xfff1a8);
      }
    }
    for (const it of ex.items) {
      const r = it.kind === 3 ? 1 : 0.7,
        k = seen(r, it.p),
        [x, z] = at(it.p);
      const c = [0x7dff9a, 0xff8fc8, 0xdfe8ff, GOLD][it.kind];
      if (!k) {
        ghost(r, it.p, c);
        continue;
      }
      const y = 0.7 + 0.15 * Math.sin(this.t * 3 + x);
      if (it.kind === 3) {
        // The echo waits in a chest; light spills from under its lid.
        const s = k * 1.1;
        b.add('block', 0x6b3a22, x, 0.35 * s, z, 1.2 * s, 0.7 * s, 0.8 * s);
        b.add('block', 0x8a4c2c, x, 0.82 * s, z, 1.24 * s, 0.3 * s, 0.84 * s);
        b.add('block', GOLD, x, 0.62 * s, z, 1.28 * s, 0.08 * s, 0.88 * s);
        b.add('block', GOLD, x, 0.55 * s, z + 0.43 * s, 0.18 * s, 0.24 * s, 0.04);
        b.add('ember', 0xfff1a8, x, 1.6 + 0.2 * Math.sin(this.t * 3), z, 0.12, 1.2, 0.12, this.t);
        b.add('ring', GOLD, x, 0.06, z, 1.1 * s, 1, 1.1 * s, this.t);
        continue;
      }
      if (it.kind === 2 && it.w !== BEAM) this.weapon(it.w, x, y, z, this.t, k * 1.2);
      else b.add(it.kind === 0 ? 'leaf' : 'jewel', c, x, y, z, 0.35 * k * (it.kind === 3 ? 1.8 : 1), 0.45 * k * (it.kind === 3 ? 1.8 : 1), 0.35 * k, this.t * 2);
      b.add('ring', c, x, 0.06, z, r * k, 1, r * k);
    }
    {
      // The exit: an arch at the north rim (the far end of a line), barred until the echo is taken.
      const [x, z] = at(ex.door),
        open = ex.doorOpen,
        side = ex.n === 1 ? [0, 1] : [1, 0];
      for (const sgn of [-1, 1]) {
        b.add('drum', 0x3a3346, x + sgn * 1.3 * side[0], 1.2, z + sgn * 1.3 * side[1], 0.3, 2.4, 0.3);
        b.add('crown', GOLD, x + sgn * 1.3 * side[0], 2.55, z + sgn * 1.3 * side[1], 0.34, 0.3, 0.34);
      }
      b.add('block', 0x4a2f3a, x, 2.6, z, ex.n === 1 ? 0.5 : 3.2, 0.35, ex.n === 1 ? 3.2 : 0.5);
      if (open) {
        b.add('disc', 0xfff1a8, x, 0.06, z, 1.3, 1, 1.3);
        b.add('ring', GOLD, x, 0.08, z, 1.5 + 0.1 * Math.sin(this.t * 4), 1, 1.5 + 0.1 * Math.sin(this.t * 4), this.t);
        for (let i = 0; i < 6; i++) b.add('ember', 0xffe598, x + Math.sin(i * 2 + this.t) * 0.8, ((this.t * 0.8 + i / 6) % 1) * 2.4, z + Math.cos(i * 2 + this.t) * 0.3, 0.06);
      } else for (let i = -2; i <= 2; i++) b.add('block', 0x6a7380, x + (ex.n === 1 ? 0 : i * 0.5), 1.1, z + (ex.n === 1 ? i * 0.5 : 0), 0.08, 2.2, 0.08);
    }
    ex.heroes.forEach((h, i) => {
      if (!h) return;
      const k = i === slot ? 1 : seen(0.9, h.p),
        [x, z] = at(h.p);
      if (!k) return ghost(0.9, h.p, PLAYERS[i]);
      if (h.down) {
        b.add('ring', PLAYERS[i], x, 0.06, z, 0.8 * k, 1, 0.8 * k);
        b.add('disc', FIRE, x, 0.05, z, 0.8 * k * Math.min(1, h.revive / 2.5), 1, 0.8 * k * Math.min(1, h.revive / 2.5));
        return;
      }
      const hero = this.heroes[i];
      const speed = hero ? Math.min(6, Math.hypot(x - hero.group.position.x, z - hero.group.position.z) / dt) : 0;
      this.traveller(i, x, z, h.face, speed, dt, h.cooldown > 9.5 ? 1 : 0, h.roll > 0.95 ? 0.3 : 0, Math.max(0.3, k));
      hero?.duel(h.swing, !!h.guard, h.combo === 0, h.weapon === 1);
      if (h.weapon > 1 && h.weapon !== BEAM) this.weapon(h.weapon, x + Math.sin(h.face - 0.9) * 0.55 * k, 1, z + Math.cos(h.face - 0.9) * 0.55 * k, h.face, k);
      this.stance(h, x, z, h.face, Math.max(0.3, k));
      if (h.focus) b.add('ring', 0xffffff, x, 0.13, z, 0.8 + h.focus * 0.5, 1, 0.8 + h.focus * 0.5);
      if (h.flash || h.ward) b.add('ring', h.ward ? GOLD : SKY, x, 0.5, z, 1.04 * k, 1, 1.04 * k, this.t, 0.34);
      if (h.roll > 0.95) {
        this.shock(x, z, PLAYERS[i], 0.9, 0.3);
        this.burst(x, z, PLAYERS[i], 2, 1, 0.3, 0.5);
      }
      if (h.cooldown > 7) b.add('ring', PLAYERS[i], x, 0.2 + (10 - h.cooldown) * 0.5, z, 0.9 * k, 1, 0.9 * k, this.t * 4);
      if (h.cooldown > SPELL_FLASH) b.add('ring', ROADS[h.spell]?.foliage ?? GOLD, x, 0.25, z, 5 * (10 - h.cooldown), 1, 5 * (10 - h.cooldown));
    });
    for (const f of ex.foes) {
      const R = [0.8, 0.7, 0.75, 1.6][f.kind],
        k = seen(R, f.p),
        [x, z] = at(f.p);
      const glow = f.bound ? SKY : f.kind === 2 ? 0x9b7bff : f.kind === 1 ? 0xff76ce : f.kind === 3 ? GOLD : 0xff6347;
      if (f.wind > 0) {
        const r = f.kind === 3 ? 2.6 : 1.9,
          w = seen(r, f.aim),
          [ax, az] = at(f.aim);
        if (k) this.threat(x, z, ...at(me.p));
        if (w) {
          b.add('disc', FIRE, ax, 0.155, az, r * w, 1, r * w);
          b.add('ring', 0xffbb54, ax, 0.19, az, r * w * f.wind, 1, r * w * f.wind);
        }
      }
      if (!k) {
        ghost(R, f.p, glow);
        continue;
      }
      // The model breathes, leans into its wind-up and recoils by itself; it faces its mark.
      const charge = f.wind > 0 ? Math.max(0, 1 - f.wind / 1.1) : 0;
      const s = (f.kind === 3 ? 1.64 : 1) * k,
        y = s * 1.3;
      const mark = f.wind > 0 ? f.aim : me.p,
        face = Math.atan2(mark[0] - x, (ex.n > 1 ? mark[1] : 0) - z);
      const guardian = f.kind === 3 && ex.boss;
      const model = this.stand(guardian ? 'g' + ex.dim : f.kind === 3 ? 'w' + (4 + ex.act) : f.kind === 2 ? 'k2' : 'w' + f.kind, x, z, guardian ? 0 : face, (guardian ? 1.7 : f.kind === 3 ? 1.45 : 1) * k);
      Object.assign(this.pose, { charge, hit: f.hit, t: this.t, speed: f.wind > 0 ? 0 : 2, seed: (x * 7.3 + z * 3.1) % 6.28, broken: f.broken, down: 0 });
      model.update(this.pose);
      b.add('ring', glow, x, 0.09, z, 0.75 * s * (1 + charge * 0.6), 1, 0.75 * s * (1 + charge * 0.6), this.t * 2);
      if (charge > 0.2 && Math.random() < 0.35) this.burst(x + (Math.random() - 0.5) * 2 * s, z + (Math.random() - 0.5) * 2 * s, glow, 1, 0.6, y, 1.5);
      // A shimmering cut edge where the creature crosses your floor from another direction.
      if (k < 0.98) b.add('ring', 0x9ff6ff, x, 0.1, z, R * k * (1.05 + 0.05 * Math.sin(this.t * 8)), 1, R * k * (1.05 + 0.05 * Math.sin(this.t * 8)), this.t);
      const v = Math.max(0, f.hp / f.max);
      this.bar(x, 2.5 * s + 0.3, z, 1.6 * s, v, glow);
      this.poise(f, FOE_POISE[f.kind], x, 2.5 * s + 0.3, z, 1.6 * s);
    }
    for (const bolt of ex.bolts) {
      const k = seen(0.55, bolt.p);
      if (!k) continue;
      const [x, z] = at(bolt.p);
      b.add('ember', bolt.friendly ? 0xfff3c8 : 0xff6d43, x, 0.7, z, 0.3 * k, 0.26 * k, 0.45 * k, Math.atan2(bolt.v[0], ex.n > 1 ? bolt.v[1] : 0));
    }
  }

  /** A held or racked weapon, drawn from the shared shapes. */
  private weapon(w: number, x: number, y: number, z: number, ry: number, k = 1): void {
    const b = this.fx,
      c = WEAPONS[w].colour;
    switch (w) {
      case 1:
        b.add('block', c, x, y + 0.35 * k, z, 0.07 * k, 1.25 * k, 0.17 * k, ry);
        b.add('jewel', GOLD, x, y - 0.32 * k, z, 0.17 * k, 0.1 * k, 0.3 * k, ry);
        break;
      case 2:
        b.add('drum', 0x613b33, x, y, z, 0.06 * k, 1.1 * k, 0.06 * k);
        b.add('leaf', c, x, y + 0.6 * k, z, 0.34 * k, 0.34 * k, 0.34 * k, this.t);
        break;
      case 3:
        b.add('block', 0x8fb5c4, x, y + 0.2 * k, z, 0.05 * k, 1.7 * k, 0.05 * k, ry);
        for (const o of [-0.17, 0, 0.17])
          b.add('jewel', c, x + Math.cos(ry) * o * k, y + 1.05 * k - Math.abs(o), z - Math.sin(ry) * o * k, 0.06 * k, 0.24 * k, 0.06 * k, ry);
        break;
      case 4:
        b.add('ring', c, x, y + 0.3 * k, z, 0.42 * k, 1, 0.42 * k, ry + this.t * 6, 0, Math.PI / 2);
        b.add('ember', 0xfff3c8, x, y + 0.3 * k, z, 0.1 * k);
        break;
      case 5:
        b.add('blade', c, x, y + 0.3 * k, z, 0.7 * k, 1, 0.5 * k, ry + Math.PI / 2, 0, Math.PI / 2);
        b.add('dash', 0xffffff, x, y + 0.3 * k, z, 0.02, 1.0 * k, 0.02, ry);
        break;
      case 6:
        b.add('crown', c, x, y + 0.55 * k, z, 0.16 * k, 0.36 * k, 0.16 * k);
        b.add('crown', c, x, y + 0.05 * k, z, 0.16 * k, -0.36 * k, 0.16 * k);
        b.add('jewel', 0xfff3c8, x, y + 0.3 * k, z, 0.12 * k, 0.18 * k, 0.12 * k, this.t * 3);
        break;
    }
  }

  private duel(dt: number, d: Duel): void {
    const b = this.fx;
    for (let r = 0; r < RACKS; r++) {
      const { x, z } = rackAt(r),
        w = d.racks[r],
        c = w ? WEAPONS[w].colour : 0x28424e;
      b.add('crown', 0x384150, x, 0.25, z, 0.55, 0.5, 0.55);
      b.add('drum', GOLD, x, 0.55, z, 0.5, 0.12, 0.5);
      b.add('ring', c, x, 0.08, z, 1.2, 1, 1.2);
      const left = Math.max(0, d.swap / SWAP_TIME);
      b.add('ring', left < 0.25 ? FIRE : c, x, 0.12, z, 1.35 * left + 0.2, 1, 1.35 * left + 0.2);
      if (w) this.weapon(w, x, 1 + 0.15 * Math.sin(this.t * 2 + r), z, this.t * 1.4, 1.8);
    }
    d.fighters.forEach((p, i) => {
      const x = p.x,
        z = p.z;
      if (!p.health) {
        b.add('ring', PLAYERS[i], x, 0.06, z, 0.76, 1, 0.76);
        return;
      }
      const hero = this.heroes[i];
      const speed = hero ? Math.min(6, Math.hypot(x - hero.group.position.x, z - hero.group.position.z) / dt) : 0;
      this.traveller(i, x, z, p.face, speed, dt, p.cast > 0.6 ? 1 : 0, p.sprint ? 0.3 : 0);
      hero?.duel(p.swing, !!p.guard, false, p.weapon === 1);
      const w = WEAPONS[p.weapon];
      if (p.weapon > 1) this.weapon(p.weapon, x + Math.sin(p.face - 0.9) * 0.55, 1, z + Math.cos(p.face - 0.9) * 0.55, p.face);
      if (p.flash > 0.4 || p.ward) {
        b.add('ring', p.ward ? GOLD : SKY, x, 0.4, z, 1.04, 1, 1.04, this.t, 0.34);
        b.add('ring', SKY, x, 1.12, z, 1.09, 1, 1.09, -this.t, -0.37);
      }
      if (p.guard) {
        b.add('blade', 0x9fe8ff, x, 1, z, 1.25, 1, 1.25, p.face - 0.78 + Math.PI / 2, 0, Math.PI / 2);
        b.add('ring', 0x9fe8ff, x, 0.1, z, 1.1, 1, 1.1);
      }
      if (p.charging) {
        for (let j = 0; j < 8; j++) {
          const a = this.t * 3 + j * 0.785,
            h = (this.t * 2 + j * 0.37) % 2.6;
          b.add('ember', 0x6fe8ff, x + Math.sin(a) * 0.9, h, z + Math.cos(a) * 0.9, 0.08, 0.2, 0.08);
        }
        b.add('ring', 0x6fe8ff, x, 0.12, z, 1.3 + 0.15 * Math.sin(this.t * 12), 1, 1.3 + 0.15 * Math.sin(this.t * 12));
        b.add('disc', 0x2aa8ff, x, 0.08, z, 1.5, 1, 1.5);
      }
      if (p.stun) b.add('ring', 0xfff2a0, x, 2.6, z, 0.4, 1, 0.4, this.t * 9);
      if (p.ult) {
        const r = 6 * (1.3 - p.ult);
        b.add('ring', GOLD, x, 0.3, z, r, 1, r);
        b.add('ring', 0x6fe8ff, x, 0.6, z, r * 0.7, 1, r * 0.7, this.t * 4, 0.2);
        b.add('disc', GOLD, x, 0.06, z, 4.5, 1, 4.5);
        for (let j = 0; j < 12; j++) {
          const a = j * 0.5236 + this.t;
          b.add('ember', j % 2 ? GOLD : 0x6fe8ff, x + Math.sin(a) * r * 0.6, 0.8 + (j % 3) * 0.6, z + Math.cos(a) * r * 0.6, 0.18, 0.45, 0.18, a);
        }
      }
      if (p.swapped) {
        // a burst of paper petals where the substitution happened
        for (let j = 0; j < 10; j++) {
          const a = j * 0.628,
            r = (0.5 - p.swapped) * 5;
          b.add('leaf', 0xf2e6c8, x + Math.sin(a) * r, 1 + Math.cos(a * 3) * 0.6, z + Math.cos(a) * r, 0.15, 0.03, 0.22, a);
        }
      }
      if (p.bound) for (let j = 0; j < 3; j++) b.add('ring', 0xeafcff, x, 0.5 + j * 0.5, z, 0.7, 1, 0.7, this.t * 4 + j, 0.5);
      if (p.slow) b.add('disc', 0x5c4dff, x, 0.1, z, 1.3, 1, 1.3);
      if (p.decoy) this.lamp(p.lureX, p.lureZ, PLAYERS[i]);
      if (p.swing > 0.08 && !w.shot) {
        const r = w.reach;
        if (w.arc <= -1) b.add('ring', w.colour, x, 0.3, z, r * (1 - p.swing / w.swing) + 0.3, 1, r * (1 - p.swing / w.swing) + 0.3);
      }
      if (p.cast > 0.5) {
        const r = 12 * (1 - p.cast);
        b.add('ring', ROADS[p.spell].foliage, x, 0.25, z, r, 1, r);
        b.add('ring', GOLD, -x, 0.2, -z, r * 0.7, 1, r * 0.7);
      }
    });
    for (const t of d.shots) {
      const c = WEAPONS[t.weapon].colour;
      if (t.weapon === 4) b.add('ring', c, t.x, 0.8, t.z, 0.45, 1, 0.45, this.t * 20, 0, 0.2);
      else b.add('dash', c, t.x, 0.8, t.z, 0.05, 0.05, 0.9, Math.atan2(t.dx, t.dz));
      b.add('disc', c, t.x, 0.07, t.z, 0.4, 1, 0.4);
    }
  }

  draw(
    renderer: THREE.WebGLRenderer,
    dt: number,
    slot: number,
    party: number[],
    arena: Temple | Duel | Expedition | null,
    overview: boolean,
    calm: boolean
  ): void {
    this.t += dt * (calm ? 0.2 : 1);
    this.world?.update(renderer, this.t);
    for (const hero of this.heroes) if (hero) hero.group.visible = false;
    for (const shadow of this.shadows) if (shadow) shadow.group.visible = false;
    for (const list of this.rigs.values()) for (const r of list) r.group.visible = false;
    this.used.clear();
    this.fx.begin();
    if (arena instanceof Duel) this.duel(dt, arena);
    else if (arena instanceof Expedition) this.expedition(dt, arena, slot);
    else if (arena) this.fight(dt, arena, slot);
    if (this.current) this.walk(dt, this.current, slot, party, overview);
    this.bodies(dt);
    this.effects(dt, calm);
    for (let i = 0; i < 76; i++) {
      const a = this.t * 0.2 + i * 5.154;
      this.fx.add(
        'ember',
        0xffe598,
        this.cx + Math.sin(a) * (i % 23),
        1 + 1.5 * Math.sin(i + this.t * 0.6),
        this.cz + Math.cos(3 * i + this.t * 0.12) * (i % 17),
        0.035,
        0.061,
        0.035
      );
    }
    this.fx.commit();
    const cam = this.deepCam;
    const aspect = renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight);
    const m = this.current;
    let shot: number;
    if (arena instanceof Temple) {
      // Behind the hero, leaning toward the enemy, and backing off as they spread out.
      const p = arena.fighters[slot] ?? { x: 0, z: 0, y: 0 };
      this.soar = calm ? 0 : THREE.MathUtils.damp(this.soar, p.y, 6, dt);
      let mx = 0,
        mz = 0,
        far = arena.draft ? 9 : 0;
      for (const e of arena.enemies) {
        mx += (e.x - p.x) / arena.enemies.length;
        mz += (e.z - p.z) / arena.enemies.length;
        far = Math.max(far, Math.hypot(e.x - p.x, e.z - p.z));
      }
      this.cx = calm ? 0 : THREE.MathUtils.damp(this.cx, p.x + mx * 0.4, 3.5, dt);
      this.cz = calm ? 0 : THREE.MathUtils.damp(this.cz, p.z + mz * 0.4, 3.5, dt);
      shot = calm ? 17 : (8.6 + Math.min(12, far) * 0.42 + this.soar * 0.9) * Math.max(1, 1.25 / aspect);
    } else if (arena instanceof Duel) {
      // Frame both fighters: follow their midpoint and back off with their distance.
      const [a, c] = arena.fighters,
        gap = Math.hypot(a.x - c.x, a.z - c.z);
      this.cx = calm ? 0 : THREE.MathUtils.damp(this.cx, (a.x + c.x) * 0.5, 4, dt);
      this.cz = calm ? 0 : THREE.MathUtils.damp(this.cz, (a.z + c.z) * 0.5, 4, dt);
      shot = calm ? 19 : (9 + gap * 0.62) * Math.max(1, 1.4 / aspect);
    } else shot = m ? (overview ? Math.max((m.height + 2) * 2.75, ((m.width + 2) * 2.6) / aspect) : Math.max(15, 13 / aspect)) : (this.follow ? 16.5 : 19) * Math.max(1, 1.3 / aspect);
    if (this.follow) {
      this.cx = calm ? this.follow.x : THREE.MathUtils.damp(this.cx, this.follow.x * 0.85, 4, dt);
      this.cz = calm ? this.follow.z : THREE.MathUtils.damp(this.cz, this.follow.z * 0.85, 4, dt);
    }
    this.zoom = !this.zoom || calm ? shot : THREE.MathUtils.damp(this.zoom, shot, 10, dt);
    const jx = calm ? 0 : (Math.random() - 0.5) * this.shake,
      jz = calm ? 0 : (Math.random() - 0.5) * this.shake;
    this.shake *= Math.exp(-9 * dt);
    this.kick.multiplyScalar(calm ? 0 : Math.exp(-13 * dt));
    // Low, behind the shoulder of the fight, with the horizon in frame. Expeditions sit higher: their floor is a map.
    const c = calm ? 0 : this.cine,
      el = (m ? (overview ? 1.3 : 0.78) : arena instanceof Expedition ? 0.62 : 0.4) - 0.22 * c,
      az = 0.95 * c * c,
      dist = this.zoom * (1 - 0.42 * c);
    cam.aspect = aspect;
    cam.fov = 42 - (calm ? 0 : Math.min(1, this.punch) * 2.6);
    cam.updateProjectionMatrix();
    cam.position.set(this.cx + this.kick.x + jx + Math.sin(az) * Math.cos(el) * dist, 0.8 + Math.sin(el) * dist, this.cz + this.kick.y + jz + Math.cos(az) * Math.cos(el) * dist);
    cam.lookAt(this.cx + jx, m ? 0.4 : arena instanceof Expedition ? 0.8 : arena instanceof Duel ? 0.7 : 1.1 + 0.075 * dist + this.soar * 0.55, this.cz + jz);
    this.key.position.set(this.cx, 0, this.cz).addScaledVector(this.world!.sun, 30);
    this.key.target.position.set(this.cx, 0, this.cz);
    this.post ??= new ArenaPost(renderer, this.scene, this.camera);
    this.post.punch = Math.max(this.post.punch, this.punch);
    this.post.warp = Math.max(this.post.warp, this.warp);
    this.post.render(dt, calm);
  }

  dispose(): void {
    this.alive = false;
    this.post?.dispose();
    for (const list of this.rigs.values()) for (const r of list) r.dispose();
    this.stone.dispose();
    this.fx.dispose();
    for (const shadow of this.shadows) shadow?.dispose();
    for (const hero of this.heroes) hero?.dispose();
    this.world?.dispose();
    this.key.shadow.dispose();
    this.scene.clear();
  }
}
