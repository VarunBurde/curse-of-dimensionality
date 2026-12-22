import * as THREE from 'three';
import { ChamberUpdateResult, HigherView, InputState, PowerId, STAGE_CATALOG, SharedField } from '../core/types';
import { HumanStage, type Spot } from './human/HumanStage';
import { clamp01, glowMat, mat, mountains, rock, smooth, textSprite, tree } from './human/WorldKit';
import { Curse, SIGNS, dialX } from './human/nine/Curse';
import { Falls } from './human/nine/Falls';
import { Lens } from './human/nine/Lens';
import { keepsTime } from './human/Pushes';
import { DIALS, FALL_ROUNDS, LAMPS, LIGHT_ROUNDS, landing, type Heard } from '../core/NineDirections';
import { isMyPart } from '../core/TeamParts';
import { FallLaws, RiverFall, SNOW, cliff, coils } from './human/laws/LawsProps';
import { softDot } from './human/laws/softDot';
import { COMET_YEARS, LONG_WAY_YEARS, setTaraChoice, taraChoice, taraOnDay } from '../core/TaraStory';
import { drawTaraScene } from '../ui/TaraArt';

/**
 * 9D · THE LAWS OF GAṄGĀ'S FALL. You stay human; now the laws of nature are dials.
 *
 *  I    Light as a feather: turn gravity down (Q) and every jump becomes a leap. Up the rocks.
 *  II   The curse: one lamp among 19,683 (nine dials of three settings) lights the way over a
 *       chasm. At random it is hopeless; one direction at a time the bell says nearer or further.
 *       Found, it bends space, and the far cliff comes to you.
 *  III  Soften Gaṅgā's fall: Śiva's locks are ledges. Water that falls h lands at √(2gh), so no
 *       single drop may be too high; for half the speed, a quarter of the height.
 *  IV   The magnet law: her new river is too wild to wade. At the lodestone, Q / E turn the
 *       strength of magnetism: iron stones rise off the river bed and snap into a path (too strong,
 *       and they clump into one ball).
 *  V    Bend the light: a dark star hangs between a bright one and a lamp. Aim the light past it:
 *       the nearer it goes, the more it bends (4GM/c²b), too near and it never comes out. The lamp
 *       wants light round both sides, as astronomers see one star twice behind a heavy galaxy.
 *  VI   The slow star: Gaṅgā fills a wild pool round the place where she lands, and only a comet's
 *       glowing tail can bridge it. The comet comes by once every 40 years. QUICK: stand in the ring
 *       by the heavy star and hold SPACE: near it your time runs slow (gravitational time dilation,
 *       real: GPS clocks are corrected for it every day), so forty years pass outside in seconds and
 *       the comet races round to you… but Tārā's years pass too. LONG: walk the glowing stepping
 *       stones out along the comet's orbit to where it is now, and ride it back. The first way
 *       finished is the one that counts (setTaraChoice).
 *  BREAKOUT  Cross on the comet's tail and stand in her spray: every law at once, and something
 *       tiny decides them all (10D).
 */

const PLATEAU = 4.4;
const CHASM_NEAR = -10;
const CHASM_FAR = -32;
const BEND_MAX = 22.4;
const G_MIN = 0.15;
const G_MAX = 2;
const JUMP = 4.9; // a 0.5 m hop at normal gravity, ~3 m at the lowest
const G_ZONE_I: [number, number] = [G_MIN, 0.32];

/** Far-side positions are given as if space were unbent; the far side slides +z by `bend`. */
const M_ZONE: [number, number] = [0.45, 0.7];
/** Gaṅgā's new river runs north–south across the far side, between these x's. */
const CH_X0 = 2.5;
const CH_X1 = 6.5;
const RIVER_BED = PLATEAU - 2.2;
const CROSS_Z = -42;
const IRON_N = 6;
const LODE_L = new THREE.Vector3(0.4, PLATEAU, -44.5);

const CONTROL_L = new THREE.Vector3(-4, PLATEAU, -40);
// ---- II: the nine dials stand along the near edge; the lamps hang over the chasm ----
const DIAL_Z = CHASM_NEAR + 1.9;
const WHEEL = new THREE.Vector3(10.6, PLATEAU, DIAL_Z + 0.4);
// ---- V: bend the light (far-side coordinates, unbent): it runs west along x, high over the snow ----
const BEAM = new THREE.Vector3(29, PLATEAU + 6.2, -57);
/** East of Gaṅgā's falls, well south of the light. */
const LENS_L = new THREE.Vector3(25, PLATEAU, -48);
const LAND_L = new THREE.Vector3(16, PLATEAU, -46);
const SPRAY_L = new THREE.Vector3(13, PLATEAU, -41);

// ---- VI: the slow star. By now space stays folded (bend = BEND_MAX), so the star, its ring, the
// comet and the stepping stones are placed in WORLD coordinates; the pool lives on the far side. ----
/** Gaṅgā's pool (far-side coordinates, unbent): the island where she lands, and the wild water round it. */
const ISLE = new THREE.Vector3(14.5, PLATEAU, -43.5);
const ISLE_R = 3.2;
const POOL_R = 6.5;
/** Where the comet waits once it has come (beside the crossing; its tail lies west across the pool), and where you stand. */
const PARK = new THREE.Vector3(21.6, PLATEAU + 4.0, -43.5);
const BRIDGE_END = 23.4;
const SHORE = new THREE.Vector3(22.3, PLATEAU, -43.5);
/** The stone ring by the heavy star (world). */
const RING_W = new THREE.Vector3(29.8, PLATEAU, -12.6);
const RING_R = 1.25;
const PLAT_R = 2.6;
const HEAVY_W = new THREE.Vector3(38.5, PLATEAU + 0.9, -12.5);
/** The comet's orbit: an ellipse with the heavy star at one focus (closest 4.5 m, farthest 58 m),
 *  pointing south-east over the void (it stays well inside the ring of mountains). */
const ORBIT_U = new THREE.Vector2(0.6, 0.8);
const ORBIT_Q = 4.5;
const ORBIT_FAR = 58;
/** The comet is now this far round its orbit, the long way: the stepping stones lead there. */
const PATH_FRAC = 0.76;
const PATH_RISE = 6.5;
const COMET_UP = 2.0;
const STONE_R = 1.1;
const STONE_STEP = 1.4;
/** Arc lengths where a stone is missing (a 1 m hop: easy at normal gravity, easier when it's weak). */
const STONE_GAPS = [14, 28, 42, 56, 70, 84, 98, 110];
const GAP_EXTRA = 1.8;
const DILATE_SECONDS = 7;
/** Tārā has been waiting this many years when you reach 9D (she is 38). */
const TARA_NOW = 31;
/** Saplings on the ring's platform (world): forty years near the heavy star and they are tall trees. */
const SAPLINGS: [number, number][] = [[29.5, -14.8], [31.4, -14.6]];
const SKY_NIGHT = { top: new THREE.Color(0x0b1030), horizon: new THREE.Color(0x3b3f73), bottom: new THREE.Color(0x1e2338), fog: new THREE.Color(0x2b3050) };

type CometPhase = 'away' | 'coming' | 'parked';
interface Stone {
  s: number;
  x: number;
  y: number;
  z: number;
  gapAfter: boolean;
}

export class Chamber9D_Laws extends HumanStage {
  readonly meta = STAGE_CATALOG[9];

  private g = 1;
  private k = 0;
  private bend = 0;
  private pinned = false;
  private green = 0; // 0..1 the land comes alive
  private greenTarget = 0;
  private tickClock = 0;

  private far = new THREE.Group();
  private farFloors: { rect: [number, number, number, number] }[] = [];

  // ---- IV: the magnet law ----
  private m = 0;
  private iron: { mesh: THREE.Mesh; rest: THREE.Vector3; line: THREE.Vector3; clump: THREE.Vector3 }[] = [];
  private ironFloors: { disc: [number, number, number] }[] = [];
  private ironSettled = 0;
  private riverWater!: THREE.Mesh;
  private spray!: THREE.Mesh;
  private fieldArcs: THREE.Mesh[] = [];
  private mNeedle!: THREE.Mesh;
  private wasClumped = false;
  private controlFloor!: { disc: [number, number, number] };

  // ---- II, III, V: the puzzles themselves ----
  private curse!: Curse;
  private falls!: Falls;
  private lens!: Lens;
  /** How often anyone has asked for the lamp to be hidden anew (the host does it). */
  private spinWanted = 0;
  private spentT = 0;
  private pours = 0;
  private wheel = new THREE.Group();
  private controlSpot!: Spot;
  private spraySpot!: Spot;
  private chasmSign!: THREE.Sprite;
  private coilGroup!: THREE.Group;
  private landSign!: THREE.Sprite;
  private readonly curseView = { at: new THREE.Vector3(0, PLATEAU + 3.7, DIAL_Z), dist: 19, pitch: 0.2 };
  private readonly fallView = { at: new THREE.Vector3(6, PLATEAU + 5.6, LAND_L.z + 3 + BEND_MAX), dist: 21, pitch: 0.14 };
  private readonly lensView = { at: new THREE.Vector3(27.5, PLATEAU + 5, BEAM.z + BEND_MAX), dist: 31, pitch: 0.14 };
  /** Walls on the far side move with it. */
  private farWalls: { wall: { rect: [number, number, number, number] }; z0: number; z1: number }[] = [];
  private grid!: THREE.LineSegments;
  private gridBase!: Float32Array;
  private river!: RiverFall;
  private landMat!: THREE.MeshStandardMaterial;
  private grass: THREE.Mesh[] = [];
  private landTrees: THREE.Group[] = [];
  private stream!: THREE.Mesh;
  private snow!: THREE.Points;
  private snowVel!: Float32Array;

  // ---- VI: the slow star ----
  /** Years gone by outside while someone waited by the heavy star (shared: the comet's place). */
  private years = 0;
  /** 0: no comet yet · 1: it came to the slow star · 2: met on the long way (shared, first wins). */
  private cometWay = 0;
  private cometPhase: CometPhase = 'away';
  private comeT = 0;
  private comeFrom = 0;
  private riding = false;
  /** My own seconds waiting in the ring. */
  private waitSecs = 0;
  /** 0..1: I'm waiting in the ring right now (smoothed; everything outside speeds up). */
  private dilating = 0;
  private skyPhase = 0;
  private dusk = 0;
  private ringFraming = 0;
  private poolFill = 0;
  private pathBest = -1;
  private onStone = -1;
  private ckStone = -1;
  private starTick = 0;
  private starTock = 0;
  private starSet = new THREE.Group();
  private orbitPts: THREE.Vector3[] = [];
  private orbitS: number[] = [];
  private orbitLen = 0;
  private pathLen = 0;
  private stones: Stone[] = [];
  private stoneMesh!: THREE.InstancedMesh;
  private stonesLit = -2;
  private comet = new THREE.Group();
  private cometTail = new THREE.Group();
  private cometLabel!: THREE.Sprite;
  private cometHalo!: THREE.Sprite;
  private rideFloor = { disc: [0, 0, 1.2] as [number, number, number] };
  private rideY = 0;
  private heavyGlow!: THREE.Sprite;
  private heavyRing!: THREE.Mesh;
  private quickSign!: THREE.Sprite;
  private heavySign!: THREE.Sprite;
  private clockSprite!: THREE.Sprite;
  private clockCanvas!: HTMLCanvasElement;
  private clockTex!: THREE.CanvasTexture;
  private clockKey = '';
  private clockAt = 0;
  private poolGroup = new THREE.Group();
  private poolSpin = new THREE.Group();
  private poolMat!: THREE.MeshStandardMaterial;
  private poolSpray!: THREE.Points;
  private tailBridge!: THREE.Mesh;
  private tailBridgeMat!: THREE.MeshBasicMaterial;
  private poolTufts: THREE.Mesh[] = [];
  private saplings: THREE.Group[] = [];
  private flowers: THREE.Mesh[] = [];
  private clouds: THREE.Sprite[] = [];
  private skyMat: THREE.ShaderMaterial | null = null;
  private skyDome: THREE.Mesh | null = null;
  private hemi: THREE.HemisphereLight | null = null;
  private skyDay = { top: new THREE.Color(), horizon: new THREE.Color(), bottom: new THREE.Color(), fog: new THREE.Color() };
  private tmpV = new THREE.Vector3();

  protected sky() {
    return { top: 0x1d4ed8, horizon: 0xdbeafe, bottom: 0x9aa8bb, fog: 0xdce8f6, fogNear: 60, fogFar: 230, sun: 0xfff7ea, sunI: 2.7, amb: 0xdbeafe, ambI: 1.05 };
  }

  usablePowers(): PowerId[] {
    return ['law'];
  }

  protected startPose() {
    return { pos: new THREE.Vector3(0, 0, 15), yaw: 0 };
  }

  // ───────────── the world ─────────────

  protected build(): void {
    this.footing = 'snow';
    const r = this.root;
    r.add(mountains(18, 130, 0x7b8798));

    // The snowy plain where you start, and the cliff above it
    const plain = cliff(-14, 14, 0, 22, 0, 0x9aa3b2);
    r.add(plain);
    this.floors.push({ rect: [-14, 14, 0, 22], y: 0 });
    r.add(cliff(-14, 14, CHASM_NEAR, 0, PLATEAU));
    this.floors.push({ rect: [-14, 14, CHASM_NEAR, 0], y: PLATEAU });
    this.walls.push({ rect: [-14, 14, -0.2, 0.2], top: PLATEAU });

    // Rocks: too high to hop at normal gravity
    const rocks: [number, number, number, number, number][] = [
      [-7, -4.6, 1.0, 3.4, 1.6],
      [-4.2, -1.8, 0.4, 2.6, 3.0],
    ];
    for (const [x0, x1, z0, z1, top] of rocks) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, top, z1 - z0), mat(0x7d8696));
      b.position.set((x0 + x1) / 2, top / 2, (z0 + z1) / 2);
      b.castShadow = true;
      b.receiveShadow = true;
      r.add(b);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.05, 0.2, z1 - z0 + 0.05), mat(SNOW));
      cap.position.set((x0 + x1) / 2, top - 0.08, (z0 + z1) / 2);
      r.add(cap);
      this.floors.push({ rect: [x0, x1, z0, z1], y: top });
      this.walls.push({ rect: [x0, x1, z0, z1], top });
    }
    const rockSign = textSprite('TOO HIGH TO JUMP?', '#bfdbfe', 3.2, 'not if gravity is weak…');
    rockSign.position.set(-4.5, 5.2, 3);
    r.add(rockSign);

    // Pines and boulders in the snow
    const pines: [number, number][] = [[9, 6], [11, 12], [-11, 9], [-9, 17], [6, 19], [-12, 3]];
    for (const [x, z] of pines) {
      const t = tree(5 + Math.random() * 2, 0x14532d, 0x4a3426, 'tall');
      t.position.set(x, 0, z);
      r.add(t);
      this.walls.push({ rect: [x - 0.4, x + 0.4, z - 0.4, z + 0.4] });
    }
    for (let i = 0; i < 10; i++) {
      const k = rock(0.35 + Math.random() * 0.5, 0x9ca3af);
      k.position.x = (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 9);
      k.position.z = 4 + Math.random() * 16;
      r.add(k);
    }

    // The chasm: mist far below, a sign, and the grid that shows space bending
    const mist = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.55, depthWrite: false }));
    mist.rotation.x = -Math.PI / 2;
    mist.position.set(0, -14, (CHASM_NEAR + CHASM_FAR) / 2);
    r.add(mist);
    this.chasmSign = textSprite('THE CHASM · 22 METRES', '#bfdbfe', 3.6, 'too wide to leap, even on the Moon');
    this.chasmSign.position.set(-6, PLATEAU + 2.6, CHASM_NEAR + 0.6);
    r.add(this.chasmSign);
    this.buildCurse();
    this.buildGrid();

    // ---- the far side (it slides toward you as space bends) ----
    r.add(this.far);
    // Two banks with Gaṅgā's new river between them (it fills once she lands)
    this.far.add(cliff(-14, CH_X0, -60, CHASM_FAR, PLATEAU, 0x8b94a3));
    this.far.add(cliff(CH_X1, 28, -60, CHASM_FAR, PLATEAU, 0x8b94a3));
    this.far.add(cliff(CH_X0, CH_X1, -60, CHASM_FAR, RIVER_BED, 0x5b6472, 0x6b7280));
    this.farFloors = [{ rect: [-14, CH_X0, -60, CHASM_FAR] }, { rect: [CH_X1, 28, -60, CHASM_FAR] }];
    for (const f of this.farFloors) this.floors.push({ rect: f.rect, y: PLATEAU });
    this.buildMagnetRiver();
    this.buildLens();

    // The control platform where Śiva's locks are moved
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, 0.4, 10), mat(0xa8a29e));
    plat.position.set(CONTROL_L.x, PLATEAU + 0.2, CONTROL_L.z);
    plat.receiveShadow = true;
    this.far.add(plat);
    this.controlFloor = { disc: [CONTROL_L.x, CONTROL_L.z, 1.7] };
    this.floors.push({ disc: this.controlFloor.disc, y: PLATEAU + 0.4 });

    // Bhagīratha's dry land, which turns green when Gaṅgā lands gently
    this.landMat = mat(0x8b6b3e);
    const land = new THREE.Mesh(new THREE.BoxGeometry(20, 0.08, 20), this.landMat);
    land.position.set(LAND_L.x, PLATEAU + 0.04, LAND_L.z + 4);
    land.receiveShadow = true;
    this.far.add(land);
    for (let i = 0; i < 70; i++) {
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 4), mat(i % 7 === 0 ? 0xf472b6 : i % 5 === 0 ? 0xfde047 : 0x4ade80));
      tuft.position.set(LAND_L.x - 9 + Math.random() * 18, PLATEAU + 0.2, LAND_L.z - 5 + Math.random() * 18);
      tuft.scale.setScalar(0.01);
      this.grass.push(tuft);
      this.far.add(tuft);
    }
    const treeSpots: [number, number][] = [[9, -38], [22, -40], [14, -36], [10, -52], [19, -36]];
    for (const [x, z] of treeSpots) {
      const t = tree(4.5, 0xffffff, 0x5c4026, 'round'); // (animateLand colours the leaves)
      t.position.set(x, PLATEAU, z);
      this.landTrees.push(t);
      this.far.add(t);
      const wall = { rect: [x - 0.4, x + 0.4, z - 0.4, z + 0.4] as [number, number, number, number] };
      this.farWalls.push({ wall, z0: z - 0.4, z1: z + 0.4 });
      this.walls.push(wall);
    }
    this.stream = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 18), mat(0x38bdf8, { roughness: 0.15, transparent: true, opacity: 0.85 }));
    this.stream.rotation.x = -Math.PI / 2;
    this.stream.rotation.z = 0.5;
    this.stream.geometry.translate(0, 9, 0);
    this.stream.position.set(LAND_L.x, PLATEAU + 0.1, LAND_L.z);
    this.stream.scale.set(1, 0.01, 1);
    this.far.add(this.stream);
    const landSign = (this.landSign = textSprite('BHAGĪRATHA’S DRY LAND', '#fde68a', 3.6, 'waiting for the river'));
    landSign.position.set(LAND_L.x - 4, PLATEAU + 3.2, LAND_L.z + 10);
    this.far.add(landSign);

    // Gaṅgā falling from the sky through Śiva's coils
    const coilGroup = (this.coilGroup = coils(3.4, 14, 3.2));
    coilGroup.position.set(LAND_L.x, 16, LAND_L.z);
    this.far.add(coilGroup);
    this.falls = new Falls();
    this.falls.group.position.copy(LAND_L);
    this.far.add(this.falls.group);
    this.river = new RiverFall(70, PLATEAU + 0.2, 23, 9, 3.2);
    this.river.points.position.set(LAND_L.x, 0, LAND_L.z);
    this.far.add(this.river.points);
    const fallSign = textSprite('GAṄGĀ FALLS FROM BEYOND THE SKY', '#bae6fd', 4.4, 'Śiva waits beneath, coiled');
    fallSign.position.set(LAND_L.x - 7, 26, LAND_L.z);
    this.far.add(fallSign);

    // Snow that falls as fast as gravity says
    const n = 400;
    const pos = new Float32Array(n * 3);
    this.snowVel = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos.set([(Math.random() - 0.5) * 40, Math.random() * 20, (Math.random() - 0.5) * 40], i * 3);
      this.snowVel[i] = 0.6 + Math.random() * 0.6;
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.snow = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.22, map: softDot(), transparent: true, opacity: 0.95, depthWrite: false }));
    this.snow.frustumCulled = false;
    r.add(this.snow);

    this.controlSpot = {
      pos: new THREE.Vector3(),
      radius: 2.2,
      prompt: () => (this.lockIndex === 2 && this.falls.pourT < 0 && isMyPart(this.falls.locks.length, this.team) ? 'Let Gaṅgā fall' : null),
      use: () => this.pour(),
    };
    this.spraySpot = {
      pos: new THREE.Vector3(),
      radius: 2.6,
      prompt: () => (this.lockIndex === 6 ? 'Hold SPACE in Gaṅgā’s gentle spray' : null),
    };
    this.spots.push(this.controlSpot, this.spraySpot);
    this.buildSlowStar();
  }

  /** Gaṅgā's new river, its iron stones, an ice wall along the east bank's edge, and the lodestone. */
  private buildMagnetRiver(): void {
    const len = CHASM_FAR - -60;
    this.riverWater = new THREE.Mesh(new THREE.PlaneGeometry(CH_X1 - CH_X0, len), mat(0x38bdf8, { roughness: 0.12, transparent: true, opacity: 0, flatShading: false }));
    this.riverWater.rotation.x = -Math.PI / 2;
    this.riverWater.position.set((CH_X0 + CH_X1) / 2, PLATEAU - 0.75, (CHASM_FAR - 60) / 2);
    this.far.add(this.riverWater);
    this.spray = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.4), new THREE.MeshBasicMaterial({ color: 0xf0f9ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    this.spray.rotation.y = Math.PI / 2;
    this.spray.position.set((CH_X0 + CH_X1) / 2, PLATEAU + 0.4, (CHASM_FAR - 60) / 2);
    this.far.add(this.spray);
    // No wading through her rapids: only the iron path can be crossed
    const chWall = { rect: [CH_X0 + 0.35, CH_X1 - 0.35, -60, CHASM_FAR] as [number, number, number, number], on: () => !this.cameraProbe && !this.ironPath() };
    this.farWalls.push({ wall: chWall, z0: -60, z1: CHASM_FAR });
    this.walls.push(chWall);
    // A wall of ice along the east bank's front, so the east side is only reached over the river
    const ice = new THREE.Mesh(new THREE.BoxGeometry(28 - CH_X0, 3, 0.7), mat(0xbfdbfe, { transparent: true, opacity: 0.85, roughness: 0.2 }));
    ice.position.set((CH_X0 + 28) / 2, PLATEAU + 1.5, CHASM_FAR - 0.35);
    ice.castShadow = true;
    this.far.add(ice);
    const iceWall = { rect: [CH_X0, 28, CHASM_FAR - 0.7, CHASM_FAR] as [number, number, number, number] };
    this.farWalls.push({ wall: iceWall, z0: CHASM_FAR - 0.7, z1: CHASM_FAR });
    this.walls.push(iceWall);

    // Iron stones: lying on the river bed now; a path when the magnet law is right
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.75, roughness: 0.4, flatShading: true });
    for (let i = 0; i < IRON_N; i++) {
      const mesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), ironMat);
      mesh.scale.set(1.15, 0.55, 1.15);
      mesh.castShadow = true;
      const lineX = CH_X0 + 0.3 + (i * (CH_X1 - CH_X0 - 0.6)) / (IRON_N - 1);
      const rest = new THREE.Vector3(CH_X0 + 0.5 + Math.random() * (CH_X1 - CH_X0 - 1), RIVER_BED + 0.2, CROSS_Z + (Math.random() - 0.5) * 6);
      const line = new THREE.Vector3(lineX, PLATEAU - 0.28, CROSS_Z);
      const a = (i / IRON_N) * Math.PI * 2;
      const clump = new THREE.Vector3((CH_X0 + CH_X1) / 2 + Math.cos(a) * 0.35, PLATEAU + 1.4 + Math.sin(a) * 0.35, CROSS_Z + Math.sin(a * 2) * 0.3);
      mesh.position.copy(rest);
      this.iron.push({ mesh, rest, line, clump });
      this.far.add(mesh);
      const disc = { disc: [lineX, CROSS_Z, 0.5] as [number, number, number] };
      this.ironFloors.push(disc);
      this.floors.push({ disc: disc.disc, y: PLATEAU - 0.05, on: () => this.ironPath() });
    }

    // The lodestone: a dark stone with a horseshoe magnet on top
    const base = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat(0x1f2937));
    base.position.set(LODE_L.x, PLATEAU + 0.5, LODE_L.z);
    base.castShadow = true;
    this.far.add(base);
    const shoe = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.12, 8, 20, Math.PI), mat(0xdc2626, { flatShading: false, roughness: 0.4 }));
    shoe.rotation.z = Math.PI;
    shoe.position.set(LODE_L.x, PLATEAU + 1.45, LODE_L.z);
    this.far.add(shoe);
    for (const sx of [-0.38, 0.38]) {
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.2, 0.26), mat(0xe5e7eb, { metalness: 0.8, roughness: 0.3 }));
      tip.position.set(LODE_L.x + sx, PLATEAU + 1.5, LODE_L.z);
      this.far.add(tip);
    }
    const lw = { rect: [LODE_L.x - 0.55, LODE_L.x + 0.55, LODE_L.z - 0.55, LODE_L.z + 0.55] as [number, number, number, number] };
    this.farWalls.push({ wall: lw, z0: lw.rect[2], z1: lw.rect[3] });
    this.walls.push(lw);
    // Field lines: arcs from the lodestone toward the river (brighter as the law grows)
    for (let i = 0; i < 4; i++) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(1 + i * 0.75, 0.025, 4, 32, Math.PI), glowMat(0xf87171, 0));
      arc.position.set(LODE_L.x + 1 + i * 0.75, PLATEAU + 1.4, LODE_L.z + 0.6);
      this.fieldArcs.push(arc);
      this.far.add(arc);
    }
    this.mNeedle = this.buildDial(new THREE.Vector3(LODE_L.x - 1.8, PLATEAU, LODE_L.z - 0.6), 'MAGNET LAW', M_ZONE);
    const sign = textSprite('GAṄGĀ’S NEW RIVER', '#bae6fd', 3.4, 'too wild to wade · iron on its bed');
    sign.position.set((CH_X0 + CH_X1) / 2, PLATEAU + 3.4, CROSS_Z + 4);
    this.far.add(sign);
  }

  /** II: nine dials along the edge, the bell, the wheel of chance, and the cloud of lamps over the chasm. */
  private buildCurse(): void {
    this.curse = new Curse();
    this.curse.group.position.set(0, PLATEAU, DIAL_Z);
    this.curse.cloud.position.set(0, PLATEAU + 8.6, CHASM_NEAR - 9);
    this.root.add(this.curse.group, this.curse.cloud);
    for (let d = 0; d < DIALS; d++) {
      this.spots.push({
        pos: new THREE.Vector3(dialX(d), PLATEAU, DIAL_Z + 1.1),
        radius: 0.95,
        prompt: () => (this.canTurn(d) ? 'Q ◀ turn this dial ▶ E' : null),
        use: () => this.canTurn(d) && this.turnDial(d, 1),
      });
      const x = dialX(d);
      this.walls.push({ rect: [x - 0.5, x + 0.5, DIAL_Z - 0.5, DIAL_Z + 0.5], top: PLATEAU + 1, on: () => this.lockIndex === 1 && !this.curse.found });
    }
    // The wheel of chance: throw all nine at once
    const wood = mat(0x7c5a34), hub = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.12, 8, 28), wood), post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 0.3), wood);
    for (let i = 0; i < 4; i++) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.1), wood);
      spoke.rotation.z = (i * Math.PI) / 4;
      this.wheel.add(spoke);
    }
    this.wheel.add(hub);
    this.wheel.position.set(WHEEL.x, PLATEAU + 1.5, DIAL_Z - 0.6);
    post.position.set(WHEEL.x, PLATEAU + 0.75, DIAL_Z - 0.8);
    this.wheel.traverse((o) => (o.castShadow = true));
    this.root.add(this.wheel, post);
    this.spots.push({
      pos: WHEEL.clone(),
      radius: 1.3,
      prompt: () => (this.lockIndex === 1 && !this.curse.found ? 'Guess: throw all nine at once' : null),
      use: () => {
        this.spinWanted++;
        this.ctx.audio.playWhoosh();
      },
    });
  }

  private canTurn(d: number): boolean {
    return this.lockIndex === 1 && !this.curse.found && this.curse.flamesLeft > 0 && isMyPart(Math.floor(d / 3), this.team);
  }
  private turnDial(d: number, by: 1 | -1): void {
    this.bellSays(this.curse.turn(d, by));
  }
  /** Louder and higher the nearer it is. */
  private bellSays(answer: Heard): void {
    const k = this.curse.closeness;
    this.ctx.audio.playClang(answer === 'nearer');
    this.ctx.audio.playPulse(answer === 'further' ? 130 : 262 + k * 440, 0.05 + k * 0.2, 'sine');
  }

  private pour(): void {
    if (this.falls.pourT >= 0) return;
    this.pours++;
    this.falls.pour();
    this.ctx.audio.playWhoosh();
  }

  /** V: the stars, the lamp and the two lights (Lens), and the stone you aim them from. */
  private buildLens(): void {
    this.lens = new Lens(-(BEAM.y - PLATEAU));
    this.lens.group.position.copy(BEAM);
    this.far.add(this.lens.group);
    const lw = { rect: [BEAM.x - 20.5, BEAM.x - 19.5, BEAM.z - 0.5, BEAM.z + 0.5] as [number, number, number, number] };
    this.farWalls.push({ wall: lw, z0: lw.rect[2], z1: lw.rect[3] });
    this.walls.push(lw);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 1.1, 8), mat(0x57534e));
    ped.position.set(LENS_L.x, PLATEAU + 0.55, LENS_L.z);
    ped.castShadow = true;
    const glass = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 8, 32), glowMat(0x7dd3fc, 0.9));
    glass.position.set(LENS_L.x, PLATEAU + 1.75, LENS_L.z);
    this.far.add(ped, glass);
    const pw = { rect: [LENS_L.x - 0.6, LENS_L.x + 0.6, LENS_L.z - 0.6, LENS_L.z + 0.6] as [number, number, number, number] };
    this.farWalls.push({ wall: pw, z0: pw.rect[2], z1: pw.rect[3] });
    this.walls.push(pw);
    this.spots.push({
      pos: this.lensAt,
      radius: 2.6,
      prompt: () => (this.lockIndex === 4 && this.myRay() >= 0 && !this.lens.flying(this.myRay()) ? 'Send the light' : null),
      use: () => this.sendLight(),
    });
  }
  private lensAt = new THREE.Vector3(0, -99, 0);

  /** The ray I hold now: my own when we are a team, the chosen one alone (−1: mine has arrived). */
  private myRay(): number {
    const mine = [0, 1].filter((i) => isMyPart(i, this.team) && !this.lens.rays[i].lit);
    return mine.includes(this.lens.pick) ? this.lens.pick : mine.length ? mine[0] : -1;
  }
  private sendLight(): void {
    const i = this.myRay();
    if (i < 0 || this.lens.flying(i)) return;
    this.lens.shots[i]++;
    this.lens.shine(i);
    this.ctx.audio.playTwoTones(520, 780, 0.5, 0.07);
  }

  // ───────────── VI: the slow star ─────────────

  /** The heavy star and its ring, the comet and its orbit, the stepping stones, Gaṅgā's pool. */
  private buildSlowStar(): void {
    const set = this.starSet;
    this.root.add(set);
    set.visible = false;

    // The comet's orbit: an ellipse round the heavy star (focus), sampled by distance along it
    const a = (ORBIT_Q + ORBIT_FAR) / 2;
    const c = a - ORBIT_Q;
    const b = Math.sqrt(a * a - c * c);
    const u = ORBIT_U.clone().normalize();
    const pp = new THREE.Vector2(-u.y, u.x);
    const cx = HEAVY_W.x + c * u.x;
    const cz = HEAVY_W.z + c * u.y;
    const at = (t: number) => new THREE.Vector3(cx + a * Math.cos(t) * u.x + b * Math.sin(t) * pp.x, 0, cz + a * Math.cos(t) * u.y + b * Math.sin(t) * pp.y);
    // The stones begin where the orbit passes the ring (just before its closest pass to the star)
    let t0 = Math.PI;
    let best = Infinity;
    for (let i = 0; i <= 800; i++) {
      const t = Math.PI - 0.8 + i * 0.002;
      const p = at(t);
      const d = Math.hypot(p.x - RING_W.x, p.z - RING_W.z);
      if (d < best) {
        best = d;
        t0 = t;
      }
    }
    const N = 1600;
    let len = 0;
    for (let i = 0; i <= N; i++) {
      const p = at(t0 - (i / N) * Math.PI * 2);
      if (i > 0) len += p.distanceTo(this.orbitPts[i - 1]);
      this.orbitPts.push(p);
      this.orbitS.push(len);
    }
    this.orbitLen = len;
    this.pathLen = len * PATH_FRAC;

    // The stepping stones of light (the long way), with a few 1 m hops
    let s = 0;
    let gi = 0;
    while (s <= this.pathLen - 0.3) {
      const p = this.orbitAt(s, new THREE.Vector3());
      let next = s + STONE_STEP;
      const gapAfter = gi < STONE_GAPS.length && next > STONE_GAPS[gi];
      if (gapAfter) {
        next += GAP_EXTRA;
        gi += 1;
      }
      this.stones.push({ s, x: p.x, y: p.y, z: p.z, gapAfter });
      s = next;
    }
    const end = this.orbitAt(this.pathLen, new THREE.Vector3());
    this.stones.push({ s: this.pathLen, x: end.x, y: end.y, z: end.z, gapAfter: false });
    const stoneGeo = new THREE.CylinderGeometry(STONE_R, STONE_R * 0.8, 0.3, 20);
    this.stoneMesh = new THREE.InstancedMesh(stoneGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), this.stones.length);
    const m4 = new THREE.Matrix4();
    const dots: number[] = [];
    this.stones.forEach((st, i) => {
      const last = i === this.stones.length - 1;
      m4.makeScale(last ? 1.5 : 1, 1, last ? 1.5 : 1).setPosition(st.x, st.y - 0.15, st.z);
      this.stoneMesh.setMatrixAt(i, m4);
      dots.push(st.x, st.y + 0.12, st.z);
      this.floors.push({ disc: [st.x, st.z, last ? STONE_R * 1.5 : STONE_R], y: st.y, on: () => this.lockIndex >= 5 });
    });
    this.stoneMesh.frustumCulled = false;
    set.add(this.stoneMesh);
    this.colourStones();
    const dotGeo = new THREE.BufferGeometry();
    dotGeo.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3));
    const stoneDots = new THREE.Points(dotGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.55, map: softDot(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    stoneDots.frustumCulled = false;
    set.add(stoneDots);
    // The rest of the orbit (the comet's way, no stones): faint floating dots
    const rest: number[] = [];
    for (let q = this.pathLen + 2.2; q < this.orbitLen - 1; q += 2.2) {
      const p = this.orbitAt(q, new THREE.Vector3());
      rest.push(p.x, p.y + COMET_UP * 0.5, p.z);
    }
    const restGeo = new THREE.BufferGeometry();
    restGeo.setAttribute('position', new THREE.Float32BufferAttribute(rest, 3));
    const restDots = new THREE.Points(restGeo, new THREE.PointsMaterial({ color: 0x7dd3fc, size: 0.5, map: softDot(), transparent: true, opacity: 0.75, depthWrite: false }));
    restDots.frustumCulled = false;
    set.add(restDots);
    const longAt = this.stones.find((st) => st.s >= 12) ?? this.stones[0];
    const longSign = textSprite('THE LONG WAY', '#fde68a', 3.6, 'out along the comet’s path');
    longSign.position.set(longAt.x, longAt.y + 2.8, longAt.z);
    set.add(longSign);

    // The ring's stone platform, joined to the east bank
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(PLAT_R, PLAT_R + 0.3, 0.8, 28), mat(0x94a3b8));
    plat.position.set(RING_W.x, PLATEAU - 0.39, RING_W.z);
    plat.receiveShadow = true;
    const causeway = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.8, 2.4), mat(0x94a3b8));
    causeway.position.set(28.1, PLATEAU - 0.39, RING_W.z);
    set.add(plat, causeway);
    this.floors.push({ disc: [RING_W.x, RING_W.z, PLAT_R], y: PLATEAU, on: () => this.lockIndex >= 5 });
    this.floors.push({ rect: [26.7, 29.4, RING_W.z - 1.2, RING_W.z + 1.2], y: PLATEAU, on: () => this.lockIndex >= 5 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(RING_R, 0.1, 10, 48), glowMat(0x93c5fd));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(RING_W.x, PLATEAU + 0.08, RING_W.z);
    const ringFloor = new THREE.Mesh(new THREE.CircleGeometry(RING_R - 0.05, 40), glowMat(0x1e3a8a, 0.55));
    ringFloor.rotation.x = -Math.PI / 2;
    ringFloor.position.set(RING_W.x, PLATEAU + 0.03, RING_W.z);
    set.add(ring, ringFloor);
    this.quickSign = textSprite('TWO WAYS', '#bfdbfe', 4.2, 'quick: wait in the ring · long: the glowing path');
    this.quickSign.position.set(RING_W.x, PLATEAU + 3.4, RING_W.z);
    set.add(this.quickSign);
    this.spots.push({
      pos: RING_W.clone(),
      radius: RING_R + 0.2,
      prompt: () => (this.lockIndex === 5 && this.cometPhase === 'away' ? 'Hold SPACE to wait by the heavy star' : null),
    });

    // The heavy star: tiny, white-blue, very dense, sitting in the dent it makes in space
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.62, 28, 18), new THREE.MeshBasicMaterial({ color: 0xf0f9ff, fog: false }));
    core.position.copy(HEAVY_W);
    const glowTex = radialTexture('rgba(255,255,255,1)', 'rgba(147,197,253,0.55)', 'rgba(59,130,246,0)');
    this.heavyGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xdbeafe, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.heavyGlow.scale.setScalar(4.2);
    this.heavyGlow.position.copy(HEAVY_W);
    const outer = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x60a5fa, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    outer.scale.setScalar(9);
    outer.position.copy(HEAVY_W);
    this.heavyRing = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.035, 8, 48), glowMat(0xbae6fd, 0.8));
    this.heavyRing.position.copy(HEAVY_W);
    set.add(core, this.heavyGlow, outer, this.heavyRing);
    // Space sags around it like a trampoline under a heavy ball
    const grid: number[] = [];
    const rim = PLATEAU + 1.3;
    const sag = (r: number) => rim - 1.4 / (1 + (r / 1.1) ** 2);
    const R0 = 0.75;
    const R1 = 3.8;
    for (let k = 0; k < 6; k++) {
      const r = R0 + ((R1 - R0) * k) / 5;
      for (let i = 0; i < 48; i++) {
        const a0 = (i / 48) * Math.PI * 2;
        const a1 = ((i + 1) / 48) * Math.PI * 2;
        grid.push(HEAVY_W.x + Math.cos(a0) * r, sag(r), HEAVY_W.z + Math.sin(a0) * r, HEAVY_W.x + Math.cos(a1) * r, sag(r), HEAVY_W.z + Math.sin(a1) * r);
      }
    }
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      for (let k = 0; k < 12; k++) {
        const r0 = R0 + ((R1 - R0) * k) / 12;
        const r1 = R0 + ((R1 - R0) * (k + 1)) / 12;
        grid.push(HEAVY_W.x + Math.cos(ang) * r0, sag(r0), HEAVY_W.z + Math.sin(ang) * r0, HEAVY_W.x + Math.cos(ang) * r1, sag(r1), HEAVY_W.z + Math.sin(ang) * r1);
      }
    }
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute(grid, 3));
    set.add(new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.8 })));
    this.heavySign = textSprite('A VERY HEAVY STAR', '#e0f2fe', 3.8, 'near it, time runs slow');
    this.heavySign.position.set(HEAVY_W.x + 0.6, PLATEAU + 3.6, HEAVY_W.z - 1.2);
    set.add(this.heavySign);

    // The big clock: outside's years against your seconds (and Tārā, at home)
    this.clockCanvas = document.createElement('canvas');
    this.clockCanvas.width = 1024;
    this.clockCanvas.height = 360;
    this.clockTex = new THREE.CanvasTexture(this.clockCanvas);
    this.clockTex.colorSpace = THREE.SRGBColorSpace;
    this.clockSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.clockTex, transparent: true, depthWrite: false, depthTest: false, fog: false }));
    this.clockSprite.scale.set(6.4, (6.4 * 360) / 1024, 1);
    this.clockSprite.position.set((RING_W.x + HEAVY_W.x) / 2 + 0.6, PLATEAU + 4.3, RING_W.z);
    this.clockSprite.renderOrder = 30;
    this.clockSprite.visible = false;
    set.add(this.clockSprite);

    // The comet: a bright head, a glow, a tail that always points away from the star
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14), new THREE.MeshBasicMaterial({ color: 0xf0fdff, fog: false }));
    this.cometHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x67e8f9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    this.cometHalo.scale.setScalar(3.6);
    const tailMat = (color: number, opacity: number) =>
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
    // A cone along the tail group's +Z: its point at the head, widening and fading away from it
    // (ConeGeometry's point is at +Y; −90° about X sends it to −Z, then shift it back to z = 0)
    const cone = (r: number, h: number, color: number, opacity: number) => {
      const g = new THREE.ConeGeometry(r, h, 18, 1, true);
      g.rotateX(-Math.PI / 2);
      g.translate(0, 0, h / 2);
      return new THREE.Mesh(g, tailMat(color, opacity));
    };
    this.cometTail.add(cone(0.62, 7.5, 0x93e8ff, 0.32), cone(0.3, 5, 0xffffff, 0.45));
    this.comet.add(head, this.cometHalo, this.cometTail);
    this.cometLabel = textSprite('THE COMET', '#a5f3fc', 8, 'back in 40 years');
    this.cometLabel.position.set(0, 3.6, 0);
    this.comet.add(this.cometLabel);
    this.comet.visible = false;
    this.root.add(this.comet);
    this.floors.push({ disc: this.rideFloor.disc, y: () => this.rideY, on: () => this.riding });

    // Gaṅgā's pool round the place where she lands (on the far side, like her land)
    const g = this.poolGroup;
    g.position.set(ISLE.x, 0, ISLE.z);
    g.visible = false;
    this.far.add(g);
    const cv = document.createElement('canvas');
    cv.width = cv.height = 256;
    const fc = cv.getContext('2d')!;
    fc.fillStyle = '#0e6e9e';
    fc.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 110; i++) {
      const a0 = Math.random() * Math.PI * 2;
      const r = 62 + Math.random() * 64;
      fc.strokeStyle = `rgba(240,249,255,${0.35 + Math.random() * 0.55})`;
      fc.lineWidth = 2 + Math.random() * 5;
      fc.beginPath();
      fc.arc(128, 128, r, a0, a0 + 0.3 + Math.random() * 0.7);
      fc.stroke();
    }
    const foam = new THREE.CanvasTexture(cv);
    foam.colorSpace = THREE.SRGBColorSpace;
    this.poolMat = new THREE.MeshStandardMaterial({ map: foam, roughness: 0.25, transparent: true, opacity: 0, emissive: 0x0c4a6e, emissiveIntensity: 0.35 });
    const water = new THREE.Mesh(new THREE.RingGeometry(ISLE_R, POOL_R, 72, 3), this.poolMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = PLATEAU + 0.17;
    this.poolSpin.add(water);
    g.add(this.poolSpin);
    for (const [r, tube, col] of [[POOL_R, 0.24, 0x64748b], [ISLE_R, 0.2, 0x57534e]] as [number, number, number][]) {
      const edge = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 6, 64), mat(col));
      edge.rotation.x = Math.PI / 2;
      edge.position.y = PLATEAU + 0.12;
      g.add(edge);
    }
    const sp = new Float32Array(120 * 3);
    for (let i = 0; i < 120; i++) {
      const ang = Math.random() * Math.PI * 2;
      const r = ISLE_R + 0.3 + Math.random() * (POOL_R - ISLE_R - 0.6);
      sp.set([Math.cos(ang) * r, PLATEAU + Math.random() * 1.6, Math.sin(ang) * r], i * 3);
    }
    const spg = new THREE.BufferGeometry();
    spg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.poolSpray = new THREE.Points(spg, new THREE.PointsMaterial({ color: 0xf0f9ff, size: 0.32, map: softDot(), transparent: true, opacity: 0.8, depthWrite: false }));
    this.poolSpray.frustumCulled = false;
    g.add(this.poolSpray);
    const poolSign = textSprite('GAṄGĀ’S POOL', '#bae6fd', 3.4, 'far too wild to wade');
    poolSign.position.set(-2.6, PLATEAU + 3.2, 2.8);
    g.add(poolSign);
    // The comet's tail lying across the water: the bridge
    const tcv = document.createElement('canvas');
    tcv.width = 256;
    tcv.height = 64;
    const tc = tcv.getContext('2d')!;
    const tg = tc.createLinearGradient(0, 0, 256, 0);
    tg.addColorStop(0, 'rgba(103,232,249,0.75)');
    tg.addColorStop(0.6, 'rgba(165,243,252,0.92)');
    tg.addColorStop(1, 'rgba(236,254,255,1)');
    tc.fillStyle = tg;
    tc.fillRect(0, 8, 256, 48);
    for (let i = 0; i < 60; i++) {
      tc.fillStyle = `rgba(255,255,255,${Math.random()})`;
      tc.fillRect(Math.random() * 256, 8 + Math.random() * 48, 3, 2);
    }
    const ttex = new THREE.CanvasTexture(tcv);
    ttex.colorSpace = THREE.SRGBColorSpace;
    this.tailBridgeMat = new THREE.MeshBasicMaterial({ map: ttex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const bx0 = ISLE_R - 0.9;
    const bx1 = BRIDGE_END - ISLE.x;
    const bridgeGeo = new THREE.PlaneGeometry(bx1 - bx0, 1.8);
    bridgeGeo.translate(-(bx1 - bx0) / 2, 0, 0);
    this.tailBridge = new THREE.Mesh(bridgeGeo, this.tailBridgeMat);
    this.tailBridge.rotation.x = -Math.PI / 2;
    this.tailBridge.position.set(bx1, PLATEAU + 0.24, 0);
    this.tailBridge.scale.x = 0.001;
    for (const side of [-0.92, 0.92]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(bx1 - bx0, 0.08, 0.1), glowMat(0x22d3ee));
      edge.geometry.translate(-(bx1 - bx0) / 2, 0, 0);
      edge.position.set(0, side, 0.05); // (in the bridge's own frame: x along it, y across, z up)
      this.tailBridge.add(edge);
    }
    g.add(this.tailBridge);
    this.floors.push({
      rect: [ISLE.x + ISLE_R - 0.9, SHORE.x + 0.4, ISLE.z + BEND_MAX - 0.85, ISLE.z + BEND_MAX + 0.85],
      y: PLATEAU + 0.16,
      on: () => this.bridgeUp(),
    });
    // Grass tufts that would poke through the water
    for (const tuft of this.grass) {
      const r = Math.hypot(tuft.position.x - ISLE.x, tuft.position.z - ISLE.z);
      if (r > ISLE_R - 0.3 && r < POOL_R + 0.4) this.poolTufts.push(tuft);
    }

    // Saplings and flowers on the platform: forty years near the heavy star and they are tall trees
    for (const [x, z] of SAPLINGS) {
      const t = tree(4.6, 0x3f8f4a, 0x6b4a2b, 'round');
      t.position.set(x, PLATEAU, z);
      t.scale.setScalar(0.15);
      this.saplings.push(t);
      set.add(t);
      this.walls.push({ rect: [x - 0.3, x + 0.3, z - 0.3, z + 0.3], on: () => this.lockIndex >= 5 });
    }
    for (let i = 0; i < 14; i++) {
      const ang = Math.PI * (0.35 + (i / 13) * 1.1); // the platform's south and west rim (the stones leave east)
      const r = 1.75 + (i % 3) * 0.28;
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 5), mat(i % 3 === 0 ? 0xf472b6 : i % 3 === 1 ? 0xfde047 : 0x4ade80));
      f.position.set(RING_W.x + Math.cos(ang) * r, PLATEAU + 0.19, RING_W.z + Math.sin(ang) * r);
      f.scale.setScalar(0.01);
      this.flowers.push(f);
      set.add(f);
    }

    // Clouds high up (they streak past while you wait)
    const cloudTex = radialTexture('rgba(255,255,255,0.95)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0)');
    for (let i = 0; i < 16; i++) {
      const cl = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false }));
      cl.scale.set(16 + Math.random() * 14, 6 + Math.random() * 4, 1);
      cl.position.set(-20 + Math.random() * 130, PLATEAU + 22 + Math.random() * 14, -50 + Math.random() * 90);
      cl.visible = false;
      this.clouds.push(cl);
      this.root.add(cl);
    }

    // The sky and the hemisphere light (the days race by while you wait)
    for (const o of this.root.children) {
      if (o instanceof THREE.HemisphereLight) this.hemi = o;
      if (o instanceof THREE.Mesh && o.material instanceof THREE.ShaderMaterial && o.material.uniforms.uTop) {
        this.skyMat = o.material;
        this.skyDome = o;
      }
    }
    const sk = this.sky();
    this.skyDay.top.setHex(sk.top);
    this.skyDay.horizon.setHex(sk.horizon);
    this.skyDay.bottom.setHex(sk.bottom);
    this.skyDay.fog.setHex(sk.fog);
  }

  /** A point on the comet's orbit, `s` metres round from where the stones begin (wraps round). */
  private orbitAt(s: number, out: THREE.Vector3): THREE.Vector3 {
    const L = this.orbitLen;
    const q = ((s % L) + L) % L;
    let lo = 0;
    let hi = this.orbitS.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.orbitS[mid] <= q) lo = mid;
      else hi = mid;
    }
    const k = (q - this.orbitS[lo]) / Math.max(1e-6, this.orbitS[hi] - this.orbitS[lo]);
    out.lerpVectors(this.orbitPts[lo], this.orbitPts[hi], k);
    out.y = this.orbitY(q);
    return out;
  }

  /** The stones rise gently out into the sky, and the orbit comes back down to the ring. */
  private orbitY(s: number): number {
    if (s <= this.pathLen) return PLATEAU + PATH_RISE * smooth(clamp01(s / this.pathLen));
    return PLATEAU + PATH_RISE * smooth(clamp01((this.orbitLen - s) / (this.orbitLen - this.pathLen)));
  }

  /** Where the comet is along the stones (it comes back along them as the years go by). */
  private cometS(): number {
    const u = clamp01(this.years / COMET_YEARS);
    return this.pathLen * (1 - u * (0.35 + 0.65 * u));
  }

  private bridgeUp(): boolean {
    return this.lockIndex >= 6 || this.cometPhase === 'parked';
  }

  /** Gaṅgā's wild water (from VI on), except where the comet's tail lies across it. */
  private inPool(x: number, z: number): boolean {
    if (this.lockIndex < 5) return false;
    const cz = ISLE.z + BEND_MAX;
    const r = Math.hypot(x - ISLE.x, z - cz);
    if (r < ISLE_R - 0.15 || r > POOL_R + 0.3) return false;
    return !(this.bridgeUp() && Math.abs(z - cz) < 0.8 && x > ISLE.x);
  }

  protected blocked(x: number, z: number, y: number): boolean {
    return super.blocked(x, z, y) || this.inPool(x, z);
  }

  private colourStones(): void {
    if (this.stonesLit === this.pathBest) return;
    this.stonesLit = this.pathBest;
    const lit = new THREE.Color(0xfde68a);
    const unlit = new THREE.Color(0xa5d8ff);
    const gap = new THREE.Color(0xc4b5fd);
    this.stones.forEach((st, i) => this.stoneMesh.setColorAt(i, i <= this.pathBest ? lit : st.gapAfter ? gap : unlit));
    if (this.stoneMesh.instanceColor) this.stoneMesh.instanceColor.needsUpdate = true;
  }

  /** Which stone am I standing on (or −1)? */
  private stoneUnder(): number {
    if (!this.grounded) return -1;
    let best = -1;
    let bestD = Infinity;
    this.stones.forEach((st, i) => {
      const r = i === this.stones.length - 1 ? STONE_R * 1.5 : STONE_R;
      const d = Math.hypot(this.pos.x - st.x, this.pos.z - st.z);
      if (d <= r && Math.abs(this.pos.y - st.y) < 0.4 && d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }

  /** The stones' direction of travel at stone i (as a yaw for the camera). */
  private stoneYaw(i: number): number {
    const a = this.stones[i];
    const b = this.stones[Math.min(this.stones.length - 1, i + 1)];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    return Math.atan2(-dx, -dz);
  }

  /** Someone's comet way has been decided (mine, or a friend's): the first one counts. */
  private setWay(v: number): void {
    if (this.cometWay !== 0 || v <= 0) return;
    this.cometWay = v;
    setTaraChoice(v === 1 ? 'slow' : 'long', v === 1 ? COMET_YEARS : Math.max(LONG_WAY_YEARS, Math.round(this.years)));
  }

  /** The comet sets off for Gaṅgā's pool (from wherever it is now). */
  private startComing(): void {
    if (this.cometPhase !== 'away') return;
    this.cometPhase = 'coming';
    this.comeT = 0;
    this.comeFrom = this.cometS();
    this.ctx.audio.playBreakoutRiser(9);
  }

  /** How long the comet's trip in takes: back along the stones, then a swoop down to the pool. */
  private comeSeconds(): number {
    return this.comeFrom / 30 + 2;
  }

  /** The comet's position (and where its tail points) right now. */
  private placeComet(t: number): void {
    const p = this.tmpV;
    if (this.cometPhase === 'parked' || this.lockIndex >= 6) {
      p.set(PARK.x, PARK.y + Math.sin(t * 1.6) * 0.12, PARK.z + BEND_MAX);
    } else if (this.cometPhase === 'away') {
      this.orbitAt(this.cometS(), p);
      p.y += COMET_UP + Math.sin(t * 1.3) * 0.15;
    } else {
      const along = this.comeFrom / 30;
      const time = this.comeT * this.comeSeconds();
      if (time < along) {
        const k = smooth(clamp01(time / Math.max(0.01, along)));
        this.orbitAt(this.comeFrom * (1 - k), p);
        p.y += COMET_UP;
      } else {
        // Swoop from where the stones begin down to the pool's east shore (a cubic curve)
        const k = smooth(clamp01((time - along) / 2));
        const a0 = this.orbitAt(0, new THREE.Vector3()).add(new THREE.Vector3(0, COMET_UP, 0));
        const a3 = new THREE.Vector3(PARK.x, PARK.y, PARK.z + BEND_MAX);
        const a1 = a0.clone().add(new THREE.Vector3(-2, 3.5, -1.5));
        const a2 = a3.clone().add(new THREE.Vector3(4.5, 3, 1.5));
        const v = 1 - k;
        p.set(0, 0, 0)
          .addScaledVector(a0, v * v * v)
          .addScaledVector(a1, 3 * v * v * k)
          .addScaledVector(a2, 3 * v * k * k)
          .addScaledVector(a3, k * k * k);
      }
    }
    const before = this.comet.position.clone();
    this.comet.position.copy(p);
    // Tails point away from the star; parked, it lies west across the water
    if (this.cometPhase === 'parked' || this.lockIndex >= 6) {
      this.cometTail.lookAt(ISLE.x + ISLE_R, PLATEAU + 0.3, ISLE.z + BEND_MAX);
    } else {
      this.cometTail.lookAt(p.x + (p.x - HEAVY_W.x), p.y, p.z + (p.z - HEAVY_W.z));
    }
    this.cometHalo.scale.setScalar((this.cometPhase === 'parked' || this.lockIndex >= 6 ? 1.9 : 3.6) + Math.sin(t * 5) * 0.25 + (this.cometPhase === 'coming' ? 1.2 : 0));
    this.cometLabel.visible = this.cometPhase === 'away' && this.lockIndex === 5;
    // While riding, you stand on the comet's tail just behind its head
    if (this.riding) {
      const vel = p.clone().sub(before);
      const flat = Math.hypot(vel.x, vel.z);
      const back = flat > 1e-4 ? new THREE.Vector3(-vel.x / flat, 0, -vel.z / flat) : new THREE.Vector3(1, 0, 0);
      const feet = p.clone().addScaledVector(back, 1.6);
      feet.y = p.y - 0.9;
      this.rideFloor.disc[0] = feet.x;
      this.rideFloor.disc[1] = feet.z;
      this.rideY = feet.y;
      this.pos.copy(feet);
      this.vy = 0;
      this.grounded = true;
      this.setLastPos(this.pos);
      if (flat > 1e-4) {
        const want = Math.atan2(-vel.x, -vel.z);
        const d = Math.atan2(Math.sin(want - this.camYaw), Math.cos(want - this.camYaw));
        this.camYaw += d * 0.08;
        this.heading = this.camYaw;
      }
    }
  }

  /** The comet has come: its tail is the bridge. */
  private cometParked(): void {
    this.cometPhase = 'parked';
    const way = this.cometWay || (taraChoice() === 'long' ? 2 : 1);
    if (this.riding) {
      this.riding = false;
      this.moveTo(new THREE.Vector3(SHORE.x, PLATEAU, SHORE.z + BEND_MAX), Math.PI / 2);
    }
    if (this.lockIndex !== 5) return;
    this.solve(5);
    this.ctx.notifyCenterToast(way === 2 ? '✦ YOU MET THE COMET · ONLY 2 YEARS PASSED AT HOME ✦' : '✦ THE COMET CAME · 40 YEARS PASSED OUTSIDE, AND AT HOME ✦', 3);
  }

  /** The days race by outside while you wait: sky, sun, clouds. */
  private animateOutside(dt: number, t: number): void {
    // The sky stays centred on the camera: far out on the comet's road, the edge of a sky centred on
    // the world would fall past the camera's far plane (and show black)
    if (this.skyDome) this.skyDome.position.set(this.ctx.camera.position.x, 0, this.ctx.camera.position.z);
    // Night: over the cloud of lamps, over the bent light, and racing by near the heavy star
    const d = this.dilating;
    this.skyPhase += dt * 0.85 * d;
    const dark = (this.lockIndex === 1 && this.pos.y > PLATEAU - 0.3 && this.k < 0.5) || (this.lockIndex === 4 && this.view) ? 1 : 0;
    this.dusk += (dark - this.dusk) * Math.min(1, dt * 1.6);
    const night = Math.max(this.dusk, d * (0.5 - 0.5 * Math.cos(this.skyPhase * Math.PI * 2)));
    if (this.skyMat) {
      (this.skyMat.uniforms.uTop.value as THREE.Color).copy(this.skyDay.top).lerp(SKY_NIGHT.top, night);
      (this.skyMat.uniforms.uHorizon.value as THREE.Color).copy(this.skyDay.horizon).lerp(SKY_NIGHT.horizon, night);
      (this.skyMat.uniforms.uBottom.value as THREE.Color).copy(this.skyDay.bottom).lerp(SKY_NIGHT.bottom, night);
    }
    const fog = this.ctx.scene.fog as THREE.Fog | null;
    if (fog) fog.color.copy(this.skyDay.fog).lerp(SKY_NIGHT.fog, night);
    const sk = this.sky();
    this.sun.intensity = sk.sunI * (1 - 0.75 * night);
    if (this.hemi) this.hemi.intensity = sk.ambI * (1 - 0.55 * night);
    const set = this.lockIndex >= 5;
    this.starSet.visible = set;
    this.comet.visible = set;
    this.poolGroup.visible = set;
    this.clouds.forEach((c) => (c.visible = set));
    if (!set) return;
    for (const c of this.clouds) {
      c.position.x += dt * (0.6 + 70 * d);
      if (c.position.x > 120) c.position.x -= 150;
      (c.material as THREE.SpriteMaterial).opacity = 0.7 * (1 - 0.5 * night);
    }
    // Forty years near the heavy star and the saplings are tall trees
    const grow = smooth(clamp01(this.years / COMET_YEARS));
    this.saplings.forEach((s, i) => s.scale.setScalar(0.15 + 0.6 * grow * (0.85 + 0.15 * Math.sin(i * 2.1 + 1))));
    this.flowers.forEach((f, i) => f.scale.setScalar(Math.max(0.01, clamp01(grow * 3 - (i % 5) * 0.25))));
    // The pool fills, whirls, sprays
    this.poolFill = Math.min(1, this.poolFill + dt / 2.5);
    this.poolMat.opacity = 0.92 * smooth(this.poolFill);
    this.poolSpin.rotation.y -= dt * (0.7 + 9 * d);
    this.poolSpin.scale.setScalar(0.6 + 0.4 * smooth(this.poolFill));
    const sp = this.poolSpray.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < sp.length; i += 3) {
      sp[i + 1] += dt * (1.1 + 8 * d) * (0.6 + (i % 7) * 0.08);
      if (sp[i + 1] > PLATEAU + 1.8) sp[i + 1] = PLATEAU + 0.1;
    }
    this.poolSpray.geometry.attributes.position.needsUpdate = true;
    (this.poolSpray.material as THREE.PointsMaterial).opacity = 0.8 * this.poolFill;
    for (const tuft of this.poolTufts) tuft.scale.setScalar(0.01);
    // The heavy star breathes; the tail-bridge grows out across the water
    this.heavyGlow.scale.setScalar(4.2 + Math.sin(t * 3) * 0.25);
    this.heavyRing.rotation.set(Math.PI / 2 + Math.sin(t * 0.7) * 0.4, t * 0.6, 0);
    const bridge = this.bridgeUp() ? 1 : 0;
    this.tailBridge.scale.x += (Math.max(0.001, bridge) - this.tailBridge.scale.x) * Math.min(1, dt * 2.2);
    this.tailBridgeMat.opacity = 0.75 + Math.sin(t * 4) * 0.2;
    this.quickSign.visible = this.lockIndex === 5 && !this.clockSprite.visible && this.cometPhase === 'away';
    this.heavySign.visible = !this.clockSprite.visible;
    this.colourStones();
  }

  /** VI each frame: the wild pool, waiting in the ring, the long way, the comet. */
  private updateSlowStar(dt: number, t: number, input: InputState): { prompt?: string; warp: number; strain: number } {
    const lock5 = this.lockIndex === 5;
    const cz = ISLE.z + BEND_MAX;
    // Nobody stands in Gaṅgā's wild water (nor on her island before the comet's tail is there)
    if (!this.riding) {
      const dx = this.pos.x - ISLE.x;
      const dz = this.pos.z - cz;
      const r = Math.hypot(dx, dz);
      const onBridge = this.bridgeUp() && Math.abs(dz) < 0.8 && dx > 0;
      if (!onBridge && r < POOL_R + 0.3 && (!this.bridgeUp() || r > ISLE_R - 0.15)) {
        const nx = r > 0.01 ? dx / r : 1;
        const nz = r > 0.01 ? dz / r : 0;
        this.moveTo(new THREE.Vector3(ISLE.x + nx * (POOL_R + 0.7), PLATEAU, cz + nz * (POOL_R + 0.7)));
      }
    }

    // QUICK: wait in the ring by the heavy star. Your seconds; outside's years.
    const ringNear = lock5 && this.cometPhase === 'away' && this.near(RING_W, RING_R + 0.15);
    const holding = ringNear && this.held(input, 'Space');
    if (holding && this.years < COMET_YEARS) {
      this.years = Math.min(COMET_YEARS, this.years + (COMET_YEARS / DILATE_SECONDS) * dt);
      this.waitSecs += dt;
      // Outside's clock races (high ticks); yours ticks slowly (a low tock each second)
      this.starTick -= dt;
      if (this.starTick <= 0) {
        this.starTick = 0.16;
        this.ctx.audio.playPulse(1400 + this.years * 6, 0.025, 'sine');
      }
      this.starTock -= dt;
      if (this.starTock <= 0) {
        this.starTock = 1;
        this.ctx.audio.playPulse(260, 0.09, 'triangle');
      }
    }
    this.dilating += ((holding ? 1 : 0) - this.dilating) * Math.min(1, dt * 4);
    if (lock5 && this.years >= COMET_YEARS) this.setWay(1);
    if (ringNear) {
      // Step back so the star, the clock and the far-off comet are all in view
      this.camPitch += (0.2 - this.camPitch) * Math.min(1, dt * 2);
      this.camDist += (10.5 - this.camDist) * Math.min(1, dt * 2);
      if (this.ringFraming < 1.4) {
        this.ringFraming += dt;
        // (aim a little south of the star, so it shines beside you and the far comet is in view)
        const want = Math.atan2(-(HEAVY_W.x - this.pos.x), -(HEAVY_W.z + 1.6 - this.pos.z));
        const d = Math.atan2(Math.sin(want - this.camYaw), Math.cos(want - this.camYaw));
        this.camYaw += d * Math.min(1, dt * 3);
      }
    } else this.ringFraming = 0;
    // Watch the comet come in (unless you are riding it: then the ride steers the camera)
    if (this.cometPhase === 'coming' && !this.riding) {
      const want = Math.atan2(-(this.comet.position.x - this.pos.x), -(this.comet.position.z - this.pos.z));
      const d = Math.atan2(Math.sin(want - this.camYaw), Math.cos(want - this.camYaw));
      this.camYaw += d * Math.min(1, dt * 2.5);
      this.camPitch += (0.26 - this.camPitch) * Math.min(1, dt * 2);
    }

    // LONG: the stepping stones out along the comet's orbit
    this.onStone = lock5 && !this.riding ? this.stoneUnder() : -1;
    if (this.onStone > this.pathBest) this.pathBest = this.onStone;
    if (this.onStone > this.ckStone && (this.stones[this.onStone].gapAfter || this.onStone % 8 === 0)) {
      this.ckStone = this.onStone;
      const st = this.stones[this.onStone];
      this.setCheckpoint(new THREE.Vector3(st.x, st.y, st.z), this.stoneYaw(this.onStone));
    }
    if (lock5 && this.cometPhase === 'away' && this.onStone >= 2) {
      const c = this.orbitAt(this.cometS(), new THREE.Vector3());
      if (Math.hypot(this.pos.x - c.x, this.pos.z - c.z) < 2.6) {
        // You met it out on its road (if most of the forty years had already gone by, that counts as waiting)
        this.setWay(this.years >= COMET_YEARS / 2 ? 1 : 2);
        this.riding = true;
        this.startComing();
      }
    }

    // The comet: away, coming in, or waiting by the pool with its tail across the water
    if (lock5 && this.cometWay !== 0) this.startComing();
    if (this.cometPhase === 'coming') this.comeT = Math.min(1, this.comeT + dt / this.comeSeconds());
    this.placeComet(t);
    if (this.cometPhase === 'coming' && this.comeT >= 1) this.cometParked();

    // The big clock
    this.clockSprite.visible = this.lockIndex === 5 && (ringNear || (this.cometPhase === 'coming' && this.cometWay === 1));
    if (this.clockSprite.visible) this.drawClock(t);

    if (!lock5) return { warp: 0, strain: 0 };
    const yrs = Math.floor(this.years);
    const secs = Math.round(this.waitSecs);
    let prompt: string | undefined;
    if (this.riding) prompt = 'RIDING THE COMET’S TAIL BACK TO GAṄGĀ’S POOL…';
    else if (this.cometPhase === 'coming') prompt = this.cometWay === 1 ? 'FORTY YEARS HAVE PASSED OUTSIDE · HERE COMES THE COMET!' : 'HERE COMES THE COMET!';
    else if (ringNear) {
      prompt = holding
        ? `OUTSIDE: ${yrs} YEARS · YOU: ${secs} SECOND${secs === 1 ? '' : 'S'}`
        : this.years > 0
          ? `PAUSED · OUTSIDE: ${yrs} YEARS · HOLD SPACE TO KEEP WAITING · TĀRĀ GROWS OLDER TOO`
          : 'HOLD SPACE TO WAIT · NEAR THE HEAVY STAR YOUR TIME RUNS SLOW · TĀRĀ’S DOESN’T';
    } else if (this.onStone >= 0) {
      const st = this.stones[this.onStone];
      const pct = Math.round(clamp01(st.s / this.pathLen) * 100);
      if (st.gapAfter) prompt = this.g > 1.45 ? 'GRAVITY IS TOO STRONG TO HOP THIS GAP · TURN IT DOWN (Q)' : 'HOP THE GAP · WALK ON AND PRESS SPACE (WEAK GRAVITY HELPS: Q)';
      else prompt = `THE LONG WAY · ${pct}% · AT HOME ONLY ${((LONG_WAY_YEARS * pct) / 100).toFixed(1)} YEARS PASS`;
    } else if (this.near(RING_W, PLAT_R + 4)) {
      prompt = 'TWO WAYS: WAIT IN THE RING (QUICK… BUT TĀRĀ GROWS OLD) OR WALK THE GLOWING PATH (LONG)';
    } else if (Math.hypot(this.pos.x - ISLE.x, this.pos.z - cz) < POOL_R + 3) {
      prompt = 'GAṄGĀ’S POOL IS FAR TOO WILD TO WADE · YOU NEED THE COMET’S TAIL (THE HEAVY STAR IS EAST)';
    }
    return { prompt, warp: this.dilating * 0.12 + (this.cometPhase === 'coming' ? 0.2 : 0), strain: 0.1 + this.dilating * 0.35 };
  }

  /** The big clock over the ring: years outside, your seconds, and Tārā at home. */
  private drawClock(t: number): void {
    const yrs = Math.floor(this.years);
    const secs = Math.round(this.waitSecs);
    const key = `${yrs}|${secs}`;
    if (key === this.clockKey && t - this.clockAt < 0.5) return;
    this.clockKey = key;
    this.clockAt = t;
    drawStarClock(this.clockCanvas, this.years, secs, t);
    this.clockTex.needsUpdate = true;
  }

  /** The river's spray only stops people, not the camera (it may hang out over the water). */
  private cameraProbe = false;

  protected cameraBlocked(x: number, y: number, z: number): boolean {
    this.cameraProbe = true;
    const blocked = super.cameraBlocked(x, y, z);
    this.cameraProbe = false;
    return blocked;
  }

  /** The iron stones stand in a line you can walk on. */
  private ironPath(): boolean {
    return this.m >= M_ZONE[0] && this.m <= M_ZONE[1] && this.ironSettled > 0.9;
  }

  private animateIron(dt: number, t: number): void {
    const lift = smooth(clamp01(this.m / M_ZONE[0]));
    const clump = smooth(clamp01((this.m - M_ZONE[1]) / 0.18));
    let settled = 1;
    for (const st of this.iron) {
      const target = st.rest.clone().lerp(st.line, lift).lerp(st.clump, clump);
      if (lift < 1 && this.m > 0.05) target.y += Math.sin(t * 9 + st.rest.x * 3) * 0.06 * this.m; // stirring
      st.mesh.position.lerp(target, Math.min(1, dt * 4));
      const d = st.mesh.position.distanceTo(st.line);
      settled = Math.min(settled, clamp01(1 - d / 0.4));
      st.mesh.rotation.y += dt * this.m * 2;
    }
    this.ironSettled = settled;
    const water = smooth(clamp01(this.green));
    (this.riverWater.material as THREE.MeshStandardMaterial).opacity = 0.85 * water;
    this.riverWater.position.y = PLATEAU - 0.75 + Math.sin(t * 2) * 0.03;
    (this.spray.material as THREE.MeshBasicMaterial).opacity = (this.ironPath() ? 0.06 : 0.28) * water + Math.sin(t * 5) * 0.02 * water;
    this.fieldArcs.forEach((a, i) => {
      (a.material as THREE.MeshBasicMaterial).opacity = this.lockIndex >= 3 ? clamp01(this.m * 1.2 - i * 0.12) * (0.6 + Math.sin(t * 6 - i) * 0.25) : 0;
    });
    this.mNeedle.rotation.z = Math.PI / 2 - this.m * Math.PI;
  }

  /** A law dial standing on the far side: coloured zone + needle. Returns the needle. */
  private buildDial(at: THREE.Vector3, label: string, zone: [number, number]): THREE.Mesh {
    const g = new THREE.Group();
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.25, 2.2, 0.25), mat(0x57534e));
    post.position.y = 1.1;
    g.add(post);
    const face = new THREE.Mesh(new THREE.CircleGeometry(1.0, 32, 0, Math.PI), mat(0x1e293b));
    face.position.y = 2.2;
    g.add(face);
    const arc = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 32, 1, 0, Math.PI), glowMat(0x64748b, 0.9));
    arc.position.set(0, 2.2, 0.01);
    g.add(arc);
    const good = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 16, 1, Math.PI * (1 - zone[1]), Math.PI * (zone[1] - zone[0])), glowMat(0x4ade80, 0.95));
    good.position.set(0, 2.2, 0.02);
    g.add(good);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.9, 0.03), glowMat(0xffffff));
    needle.geometry.translate(0, 0.45, 0);
    needle.position.set(0, 2.2, 0.04);
    g.add(needle);
    const sign = textSprite(label, '#e2e8f0', 2.4);
    sign.position.set(0, 3.6, 0);
    g.add(sign);
    g.position.copy(at);
    this.far.add(g);
    return needle;
  }

  private buildGrid(): void {
    const cols = 15;
    const rows = 12;
    const verts: number[] = [];
    const base: number[] = [];
    // Store (u, v) for each line end; positions are filled every frame
    const push = (u: number, v: number) => {
      base.push(u, v);
      verts.push(0, 0, 0);
    };
    for (let i = 0; i <= cols; i++) for (let j = 0; j < rows; j++) {
      push(i / cols, j / rows);
      push(i / cols, (j + 1) / rows);
    }
    for (let j = 0; j <= rows; j++) for (let i = 0; i < cols; i++) {
      push(i / cols, j / rows);
      push((i + 1) / cols, j / rows);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts), 3));
    this.gridBase = new Float32Array(base);
    this.grid = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.3 }));
    this.grid.frustumCulled = false;
    this.root.add(this.grid);
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    if (lock >= 2 && this.bend < BEND_MAX) {
      // The cliffs are joined from here on, also when the puzzle was solved by a save or a friend.
      if (this.pos.z < CHASM_NEAR - 0.05 && this.pos.z <= CHASM_FAR + this.bend + 0.05) this.pos.z += BEND_MAX - this.bend;
      this.bend = BEND_MAX;
    }
    if (lock === 0) {
      this.ctx.grantPower('law');
      this.tellOnce([
        'High in the Himālaya the laws of nature are dials. Gravity is normal now, so you can only hop a little, and those rocks are far too high.',
        'Hold Q to turn gravity DOWN, then press SPACE to jump. On the Moon gravity is six times weaker, and astronauts bounce like kangaroos!',
      ]);
    } else if (lock === 1) {
      this.setCheckpoint(new THREE.Vector3(0, PLATEAU, -4), 0);
      this.ctx.narrate([
        'A chasm, far too wide to leap. One lamp among those lights will bend space and bring the far side to you. One… of nineteen thousand six hundred and eighty-three.',
        'Nine dials, three settings each. Throw them at random if you like: the bell will sound equally far, every time. That is the curse of dimensionality. Now try turning ONE.',
      ]);
    } else if (lock === 2) {
      this.g = 1;
      this.setCheckpoint(this.farPoint(CONTROL_L).setY(PLATEAU + 0.4), 0);
      this.ctx.narrate([
        'Gaṅgā falls from beyond the sky, hard enough to crack mountains. But look: Śiva’s locks lie out like ledges. Water that rests on the way begins its fall again from nothing.',
        'Stand on the stone platform. Q and E move a lock down and up. Then let her come. No single drop may be too high.',
      ]);
    } else if (lock === 3) {
      this.ctx.narrate([
        'Gaṅgā has made a wild new river, and her spray is far too strong to wade through. But look: iron stones lie on the river bed.',
        'Stand at the lodestone. Here Q / E turn the MAGNET law: how hard magnets pull on iron. Magnets pull iron everywhere in our world; how strongly they pull is a law of nature (scientists call it electromagnetism), and here it is a dial.',
      ]);
    } else if (lock === 4) {
      this.setCheckpoint(this.farPoint(new THREE.Vector3(CH_X1 + 2, PLATEAU, CROSS_Z)), Math.PI);
      this.ctx.narrate([
        'A star, an old lamp, and a dark star exactly in between. Light cannot go through. But space is bent round anything heavy, and light has to follow it.',
        'At the glass ring, Z and C aim the light and SPACE sends it. Pass too wide and it hardly bends; too close and it never comes out. The lamp wants light from both sides.',
      ]);
    } else if (lock === 5) {
      this.poolFill = 0;
      this.setCheckpoint(new THREE.Vector3(26.4, PLATEAU, RING_W.z - 1.7), -Math.PI / 2);
      this.ctx.narrate([
        'The lamp is lit! But Gaṅgā has filled a wild pool round the place where she lands. Only a comet’s glowing tail can bridge it, and this comet comes by just once every forty years.',
        'QUICK: stand in the ring by the heavy star and hold SPACE. Near something so heavy your time runs slow: forty years pass outside in moments… and at home, Tārā’s forty years pass too.',
        'LONG: walk the glowing path out to where the comet is now. It takes much longer, but only a couple of years pass at home. Your choice.',
      ]);
    } else if (lock === 6) {
      // (A friend may have finished first: the comet is here either way)
      const outOnStones = this.pos.x > 28.6 && !this.near(RING_W, PLAT_R + 0.5);
      if (this.riding || outOnStones) {
        this.riding = false;
        this.moveTo(new THREE.Vector3(SHORE.x, PLATEAU, SHORE.z + BEND_MAX), Math.PI / 2);
        if (outOnStones) this.ctx.notifyCenterToast('THE COMET BROUGHT YOU BACK TO GAṄGĀ’S POOL', 2.4);
      }
      this.cometPhase = 'parked';
      this.setCheckpoint(new THREE.Vector3(SHORE.x, PLATEAU, SHORE.z + BEND_MAX), Math.PI / 2);
      this.ctx.narrate([
        taraChoice() === 'slow'
          ? 'Forty years went by outside, and at home, while you waited a few seconds. The comet’s tail lies across Gaṅgā’s pool like a bridge. Walk over it into her spray, and hold SPACE.'
          : 'You met the comet on its long road, and it brought you back. Its glowing tail lies across Gaṅgā’s pool like a bridge. Walk over it into her spray, and hold SPACE.',
      ]);
    }
  }

  /** A far-side point (given unbent) where it is now. */
  private farPoint(p: THREE.Vector3): THREE.Vector3 {
    return new THREE.Vector3(p.x, p.y, p.z + this.bend);
  }

  // ───────────── per frame ─────────────

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const active: PowerId[] = [];
    // The law dials (at the lodestone, Q / E turn the magnet law instead of gravity)
    const atLode = this.lockIndex === 3 && this.near(this.farPoint(LODE_L), 2.4);
    const gDown = this.held(input, 'KeyQ');
    const gUp = this.held(input, 'KeyE');
    const dial = this.dialNear();
    const moving = this.lockIndex === 2; // (here Q / E move a lock, and her weight is what it is on Earth)
    if (moving) this.g = 1;
    if (dial >= 0) {
      if (this.canTurn(dial)) {
        if (this.pressed(input, 'KeyQ')) this.turnDial(dial, -1);
        else if (this.pressed(input, 'KeyE')) this.turnDial(dial, 1);
      }
    } else if (!moving && gDown !== gUp) {
      if (atLode) this.m = clamp01(this.m + (gUp ? 1 : -1) * 0.3 * dt);
      else this.g = THREE.MathUtils.clamp(this.g + (gUp ? 1 : -1) * 0.55 * dt, G_MIN, G_MAX);
      active.push('law');
    }
    const atLens = this.lockIndex === 4 && this.near(this.lensAt, 3.4);
    if (active.length) {
      this.tickClock -= dt;
      if (this.tickClock <= 0) {
        this.tickClock = 0.14;
        this.ctx.audio.playPulse(220 + (atLode ? this.m * 440 : this.g * 220), 0.04, 'sine');
      }
    }
    this.gravity = 24 * this.g;
    this.jumpSpeed = JUMP;
    // (Once past the chasm space stays folded and the land green, even if a lock was skipped)
    if (this.lockIndex >= 2) this.pinned = true;
    if (this.lockIndex >= 3) this.greenTarget = 1;

    if (this.curse.foundT > 1.5 && !this.pinned) this.k = Math.min(1, this.k + dt / 3.4);
    // Space bends: the far side slides toward you (carrying anyone standing on it)
    const before = this.bend;
    this.bend = this.pinned ? BEND_MAX : BEND_MAX * this.k;
    const onFar = this.pos.z < CHASM_NEAR - 0.05 && this.pos.z <= CHASM_FAR + before + 0.05;
    if (onFar && this.bend !== before) this.pos.z += this.bend - before;
    this.far.position.z = this.bend;
    for (const f of this.farFloors) {
      f.rect[2] = -60 + this.bend;
      f.rect[3] = CHASM_FAR + this.bend;
    }
    for (const d of this.ironFloors) d.disc[1] = CROSS_Z + this.bend;
    this.controlFloor.disc[1] = CONTROL_L.z + this.bend;
    for (const fw of this.farWalls) {
      fw.wall.rect[2] = fw.z0 + this.bend;
      fw.wall.rect[3] = fw.z1 + this.bend;
    }
    this.controlSpot.pos.copy(this.farPoint(CONTROL_L));
    this.spraySpot.pos.copy(this.farPoint(SPRAY_L));
    this.lensAt.copy(this.farPoint(LENS_L)).z += 1.4;
    this.updateGrid(t);

    // VI: waiting by the heavy star, the comet, the long way (before the world is animated, since
    // everything outside runs fast while you wait)
    const star = this.lockIndex >= 5 ? this.updateSlowStar(dt, t, input) : null;
    const fast = 1 + 7 * this.dilating;

    this.green += (this.greenTarget - this.green) * Math.min(1, dt * 0.5);
    this.animateLand(dt, t);
    this.animateIron(dt, t);
    this.view = null; // (each puzzle below frames itself)
    this.updateCurse(dt, t, dial);
    this.updateFalls(dt, t, input);
    this.updateLens(dt, t, input, atLens);
    this.river.update(dt * fast, this.lawsForRiver());
    this.animateSnow(dt * fast);
    this.animateOutside(dt, t);

    let prompt: string | undefined;
    let warp = 0;
    let strain = 0;
    if (this.lockIndex === 0) {
      if (this.pos.y > PLATEAU - 0.2 && this.pos.z < -0.6) this.solve(0);
      else if (this.g > 0.5 && this.pos.z < 5 && this.pos.x < 0 && this.grounded) prompt = 'TOO HIGH! HOLD Q TO TURN GRAVITY DOWN';
    } else if (this.lockIndex === 1) {
      if (!this.pinned && this.bend >= 22 && this.pos.z < CHASM_FAR + this.bend - 0.8) {
        // Space stays folded here: the two cliffs are one now
        this.pos.z += BEND_MAX - this.bend;
        this.pinned = true;
        this.bend = BEND_MAX;
        this.solve(1);
      } else if (this.pos.z < CHASM_NEAR + 3 && this.pos.y > PLATEAU - 0.2) {
        prompt = this.bend >= 22 ? 'THE CLIFFS TOUCH! WALK ACROSS' : this.curse.found ? 'SPACE BENDS…' : this.curseSays(dial);
        strain = this.k * 0.25;
      }
    } else if (this.lockIndex === 2) {
      prompt = this.fallsSay();
    } else if (this.lockIndex === 3) {
      const clumped = this.m > M_ZONE[1];
      if (clumped && !this.wasClumped) {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast('TOO STRONG! THE IRON CLUMPS INTO ONE BALL · TURN IT DOWN (Q)', 2.6);
        this.ctx.narrate(['Too strong! The iron pulls on itself so hard it squashes into one big ball, and the path breaks. Turn the magnet law down a little (Q).']);
      }
      this.wasClumped = clumped;
      // Solved once you stand on the far EAST bank (past the river, behind the ice wall): not the near plateau
      if (this.pos.x > CH_X1 + 0.6 && this.pos.y > PLATEAU - 0.3 && this.pos.z < CHASM_FAR + this.bend - 0.7) this.solve(3);
      else if (atLode) {
        prompt = `MAGNET LAW ${Math.round(this.m * 100)}% · ${
          this.m < M_ZONE[0] ? (this.m < 0.08 ? 'HOLD E TO MAKE IT STRONGER' : 'THE IRON STIRS… STRONGER (E)') : clumped ? 'TOO STRONG: THEY CLUMP! WEAKER (Q)' : 'THE IRON IS IN A LINE! WALK ACROSS'
        }`;
      } else if (this.ironPath() && this.pos.x < CH_X0 + 1.5) prompt = 'THE IRON STONES MAKE A PATH · WALK ACROSS';
      strain = this.m * 0.2;
    } else if (this.lockIndex === 4) {
      if (this.lens.done) this.solve(4);
      else if (atLens) prompt = this.lensSays();
      else prompt = 'GO TO THE GLASS RING';
    } else if (this.lockIndex === 5 && star) {
      prompt = star.prompt;
      warp = star.warp;
      strain = star.strain;
    } else if (this.lockIndex === 6) {
      const k = this.holdToFinish(dt, input, this.farPoint(SPRAY_L), 2.6, 3, 6);
      warp = k * 0.85;
      strain = k * 0.4;
      if (k > 0) prompt = `EVERY LAW AT ONCE… ${Math.round(k * 100)}%`;
      else if (this.pos.x > ISLE.x + POOL_R - 1 && this.pos.x < PARK.x + 3 && Math.abs(this.pos.z - (ISLE.z + BEND_MAX)) < 3) prompt = 'WALK ACROSS THE COMET’S GLOWING TAIL, INTO GAṄGĀ’S SPRAY';
    }

    const metric =
      (this.lockIndex === 2 ? '' : `GRAVITY ${dialBar((this.g - G_MIN) / (G_MAX - G_MIN))} ${this.g.toFixed(2)}× (EARTH = 1×)\n`) +
      (this.lockIndex === 1 ? `LAMPS LEFT ${this.curse.left.toLocaleString('en')} OF ${LAMPS.toLocaleString('en')} · FLAMES ${this.curse.flamesLeft}` : '') +
      (this.lockIndex === 2 ? `FALL ${Math.min(this.falls.round + 1, FALL_ROUNDS.length)} / ${FALL_ROUNDS.length}` : '') +
      (this.lockIndex === 3 ? `MAGNET LAW ${dialBar(this.m)} ${Math.round(this.m * 100)}%` : '') +
      (this.lockIndex === 4 ? `LAMP ${Math.min(this.lens.round + 1, LIGHT_ROUNDS.length)} / ${LIGHT_ROUNDS.length}` : '') +
      (this.lockIndex === 5 ? `TIME OUTSIDE ${dialBar(this.years / COMET_YEARS)} ${Math.floor(this.years)} OF 40 YEARS` : '');
    return { metricText: metric, centerPrompt: prompt, warpPulse: warp, strainLevel: strain, activePowers: active };
  }

  /** What Gaṅgā obeys: the dials, until she has landed gently (then she stays gentle). */
  private lawsForRiver(): FallLaws {
    return this.lockIndex >= 3 ? { g: 0.45, k: 0.6 } : { g: 1, k: 0 };
  }

  private updateGrid(t: number): void {
    const show = !this.pinned && this.k > 0;
    this.grid.visible = show;
    if (!show) return;
    const pos = this.grid.geometry.attributes.position.array as Float32Array;
    const zNear = CHASM_NEAR;
    const zFar = CHASM_FAR + this.bend;
    for (let i = 0; i < this.gridBase.length / 2; i++) {
      const u = this.gridBase[i * 2];
      const v = this.gridBase[i * 2 + 1];
      pos[i * 3] = -14 + u * 28;
      pos[i * 3 + 1] = PLATEAU - 0.3 - this.k * 7 * Math.sin(Math.PI * v) * (0.6 + 0.4 * Math.sin(Math.PI * u));
      pos[i * 3 + 2] = zNear + (zFar - zNear) * v;
    }
    this.grid.geometry.attributes.position.needsUpdate = true;
    (this.grid.material as THREE.LineBasicMaterial).opacity = 0.18 + this.k * 0.6 + Math.sin(t * 3) * 0.04;
  }

  private animateLand(dt: number, t: number): void {
    const k = smooth(clamp01(this.green));
    this.landMat.color.setRGB(0.545 + (0.25 - 0.545) * k, 0.42 + (0.62 - 0.42) * k, 0.243 + (0.25 - 0.243) * k);
    this.grass.forEach((g, i) => {
      const s = clamp01(k * 1.5 - (i % 10) * 0.05);
      g.scale.setScalar(Math.max(0.01, s * (1 + Math.sin(t * 2 + i) * 0.05)));
    });
    this.landTrees.forEach((tr) => {
      tr.children.forEach((c, i) => {
        if (i === 0) return;
        const m = (c as THREE.Mesh).material as THREE.MeshStandardMaterial;
        m.color.setRGB(0.49 + (0.22 - 0.49) * k, 0.35 + (0.6 - 0.35) * k, 0.2 + (0.25 - 0.2) * k);
        c.scale.setScalar(0.85 + 0.15 * k);
      });
    });
    this.stream.scale.set(1, Math.max(0.01, k), 1);
  }

  /** The dial I stand at (−1: none). */
  private dialNear(): number {
    if (this.lockIndex !== 1 || this.curse.found) return -1;
    for (let d = 0; d < DIALS; d++) if (Math.hypot(this.pos.x - dialX(d), this.pos.z - DIAL_Z - 1.1) < 0.95) return d;
    return -1;
  }

  /** II: the bell, the flames that run out, and the lamp that bends space. */
  private updateCurse(dt: number, t: number, near: number): void {
    const c = this.curse, on = this.lockIndex === 1, was = c.found;
    c.cloud.visible = on;
    c.group.visible = this.wheel.visible = this.lockIndex <= 1;
    if (!on) return;
    this.chasmSign.visible = false;
    c.update(dt, t, this.team, near);
    c.group.position.y = PLATEAU - this.k * 2.4; // (the dials sink once they have done their work)
    this.view = this.pos.y > PLATEAU - 0.3 && this.pos.z > CHASM_NEAR - 0.5 && this.k < 0.7 ? this.curseView : null;
    if (c.found && !was) {
      this.ctx.audio.playLockChime(1);
      this.ctx.audio.playBreakoutRiser(9);
      this.ctx.notifyCenterToast('✦ ONE IN 19,683 ✦', 2.4);
    }
    // Out of flames, or someone threw the wheel: the lamp is hidden anew
    if (!c.found && c.flamesLeft <= 0) {
      this.spentT += dt;
      if (this.spentT > 1.1 && keepsTime(this.team)) {
        this.spinWanted++;
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast('THE FLAMES ARE OUT · THE LAMP HIDES AGAIN', 2);
      }
    }
    if (this.spinWanted > c.spins && keepsTime(this.team)) {
      c.spins = this.spinWanted;
      c.spin();
      this.spentT = 0;
      c.ringBell('same');
      this.ctx.audio.playClang(false);
    }
    this.wheel.rotation.z += (c.spins * 7 - this.wheel.rotation.z) * Math.min(1, dt * 2);
  }
  private curseSays(dial: number): string {
    const c = this.curse;
    if (c.flamesLeft <= 0) return 'THE FLAMES ARE OUT…';
    const said = c.last === 'nearer' ? '🔔 NEARER' : c.last === 'further' ? '🔔 FURTHER' : c.last === 'same' && c.used ? '🔔 JUST AS FAR' : '';
    if (!c.used) return c.spins ? 'JUST AS FAR AS EVER · NOW TURN ONE DIAL ONLY' : 'STAND AT A DIAL · Q / E TURN IT · LISTEN TO THE BELL';
    return dial >= 0 || said ? said : '';
  }

  /** III: the locks that move, the river that falls. */
  private updateFalls(dt: number, t: number, input: InputState): void {
    const f = this.falls, on = this.lockIndex === 2;
    f.group.visible = on;
    this.coilGroup.visible = this.river.points.visible = this.landSign.visible = !on;
    if (!on) return;
    const here = this.near(this.farPoint(CONTROL_L), 2.4);
    this.view = here ? this.fallView : null;
    if (here && f.pourT < 0) {
      if (this.team.size <= 1 && f.locks.length > 1) {
        if (this.pressed(input, 'KeyZ')) f.pick = Math.max(0, f.pick - 1);
        if (this.pressed(input, 'KeyC')) f.pick = Math.min(f.locks.length - 1, f.pick + 1);
      }
      const by = this.pressed(input, 'KeyE') ? 1 : this.pressed(input, 'KeyQ') ? -1 : 0;
      if (by)
        for (let i = 0; i < f.locks.length; i++) {
          if (this.team.size > 1 ? !isMyPart(i, this.team) : i !== f.pick) continue;
          if (f.move(i, by as 1 | -1)) this.ctx.audio.playPulse(180 + f.locks[i] * 30, 0.1, 'triangle');
          else this.ctx.audio.playErrorThud();
        }
    }
    const news = f.update(dt, t, this.team);
    if (news?.land !== undefined) {
      if (news.bad) {
        this.ctx.audio.playImpact(1);
        this.ctx.audio.playErrorThud();
      } else this.ctx.audio.playPulse(392 + news.land * 98, 0.18, 'sine');
    }
    if (news?.over === 'again') f.pourT = -1;
    if (news?.over === 'next') this.nextFall(f.round + 1);
  }
  private nextFall(round: number): void {
    if (round <= this.falls.round) return;
    this.falls.goTo(round);
    this.ctx.audio.playLockChime(1);
    if (!this.falls.done) return;
    this.greenTarget = 1;
    this.ctx.audio.playBreakoutRiser(9);
    this.ctx.notifyCenterToast('✦ SHE COMES DOWN GENTLY ✦', 2.2);
    if (this.lockIndex === 2) this.solve(2);
  }
  private fallsSay(): string | undefined {
    const f = this.falls;
    if (f.done || !this.near(this.farPoint(CONTROL_L), 2.4)) return undefined;
    const i = f.bad;
    if (f.pourT < 0) return f.locks.length > 1 && this.team.size <= 1 ? 'Q ▼ ▲ E MOVE A LOCK · Z / C THE OTHER ONE' : 'Q ▼ ▲ E MOVE YOUR LOCK';
    if (i < 0) return 'GENTLY… GENTLY…';
    return `DROP ${i + 1}: ${f.heights[i].toFixed(1)} M · LANDS AT ${landing(f.heights[i]).toFixed(1)} M/S · ONLY ${f.spec.limits[i]} IS SAFE`;
  }

  /** V: aim, send, and watch it bend. */
  private updateLens(dt: number, t: number, input: InputState, here: boolean): void {
    const l = this.lens, on = this.lockIndex === 4;
    l.group.visible = on;
    if (!l.group.visible) return;
    if (on) {
      this.view = here ? this.lensView : null;
      // (Gaṅgā falls right in front of the light: she waits while you aim)
      this.coilGroup.visible = this.river.points.visible = !here;
      const i = here ? this.myRay() : -1;
      if (i >= 0 && !l.flying(i)) {
        if (this.team.size <= 1 && (this.pressed(input, 'KeyQ') || this.pressed(input, 'KeyE')) && !l.rays[1 - i].lit) l.pick = 1 - i;
        const by = Number(this.held(input, 'KeyC')) - Number(this.held(input, 'KeyZ'));
        if (by) {
          l.aim(i, by * dt * 5);
          this.tickClock -= dt;
          if (this.tickClock <= 0) {
            this.tickClock = 0.12;
            this.ctx.audio.playPulse(300 + Math.abs(l.rays[i].aim) * 16, 0.04, 'sine');
          }
        }
      }
    }
    const news = l.update(dt, t, this.team);
    if (news?.end === 'lamp') this.ctx.audio.playTwoTones(660, 990, 0.7, 0.12);
    else if (news?.end) {
      this.ctx.audio.playErrorThud();
      if (news.end === 'dark') this.ctx.audio.playPulse(70, 0.3, 'sine');
    }
    if (news?.next) this.nextLamp(l.round + 1);
  }
  private nextLamp(round: number): void {
    if (round <= this.lens.round) return;
    this.lens.goTo(round);
    this.ctx.audio.playLockChime(1);
  }
  private lensSays(): string {
    const l = this.lens, i = this.myRay();
    if (i < 0) return 'YOURS HAS ARRIVED · THE LAMP WAITS FOR THE OTHER LIGHT';
    const r = l.rays[i], way = i ? 'UNDER' : 'OVER';
    if (l.flying(i)) return '…';
    if (r.run < 0 || !r.path.length) return `THE LIGHT THAT GOES ${way} · Z CLOSER · C WIDER`;
    return r.end === 'dark' ? 'TOO CLOSE: IT NEVER COMES OUT' : r.end === 'past' ? 'IT WENT PAST · CLOSER BENDS MORE' : '';
  }

  private animateSnow(dt: number): void {
    const pos = this.snow.geometry.attributes.position.array as Float32Array;
    // Snow falls as fast as gravity says (slowly drifting when gravity is weak)
    const fall = 1.6 * this.g;
    for (let i = 0; i < this.snowVel.length; i++) {
      pos[i * 3 + 1] -= fall * this.snowVel[i] * dt;
      pos[i * 3] += Math.sin(this.elapsed + i) * 0.2 * dt;
      if (pos[i * 3 + 1] < -2) pos[i * 3 + 1] += 20;
    }
    this.snow.geometry.attributes.position.needsUpdate = true;
    this.snow.visible = !this.clearSky();
    this.snow.position.set(this.pos.x, this.pos.y, this.pos.z);
  }

  protected objective(): THREE.Vector3 | null {
    if (this.lockIndex === 0) {
      if (this.pos.y < 1) return new THREE.Vector3(-5.8, 1.6, 2.2);
      if (this.pos.y < 2.5) return new THREE.Vector3(-3, 3.0, 1.5);
      return new THREE.Vector3(-3, PLATEAU, -2);
    }
    if (this.lockIndex === 1 && !this.curse.found) return null;
    if (this.lockIndex === 1) return this.bend >= 22 ? this.farPoint(new THREE.Vector3(0, PLATEAU, CHASM_FAR - 2)) : new THREE.Vector3(0, PLATEAU, CHASM_NEAR + 1.2);
    if (this.lockIndex === 2) return this.farPoint(CONTROL_L);
    if (this.lockIndex === 3) return this.ironPath() ? this.farPoint(new THREE.Vector3(CH_X1 + 1.6, PLATEAU, CROSS_Z)) : this.farPoint(LODE_L).setZ(this.farPoint(LODE_L).z + 1.4);
    if (this.lockIndex === 4) return this.farPoint(LENS_L).setZ(this.farPoint(LENS_L).z + 1.5);
    if (this.lockIndex === 5) {
      if (this.cometPhase !== 'away') return null;
      // On the long way: the beacon stands where the comet is now
      if (this.onStone >= 0 || this.pathBest >= 2) return this.orbitAt(this.cometS(), new THREE.Vector3());
      if (this.near(RING_W, PLAT_R + 0.6)) return null;
      return new THREE.Vector3(28.1, PLATEAU, RING_W.z);
    }
    return this.farPoint(SPRAY_L);
  }

  protected hints(): string[] {
    return [
      'Hold Q until gravity is very low (0.3× or less). Walk to the low rock and press SPACE to leap up. Rock to rock, then up onto the cliff.',
      'Turn one dial, once. NEARER: leave it there. FURTHER: turn it back. JUST AS FAR: the third setting is the one. Then go on to the next dial. Two turns are always enough for each.',
      'Water that falls 4 metres lands at almost 9 metres a second. First fall: put the lock at 4. Second: at 8 and 4. Third: the seedlings want half the speed, and that is only a QUARTER of the height: 5 and 1.',
      'Stand right next to the lodestone (the red horseshoe magnet). Hold E until the magnet dial’s needle is in the green (about half): the iron stones rise into a line. Too far and they clump; then hold Q. Walk across on them.',
      'Aim well clear of the dark star, send the light, then come a little closer each time. The first lamp: about 13 degrees, over and then under. When the lamp hangs higher, the light over the top needs a wider aim (15) and the one below a narrower one (11 and a half).',
      'Walk east to the stone platform by the heavy star. QUICK: stand in the glowing ring and hold SPACE until 40 years have passed outside (you can let go and carry on later). LONG: walk the glowing stepping stones all the way round to the comet, hopping the little gaps with SPACE (low gravity, Q, makes the hops easy). Either way, its tail makes a bridge over Gaṅgā’s pool.',
      'Walk across the comet’s glowing tail onto the island where Gaṅgā lands, into her spray, and hold SPACE.',
    ];
  }

  protected resetLockState(): void {
    if (this.lockIndex === 0) this.g = 1;
    if (this.lockIndex === 1 && !this.curse.found) this.spinWanted++;
    if (this.lockIndex === 2) this.falls.goTo(this.falls.round);
    if (this.lockIndex === 3) this.m = 0;
    if (this.lockIndex === 4) this.lens.goTo(this.lens.round);
    if (this.lockIndex === 5 && this.cometPhase === 'away') {
      // (Playing together the years are shared, and only go forward)
      if (this.teamSize <= 1) {
        this.years = 0;
        this.waitSecs = 0;
      }
      this.pathBest = -1;
      this.ckStone = -1;
      this.setCheckpoint(new THREE.Vector3(26.4, PLATEAU, RING_W.z - 1.7), -Math.PI / 2);
    }
  }

  protected stageShared(): SharedField[] {
    return [
      { key: 'g', kind: 'any', get: () => Math.round(this.g * 100) / 100, set: (v) => (this.g = Number(v)) },
      // II: where the lamp hides (the host's word), how often it was hidden, and every dial
      {
        key: 'curseHide',
        kind: 'host',
        get: () => [this.curse.spins, ...this.curse.right],
        set: (v) => {
          const [spins, ...right] = (v as number[]).map(Number);
          this.curse.spins = spins;
          this.spinWanted = Math.max(this.spinWanted, spins);
          this.curse.right = right;
        },
      },
      { key: 'curseSpin', kind: 'max', get: () => this.spinWanted, set: (v) => (this.spinWanted = Math.max(this.spinWanted, Number(v))) },
      { key: 'curseUsed', kind: 'any', get: () => this.curse.used, set: (v) => (this.curse.used = Number(v)) },
      ...Array.from({ length: DIALS }, (_, d): SharedField => ({
        key: `dial${d}`,
        kind: 'any',
        get: () => this.curse.at[d] * 8 + this.curse.possible[d],
        set: (v) => {
          const to = Math.floor(Number(v) / 8), possible = Number(v) % 8, from = this.curse.at[d];
          this.curse.at[d] = to;
          this.curse.possible[d] = possible;
          if (to === from || possible === 7) return;
          const said: Heard = to === this.curse.right[d] ? 'nearer' : from === this.curse.right[d] ? 'further' : 'same';
          this.curse.ringBell(said);
          this.bellSays(said);
        },
      })),
      { key: 'curseFound', kind: 'max', get: () => (this.curse.found ? 1 : 0), set: (v) => (this.curse.found = this.curse.found || Number(v) > 0) },
      // III: the round, every lock, and how often she has been let go
      { key: 'fallRound', kind: 'max', get: () => this.falls.round, set: (v) => this.nextFall(Number(v)) },
      ...[0, 1].map((i): SharedField => ({
        key: `lock${i}`,
        kind: 'any',
        get: () => this.falls.round * 100 + (this.falls.locks[i] ?? 0) * 2,
        set: (v) => {
          if (Math.floor(Number(v) / 100) === this.falls.round && i < this.falls.locks.length) this.falls.locks[i] = (Number(v) % 100) / 2;
        },
      })),
      {
        key: 'fallPours',
        kind: 'max',
        get: () => this.pours,
        set: (v) => {
          if (Number(v) <= this.pours) return;
          this.pours = Number(v);
          this.falls.pour();
        },
      },
      { key: 'pinned', kind: 'max', get: () => (this.pinned ? 1 : 0), set: (v) => (this.pinned = this.pinned || Number(v) > 0) },
      { key: 'green', kind: 'max', get: () => this.greenTarget, set: (v) => (this.greenTarget = Math.max(this.greenTarget, Number(v))) },
      { key: 'magnet', kind: 'any', get: () => Math.round(this.m * 200) / 200, set: (v) => (this.m = Number(v)) },
      { key: 'lensRound', kind: 'max', get: () => this.lens.round, set: (v) => this.nextLamp(Number(v)) },
      ...[0, 1].map((i): SharedField => ({
        key: `ray${i}`,
        kind: 'any',
        get: () => [this.lens.round, Math.round(this.lens.rays[i].aim * 100) / 100, this.lens.shots[i]],
        set: (v) => {
          const [round, aim, shots] = (v as number[]).map(Number);
          if (round !== this.lens.round) return;
          this.lens.rays[i].aim = aim;
          if (shots <= this.lens.shots[i]) return;
          this.lens.shots[i] = shots;
          this.lens.shine(i);
        },
      })),
      // VI: the years gone by outside (where the comet is), and which way the team caught it (first wins)
      { key: 'starYears', kind: 'max', get: () => Math.round(this.years * 10) / 10, set: (v) => (this.years = Math.min(COMET_YEARS, Math.max(this.years, Number(v)))) },
      { key: 'cometWay', kind: 'max', get: () => this.cometWay, set: (v) => this.setWay(Number(v)) },
    ];
  }

  teamPart(): string | null {
    if (this.lockIndex === 0) return 'Turn gravity down (Q) and leap up the rocks. The dial is shared: tell your friends!';
    if (this.lockIndex === 1) return 'Your dials wear your colour. There is one bell for all of you: turn one at a time, or nobody can tell whose turn it answered.';
    if (this.lockIndex === 2) return [0, 1].some((i) => i < this.falls.locks.length && isMyPart(i, this.team)) ? 'Your lock wears your colour: Q / E move it. Someone else moves the other, or lets her fall.' : 'You let Gaṅgā fall (SPACE), when the locks are where they should be.';
    if (this.lockIndex === 3) return this.team.rank === 0 ? 'At the lodestone, turn the MAGNET law (Q / E) until the iron lines up.' : 'Cross on the iron stones, and call out if they start to clump!';
    if (this.lockIndex === 4) return isMyPart(0, this.team) ? 'Yours is the light that goes OVER. The lamp wants both.' : isMyPart(1, this.team) ? 'Yours is the light that goes UNDER. The lamp wants both.' : 'Watch where each light goes, and call it out.';
    if (this.lockIndex === 5) return 'Choose together: wait in the ring by the heavy star (hold SPACE), or walk the long glowing path to the comet. Whichever way finishes first is the team’s way.';
    return null;
  }

  /** VI from 10D: your clock and outside's, and the comet's orbit from above. */
  private drawSlowStarView(c: CanvasRenderingContext2D, w: number, h: number): HigherView {
    // Two clocks: yours (near the heavy star) and outside's, and the comet's orbit from above
    const clock = (cx: number, label: string, turns: number, text: string, color: string) => {
      c.strokeStyle = 'rgba(148,163,184,0.6)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(cx, 46, 24, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = color;
      c.lineWidth = 2.5;
      const a = turns * Math.PI * 2 - Math.PI / 2;
      c.beginPath();
      c.moveTo(cx, 46);
      c.lineTo(cx + Math.cos(a) * 20, 46 + Math.sin(a) * 20);
      c.stroke();
      c.fillStyle = '#cbd5e1';
      c.fillText(label, cx - label.length * 3, 84);
      c.fillStyle = color;
      c.fillText(text, cx - text.length * 3, 96);
    };
    clock(w * 0.27, 'YOUR CLOCK', this.waitSecs / 60, `${Math.round(this.waitSecs)} S`, '#93c5fd');
    clock(w * 0.73, 'OUTSIDE', this.years * (370 / COMET_YEARS), `${Math.floor(this.years)} YEARS`, '#fde68a');
    const top = 108;
    const bottom = h - 10;
    const xs = this.orbitPts.map((p) => p.x);
    const zs = this.orbitPts.map((p) => p.z);
    const x0 = Math.min(...xs, RING_W.x) - 2;
    const x1 = Math.max(...xs) + 2;
    const z0 = Math.min(...zs) - 2;
    const z1 = Math.max(...zs) + 2;
    const k = Math.min((w - 16) / (x1 - x0), (bottom - top) / (z1 - z0));
    const ox = (w - (x1 - x0) * k) / 2;
    const px = (x: number) => ox + (x - x0) * k;
    const pz = (z: number) => top + (z - z0) * k;
    c.strokeStyle = 'rgba(125,211,252,0.45)';
    c.lineWidth = 1;
    c.setLineDash([3, 4]);
    c.beginPath();
    this.orbitPts.forEach((p, i) => (i === 0 ? c.moveTo(px(p.x), pz(p.z)) : c.lineTo(px(p.x), pz(p.z))));
    c.stroke();
    c.setLineDash([]);
    // The stones (the long way), gold where you have walked
    c.lineWidth = 3;
    c.strokeStyle = '#a5d8ff';
    c.beginPath();
    this.stones.forEach((st, i) => (i === 0 ? c.moveTo(px(st.x), pz(st.z)) : c.lineTo(px(st.x), pz(st.z))));
    c.stroke();
    if (this.pathBest > 0) {
      c.strokeStyle = '#fde68a';
      c.beginPath();
      for (let i = 0; i <= this.pathBest; i++) (i === 0 ? c.moveTo : c.lineTo).call(c, px(this.stones[i].x), pz(this.stones[i].z));
      c.stroke();
    }
    c.fillStyle = '#e0f2fe';
    c.shadowColor = '#60a5fa';
    c.shadowBlur = 10;
    c.beginPath();
    c.arc(px(HEAVY_W.x), pz(HEAVY_W.z), 4, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#a5f3fc';
    c.shadowColor = '#67e8f9';
    c.beginPath();
    c.arc(px(this.comet.position.x), pz(this.comet.position.z), 4, 0, Math.PI * 2);
    c.fill();
    c.shadowBlur = 0;
    c.fillStyle = '#f5c451';
    c.beginPath();
    c.arc(px(this.pos.x), pz(this.pos.z), 3, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#cbd5e1';
    c.fillText('STAR', px(HEAVY_W.x) - 12, pz(HEAVY_W.z) - 8);
    c.fillText('COMET', px(this.comet.position.x) - 15, pz(this.comet.position.z) - 8);
    return { title: 'THE VIEW FROM 10D', tag: 'TIME IS BENT TOO', caption: 'Near something very heavy, time runs slower. GPS satellite clocks are corrected for this every single day.' };
  }

  clearSky(): boolean {
    return this.lockIndex !== 2 && !!this.view;
  }

  needsView(): boolean {
    return (this.lockIndex === 1 && !this.curse.found) || this.lockIndex === 2 || this.lockIndex === 4;
  }

  /** II from 10D: what each dial can still be. */
  private drawCurseView(c: CanvasRenderingContext2D, w: number, h: number): HigherView {
    const col = (w - 20) / DIALS, row = (h - 46) / 3;
    c.font = '15px "JetBrains Mono", monospace';
    for (let d = 0; d < DIALS; d++)
      for (let s = 0; s < 3; s++) {
        const x = 10 + col * (d + 0.5), y = 10 + row * (s + 0.5), can = this.curse.possible[d] & (1 << s), now = this.curse.at[d] === s;
        if (now) {
          c.strokeStyle = '#67e8f9';
          c.lineWidth = 1.5;
          c.strokeRect(x - col / 2 + 1.5, y - row / 2 + 2, col - 3, row - 4);
        }
        c.fillStyle = !can ? 'rgba(100,116,139,.35)' : this.curse.possible[d] === 1 << s ? '#7cf5c8' : '#fde68a';
        c.fillText(can ? SIGNS[s] : '×', x - 5, y + 5);
      }
    c.font = '11px "JetBrains Mono", monospace';
    c.fillStyle = '#e2e8f0';
    c.fillText(`${this.curse.left.toLocaleString('en')} LAMPS LEFT`, 12, h - 14);
    return { title: 'NINE DIRECTIONS', tag: 'ONE AT A TIME', caption: 'Every dial you settle puts out two lamps in three.' };
  }

  drawHigherView(c: CanvasRenderingContext2D, w: number, h: number, t: number): HigherView {
    if (this.lockIndex === 1) return this.drawCurseView(c, w, h);
    if (this.lockIndex === 2) {
      c.font = '11px "JetBrains Mono", monospace';
      this.falls.draw(c, w, h);
      return { title: 'EVERY DROP', tag: '√(2 × 9.8 × HEIGHT)', caption: 'How high each drop is, and how fast it may land (metres a second).' };
    }
    if (this.lockIndex === 4) {
      this.lens.draw(c, w, h);
      return { title: 'THE LIGHT SO FAR', tag: 'NEARER BENDS MORE', caption: 'One star behind one heavy thing: seen twice. In 1919 an eclipse showed Einstein was right.' };
    }
    c.font = '10px "JetBrains Mono", monospace';
    const dial = (cx: number, cy: number, label: string, v: number, zone: [number, number] | null, text: string) => {
      const R = 34;
      c.lineWidth = 7;
      c.strokeStyle = 'rgba(148,163,184,0.35)';
      c.beginPath();
      c.arc(cx, cy, R, Math.PI, Math.PI * 2);
      c.stroke();
      if (zone) {
        c.strokeStyle = '#4ade80';
        c.beginPath();
        c.arc(cx, cy, R, Math.PI + zone[0] * Math.PI, Math.PI + zone[1] * Math.PI);
        c.stroke();
      }
      c.lineWidth = 2.5;
      c.strokeStyle = '#ffffff';
      const a = Math.PI + v * Math.PI;
      c.beginPath();
      c.moveTo(cx, cy);
      c.lineTo(cx + Math.cos(a) * (R + 4), cy + Math.sin(a) * (R + 4));
      c.stroke();
      c.fillStyle = '#cbd5e1';
      c.fillText(label, cx - label.length * 3, cy + 14);
      c.fillStyle = '#f8fafc';
      c.fillText(text, cx - text.length * 3, cy + 26);
    };
    if (this.lockIndex === 5) return this.drawSlowStarView(c, w, h);
    const gn = (this.g - G_MIN) / (G_MAX - G_MIN);
    const gz = this.lockIndex === 0 ? ([0, (G_ZONE_I[1] - G_MIN) / (G_MAX - G_MIN)] as [number, number]) : null;
    dial(w * 0.27, 52, 'GRAVITY', gn, gz, `${this.g.toFixed(2)}×`);
    if (this.lockIndex === 3) {
      dial(w * 0.73, 52, 'MAGNET', this.m, M_ZONE, `${Math.round(this.m * 100)}%`);
      // The river from above, and where the iron is
      const top = 104;
      const bottom = h - 10;
      c.fillStyle = 'rgba(56,189,248,0.25)';
      c.fillRect(w / 2 - 30, top, 60, bottom - top);
      c.fillStyle = 'rgba(148,163,184,0.35)';
      c.fillRect(8, top, w / 2 - 40, bottom - top);
      c.fillRect(w / 2 + 32, top, w / 2 - 40, bottom - top);
      const lift = smooth(clamp01(this.m / M_ZONE[0]));
      const clump = smooth(clamp01((this.m - M_ZONE[1]) / 0.18));
      const midY = (top + bottom) / 2;
      for (let i = 0; i < IRON_N; i++) {
        const restX = w / 2 - 22 + ((i * 37) % 44);
        const restY = top + 8 + ((i * 53) % (bottom - top - 16));
        const lineX = w / 2 - 26 + (i * 52) / (IRON_N - 1);
        let x = restX + (lineX - restX) * lift;
        let y = restY + (midY - restY) * lift;
        x += (w / 2 - x) * clump;
        y += (midY - 2 + (i % 2) * 4 - y) * clump;
        c.fillStyle = lift > 0.95 && clump < 0.05 ? '#e5e7eb' : '#6b7280';
        c.beginPath();
        c.arc(x, y, 4.5, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = this.m > M_ZONE[1] ? '#f87171' : this.m >= M_ZONE[0] ? '#4ade80' : '#94a3b8';
      c.fillText(this.m > M_ZONE[1] ? 'CLUMPED!' : this.m >= M_ZONE[0] ? 'A PATH!' : 'ON THE BED', w / 2 - 26, bottom - 2);
      return { title: 'THE VIEW FROM 10D', tag: 'LAWS ARE DIALS', caption: 'Magnets pull iron. How hard? That is a law of nature, and here it is a dial.' };
    }
    // A drop's path under these laws (sky at the top, land at the bottom)
    const laws = this.lawsForRiver();
    const top = 96;
    const bottom = h - 8;
    c.strokeStyle = 'rgba(56,189,248,0.25)';
    c.lineWidth = 1;
    c.strokeRect(w / 2 - 34, top + (bottom - top) * 0.35, 68, (bottom - top) * 0.3);
    c.fillStyle = 'rgba(148,163,184,0.5)';
    c.fillText('COILS', w / 2 + 38, top + (bottom - top) * 0.52);
    c.strokeStyle = '#7dd3fc';
    c.lineWidth = 2;
    c.beginPath();
    for (let i = 0; i <= 60; i++) {
      const u = i / 60;
      let x = w / 2;
      let y = top + (bottom - top) * u;
      const v = (u - 0.35) / 0.3;
      if (v > 0 && v < 1) x += Math.sin(v * (0.5 + laws.k * 4) * Math.PI * 2) * 28 * Math.min(1, laws.k * 1.6) * Math.sin(Math.PI * v);
      if (laws.g < 0.3) {
        x += ((0.3 - laws.g) / 0.15) * u * 40;
        y -= ((0.3 - laws.g) / 0.15) * u * 18;
      }
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    const dropU = (t * (0.1 + 0.25 * laws.g)) % 1;
    c.fillStyle = '#e0f2fe';
    c.beginPath();
    c.arc(w / 2, top + (bottom - top) * dropU, 3, 0, Math.PI * 2);
    c.fill();
    if (laws.g > 0.6) {
      c.fillStyle = '#f87171';
      c.fillText('SPLASH!', w / 2 - 20, bottom - 4);
    }

    return this.lockIndex === 0
      ? { title: 'THE VIEW FROM 10D', tag: 'LAWS ARE DIALS', caption: 'From 10D, gravity is just one dial among many. Turn it down, and every jump becomes a leap.' }
      : { title: 'THE VIEW FROM 10D', tag: 'LAWS ARE DIALS', caption: 'What decides the dials? Something tiny, curled up inside every point. Next: 10D.' };
  }
}

function dialBar(v: number): string {
  const n = 10;
  const i = Math.round(clamp01(v) * (n - 1));
  let s = '';
  for (let k = 0; k < n; k++) s += k === i ? '●' : '━';
  return s;
}

/** A soft round glow (bright centre, coloured middle, clear edge). */
function radialTexture(inner: string, mid: string, outer: string): THREE.Texture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, mid);
  g.addColorStop(1, outer);
  c.fillStyle = g;
  c.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(cv);
}

/** The slow star's clock: years outside (big), your seconds, and Tārā at home growing older. */
function drawStarClock(cv: HTMLCanvasElement, years: number, secs: number, t: number): void {
  const c = cv.getContext('2d')!;
  const W = cv.width;
  const H = cv.height;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, W, H);
  c.fillStyle = 'rgba(6,10,24,0.88)';
  c.beginPath();
  c.roundRect(8, 8, W - 16, H - 16, 36);
  c.fill();
  c.strokeStyle = '#93c5fd';
  c.lineWidth = 5;
  c.stroke();
  // Tārā, at home: her years pass too
  const m = taraOnDay(TARA_NOW + Math.min(COMET_YEARS, years));
  c.save();
  c.translate(34, 38);
  c.scale(300 / 168, 190 / 105);
  drawTaraScene(c, 168, 105, m, { t });
  c.restore();
  c.strokeStyle = '#f5c451';
  c.lineWidth = 4;
  c.strokeRect(34, 38, 300, 190);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#fde68a';
  c.font = 'bold 32px "Space Grotesk", sans-serif';
  c.fillText('TĀRĀ, AT HOME', 184, 272);
  c.textAlign = 'left';
  c.fillStyle = '#cbd5e1';
  c.font = 'bold 36px "Space Grotesk", sans-serif';
  c.fillText('OUTSIDE', 372, 70);
  c.fillStyle = '#ffffff';
  c.font = 'bold 104px "Space Grotesk", sans-serif';
  c.fillText(`${Math.floor(years)} YEARS`, 366, 152, W - 400);
  c.fillStyle = '#93c5fd';
  c.font = 'bold 50px "Space Grotesk", sans-serif';
  c.fillText(`YOU: ${secs} SECOND${secs === 1 ? '' : 'S'}`, 372, 236, W - 400);
  c.fillStyle = '#94a3b8';
  c.font = '28px "Space Grotesk", sans-serif';
  c.fillText('near the heavy star, your time runs slow', 372, 300, W - 400);
}
