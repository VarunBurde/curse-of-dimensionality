import * as THREE from 'three';
import {
  ChamberContext,
  ChamberController,
  ChamberUpdateResult,
  InputState,
  STAGE_CATALOG,
  StereoView,
  SharedField,
} from '../core/types';
import { HumanCharacter, loadHumanAssets } from '../entities/HumanCharacter';
import { loadPBRSet, loadStudioEnvironment } from '../render/Environment';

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
  Flatworm2D,
  Human3DAvatar,
  HumanFirstPersonRig,
  HumanHandPose,
} from '../entities/DimensionalBeings';

export type PerspectiveMode3D = 'human_pov' | 'third_person' | 'higher_being';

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
  private miniFlatworm!: Flatworm2D;
  private ambientMotes!: THREE.Points;

  private perspectiveMode: PerspectiveMode3D = 'third_person';

  // ---- Real rigged & animated 3D human (loaded asynchronously; the sculpted avatar stands in until then) ----
  private character: HumanCharacter | null = null;
  private facingYaw = Math.PI; // the model faces +Z at yaw 0; start facing the temple (−Z)
  private disposed = false;
  private previousEnvironment: THREE.Texture | null = null;
  private previousFog: THREE.Fog | THREE.FogExp2 | null = null;

  // ---- Two eyes: the human's own left & right views ----
  private leftEye = new THREE.PerspectiveCamera(60, 1.6, 0.05, 120);
  private rightEye = new THREE.PerspectiveCamera(60, 1.6, 0.05, 120);
  private playerPos = new THREE.Vector3(0, 0, 7.0);
  private prevPlayerPos = new THREE.Vector3(0, 0, 7.0);
  private camYaw = 0; // 0 = looking along -Z (toward 2D temple, 4D well & Higher Being!)
  private camPitch = -0.16; // Gently angled so 2D Flatland below AND Higher Being above are BOTH framed!
  private thirdPersonPitch = 0.42;
  private headBobPhase = 0;

  // Lock 1: Miniature 2D Flatland visible directly beneath the glass floor!
  private flatRingMesh!: THREE.Mesh;
  private holdingFlatRing = false;
  private lock1Done = false;

  // Lock 2: Chiral 3D Tetromino Crystal (Left-Handed det=-1 -> flip in 4D XW -> Right-Handed det=+1!)
  private crystalGroup = new THREE.Group();
  private crystalCubes: THREE.Mesh[] = [];
  private crystalMat!: THREE.MeshStandardMaterial;
  private holdingCrystal = false;
  private crystalInWell = false;
  private xwAngle = 0; // 0 = Left-Handed, PI = Right-Handed!
  private wellRing!: THREE.Mesh;
  private wellBeam!: THREE.Mesh;
  private lock2Done = false;

  // Lock 3: Hermetic 6-sided Obsidian Cube + Rotating 4D Tesseract Hyper-Corridor!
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
    this.playerPos.set(0, 0, 7.0);
    this.prevPlayerPos.copy(this.playerPos);
    this.camYaw = 0;
    this.camPitch = -0.16;
    this.thirdPersonPitch = 0.3;
    this.headBobPhase = 0;
    this.holdingFlatRing = false;
    this.lock1Done = false;
    this.holdingCrystal = false;
    this.crystalInWell = false;
    this.xwAngle = 0;
    this.lock2Done = false;
    this.tesseractPhase = 0.15;
    this.wShiftProgress = 0;
    this.breakoutTimer = 0;
    this.hintIntensity = 0;

    // ---- Realistic light: soft studio key with shadows, cool rim, sky/ground fill, HDR reflections ----
    this.root.add(new THREE.HemisphereLight(0xc8dcff, 0x2b2118, 0.3));
    const keyLight = new THREE.DirectionalLight(0xfff0dc, 1.9);
    keyLight.position.set(6, 13, 9);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.left = -12;
    keyLight.shadow.camera.right = 12;
    keyLight.shadow.camera.top = 12;
    keyLight.shadow.camera.bottom = -12;
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 40;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.03;
    this.root.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0x8ecbff, 1.3);
    rimLight.position.set(-8, 7, -11);
    this.root.add(rimLight);
    const watcherLight = new THREE.PointLight(0xffc56b, 1.6, 30);
    watcherLight.position.set(0, 8.2, -6.5);
    this.root.add(watcherLight);
    const goldAccent = new THREE.PointLight(0xf5c451, 1.8, 22);
    goldAccent.position.set(0, -0.5, 2.5);
    this.root.add(goldAccent);

    this.previousFog = ctx.scene.fog;
    ctx.scene.fog = new THREE.Fog(0x05070c, 20, 46);
    loadStudioEnvironment(ctx.renderer).then((env) => {
      if (this.disposed) return;
      this.previousEnvironment = ctx.scene.environment;
      ctx.scene.environment = env;
      ctx.scene.environmentIntensity = 0.42;
    });

    // ---- Polished marble hall floor, with a glass window looking down into Flatland ----
    const marble = loadPBRSet('marble_01', 0.22);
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
    const floor = new THREE.Mesh(
      new THREE.ShapeGeometry(floorShape),
      new THREE.MeshStandardMaterial({ ...marble, roughness: 0.72, metalness: 0, envMapIntensity: 0.9 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.root.add(floor);

    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 7),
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

    const brassRing = new THREE.Mesh(
      new THREE.TorusGeometry(6.8, 0.1, 14, 72),
      new THREE.MeshStandardMaterial({
        color: 0xd4a85a,
        metalness: 1,
        roughness: 0.22,
        emissive: 0x7a4a0c,
        emissiveIntensity: 0.35,
      })
    );
    brassRing.rotation.x = Math.PI / 2;
    brassRing.position.y = 7.8;
    this.root.add(brassRing);

    // ---- Miniature 2D Flatland Sub-World at y = -1.6 beneath glass floor (Lock 1!) ----
    const miniPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 7),
      new THREE.MeshBasicMaterial({ color: 0x131d36, side: THREE.DoubleSide })
    );
    miniPlane.rotation.x = -Math.PI / 2;
    miniPlane.position.set(0, -1.6, 2.5);
    const miniFrame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(11, 0.08, 7)),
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

    // Tiny living 2D Flatworm crawling inside the miniature Flatland below your feet!
    this.miniFlatworm = new Flatworm2D(0.46, -2.5, 2.5);
    this.root.add(this.miniFlatworm.group);

    // 2D Power Ring sitting on left side (-3.2, -1.42, 2.5)
    this.flatRingMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.65, 0.14, 12, 32),
      new THREE.MeshBasicMaterial({ color: 0xffe082 })
    );
    this.flatRingMesh.rotation.x = Math.PI / 2;
    this.flatRingMesh.position.set(-3.2, -1.42, 2.5);
    this.root.add(this.flatRingMesh);

    // 2D Target Socket on right side (+3.2, -1.48, 2.5)
    const miniSocket = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 0.9, 32),
      new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide })
    );
    miniSocket.rotation.x = -Math.PI / 2;
    miniSocket.position.set(3.2, -1.48, 2.5);
    this.root.add(miniSocket);

    // ---- Lock 2: Chiral Crystal, 4D XW Rotation Well, Right-Handed Vault Receptacle ----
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

    // ---- Lock 3: Hermetic 6-sided Obsidian Cube Prison ----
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

    this.fpRig = new HumanFirstPersonRig();
    this.root.add(this.fpRig.group);

    loadHumanAssets()
      .then((assets) => {
        if (this.disposed) return;
        this.character = new HumanCharacter(assets);
        this.character.group.position.copy(this.playerPos);
        this.character.group.rotation.y = this.facingYaw;
        this.root.add(this.character.group);
      })
      .catch((err) => console.error('Could not load the 3D human; keeping the sculpted avatar.', err));

    // ---- Colossal Higher-Dimensional Being Observing the 3D Human from +W! ----
    this.higherWatcher = new HanumanPresence(1.25);
    this.higherWatcher.group.position.set(0, 4.6, -7.4);
    this.root.add(this.higherWatcher.group);

    // Subtle floating emerald-cyan atmosphere motes
    const motePts: number[] = [];
    for (let i = 0; i < 220; i++) {
      motePts.push(
        (Math.random() - 0.5) * 20,
        0.4 + Math.random() * 11,
        (Math.random() - 0.5) * 20
      );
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
    if (this.lockIndex === 0) {
      this.flatRingMesh.position.set(-3.2, -1.42, 2.5);
      this.playerPos.set(0, 0, 7.0);
      this.camYaw = 0;
      this.camPitch = -0.16;
    } else if (this.lockIndex === 1) {
      this.xwAngle = 0;
      this.crystalGroup.position.set(-5.2, 1.1, -2.5);
      this.updateCrystalChiralityGeometry();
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
    if (this.lockIndex === 0) {
      return 'INTUITION: Look down through the glass floor at the 2D Flatworm’s temple. Stand over the golden ring (left), press SPACE to lift it into +Z over the 2D wall, and drop it on the green socket (right)! Press [C] anytime to switch between Human POV & 4D Being Gaze.';
    }
    if (this.lockIndex === 1) {
      return 'INTUITION: Pick up the Left-Handed cyan crystal [SPACE], carry it to the purple central 4D XW-Well [SPACE], hold [E] to flip it 180° through +W into Right-Handed Emerald, then deliver it east!';
    }
    return 'INTUITION: Hanumān grows and shrinks because He is moving along W. Hold [Q/E] until the 4D tesseract glows MAGENTA (~90°), step inside its center, and HOLD [SPACE] to follow Him along +W!';
  }

  update(dt: number, elapsed: number, input: InputState): ChamberUpdateResult {
    this.hintIntensity = Math.max(0, this.hintIntensity - dt * 0.42);
    this.ambientMotes.rotation.y = elapsed * 0.02;

    // Toggle camera perspective with [C]: Human 1st-Person POV -> 3rd-Person -> Higher-Dimensional Being Gaze!
    if (input.justPressed.has('KeyC')) {
      this.cyclePerspective();
    }

    // Look / Orbit controls
    if (input.mouseDown) {
      this.camYaw -= input.mouseDelta.x * 0.0055;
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
    this.camYaw -= arrowTurn * 1.75 * dt;

    // Movement basis: camera-relative in Human POV & 3rd-person, screen-aligned from Watcher in Higher-Being Gaze
    const moveYaw = this.perspectiveMode === 'higher_being' ? Math.PI : this.camYaw;
    const forward = new THREE.Vector3(-Math.sin(moveYaw), 0, -Math.cos(moveYaw));
    const right = new THREE.Vector3(Math.cos(moveYaw), 0, -Math.sin(moveYaw));
    const move = new THREE.Vector3();
    if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) move.add(forward);
    if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) move.sub(forward);
    if (input.keys.has('KeyD')) move.add(right);
    if (input.keys.has('KeyA')) move.sub(right);
    if (move.lengthSq() > 0) move.normalize().multiplyScalar(6.2 * dt);

    const nextPos = this.playerPos.clone().add(move);
    if (this.lockIndex < 2) {
      nextPos.x = Math.max(-7.3, Math.min(7.3, nextPos.x));
      nextPos.z = Math.max(-7.3, Math.min(7.3, nextPos.z));
    } else if (this.breakoutTimer <= 0) {
      nextPos.x = Math.max(-3.6, Math.min(3.6, nextPos.x));
      nextPos.z = Math.max(-6.0, Math.min(1.1, nextPos.z));
    }
    this.prevPlayerPos.copy(this.playerPos);
    this.playerPos.copy(nextPos);
    const moveSpeed = this.playerPos.distanceTo(this.prevPlayerPos) / Math.max(0.001, dt);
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

    // Animate the tiny living 2D Flatworm crawling inside the miniature Flatland below the glass floor!
    const miniWormX = this.lock1Done
      ? 2.2 + Math.cos(elapsed * 0.9) * 1.6 // Once freed/powered, happily swims on east side!
      : -2.4 + Math.cos(elapsed * 0.85) * 1.65;
    const miniWormZ = 2.5 + Math.sin(elapsed * 1.25) * 1.55;
    this.miniFlatworm.update(dt, elapsed, miniWormX, miniWormZ, -1.52, 0);

    const qe =
      (input.keys.has('KeyE') ? 1 : 0) -
      (input.keys.has('KeyQ') ? 1 : 0) +
      input.wheelDelta * 0.25;

    let metricText = '';
    let centerPrompt = '';
    let strain = 0.1;
    let warp = 0;
    let handPose: HumanHandPose = 'idle';

    // Camera forward vector for holding items gracefully in front of Human 1st-Person POV
    const lookDir = new THREE.Vector3(
      -Math.sin(this.camYaw) * Math.cos(this.camPitch),
      Math.sin(this.camPitch),
      -Math.cos(this.camYaw) * Math.cos(this.camPitch)
    ).normalize();

    if (this.lockIndex === 0) {
      // Lock 1: Lift 2D power ring out of Flatland (+Z) right over the 2D wall!
      const ringXZ = new THREE.Vector2(this.flatRingMesh.position.x, this.flatRingMesh.position.z);
      const playerXZ = new THREE.Vector2(this.playerPos.x, this.playerPos.z);
      const distRing = playerXZ.distanceTo(ringXZ);
      const distSocket = playerXZ.distanceTo(new THREE.Vector2(3.2, 2.5));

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
        if (distSocket < 1.8 && input.justPressed.has('Space')) {
          this.holdingFlatRing = false;
          this.flatRingMesh.position.set(3.2, -1.42, 2.5);
          this.lock1Done = true;
          this.lockIndex = 1;
          this.ctx.audio.playLockChime(1);
          this.ctx.notifyLockSolved(0);
          this.ctx.notifyCenterToast('LOCK I SOLVED · FLIP THE CHIRAL CRYSTAL THROUGH 4D', 2.4);
        }
      } else {
        if (distRing < 2.2) handPose = 'reach_down';
        if (distRing < 1.8 && input.justPressed.has('Space')) {
          this.holdingFlatRing = true;
          this.ctx.audio.playPulse(440, 0.2, 'triangle');
        }
      }

      metricText = `VIEW [C]: ${this.getPerspectiveLabel()} · 2D FLATWORM BELOW GLASS\n2D POWER RING: ${
        this.holdingFlatRing ? 'HELD IN 3D HUMAN HANDS · DROP AT EAST SOCKET' : 'SEALED WEST OF 2D WALL'
      }`;
      centerPrompt = this.holdingFlatRing
        ? distSocket < 1.8
          ? 'PRESS [SPACE] TO DROP RING INTO 2D SOCKET'
          : 'CARRY RING OVER THE 2D WALL TO GREEN SOCKET'
        : distRing < 1.8
          ? 'PRESS [SPACE] TO REACH INTO 2D & LIFT RING'
          : 'WALK OVER THE GOLDEN RING BENEATH THE GLASS FLOOR (DRAG MOUSE TO LOOK)';
    } else if (this.lockIndex === 1) {
      // Lock 2: 4D Chirality Reversal (Left-Handed det=-1 -> XW 180° flip -> Right-Handed det=+1!)
      this.wellRing.rotation.z = elapsed * 0.8;
      const det = this.updateCrystalChiralityGeometry();
      const isRightHanded = det > 0.72;

      const playerXZ = new THREE.Vector2(this.playerPos.x, this.playerPos.z);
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
              this.crystalGroup.position.set(5.2, 1.1, -2.5);
              this.lock2Done = true;
              this.lockIndex = 2;
              this.sealedWallsGroup.visible = true;
              this.tesseractWire.visible = true;
              this.hyperCoreMesh.visible = true;
              this.playerPos.set(0, 0, 0.45);
              this.camYaw = 0;
              this.camPitch = 0.08;
              this.ctx.audio.playLockChime(2);
              this.ctx.notifyLockSolved(1);
              this.ctx.notifyCenterToast(
                'SEALED ON ALL 6 SIDES · HANUMĀN WATCHES FROM 4D · ALIGN THE TESSERACT',
                2.8
              );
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
        centerPrompt = distCrystal < 2.0 ? 'PRESS [SPACE] TO PICK UP CHIRAL CRYSTAL' : '';
      }
    } else {
      // Lock 3: Sealed 6-Wall Cube Escape via Rotating 4D Tesseract Cross-Section!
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
            lockIndex: 2,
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
        warp = this.wShiftProgress * 0.32;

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
          this.ctx.notifyLockSolved(2);
          this.ctx.notifyCenterToast(
            'JAI HANUMĀN · LEAPING ALONG W, PAST ALL 6 WALLS',
            1.8
          );
        }
      }
    }

    // ---- Animate the Colossal Higher-Dimensional Being watching the Human! ----
    const watcherBasePos =
      this.lockIndex === 2
        ? new THREE.Vector3(Math.sin(elapsed * 0.35) * 1.4, 5.8, -6.2)
        : new THREE.Vector3(Math.sin(elapsed * 0.28) * 1.7, 4.4, -7.2);
    this.higherWatcher.group.position.lerp(watcherBasePos, Math.min(1, dt * 2.5));
    const humanHeadWorld = new THREE.Vector3(this.playerPos.x, 1.75, this.playerPos.z);
    const watcherFocus =
      0.42 + this.hintIntensity * 0.55 + (this.lockIndex === 2 ? 0.35 + this.wShiftProgress * 0.35 : 0);
    // He drifts along W: the slice of Him in our world grows and shrinks (in the breakout, with the tesseract)
    const hanumanW = this.lockIndex === 2 ? this.tesseractPhase : elapsed * 0.45;
    this.higherWatcher.update(elapsed, humanHeadWorld, Math.min(1, watcherFocus), hanumanW);

    // ---- The human: the real animated character once loaded (sculpted avatar until then) ----
    this.humanAvatar.group.position.set(this.playerPos.x, 0, this.playerPos.z);
    this.humanAvatar.group.rotation.y = this.facingYaw + Math.PI; // this avatar faces −Z at yaw 0
    if (this.character) {
      this.character.group.position.set(this.playerPos.x, 0, this.playerPos.z);
      this.character.group.rotation.y = this.facingYaw;
      this.character.update(dt, moveSpeed);
    }
    this.humanAvatar.update(
      dt,
      elapsed,
      moveSpeed,
      this.holdingFlatRing || this.holdingCrystal,
      this.lockIndex === 2 ? 0.32 : 0.0
    );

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
      const bobY = Math.sin(this.headBobPhase * 2) * (moveSpeed > 0.3 ? 0.045 : 0.008);
      const targetEye = new THREE.Vector3(this.playerPos.x, 2.02 + bobY, this.playerPos.z);
      this.ctx.camera.position.lerp(targetEye, Math.min(1, dt * 14));
      this.ctx.camera.rotation.order = 'YXZ';
      this.ctx.camera.rotation.y = this.camYaw;
      this.ctx.camera.rotation.x = this.camPitch;
      this.ctx.camera.rotation.z = 0;

      // Sync luminous Human Hands right to the camera!
      this.fpRig.syncToCamera(this.ctx.camera, dt, elapsed, moveSpeed, handPose);
    } else if (this.perspectiveMode === 'third_person') {
      // Follow camera behind and a little over the right shoulder (drag the mouse to orbit)
      const dist = this.lockIndex === 2 ? 3.9 : 4.4;
      const pivot = new THREE.Vector3(this.playerPos.x, 1.7, this.playerPos.z);
      const cp = Math.cos(this.thirdPersonPitch);
      const back = new THREE.Vector3(
        Math.sin(this.camYaw) * cp,
        Math.sin(this.thirdPersonPitch),
        Math.cos(this.camYaw) * cp
      );
      const shoulder = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw)).multiplyScalar(0.55);
      const ahead = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw)).multiplyScalar(2.2);
      const camTarget = pivot.clone().addScaledVector(back, dist).add(shoulder);
      this.ctx.camera.position.lerp(camTarget, Math.min(1, dt * 8));
      this.ctx.camera.lookAt(pivot.clone().add(shoulder).add(ahead).setY(1.45));
    } else {
      // HIGHER-DIMENSIONAL BEING GAZE POV: peering straight down from +W onto the tiny 3D human & 2D flatworm!
      const gazePos = new THREE.Vector3(
        this.higherWatcher.group.position.x * 0.7,
        6.1,
        -4.2
      );
      this.ctx.camera.position.lerp(gazePos, Math.min(1, dt * 4.5));
      this.ctx.camera.lookAt(this.playerPos.x * 0.5, 0.5, Math.min(4.2, this.playerPos.z * 0.65));
      // Ethereal higher-dimensional gaze chromatic shimmer
      strain = Math.max(strain, 0.32);
    }

    this.updateEyes();

    return {
      lockIndex: this.lockIndex,
      metricText,
      centerPrompt,
      strainLevel: strain,
      warpPulse: warp,
    };
  }

  /** A point `dist` in front of the body at height `y` (where held things float). */
  private inFrontOfBody(dist: number, y: number): THREE.Vector3 {
    return new THREE.Vector3(
      this.playerPos.x + Math.sin(this.facingYaw) * dist,
      y,
      this.playerPos.z + Math.cos(this.facingYaw) * dist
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
      else head.set(this.playerPos.x, 1.98, this.playerPos.z);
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
      eye.position.copy(head).addScaledVector(right, (side * EYE_SEPARATION) / 2).addScaledVector(forward, 0.1);
      eye.lookAt(eye.position.clone().addScaledVector(forward, 10));
    }
  }

  getFocusPoint(): THREE.Vector3 {
    return new THREE.Vector3(this.playerPos.x, 1.7, this.playerPos.z);
  }

  getSenseView(): StereoView {
    return {
      kind: 'stereo',
      title: 'WHAT THE HUMAN SEES · TWO EYES',
      caption:
        'Two eyes a few centimetres apart see two slightly different pictures. Near things shift more between them than far things, and the brain turns that difference into depth. Still, neither eye can see inside a closed box.',
      watcherLabel: 'THIRD-PERSON CAMERA · DRAG TO LOOK · [C] FIRST PERSON / HANUMĀN’S VIEW',
      scene: this.ctx.scene,
      leftEye: this.leftEye,
      rightEye: this.rightEye,
      hideWhileRendering: this.character ? [this.character.group, this.humanAvatar.group] : [this.humanAvatar.group],
    };
  }

  /** Co-op: a teammate solved a lock: catch up through each lock transition in order. */
  private applyTeamLock(target: number): void {
    while (this.lockIndex < Math.min(2, target)) {
      this.lockIndex += 1;
      this.onTeamLock(this.lockIndex);
    }
  }

  private onTeamLock(lock: number): void {
    if (lock === 1) {
      this.lock1Done = true;
      this.holdingFlatRing = false;
    } else if (lock === 2) {
      this.lock2Done = true;
      this.holdingCrystal = false;
      this.sealedWallsGroup.visible = true;
      this.tesseractWire.visible = true;
      this.hyperCoreMesh.visible = true;
      this.playerPos.set(0, 0, 0.45);
      this.camYaw = 0;
      this.camPitch = 0.08;
    }
    this.ctx.audio.playLockChime(lock);
  }

  /** Co-op: one hall: the same ring, the same crystal and its turn through W, the same tesseract. */
  sharedFields(): SharedField[] {
    return [
      // The Seer's H lights up the hidden shape on everyone's screen
      { key: 'hintIntensity', kind: 'max', get: () => this.hintIntensity, set: (v) => (this.hintIntensity = v as number) },
      { key: 'lockIndex', kind: 'lock', get: () => this.lockIndex, set: (v) => this.applyTeamLock(v as number) },
      {
        key: 'ringPos',
        kind: 'any',
        get: () => this.flatRingMesh.position.toArray(),
        set: (v) => this.flatRingMesh.position.fromArray(v as number[]),
      },
      {
        key: 'crystalPos',
        kind: 'any',
        get: () => this.crystalGroup.position.toArray(),
        set: (v) => this.crystalGroup.position.fromArray(v as number[]),
      },
      { key: 'crystalInWell', kind: 'any', get: () => this.crystalInWell, set: (v) => (this.crystalInWell = v as boolean) },
      { key: 'xwAngle', kind: 'any', get: () => this.xwAngle, set: (v) => (this.xwAngle = v as number) },
      { key: 'tesseractPhase', kind: 'any', get: () => this.tesseractPhase, set: (v) => (this.tesseractPhase = v as number) },
    ];
  }

  dispose(): void {
    this.disposed = true;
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
