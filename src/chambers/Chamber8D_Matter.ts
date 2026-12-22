import * as THREE from 'three';
import { ChamberUpdateResult, HigherView, InputState, PowerId, STAGE_CATALOG, SharedField } from '../core/types';
import { HumanStage } from './human/HumanStage';
import { clamp01, glowMat, mat, rock, smooth, starField, textSprite } from './human/WorldKit';
import { Burst, floatingIsland } from './human/matter/MatterProps';
import { softDot } from './human/laws/softDot';

/**
 * 8D · THE DANCE OF MAKING. You stay human; now you can turn energy into matter and back.
 * Different beginnings: universes that start with more matter, less matter, or none.
 *
 *  I    Stones from light: make stepping stones (Q) across the void. Each stone costs energy;
 *       unmaking a boulder (E) gives it back. Nothing is ever made from nothing (E = mc²).
 *  II   The golden seed: choose how much matter a new universe begins with, and watch it grow:
 *       too little stays a thin dark fog, too much collapses into a black hole, just right makes stars.
 *  III  Light a star: in a dark universe, pull thin gas together (Q) until gravity squeezes it
 *       so hard it shines. Its light shows the path on.
 *  IV   Make a planet: three orbits circle your star. Too close bakes, too far freezes; only the
 *       middle orbit keeps water liquid (the "Goldilocks zone"). Unmake a failed planet (E) to try again.
 *  V    Matter meets antimatter: shimmering antimatter blocks fill the last stretch of void before
 *       the ring. Q makes matter right where one floats: they meet, flash into pure light, and both
 *       vanish (you get back the energy of both). Then build stones over the cleared void.
 *  BREAKOUT  Śiva's ring of fire: making and unmaking are one dance.
 */

const CELL = 2;
/** Platform A ends here (z), platform B begins here. The void lies between. */
const GAP_NEAR = 4;
const GAP_FAR = -8;
const VOID_X = 8;
const START_ENERGY = 3;
const MAX_ENERGY = 9;
const BOULDER_ENERGY = 2;
const CLUMPS_NEEDED = 8;
const SEED_LOW = 0.42;
const SEED_HIGH = 0.58;

const PLANET_COST = 2;
const STARLIGHT_GIFT = 4;
/** The three orbits round the star (near · middle · far); only the middle keeps water liquid. */
const ORBIT_R = [3.4, 5.4, 7.4];
const ORBIT_Y = 2.8;
const ORBIT_SPEED = [0.5, 0.32, 0.2];
const ORBIT_NAMES = ['CLOSE TO THE STAR', 'IN THE MIDDLE', 'FAR FROM THE STAR'];
type PlanetKind = 'baked' | 'ocean' | 'ice';
const PLANET_KIND: PlanetKind[] = ['baked', 'ocean', 'ice'];

/** V: the antimatter field, three rows of void cells between the bridge of starlight and the ring. */
const ANTI_ROWS = [-19, -20, -21];
const ANTI_COLS = [-2, -1, 0, 1, 2];
/** Where antimatter floats at the start ([i, j] cells); the rest of the field is empty void. */
const ANTI_CELLS: [number, number][] = [
  [-1, -19], [1, -19],
  [-1, -20], [0, -20], [1, -20],
  [0, -21], [1, -21], [-2, -21],
];
/** Stones someone already built across the field (matter: safe to stand on). */
const FIELD_STONES: [number, number][] = [
  [0, -19],
  [-1, -21],
];
/** Platform C (the ring) now begins here; the antimatter field lies between it and the bridge. */
const ISLAND_C_NEAR = -42;
const ANTI_TOPUP = 3;

const EGG = new THREE.Vector3(-4, 0, -14);
const DARK = new THREE.Vector3(4, 0, -18);
const RING = new THREE.Vector3(0, 0, -44);

interface Boulder {
  mesh: THREE.Object3D;
  pos: THREE.Vector3;
  gone: boolean;
  shrink: number;
}

interface Planet {
  group: THREE.Group;
  body: THREE.Mesh;
  clouds: THREE.Mesh | null;
  steam: THREE.Mesh | null;
  /** 0..1 how far it has formed. */
  t: number;
  angle: number;
  dying: boolean;
  announced: boolean;
}

interface StoneMesh {
  mesh: THREE.Group;
  grow: number;
  dying: boolean;
}

type SeedOutcome = 'idle' | 'little' | 'right' | 'much';

const cellId = (i: number, j: number) => (i + 20) * 100 + (j + 50);
/** Every cell a stone can be made in: the void (lock I) and the antimatter field (lock V). */
const STONE_CELLS: number[] = [];
for (let i = -3; i <= 3; i++) for (let j = -4; j <= 1; j++) STONE_CELLS.push(cellId(i, j));
for (const i of ANTI_COLS) for (const j of ANTI_ROWS) STONE_CELLS.push(cellId(i, j));
const cellOf = (id: number): [number, number] => [Math.floor(id / 100) - 20, (id % 100) - 50];
const cellCentre = (i: number, j: number) => new THREE.Vector3(i * CELL, 0, j * CELL + 1);

export class Chamber8D_Matter extends HumanStage {
  readonly meta = STAGE_CATALOG[8];

  // ---- energy & matter ----
  private energy = START_ENERGY;
  private stones = new Set<number>();
  private stoneMeshes = new Map<number, StoneMesh>();
  private boulders: Boulder[] = [];
  private bursts: Burst[] = [];
  private makeRing!: THREE.Mesh;
  private unmakeRing!: THREE.Mesh;
  private makeCell: number | null = null;
  private unmakeTarget: { kind: 'stone'; id: number } | { kind: 'boulder'; b: Boulder } | null = null;
  private lastNoEnergyToast = 0;

  // ---- the golden seed ----
  private seed = 0.15;
  private seedRun: SeedOutcome = 'idle';
  private seedT = 0;
  private eggMesh!: THREE.Mesh;
  private globe!: THREE.Mesh;
  private globeCentre = new THREE.Vector3(EGG.x - 2.9, 2.4, EGG.z - 0.4);
  private cosmos!: THREE.Points;
  private cosmosSeeds: { dir: THREE.Vector3; r: number; galaxy: number; arm: number; along: number }[] = [];
  private blackHole!: THREE.Mesh;
  private blackRing!: THREE.Mesh;
  private dialNeedle!: THREE.Mesh;
  private seedTickClock = 0;

  // ---- the dark universe and its star ----
  private clumps = 0;
  private clumpMeshes: { mesh: THREE.Mesh; t: number; a: number }[] = [];
  private core!: THREE.Mesh;
  private coreMat!: THREE.MeshStandardMaterial;
  private starLight!: THREE.PointLight;
  private corona!: THREE.Sprite;
  private starLit = 0; // 0..1 ignition
  private path!: THREE.Group;
  private darkSign!: THREE.Sprite;
  private litSign!: THREE.Sprite;

  // ---- IV: planets round the star ----
  private planets: (Planet | null)[] = [null, null, null];
  /** Which orbits have a planet (shared in co-op). */
  private planetOn = [false, false, false];
  private orbitTried = [false, false, false];
  private orbitRings: THREE.Mesh[] = [];
  private orbitSpots: THREE.Vector3[] = ORBIT_R.map((r) => new THREE.Vector3(DARK.x - r, 0, DARK.z));
  private spotMarks: THREE.Mesh[] = [];
  private starGiftGiven = false;

  // ---- V: matter meets antimatter ----
  private anti: { i: number; j: number; mesh: THREE.Group; on: boolean; fade: number }[] = [];
  private antiMat!: THREE.MeshStandardMaterial;
  private antiTarget = -1;
  private flashes: { light: THREE.PointLight; t: number }[] = [];
  private antiSign!: THREE.Sprite;
  private antiTopupGiven = false;

  // ---- the ring of fire ----
  private ring!: THREE.Group;
  private flames: THREE.Mesh[] = [];
  private ringLight!: THREE.PointLight;
  private drumClock = 0;

  protected sky() {
    return { top: 0x0d0726, horizon: 0x40205f, bottom: 0x07040f, fog: 0x231338, fogNear: 45, fogFar: 170, sun: 0xffe3c8, sunI: 2.1, amb: 0xa595ff, ambI: 1.05 };
  }

  usablePowers(): PowerId[] {
    return ['matter'];
  }

  protected startPose() {
    return { pos: new THREE.Vector3(0, 0, 14), yaw: 0 };
  }

  // ───────────── the world ─────────────

  protected build(): void {
    const r = this.root;
    r.add(starField(1600, 150, 0xe9d5ff, 0.45));
    r.add(starField(500, 140, 0xfde68a, 0.6));
    // Distant worlds-that-might-have-been: dim planets
    const planets: [number, number, number, number, number][] = [
      [-60, 30, -90, 9, 0x7c3aed],
      [70, 18, -70, 6, 0xf97316],
      [40, 45, 80, 12, 0x0ea5e9],
      [-80, -10, 30, 7, 0xa3e635],
    ];
    for (const [x, y, z, rad, col] of planets) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(rad, 24, 16), mat(col, { emissive: col, emissiveIntensity: 0.25, flatShading: false }));
      p.position.set(x, y, z);
      r.add(p);
    }

    // Platform A (start), platform B (the seed and the dark universe), platform C (the ring)
    r.add(floatingIsland(18, 14, 0x8a7f9a, 0x5b4d6b).translateZ(11));
    this.floors.push({ rect: [-9, 9, GAP_NEAR, 18], y: 0 });
    r.add(floatingIsland(18, 16, 0x8f86a3, 0x5b4d6b).translateZ(-16));
    this.floors.push({ rect: [-9, 9, -24, GAP_FAR], y: 0 });
    const islandC = floatingIsland(16, 52 + ISLAND_C_NEAR, 0x9a7f7a, 0x5b3d3d);
    islandC.position.z = (-52 + ISLAND_C_NEAR) / 2;
    r.add(islandC);
    this.floors.push({ rect: [-8, 8, -52, ISLAND_C_NEAR], y: 0 });

    const signA = textSprite('THE VOID', '#e9d5ff', 3, 'no bridge · only energy');
    signA.position.set(-4.5, 2.4, GAP_NEAR + 0.6);
    r.add(signA);

    // Boulders on platform A: matter waiting to be turned back into energy
    const bspots: [number, number, number][] = [
      [-5.5, 9, 1.0],
      [5.5, 10, 1.1],
      [-3, 15.5, 0.9],
    ];
    for (const [x, z, s] of bspots) {
      const m = rock(s, 0x8b8197);
      m.position.set(x, s * 0.45, z);
      r.add(m);
      const b: Boulder = { mesh: m, pos: new THREE.Vector3(x, 0, z), gone: false, shrink: 1 };
      this.boulders.push(b);
      this.walls.push({ rect: [x - s * 0.8, x + s * 0.8, z - s * 0.8, z + s * 0.8], on: () => !b.gone });
    }

    // A stone floor for every cell of the void; each exists only while its stone does
    for (let i = -VOID_X / CELL; i <= VOID_X / CELL; i++) {
      for (let j = Math.ceil((GAP_FAR - 1) / CELL); j * CELL + 1 < GAP_NEAR; j++) {
        const id = cellId(i, j);
        const c = cellCentre(i, j);
        this.floors.push({ rect: [c.x - 1.04, c.x + 1.04, c.z - 1.04, c.z + 1.04], y: 0, on: () => this.stones.has(id) });
      }
    }

    // V: the antimatter field's cells are void too; a stone there makes a floor
    for (const i of ANTI_COLS) {
      for (const j of ANTI_ROWS) {
        const id = cellId(i, j);
        const c = cellCentre(i, j);
        this.floors.push({ rect: [c.x - 1.04, c.x + 1.04, c.z - 1.04, c.z + 1.04], y: 0, on: () => this.stones.has(id) });
      }
    }

    // Aim rings: gold where Q would make a stone, ember where E would unmake something
    this.makeRing = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 4, 1), glowMat(0xfde047, 0.85));
    this.makeRing.rotation.x = -Math.PI / 2;
    this.makeRing.rotation.z = Math.PI / 4;
    this.makeRing.visible = false;
    r.add(this.makeRing);
    this.unmakeRing = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.05, 6, 36), glowMat(0xfb923c, 0.9));
    this.unmakeRing.rotation.x = Math.PI / 2;
    this.unmakeRing.visible = false;
    r.add(this.unmakeRing);

    this.buildSeed();
    this.buildDarkUniverse();
    this.buildOrbits();
    this.buildAntimatter();
    this.buildRing();

    this.spots.push({
      pos: EGG,
      radius: 2.7,
      prompt: () => (this.lockIndex === 1 && this.seedRun === 'idle' ? `Let the universe begin (matter ${Math.round(this.seed * 100)}%)` : null),
      use: () => this.beginUniverse(),
    });
    this.spots.push({
      pos: RING,
      radius: 2.8,
      prompt: () => (this.lockIndex === 5 ? 'Hold SPACE inside the ring of fire' : null),
    });
  }

  private buildSeed(): void {
    const r = this.root;
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.15, 1.0, 8), mat(0x6d5f80));
    pedestal.position.set(EGG.x, 0.5, EGG.z);
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    r.add(pedestal);
    this.walls.push({ rect: [EGG.x - 0.9, EGG.x + 0.9, EGG.z - 0.9, EGG.z + 0.9] });
    this.eggMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 24, 18),
      new THREE.MeshStandardMaterial({ color: 0xf5c451, metalness: 0.85, roughness: 0.25, emissive: 0x8a5a10, emissiveIntensity: 0.35 })
    );
    this.eggMesh.scale.set(1, 1.35, 1);
    this.eggMesh.position.set(EGG.x, 1.75, EGG.z);
    this.eggMesh.castShadow = true;
    r.add(this.eggMesh);
    // The glass globe where the new universe grows
    this.globe = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 32, 24),
      new THREE.MeshStandardMaterial({ color: 0xc7d2fe, transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.1, depthWrite: false, emissive: 0x312e81, emissiveIntensity: 0.4 })
    );
    this.globe.position.copy(this.globeCentre);
    this.globe.scale.setScalar(1.15);
    r.add(this.globe);
    // The globe's slender stand
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.35, 0.9, 8), mat(0x6d5f80));
    stand.position.set(this.globeCentre.x, 0.45, this.globeCentre.z);
    r.add(stand);
    const cradle = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.08, 8, 24), mat(0xf5c451, { metalness: 0.7, roughness: 0.3 }));
    cradle.rotation.x = Math.PI / 2;
    cradle.position.set(this.globeCentre.x, 0.95, this.globeCentre.z);
    r.add(cradle);
    this.walls.push({ rect: [this.globeCentre.x - 0.6, this.globeCentre.x + 0.6, this.globeCentre.z - 0.6, this.globeCentre.z + 0.6] });
    const n = 520;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const dir = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize();
      this.cosmosSeeds.push({ dir, r: Math.cbrt(Math.random()) * 0.25, galaxy: i % 3, arm: i % 2, along: Math.random() });
      const c = new THREE.Color().setHSL(0.08 + Math.random() * 0.6, 0.7, 0.75);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.cosmos = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.16, map: softDot(), vertexColors: true, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.cosmos.position.copy(this.globeCentre);
    this.cosmos.scale.setScalar(1.15);
    this.cosmos.visible = false;
    r.add(this.cosmos);
    this.blackHole = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    this.blackHole.position.copy(this.globeCentre);
    this.blackHole.visible = false;
    r.add(this.blackHole);
    this.blackRing = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.2, 8, 48), new THREE.MeshBasicMaterial({ color: 0xffa040 }));
    this.blackRing.position.copy(this.globeCentre);
    this.blackRing.rotation.x = Math.PI / 2.4;
    this.blackRing.visible = false;
    r.add(this.blackRing);

    // The matter dial on the pedestal's front: too little · just right · too much
    const dial = new THREE.Group();
    const zones: [number, number, number][] = [
      [0, SEED_LOW, 0x60a5fa],
      [SEED_LOW, SEED_HIGH, 0x4ade80],
      [SEED_HIGH, 1, 0xf87171],
    ];
    for (const [a, b, c] of zones) {
      const arc = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 24, 1, Math.PI * (1 - b), Math.PI * (b - a)), glowMat(c, 0.9));
      dial.add(arc);
    }
    this.dialNeedle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.75, 0.02), glowMat(0xffffff));
    this.dialNeedle.geometry.translate(0, 0.37, 0);
    dial.add(this.dialNeedle);
    dial.position.set(EGG.x, 0.35, EGG.z + 1.25);
    dial.rotation.x = -0.35;
    r.add(dial);
    const sign = textSprite('HIRAṆYAGARBHA', '#fde68a', 3.4, 'the golden seed of a universe');
    sign.position.set(EGG.x, 4.9, EGG.z);
    r.add(sign);
  }

  private buildDarkUniverse(): void {
    const r = this.root;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(2.7, 40), new THREE.MeshBasicMaterial({ color: 0x05030b }));
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(DARK.x, 0.02, DARK.z);
    r.add(disc);
    const edge = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.05, 6, 48), glowMat(0x7c3aed, 0.7));
    edge.rotation.x = Math.PI / 2;
    edge.position.set(DARK.x, 0.05, DARK.z);
    r.add(edge);
    const dust = starField(90, 2.4, 0x94a3b8, 0.06);
    dust.position.set(DARK.x, 1.6, DARK.z);
    r.add(dust);
    this.coreMat = new THREE.MeshStandardMaterial({ color: 0x3b3355, roughness: 0.9, emissive: 0x000000, emissiveIntensity: 1 });
    this.core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 2), this.coreMat);
    this.core.position.set(DARK.x, 1.8, DARK.z);
    this.core.visible = false;
    r.add(this.core);
    this.starLight = new THREE.PointLight(0xfff1c1, 0, 60, 1.4);
    this.starLight.position.copy(this.core.position);
    r.add(this.starLight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 128;
    const c = canvas.getContext('2d')!;
    const grd = c.createRadialGradient(64, 64, 4, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,250,220,1)');
    grd.addColorStop(0.3, 'rgba(255,210,120,0.55)');
    grd.addColorStop(1, 'rgba(255,160,60,0)');
    c.fillStyle = grd;
    c.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(canvas);
    this.corona = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    this.corona.position.copy(this.core.position);
    this.corona.scale.setScalar(5);
    r.add(this.corona);
    this.darkSign = textSprite('A DARK UNIVERSE', '#c4b5fd', 3.2, 'matter too thin to shine');
    this.darkSign.position.set(DARK.x, 4.6, DARK.z - 1);
    r.add(this.darkSign);
    this.litSign = textSprite('A STAR IS BORN', '#fde68a', 3.2, 'matter, squeezed until it shines');
    this.litSign.position.copy(this.darkSign.position);
    this.litSign.visible = false;
    r.add(this.litSign);

    // The bridge of starlight to the ring (appears when the star lights)
    this.path = new THREE.Group();
    for (let k = 0; k < 7; k++) {
      const z = -24.5 - k * 1.7;
      const tile = new THREE.Mesh(new THREE.BoxGeometry(3, 0.18, 1.5), new THREE.MeshStandardMaterial({ color: 0xfff1c1, emissive: 0xfbbf24, emissiveIntensity: 0.9, transparent: true, opacity: 0.9 }));
      tile.position.set(0, -0.09, z);
      this.path.add(tile);
    }
    this.path.visible = false;
    r.add(this.path);
    this.floors.push({ rect: [-1.5, 1.5, -36.2, -23.8], y: 0, on: () => this.starLit > 0.5 });
  }

  /** Three orbit rings round the star, each with a marker on the ground where you make its planet. */
  private buildOrbits(): void {
    ORBIT_R.forEach((r, i) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 6, 120), glowMat(0xc4b5fd, 0.55));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(DARK.x, ORBIT_Y, DARK.z);
      ring.visible = false;
      this.orbitRings.push(ring);
      this.root.add(ring);
      const spot = this.orbitSpots[i];
      const mark = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.85, 32), glowMat(0xc4b5fd, 0.75));
      mark.rotation.x = -Math.PI / 2;
      mark.position.set(spot.x, 0.04, spot.z);
      mark.visible = false;
      this.spotMarks.push(mark);
      this.root.add(mark);
      const label = textSprite(`ORBIT ${i + 1}`, '#e9d5ff', 1.9, ORBIT_NAMES[i].toLowerCase());
      label.position.set(spot.x, 2.4, spot.z - 1.3); // beyond the marker, so it never sits between the camera and you
      label.visible = false;
      label.name = 'orbit-label';
      mark.userData.label = label;
      this.root.add(label);
    });
  }

  /** V: shimmering antimatter blocks floating over the last stretch of void. */
  private buildAntimatter(): void {
    this.antiMat = new THREE.MeshStandardMaterial({
      color: 0xf0abfc,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.8,
      roughness: 0.15,
      metalness: 0.4,
      transparent: true,
      opacity: 0.72,
    });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0x0b0418, side: THREE.BackSide });
    const edgeMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
    const boxGeo = new THREE.BoxGeometry(1.7, 1.5, 1.7);
    const edgeGeo = new THREE.EdgesGeometry(boxGeo);
    for (const [i, j] of ANTI_CELLS) {
      const g = new THREE.Group();
      const shell = new THREE.Mesh(boxGeo, this.antiMat);
      const core = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.0, 1.2), coreMat);
      const edges = new THREE.LineSegments(edgeGeo, edgeMat);
      const minus = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.14), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      minus.position.y = 0.95;
      g.add(core, shell, edges, minus);
      g.position.copy(cellCentre(i, j)).setY(0.75);
      g.visible = false;
      this.anti.push({ i, j, mesh: g, on: true, fade: 1 });
      this.root.add(g);
    }
    this.antiSign = textSprite('ANTIMATTER', '#f0abfc', 3.2, 'matter’s mirror twin');
    this.antiSign.position.set(-5.2, 2.8, -38.5);
    this.antiSign.visible = false;
    this.root.add(this.antiSign);
  }

  private antiAt(i: number, j: number): number {
    return this.anti.findIndex((a) => a.on && a.i === i && a.j === j);
  }

  /** V: matter made where antimatter floats: they meet, flash into pure light, and both vanish. */
  private annihilate(k: number): void {
    const a = this.anti[k];
    if (!a || !a.on) return;
    if (this.energy <= 0) {
      this.ctx.audio.playErrorThud();
      this.ctx.notifyCenterToast('YOU NEED 1 ENERGY TO MAKE THE MATTER · PRESS E AT A STONE YOU DON’T NEED', 2.2);
      return;
    }
    a.on = false;
    // 1 energy to make the matter; the flash gives back the energy of both (2): +1 overall
    this.energy = Math.min(MAX_ENERGY, this.energy + 1);
    const at = cellCentre(a.i, a.j).setY(0.75);
    this.bursts.push(new Burst(this.root, at, 0xffffff, 'out', 70));
    this.bursts.push(new Burst(this.root, at, 0xf0abfc, 'out', 40));
    const light = new THREE.PointLight(0xffffff, 60, 18, 1.5);
    light.position.copy(at).setY(1.6);
    this.root.add(light);
    this.flashes.push({ light, t: 0 });
    this.ctx.audio.playPulse(1320, 0.18, 'sine');
    this.ctx.audio.playPulse(660, 0.14, 'triangle');
    this.ctx.notifyCenterToast('FLASH! MATTER + ANTIMATTER = PURE LIGHT · +1 ENERGY', 1.6);
  }

  private animateAntimatter(dt: number, t: number): void {
    const show = this.lockIndex >= 4;
    this.antiSign.visible = this.lockIndex === 4;
    // Iridescent: the colour slides around the rainbow, the "wrong way" of ordinary matter
    const hue = (t * 0.12) % 1;
    this.antiMat.color.setHSL(hue, 0.95, 0.62);
    this.antiMat.emissive.setHSL((hue + 0.5) % 1, 1, 0.42);
    this.antiMat.emissiveIntensity = 1.1 + Math.sin(t * 2.2) * 0.25;
    this.anti.forEach((a, n) => {
      a.fade = a.on ? Math.min(1, a.fade + dt * 3) : Math.max(0, a.fade - dt * 4);
      a.mesh.visible = show && a.fade > 0.01;
      const pulse = 1 + Math.sin(t * 3 + n) * 0.04;
      a.mesh.scale.setScalar(Math.max(0.01, a.fade) * pulse);
      a.mesh.rotation.y = Math.sin(t * 0.7 + n) * 0.15;
      a.mesh.position.y = 0.75 + Math.sin(t * 1.6 + n * 1.3) * 0.08;
    });
    this.flashes = this.flashes.filter((f) => {
      f.t += dt;
      f.light.intensity = 60 * Math.max(0, 1 - f.t / 0.6);
      if (f.t >= 0.6) {
        this.root.remove(f.light);
        return false;
      }
      return true;
    });
  }

  /** V: the field's starting state (antimatter in place, the stones someone built). */
  private resetField(): void {
    this.anti.forEach((a) => (a.on = true));
    for (const i of ANTI_COLS) for (const j of ANTI_ROWS) this.stones.delete(cellId(i, j));
    for (const [i, j] of FIELD_STONES) this.stones.add(cellId(i, j));
  }

  private buildRing(): void {
    this.ring = new THREE.Group();
    this.ring.position.set(RING.x, 5.6, RING.z);
    const torus = new THREE.Mesh(new THREE.TorusGeometry(5.4, 0.28, 10, 72), new THREE.MeshBasicMaterial({ color: 0xff8a1f }));
    this.ring.add(torus);
    const inner = new THREE.Mesh(new THREE.TorusGeometry(5.0, 0.07, 6, 72), glowMat(0xffd27a, 0.9));
    this.ring.add(inner);
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xff6a00, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.9, 5), flameMat);
      f.position.set(Math.cos(a) * 5.75, Math.sin(a) * 5.75, 0);
      f.rotation.z = a - Math.PI / 2;
      this.flames.push(f);
      this.ring.add(f);
    }
    this.root.add(this.ring);
    this.ringLight = new THREE.PointLight(0xff8a3d, 30, 30, 1.6);
    this.ringLight.position.set(RING.x, 4, RING.z + 1);
    this.root.add(this.ringLight);
    const sign = textSprite('ŚIVA’S RING OF FIRE', '#fdba74', 3.6, 'making and unmaking: one dance');
    sign.position.set(RING.x, 12.6, RING.z);
    this.root.add(sign);
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    if (lock === 0) {
      this.ctx.grantPower('matter');
      this.tellOnce([
        'You stand on a floating stone in the space between universes. Matter is made of energy, the way ice is made of water.',
        'Face the gap and press Q: a stone appears where the gold square is. Your energy is low, so press E at a boulder to turn it back into energy.',
      ]);
    } else if (lock === 1) {
      this.setCheckpoint(new THREE.Vector3(0, 0, -10), 0);
      this.ctx.narrate([
        'This golden egg is the seed of a whole new universe: Hiraṇyagarbha, the golden womb. How much matter should it begin with?',
        'Stand by the egg. Hold Q to add matter, E to take it away, then SPACE to let it begin. Try a little, try a lot!',
      ]);
    } else if (lock === 2) {
      this.ctx.narrate([
        'Over here is a dark universe: plenty of matter, but spread so thin that not one star ever lit up.',
        'Stand in the dark circle and press Q again and again to pull its thin gas into one clump. With enough, gravity squeezes it until it shines.',
      ]);
    } else if (lock === 3) {
      if (!this.starGiftGiven) {
        this.starGiftGiven = true;
        this.energy = Math.min(MAX_ENERGY, this.energy + STARLIGHT_GIFT);
      }
      this.setCheckpoint(new THREE.Vector3(DARK.x - 4.4, 0, DARK.z + 3), Math.PI / 2);
      this.ctx.narrate([
        `Your star is shining! Starlight is energy, and some of it is yours (+${STARLIGHT_GIFT} energy).`,
        'Three paths circle your star, called orbits. Stand on an orbit’s marker and press Q to make a planet there. Too close to a fire, you get burnt; too far, you freeze. Which orbit can have oceans?',
      ]);
    } else if (lock === 4) {
      if (!this.antiTopupGiven) {
        this.antiTopupGiven = true;
        this.energy = Math.max(this.energy, ANTI_TOPUP);
      }
      this.resetField();
      this.starLit = 1; // (a saved game starts on the bridge, so it must be there)
      this.setCheckpoint(new THREE.Vector3(0, 0, -33), 0);
      this.ctx.narrate([
        'Your star has lit a path toward Śiva’s ring of fire! But the last stretch of the void is full of strange shimmering blocks: antimatter.',
        'Every bit of matter has a mirror twin called antimatter. When they meet: flash! Both turn into pure light. Face a block and press Q to make matter right there.',
        'The flash clears the way, but it leaves empty void behind: press Q again to make a stone you can stand on. Don’t unmake the stones you stand on!',
      ]);
    } else if (lock === 5) {
      this.setCheckpoint(new THREE.Vector3(0, 0, ISLAND_C_NEAR - 1.5), 0);
      this.ctx.narrate(['The way is clear! Śiva’s ring of fire is turning just ahead. Walk into it and hold SPACE.']);
    }
  }

  // ───────────── per frame ─────────────

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    let prompt: string | undefined;
    let strain = 0;
    let warp = 0;
    const active: PowerId[] = [];

    const nearEgg = this.lockIndex === 1 && this.near(EGG, 2.7);
    const inDark = this.lockIndex === 2 && this.near(DARK, 2.9);
    const orbitSpot = this.lockIndex === 3 ? this.orbitSpots.findIndex((p) => this.near(p, 1.3)) : -1;

    if (nearEgg) {
      this.makeRing.visible = false;
      this.unmakeRing.visible = false;
      if (this.seedRun === 'idle') {
        const add = this.held(input, 'KeyQ');
        const take = this.held(input, 'KeyE');
        if (add !== take) {
          this.seed = clamp01(this.seed + (add ? 1 : -1) * 0.3 * dt);
          active.push('matter');
          this.seedTickClock -= dt;
          if (this.seedTickClock <= 0) {
            this.seedTickClock = 0.12;
            this.ctx.audio.playPulse(300 + this.seed * 600, 0.04, 'sine');
          }
        }
      }
    } else if (inDark) {
      this.makeRing.visible = false;
      this.unmakeRing.visible = false;
      if (this.pressed(input, 'KeyQ') && this.clumps < CLUMPS_NEEDED) {
        this.addClump();
        active.push('matter');
      }
    } else if (orbitSpot >= 0) {
      this.makeRing.visible = false;
      this.unmakeRing.visible = false;
      if (this.pressed(input, 'KeyQ')) this.makePlanet(orbitSpot, t);
      if (this.pressed(input, 'KeyE')) this.unmakePlanet(orbitSpot);
      if (this.held(input, 'KeyQ', 'KeyE')) active.push('matter');
    } else {
      this.aimMatter();
      if (this.pressed(input, 'KeyQ')) this.make(t);
      if (this.pressed(input, 'KeyE')) this.unmake();
      if (this.held(input, 'KeyQ', 'KeyE')) active.push('matter');
    }

    this.animateMatter(dt, t);
    this.animateSeed(dt, t);
    this.animateStar(dt, t);
    this.animatePlanets(dt, t);
    this.animateAntimatter(dt, t);
    this.animateRing(dt, t);

    if (this.lockIndex === 0) {
      if (this.pos.z < GAP_FAR - 0.6 && this.pos.y > -0.2) this.solve(0);
    } else if (this.lockIndex === 1) {
      if (this.seedRun !== 'idle') {
        const k = clamp01(this.seedT / 4.5);
        prompt = this.seedRun === 'right' ? (k < 1 ? 'MATTER SPREADS… GATHERS… GALAXIES!' : '') : k < 1 ? 'THE NEW UNIVERSE IS GROWING…' : '';
        warp = Math.sin(k * Math.PI) * 0.3;
      } else if (nearEgg) {
        prompt = `MATTER IN THE SEED: ${Math.round(this.seed * 100)}% · ${seedWord(this.seed)} · SPACE TO BEGIN`;
      }
    } else if (this.lockIndex === 2) {
      if (this.clumps >= CLUMPS_NEEDED && this.starLit > 0.6) this.solve(2);
      if (inDark) prompt = this.clumps < CLUMPS_NEEDED ? `PRESS Q · CLUMPS PULLED TOGETHER: ${this.clumps} / ${CLUMPS_NEEDED}${this.clumps >= 5 ? ' · IT’S GETTING HOT!' : ''}` : 'IT’S SHINING!';
      strain = this.clumps / CLUMPS_NEEDED * 0.3;
    } else if (this.lockIndex === 3) {
      if (orbitSpot >= 0) {
        const p = this.planets[orbitSpot];
        prompt = !this.planetOn[orbitSpot]
          ? `ORBIT ${orbitSpot + 1} · ${ORBIT_NAMES[orbitSpot]} · PRESS Q TO MAKE A PLANET (${PLANET_COST} ENERGY)`
          : p && p.t < 1
            ? 'A PLANET IS FORMING…'
            : orbitSpot === 1
              ? 'OCEANS AND CLOUDS!'
              : `IT ${PLANET_KIND[orbitSpot] === 'baked' ? 'BAKED' : 'FROZE'} · PRESS E TO UNMAKE IT, THEN TRY ANOTHER ORBIT`;
      } else if (this.near(DARK, 9)) {
        prompt = 'STAND ON AN ORBIT’S MARKER (THE GLOWING CIRCLES WEST OF THE STAR)';
      }
    } else if (this.lockIndex === 4) {
      if (this.pos.z < ISLAND_C_NEAR - 0.4 && this.pos.y > -0.2) this.solve(4);
      else if (this.antiTarget >= 0) prompt = 'ANTIMATTER! PRESS Q TO MAKE MATTER HERE: FLASH!';
      else if (this.makeCell !== null && this.pos.z < -35) prompt = `EMPTY VOID · PRESS Q TO MAKE A STONE (1 ENERGY)`;
      else if (this.pos.z < -33 && this.pos.z > ISLAND_C_NEAR) prompt = 'FACE A SHIMMERING BLOCK OR AN EMPTY GAP AHEAD';
      strain = 0.08 + this.anti.filter((a) => a.on).length * 0.01;
    } else if (this.lockIndex === 5) {
      const k = this.holdToFinish(dt, input, RING, 2.8, 3.2, 5);
      warp = k * 0.9;
      strain = k * 0.5;
      // The ḍamaru: beats come faster as the dance builds
      if (k > 0) {
        this.drumClock -= dt;
        if (this.drumClock <= 0) {
          this.drumClock = 0.55 - k * 0.4;
          this.ctx.audio.playPulse(110 + k * 60, 0.22, 'triangle');
        }
        prompt = `THE DANCE OF MAKING AND UNMAKING… ${Math.round(k * 100)}%`;
      }
    }

    const metric = `ENERGY ${pips(this.energy, MAX_ENERGY)} ${this.energy} · MATTER YOU MADE: ${this.stones.size} STONE${this.stones.size === 1 ? '' : 'S'}`;
    return { metricText: metric, centerPrompt: prompt, strainLevel: strain, warpPulse: warp, activePowers: active };
  }

  /** Where Q would make a stone, and what E would unmake. */
  private aimMatter(): void {
    const a = this.aimPoint(2.0);
    const i = Math.round(a.x / CELL);
    const j = Math.round((a.z - 1) / CELL);
    const c = cellCentre(i, j);
    const inVoid = c.z < GAP_NEAR && c.z > GAP_FAR && Math.abs(c.x) <= VOID_X - 1;
    const inField = this.lockIndex >= 4 && ANTI_ROWS.includes(j) && ANTI_COLS.includes(i);
    const id = cellId(i, j);
    this.antiTarget = inField ? this.antiAt(i, j) : -1;
    this.makeCell = (inVoid || inField) && this.antiTarget < 0 && !this.stones.has(id) ? id : null;
    this.makeRing.visible = this.makeCell !== null || this.antiTarget >= 0;
    if (this.makeRing.visible) {
      this.makeRing.position.set(c.x, (this.antiTarget >= 0 ? 1.7 : 0.06) + Math.sin(this.elapsed * 4) * 0.03, c.z);
      (this.makeRing.material as THREE.MeshBasicMaterial).color.setHex(
        this.antiTarget >= 0 ? 0xffffff : this.energy > 0 ? 0xfde047 : 0x94a3b8
      );
    }

    // The nearest piece of matter you face
    const fx = -Math.sin(this.heading);
    const fz = -Math.cos(this.heading);
    let best: Chamber8D_Matter['unmakeTarget'] = null;
    let bestD = 3.3;
    const consider = (p: THREE.Vector3, target: NonNullable<Chamber8D_Matter['unmakeTarget']>) => {
      const dx = p.x - this.pos.x;
      const dz = p.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      const facing = d < 0.01 ? 1 : (dx * fx + dz * fz) / d;
      if (d < bestD && (facing > 0.35 || d < 1.7)) {
        best = target;
        bestD = d;
      }
    };
    for (const b of this.boulders) if (!b.gone) consider(b.pos, { kind: 'boulder', b });
    for (const sid of this.stones) {
      const [si, sj] = cellOf(sid);
      if (this.onCell(si, sj)) continue; // never the stone under your feet
      consider(cellCentre(si, sj), { kind: 'stone', id: sid });
    }
    this.unmakeTarget = best;
    this.unmakeRing.visible = !!best;
    if (best) {
      const p = (best as { kind: string }).kind === 'boulder' ? (best as { b: Boulder }).b.pos : cellCentre(...cellOf((best as { id: number }).id));
      this.unmakeRing.position.set(p.x, 0.1, p.z);
      this.unmakeRing.rotation.z += 0.03;
    }
  }

  private onCell(i: number, j: number): boolean {
    const c = cellCentre(i, j);
    return Math.abs(this.pos.x - c.x) <= 1.05 && Math.abs(this.pos.z - c.z) <= 1.05;
  }

  private make(t: number): void {
    if (this.antiTarget >= 0) {
      this.annihilate(this.antiTarget);
      return;
    }
    if (this.makeCell === null) {
      this.ctx.notifyCenterToast('FACE THE EMPTY VOID TO MAKE A STONE THERE', 1.4);
      return;
    }
    if (this.energy <= 0) {
      if (t - this.lastNoEnergyToast > 1) {
        this.lastNoEnergyToast = t;
        this.ctx.notifyCenterToast('NO ENERGY LEFT! PRESS E AT A BOULDER (OR A STONE BEHIND YOU)', 2.2);
      }
      this.ctx.audio.playErrorThud();
      return;
    }
    this.energy -= 1;
    this.stones.add(this.makeCell);
    const c = cellCentre(...cellOf(this.makeCell));
    this.bursts.push(new Burst(this.root, c.clone().setY(0.2), 0xfde047, 'in'));
    this.ctx.audio.playPulse(660, 0.1, 'sine');
  }

  private unmake(): void {
    const target = this.unmakeTarget;
    if (!target) {
      this.ctx.notifyCenterToast('NOTHING TO UNMAKE HERE · FACE A BOULDER OR A STONE', 1.4);
      return;
    }
    if (target.kind === 'boulder') {
      target.b.gone = true;
      this.energy = Math.min(MAX_ENERGY, this.energy + BOULDER_ENERGY);
      this.bursts.push(new Burst(this.root, target.b.pos.clone().setY(0.6), 0xfb923c, 'out'));
      this.ctx.notifyCenterToast(`+${BOULDER_ENERGY} ENERGY · THE BOULDER BECAME LIGHT`, 1.4);
    } else {
      this.stones.delete(target.id);
      this.energy = Math.min(MAX_ENERGY, this.energy + 1);
      this.bursts.push(new Burst(this.root, cellCentre(...cellOf(target.id)).setY(0.2), 0xfb923c, 'out'));
    }
    this.ctx.audio.playPulse(220, 0.12, 'sawtooth');
  }

  private animateMatter(dt: number, t: number): void {
    // Stone meshes follow the set (which co-op friends can change too)
    for (const id of this.stones) {
      if (!this.stoneMeshes.has(id)) {
        const c = cellCentre(...cellOf(id));
        const g = new THREE.Group();
        const top = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.5, 1.96), mat(0xb8a6d9, { emissive: 0x6d28d9, emissiveIntensity: 0.15 }));
        top.position.y = -0.25;
        top.castShadow = true;
        top.receiveShadow = true;
        const under = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.4, 5), mat(0x6b5a86));
        under.rotation.x = Math.PI;
        under.position.y = -1.2;
        g.add(top, under);
        g.position.copy(c);
        g.scale.setScalar(0.01);
        this.root.add(g);
        this.stoneMeshes.set(id, { mesh: g, grow: 0, dying: false });
      }
    }
    for (const [id, s] of this.stoneMeshes) {
      if (!this.stones.has(id)) s.dying = true;
      s.grow = s.dying ? s.grow - dt * 4 : Math.min(1, s.grow + dt * 3.5);
      if (s.dying && s.grow <= 0) {
        this.root.remove(s.mesh);
        this.stoneMeshes.delete(id);
        continue;
      }
      s.mesh.scale.setScalar(Math.max(0.01, smooth(clamp01(s.grow))));
      s.mesh.position.y = Math.sin(t * 1.3 + id) * 0.02;
    }
    for (const b of this.boulders) {
      b.shrink = b.gone ? Math.max(0, b.shrink - dt * 3) : Math.min(1, b.shrink + dt * 3);
      b.mesh.visible = b.shrink > 0.01;
      b.mesh.scale.setScalar(Math.max(0.01, b.shrink));
    }
    this.bursts = this.bursts.filter((b) => b.update(dt));
  }

  // ───────────── II: the golden seed ─────────────

  private beginUniverse(): void {
    this.seedRun = this.seed < SEED_LOW ? 'little' : this.seed > SEED_HIGH ? 'much' : 'right';
    this.seedT = 0;
    this.ctx.audio.playBreakoutRiser(8);
  }

  private animateSeed(dt: number, t: number): void {
    this.dialNeedle.rotation.z = Math.PI / 2 - this.seed * Math.PI;
    this.eggMesh.rotation.y += dt * 0.5;
    if (this.seedRun === 'idle') {
      this.eggMesh.visible = true;
      this.eggMesh.scale.set(1 + this.seed * 0.4, 1.35 + this.seed * 0.5, 1 + this.seed * 0.4);
      this.globe.visible = true;
      this.cosmos.visible = false;
      this.blackHole.visible = false;
      this.blackRing.visible = false;
      if (this.lockIndex > 1) this.showSettledCosmos(t);
      return;
    }
    const before = this.seedT;
    this.seedT += dt;
    const k = clamp01(this.seedT / 4.5);
    this.eggMesh.visible = false;
    this.globe.visible = true;
    this.cosmos.visible = true;
    const pos = this.cosmos.geometry.attributes.position.array as Float32Array;
    const m = this.cosmos.material as THREE.PointsMaterial;
    const bang = smooth(clamp01(k / 0.25)); // the first moment: everything flies out
    this.cosmosSeeds.forEach((s, i) => {
      let p: THREE.Vector3;
      const out = s.dir.clone().multiplyScalar(s.r + bang * 1.1);
      if (this.seedRun === 'little') {
        // Too thin: it just keeps spreading and fading
        p = out.multiplyScalar(1 + k * 0.4);
      } else if (this.seedRun === 'much') {
        // Too heavy: it flies out, stops, and falls back into one point
        const back = smooth(clamp01((k - 0.3) / 0.5));
        p = out.multiplyScalar(1 - back);
      } else {
        // Just right: it spreads, then gathers into three spiral galaxies
        const gather = smooth(clamp01((k - 0.3) / 0.55));
        const gc = [new THREE.Vector3(-0.6, 0.3, 0.1), new THREE.Vector3(0.55, -0.15, -0.3), new THREE.Vector3(0.05, -0.55, 0.55)][s.galaxy];
        const ang = s.along * 5 + s.arm * Math.PI + t * 0.4;
        const rad = 0.05 + s.along * 0.38;
        const spiral = new THREE.Vector3(gc.x + Math.cos(ang) * rad, gc.y + Math.sin(ang) * rad * 0.35, gc.z + Math.sin(ang) * rad);
        p = out.lerp(spiral, gather);
      }
      if (p.length() > 1.38) p.setLength(1.38);
      pos[i * 3] = p.x;
      pos[i * 3 + 1] = p.y;
      pos[i * 3 + 2] = p.z;
    });
    this.cosmos.geometry.attributes.position.needsUpdate = true;
    if (this.seedRun === 'little') {
      m.opacity = 1 - k * 0.85;
      m.size = 0.16 - k * 0.07;
    } else if (this.seedRun === 'much') {
      m.opacity = 1 - smooth(clamp01((k - 0.7) / 0.3));
      const hole = smooth(clamp01((k - 0.65) / 0.3));
      this.blackHole.visible = hole > 0.01;
      this.blackHole.scale.setScalar(Math.max(0.01, hole));
      this.blackRing.visible = hole > 0.01;
      this.blackRing.scale.setScalar(Math.max(0.01, hole));
      this.blackRing.rotation.z += dt * 3;
    } else {
      m.opacity = 1;
      m.size = 0.16 + Math.sin(t * 6) * 0.02 * k;
    }

    // Results: say why, then (if it didn't work) let Śiva's fire clear it for another try
    if (before < 4.5 && this.seedT >= 4.5) {
      if (this.seedRun === 'right') {
        this.ctx.notifyCenterToast('✦ JUST RIGHT: GALAXIES AND STARS! ✦', 2.4);
        this.solve(1);
        this.ctx.narrate(['Matter spread out, then gathered into galaxies full of stars. That is the kind of universe that can one day hold worlds, worms and people.']);
      } else if (this.seedRun === 'little') {
        this.ctx.notifyCenterToast('TOO LITTLE MATTER: ONLY A THIN DARK FOG · ADD MORE (Q)', 3.2);
        this.ctx.narrate(['Too little matter. Everything just drifted apart into a thin, cold fog. Gravity was too weak to pull anything together, so no star ever lit. Add more (Q) and try again.']);
      } else {
        this.ctx.notifyCenterToast('TOO MUCH MATTER: IT COLLAPSED INTO A BLACK HOLE · TAKE SOME AWAY (E)', 3.2);
        this.ctx.narrate(['Too much matter! It flew out, then gravity pulled it all back into one point: a black hole. Take some away (E) and try again.']);
      }
    }
    if (this.seedRun !== 'right' && this.seedT > 7.5) {
      this.seedRun = 'idle';
      this.bursts.push(new Burst(this.root, this.globeCentre.clone(), 0xfb923c, 'out'));
    }
  }

  /** After lock II, the universe you made keeps turning in its globe. */
  private showSettledCosmos(t: number): void {
    this.eggMesh.visible = false;
    this.globe.visible = true;
    this.cosmos.visible = true;
    this.cosmos.rotation.y = t * 0.15;
  }

  // ───────────── III: light a star ─────────────

  private addClump(): void {
    this.clumps += 1;
    const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), mat(0x6b6190, { emissive: 0x2e1065, emissiveIntensity: 0.4 }));
    const a = Math.random() * Math.PI * 2;
    this.root.add(m);
    this.clumpMeshes.push({ mesh: m, t: 0, a });
    this.ctx.audio.playPulse(180 + this.clumps * 40, 0.1, 'sine');
  }

  private animateStar(dt: number, t: number): void {
    const c = this.core.position;
    this.clumpMeshes = this.clumpMeshes.filter((cl) => {
      cl.t += dt / 1.4;
      const k = smooth(clamp01(cl.t));
      const ang = cl.a + k * Math.PI * 3;
      const rad = 2.5 * (1 - k);
      cl.mesh.position.set(c.x + Math.cos(ang) * rad, c.y + (1 - k) * 0.6 * Math.sin(ang * 2), c.z + Math.sin(ang) * rad);
      cl.mesh.rotation.x += dt * 3;
      if (cl.t >= 1) {
        this.root.remove(cl.mesh);
        return false;
      }
      return true;
    });
    const merged = Math.max(0, this.clumps - this.clumpMeshes.length);
    this.core.visible = merged > 0 || this.starLit > 0;
    const hot = clamp01((merged - 3) / (CLUMPS_NEEDED - 3));
    if (merged >= CLUMPS_NEEDED && this.starLit === 0) {
      this.starLit = 0.001;
      this.ctx.audio.playBreakoutRiser(8);
      this.ctx.notifyCenterToast('✦ GRAVITY SQUEEZED IT: A STAR IS BORN! ✦', 2.4);
    }
    if (this.starLit > 0) this.starLit = Math.min(1, this.starLit + dt * 0.7);
    this.core.scale.setScalar(1 + merged * 0.18 + this.starLit * 0.6 + Math.sin(t * 9) * 0.02 * hot);
    this.coreMat.emissive.setRGB(0.6 * hot + this.starLit, 0.12 * hot + this.starLit * 0.85, this.starLit * 0.55);
    this.coreMat.color.setHex(this.starLit > 0 ? 0xfff3c4 : 0x3b3355);
    this.starLight.intensity = this.starLit * 55 + hot * 3;
    (this.corona.material as THREE.SpriteMaterial).opacity = this.starLit * (this.lockIndex >= 3 ? 0.7 : 0.95) + hot * 0.15;
    // Softer once its planets circle it (you stand close to it then)
    this.corona.scale.setScalar((this.lockIndex >= 3 ? 3 + this.starLit * 1.6 : 3 + this.starLit * 4) + Math.sin(t * 3) * 0.2);
    this.path.visible = this.starLit > 0.05;
    this.darkSign.visible = this.starLit <= 0;
    this.litSign.visible = this.starLit > 0;
    this.path.children.forEach((tile, i) => {
      const k = clamp01(this.starLit * 1.6 - i * 0.08);
      tile.scale.set(k, 1, 1);
      ((tile as THREE.Mesh).material as THREE.MeshStandardMaterial).opacity = 0.35 + 0.55 * k;
    });
  }

  // ───────────── IV: make a planet ─────────────

  private makePlanet(i: number, t: number): void {
    if (this.planetOn[i]) {
      this.ctx.notifyCenterToast('THIS ORBIT ALREADY HAS A PLANET', 1.2);
      return;
    }
    if (this.energy < PLANET_COST) {
      if (t - this.lastNoEnergyToast > 1) {
        this.lastNoEnergyToast = t;
        this.ctx.notifyCenterToast('NOT ENOUGH ENERGY · UNMAKE A PLANET THAT DIDN’T WORK (E AT ITS MARKER)', 2.4);
      }
      this.ctx.audio.playErrorThud();
      return;
    }
    this.energy -= PLANET_COST;
    this.planetOn[i] = true;
    this.orbitTried[i] = true;
    this.ctx.audio.playPulse(520, 0.14, 'sine');
  }

  private unmakePlanet(i: number): void {
    if (!this.planetOn[i]) {
      this.ctx.notifyCenterToast('NO PLANET ON THIS ORBIT TO UNMAKE', 1.2);
      return;
    }
    if (i === 1 && this.lockIndex > 3) return; // the ocean world stays
    this.planetOn[i] = false;
    this.energy = Math.min(MAX_ENERGY, this.energy + PLANET_COST);
    this.ctx.audio.playPulse(220, 0.12, 'sawtooth');
    this.ctx.notifyCenterToast(`+${PLANET_COST} ENERGY · THE PLANET BECAME LIGHT AGAIN`, 1.4);
  }

  private createPlanet(i: number): Planet {
    const group = new THREE.Group();
    const kind = PLANET_KIND[i];
    let body: THREE.Mesh;
    if (kind === 'ocean') {
      // Blue oceans with green and sandy land, painted per vertex
      const geo = new THREE.IcosahedronGeometry(0.62, 3);
      const pos = geo.attributes.position;
      const col = new Float32Array(pos.count * 3);
      for (let v = 0; v < pos.count; v++) {
        const x = pos.getX(v);
        const y = pos.getY(v);
        const z = pos.getZ(v);
        const n = Math.sin(x * 5.1 + 1.3) + Math.sin(y * 4.3 + z * 3.7) + Math.sin(z * 6.2 - x * 2.1);
        const c = n > 1.1 ? new THREE.Color(0x22c55e) : n > 0.9 ? new THREE.Color(0xfde68a) : new THREE.Color(0x1d4ed8);
        if (Math.abs(y) > 0.55) c.set(0xf8fafc);
        col.set([c.r, c.g, c.b], v * 3);
      }
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      body = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05, flatShading: true }));
    } else if (kind === 'baked') {
      body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 2), new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xff4500, emissiveIntensity: 0.7, roughness: 0.9, flatShading: true }));
    } else {
      body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.62, 2), new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x334155, emissiveIntensity: 0.2, roughness: 0.25, metalness: 0.1, flatShading: true }));
    }
    body.castShadow = true;
    group.add(body);
    let clouds: THREE.Mesh | null = null;
    let steam: THREE.Mesh | null = null;
    if (kind === 'ocean') {
      clouds = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 2), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0, roughness: 1, depthWrite: false }));
      group.add(clouds);
    } else if (kind === 'baked') {
      steam = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 12), new THREE.MeshBasicMaterial({ color: 0xf1f5f9, transparent: true, opacity: 0, depthWrite: false }));
      group.add(steam);
    }
    group.scale.setScalar(0.01);
    this.root.add(group);
    this.bursts.push(new Burst(this.root, this.orbitPoint(i, Math.PI), 0xfde047, 'in'));
    return { group, body, clouds, steam, t: 0, angle: Math.PI, dying: false, announced: false };
  }

  private orbitPoint(i: number, angle: number): THREE.Vector3 {
    return new THREE.Vector3(DARK.x + Math.cos(angle) * ORBIT_R[i], ORBIT_Y, DARK.z + Math.sin(angle) * ORBIT_R[i]);
  }

  private animatePlanets(dt: number, t: number): void {
    const show = this.lockIndex >= 3;
    this.orbitRings.forEach((r, i) => {
      r.visible = show;
      const tried = this.orbitTried[i] || this.planetOn[i];
      (r.material as THREE.MeshBasicMaterial).color.setHex(!tried ? 0xc4b5fd : i === 0 ? 0xf97316 : i === 1 ? 0x4ade80 : 0x7dd3fc);
    });
    this.spotMarks.forEach((m, i) => {
      m.visible = show && this.lockIndex === 3;
      (m.userData.label as THREE.Sprite).visible = m.visible;
      m.scale.setScalar(1 + (this.near(this.orbitSpots[i], 1.3) ? 0.15 : Math.sin(t * 3 + i) * 0.05));
    });
    for (let i = 0; i < 3; i++) {
      let p = this.planets[i];
      if (this.planetOn[i] && (!p || p.dying)) {
        if (p) this.removePlanet(i);
        p = this.planets[i] = this.createPlanet(i);
      }
      if (!p) continue;
      if (!this.planetOn[i] && !p.dying) {
        p.dying = true;
        this.bursts.push(new Burst(this.root, p.group.position.clone(), 0xfb923c, 'out'));
      }
      p.t = p.dying ? p.t - dt * 2.5 : Math.min(1, p.t + dt / 2.4);
      if (p.dying && p.t <= 0) {
        this.removePlanet(i);
        continue;
      }
      p.angle += dt * ORBIT_SPEED[i] * (p.t >= 1 ? 1 : 0.3);
      p.group.position.copy(this.orbitPoint(i, p.angle));
      p.group.scale.setScalar(Math.max(0.01, smooth(clamp01(p.t))));
      p.body.rotation.y += dt * 0.6;
      const k = clamp01((p.t - 0.4) / 0.6);
      if (p.clouds) {
        (p.clouds.material as THREE.MeshStandardMaterial).opacity = 0.32 * k;
        p.clouds.rotation.y -= dt * 0.25;
      }
      if (p.steam) {
        (p.steam.material as THREE.MeshBasicMaterial).opacity = 0.35 * Math.sin(k * Math.PI);
        p.steam.scale.setScalar(1 + k * 0.8);
      }
      if (p.t >= 1 && !p.announced && !p.dying) {
        p.announced = true;
        this.announcePlanet(i);
      }
    }
  }

  private removePlanet(i: number): void {
    const p = this.planets[i];
    if (!p) return;
    this.root.remove(p.group);
    p.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      if (m.material) (m.material as THREE.Material).dispose();
    });
    this.planets[i] = null;
  }

  private announcePlanet(i: number): void {
    if (this.lockIndex !== 3) return;
    const kind = PLANET_KIND[i];
    if (kind === 'ocean') {
      this.ctx.notifyCenterToast('✦ OCEANS AND CLOUDS: A WORLD WHERE LIFE COULD BE ✦', 2.6);
      this.ctx.audio.playBreakoutRiser(8);
      this.solve(3);
    } else if (kind === 'baked') {
      this.ctx.audio.playErrorThud();
      this.ctx.notifyCenterToast('TOO CLOSE: IT BAKED · PRESS E TO UNMAKE IT, THEN TRY ANOTHER ORBIT', 3);
      this.ctx.narrate(['Too close! Your star bakes this planet like a pot in a kiln: all its water boils away into steam, and the rock glows red. Unmake it (E) and try an orbit further out.']);
    } else {
      this.ctx.audio.playErrorThud();
      this.ctx.notifyCenterToast('TOO FAR: IT FROZE · PRESS E TO UNMAKE IT, THEN TRY ANOTHER ORBIT', 3);
      this.ctx.narrate(['Too far! So little starlight reaches out here that every drop of water freezes solid. An ice ball. Unmake it (E) and try an orbit closer in.']);
    }
  }

  private animateRing(dt: number, t: number): void {
    const dance = this.lockIndex === 5 ? this.holdT / 3.2 : 0;
    this.ring.rotation.z += dt * (0.25 + dance * 2.5);
    this.flames.forEach((f, i) => {
      const s = 0.8 + Math.sin(t * 9 + i * 1.7) * 0.25 + dance * 0.6;
      f.scale.set(1, s, 1);
    });
    this.ringLight.intensity = 26 + Math.sin(t * 7) * 4 + dance * 40;
  }

  protected objective(): THREE.Vector3 | null {
    if (this.lockIndex === 0) {
      if (this.energy <= 0) {
        const b = this.boulders.filter((x) => !x.gone).sort((a, c) => a.pos.distanceTo(this.pos) - c.pos.distanceTo(this.pos))[0];
        if (b) return b.pos;
      }
      for (let j = 1; j >= -4; j--) {
        const id = cellId(0, j);
        if (!this.stones.has(id)) {
          const c = cellCentre(0, j);
          return new THREE.Vector3(0, 0, c.z + 2.2);
        }
      }
      return new THREE.Vector3(0, 0, -10.5);
    }
    if (this.lockIndex === 1) return this.seedRun === 'idle' ? EGG.clone().setZ(EGG.z + 2) : null;
    if (this.lockIndex === 2) return DARK;
    if (this.lockIndex === 3) {
      // Try the orbits from the inside out (the middle one is the answer)
      for (let i = 0; i < 3; i++) if (!this.orbitTried[i]) return this.orbitSpots[i];
      const bad = this.planetOn.findIndex((on, i) => on && i !== 1);
      return this.orbitSpots[this.energy < PLANET_COST && bad >= 0 ? bad : 1];
    }
    if (this.lockIndex === 4) {
      // Straight down the middle: the next cell that isn't yet a stone
      for (const j of ANTI_ROWS) {
        if (!this.stones.has(cellId(0, j))) {
          const c = cellCentre(0, j);
          return this.antiAt(0, j) >= 0 ? c.setY(0) : c;
        }
      }
      return new THREE.Vector3(0, 0, ISLAND_C_NEAR - 1.5);
    }
    return RING;
  }

  protected hints(): string[] {
    return [
      'Stand at the edge, face the gap and press Q: a stone appears on the gold square. Walk onto it and do it again. Out of energy? Walk to a boulder and press E.',
      'Stand next to the golden egg. Hold Q or E until the needle is in the GREEN band (about half), then press SPACE.',
      'Stand inside the dark circle and press Q eight times. Each press pulls in one more clump of gas.',
      'West of the star are three glowing markers, one for each orbit. Stand on one and press Q. If the planet bakes or freezes, press E there to get your energy back, and try the middle orbit.',
      'Walk along the bridge of starlight onto the first stone. Face the shimmering block ahead and press Q (flash!), then press Q again to make a stone where it was. Step onto it and do the same for the next one.',
      'Walk into the ring of fire and hold SPACE.',
    ];
  }

  protected resetLockState(): void {
    // Co-op: energy, stones, boulders and planets are shared, so R only takes you back to the start
    if (this.teamSize > 1) return;
    if (this.lockIndex === 0) {
      this.stones.clear();
      this.energy = START_ENERGY;
      this.boulders.forEach((b) => (b.gone = false));
    } else if (this.lockIndex === 1) {
      this.seed = 0.15;
      this.seedRun = 'idle';
    } else if (this.lockIndex === 3) {
      for (let i = 0; i < 3; i++) {
        if (this.planetOn[i]) this.energy = Math.min(MAX_ENERGY, this.energy + PLANET_COST);
        this.planetOn[i] = false;
      }
    } else if (this.lockIndex === 4) {
      this.resetField();
      this.energy = Math.max(this.energy, ANTI_TOPUP);
    }
  }

  protected stageShared(): SharedField[] {
    return [
      // Energy is one pot for the whole team. The host keeps it: a friend's stone, boulder, planet or
      // flash reaches the host as that thing changing, and the host counts its energy (so two
      // players acting at the same moment never undo each other's sums).
      { key: 'energy', kind: 'host', get: () => this.energy, set: (v) => (this.energy = Number(v)) },
      // Every stone cell is its own field: two players building in different places never clash
      ...STONE_CELLS.map(
        (id): SharedField => ({
          key: `st${id}`,
          kind: 'any',
          get: () => this.stones.has(id),
          set: (v) => {
            const on = Boolean(v);
            if (on === this.stones.has(id)) return;
            if (on) this.stones.add(id);
            else this.stones.delete(id);
            // A friend made (−1) or unmade (+1) a stone. (The field's own stones are laid by the lock
            // starting, which arrives first, so they never count.)
            this.hostEnergy(on ? -1 : 1);
          },
        })
      ),
      {
        key: 'boulders',
        kind: 'max',
        get: () => this.boulders.map((b) => b.gone),
        set: (v) =>
          (v as boolean[]).forEach((g, i) => {
            const b = this.boulders[i];
            if (b && g && !b.gone) {
              b.gone = true;
              this.hostEnergy(BOULDER_ENERGY);
            }
          }),
      },
      { key: 'seed', kind: 'any', get: () => Math.round(this.seed * 200) / 200, set: (v) => (this.seed = Number(v)) },
      {
        key: 'clumps',
        kind: 'max',
        get: () => this.clumps,
        set: (v) => {
          const n = Math.min(CLUMPS_NEEDED, Number(v));
          while (this.clumps < n) this.addClump();
        },
      },
      ...[0, 1, 2].map(
        (i): SharedField => ({
          key: `planet${i}`,
          kind: 'any',
          get: () => this.planetOn[i],
          set: (v) => {
            const on = Boolean(v);
            if (on === this.planetOn[i]) return;
            this.planetOn[i] = on;
            if (on) this.orbitTried[i] = true;
            this.hostEnergy(on ? -PLANET_COST : PLANET_COST);
          },
        })
      ),
      ...this.anti.map(
        (a): SharedField => ({
          key: `anti${a.i}_${a.j}`,
          kind: 'any',
          get: () => a.on,
          set: (v) => {
            const on = Boolean(v);
            if (on === a.on) return;
            a.on = on;
            // A friend's flash: matter made (−1), both turned to light (+2)
            if (!on) this.hostEnergy(1);
          },
        })
      ),
    ];
  }

  /** The host counts the energy of a friend's change (everyone else hears the host's total). */
  private hostEnergy(delta: number): void {
    if (this.team.size <= 1 || this.team.host === false) return;
    this.energy = Math.max(0, Math.min(MAX_ENERGY, this.energy + delta));
  }

  teamPart(): string | null {
    if (this.lockIndex === 0) return this.team.rank === 0 ? 'Make the stones across the void (Q). The energy is shared!' : 'Unmake the boulders (E) so the team has energy for stones.';
    if (this.lockIndex === 1) return this.team.rank === 0 ? 'Set the matter dial at the golden egg (Q / E), then SPACE.' : 'Watch the globe and call it: too little, too much, or just right?';
    if (this.lockIndex === 2) return 'Stand in the dark circle and press Q. Everyone’s clumps count!';
    if (this.lockIndex === 3) return this.team.rank === 0 ? 'Make planets on the orbits (Q at an orbit’s marker). The energy is shared!' : 'Unmake the planets that bake or freeze (E at their marker) so the team gets the energy back.';
    if (this.lockIndex === 4) return this.team.rank === 0 ? 'Flash the antimatter blocks away (Q at a block). Each flash gives the team energy!' : 'Build stones over the cleared void (Q at an empty gap) so everyone can cross.';
    return null;
  }

  drawHigherView(c: CanvasRenderingContext2D, w: number, h: number, t: number): HigherView {
    c.font = '10px "JetBrains Mono", monospace';
    // Energy ⇄ matter: two bars and the arrows between them
    const bw = (w - 70) / MAX_ENERGY;
    c.fillStyle = '#fde68a';
    c.fillText('ENERGY', 8, 20);
    for (let i = 0; i < MAX_ENERGY; i++) {
      c.fillStyle = i < this.energy ? '#fbbf24' : 'rgba(255,255,255,0.08)';
      c.fillRect(62 + i * bw, 11, bw - 3, 12);
    }
    const matterCount = this.stones.size + this.boulders.filter((b) => !b.gone).length;
    c.fillStyle = '#c4b5fd';
    c.fillText('MATTER', 8, 48);
    for (let i = 0; i < Math.min(12, matterCount); i++) {
      c.fillStyle = i < this.stones.size ? '#a78bfa' : '#8b8197';
      c.fillRect(62 + i * 16, 39, 12, 12);
    }
    c.fillStyle = '#e2e8f0';
    c.fillText('Q: energy → matter   E: matter → energy', 8, 70);

    if (this.lockIndex === 1) {
      // The seed dial: too little · just right · too much
      const cx = w / 2;
      const cy = 140;
      const R = 46;
      const zones: [number, number, string, string][] = [
        [0, SEED_LOW, '#60a5fa', 'TOO LITTLE'],
        [SEED_LOW, SEED_HIGH, '#4ade80', 'JUST RIGHT'],
        [SEED_HIGH, 1, '#f87171', 'TOO MUCH'],
      ];
      c.lineWidth = 9;
      for (const [a, b, col] of zones) {
        c.strokeStyle = col;
        c.beginPath();
        c.arc(cx, cy, R, Math.PI + a * Math.PI, Math.PI + b * Math.PI);
        c.stroke();
      }
      c.lineWidth = 2.5;
      c.strokeStyle = '#ffffff';
      const ang = Math.PI + this.seed * Math.PI;
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(cx + Math.cos(ang) * (R + 6), cy + Math.sin(ang) * (R + 6));
      c.stroke();
      c.fillStyle = '#94a3b8';
      c.fillText('THIN FOG', 8, cy + 4);
      c.fillText('BLACK HOLE', w - 70, cy + 4);
      c.fillStyle = '#4ade80';
      c.fillText('STARS', cx - 16, cy - R - 10);
    } else if (this.lockIndex === 3) {
      // The star, its three orbits, hot near and cold far
      const sx = 30;
      const sy = 120;
      const radii = [30, 58, 86];
      const bandTop = 78;
      const bandH = 84;
      c.fillStyle = 'rgba(251,146,60,0.12)';
      c.fillRect(sx, bandTop, radii[0] + 12, bandH);
      c.fillStyle = 'rgba(125,211,252,0.1)';
      c.fillRect(sx + radii[2] - 12, bandTop, w - sx - radii[2] + 4, bandH);
      if (this.planetOn[1] && (this.planets[1]?.t ?? 0) >= 1) {
        c.fillStyle = 'rgba(74,222,128,0.18)';
        c.fillRect(sx + radii[1] - 12, bandTop, 24, bandH);
      }
      c.fillStyle = '#fff3c4';
      c.shadowColor = '#fbbf24';
      c.shadowBlur = 14;
      c.beginPath();
      c.arc(sx, sy, 9, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;
      radii.forEach((r, i) => {
        const tried = this.orbitTried[i];
        c.strokeStyle = !tried ? 'rgba(196,181,253,0.55)' : i === 0 ? '#f97316' : i === 1 ? '#4ade80' : '#7dd3fc';
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(sx, sy, r, -Math.PI / 4.6, Math.PI / 4.6);
        c.stroke();
        const p = this.planets[i];
        if (p) {
          const a = Math.sin(p.angle) * 0.6;
          c.fillStyle = i === 0 ? '#ef4444' : i === 1 ? '#3b82f6' : '#e0f2fe';
          c.beginPath();
          c.arc(sx + Math.cos(a) * r, sy + Math.sin(a) * r, 5 * Math.max(0.2, p.t), 0, Math.PI * 2);
          c.fill();
        }
      });
      c.fillStyle = '#fdba74';
      c.fillText('BOILS', sx - 4, 172);
      c.fillStyle = '#86efac';
      c.fillText('OCEANS?', sx + radii[1] - 22, 172);
      c.fillStyle = '#7dd3fc';
      c.fillText('FREEZES', sx + radii[2] - 6, 172);
    } else if (this.lockIndex === 4) {
      // The antimatter field from above: stones (matter), antimatter, empty void, and you
      const cw = 30;
      const x0 = w / 2 - (cw * ANTI_COLS.length) / 2;
      const y0 = 88;
      c.fillStyle = 'rgba(251,191,36,0.35)';
      c.fillRect(w / 2 - 12, y0 - 12, 24, 10);
      c.fillStyle = '#fde68a';
      c.fillText('STARLIGHT BRIDGE', w / 2 + 18, y0 - 4);
      ANTI_ROWS.forEach((j, r) => {
        ANTI_COLS.forEach((i, col) => {
          const x = x0 + col * cw;
          const y = y0 + r * cw;
          const k = this.antiAt(i, j);
          if (k >= 0) {
            c.fillStyle = `hsl(${((t * 40 + col * 30) % 360).toFixed(0)}, 85%, 70%)`;
            c.fillRect(x + 3, y + 3, cw - 6, cw - 6);
            c.fillStyle = '#0b0418';
            c.fillRect(x + 9, y + cw / 2 - 2, cw - 18, 4);
          } else if (this.stones.has(cellId(i, j))) {
            c.fillStyle = '#a78bfa';
            c.fillRect(x + 2, y + 2, cw - 4, cw - 4);
          } else {
            c.strokeStyle = 'rgba(255,255,255,0.12)';
            c.strokeRect(x + 2, y + 2, cw - 4, cw - 4);
          }
        });
      });
      c.fillStyle = 'rgba(154,127,122,0.6)';
      c.fillRect(x0, y0 + ANTI_ROWS.length * cw + 2, cw * ANTI_COLS.length, 10);
      c.fillStyle = '#fdba74';
      c.fillText('THE RING', w / 2 - 22, y0 + ANTI_ROWS.length * cw + 26);
      // You
      const pi = (this.pos.x / CELL - ANTI_COLS[0] + 0.5) * cw + x0;
      const pj = ((this.pos.z - 1) / CELL - ANTI_ROWS[0]) * -cw + y0 + cw / 2;
      if (pj > y0 - 20 && pj < y0 + ANTI_ROWS.length * cw + 20) {
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(pi, pj, 4, 0, Math.PI * 2);
        c.fill();
      }
    } else if (this.lockIndex >= 2) {
      // Gravity squeezing a cloud into a star
      const cx = w / 2;
      const cy = 132;
      const k = Math.min(1, this.clumps / CLUMPS_NEEDED);
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + t * 0.6;
        const r = 50 * (1 - k) + 8;
        c.fillStyle = 'rgba(167,139,250,0.8)';
        c.beginPath();
        c.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.6, 3, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = this.starLit > 0 ? '#fff3c4' : `rgba(251,146,60,${0.2 + k * 0.6})`;
      c.shadowColor = '#fbbf24';
      c.shadowBlur = this.starLit > 0 ? 18 : 4;
      c.beginPath();
      c.arc(cx, cy, 5 + k * 8 + this.starLit * 6, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;
      c.fillStyle = '#e2e8f0';
      c.fillText(`${this.clumps} / ${CLUMPS_NEEDED} CLUMPS`, cx - 40, cy + 52);
    } else {
      // Lock I: the gap, and the stones made so far
      const y = 132;
      c.fillStyle = 'rgba(148,163,184,0.35)';
      c.fillRect(8, y - 8, 40, 16);
      c.fillRect(w - 48, y - 8, 40, 16);
      const n = 6;
      for (let j = 0; j < n; j++) {
        const filled = this.stones.has(cellId(0, 1 - j));
        c.fillStyle = filled ? '#a78bfa' : 'rgba(255,255,255,0.06)';
        c.fillRect(52 + j * ((w - 104) / n), y - 7, (w - 104) / n - 3, 14);
      }
      c.fillStyle = '#e2e8f0';
      c.fillText('START', 10, y + 24);
      c.fillText('FAR SIDE', w - 56, y + 24);
    }

    const captions = [
      'From 9D: matter and energy are one thing in two costumes. Every stone costs energy; unmaking gives it back.',
      'Every universe begins with a measure of matter. Only a narrow middle makes stars.',
      'A star is matter squeezed by its own gravity until it shines.',
      'Too close, water boils; too far, it freezes. In between is the Goldilocks zone, where oceans can be.',
      'Every particle has a mirror twin. Matter + antimatter = pure light: nothing is lost, it only changes costume.',
      'Making and unmaking: Śiva’s one dance. Next, the laws themselves.',
    ];
    return { title: 'THE VIEW FROM 9D', tag: 'MATTER ⇄ ENERGY', caption: captions[Math.min(5, this.lockIndex)] };
  }
}

function pips(n: number, max: number): string {
  let s = '';
  for (let i = 0; i < max; i++) s += i < n ? '●' : '○';
  return s;
}

function seedWord(s: number): string {
  if (s < SEED_LOW) return 'TOO LITTLE?';
  if (s > SEED_HIGH) return 'TOO MUCH?';
  return 'JUST RIGHT?';
}
