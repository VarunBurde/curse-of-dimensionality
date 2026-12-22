import * as THREE from 'three';
import {
  ChamberContext,
  ChamberController,
  ChamberUpdateResult,
  InputState,
  SonarEcho,
  SonarView,
  STAGE_CATALOG,
  SharedField,
} from '../core/types';
import { computeSonar, echoReturnTime, LineObject } from '../core/Senses';
import { LINE_END, PROPS, PUSHES, pushNeeded } from '../core/OneDirections';
import { PushRow } from './thread/PushRow';

const SONAR_RANGE = 16;
const PING_INTERVAL = 1.1;
const BODY_HALF = 0.36;
import { slice2DWithLine } from '../core/mathND';
import { ProjectionBeam } from '../entities/ProjectionBeam';
import { PaperPal } from '../entities/FriendlyCreatures';
import { Bacterium1D } from '../entities/DimensionalBeings';
import { createEnergySliceMaterial } from '../shaders/organismShaders';

export class Chamber1D_Thread implements ChamberController {
  readonly meta = STAGE_CATALOG[1];

  private ctx!: ChamberContext;
  private root = new THREE.Group();

  private filamentLine!: THREE.Line;
  private filamentHaloLine!: THREE.Line;
  private filamentPositions!: Float32Array;
  private filamentPulses: THREE.Mesh[] = [];
  private endCapRings: THREE.Mesh[] = [];

  // Bioluminescent 1D Bacterium-Worm Hero!
  private bacterium!: Bacterium1D;
  private page = new THREE.Group();
  private flat = new PaperPal(0.87, -7.5, -2.8);
  private beam = new ProjectionBeam();
  private source = new THREE.Vector3();
  private pageY = 2.8;
  private framedWidth = 0;
  private framedAspect = 0;
  private framedHud = 0;
  private goalGroup!: THREE.Group;

  // 1D Cross-section segment bars (rendered strictly along y = 0!)
  private sliceBars: THREE.Mesh[] = [];
  private sliceMats: THREE.ShaderMaterial[] = [];
  private hollowPocketMesh!: THREE.Mesh;
  private sweeperGroup!: THREE.Group;
  private prismBlockGroup!: THREE.Group;

  // Ghost 2D shapes (normally near-invisible; revealed cleanly on Ghost Hint OR during 1D->2D Breakout!)
  private ghost2DGroup = new THREE.Group();
  private ghostDiskGroup = new THREE.Group();
  private ghostDiskFillMat!: THREE.MeshBasicMaterial;
  private ghostDiskRimMat!: THREE.MeshBasicMaterial;
  private ghostRingGroup = new THREE.Group();
  private ghostRingFillMat!: THREE.MeshBasicMaterial;
  private ghostRingWireMat!: THREE.MeshBasicMaterial;
  private ghostCrescentGroup = new THREE.Group();
  private ghostCrescentFillMat!: THREE.MeshBasicMaterial;
  private ghostCrescentWireMat!: THREE.MeshBasicMaterial;

  // Dark-field microscopy floating bokeh spores
  private sporeLayerNear!: THREE.Points;
  private sporeLayerFar!: THREE.Points;

  private lockIndex = 0;
  private playerX = -7.5;
  private prevPlayerX = -7.5;
  private sweeperX = 8.5;
  private sweeperDir = -1;
  private prismX = 1.6;
  private buckleProgress = 0;
  // ---- Co-op: Ananta's Hand (Q/E) lifts the hidden disk off the wire / holds the red bead ----
  private teamSize = 1;
  private diskLift = 0;
  private phageHold = 0;
  private myHand = false;
  private breakoutTimer = 0;
  private hintIntensity = 0;

  // ---- Lock III: the push that passes through ----
  private row = new PushRow();

  // ---- Lock IV: swim in the dark. The doors are invisible; only your sonar finds them. ----
  private readonly darkDoors = [
    { x: -2.2, w: 0.45, speed: 0.9, phase: 0, slide: 0 },
    { x: 1.6, w: 0.45, speed: 1.25, phase: 2, slide: 0 },
    { x: 5.0, w: 0.45, speed: 0.7, phase: 4, slide: 1.3 }, // this one also slides: its echo comes sooner, then later
  ];
  private doorClock = 0;
  private doorHold = 0;

  // ---- Breakout: two props hold the line straight ----
  private props = [true, true];
  private propMeshes: THREE.Group[] = [];
  private push = 0;
  private darkVeil!: THREE.Mesh;

  // ---- Lock V: the line that curls back (go off one end, come in at the other) ----
  private loopArc!: THREE.Line;
  private loopWall!: THREE.Mesh;
  private loopWraps = 0;
  private readonly loopWallX: [number, number] = [1.0, 1.5];
  private readonly loopGoalX = 3.6;

  private readonly lineSegments = 80;

  // ---- Sonar: the only sense a creature on a line can use ----
  /** What occupies the line this frame (written by the active lock). */
  private lineObjects: LineObject[] = [];
  private pingAge = 0;
  private echoes: { ahead: SonarEcho[]; behind: SonarEcho[] } = { ahead: [], behind: [] };
  /** Echoes from the current ping that have already come back (so each clicks once). */
  private echoesHeard = new Set<string>();

  enter(ctx: ChamberContext): void {
    this.ctx = ctx;
    this.root = new THREE.Group();
    this.lockIndex = 0;
    this.playerX = -7.5;
    this.prevPlayerX = -7.5;
    this.sweeperX = 8.8;
    this.sweeperDir = -1;
    this.prismX = 1.6;
    this.buckleProgress = 0;
    this.breakoutTimer = 0;
    this.hintIntensity = 0;
    this.push = 0;
    this.props = [true, true];
    this.row = new PushRow();
    this.row.group.visible = false;
    this.root.add(this.row.group);

    this.framedWidth = 0;
    this.frameThread();
    this.pageY = 2.8;
    this.page.rotation.x = Math.PI / 2;
    this.page.add(this.flat.group);
    this.root.add(this.page, this.beam.group);
    this.root.add(new THREE.HemisphereLight(0xffffff, 0xffeed5, 1.25));

    // Rich dark-field microscopy / cosmic bioluminescence lighting
    this.root.add(new THREE.AmbientLight(0x8aa8ff, 0.65));
    const keyLight = new THREE.PointLight(0x67f5d8, 2.8, 42);
    keyLight.position.set(0, 4.5, 6.5);
    this.root.add(keyLight);
    const warmFill = new THREE.PointLight(0xf5c451, 1.4, 34);
    warmFill.position.set(6, -3, 5);
    this.root.add(warmFill);

    // The razor-sharp luminous 1D filament (subdivided so it can physically Euler-buckle in Lock 3!)
    this.filamentPositions = new Float32Array((this.lineSegments + 1) * 3);
    for (let i = 0; i <= this.lineSegments; i++) {
      const t = i / this.lineSegments;
      this.filamentPositions[i * 3] = -10.5 + t * 21.0;
      this.filamentPositions[i * 3 + 1] = 0;
      this.filamentPositions[i * 3 + 2] = 0;
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(this.filamentPositions, 3));
    this.filamentLine = new THREE.Line(
      lineGeo,
      new THREE.LineBasicMaterial({ color: 0xe8f9ff })
    );
    this.root.add(this.filamentLine);

    // Secondary soft cyan bioluminescent sheath rails around the 1D thread
    const haloGeo = lineGeo.clone();
    this.filamentHaloLine = new THREE.Line(
      haloGeo,
      new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
      })
    );
    this.filamentHaloLine.position.z = -0.04;
    this.root.add(this.filamentHaloLine);

    // Traveling bio-electric pulses gliding along the 1D fiber
    this.filamentPulses = [];
    const pulseGeo = new THREE.SphereGeometry(0.065, 8, 8);
    for (let i = 0; i < 8; i++) {
      const p = new THREE.Mesh(
        pulseGeo,
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0x67f5d8 : 0x93c5fd,
          transparent: true,
          opacity: 0.65,
          blending: THREE.AdditiveBlending,
        })
      );
      p.scale.set(2.8, 0.7, 0.7);
      p.userData = { offset: i / 8, dir: i % 2 === 0 ? 1 : -1 };
      this.filamentPulses.push(p);
      this.root.add(p);
    }

    // Ornate luminous anchor nodes at x = ±9.8
    this.endCapRings = [];
    for (const endX of [-9.8, 9.8]) {
      const core = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.32, 1),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.85,
          roughness: 0.2,
          metalness: 0.6,
        })
      );
      core.position.set(endX, 0, 0);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.54, 0.032, 10, 32),
        new THREE.MeshBasicMaterial({ color: 0x67f5d8, transparent: true, opacity: 0.78 })
      );
      ring.position.set(endX, 0, 0);
      ring.rotation.y = Math.PI / 2;
      this.endCapRings.push(ring);
      this.root.add(core, ring);
    }

    // ---- Bioluminescent 1D Bacterium-Worm Hero ----
    this.bacterium = new Bacterium1D(1.12);
    this.bacterium.group.position.set(this.playerX, 0, 0.08);
    this.root.add(this.bacterium.group);

    // ---- Goal Symbiosis Beacon on the right side of the 1D line ----
    this.goalGroup = new THREE.Group();
    const goalCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.34, 1),
      new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x10b981,
        emissiveIntensity: 0.95,
        roughness: 0.15,
      })
    );
    const goalHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.56, 0.035, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0x6ee7b7, transparent: true, opacity: 0.85 })
    );
    const goalOuter = new THREE.Mesh(
      new THREE.TorusGeometry(0.76, 0.02, 8, 32),
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
      })
    );
    this.goalGroup.add(goalCore, goalHalo, goalOuter);
    this.goalGroup.position.set(7.8, 0, 0);
    this.root.add(this.goalGroup);

    // Up to 2 dynamic 1D crystalline amber cross-section bars (from unseen 2D disk / hollow ring)
    this.sliceBars = [];
    this.sliceMats = [];
    for (let i = 0; i < 2; i++) {
      const mat = createEnergySliceMaterial(0xf5c451, 0.94);
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.36, 0.32), mat);
      bar.visible = false;
      this.sliceMats.push(mat);
      this.sliceBars.push(bar);
      this.root.add(bar);
    }

    // Visual bioluminescent glow for the safe hollow interior pocket inside the 2D Ring
    this.hollowPocketMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 0.24, 0.22),
      new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.32,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.hollowPocketMesh.visible = false;
    this.root.add(this.hollowPocketMesh);

    // Lethal 1D Bacteriophage / Crimson Energy Hunter for Lock 2!
    this.sweeperGroup = new THREE.Group();
    const phageCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.32, 0),
      new THREE.MeshStandardMaterial({
        color: 0xff2a6d,
        emissive: 0xe11d48,
        emissiveIntensity: 1.0,
        roughness: 0.2,
      })
    );
    const phageRingA = new THREE.Mesh(
      new THREE.TorusGeometry(0.48, 0.032, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xff6b9d })
    );
    const phageRingB = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.022, 8, 24),
      new THREE.MeshBasicMaterial({
        color: 0xff2a6d,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
      })
    );
    phageRingB.rotation.x = Math.PI / 2;
    this.sweeperGroup.add(phageCore, phageRingA, phageRingB);
    this.sweeperGroup.visible = false;
    this.root.add(this.sweeperGroup);

    // Pushable 1D Golden Crystal Prism Block for Lock 3 buckling
    this.prismBlockGroup = new THREE.Group();
    const prismCore = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.42, 0.36),
      createEnergySliceMaterial(0xf5c451, 0.95)
    );
    const prismEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.02, 0.48, 0.42)),
      new THREE.LineBasicMaterial({ color: 0xfff3c4 })
    );
    this.prismBlockGroup.add(prismCore, prismEdges);
    this.prismBlockGroup.visible = false;
    this.root.add(this.prismBlockGroup);

    // Unseen 2D Visitors (whisper-faint translucent plasma + crisp rim at rest, blooming on [H] or Breakout!)
    this.ghost2DGroup = new THREE.Group();

    // Lock 1: 2D Oscillating Disk
    this.ghostDiskGroup = new THREE.Group();
    this.ghostDiskFillMat = new THREE.MeshBasicMaterial({
      color: 0xf5c451,
      transparent: true,
      opacity: 0.03,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ghostDiskRimMat = new THREE.MeshBasicMaterial({
      color: 0xffe082,
      transparent: true,
      opacity: 0.07,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ghostDiskGroup.add(
      new THREE.Mesh(new THREE.CircleGeometry(2.6, 64), this.ghostDiskFillMat),
      new THREE.Mesh(new THREE.RingGeometry(2.5, 2.64, 64), this.ghostDiskRimMat)
    );

    // Lock 2: 2D Revolving C-Ring Airlock
    this.ghostRingGroup = new THREE.Group();
    this.ghostRingFillMat = new THREE.MeshBasicMaterial({
      color: 0xf5c451,
      transparent: true,
      opacity: 0.035,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ghostRingWireMat = new THREE.MeshBasicMaterial({
      color: 0xffe082,
      transparent: true,
      opacity: 0.06,
      side: THREE.DoubleSide,
      wireframe: true,
      depthWrite: false,
    });
    const cRingGeo = new THREE.RingGeometry(1.75, 2.95, 64, 1, 0.58, Math.PI * 2 - 1.16);
    this.ghostRingGroup.add(
      new THREE.Mesh(cRingGeo, this.ghostRingFillMat),
      new THREE.Mesh(cRingGeo, this.ghostRingWireMat)
    );

    // Lock 3: 2D Golden-Cyan Compressing Crescent
    this.ghostCrescentGroup = new THREE.Group();
    this.ghostCrescentFillMat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0.04,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.ghostCrescentWireMat = new THREE.MeshBasicMaterial({
      color: 0x67f5d8,
      transparent: true,
      opacity: 0.06,
      side: THREE.DoubleSide,
      wireframe: true,
      depthWrite: false,
    });
    const crescGeo = new THREE.RingGeometry(1.8, 3.0, 48, 1, 0.4, Math.PI * 1.45);
    this.ghostCrescentGroup.add(
      new THREE.Mesh(crescGeo, this.ghostCrescentFillMat),
      new THREE.Mesh(crescGeo, this.ghostCrescentWireMat)
    );

    this.ghost2DGroup.add(this.ghostDiskGroup, this.ghostRingGroup, this.ghostCrescentGroup);
    this.root.add(this.ghost2DGroup);

    // Layered dark-field microscopy floating bokeh spores
    this.sporeLayerNear = this.createSporeField(180, 0x67f5d8, 0.11, -1.2, -5.5, 0.42);
    this.sporeLayerFar = this.createSporeField(280, 0x818cf8, 0.075, -6.0, -16.0, 0.35);
    this.root.add(this.sporeLayerNear, this.sporeLayerFar);

    this.propMeshes = PROPS.map((x) => {
      const g = new THREE.Group();
      const steel = new THREE.MeshStandardMaterial({ color: 0xf5c451, emissive: 0x7a4b00, roughness: 0.35, metalness: 0.6 });
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 1.5, 12), steel);
      post.position.y = -0.95;
      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.07, 10, 28), steel);
      collar.rotation.y = Math.PI / 2;
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.14, 0.5), steel);
      foot.position.y = -1.7;
      g.add(post, collar, foot);
      g.position.x = x;
      g.visible = false;
      this.root.add(g);
      return g;
    });
    // A dark veil behind the wire: in the dark lock, only the wire, you and your echoes remain
    this.darkVeil = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 40),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.82, depthWrite: false })
    );
    this.darkVeil.position.z = -0.6;
    this.darkVeil.visible = false;
    this.root.add(this.darkVeil);
    // The loop: a faint arc behind the world joins the wire's two ends (Ananta biting his tail)
    const arc = new THREE.QuadraticBezierCurve3(new THREE.Vector3(10.5, 0, 0), new THREE.Vector3(0, 7.5, -6), new THREE.Vector3(-10.5, 0, 0));
    this.loopArc = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(arc.getPoints(60)),
      new THREE.LineDashedMaterial({ color: 0x67f5d8, dashSize: 0.4, gapSize: 0.25, transparent: true, opacity: 0.55 })
    );
    this.loopArc.computeLineDistances();
    this.loopArc.visible = false;
    this.root.add(this.loopArc);
    this.loopWall = new THREE.Mesh(
      new THREE.BoxGeometry(this.loopWallX[1] - this.loopWallX[0], 1.2, 0.5),
      new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.85 })
    );
    this.loopWall.position.set((this.loopWallX[0] + this.loopWallX[1]) / 2, 0, 0.05);
    this.loopWall.visible = false;
    this.root.add(this.loopWall);
    ctx.scene.add(this.root);
    ctx.audio.setDimensionAmbience(1);
  }

  private createSporeField(
    count: number,
    hex: number,
    size: number,
    zMin: number,
    zMax: number,
    opacity: number
  ): THREE.Points {
    const pts: number[] = [];
    for (let i = 0; i < count; i++) {
      pts.push(
        (Math.random() - 0.5) * 32,
        (Math.random() - 0.5) * 18,
        zMin + Math.random() * (zMax - zMin)
      );
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: hex,
        size,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
  }

  resetCurrentLock(): void {
    this.framedWidth = 0;
    this.playerX = -7.5;
    this.prevPlayerX = -7.5;
    this.pageY = 2.8;
    this.placeForLock(this.lockIndex);
    this.sweeperX = 8.8;
    this.sweeperDir = -1;
    this.prismX = 1.6;
    this.buckleProgress = 0;
    this.ctx.audio.playPulse(180, 0.14);
  }

  triggerGhostHint(): string {
    this.hintIntensity = 1.0;
    if (this.lockIndex === 0) {
      return 'INTUITION: The glowing amber barrier is a 2D Disk sliding across Y—glide your 1D bacterium past x=0 the instant it shrinks away.';
    }
    if (this.lockIndex === 1) {
      return 'INTUITION: A 2D C-Ring rotates around x=0! Slip into the cyan pocket when the LEFT wall vanishes, shelter from the crimson phage inside, then exit when the RIGHT wall vanishes!';
    }
    if (this.lockIndex === 4) {
      return 'HINT: The red wall never opens. Swim the other way (A), right to the left end of your line, and keep swimming: you will come back in from the right end, on the other side of the wall.';
    }
    if (this.lockIndex === 3) {
      return 'HINT: Every ping goes out, bounces and comes home: twice as far, twice as late. A blip close beside you on the strip means something solid is right ahead, so wait. When the blip jumps far away, the way is clear: swim (D). The third door slides as well, so watch its blip drift.';
    }
    if (this.lockIndex === 2) {
      return 'HINT: With equal beads, as many fly off the far end as you strike in. Beads struck in from the right fly off the left. The big gold bead is three times as heavy: a light bead bounces back off it, so try two from each side.';
    }
    return 'HINT: A short line is stiff, a long one bends. Swim to each golden prop and press SPACE to pull it out. Then push the crystal flush to the right end and HOLD SPACE.';
  }

  private renderSliceBars(
    solids: { min: number; max: number }[],
    hollowGap: { min: number; max: number } | null
  ): void {
    for (let i = 0; i < 2; i++) {
      const seg = solids[i];
      if (seg && seg.max - seg.min > 0.04) {
        this.sliceBars[i].visible = true;
        this.sliceBars[i].scale.x = seg.max - seg.min;
        this.sliceBars[i].position.set((seg.min + seg.max) * 0.5, 0, 0);
      } else {
        this.sliceBars[i].visible = false;
      }
    }
    if (hollowGap && hollowGap.max - hollowGap.min > 0.1) {
      this.hollowPocketMesh.visible = true;
      this.hollowPocketMesh.scale.x = hollowGap.max - hollowGap.min;
      this.hollowPocketMesh.position.set((hollowGap.min + hollowGap.max) * 0.5, 0, 0);
    } else {
      this.hollowPocketMesh.visible = false;
    }
  }

  /**
   * Ping every PING_INTERVAL seconds; each echo "clicks" when its round trip completes, so
   * near things answer first. Uses last frame's line contents (one frame of latency is inaudible).
   */
  private updateSonar(dt: number): void {
    const ends: LineObject[] = [
      { min: -10.4, max: -9.6, strength: 0.7, color: '#94a3b8' },
      { min: 9.6, max: 10.4, strength: 0.7, color: '#94a3b8' },
    ];
    this.pingAge += dt;
    if (this.pingAge >= PING_INTERVAL) {
      this.pingAge = 0;
      this.echoes = computeSonar(this.playerX, BODY_HALF, [...this.lineObjects, ...ends], SONAR_RANGE);
      this.echoesHeard.clear();
      this.ctx.audio.playPulse(1320, 0.035, 'sine');
    }
    const listen = (list: SonarEcho[], side: 'ahead' | 'behind') => {
      list.forEach((echo, i) => {
        const key = `${side}${i}`;
        if (!this.echoesHeard.has(key) && this.pingAge >= echoReturnTime(echo.distance)) {
          this.echoesHeard.add(key);
          // Ahead answers a little higher than behind, so the two sides can be told apart by ear
          this.ctx.audio.playPulse(side === 'ahead' ? 990 : 740, 0.05 * echo.strength + 0.008, 'triangle');
        }
      });
    };
    listen(this.echoes.ahead, 'ahead');
    listen(this.echoes.behind, 'behind');
  }

  /** Frame the entire playable wire to the right of the goal and narration.
   * In portrait the compact HUD sits above it instead. */
  private frameThread(): void {
    const camera = this.ctx.camera;
    const width = window.innerWidth;
    const hud = width > 760 ? Math.min(width * 0.4, document.body.classList.contains('large-text') ? 450 : 390) : 0;
    if (this.framedWidth === width && this.framedAspect === camera.aspect && this.framedHud === hud) return;
    this.framedWidth = width;
    this.framedAspect = camera.aspect;
    this.framedHud = hud;
    const span = 22.5 * width / (width - hud);
    const x = -(span - 22.5) / 2;
    const z = Math.max(12.9, span / (2 * camera.aspect * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)));
    camera.position.set(x, 0, z);
    camera.lookAt(x, 0, 0);
  }

  /** The row runs the whole width: nothing should stand behind it. */
  clearSky(): boolean {
    return this.lockIndex === 2;
  }

  getFocusPoint(): THREE.Vector3 {
    return new THREE.Vector3(this.playerX, 0, 0);
  }

  getSenseView(): SonarView {
    return {
      kind: 'sonar',
      title: this.lockIndex === 0 ? 'YOUR 1D SHADOW · SONAR' : 'WHAT THE 1D CREATURE SENSES · SONAR',
      caption: this.lockIndex === 0
        ? 'Move the flatworm up or down with W or S. Its shadow stays put. Move along the wire with A or D and both swim together.'
        : 'On a line there is only ahead and behind. Near things echo sooner and louder. Nothing can be heard past a solid wall.',
      watcherLabel: 'ANANTA’S VIEW, FROM 2D',
      ahead: this.echoes.ahead,
      behind: this.echoes.behind,
      range: SONAR_RANGE,
      pingAge: this.pingAge,
      pingInterval: PING_INTERVAL,
    };
  }

  update(dt: number, elapsed: number, input: InputState): ChamberUpdateResult {
    this.hintIntensity = Math.max(0, this.hintIntensity - dt * 0.42);
    const moveDir =
      (input.keys.has('KeyD') || input.keys.has('ArrowRight') ? 1 : 0) -
      (input.keys.has('KeyA') || input.keys.has('ArrowLeft') ? 1 : 0);

    const speed = 6.2;
    // (In the loop lock the wire has no ends: you swim off one end and back in at the other)
    const freeX = this.playerX + moveDir * speed * dt;
    let nextX = this.lockIndex === 4 ? freeX : Math.max(-9.1, Math.min(9.1, freeX));

    // Animate shaders & dark-field background spores
    for (const mat of this.sliceMats) {
      mat.uniforms.uTime.value = elapsed;
    }
    this.sporeLayerNear.position.x = Math.sin(elapsed * 0.18) * 0.8;
    this.sporeLayerNear.position.y = Math.cos(elapsed * 0.14) * 0.5;
    this.sporeLayerFar.rotation.z = elapsed * 0.015;

    for (const ring of this.endCapRings) {
      ring.rotation.x = elapsed * 1.1;
    }

    this.updateSonar(dt);

    this.goalGroup.rotation.y = elapsed * 1.5;
    this.goalGroup.children[1].rotation.x = elapsed * 2.1;
    this.goalGroup.children[2].rotation.y = -elapsed * 1.6;

    let metricText = '';
    let centerPrompt = '';
    let strain = 0.12;
    let warp = 0;

    // Ghost visibility: whisper-faint normally, lush translucent glow during Ghost Echo or Breakout reveal
    const fillAlpha = 0.032 + this.hintIntensity * 0.24 + this.buckleProgress * 0.22;
    const rimAlpha = 0.06 + this.hintIntensity * 0.68 + this.buckleProgress * 0.55;
    this.ghostDiskGroup.visible = this.lockIndex === 0;
    this.ghostRingGroup.visible = this.lockIndex === 1;
    this.ghostCrescentGroup.visible = this.lockIndex === 5;
    this.row.group.visible = this.lockIndex === 2;
    this.propMeshes.forEach((m, i) => {
      m.visible = this.lockIndex === 5 && m.position.y > -7;
      if (!this.props[i]) m.position.y -= dt * 9;
    });
    this.darkVeil.visible = this.lockIndex === 3;
    this.loopArc.visible = this.lockIndex === 4;
    this.loopWall.visible = this.lockIndex === 4;
    this.ghostDiskFillMat.opacity = fillAlpha;
    this.ghostDiskRimMat.opacity = rimAlpha;
    this.ghostRingFillMat.opacity = fillAlpha;
    this.ghostRingWireMat.opacity = rimAlpha * 0.85;
    this.ghostCrescentFillMat.opacity = fillAlpha;
    this.ghostCrescentWireMat.opacity = rimAlpha * 0.85;

    const up = input.keys.has('KeyW') || input.keys.has('ArrowUp');
    const down = input.keys.has('KeyS') || input.keys.has('ArrowDown');
    if (this.lockIndex === 0) {
      this.pageY = THREE.MathUtils.clamp(this.pageY + (Number(up) - Number(down)) * dt * 3.8, 1.2, 4.7);
      // Lock 1: 2D Oscillating Disk slicing y = 0 at x = 0
      this.sweeperGroup.visible = false;
      this.prismBlockGroup.visible = false;
      this.goalGroup.visible = true;
      this.goalGroup.position.set(7.8, 0, 0);

      // With friends, the player holding Ananta's Hand can lift the disk clear of the wire
      if (this.teamSize > 1) {
        this.diskLift = this.hand(this.diskLift, input, 1.6, 0.7, dt);
      }
      const diskY = THREE.MathUtils.lerp(Math.sin(elapsed * 1.15) * 3.85, 4.4, this.diskLift);
      this.ghostDiskGroup.position.set(0, diskY, -0.08);
      const slice = slice2DWithLine(0, diskY, 2.6, 0);
      this.renderSliceBars(slice.solids, null);

      // Solid 1D collision against disk slice
      for (const seg of slice.solids) {
        if (nextX + 0.34 > seg.min && nextX - 0.34 < seg.max) {
          nextX = this.playerX < (seg.min + seg.max) * 0.5 ? seg.min - 0.36 : seg.max + 0.36;
        }
      }
      this.playerX = nextX;

      this.lineObjects = [
        ...slice.solids.map((s) => ({ min: s.min, max: s.max, strength: 1, color: '#f5c451' })),
        { min: 7.25, max: 8.35, strength: 0.55, color: '#10b981', soft: true },
      ];

      const width = slice.solids[0] ? slice.solids[0].max - slice.solids[0].min : 0;
      metricText = `2D  (${this.playerX.toFixed(1)}, ${this.pageY.toFixed(1)})  →  1D  ${this.playerX.toFixed(1)}\nWALL WIDTH  ${width.toFixed(2)}`;
      centerPrompt = width < 0.05 ? 'SLICE CLEARED · SWIM EAST TO THE BEACON' : '';

      if (Math.abs(this.playerX - 7.8) < 0.75) {
        this.lockIndex = 1;
        this.playerX = -7.5;
        this.prevPlayerX = -7.5;
        this.sweeperX = 8.6;
        this.sweeperDir = -1;
        this.ctx.audio.playLockChime(1);
        this.ctx.notifyLockSolved(0);
        this.ctx.notifyCenterToast('LOCK I SOLVED · SHELTER INSIDE THE 2D HOLLOW RING', 2.0);
      }
    } else if (this.lockIndex === 1) {
      // Lock 2: 2D Revolving C-Ring Airlock rotating in XY around x=0!
      this.sweeperGroup.visible = true;
      this.prismBlockGroup.visible = false;
      this.goalGroup.visible = true;
      this.goalGroup.position.set(7.8, 0, 0);

      const ringAngle = elapsed * 0.85;
      this.ghostRingGroup.position.set(0, 0, -0.08);
      this.ghostRingGroup.rotation.z = ringAngle;

      const c = Math.cos(ringAngle);
      const leftOpen = c < -0.58;
      const rightOpen = c > 0.58;

      const solids: { min: number; max: number }[] = [];
      if (!leftOpen) solids.push({ min: -2.95, max: -1.75 });
      if (!rightOpen) solids.push({ min: 1.75, max: 2.95 });
      const hollowGap = { min: -1.75, max: 1.75 };
      this.renderSliceBars(solids, hollowGap);

      for (const seg of solids) {
        if (nextX + 0.3 > seg.min && nextX - 0.3 < seg.max) {
          nextX = this.playerX < (seg.min + seg.max) * 0.5 ? seg.min - 0.32 : seg.max + 0.32;
        }
      }
      this.playerX = nextX;

      const insideHollow = this.playerX > -1.65 && this.playerX < 1.65;
      this.lineObjects = [
        ...solids.map((s) => ({ min: s.min, max: s.max, strength: 1, color: '#22d3ee' })),
        { min: this.sweeperX - 0.45, max: this.sweeperX + 0.45, strength: 0.9, color: '#f43f5e' },
        { min: 7.25, max: 8.35, strength: 0.55, color: '#10b981', soft: true },
      ];

      // Crimson Phage sweeps relentlessly across the 1D thread
      if (this.teamSize > 1) {
        this.phageHold = this.hand(this.phageHold, input, 3, 2, dt);
      }
      this.sweeperX += this.sweeperDir * 5.0 * dt * (1 - this.phageHold);
      if (this.sweeperX < -8.8) this.sweeperDir = 1;
      if (this.sweeperX > 8.8) this.sweeperDir = -1;
      this.sweeperGroup.position.set(this.sweeperX, 0, 0.1);
      this.sweeperGroup.rotation.z = elapsed * 4.2;
      this.sweeperGroup.rotation.y = elapsed * 2.5;

      if (!insideHollow && Math.abs(this.sweeperX - this.playerX) < 0.56) {
        this.playerX = -7.6;
        this.prevPlayerX = -7.6;
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast('EXPOSED ON 1D LINE · SHELTER INSIDE THE 2D C-RING!', 1.5);
      }

      metricText = `1D BACTERIUM X: ${this.playerX.toFixed(2)}\n2D C-RING AIRLOCK: ${
        insideHollow
          ? rightOpen
            ? 'RIGHT MOUTH OPEN — EXIT TO +X!'
            : 'SHELTERED INSIDE 2D CAVITY'
          : leftOpen
            ? 'LEFT MOUTH OPEN — SWIM INSIDE!'
            : rightOpen
              ? 'RIGHT MOUTH OPEN'
              : 'BOTH WALLS SEALED'
      }`;
      centerPrompt = insideHollow
        ? rightOpen
          ? 'RIGHT WALL VANISHED · SWIM EAST [D] TO BEACON!'
          : 'SHELTERED BY 2D C-RING · WAIT FOR RIGHT WALL TO VANISH'
        : leftOpen
          ? 'LEFT WALL VANISHED · SLIP INTO CYAN CAVITY [D]!'
          : 'WAIT FOR LEFT WALL AT X=0 TO VANISH';
      strain = insideHollow ? 0.35 : 0.15;

      if (Math.abs(this.playerX - 7.8) < 0.75) {
        this.lockIndex = 2;
        this.placeForLock(2);
        this.ctx.audio.playLockChime(2);
        this.ctx.notifyLockSolved(1);
        this.ctx.notifyCenterToast('LOCK II SOLVED · NOW, A ROW YOU CANNOT PASS', 2.4);
      }
    } else if (this.lockIndex === 2) {
      // Lock III: nothing can pass on a line, but a push can
      this.sweeperGroup.visible = false;
      this.prismBlockGroup.visible = false;
      this.goalGroup.visible = false;
      this.renderSliceBars([], null);
      const done = this.row.update(dt, input, this.ctx.audio, (text) => this.ctx.notifyCenterToast(text, 1.8));
      this.row.draw(dt, elapsed);
      const half = (PUSHES[Math.min(this.row.round, PUSHES.length - 1)].row.length - 1) * 0.305 + 0.3;
      this.lineObjects = [{ min: -half, max: half, strength: 1, color: '#7dd3fc' }];
      const w = this.row.want;
      metricText = `ROW ${Math.min(PUSHES.length, this.row.round + 1)} / ${PUSHES.length} · WANTED: ${w.left} OFF THE LEFT, ${w.right} OFF THE RIGHT\nSTRIKING IN: ${this.row.near} FROM THE LEFT, ${this.row.far} FROM THE RIGHT`;
      centerPrompt = this.row.moving ? 'NOBODY PASSES. THE PUSH DOES…' : 'FILL THE GREEN RINGS · SPACE TO STRIKE';
      strain = this.row.moving ? 0.35 : 0.15;
      if (done) {
        this.lockIndex = 3;
        this.placeForLock(3);
        this.ctx.audio.playLockChime(2);
        this.ctx.notifyLockSolved(2);
        this.ctx.notifyCenterToast('THE FAR END ANSWERED YOU · NOW, INTO THE DARK', 2.4);
      }
    } else if (this.lockIndex === 3) {
      // Lock IV: swim in the dark. Three doors open and shut; nothing shows them but your echoes.
      this.sweeperGroup.visible = false;
      this.prismBlockGroup.visible = false;
      this.goalGroup.visible = true;
      this.goalGroup.position.set(8.2, 0, 0);
      this.hollowPocketMesh.visible = false;
      this.renderSliceBars([], null); // nothing to see: only to hear
      // With friends, Ananta's Hand can hold every door just as it is
      if (this.teamSize > 1) this.doorHold = this.hand(this.doorHold, input, 4, 4, dt);
      this.doorClock += dt * (1 - this.doorHold);
      const solids = this.darkDoors
        .filter((d) => Math.sin(this.doorClock * d.speed + d.phase) > -0.25)
        .map((d) => {
          const x = d.x + d.slide * Math.sin(this.doorClock * 0.8);
          return { min: x - d.w, max: x + d.w };
        });
      for (const seg of solids) {
        if (nextX + 0.3 > seg.min && nextX - 0.3 < seg.max) nextX = this.playerX < (seg.min + seg.max) * 0.5 ? seg.min - 0.32 : seg.max + 0.32;
      }
      this.playerX = Math.max(-5.2, Math.min(9.5, nextX));
      this.lineObjects = [
        ...solids.map((sg) => ({ ...sg, strength: 1, color: '#cbd5e1' })),
        { min: 7.7, max: 8.7, strength: 0.55, color: '#10b981', soft: true },
      ];
      const passed = this.darkDoors.filter((d) => d.x < this.playerX).length;
      const echo = this.echoes.ahead[0];
      const late = echo ? echoReturnTime(echo.distance) : 0;
      const home = !!echo && this.pingAge >= late;
      metricText = `IN THE DARK · DOORS PASSED ${passed} / 3\n${echo ? `LAST ECHO AHEAD: ${late.toFixed(2)} S LATE = ${echo.distance.toFixed(1)} AWAY` : 'LISTENING…'}`;
      centerPrompt = passed === 3 ? 'NO MORE DOORS · SWIM TO THE GREEN BEACON [D]' : !echo || !home ? 'PING…' : echo.distance < 1.6 ? 'IT CAME STRAIGHT BACK: SOLID, RIGHT AHEAD' : 'A LATE ECHO: THE WAY IS CLEAR THAT FAR';
      strain = 0.2;
      if (this.playerX > 7.6) {
        this.lockIndex = 4;
        this.playerX = -1.0;
        this.prevPlayerX = -1.0;
        this.loopWraps = 0;
        this.ctx.audio.playLockChime(2);
        this.ctx.notifyLockSolved(3);
        this.ctx.notifyCenterToast('THROUGH THE DARK BY ECHOES ALONE · NOW, A WALL THAT NEVER OPENS', 2.4);
      }
    } else if (this.lockIndex === 4) {
      // Lock V: the wire is secretly a loop. Off the left end, back in at the right end.
      this.sweeperGroup.visible = false;
      this.prismBlockGroup.visible = false;
      this.goalGroup.visible = true;
      this.goalGroup.position.set(this.loopGoalX, 0, 0);
      this.hollowPocketMesh.visible = false;
      this.renderSliceBars([], null);
      const [w0, w1] = this.loopWallX;
      if (nextX + 0.3 > w0 && nextX - 0.3 < w1) nextX = this.playerX < (w0 + w1) / 2 ? w0 - 0.32 : w1 + 0.32;
      // Wrap around the ends
      if (nextX < -10.2) {
        nextX += 20.4;
        this.prevPlayerX = nextX;
        this.loopWraps += 1;
        this.ctx.audio.playPulse(784, 0.16, 'sine');
        this.ctx.notifyCenterToast('↻ OFF ONE END… AND BACK IN AT THE OTHER!', 1.8);
      } else if (nextX > 10.2) {
        nextX -= 20.4;
        this.prevPlayerX = nextX;
        this.loopWraps += 1;
        this.ctx.audio.playPulse(784, 0.16, 'sine');
        this.ctx.notifyCenterToast('↻ OFF ONE END… AND BACK IN AT THE OTHER!', 1.8);
      }
      this.playerX = nextX;
      (this.loopArc.material as THREE.LineDashedMaterial).opacity = 0.35 + 0.25 * Math.sin(elapsed * 2) ** 2;
      this.lineObjects = [
        { min: w0, max: w1, strength: 1, color: '#f43f5e' },
        { min: this.loopGoalX - 0.5, max: this.loopGoalX + 0.5, strength: 0.55, color: '#10b981', soft: true },
      ];
      metricText = `THE WIRE · X ${this.playerX.toFixed(1)} · TIMES ROUND THE LOOP: ${this.loopWraps}\nThe red wall never opens. Is there another way?`;
      centerPrompt = this.loopWraps === 0
        ? this.playerX < -6
          ? 'KEEP SWIMMING LEFT [A]… PAST THE END!'
          : 'THE WALL NEVER OPENS · TRY SWIMMING THE OTHER WAY [A]'
        : 'YOU CAME BACK IN FROM THE OTHER END · KEEP GOING TO THE BEACON';
      strain = 0.15;
      if (Math.abs(this.playerX - this.loopGoalX) < 0.6) {
        this.lockIndex = 5;
        this.playerX = -5.0;
        this.prevPlayerX = -5.0;
        this.prismX = 1.8;
        this.buckleProgress = 0;
        this.ctx.audio.playLockChime(2);
        this.ctx.notifyLockSolved(4);
        this.ctx.notifyCenterToast('ROUND THE LOOP AND HOME · NOW BUCKLE INTO 2D', 2.4);
      }
    } else {
      // Lock 5: Breakout (1D -> 2D Euler Buckling!)
      this.sweeperGroup.visible = false;
      this.goalGroup.visible = false;
      this.prismBlockGroup.visible = true;
      this.hollowPocketMesh.visible = false;

      if (this.breakoutTimer > 0) {
        this.breakoutTimer += dt;
        const p = Math.min(1, this.breakoutTimer / 1.5);
        this.buckleProgress = 1;
        warp = Math.min(1, Math.max(0, (p - 0.55) / 0.45));
        strain = 0.85;

        // Dramatic camera sweep upward to reveal the 2D plane!
        this.ctx.camera.position.lerp(new THREE.Vector3(0, 12.5, 6.0), dt * 2.8);
        this.ctx.camera.lookAt(0, 1.5, 0);

        // Bacterium arches upward along the buckled parabola into +Y
        this.bacterium.group.position.set(this.playerX, 3.2 * Math.sin(p * Math.PI * 0.5), 0.08);
        this.bacterium.group.rotation.z = p * 0.5;

        if (this.breakoutTimer >= 1.6) {
          return {
            lockIndex: 5,
            completed: true,
            strainLevel: 1,
            warpPulse: 1,
          };
        }
      } else {
        // Push the golden 1D crystal prism to the right anchor (+8.7)
        if (nextX + 0.36 > this.prismX - 0.48 && this.playerX < this.prismX) {
          const pushDelta = nextX + 0.36 - (this.prismX - 0.48);
          this.prismX = Math.min(8.7, this.prismX + pushDelta);
          nextX = this.prismX - 0.84;
        }
        this.playerX = nextX;
        this.prismBlockGroup.position.set(this.prismX, 0, 0);

        // Oscillating 2D Golden-Cyan Crescent compresses from the left toward the packed anchor
        const crescentX = Math.min(
          this.playerX - 1.05,
          -5.5 + Math.sin(elapsed * 1.1) * 2.5 + (this.prismX > 8.2 ? 6.5 : 0)
        );
        this.ghostCrescentGroup.position.set(crescentX, 0, -0.08);
        this.ghostCrescentGroup.rotation.z = elapsed * 0.5;
        this.renderSliceBars([{ min: crescentX - 0.7, max: crescentX + 0.7 }], null);
        this.lineObjects = [
          { min: crescentX - 0.7, max: crescentX + 0.7, strength: 1, color: '#67f5d8' },
          { min: this.prismX - 0.48, max: this.prismX + 0.48, strength: 1, color: '#f5c451' },
        ];

        // Pull the props, left one first (alone: SPACE beside it; with friends: Ananta's Hand, Q / E)
        const nextProp = this.props.indexOf(true);
        const hand = input.justPressed.has('KeyQ') || input.justPressed.has('KeyE');
        const beside = nextProp >= 0 && Math.abs(this.playerX - PROPS[nextProp]) < 0.9;
        if (nextProp >= 0 && (this.teamSize > 1 ? hand : beside && input.justPressed.has('Space'))) {
          this.props[nextProp] = false;
          this.ctx.audio.playClang();
          this.ctx.notifyCenterToast(`A PROP IS OUT · THE LINE NOW BENDS UNDER ${pushNeeded(this.props).toFixed(1)}× THE PUSH, NOT ${nextProp ? '2.3' : '9.0'}×`, 2.2);
        }
        const needed = pushNeeded(this.props);
        const prismLocked = this.prismX >= 8.45;
        const playerBraced = prismLocked && this.playerX >= 7.2;

        // The push grows and the line stays dead straight, until the push it needs: then it gives all at once
        const pushing = playerBraced && input.keys.has('Space');
        this.push = Math.max(0, Math.min(1.1, this.push + (pushing ? 0.6 : -1.2) * dt));
        if (this.push >= needed) this.buckleProgress = Math.min(1, this.buckleProgress + dt * 1.6);
        else this.buckleProgress = Math.max(0, this.buckleProgress - dt);
        if (pushing) this.ctx.audio.setTensionModulation(0.3 + this.push * 0.6);

        strain = 0.2 + this.buckleProgress * 0.75;
        warp = this.buckleProgress * 0.25;

        metricText = `YOUR PUSH ${this.push.toFixed(1)}× · THIS LINE BENDS AT ${needed.toFixed(1)}×\nPROPS STANDING: ${this.props.filter(Boolean).length} · SHORTER FREE LINE = STIFFER LINE`;
        centerPrompt =
          nextProp >= 0
            ? this.teamSize > 1
              ? 'ANANTA’S HAND: PULL THE PROPS OUT [Q / E]'
              : beside
                ? 'PULL THIS PROP OUT [SPACE]'
                : pushing
                  ? 'THE PROPS HOLD IT STRAIGHT · PULL THEM OUT FIRST'
                  : 'SWIM TO THE GOLDEN PROP'
            : !prismLocked
              ? 'PUSH THE GOLDEN CRYSTAL TO THE RIGHT END'
              : playerBraced
                ? 'HOLD [SPACE] AND PUSH'
                : 'BRACE AGAINST THE CRYSTAL';

        if (this.buckleProgress >= 1) {
          this.breakoutTimer = 0.001;
          this.ctx.audio.playBreakoutRiser(1);
          this.ctx.notifyLockSolved(5);
          this.ctx.notifyCenterToast('EULER BUCKLING · AXIS +Y UNLOCKED · EVOLVING INTO 2D WORM', 1.6);
        }
      }
    }

    // Deform 1D filament & halo vertices upward along +Y as buckleProgress grows!
    const posAttr = this.filamentLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    const haloAttr = this.filamentHaloLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    const pieces = 1 + Number(this.props[0]) + Number(this.props[1]);
    for (let i = 0; i <= this.lineSegments; i++) {
      const t = i / this.lineSegments;
      const x = -LINE_END + t * 2 * LINE_END;
      const arch = Math.sin(t * Math.PI);
      // While it still holds it only shivers, in as many waves as there are free pieces
      const shiver = this.buckleProgress > 0 ? 0 : this.push * 0.07 * Math.sin(t * Math.PI * pieces) * Math.sin(elapsed * 38);
      const y = arch * arch * this.buckleProgress * 4.2 + shiver;
      posAttr.setXYZ(i, x, y, 0);
      haloAttr.setXYZ(i, x, y + Math.sin(t * 28 - elapsed * 4.0) * 0.035, -0.04);
    }
    posAttr.needsUpdate = true;
    haloAttr.needsUpdate = true;

    // Animate traveling bio-electric pulses along the buckled thread
    for (const p of this.filamentPulses) {
      const { offset, dir } = p.userData as { offset: number; dir: number };
      const u = (((elapsed * 0.18 * dir + offset) % 1) + 1) % 1;
      const x = -9.6 + u * 19.2;
      const t = (x + 10.5) / 21.0;
      const arch = Math.sin(t * Math.PI);
      p.position.set(x, arch * arch * this.buckleProgress * 4.2, -0.02);
    }

    // Animate our 1D Bioluminescent Bacterium-Worm!
    const velX = (this.playerX - this.prevPlayerX) / Math.max(0.001, dt);
    this.prevPlayerX = this.playerX;
    this.bacterium.update(dt, elapsed, velX, this.buckleProgress);

    if (this.breakoutTimer <= 0) {
      const playerNorm = (this.playerX + 10.5) / 21.0;
      const archP = Math.sin(playerNorm * Math.PI);
      const yPos = archP * archP * this.buckleProgress * 4.2;
      const slope =
        (2 * archP * Math.cos(playerNorm * Math.PI) * Math.PI * this.buckleProgress * 4.2) / 21.0;
      this.bacterium.group.position.set(this.playerX, yPos, 0.08);
      this.bacterium.group.rotation.z = Math.atan(slope);
    }

    if (this.breakoutTimer <= 0) this.frameThread();
    this.page.visible = this.beam.group.visible = this.lockIndex === 0;
    if (this.page.visible) {
      // Only x survives when we cast the flatworm onto the thread.
      this.flat.update(dt, elapsed, this.playerX, -this.pageY, 0.08);
      this.source.set(this.playerX, this.pageY, 0.08);
      this.beam.update(this.source, this.bacterium.group.position, elapsed, 0.49, 0.49, up || down);
    }

    return {
      lockIndex: this.lockIndex,
      controlsOverride: this.lockIndex === 0
        ? '<strong>A / D</strong> Swim left / right · <strong>W / S</strong> 2D up / down' + (this.teamSize > 1 ? ' · <strong>Q / E</strong> Lift disk' : '')
        : this.lockIndex === 2
          ? '<strong>A / D</strong> Fewer / more from the left · <strong>Q / E</strong> Fewer / more from the right · <strong>SPACE</strong> Strike'
          : this.teamSize > 1 && this.lockIndex === 3
            ? '<strong>A / D</strong> Swim · <strong>Q / E</strong> Hold the doors still'
            : undefined,
      metricText,
      centerPrompt,
      strainLevel: strain,
      warpPulse: warp,
    };
  }

  /** Co-op: a teammate solved a lock: catch up through each lock transition in order. */
  private applyTeamLock(target: number): void {
    while (this.lockIndex < Math.min(5, target)) {
      this.lockIndex += 1;
      this.onTeamLock(this.lockIndex);
    }
  }

  /** Same start positions the stage uses when you solve a lock yourself. */
  private onTeamLock(lock: number): void {
    this.placeForLock(lock);
    this.ctx.audio.playLockChime(lock);
  }

  /** Where each lock starts you (and its own counters back to the beginning). */
  private placeForLock(lock: number): void {
    if (lock === 1) {
      this.playerX = -7.5;
      this.prevPlayerX = -7.5;
    } else if (lock === 2) {
      this.playerX = -9.1;
      this.prevPlayerX = -9.1;
    } else if (lock === 3) {
      this.playerX = -4.3;
      this.prevPlayerX = -4.3;
    } else if (lock === 4) {
      this.playerX = -1.0;
      this.prevPlayerX = -1.0;
      this.loopWraps = 0;
    } else if (lock === 5) {
      this.playerX = -5.0;
      this.prevPlayerX = -5.0;
      this.buckleProgress = 0;
      this.push = 0;
    }
  }

  /** Ananta's Hand (Q / E). Only the player holding lets go, or every other screen would pull it down again. */
  private hand(value: number, input: InputState, up: number, down: number, dt: number): number {
    const on = input.keys.has('KeyQ') || input.keys.has('KeyE');
    if (on) this.myHand = true;
    if (!this.myHand) return value;
    const next = Math.max(0, Math.min(1, value + (on ? up : -down) * dt));
    if (!on && next === 0) this.myHand = false;
    return next;
  }

  setTeamSize(players: number): void {
    if (players < this.teamSize) this.diskLift = this.phageHold = this.doorHold = 0; // the one holding may have left
    this.teamSize = players;
  }

  /** Co-op: one shared wire: the same disks, the same sweeping bead, the same golden block. */
  sharedFields(): SharedField[] {
    return [
      { key: 'diskLift', kind: 'any', get: () => this.diskLift, set: (v) => (this.diskLift = v as number) },
      { key: 'phageHold', kind: 'any', get: () => this.phageHold, set: (v) => (this.phageHold = v as number) },
      { key: 'lockIndex', kind: 'lock', get: () => this.lockIndex, set: (v) => this.applyTeamLock(v as number) },
      { key: 'sweeperX', kind: 'host', get: () => this.sweeperX, set: (v) => (this.sweeperX = v as number) },
      { key: 'sweeperDir', kind: 'host', get: () => this.sweeperDir, set: (v) => (this.sweeperDir = v as number) },
      { key: 'prismX', kind: 'any', get: () => this.prismX, set: (v) => (this.prismX = v as number) },
      ...this.row.fields(),
      { key: 'doorClock', kind: 'host', get: () => this.doorClock, set: (v) => (this.doorClock = v as number) },
      { key: 'doorHold', kind: 'any', get: () => this.doorHold, set: (v) => (this.doorHold = v as number) },
      { key: 'propsOut', kind: 'max', get: () => this.props.reduce((n, up) => n + Number(!up), 0), set: (v) => this.props.forEach((_, i) => { if (i < Number(v)) this.props[i] = false; }) },
    ];
  }

  dispose(): void {
    this.flat.dispose();
    this.ctx.scene.remove(this.root);
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
      const mat = (obj as THREE.Mesh).material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) mat.dispose();
    });
  }
}
