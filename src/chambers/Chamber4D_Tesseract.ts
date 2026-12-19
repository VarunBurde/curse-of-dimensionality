import * as THREE from 'three';
import {
  ChamberContext,
  ChamberController,
  ChamberUpdateResult,
  InputState,
  PowerId,
  STAGE_CATALOG,
  SharedField,
} from '../core/types';
import { ProjectionBeam } from '../entities/ProjectionBeam';
import { WBlinkFx } from '../entities/WBlink';
import { generateTesseract4D, perspectiveScale4D, project4DTo3D, rotate4D } from '../core/mathND';
import { colorForW, createHyperSliceMaterial } from '../shaders/hyperSliceShaders';
import { HigherDimensionalBeing, Human3DAvatar } from '../entities/DimensionalBeings';

/** A trefoil knot that can relax into a plain loop (k = 0 knot … 1 untied circle). */
class KnotCurve extends THREE.Curve<THREE.Vector3> {
  k = 0;
  constructor(private scale = 0.62) {
    super();
  }
  getPoint(t: number, target = new THREE.Vector3()): THREE.Vector3 {
    const a = t * Math.PI * 2;
    const kx = Math.sin(a) + 2 * Math.sin(2 * a);
    const ky = Math.cos(a) - 2 * Math.cos(2 * a);
    const kz = -Math.sin(3 * a);
    const cx = 2.6 * Math.cos(a);
    const cy = 2.6 * Math.sin(a);
    const e = this.k * this.k * (3 - 2 * this.k);
    return target.set((kx + (cx - kx) * e) * this.scale, (ky + (cy - ky) * e) * this.scale, kz * (1 - e) * this.scale * 1.4);
  }
}

interface HyperPlatform {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  sx: number;
  sz: number;
  wMin: number;
  wMax: number;
}

export class Chamber4D_Tesseract implements ChamberController {
  readonly meta = STAGE_CATALOG[4];

  private ctx!: ChamberContext;
  private root = new THREE.Group();

  private playerBeing!: HigherDimensionalBeing;
  private miniHuman!: Human3DAvatar;
  private beam = new ProjectionBeam();
  private shadowTarget = new THREE.Vector3();
  private playerPos = new THREE.Vector3(-5.8, 0.55, 0);
  private wCoord = -1.6; // Continuous 4th spatial coordinate [-2, +2]

  private palaceWire!: THREE.LineSegments;
  private palaceData = generateTesseract4D(6.2);
  private ambientLight!: THREE.AmbientLight;
  private wLight!: THREE.PointLight;

  // Lock 1: W-Slice Navigation carrying 4D Hyper-Core from w=-1.6 to w=+1.6
  private lock1Group = new THREE.Group();
  private platforms: HyperPlatform[] = [];
  private coreMesh!: THREE.Mesh;
  private holdingCore = false;
  private lock1Goal!: THREE.Mesh;

  // Lock 2: 8-Cell Hyperspace Containment (6 spatial walls + locking -W and +W endcaps!)
  private lock2Group = new THREE.Group();
  private driftingSpark!: THREE.Mesh;
  private sparkW = 0;
  private negWSealed = false;
  private posWSealed = false;
  private endcapNegMesh!: THREE.Mesh;
  private endcapPosMesh!: THREE.Mesh;

  // Lock 3: three sealed chests. From W you see inside them and reach in without opening a lid.
  private chestGroup = new THREE.Group();
  private chests: { group: THREE.Group; walls: THREE.MeshStandardMaterial; inside: THREE.Object3D; x: number; z: number; hasKey: boolean; looked: boolean }[] = [];
  private keyMesh!: THREE.Mesh;
  private keyHeld = false;
  private keyPlaced = false;
  private readonly keyChest = 2;
  private readonly keyPedestal = new THREE.Vector3(0, 0.55, 3.0);
  private pedestalMesh!: THREE.Mesh;

  // Lock 5: turn a tesseract through W until its 3D shadow matches an outline
  private shadowGroup = new THREE.Group();
  private shadowLines!: THREE.LineSegments;
  private targetLines!: THREE.LineSegments;
  private shadowStone!: THREE.Mesh;
  private shadowAngle = 0;
  private shadowRound = 0;
  private shadowHold = 0;
  private readonly shadowTargets = [0.42, 0.95, 1.28];
  private readonly shadowTess = generateTesseract4D(1.0);
  private readonly shadowStonePos = new THREE.Vector3(0, 0.55, 2.6);

  // Lock 4: the knotted thread (in 4D every knot falls open: one strand slips past the other along W)
  private knotGroup = new THREE.Group();
  private knotCurve = new KnotCurve(0.82);
  private knotMesh!: THREE.Mesh;
  private knotMat!: THREE.MeshStandardMaterial;
  private knotPlate!: THREE.Mesh;
  private knotUntie = 0; // 0 knotted … 1 a plain loop
  private knotUntying = false;
  private readonly knotLiftW = 1.3;

  // Lock 4: Breakout (4D -> 5D Causal Split across w = -1.5, 0, +1.5 simultaneously!)
  private lock3Group = new THREE.Group();
  private readonly plateWs = [-1.5, 0.0, 1.5];
  private plateMeshes: THREE.Mesh[] = [];
  private echoMeshes: THREE.Mesh[] = [];
  private pinnedEchoWs: Set<number> = new Set(); // indices 0, 1, 2
  /** Co-op: friends in this world (position and W). A friend on a plate holds it for the team. */
  private coopFriends: { x: number; z: number; w: number }[] = [];
  private shatterProgress = 0;
  private breakoutTimer = 0;

  private lockIndex = 0;
  private hintIntensity = 0;

  // ---- W-Blink (Hanumān's gift from the 3D temple): hop a few steps along W and back ----
  private blinkFx = new WBlinkFx();
  private blinkDir = new THREE.Vector3(1, 0, 0);
  private blinkCooldown = 0;

  enter(ctx: ChamberContext): void {
    this.ctx = ctx;
    this.root = new THREE.Group();
    this.lockIndex = 0;
    this.playerPos.set(-5.8, 0.55, 0);
    this.wCoord = -1.6;
    this.holdingCore = false;
    this.negWSealed = false;
    this.posWSealed = false;
    this.pinnedEchoWs.clear();
    this.shatterProgress = 0;
    this.breakoutTimer = 0;
    this.hintIntensity = 0;
    this.knotUntie = 0;
    this.knotUntying = false;
    this.keyHeld = false;
    this.keyPlaced = false;

    this.framePalace();

    this.ambientLight = new THREE.AmbientLight(0x00f0ff, 0.55);
    this.root.add(this.ambientLight);
    this.wLight = new THREE.PointLight(0x00f0ff, 3.0, 35);
    this.wLight.position.set(0, 8, 4);
    this.root.add(this.wLight);

    // Enclosing 4D Crystal Tesseract Palace wireframe
    const edgeBuf = new Float32Array(this.palaceData.edges.length * 2 * 3);
    const wireGeo = new THREE.BufferGeometry();
    wireGeo.setAttribute('position', new THREE.BufferAttribute(edgeBuf, 3));
    this.palaceWire = new THREE.LineSegments(
      wireGeo,
      new THREE.LineBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.45 })
    );
    this.root.add(this.palaceWire);

    // Player ascended into a 4D Celestial Higher-Dimensional Being!
    this.playerBeing = new HigherDimensionalBeing({
      scale: 0.34,
      withGazeCone: false,
    });
    this.root.add(this.playerBeing.group);

    this.buildLock1();
    // A small copy of the temple sits below the first bridge. The hollow
    // frame shows the volume available to your *three*-dimensional shadow.
    const room = new THREE.Group();
    room.position.set(0, -5.1, 1.25);
    const frame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(13.6, 3.1, 4.8)),
      new THREE.LineBasicMaterial({ color: 0x52d6bd, transparent: true, opacity: 0.32 })
    );
    frame.position.y = 1.55;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(13.6, 4.8),
      new THREE.MeshBasicMaterial({ color: 0x1f5c69, side: THREE.DoubleSide })
    );
    floor.rotation.x = -Math.PI / 2;
    this.miniHuman = new Human3DAvatar(1, 0x82ffe1, 0x448899);
    this.miniHuman.projectTraveller();
    this.miniHuman.group.rotation.y = Math.PI;
    // Light the projected spark and keep the light local to the miniature.
    const key = new THREE.PointLight(0xffefd1, 31, 4.4, 2);
    key.position.set(-.88,2.48,-1.48);
    const mark = new THREE.Mesh(new THREE.RingGeometry(.54,.61,44),
      new THREE.MeshBasicMaterial({color:0xffdb81,side:THREE.DoubleSide}));
    mark.position.y = .022;
    mark.rotation.x = -Math.PI/2;
    this.miniHuman.group.add(key,mark);
    room.add(frame, floor, this.miniHuman.group);
    this.lock1Group.add(room, this.beam.group);
    this.buildChests();
    this.buildKnot();
    this.buildShadow();
    this.buildLock2();
    this.buildLock3();
    this.updateLockVisibility();

    this.root.add(this.blinkFx.group);
    ctx.scene.add(this.root);
    ctx.audio.setDimensionAmbience(4);
  }

  private buildLock1(): void {
    this.lock1Group = new THREE.Group();
    this.platforms = [];

    const specs: [number, number, number, number, number, number][] = [
      // [x, z, sx, sz, wMin, wMax] — generous X overlap so crossing at the matching W-slice is seamless
      [-5.6, 0, 4.0, 4.4, -2.1, 2.1],  // West home platform (x: -7.6 .. -3.6)
      [-1.9, 0, 4.2, 3.4, -2.0, 0.45], // Cyan-Violet bridge segment (x: -4.0 .. +0.2)
      [1.9, 0, 4.2, 3.4, -0.45, 2.0],  // Violet-Magenta bridge segment (x: -0.2 .. +4.0)
      [5.6, 0, 4.0, 4.4, -2.1, 2.1],   // East destination platform (x: +3.6 .. +7.6)
    ];

    for (const [x, z, sx, sz, wMin, wMax] of specs) {
      const mat = createHyperSliceMaterial((wMin + wMax) * 0.5);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.25, sz), mat);
      mesh.position.set(x, 0, z);
      this.platforms.push({ mesh, x, z, sx, sz, wMin, wMax });
      this.lock1Group.add(mesh);
    }

    // 4D Hyper-Core spawns on West pedestal at w = -1.6
    this.coreMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.42, 0),
      new THREE.MeshBasicMaterial({ color: 0x00f0ff, wireframe: true })
    );
    this.coreMesh.position.set(-5.6, 0.9, 0);
    this.lock1Group.add(this.coreMesh);

    // East Vault receptacle (materializes ONLY when w > +1.15!)
    this.lock1Goal = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.12, 12, 36),
      new THREE.MeshBasicMaterial({ color: 0xff00aa, transparent: true, opacity: 0.9 })
    );
    this.lock1Goal.rotation.x = Math.PI / 2;
    this.lock1Goal.position.set(5.8, 0.25, 0);
    this.lock1Group.add(this.lock1Goal);

    this.root.add(this.lock1Group);
  }

  private buildLock2(): void {
    this.lock2Group = new THREE.Group();

    // Base arena deck across all W
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(11, 0.2, 11),
      new THREE.MeshStandardMaterial({ color: 0x0c1020, metalness: 0.7, roughness: 0.3 })
    );
    this.lock2Group.add(deck);

    // 6-sided 3D glass cage at center (already sealed in X,Y,Z—but open in -W and +W!)
    const cageEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(3.4, 3.4, 3.4)),
      new THREE.LineBasicMaterial({ color: 0x94a3b8 })
    );
    cageEdges.position.set(0, 1.8, 0);
    this.lock2Group.add(cageEdges);

    // Unstable 4D Singularity drifting along W
    this.driftingSpark = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.65, 1),
      new THREE.MeshBasicMaterial({ color: 0xf5c451 })
    );
    this.driftingSpark.position.set(0, 1.8, 0);
    this.lock2Group.add(this.driftingSpark);

    // -W (Cyan) & +W (Magenta) Hyper-Endcap Cells that player seals to complete the 8-Cell Cage!
    this.endcapNegMesh = new THREE.Mesh(
      new THREE.BoxGeometry(3.55, 3.55, 3.55),
      createHyperSliceMaterial(-1.6)
    );
    this.endcapNegMesh.position.set(0, 1.8, 0);
    this.endcapNegMesh.visible = false;

    this.endcapPosMesh = new THREE.Mesh(
      new THREE.BoxGeometry(3.55, 3.55, 3.55),
      createHyperSliceMaterial(1.6)
    );
    this.endcapPosMesh.position.set(0, 1.8, 0);
    this.endcapPosMesh.visible = false;

    this.lock2Group.add(this.endcapNegMesh, this.endcapPosMesh);
    this.root.add(this.lock2Group);
  }

  private buildLock3(): void {
    this.lock3Group = new THREE.Group();

    const deck = new THREE.Mesh(
      new THREE.CylinderGeometry(5.6, 5.8, 0.24, 48),
      new THREE.MeshStandardMaterial({ color: 0x0c0e1d, metalness: 0.75, roughness: 0.25 })
    );
    this.lock3Group.add(deck);

    // Three pressure plates at w = -1.5 (Cyan), w = 0.0 (Violet), w = +1.5 (Magenta)
    this.plateMeshes = [];
    this.echoMeshes = [];
    const plateCoords: [number, number][] = [
      [-2.8, 0],
      [0, -2.5],
      [2.8, 0],
    ];

    for (let i = 0; i < 3; i++) {
      const [px, pz] = plateCoords[i];
      const wVal = this.plateWs[i];
      const plate = new THREE.Mesh(
        new THREE.CylinderGeometry(1.0, 1.1, 0.16, 24),
        new THREE.MeshBasicMaterial({
          color: colorForW(wVal),
          transparent: true,
          opacity: 0.85,
        })
      );
      plate.position.set(px, 0.16, pz);
      plate.userData = { px, pz, wVal };
      this.plateMeshes.push(plate);
      this.lock3Group.add(plate);

      // Golden 5D Causal Echo Avatar spawned when player bifurcates onto this plate!
      const echo = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.5, 0),
        new THREE.MeshBasicMaterial({
          color: 0xffd166,
          wireframe: true,
          transparent: true,
          opacity: 0.95,
        })
      );
      echo.position.set(px, 0.85, pz);
      echo.visible = false;
      this.echoMeshes.push(echo);
      this.lock3Group.add(echo);
    }

    this.root.add(this.lock3Group);
  }

  private buildChests(): void {
    const xs = [-3.4, 0, 3.4];
    this.chests = xs.map((x, i) => {
      const group = new THREE.Group();
      group.position.set(x, 0, -0.6);
      const walls = new THREE.MeshStandardMaterial({ color: 0xb07a3c, emissive: 0x5a3210, emissiveIntensity: 0.9, roughness: 0.6, metalness: 0.1, transparent: true, opacity: 1 });
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.4, 1.5), walls);
      box.position.y = 0.7;
      const lid = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 1.6), walls);
      lid.position.y = 1.5;
      // A glowing outline stays visible even when the walls fade (you always know where the box is)
      const outline = new THREE.LineSegments(
        new THREE.EdgesGeometry(new THREE.BoxGeometry(2.0, 1.6, 1.5)),
        new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9 })
      );
      outline.position.y = 0.8;
      group.add(outline);
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.28, 0.06), new THREE.MeshStandardMaterial({ color: 0xf5c451, metalness: 0.8, roughness: 0.3 }));
      lock.position.set(0, 1.15, 0.78);
      lock.scale.setScalar(1.4);
      const band = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.1, 1.55), new THREE.MeshStandardMaterial({ color: 0x3f3f46, metalness: 0.7, roughness: 0.4, transparent: true }));
      band.position.y = 1.0;
      // What's inside: a pebble, a little shell, or the golden key
      let inside: THREE.Object3D;
      if (i === this.keyChest) {
        this.keyMesh = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 8, 20), new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xa86f00, emissiveIntensity: 0.8, metalness: 0.7 }));
        const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.07), new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xa86f00, emissiveIntensity: 0.8, metalness: 0.7 }));
        shaft.position.x = 0.32;
        this.keyMesh.add(shaft);
        this.keyMesh.position.y = 0.6;
        this.keyMesh.scale.setScalar(1.8);
        inside = this.keyMesh;
      } else if (i === 0) {
        inside = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), new THREE.MeshStandardMaterial({ color: 0x9ca3af, emissive: 0x374151, emissiveIntensity: 0.6 }));
        inside.position.y = 0.5;
      } else {
        inside = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.62, 7), new THREE.MeshStandardMaterial({ color: 0xfbcfe8, emissive: 0x7a2350, emissiveIntensity: 0.6 }));
        inside.position.y = 0.5;
      }
      group.add(box, lid, lock, band, inside);
      this.chestGroup.add(group);
      return { group, walls, inside, x, z: -0.6, hasKey: i === this.keyChest, looked: false };
    });
    this.pedestalMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.7, 0.5, 20),
      new THREE.MeshStandardMaterial({ color: 0x334155, emissive: 0x00f0ff, emissiveIntensity: 0.25 })
    );
    this.pedestalMesh.position.set(this.keyPedestal.x, 0.25, this.keyPedestal.z);
    this.chestGroup.add(this.pedestalMesh);
    const glow = new THREE.PointLight(0xffd27a, 2.5, 8);
    glow.position.set(0, 3, 0);
    this.chestGroup.add(glow);
    this.root.add(this.chestGroup);
  }

  private buildKnot(): void {
    this.knotMat = new THREE.MeshStandardMaterial({ color: 0xf5c451, emissive: 0xa86f00, emissiveIntensity: 0.9, roughness: 0.35, metalness: 0.3 });
    this.knotMesh = new THREE.Mesh(new THREE.TubeGeometry(this.knotCurve, 220, 0.17, 10, true), this.knotMat);
    this.knotMesh.position.set(0, 3.3, -1.0);
    this.knotGroup.add(this.knotMesh);
    this.knotPlate = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.15, 40),
      new THREE.MeshBasicMaterial({ color: 0xff00aa, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
    );
    this.knotPlate.rotation.x = -Math.PI / 2;
    this.knotPlate.position.set(0, 0.06, 0.6);
    this.knotGroup.add(this.knotPlate);
    const glow = new THREE.PointLight(0xffd27a, 3, 9);
    glow.position.set(0, 3.2, 0.5);
    this.knotGroup.add(glow);
    this.root.add(this.knotGroup);
  }

  private buildShadow(): void {
    const edges = this.shadowTess.edges.length;
    const mk = (color: number, opacity: number) =>
      new THREE.LineSegments(
        new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(edges * 2 * 3), 3)),
        new THREE.LineBasicMaterial({ color, transparent: true, opacity })
      );
    this.shadowLines = mk(0x67e8f9, 0.95);
    this.targetLines = mk(0x4ade80, 0.45);
    for (const l of [this.shadowLines, this.targetLines]) {
      l.position.set(0, 3.4, -1.2);
      l.scale.setScalar(1.25);
      this.shadowGroup.add(l);
    }
    this.shadowStone = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.15, 40),
      new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
    );
    this.shadowStone.rotation.x = -Math.PI / 2;
    this.shadowStone.position.set(this.shadowStonePos.x, 0.06, this.shadowStonePos.z);
    this.shadowGroup.add(this.shadowStone);
    const glow = new THREE.PointLight(0x67e8f9, 2.5, 10);
    glow.position.set(0, 3.4, 0);
    this.shadowGroup.add(glow);
    this.root.add(this.shadowGroup);
    this.drawShadow(this.targetLines, this.shadowTargets[0]);
  }

  /** The tesseract turned by `angle` in the XW plane (plus a small fixed tilt), drawn as its 3D shadow. */
  private drawShadow(lines: THREE.LineSegments, angle: number): void {
    const pts = this.shadowTess.vertices.map((v) => project4DTo3D(rotate4D(rotate4D(v, 'XW', angle), 'YZ', 0.5), 3.4));
    const attr = lines.geometry.getAttribute('position') as THREE.BufferAttribute;
    this.shadowTess.edges.forEach(([i, j], k) => {
      attr.setXYZ(k * 2, pts[i].x, pts[i].y, pts[i].z);
      attr.setXYZ(k * 2 + 1, pts[j].x, pts[j].y, pts[j].z);
    });
    attr.needsUpdate = true;
  }

  /** How far the shadow is from the outline (a quarter turn brings a tesseract back to the same shadow). */
  private shadowOff(): number {
    const q = Math.PI / 2;
    const d = (((this.shadowAngle - this.shadowTargets[Math.min(2, this.shadowRound)]) % q) + q) % q;
    return Math.min(d, q - d);
  }

  private rebuildKnot(): void {
    this.knotCurve.k = this.knotUntie;
    this.knotMesh.geometry.dispose();
    this.knotMesh.geometry = new THREE.TubeGeometry(this.knotCurve, 220, 0.17, 10, true);
  }

  private updateLockVisibility(): void {
    this.lock1Group.visible = this.lockIndex === 0;
    this.lock2Group.visible = this.lockIndex === 1;
    this.chestGroup.visible = this.lockIndex === 2;
    this.knotGroup.visible = this.lockIndex === 3;
    this.shadowGroup.visible = this.lockIndex === 4;
    this.lock3Group.visible = this.lockIndex === 5;
  }

  resetCurrentLock(): void {
    if (this.lockIndex === 0) {
      this.playerPos.set(-5.8, 0.55, 0);
      this.wCoord = -1.6;
      this.miniHuman.group.rotation.y = Math.PI;
      this.holdingCore = false;
      this.coreMesh.position.set(-5.6, 0.9, 0);
    } else if (this.lockIndex === 1) {
      this.negWSealed = false;
      this.posWSealed = false;
      this.wCoord = 0;
      this.playerPos.set(0, 0.55, 3.8);
    } else if (this.lockIndex === 2) {
      this.keyHeld = false;
      this.keyPlaced = false;
      this.chests[this.keyChest].group.add(this.keyMesh);
      this.keyMesh.position.set(0, 0.45, 0);
      this.wCoord = 0;
      this.playerPos.set(0, 0.55, 3.6);
    } else if (this.lockIndex === 4) {
      this.shadowAngle = 0;
      this.shadowHold = 0;
      this.playerPos.set(0, 0.55, 3.6);
    } else if (this.lockIndex === 3) {
      this.knotUntie = 0;
      this.knotUntying = false;
      this.rebuildKnot();
      this.wCoord = 0;
      this.playerPos.set(0, 0.55, 3.6);
    } else {
      this.pinnedEchoWs.clear();
      this.echoMeshes.forEach((m) => (m.visible = false));
      this.shatterProgress = 0;
    }
    this.ctx.audio.playPulse(240, 0.14);
  }

  setCoopFriends(friends: { x: number; y: number; z: number; w: number }[]): void {
    this.coopFriends = friends;
  }

  getW(): number {
    return this.wCoord;
  }

  getFocusPoint(): THREE.Vector3 {
    return this.playerPos.clone();
  }

  triggerGhostHint(): string {
    this.hintIntensity = 1.0;
    if (this.lockIndex === 0) {
      return 'INTUITION: Grab the Cyan Core at w = -1.6 [SPACE], cross the Cyan bridge, slide W toward +1.6 [E] mid-bridge so the Magenta bridge solidifies, and deposit in the Magenta Ring!';
    }
    if (this.lockIndex === 1) {
      return 'INTUITION: A 3D box only has 6 walls—the core escapes along ±W! Slide W to -1.5 [Q] and press SPACE to cap -W, then slide W to +1.5 [E] and press SPACE to cap +W (8-Cell Cage)!';
    }
    if (this.lockIndex === 2) {
      return 'HINT: At W = 0 the chests are solid wood. Slide along W (Q or E) until their walls turn see-through, look for the golden key, stand at that chest and press SPACE to reach in. Then put the key on the glowing pedestal (SPACE).';
    }
    if (this.lockIndex === 4) {
      return 'HINT: Stand in the cyan ring. Hold Z or C to turn the tesseract through W. Watch the bright shadow: when it lies exactly on the faint green outline, let go and hold still.';
    }
    if (this.lockIndex === 3) {
      return 'HINT: Stand in the pink ring under the knot. Slide yourself along W with E until the rope glows pink (W above +1.3), then press SPACE: the strand slips past along W and the knot falls open.';
    }
    return 'INTUITION: Visit each plate at its matching W-slice (w = -1.5 Cyan, w = 0.0 Violet, w = +1.5 Magenta) and press SPACE to fork a Golden 5D Self holding all three at once!';
  }

  private updatePalaceWireframe(elapsed: number): void {
    const posAttr = this.palaceWire.geometry.getAttribute('position') as THREE.BufferAttribute;
    const rotated = this.palaceData.vertices.map((v) => {
      let r = rotate4D(v, 'XW', this.wCoord * 0.48 + elapsed * 0.08);
      r = rotate4D(r, 'ZW', elapsed * 0.11);
      return r;
    });

    let ptr = 0;
    for (const [i, j] of this.palaceData.edges) {
      const a = project4DTo3D(rotated[i], 14.5);
      const b = project4DTo3D(rotated[j], 14.5);
      posAttr.setXYZ(ptr++, a.x, a.y + 1.5, a.z);
      posAttr.setXYZ(ptr++, b.x, b.y + 1.5, b.z);
    }
    posAttr.needsUpdate = true;

    const wCol = colorForW(this.wCoord);
    (this.palaceWire.material as THREE.LineBasicMaterial).color.copy(wCol);
    this.wLight.color.copy(wCol);
    this.ambientLight.color.copy(wCol);
    this.playerBeing.setWColor(this.wCoord);
  }

  private framePalace(): void {
    const camera = this.ctx.camera;
    const scale = Math.max(1, 1.27 / camera.aspect);
    const x = window.innerWidth > 760 ? -1.8 : 0;
    camera.position.set(x, 11.5 * scale, 13.5 * scale);
    // Leave space for the subtitles on a phone held sideways.
    const short = window.innerHeight <= 560 && this.lockIndex === 0;
    camera.lookAt(x, short ? -2.3 : -0.45, 0);
  }

  update(dt: number, elapsed: number, input: InputState): ChamberUpdateResult {
    this.framePalace();
    this.hintIntensity = Math.max(0, this.hintIntensity - dt * 0.42);

    // Continuous 4th spatial dimension W-slicing via Q / E or Mouse Wheel
    const dw =
      (input.keys.has('KeyE') ? 1 : 0) -
      (input.keys.has('KeyQ') ? 1 : 0) +
      input.wheelDelta * 0.35;
    this.wCoord = Math.max(-2.0, Math.min(2.0, this.wCoord + dw * 1.45 * dt));

    this.ctx.audio.setTensionModulation(0.25 + Math.abs(dw) * 0.3, this.wCoord);
    this.updatePalaceWireframe(elapsed);

    const dx =
      (input.keys.has('KeyD') || input.keys.has('ArrowRight') ? 1 : 0) -
      (input.keys.has('KeyA') || input.keys.has('ArrowLeft') ? 1 : 0);
    const dz =
      (input.keys.has('KeyS') || input.keys.has('ArrowDown') ? 1 : 0) -
      (input.keys.has('KeyW') || input.keys.has('ArrowUp') ? 1 : 0);

    const move = new THREE.Vector3(dx, 0, dz);
    if (move.lengthSq() > 0) move.normalize().multiplyScalar(6.2 * dt);

    let metricText = '';
    let centerPrompt = '';
    let strain = 0.14;
    let warp = 0;

    // W-Blink: a golden ring a few steps ahead (the way you last moved); F lands you there.
    // It only lands where you could walk, so the W puzzles still need W.
    if (move.lengthSq() > 0) this.blinkDir.copy(move).normalize();
    this.blinkCooldown = Math.max(0, this.blinkCooldown - dt);
    if (this.ctx.hasPower('blink') && this.breakoutTimer <= 0) {
      const target = this.playerPos.clone().addScaledVector(this.blinkDir, 3.2);
      const valid = this.canBlinkTo(target.x, target.z);
      this.blinkFx.showTarget(new THREE.Vector3(target.x, 0.1, target.z), valid, elapsed, 0.8);
      if (input.justPressed.has('KeyF') && this.blinkCooldown <= 0) {
        if (valid) {
          this.blinkFx.trigger(new THREE.Vector3(this.playerPos.x, 0.1, this.playerPos.z), new THREE.Vector3(target.x, 0.1, target.z));
          this.playerPos.set(target.x, this.playerPos.y, target.z);
          this.blinkCooldown = 0.5;
          this.ctx.audio.playPulse(880, 0.18, 'sine');
        } else {
          this.ctx.audio.playErrorThud();
          this.ctx.notifyCenterToast('NOTHING TO STAND ON THERE AT THIS W · BLINK SOMEWHERE SOLID', 1.6);
        }
      }
    } else {
      this.blinkFx.showTarget(null, false, elapsed);
    }
    warp = Math.max(warp, this.blinkFx.update(dt));

    if (this.lockIndex === 0) {
      // Lock 1: W-Slice Navigation carrying 4D Hyper-Core from w=-1.6 to w=+1.6
      const candidate = this.playerPos.clone().add(move);

      let supported = false;
      for (const p of this.platforms) {
        const existsNow = this.wCoord >= p.wMin && this.wCoord <= p.wMax;
        const mat = p.mesh.material as THREE.ShaderMaterial;
        mat.uniforms.uTime.value = elapsed;
        mat.uniforms.uWValue.value = this.wCoord;
        mat.uniforms.uOpacity.value = existsNow ? 0.78 : 0.09;
        p.mesh.scale.y = existsNow ? 1.0 : 0.18;

        if (
          existsNow &&
          Math.abs(candidate.x - p.x) <= p.sx * 0.5 &&
          Math.abs(candidate.z - p.z) <= p.sz * 0.5
        ) {
          supported = true;
        }
      }

      if (supported) {
        this.playerPos.copy(candidate);
      }

      const goalExists = this.wCoord >= 1.1;
      (this.lock1Goal.material as THREE.MeshBasicMaterial).opacity = goalExists ? 0.95 : 0.14;
      this.lock1Goal.scale.setScalar(goalExists ? 1.0 : 0.55);

      if (!this.holdingCore) {
        const coreExists = this.wCoord <= -1.0;
        this.coreMesh.visible = coreExists || this.hintIntensity > 0.1;
        this.coreMesh.rotation.y = elapsed * 2.2;
        if (coreExists && this.playerPos.distanceTo(new THREE.Vector3(-5.6, 0.55, 0)) < 1.6 && input.justPressed.has('Space')) {
          this.holdingCore = true;
          this.ctx.audio.playPulse(523.25, 0.22, 'triangle');
          this.ctx.notifyCenterToast('4D CORE ACQUIRED · SLIDE W TO +1.6 [E] AS YOU CROSS', 2.2);
        }
      } else {
        this.coreMesh.visible = true;
        this.coreMesh.position.set(this.playerPos.x, 1.35, this.playerPos.z);
        this.coreMesh.rotation.y = elapsed * 3.5;

        if (goalExists && this.playerPos.distanceTo(new THREE.Vector3(5.8, 0.55, 0)) < 1.6) {
          this.lockIndex = 1;
          this.playerPos.set(0, 0.55, 3.8);
          this.wCoord = 0;
          this.updateLockVisibility();
          this.ctx.audio.playLockChime(1);
          this.ctx.notifyLockSolved(0);
          this.ctx.notifyCenterToast('LOCK I SOLVED · SEAL THE CORE IN ALL 8 CELLS (±W)', 2.4);
        }
      }

      metricText = `4D  W ${this.wCoord.toFixed(2)}  →  3D AJITA  ×${perspectiveScale4D(this.wCoord, 5).toFixed(2)}\n${this.holdingCore ? 'CARRIED · RIGHT RING AT W ≥ 1.1' : 'CORE · LEFT SIDE AT W ≤ −1.0'}`;
      centerPrompt = !this.holdingCore
        ? this.wCoord <= -1.0
          ? 'PRESS [SPACE] TO PICK UP 4D CORE'
          : 'SLIDE W NEGATIVE [Q] TO REVEAL CORE'
        : this.playerPos.x > 3.5 && !goalExists
          ? 'SLIDE W POSITIVE [E] TO MATERIALIZE MAGENTA VAULT'
          : 'USE [Q/E] MID-BRIDGE TO SHIFT PLATFORMS INTO EXISTENCE';
    } else if (this.lockIndex === 1) {
      // Lock 2: 8-Cell Hyperspace Containment (-W and +W endcap cells!)
      const candidate = this.playerPos.clone().add(move);
      candidate.x = Math.max(-4.8, Math.min(4.8, candidate.x));
      candidate.z = Math.max(-4.8, Math.min(4.8, candidate.z));
      this.playerPos.copy(candidate);

      this.sparkW = Math.sin(elapsed * 1.35) * 1.45;
      const distW = Math.abs(this.sparkW - this.wCoord);
      this.driftingSpark.scale.setScalar(Math.max(0.15, 1.15 - distW * 0.55));
      this.driftingSpark.rotation.y = elapsed * 2.4;

      const atNegCap = this.wCoord <= -1.35;
      const atPosCap = this.wCoord >= 1.35;

      if (atNegCap && !this.negWSealed && input.justPressed.has('Space')) {
        this.negWSealed = true;
        this.endcapNegMesh.visible = true;
        this.ctx.audio.playPulse(440, 0.24, 'triangle');
        this.ctx.notifyCenterToast('CELL 7/8 (−W CYAN ENDCAP) SEALED!', 1.5);
      }
      if (atPosCap && !this.posWSealed && input.justPressed.has('Space')) {
        this.posWSealed = true;
        this.endcapPosMesh.visible = true;
        this.ctx.audio.playPulse(587.33, 0.24, 'triangle');
        this.ctx.notifyCenterToast('CELL 8/8 (+W MAGENTA ENDCAP) SEALED!', 1.5);
      }

      (this.endcapNegMesh.material as THREE.ShaderMaterial).uniforms.uTime.value = elapsed;
      (this.endcapPosMesh.material as THREE.ShaderMaterial).uniforms.uTime.value = elapsed;

      const sealedCount = 6 + (this.negWSealed ? 1 : 0) + (this.posWSealed ? 1 : 0);
      metricText = `W-SLICE: ${this.wCoord >= 0 ? '+' : ''}${this.wCoord.toFixed(2)}  |  SPARK W: ${this.sparkW.toFixed(2)}\n8-CELL CAGE: ${sealedCount} / 8 CELLS SEALED  (−W: ${this.negWSealed ? 'LOCKED' : 'OPEN'}, +W: ${this.posWSealed ? 'LOCKED' : 'OPEN'})`;

      if (atNegCap && !this.negWSealed) {
        centerPrompt = 'AT −W BOUNDARY · PRESS [SPACE] TO SEAL 7TH CELL';
      } else if (atPosCap && !this.posWSealed) {
        centerPrompt = 'AT +W BOUNDARY · PRESS [SPACE] TO SEAL 8TH CELL';
      } else {
        centerPrompt = !this.negWSealed
          ? 'SLIDE W TO −1.5 [Q] TO SEAL −W ENDCAP'
          : 'SLIDE W TO +1.5 [E] TO SEAL +W ENDCAP';
      }

      if (this.negWSealed && this.posWSealed) {
        this.lockIndex = 2;
        this.playerPos.set(0, 0.55, 3.6);
        this.wCoord = 0;
        this.updateLockVisibility();
        this.ctx.audio.playLockChime(2);
        this.ctx.notifyLockSolved(1);
        this.ctx.notifyCenterToast('8-CELL CAGE COMPLETE · NOW, THE SEALED CHESTS', 2.6);
      }
    } else if (this.lockIndex === 2) {
      // Lock 3: see inside sealed chests from W, and reach in without opening them
      const candidate = this.playerPos.clone().add(move);
      const blockedByChest = this.chests.some((c) => Math.abs(candidate.x - c.x) < 1.3 && Math.abs(candidate.z - c.z) < 1.0);
      if (Math.hypot(candidate.x, candidate.z) < 5.0 && !blockedByChest) this.playerPos.copy(candidate);
      const see = Math.max(0, Math.min(1, (Math.abs(this.wCoord) - 0.35) / 0.75)); // 0 solid … 1 see-through
      let near: (typeof this.chests)[number] | null = null;
      for (const c of this.chests) {
        c.walls.opacity = 1 - see * 0.85;
        c.walls.depthWrite = see < 0.5;
        c.group.children.forEach((o) => {
          const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
          // (The glowing outline stays bright, so you always know where the box is)
          if (m && m !== c.walls && o !== c.inside && m.transparent && !(o as THREE.LineSegments).isLineSegments) m.opacity = 1 - see * 0.85;
        });
        c.inside.rotation.y = elapsed * 1.5;
        if (Math.hypot(this.playerPos.x - c.x, this.playerPos.z - (c.z + 1.45)) < 1.2) near = c;
        if (see > 0.6 && Math.hypot(this.playerPos.x - c.x, this.playerPos.z - c.z) < 2.2) c.looked = true;
      }
      const atPedestal = Math.hypot(this.playerPos.x - this.keyPedestal.x, this.playerPos.z - this.keyPedestal.z) < 1.1;
      if (this.keyHeld) {
        this.keyMesh.position.set(this.playerPos.x, 1.6, this.playerPos.z);
        this.keyMesh.rotation.y = elapsed * 2;
      }
      if (input.justPressed.has('Space')) {
        if (this.keyHeld && atPedestal) {
          this.keyHeld = false;
          this.keyPlaced = true;
          this.keyMesh.position.set(this.keyPedestal.x, 0.9, this.keyPedestal.z);
        } else if (!this.keyHeld && !this.keyPlaced && near) {
          if (see < 0.6) {
            this.ctx.audio.playErrorThud();
            this.ctx.notifyCenterToast('THE LID IS LOCKED · FROM W = 0 YOU CAN’T EVEN SEE IN. SLIDE ALONG W (Q / E)', 2.4);
          } else if (near.hasKey) {
            this.keyHeld = true;
            this.chestGroup.add(this.keyMesh);
            this.ctx.audio.playPulse(784, 0.22, 'triangle');
            this.ctx.notifyCenterToast('YOU REACHED IN ALONG W · NOT ONE LID OPENED!', 2.0);
          } else {
            this.ctx.audio.playPulse(220, 0.12, 'sine');
            this.ctx.notifyCenterToast(near.x < 0 ? 'ONLY A PEBBLE IN THIS ONE' : 'ONLY A LITTLE SHELL IN THIS ONE', 1.6);
          }
        }
      }
      (this.pedestalMesh.material as THREE.MeshStandardMaterial).emissiveIntensity = this.keyHeld ? 0.6 + Math.sin(elapsed * 5) * 0.3 : 0.25;
      metricText = `W-SLICE: ${this.wCoord >= 0 ? '+' : ''}${this.wCoord.toFixed(2)} · CHEST WALLS: ${see > 0.6 ? 'SEE-THROUGH FROM W' : see > 0 ? 'FADING…' : 'SOLID'}\nKEY: ${this.keyPlaced ? 'ON THE PEDESTAL' : this.keyHeld ? 'IN YOUR HAND' : 'HIDDEN IN ONE OF THREE SEALED CHESTS'}`;
      centerPrompt = this.keyHeld
        ? atPedestal
          ? 'PRESS [SPACE] TO PLACE THE KEY'
          : 'CARRY THE KEY TO THE GLOWING PEDESTAL'
        : see < 0.6
          ? 'THREE SEALED CHESTS · SLIDE ALONG W (Q / E) TO SEE INSIDE THEM'
          : near
            ? 'PRESS [SPACE] TO REACH INSIDE (ALONG W)'
            : 'YOU CAN SEE INSIDE EVERY CHEST! WALK TO THE ONE WITH THE KEY';
      if (this.keyPlaced) {
        this.lockIndex = 3;
        this.playerPos.set(0, 0.55, 3.6);
        this.wCoord = 0;
        this.updateLockVisibility();
        this.ctx.audio.playLockChime(2);
        this.ctx.notifyLockSolved(2);
        this.ctx.notifyCenterToast('THE KEY IS OUT · NOW, THE KNOTTED THREAD', 2.6);
        this.ctx.narrate([
          'A sacred thread is tied in a knot, and you may not cut it. In our 3D world that is impossible: try it with a shoelace!',
          'But you can slide along W. Stand in the pink ring, slide to W +1.3 (E) until the rope glows, and press SPACE.',
        ]);
      }
    } else if (this.lockIndex === 3) {
      // Lock 4: untie the knot without cutting it (one strand passes the other along W)
      const candidate = this.playerPos.clone().add(move);
      if (Math.hypot(candidate.x, candidate.z) < 5.0) this.playerPos.copy(candidate);
      const onPlate = Math.hypot(this.playerPos.x - 0, this.playerPos.z - 0.6) < 1.2;
      const lifted = this.wCoord >= this.knotLiftW;
      this.knotMesh.rotation.y = Math.sin(elapsed * 0.4) * 0.35;
      const glowK = lifted ? 1 : Math.max(0, (this.wCoord + 0.2) / (this.knotLiftW + 0.2));
      this.knotMat.color.setRGB(0.96 + 0.04 * glowK, 0.77 - 0.6 * glowK, 0.32 + 0.35 * glowK);
      (this.knotPlate.material as THREE.MeshBasicMaterial).opacity = onPlate ? 0.95 : 0.45 + Math.sin(elapsed * 3) * 0.15;
      if (!this.knotUntying && onPlate && lifted && input.justPressed.has('Space')) {
        this.knotUntying = true;
        this.ctx.audio.playPulse(660, 0.22, 'triangle');
        this.ctx.notifyCenterToast('THE STRAND SLIPS PAST ALONG W…', 2.0);
      } else if (!this.knotUntying && onPlate && !lifted && input.justPressed.has('Space')) {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast('IN YOUR OWN W-SLICE THE STRANDS BUMP INTO EACH OTHER · SLIDE TO W ≥ +1.3 (E)', 2.2);
      }
      if (this.knotUntying) {
        this.knotUntie = Math.min(1, this.knotUntie + dt * 0.45);
        this.rebuildKnot();
        warp = Math.max(warp, Math.sin(this.knotUntie * Math.PI) * 0.6);
        if (this.knotUntie >= 1) {
          this.lockIndex = 4;
          this.playerPos.set(0, 0.55, 3.6);
          this.wCoord = 0;
          this.shadowAngle = 0;
          this.shadowHold = 0;
          this.updateLockVisibility();
          this.ctx.audio.playLockChime(2);
          this.ctx.notifyLockSolved(3);
          this.ctx.notifyCenterToast('THE KNOT IS A PLAIN LOOP · NOT ONE THREAD CUT!', 2.6);
        }
      }
      metricText = `W-SLICE: ${this.wCoord >= 0 ? '+' : ''}${this.wCoord.toFixed(2)}  (the rope's upper strand lives at W ≥ +${this.knotLiftW})\nKNOT: ${this.knotUntying ? `UNTYING ${Math.round(this.knotUntie * 100)}%` : 'TIED · 1 CROSSING TO CHANGE'}`;
      centerPrompt = this.knotUntying
        ? 'WATCH: NO CUT, NO BREAK, JUST A SLIP ALONG W'
        : !onPlate
          ? 'STAND IN THE PINK RING UNDER THE KNOT'
          : lifted
            ? 'THE ROPE GLOWS · PRESS [SPACE] TO PASS THE STRAND THROUGH ALONG W'
            : 'SLIDE ALONG W WITH [E] UNTIL THE ROPE GLOWS PINK';
    } else if (this.lockIndex === 4) {
      // Lock 5: turn the tesseract through W; its 3D shadow changes shape. Match the outline.
      const candidate = this.playerPos.clone().add(move);
      if (Math.hypot(candidate.x, candidate.z) < 5.0) this.playerPos.copy(candidate);
      const onStone = Math.hypot(this.playerPos.x - this.shadowStonePos.x, this.playerPos.z - this.shadowStonePos.z) < 1.2;
      const turnL = input.keys.has('KeyZ');
      const turnR = input.keys.has('KeyC');
      if (onStone && turnL !== turnR) this.shadowAngle += (turnR ? 1 : -1) * 0.55 * dt;
      this.drawShadow(this.shadowLines, this.shadowAngle);
      this.shadowLines.rotation.y = Math.sin(elapsed * 0.3) * 0.25;
      this.targetLines.rotation.y = this.shadowLines.rotation.y;
      const off = this.shadowOff();
      const match = off < 0.05;
      this.shadowHold = match && !(turnL || turnR) ? this.shadowHold + dt : Math.max(0, this.shadowHold - dt * 2);
      (this.shadowLines.material as THREE.LineBasicMaterial).color.setHex(match ? 0x4ade80 : off < 0.15 ? 0xfacc15 : 0x67e8f9);
      (this.shadowStone.material as THREE.MeshBasicMaterial).opacity = onStone ? 0.95 : 0.45 + Math.sin(elapsed * 3) * 0.15;
      if (this.shadowHold >= 1.0) {
        this.shadowRound += 1;
        this.shadowHold = 0;
        this.ctx.audio.playPulse(587.33 + this.shadowRound * 80, 0.22, 'triangle');
        if (this.shadowRound >= 3) {
          this.lockIndex = 5;
          this.playerPos.set(0, 0.55, 2.8);
          this.wCoord = -1.5;
          this.updateLockVisibility();
          this.ctx.audio.playLockChime(2);
          this.ctx.notifyLockSolved(4);
          this.ctx.notifyCenterToast('THREE SHADOWS OF ONE TESSERACT · NOW, BE IN THREE PLACES AT ONCE', 2.6);
        } else {
          this.drawShadow(this.targetLines, this.shadowTargets[this.shadowRound]);
          this.ctx.notifyCenterToast(`SHADOW ${this.shadowRound} / 3 MATCHES · A NEW OUTLINE`, 1.8);
        }
      }
      metricText = `TESSERACT TURNED ${((Math.round((this.shadowAngle * 180) / Math.PI) % 360) + 360) % 360}° THROUGH W · SHADOW ${Math.min(3, this.shadowRound + 1)} / 3\nA 4D shape casts a 3D shadow, the way a toy casts a flat one.`;
      centerPrompt = !onStone
        ? 'STAND IN THE CYAN RING TO TURN THE TESSERACT'
        : match
          ? `IT MATCHES · HOLD STILL… ${Math.round(this.shadowHold * 100)}%`
          : 'HOLD [Z] OR [C] TO TURN IT THROUGH W UNTIL THE SHADOW FITS THE GREEN OUTLINE';
      strain = 0.15 + Math.min(0.3, off);
    } else {
      // Lock 3: Breakout (4D -> 5D Causal Split across w = -1.5, 0.0, +1.5 simultaneously!)
      if (this.breakoutTimer > 0) {
        this.breakoutTimer += dt;
        const p = Math.min(1, this.breakoutTimer / 1.65);
        warp = Math.min(1, p);
        strain = 1.0;
        this.echoMeshes.forEach((m) => {
          m.rotation.y = elapsed * 5;
          m.position.y = 0.85 + p * 3.5;
        });
        if (this.breakoutTimer >= 1.7) {
          return {
            lockIndex: 5,
            completed: true,
            strainLevel: 1,
            warpPulse: 1,
          };
        }
      } else {
        const candidate = this.playerPos.clone().add(move);
        if (Math.hypot(candidate.x, candidate.z) < 5.0) {
          this.playerPos.copy(candidate);
        }

        let activeMatchingPlate = -1;
        const held = new Set(this.pinnedEchoWs);
        for (let i = 0; i < 3; i++) {
          const plate = this.plateMeshes[i];
          const { px, pz, wVal } = plate.userData as { px: number; pz: number; wVal: number };
          const wClose = Math.abs(this.wCoord - wVal) < 0.42;
          const friendHolds = this.coopFriends.some(
            (f) => Math.hypot(f.x - px, f.z - pz) < 1.25 && Math.abs(f.w - wVal) < 0.42
          );
          if (friendHolds) held.add(i);
          const pinned = this.pinnedEchoWs.has(i) || friendHolds;
          (plate.material as THREE.MeshBasicMaterial).opacity =
            wClose || pinned || this.hintIntensity > 0.1 ? 0.95 : 0.18;
          plate.scale.setScalar(wClose || pinned ? 1.08 : 0.65);

          if (pinned) {
            this.echoMeshes[i].visible = true;
            this.echoMeshes[i].rotation.y = elapsed * 2.5 + i;
          }

          const distXZ = Math.hypot(this.playerPos.x - px, this.playerPos.z - pz);
          if (distXZ < 1.25 && wClose && !pinned) {
            activeMatchingPlate = i;
          }
        }

        if (activeMatchingPlate !== -1 && input.justPressed.has('Space')) {
          this.pinnedEchoWs.add(activeMatchingPlate);
          this.echoMeshes[activeMatchingPlate].visible = true;
          this.ctx.audio.playPulse(440 + this.pinnedEchoWs.size * 110, 0.25, 'triangle');
          this.ctx.notifyCenterToast(
            `5D CAUSAL SELF ${this.pinnedEchoWs.size} / 3 PROJECTED AT W = ${this.plateWs[activeMatchingPlate].toFixed(1)}`,
            1.6
          );
        }

        // You on a plate also counts once you're aligned there
        if (activeMatchingPlate !== -1 && this.coopFriends.length > 0) held.add(activeMatchingPlate);
        strain = 0.2 + held.size * 0.25;
        metricText = `W-SLICE: ${this.wCoord >= 0 ? '+' : ''}${this.wCoord.toFixed(2)}\n${
          this.coopFriends.length > 0 ? 'PLATES HELD BY THE TEAM' : '5D SIMULTANEOUS SELVES'
        }: ${held.size} / 3  (w = -1.5, 0.0, +1.5)`;
        centerPrompt =
          activeMatchingPlate !== -1
            ? 'ALIGNED IN X,Z & W · PRESS [SPACE] TO FORK 5D PROBABILITY SELF!'
            : 'STAND ON AN UNLIT PLATE AT ITS MATCHING W-SLICE [Q/E]';

        if (held.size >= 3) {
          this.breakoutTimer = 0.001;
          this.ctx.audio.playBreakoutRiser(4);
          this.ctx.notifyLockSolved(5);
          this.ctx.notifyCenterToast('THREE W-SLICES PRESSED AT ONCE · 5D OMNI-PLANE BORN!', 1.8);
        }
      }
    }

    this.playerBeing.group.position.set(
      this.playerPos.x,
      0.92 + Math.sin(elapsed * 2.6) * 0.1,
      this.playerPos.z
    );
    if (this.lockIndex === 0) {
      // Project each coordinate and the height with the same W perspective.
      // Moving toward the light enlarges the 3D image, even while stationary.
      const scale = perspectiveScale4D(this.wCoord, 5);
      const human = this.miniHuman.group;
      human.scale.setScalar(1.1 * scale);
      human.position.set(this.playerPos.x * scale * 0.48, 0, this.playerPos.z * scale * 0.48);
      if (dx || dz) human.rotation.y = Math.atan2(-dx, -dz);
      this.miniHuman.update(dt, elapsed, dx || dz ? 4 : 0, this.holdingCore, 0.3);
      this.shadowTarget.copy(human.position).add(human.parent!.position);
      this.shadowTarget.y += 1.78 * scale;
      this.beam.update(this.playerBeing.group.position, this.shadowTarget, elapsed, 0.32, 0.32 * scale, dw !== 0);
    } else {
      this.shadowTarget.set(0, -3.5, -1.2);
    }
    this.playerBeing.update(elapsed, this.shadowTarget, 0.55 + Math.abs(dw) * 0.4);

    return {
      lockIndex: this.lockIndex,
      metricText,
      centerPrompt,
      strainLevel: strain,
      warpPulse: warp,
      activePowers: this.blinkFx.isActive() ? ['blink'] : [],
      controlsOverride: this.lockIndex === 0
        ? '<strong>WASD</strong> Move · <strong>Q / E</strong> Slide W down / up · <strong>SPACE</strong> Carry core · <strong>F</strong> Blink'
        : this.lockIndex === 4
          ? '<strong>WASD</strong> Move · <strong>Z / C</strong> Turn the tesseract through W · <strong>Q / E</strong> Slide W-Axis'
          : undefined,
    };
  }

  /** Where a W-Blink may land: only somewhere you could also walk to right now. */
  private canBlinkTo(x: number, z: number): boolean {
    if (this.lockIndex === 0) {
      return this.platforms.some(
        (p) =>
          this.wCoord >= p.wMin &&
          this.wCoord <= p.wMax &&
          Math.abs(x - p.x) <= p.sx * 0.5 &&
          Math.abs(z - p.z) <= p.sz * 0.5
      );
    }
    if (this.lockIndex === 1) return Math.abs(x) <= 4.8 && Math.abs(z) <= 4.8;
    // The sealed chests: you reach into them along W, you don't stand in them
    if (this.lockIndex === 2 && this.chests.some((c) => Math.abs(x - c.x) < 1.3 && Math.abs(z - c.z) < 1.0)) return false;
    return Math.hypot(x, z) < 5.0;
  }

  usablePowers(): PowerId[] {
    return ['blink'];
  }

  /** Co-op: a teammate solved a lock: catch up through each lock transition in order. */
  private applyTeamLock(target: number): void {
    while (this.lockIndex < Math.min(5, target)) {
      this.lockIndex += 1;
      this.onTeamLock(this.lockIndex);
    }
  }

  private onTeamLock(lock: number): void {
    if (lock === 1) {
      this.playerPos.set(0, 0.55, 3.8);
      this.wCoord = 0;
      this.holdingCore = false;
    } else if (lock === 2) {
      this.playerPos.set(0, 0.55, 3.6);
      this.wCoord = 0;
    } else if (lock === 3) {
      this.keyHeld = false;
      this.keyPlaced = true;
      this.keyMesh.position.set(this.keyPedestal.x, 0.75, this.keyPedestal.z);
      this.chestGroup.add(this.keyMesh);
      this.playerPos.set(0, 0.55, 3.6);
      this.wCoord = 0;
    } else if (lock === 4) {
      this.knotUntie = 1;
      this.knotUntying = false;
      this.rebuildKnot();
      this.playerPos.set(0, 0.55, 3.6);
      this.wCoord = 0;
      this.shadowAngle = 0;
    } else if (lock === 5) {
      this.playerPos.set(0, 0.55, 2.8);
      this.wCoord = -1.5;
    }
    this.updateLockVisibility();
    this.ctx.audio.playLockChime(lock);
  }

  /** Co-op: one tesseract palace: the same core, the same sealed cells, the same drifting spark. */
  sharedFields(): SharedField[] {
    return [
      // The Seer's H lights up the hidden shape on everyone's screen
      { key: 'hintIntensity', kind: 'max', get: () => this.hintIntensity, set: (v) => (this.hintIntensity = v as number) },
      { key: 'lockIndex', kind: 'lock', get: () => this.lockIndex, set: (v) => this.applyTeamLock(v as number) },
      {
        key: 'corePos',
        kind: 'any',
        get: () => this.coreMesh.position.toArray(),
        set: (v) => this.coreMesh.position.fromArray(v as number[]),
      },
      { key: 'negWSealed', kind: 'max', get: () => this.negWSealed, set: (v) => (this.negWSealed = v as boolean) },
      { key: 'posWSealed', kind: 'max', get: () => this.posWSealed, set: (v) => (this.posWSealed = v as boolean) },
      { key: 'shadowAngle', kind: 'any', get: () => Math.round(this.shadowAngle * 1000) / 1000, set: (v) => (this.shadowAngle = v as number) },
      {
        key: 'shadowRound',
        kind: 'max',
        get: () => this.shadowRound,
        set: (v) => {
          if ((v as number) > this.shadowRound) {
            this.shadowRound = v as number;
            this.drawShadow(this.targetLines, this.shadowTargets[Math.min(2, this.shadowRound)]);
          }
        },
      },
      { key: 'sparkW', kind: 'host', get: () => this.sparkW, set: (v) => (this.sparkW = v as number) },
      {
        key: 'keyPlaced',
        kind: 'max',
        get: () => this.keyPlaced,
        set: (v) => {
          if (v && !this.keyPlaced) {
            this.keyPlaced = true;
            this.keyHeld = false;
            this.chestGroup.add(this.keyMesh);
            this.keyMesh.position.set(this.keyPedestal.x, 0.75, this.keyPedestal.z);
          }
        },
      },
      {
        key: 'knotUntying',
        kind: 'max',
        get: () => this.knotUntying || this.knotUntie >= 1,
        set: (v) => {
          if (v && !this.knotUntying && this.knotUntie < 1) this.knotUntying = true;
        },
      },
    ];
  }

  dispose(): void {
    this.miniHuman.detachTraveller();
    this.ctx.scene.remove(this.root);
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
      const mat = (obj as THREE.Mesh).material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) mat.dispose();
    });
  }
}
