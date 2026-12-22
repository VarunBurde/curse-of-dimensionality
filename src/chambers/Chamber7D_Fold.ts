import * as THREE from 'three';
import { cactus, peak } from '../render/Buildings';
import { crown, floraMaterials, growTree, treeMeshes } from '../render/Flora';
import { meadow } from '../render/Landscape';
import { ChamberUpdateResult, HigherView, InputState, PowerId, STAGE_CATALOG, SharedField } from '../core/types';
import { HumanStage } from './human/HumanStage';
import { roundDot } from './human/fold/roundDot';
import { Water, clamp01, glowMat, lerp, mat, mountains, rock, slab, smooth, textSprite } from './human/WorldKit';

/**
 * 7D · GAṄGĀ’S FOLD. Every world that could have grown from the same beginning lies on one big
 * map. Here it is a 5 × 5 map: how much rain (Q drier / E wetter) × how cold (Z warmer / C colder).
 * Pick a world on the map, press SPACE, and the map folds: you are standing in that world, no
 * thousand-year walk needed. The river, the lake, the trees and the snow all follow.
 *
 *  I    The dry riverbed: fold to a world with little rain, and walk across the river's bed.
 *  II   The frozen lake: fold into an ice age (cold, with enough rain for a lake) and walk the ice.
 *  III  Three seeds, three worlds: a lotus seed on the lake (warm, wet), one in an ice cave
 *       (cold, dry), one in a desert flower (warm, dry). Plant them in the stone pot.
 *  IV   A dune from one world, ice from another: in a warm, dry world a sand dune piles against
 *       the west cliff, so you can climb to its ledge; from the ledge, only an ice age freezes the
 *       waterfall in the gorge into a bridge to the cliff cave. Two folds, one climb.
 *  V    The rainbow bridge: a rainbow needs sunshine AND a little rain at the same time. Only in
 *       warm worlds with a little rain does it stand, an arch you can walk, up to a floating island.
 *  BREAKOUT  At Gaṅgā’s ghat, where her light falls in every world, hold SPACE.
 */

const STEPS = 5; // cells per axis
const START = { rain: 3, cold: 1 };
const RIVER: [number, number] = [-2, 6];
const LAKE: [number, number, number, number] = [-8, 8, -24, -8];
const ISLAND = new THREE.Vector3(0, 0.35, -16);
const POT = new THREE.Vector3(-4, 0, -4.6);
const GHAT = new THREE.Vector3(12, 0, -2.4);
const FALL_X = 12;
const FALL_Z = 2;

/** Lock IV: the cliffs (tops at CLIFF_Y), the dune below the west one, the gorge and the cave. */
const CLIFF_Y = 5;
const CLIFF_FRONT = -26.5;
const WEST_CLIFF: [number, number, number, number] = [-30, -19, -34, CLIFF_FRONT];
const GORGE: [number, number] = [-19, -15];
const EAST_CLIFF: [number, number, number, number] = [-15, -9, -34, CLIFF_FRONT];
const DUNE: [number, number, number, number] = [-24, -20, CLIFF_FRONT, -15];
const ICE_BRIDGE: [number, number, number, number] = [-19.1, -14.9, -31.7, -29.3];
const CAVE = new THREE.Vector3(-12, CLIFF_Y, -32);
const LEDGE = new THREE.Vector3(-21, CLIFF_Y, -30.5);
/** Lock V: the rainbow rises from the ground north-east of the lake and lands on a floating island. */
const RAINBOW_X = 16;
const RAINBOW_Z: [number, number] = [-20, -31];
const ISLE = new THREE.Vector3(16, 4.5, -33.4);
const ISLE_R = 2.6;
const RAINBOW_FOOT = new THREE.Vector3(RAINBOW_X, 0, RAINBOW_Z[0] + 1.6);
/** Height of the rainbow's walkway at z: up from the ground, over a peak, down onto the island. */
const rainbowY = (z: number) => {
  const u = clamp01((RAINBOW_Z[0] - z) / (RAINBOW_Z[0] - RAINBOW_Z[1]));
  return ISLE.y * u + 4 * Math.sin(Math.PI * u);
};

/** The dune is full height a little before the cliff face, so you step straight onto the ledge. */
const duneHeight = (z: number) => CLIFF_Y * clamp01((-15 - z) / (-15 - (CLIFF_FRONT + 0.7)));

interface Seed {
  name: string;
  where: string;
  pos: THREE.Vector3;
  spot: THREE.Vector3;
  /** Is this seed's world the one you're in? */
  inWorld: (rain: number, cold: number) => boolean;
  /** Map cells (rain, cold) of its world, for the picture. */
  cells: [number, number][];
  css: string;
}

const SEEDS: Seed[] = [
  {
    name: 'LOTUS SEED',
    where: 'a WARM, WET world: on a lotus pad in the lake',
    pos: new THREE.Vector3(2.6, 0, -9.3),
    spot: new THREE.Vector3(2.6, 0, -7.2),
    inWorld: (r, c) => r >= 3 && c <= 1,
    cells: [[3, 0], [4, 0], [3, 1], [4, 1]],
    css: '#f472b6',
  },
  {
    name: 'FROST SEED',
    where: 'a COLD, DRY world: in the ice cave in the east hill',
    pos: new THREE.Vector3(22.6, 0, -14),
    spot: new THREE.Vector3(22.6, 0, -14),
    inWorld: (r, c) => r <= 1 && c >= 3,
    cells: [[0, 3], [1, 3], [0, 4], [1, 4]],
    css: '#bae6fd',
  },
  {
    name: 'DESERT SEED',
    where: 'a WARM, DRY world: in the desert flower on the south bank',
    pos: new THREE.Vector3(-20, 0, 12),
    spot: new THREE.Vector3(-20, 0, 12),
    inWorld: (r, c) => r <= 1 && c <= 1,
    cells: [[0, 0], [1, 0], [0, 1], [1, 1]],
    css: '#fbbf24',
  },
];

export class Chamber7D_Fold extends HumanStage {
  readonly meta = STAGE_CATALOG[7];

  // ---- the possibility map ----
  /** The world you are in (cell indices, 0..4). */
  private world = { ...START };
  /** The world you've picked on the map. */
  private target = { ...START };
  /** What the eye sees (blends during a fold), 0..1 each. */
  private shown = { rain: START.rain / (STEPS - 1), cold: START.cold / (STEPS - 1) };
  private foldFrom = { rain: 0, cold: 0 };
  private foldT = 1;
  private foldPulse = 0;

  // ---- world pieces that change ----
  private groundMat = mat(0x6fa55a);
  private leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72 });
  /** Grass on both banks: it stands in the wet worlds and is gone in the dry and frozen ones. */
  private grass: THREE.Mesh[] = [];
  private trees: THREE.Group[] = [];
  private cacti: THREE.Group[] = [];
  private riverWater!: Water;
  private riverIce!: THREE.Mesh;
  private lakeWater!: Water;
  private lakeIce!: THREE.Mesh;
  private previewRiver!: THREE.Mesh;
  private previewLake!: THREE.Mesh;
  private snowCaps: THREE.Mesh[] = [];
  private iceCave = new THREE.Group();
  private lotusPads = new THREE.Group();
  private desertFlower = new THREE.Group();
  private bush = new THREE.Group();
  private seedMeshes: THREE.Mesh[] = [];
  private seedTaken = [false, false, false];
  private planted = false;
  private potSeeds: THREE.Mesh[] = [];
  private weather!: THREE.Points;
  private weatherMat!: THREE.PointsMaterial;
  private fallCore!: THREE.Mesh;
  private fallGlow!: THREE.Mesh;
  private fallDrops!: THREE.Points;
  private fallCopies: THREE.Mesh[] = [];
  private ripple!: THREE.Mesh;

  // ---- lock IV ----
  private dune!: THREE.Mesh;
  private gorgeFall!: THREE.Mesh;
  private gorgeIce!: THREE.Mesh;
  private iceBridge!: THREE.Mesh;
  private gorgeDrops!: THREE.Points;
  private reachedLedge = false;

  // ---- lock V ----
  private rainbow = new THREE.Group();
  private rainbowMats: THREE.MeshBasicMaterial[] = [];
  private rainbowShown = 0;

  protected sky() {
    return { top: 0x5a92d8, horizon: 0xf2dcb4, bottom: 0x4c4234, fog: 0xe6d8bc, fogNear: 45, fogFar: 150, sun: 0xfff2da, sunI: 2.5, amb: 0xd2e2ff, ambI: 0.95 };
  }

  usablePowers(): PowerId[] {
    return ['fold'];
  }

  protected startPose() {
    return { pos: new THREE.Vector3(0, 0, 17), yaw: 0 };
  }

  // ───────────── the world's state ─────────────

  private r(): number {
    return this.world.rain;
  }
  private c(): number {
    return this.world.cold;
  }
  private riverDry(): boolean {
    return this.r() <= 1;
  }
  private frozen(): boolean {
    return this.c() >= 3 && this.r() >= 2;
  }
  /** Warm and dry: the wind piles a sand dune against the west cliff. */
  private duneWorld(): boolean {
    return this.r() <= 1 && this.c() <= 1;
  }
  /** Sunshine and a little rain: warm or hot, with a little (but not much) rain. */
  private rainbowWorld(): boolean {
    return this.r() >= 1 && this.r() <= 2 && this.c() <= 1;
  }
  private onLedge(): boolean {
    return this.pos.y > CLIFF_Y - 0.4 && this.pos.z < CLIFF_FRONT + 0.2;
  }

  /** A few words about a world, for the HUD. */
  private describe(rain: number, cold: number): string {
    const river = rain <= 1 ? 'river DRY' : cold >= 3 ? 'river FROZEN' : 'river FULL';
    const lake = rain <= 1 ? 'lake a deep dry pit' : cold >= 3 ? 'lake FROZEN' : 'lake FULL';
    const land = cold >= 3 ? 'snow' : rain <= 1 ? 'desert' : rain >= 3 ? 'green forest' : 'grassland';
    return `${river} · ${lake} · ${land}`;
  }

  private dots(n: number): string {
    let s = '';
    for (let i = 0; i < STEPS; i++) s += i <= n ? '●' : '○';
    return s;
  }

  // ───────────── the world ─────────────

  protected build(): void {
    this.footing = 'grass';
    const r = this.root;
    // Banks: south (start) and north (lake, ghat, hills)
    // Ground slabs (the north bank goes round the lake, which is a deep basin)
    const ground = (x0: number, x1: number, z0: number, z1: number) => {
      const m = slab(x1 - x0, z1 - z0, 0, 0);
      m.material = this.groundMat;
      m.position.x = (x0 + x1) / 2;
      m.position.z = (z0 + z1) / 2;
      r.add(m);
    };
    ground(-35, 35, RIVER[1], 32);
    ground(-35, LAKE[0], -36, RIVER[0]);
    ground(LAKE[1], 35, -36, RIVER[0]);
    ground(LAKE[0], LAKE[1], LAKE[3], RIVER[0]);
    ground(LAKE[0], LAKE[1], -36, LAKE[2]);
    for (const [x0, x1, z0, z1] of [[-30, 30, RIVER[1], 28], [-30, LAKE[0], CLIFF_FRONT, RIVER[0]], [LAKE[1], 23, -30, RIVER[0]]]) {
      const blades = meadow(x1 - x0, z1 - z0);
      blades.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
      this.grass.push(blades);
      r.add(blades);
    }
    r.add(mountains(16, 115));
    this.floors.push({ rect: [-30, 30, RIVER[1], 30], y: 0 });
    const [lx0, lx1, lz0, lz1] = LAKE;
    this.floors.push({ rect: [-30, lx0, CLIFF_FRONT, RIVER[0]], y: 0 });
    this.floors.push({ rect: [EAST_CLIFF[1], lx0, -34, CLIFF_FRONT], y: 0 });
    this.floors.push({ rect: [lx1, 30, -34, RIVER[0]], y: 0 });
    this.floors.push({ rect: [lx0, lx1, lz1, RIVER[0]], y: 0 });
    this.floors.push({ rect: [lx0, lx1, -34, lz0], y: 0 });

    // ---- the river: a bed you can walk only when dry; ice when frozen ----
    const bedDepth = 1.25;
    const bedY = (_x: number, z: number) => {
      const d = Math.min(z - RIVER[0], RIVER[1] - z);
      return -bedDepth * smooth(clamp01(d / 1.6));
    };
    const bedGeo = new THREE.PlaneGeometry(70, RIVER[1] - RIVER[0], 2, 16);
    bedGeo.rotateX(-Math.PI / 2);
    const bp = bedGeo.attributes.position.array as Float32Array;
    for (let i = 0; i < bp.length; i += 3) bp[i + 1] = bedY(0, bp[i + 2] + (RIVER[0] + RIVER[1]) / 2);
    bedGeo.computeVertexNormals();
    const bed = new THREE.Mesh(bedGeo, mat(0x9c7b52));
    bed.position.z = (RIVER[0] + RIVER[1]) / 2;
    bed.receiveShadow = true;
    r.add(bed);
    for (let i = 0; i < 9; i++) {
      const k = rock(0.25 + Math.random() * 0.3, 0x8a7f72);
      k.position.set(-24 + i * 6 + Math.random() * 2, -bedDepth + 0.1, RIVER[0] + 2.5 + Math.random() * 3);
      r.add(k);
    }
    this.floors.push({ rect: [-30, 30, RIVER[0], RIVER[1]], y: bedY, on: () => this.riverDry() });
    this.riverWater = new Water(70, RIVER[1] - RIVER[0], 0x3b8fc2, 0.86);
    this.riverWater.mesh.position.z = (RIVER[0] + RIVER[1]) / 2;
    r.add(this.riverWater.mesh);
    this.riverIce = new THREE.Mesh(new THREE.BoxGeometry(70, 0.2, RIVER[1] - RIVER[0]), new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.92 }));
    this.riverIce.position.set(0, -0.22, (RIVER[0] + RIVER[1]) / 2);
    this.riverIce.receiveShadow = true;
    r.add(this.riverIce);
    this.floors.push({ rect: [-30, 30, RIVER[0], RIVER[1]], y: -0.12, on: () => this.frozen() });
    const riverSign = textSprite('THE RIVER · too deep to swim', '#bfdbfe', 3.6, 'in THIS world, anyway…');
    riverSign.position.set(-7, 2.3, RIVER[1] + 1.4);
    r.add(riverSign);

    // ---- the lake: a deep stone basin with an island shrine ----
    const stone = mat(0x8f8676);
    const depth = 6;
    const walls: [number, number, number, number, number, number][] = [
      [(lx0 + lx1) / 2, -depth / 2, lz1 + 0.3, lx1 - lx0 + 0.6, depth, 0.6],
      [(lx0 + lx1) / 2, -depth / 2, lz0 - 0.3, lx1 - lx0 + 0.6, depth, 0.6],
      [lx0 - 0.3, -depth / 2, (lz0 + lz1) / 2, 0.6, depth, lz1 - lz0],
      [lx1 + 0.3, -depth / 2, (lz0 + lz1) / 2, 0.6, depth, lz1 - lz0],
    ];
    for (const [x, y, z, w, h, d] of walls) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stone);
      m.position.set(x, y + 0.02, z);
      m.receiveShadow = true;
      r.add(m);
    }
    const lakeBed = new THREE.Mesh(new THREE.PlaneGeometry(lx1 - lx0, lz1 - lz0), mat(0x5c4a36));
    lakeBed.rotation.x = -Math.PI / 2;
    lakeBed.position.set((lx0 + lx1) / 2, -depth + 0.05, (lz0 + lz1) / 2);
    r.add(lakeBed);
    // The island is a tall stone pillar rising from the lake bed
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, depth + ISLAND.y, 16), mat(0xa89a80));
    pillar.position.set(ISLAND.x, (ISLAND.y - depth) / 2, ISLAND.z);
    pillar.receiveShadow = true;
    pillar.castShadow = true;
    r.add(pillar);
    this.floors.push({ disc: [ISLAND.x, ISLAND.z, 2.4], y: ISLAND.y });
    this.lakeWater = new Water(lx1 - lx0, lz1 - lz0, 0x2f7fb0, 0.85);
    this.lakeWater.mesh.position.set((lx0 + lx1) / 2, -0.3, (lz0 + lz1) / 2);
    r.add(this.lakeWater.mesh);
    this.lakeIce = new THREE.Mesh(new THREE.BoxGeometry(lx1 - lx0, 0.24, lz1 - lz0), new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.93 }));
    this.lakeIce.position.set((lx0 + lx1) / 2, -0.15, (lz0 + lz1) / 2);
    this.lakeIce.receiveShadow = true;
    r.add(this.lakeIce);
    this.floors.push({ rect: [lx0, lx1, lz0, lz1], y: -0.05, on: () => this.frozen() });
    this.buildIslandShrine();

    // Previews of the target world's water (faint, pulsing)
    const prevMat = () => new THREE.MeshBasicMaterial({ color: 0xbfe7ff, transparent: true, opacity: 0.25, depthWrite: false, side: THREE.DoubleSide });
    this.previewRiver = new THREE.Mesh(new THREE.PlaneGeometry(70, RIVER[1] - RIVER[0]), prevMat());
    this.previewRiver.rotation.x = -Math.PI / 2;
    this.previewRiver.position.z = (RIVER[0] + RIVER[1]) / 2;
    this.previewLake = new THREE.Mesh(new THREE.PlaneGeometry(lx1 - lx0, lz1 - lz0), prevMat());
    this.previewLake.rotation.x = -Math.PI / 2;
    this.previewLake.position.set((lx0 + lx1) / 2, 0, (lz0 + lz1) / 2);
    r.add(this.previewRiver, this.previewLake);

    // ---- trees and cacti (they follow the rain and the cold) ----
    const trunkMat = floraMaterials().bark;
    const spots: [number, number][] = [
      [-14, 14], [-9, 22], [9, 21], [15, 12], [22, 18], [-24, 20], [-26, 8], [25, 8],
      [-16, -6], [-27, -12], [14, -28], [17, -5], [4, -30], [-4, -31],
    ];
    for (const [x, z] of spots) {
      const g = new THREE.Group();
      g.add(...treeMeshes(growTree('broad', 1 + this.trees.length, 4.6, 0xffffff, 0x6b4a2b, 1.4), trunkMat, this.leafMat));
      g.position.set(x, 0, z);
      this.trees.push(g);
      r.add(g);
      this.walls.push({ rect: [x - 0.35, x + 0.35, z - 0.35, z + 0.35] });
    }
    const cactusMat = mat(0x4d7c3a);
    for (const [x, z] of [[-11, 9], [11, 15], [-18, -3], [19, -22], [-6, 24]] as [number, number][]) {
      const g = cactus(2.4, 2);
      g.position.set(x, 0, z);
      this.cacti.push(g);
      r.add(g);
    }

    // ---- hills, snow caps and the ice cave ----
    const rockFace = mat(0x7a6f5a, { flatShading: false }), snowFace = mat(0xb4c0d0, { flatShading: false });
    const crag = (r: number, h: number, seed: number, face: THREE.Material) => {
      const m = peak(r, h, seed);
      (m.material as THREE.Material).dispose();
      m.material = face;
      return m;
    };
    const hill = crag(8, 9, 1, rockFace);
    hill.position.set(28.5, 4.5, -14);
    hill.castShadow = true;
    r.add(hill);
    this.walls.push({ rect: [23.6, 32, -20, -8] });
    for (const [x, z, rr, hh] of [[28.5, -14, 8, 9], [-34, -8, 7, 8], [-27, 2, 6, 7]] as [number, number, number, number][]) {
      if (x < 0) {
        const h2 = crag(rr, hh, rr, rockFace);
        h2.position.set(x, hh / 2, z);
        r.add(h2);
      }
      const cap = crag(rr * 0.45, hh * 0.45, x < 0 ? rr : 1, snowFace);
      cap.position.set(x, hh - hh * 0.22, z);
      this.snowCaps.push(cap);
      r.add(cap);
    }
    const iceMat = new THREE.MeshStandardMaterial({ color: 0xc7e9ff, roughness: 0.1, metalness: 0.05, transparent: true, opacity: 0.85 });
    for (const dz of [-1.3, 1.3]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.6, 0.6), iceMat);
      p.position.set(22.8, 1.3, -14 + dz);
      this.iceCave.add(p);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.6, 3.2), iceMat);
    lintel.position.set(22.8, 2.85, -14);
    const icicles = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const ic = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.5, 5), iceMat);
      ic.rotation.x = Math.PI;
      ic.position.set(22.2 + (i % 2) * 0.5, 2.35, -14.9 + i * 0.36);
      icicles.add(ic);
    }
    this.iceCave.add(lintel, icicles);
    r.add(this.iceCave);
    this.walls.push({ rect: [22, 23.6, -15.6, -14.9], on: () => this.iceCave.visible });
    this.walls.push({ rect: [22, 23.6, -13.1, -12.4], on: () => this.iceCave.visible });
    const caveSign = textSprite('THE EAST HILL', '#e0f2fe', 2.6, 'caves form here… in some worlds');
    caveSign.position.set(21, 3.8, -10.5);
    r.add(caveSign);

    // ---- the lotus pads (warm, wet worlds) ----
    for (const [x, z, s] of [[1.2, -8.9, 0.7], [2.6, -9.3, 0.9], [4.0, -8.8, 0.6], [-2.5, -10, 0.7], [-5, -9.2, 0.6]] as [number, number, number][]) {
      const pad = new THREE.Mesh(new THREE.CircleGeometry(s, 14, 0.3, Math.PI * 2 - 0.6), mat(0x3f9142, { side: THREE.DoubleSide }));
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(x, 0, z);
      this.lotusPads.add(pad);
      const flower = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.35, 6), mat(0xf9a8d4));
      flower.position.set(x + 0.2, 0.18, z);
      this.lotusPads.add(flower);
    }
    r.add(this.lotusPads);

    // ---- the desert flower (warm, dry worlds) / a green bush otherwise ----
    const fBody = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 1.6, 8), cactusMat);
    fBody.position.y = 0.8;
    const bloom = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), mat(0xf472b6));
    bloom.position.y = 1.75;
    this.desertFlower.add(fBody, bloom);
    this.desertFlower.position.set(SEEDS[2].pos.x, 0, SEEDS[2].pos.z - 0.8);
    const b1 = new THREE.Mesh(crown([[0, 0.6, 0, 0.75], [0.45, 0.45, 0.2, 0.5], [-0.4, 0.4, -0.2, 0.5]], 420, 0.2, 0x4a7a2e), floraMaterials().leaves);
    b1.castShadow = true;
    this.bush.add(b1);
    this.bush.position.copy(this.desertFlower.position);
    r.add(this.desertFlower, this.bush);
    this.walls.push({ rect: [SEEDS[2].pos.x - 0.45, SEEDS[2].pos.x + 0.45, SEEDS[2].pos.z - 1.25, SEEDS[2].pos.z - 0.35] });

    // ---- the seeds ----
    SEEDS.forEach((sd) => {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2, 1), glowMat(parseInt(sd.css.slice(1), 16)));
      m.position.copy(sd.pos).setY(0.6);
      this.seedMeshes.push(m);
      r.add(m);
    });

    // ---- the stone pot ----
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.6, 1.0, 14), mat(0x8f8676));
    pot.position.set(POT.x, 0.5, POT.z);
    pot.castShadow = true;
    r.add(pot);
    this.walls.push({ rect: [POT.x - 0.8, POT.x + 0.8, POT.z - 0.8, POT.z + 0.8] });
    SEEDS.forEach((sd, i) => {
      const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), glowMat(parseInt(sd.css.slice(1), 16)));
      m.position.set(POT.x - 0.35 + i * 0.35, 1.08, POT.z);
      m.visible = false;
      this.potSeeds.push(m);
      r.add(m);
    });
    const potSign = textSprite('THE STONE POT', '#fde68a', 2.6, 'three seeds · three worlds');
    potSign.position.set(POT.x, 2.4, POT.z);
    r.add(potSign);

    this.buildGhat();
    this.buildCliffs();
    this.buildRainbow();

    // Weather: rain in wet worlds, snow in cold ones
    const n = 1300;
    const pts = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pts.set([(Math.random() - 0.5) * 44, Math.random() * 18, (Math.random() - 0.5) * 44], i * 3);
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.weatherMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.12, map: roundDot(), transparent: true, opacity: 0, depthWrite: false });
    this.weather = new THREE.Points(wg, this.weatherMat);
    this.weather.frustumCulled = false;
    r.add(this.weather);

    // The fold ripple
    this.ripple = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false }));
    r.add(this.ripple);

    // Spots: seeds, the pot
    SEEDS.forEach((sd, i) => {
      this.spots.push({
        pos: sd.spot,
        radius: 2.3,
        prompt: () => {
          if (this.lockIndex !== 2 || this.seedTaken[i]) return null;
          // A seed you can take right here wins over folding (even if you nudged the map)
          if (sd.inWorld(this.r(), this.c())) return `Pick up the ${sd.name}`;
          return this.targetDiffers() ? null : `Look closely… (a seed grows here in ${sd.where.split(':')[0]})`;
        },
        use: () => {
          if (!sd.inWorld(this.r(), this.c())) {
            this.ctx.notifyCenterToast(`NOTHING HERE IN THIS WORLD. FOLD TO ${sd.where.split(':')[0].toUpperCase()}`, 2.6);
            return;
          }
          this.seedTaken[i] = true;
          this.ctx.audio.playPulse(990, 0.12, 'triangle');
          this.ctx.notifyCenterToast(`THE ${sd.name}! IT STAYS WITH YOU IN EVERY WORLD`, 2.2);
        },
      });
    });
    this.spots.push({
      pos: POT,
      radius: 2.4,
      prompt: () => {
        if (this.lockIndex !== 2) return null;
        const n2 = this.seedTaken.filter(Boolean).length;
        if (n2 === 3) return 'Plant the three seeds in the stone pot';
        return !this.targetDiffers() && n2 > 0 ? `You have ${n2} of 3 seeds` : null;
      },
      use: () => {
        if (this.seedTaken.every(Boolean)) this.planted = true;
        else this.ctx.notifyCenterToast('THE POT NEEDS ALL THREE SEEDS', 1.8);
      },
    });
  }

  private buildIslandShrine(): void {
    const g = new THREE.Group();
    const st = mat(0xe2d3b0);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 0.4, 8), st);
    base.position.y = 0.2;
    g.add(base);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.0, 6), st);
      col.position.set(Math.cos(a) * 1.0, 1.4, Math.sin(a) * 1.0);
      g.add(col);
    }
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.4, 8), mat(0xb7791f));
    roof.position.y = 3.1;
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), mat(0xf5c451, { metalness: 0.6, roughness: 0.3 }));
    bell.position.y = 2.1;
    g.add(roof, bell);
    g.traverse((o) => ((o as THREE.Mesh).castShadow = true));
    g.position.copy(ISLAND);
    this.root.add(g);
    const sign = textSprite('THE ISLAND SHRINE', '#fde68a', 3, 'no boat, no bridge');
    sign.position.set(ISLAND.x, 4.6, ISLAND.z);
    this.root.add(sign);
  }

  /** Lock IV: two cliffs with a gorge between, a waterfall, the cave, and the dune (some worlds). */
  /** Lock V: a walkable rainbow arch and the floating island it lands on. */
  private buildRainbow(): void {
    const colors = [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x3b82f6, 0x6366f1, 0xa855f7];
    const n = 40;
    colors.forEach((col, k) => {
      const dx = (k - 3) * 0.34;
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= n; i++) {
        const z = RAINBOW_Z[0] + ((RAINBOW_Z[1] - RAINBOW_Z[0]) * i) / n;
        pts.push(new THREE.Vector3(RAINBOW_X + dx, rainbowY(z) + 0.02, z));
      }
      // Run a little into the ground at the foot, so the arch looks planted
      pts.unshift(new THREE.Vector3(RAINBOW_X + dx, -0.6, RAINBOW_Z[0] + 0.7));
      const m = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, depthWrite: false });
      this.rainbowMats.push(m);
      const band = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.17, 6, false), m);
      band.scale.y = 1;
      this.rainbow.add(band);
    });
    this.rainbow.visible = false;
    this.root.add(this.rainbow);
    // Walk on it only while it stands (walking off its side drops you safely to the ground)
    this.floors.push({
      rect: [RAINBOW_X - 1.2, RAINBOW_X + 1.2, RAINBOW_Z[1], RAINBOW_Z[0]],
      y: (_x, z) => rainbowY(z),
      on: () => this.rainbowWorld() && this.lockIndex >= 4 && this.foldT >= 1,
    });

    // The floating island, with Gaṅgā's lotus on it
    const isle = new THREE.Group();
    isle.position.copy(ISLE);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(ISLE_R, ISLE_R * 0.9, 0.5, 18), mat(0x6fa55a));
    top.position.y = -0.25;
    top.receiveShadow = true;
    const under = new THREE.Mesh(new THREE.ConeGeometry(ISLE_R * 0.95, 3.6, 9), mat(0x8a7d68));
    under.rotation.x = Math.PI;
    under.position.y = -2.3;
    under.castShadow = true;
    isle.add(top, under);
    const lotus = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), mat(i % 2 ? 0xf9a8d4 : 0xfbcfe8));
      petal.scale.set(0.45, 0.25, 1);
      const a = (i / 8) * Math.PI * 2;
      petal.position.set(Math.cos(a) * 0.34, 0.25, Math.sin(a) * 0.34);
      petal.rotation.y = -a;
      petal.rotation.x = -0.5;
      lotus.add(petal);
    }
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), glowMat(0xfde68a));
    heart.position.y = 0.32;
    lotus.add(heart);
    lotus.position.set(0, 0.05, -0.6);
    isle.add(lotus);
    this.root.add(isle);
    this.floors.push({ disc: [ISLE.x, ISLE.z, ISLE_R], y: ISLE.y });
    const sign = textSprite('THE FLOATING ISLAND', '#fbcfe8', 3, 'only a rainbow reaches it');
    sign.position.set(ISLE.x, ISLE.y + 3.4, ISLE.z + 1);
    this.root.add(sign);
    const footSign = textSprite('THE RAINBOW’S FOOT', '#fde68a', 2.8, 'sunshine + a little rain');
    footSign.position.set(RAINBOW_X - 3.2, 2.6, RAINBOW_Z[0] + 2);
    this.root.add(footSign);
  }

  private buildCliffs(): void {
    const rockMat = mat(0x8a7d68);
    const box = (x0: number, x1: number, z0: number, z1: number, y0: number, y1: number, m: THREE.Material) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m);
      b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      b.castShadow = true;
      b.receiveShadow = true;
      this.root.add(b);
      return b;
    };
    box(WEST_CLIFF[0], WEST_CLIFF[1], WEST_CLIFF[2], WEST_CLIFF[3], -0.1, CLIFF_Y, rockMat);
    box(EAST_CLIFF[0], EAST_CLIFF[1], EAST_CLIFF[2], EAST_CLIFF[3], -0.1, CLIFF_Y, rockMat);
    box(-31, -8, -38, -34, -0.1, 13, mat(0x7a6f5a)); // the high cliff behind
    box(GORGE[0], GORGE[1], -34, CLIFF_FRONT, -1.2, -0.6, mat(0x4a4036)); // the gorge floor, far below
    // Walkable tops; the gorge has no floor (unless frozen)
    this.floors.push({ rect: WEST_CLIFF, y: CLIFF_Y });
    this.floors.push({ rect: EAST_CLIFF, y: CLIFF_Y });
    this.floors.push({ rect: ICE_BRIDGE, y: CLIFF_Y, on: () => this.frozen() });
    // From the ground the cliffs (and the gorge between them) are solid walls
    this.walls.push({ rect: [WEST_CLIFF[0], EAST_CLIFF[1], -34, CLIFF_FRONT], top: CLIFF_Y });
    this.walls.push({ rect: [GORGE[0], GORGE[1], -34, CLIFF_FRONT + 0.3], top: CLIFF_Y });

    // The dune: a smooth ramp of sand (its walkable middle is DUNE)
    const geo = new THREE.PlaneGeometry(9, DUNE[3] - DUNE[2] + 1, 18, 24);
    geo.rotateX(-Math.PI / 2);
    const cx = (DUNE[0] + DUNE[1]) / 2;
    const cz = (DUNE[2] + DUNE[3]) / 2;
    const dp = geo.attributes.position.array as Float32Array;
    for (let i = 0; i < dp.length; i += 3) {
      const x = dp[i] + cx;
      const z = dp[i + 2] + cz;
      const side = smooth(clamp01(1 - (Math.abs(x - cx) - 2) / 2.5));
      dp[i + 1] = duneHeight(z) * side + Math.sin(x * 2.1 + z * 0.7) * 0.06 * side;
    }
    geo.computeVertexNormals();
    this.dune = new THREE.Mesh(geo, mat(0xdcc189));
    this.dune.position.set(cx, 0.02, cz);
    this.dune.receiveShadow = true;
    this.dune.castShadow = true;
    this.root.add(this.dune);
    this.floors.push({ rect: DUNE, y: (_x, z) => duneHeight(z), on: () => this.duneWorld() });

    // The waterfall in the gorge: water, or ice and an ice bridge, or nothing at all
    const gw = GORGE[1] - GORGE[0];
    this.gorgeFall = new THREE.Mesh(
      new THREE.BoxGeometry(gw - 1.2, 14, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x7cc4ec, roughness: 0.1, transparent: true, opacity: 0.6, depthWrite: false })
    );
    this.gorgeFall.position.set((GORGE[0] + GORGE[1]) / 2, 6, -33.6);
    this.gorgeIce = new THREE.Mesh(
      new THREE.BoxGeometry(gw - 0.8, 14, 0.9),
      new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.94 })
    );
    this.gorgeIce.position.copy(this.gorgeFall.position);
    this.iceBridge = new THREE.Mesh(
      new THREE.BoxGeometry(ICE_BRIDGE[1] - ICE_BRIDGE[0] + 0.6, 0.5, ICE_BRIDGE[3] - ICE_BRIDGE[2]),
      new THREE.MeshStandardMaterial({ color: 0x9fd8f5, emissive: 0x1e5f8a, emissiveIntensity: 0.35, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.95, flatShading: true })
    );
    this.iceBridge.position.set((ICE_BRIDGE[0] + ICE_BRIDGE[1]) / 2, CLIFF_Y - 0.25, (ICE_BRIDGE[2] + ICE_BRIDGE[3]) / 2);
    this.iceBridge.receiveShadow = true;
    // Icicles hanging under the bridge so it reads as frozen water
    for (let i = 0; i < 9; i++) {
      const len = 0.6 + ((i * 37) % 10) / 10;
      const icicle = new THREE.Mesh(
        new THREE.ConeGeometry(0.12, len, 5),
        new THREE.MeshStandardMaterial({ color: 0xc7ecff, emissive: 0x1e5f8a, emissiveIntensity: 0.3, roughness: 0.05, transparent: true, opacity: 0.9 })
      );
      icicle.rotation.x = Math.PI;
      icicle.position.set(
        (ICE_BRIDGE[0] - (ICE_BRIDGE[0] + ICE_BRIDGE[1]) / 2) + ((i + 0.5) / 9) * (ICE_BRIDGE[1] - ICE_BRIDGE[0]),
        -0.25 - len / 2,
        ((i % 3) - 1) * 0.5
      );
      this.iceBridge.add(icicle);
    }
    this.root.add(this.gorgeFall, this.gorgeIce, this.iceBridge);
    const n = 160;
    const pts = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pts.set([(GORGE[0] + GORGE[1]) / 2 + (Math.random() - 0.5) * (gw - 1.4), Math.random() * 13, -33.2 + Math.random() * 0.4], i * 3);
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.gorgeDrops = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, map: roundDot(), transparent: true, opacity: 0.8, depthWrite: false }));
    this.gorgeDrops.frustumCulled = false;
    this.root.add(this.gorgeDrops);

    // The cave in the east cliff
    const caveMouth = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 1.4, 16, 1, false, 0, Math.PI), mat(0x1c1917));
    caveMouth.rotation.z = Math.PI / 2;
    caveMouth.rotation.y = Math.PI / 2;
    caveMouth.position.set(CAVE.x, CLIFF_Y, -33.9);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.22, 6, 18, Math.PI), mat(0x6b6152));
    frame.position.set(CAVE.x, CLIFF_Y, -33.5);
    const glow = new THREE.PointLight(0xfde68a, 2.5, 7);
    glow.position.set(CAVE.x, CLIFF_Y + 1, -33);
    this.root.add(caveMouth, frame, glow);
    const caveSign = textSprite('THE CLIFF CAVE', '#fde68a', 3, 'no stairs, no rope, no bridge');
    caveSign.position.set(CAVE.x, CLIFF_Y + 3, CAVE.z);
    this.root.add(caveSign);
    const ledgeSign = textSprite('THE WEST LEDGE', '#e7d3a3', 2.6, 'sand blows up here… in some worlds');
    ledgeSign.position.set(-27.2, 3.2, -18.5);
    this.root.add(ledgeSign);
  }

  private buildGhat(): void {
    // Stone steps down to the water, a little shrine, and Gaṅgā's light falling into the river
    const st = mat(0xd6c7a1);
    for (let i = 0; i < 4; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(5, 0.3, 0.7), st);
      s.position.set(GHAT.x, -0.15 - i * 0.3, RIVER[0] + 0.3 + i * 0.6);
      s.receiveShadow = true;
      this.root.add(s);
    }
    const mandapa = new THREE.Group();
    for (const [dx, dz] of [[-1.6, -1.2], [1.6, -1.2], [-1.6, -3.4], [1.6, -3.4]]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 2.6, 6), st);
      col.position.set(GHAT.x + dx, 1.3, GHAT.z + dz - 0.2);
      mandapa.add(col);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4, 0.4, 3.0), mat(0xb7791f));
    roof.position.set(GHAT.x, 2.8, GHAT.z - 2.5);
    mandapa.add(roof);
    this.root.add(mandapa);
    this.fallCore = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 60, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xe0f7ff, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
    this.fallCore.position.set(FALL_X, 30, FALL_Z);
    this.fallGlow = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.6, 60, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }));
    this.fallGlow.position.copy(this.fallCore.position);
    this.root.add(this.fallCore, this.fallGlow);
    for (let i = 0; i < 2; i++) {
      const copy = this.fallGlow.clone();
      copy.material = (this.fallGlow.material as THREE.MeshBasicMaterial).clone();
      (copy.material as THREE.MeshBasicMaterial).color.setHex(i ? 0xfde68a : 0xf9a8d4);
      (copy.material as THREE.MeshBasicMaterial).opacity = 0.09;
      copy.scale.set(0.6, 1, 0.6);
      copy.visible = false;
      this.fallCopies.push(copy);
      this.root.add(copy);
    }
    const n = 220;
    const pts = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) pts.set([FALL_X + (Math.random() - 0.5) * 1.2, Math.random() * 40, FALL_Z + (Math.random() - 0.5) * 1.2], i * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    this.fallDrops = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 0.18, map: roundDot(), transparent: true, opacity: 0.9, depthWrite: false }));
    this.fallDrops.frustumCulled = false;
    this.root.add(this.fallDrops);
    const sign = textSprite('GAṄGĀ’S GHAT', '#bae6fd', 3, 'her light falls here in every world');
    sign.position.set(GHAT.x, 4.0, GHAT.z - 2.5);
    this.root.add(sign);
  }

  // ───────────── folding ─────────────

  private targetDiffers(): boolean {
    return this.target.rain !== this.world.rain || this.target.cold !== this.world.cold;
  }

  private startFold(): void {
    this.foldFrom = { ...this.shown };
    this.foldT = 0;
    this.foldPulse = 1;
    this.world = { ...this.target };
    this.ctx.audio.playBreakoutRiser(7);
    this.ctx.notifyCenterToast(`⟲ FOLDED INTO A ${this.worldName(this.world.rain, this.world.cold)} WORLD`, 2);
    this.checkStranded();
  }

  /** A friend folded: the world changes for everyone. */
  private remoteWorld(rain: number, cold: number): void {
    if (rain === this.world.rain && cold === this.world.cold) return;
    this.foldFrom = { ...this.shown };
    this.foldT = 0;
    this.foldPulse = 1;
    this.world = { rain, cold };
    this.target = { rain, cold };
    this.checkStranded();
  }

  private checkStranded(): void {
    // Folding while standing on ice or a dry riverbed that isn't there in the new world: you'll fall
    // (the base respawns you on solid ground); say why
    if (this.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.1) === null) {
      this.ctx.notifyCenterToast('SPLASH! IN THIS WORLD THERE WAS WATER UNDER YOUR FEET', 2.2);
    }
  }

  private worldName(rain: number, cold: number): string {
    const wet = ['VERY DRY', 'DRY', 'RAINY', 'WET', 'VERY WET'][rain];
    const temp = ['HOT', 'WARM', 'MILD', 'COLD', 'ICE-AGE'][cold];
    return `${wet}, ${temp}`;
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    if (lock === 0) {
      this.ctx.grantPower('fold');
      this.tellOnce([
        'Gaṅgā’s valley. The river is wide and deep, and there is no bridge. In this world, anyway.',
        'Every world that could have grown from the same beginning is on one big map (look at the corner panel). Q makes your pick drier, E wetter. Pick a world with little rain, then press SPACE to fold the map and step into it.',
      ]);
      this.setCheckpoint(new THREE.Vector3(0, 0, 12), 0);
    } else if (lock === 1) {
      this.setCheckpoint(new THREE.Vector3(0, 0, -4.5), 0);
      this.ctx.narrate([
        'A shrine on an island, in a deep lake. No boat, no bridge. Drying the lake won’t help: it’s a deep stone pit.',
        'But in some possible worlds there was an ice age… Press C for colder (Z for warmer). Keep enough rain for a lake, then fold.',
      ]);
    } else if (lock === 2) {
      this.setCheckpoint(new THREE.Vector3(0, 0, -5.5), Math.PI);
      this.ctx.narrate([
        'Three lotus seeds, each from a world the others never knew: a warm wet one, a cold dry one, a warm dry one. The map shows where each grows.',
        'Seeds stay with you when you fold. Careful folding on ice, though: melt it and you’ll get wet feet!',
      ]);
    } else if (lock === 3) {
      this.reachedLedge = false;
      this.setCheckpoint(new THREE.Vector3(-18, 0, -10), Math.PI * 0.1);
      this.ctx.narrate([
        'High in the west cliff there’s a cave, and no way up. But you don’t need ONE world that has a way up. You can borrow a piece from each!',
        'In a warm, dry world the wind piles a sand dune against the cliff: climb it. From the ledge, fold again: in an ice age the waterfall in the gorge freezes into a bridge.',
      ]);
    } else if (lock === 4) {
      this.setCheckpoint(new THREE.Vector3(RAINBOW_X - 3, 0, -16), Math.PI);
      this.ctx.narrate([
        'North-east of the lake an island floats in the sky, with Gaṅgā’s lotus on it. Nothing reaches it… except, in some worlds, a rainbow.',
        'A rainbow needs sunshine AND rain at the same moment: warm, with a little rain. Find that world on the map (the striped squares) and fold there, then walk up the rainbow.',
      ]);
    } else if (lock === 5) {
      this.setCheckpoint(new THREE.Vector3(6, 0, -4), Math.PI / 2);
      this.ctx.narrate([
        'The seeds are planted, the cave is yours, and you have walked on a rainbow. Now walk to Gaṅgā’s ghat, east of the lake by the river, where her light falls from the sky in every single world. Hold SPACE at the water.',
      ]);
    }
  }

  // ───────────── per frame ─────────────

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    // Pick a world on the map
    if (this.pressed(input, 'KeyQ')) this.moveTarget(-1, 0);
    if (this.pressed(input, 'KeyE')) this.moveTarget(1, 0);
    if (this.pressed(input, 'KeyZ')) this.moveTarget(0, -1);
    if (this.pressed(input, 'KeyC')) this.moveTarget(0, 1);
    let prompt: string | undefined;
    // SPACE folds, unless something right here can be used (pick up a seed, plant the pot)
    if (this.targetDiffers() && this.foldT >= 1 && !this.spotInReach()) {
      prompt = `SPACE · FOLD INTO THE ${this.worldName(this.target.rain, this.target.cold)} WORLD`;
      if (this.pressed(input, 'Space')) {
        this.startFold();
        input.justPressed.delete('Space');
      }
    }

    let warp = this.foldPulse * 0.9;
    let strain = this.foldPulse * 0.4;
    // Blend what you see
    this.foldT = Math.min(1, this.foldT + dt / 1.3);
    const k = smooth(this.foldT);
    const wr = this.world.rain / (STEPS - 1);
    const wc = this.world.cold / (STEPS - 1);
    this.shown.rain = lerp(this.foldFrom.rain, wr, this.foldT >= 1 ? 1 : k);
    this.shown.cold = lerp(this.foldFrom.cold, wc, this.foldT >= 1 ? 1 : k);
    this.foldPulse = Math.max(0, this.foldPulse - dt * 0.9);

    if (this.lockIndex === 0) {
      if (this.pos.z < RIVER[0] - 0.6 && this.pos.y > -0.3) this.solve(0);
    } else if (this.lockIndex === 1) {
      if (this.near(ISLAND, 2.3) && this.pos.y > 0.2) this.solve(1);
    } else if (this.lockIndex === 2) {
      if (this.planted) this.solve(2);
    } else if (this.lockIndex === 3) {
      if (this.onLedge() && !this.reachedLedge) {
        this.reachedLedge = true;
        this.setCheckpoint(LEDGE.clone(), Math.PI / 2);
        this.ctx.narrate(['You’re on the ledge, thanks to a dune from a dry world. The dune can go now: the ledge is here in every world. Fold into an ice age (C, and E for rain).']);
      }
      if (this.near(CAVE, 2.2) && this.pos.y > CLIFF_Y - 0.4) this.solve(3);
      else if (!prompt && this.pos.y < 1 && this.near(new THREE.Vector3(-22, 0, -15.5), 3) && !this.duneWorld()) prompt = 'NO DUNE IN THIS WORLD · FOLD TO A WARM, DRY ONE (Q, Z, SPACE)';
      else if (!prompt && this.onLedge() && !this.frozen()) prompt = 'THE GORGE IS OPEN HERE · FOLD TO AN ICE AGE (C, E, SPACE)';
    } else if (this.lockIndex === 4) {
      if (Math.hypot(this.pos.x - ISLE.x, this.pos.z - ISLE.z) < ISLE_R - 0.3 && this.pos.y > ISLE.y - 0.4) this.solve(4);
      else if (!prompt && this.pos.y < 1 && this.near(RAINBOW_FOOT, 4) && !this.rainbowWorld())
        prompt = 'NO RAINBOW IN THIS WORLD · FOLD TO A WARM ONE WITH A LITTLE RAIN';
      else if (!prompt && this.rainbowWorld() && this.pos.y < 1 && this.near(RAINBOW_FOOT, 4)) prompt = 'A RAINBOW! WALK UP IT';
    } else if (this.lockIndex === 5) {
      const h = this.holdToFinish(dt, input, GHAT, 2.8, 2.8, 5);
      warp = Math.max(warp, h * 0.45);
      strain = Math.max(strain, h * 0.15);
      if (h > 0) {
        // She flows in three worlds at once: the valley drifts smoothly through them
        const worlds = [[0, 0.25], [1, 0.1], [0.75, 1]];
        const phase = t * 0.9;
        const i0 = Math.floor(phase) % 3;
        const i1 = (i0 + 1) % 3;
        const f = smooth(phase - Math.floor(phase));
        const blend = smooth(clamp01(h * 3));
        this.shown.rain = lerp(this.shown.rain, lerp(worlds[i0][0], worlds[i1][0], f), blend);
        this.shown.cold = lerp(this.shown.cold, lerp(worlds[i0][1], worlds[i1][1], f), blend);
      }
      this.fallCopies.forEach((cpy, i) => {
        cpy.visible = h > 0.02;
        const spread = (1 - smooth(h)) * 6;
        cpy.position.set(FALL_X + (i ? spread : -spread), 30, FALL_Z + 2);
      });
      if (this.near(GHAT, 2.8)) prompt = h > 0 ? `ONE RIVER IN EVERY WORLD… ${Math.round(h * 100)}%` : 'HOLD SPACE AT GAṄGĀ’S WATER';
    }

    // The rainbow fades in only in its worlds (and only once it is this puzzle's turn)
    const wantRainbow = this.lockIndex >= 4 && this.rainbowWorld() && this.foldT >= 1 ? 1 : 0;
    this.rainbowShown += (wantRainbow - this.rainbowShown) * Math.min(1, dt * 2.5);
    this.rainbow.visible = this.rainbowShown > 0.02;
    this.rainbowMats.forEach((m, i) => (m.opacity = this.rainbowShown * (0.72 + Math.sin(t * 2 + i * 0.6) * 0.08)));

    this.paint(dt, t);

    let metric = `THIS WORLD · rain ${this.dots(this.world.rain)} cold ${this.dots(this.world.cold)}\n${this.describe(this.world.rain, this.world.cold)}`;
    if (this.targetDiffers()) {
      metric += `\nPICKED · rain ${this.dots(this.target.rain)} cold ${this.dots(this.target.cold)} → ${this.describe(this.target.rain, this.target.cold)}`;
    }
    if (this.lockIndex === 2) metric += `\nSEEDS · ${this.seedTaken.filter(Boolean).length} / 3`;
    return {
      metricText: metric,
      centerPrompt: prompt,
      warpPulse: warp,
      strainLevel: strain || undefined,
      activePowers: this.foldPulse > 0.05 || this.targetDiffers() ? ['fold'] : [],
    };
  }

  private moveTarget(dr: number, dc: number): void {
    const nr = Math.max(0, Math.min(STEPS - 1, this.target.rain + dr));
    const nc = Math.max(0, Math.min(STEPS - 1, this.target.cold + dc));
    if (nr === this.target.rain && nc === this.target.cold) {
      this.ctx.audio.playErrorThud();
      return;
    }
    this.target = { rain: nr, cold: nc };
    this.ctx.audio.playPulse(520 + nr * 60 + nc * 30, 0.06, 'sine');
  }

  /** Make the valley look like the world you're in (blending during a fold). */
  private paint(dt: number, t: number): void {
    const R = this.shown.rain;
    const C = this.shown.cold;
    const snow = smooth(clamp01((C - 0.45) / 0.4));
    // Ground and leaves
    const sand = new THREE.Color(0xd9bb7c);
    const green = new THREE.Color(0x71894a);
    const white = new THREE.Color(0xb4c0d0);
    this.groundMat.color.copy(sand).lerp(green, smooth(clamp01(R * 1.3 - 0.1))).lerp(white, snow * 0.9);
    this.leafMat.color.copy(new THREE.Color(0x9a8a4a)).lerp(new THREE.Color(0x2f8f3e), smooth(clamp01(R * 1.3))).lerp(white, snow * 0.8);
    const lush = smooth(clamp01(R * 1.6 - 0.35)) * (1 - snow);
    for (const g of this.grass) {
      g.visible = lush > 0.02;
      g.scale.y = lush;
    }
    const treeScale = 0.45 + 0.75 * smooth(clamp01(R));
    this.trees.forEach((tr, i) => tr.scale.setScalar(treeScale * (0.9 + (i % 3) * 0.1)));
    const dry = smooth(clamp01((0.45 - R) / 0.3)) * (1 - snow);
    this.cacti.forEach((cc) => {
      cc.visible = dry > 0.02;
      cc.scale.setScalar(Math.max(0.01, dry));
    });
    this.snowCaps.forEach((cap) => cap.scale.setScalar(0.4 + snow * 1.3));

    // Water: river and lake levels, ice
    const frozenLook = smooth(clamp01((C - 0.55) / 0.2)) * smooth(clamp01((R - 0.35) / 0.15));
    const riverLevel = smooth(clamp01((R - 0.25) / 0.4));
    this.riverWater.mesh.visible = riverLevel > 0.02 && frozenLook < 0.98;
    this.riverWater.mesh.position.y = -1.3 + riverLevel * 1.02;
    this.riverWater.update(t);
    this.riverIce.visible = frozenLook > 0.02;
    (this.riverIce.material as THREE.MeshStandardMaterial).opacity = 0.92 * frozenLook;
    const lakeLevel = smooth(clamp01((R - 0.2) / 0.45));
    this.lakeWater.mesh.visible = lakeLevel > 0.02 && frozenLook < 0.98;
    this.lakeWater.mesh.position.y = -5.6 + lakeLevel * 5.3;
    this.lakeWater.update(t + 1.3);
    this.lakeIce.visible = frozenLook > 0.02;
    (this.lakeIce.material as THREE.MeshStandardMaterial).opacity = 0.93 * frozenLook;

    // Things that only exist in some worlds
    const iceCave = smooth(clamp01((C - 0.45) / 0.3));
    this.iceCave.visible = iceCave > 0.05;
    this.iceCave.scale.setScalar(Math.max(0.05, iceCave));
    const lotus = smooth(clamp01((R - 0.6) / 0.15)) * smooth(clamp01((0.35 - C) / 0.15));
    this.lotusPads.visible = lotus > 0.05 && this.lakeWater.mesh.visible;
    this.lotusPads.position.y = this.lakeWater.mesh.position.y + 0.06;
    this.lotusPads.scale.setScalar(Math.max(0.05, lotus));
    const desert = smooth(clamp01((0.3 - R) / 0.15)) * smooth(clamp01((0.35 - C) / 0.15));
    this.desertFlower.visible = desert > 0.05;
    this.desertFlower.scale.setScalar(Math.max(0.05, desert));
    this.bush.visible = desert < 0.95;
    this.bush.scale.setScalar(Math.max(0.05, 1 - desert) * (1 - snow * 0.4));

    // Lock IV: the dune grows from the ground in warm, dry worlds; the gorge's waterfall flows or freezes
    const duneLook = smooth(clamp01((0.3 - R) / 0.15)) * smooth(clamp01((0.35 - C) / 0.15));
    this.dune.visible = duneLook > 0.02;
    this.dune.scale.y = Math.max(0.02, duneLook);
    const flowing = riverLevel > 0.05 && frozenLook < 0.98;
    this.gorgeFall.visible = flowing;
    (this.gorgeFall.material as THREE.MeshStandardMaterial).opacity = 0.6 * riverLevel * (1 - frozenLook);
    this.gorgeIce.visible = frozenLook > 0.02;
    this.iceBridge.visible = frozenLook > 0.02;
    (this.gorgeIce.material as THREE.MeshStandardMaterial).opacity = 0.94 * frozenLook;
    (this.iceBridge.material as THREE.MeshStandardMaterial).opacity = 0.95 * frozenLook;
    this.gorgeDrops.visible = flowing;
    if (flowing) {
      const gp = this.gorgeDrops.geometry.attributes.position.array as Float32Array;
      for (let i = 1; i < gp.length; i += 3) {
        gp[i] -= dt * 12;
        if (gp[i] < -0.8) gp[i] += 13.5;
      }
      this.gorgeDrops.geometry.attributes.position.needsUpdate = true;
    }

    // Seeds glow only in their own world (and only until picked)
    SEEDS.forEach((sd, i) => {
      const m = this.seedMeshes[i];
      const here = this.lockIndex === 2 && !this.seedTaken[i] && sd.inWorld(this.r(), this.c()) && this.foldT >= 1;
      m.visible = here;
      m.rotation.y += dt * 2;
      const baseY = i === 0 ? this.lakeWater.mesh.position.y + 0.35 : 0.7;
      m.position.y = baseY + Math.sin(t * 2.5 + i) * 0.1;
      this.potSeeds[i].visible = this.planted || this.lockIndex > 2;
    });

    // Previews of the picked world's water
    const diff = this.targetDiffers();
    const tR = this.target.rain / (STEPS - 1);
    const tC = this.target.cold / (STEPS - 1);
    const tFrozen = this.target.cold >= 3 && this.target.rain >= 2;
    const pr = this.previewRiver.material as THREE.MeshBasicMaterial;
    const pl = this.previewLake.material as THREE.MeshBasicMaterial;
    const pulse = 0.18 + Math.sin(t * 4) * 0.08;
    this.previewRiver.visible = diff;
    this.previewLake.visible = diff;
    pr.color.setHex(tFrozen ? 0xffffff : tR <= 0.25 ? 0xd9bb7c : 0x7dd3fc);
    pl.color.copy(pr.color);
    pr.opacity = pulse;
    pl.opacity = pulse;
    this.previewRiver.position.y = tFrozen ? -0.1 : tR <= 0.25 ? -1.15 : -1.3 + smooth(clamp01((tR - 0.25) / 0.4)) * 1.02 + 0.03;
    this.previewLake.position.y = tFrozen ? -0.05 : -5.6 + smooth(clamp01((tR - 0.2) / 0.45)) * 5.3 + 0.03;
    void tC;

    // Weather
    const rainy = smooth(clamp01((R - 0.55) / 0.3)) * (1 - snow);
    const snowy = snow * smooth(clamp01((R - 0.15) / 0.3) + 0.3);
    this.weatherMat.opacity = Math.max(rainy * 0.6, snowy * 0.9);
    this.weatherMat.size = snowy > rainy ? 0.16 : 0.09;
    this.weatherMat.color.setHex(snowy > rainy ? 0xffffff : 0xbfdbfe);
    this.weather.visible = this.weatherMat.opacity > 0.03;
    if (this.weather.visible) {
      this.weather.position.set(this.pos.x, 0, this.pos.z);
      const p = this.weather.geometry.attributes.position.array as Float32Array;
      const speed = snowy > rainy ? 2.2 : 13;
      for (let i = 0; i < p.length; i += 3) {
        p[i + 1] -= dt * speed;
        if (snowy > rainy) p[i] += Math.sin(t + i) * dt * 0.3;
        if (p[i + 1] < 0) p[i + 1] += 18;
      }
      this.weather.geometry.attributes.position.needsUpdate = true;
    }
    const fog = this.ctx.scene.fog as THREE.Fog | null;
    if (fog) fog.color.copy(new THREE.Color(0xe6d8bc)).lerp(new THREE.Color(0xb8c4d0), rainy * 0.6).lerp(new THREE.Color(0xeef3f8), snow * 0.7);

    // Gaṅgā's light and the fold ripple
    (this.fallCore.material as THREE.MeshBasicMaterial).opacity = 0.45 + Math.sin(t * 3) * 0.1;
    const fp = this.fallDrops.geometry.attributes.position.array as Float32Array;
    for (let i = 1; i < fp.length; i += 3) {
      fp[i] -= dt * 16;
      if (fp[i] < -0.5) fp[i] += 40;
    }
    this.fallDrops.geometry.attributes.position.needsUpdate = true;
    this.ripple.position.set(this.pos.x, this.pos.y + 1, this.pos.z);
    this.ripple.scale.setScalar(1 + (1 - this.foldPulse) * 26);
    (this.ripple.material as THREE.MeshBasicMaterial).opacity = this.foldPulse * 0.3;
  }

  protected objective(): THREE.Vector3 | null {
    switch (this.lockIndex) {
      case 0:
        return this.riverDry() || this.frozen() ? new THREE.Vector3(0, 0, -4) : new THREE.Vector3(0, 0, RIVER[1] + 1.2);
      case 1:
        return this.frozen() ? new THREE.Vector3(ISLAND.x, ISLAND.y, ISLAND.z) : new THREE.Vector3(0, 0, LAKE[3] + 1.6);
      case 2: {
        if (this.seedTaken.every(Boolean)) return POT;
        // The seed of the world you're in, else the nearest one still missing
        const here = SEEDS.findIndex((sd, i) => !this.seedTaken[i] && sd.inWorld(this.r(), this.c()));
        if (here >= 0) return SEEDS[here].spot;
        const next = SEEDS.findIndex((_, i) => !this.seedTaken[i]);
        return SEEDS[next].spot;
      }
      case 3:
        if (!this.onLedge()) return new THREE.Vector3(-22, 0, -15.6);
        return this.frozen() ? CAVE : new THREE.Vector3(GORGE[0] - 0.8, CLIFF_Y, -30.5);
      case 4:
        if (this.pos.y > 1.5) return ISLE.clone();
        return RAINBOW_FOOT;
      default:
        return GHAT;
    }
  }

  protected hints(): string[] {
    return [
      'Press Q two or three times (watch the gold square move left on the map, to DRY), then SPACE. The river dries up: walk down the bank and across its bed to the far side.',
      'Press C until your pick is COLD (the top rows of the map), and E so it has enough rain for a lake. SPACE folds. The lake freezes: walk across the ice to the island.',
      'Walk off the island while the ice holds. For each seed: pick its world on the map (its coloured dots), fold with SPACE, walk to it (the light shows where) and SPACE. Then take all three to the stone pot. To cross the river, fold to a dry world.',
      'Go to the foot of the west cliff (left of the lake). Pick a warm, dry world (Q and Z until your pick is in the bottom-left sandy squares) and SPACE: a dune appears. Climb it to the ledge. On the ledge pick an ice age (C up to the top rows, E for some rain) and SPACE: the waterfall freezes into a bridge. Cross to the cave.',
      'Walk to the foot of the rainbow, north-east of the lake. On the map pick a warm square with a little rain (Z for warmer; Q / E until it is DRY or RAINY, not WET), and SPACE. The rainbow appears: walk up it to the floating island.',
      'Walk to the stone steps by the river, east of the lake, where the column of light falls. Hold SPACE there.',
    ];
  }

  protected resetLockState(): void {
    if (this.lockIndex <= 1) this.target = { ...this.world };
  }

  protected stageShared(): SharedField[] {
    return [
      {
        key: 'world',
        kind: 'any',
        get: () => [this.world.rain, this.world.cold],
        set: (v) => {
          const [rain, cold] = v as number[];
          this.remoteWorld(Number(rain), Number(cold));
        },
      },
      { key: 'seeds', kind: 'max', get: () => this.seedTaken.slice(), set: (v) => (v as boolean[]).forEach((b, i) => b && (this.seedTaken[i] = true)) },
      { key: 'planted', kind: 'max', get: () => this.planted, set: (v) => (this.planted = this.planted || Boolean(v)) },
    ];
  }

  teamPart(): string | null {
    const me = this.team.rank;
    if (this.lockIndex === 2) return me === 0 ? 'You are the FOLDER: pick each seed’s world for the team (Q / E / Z / C, SPACE).' : `Fetch the ${SEEDS[(me - 1) % 3].name} when the folder takes you to its world.`;
    if (this.lockIndex <= 1) return me === 0 ? 'Fold the world (Q / E / Z / C, SPACE). Everyone moves with you!' : 'Read the map in the corner and tell the folder which world to pick.';
    if (this.lockIndex === 3)
      return me === 0
        ? 'You are the FOLDER: fold to the dune world, wait until everyone is up on the ledge, then fold to the ice age.'
        : 'Climb the dune to the ledge, wait for the ice, then cross the frozen waterfall to the cave.';
    if (this.lockIndex === 4)
      return me === 0 ? 'You are the FOLDER: find the rainbow world (warm, a little rain) and keep it while everyone climbs.' : 'Walk up the rainbow to the floating island.';
    return 'Meet at Gaṅgā’s ghat and hold SPACE together.';
  }

  drawHigherView(c: CanvasRenderingContext2D, w: number, h: number, t: number): HigherView {
    const gx = 46;
    const gy = 10;
    const cw = (w - gx - 10) / STEPS;
    const ch = (h - gy - 28) / STEPS;
    c.font = '9px "JetBrains Mono", monospace';
    for (let ri = 0; ri < STEPS; ri++) {
      for (let ci = 0; ci < STEPS; ci++) {
        const x = gx + ri * cw;
        const y = gy + (STEPS - 1 - ci) * ch;
        const R = ri / (STEPS - 1);
        const C = ci / (STEPS - 1);
        const col = new THREE.Color(0xd9bb7c).lerp(new THREE.Color(0x4f9a5a), R).lerp(new THREE.Color(0xe8f0f8), smooth(clamp01((C - 0.45) / 0.4)) * 0.85);
        c.fillStyle = `#${col.getHexString()}`;
        c.globalAlpha = 0.55;
        c.fillRect(x + 1, y + 1, cw - 2, ch - 2);
        c.globalAlpha = 1;
        // Lock hints: where the river is dry / the lake freezes
        if (this.lockIndex === 3) {
          const duneCell = ri <= 1 && ci <= 1;
          const iceCell = ci >= 3 && ri >= 2;
          if (duneCell || iceCell) {
            const next = this.onLedge() ? iceCell : duneCell;
            c.strokeStyle = duneCell ? `rgba(251,191,36,${next ? 0.95 : 0.4})` : `rgba(125,211,252,${next ? 0.95 : 0.4})`;
            c.lineWidth = next ? 1.6 : 1;
            c.setLineDash([3, 2]);
            c.strokeRect(x + 2.5, y + 2.5, cw - 5, ch - 5);
            c.setLineDash([]);
          }
        }
        if (this.lockIndex === 4 && ri >= 1 && ri <= 2 && ci <= 1) {
          const hue = ((t * 60 + ri * 40 + ci * 25) % 360).toFixed(0);
          c.strokeStyle = `hsl(${hue}, 90%, 65%)`;
          c.lineWidth = 1.8;
          c.setLineDash([3, 2]);
          c.strokeRect(x + 2.5, y + 2.5, cw - 5, ch - 5);
          c.setLineDash([]);
        }
        if ((this.lockIndex === 0 && ri <= 1) || (this.lockIndex === 1 && ci >= 3 && ri >= 2)) {
          c.strokeStyle = 'rgba(125,245,200,0.9)';
          c.lineWidth = 1;
          c.setLineDash([3, 2]);
          c.strokeRect(x + 2.5, y + 2.5, cw - 5, ch - 5);
          c.setLineDash([]);
        }
      }
    }
    // Seeds' worlds
    if (this.lockIndex === 2) {
      SEEDS.forEach((sd, i) => {
        if (this.seedTaken[i]) return;
        for (const [ri, ci] of sd.cells) {
          c.beginPath();
          c.arc(gx + ri * cw + cw / 2, gy + (STEPS - 1 - ci) * ch + ch / 2, 3.5, 0, Math.PI * 2);
          c.fillStyle = sd.css;
          c.fill();
        }
      });
    }
    // You (the world you're in) and your pick
    const wx = gx + this.world.rain * cw;
    const wy = gy + (STEPS - 1 - this.world.cold) * ch;
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2.5;
    c.strokeRect(wx + 1, wy + 1, cw - 2, ch - 2);
    c.fillStyle = '#ffffff';
    c.fillText('YOU', wx + 4, wy + ch - 5);
    if (this.targetDiffers()) {
      const tx = gx + this.target.rain * cw;
      const ty = gy + (STEPS - 1 - this.target.cold) * ch;
      c.strokeStyle = `rgba(245,196,81,${0.6 + Math.sin(t * 6) * 0.4})`;
      c.lineWidth = 2.5;
      c.strokeRect(tx + 2, ty + 2, cw - 4, ch - 4);
      // The fold: a curve from you to the pick
      c.strokeStyle = 'rgba(245,196,81,0.7)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(wx + cw / 2, wy + ch / 2);
      c.quadraticCurveTo((wx + tx) / 2 + cw / 2, Math.min(wy, ty) - 12, tx + cw / 2, ty + ch / 2);
      c.stroke();
    }
    // Axes
    c.fillStyle = '#cbd5e1';
    c.fillText('DRY  ← Q   RAIN   E →  WET', gx + 2, h - 14);
    c.save();
    c.translate(12, gy + (STEPS * ch) / 2 + 30);
    c.rotate(-Math.PI / 2);
    c.fillText('WARM ← Z  C → COLD', 0, 0);
    c.restore();
    const captions = [
      'Every possible world from one beginning, on one map. The dashed squares have a dry river. Pick one, then fold.',
      'The dashed squares are ice ages with a full lake: frozen solid.',
      'Each coloured dot is a world where a seed grows. Fold to it, fetch the seed, fold on.',
      this.onLedge()
        ? 'You’re on the ledge. Now the blue squares: an ice age freezes the gorge’s waterfall into a bridge.'
        : 'Sand squares (bottom left) pile a dune against the cliff. Blue squares freeze the gorge. Fold to one, then the other.',
      'The rainbow squares: warm, with a little rain. Only there do sunshine and raindrops meet to make a bridge of colours.',
      'Gaṅgā flows in every square of this map at once. That is what a river from above all worlds looks like.',
    ];
    return { title: 'THE VIEW FROM 8D', tag: 'EVERY POSSIBLE WORLD', caption: captions[Math.min(5, this.lockIndex)] };
  }
}
