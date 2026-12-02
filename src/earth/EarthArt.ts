import * as THREE from 'three';
import { addOutline, buildGrass, buildTerrain, buildWaterMaterial, getGlowTexture, glowSprite, toon, valueNoise, type Windy } from '../overworld/IslandArt';
import {
  DESERT, DESERT_HOUSES, DUNES, EARTH_R, HOUSES, LANDMARKS, MONASTERY, MOUNTAINS, OASIS, PALACE, RIVER, ROADS, SNOW, SNOW_HOUSES, SOLIDS, SPAWNS, STALLS, WALLS,
  isWater, terrainAt, terrainWeight, type Terrain,
} from './EarthMap';
import type { EarthThing, ThingKind } from './EarthThing';
import { rule5D, rule6D, TRAIL_N, type Rule } from './dims';
import type { Look, StaticPose, ThingPose } from './dims/looks/Look';
import type { P } from './SiddhiEvent';
import { Ice, Pot } from './things/objects';
import type { HumanAssets } from '../entities/HumanCharacter';
import { RiggedPerson, motionFor } from './EarthHumans';

/** The village of Earth in the island's toon style: ground, river, buildings, one small figure per thing, and the procedural playback of each reaction. */

const ANIM_D = 1.6; // matches EarthThing's animation length
const LINE_SECONDS = 2.5;
const PEOPLE: Partial<Record<ThingKind, { robe: number; hair: number; s: number }>> = {
  tara: { robe: 0xe0457a, hair: 0x1a1010, s: 1 },
  child: { robe: 0xf2c14e, hair: 0x2a1a12, s: 0.62 },
  villager: { robe: 0x4aa3a0, hair: 0x2a1a12, s: 1 },
  potter: { robe: 0xb8643a, hair: 0x3a2a20, s: 1 },
  priest: { robe: 0xf4efe0, hair: 0xe8e8e8, s: 1.05 },
  fisherman: { robe: 0x3f6fb5, hair: 0x2a1a12, s: 1 },
};
const ROBES = [0x4aa3a0, 0xc9573f, 0x8a6fc2, 0x5f9e45];
const LINE_Y: Partial<Record<ThingKind, number>> = { tree: 16, kite: 6, bird: 1.6, cow: 2, goat: 1.6, dog: 1.3, child: 1.8, boat: 2.4 };
const PATHS = ROADS;
const FLAKE_BOX = 60;
const FLAKE_H = 22;
/** Robes by terrain: village cottons, desert saffron and indigo, mountain wool. */
const ROBES_BY: Record<Terrain, number[]> = {
  village: ROBES,
  desert: [0xf2a33a, 0x3a4fa0, 0xf4efe0, 0xc9573f, 0xe0457a],
  snow: [0x7a2a2a, 0x4a5a7a, 0x6a4a30, 0x8a3a5a],
};
function robeOf(kind: ThingKind, idx: number, land: Terrain): number {
  const palette = ROBES_BY[land];
  if (kind === 'priest' && land === 'snow') return 0x8a1f2a; // a monk's maroon
  return kind === 'villager' || (kind === 'child' && land !== 'village') ? palette[idx % palette.length] : PEOPLE[kind]!.robe;
}
/** Rigged heights, in the village's units (its doors and pots are built for people about this tall, as the 3D stage's ~2 m human). */
const RIG_HEIGHT: Partial<Record<ThingKind, number>> = { tara: 1.95, child: 1.4, villager: 2.1, potter: 2.05, priest: 2.15, fisherman: 2.1 };
const SAND = new THREE.Color(0xe8c98a);
const SAND_DARK = new THREE.Color(0xd4a862);
const SAND_ROAD = new THREE.Color(0xc0935a);
const SNOW_C = new THREE.Color(0xf4f8ff);
const SNOW_SHADE = new THREE.Color(0xcfdcee);
const SNOW_ROAD = new THREE.Color(0xa9b3bf);
const tmpC = new THREE.Color();
/** Sand dunes and snowfields laid over the village grass, by how far into each city a spot is. */
function tintTerrain(x: number, z: number, c: THREE.Color, onPath: number): void {
  const wd = terrainWeight(DESERT, x, z);
  if (wd > 0) {
    const ripple = Math.sin(x * 0.55 + z * 0.2 + valueNoise(x * 0.08, z * 0.08) * 6) * 0.5 + 0.5;
    tmpC.copy(SAND).lerp(SAND_DARK, ripple * 0.55 + valueNoise(x * 0.3, z * 0.3) * 0.25);
    if (onPath > 0) tmpC.lerp(SAND_ROAD, onPath);
    c.lerp(tmpC, wd);
  }
  const ws = terrainWeight(SNOW, x, z);
  if (ws > 0) {
    tmpC.copy(SNOW_C).lerp(SNOW_SHADE, valueNoise(x * 0.12, z * 0.12) * 0.8);
    if (onPath > 0) tmpC.lerp(SNOW_ROAD, onPath * 0.8);
    c.lerp(tmpC, ws);
  }
}

interface Rec {
  g: THREE.Group;
  body: THREE.Group;
  glow: THREE.Sprite;
  ring: THREE.Mesh;
  y0: number;
  phase: number;
  heading: number;
  idx: number;
  /** Per-rec copies of the body's materials, so one thing's opacity never touches another's. */
  mats: THREE.Material[];
  /** Each clone's own opacity and transparency, which a look's opacity multiplies. */
  base: { op: number; tr: boolean }[];
  op: number;
  /** Its ink outline hulls (shared opaque material): hidden while it is faded. */
  hulls: THREE.Object3D[];
  pa: ThingPose;
  pb: ThingPose;
  blob: THREE.Mesh | null;
  /** 6D: two more versions of this thing, made on the first 6D entry. */
  ghosts: Ghost[] | null;
  /** 5D: its trail sprites, made on the first 5D entry (living things only). */
  trail: THREE.Sprite[] | null;
  /** A tree's leafy crown (indices into mats, and their ink hulls): see-through while it would hide the hero. */
  canopy: { mats: number[]; hulls: THREE.Object3D[]; r: number; /** −1 until first posed */ now: number } | null;
  /** The toon figure (hidden once a rigged human stands in for it). */
  fig: THREE.Object3D;
  /** People: the rigged, animated human, once the model has loaded. */
  rig: RiggedPerson | null;
  /** Where it stood last frame (for its walking speed) and which way it faces. */
  lastX: number;
  lastZ: number;
  yaw: number;
}
interface Ghost { g: THREE.Group; mats: THREE.Material[]; base: { op: number; tr: boolean }[]; op: number; hulls: THREE.Object3D[] }
interface Line { sprite: THREE.Sprite; thing: EarthThing; t: number; h: number }

const newPose = (): ThingPose => ({ x: 0, y: 0, z: 0, scale: 1, opacity: 1, visible: true });
const lerp = (x: number, y: number, k: number): number => x + (y - x) * k;
const smooth = (u: number): number => u * u * (3 - 2 * u);

export class EarthArt {
  private group = new THREE.Group();
  /** Ground, river, buildings and grass: everything a look may flatten. */
  private statics = new THREE.Group();
  private from: Look | null = null;
  private to: Look | null = null;
  private k = 1;
  private sa: StaticPose = { sx: 1, sy: 1, sz: 1, ox: 0, oz: 0, opacity: 1 };
  private sb: StaticPose = { sx: 1, sy: 1, sz: 1, ox: 0, oz: 0, opacity: 1 };
  /** 0D: the hero as a point of light. Kept small: the 0D camera stands only a few steps away. */
  private heroGlow = glowSprite(0xfff4c0, 2.2, 0);
  private recs = new Map<EarthThing, Rec>();
  private lines: Line[] = [];
  private waters: (THREE.ShaderMaterial & Windy)[] = [];
  private grass: (THREE.InstancedMesh & Windy) | null = null;
  private applied = 3; // the look whose state toggles (glassy river, blue lamps, glow points) are on
  private points = false;
  private glassed: { deep: THREE.Color; shallow: THREE.Color; deep0: THREE.Color; shallow0: THREE.Color } | null = null;
  private lamps: { m: THREE.MeshToonMaterial; c: THREE.Color; e: THREE.Color }[] | null = null;
  private fade: { mats: THREE.Material[]; base: { op: number; tr: boolean }[]; hide: THREE.Object3D[]; hidden: THREE.Object3D[]; hiding: boolean; op: number } | null = null;
  private trailsOn = false;
  private ghostsOn = false;
  private trailsMade = false;
  private ghostsMade = false;
  private rainbow = false;
  private rainbowMats: { mat: THREE.MeshToonMaterial | THREE.MeshBasicMaterial; base: number; arc: boolean }[] = [];
  private arch = new THREE.Group();
  private mats = new Map<number, THREE.MeshToonMaterial>();
  private blobMat = new THREE.MeshBasicMaterial({ color: 0x0b2a10, transparent: true, opacity: 0.28, depthWrite: false });
  private blobGeo = new THREE.CircleGeometry(0.5, 14);
  private ringGeo = new THREE.RingGeometry(0.9, 1, 32);

  constructor(private root: THREE.Object3D) {}

  private m(color: number): THREE.MeshToonMaterial {
    let x = this.mats.get(color);
    if (!x) this.mats.set(color, (x = toon(color)));
    return x;
  }

  private box(w: number, h: number, d: number, color: number, x: number, y: number, z: number, parent: THREE.Object3D = this.group): THREE.Mesh {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.m(color));
    b.position.set(x, y, z);
    parent.add(b);
    return b;
  }

  build(things: EarthThing[]): void {
    const g = this.group;
    this.root.add(g);
    g.add(new THREE.HemisphereLight(0xcfe8ff, 0x6a8a4a, 1.1));
    const sun = new THREE.DirectionalLight(0xfff1d0, 1.6);
    sun.position.set(30, 50, 20);
    g.add(sun);

    // outlined village first, so the ground, water and grass stay un-inked
    this.buildVillage();
    this.buildDesert();
    this.buildSnow();
    this.buildRainbowArch();
    addOutline(g, 0.035);

    // ground, sea and river
    g.add(
      buildTerrain({
        radius: EARTH_R,
        paths: PATHS,
        density: 1.3,
        tint: tintTerrain,
        waterDistance: (x, z) => (isWater(x, z) ? 0 : Math.min(z < RIVER.zFrom ? RIVER.zFrom - z : z - RIVER.zTo, Math.hypot(x - OASIS.x, z - OASIS.z) - OASIS.r)),
      })
    );
    const addWater = (geo: THREE.BufferGeometry, mat: THREE.ShaderMaterial & Windy, y: number): void => {
      geo.rotateX(-Math.PI / 2);
      const w = new THREE.Mesh(geo, mat);
      w.position.y = y;
      g.add(w);
      this.waters.push(mat);
    };
    addWater(new THREE.PlaneGeometry(700, 700), buildWaterMaterial({ mode: 'sea', shape: [EARTH_R + 4.4] }), -0.78);
    this.sea = g.children[g.children.length - 1];
    const R = EARTH_R + 0.9;
    const xs = Math.sqrt(R * R - RIVER.zTo * RIVER.zTo);
    const xn = Math.sqrt(R * R - RIVER.zFrom * RIVER.zFrom);
    const shape = new THREE.Shape();
    // shape y is -z once rotated flat
    shape.moveTo(-xs, -RIVER.zTo);
    shape.lineTo(xs, -RIVER.zTo);
    shape.lineTo(xn, -RIVER.zFrom);
    shape.lineTo(-xn, -RIVER.zFrom);
    addWater(new THREE.ShapeGeometry(shape), buildWaterMaterial({ mode: 'river', shape: [RIVER.zFrom, RIVER.zTo, 1e4, 1e4, 0] }), 0.04);

    // swaying grass, away from paths, river and the tree
    // thick in the village, thinner on the wild land between the cities, none on sand or snow
    this.grass = buildGrass(70000, () => {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * (Math.random() < 0.45 ? 70 : EARTH_R - 1);
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      if (isWater(x, z) || Math.hypot(x, z) < 3.5 || terrainAt(x, z) !== 'village') return null;
      for (const [x0, z0, x1, z1] of PATHS) {
        const dx = x1 - x0;
        const dz = z1 - z0;
        const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
        if (Math.hypot(x - (x0 + dx * t), z - (z0 + dz * t)) < 1.15) return null;
      }
      return [x, z];
    });
    g.add(this.grass);

    // everything so far except the lights is the static village
    for (const c of g.children.slice()) if (!(c as THREE.Light).isLight) this.statics.add(c);
    g.add(this.statics, this.heroGlow);
    this.buildSnowfall();
    this.heroGlow.visible = false;

    for (const t of things) this.addThing(t);
  }

  private buildVillage(): void {
    const g = this.group;
    // walls (market lane and temple court)
    for (const w of WALLS) {
      const len = Math.hypot(w.x1 - w.x0, w.z1 - w.z0);
      const b = this.box(len, 2.4, 0.5, 0xe8d9b0, (w.x0 + w.x1) / 2, 1.2, (w.z0 + w.z1) / 2);
      b.rotation.y = -Math.atan2(w.z1 - w.z0, w.x1 - w.x0);
      this.box(len + 0.2, 0.25, 0.7, 0xc9573f, (w.x0 + w.x1) / 2, 2.5, (w.z0 + w.z1) / 2).rotation.y = b.rotation.y;
    }
    // pillars on every wall corner
    for (const s of SOLIDS) {
      if (Math.abs(s.x) <= 10 && s.z < -26 && s.z > -38) this.box(0.9, 3.4, 0.9, 0xf0e2bd, s.x, 1.7, s.z);
      else if (s.x >= 30 && s.x <= 40 && Math.abs(s.z) === 6) this.box(0.7, 3, 0.7, 0x8a5a2a, s.x, 1.5, s.z);
    }
    // market: striped awning over the lane, stalls with cloth canopies
    this.box(10.8, 0.2, 12.8, 0xd94f3a, 35, 3.2, 0);
    const stall = (x: number, z: number, cloth: number): void => {
      this.box(2.4, 0.9, 1.2, 0x8a5a2a, x, 0.45, z);
      this.box(2.8, 0.15, 1.6, cloth, x, 2, z);
      for (const sx of [-1.2, 1.2]) this.box(0.12, 2, 0.12, 0x6a4a22, x + sx, 1, z);
      this.box(0.6, 0.3, 0.4, 0xf0a030, x - 0.6, 1.05, z);
      this.box(0.6, 0.3, 0.4, 0xd94f3a, x + 0.5, 1.05, z);
    };
    const cloths = [0xf2c14e, 0x4aa3a0, 0xe0457a, 0x8a6fc2];
    STALLS.forEach(([x, z], i) => stall(x, z, cloths[i]));
    // temple: plinth, sanctum, stacked shikhara spire and steps
    const T = LANDMARKS[2].at;
    this.box(13.4, 0.5, 9.4, 0xcfc6ad, T.x, 0.25, T.z);
    this.box(6, 4, 5, 0xf0e2bd, T.x, 2.5, T.z - 1.5);
    for (let i = 0; i < 4; i++) this.box(5 - i * 1.1, 1.1, 4.2 - i * 0.9, i % 2 ? 0xf0e2bd : 0xe39a3a, T.x, 5.6 + i * 1.05, T.z - 1.5);
    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.2, 8), toon(0xffcf4a, { emissive: 0xc08a10, emissiveIntensity: 0.4 }));
    finial.position.set(T.x, 10.5, T.z - 1.5);
    g.add(finial);
    for (let i = 0; i < 3; i++) this.box(5 - i * 0.6, 0.25, 1, 0xcfc6ad, T.x, 0.6 + i * 0.25, T.z + 5.4 - i * 0.55);
    // ghat: steps down to the river
    const G = LANDMARKS[3].at;
    for (let i = 0; i < 4; i++) this.box(9, 0.2 + (3 - i) * 0.16, 1.4, 0xc9bfa5, G.x, (0.2 + (3 - i) * 0.16) / 2, RIVER.zFrom - 5.6 + i * 1.4);
    // hill with its boulders (they are things)
    const H = LANDMARKS[5].at;
    const hill = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 10, 0.9, 20), this.m(0x7fae4a));
    hill.position.set(H.x, 0.1, H.z);
    g.add(hill);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(4, 6, 0.8, 16), this.m(0x93be58));
    top.position.set(H.x, 0.7, H.z);
    g.add(top);
    // round mud-and-thatch houses on the outskirts
    HOUSES.forEach(([x, z], i) => {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, 2.4, 14), this.m(i % 2 ? 0xd9b98a : 0xe8cfa0));
      body.position.set(x, 1.2, z);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.4, 14), this.m(0xb0803c));
      roof.position.set(x, 3.6, z);
      this.box(0.9, 1.5, 0.2, 0x6a4a22, x, 0.75, z + 2.55);
      g.add(body, roof);
    });
  }

  /** Marupur: sandstone houses with flat roofs, a domed palace, the oasis, dunes, rocks and cacti. */
  private buildDesert(): void {
    const g = this.group;
    DESERT_HOUSES.forEach(([x, z], i) => {
      const c = i % 2 ? 0xe2b878 : 0xd9a868;
      this.box(5, 3.4, 5, c, x, 1.7, z);
      this.box(5.4, 0.35, 5.4, 0xc89452, x, 3.55, z); // the parapet
      this.box(1, 1.8, 0.2, 0x6a4a22, x, 0.9, z + 2.55);
      for (const wx of [-1.5, 1.5]) this.box(0.6, 0.6, 0.15, 0x3a2a1a, x + wx, 2.3, z + 2.53);
      if (i % 3 === 0) {
        const dome = new THREE.Mesh(new THREE.SphereGeometry(1.4, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), this.m(0xf4efe0));
        dome.position.set(x, 3.7, z);
        g.add(dome);
      }
    });
    // the palace: a broad base, a white dome, four towers
    const P = PALACE;
    this.box(9.4, 5, 9.4, 0xe8b870, P.x, 2.5, P.z);
    this.box(9.8, 0.4, 9.8, 0xc89452, P.x, 5.2, P.z);
    this.box(6, 2.4, 6, 0xf0c886, P.x, 6.4, P.z);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), this.m(0xf4efe0));
    dome.position.set(P.x, 7.6, P.z);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.4, 8), toon(0xffcf4a, { emissive: 0xc08a10, emissiveIntensity: 0.4 }));
    tip.position.set(P.x, 11.2, P.z);
    g.add(dome, tip);
    for (const tx of [-1, 1]) for (const tz of [-1, 1]) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 7.5, 10), this.m(0xe2b878));
      tower.position.set(P.x + tx * 4.4, 3.75, P.z + tz * 4.4);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), this.m(0xf4efe0));
      cap.position.set(P.x + tx * 4.4, 7.5, P.z + tz * 4.4);
      g.add(tower, cap);
    }
    this.box(2, 3, 0.3, 0x6a3a1a, P.x - 4.75, 1.5, P.z).rotation.y = Math.PI / 2; // the gate, facing the oasis
    // the oasis: still water ringed with darker sand
    const ring = new THREE.Mesh(new THREE.CircleGeometry(OASIS.r + 1.1, 28), this.m(0xc8a060));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(OASIS.x, 0.03, OASIS.z);
    ring.userData.noOutline = true;
    const pool = new THREE.Mesh(new THREE.CircleGeometry(OASIS.r, 28), toon(0x2f9fd0, { emissive: 0x0f4f7a, emissiveIntensity: 0.25 }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(OASIS.x, 0.06, OASIS.z);
    pool.userData.noOutline = true;
    g.add(ring, pool);
    for (const [x, z, r] of DUNES) {
      const dune = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 10), this.m(0xe3bf7a));
      dune.scale.set(1.5, 0.32, 1);
      dune.position.set(x, -0.2, z);
      dune.userData.noOutline = true;
      g.add(dune);
    }
    // small rocks and cacti on the sand, clear of the roads and houses
    this.scatter(DESERT.at.x, DESERT.at.z, 24, 44, 26, (x, z, i) => {
      if (i % 3 === 0) {
        const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 + (i % 4) * 0.15, 0), this.m(0xc98a52));
        r.position.set(x, 0.25, z);
        r.scale.y = 0.6;
        g.add(r);
      } else {
        this.box(0.35, 1.2 + (i % 3) * 0.3, 0.35, 0x4f9a4a, x, 0.6, z);
        this.box(0.25, 0.5, 0.25, 0x4f9a4a, x + 0.3, 0.9, z);
      }
    });
  }

  /** Himgiri: stone houses under steep snowy roofs, the monastery with prayer flags, the peaks behind, pines. */
  private buildSnow(): void {
    const g = this.group;
    SNOW_HOUSES.forEach(([x, z], i) => {
      this.box(4.4, 2.8, 4.4, i % 2 ? 0x9a9a96 : 0x8a8f96, x, 1.4, z);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.7, 2.8, 4), this.m(0xf4f8ff));
      roof.position.set(x, 4.2, z);
      roof.rotation.y = Math.PI / 4;
      g.add(roof);
      this.box(0.9, 1.6, 0.2, 0x5a3a22, x, 0.8, z + 2.25);
      this.box(0.5, 1.4, 0.5, 0x6a6a66, x + 1.2, 4.6, z - 0.8); // chimney
    });
    const M = MONASTERY;
    this.box(10, 6, 9, 0xf4f0e6, M.x, 3, M.z);
    this.box(10.3, 1, 9.3, 0x8a1f2a, M.x, 6.3, M.z);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(6.6, 3, 4), this.m(0xe0a830));
    roof.position.set(M.x, 8.3, M.z);
    roof.rotation.y = Math.PI / 4;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.6, 8), toon(0xffcf4a, { emissive: 0xc08a10, emissiveIntensity: 0.4 }));
    tip.position.set(M.x, 10.6, M.z);
    g.add(roof, tip);
    for (let i = 0; i < 3; i++) this.box(4.4 - i * 0.6, 0.3, 1, 0xd8d4cc, M.x, 0.15 + i * 0.3, M.z + 5 - i * 0.6);
    this.box(1.6, 2.4, 0.2, 0x8a1f2a, M.x, 1.2, M.z + 4.55);
    // prayer flags strung between two poles before the monastery
    const flagCols = [0x3a6fd0, 0xf4f8ff, 0xd94f3a, 0x4fae3e, 0xf2c14e];
    for (const px of [-12, 12]) this.box(0.15, 4.5, 0.15, 0x6a4a22, M.x + px, 2.25, M.z + 7);
    for (let i = 0; i < 20; i++) {
      const u = i / 19;
      const sag = Math.sin(u * Math.PI) * 0.9;
      const f = this.box(0.6, 0.7, 0.04, flagCols[i % 5], M.x - 11.5 + u * 23, 4 - sag, M.z + 7);
      f.userData.noOutline = true;
    }
    // the peaks: grey rock with snow on top
    for (const [x, z, r] of MOUNTAINS) {
      const h = r * 2.4;
      const rock = new THREE.Mesh(new THREE.ConeGeometry(r * 1.15, h, 7), this.m(0x7f8fa6));
      rock.position.set(x, h / 2 - 0.5, z);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.55, h * 0.48, 7), this.m(0xf4f8ff));
      cap.position.set(x, h - 0.5 - h * 0.24 + 0.05, z);
      g.add(rock, cap);
    }
    // pines all round the city, clear of the roads and houses
    this.scatter(SNOW.at.x, SNOW.at.z, 22, 42, 30, (x, z, i) => {
      const o = new THREE.Group();
      o.position.set(x, 0, z);
      this.pine(o, 0.8 + (i % 4) * 0.15);
      g.add(o);
    });
  }

  private buildSnowfall(): void {
    const N = 1400;
    const base = (this.flakeBase = new Float32Array(N * 3));
    for (let i = 0; i < N; i++) {
      base[i * 3] = Math.random() * FLAKE_BOX;
      base[i * 3 + 1] = Math.random() * FLAKE_H;
      base[i * 3 + 2] = Math.random() * FLAKE_BOX;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, transparent: true, opacity: 0, depthWrite: false });
    this.flakes = new THREE.Points(geo, mat);
    this.flakes.frustumCulled = false;
    this.flakes.visible = false;
    this.group.add(this.flakes);
  }

  /** Flakes fall and drift, wrapped into a box about the hero; only where it snows, and only in the walking views. */
  private updateSnowfall(dt: number, elapsed: number, hero: P): void {
    const f = this.flakes;
    const base = this.flakeBase;
    if (!f || !base) return;
    const w = terrainWeight(SNOW, hero.x, hero.z) * (this.to?.camera === 'follow' && this.to.dim !== 11 ? 1 : 0);
    f.visible = w > 0.02;
    if (!f.visible) return;
    (f.material as THREE.PointsMaterial).opacity = 0.9 * w;
    const pos = (f.geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
    const half = FLAKE_BOX / 2;
    const fall = dt * 2.2;
    for (let i = 0; i < base.length; i += 3) {
      let y = base[i + 1] - fall;
      if (y < 0) y += FLAKE_H;
      base[i + 1] = y;
      const sway = Math.sin(elapsed * 0.8 + i) * 0.6;
      // world-anchored: each flake keeps its place on the ground as the hero walks through
      pos[i] = hero.x + ((((base[i] + sway - hero.x) % FLAKE_BOX) + FLAKE_BOX) % FLAKE_BOX) - half;
      pos[i + 1] = y;
      pos[i + 2] = hero.z + ((((base[i + 2] - hero.z) % FLAKE_BOX) + FLAKE_BOX) % FLAKE_BOX) - half;
    }
    f.geometry.getAttribute('position').needsUpdate = true;
  }

  /**
   * `n` decorations in a ring (rMin–rMax) about a centre, on a fixed pattern so every visit looks the same,
   * skipping spots on a road, in water or by anything solid.
   */
  private scatter(cx: number, cz: number, rMin: number, rMax: number, n: number, put: (x: number, z: number, i: number) => void): void {
    let placed = 0;
    for (let i = 0; placed < n && i < n * 6; i++) {
      const a = i * 2.399963; // the golden angle
      const r = rMin + ((i * 0.618034) % 1) * (rMax - rMin);
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      if (x * x + z * z > (EARTH_R - 3) ** 2 || isWater(x, z)) continue;
      if (SOLIDS.some((o) => Math.hypot(x - o.x, z - o.z) < o.r + 1.5)) continue;
      if (SPAWNS.some((o) => Math.hypot(x - o.at.x, z - o.at.z) < 2.5)) continue;
      if (PATHS.some(([x0, z0, x1, z1]) => {
        const dx = x1 - x0;
        const dz = z1 - z0;
        const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
        return Math.hypot(x - (x0 + dx * t), z - (z0 + dz * t)) < 2.2;
      })) continue;
      put(x, z, placed++);
    }
  }

  private buildRainbowArch(): void {
    const cols = [0xff4a4a, 0xff9a3a, 0xffe14a, 0x5fd05a, 0x4aa8ff, 0x8a5aff];
    cols.forEach((c, i) => {
      const mat = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.65, depthWrite: false });
      const band = new THREE.Mesh(new THREE.TorusGeometry(20 + i * 0.9, 0.45, 6, 48, Math.PI), mat);
      this.arch.add(band);
      this.rainbowMats.push({ mat, base: c, arc: true });
    });
    this.arch.position.set(0, -1, -8);
    this.arch.visible = false;
    this.group.add(this.arch);
  }

  // ───────────── figures ─────────────

  private person(kind: ThingKind, idx: number, land: Terrain): THREE.Group {
    const spec = PEOPLE[kind]!;
    const robe = robeOf(kind, idx, land);
    const p = new THREE.Group();
    const skin = this.m(0xd29a6a);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.36, 0.95, 10), this.m(robe));
    body.position.y = 0.48;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 10), skin);
    head.position.y = 1.2;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.285, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), this.m(spec.hair));
    hair.position.y = 1.23;
    hair.rotation.x = -0.3;
    const eyeMat = this.eyeMat();
    for (const x of [-0.09, 0.09]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), eyeMat);
      e.position.set(x, 1.19, 0.24);
      e.userData.noOutline = true;
      p.add(e);
    }
    p.add(body, head, hair);
    if (kind === 'fisherman') {
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.3, 12), this.m(0xe0c070));
      hat.position.y = 1.5;
      p.add(hat);
    } else if (kind === 'tara') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), this.m(spec.hair));
      bun.position.set(0, 1.5, -0.1);
      p.add(bun);
      for (const s of [-1, 1]) this.box(0.16, 0.7, 0.2, 0xffd24a, s * 0.34, 0.62, 0, p);
    } else if (kind === 'priest') {
      this.box(0.5, 0.12, 0.3, land === 'snow' ? 0xf2c14e : 0xe39a3a, 0, 0.85, 0.25, p).rotation.z = -0.5;
    } else if (kind === 'potter') {
      const pot = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), this.m(0xc9573f));
      pot.position.set(0.4, 0.5, 0.2);
      p.add(pot);
    }
    if (land === 'desert' && kind !== 'tara' && kind !== 'priest' && idx % 2 === 0) {
      // a bright turban against the sun
      const turban = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.27, 0.22, 12), this.m([0xd94f3a, 0xf2c14e, 0xf4efe0, 0x3a4fa0][idx % 4]));
      turban.position.y = 1.42;
      p.add(turban);
    } else if (land === 'snow' && kind !== 'priest') {
      // a wool cap with a bobble
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), this.m([0xd94f3a, 0x3f6fb5, 0xf2c14e][idx % 3]));
      cap.position.y = 1.26;
      const bob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), this.m(0xf4f8ff));
      bob.position.y = 1.58;
      p.add(cap, bob);
    }
    p.scale.setScalar(spec.s);
    return p;
  }

  private eyeMatCache: THREE.MeshBasicMaterial | null = null;
  private eyeMat(): THREE.MeshBasicMaterial {
    return (this.eyeMatCache ??= new THREE.MeshBasicMaterial({ color: 0x1a1208 }));
  }

  private animal(kind: ThingKind, land: Terrain): THREE.Group {
    const a = new THREE.Group();
    if (kind === 'cow' && land === 'desert') return this.camel(a);
    if (kind === 'cow' && land === 'snow') return this.yak(a);
    if (kind === 'goat' && land === 'snow') {
      // a mountain goat in thick white wool
      this.box(0.85, 0.5, 0.5, 0xf2f2ee, 0, 0.6, 0, a);
      this.box(0.3, 0.28, 0.3, 0xe0dcd0, 0.5, 0.82, 0, a).rotation.z = -0.2;
      for (const lx of [-1, 1]) for (const lz of [-1, 1]) this.box(0.1, 0.4, 0.1, 0x4a3a30, lx * 0.3, 0.2, lz * 0.16, a);
      for (const sz of [-1, 1]) this.box(0.06, 0.3, 0.06, 0x6a5a4a, 0.5, 1.05, sz * 0.1, a).rotation.z = 0.5;
      return a;
    }
    const spec = { cow: [0xf4f0e6, 1.3, 0.7, 0.55], goat: [0xcfc6b0, 0.8, 0.45, 0.4], dog: [0xc99a5a, 0.6, 0.3, 0.28] }[kind as 'cow' | 'goat' | 'dog'];
    if (kind === 'bird') {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), this.m(0x4a8fe0));
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 6), this.m(0xf0a030));
      beak.rotation.x = Math.PI / 2;
      beak.position.z = 0.26;
      b.scale.z = 1.3;
      const tail = this.box(0.16, 0.05, 0.3, 0x2f6fb8, 0, 0, -0.3, a);
      tail.rotation.x = 0.3;
      a.add(b, beak);
      a.position.y = 0;
      return a;
    }
    const [c, L, H, W] = spec;
    this.box(L, H * 0.8, W, c, 0, H * 0.5 + 0.35, 0, a);
    if (kind === 'cow') {
      this.box(0.5, 0.35, 0.56, 0x6a4a30, -0.1, H * 0.5 + 0.55, 0, a);
      for (const s of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.25, 6), this.m(0xf0e2bd));
        horn.position.set(L / 2 + 0.2, H + 0.75, s * 0.2);
        a.add(horn);
      }
    }
    const head = this.box(H * 0.55, H * 0.5, W * 0.7, kind === 'cow' ? 0xe8e2d4 : c, L / 2 + 0.15, H * 0.5 + 0.55, 0, a);
    head.rotation.z = -0.2;
    for (const lx of [-1, 1]) for (const lz of [-1, 1]) this.box(0.12, 0.4, 0.12, kind === 'dog' ? 0x8a5a2a : 0x4a3a30, lx * L * 0.35, 0.2, lz * W * 0.32, a);
    if (kind === 'dog') this.box(0.3, 0.08, 0.08, 0x8a5a2a, -L / 2 - 0.1, 0.9 * H + 0.3, 0, a).rotation.z = 0.7;
    return a;
  }

  /** Marupur's cows are camels: long legs, a hump and a curved neck. */
  private camel(a: THREE.Group): THREE.Group {
    const tan = 0xd2a868;
    this.box(1.5, 0.6, 0.6, tan, 0, 1.45, 0, a);
    const hump = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), this.m(0xc89a5a));
    hump.scale.set(1.1, 0.8, 0.9);
    hump.position.set(-0.05, 1.8, 0);
    a.add(hump);
    this.box(0.3, 0.9, 0.3, tan, 0.85, 1.95, 0, a).rotation.z = -0.35;
    this.box(0.55, 0.3, 0.3, tan, 1.15, 2.4, 0, a);
    for (const lx of [-1, 1]) for (const lz of [-1, 1]) this.box(0.13, 1.15, 0.13, 0xb8905a, lx * 0.55, 0.58, lz * 0.2, a);
    this.box(0.9, 0.08, 0.66, 0xd94f3a, 0, 1.8, 0, a); // a saddle blanket
    return a;
  }

  /** Himgiri's cows are yaks: dark, shaggy, with wide pale horns. */
  private yak(a: THREE.Group): THREE.Group {
    this.box(1.5, 0.85, 0.8, 0x3a2e28, 0, 0.95, 0, a);
    this.box(1.3, 0.35, 0.95, 0x2e241f, 0, 0.55, 0, a); // the long skirt of hair
    this.box(0.5, 0.55, 0.55, 0x2e241f, 0.85, 1.05, 0, a);
    for (const sz of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.45, 6), this.m(0xf0e2bd));
      horn.position.set(0.95, 1.4, sz * 0.32);
      horn.rotation.x = sz * 0.9;
      a.add(horn);
    }
    for (const lx of [-1, 1]) for (const lz of [-1, 1]) this.box(0.15, 0.4, 0.15, 0x1f1814, lx * 0.5, 0.2, lz * 0.28, a);
    return a;
  }

  private palm(o: THREE.Group): void {
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 1.1, 8), this.m(i % 2 ? 0x8a6a40 : 0x9a7a4c));
      seg.position.set(Math.sin(i * 0.25) * 0.5, 0.55 + i * 1.05, 0);
      seg.rotation.z = -0.12;
      seg.userData.canopy = true; // a palm is all trunk: the whole tree clears the view
      o.add(seg);
    }
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const frond = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.55), this.m(i % 2 ? 0x3f9a3a : 0x4fae3e));
      frond.userData.canopy = true;
      frond.geometry.translate(1.3, 0, 0);
      frond.position.set(0.9, 6.6, 0);
      frond.rotation.set(0, a, -0.45);
      o.add(frond);
    }
    for (let i = 0; i < 3; i++) {
      const nut = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), this.m(0x6a4a22));
      nut.position.set(0.9 + Math.cos(i * 2.1) * 0.3, 6.3, Math.sin(i * 2.1) * 0.3);
      nut.userData.canopy = true;
      o.add(nut);
    }
  }

  private pine(o: THREE.Group, scale = 1): void {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * scale, 0.3 * scale, 1.4 * scale, 8), this.m(0x5a3a22));
    trunk.position.y = 0.7 * scale;
    o.add(trunk);
    for (let i = 0; i < 3; i++) {
      const r = (1.9 - i * 0.5) * scale;
      const tier = new THREE.Mesh(new THREE.ConeGeometry(r, 2 * scale, 9), this.m(0x2f6a48));
      tier.position.y = (2 + i * 1.25) * scale;
      tier.userData.canopy = true;
      const snow = new THREE.Mesh(new THREE.ConeGeometry(r * 0.55, 0.9 * scale, 9), this.m(0xf4f8ff));
      snow.position.y = (2.6 + i * 1.25) * scale;
      snow.userData.canopy = true;
      o.add(tier, snow);
    }
  }

  private mango(): THREE.Group {
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 9, 12), this.m(0x7a5230));
    trunk.userData.canopy = true; // the whole great tree clears the view, not only its leaves
    trunk.position.y = 4.5;
    t.add(trunk);
    const leaf = [0x3f9a3a, 0x4fae3e, 0x2f8a40, 0x5cb845];
    const spots: [number, number, number, number][] = [[0, 12, 0, 6.5], [-5, 10.5, 2, 5], [5, 10.5, -2, 5], [1, 10, 5, 4.6], [-2, 10, -5, 4.6]];
    spots.forEach(([x, y, z, r], i) => {
      const mat = toon(leaf[i % leaf.length]);
      this.rainbowMats.push({ mat, base: leaf[i % leaf.length], arc: false });
      const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), mat);
      blob.userData.canopy = true;
      blob.position.set(x, y, z);
      t.add(blob);
    });
    const fruit = this.m(0xf0a030);
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4;
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), fruit);
      f.scale.y = 1.3;
      f.userData.canopy = true;
      f.position.set(Math.cos(a) * 5.4, 8.6 + (i % 3) * 0.7, Math.sin(a) * 5.4);
      t.add(f);
    }
    return t;
  }

  private figure(thing: EarthThing, idx: number): THREE.Group {
    const k = thing.kind;
    const land = terrainAt(thing.pos.x, thing.pos.z);
    if (PEOPLE[k]) return this.person(k, idx, land);
    if (k === 'cow' || k === 'goat' || k === 'dog' || k === 'bird') return this.animal(k, land);
    const o = new THREE.Group();
    switch (k) {
      case 'pot': {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), this.m(0xc9573f));
        b.position.y = 0.4;
        b.scale.y = 0.9;
        const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.25, 10), this.m(0xb0472f));
        neck.position.y = 0.85;
        o.add(b, neck);
        break;
      }
      case 'bell': {
        this.box(0.2, 2.2, 0.2, 0x6a4a22, -0.8, 1.1, 0, o);
        this.box(0.2, 2.2, 0.2, 0x6a4a22, 0.8, 1.1, 0, o);
        this.box(1.8, 0.18, 0.2, 0x6a4a22, 0, 2.2, 0, o);
        const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.5, 0.7, 12), toon(0xe6b030, { emissive: 0x8a6010, emissiveIntensity: 0.3 }));
        bell.position.y = 1.7;
        o.add(bell);
        break;
      }
      case 'lamp': {
        this.box(0.14, 1.8, 0.14, 0x4a3a30, 0, 0.9, 0, o);
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), toon(0xffe9a0, { emissive: 0xffb020, emissiveIntensity: 0.6 }));
        orb.position.y = 1.95;
        o.add(orb);
        break;
      }
      case 'boat': {
        const hull = this.box(2.6, 0.4, 1, 0x8a5a2a, 0, 0.15, 0, o);
        hull.scale.set(1, 1, 1);
        this.box(0.1, 1.6, 0.1, 0x6a4a22, 0, 1, 0, o);
        this.box(0.05, 1.1, 0.8, 0xf4efe0, 0.05, 1.1, 0, o);
        break;
      }
      case 'ice': {
        const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1.1, 0), toon(0xbfe8ff, { emissive: 0x5aa0d0, emissiveIntensity: 0.35 }));
        b.position.y = 0.9;
        o.add(b);
        if (land === 'snow') {
          // Himgiri's fountain, frozen in its stone basin
          const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.1, 0.6, 16, 1, true), toon(0x9aa2ad, { side: THREE.DoubleSide }));
          basin.position.y = 0.3;
          o.add(basin);
        }
        break;
      }
      case 'boulder': {
        const b = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5, 0), this.m(land === 'desert' ? 0xd79a5a : land === 'snow' ? 0x8f949c : 0x9d988f));
        b.position.y = 0.9;
        b.scale.y = 0.75;
        o.add(b);
        if (land === 'snow') {
          const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), this.m(0xf4f8ff));
          cap.position.y = 1.55;
          cap.scale.y = 0.35;
          o.add(cap);
        }
        break;
      }
      case 'well': {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.3, 1, 14, 1, true), toon(0xb8b0a0, { side: THREE.DoubleSide }));
        ring.position.y = 0.5;
        const water = new THREE.Mesh(new THREE.CircleGeometry(1.15, 14), new THREE.MeshBasicMaterial({ color: 0x1f6fc9 }));
        water.rotation.x = -Math.PI / 2;
        water.position.y = 0.6;
        water.userData.noOutline = true;
        o.add(ring, water);
        this.box(0.15, 2.2, 0.15, 0x6a4a22, -1.1, 1.1, 0, o);
        this.box(0.15, 2.2, 0.15, 0x6a4a22, 1.1, 1.1, 0, o);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(1.8, 0.9, 4), this.m(0xb0803c));
        roof.position.y = 2.6;
        roof.rotation.y = Math.PI / 4;
        o.add(roof);
        break;
      }
      case 'kite': {
        const k2 = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.1), toon(0xe0457a, { side: THREE.DoubleSide }));
        k2.position.y = 4;
        k2.rotation.z = Math.PI / 4;
        const tail = this.box(0.05, 1.2, 0.05, 0xf2c14e, 0, 3.0, 0, o);
        o.add(k2);
        tail.rotation.z = 0.2;
        break;
      }
      case 'flower': {
        if (land === 'desert') {
          // a cactus with one pink flower on top
          const cm = this.m(0x4f9a4a);
          const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 1.8, 10), cm);
          stem.position.y = 0.9;
          o.add(stem);
          for (const sx of [-1, 1]) {
            this.box(0.45, 0.22, 0.22, 0x4f9a4a, sx * 0.4, 0.9 + sx * 0.15, 0, o);
            this.box(0.22, 0.6, 0.22, 0x4f9a4a, sx * 0.6, 1.15 + sx * 0.15, 0, o);
          }
          const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), this.m(0xff6aa8));
          bloom.position.y = 1.85;
          o.add(bloom);
          break;
        }
        this.box(0.06, 0.6, 0.06, 0x3f9a3a, 0, 0.3, 0, o);
        const col = land === 'snow' ? 0x5aa0ff : [0xff6aa8, 0xffd24a, 0xffffff, 0xb07aff][idx % 4]; // blue poppies in the snow
        for (let i = 0; i < 5; i++) {
          const pt = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 6), this.m(col));
          pt.position.set(Math.cos(i * 1.256) * 0.18, 0.65, Math.sin(i * 1.256) * 0.18);
          o.add(pt);
        }
        const c = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 6), this.m(0xf0a030));
        c.position.y = 0.67;
        o.add(c);
        break;
      }
      default: {
        // tree: the one at the centre is the great mango
        if (Math.hypot(thing.pos.x, thing.pos.z) < 1) return this.mango();
        if (land === 'desert') {
          this.palm(o);
          break;
        }
        if (land === 'snow') {
          this.pine(o, 1.2);
          break;
        }
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 3, 8), this.m(0x7a5230));
        trunk.position.y = 1.5;
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.9, 1), this.m(0x4fae3e));
        crown.userData.canopy = true;
        crown.position.y = 4.2;
        o.add(trunk, crown);
      }
    }
    return o;
  }

  private addThing(thing: EarthThing): void {
    const idx = this.recs.size;
    const g = new THREE.Group();
    const body = new THREE.Group();
    const fig = this.figure(thing, idx);
    body.add(fig);
    fig.userData.fig = true;
    addOutline(body, 0.025);
    g.add(body);
    const alive = PEOPLE[thing.kind] || ['cow', 'goat', 'dog'].includes(thing.kind);
    if (alive) {
      const blob = new THREE.Mesh(this.blobGeo, this.blobMat);
      blob.rotation.x = -Math.PI / 2;
      blob.position.y = 0.03;
      blob.scale.setScalar(1 + thing.radius);
      g.add(blob);
    }
    const glow = glowSprite(0xffe9a0, 3, 0);
    glow.position.y = 1.2;
    glow.visible = false;
    const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.15;
    ring.visible = false;
    g.add(glow, ring);
    const y0 = thing.kind === 'bird' ? 1.1 : thing.kind === 'boat' ? -0.12 : 0;
    g.position.set(thing.pos.x, y0, thing.pos.z);
    this.group.add(g);
    const mats: THREE.Material[] = [];
    const base: { op: number; tr: boolean }[] = [];
    const hulls: THREE.Object3D[] = [];
    const canopy: Rec['canopy'] = thing.kind === 'tree' ? { mats: [], hulls: [], r: Math.hypot(thing.pos.x, thing.pos.z) < 1 ? 7.5 : 2.6, now: -1 } : null;
    body.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.userData.isOutline) {
        hulls.push(m);
        if (canopy && m.parent?.userData.canopy) canopy.hulls.push(m);
      }
      if (!m.isMesh || m.userData.isOutline || Array.isArray(m.material)) return;
      const was = m.material as THREE.MeshToonMaterial;
      mats.push((m.material = m.material.clone()));
      base.push({ op: m.material.opacity, tr: m.material.transparent });
      if (canopy && m.userData.canopy) canopy.mats.push(mats.length - 1);
      // the rainbow body recolours the clone, not the material it was cloned from
      for (const e of this.rainbowMats) if (e.mat === was) e.mat = m.material as THREE.MeshToonMaterial;
    });
    const blob = alive ? (g.children.find((c) => (c as THREE.Mesh).geometry === this.blobGeo) as THREE.Mesh) : null;
    this.recs.set(thing, { g, body, glow, ring, y0, phase: idx * 1.7, heading: idx * 2.4, idx, mats, base, op: 1, hulls, pa: newPose(), pb: newPose(), blob, ghosts: null, trail: null, canopy, fig, rig: null, lastX: thing.pos.x, lastZ: thing.pos.z, yaw: idx * 2.4 });
  }

  // ───────────── per frame ─────────────

  update(dt: number, elapsed: number, things: EarthThing[], hero: P, rule: Rule): void {
    this.dt = dt;
    for (const w of this.waters) w.update(elapsed, 0);
    this.grass?.update(elapsed, 0);
    this.poseStatics(hero, rule, elapsed);
    this.updateSnowfall(dt, elapsed, hero);
    for (const thing of things) {
      const r = this.recs.get(thing);
      if (r) this.pose(r, thing, hero, rule, elapsed);
    }
    this.drawGhosts(things);
    this.drawTrails(things);
    if (this.rainbow) {
      for (let i = 0; i < this.rainbowMats.length; i++) {
        const e = this.rainbowMats[i];
        e.mat.color.setHSL((elapsed * 0.15 + i * 0.12) % 1, 0.7, e.arc ? 0.55 : 0.5);
      }
    }
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i];
      l.t += dt;
      if (l.t >= LINE_SECONDS) {
        this.removeLine(i);
        continue;
      }
      const lr = this.recs.get(l.thing);
      const rise = Math.min(1, l.t * 4) * 0.3 + l.t * 0.15;
      if (lr) l.sprite.position.set(lr.g.position.x, (lr.g.position.y - lr.y0) + (l.h + rise) * lr.g.scale.x, lr.g.position.z);
      else l.sprite.position.set(l.thing.pos.x, l.h + rise, l.thing.pos.z);
      (l.sprite.material as THREE.SpriteMaterial).opacity = Math.min(1, (LINE_SECONDS - l.t) * 2.5);
    }
  }

  /** The village scaled about the look's pivot, blended between the two looks. */
  private poseStatics(hero: P, rule: Rule, now: number): void {
    const a = this.sa, b = this.sb, k = this.k, s = this.statics;
    if (!this.from || !this.to) return;
    this.from.poseStatic(hero, rule, now, a);
    this.to.poseStatic(hero, rule, now, b);
    this.fadeStatics(lerp(a.opacity, b.opacity, k));
    s.scale.set(lerp(a.sx, b.sx, k), lerp(a.sy, b.sy, k), lerp(a.sz, b.sz, k));
    s.position.set(lerp(a.ox * (1 - a.sx), b.ox * (1 - b.sx), k), 0, lerp(a.oz * (1 - a.sz), b.oz * (1 - b.sz), k));
    const gk = (this.from.dim === 0 ? 1 - k : 0) + (this.to.dim === 0 ? k : 0);
    // hide the sea in 0D, and give back only what this hid (11D's fade hides it on its own)
    if (this.sea && gk >= 0.5 && !this.seaHidden && this.sea.visible) { this.sea.visible = false; this.seaHidden = true; }
    else if (this.sea && gk < 0.5 && this.seaHidden) { this.sea.visible = true; this.seaHidden = false; }
    this.heroGlow.visible = gk > 0.01;
    this.heroGlow.position.set(hero.x, 0.8, hero.z);
    (this.heroGlow.material as THREE.SpriteMaterial).opacity = gk;
  }

  /** Static village opacity (11D). Materials and the things that cannot fade are collected the first time it is needed. */
  private fadeStatics(o: number): void {
    let f = this.fade;
    if (!f) {
      if (o > 0.999) return;
      const seen = new Set<THREE.Material>();
      f = this.fade = { mats: [], base: [], hide: [], hidden: [], hiding: false, op: 1 };
      this.statics.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (!m.isMesh) return;
        const mat = m.material as THREE.Material;
        if (m.userData.isOutline || (mat as THREE.ShaderMaterial).isShaderMaterial || (m as THREE.InstancedMesh).isInstancedMesh) { f!.hide.push(m); return; }
        if (seen.has(mat)) return;
        seen.add(mat);
        f!.mats.push(mat);
        f!.base.push({ op: mat.opacity, tr: mat.transparent });
      });
    }
    if (Math.abs(f.op - o) < 0.005) return;
    f.op = o;
    for (let i = 0; i < f.mats.length; i++) {
      const m = f.mats[i];
      m.opacity = f.base[i].op * o;
      const tr = f.base[i].tr || o < 1;
      if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
    }
    // inked edges, water and grass cannot fade, so they go; only what was visible comes back
    const hiding = o <= 0.5;
    if (hiding !== f.hiding) {
      f.hiding = hiding;
      if (hiding) for (let i = 0; i < f.hide.length; i++) { if (f.hide[i].visible) { f.hidden.push(f.hide[i]); f.hide[i].visible = false; } }
      else { for (let i = 0; i < f.hidden.length; i++) f.hidden[i].visible = true; f.hidden.length = 0; }
    }
  }

  /** How much of dimension d the current blend shows. */
  private weight(d: number): number {
    return (this.from && this.from.dim === d ? 1 - this.k : 0) + (this.to && this.to.dim === d ? this.k : 0);
  }

  /** 6D: the other two versions of each thing, unless it has collapsed. */
  private drawGhosts(things: EarthThing[]): void {
    const w = this.weight(6);
    if (w <= 0.01 && !this.ghostsOn) return;
    if (!this.ghostsMade) { this.ghostsMade = true; this.makeGhosts(); }
    this.ghostsOn = w > 0.01;
    for (const thing of things) {
      const r = this.recs.get(thing);
      if (!r?.ghosts) continue;
      const show = w > 0.01 && r.g.visible && !rule6D.collapsed(thing);
      for (let v = 0; v < 2; v++) {
        const gh = r.ghosts[v];
        gh.g.visible = show;
        if (!show) continue;
        const off = rule6D.versionOffset(thing, (v + 1) as 1 | 2);
        gh.g.position.set(thing.pos.x + off.x, r.g.position.y, thing.pos.z + off.z);
        gh.g.scale.copy(r.g.scale);
        this.setOpacity(gh, 0.45 * w);
      }
    }
  }

  private makeGhosts(): void {
    for (const r of this.recs.values()) {
      r.ghosts = [0, 1].map(() => {
        const g = new THREE.Group();
        // the toon figure only: a skinned rig cannot be copied this way, and a faint version needs no skeleton
        const body = new THREE.Group();
        const fig = r.fig.clone(true);
        fig.visible = true;
        body.add(fig);
        g.add(body);
        const mats: THREE.Material[] = [];
        const hulls: THREE.Object3D[] = [];
        let i = 0;
        body.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.userData.isOutline) hulls.push(m);
          if (!m.isMesh || m.userData.isOutline || Array.isArray(m.material)) return;
          mats.push((m.material = m.material.clone()));
          m.material.opacity = r.base[i].op; // the clone may have been faded; its base is not
          m.material.transparent = r.base[i++].tr;
        });
        g.visible = false;
        this.group.add(g);
        return { g, mats, base: r.base, op: 1, hulls };
      });
    }
  }

  /** 5D: fading sprites at each living thing's last positions. */
  private drawTrails(things: EarthThing[]): void {
    const w = this.weight(5);
    if (w <= 0.01) {
      if (!this.trailsOn) return;
      this.trailsOn = false;
      for (const thing of things) this.recs.get(thing)?.trail?.forEach((s) => (s.visible = false));
      return;
    }
    this.trailsOn = true;
    for (const thing of things) {
      const r = this.recs.get(thing);
      if (!r?.trail) continue;
      const tr = rule5D.trail(thing);
      for (let i = 0; i < TRAIL_N; i++) {
        const s = r.trail[i];
        s.visible = i < tr.length && r.g.visible;
        if (!s.visible) continue;
        const f = (i + 1) / tr.length;
        s.position.set(tr[i].x, r.g.position.y + 0.5, tr[i].z);
        s.scale.setScalar(0.4 + 0.5 * f);
        (s.material as THREE.SpriteMaterial).opacity = 0.6 * f * w;
      }
    }
  }

  private makeTrails(): void {
    for (const r of this.recs.values()) {
      if (!r.blob) continue; // only living things have a blob
      r.trail = Array.from({ length: TRAIL_N }, () => {
        const s = glowSprite(0x9ad0ff, 1, 0);
        s.visible = false;
        this.group.add(s);
        return s;
      });
    }
  }

  /** The look's state toggles; each is undone exactly when another look takes over. */
  private applyState(d: number): void {
    const gl = this.glassed;
    if (this.applied === 9 && gl) { gl.deep.copy(gl.deep0); gl.shallow.copy(gl.shallow0); }
    if (this.applied === 9 && this.lamps) for (const l of this.lamps) { l.m.color.copy(l.c); l.m.emissive.copy(l.e); }
    this.points = false;
    this.applied = d;
    if (d === 5 && !this.trailsMade) { this.trailsMade = true; this.makeTrails(); }
    if (d === 9) {
      const mat = this.waters[1];
      if (mat && !this.glassed) {
        const deep = mat.uniforms.uDeep.value as THREE.Color, shallow = mat.uniforms.uShallow.value as THREE.Color;
        this.glassed = { deep, shallow, deep0: deep.clone(), shallow0: shallow.clone() };
      }
      if (this.glassed) { this.glassed.deep.setHex(0xb8e4f4); this.glassed.shallow.setHex(0xeefcff); }
      if (!this.lamps) {
        this.lamps = [];
        for (const [t, r] of this.recs) {
          if (t.kind !== 'lamp') continue;
          for (const m of r.mats) {
            const x = m as THREE.MeshToonMaterial;
            if (x.emissiveIntensity > 0) this.lamps.push({ m: x, c: x.color.clone(), e: x.emissive.clone() });
          }
        }
      }
      for (const l of this.lamps) { l.m.color.setHex(0x9ad0ff); l.m.emissive.setHex(0x2a70ff); }
    }
    this.points = d === 11;
  }

  private dt = 0;
  /** The open sea: a 700 m plane that would shrink into a pale slab around a 0D point, so 0D hides it. */
  private sea: THREE.Object3D | null = null;
  /** Snow falling over Himgiri: flakes wrap round a box that follows the hero. */
  private flakes: THREE.Points | null = null;
  private flakeBase: Float32Array | null = null;
  private seaHidden = false;

  /**
   * The follow camera sits up and south of the hero. A crown that stands on that line of sight
   * (beside the hero or a few steps south) turns see-through, so a tree never swallows the view.
   */
  private clearView(r: Rec, c: NonNullable<Rec['canopy']>, thing: EarthThing, hero: P): void {
    let want = 1;
    if (this.to?.camera === 'follow') {
      // the 2.5D camera stands up and south: anything on that line, beside the hero or a few steps south of him
      const dz = thing.pos.z - hero.z;
      const d = Math.hypot(thing.pos.x - hero.x, dz - Math.max(0, Math.min(15, dz)));
      if (d < c.r) want = 0.2;
    } else if (this.to?.camera === 'top' && Math.hypot(thing.pos.x - hero.x, thing.pos.z - hero.z) < c.r) want = 0.2; // straight overhead
    const was = c.now;
    // the first frame starts where it should be; after that it eases, and lands exactly
    c.now = was < 0 ? want : c.now + (want - c.now) * Math.min(1, this.dt * 6);
    if (Math.abs(c.now - want) < 0.01) c.now = want;
    if (was === c.now && c.now === 1) return;
    const o = r.op * c.now;
    for (let i = 0; i < c.hulls.length; i++) c.hulls[i].visible = o > 0.99;
    for (let i = 0; i < c.mats.length; i++) {
      const m = r.mats[c.mats[i]];
      const b = r.base[c.mats[i]];
      m.opacity = b.op * o;
      const tr = b.tr || o < 1;
      if (m.transparent !== tr) { m.transparent = tr; m.depthWrite = !tr; m.needsUpdate = true; }
    }
  }

  private setOpacity(r: { mats: THREE.Material[]; base: { op: number; tr: boolean }[]; op: number; hulls: THREE.Object3D[] }, o: number): void {
    if (Math.abs(r.op - o) < 0.005) return;
    r.op = o;
    for (let i = 0; i < r.hulls.length; i++) r.hulls[i].visible = o > 0.99; // a faded thing loses its ink
    for (let i = 0; i < r.mats.length; i++) {
      const m = r.mats[i];
      const b = r.base[i];
      m.opacity = b.op * o;
      const tr = b.tr || o < 1;
      if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
    }
  }

  private pose(r: Rec, thing: EarthThing, hero: P, rule: Rule, elapsed: number): void {
    const { g, body, glow, ring } = r;
    const k = thing.kind;
    if (this.from && this.to) {
      const a = r.pa, b = r.pb, u = this.k;
      this.from.poseThing(thing, r.idx, hero, rule, elapsed, a);
      this.to.poseThing(thing, r.idx, hero, rule, elapsed, b);
      g.position.set(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u + r.y0, a.z + (b.z - a.z) * u);
      g.scale.setScalar(a.scale + (b.scale - a.scale) * u);
      g.visible = u < 0.5 ? a.visible : b.visible;
      this.setOpacity(r, a.opacity + (b.opacity - a.opacity) * u);
    } else g.position.set(thing.pos.x, r.y0, thing.pos.z);
    if (r.canopy) this.clearView(r, r.canopy, thing, hero);
    body.position.set(0, 0, 0);
    body.rotation.set(0, 0, 0);
    body.scale.set(1, 1, 1);
    glow.visible = false;
    glow.position.y = 1.2;
    ring.visible = false;
    body.visible = !this.points;
    if (r.blob) r.blob.visible = !this.points;
    if (this.points) {
      glow.visible = true;
      glow.position.y = 0.8;
      const pm = glow.material as THREE.SpriteMaterial;
      pm.color.setHex(0xbfe0ff);
      pm.opacity = 0.9;
      glow.scale.setScalar(1.2);
    }
    // idle life
    if (k === 'bird') body.position.y = Math.sin(elapsed * 6 + r.phase) * 0.05;
    else if (k === 'boat') body.rotation.z = Math.sin(elapsed * 1.4 + r.phase) * 0.05;
    else if (k === 'kite') body.rotation.z = Math.sin(elapsed * 1.8 + r.phase) * 0.12;
    else if (PEOPLE[k] || k === 'cow' || k === 'goat' || k === 'dog') body.position.y = Math.abs(Math.sin(elapsed * 1.5 + r.phase)) * 0.02;
    // persistent states
    if (thing instanceof Ice && thing.melted) body.scale.set(1.5, 0.1, 1.5);
    if (thing instanceof Pot && thing.broken) {
      body.scale.set(1.1, 0.35, 1.1);
      body.rotation.z = 0.4;
    }
    if (r.rig) {
      this.poseRig(r, thing, hero);
      body.position.y = 0; // the rig breathes on its own
      const ra = thing.anim;
      if (!ra) return;
      const u = Math.min(1, thing.animT / ANIM_D);
      const pulse = Math.sin(Math.PI * u);
      const gm = glow.material as THREE.SpriteMaterial;
      if (ra === 'run' || ra === 'scatter') {
        body.position.x = Math.cos(r.heading) * pulse * 3;
        body.position.z = Math.sin(r.heading) * pulse * 3;
      } else if (ra === 'float') body.position.y = pulse * 1.5;
      else if (ra === 'glow' || ra === 'light') {
        glow.visible = true;
        gm.color.setHex(ra === 'glow' ? 0xffe9a0 : 0xffc040);
        gm.opacity = 0.9 * pulse;
        glow.scale.setScalar(3 + pulse);
      }
      return;
    }
    const a = thing.anim;
    if (!a) return;
    const t = thing.animT;
    const u = Math.min(1, t / ANIM_D);
    const pulse = Math.sin(Math.PI * u);
    const env = Math.min(1, u * 5, (1 - u) * 5);
    const gm = glow.material as THREE.SpriteMaterial;
    switch (a) {
      case 'hop': body.position.y += Math.abs(Math.sin(t * 9)) * 0.5 * (1 - u); break;
      case 'spin': body.rotation.y = smooth(u) * Math.PI * 4; break;
      case 'sit': body.scale.y = 1 - 0.35 * env; break;
      case 'run':
        body.position.x = Math.cos(r.heading) * pulse * 3;
        body.position.z = Math.sin(r.heading) * pulse * 3;
        body.rotation.y = Math.PI / 2 - r.heading;
        body.position.y += Math.abs(Math.sin(t * 14)) * 0.15;
        break;
      case 'follow': body.position.y += Math.abs(Math.sin(t * 8)) * 0.12; break;
      case 'look': body.rotation.y = Math.sin(u * Math.PI * 2) * 0.9 * env; break;
      case 'glow':
        glow.visible = true;
        gm.color.setHex(0xffe9a0);
        gm.opacity = 0.9 * pulse;
        glow.scale.setScalar(3 + pulse);
        break;
      case 'light':
        glow.visible = true;
        gm.color.setHex(0xffc040);
        gm.opacity = 1 * env;
        glow.position.y = k === 'lamp' ? 1.95 : 1.2;
        glow.scale.setScalar(6 + Math.sin(t * 20) * 0.4);
        break;
      case 'ring':
        body.rotation.z = Math.sin(t * 18) * 0.35 * (1 - u);
        ring.visible = true;
        ring.scale.setScalar(0.5 + u * 5);
        (ring.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - u);
        break;
      case 'melt': body.scale.set(1 + 0.5 * smooth(u), 1 - 0.9 * smooth(u), 1 + 0.5 * smooth(u)); break;
      case 'bloom':
        body.scale.setScalar(1 + 0.6 * pulse);
        glow.visible = true;
        gm.color.setHex(0xff9ac8);
        gm.opacity = 0.8 * pulse;
        glow.position.y = 0.7;
        glow.scale.setScalar(2.2);
        break;
      case 'scatter':
        if (k === 'bird') {
          body.position.y += pulse * 5;
          body.position.x = Math.cos(r.heading) * pulse * 4;
          body.position.z = Math.sin(r.heading) * pulse * 4;
          body.rotation.y = Math.PI / 2 - r.heading;
        } else body.scale.setScalar(1 - 0.6 * pulse);
        break;
      case 'float': body.position.y += pulse * 1.5 + Math.sin(t * 5) * 0.1 * pulse; break;
      case 'mend': body.scale.setScalar(Math.min(1, 0.2 + u * 1.2) + Math.sin(u * Math.PI) * 0.1); break;
    }
  }

  // ───────────── text lines ─────────────

  /** Swap every person's toon figure for a rigged human (called once the model has loaded). */
  attachRigs(assets: HumanAssets): void {
    for (const [thing, r] of this.recs) {
      if (!PEOPLE[thing.kind] || r.rig) continue;
      const land = terrainAt(thing.home.x, thing.home.z);
      const rig = new RiggedPerson(
        assets,
        { height: RIG_HEIGHT[thing.kind] ?? 1.6, tint: robeOf(thing.kind, r.idx, land), tintK: thing.kind === 'tara' ? 0.25 : 0.42, hat: this.hatFor(thing.kind, r.idx, land) ?? undefined },
        r.idx
      );
      rig.group.traverse((o) => (o.userData.shared = true)); // geometry and textures belong to the shared model
      r.body.add(rig.group);
      r.fig.visible = false;
      for (const h of r.hulls) h.visible = false;
      r.hulls.length = 0;
      // the rig's clothes fade with its look like any other material
      for (const m of rig.materials) {
        r.mats.push(m);
        r.base.push({ op: m.opacity, tr: m.transparent });
      }
      r.rig = rig;
    }
  }

  /** A turban against the desert sun, a wool cap in the snow, the fisherman's hat. */
  private hatFor(kind: ThingKind, idx: number, land: Terrain): THREE.Object3D | null {
    if (kind === 'fisherman') {
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.18, 12), this.m(0xe0c070));
      hat.position.y = 0.02;
      return hat;
    }
    if (land === 'desert' && kind !== 'tara' && kind !== 'priest' && idx % 2 === 0) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.055, 8, 16), this.m([0xd94f3a, 0xf2c14e, 0xf4efe0, 0x3a4fa0][idx % 4]));
      t.rotation.x = Math.PI / 2;
      t.scale.set(1, 1, 1.4);
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), t.material);
      top.position.y = 0.04;
      const g = new THREE.Group();
      g.add(t, top);
      return g;
    }
    if (land === 'snow' && kind !== 'priest') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), this.m([0xd94f3a, 0x3f6fb5, 0xf2c14e][idx % 3]));
      const bob = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), this.m(0xf4f8ff));
      bob.position.y = 0.13;
      const g = new THREE.Group();
      g.add(cap, bob);
      return g;
    }
    return null;
  }

  /**
   * A rigged person's move this frame: faces where they walk, or the hero while reacting, and plays the
   * matching clip. Far-off people keep their pose (no mixer work out of sight).
   */
  private poseRig(r: Rec, thing: EarthThing, hero: P): void {
    const rig = r.rig!;
    const dt = this.dt;
    const dx = thing.pos.x - r.lastX;
    const dz = thing.pos.z - r.lastZ;
    r.lastX = thing.pos.x;
    r.lastZ = thing.pos.z;
    const speed = dt > 0 ? Math.hypot(dx, dz) / dt : 0;
    const a = thing.anim;
    let want = r.yaw;
    if (a === 'run' || a === 'scatter') want = Math.PI / 2 - r.heading; // the way the run carries them
    else if (a) want = Math.atan2(hero.x - thing.pos.x, hero.z - thing.pos.z); // turn to whoever did it
    else if (speed > 0.2) want = Math.atan2(dx, dz);
    let d = want - r.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    r.yaw += d * Math.min(1, dt * 8);
    rig.group.rotation.y = r.yaw;
    const near = Math.abs(thing.pos.x - hero.x) + Math.abs(thing.pos.z - hero.z) < 80;
    if (!near || !r.g.visible) return;
    rig.play(motionFor(a, a === 'run' || a === 'scatter' ? 5 : speed));
    rig.update(dt, a === 'run' || a === 'scatter' ? 5 : speed);
  }

  showLine(thing: EarthThing): void {
    if (!thing.line) return;
    for (let i = this.lines.length - 1; i >= 0; i--) if (this.lines[i].thing === thing) this.removeLine(i);
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = 'rgba(8,10,20,0.62)';
    g.beginPath();
    g.roundRect(8, 16, 752, 96, 30);
    g.fill();
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let px = 40;
    g.font = `600 ${px}px "Space Grotesk", sans-serif`;
    while (px > 18 && g.measureText(thing.line).width > 700) g.font = `600 ${--px}px "Space Grotesk", sans-serif`;
    g.fillText(thing.line, 384, 66);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }));
    sprite.scale.set(6, 1, 1);
    sprite.renderOrder = 10;
    const h = (LINE_Y[thing.kind] ?? 2.6) + 0.6;
    sprite.position.set(thing.pos.x, h, thing.pos.z);
    this.group.add(sprite);
    this.lines.push({ sprite, thing, t: 0, h });
  }

  private removeLine(i: number): void {
    const l = this.lines[i];
    this.group.remove(l.sprite);
    (l.sprite.material as THREE.SpriteMaterial).map?.dispose();
    l.sprite.material.dispose();
    this.lines.splice(i, 1);
  }

  /** Draw through `from` blending into `to` by `k` (0 to 1). */
  setLook(from: Look, to: Look, k: number): void {
    this.from = from;
    this.to = to;
    this.k = k;
    if (to.dim !== this.applied) this.applyState(to.dim);
  }

  setRainbow(on: boolean): void {
    this.rainbow = on;
    this.arch.visible = on;
    if (!on) for (const e of this.rainbowMats) e.mat.color.setHex(e.base);
  }

  dispose(): void {
    while (this.lines.length) this.removeLine(this.lines.length - 1);
    for (const r of this.recs.values()) {
      if (!r.rig) continue;
      r.rig.group.removeFromParent(); // its skin is the shared model's: never dispose that
      r.rig.dispose();
    }
    this.root.remove(this.group);
    const glowTex = getGlowTexture();
    this.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.userData.shared) return;
      if (mesh.geometry && !(obj as THREE.Sprite).isSprite) mesh.geometry.dispose(); // sprites share one geometry
      if (mesh.userData.isOutline) return; // outline materials are cached and shared with the island
      const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
      for (const m of Array.isArray(mat) ? mat : mat ? [mat] : []) {
        const map = (m as THREE.SpriteMaterial).map;
        if (map && map !== glowTex) map.dispose();
        m.dispose();
      }
    });
    this.recs.clear();
    this.rainbowMats.length = 0;
    this.waters.length = 0;
    this.grass = null;
  }
}
