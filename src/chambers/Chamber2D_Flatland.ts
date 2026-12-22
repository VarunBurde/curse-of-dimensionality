import * as THREE from 'three';
import {
  ChamberContext,
  ChamberController,
  ChamberUpdateResult,
  EyeStripView,
  InputState,
  PowerId,
  STAGE_CATALOG,
  SharedField,
} from '../core/types';
import {
  evaluate3DTorusOnPlane,
  isTorusBridgeConnected,
  slice3DSphereWithPlane,
} from '../core/mathND';
import { createBlueprintFloorMaterial } from '../shaders/blueprintShaders';
import { ProjectionBeam } from '../entities/ProjectionBeam';
import { Human3DAvatar } from '../entities/DimensionalBeings';
import { PaperPal } from '../entities/FriendlyCreatures';
import {
  createBeachBall,
  createDonut,
  createRainbowArch,
  graphPaperTexture,
  ToyVisitor,
} from '../entities/FlatlandToys';
import { DeskStudio } from '../render/DeskStudio';
import { loadPBRSet } from '../render/Environment';
import { FlatHost, FlatPage, PAPER } from './flatland/FlatTrial';
import { SOLO, TeamInfo } from '../core/TeamParts';
import { VisitorGuess } from './flatland/VisitorGuess';
import { ShadowDoors } from './flatland/ShadowDoors';
import { GangaDrops } from './flatland/GangaDrops';
import { MirrorKey } from './flatland/MirrorKey';
import { FlatlandEye } from './flatland/FlatlandEye';
import { LongestThread } from './flatland/LongestThread';
import { OneSidedPage } from './flatland/OneSidedPage';
import {
  castFlatlandEye,
  createEyeResult,
  flatBox,
  flatDisk,
  FlatShape,
  rgbFromHex,
} from '../core/FlatlandOptics';

const EYE_RAYS = 180;
const EYE_FOV = (150 * Math.PI) / 180;
const FAN_LENGTH = 8.5;

/**
 * The Flatland storybook: ten pages, each a puzzle. The original three (the donut bridge,
 * the arch over the vault, the sphere that lifts you out) are pages 2, 5 and 10.
 */
const PAGES = ['visit', 'torus', 'shadow', 'eye', 'arch', 'drops', 'thread', 'mirror', 'mobius', 'sphere'] as const;
type PageId = (typeof PAGES)[number];
const OLD_PAGE_START: Partial<Record<PageId, [number, number]>> = {
  torus: [-5.5, 0],
  arch: [-4.8, 0],
  sphere: [-2.6, 0],
};
const HOP_PAGES: readonly PageId[] = ['drops', 'mirror'];
const HOP_DIST = 2.3;
const HOP_TIME = 0.7;
const TURN_TIME = 1.1;

export class Chamber2D_Flatland implements ChamberController {
  readonly meta = STAGE_CATALOG[2];
  /** A real desk, real toys, real light. */
  readonly realisticOutput = true;

  private ctx!: ChamberContext;
  private root = new THREE.Group();
  private floorMat!: THREE.ShaderMaterial;

  // Articulated Bioluminescent 2D Planarian Flatworm Hero!
  /** The one-eyed paper creature you play (same interface the old flatworm had). */
  private flatworm!: PaperPal;
  private higherSelf = new Human3DAvatar(1.42, 0x34f4d5, 0x326677);
  private beam = new ProjectionBeam(0x0b7884);
  private hoverHeight = 2.8;
  private studio!: DeskStudio;
  /** The paper world: whole sheet, or (Lock I) two halves with a cut between them. */
  private paperWhole!: THREE.Mesh;
  private paperSplit = new THREE.Group();
  private motes!: THREE.Points;

  private lock1Group = new THREE.Group();
  private lock2Group = new THREE.Group();
  private lock3Group = new THREE.Group();

  // Lock 1: 3D Tilted Torus cross-section cells & unseen overhead ghost torus
  private torusSliceCells: THREE.Mesh[] = [];
  /** A donut standing on its edge, poking through the paper. */
  private torusHolo!: ToyVisitor;
  private torusZ = 0.0; // -2.8 .. +2.8; near ±2.18 the two circle slices fuse into a bridge!
  private lock1Beacon!: THREE.Group;

  // Lock 2: Sealed 4-wall obsidian vault + overhead 3D Hollow Arch footprints + trapped key
  private archFootA!: THREE.Group;
  private archFootB!: THREE.Group;
  /** A wooden rainbow arch: two feet on the paper, joined through the 3rd dimension. */
  private archHolo!: ToyVisitor;
  private archAngle = 0.0;
  private vaultKeyGroup!: THREE.Group;
  private keyExtracted = false;
  private lock2Socket!: THREE.Group;

  // Lock 3: Sealed obsidian room + Descending 3D Golden Sphere slicing z=0
  private sphereSliceDisk!: THREE.Mesh;
  private sphereSliceRim!: THREE.Mesh;
  private sphereRippleRing!: THREE.Mesh;
  /** A beach ball sinking into and rising out of the paper. */
  private sphereHolo!: ToyVisitor;
  private sphereZ = 3.2;
  private latchProgress = 0;
  private breakoutTimer = 0;

  private lockIndex = 0;
  private playerPos = new THREE.Vector2(-7.6, -2.4);

  // ---- Storybook pages, Trivikrama's Hop, and the page turn ----
  private trials: Partial<Record<PageId, FlatPage>> = {};
  private host!: FlatHost;
  private hopping = false;
  private hopT = 0;
  private hopFrom = new THREE.Vector2();
  private hopTo = new THREE.Vector2();
  private pageTurnT = 0;
  private turnPivot = new THREE.Group();
  /** The page whose things are on the paper (changes when the turning sheet lands). */
  private shownPage = -1;
  // ---- Co-op ----
  private team: TeamInfo = SOLO;
  private friends: { x: number; z: number }[] = [];
  private hintIntensity = 0;

  // ---- Two Eyes: the flatworm's 1D retina + the 3D Watcher's orbitable view ----
  private eyeResult = createEyeResult(EYE_RAYS);
  private sightFan!: THREE.Mesh;
  private sightEdges!: THREE.LineSegments;
  private camYaw = 0;
  private camPitch = 0.9;
  private readonly camDist = 21;
  // Latest geometry of what currently cuts through Flatland (read by the eye)
  private bridgeConnected = false;
  private footA = new THREE.Vector2();
  private footB = new THREE.Vector2();
  private sphereSliceR = 0;
  private sphereRising = false;

  // Torus parameters (generously overlaps chasm lips at x = ±2.45 when |torusZ| is in [1.45, 2.75])
  private readonly torusMajorR = 2.55;
  private readonly torusMinorR = 1.12;
  private readonly torusTiltX = Math.PI * 0.5;
  private readonly chasmHalfWidth = 2.45;

  enter(ctx: ChamberContext): void {
    this.ctx = ctx;
    this.root = new THREE.Group();
    this.lockIndex = 0;
    this.playerPos.set(-7.6, -2.4);
    this.hopping = false;
    this.hopT = 0;
    this.pageTurnT = 0;
    this.shownPage = -1;
    this.torusZ = 0.0;
    this.archAngle = 0.25;
    this.keyExtracted = false;
    this.sphereZ = 3.2;
    this.latchProgress = 0;
    this.breakoutTimer = 0;
    this.hintIntensity = 0;

    // The main view is the 3D WATCHER looking down at Flatland at an angle, so the visitors
    // that pass through the flat world are visible as whole shapes. Drag to orbit.
    this.camYaw = 0;
    this.camPitch = 0.9;
    this.applyWatcherCamera();

    // (Low: the desk studio below brings its own key, lamp and sky; more than this burns the paper white)
    this.root.add(new THREE.AmbientLight(0xdbeafe, 0.2));
    const overheadLight = new THREE.DirectionalLight(0xffe082, 0.3);
    overheadLight.position.set(2, 16, 3);
    this.root.add(overheadLight);
    const aquaFill = new THREE.PointLight(0x38f9d7, 1.5, 26);
    aquaFill.position.set(-5, 8, -4);
    this.root.add(aquaFill);

    // Golden-ratio etched obsidian blueprint floor
    this.floorMat = createBlueprintFloorMaterial();
    // Slightly translucent world-sheet: the parts of visitors BELOW Flatland show through dimly
    this.floorMat.transparent = true;
    this.floorMat.uniforms.uAlpha.value = 0.8;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.renderOrder = -1;
    floor.visible = false; // its uniforms still drive nothing visible; the paper below replaces it
    this.root.add(floor);

    // ---- The paper world on a child's desk ----
    this.studio = new DeskStudio(ctx.scene, ctx.renderer, {
      deskY: -5,
      lampPosition: new THREE.Vector3(-15, -5, -12.5),
      duckPosition: new THREE.Vector3(-15.5, -5, -4),
      keyLightPosition: new THREE.Vector3(-9, 30, 16),
    });
    this.root.add(this.studio.group);
    this.buildPaperWorld();

    // ---- Articulated Bioluminescent 2D Planarian Flatworm Hero ----
    this.flatworm = new PaperPal(1.55, this.playerPos.x, this.playerPos.y);
    this.higherSelf.projectTraveller();
    this.root.add(this.flatworm.group, this.higherSelf.group, this.beam.group);

    // Soft floating bioluminescent blueprint motes just above the plane
    const motePts: number[] = [];
    for (let i = 0; i < 160; i++) {
      motePts.push(
        (Math.random() - 0.5) * 20,
        0.25 + Math.random() * 1.4,
        (Math.random() - 0.5) * 16
      );
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.Float32BufferAttribute(motePts, 3));
    this.motes = new THREE.Points(
      moteGeo,
      new THREE.PointsMaterial({
        color: 0xfde68a,
        size: 0.09,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.motes.visible = false;
    this.root.add(this.motes);

    this.buildLock1();
    this.buildLock2();
    this.buildLock3();
    this.buildSightFan();

    this.trials = {
      visit: new VisitorGuess(),
      shadow: new ShadowDoors(),
      eye: new FlatlandEye(),
      drops: new GangaDrops(),
      thread: new LongestThread(),
      mirror: new MirrorKey(),
      mobius: new OneSidedPage(),
    };
    for (const t of Object.values(this.trials)) this.root.add(t.group);
    const self = this;
    this.host = {
      ctx,
      player: this.playerPos,
      get heading() {
        return self.flatworm.getHeading();
      },
      get hopping() {
        return self.hopping;
      },
      get hopT() {
        return self.hopT;
      },
      get hintIntensity() {
        return self.hintIntensity;
      },
      get team() {
        return self.team;
      },
      get friends() {
        return self.friends;
      },
    } as FlatHost;
    this.buildTurnSheet();

    this.showPage();
    ctx.scene.add(this.root);
    ctx.audio.setDimensionAmbience(2);
  }

  private buildLock1(): void {
    this.lock1Group = new THREE.Group();

    // Impassable 2D Chasm spanning x in [-chasmHalfWidth, +chasmHalfWidth]
    // (The chasm itself is a strip with no world in it: the floor shader makes it see-through.)

    // Glowing architectural gold border rails along chasm edges
    for (const edgeX of [-this.chasmHalfWidth, this.chasmHalfWidth]) {
      const border = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.04, 15),
        new THREE.MeshStandardMaterial({ color: 0x8a7a63, roughness: 0.9 })
      );
      border.position.set(edgeX, 0.0, 0);
      border.castShadow = true;
      const glow = new THREE.Mesh(
        new THREE.PlaneGeometry(0.45, 16),
        new THREE.MeshBasicMaterial({
          color: 0xf5c451,
          transparent: true,
          opacity: 0.1,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.set(edgeX, 0.03, 0);
      glow.visible = false;
      this.lock1Group.add(border, glow);
    }

    // Discretized luminous hexagonal crystalline Z=0 cross-section tiles of the unseen 3D Vertical Torus
    this.torusSliceCells = [];
    const cellGeo = new THREE.CylinderGeometry(0.24, 0.27, 0.12, 6);
    for (let ix = -8; ix <= 8; ix++) {
      for (let iz = -5; iz <= 5; iz++) {
        const mat = new THREE.MeshStandardMaterial({
          color: 0xf5c451,
          emissive: 0xd97706,
          emissiveIntensity: 0.65,
          roughness: 0.2,
          metalness: 0.45,
          transparent: true,
          opacity: 0.94,
        });
        const cell = new THREE.Mesh(cellGeo, mat);
        cell.position.set(ix * 0.46, 0.07, iz * 0.46);
        cell.userData = { gx: ix * 0.46, gz: iz * 0.46, phase: (ix * 0.4 + iz * 0.7) };
        cell.visible = false;
        this.torusSliceCells.push(cell);
        this.lock1Group.add(cell);
      }
    }

    // The 3D torus standing upright through the chasm: invisible to the flatworm, obvious to the Watcher
    this.torusHolo = createDonut(this.torusMajorR, this.torusMinorR);
    this.lock1Group.add(this.torusHolo.group);

    // Ornate Eastern destination sanctuary beacon
    this.lock1Beacon = new THREE.Group();
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.84, 32),
      new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide })
    );
    outerRing.rotation.x = -Math.PI / 2;
    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(0.25, 0.42, 6),
      new THREE.MeshBasicMaterial({ color: 0x6ee7b7, side: THREE.DoubleSide })
    );
    innerRing.rotation.x = -Math.PI / 2;
    this.lock1Beacon.add(outerRing, innerRing);
    this.lock1Beacon.position.set(5.8, 0.08, 0);
    this.lock1Group.add(this.lock1Beacon);

    this.root.add(this.lock1Group);
  }

  /** A wall drawn in thick marker ink on the paper (a line the flat creature can't cross). */
  private buildBeveledWall(sx: number, sy: number, sz: number, wx: number, wz: number, trimHex: number): THREE.Group {
    const g = new THREE.Group();
    const ink = new THREE.Mesh(
      new THREE.BoxGeometry(sx, 0.08, sz),
      new THREE.MeshPhysicalMaterial({
        color: trimHex === 0xf5c451 ? 0x1d3f8f : 0x2b2f3a,
        roughness: 0.35,
        clearcoat: 0.5,
      })
    );
    ink.position.set(wx, 0.04, wz);
    ink.castShadow = true;
    ink.receiveShadow = true;
    g.add(ink);
    return g;
  }

  /** The sheet of graph paper, stretched on a wooden frame above the desk. */
  private buildPaperWorld(): void {
    const W = 20;
    const D = 15;
    const tex = graphPaperTexture();
    const paperMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.92,
      metalness: 0,
      transparent: true,
      opacity: 0.93, // thin enough to glimpse the part of a toy that's below the world
      side: THREE.DoubleSide,
    });
    const makeSheet = (x0: number, x1: number) => {
      const geo = new THREE.PlaneGeometry(x1 - x0, D, 1, 1);
      geo.rotateX(-Math.PI / 2);
      geo.translate((x0 + x1) / 2, 0, 0);
      const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (pos.getX(i) + W / 2) / W, 1 - (pos.getZ(i) + D / 2) / D);
      const sheet = new THREE.Mesh(geo, paperMat);
      sheet.receiveShadow = true;
      sheet.renderOrder = -1;
      return sheet;
    };
    this.paperWhole = makeSheet(-W / 2, W / 2);
    this.paperSplit = new THREE.Group();
    this.paperSplit.add(makeSheet(-W / 2, -this.chasmHalfWidth), makeSheet(this.chasmHalfWidth, W / 2));
    this.root.add(this.paperWhole, this.paperSplit);

    // Wooden frame and legs
    const oak = loadPBRSet('oak_veneer_01', 0.5, 0.5);
    const wood = new THREE.MeshStandardMaterial({ ...oak, color: 0xc9a27a, roughness: 0.6 });
    for (const [w, d, x, z] of [
      [W + 0.8, 0.4, 0, -D / 2 - 0.2],
      [W + 0.8, 0.4, 0, D / 2 + 0.2],
      [0.4, D, -W / 2 - 0.2, 0],
      [0.4, D, W / 2 + 0.2, 0],
    ]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.35, d), wood);
      bar.position.set(x, -0.15, z);
      bar.castShadow = true;
      bar.receiveShadow = true;
      this.root.add(bar);
    }
    for (const [x, z] of [
      [-W / 2 - 0.2, -D / 2 - 0.2],
      [W / 2 + 0.2, -D / 2 - 0.2],
      [-W / 2 - 0.2, D / 2 + 0.2],
      [W / 2 + 0.2, D / 2 + 0.2],
    ]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 4.8, 16), wood);
      leg.position.set(x, -2.6, z);
      leg.castShadow = true;
      this.root.add(leg);
    }
  }

  private buildLock2(): void {
    this.lock2Group = new THREE.Group();

    // Sealed 4-wall obsidian vault at center [-2.4..+2.4, -2.4..+2.4] — ZERO doors!
    const wallSpecs: [number, number, number, number][] = [
      [0, -2.4, 5.0, 0.32],
      [0, 2.4, 5.0, 0.32],
      [-2.4, 0, 0.32, 5.0],
      [2.4, 0, 0.32, 5.0],
    ];
    for (const [wx, wz, sx, sz] of wallSpecs) {
      this.lock2Group.add(this.buildBeveledWall(sx, 0.34, sz, wx, wz, 0xf5c451));
    }

    // Ornate Golden Relic Key trapped inside the sealed 2D vault
    this.vaultKeyGroup = new THREE.Group();
    const keyCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.42, 0),
      new THREE.MeshStandardMaterial({
        color: 0xfde68a,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.85,
        metalness: 0.7,
        roughness: 0.15,
      })
    );
    const keyHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.035, 8, 28),
      new THREE.MeshBasicMaterial({ color: 0xfff3c4 })
    );
    keyHalo.rotation.x = Math.PI / 2;
    this.vaultKeyGroup.add(keyCore, keyHalo);
    this.vaultKeyGroup.position.set(0, 0.32, 0);
    this.lock2Group.add(this.vaultKeyGroup);

    // Target socket outside the vault on the east side
    this.lock2Socket = new THREE.Group();
    const sockOuter = new THREE.Mesh(
      new THREE.RingGeometry(0.62, 0.88, 6),
      new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide })
    );
    sockOuter.rotation.x = -Math.PI / 2;
    const sockInner = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.44, 6),
      new THREE.MeshBasicMaterial({ color: 0x6ee7b7, side: THREE.DoubleSide })
    );
    sockInner.rotation.x = -Math.PI / 2;
    this.lock2Socket.add(sockOuter, sockInner);
    this.lock2Socket.position.set(5.4, 0.08, 0);
    this.lock2Group.add(this.lock2Socket);

    // Two luminous concentric portal footprints of an overhead 3D Hollow Arch-Tube intersecting Z=0!
    const buildFootprint = () => {
      const fg = new THREE.Group();
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.56, 0.82, 36),
        new THREE.MeshBasicMaterial({ color: 0x00f0ff, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      const pulse = new THREE.Mesh(
        new THREE.RingGeometry(0.92, 1.02, 36),
        new THREE.MeshBasicMaterial({
          color: 0x67f5d8,
          transparent: true,
          opacity: 0.5,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        })
      );
      pulse.rotation.x = -Math.PI / 2;
      fg.add(ring, pulse);
      return fg;
    };
    this.archFootA = buildFootprint();
    this.archFootB = buildFootprint();
    this.lock2Group.add(this.archFootA, this.archFootB);

    // The 3D hollow arch: its two feet are the only part of it that exists in Flatland
    this.archHolo = createRainbowArch(2.05, 1.1);
    this.lock2Group.add(this.archHolo.group);

    this.root.add(this.lock2Group);
  }

  private buildLock3(): void {
    this.lock3Group = new THREE.Group();

    // Unbreakable 4-sided obsidian sanctum around player [-4.6..+4.6]
    const wallSpecs: [number, number, number, number][] = [
      [0, -4.6, 9.5, 0.4],
      [0, 4.6, 9.5, 0.4],
      [-4.6, 0, 0.4, 9.5],
      [4.6, 0, 0.4, 9.5],
    ];
    for (const [wx, wz, sx, sz] of wallSpecs) {
      this.lock3Group.add(this.buildBeveledWall(sx, 0.4, sz, wx, wz, 0x94a3b8));
    }

    // 2D Cross-section of the descending/rising 3D Golden Sphere on the floor!
    this.sphereSliceDisk = new THREE.Mesh(
      new THREE.CircleGeometry(1, 64),
      new THREE.MeshBasicMaterial({
        color: 0xf5c451,
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
      })
    );
    this.sphereSliceDisk.rotation.x = -Math.PI / 2;
    this.sphereSliceDisk.position.y = 0.05;

    this.sphereSliceRim = new THREE.Mesh(
      new THREE.RingGeometry(0.91, 1.0, 64),
      new THREE.MeshBasicMaterial({
        color: 0xfff3c4,
        side: THREE.DoubleSide,
      })
    );
    this.sphereSliceRim.rotation.x = -Math.PI / 2;
    this.sphereSliceRim.position.y = 0.075;

    this.sphereRippleRing = new THREE.Mesh(
      new THREE.RingGeometry(1.06, 1.12, 64),
      new THREE.MeshBasicMaterial({
        color: 0x6ee7b7,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      })
    );
    this.sphereRippleRing.rotation.x = -Math.PI / 2;
    this.sphereRippleRing.position.y = 0.065;

    // The 3D Golden Sphere visitor, bobbing up and down through the world-sheet
    this.sphereHolo = createBeachBall(2.6);

    this.lock3Group.add(
      this.sphereSliceDisk,
      this.sphereSliceRim,
      this.sphereRippleRing,
      this.sphereHolo.group
    );

    this.root.add(this.lock3Group);
  }

  private get page(): PageId {
    return PAGES[Math.min(PAGES.length - 1, this.lockIndex)];
  }

  private get trial(): FlatPage | undefined {
    return this.trials[this.page];
  }

  private setActiveLockVisibility(): void {
    const page = this.page;
    this.paperWhole.visible = page !== 'torus';
    this.paperSplit.visible = page === 'torus';
    this.lock1Group.visible = page === 'torus';
    this.lock2Group.visible = page === 'arch';
    this.lock3Group.visible = page === 'sphere';
    for (const [id, t] of Object.entries(this.trials)) t!.group.visible = id === page;
  }

  /** Lay out the current page's puzzle and put the worm at its start. */
  private showPage(): void {
    this.shownPage = this.lockIndex;
    const page = this.page;
    const start = this.trial?.start ?? OLD_PAGE_START[page] ?? [-5.5, 0];
    this.trial?.reset();
    if (page === 'torus') this.torusZ = 0;
    if (page === 'arch') {
      this.archAngle = 0.25;
      this.keyExtracted = false;
    }
    if (page === 'sphere') this.latchProgress = 0;
    this.playerPos.set(start[0], start[1]);
    this.higherSelf.group.rotation.y = Math.PI + 0.3;
    this.flatworm.resetPosition(start[0], start[1], 0);
    this.hopping = false;
    this.setActiveLockVisibility();
    // Trivikrama's gift, after His stride carried the key over the vault wall
    if (this.lockIndex >= PAGES.indexOf('drops')) this.ctx.grantPower('hop');
  }

  /** A page was solved here: tell the game, then turn to the next page. */
  private completePage(toast: string): void {
    const solved = this.lockIndex;
    this.lockIndex += 1;
    this.ctx.audio.playLockChime(Math.min(2, solved + 1));
    this.ctx.notifyLockSolved(solved);
    this.ctx.notifyCenterToast(toast, 2.4);
    this.pageTurnT = 0.001;
  }

  /** A fresh sheet of graph paper that sweeps over from the left like a page of a book. */
  private buildTurnSheet(): void {
    const tex = graphPaperTexture();
    const sheet = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 15).rotateX(-Math.PI / 2).translate(10, 0, 0),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide })
    );
    sheet.castShadow = true;
    this.turnPivot = new THREE.Group();
    this.turnPivot.position.set(-10, 0.06, 0);
    this.turnPivot.add(sheet);
    this.turnPivot.visible = false;
    this.root.add(this.turnPivot);
  }

  private updatePageTurn(dt: number): boolean {
    if (this.pageTurnT <= 0) return false;
    this.pageTurnT += dt;
    const p = Math.min(1, this.pageTurnT / TURN_TIME);
    const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    this.turnPivot.visible = p < 1;
    this.turnPivot.rotation.z = Math.PI * (1 - e) * 0.98;
    if (p >= 1) {
      this.pageTurnT = 0;
      this.turnPivot.visible = false;
      this.showPage();
    }
    return true;
  }

  /** Trivikrama's Hop: F lifts the worm out of the page; it lands a little way ahead. */
  private updateHop(dt: number, input: InputState): void {
    const page = this.page;
    const canHop = this.ctx.hasPower('hop') && HOP_PAGES.includes(page);
    if (!this.hopping && canHop && input.justPressed.has('KeyF')) {
      const h = this.flatworm.getHeading();
      let tx = this.playerPos.x + Math.cos(h) * HOP_DIST;
      let tz = this.playerPos.y + Math.sin(h) * HOP_DIST;
      tx = THREE.MathUtils.clamp(tx, PAPER.minX, PAPER.maxX);
      tz = THREE.MathUtils.clamp(tz, PAPER.minZ, PAPER.maxZ);
      const t = this.trial;
      if (t?.limitHop) [tx, tz] = t.limitHop(this.playerPos.x, this.playerPos.y, tx, tz);
      // Don't land inside a wall: come down a little sooner
      const dx = tx - this.playerPos.x;
      const dz = tz - this.playerPos.y;
      let f = 1;
      while (f > 0 && t?.blocked(this.playerPos.x + dx * f, this.playerPos.y + dz * f)) f -= 0.08;
      f = Math.max(0, f);
      this.hopFrom.copy(this.playerPos);
      this.hopTo.set(this.playerPos.x + dx * f, this.playerPos.y + dz * f);
      this.hopping = true;
      this.hopT = 0;
      t?.onHopStart?.(this.host);
      this.ctx.audio.playPulse(392, 0.2, 'sine');
    }
    if (this.hopping) {
      this.hopT = Math.min(1, this.hopT + dt / HOP_TIME);
      this.playerPos.lerpVectors(this.hopFrom, this.hopTo, this.hopT);
      if (this.hopT >= 1) {
        this.hopping = false;
        this.trial?.onHopLand?.(this.host);
        this.ctx.audio.playPulse(294, 0.16, 'sine');
      }
    }
  }

  /** Walking on a storybook page: walls block, sliding along them. */
  private moveOnPage(move: THREE.Vector2): void {
    const t = this.trial!;
    const steps = Math.max(1, Math.ceil(move.length() / 0.08));
    const sx = move.x / steps;
    const sz = move.y / steps;
    for (let i = 0; i < steps; i++) {
      const nx = THREE.MathUtils.clamp(this.playerPos.x + sx, PAPER.minX, PAPER.maxX);
      const nz = THREE.MathUtils.clamp(this.playerPos.y + sz, PAPER.minZ, PAPER.maxZ);
      if (!t.blocked(nx, nz)) this.playerPos.set(nx, nz);
      else if (!t.blocked(nx, this.playerPos.y)) this.playerPos.x = nx;
      else if (!t.blocked(this.playerPos.x, nz)) this.playerPos.y = nz;
    }
  }

  setTeam(team: TeamInfo): void {
    this.team = team;
  }

  setCoopFriends(friends: { x: number; y: number; z: number; w: number }[]): void {
    this.friends = friends.map((f) => ({ x: f.x, z: f.z }));
  }

  freeTeamPlay(): boolean {
    return Boolean(this.trial?.free);
  }

  teamPart(): string | null {
    return this.trial?.teamPart?.(this.team) ?? null;
  }

  usablePowers(): PowerId[] {
    return HOP_PAGES.includes(this.page) ? ['hop'] : [];
  }

  resetCurrentLock(): void {
    if (this.trial) {
      this.hoverHeight = 2.8;
      this.showPage();
      this.ctx.audio.playPulse(210, 0.14);
      return;
    }
    if (this.page === 'torus') {
      this.playerPos.set(-5.5, 0);
      this.torusZ = 0;
    } else if (this.page === 'arch') {
      this.playerPos.set(-5.2, 0);
      this.archAngle = 0.25;
      this.keyExtracted = false;
    } else {
      this.playerPos.set(-2.8, 0);
      this.latchProgress = 0;
    }
    this.flatworm.resetPosition(this.playerPos.x, this.playerPos.y, 0);
    this.ctx.audio.playPulse(210, 0.14);
  }

  triggerGhostHint(): string {
    this.hintIntensity = 1.0;
    if (this.trial) return this.trial.hint();
    if (this.page === 'torus') {
      return 'INTUITION: Hold Q or E to shift the unseen 3D Torus along Z until its two circle slices fuse into a glowing bridge for your 2D flatworm.';
    }
    if (this.page === 'arch') {
      return 'INTUITION: Rotate the 3D Arch (Q/E) so one cyan circle lands on the trapped key and the other outside; slither into the outer circle and press SPACE to pull the key OVER the wall!';
    }
    return 'INTUITION: A 3D Golden Sphere is dropping through your floor. Coiled at the center as the circle turns GREEN (rising into +Z), HOLD SPACE to ascend off Flatland into 3D!';
  }

  update(dt: number, elapsed: number, input: InputState): ChamberUpdateResult {
    this.floorMat.uniforms.uTime.value = elapsed;
    this.hintIntensity = Math.max(0, this.hintIntensity - dt * 0.42);
    this.motes.rotation.y = elapsed * 0.025;

    // Watcher camera: drag to walk around the 3D visitors
    if (input.mouseDown && this.breakoutTimer <= 0) {
      this.camYaw = Math.max(-1.1, Math.min(1.1, this.camYaw - input.mouseDelta.x * 0.005));
      this.camPitch = Math.max(0.3, Math.min(1.45, this.camPitch + input.mouseDelta.y * 0.004));
    }
    if (this.breakoutTimer <= 0) this.applyWatcherCamera();
    const holoGlow = 0.35 + this.hintIntensity * 0.9;
    for (const toy of [this.torusHolo, this.archHolo, this.sphereHolo]) toy.setGlow(this.hintIntensity * 0.8);
    this.floorMat.uniforms.uVoidHalfX.value = this.page === 'torus' ? this.chasmHalfWidth : 0;

    this.higherSelf.group.visible = this.beam.group.visible = false;
    // Turning to the next page: the world waits until the new sheet has landed
    if (this.updatePageTurn(dt) || this.shownPage !== this.lockIndex) {
      if (this.pageTurnT <= 0 && this.shownPage !== this.lockIndex) this.pageTurnT = 0.001;
      this.flatworm.update(dt, elapsed, this.playerPos.x, this.playerPos.y, 0.09, 0);
      this.updateEye();
      return {
        lockIndex: this.lockIndex,
        metricText: `TURNING TO PAGE ${this.lockIndex + 1} OF ${PAGES.length}…`,
        centerPrompt: '',
        strainLevel: 0.1,
        warpPulse: 0,
        controlsOverride: this.trial?.controls,
      };
    }

    const dx =
      (input.keys.has('KeyD') || input.keys.has('ArrowRight') ? 1 : 0) -
      (input.keys.has('KeyA') || input.keys.has('ArrowLeft') ? 1 : 0);
    const dz =
      (input.keys.has('KeyS') || input.keys.has('ArrowDown') ? 1 : 0) -
      (input.keys.has('KeyW') || input.keys.has('ArrowUp') ? 1 : 0);

    const move = new THREE.Vector2(dx, dz);
    if (move.lengthSq() > 0) move.normalize().multiplyScalar(5.8 * dt);

    const qe =
      (input.keys.has('KeyE') ? 1 : 0) -
      (input.keys.has('KeyQ') ? 1 : 0) +
      (this.page === 'visit' && this.team.size > 1 ? 0 : input.wheelDelta * 0.25);

    let metricText = '';
    let centerPrompt = '';
    let strain = 0.1;
    let warp = 0;

    const trial = this.trial;
    if (trial) {
      // A storybook page: the page decides what blocks you; you can hop (if you have the power)
      this.updateHop(dt, input);
      if (!this.hopping) this.moveOnPage(move);
      const step = trial.update(dt, elapsed, input, this.host);
      const hopY = this.hopping ? Math.sin(this.hopT * Math.PI) * 1.5 : 0;
      this.flatworm.update(dt, elapsed, this.playerPos.x, this.playerPos.y, 0.09 + hopY, this.hopping ? 0.25 : 0);
      // The player on the sheet is the orthogonal projection of the
      // higher body. The retina still sees only things *in* the paper.
      if (this.page === 'visit') {
        this.hoverHeight = THREE.MathUtils.clamp(this.hoverHeight + qe * dt * 2.7, 1.45, 4.4);
        const body = this.higherSelf.group;
        body.visible = this.beam.group.visible = true;
        body.position.set(this.playerPos.x, this.hoverHeight, this.playerPos.y);
        if (move.lengthSq()) body.rotation.y = -Math.PI / 2 - this.flatworm.getHeading();
        this.higherSelf.update(dt, elapsed, move.length() > 0 ? 4.5 : 0);
        this.beam.update(body.position, this.flatworm.group.position, elapsed, 0.4, 0.4, qe !== 0);
      }
      this.updateEye();
      if (step.solved) {
        const next = PAGES[this.lockIndex + 1];
        const toast =
          next === 'drops'
            ? `PAGE ${this.lockIndex + 1} DONE! TRIVIKRAMA GIVES YOU A GIFT…`
            : next === 'sphere'
              ? 'LAST PAGE! SOMETHING ROUND IS COMING DOWN FROM ABOVE…'
              : `PAGE ${this.lockIndex + 1} DONE! TURNING THE PAGE…`;
        this.completePage(toast);
      }
      return {
        lockIndex: this.lockIndex,
        metricText: `PAGE ${this.lockIndex + 1} OF ${PAGES.length}\n${step.metric}`,
        centerPrompt: step.prompt,
        strainLevel: step.strain ?? 0.1,
        warpPulse: 0,
        controlsOverride: trial.controls,
        activePowers: this.hopping ? ['hop'] : [],
      };
    }

    if (this.page === 'torus') {
      // Lock 1: Tune Z-elevation of unseen 3D Vertical Torus until its Z=0 slice forms a walkable bridge!
      this.torusZ = Math.max(-2.9, Math.min(2.9, this.torusZ + qe * 1.85 * dt));

      const bridgeConnected = isTorusBridgeConnected(
        0,
        0,
        this.torusZ,
        this.torusMajorR,
        this.torusMinorR,
        this.torusTiltX,
        this.chasmHalfWidth,
        25
      );
      this.bridgeConnected = bridgeConnected;

      for (const cell of this.torusSliceCells) {
        const { gx, gz, phase } = cell.userData as { gx: number; gz: number; phase: number };
        const sample = evaluate3DTorusOnPlane(
          gx,
          gz,
          0,
          0,
          this.torusZ,
          this.torusMajorR,
          this.torusMinorR,
          this.torusTiltX
        );
        cell.visible = sample.inside;
        if (sample.inside) {
          const mat = cell.material as THREE.MeshStandardMaterial;
          mat.color.setHex(bridgeConnected ? 0x34d399 : 0xf5c451);
          mat.emissive.setHex(bridgeConnected ? 0x059669 : 0xd97706);
          const breathe = 0.92 + 0.1 * Math.sin(elapsed * 3.5 + phase);
          cell.scale.set(breathe, 1.0 + 0.35 * Math.sin(elapsed * 2.5 + phase), breathe);
        }
      }

      this.floorMat.uniforms.uShadowCenter.value.set(0, 0);
      this.floorMat.uniforms.uShadowRadius.value = 3.2;
      this.floorMat.uniforms.uShadowRingInner.value = 1.45;
      this.floorMat.uniforms.uShadowStrength.value = 0.65;
      this.floorMat.uniforms.uSliceRadius.value = 0;

      this.torusHolo.group.position.set(0, this.torusZ, 0);

      const candidate = this.playerPos.clone().add(move);
      candidate.x = Math.max(-7.6, Math.min(7.6, candidate.x));
      candidate.y = Math.max(-6.2, Math.min(6.2, candidate.y));

      const overChasm = Math.abs(candidate.x) < this.chasmHalfWidth;
      const supportedBySlice = evaluate3DTorusOnPlane(
        candidate.x,
        candidate.y,
        0,
        0,
        this.torusZ,
        this.torusMajorR,
        this.torusMinorR,
        this.torusTiltX
      ).inside;

      if (!overChasm || supportedBySlice) {
        this.playerPos.copy(candidate);
      }

      this.lock1Beacon.rotation.y = elapsed * 1.4;
      metricText = `OVERHEAD 3D TORUS Z: ${this.torusZ >= 0 ? '+' : ''}${this.torusZ.toFixed(2)}\nZ=0 CROSS-SECTION: ${
        bridgeConnected ? 'UNIFIED BRIDGE FORMED!' : 'DISCONNECTED ISLANDS (TUNE Q / E)'
      }`;
      centerPrompt = bridgeConnected ? 'TORUS RIM MERGED · SLITHER EAST TO BEACON' : '';

      if (this.playerPos.distanceTo(new THREE.Vector2(5.8, 0)) < 0.95) {
        this.completePage('PAGE 2 DONE! THE DONUT WAS YOUR BRIDGE');
      }
    } else if (this.page === 'arch') {
      // Lock 2: Rotate unseen 3D Hollow Arch-Tube over a completely sealed 4-wall obsidian square!
      this.archAngle += qe * 1.5 * dt;

      const footAX = Math.cos(this.archAngle) * 0.45;
      const footAZ = Math.sin(this.archAngle) * 0.45;
      const footBX = footAX + Math.cos(this.archAngle) * 4.1;
      const footBZ = footAZ + Math.sin(this.archAngle) * 4.1;
      this.footA.set(footAX, footAZ);
      this.footB.set(footBX, footBZ);

      this.archFootA.position.set(footAX, 0.08, footAZ);
      this.archFootB.position.set(footBX, 0.08, footBZ);
      const pulseScale = 1.0 + Math.sin(elapsed * 4.0) * 0.08;
      this.archFootA.children[1].scale.setScalar(pulseScale);
      this.archFootB.children[1].scale.setScalar(pulseScale);

      this.archHolo.group.position.set((footAX + footBX) * 0.5, 0, (footAZ + footBZ) * 0.5);
      this.archHolo.group.rotation.set(0, -this.archAngle, 0);

      this.floorMat.uniforms.uShadowCenter.value.set((footAX + footBX) * 0.5, (footAZ + footBZ) * 0.5);
      this.floorMat.uniforms.uShadowRadius.value = 2.4;
      this.floorMat.uniforms.uShadowRingInner.value = 0.0;
      this.floorMat.uniforms.uShadowStrength.value = 0.48;

      const candidate = this.playerPos.clone().add(move);
      candidate.x = Math.max(-7.5, Math.min(7.5, candidate.x));
      candidate.y = Math.max(-6.5, Math.min(6.5, candidate.y));
      const hitsVault = Math.abs(candidate.x) < 2.85 && Math.abs(candidate.y) < 2.85;
      if (!hitsVault) {
        this.playerPos.copy(candidate);
      }

      const footOnKey = Math.hypot(footAX, footAZ) < 0.78;
      const playerInOuterFoot = this.playerPos.distanceTo(new THREE.Vector2(footBX, footBZ)) < 1.35;

      if (!this.keyExtracted) {
        this.vaultKeyGroup.rotation.y = elapsed * 2.1;
        this.vaultKeyGroup.position.set(0, 0.32 + Math.sin(elapsed * 3) * 0.08, 0);
        if (footOnKey && playerInOuterFoot && input.justPressed.has('Space')) {
          this.keyExtracted = true;
          this.ctx.audio.playPulse(587.33, 0.24, 'triangle');
          this.ctx.notifyCenterToast('KEY EXTRACTED VIA +Z ARCH · DELIVER TO GREEN SOCKET', 2.2);
        }
      } else {
        this.vaultKeyGroup.position.set(this.playerPos.x, 0.62, this.playerPos.y);
        this.vaultKeyGroup.rotation.y = elapsed * 3.5;

        if (this.playerPos.distanceTo(new THREE.Vector2(5.4, 0)) < 1.05) {
          this.completePage('PAGE 4 DONE! ONE STRIDE OVER THE VAULT · TRIVIKRAMA GIVES YOU A GIFT…');
        }
      }

      this.lock2Socket.rotation.y = -elapsed * 1.1;
      metricText = `3D ARCH ORIENTATION: ${Math.round(((this.archAngle * 180) / Math.PI) % 360)}°\nVAULT KEY: ${
        this.keyExtracted
          ? 'EXTRACTED (CARRY TO EAST SOCKET)'
          : playerInOuterFoot
            ? 'LINKED THROUGH +Z · PRESS [SPACE]'
            : 'SEALED IN 4 WALLS (SLITHER TO OUTER CYAN CIRCLE)'
      }`;
      centerPrompt =
        !this.keyExtracted && footOnKey && playerInOuterFoot
          ? '3D ARCH BRIDGES OVER WALL · PRESS [SPACE] TO EXTRACT KEY'
          : '';
    } else {
      // Lock 3: Breakout (2D -> 3D Sphere Ascension!)
      if (this.breakoutTimer > 0) {
        this.breakoutTimer += dt;
        const p = Math.min(1, this.breakoutTimer / 1.85);
        warp = Math.min(1, Math.max(0, (p - 0.62) / 0.38));
        strain = 0.85;

        // The sphere carries the flatworm up out of its world
        this.sphereHolo.setGlow(p * 0.5);
        this.sphereZ = 1.2 + p * 4.2;
        this.sphereHolo.group.position.set(0, this.sphereZ, 0);
        this.sphereHolo.group.rotation.y = elapsed * 1.4;

        // Our 2D Flatworm literally lifts off Flatland and coils up into 3D!
        this.flatworm.update(dt, elapsed, 0, 0, Math.max(0.12, this.sphereZ - 2.3), p);

        const targetCamPos = new THREE.Vector3(0, 7.5, 13.5);
        this.ctx.camera.position.lerp(targetCamPos, dt * 2.2);
        this.ctx.camera.lookAt(0, 2.2, 0);

        if (this.breakoutTimer >= 1.9) {
          return {
            lockIndex: this.lockIndex,
            completed: true,
            strainLevel: 1,
            warpPulse: 1,
          };
        }
      } else {
        // Confined inside 4 unbreakable obsidian walls [-4.0..+4.0]
        const candidate = this.playerPos.clone().add(move);
        candidate.x = Math.max(-3.95, Math.min(3.95, candidate.x));
        candidate.y = Math.max(-3.95, Math.min(3.95, candidate.y));
        this.playerPos.copy(candidate);

        const prevZ = this.sphereZ;
        this.sphereZ = 0.35 + Math.cos(elapsed * 0.62) * 2.7;
        const isRising = this.sphereZ > prevZ;
        const sliceR = slice3DSphereWithPlane(this.sphereZ, 2.6);
        this.sphereSliceR = sliceR;
        this.sphereRising = isRising;

        this.sphereSliceDisk.visible = sliceR > 0.04;
        this.sphereSliceRim.visible = sliceR > 0.04;
        this.sphereRippleRing.visible = sliceR > 0.04;
        if (sliceR > 0.04) {
          this.sphereSliceDisk.scale.setScalar(sliceR);
          this.sphereSliceRim.scale.setScalar(sliceR);
          const ripplePhase = (elapsed * 0.9) % 1;
          this.sphereRippleRing.scale.setScalar(sliceR * (1.0 + ripplePhase * 0.38));
          (this.sphereRippleRing.material as THREE.MeshBasicMaterial).opacity =
            (1 - ripplePhase) * 0.55;
          (this.sphereRippleRing.material as THREE.MeshBasicMaterial).color.setHex(
            isRising ? 0x6ee7b7 : 0xfde68a
          );
          (this.sphereSliceRim.material as THREE.MeshBasicMaterial).color.setHex(
            isRising ? 0x6ee7b7 : 0xfff3c4
          );
          (this.sphereSliceDisk.material as THREE.MeshBasicMaterial).color.setHex(
            isRising ? 0x10b981 : 0xf5c451
          );
        }

        this.floorMat.uniforms.uShadowCenter.value.set(0, 0);
        this.floorMat.uniforms.uShadowRadius.value = 2.6;
        this.floorMat.uniforms.uShadowRingInner.value = 0;
        this.floorMat.uniforms.uShadowStrength.value = this.sphereZ > 0 ? 0.52 : 0.15;
        this.floorMat.uniforms.uSliceCenter.value.set(0, 0);
        this.floorMat.uniforms.uSliceRadius.value = sliceR;
        this.floorMat.uniforms.uGoldPulse.value = this.latchProgress;

        this.sphereHolo.group.position.set(0, this.sphereZ, 0);
        this.sphereHolo.group.rotation.y = elapsed * 0.6;
        this.sphereHolo.setGlow(this.hintIntensity * 0.6 + this.latchProgress * 0.5);

        const distCenter = this.playerPos.length();
        const canLatch = sliceR > 0.15 && distCenter < Math.max(1.25, sliceR + 0.25) && isRising;

        if (canLatch && input.keys.has('Space')) {
          this.latchProgress = Math.min(1, this.latchProgress + dt * 0.95);
          this.ctx.audio.setTensionModulation(0.45 + this.latchProgress * 0.55);
        } else {
          this.latchProgress = Math.max(0, this.latchProgress - dt * 0.12);
        }

        strain = 0.15 + this.latchProgress * 0.75;
        metricText = `VISITOR CROSS-SECTION RADIUS: ${sliceR.toFixed(2)}\nMOTION: ${
          sliceR <= 0.04
            ? 'ABOVE PLANE (SHADOW ONLY)'
            : isRising
              ? 'RISING BACK INTO +Z — HOLD [SPACE] NOW!'
              : 'DESCENDING THROUGH Z=0 (WAIT FOR GREEN RISE)'
        }\nLATCH PROGRESS: ${Math.round(this.latchProgress * 100)}%`;

        centerPrompt = canLatch
          ? `SPHERE RISING INTO +Z · HOLD [SPACE] (${Math.round(this.latchProgress * 100)}%)`
          : distCenter < 1.3
            ? 'COIL AT CENTER · WAIT FOR CIRCLE TO TURN GREEN (RISING), THEN HOLD [SPACE]'
            : 'SLITHER TO THE CENTER OF THE CIRCLE';

        if (this.latchProgress >= 1) {
          this.breakoutTimer = 0.001;
          this.ctx.audio.playBreakoutRiser(2);
          this.ctx.notifyLockSolved(this.lockIndex);
          this.ctx.notifyCenterToast('PEELING OFF FLATLAND · ENTERING 3D HUMAN PERCEPTION!', 1.8);
        }
      }
    }

    if (this.breakoutTimer <= 0) {
      this.flatworm.update(dt, elapsed, this.playerPos.x, this.playerPos.y, 0.09, this.latchProgress * 0.35);
    }
    this.updateEye();

    return {
      lockIndex: this.lockIndex,
      metricText,
      centerPrompt,
      strainLevel: strain,
      warpPulse: warp,
    };
  }

  // ======================= TWO EYES =======================

  /** Orbiting Watcher camera aimed so Flatland sits above the eye panel. */
  private applyWatcherCamera(): void {
    const target = new THREE.Vector3(0, 0, 2.0);
    const cp = Math.cos(this.camPitch);
    const distance = Math.max(this.camDist, 23.5 / this.ctx.camera.aspect);
    this.ctx.camera.position.set(
      target.x + Math.sin(this.camYaw) * cp * distance,
      target.y + Math.sin(this.camPitch) * distance,
      target.z + Math.cos(this.camYaw) * cp * distance
    );
    this.ctx.camera.lookAt(target);
  }

  /** The flatworm's sight fan, drawn on the sheet: one ray per retina pixel, colored by what it sees. */
  private buildSightFan(): void {
    const tris = EYE_RAYS - 1;
    const fanGeo = new THREE.BufferGeometry();
    fanGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris * 9), 3));
    fanGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(tris * 12), 4));
    this.sightFan = new THREE.Mesh(
      fanGeo,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 1,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.sightFan.frustumCulled = false;

    // Left / right edge rays, color-matched to the edge markers of the eye panel
    const edgeGeo = new THREE.BufferGeometry();
    edgeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    edgeGeo.setAttribute(
      'color',
      new THREE.BufferAttribute(
        new Float32Array([0.13, 0.83, 0.93, 0.13, 0.83, 0.93, 0.96, 0.45, 0.71, 0.96, 0.45, 0.71]),
        3
      )
    );
    this.sightEdges = new THREE.LineSegments(
      edgeGeo,
      new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false })
    );
    this.sightEdges.frustumCulled = false;
    this.root.add(this.sightFan, this.sightEdges);
  }

  /** Everything that exists IN the flat world right now, as the flatworm's eye can meet it. */
  private buildEyeShapes(): FlatShape[] {
    const shapes: FlatShape[] = [];
    if (this.trial) return this.trial.eyeShapes();
    if (this.page === 'torus') {
      const sliceColor = rgbFromHex(this.bridgeConnected ? 0x34d399 : 0xf5c451, 1.7);
      shapes.push({
        kind: 'haze',
        color: sliceColor,
        density: 5,
        inside: (x, y) =>
          evaluate3DTorusOnPlane(x, y, 0, 0, this.torusZ, this.torusMajorR, this.torusMinorR, this.torusTiltX)
            .inside,
      });
      // Chasm lips glint gold; the chasm itself is "nothing", a faint violet dark
      shapes.push({
        kind: 'haze',
        color: rgbFromHex(0xf5c451, 0.7),
        density: 3,
        inside: (x) => Math.abs(Math.abs(x) - this.chasmHalfWidth) < 0.07,
      });
      shapes.push({
        kind: 'haze',
        color: [0.035, 0.0, 0.1],
        density: 0.3,
        inside: (x) => Math.abs(x) < this.chasmHalfWidth,
      });
      shapes.push(flatDisk(5.8, 0, 0.84, rgbFromHex(0x10b981, 1.6), 3.5));
    } else if (this.page === 'arch') {
      const amber = rgbFromHex(0xd99a3a, 1.05);
      shapes.push(
        flatBox(0, -2.4, 2.5, 0.16, amber),
        flatBox(0, 2.4, 2.5, 0.16, amber),
        flatBox(-2.4, 0, 0.16, 2.5, amber),
        flatBox(2.4, 0, 0.16, 2.5, amber)
      );
      if (!this.keyExtracted) shapes.push(flatDisk(0, 0, 0.42, rgbFromHex(0xfff3c4, 2), 8));
      shapes.push(flatDisk(this.footA.x, this.footA.y, 0.82, rgbFromHex(0x22d3ee, 1.5), 2.2));
      shapes.push(flatDisk(this.footB.x, this.footB.y, 0.82, rgbFromHex(0x22d3ee, 1.5), 2.2));
      shapes.push(flatDisk(5.4, 0, 0.88, rgbFromHex(0x10b981, 1.6), 3));
    } else {
      const slate = rgbFromHex(0x7c8db5, 1.0);
      shapes.push(
        flatBox(0, -4.6, 4.75, 0.2, slate),
        flatBox(0, 4.6, 4.75, 0.2, slate),
        flatBox(-4.6, 0, 0.2, 4.75, slate),
        flatBox(4.6, 0, 0.2, 4.75, slate)
      );
      if (this.sphereSliceR > 0.04) {
        shapes.push(
          flatDisk(0, 0, this.sphereSliceR, rgbFromHex(this.sphereRising ? 0x34d399 : 0xf5c451, 1.7), 3.2)
        );
      }
    }
    return shapes;
  }

  private updateEye(): void {
    const heading = this.flatworm.getHeading();
    const eye = castFlatlandEye(
      this.playerPos.x,
      this.playerPos.y,
      heading,
      this.buildEyeShapes(),
      { fov: EYE_FOV, rays: EYE_RAYS, maxDist: 15, step: 0.06, fog: 0.11, nearClip: 0.3 },
      this.eyeResult
    );

    const pos = this.sightFan.geometry.getAttribute('position') as THREE.BufferAttribute;
    const col = this.sightFan.geometry.getAttribute('color') as THREE.BufferAttribute;
    const y = 0.13;
    const ex = this.playerPos.x;
    const ez = this.playerPos.y;
    // Each wedge of the fan is one retina pixel: it glows with the colour that ray returns and
    // stops where the ray hits a wall, so you can see exactly which part of the world lands where
    // on the strip below.
    const len = (i: number) => Math.min(eye.reach[i] + 0.15, FAN_LENGTH);
    const tipX = (i: number) => ex + Math.cos(eye.angles[i]) * len(i);
    const tipZ = (i: number) => ez + Math.sin(eye.angles[i]) * len(i);
    // Painted on the paper: clear at the eye, coloured where each ray lands
    const tone = (v: number) => Math.min(1, 1 - Math.exp(-v * 1.6));
    // A flashlight beam from the one eye: pale blue where it sees nothing, taking on the colour
    // of whatever each ray meets (that colour is exactly what lands on the strip below)
    for (let i = 0; i < EYE_RAYS - 1; i++) {
      const v = i * 3;
      pos.setXYZ(v, ex, y, ez);
      pos.setXYZ(v + 1, tipX(i), y, tipZ(i));
      pos.setXYZ(v + 2, tipX(i + 1), y, tipZ(i + 1));
      col.setXYZW(v, 0.45, 0.75, 1, 0.32);
      for (const [vi, ri] of [
        [v + 1, i],
        [v + 2, i + 1],
      ]) {
        if (eye.reach[ri] < FAN_LENGTH) {
          col.setXYZW(vi, tone(eye.colors[ri * 3]) * 0.9, tone(eye.colors[ri * 3 + 1]) * 0.9, tone(eye.colors[ri * 3 + 2]) * 0.9, 0.8);
        } else {
          col.setXYZW(vi, 0.45, 0.75, 1, 0.12);
        }
      }
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;

    const edges = this.sightEdges.geometry.getAttribute('position') as THREE.BufferAttribute;
    const a0 = eye.angles[0];
    const a1 = eye.angles[EYE_RAYS - 1];
    edges.setXYZ(0, ex, y, ez);
    edges.setXYZ(1, ex + Math.cos(a0) * FAN_LENGTH * 0.55, y, ez + Math.sin(a0) * FAN_LENGTH * 0.55);
    edges.setXYZ(2, ex, y, ez);
    edges.setXYZ(3, ex + Math.cos(a1) * FAN_LENGTH * 0.55, y, ez + Math.sin(a1) * FAN_LENGTH * 0.55);
    edges.needsUpdate = true;

    const lifting = this.breakoutTimer > 0;
    this.sightFan.visible = !lifting;
    this.sightEdges.visible = !lifting;
  }

  getFocusPoint(): THREE.Vector3 {
    return new THREE.Vector3(this.playerPos.x, 0.2, this.playerPos.y);
  }

  getSenseView(): EyeStripView {
    return {
      kind: 'strip',
      title: this.page === 'visit' ? 'YOUR 2D SHADOW · ONE EYE' : 'WHAT THE FLATWORM SEES · ONE EYE',
      caption: this.page === 'visit'
        ? 'Q and E move Ajita up and down. The flatworm keeps the same place on the page. The toy is different. You see only the slice where it cuts the paper.'
        : 'One eye sees a single line of colour. A dimmer colour means a more distant object. Only things that touch the page reach this eye.',
      watcherLabel: 'TRIVIKRAMA’S VIEW, FROM 3D · DRAG TO ORBIT',
      colors: this.eyeResult.colors,
      count: EYE_RAYS,
    };
  }

  /** Co-op: a teammate solved a lock: catch up through each lock transition in order. */
  private applyTeamLock(target: number): void {
    const last = this.meta.lockTitles.length - 1;
    while (this.lockIndex < Math.min(last, target)) {
      this.lockIndex += 1;
      this.onTeamLock(this.lockIndex);
    }
  }

  /** A teammate solved the page: turn to the next one here too. */
  private onTeamLock(lock: number): void {
    this.ctx.audio.playLockChime(Math.min(2, lock));
    this.pageTurnT = 0.001;
  }

  /** Co-op: one paper world: the same donut, the same rainbow arch, the same key. */
  sharedFields(): SharedField[] {
    return [
      // The Seer's H lights up the hidden shape on everyone's screen
      { key: 'hintIntensity', kind: 'max', get: () => this.hintIntensity, set: (v) => (this.hintIntensity = v as number) },
      { key: 'lockIndex', kind: 'lock', get: () => this.lockIndex, set: (v) => this.applyTeamLock(v as number) },
      { key: 'hoverHeight', kind: 'any', get: () => this.hoverHeight, set: (v) => {
        if (typeof v === 'number' && Number.isFinite(v)) this.hoverHeight = THREE.MathUtils.clamp(v, 1.45, 4.4);
      } },
      { key: 'torusZ', kind: 'any', get: () => this.torusZ, set: (v) => (this.torusZ = v as number) },
      { key: 'archAngle', kind: 'any', get: () => this.archAngle, set: (v) => (this.archAngle = v as number) },
      { key: 'keyExtracted', kind: 'max', get: () => this.keyExtracted, set: (v) => (this.keyExtracted = v as boolean) },
      ...Object.values(this.trials).flatMap((t) => t!.sharedFields()),
    ];
  }

  dispose(): void {
    this.higherSelf.detachTraveller();
    this.flatworm.dispose();
    this.studio.dispose();
    this.ctx.scene.remove(this.root);
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
      const mat = (obj as THREE.Mesh).material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) mat.dispose();
    });
  }
}
