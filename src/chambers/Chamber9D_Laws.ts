import * as THREE from 'three';
import { ChamberUpdateResult, HigherView, InputState, PowerId, STAGE_CATALOG, SharedField } from '../core/types';
import { HumanStage } from './human/HumanStage';
import { clamp01, glowMat, mat, mountains, rock, smooth, textSprite, tree } from './human/WorldKit';
import { FallLaws, RiverFall, cliff, coils } from './human/laws/LawsProps';
import { softDot } from './human/laws/softDot';

/**
 * 9D · THE LAWS OF GAṄGĀ'S FALL. You stay human; now the laws of nature are dials.
 *
 *  I    Light as a feather: turn gravity down (Q) and every jump becomes a leap. Up the rocks.
 *  II   Bend the space: a chasm too wide to leap. Bend space (C) and the far cliff comes to you,
 *       the way a heavy ball bends a trampoline. (Einstein: gravity IS bent space.)
 *  III  Soften Gaṅgā's fall: set gravity and the bend so she spirals gently through Śiva's
 *       coils and lands softly on the dry land, which turns green.
 *  IV   The magnet law: her new river is too wild to wade. At the lodestone, Q / E turn the
 *       strength of magnetism: iron stones rise off the river bed and snap into a path (too strong,
 *       and they clump into one ball).
 *  V    Bend the light: a dark planet hangs between a distant star and a lamp. At the lens stone,
 *       Z / C bend space there, and the starlight curves over the planet into the lamp (too little:
 *       it still hits the planet; too much: it swings past). Astronomers call it gravitational lensing.
 *  BREAKOUT  Stand in her spray: every law at once, and something tiny decides them all (10D).
 */

const PLATEAU = 4.4;
const CHASM_NEAR = -10;
const CHASM_FAR = -32;
const BEND_MAX = 22.4;
const G_MIN = 0.15;
const G_MAX = 2;
const JUMP = 4.9; // a 0.5 m hop at normal gravity, ~3 m at the lowest
const G_ZONE_I: [number, number] = [G_MIN, 0.32];
const G_ZONE_III: [number, number] = [0.3, 0.6];
const K_ZONE_III: [number, number] = [0.45, 0.75];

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
// ---- V: bend the light (far-side coordinates, unbent) ----
/** The beam runs along x at this z and height: from the star (east, in the sky) to the lamp (west). */
const BEAM_Z = -57;
const BEAM_Y = PLATEAU + 3;
const STAR_X = 46;
const LAMP_X = 8.5;
const PLANET_X = 29;
const PLANET_R = 2.2;
/** East of Gaṅgā's falls, well south of the beam: look north and see planet, lamp and the light's arc. */
const LENS_L = new THREE.Vector3(25, PLATEAU, -48);
/** Lens strengths that carry the light over the planet and into the lamp. */
const L_ZONE: [number, number] = [0.46, 0.64];
const BEAM_N = 64;
const LAND_L = new THREE.Vector3(16, PLATEAU, -46);
const SPRAY_L = new THREE.Vector3(13, PLATEAU, -41);

export class Chamber9D_Laws extends HumanStage {
  readonly meta = STAGE_CATALOG[9];

  private g = 1;
  private k = 0;
  private bend = 0;
  private pinned = false;
  private green = 0; // 0..1 the land comes alive
  private greenTarget = 0;
  private tickClock = 0;
  private lastVerdict = 0;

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

  // ---- V: bend the light ----
  private lens = 0;
  private lensBuilt = -1;
  private beam!: THREE.Mesh;
  private beamMat!: THREE.MeshBasicMaterial;
  private photon!: THREE.Sprite;
  private lampFlame!: THREE.Mesh;
  private lampLight!: THREE.PointLight;
  private lampLit = false;
  private lampHold = 0;
  private lensNeedle!: THREE.Mesh;
  private lightGroup = new THREE.Group();
  private beamPts: THREE.Vector3[] = [];
  private beamOutcome: 'planet' | 'lamp' | 'past' = 'planet';
  private lensFraming = 0;
  /** Walls on the far side move with it. */
  private farWalls: { wall: { rect: [number, number, number, number] }; z0: number; z1: number }[] = [];
  private grid!: THREE.LineSegments;
  private gridBase!: Float32Array;
  private river!: RiverFall;
  private landMat!: THREE.MeshStandardMaterial;
  private grass: THREE.Mesh[] = [];
  private landTrees: THREE.Group[] = [];
  private stream!: THREE.Mesh;
  private gNeedle!: THREE.Mesh;
  private kNeedle!: THREE.Mesh;
  private snow!: THREE.Points;
  private snowVel!: Float32Array;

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
      const cap = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.05, 0.2, z1 - z0 + 0.05), mat(0xf8fafc));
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
    const chasmSign = textSprite('THE CHASM · 22 METRES', '#bfdbfe', 3.6, 'too wide to leap, even on the Moon');
    chasmSign.position.set(-6, PLATEAU + 2.6, CHASM_NEAR + 0.6);
    r.add(chasmSign);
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
    this.buildLight();

    // The control platform with its two law dials
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, 0.4, 10), mat(0xa8a29e));
    plat.position.set(CONTROL_L.x, PLATEAU + 0.2, CONTROL_L.z);
    plat.receiveShadow = true;
    this.far.add(plat);
    this.controlFloor = { disc: [CONTROL_L.x, CONTROL_L.z, 1.7] };
    this.floors.push({ disc: this.controlFloor.disc, y: PLATEAU + 0.4 });
    this.gNeedle = this.buildDial(new THREE.Vector3(CONTROL_L.x - 2.6, PLATEAU, CONTROL_L.z - 1.6), 'GRAVITY', G_ZONE_III.map((v) => (v - G_MIN) / (G_MAX - G_MIN)) as [number, number]);
    this.kNeedle = this.buildDial(new THREE.Vector3(CONTROL_L.x + 2.6, PLATEAU, CONTROL_L.z - 1.6), 'BEND OF SPACE', K_ZONE_III);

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
      const t = tree(4.5, 0x7c5a32, 0x5c4026, 'round');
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
    const landSign = textSprite('BHAGĪRATHA’S DRY LAND', '#fde68a', 3.6, 'waiting for the river');
    landSign.position.set(LAND_L.x - 4, PLATEAU + 3.2, LAND_L.z + 10);
    this.far.add(landSign);

    // Gaṅgā falling from the sky through Śiva's coils
    const coilGroup = coils(3.4, 14, 3.2);
    coilGroup.position.set(LAND_L.x, 16, LAND_L.z);
    this.far.add(coilGroup);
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

    this.spots.push({
      pos: new THREE.Vector3(),
      radius: 2.2,
      prompt: () => (this.lockIndex === 2 ? 'Let Gaṅgā fall with these laws' : null),
      use: () => this.commitLaws(),
    });
    this.spots.push({
      pos: new THREE.Vector3(),
      radius: 2.6,
      prompt: () => (this.lockIndex === 5 ? 'Hold SPACE in Gaṅgā’s gentle spray' : null),
    });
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

  /** V: a distant star, a dark planet in the way, a lamp, and the lens stone that bends space. */
  private buildLight(): void {
    const g = this.lightGroup;
    this.far.add(g);
    // The star: a bright golden sun-like orb far to the east, out over the edge of the world
    const starCanvas = document.createElement('canvas');
    starCanvas.width = starCanvas.height = 128;
    const sc = starCanvas.getContext('2d')!;
    const grd = sc.createRadialGradient(64, 64, 4, 64, 64, 64);
    grd.addColorStop(0, 'rgba(255,255,240,1)');
    grd.addColorStop(0.35, 'rgba(255,220,130,0.8)');
    grd.addColorStop(1, 'rgba(255,190,80,0)');
    sc.fillStyle = grd;
    sc.fillRect(0, 0, 128, 128);
    const starGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(starCanvas), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    starGlow.scale.setScalar(7);
    starGlow.position.set(STAR_X, BEAM_Y, BEAM_Z);
    const starCore = new THREE.Mesh(new THREE.SphereGeometry(1.1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff7d6 }));
    starCore.position.copy(starGlow.position);
    g.add(starGlow, starCore);
    // The dark planet, with a thin glowing rim so it shows against the sky
    const planet = new THREE.Mesh(new THREE.SphereGeometry(PLANET_R, 32, 20), new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.9, emissive: 0x0b0a24, emissiveIntensity: 0.6 }));
    planet.position.set(PLANET_X, BEAM_Y, BEAM_Z);
    planet.castShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(PLANET_R + 0.12, 0.06, 8, 48), glowMat(0x818cf8, 0.7));
    rim.position.copy(planet.position);
    g.add(planet, rim);
    // The lamp: a little diya on a stone pillar
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, BEAM_Y - PLATEAU - 0.2, 8), mat(0x78716c));
    pillar.position.set(LAMP_X, PLATEAU + (BEAM_Y - PLATEAU - 0.2) / 2, BEAM_Z);
    pillar.castShadow = true;
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0xb45309));
    bowl.position.set(LAMP_X, BEAM_Y - 0.15, BEAM_Z);
    this.lampFlame = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 10), new THREE.MeshBasicMaterial({ color: 0xffb347 }));
    this.lampFlame.position.set(LAMP_X, BEAM_Y + 0.3, BEAM_Z);
    this.lampFlame.visible = false;
    this.lampLight = new THREE.PointLight(0xffb347, 0, 16, 1.6);
    this.lampLight.position.set(LAMP_X, BEAM_Y + 0.6, BEAM_Z);
    g.add(pillar, bowl, this.lampFlame, this.lampLight);
    const lw = { rect: [LAMP_X - 0.5, LAMP_X + 0.5, BEAM_Z - 0.5, BEAM_Z + 0.5] as [number, number, number, number] };
    this.farWalls.push({ wall: lw, z0: lw.rect[2], z1: lw.rect[3] });
    this.walls.push(lw);
    // The beam of starlight (rebuilt as the lens changes) and a photon running along it
    this.beamMat = new THREE.MeshBasicMaterial({ color: 0xfff1a8, transparent: true, opacity: 0.95 });
    this.beam = new THREE.Mesh(new THREE.BufferGeometry(), this.beamMat);
    g.add(this.beam);
    this.photon = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.photon.scale.setScalar(0.9);
    g.add(this.photon);
    // The lens stone: a pedestal holding a glass disc, with its own dial
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 1.1, 8), mat(0x57534e));
    ped.position.set(LENS_L.x, PLATEAU + 0.55, LENS_L.z);
    ped.castShadow = true;
    const glass = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 8, 32), glowMat(0x7dd3fc, 0.9));
    glass.position.set(LENS_L.x, PLATEAU + 1.75, LENS_L.z);
    const pane = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
    pane.position.copy(glass.position);
    g.add(ped, glass, pane);
    const pw = { rect: [LENS_L.x - 0.6, LENS_L.x + 0.6, LENS_L.z - 0.6, LENS_L.z + 0.6] as [number, number, number, number] };
    this.farWalls.push({ wall: pw, z0: pw.rect[2], z1: pw.rect[3] });
    this.walls.push(pw);
    // Beside and a little behind you as you look north, so it never hides the planet
    this.lensNeedle = this.buildDial(new THREE.Vector3(LENS_L.x - 2.6, PLATEAU, LENS_L.z + 2.0), 'LENS · BENT SPACE', L_ZONE);
    const sign = textSprite('A LAMP NO LIGHT CAN REACH', '#fde68a', 3.8, 'a dark planet is in the way');
    sign.position.set(LAMP_X + 4, PLATEAU + 5.6, BEAM_Z - 1);
    g.add(sign);
    g.visible = false;
    this.rebuildBeam();
  }

  /** The starlight's path for the current lens: a straight line bowed upward by bent space. */
  private rebuildBeam(): void {
    const s = this.lens;
    const H = 6 * s; // how high bent space lifts the light over the planet
    const E = 20 * Math.max(0, s - L_ZONE[1]); // too much bend: it swings up past the lamp
    const pts: THREE.Vector3[] = [];
    this.beamOutcome = E > 0.8 ? 'past' : 'lamp';
    const end = this.beamOutcome === 'past' ? 1.18 : 1;
    for (let k = 0; k <= BEAM_N; k++) {
      const u = (k / BEAM_N) * end;
      const x = STAR_X + (LAMP_X - STAR_X) * u;
      const y = BEAM_Y + H * Math.sin(Math.PI * Math.min(1, u)) + E * u;
      const p = new THREE.Vector3(x, y, BEAM_Z);
      // Blocked: the light ends where it meets the planet
      if (Math.hypot(x - PLANET_X, y - BEAM_Y) < PLANET_R + 0.12) {
        this.beamOutcome = 'planet';
        pts.push(p);
        break;
      }
      pts.push(p);
    }
    this.beamPts = pts;
    this.beam.geometry.dispose();
    this.beam.geometry = pts.length > 1 ? new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 96, 0.11, 6, false) : new THREE.BufferGeometry();
    this.lensBuilt = s;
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
    if (lock === 0) {
      this.ctx.grantPower('law');
      this.tellOnce([
        'High in the Himālaya the laws of nature are dials. Gravity is normal now, so you can only hop a little, and those rocks are far too high.',
        'Hold Q to turn gravity DOWN, then press SPACE to jump. On the Moon gravity is six times weaker, and astronauts bounce like kangaroos!',
      ]);
    } else if (lock === 1) {
      this.setCheckpoint(new THREE.Vector3(0, PLATEAU, -4), 0);
      this.ctx.narrate([
        'A chasm, far too wide to leap, even with gravity as weak as a feather. But there is another law you can change: how much space bends.',
        'Walk to the edge and hold C. Watch the grid: space sags like a trampoline, and the far cliff slides toward you. Einstein found that gravity is really just space bending like this.',
      ]);
    } else if (lock === 2) {
      this.setCheckpoint(this.farPoint(CONTROL_L).setY(PLATEAU + 0.4), 0);
      this.ctx.narrate([
        'Look up! Gaṅgā is falling from beyond the sky, hard enough to crack mountains. Śiva waits beneath, and His coils can slow her, if the laws are right.',
        'Stand on the stone platform. Make gravity gentle (Q / E) and bend space so she spirals through the coils (Z / C). Both needles in the green, then SPACE.',
      ]);
    } else if (lock === 3) {
      this.ctx.narrate([
        'Gaṅgā has made a wild new river, and her spray is far too strong to wade through. But look: iron stones lie on the river bed.',
        'Stand at the lodestone. Here Q / E turn the MAGNET law: how hard magnets pull on iron. Magnets pull iron everywhere in our world; how strongly they pull is a law of nature (scientists call it electromagnetism), and here it is a dial.',
      ]);
    } else if (lock === 4) {
      this.setCheckpoint(this.farPoint(new THREE.Vector3(CH_X1 + 2, PLATEAU, CROSS_Z)), Math.PI);
      this.ctx.narrate([
        'Look north-east: a star is shining toward an old lamp, but a dark planet hangs right in the way. Light travels in straight lines… doesn’t it?',
        'Walk to the lens stone. Here Z / C bend space itself, and bent space bends light too. Bend it until the starlight curves over the planet and into the lamp.',
      ]);
    } else if (lock === 5) {
      this.ctx.narrate(['The lamp is lit by starlight that went around a planet! Now walk into the green where Gaṅgā lands, and hold SPACE.']);
    }
  }

  /** A far-side point (given unbent) where it is now. */
  private farPoint(p: THREE.Vector3): THREE.Vector3 {
    return new THREE.Vector3(p.x, p.y, p.z + this.bend);
  }

  private commitLaws(): void {
    const gOk = this.g >= G_ZONE_III[0] && this.g <= G_ZONE_III[1];
    const kOk = this.k >= K_ZONE_III[0] && this.k <= K_ZONE_III[1];
    if (gOk && kOk) {
      this.greenTarget = 1;
      this.ctx.audio.playBreakoutRiser(9);
      this.ctx.notifyCenterToast('✦ SHE SPIRALS DOWN GENTLY ✦', 2.2);
      this.solve(2);
      return;
    }
    this.ctx.audio.playErrorThud();
    let why: string;
    let short: string;
    if (this.g > G_ZONE_III[1]) {
      why = 'Too strong! She smashes down so hard the splash would wash the land away. Turn gravity down a little (Q).';
      short = 'TOO STRONG: SHE WOULD SMASH THE LAND · Q';
    } else if (this.g < G_ZONE_III[0]) {
      why = 'Too weak! She floats up as mist and drifts away before she reaches the land. Turn gravity up a little (E).';
      short = 'TOO WEAK: SHE FLOATS AWAY AS MIST · E';
    } else if (this.k < K_ZONE_III[0]) {
      why = 'Space isn’t bent enough. She misses Śiva’s coils and falls straight down. Bend it more (C).';
      short = 'NOT BENT ENOUGH: SHE MISSES THE COILS · C';
    } else {
      why = 'Space is bent too much! She circles round and round in the coils and never comes out. Bend it less (Z).';
      short = 'BENT TOO MUCH: SHE CIRCLES FOREVER · Z';
    }
    this.ctx.narrate([why]);
    this.ctx.notifyCenterToast(short, 3);
  }

  // ───────────── per frame ─────────────

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const active: PowerId[] = [];
    // The law dials (at the lodestone, Q / E turn the magnet law instead of gravity)
    const atLode = this.lockIndex === 3 && this.near(this.farPoint(LODE_L), 2.4);
    const gDown = this.held(input, 'KeyQ');
    const gUp = this.held(input, 'KeyE');
    if (gDown !== gUp) {
      if (atLode) this.m = clamp01(this.m + (gUp ? 1 : -1) * 0.3 * dt);
      else this.g = THREE.MathUtils.clamp(this.g + (gUp ? 1 : -1) * 0.55 * dt, G_MIN, G_MAX);
      active.push('law');
    }
    const kLess = this.held(input, 'KeyZ');
    const kMore = this.held(input, 'KeyC');
    const atLens = this.lockIndex === 4 && this.near(this.farPoint(LENS_L), 2.6);
    if (atLens) {
      // Step the camera back and level, so the whole arc of light is in view
      this.camPitch += (0.12 - this.camPitch) * Math.min(1, dt * 2);
      this.camDist += (11 - this.camDist) * Math.min(1, dt * 2);
      // The first time here, turn gently to face between the lamp and the planet
      if (this.lensFraming < 1.4) {
        this.lensFraming += dt;
        const look = this.farPoint(new THREE.Vector3((LAMP_X + PLANET_X) / 2, PLATEAU, BEAM_Z));
        const want = Math.atan2(-(look.x - this.pos.x), -(look.z - this.pos.z));
        const d = Math.atan2(Math.sin(want - this.camYaw), Math.cos(want - this.camYaw));
        this.camYaw += d * Math.min(1, dt * 3);
      }
    }
    if (kLess !== kMore) {
      if (atLens) this.lens = clamp01(this.lens + (kMore ? 1 : -1) * 0.22 * dt);
      else this.k = clamp01(this.k + (kMore ? 1 : -1) * 0.3 * dt);
      active.push('law');
    }
    if (active.length) {
      this.tickClock -= dt;
      if (this.tickClock <= 0) {
        this.tickClock = 0.14;
        this.ctx.audio.playPulse(220 + (gDown !== gUp ? (atLode ? this.m * 440 : this.g * 220) : (atLens ? this.lens : this.k) * 440), 0.04, 'sine');
      }
    }
    this.gravity = 24 * this.g;
    this.jumpSpeed = JUMP;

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
    this.spots[0].pos.copy(this.farPoint(CONTROL_L));
    this.spots[1].pos.copy(this.farPoint(SPRAY_L));
    this.updateGrid(t);

    this.green += (this.greenTarget - this.green) * Math.min(1, dt * 0.5);
    this.animateLand(dt, t);
    this.animateIron(dt, t);
    this.animateLight(dt, t);
    this.river.update(dt, this.lawsForRiver());
    this.animateSnow(dt);
    const gNorm = (this.g - G_MIN) / (G_MAX - G_MIN);
    this.gNeedle.rotation.z = Math.PI / 2 - gNorm * Math.PI;
    this.kNeedle.rotation.z = Math.PI / 2 - this.k * Math.PI;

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
        const gap = Math.max(0, CHASM_FAR + this.bend - CHASM_NEAR) * -1;
        prompt = this.bend >= 22 ? 'THE CLIFFS TOUCH! WALK ACROSS' : `HOLD C TO BEND SPACE · GAP ${gap.toFixed(1)} M`;
        strain = this.k * 0.25;
      }
    } else if (this.lockIndex === 2) {
      const gOk = this.g >= G_ZONE_III[0] && this.g <= G_ZONE_III[1];
      const kOk = this.k >= K_ZONE_III[0] && this.k <= K_ZONE_III[1];
      if (this.near(this.farPoint(CONTROL_L), 2.2)) prompt = `GRAVITY ${gOk ? '✓' : '✗'} · BEND ${kOk ? '✓' : '✗'} · ${gOk && kOk ? 'PRESS SPACE!' : 'GET BOTH NEEDLES IN THE GREEN'}`;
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
      // The lamp lights once the light has reached it for a moment
      this.lampHold = this.beamOutcome === 'lamp' ? this.lampHold + dt : 0;
      if (this.lampHold > 0.8 && !this.lampLit) {
        this.lampLit = true;
        this.ctx.audio.playBreakoutRiser(9);
        this.ctx.notifyCenterToast('✦ STARLIGHT AROUND A PLANET: THE LAMP IS LIT ✦', 2.2);
      }
      if (this.lampLit) this.solve(4);
      else if (atLens) {
        prompt = `LENS ${Math.round(this.lens * 100)}% · ${
          this.beamOutcome === 'planet'
            ? this.lens < 0.05 ? 'HOLD C TO BEND SPACE' : 'NOT ENOUGH: IT STILL HITS THE PLANET · MORE (C)'
            : this.beamOutcome === 'past' ? 'TOO MUCH: IT SWINGS PAST THE LAMP · LESS (Z)' : 'IT CURVES INTO THE LAMP!'
        }`;
      } else if (this.near(this.farPoint(new THREE.Vector3(LAMP_X, PLATEAU, BEAM_Z)), 6)) prompt = 'THE LAMP IS DARK · GO TO THE LENS STONE (THE GLASS RING)';
      strain = this.lens * 0.2;
    } else if (this.lockIndex === 5) {
      const k = this.holdToFinish(dt, input, this.farPoint(SPRAY_L), 2.6, 3, 5);
      warp = k * 0.85;
      strain = k * 0.4;
      if (k > 0) prompt = `EVERY LAW AT ONCE… ${Math.round(k * 100)}%`;
    }

    const metric =
      `GRAVITY ${dialBar((this.g - G_MIN) / (G_MAX - G_MIN))} ${this.g.toFixed(2)}× (EARTH = 1×)\n` +
      `BEND OF SPACE ${dialBar(this.k)} ${Math.round(this.k * 100)}%` +
      (this.lockIndex >= 3 ? `\nMAGNET LAW ${dialBar(this.m)} ${Math.round(this.m * 100)}%` : '') +
      (this.lockIndex >= 4 ? `\nLENS (BENT SPACE) ${dialBar(this.lens)} ${Math.round(this.lens * 100)}%` : '');
    return { metricText: metric, centerPrompt: prompt, warpPulse: warp, strainLevel: strain, activePowers: active };
  }

  /** What Gaṅgā obeys: the dials, until she has landed gently (then she stays gentle). */
  private lawsForRiver(): FallLaws {
    if (this.lockIndex >= 3) return { g: 0.45, k: 0.6 };
    return { g: this.g, k: this.k };
  }

  private updateGrid(t: number): void {
    const show = !this.pinned;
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
        c.scale.setScalar(0.6 + 0.4 * k);
      });
    });
    this.stream.scale.set(1, Math.max(0.01, k), 1);
  }

  private animateLight(dt: number, t: number): void {
    this.lightGroup.visible = this.lockIndex >= 4;
    if (!this.lightGroup.visible) return;
    if (Math.abs(this.lens - this.lensBuilt) > 0.004) this.rebuildBeam();
    this.lensNeedle.rotation.z = Math.PI / 2 - this.lens * Math.PI;
    this.beamMat.color.setHex(this.beamOutcome === 'lamp' ? 0xfff1a8 : this.beamOutcome === 'planet' ? 0xfca5a5 : 0xfde68a);
    this.beamMat.opacity = 0.75 + Math.sin(t * 6) * 0.15;
    // A photon runs along the light
    if (this.beamPts.length > 1) {
      const u = (t * 0.45) % 1;
      const f = u * (this.beamPts.length - 1);
      const a = this.beamPts[Math.floor(f)];
      const b = this.beamPts[Math.min(this.beamPts.length - 1, Math.floor(f) + 1)];
      this.photon.position.lerpVectors(a, b, f - Math.floor(f));
    }
    const lit = this.lampLit || this.lockIndex >= 5;
    this.lampFlame.visible = lit;
    this.lampFlame.scale.set(1, 1 + Math.sin(t * 12) * 0.12, 1);
    this.lampLight.intensity = lit ? 18 + Math.sin(t * 9) * 3 : 0;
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
    this.snow.position.set(this.pos.x, this.pos.y, this.pos.z);
  }

  protected objective(): THREE.Vector3 | null {
    if (this.lockIndex === 0) {
      if (this.pos.y < 1) return new THREE.Vector3(-5.8, 1.6, 2.2);
      if (this.pos.y < 2.5) return new THREE.Vector3(-3, 3.0, 1.5);
      return new THREE.Vector3(-3, PLATEAU, -2);
    }
    if (this.lockIndex === 1) return this.bend >= 22 ? this.farPoint(new THREE.Vector3(0, PLATEAU, CHASM_FAR - 2)) : new THREE.Vector3(0, PLATEAU, CHASM_NEAR + 1.2);
    if (this.lockIndex === 2) return this.farPoint(CONTROL_L);
    if (this.lockIndex === 3) return this.ironPath() ? this.farPoint(new THREE.Vector3(CH_X1 + 1.6, PLATEAU, CROSS_Z)) : this.farPoint(LODE_L).setZ(this.farPoint(LODE_L).z + 1.4);
    if (this.lockIndex === 4) return this.farPoint(LENS_L).setZ(this.farPoint(LENS_L).z + 1.5);
    return this.farPoint(SPRAY_L);
  }

  protected hints(): string[] {
    return [
      'Hold Q until gravity is very low (0.3× or less). Walk to the low rock and press SPACE to leap up. Rock to rock, then up onto the cliff.',
      'Walk to the edge of the chasm and hold C until the far cliff touches yours (the bend dial all the way up). Then walk across.',
      'On the stone platform: gravity between 0.30× and 0.60× (Q / E) and the bend between 45% and 75% (Z / C). Then press SPACE.',
      'Stand right next to the lodestone (the red horseshoe magnet). Hold E until the magnet dial’s needle is in the green (about half): the iron stones rise into a line. Too far and they clump; then hold Q. Walk across on them.',
      'On the east bank, walk north to the lens stone (a glass ring on a pedestal) and look north at the planet. Hold C until the lens dial’s needle is in the green (about half): the starlight arcs over the planet into the lamp. Too far? Hold Z.',
      'Walk onto the green land where the water lands and hold SPACE.',
    ];
  }

  protected resetLockState(): void {
    if (this.lockIndex === 0) this.g = 1;
    if (this.lockIndex === 1) this.k = 0;
    if (this.lockIndex === 3) this.m = 0;
    if (this.lockIndex === 4) {
      this.lens = 0;
      this.lampHold = 0;
    }
  }

  protected stageShared(): SharedField[] {
    return [
      { key: 'g', kind: 'any', get: () => Math.round(this.g * 100) / 100, set: (v) => (this.g = Number(v)) },
      { key: 'k', kind: 'any', get: () => Math.round(this.k * 200) / 200, set: (v) => (this.k = Number(v)) },
      { key: 'pinned', kind: 'max', get: () => (this.pinned ? 1 : 0), set: (v) => (this.pinned = this.pinned || Number(v) > 0) },
      { key: 'green', kind: 'max', get: () => this.greenTarget, set: (v) => (this.greenTarget = Math.max(this.greenTarget, Number(v))) },
      { key: 'magnet', kind: 'any', get: () => Math.round(this.m * 200) / 200, set: (v) => (this.m = Number(v)) },
      { key: 'lens', kind: 'any', get: () => Math.round(this.lens * 200) / 200, set: (v) => (this.lens = Number(v)) },
      { key: 'lamp', kind: 'max', get: () => (this.lampLit ? 1 : 0), set: (v) => (this.lampLit = this.lampLit || Number(v) > 0) },
    ];
  }

  teamPart(): string | null {
    if (this.lockIndex === 0) return 'Turn gravity down (Q) and leap up the rocks. The dial is shared: tell your friends!';
    if (this.lockIndex === 1) return this.team.rank === 0 ? 'Bend space (C) to bring the far cliff close.' : 'Walk across when the cliffs touch.';
    if (this.lockIndex === 2) return this.team.rank === 0 ? 'GRAVITY dial (Q / E): get its needle in the green.' : 'BEND dial (Z / C): get its needle in the green.';
    if (this.lockIndex === 3) return this.team.rank === 0 ? 'At the lodestone, turn the MAGNET law (Q / E) until the iron lines up.' : 'Cross on the iron stones, and call out if they start to clump!';
    if (this.lockIndex === 4) return this.team.rank === 0 ? 'At the lens stone, bend space (Z / C) to curve the starlight.' : 'Stand by the lamp and call out: does the light hit the planet, miss, or reach the lamp?';
    return null;
  }

  drawHigherView(c: CanvasRenderingContext2D, w: number, h: number, t: number): HigherView {
    c.font = '10px "JetBrains Mono", monospace';
    const zones = this.lockIndex === 0 ? { g: G_ZONE_I, k: null } : this.lockIndex === 1 ? { g: null, k: [0.98, 1] as [number, number] } : this.lockIndex === 2 ? { g: G_ZONE_III, k: K_ZONE_III } : { g: null, k: null };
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
    const gn = (this.g - G_MIN) / (G_MAX - G_MIN);
    const gz = zones.g ? ([(zones.g[0] - G_MIN) / (G_MAX - G_MIN), (zones.g[1] - G_MIN) / (G_MAX - G_MIN)] as [number, number]) : null;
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
    if (this.lockIndex === 4) {
      dial(w * 0.73, 52, 'LENS', this.lens, L_ZONE, `${Math.round(this.lens * 100)}%`);
      // Side view: star (right), the dark planet, the lamp (left), and the light's path
      const top = 100;
      const bottom = h - 12;
      const sx = (x: number) => 14 + ((STAR_X - x) / (STAR_X - LAMP_X)) * (w - 40);
      const sy = (y: number) => bottom - 14 - (y - BEAM_Y) * 8;
      const px = sx(PLANET_X);
      c.fillStyle = '#312e81';
      c.beginPath();
      c.arc(px, sy(BEAM_Y), PLANET_R * 8, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#818cf8';
      c.lineWidth = 1.5;
      c.stroke();
      c.fillStyle = '#fde68a';
      c.shadowColor = '#fbbf24';
      c.shadowBlur = 12;
      c.beginPath();
      c.arc(sx(STAR_X), sy(BEAM_Y), 6, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;
      const lit = this.lampLit || this.beamOutcome === 'lamp';
      c.fillStyle = lit ? '#fb923c' : '#57534e';
      c.fillRect(sx(LAMP_X) - 4, sy(BEAM_Y) - 4, 8, 12);
      c.strokeStyle = this.beamOutcome === 'lamp' ? '#fff1a8' : this.beamOutcome === 'planet' ? '#fca5a5' : '#fde68a';
      c.lineWidth = 2;
      c.beginPath();
      this.beamPts.forEach((p, i) => {
        const x = sx(p.x);
        const y = Math.max(top, sy(p.y));
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      });
      c.stroke();
      c.fillStyle = '#e2e8f0';
      c.fillText('STAR', sx(STAR_X) - 30, sy(BEAM_Y) + 18);
      c.fillText('LAMP', sx(LAMP_X) - 4, sy(BEAM_Y) + 22);
      c.fillStyle = this.beamOutcome === 'lamp' ? '#4ade80' : '#f87171';
      c.fillText(this.beamOutcome === 'lamp' ? 'INTO THE LAMP!' : this.beamOutcome === 'planet' ? 'HITS THE PLANET' : 'SWINGS PAST', w / 2 - 36, top + 2);
      return { title: 'THE VIEW FROM 10D', tag: 'LAWS ARE DIALS', caption: 'Bent space bends light. Astronomers see starlight curve around heavy galaxies: gravitational lensing.' };
    }
    dial(w * 0.73, 52, 'BEND', this.k, zones.k, `${Math.round(this.k * 100)}%`);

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

    const captions = [
      'From 10D, gravity is just one dial among many. Turn it down, and every jump becomes a leap.',
      'Bending space pulls far places near. A heavy ball on a trampoline does the same: that is gravity.',
      'Gentle gravity, the right bend: she spirals through the coils and lands softly.',
      'Magnets pull iron. How hard? That is a law of nature, and here it is a dial.',
      'Bent space bends light. Astronomers see starlight curve around heavy galaxies: gravitational lensing.',
      'What decides the dials? Something tiny, curled up inside every point. Next: 10D.',
    ];
    return { title: 'THE VIEW FROM 10D', tag: 'LAWS ARE DIALS', caption: captions[Math.min(5, this.lockIndex)] };
  }
}

function dialBar(v: number): string {
  const n = 10;
  const i = Math.round(clamp01(v) * (n - 1));
  let s = '';
  for (let k = 0; k < n; k++) s += k === i ? '●' : '━';
  return s;
}
