import * as THREE from 'three';
import { steer } from '../core/Steer';
import {
  ChamberContext,
  ChamberController,
  ChamberUpdateResult,
  InputState,
  PowerId,
  STAGE_CATALOG,
  StereoView,
  SharedField,
} from '../core/types';
import { castingDirection } from '../entities/TravellerPose';
import { HumanCharacter, loadHumanAssets } from '../entities/HumanCharacter';
import { loadPBRSet, loadStudioEnvironment } from '../render/Environment';
import { WBlinkFx } from '../entities/WBlink';
import { isMyPart, myPartsLabel, partColour, partColourHex, partName, SOLO, TeamInfo } from '../core/TeamParts';
import { TempleHost } from './temple/TempleTrial';
import { FLATLAND, castOnPage, tiltLight } from '../core/Projection';
import { ProjectionBeam } from '../entities/ProjectionBeam';
import { PaperPal } from '../entities/FriendlyCreatures';
import { GlassShadow } from './temple/GlassShadow';
import { SquareCube } from './temple/SquareCube';
import { PlatonicSolids } from './temple/PlatonicSolids';

/** Human interpupillary distance (6.4 cm) scaled to this chamber's ~2 m tall human. */
const EYE_SEPARATION = 0.077;
import {
  generateTesseract4D,
  project4DTo3D,
  rotate4D,
  rotateChiralBasisXW,
  Vec3,
} from '../core/mathND';
import { createHyperSliceMaterial } from '../shaders/hyperSliceShaders';
import { HanumanPresence } from '../entities/DivinePresences';
import {
  Human3DAvatar,
  HumanFirstPersonRig,
  HumanHandPose,
} from '../entities/DimensionalBeings';

export type PerspectiveMode3D = 'human_pov' | 'third_person' | 'higher_being';

// ---- The nine locks of the temple, in order ----
const L_FLAT = 0; // Human over Flatland (central hall)
const L_BLOCK = 1; // One Block, Three Holes (east wing)
const L_RING = 2; // Rāma's Ring: tiny & giant (west wing)
const L_PICTURE = 3; // The Hidden Picture (north court)
const L_SIZE = 4; // The Square–Cube Law (north-west court, through the north court's west gate)
const L_CRYSTAL = 5; // Left becomes right through W (central hall)
const L_BOXES = 6; // The Sealed Boxes: W-Blink (south court)
const L_SOLIDS = 7; // Only Five Perfect Solids (south-east court, through the south court's east gate)
const L_BREAKOUT = 8; // Hanumān's leap (the sealed cube in the hall)

type Rect = { x0: number; x1: number; z0: number; z1: number };
const rect = (x0: number, x1: number, z0: number, z1: number): Rect => ({ x0, x1, z0, z1 });
const inRect = (r: Rect, x: number, z: number) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;

/** The central hall (clamped inside its four great pillars). */
const HUB = rect(-7.3, 7.3, -7.3, 7.3);

interface Wing {
  title: string;
  door: Rect;
  area: Rect;
  /** The lock at which this wing's gate opens. */
  opensAt: number;
  /** Centre of the doorway in the hall's low wall. */
  gate: [number, number];
  /** Passage runs along x (east/west) or z (north/south). */
  along: 'x' | 'z';
}

const WINGS: Wing[] = [
  { title: 'ONE BLOCK, THREE HOLES', door: rect(7.0, 9.9, -1.2, 1.2), area: rect(9.6, 19.6, -5.4, 5.4), opensAt: L_BLOCK, gate: [9, 0], along: 'x' },
  { title: 'RĀMA’S RING', door: rect(-9.9, -7.0, -1.2, 1.2), area: rect(-22.2, -9.6, -5.4, 5.4), opensAt: L_RING, gate: [-9, 0], along: 'x' },
  { title: 'THE HIDDEN PICTURE', door: rect(-1.2, 1.2, -9.9, -7.0), area: rect(-8.4, 8.4, -22.2, -9.6), opensAt: L_PICTURE, gate: [0, -9], along: 'z' },
  { title: 'THE SEALED BOXES', door: rect(-1.2, 1.2, 7.0, 9.9), area: rect(-8.4, 8.4, 9.6, 22.2), opensAt: L_BOXES, gate: [0, 9], along: 'z' },
  // The corner courts, reached through the side walls of the north and south courts
  { title: 'THE SQUARE–CUBE LAW', door: rect(-9.9, -8.1, -17.7, -15.3), area: rect(-23.4, -9.6, -23.4, -6.6), opensAt: L_SIZE, gate: [-9, -16.5], along: 'x' },
  { title: 'FIVE PERFECT SOLIDS', door: rect(8.1, 9.9, 15.3, 17.7), area: rect(9.6, 23.4, 6.6, 23.4), opensAt: L_SOLIDS, gate: [9, 16.5], along: 'x' },
];
const LOCK_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];

// ---- Lock II: One Block, Three Holes ----
const BLOCK_R = 0.36;
const BLOCK_PEDESTAL = new THREE.Vector3(12.6, 0.95 + BLOCK_R, 0);
const HOLE_WALL_X = 20.25;
const HOLE_Y = 1.35;
const HOLE_Z = [-3.2, 0, 3.2];
const HOLE_NAMES = ['CIRCLE', 'SQUARE', 'TRIANGLE'];

// ---- Lock III: Rāma's Ring ----
const ROOM_OBSTACLE = rect(-22.9, -16.5, -5.9, -1.1);
const ROOM_INSIDE = rect(-22.2, -17.25, -5.2, -1.8);
const ROOM_DOOR = rect(-17.6, -15.9, -3.75, -3.25);
const RING_SPOT = new THREE.Vector3(-20.4, 0.24, -3.5);
const ALTAR = new THREE.Vector3(-19.5, 4.2, 3.4);
const ALTAR_OBSTACLE = rect(-20.6, -18.4, 2.3, 4.5);
const SIZE_SCALE = { tiny: 0.3, normal: 1, giant: 2.3 } as const;
type SizeMode = keyof typeof SIZE_SCALE;

// ---- Lock IV: The Hidden Picture ----
const PICTURE_EYE = new THREE.Vector3(-5, 2.02, -13.5);
const PICTURE_CENTRE = new THREE.Vector3(2.5, 3.6, -21.5);
const FOOTPRINTS = [
  { x: -5, z: -13.5, correct: true, facing: -0.75 },
  { x: 4.5, z: -12.4, correct: false, facing: 0.6 },
  { x: 0.5, z: -19.5, correct: false, facing: 2.4 },
];
const ALIGN_DEG = 7;

// ---- Lock VI: The Sealed Boxes ----
const BOXES = [new THREE.Vector3(-4.6, 0, 15.5), new THREE.Vector3(4.6, 0, 15.5), new THREE.Vector3(0, 0, 20.8)];
const BOX_SIZE = 2.4;
const BOX_OUTER = 1.35;
const BOX_INNER = 0.85;
const LAMP_STAND = new THREE.Vector3(0, 0, 11.8);
const STAND_OBSTACLE = rect(-0.55, 0.55, 11.25, 12.35);
const BLINK_RANGE = 12;

/** Canvas text label floating in the world (always faces the camera). */
function makeLabel(): { sprite: THREE.Sprite; draw: (title: string, status: string, open: boolean) => void } {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 160;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sprite.scale.set(4.4, 1.1, 1);
  const draw = (title: string, status: string, open: boolean) => {
    const c = canvas.getContext('2d')!;
    c.clearRect(0, 0, 640, 160);
    c.fillStyle = 'rgba(8,10,18,0.78)';
    c.beginPath();
    c.roundRect(16, 14, 608, 132, 28);
    c.fill();
    c.strokeStyle = open ? '#6ee7b7' : '#f5c451';
    c.lineWidth = 5;
    c.stroke();
    c.textAlign = 'center';
    c.fillStyle = '#ffffff';
    c.font = 'bold 44px "Space Grotesk", sans-serif';
    c.fillText(title, 320, 74);
    c.fillStyle = open ? '#6ee7b7' : '#fde68a';
    c.font = 'bold 28px "JetBrains Mono", monospace';
    c.fillText(status, 320, 120);
    tex.needsUpdate = true;
  };
  return { sprite, draw };
}

/**
 * The "cork plug": one block that is a circle from the top, a square from the front, and a
 * triangle from the side. A cylinder (radius r, height 2r) whose top is cut into a ridge.
 * Centred on the origin; the cylinder's axis is local Y, the ridge runs along local X.
 */
function buildCorkPlug(r: number, mat: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const N = 64;
  const height = (z: number) => 2 * r - 2 * Math.abs(z); // top surface height above the base
  // Side wall (smooth, radial normals)
  const side: number[] = [];
  const sideN: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * Math.PI * 2;
    const x = r * Math.cos(t);
    const z = r * Math.sin(t);
    side.push(x, -r, z, x, height(z) - r, z);
    sideN.push(Math.cos(t), 0, Math.sin(t), Math.cos(t), 0, Math.sin(t));
    if (i < N) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const sideGeo = new THREE.BufferGeometry();
  sideGeo.setAttribute('position', new THREE.Float32BufferAttribute(side, 3));
  sideGeo.setAttribute('normal', new THREE.Float32BufferAttribute(sideN, 3));
  sideGeo.setIndex(idx);
  const sideMesh = new THREE.Mesh(sideGeo, mat);
  sideMesh.material = (mat as THREE.MeshStandardMaterial).clone();
  ((sideMesh.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide);
  // Sloped top (two flat planes meeting at the ridge; the polar grid never crosses the ridge)
  const top: number[] = [];
  const M = 8;
  const vtx = (rho: number, t: number) => {
    const x = rho * Math.cos(t);
    const z = rho * Math.sin(t);
    return [x, height(z) - r, z];
  };
  for (let i = 0; i < N; i++) {
    const t0 = (i / N) * Math.PI * 2;
    const t1 = ((i + 1) / N) * Math.PI * 2;
    for (let j = 0; j < M; j++) {
      const r0 = (j / M) * r;
      const r1 = ((j + 1) / M) * r;
      const a = vtx(r0, t0);
      const b = vtx(r1, t0);
      const c = vtx(r1, t1);
      const d = vtx(r0, t1);
      top.push(...a, ...c, ...b);
      if (j > 0) top.push(...a, ...d, ...c);
    }
  }
  const topGeo = new THREE.BufferGeometry();
  topGeo.setAttribute('position', new THREE.Float32BufferAttribute(top, 3));
  topGeo.computeVertexNormals();
  const topMesh = new THREE.Mesh(topGeo, mat);
  // Base
  const base = new THREE.Mesh(new THREE.CircleGeometry(r, N), mat);
  base.rotation.x = Math.PI / 2;
  base.position.y = -r;
  for (const m of [sideMesh, topMesh, base]) {
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }
  return group;
}

/** Outline of one of the three hole shapes, centred on (cu, cv) in a wall's (z, y) plane. */
function holeOutline(kind: number, cu: number, cv: number, s: number): THREE.Path {
  const p = new THREE.Path();
  if (kind === 0) {
    p.absarc(cu, cv, s, 0, Math.PI * 2, false);
  } else if (kind === 1) {
    p.moveTo(cu - s, cv - s).lineTo(cu + s, cv - s).lineTo(cu + s, cv + s).lineTo(cu - s, cv + s).lineTo(cu - s, cv - s);
  } else {
    p.moveTo(cu - s, cv - s).lineTo(cu + s, cv - s).lineTo(cu, cv + s).lineTo(cu - s, cv - s);
  }
  return p;
}

function holeShape(kind: number, s: number): THREE.Shape {
  const pts = holeOutline(kind, 0, 0, s).getPoints(48);
  if (pts.length > 1 && pts[0].distanceTo(pts[pts.length - 1]) < 1e-6) pts.pop();
  return new THREE.Shape(pts);
}

/** A lotus drawn as short line pieces (in a plane: a to the right, b up). */
function lotusSegments(): [THREE.Vector2, THREE.Vector2][] {
  const segs: [THREE.Vector2, THREE.Vector2][] = [];
  const quad = (p0: THREE.Vector2, c: THREE.Vector2, p1: THREE.Vector2, n: number) => {
    const curve = new THREE.QuadraticBezierCurve(p0, c, p1);
    const pts = curve.getPoints(n);
    for (let i = 0; i < n; i++) segs.push([pts[i], pts[i + 1]]);
  };
  const petal = (base: THREE.Vector2, tip: THREE.Vector2, width: number) => {
    const mid = base.clone().add(tip).multiplyScalar(0.5);
    const dir = tip.clone().sub(base).normalize();
    const perp = new THREE.Vector2(-dir.y, dir.x).multiplyScalar(width);
    quad(base, mid.clone().add(perp), tip, 5);
    quad(base, mid.clone().sub(perp), tip, 5);
  };
  const base = new THREE.Vector2(0, -1.2);
  petal(base, new THREE.Vector2(0, 1.7), 0.85);
  petal(base, new THREE.Vector2(-1.3, 1.05), 0.6);
  petal(base, new THREE.Vector2(1.3, 1.05), 0.6);
  petal(base, new THREE.Vector2(-2.15, -0.05), 0.48);
  petal(base, new THREE.Vector2(2.15, -0.05), 0.48);
  quad(new THREE.Vector2(-1.7, -1.05), new THREE.Vector2(0, -2.3), new THREE.Vector2(1.7, -1.05), 6);
  segs.push([new THREE.Vector2(-2.4, -2.15), new THREE.Vector2(-0.9, -2.15)]);
  segs.push([new THREE.Vector2(0.9, -2.15), new THREE.Vector2(2.4, -2.15)]);
  return segs;
}

export class Chamber3D_Monolith implements ChamberController {
  readonly meta = STAGE_CATALOG[3];
  /** Real PBR human + HDR light: use filmic tone mapping and sRGB output. */
  readonly realisticOutput = true;

  private ctx!: ChamberContext;
  private root = new THREE.Group();

  // ---- 3D Human POV Hands + Full Sculpted 3D Human Avatar + Watching 4D Higher-Dimensional Being ----
  private humanAvatar!: Human3DAvatar;
  private fpRig!: HumanFirstPersonRig;
  /** Hanumān, watching from the 4th dimension (a luminous symbolic form). */
  private higherWatcher!: HanumanPresence;
  private miniFlatworm!: PaperPal;
  private lightSlope = FLATLAND.initialSlope;
  private shadow = new GlassShadow();
  private beam = new ProjectionBeam();
  private landing = { x: 0, z: 0, onPage: false };
  private lightFrom = new THREE.Vector3();
  private lightTo = new THREE.Vector3();
  private ambientMotes!: THREE.Points;
  private keyLight!: THREE.DirectionalLight;

  private perspectiveMode: PerspectiveMode3D = 'third_person';

  // ---- Real rigged & animated 3D human (loaded asynchronously; the sculpted avatar stands in until then) ----
  private character: HumanCharacter | null = null;
  private facingYaw = Math.PI; // the model faces +Z at yaw 0; start facing the temple (−Z)
  private disposed = false;
  private previousEnvironment: THREE.Texture | null = null;
  private previousFog: THREE.Fog | THREE.FogExp2 | null = null;

  // ---- Two eyes: the human's own left & right views ----
  private leftEye = new THREE.PerspectiveCamera(60, 1.6, 0.05, 160);
  private rightEye = new THREE.PerspectiveCamera(60, 1.6, 0.05, 160);
  private playerPos = new THREE.Vector3(0, 0, 7.0);
  private prevPlayerPos = new THREE.Vector3(0, 0, 7.0);
  private velocity = new THREE.Vector2();
  /** Metres since the last footfall. */
  private stride = 0;
  private camYaw = 0; // 0 = looking along -Z (toward 2D temple, 4D well & Higher Being!)
  private camPitch = -0.16; // Gently angled so 2D Flatland below AND Higher Being above are BOTH framed!
  private thirdPersonPitch = 0.6;
  /** How far a drag has the fixed camera glancing aside; it springs back. */
  private peek = 0;
  private headBobPhase = 0;

  // ---- The temple: gates into each wing, a beacon over the next thing to do ----
  private gates: {
    barrier: THREE.Mesh;
    mat: THREE.ShaderMaterial;
    postMat: THREE.MeshStandardMaterial;
    centre: THREE.Vector3;
    open: number;
    label: ReturnType<typeof makeLabel>;
    status: string;
  }[] = [];
  private beacon = new THREE.Group();
  private beaconMat!: THREE.MeshBasicMaterial;
  private stoneMat!: THREE.MeshStandardMaterial;

  // Lock I: Miniature 2D Flatland visible directly beneath the glass floor!
  private flatRingMesh!: THREE.Mesh;
  private holdingFlatRing = false;

  // Lock II: One Block, Three Holes
  private blockMesh!: THREE.Group;
  private blockOrient = 0; // 0 = circle side towards the wall, 1 = square, 2 = triangle
  private holdingBlock = false;
  private blockAnim: { kind: 'pass' | 'bonk'; t: number; hole: number; start: THREE.Vector3; marked: boolean } | null = null;
  private holesDone = [false, false, false];
  private holeRims: THREE.MeshStandardMaterial[] = [];
  private holePanes: THREE.Mesh[] = [];
  private silhouettes: THREE.Mesh[] = [];

  // Lock III: Rāma's Ring (Hanumān's size)
  private sizeMode: SizeMode = 'normal';
  private sizeScale = 1;
  private ramaRing = new THREE.Group();
  private ramaState = 0; // 0 in the little room, 1 carried, 2 on the altar
  private ramaMine = false;

  // Lock IV: The Hidden Picture
  private fragments: { mesh: THREE.Mesh; a: THREE.Vector3; b: THREE.Vector3; k: number }[] = [];
  private fragmentMat!: THREE.MeshStandardMaterial;
  private pictureCollapse = 0;
  private pictureSolved = false;
  private alignHold = 0;
  private alignCloseness = 0;
  private forcedFirstPerson = false;
  private savedMode: PerspectiveMode3D = 'third_person';
  private decoyTime = 0;
  private decoyHinted = new Set<number>();

  // Lock V: Chiral 3D Tetromino Crystal (Left-Handed det=-1 -> flip in 4D XW -> Right-Handed det=+1!)
  private crystalGroup = new THREE.Group();
  private crystalCubes: THREE.Mesh[] = [];
  private crystalMat!: THREE.MeshStandardMaterial;
  private holdingCrystal = false;
  private crystalInWell = false;
  private xwAngle = 0; // 0 = Left-Handed, PI = Right-Handed!
  private wellRing!: THREE.Mesh;
  private wellBeam!: THREE.Mesh;
  private lock2Done = false;

  // Lock VI: The Sealed Boxes (W-Blink)
  private lamps: THREE.Group[] = [];
  private lampState = [0, 0, 0]; // 0 in its box, 1 carried, 2 on the stand
  private lampsMine = new Set<number>();
  /** Co-op: where friends are (with their colour, so a lamp a friend carries floats with them). */
  private coopFriends: { x: number; y: number; z: number; color?: string }[] = [];
  private blinkFx = new WBlinkFx();
  private blinkCooldown = 0;
  /** Where F would take you right now (read by the playtest bot). */
  private blinkTarget = new THREE.Vector3();
  private blinkValid = false;
  private blinkBox = -1;

  /** Co-op parts: each player's box/bells/mirror (in their colour). */
  private boxPartMats: THREE.LineBasicMaterial[] = [];
  private boxPartRings: THREE.Mesh[] = [];
  private team: TeamInfo = SOLO;
  private teamKey = '';

  // Lock V: the Square–Cube Law · Lock VIII: Only Five Perfect Solids (each in its own module)
  private sizeCourt!: SquareCube;
  private solidsCourt!: PlatonicSolids;

  // Lock IX: Hermetic 6-sided Obsidian Cube + Rotating 4D Tesseract Hyper-Corridor!
  private sealedWallsGroup = new THREE.Group();
  private obsidianCageMat!: THREE.MeshStandardMaterial;
  private tesseractData = generateTesseract4D(1.55);
  private tesseractWire!: THREE.LineSegments;
  private hyperCoreMat!: THREE.ShaderMaterial;
  private hyperCoreMesh!: THREE.Mesh;
  private tesseractPhase = 0.15;
  private wShiftProgress = 0;
  private breakoutTimer = 0;

  private lockIndex = 0;
  private hintIntensity = 0;

  // Canonical asymmetric chiral 3D crystal offsets (forms a chiral screw/tetromino!)
  private readonly chiralLocalOffsets: Vec3[] = [
    { x: 0, y: 0, z: 0 },
    { x: 0.42, y: 0, z: 0 },
    { x: 0, y: 0.42, z: 0 },
    { x: 0, y: 0.42, z: 0.42 },
  ];

  // Left-handed initial basis (det = -1)
  private readonly initialLeftBasis: [Vec3, Vec3, Vec3] = [
    { x: -1, y: 0, z: 0 },
    { x: 0, y: 1, z: 0 },
    { x: 0, y: 0, z: 1 },
  ];

  getPerspectiveMode(): PerspectiveMode3D {
    return this.perspectiveMode;
  }

  getPerspectiveLabel(): string {
    if (this.perspectiveMode === 'human_pov') return 'FIRST PERSON';
    if (this.perspectiveMode === 'third_person') return 'THIRD PERSON';
    return 'HANUMĀN’S VIEW (4D)';
  }

  cyclePerspective(): string {
    const order: PerspectiveMode3D[] = ['third_person', 'human_pov', 'higher_being'];
    const nextIdx = (order.indexOf(this.perspectiveMode) + 1) % order.length;
    this.perspectiveMode = order[nextIdx];
    this.forcedFirstPerson = false;
    this.ctx?.audio.playPulse(420 + nextIdx * 110, 0.16, 'sine');
    const toast =
      this.perspectiveMode === 'human_pov'
        ? 'PERSPECTIVE: FIRST PERSON, THROUGH YOUR OWN EYES'
        : this.perspectiveMode === 'third_person'
          ? 'PERSPECTIVE: THIRD PERSON'
          : 'PERSPECTIVE: LOOKING IN FROM 4D, AS HANUMĀN DOES';
    this.ctx?.notifyCenterToast(toast, 1.8);
    return this.getPerspectiveLabel();
  }

  enter(ctx: ChamberContext): void {
    this.ctx = ctx;
    this.root = new THREE.Group();
    this.lockIndex = 0;
    this.perspectiveMode = 'third_person';
    this.facingYaw = Math.PI;
    this.disposed = false;
    this.character = null;
    this.playerPos.set(0, 0, FLATLAND.starZ);
    this.prevPlayerPos.copy(this.playerPos);
    this.camYaw = 0;
    this.camPitch = -0.16;
    this.thirdPersonPitch = 0.82;
    this.lightSlope = FLATLAND.initialSlope;
    this.headBobPhase = 0;
    this.holdingFlatRing = false;
    this.blockOrient = 0;
    this.holdingBlock = false;
    this.blockAnim = null;
    this.holesDone = [false, false, false];
    this.sizeMode = 'normal';
    this.sizeScale = 1;
    this.ramaState = 0;
    this.ramaMine = false;
    this.pictureCollapse = 0;
    this.pictureSolved = false;
    this.alignHold = 0;
    this.forcedFirstPerson = false;
    this.decoyTime = 0;
    this.decoyHinted.clear();
    this.holdingCrystal = false;
    this.crystalInWell = false;
    this.xwAngle = 0;
    this.lock2Done = false;
    this.lampState = [0, 0, 0];
    this.lampsMine.clear();
    this.blinkCooldown = 0;
    this.tesseractPhase = 0.15;
    this.wShiftProgress = 0;
    this.breakoutTimer = 0;
    this.hintIntensity = 0;
    this.gates = [];
    this.fragments = [];
    this.lamps = [];
    this.boxPartMats = [];
    this.boxPartRings = [];
    this.teamKey = '';
    this.holeRims = [];
    this.holePanes = [];
    this.silhouettes = [];

    // ---- Realistic light: soft studio key with shadows, cool rim, sky/ground fill, HDR reflections ----
    this.root.add(new THREE.HemisphereLight(0xc8dcff, 0x2b2118, 0.3));
    // The key light follows the human so shadows work in every wing of the temple
    const keyLight = new THREE.DirectionalLight(0xfff0dc, 1.9);
    keyLight.position.set(6, 13, 9);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -13;
    keyLight.shadow.camera.right = 13;
    keyLight.shadow.camera.top = 13;
    keyLight.shadow.camera.bottom = -13;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 44;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.03;
    this.root.add(keyLight, keyLight.target);
    this.keyLight = keyLight;
    const rimLight = new THREE.DirectionalLight(0x8ecbff, 1.3);
    rimLight.position.set(-8, 7, -11);
    this.root.add(rimLight);
    const goldAccent = new THREE.PointLight(0xf5c451, 1.8, 22);
    goldAccent.position.set(0, -0.5, 2.5);
    this.root.add(goldAccent);

    this.previousFog = ctx.scene.fog;
    ctx.scene.fog = new THREE.Fog(0x05070c, 26, 72);
    loadStudioEnvironment(ctx.renderer).then((env) => {
      if (this.disposed) return;
      this.previousEnvironment = ctx.scene.environment;
      ctx.scene.environment = env;
      ctx.scene.environmentIntensity = 0.42;
    });

    // ---- Polished marble hall floor, with a glass window looking down into Flatland ----
    const marble = loadPBRSet('marble_01', 0.22);
    const marbleMat = new THREE.MeshStandardMaterial({ ...marble, roughness: 0.72, metalness: 0, envMapIntensity: 0.9 });
    const floorShape = new THREE.Shape()
      .moveTo(-9, -9)
      .lineTo(9, -9)
      .lineTo(9, 9)
      .lineTo(-9, 9)
      .lineTo(-9, -9);
    // Shape y maps to world −z once the floor is laid flat: this hole is z ∈ [−1, 6]
    floorShape.holes.push(
      new THREE.Path().moveTo(-5.5, -6).lineTo(-5.5, 1).lineTo(5.5, 1).lineTo(5.5, -6).lineTo(-5.5, -6)
    );
    const floor = new THREE.Mesh(new THREE.ShapeGeometry(floorShape), marbleMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.root.add(floor);

    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(2 * FLATLAND.halfWidth, 2 * FLATLAND.halfDepth),
      new THREE.MeshStandardMaterial({
        color: 0xa9c4cf,
        transparent: true,
        opacity: 0.16,
        roughness: 0.03,
        metalness: 0,
        envMapIntensity: 2.4,
        depthWrite: false,
      })
    );
    glass.rotation.x = -Math.PI / 2;
    glass.position.set(0, 0.004, 2.5);
    this.root.add(glass);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xb08d57, metalness: 1, roughness: 0.28 });
    for (const [w, d, x, z] of [
      [11.2, 0.1, 0, -1],
      [11.2, 0.1, 0, 6],
      [0.1, 7.1, -5.55, 2.5],
      [0.1, 7.1, 5.55, 2.5],
    ]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, d), frameMat);
      bar.position.set(x, 0.025, z);
      bar.receiveShadow = true;
      this.root.add(bar);
    }

    // ---- Brutalist concrete pillars & a soft shaft of light ----
    const concrete = loadPBRSet('concrete_wall_008', 0.7, 6);
    const pillarMat = new THREE.MeshStandardMaterial({ ...concrete, roughness: 0.95, metalness: 0 });
    const shaftMat = new THREE.MeshBasicMaterial({
      color: 0xffe2a8,
      transparent: true,
      opacity: 0.035,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    for (const [px, pz] of [
      [-7.8, -7.8],
      [7.8, -7.8],
      [-7.8, 7.8],
      [7.8, 7.8],
    ]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.4, 13, 1.4), pillarMat);
      p.position.set(px, 6.5, pz);
      p.castShadow = true;
      p.receiveShadow = true;
      this.root.add(p);
    }

    // Central volumetric emerald god-ray descending from the floating brass halo
    const godRay = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 5.2, 12, 32, 1, true), shaftMat);
    godRay.position.set(0, 6.0, -2.5);
    this.root.add(godRay);

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4a85a,
      metalness: 1,
      roughness: 0.22,
      emissive: 0x7a4a0c,
      emissiveIntensity: 0.35,
    });
    const brassRing = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.1, 14, 72), brassMat);
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.y = 7.8;
    this.root.add(brassRing);

    // ---- The wider temple: four wings around the hall, each behind a golden gate ----
    this.buildTemple(marbleMat, brassMat);

    // ---- Miniature 2D Flatland Sub-World at y = -1.6 beneath glass floor (Lock I) ----
    const miniPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2 * FLATLAND.halfWidth, 2 * FLATLAND.halfDepth),
      new THREE.MeshBasicMaterial({ color: 0x131d36, side: THREE.DoubleSide })
    );
    miniPlane.rotation.x = -Math.PI / 2;
    miniPlane.position.set(0, -1.6, 2.5);
    const miniFrame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(2 * FLATLAND.halfWidth, 0.08, 2 * FLATLAND.halfDepth)),
      new THREE.LineBasicMaterial({ color: 0xf5c451, transparent: true, opacity: 0.75 })
    );
    miniFrame.position.set(0, -1.56, 2.5);
    this.root.add(miniPlane, miniFrame);

    // Sealed 2D wall separating mini left & right sockets (impossible in 2D, trivial to lift over in 3D!)
    const miniWall = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.16, 6.2),
      new THREE.MeshBasicMaterial({ color: 0xf5c451 })
    );
    miniWall.position.set(0, -1.5, 2.5);
    this.root.add(miniWall);

    // The same one-eyed cutout as in 2D, living at the centre of your shadow.
    this.miniFlatworm = new PaperPal(0.56, 0, 2.5);
    this.root.add(this.miniFlatworm.group, this.beam.group);

    // 2D Power Ring sitting on left side (-3.2, -1.42, 2.5)
    this.flatRingMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.65, 0.14, 12, 32),
      new THREE.MeshBasicMaterial({ color: 0xffe082 })
    );
    this.flatRingMesh.rotation.x = Math.PI / 2;
    this.flatRingMesh.position.set(-FLATLAND.socketX, FLATLAND.ringY, FLATLAND.midZ);
    this.root.add(this.flatRingMesh);

    // 2D Target Socket on right side (+3.2, -1.48, 2.5)
    const miniSocket = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 0.9, 32),
      new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide })
    );
    miniSocket.rotation.x = -Math.PI / 2;
    miniSocket.position.set(FLATLAND.socketX, -1.48, FLATLAND.midZ);
    this.root.add(miniSocket);

    // Stand here to reach both sockets solely by tilting the light.
    const star = new THREE.Shape();
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8;
      const r = i % 2 ? 0.28 : 0.69;
      if (i === 0) star.moveTo(r, 0);
      else star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const mark = new THREE.Mesh(new THREE.ShapeGeometry(star), new THREE.MeshBasicMaterial({ color: 0xffc44d }));
    mark.rotation.x = -Math.PI / 2;
    mark.position.set(0, 0.03, FLATLAND.starZ);
    this.root.add(mark);

    // ---- The four new trials ----
    this.buildBlockTrial(marbleMat);
    this.buildRingTrial(marbleMat, brassMat);
    this.buildPictureTrial();
    this.buildBoxesTrial(brassMat);
    this.sizeCourt = new SquareCube();
    this.solidsCourt = new PlatonicSolids();
    this.root.add(this.sizeCourt.group, this.solidsCourt.group);

    // ---- Lock V: Chiral Crystal, 4D XW Rotation Well, Right-Handed Vault Receptacle ----
    this.crystalMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      emissive: 0x0284c7,
      emissiveIntensity: 0.65,
      roughness: 0.15,
      metalness: 0.45,
    });
    this.crystalGroup = new THREE.Group();
    this.crystalCubes = [];
    for (let i = 0; i < this.chiralLocalOffsets.length; i++) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), this.crystalMat);
      this.crystalCubes.push(c);
      this.crystalGroup.add(c);
    }
    this.crystalGroup.position.set(-5.2, 1.1, -2.5);
    this.updateCrystalChiralityGeometry();
    this.root.add(this.crystalGroup);

    // 4D XW-Rotation Well pedestal at (0, 0.12, -2.5)
    this.wellRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.1, 14, 48),
      new THREE.MeshBasicMaterial({ color: 0xa855f7 })
    );
    this.wellRing.rotation.x = Math.PI / 2;
    this.wellRing.position.set(0, 0.12, -2.5);
    this.wellBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.15, 1.45, 3.6, 24, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xa855f7,
        transparent: true,
        opacity: 0.06,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.wellBeam.position.set(0, 1.85, -2.5);
    this.root.add(this.wellRing, this.wellBeam);

    // Right-Handed Vault Receptacle ghost on East pedestal (+5.2, 1.1, -2.5)
    const targetReceptacle = new THREE.Group();
    const recMat = new THREE.MeshBasicMaterial({
      color: 0x10b981,
      wireframe: true,
    });
    for (const off of this.chiralLocalOffsets) {
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), recMat);
      c.position.set(off.x, off.y, off.z);
      targetReceptacle.add(c);
    }
    targetReceptacle.position.set(5.2, 1.1, -2.5);
    this.root.add(targetReceptacle);

    // ---- Lock VII: Hermetic 6-sided Obsidian Cube Prison ----
    this.sealedWallsGroup = new THREE.Group();
    this.obsidianCageMat = new THREE.MeshStandardMaterial({
      color: 0x090b12,
      roughness: 0.2,
      metalness: 0.82,
      transparent: true,
      opacity: 0.46,
      side: THREE.DoubleSide,
    });
    const cubeCage = new THREE.Mesh(new THREE.BoxGeometry(8.6, 6.4, 8.6), this.obsidianCageMat);
    cubeCage.position.set(0, 3.2, -2.5);
    const cageEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(8.6, 6.4, 8.6)),
      new THREE.LineBasicMaterial({ color: 0x10b981 })
    );
    cageEdges.position.set(0, 3.2, -2.5);
    this.sealedWallsGroup.add(cubeCage, cageEdges);
    this.sealedWallsGroup.visible = false;
    this.root.add(this.sealedWallsGroup);

    // Real-time 4D Rotating Tesseract Hyper-Prism for Breakout!
    const edgeVerts = new Float32Array(this.tesseractData.edges.length * 2 * 3);
    const wireGeo = new THREE.BufferGeometry();
    wireGeo.setAttribute('position', new THREE.BufferAttribute(edgeVerts, 3));
    this.tesseractWire = new THREE.LineSegments(
      wireGeo,
      new THREE.LineBasicMaterial({ color: 0x00f0ff })
    );
    this.tesseractWire.position.set(0, 2.05, -2.5);
    this.tesseractWire.visible = false;
    this.root.add(this.tesseractWire);

    this.hyperCoreMat = createHyperSliceMaterial(0);
    this.hyperCoreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(1.25, 0), this.hyperCoreMat);
    this.hyperCoreMesh.position.set(0, 2.05, -2.5);
    this.hyperCoreMesh.visible = false;
    this.root.add(this.hyperCoreMesh);

    // ---- Sculpted 3D Human Avatar & First-Person Human Hands Rig ----
    this.humanAvatar = new Human3DAvatar(1.05, 0x6ee7b7);
    this.humanAvatar.group.position.copy(this.playerPos);
    this.root.add(this.humanAvatar.group);
    this.shadow.follow(this.humanAvatar.group);
    this.root.add(this.shadow.group);

    this.fpRig = new HumanFirstPersonRig();
    this.root.add(this.fpRig.group);

    loadHumanAssets()
      .then((assets) => {
        if (this.disposed) return;
        this.character = new HumanCharacter(assets);
        this.character.setAccent(this.team.colours[this.team.rank] ?? '#f5c451');
        this.character.group.position.copy(this.playerPos);
        this.character.group.rotation.y = this.facingYaw;
        this.shadow.follow(this.character.group);
        this.root.add(this.character.group, this.shadow.group);
      })
      .catch((err) => console.error('Could not load the 3D human; keeping the sculpted avatar.', err));

    // ---- Colossal Higher-Dimensional Being Observing the 3D Human from +W! ----
    this.higherWatcher = new HanumanPresence(1.25);
    this.higherWatcher.group.position.set(0, 4.6, -7.4);
    this.root.add(this.higherWatcher.group);

    this.root.add(this.blinkFx.group);

    // Subtle floating emerald-cyan atmosphere motes over the whole temple
    const motePts: number[] = [];
    for (let i = 0; i < 420; i++) {
      motePts.push((Math.random() - 0.5) * 48, 0.4 + Math.random() * 11, (Math.random() - 0.5) * 48);
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.Float32BufferAttribute(motePts, 3));
    this.ambientMotes = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        color: 0x6ee7b7,
        size: 0.08,
        transparent: true,
        opacity: 0.38,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.root.add(this.ambientMotes);

    // Start behind the human's shoulder, looking toward the temple
    this.ctx.camera.rotation.order = 'XYZ';
    this.ctx.camera.position.set(this.playerPos.x + 0.6, 3.2, this.playerPos.z + 5.2);
    this.ctx.camera.lookAt(this.playerPos.x, 1.7, this.playerPos.z - 3);

    ctx.scene.add(this.root);
    ctx.audio.setDimensionAmbience(3);
  }

  // ======================= BUILDING THE TEMPLE =======================

  private buildTemple(marbleMat: THREE.MeshStandardMaterial, brassMat: THREE.MeshStandardMaterial): void {
    const concrete = loadPBRSet('concrete_wall_008', 1, 1);
    const wallMat = new THREE.MeshStandardMaterial({ ...concrete, roughness: 0.95, metalness: 0 });
    this.stoneMat = wallMat;
    const capMat = marbleMat;

    // Floors of the four wings
    const addFloor = (x0: number, x1: number, z0: number, z1: number) => {
      const shape = new THREE.Shape().moveTo(x0, -z1).lineTo(x1, -z1).lineTo(x1, -z0).lineTo(x0, -z0).lineTo(x0, -z1);
      const f = new THREE.Mesh(new THREE.ShapeGeometry(shape), marbleMat);
      f.rotation.x = -Math.PI / 2;
      f.receiveShadow = true;
      this.root.add(f);
    };
    addFloor(9, 24, -6, 6);
    addFloor(-24, -9, -6, 6);
    addFloor(-9, 9, -24, -9);
    addFloor(-9, 9, 9, 24);
    addFloor(-24, -9, -24, -6); // bell court
    addFloor(9, 24, 6, 24); // Surya's court

    // Low stone walls around everything (gaps where the gates are)
    const wall = (x0: number, z0: number, x1: number, z1: number) => {
      const lenX = Math.abs(x1 - x0);
      const lenZ = Math.abs(z1 - z0);
      const len = Math.max(lenX, lenZ);
      const geo = new THREE.BoxGeometry(lenX > lenZ ? len : 0.4, 1.1, lenX > lenZ ? 0.4 : len);
      const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * Math.max(1, len / 2.5));
      const w = new THREE.Mesh(geo, wallMat);
      w.position.set((x0 + x1) / 2, 0.55, (z0 + z1) / 2);
      w.castShadow = true;
      w.receiveShadow = true;
      const cap = new THREE.Mesh(new THREE.BoxGeometry(lenX > lenZ ? len + 0.1 : 0.55, 0.12, lenX > lenZ ? 0.55 : len + 0.1), capMat);
      cap.position.set((x0 + x1) / 2, 1.16, (z0 + z1) / 2);
      this.root.add(w, cap);
    };
    const G = 1.4; // half-width of a gateway
    // The hall's four sides
    wall(-9, -9, -G, -9);
    wall(G, -9, 9, -9);
    wall(-9, 9, -G, 9);
    wall(G, 9, 9, 9);
    wall(-9, -9, -9, -G);
    wall(-9, G, -9, 9);
    wall(9, -9, 9, -G);
    wall(9, G, 9, 9);
    // East and west wings
    for (const s of [1, -1]) {
      wall(9 * s, -6, 24 * s, -6);
      wall(9 * s, 6, 24 * s, 6);
      wall(24 * s, -6, 24 * s, 6);
    }
    // North and south courts (with gateways into the corner courts)
    wall(-9, 9, -9, 24);
    wall(9, 9, 9, 16.5 - G);
    wall(9, 16.5 + G, 9, 24);
    wall(-9, 24, 9, 24);
    wall(-9, -9, -9, -16.5 + G);
    wall(-9, -16.5 - G, -9, -24);
    wall(9, -9, 9, -24);
    wall(-9, -24, 9, -24);
    // The corner courts: the bells (north-west) and Surya's mirrors (south-east)
    wall(-24, -24, -9, -24);
    wall(-24, -24, -24, -6);
    wall(24, 6, 24, 24);
    wall(9, 24, 24, 24);

    // Pillars at the far corners of each wing, and a warm lamp light in each
    const pillarGeo = new THREE.BoxGeometry(1.1, 7.5, 1.1);
    const pillarPositions = [
      [23, -5],
      [23, 5],
      [-23, -5],
      [-23, 5],
      [-8, -23],
      [8, -23],
      [-8, 23],
      [8, 23],
      [-23, -23],
      [23, 23],
    ];
    for (const [x, z] of pillarPositions) {
      const p = new THREE.Mesh(pillarGeo, wallMat);
      p.position.set(x, 3.75, z);
      p.castShadow = true;
      p.receiveShadow = true;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 0.4, 20), brassMat);
      crown.position.set(x, 7.7, z);
      this.root.add(p, crown);
    }
    for (const [x, y, z] of [
      [16, 5, 0],
      [-16, 5, 0],
      [0, 5, -16],
      [0, 5, 16],
    ]) {
      const l = new THREE.PointLight(0xffd29a, 2.2, 20, 1.6);
      l.position.set(x, y, z);
      this.root.add(l);
    }

    // Gates: stone posts, a lintel, a shimmering golden veil, and a sign
    for (const wing of WINGS) {
      const [gx, gz] = wing.gate;
      const group = new THREE.Group();
      group.position.set(gx, 0, gz);
      if (wing.along === 'x') group.rotation.y = Math.PI / 2;
      // Posts fade when the camera comes close (so following the human through a gate never blinds you)
      const postMat = wallMat.clone();
      postMat.transparent = true;
      for (const s of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.8, 0.6), postMat);
        post.position.set(s * (G + 0.1), 1.9, 0);
        post.castShadow = true;
        group.add(post);
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(2 * G + 1.0, 0.45, 0.7), brassMat);
      lintel.position.set(0, 3.95, 0);
      group.add(lintel);
      const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uOpen: { value: 0 }, uFade: { value: 1 } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          uniform float uTime; uniform float uOpen; uniform float uFade;
          void main() {
            float bands = 0.55 + 0.45 * sin(vUv.y * 30.0 - uTime * 3.0 + sin(vUv.x * 9.0 + uTime) * 1.5);
            float edge = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x) * smoothstep(1.0, 0.85, vUv.y);
            float a = (0.16 + 0.34 * bands * bands) * edge * (1.0 - uOpen) * uFade;
            gl_FragColor = vec4(vec3(1.0, 0.78, 0.32) * (0.75 + bands * 0.6), a);
          }`,
      });
      const barrier = new THREE.Mesh(new THREE.PlaneGeometry(2 * G, 3.6), mat);
      barrier.position.set(0, 1.8, 0);
      group.add(barrier);
      const label = makeLabel();
      label.sprite.position.set(0, 5.0, 0);
      group.add(label.sprite);
      this.root.add(group);
      this.gates.push({ barrier, mat, postMat, centre: new THREE.Vector3(gx, 1.8, gz), open: 0, label, status: '' });
    }

    // The beacon: a soft column of light over the next thing to do
    this.beaconMat = new THREE.MeshBasicMaterial({
      color: 0xffd36b,
      transparent: true,
      opacity: 0.13,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 26, 20, 1, true), this.beaconMat);
    column.position.y = 13;
    const groundRing = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 40),
      new THREE.MeshBasicMaterial({
        color: 0xffd36b,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    groundRing.rotation.x = -Math.PI / 2;
    groundRing.position.y = 0.04;
    this.beacon.add(column, groundRing);
    this.beacon.visible = false;
    this.root.add(this.beacon);
  }

  private buildBlockTrial(marbleMat: THREE.MeshStandardMaterial): void {
    // The wall with three holes (shape drawn in the wall's (z, y) plane, then stood up facing west)
    const outer = new THREE.Shape().moveTo(-5.6, 0).lineTo(5.6, 0).lineTo(5.6, 3.4).lineTo(-5.6, 3.4).lineTo(-5.6, 0);
    const holeHalf = [0.47, 0.46, 0.47];
    for (let i = 0; i < 3; i++) {
      const cv = i === 2 ? HOLE_Y + 0.01 : HOLE_Y;
      outer.holes.push(holeOutline(i, HOLE_Z[i], cv, holeHalf[i]));
    }
    const wallGeo = new THREE.ExtrudeGeometry(outer, { depth: 0.5, bevelEnabled: false, curveSegments: 40 });
    const sandstone = loadPBRSet('concrete_wall_008', 0.35);
    const holeWall = new THREE.Mesh(wallGeo, new THREE.MeshStandardMaterial({ ...sandstone, color: 0xf1e2c4, roughness: 0.9 }));
    holeWall.rotation.y = -Math.PI / 2;
    holeWall.position.set(HOLE_WALL_X + 0.5, 0, 0);
    holeWall.castShadow = true;
    holeWall.receiveShadow = true;
    this.root.add(holeWall);

    // Glowing rims round each hole, and a pane that lights up when the block has passed
    for (let i = 0; i < 3; i++) {
      const rimMat = new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffa53a, emissiveIntensity: 1.2, metalness: 0.6, roughness: 0.3 });
      this.holeRims.push(rimMat);
      const pts = holeOutline(i, 0, 0, holeHalf[i] + 0.02).getPoints(48);
      if (pts[0].distanceTo(pts[pts.length - 1]) < 1e-6) pts.pop();
      const curve = new THREE.CatmullRomCurve3(
        pts.map((p) => new THREE.Vector3(p.x, p.y, 0)),
        true,
        'catmullrom',
        i === 0 ? 0.5 : 0
      );
      const rim = new THREE.Mesh(new THREE.TubeGeometry(curve, i === 0 ? 64 : 120, 0.035, 8, true), rimMat);
      const holder = new THREE.Group();
      holder.rotation.y = -Math.PI / 2;
      holder.position.set(HOLE_WALL_X - 0.02, i === 2 ? HOLE_Y + 0.01 : HOLE_Y, HOLE_Z[i]);
      holder.add(rim);
      const pane = new THREE.Mesh(
        new THREE.ShapeGeometry(holeShape(i, holeHalf[i])),
        new THREE.MeshBasicMaterial({ color: 0x6ee7b7, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
      );
      pane.position.z = -0.25;
      pane.visible = false;
      holder.add(pane);
      this.holePanes.push(pane);
      this.root.add(holder);

      // Name plate under each hole
      const plate = makeLabel();
      plate.draw(HOLE_NAMES[i], 'HOLE', false);
      plate.sprite.scale.set(1.8, 0.45, 1);
      plate.sprite.position.set(HOLE_WALL_X - 0.4, 0.45, HOLE_Z[i]);
      this.root.add(plate.sprite);
    }

    // The block's shadow on the wall shows which hole it would fit
    for (let i = 0; i < 3; i++) {
      const sil = new THREE.Mesh(
        new THREE.ShapeGeometry(holeShape(i, BLOCK_R)),
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false })
      );
      sil.rotation.y = -Math.PI / 2;
      sil.visible = false;
      this.root.add(sil);
      this.silhouettes.push(sil);
    }

    // The pedestal and the magic block
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.95, 28), marbleMat);
    pedestal.position.set(BLOCK_PEDESTAL.x, 0.475, BLOCK_PEDESTAL.z);
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    this.root.add(pedestal);
    const blockMat = new THREE.MeshStandardMaterial({ color: 0xf0c560, metalness: 0.55, roughness: 0.28, emissive: 0x6b4a10, emissiveIntensity: 0.25 });
    this.blockMesh = buildCorkPlug(BLOCK_R, blockMat);
    this.blockMesh.position.copy(BLOCK_PEDESTAL);
    this.blockMesh.quaternion.copy(this.blockTargetQuat(0));
    this.root.add(this.blockMesh);
  }

  private buildRingTrial(marbleMat: THREE.MeshStandardMaterial, brassMat: THREE.MeshStandardMaterial): void {
    // The little room: four walls and a roof; a mouse door in the east wall
    const wallMat = this.stoneMat;
    const H = 2.4;
    const T = 0.25;
    const { x0, x1, z0, z1 } = { x0: -22.6, x1: -16.8, z0: -5.6, z1: -1.4 };
    const box = (sx: number, sy: number, sz: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), wallMat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.root.add(m);
    };
    box(x1 - x0, H, T, (x0 + x1) / 2, H / 2, z0 + T / 2);
    box(x1 - x0, H, T, (x0 + x1) / 2, H / 2, z1 - T / 2);
    box(T, H, z1 - z0, x0 + T / 2, H / 2, (z0 + z1) / 2);
    box(x1 - x0 + 0.3, 0.22, z1 - z0 + 0.3, (x0 + x1) / 2, H + 0.11, (z0 + z1) / 2);
    const doorShape = new THREE.Shape()
      .moveTo(z0, 0)
      .lineTo(-3.85, 0)
      .lineTo(-3.85, 0.4)
      .absarc(-3.5, 0.4, 0.35, Math.PI, 0, true)
      .lineTo(-3.15, 0)
      .lineTo(z1, 0)
      .lineTo(z1, H)
      .lineTo(z0, H)
      .lineTo(z0, 0);
    const doorWall = new THREE.Mesh(new THREE.ExtrudeGeometry(doorShape, { depth: T, bevelEnabled: false, curveSegments: 16 }), wallMat);
    // After the turn the shape's u runs along world z and its depth along −x
    doorWall.rotation.y = -Math.PI / 2;
    doorWall.position.set(x1, 0, 0);
    doorWall.castShadow = true;
    this.root.add(doorWall);
    const doorGlow = new THREE.Mesh(
      new THREE.TorusGeometry(0.4, 0.03, 8, 32, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffa53a, emissiveIntensity: 1.4 })
    );
    doorGlow.rotation.y = Math.PI / 2;
    doorGlow.position.set(x1 + 0.02, 0.4, -3.5);
    this.root.add(doorGlow);
    const roomSign = makeLabel();
    roomSign.draw('RĀMA’S RING', 'IS INSIDE · TINY DOOR →', false);
    roomSign.sprite.position.set(-19.7, H + 1.0, -3.5);
    roomSign.sprite.scale.set(3.6, 0.9, 1);
    this.root.add(roomSign.sprite);

    // Inside: a warm wooden floor, a lamp, a velvet cushion with the ring on it
    const oak = loadPBRSet('oak_veneer_01', 1.2);
    const inside = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - 2 * T, z1 - z0 - 2 * T), new THREE.MeshStandardMaterial({ ...oak, roughness: 0.6 }));
    inside.rotation.x = -Math.PI / 2;
    inside.position.set((x0 + x1) / 2, 0.006, (z0 + z1) / 2);
    inside.receiveShadow = true;
    this.root.add(inside);
    const roomLight = new THREE.PointLight(0xffc27a, 3.2, 7, 1.5);
    roomLight.position.set(-19.7, 1.7, -3.5);
    this.root.add(roomLight);
    const cushion = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.38, 0.14, 28),
      new THREE.MeshStandardMaterial({ color: 0xb3123a, roughness: 0.85 })
    );
    cushion.position.set(RING_SPOT.x, 0.07, RING_SPOT.z);
    this.root.add(cushion);

    const gold = new THREE.MeshStandardMaterial({ color: 0xffd36b, metalness: 1, roughness: 0.18, emissive: 0x8a5a10, emissiveIntensity: 0.5 });
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 14, 40), gold);
    band.rotation.x = Math.PI / 2;
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.06, 0),
      new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x1d4ed8, emissiveIntensity: 1.6, roughness: 0.1 })
    );
    gem.position.set(0, 0.03, 0.15);
    this.ramaRing = new THREE.Group();
    this.ramaRing.add(band, gem);
    this.ramaRing.position.copy(RING_SPOT);
    this.root.add(this.ramaRing);

    // The high altar: Sītā's lotus shrine, too high for a human to reach
    const altar = new THREE.Mesh(new THREE.BoxGeometry(1.6, ALTAR.y, 1.6), marbleMat);
    altar.position.set(ALTAR.x, ALTAR.y / 2, ALTAR.z);
    altar.castShadow = true;
    altar.receiveShadow = true;
    this.root.add(altar);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.35, 0.3, 28), brassMat);
    bowl.position.set(ALTAR.x, ALTAR.y + 0.15, ALTAR.z);
    this.root.add(bowl);
    const petalMat = new THREE.MeshStandardMaterial({ color: 0xffb3c7, emissive: 0xff5c8a, emissiveIntensity: 0.35, roughness: 0.5 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 10), petalMat);
      petal.scale.set(0.45, 0.25, 1);
      petal.position.set(ALTAR.x + Math.cos(a) * 0.62, ALTAR.y + 0.22, ALTAR.z + Math.sin(a) * 0.62);
      petal.rotation.y = -a + Math.PI / 2;
      petal.rotation.x = -0.5;
      this.root.add(petal);
    }
    const altarSign = makeLabel();
    altarSign.draw('SĪTĀ’S LOTUS', 'PLACE THE RING HERE', false);
    altarSign.sprite.position.set(ALTAR.x, ALTAR.y + 1.4, ALTAR.z);
    altarSign.sprite.scale.set(3.4, 0.85, 1);
    this.root.add(altarSign.sprite);
  }

  private buildPictureTrial(): void {
    this.fragmentMat = new THREE.MeshStandardMaterial({
      color: 0xffd27a,
      emissive: 0xffa53a,
      emissiveIntensity: 1.0,
      metalness: 0.3,
      roughness: 0.4,
    });
    const f = PICTURE_CENTRE.clone().sub(PICTURE_EYE).normalize();
    const right = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, f).normalize();
    const toWorld = (p: THREE.Vector2) => PICTURE_CENTRE.clone().addScaledVector(right, p.x * 1.05).addScaledVector(up, p.y * 1.05);
    const geo = new THREE.CylinderGeometry(1, 1, 1, 8, 1);
    // Deterministic scatter so every player sees the same jumble
    let seed = 7;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    for (const [p, q] of lotusSegments()) {
      const r = rand();
      const k = r < 0.5 ? 0.5 + r * 0.8 : 1.12 + (r - 0.5) * 0.66; // never close to 1: always out of place
      const mesh = new THREE.Mesh(geo, this.fragmentMat);
      this.root.add(mesh);
      this.fragments.push({ mesh, a: toWorld(p), b: toWorld(q), k });
    }
    this.placeFragments();

    // Golden footprints: only one pair shows the picture
    const footShape = new THREE.Shape();
    footShape.absellipse(0, 0, 0.13, 0.27, 0, Math.PI * 2, false, 0);
    const footMat = new THREE.MeshStandardMaterial({ color: 0xffd36b, emissive: 0xffa53a, emissiveIntensity: 0.9, metalness: 0.8, roughness: 0.3 });
    for (const fp of FOOTPRINTS) {
      const pair = new THREE.Group();
      for (const s of [-1, 1]) {
        const foot = new THREE.Mesh(new THREE.ShapeGeometry(footShape), footMat);
        foot.rotation.x = -Math.PI / 2;
        foot.position.set(s * 0.17, 0.012, 0);
        pair.add(foot);
      }
      const glow = new THREE.Mesh(
        new THREE.RingGeometry(0.55, 0.62, 40),
        new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = 0.014;
      pair.add(glow);
      pair.position.set(fp.x, 0, fp.z);
      pair.rotation.y = fp.facing;
      this.root.add(pair);
    }
  }

  /** Each piece sits somewhere along the line from the one true eye point (k = 1: in the picture). */
  private placeFragments(): void {
    const e = this.easeInOut(this.pictureCollapse);
    const up = new THREE.Vector3(0, 1, 0);
    for (const fr of this.fragments) {
      const k = THREE.MathUtils.lerp(fr.k, 1, e);
      const a = PICTURE_EYE.clone().add(fr.a.clone().sub(PICTURE_EYE).multiplyScalar(k));
      const b = PICTURE_EYE.clone().add(fr.b.clone().sub(PICTURE_EYE).multiplyScalar(k));
      const d = b.clone().sub(a);
      const len = d.length();
      fr.mesh.position.copy(a).add(b).multiplyScalar(0.5);
      fr.mesh.quaternion.setFromUnitVectors(up, d.normalize());
      fr.mesh.scale.set(0.05 * k, len + 0.05 * k, 0.05 * k);
    }
  }

  private easeInOut(t: number): number {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  private buildBoxesTrial(brassMat: THREE.MeshStandardMaterial): void {
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xcfefff,
      transparent: true,
      opacity: 0.2,
      roughness: 0.05,
      metalness: 0.1,
      envMapIntensity: 2.2,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const sealMat = new THREE.MeshStandardMaterial({ color: 0xffd36b, emissive: 0xffa53a, emissiveIntensity: 0.8, metalness: 1, roughness: 0.25 });
    const clay = new THREE.MeshStandardMaterial({ color: 0xb4532a, roughness: 0.8 });
    for (let i = 0; i < BOXES.length; i++) {
      const c = BOXES[i];
      const glass = new THREE.Mesh(new THREE.BoxGeometry(BOX_SIZE, BOX_SIZE, BOX_SIZE), glassMat);
      glass.position.set(c.x, BOX_SIZE / 2, c.z);
      glass.renderOrder = 2;
      // Edges and a floor ring in the colour of the player whose box it is (co-op parts)
      const edgeMat = new THREE.LineBasicMaterial({ color: 0xffd36b });
      this.boxPartMats.push(edgeMat);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(BOX_SIZE, BOX_SIZE, BOX_SIZE)), edgeMat);
      edges.position.copy(glass.position);
      const partRing = new THREE.Mesh(
        new THREE.RingGeometry(BOX_OUTER + 0.15, BOX_OUTER + 0.4, 4, 1, Math.PI / 4),
        new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })
      );
      partRing.rotation.x = -Math.PI / 2;
      partRing.position.set(c.x, 0.03, c.z);
      this.boxPartRings.push(partRing);
      this.root.add(glass, edges, partRing);
      // A golden seal on each side: sealed on all six faces
      for (const [nx, ny, nz] of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 0, 1],
        [0, 0, -1],
        [0, 1, 0],
      ]) {
        const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 20), sealMat);
        seal.position.set(c.x + nx * (BOX_SIZE / 2 + 0.02), BOX_SIZE / 2 + ny * (BOX_SIZE / 2 + 0.02), c.z + nz * (BOX_SIZE / 2 + 0.02));
        seal.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, ny, nz));
        this.root.add(seal);
      }
      // A dīpa (clay lamp) on a little stand inside
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.7, 16), brassMat);
      plinth.position.set(c.x, 0.35, c.z);
      this.root.add(plinth);
      const lamp = new THREE.Group();
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), clay);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.06, 0.2, 12),
        new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xffa030, emissiveIntensity: 3.2 })
      );
      flame.position.y = 0.1;
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({ color: 0xffb347, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      halo.scale.setScalar(0.55);
      halo.position.y = 0.1;
      lamp.add(bowl, flame, halo);
      lamp.position.set(c.x, 0.9, c.z);
      this.root.add(lamp);
      this.lamps.push(lamp);
    }

    // The brass lamp stand by the gate
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.3, 14), brassMat);
    pole.position.set(LAMP_STAND.x, 0.65, LAMP_STAND.z);
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.45, 0.08, 28), brassMat);
    tray.position.set(LAMP_STAND.x, 1.32, LAMP_STAND.z);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.12, 24), brassMat);
    foot.position.set(LAMP_STAND.x, 0.06, LAMP_STAND.z);
    this.root.add(pole, tray, foot);
    const sign = makeLabel();
    sign.draw('THE LAMP STAND', 'BRING ALL 3 LAMPS', false);
    sign.sprite.position.set(LAMP_STAND.x, 2.3, LAMP_STAND.z);
    sign.sprite.scale.set(2.0, 0.5, 1);
    this.root.add(sign.sprite);
  }

  private lampCupPosition(i: number): THREE.Vector3 {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    return new THREE.Vector3(LAMP_STAND.x + Math.cos(a) * 0.32, 1.42, LAMP_STAND.z + Math.sin(a) * 0.32);
  }

  // ======================= RULES OF THE TEMPLE =======================

  private wingOpen(i: number): boolean {
    return this.lockIndex >= WINGS[i].opensAt && this.lockIndex < L_BREAKOUT;
  }

  private isTiny(): boolean {
    return this.sizeMode === 'tiny' && this.sizeScale < 0.5;
  }

  private inTinyOnlyPlace(x: number, z: number): boolean {
    return inRect(ROOM_INSIDE, x, z) || inRect(ROOM_DOOR, x, z);
  }

  private boxInterior(i: number): Rect {
    const c = BOXES[i];
    return rect(c.x - BOX_INNER, c.x + BOX_INNER, c.z - BOX_INNER, c.z + BOX_INNER);
  }

  private boxAt(x: number, z: number): number {
    for (let i = 0; i < BOXES.length; i++) if (inRect(this.boxInterior(i), x, z)) return i;
    return -1;
  }

  /** Can the human stand here? (Open areas, minus walls and sealed things, plus the special inside places.) */
  private canStand(x: number, z: number): boolean {
    if (this.lockIndex === L_BREAKOUT) return x >= -3.6 && x <= 3.6 && z >= -6.0 && z <= 1.1;
    // Inside places (only reachable the special way: tiny through the mouse door, or by W-Blink)
    if (this.isTiny() && this.inTinyOnlyPlace(x, z)) return true;
    // A sealed box: only its owner can blink in (co-op parts); once inside you can move about
    const box = this.boxAt(x, z);
    if (box >= 0) return isMyPart(box, this.team) || this.boxAt(this.playerPos.x, this.playerPos.z) === box;
    // Solid things
    if (inRect(ROOM_OBSTACLE, x, z) || inRect(ALTAR_OBSTACLE, x, z) || inRect(STAND_OBSTACLE, x, z)) return false;
    if (this.sizeCourt.isSolid(x, z) || this.solidsCourt.isSolid(x, z)) return false;
    for (const c of BOXES) if (inRect(rect(c.x - BOX_OUTER, c.x + BOX_OUTER, c.z - BOX_OUTER, c.z + BOX_OUTER), x, z)) return false;
    if (inRect(HUB, x, z)) return true;
    for (let i = 0; i < WINGS.length; i++) {
      if (this.wingOpen(i) && (inRect(WINGS[i].door, x, z) || inRect(WINGS[i].area, x, z))) return true;
    }
    return false;
  }

  private tryMove(move: THREE.Vector3): void {
    const p = this.playerPos;
    // Stuck somewhere you can't be (e.g. after a team transition): let any step free you
    if (!this.canStand(p.x, p.z)) {
      p.add(move);
      if (!this.canStand(p.x, p.z) && this.lockIndex === L_BREAKOUT) {
        p.x = THREE.MathUtils.clamp(p.x, -3.6, 3.6);
        p.z = THREE.MathUtils.clamp(p.z, -6.0, 1.1);
      }
      return;
    }
    if (this.canStand(p.x + move.x, p.z + move.z)) {
      p.x += move.x;
      p.z += move.z;
    } else if (this.canStand(p.x + move.x, p.z)) {
      p.x += move.x;
    } else if (this.canStand(p.x, p.z + move.z)) {
      p.z += move.z;
    }
  }

  private setSize(mode: SizeMode): void {
    if (mode === this.sizeMode) return;
    if (mode !== 'tiny' && this.inTinyOnlyPlace(this.playerPos.x, this.playerPos.z)) {
      this.ctx.audio.playErrorThud();
      this.ctx.notifyCenterToast('NO ROOM TO GROW IN HERE! WALK OUT OF THE MOUSE DOOR FIRST', 2.2);
      return;
    }
    this.sizeMode = mode;
    if (mode === 'tiny') {
      this.ctx.audio.playPulse(1056, 0.2, 'sine');
      this.ctx.notifyCenterToast('TINY AS A MOUSE · AṆIMĀ', 1.6);
    } else if (mode === 'giant') {
      this.ctx.audio.playPulse(132, 0.3, 'triangle');
      this.ctx.notifyCenterToast('TALL AS A TOWER · MAHIMĀ', 1.6);
    } else {
      this.ctx.audio.playPulse(528, 0.18, 'sine');
      this.ctx.notifyCenterToast('BACK TO YOUR OWN SIZE', 1.4);
    }
  }

  private blockTargetQuat(orient: number): THREE.Quaternion {
    const q = new THREE.Quaternion();
    if (orient === 0) q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2); // circle faces the wall
    else if (orient === 1) q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2); // square faces the wall
    return q; // triangle faces the wall
  }

  /** Solve a lock right here (this player did it). */
  private solveLock(lock: number, toast: string): void {
    this.lockIndex = lock + 1;
    this.enterLock(this.lockIndex);
    this.ctx.audio.playLockChime(Math.min(2, lock + 1));
    this.ctx.notifyLockSolved(lock);
    this.ctx.notifyCenterToast(toast, 2.8);
  }

  /** Everything that changes as the temple moves on to `lock` (also run when a teammate solves one). */
  private enterLock(lock: number): void {
    if (lock === L_BLOCK) {
      this.shadow.group.visible = this.beam.group.visible = false;
      this.thirdPersonPitch = 0.6;
      this.holdingFlatRing = false;
      this.flatRingMesh.position.set(FLATLAND.socketX, FLATLAND.ringY, FLATLAND.midZ);
    } else if (lock === L_RING) {
      this.holesDone = [true, true, true];
      this.holdingBlock = false;
      this.blockAnim = null;
      this.blockMesh.position.set(HOLE_WALL_X + 1.6, BLOCK_R + 0.01, -4.6);
      this.ctx.grantPower('size');
    } else if (lock === L_PICTURE) {
      this.ramaState = 2;
      this.ramaMine = false;
    } else if (lock === L_SIZE) {
      this.pictureSolved = true;
      this.releaseForcedView();
    } else if (lock === L_CRYSTAL) {
      this.sizeCourt.markSolved();
    } else if (lock === L_BOXES) {
      this.lock2Done = true;
      this.holdingCrystal = false;
      this.crystalInWell = false;
      this.xwAngle = Math.PI;
      this.updateCrystalChiralityGeometry();
      this.crystalGroup.position.set(5.2, 1.1, -2.5);
      this.ctx.grantPower('blink');
    } else if (lock === L_SOLIDS) {
      this.lampState = [2, 2, 2];
      this.lampsMine.clear();
    } else if (lock === L_BREAKOUT) {
      this.solidsCourt.markSolved();
      this.lampState = [2, 2, 2];
      this.lampsMine.clear();
      this.sizeMode = 'normal';
      this.releaseForcedView();
      this.sealedWallsGroup.visible = true;
      this.tesseractWire.visible = true;
      this.hyperCoreMesh.visible = true;
      this.playerPos.set(0, 0, 0.45);
      this.prevPlayerPos.copy(this.playerPos);
      this.camYaw = 0;
      this.camPitch = 0.08;
    }
  }

  /** What the trial modules need to know about the human and the team. */
  private templeHost(): TempleHost {
    return {
      ctx: this.ctx,
      player: this.playerPos,
      sizeScale: this.sizeScale,
      team: this.team,
      hintIntensity: this.hintIntensity,
    };
  }

  // ---- Co-op parts ----
  setCoopFriends(friends: { x: number; y: number; z: number; w: number; color?: string }[]): void {
    this.coopFriends = friends;
  }

  setTeam(team: TeamInfo): void {
    this.team = team;
    this.character?.setAccent(team.colours[team.rank] ?? '#f5c451');
  }

  freeTeamPlay(): boolean {
    return this.lockIndex === L_SIZE || this.lockIndex === L_BOXES || this.lockIndex === L_SOLIDS;
  }

  teamPart(): string | null {
    if (this.lockIndex === L_SIZE) return this.sizeCourt.teamPart(this.team);
    if (this.lockIndex === L_SOLIDS) return this.solidsCourt.teamPart(this.team);
    if (this.lockIndex === L_BOXES)
      return `W-Blink into ${myPartsLabel(BOXES.length, this.team, 'box')}, take its lamp, and bring it to the brass stand. Every box needs its own player!`;
    return null;
  }

  /** Colour each player's boxes (bells and mirrors colour themselves). */
  private paintParts(): void {
    const key = `${this.team.size}:${this.team.rank}:${this.team.colours.join()}`;
    if (key === this.teamKey) return;
    this.teamKey = key;
    this.boxPartMats.forEach((m, i) => m.color.setHex(this.team.size > 1 ? partColourHex(i, this.team) : 0xffd36b));
    this.boxPartRings.forEach((r, i) => {
      (r.material as THREE.MeshBasicMaterial).color.setHex(partColourHex(i, this.team));
      r.visible = this.team.size > 1;
    })
  }

  private releaseForcedView(): void {
    if (this.forcedFirstPerson) {
      this.perspectiveMode = this.savedMode;
      this.forcedFirstPerson = false;
    }
  }

  private updateCrystalChiralityGeometry(): number {
    const { projected, det } = rotateChiralBasisXW(this.initialLeftBasis, this.xwAngle);
    const [e1, e2, e3] = projected;

    for (let i = 0; i < this.chiralLocalOffsets.length; i++) {
      const o = this.chiralLocalOffsets[i];
      const px = o.x * e1.x + o.y * e2.x + o.z * e3.x;
      const py = o.x * e1.y + o.y * e2.y + o.z * e3.y;
      const pz = o.x * e1.z + o.y * e2.z + o.z * e3.z;
      this.crystalCubes[i].position.set(px, py, pz);
      const flatScale = Math.max(0.08, Math.abs(Math.cos(this.xwAngle)));
      this.crystalCubes[i].scale.set(flatScale, 1, 1);
    }

    const isRightHanded = det > 0.72;
    this.crystalMat.color.setHex(isRightHanded ? 0x10b981 : 0x00f0ff);
    this.crystalMat.emissive.setHex(isRightHanded ? 0x059669 : 0x0284c7);
    return det;
  }

  private updateTesseractVisual(elapsed: number): void {
    const posAttr = this.tesseractWire.geometry.getAttribute('position') as THREE.BufferAttribute;
    const rotated = this.tesseractData.vertices.map((v) => {
      let r = rotate4D(v, 'XW', this.tesseractPhase);
      r = rotate4D(r, 'ZW', this.tesseractPhase * 0.7 + Math.sin(elapsed * 0.5) * 0.12);
      r = rotate4D(r, 'XY', elapsed * 0.25);
      return r;
    });

    let ptr = 0;
    for (const [i, j] of this.tesseractData.edges) {
      const a = project4DTo3D(rotated[i], 3.8);
      const b = project4DTo3D(rotated[j], 3.8);
      posAttr.setXYZ(ptr++, a.x, a.y, a.z);
      posAttr.setXYZ(ptr++, b.x, b.y, b.z);
    }
    posAttr.needsUpdate = true;

    const aligned = Math.abs(Math.sin(this.tesseractPhase)) > 0.92;
    (this.tesseractWire.material as THREE.LineBasicMaterial).color.setHex(
      aligned ? 0xff00aa : 0x00f0ff
    );
    this.hyperCoreMat.uniforms.uTime.value = elapsed;
    this.hyperCoreMat.uniforms.uWValue.value = Math.sin(this.tesseractPhase) * 1.8;
    this.hyperCoreMat.uniforms.uPulse.value = aligned ? 0.9 : 0.1;
    this.hyperCoreMesh.rotation.y = elapsed * 0.8;
    this.hyperCoreMesh.scale.setScalar(0.85 + Math.abs(Math.sin(this.tesseractPhase)) * 0.55);
  }

  resetCurrentLock(): void {
    this.holdingFlatRing = false;
    this.holdingCrystal = false;
    this.crystalInWell = false;
    const lock = this.lockIndex;
    if (lock === L_FLAT) {
      this.flatRingMesh.position.set(-FLATLAND.socketX, FLATLAND.ringY, FLATLAND.midZ);
      this.playerPos.set(0, 0, FLATLAND.starZ);
      this.lightSlope = FLATLAND.initialSlope;
      this.thirdPersonPitch = 0.82;
      this.camYaw = 0;
      this.camPitch = -0.16;
    } else if (lock === L_BLOCK) {
      this.holdingBlock = false;
      this.blockAnim = null;
      this.blockOrient = 0;
      this.blockMesh.position.copy(BLOCK_PEDESTAL);
      this.playerPos.set(10.6, 0, 0);
      this.camYaw = -Math.PI / 2;
    } else if (lock === L_RING) {
      this.sizeMode = 'normal';
      this.sizeScale = 1;
      if (this.ramaState === 1) {
        this.ramaState = 0;
        this.ramaMine = false;
      }
      this.ramaRing.position.copy(RING_SPOT);
      this.playerPos.set(-10.6, 0, 0);
      this.camYaw = Math.PI / 2;
    } else if (lock === L_PICTURE) {
      this.releaseForcedView();
      this.alignHold = 0;
      this.playerPos.set(0, 0, -10.6);
      this.camYaw = 0;
    } else if (lock === L_CRYSTAL) {
      this.xwAngle = 0;
      this.crystalGroup.position.set(-5.2, 1.1, -2.5);
      this.updateCrystalChiralityGeometry();
    } else if (lock === L_SIZE) {
      this.sizeCourt.reset();
      this.playerPos.set(-11.2, 0, -16.5);
      this.camYaw = Math.PI / 2;
    } else if (lock === L_BOXES) {
      this.lampState = this.lampState.map((s) => (s === 2 ? 2 : 0));
      this.lampsMine.clear();
      this.playerPos.set(0, 0, 10.6);
      this.camYaw = Math.PI;
    } else if (lock === L_SOLIDS) {
      this.solidsCourt.reset();
      this.playerPos.set(10.9, 0, 16.5);
      this.camYaw = -Math.PI / 2;
    } else {
      this.tesseractPhase = 0.15;
      this.wShiftProgress = 0;
      this.playerPos.set(0, 0, 0.3);
      this.camYaw = 0;
      this.camPitch = 0.08;
    }
    this.prevPlayerPos.copy(this.playerPos);
    this.ctx.audio.playPulse(200, 0.14);
  }

  triggerGhostHint(): string {
    this.hintIntensity = 1.0;
    switch (this.lockIndex) {
      case L_FLAT:
        return 'Start on the gold star. Hold Q to send your flat shadow left into the ring. SPACE lifts it. Hold E until your shadow reaches the green socket, then SPACE again.';
      case L_BLOCK:
        return 'INTUITION: One block, three faces! From the top it is a circle, from the front a square, from the side a triangle. Carry it [SPACE] to the wall, turn it with [Q / E] until its shadow on the wall matches the hole, then press [SPACE] to push it through. Do all three holes.';
      case L_RING:
        return 'INTUITION: The ring is inside the little room with the tiny mouse door. Press [Z] to become tiny, walk in, pick it up [SPACE], walk out, press [Z] again, then [X] to become a giant and put it on the high lotus altar [SPACE].';
      case L_PICTURE:
        return 'INTUITION: The floating golden pieces make a picture, but only from ONE spot. Stand on each pair of golden footprints and turn slowly (← → or drag). When the pieces join into a flower, hold still!';
      case L_SIZE:
        return this.sizeCourt.hint(this.templeHost());
      case L_SOLIDS:
        return this.solidsCourt.hint(this.templeHost());
      case L_CRYSTAL:
        return 'INTUITION: Pick up the left-handed cyan crystal [SPACE], carry it to the purple 4D well in the middle [SPACE], hold [E] to turn it 180° through W into a right-handed green crystal, then put it in the green frame on the east side.';
      case L_BOXES:
        return 'INTUITION: The lamps are sealed in glass boxes with no doors. Turn so the golden ring on the floor lands INSIDE a box, press [F] to W-Blink in, [SPACE] to take the lamp, blink out again, and put all the lamps on the brass stand by the gate [SPACE].';
      default:
        return 'INTUITION: Hanumān grows and shrinks because He is moving along W. Hold [Q/E] until the 4D tesseract glows MAGENTA (~90°), step inside its center, and HOLD [SPACE] to follow Him along +W!';
    }
  }

  usablePowers(): PowerId[] {
    const powers: PowerId[] = [];
    if (this.lockIndex >= L_RING) powers.push('size');
    if (this.lockIndex >= L_BOXES) powers.push('blink');
    return powers;
  }

  update(dt: number, elapsed: number, input: InputState): ChamberUpdateResult {
    this.hintIntensity = Math.max(0, this.hintIntensity - dt * 0.42);
    this.ambientMotes.rotation.y = elapsed * 0.02;
    this.blinkCooldown = Math.max(0, this.blinkCooldown - dt);

    // Toggle camera perspective with [C]: Human 1st-Person POV -> 3rd-Person -> Higher-Dimensional Being Gaze!
    if (input.justPressed.has('KeyC')) {
      this.cyclePerspective();
    }

    // Look / Orbit controls
    // 2.5D: the third-person view is a fixed, raised angle. Only your own eyes turn.
    const eyes = this.perspectiveMode === 'human_pov';
    if (!input.mouseDown) this.peek *= Math.exp(-3 * dt);
    if (input.mouseDown && !eyes) this.peek = THREE.MathUtils.clamp(this.peek - input.mouseDelta.x * 0.004, -0.6, 0.6);
    if (input.mouseDown && eyes) this.camYaw -= input.mouseDelta.x * 0.0055;
    if (input.mouseDown) {
      if (this.perspectiveMode === 'human_pov') {
        this.camPitch = Math.max(-0.98, Math.min(0.95, this.camPitch - input.mouseDelta.y * 0.0045));
      } else {
        this.thirdPersonPitch = Math.max(
          0.18,
          Math.min(1.15, this.thirdPersonPitch + input.mouseDelta.y * 0.005)
        );
      }
    }
    const arrowTurn =
      (input.keys.has('ArrowRight') ? 1 : 0) - (input.keys.has('ArrowLeft') ? 1 : 0);
    if (eyes) this.camYaw -= arrowTurn * 1.75 * dt;

    // ---- Hanumān's gift: tiny (Z) and giant (X) ----
    const canChangeSize = this.lockIndex >= L_RING && this.ctx.hasPower('size') && this.breakoutTimer <= 0;
    if (canChangeSize) {
      if (input.justPressed.has('KeyZ')) this.setSize(this.sizeMode === 'tiny' ? 'normal' : 'tiny');
      if (input.justPressed.has('KeyX')) this.setSize(this.sizeMode === 'giant' ? 'normal' : 'giant');
    }
    const sizeTarget = SIZE_SCALE[this.sizeMode];
    this.sizeScale += (sizeTarget - this.sizeScale) * Math.min(1, dt * 5);
    if (Math.abs(sizeTarget - this.sizeScale) < 0.002) this.sizeScale = sizeTarget;
    const s = this.sizeScale;

    // Movement basis: camera-relative in Human POV & 3rd-person, screen-aligned from Watcher in Higher-Being Gaze
    const moveYaw = this.perspectiveMode === 'human_pov' ? this.camYaw : 0;
    const forward = new THREE.Vector3(-Math.sin(moveYaw), 0, -Math.cos(moveYaw));
    const right = new THREE.Vector3(Math.cos(moveYaw), 0, -Math.sin(moveYaw));
    const move = new THREE.Vector3();
    if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) move.add(forward);
    if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) move.sub(forward);
    if (input.keys.has('KeyD') || (!eyes && arrowTurn > 0)) move.add(right);
    if (input.keys.has('KeyA') || (!eyes && arrowTurn < 0)) move.sub(right);
    const speedScale = THREE.MathUtils.clamp(0.45 + 0.55 * Math.sqrt(s), 0.6, 1.5);
    if (move.lengthSq() > 0) move.normalize();
    steer(this.velocity, move.x * 6.2 * speedScale, move.z * 6.2 * speedScale, 40 * dt);

    this.prevPlayerPos.copy(this.playerPos);
    if (this.breakoutTimer <= 0) this.tryMove(new THREE.Vector3(this.velocity.x * dt, 0, this.velocity.y * dt));
    // A wall takes the speed that ran into it
    if (this.playerPos.x === this.prevPlayerPos.x) this.velocity.x = 0;
    if (this.playerPos.z === this.prevPlayerPos.z) this.velocity.y = 0;
    this.stride += this.playerPos.distanceTo(this.prevPlayerPos) / Math.max(0.3, s);
    if (this.stride > 1.2) {
      this.stride = 0;
      this.ctx.audio.playFootstep('stone', this.sizeMode === 'giant' ? 1 : this.sizeMode === 'tiny' ? 0 : 0.4);
    }
    const moveSpeed = this.playerPos.distanceTo(this.prevPlayerPos) / Math.max(0.001, dt) / Math.max(0.3, s);
    this.headBobPhase += dt * (moveSpeed > 0.3 ? 8.2 : 1.8);

    // The body turns to face where it walks; in first person it faces where you look
    if (move.lengthSq() > 0.00001) {
      let dy = Math.atan2(move.x, move.z) - this.facingYaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      this.facingYaw += dy * Math.min(1, dt * 10);
    } else if (this.perspectiveMode === 'human_pov') {
      this.facingYaw = this.camYaw + Math.PI;
    }

    if (this.lockIndex > L_FLAT) {
      // When the light goes out the little creature is free to roam.
      this.miniFlatworm.group.visible = true;
      this.miniFlatworm.update(dt, elapsed, 2.2 + Math.cos(elapsed * 0.9) * 1.5, 2.5 + Math.sin(elapsed * 1.25) * 1.55, -1.49);
    }

    const qe =
      (input.keys.has('KeyE') ? 1 : 0) -
      (input.keys.has('KeyQ') ? 1 : 0) +
      (this.lockIndex === L_FLAT && this.team.size > 1 ? 0 : input.wheelDelta * 0.25);

    let metricText = '';
    let centerPrompt = '';
    let strain = 0.1;
    let warp = 0;
    let handPose: HumanHandPose = 'idle';
    const playerXZ = new THREE.Vector2(this.playerPos.x, this.playerPos.z);

    // Camera forward vector for holding items gracefully in front of Human 1st-Person POV
    const lookDir = new THREE.Vector3(
      -Math.sin(this.camYaw) * Math.cos(this.camPitch),
      Math.sin(this.camPitch),
      -Math.cos(this.camYaw) * Math.cos(this.camPitch)
    ).normalize();

    // ---- The W-Blink (from Lock VI on) ----
    const canBlink = this.lockIndex >= L_BOXES && this.ctx.hasPower('blink') && this.breakoutTimer <= 0;
    if (canBlink) {
      this.computeBlinkTarget();
      this.blinkFx.showTarget(this.blinkTarget, this.blinkValid, elapsed, Math.max(0.6, s));
      if (input.justPressed.has('KeyF') && this.blinkCooldown <= 0) {
        if (this.blinkValid) {
          const from = this.playerPos.clone();
          this.blinkFx.trigger(from, this.blinkTarget);
          this.playerPos.set(this.blinkTarget.x, 0, this.blinkTarget.z);
          this.prevPlayerPos.copy(this.playerPos);
          this.blinkCooldown = 0.55;
          this.ctx.audio.playPulse(880, 0.18, 'sine');
          this.ctx.audio.playPulse(330, 0.12, 'triangle');
        } else {
          this.ctx.audio.playErrorThud();
          this.ctx.notifyCenterToast('CAN’T LAND THERE · AIM THE GOLDEN RING AT OPEN FLOOR', 1.6);
        }
      }
    } else {
      this.blinkFx.showTarget(null, false, elapsed);
      this.blinkValid = false;
      this.blinkBox = -1;
    }
    warp = Math.max(warp, this.blinkFx.update(dt));

    const lock = this.lockIndex;
    if (lock === L_FLAT) {
      // Aiming the lamp or walking moves the same shadow. Only the shadow
      // can touch the ring, only your higher body can carry it over the wall.
      this.lightSlope = tiltLight(this.lightSlope + qe * dt * 1.25);
      this.shadow.setSlope(this.lightSlope);
      const p = this.playerPos;
      const flat = castOnPage(p.x, FLATLAND.centreHeight, p.z, this.lightSlope, this.landing);
      const ring = this.flatRingMesh.position;
      const atRing = flat.onPage && Math.hypot(flat.x - ring.x, flat.z - ring.z) < FLATLAND.reach;
      const atSocket = flat.onPage && Math.hypot(flat.x - FLATLAND.socketX, flat.z - FLATLAND.midZ) < FLATLAND.reach;
      // The carrier owns SPACE. The player aiming the shared lamp can see
      // the ring leave the paper through its replicated position.
      const carriedByFriend = this.team.size > 1 && !this.holdingFlatRing && ring.y > FLATLAND.ringY + 0.12;
      const aligned = this.holdingFlatRing || carriedByFriend ? atSocket : atRing;
      this.miniFlatworm.group.visible = this.beam.group.visible = flat.onPage;
      this.miniFlatworm.update(dt, elapsed, flat.x, flat.z, -1.46);
      this.lightFrom.set(p.x, FLATLAND.centreHeight, p.z);
      this.lightTo.set(flat.x, -1.46, flat.z);
      this.beam.update(this.lightFrom, this.lightTo, elapsed, 0.25, 0.25, aligned);

      if (this.holdingFlatRing) {
        handPose = 'hold_ring';
        const holdPos =
          this.perspectiveMode === 'human_pov'
            ? this.ctx.camera.position
                .clone()
                .addScaledVector(lookDir, 1.45)
                .add(new THREE.Vector3(0, -0.32, 0))
            : this.inFrontOfBody(0.8, 1.45);
        this.flatRingMesh.position.lerp(holdPos, Math.min(1, dt * 12));
        if (atSocket && input.justPressed.has('Space')) {
          this.holdingFlatRing = false;
          this.solveLock(L_FLAT, 'THE RING IS FREE · WALK THROUGH THE EAST GATE');
        }
      } else if (!carriedByFriend) {
        if (atRing) handPose = 'reach_down';
        if (atRing && input.justPressed.has('Space')) {
          this.holdingFlatRing = true;
          this.ctx.audio.playPulse(440, 0.2, 'triangle');
        }
      }

      const lifted = this.holdingFlatRing || carriedByFriend;
      metricText = `3D AJITA → 2D SHADOW · ${flat.onPage ? 'ON THE PAGE' : 'OFF THE PAGE'}\n${lifted ? 'RING LIFTED · AIM RIGHT' : 'AIM LEFT FOR THE GOLD RING'}`;
      if (lifted && atSocket) {
        centerPrompt = carriedByFriend ? 'HOLD THE LIGHT STEADY FOR THE CARRIER' : '[SPACE] SET THE RING IN THE SOCKET';
      } else if (!lifted && atRing) {
        centerPrompt = '[SPACE] LIFT THE RING OUT OF THE PAGE';
      } else if (Math.hypot(p.x, p.z - FLATLAND.starZ) > FLATLAND.reach) {
        centerPrompt = 'WALK BACK TO THE GOLD STAR TO AIM YOUR SHADOW';
      } else {
        centerPrompt = lifted ? '[E] CAST YOUR SHADOW RIGHT TO THE GREEN SOCKET' : '[Q] CAST YOUR SHADOW LEFT INTO THE GOLD RING';
      }
    } else if (lock === L_BLOCK) {
      ({ metricText, centerPrompt, handPose } = this.updateBlockTrial(dt, elapsed, input));
    } else if (lock === L_RING) {
      ({ metricText, centerPrompt, handPose } = this.updateRingTrial(dt, elapsed, input));
    } else if (lock === L_PICTURE) {
      ({ metricText, centerPrompt } = this.updatePictureTrial(dt, elapsed));
      strain = 0.1 + this.alignCloseness * 0.3;
    } else if (lock === L_SIZE || lock === L_SOLIDS) {
      const trial = lock === L_SIZE ? this.sizeCourt : this.solidsCourt;
      const step = trial.update(dt, elapsed, input, this.templeHost());
      metricText = step.metricText;
      centerPrompt = step.centerPrompt;
      if (step.reaching) handPose = 'reach_down';
      strain = step.strain ?? strain;
      if (step.solved) {
        if (lock === L_SIZE) this.solveLock(L_SIZE, 'LOCK V SOLVED · WEIGHT GROWS AS SIZE³, STRENGTH AS SIZE² · BACK TO THE HALL: THE CRYSTAL AWAITS');
        else this.solveLock(L_SOLIDS, 'LOCK VIII SOLVED · ONLY FIVE, EXACTLY AS EUCLID PROVED · BACK TO THE HALL: HANUMĀN IS WAITING');
      }
    } else if (lock === L_CRYSTAL) {
      // Lock V: 4D Chirality Reversal (Left-Handed det=-1 -> XW 180° flip -> Right-Handed det=+1!)
      this.wellRing.rotation.z = elapsed * 0.8;
      const det = this.updateCrystalChiralityGeometry();
      const isRightHanded = det > 0.72;

      const crystalXZ = new THREE.Vector2(this.crystalGroup.position.x, this.crystalGroup.position.z);
      const distCrystal = playerXZ.distanceTo(crystalXZ);
      const distWell = playerXZ.distanceTo(new THREE.Vector2(0, -2.5));
      const distLock = playerXZ.distanceTo(new THREE.Vector2(5.2, -2.5));

      if (this.crystalInWell && distWell < 2.8 && Math.abs(qe) > 0.01) {
        this.xwAngle = Math.max(0, Math.min(Math.PI, this.xwAngle + qe * 1.45 * dt));
        strain = 0.2 + Math.sin(this.xwAngle) * 0.55;
        this.ctx.audio.setTensionModulation(strain);
      }

      if (this.holdingCrystal) {
        handPose = 'hold_crystal';
        const holdPos =
          this.perspectiveMode === 'human_pov'
            ? this.ctx.camera.position
                .clone()
                .addScaledVector(lookDir, 1.35)
                .add(new THREE.Vector3(0, -0.34, 0))
            : this.inFrontOfBody(0.8, 1.55);
        this.crystalGroup.position.lerp(holdPos, Math.min(1, dt * 12));
        if (input.justPressed.has('Space')) {
          if (distWell < 2.3) {
            this.holdingCrystal = false;
            this.crystalInWell = true;
            this.crystalGroup.position.set(0, 1.35, -2.5);
            this.ctx.audio.playPulse(392, 0.2, 'sine');
          } else if (distLock < 2.0) {
            if (isRightHanded) {
              this.holdingCrystal = false;
              this.solveLock(L_CRYSTAL, 'LOCK VI SOLVED · HANUMĀN GIVES YOU THE W-BLINK · THE SOUTH GATE OPENS');
            } else {
              this.ctx.audio.playErrorThud();
              this.ctx.notifyCenterToast(
                'CHIRALITY MISMATCH · LEFT-HANDED KEY CANNOT ROTATE INTO RIGHT-HANDED LOCK IN 3D!',
                2.2
              );
            }
          }
        }
      } else {
        if (distCrystal < 2.2) handPose = 'reach_down';
        if (distCrystal < 2.0 && input.justPressed.has('Space')) {
          this.holdingCrystal = true;
          this.crystalInWell = false;
          this.ctx.audio.playPulse(493.88, 0.2, 'triangle');
        }
      }

      const xwDeg = Math.round((this.xwAngle * 180) / Math.PI);
      metricText = `VIEW [C]: ${this.getPerspectiveLabel()}\nCRYSTAL CHIRALITY (det): ${det.toFixed(2)} (${
        isRightHanded ? 'RIGHT-HANDED ✓' : Math.abs(det) < 0.25 ? '2D HYPER-SLICE!' : 'LEFT-HANDED ✗'
      }) · 4D XW: ${xwDeg}°/180°`;

      if (this.crystalInWell) {
        centerPrompt = isRightHanded
          ? 'MIRROR-FLIPPED TO RIGHT-HANDED! PRESS [SPACE] TO PICK UP'
          : 'IN 4D XW-WELL · HOLD [E] TO ROTATE 180° THROUGH +W';
      } else if (this.holdingCrystal) {
        centerPrompt = isRightHanded
          ? distLock < 2.0
            ? 'PRESS [SPACE] TO INSERT RIGHT-HANDED CRYSTAL'
            : 'DELIVER RIGHT-HANDED CRYSTAL TO EAST RECEPTACLE'
          : distWell < 2.3
            ? 'PRESS [SPACE] TO PLACE CRYSTAL IN 4D XW-WELL'
            : 'CARRY LEFT-HANDED CRYSTAL TO PURPLE 4D WELL (CENTER)';
      } else {
        centerPrompt =
          distCrystal < 2.0
            ? 'PRESS [SPACE] TO PICK UP CHIRAL CRYSTAL'
            : this.playerPos.z < -7.2
              ? 'BACK INTO THE HALL · THE CYAN CRYSTAL WAITS ON THE WEST PEDESTAL'
              : '';
      }
    } else if (lock === L_BOXES) {
      ({ metricText, centerPrompt, handPose } = this.updateBoxesTrial(dt, elapsed, input));
    } else {
      // Lock VII: Sealed 6-Wall Cube Escape via Rotating 4D Tesseract Cross-Section!
      handPose = 'tesseract_awe';
      if (this.breakoutTimer > 0) {
        this.breakoutTimer += dt;
        const p = Math.min(1, this.breakoutTimer / 1.55);
        warp = Math.min(1, p);
        strain = 0.95;
        this.tesseractPhase += dt * 2.4;
        this.updateTesseractVisual(elapsed);
        if (this.breakoutTimer >= 1.6) {
          return {
            lockIndex: L_BREAKOUT,
            completed: true,
            strainLevel: 1,
            warpPulse: 1,
          };
        }
      } else {
        this.tesseractPhase += qe * 1.45 * dt;
        this.updateTesseractVisual(elapsed);

        const aligned = Math.abs(Math.sin(this.tesseractPhase)) > 0.92;
        const distPortal = Math.hypot(this.playerPos.x, this.playerPos.z + 2.5);
        const insidePortal = distPortal < 1.85;

        if (aligned && insidePortal && input.keys.has('Space')) {
          this.wShiftProgress = Math.min(1, this.wShiftProgress + dt * 0.65);
          this.ctx.audio.setTensionModulation(
            0.45 + this.wShiftProgress * 0.55,
            this.wShiftProgress * 2
          );
        } else {
          this.wShiftProgress = Math.max(0, this.wShiftProgress - dt * 0.2);
        }

        strain = 0.2 + this.wShiftProgress * 0.78;
        warp = Math.max(warp, this.wShiftProgress * 0.32);

        const phaseDeg = Math.round(
          (((this.tesseractPhase % Math.PI) + Math.PI) % Math.PI) * (180 / Math.PI)
        );
        metricText = `VIEW [C]: ${this.getPerspectiveLabel()} · 6-WALL CUBE SEALED\nTESSERACT W-PHASE: ${phaseDeg}° (TARGET ~90° MAGENTA) · +W SHIFT: ${Math.round(this.wShiftProgress * 100)}%`;

        centerPrompt = !aligned
          ? 'HOLD [Q / E] TO ALIGN 4D TESSERACT INTO MAGENTA CORRIDOR (~90°)'
          : insidePortal
            ? 'CORRIDOR INTERSECTS OUTER WALL · HOLD [SPACE] TO STEP ALONG +W!'
            : 'STEP INSIDE THE MAGENTA TESSERACT CROSS-SECTION';

        if (this.wShiftProgress >= 1) {
          this.breakoutTimer = 0.001;
          this.ctx.audio.playBreakoutRiser(3);
          this.ctx.notifyLockSolved(L_BREAKOUT);
          this.ctx.notifyCenterToast(
            'JAI HANUMĀN · LEAPING ALONG W, PAST ALL 6 WALLS',
            1.8
          );
        }
      }
    }

    // ---- The temple: gates, signs and the beacon over the next thing to do ----
    this.updateTemple(dt, elapsed);

    // ---- Animate the Colossal Higher-Dimensional Being watching the Human! ----
    const watcherBasePos =
      this.lockIndex === L_BREAKOUT
        ? new THREE.Vector3(Math.sin(elapsed * 0.35) * 1.4, 5.8, -6.2)
        : new THREE.Vector3(Math.sin(elapsed * 0.28) * 1.7, 4.4, -7.2);
    this.higherWatcher.group.position.lerp(watcherBasePos, Math.min(1, dt * 2.5));
    const humanHeadWorld = new THREE.Vector3(this.playerPos.x, 1.75 * s, this.playerPos.z);
    const watcherFocus =
      0.42 + this.hintIntensity * 0.55 + (this.lockIndex === L_BREAKOUT ? 0.35 + this.wShiftProgress * 0.35 : 0);
    // He drifts along W: the slice of Him in our world grows and shrinks (in the breakout, with the tesseract)
    const hanumanW = this.lockIndex === L_BREAKOUT ? this.tesseractPhase : elapsed * 0.45;
    this.higherWatcher.update(elapsed, humanHeadWorld, Math.min(1, watcherFocus), hanumanW);

    // ---- The human: the real animated character once loaded (sculpted avatar until then) ----
    this.humanAvatar.group.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.humanAvatar.group.rotation.y = this.facingYaw + Math.PI; // this avatar faces −Z at yaw 0
    this.humanAvatar.group.scale.setScalar(s);
    if (this.character) {
      this.character.group.position.set(this.playerPos.x, 0, this.playerPos.z);
      this.character.group.rotation.y = this.facingYaw;
      this.character.group.scale.setScalar(s);
      this.character.update(dt, moveSpeed, castingDirection(input));
    }
    this.humanAvatar.update(
      dt,
      elapsed,
      moveSpeed,
      this.holdingFlatRing || this.holdingCrystal || this.holdingBlock || this.ramaMine,
      this.lockIndex === L_BREAKOUT ? 0.32 : 0.0
    );

    // Shadows follow the human around the temple
    this.keyLight.position.set(this.playerPos.x + 6, 13, this.playerPos.z + 9);
    this.keyLight.target.position.set(this.playerPos.x, 0, this.playerPos.z);

    // ---- Apply Active Perspective Camera ----
    const isFP = this.perspectiveMode === 'human_pov';
    const isBeingGaze = this.perspectiveMode === 'higher_being';

    // In 4D Being Gaze, obsidian cube walls turn ethereal/crystal clear so you can see straight inside!
    this.obsidianCageMat.opacity = isBeingGaze ? 0.16 : 0.44;
    this.humanAvatar.group.visible = !isFP && !this.character;
    if (this.character) this.character.group.visible = !isFP;
    this.fpRig.group.visible = isFP;
    // Hanumān now stands in the sky in His vast form; this smaller symbolic presence is retired
    this.higherWatcher.group.visible = false;

    if (isFP) {
      // True First-Person Human Eyes with gentle natural head-bob
      const bobY = Math.sin(this.headBobPhase * 2) * (moveSpeed > 0.3 ? 0.045 : 0.008) * s;
      const targetEye = new THREE.Vector3(this.playerPos.x, 2.02 * s + bobY, this.playerPos.z);
      this.ctx.camera.position.lerp(targetEye, Math.min(1, dt * 14));
      this.ctx.camera.rotation.order = 'YXZ';
      this.ctx.camera.rotation.y = this.camYaw;
      this.ctx.camera.rotation.x = this.camPitch;
      this.ctx.camera.rotation.z = 0;

      // Sync luminous Human Hands right to the camera!
      this.fpRig.syncToCamera(this.ctx.camera, dt, elapsed, moveSpeed, handPose);
    } else if (this.perspectiveMode === 'third_person') {
      // The room seen from a fixed, raised angle, like a stage set
      const glassView = this.lockIndex === L_FLAT;
      const dist = glassView ? Math.max(8.8, 10 / this.ctx.camera.aspect) : 9.2 * Math.max(0.38, s);
      const pivot = new THREE.Vector3(this.playerPos.x, 1.7 * s, this.playerPos.z);
      const cp = Math.cos(this.thirdPersonPitch);
      const back = new THREE.Vector3(Math.sin(this.peek) * cp, Math.sin(this.thirdPersonPitch), Math.cos(this.peek) * cp);
      const camTarget = pivot.clone().addScaledVector(back, dist);
      this.ctx.camera.position.lerp(camTarget, Math.min(1, dt * 8));
      this.ctx.camera.lookAt(pivot.x, glassView ? -1.25 : 1.1 * s, pivot.z - (glassView ? 2.2 : 1.3) * s);
    } else {
      // HIGHER-DIMENSIONAL BEING GAZE POV: peering down from +W onto the tiny 3D human, wherever it is
      const gazePos = new THREE.Vector3(this.playerPos.x * 0.85, 9.5, this.playerPos.z + 9.5);
      this.ctx.camera.position.lerp(gazePos, Math.min(1, dt * 4.5));
      this.ctx.camera.lookAt(this.playerPos.x, 0.5, this.playerPos.z);
      // Ethereal higher-dimensional gaze chromatic shimmer
      strain = Math.max(strain, 0.32);
    }

    this.updateEyes();

    const activePowers: PowerId[] = [];
    if (this.sizeMode !== 'normal') activePowers.push('size');
    if (this.blinkFx.isActive()) activePowers.push('blink');

    return {
      lockIndex: this.lockIndex,
      controlsOverride: this.lockIndex === L_FLAT
        ? '<strong>Q / E</strong> Aim left / right · <strong>SPACE</strong> Lift / place · <strong>WASD</strong> Walk · <strong>C</strong> View'
        : undefined,
      metricText,
      centerPrompt,
      strainLevel: strain,
      warpPulse: warp,
      activePowers,
    };
  }

  // ======================= THE FOUR NEW TRIALS =======================

  private updateBlockTrial(
    dt: number,
    elapsed: number,
    input: InputState
  ): { metricText: string; centerPrompt: string; handPose: HumanHandPose } {
    let handPose: HumanHandPose = 'idle';
    let centerPrompt = '';
    const p = this.playerPos;
    const blockXZ = new THREE.Vector2(this.blockMesh.position.x, this.blockMesh.position.z);
    const dist = blockXZ.distanceTo(new THREE.Vector2(p.x, p.z));
    const hands = this.inFrontOfBody(0.85, HOLE_Y);
    const inWing = p.x > 7.0;

    // Q / E turn the block (whoever is near it: the carrier, or a friend helping)
    if ((this.holdingBlock || dist < 4.5) && !this.blockAnim) {
      if (input.justPressed.has('KeyE')) {
        this.blockOrient = (this.blockOrient + 1) % 3;
        this.ctx.audio.playPulse(660, 0.12, 'triangle');
      } else if (input.justPressed.has('KeyQ')) {
        this.blockOrient = (this.blockOrient + 2) % 3;
        this.ctx.audio.playPulse(594, 0.12, 'triangle');
      }
    }
    this.blockMesh.quaternion.slerp(this.blockTargetQuat(this.blockOrient), Math.min(1, dt * 9));

    const nearHole = this.holdingBlock && p.x > 18.3 ? HOLE_Z.findIndex((z) => Math.abs(p.z - z) < 0.8) : -1;

    if (this.blockAnim) {
      const a = this.blockAnim;
      a.t += dt;
      const front = new THREE.Vector3(HOLE_WALL_X - 0.45, HOLE_Y, HOLE_Z[a.hole]);
      if (a.kind === 'pass') {
        if (a.t < 0.35) this.blockMesh.position.lerpVectors(a.start, front, a.t / 0.35);
        else if (a.t < 0.8) this.blockMesh.position.lerpVectors(front, front.clone().setX(HOLE_WALL_X + 1.3), (a.t - 0.35) / 0.45);
        else {
          if (!a.marked) {
            a.marked = true;
            this.holesDone[a.hole] = true;
            this.ctx.audio.playPulse(792, 0.24, 'sine');
            const left = this.holesDone.filter((d) => !d).length;
            this.ctx.notifyCenterToast(
              left === 0 ? `IT FITS! ALL THREE HOLES · ONE BLOCK, THREE SHAPES!` : `IT FITS THE ${HOLE_NAMES[a.hole]}! ${left} HOLE${left === 1 ? '' : 'S'} TO GO`,
              2.0
            );
          }
          // It flies back over the wall to your hands
          const k = Math.min(1, (a.t - 0.8) / 0.55);
          const from = front.clone().setX(HOLE_WALL_X + 1.3);
          this.blockMesh.position.lerpVectors(from, hands, k);
          this.blockMesh.position.y += Math.sin(k * Math.PI) * 2.2;
        }
        if (a.t >= 1.35) {
          this.blockAnim = null;
          if (this.holesDone.every(Boolean)) {
            this.holdingBlock = false;
            this.solveLock(L_BLOCK, 'LOCK II SOLVED · THE WEST GATE OPENS · HANUMĀN HAS A GIFT FOR YOU');
            return { metricText: '', centerPrompt: '', handPose };
          }
        }
      } else {
        const bump = front.clone().setX(HOLE_WALL_X - 0.42);
        if (a.t < 0.22) this.blockMesh.position.lerpVectors(a.start, bump, a.t / 0.22);
        else {
          if (!a.marked) {
            a.marked = true;
            this.ctx.audio.playErrorThud();
            this.ctx.notifyCenterToast(
              `BONK! FROM THIS SIDE THE BLOCK IS A ${HOLE_NAMES[this.blockOrient]}, BUT THIS HOLE IS A ${HOLE_NAMES[a.hole]}. TURN IT WITH [Q / E]!`,
              2.6
            );
          }
          this.blockMesh.position.lerpVectors(bump, hands, Math.min(1, (a.t - 0.22) / 0.35));
        }
        if (a.t >= 0.6) this.blockAnim = null;
      }
      handPose = 'hold_crystal';
    } else if (this.holdingBlock) {
      handPose = 'hold_crystal';
      this.blockMesh.position.lerp(hands, Math.min(1, dt * 12));
      if (input.justPressed.has('Space')) {
        if (nearHole >= 0) {
          if (this.holesDone[nearHole]) {
            this.ctx.notifyCenterToast('THIS HOLE IS ALREADY DONE · TRY ANOTHER ONE', 1.6);
          } else {
            const fits = this.blockOrient === nearHole;
            this.blockAnim = { kind: fits ? 'pass' : 'bonk', t: 0, hole: nearHole, start: this.blockMesh.position.clone(), marked: false };
          }
        } else {
          // Put it down on the floor
          this.holdingBlock = false;
          this.blockMesh.position.set(hands.x, BLOCK_R + 0.01, hands.z);
          this.ctx.audio.playPulse(300, 0.12);
        }
      }
    } else {
      if (dist < 2.0) handPose = 'reach_down';
      if (dist < 1.8 && input.justPressed.has('Space')) {
        this.holdingBlock = true;
        this.ctx.audio.playPulse(523, 0.2, 'triangle');
      }
    }

    // The block's shadow on the wall: which hole would it fit?
    const showShadow = (this.holdingBlock || this.blockAnim !== null) && p.x > 14.5;
    const settled = this.blockMesh.quaternion.angleTo(this.blockTargetQuat(this.blockOrient)) < 0.25;
    for (let i = 0; i < 3; i++) {
      const sil = this.silhouettes[i];
      sil.visible = showShadow && settled && i === this.blockOrient;
      sil.position.set(HOLE_WALL_X - 0.015, this.blockMesh.position.y, this.blockMesh.position.z);
      (sil.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.clamp((p.x - 14.5) / 3.5, 0, 1) * 0.55;
    }
    for (let i = 0; i < 3; i++) {
      this.holePanes[i].visible = this.holesDone[i];
      this.holeRims[i].color.setHex(this.holesDone[i] ? 0x6ee7b7 : 0xffd27a);
      this.holeRims[i].emissive.setHex(this.holesDone[i] ? 0x10b981 : 0xffa53a);
      this.holeRims[i].emissiveIntensity = this.holesDone[i] ? 1.4 : 0.9 + Math.sin(elapsed * 3 + i) * 0.3 + this.hintIntensity;
    }

    const doneCount = this.holesDone.filter(Boolean).length;
    if (!inWing) {
      centerPrompt = 'THE EAST GATE IS OPEN · WALK THROUGH IT →';
    } else if (this.blockAnim) {
      centerPrompt = '';
    } else if (!this.holdingBlock) {
      centerPrompt = dist < 1.8 ? 'PRESS [SPACE] TO PICK UP THE MAGIC BLOCK' : 'FIND THE GOLDEN BLOCK ON ITS PEDESTAL';
    } else if (nearHole >= 0) {
      centerPrompt = this.holesDone[nearHole]
        ? 'THIS HOLE IS DONE · WALK TO ANOTHER HOLE'
        : `THE ${HOLE_NAMES[nearHole]} HOLE · ITS SHADOW IS A ${HOLE_NAMES[this.blockOrient]} · [Q / E] TURN · [SPACE] PUSH`;
    } else {
      centerPrompt = 'CARRY IT TO THE WALL · [Q / E] TURNS IT · WATCH ITS SHADOW';
    }
    const metricText = `ONE BLOCK, THREE HOLES: ${doneCount} / 3\nTHE BLOCK SHOWS THE WALL ITS ${HOLE_NAMES[this.blockOrient]} SIDE`;
    return { metricText, centerPrompt, handPose };
  }

  private updateRingTrial(
    dt: number,
    elapsed: number,
    input: InputState
  ): { metricText: string; centerPrompt: string; handPose: HumanHandPose } {
    let handPose: HumanHandPose = 'idle';
    let centerPrompt = '';
    const p = this.playerPos;
    const s = this.sizeScale;
    const inWing = p.x < -7.0;
    const distRing = Math.hypot(this.ramaRing.position.x - p.x, this.ramaRing.position.z - p.z);
    const distAltar = Math.hypot(ALTAR.x - p.x, ALTAR.z - p.z);
    const inRoom = this.inTinyOnlyPlace(p.x, p.z);
    const giant = this.sizeMode === 'giant' && s > 1.9;

    if (this.ramaState === 0) {
      this.ramaRing.position.set(RING_SPOT.x, RING_SPOT.y + Math.sin(elapsed * 2) * 0.03, RING_SPOT.z);
      this.ramaRing.rotation.y = elapsed * 0.8;
      this.ramaRing.scale.setScalar(1);
      if (this.isTiny() && distRing < 0.75) {
        handPose = 'reach_down';
        if (input.justPressed.has('Space')) {
          this.ramaState = 1;
          this.ramaMine = true;
          this.ctx.audio.playPulse(880, 0.22, 'sine');
          this.ctx.notifyCenterToast('YOU HAVE RĀMA’S RING! TAKE IT OUT THROUGH THE MOUSE DOOR', 2.2);
        }
      }
    } else if (this.ramaState === 1 && this.ramaMine) {
      handPose = 'hold_ring';
      // Hanumān's power works on what He carries, too: the ring grows and shrinks with you
      const hold = this.inFrontOfBody(0.55, 1.25);
      this.ramaRing.position.lerp(hold, Math.min(1, dt * 12));
      this.ramaRing.scale.setScalar(Math.max(1, s * 2.2));
      this.ramaRing.rotation.y = elapsed * 1.5;
      if (input.justPressed.has('Space') && distAltar < 2.9) {
        if (giant) {
          this.ramaMine = false;
          this.ramaRing.position.set(ALTAR.x, ALTAR.y + 0.42, ALTAR.z);
          this.ramaRing.scale.setScalar(2.4);
          this.solveLock(L_RING, 'LOCK III SOLVED · RĀMA’S RING IS SAFE WITH SĪTĀ · THE NORTH GATE OPENS');
          return { metricText: '', centerPrompt: '', handPose };
        }
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast('TOO HIGH! PRESS [X] TO GROW INTO A GIANT', 1.8);
      }
    } else if (this.ramaState === 2) {
      this.ramaRing.position.set(ALTAR.x, ALTAR.y + 0.42 + Math.sin(elapsed * 1.5) * 0.05, ALTAR.z);
      this.ramaRing.scale.setScalar(2.4);
      this.ramaRing.rotation.y = elapsed * 0.6;
    }

    const has = this.ctx.hasPower('size');
    if (!inWing) {
      centerPrompt = 'THE WEST GATE IS OPEN · WALK THROUGH IT ←';
    } else if (this.ramaState === 0) {
      if (!this.isTiny()) {
        centerPrompt = p.x < -14
          ? has
            ? 'THE RING IS INSIDE THE LITTLE ROOM · ONLY A MOUSE FITS THE DOOR · PRESS [Z] TO GO TINY'
            : 'THE RING IS INSIDE THE LITTLE ROOM WITH THE MOUSE DOOR'
          : 'FIND THE LITTLE ROOM WITH THE MOUSE DOOR';
      } else {
        centerPrompt =
          distRing < 0.75
            ? 'PRESS [SPACE] TO PICK UP RĀMA’S RING'
            : inRect(ROOM_INSIDE, p.x, p.z)
              ? 'WALK TO THE RING ON THE RED CUSHION'
              : 'WALK IN THROUGH THE GLOWING MOUSE DOOR';
      }
    } else if (this.ramaState === 1 && this.ramaMine) {
      if (inRoom) centerPrompt = 'WALK BACK OUT THROUGH THE MOUSE DOOR';
      else if (distAltar < 2.9) centerPrompt = giant ? 'PRESS [SPACE] TO PLACE THE RING ON THE LOTUS' : 'TOO HIGH TO REACH · PRESS [X] TO BECOME A GIANT';
      else centerPrompt = 'CARRY THE RING TO SĪTĀ’S LOTUS ON THE TALL ALTAR';
    } else if (this.ramaState === 1) {
      centerPrompt = 'A FRIEND IS CARRYING THE RING · HELP THEM REACH THE ALTAR';
    }
    const sizeWord = this.sizeMode === 'tiny' ? 'TINY (AṆIMĀ)' : this.sizeMode === 'giant' ? 'GIANT (MAHIMĀ)' : 'NORMAL';
    const ringWord = this.ramaState === 0 ? 'IN THE LITTLE ROOM' : this.ramaState === 1 ? 'CARRIED' : 'ON THE ALTAR';
    const metricText = `YOUR SIZE: ${sizeWord} · [Z] TINY · [X] GIANT\nRĀMA’S RING: ${ringWord}`;
    return { metricText, centerPrompt, handPose };
  }

  private updatePictureTrial(dt: number, elapsed: number): { metricText: string; centerPrompt: string } {
    const p = this.playerPos;
    const inCourt = p.z < -7.0;
    let on = -1;
    let nearest = Infinity;
    FOOTPRINTS.forEach((fp, i) => {
      const d = Math.hypot(fp.x - p.x, fp.z - p.z);
      if (d < nearest) nearest = d;
      if (d < 0.8) on = i;
    });

    // Standing on golden feet: look through your own eyes
    if (on >= 0 && this.sizeMode === 'normal') {
      if (!this.forcedFirstPerson && this.perspectiveMode !== 'human_pov') {
        this.savedMode = this.perspectiveMode;
        this.perspectiveMode = 'human_pov';
        this.forcedFirstPerson = true;
        this.ctx.notifyCenterToast('ON THE GOLDEN FEET · LOOKING THROUGH YOUR OWN EYES', 1.8);
      }
      this.camPitch += (0.14 - this.camPitch) * Math.min(1, dt * 3);
    } else if (this.forcedFirstPerson && nearest > 1.1) {
      this.releaseForcedView();
    }

    // How well do the pieces line up from where your eyes are?
    let angle = 180;
    if (on >= 0 && this.perspectiveMode === 'human_pov') {
      const fwd = new THREE.Vector3();
      this.ctx.camera.getWorldDirection(fwd);
      const toPicture = PICTURE_CENTRE.clone().sub(this.ctx.camera.position).normalize();
      angle = THREE.MathUtils.radToDeg(fwd.angleTo(toPicture));
    }
    const correct = on >= 0 && FOOTPRINTS[on].correct;
    this.alignCloseness = correct ? THREE.MathUtils.clamp(1 - (angle - ALIGN_DEG) / 28, 0, 1) : 0;
    if (correct && angle < ALIGN_DEG) this.alignHold += dt;
    else this.alignHold = Math.max(0, this.alignHold - dt * 2);
    this.fragmentMat.emissiveIntensity = 0.9 + this.alignCloseness * 1.6 + this.hintIntensity * 0.8 + Math.sin(elapsed * 2) * 0.1;

    // Decoys: gently suggest trying elsewhere
    if (on >= 0 && !correct) {
      this.decoyTime += dt;
      if (this.decoyTime > 3 && !this.decoyHinted.has(on)) {
        this.decoyHinted.add(on);
        this.ctx.notifyCenterToast('FROM HERE IT’S STILL A JUMBLE… TRY THE OTHER GOLDEN FEET!', 2.4);
      }
    } else {
      this.decoyTime = 0;
    }

    if (this.alignHold >= 1.0) {
      this.solveLock(L_PICTURE, 'LOCK IV SOLVED · A LOTUS! THE BELL COURT OPENS (WEST GATE OF THIS COURT)');
      return { metricText: '', centerPrompt: '' };
    }

    let centerPrompt: string;
    if (!inCourt) centerPrompt = 'THE NORTH GATE IS OPEN · WALK THROUGH IT ↑';
    else if (on >= 0 && this.sizeMode !== 'normal') centerPrompt = 'BE YOUR OWN SIZE TO LOOK FROM THE GOLDEN FEET ([Z] / [X] AGAIN)';
    else if (correct && angle < ALIGN_DEG) centerPrompt = 'HOLD STILL… THE PIECES ARE JOINING!';
    else if (correct && this.alignCloseness > 0.3) centerPrompt = 'ALMOST! TURN A LITTLE MORE (← → OR DRAG)';
    else if (on >= 0) centerPrompt = 'TURN SLOWLY (← → OR DRAG) · DO THE PIECES MAKE A PICTURE?';
    else centerPrompt = 'STAND ON A PAIR OF GOLDEN FOOTPRINTS AND LOOK AT THE FLOATING PIECES';
    const metricText = `FLOATING PIECES · FROM ONE SPOT ONLY THEY MAKE A PICTURE\nLINED UP: ${Math.round(this.alignCloseness * 100)}%`;
    return { metricText, centerPrompt };
  }

  /** Where the camera's gaze meets the floor (within reach), and whether you could stand there. */
  private computeBlinkTarget(): void {
    const origin = this.ctx.camera.position;
    const dir = new THREE.Vector3();
    this.ctx.camera.getWorldDirection(dir);
    const flat = new THREE.Vector3(dir.x, 0, dir.z);
    if (flat.lengthSq() < 1e-6) flat.set(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    flat.normalize();
    let hit: THREE.Vector3 | null = null;
    // Seen from outside, the blink goes the way the body faces; through your own eyes, where you look.
    if (this.perspectiveMode !== 'human_pov') flat.set(Math.sin(this.facingYaw), 0, Math.cos(this.facingYaw));
    else if (dir.y < -0.02) {
      const t = -origin.y / dir.y;
      hit = origin.clone().addScaledVector(dir, t);
    }
    const reach = BLINK_RANGE * Math.max(0.6, this.sizeScale);
    if (!hit || Math.hypot(hit.x - this.playerPos.x, hit.z - this.playerPos.z) > reach) {
      hit = this.playerPos.clone().addScaledVector(flat, reach);
    }
    hit.y = 0;
    // Aim near your sealed box and the ring jumps inside it (easier for small hands)
    if (this.lockIndex === L_BOXES && this.boxAt(this.playerPos.x, this.playerPos.z) < 0) {
      BOXES.forEach((c, i) => {
        if (isMyPart(i, this.team) && Math.hypot(hit!.x - c.x, hit!.z - c.z) < 2.3) hit!.set(c.x, 0, c.z);
      });
    }
    // …and near the island in Surya's pool
    if (this.lockIndex === L_SOLIDS) {
      for (const snap of this.solidsCourt.blinkSnaps(this.templeHost())) {
        if (Math.hypot(hit.x - snap.x, hit.z - snap.z) < 2.3) hit.set(snap.x, 0, snap.z);
      }
    }
    this.blinkTarget.copy(hit);
    const far = Math.hypot(hit.x - this.playerPos.x, hit.z - this.playerPos.z) > 0.8;
    this.blinkValid = far && this.canStand(hit.x, hit.z);
    this.blinkBox = this.boxAt(hit.x, hit.z);
  }

  private updateBoxesTrial(
    dt: number,
    elapsed: number,
    input: InputState
  ): { metricText: string; centerPrompt: string; handPose: HumanHandPose } {
    let handPose: HumanHandPose = 'idle';
    let centerPrompt = '';
    const p = this.playerPos;
    const s = this.sizeScale;
    const inCourt = p.z > 7.0;
    const myBox = this.boxAt(p.x, p.z);
    const distStand = Math.hypot(LAMP_STAND.x - p.x, LAMP_STAND.z - p.z);

    // Lamps: in their boxes, carried (they circle your shoulders), or burning on the stand
    let carriedIdx = 0;
    for (let i = 0; i < this.lamps.length; i++) {
      const lamp = this.lamps[i];
      const flicker = 1 + Math.sin(elapsed * 13 + i * 2) * 0.08;
      lamp.children[1].scale.set(1, flicker, 1);
      if (this.lampState[i] === 0) {
        lamp.visible = true;
        lamp.position.set(BOXES[i].x, 0.9, BOXES[i].z);
        lamp.scale.setScalar(1);
      } else if (this.lampState[i] === 1 && !this.lampsMine.has(i)) {
        // A friend is carrying it: only the box's owner can take its lamp, so it floats with them
        const owner = this.coopFriends.find((f) => f.color === partColour(i, this.team));
        lamp.visible = Boolean(owner);
        if (owner) {
          const a = elapsed * 1.6 + i * ((Math.PI * 2) / 3);
          lamp.position.lerp(new THREE.Vector3(owner.x + Math.cos(a) * 0.75, 1.55, owner.z + Math.sin(a) * 0.75), Math.min(1, dt * 10));
          lamp.scale.setScalar(1);
        }
      } else if (this.lampState[i] === 1) {
        lamp.visible = this.lampsMine.has(i);
        if (lamp.visible) {
          const a = elapsed * 1.6 + carriedIdx * ((Math.PI * 2) / 3);
          carriedIdx++;
          const target = new THREE.Vector3(p.x + Math.cos(a) * 0.75 * s, 1.55 * s, p.z + Math.sin(a) * 0.75 * s);
          lamp.position.lerp(target, Math.min(1, dt * 10));
          lamp.scale.setScalar(Math.max(0.5, s));
        }
      } else {
        lamp.visible = true;
        lamp.position.copy(this.lampCupPosition(i));
        lamp.scale.setScalar(1);
      }
    }

    if (myBox >= 0 && this.lampState[myBox] === 0) {
      handPose = 'reach_down';
      if (input.justPressed.has('Space')) {
        this.lampState[myBox] = 1;
        this.lampsMine.add(myBox);
        this.ctx.audio.playPulse(990, 0.2, 'sine');
        this.ctx.notifyCenterToast('YOU HAVE A LAMP! NOW BLINK OUT [F] · NO SEAL WAS BROKEN', 2.2);
      }
    } else if (distStand < 2.0 && this.lampsMine.size > 0 && input.justPressed.has('Space')) {
      for (const i of this.lampsMine) this.lampState[i] = 2;
      this.lampsMine.clear();
      this.ctx.audio.playPulse(792, 0.24, 'sine');
      const left = this.lampState.filter((x) => x !== 2).length;
      if (left === 0) {
        this.solveLock(L_BOXES, 'LOCK VII SOLVED · ALL THREE LAMPS ARE LIT · SURYA’S COURT OPENS (EAST GATE OF THIS COURT)');
        return { metricText: '', centerPrompt: '', handPose };
      }
      this.ctx.notifyCenterToast(`THE LAMP IS LIT ON THE STAND! ${left} MORE TO FIND`, 2.0);
    }

    const has = this.ctx.hasPower('blink');
    if (!inCourt) {
      centerPrompt = 'THE SOUTH GATE IS OPEN · WALK THROUGH IT ↓';
    } else if (myBox >= 0) {
      centerPrompt =
        this.lampState[myBox] === 0
          ? 'INSIDE THE SEALED BOX! PRESS [SPACE] TO TAKE THE LAMP'
          : 'AIM THE GOLDEN RING OUTSIDE THE BOX AND PRESS [F] TO BLINK OUT';
    } else if (this.lampsMine.size > 0) {
      centerPrompt = distStand < 2.0 ? 'PRESS [SPACE] TO PUT YOUR LAMPS ON THE STAND' : 'BRING THE LAMPS TO THE BRASS STAND BY THE GATE';
    } else if (!has) {
      centerPrompt = 'THE LAMPS ARE SEALED IN GLASS BOXES WITH NO DOORS';
    } else if (this.blinkBox >= 0 && !isMyPart(this.blinkBox, this.team)) {
      centerPrompt = `THAT IS THE ${partName(this.blinkBox, this.team)} PLAYER’S BOX · AIM AT YOUR OWN COLOUR`;
    } else if (this.blinkBox >= 0 && this.lampState[this.blinkBox] === 0) {
      centerPrompt = 'THE GOLDEN RING IS INSIDE A BOX · PRESS [F] TO W-BLINK IN!';
    } else if (this.team.size > 1) {
      centerPrompt = `YOUR PART: ${myPartsLabel(BOXES.length, this.team, 'box').toUpperCase()} · AIM THE RING INSIDE IT, THEN PRESS [F]`;
    } else {
      centerPrompt = 'TURN UNTIL THE GOLDEN RING ON THE FLOOR IS INSIDE A BOX, THEN PRESS [F]';
    }
    const placed = this.lampState.filter((x) => x === 2).length;
    const metricText = `LAMPS ON THE STAND: ${placed} / 3 · CARRYING: ${this.lampsMine.size}\nW-BLINK [F]: THE RING SHOWS WHERE YOU WILL LAND`;
    return { metricText, centerPrompt, handPose };
  }

  // ======================= THE TEMPLE EACH FRAME =======================

  private updateTemple(dt: number, elapsed: number): void {
    const host = this.templeHost();
    this.sizeCourt.animate(dt, elapsed, host);
    this.solidsCourt.animate(dt, elapsed, host);
    this.paintParts();
    // (Gates stay open after their trial; all close when the cube seals you in for the breakout.)
    for (let i = 0; i < this.gates.length; i++) {
      const g = this.gates[i];
      // The overhead glass view looks through the south lintel and its sign.
      g.barrier.parent!.visible = !(this.lockIndex === L_FLAT && this.ctx.camera.position.z > 8 && g.centre.z === 9);
      const isOpen = this.wingOpen(i);
      g.open += ((isOpen ? 1 : 0) - g.open) * Math.min(1, dt * 2.5);
      g.mat.uniforms.uTime.value = elapsed;
      g.mat.uniforms.uOpen.value = g.open;
      const near = this.ctx.camera.position.distanceTo(g.centre);
      const fade = THREE.MathUtils.clamp((near - 1.6) / 3.2, 0, 1);
      g.mat.uniforms.uFade.value = fade;
      g.postMat.opacity = Math.max(0.1, fade);
      g.postMat.depthWrite = fade > 0.95;
      (g.label.sprite.material as THREE.SpriteMaterial).opacity = THREE.MathUtils.clamp((near - 3) / 3, 0, 1);
      g.barrier.visible = g.open < 0.98;
      const status =
        this.lockIndex > WINGS[i].opensAt
          ? 'DONE ✓'
          : isOpen
            ? 'OPEN · COME IN'
            : `OPENS AFTER LOCK ${LOCK_NUMERALS[WINGS[i].opensAt - 1]}`;
      if (status !== g.status) {
        g.status = status;
        g.label.draw(WINGS[i].title, status, isOpen);
      }
    }

    const goal = this.objectivePoint();
    this.beacon.visible = goal !== null;
    if (goal) {
      if (this.beacon.position.distanceTo(goal) > 6) this.beacon.position.copy(goal);
      else this.beacon.position.lerp(goal, Math.min(1, dt * 4));
      this.beaconMat.opacity = 0.1 + Math.sin(elapsed * 2.4) * 0.04;
      this.beacon.rotation.y = elapsed * 0.8;
    }

    // The hidden picture: pieces fly together once found
    if (this.pictureSolved && this.pictureCollapse < 1) {
      this.pictureCollapse = Math.min(1, this.pictureCollapse + dt / 1.4);
      this.placeFragments();
      this.fragmentMat.emissiveIntensity = 1.2 + this.pictureCollapse * 1.6;
    } else if (this.pictureSolved) {
      this.fragmentMat.emissiveIntensity = 2.4 + Math.sin(elapsed * 1.8) * 0.4;
    }
  }

  /** Where the beacon of light should stand (null: nowhere). */
  private objectivePoint(): THREE.Vector3 | null {
    const p = this.playerPos;
    const v = (x: number, z: number) => new THREE.Vector3(x, 0, z);
    switch (this.lockIndex) {
      case L_FLAT:
        return null; // The ring and socket are below the glass. No duplicate target on top.
      case L_BLOCK:
        if (p.x < 8) return v(9, 0);
        if (!this.holdingBlock && !this.blockAnim) return v(this.blockMesh.position.x, this.blockMesh.position.z);
        {
          const next = this.holesDone.findIndex((d) => !d);
          return next >= 0 ? v(HOLE_WALL_X - 0.9, HOLE_Z[next]) : null;
        }
      case L_RING:
        if (p.x > -8) return v(-9, 0);
        if (this.ramaState === 0) return this.isTiny() ? v(RING_SPOT.x, RING_SPOT.z) : v(-16.2, -3.5);
        if (this.ramaState === 1 && this.ramaMine) return this.inTinyOnlyPlace(p.x, p.z) ? v(-16.2, -3.5) : v(-17.6, ALTAR.z);
        return null;
      case L_PICTURE:
        return p.z > -8 ? v(0, -9) : null;
      case L_SIZE:
        return this.sizeCourt.objective(this.templeHost());
      case L_SOLIDS:
        return this.solidsCourt.objective(this.templeHost());
      case L_CRYSTAL:
        if (p.x < -9.3) return v(-9.2, -16.5);
        if (p.z < -7.5) return v(0, -7);
        if (this.crystalInWell || this.holdingCrystal) {
          return this.xwAngle > 2.85 ? v(5.2, -2.5) : v(0, -2.5);
        }
        return v(this.crystalGroup.position.x, this.crystalGroup.position.z);
      case L_BOXES: {
        if (p.z < 8) return v(0, 9);
        if (this.lampsMine.size > 0 && this.boxAt(p.x, p.z) < 0) return v(LAMP_STAND.x, LAMP_STAND.z);
        const next = this.lampState.findIndex((st, i) => st === 0 && isMyPart(i, this.team));
        return next >= 0 && this.boxAt(p.x, p.z) < 0 ? v(BOXES[next].x, BOXES[next].z) : null;
      }
      default:
        return null;
    }
  }

  /** A point `dist` in front of the body at height `y` (where held things float); scales with your size. */
  private inFrontOfBody(dist: number, y: number): THREE.Vector3 {
    const s = this.sizeScale;
    return new THREE.Vector3(
      this.playerPos.x + Math.sin(this.facingYaw) * dist * s,
      y * s,
      this.playerPos.z + Math.cos(this.facingYaw) * dist * s
    );
  }

  /** Place the two eye cameras in the human's head, an eye-width apart, looking where it looks. */
  private updateEyes(): void {
    const head = new THREE.Vector3();
    const forward = new THREE.Vector3();
    if (this.perspectiveMode === 'human_pov') {
      head.copy(this.ctx.camera.position);
      this.ctx.camera.getWorldDirection(forward);
    } else {
      if (this.character) this.character.getHeadPosition(head);
      else head.set(this.playerPos.x, 1.98 * this.sizeScale, this.playerPos.z);
      const gazeDown = -0.22;
      forward.set(
        Math.sin(this.facingYaw) * Math.cos(gazeDown),
        Math.sin(gazeDown),
        Math.cos(this.facingYaw) * Math.cos(gazeDown)
      );
    }
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    for (const [eye, side] of [
      [this.leftEye, -1],
      [this.rightEye, 1],
    ] as const) {
      eye.position.copy(head).addScaledVector(right, (side * EYE_SEPARATION * this.sizeScale) / 2).addScaledVector(forward, 0.1 * this.sizeScale);
      eye.lookAt(eye.position.clone().addScaledVector(forward, 10));
    }
  }

  getFocusPoint(): THREE.Vector3 {
    return new THREE.Vector3(this.playerPos.x, 1.7 * this.sizeScale, this.playerPos.z);
  }

  getSenseView(): StereoView {
    return {
      kind: 'stereo',
      title: 'WHAT THE HUMAN SEES · TWO EYES',
      caption: 'Your eyes see depth. Look through the glass to see how a whole body can fit on a flat page.',
      watcherLabel: 'THIRD-PERSON CAMERA · DRAG TO LOOK · [C] FIRST PERSON / HANUMĀN’S VIEW',
      scene: this.ctx.scene,
      leftEye: this.leftEye,
      rightEye: this.rightEye,
      hideWhileRendering: this.character ? [this.character.group, this.humanAvatar.group] : [this.humanAvatar.group],
    };
  }

  /** Co-op: a teammate solved a lock: catch up through each lock transition in order. */
  private applyTeamLock(target: number): void {
    const last = this.meta.lockTitles.length - 1;
    while (this.lockIndex < Math.min(last, target)) {
      this.lockIndex += 1;
      this.enterLock(this.lockIndex);
      this.ctx.audio.playLockChime(Math.min(2, this.lockIndex));
    }
  }

  /** Co-op: one temple for everyone: the same block, ring, picture, crystal, lamps and tesseract. */
  sharedFields(): SharedField[] {
    return [
      // The Seer's H lights up the hidden shape on everyone's screen
      { key: 'hintIntensity', kind: 'max', get: () => this.hintIntensity, set: (v) => (this.hintIntensity = v as number) },
      { key: 'lockIndex', kind: 'lock', get: () => this.lockIndex, set: (v) => this.applyTeamLock(v as number) },
      { key: 'lightSlope', kind: 'any', get: () => this.lightSlope, set: (v) => {
        if (typeof v === 'number' && Number.isFinite(v)) this.lightSlope = tiltLight(v);
      } },
      {
        key: 'ringPos',
        kind: 'any',
        get: () => this.flatRingMesh.position.toArray(),
        set: (v) => this.flatRingMesh.position.fromArray(v as number[]),
      },
      {
        key: 'blockPos',
        kind: 'any',
        get: () => this.blockMesh.position.toArray(),
        set: (v) => {
          if (!this.holdingBlock && !this.blockAnim) this.blockMesh.position.fromArray(v as number[]);
        },
      },
      { key: 'blockOrient', kind: 'any', get: () => this.blockOrient, set: (v) => (this.blockOrient = v as number) },
      { key: 'holesDone', kind: 'max', get: () => [...this.holesDone], set: (v) => (this.holesDone = [...(v as boolean[])]) },
      { key: 'ramaState', kind: 'max', get: () => this.ramaState, set: (v) => (this.ramaState = v as number) },
      {
        key: 'ramaPos',
        kind: 'any',
        get: () => this.ramaRing.position.toArray(),
        set: (v) => {
          if (!this.ramaMine && this.ramaState === 1) this.ramaRing.position.fromArray(v as number[]);
        },
      },
      {
        key: 'crystalPos',
        kind: 'any',
        get: () => this.crystalGroup.position.toArray(),
        set: (v) => this.crystalGroup.position.fromArray(v as number[]),
      },
      { key: 'crystalInWell', kind: 'any', get: () => this.crystalInWell, set: (v) => (this.crystalInWell = v as boolean) },
      { key: 'xwAngle', kind: 'any', get: () => this.xwAngle, set: (v) => (this.xwAngle = v as number) },
      { key: 'lampState', kind: 'max', get: () => [...this.lampState], set: (v) => (this.lampState = [...(v as number[])]) },
      { key: 'tesseractPhase', kind: 'any', get: () => this.tesseractPhase, set: (v) => (this.tesseractPhase = v as number) },
      ...this.sizeCourt.sharedFields(),
      ...this.solidsCourt.sharedFields(),
    ];
  }

  dispose(): void {
    this.disposed = true;
    this.shadow.dispose();
    this.miniFlatworm.dispose();
    if (this.previousEnvironment !== null || this.ctx.scene.environment) {
      this.ctx.scene.environment = this.previousEnvironment;
    }
    this.ctx.scene.fog = this.previousFog;
    if (this.character) {
      // The character shares geometry/materials with the cached template: detach, don't dispose
      this.character.dispose();
      this.root.remove(this.character.group);
    }
    this.ctx.camera.rotation.order = 'XYZ';
    this.ctx.scene.remove(this.root);
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
      const mat = (obj as THREE.Mesh).material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) mat.dispose();
    });
  }
}
