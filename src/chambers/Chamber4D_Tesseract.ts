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
import { WBlinkFx } from '../entities/WBlink';
import { generateTesseract4D, project4DTo3D, rotate4D } from '../core/mathND';
import { colorForW, createHyperSliceMaterial } from '../shaders/hyperSliceShaders';
import { HigherDimensionalBeing, Human3DAvatar } from '../entities/DimensionalBeings';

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

  // Lock 3: Breakout (4D -> 5D Causal Split across w = -1.5, 0, +1.5 simultaneously!)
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

    ctx.camera.position.set(0, 11.5, 13.5);
    ctx.camera.lookAt(0, 0.5, 0);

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

    // Miniature 3D Monolith cube far below (y = -4.2) containing a tiny 3D Human gazing upward in awe!
    const miniMonolithGroup = new THREE.Group();
    miniMonolithGroup.position.set(0, -4.4, -1.2);
    const miniBox = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(3.2, 2.4, 3.2)),
      new THREE.LineBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.45 })
    );
    miniBox.position.y = 1.2;
    const miniFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 3.2),
      new THREE.MeshBasicMaterial({
        color: 0x06201b,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
      })
    );
    miniFloor.rotation.x = -Math.PI / 2;
    this.miniHuman = new Human3DAvatar(0.68, 0x6ee7b7);
    this.miniHuman.group.position.set(0, 0, 0);
    miniMonolithGroup.add(miniBox, miniFloor, this.miniHuman.group);
    this.root.add(miniMonolithGroup);

    this.buildLock1();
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

  private updateLockVisibility(): void {
    this.lock1Group.visible = this.lockIndex === 0;
    this.lock2Group.visible = this.lockIndex === 1;
    this.lock3Group.visible = this.lockIndex === 2;
  }

  resetCurrentLock(): void {
    if (this.lockIndex === 0) {
      this.playerPos.set(-5.8, 0.55, 0);
      this.wCoord = -1.6;
      this.holdingCore = false;
      this.coreMesh.position.set(-5.6, 0.9, 0);
    } else if (this.lockIndex === 1) {
      this.negWSealed = false;
      this.posWSealed = false;
      this.wCoord = 0;
      this.playerPos.set(0, 0.55, 3.8);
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

  update(dt: number, elapsed: number, input: InputState): ChamberUpdateResult {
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

      metricText = `W-SLICE COORDINATE: ${this.wCoord >= 0 ? '+' : ''}${this.wCoord.toFixed(2)}  (${
        this.wCoord < -0.5 ? 'CYAN −W' : this.wCoord > 0.5 ? 'MAGENTA +W' : 'VIOLET 0W'
      })\n4D CORE: ${this.holdingCore ? 'CARRIED -> DELIVER AT w ≥ +1.2 (EAST)' : 'AT WEST PEDESTAL (w ≤ -1.0)'}`;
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
        this.playerPos.set(0, 0.55, 2.8);
        this.wCoord = -1.5;
        this.updateLockVisibility();
        this.ctx.audio.playLockChime(2);
        this.ctx.notifyLockSolved(1);
        this.ctx.notifyCenterToast('8-CELL CAGE COMPLETE · SPLIT ACROSS 5D PROBABILITY!', 2.6);
      }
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
            lockIndex: 2,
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
          this.ctx.notifyLockSolved(2);
          this.ctx.notifyCenterToast('THREE W-SLICES PRESSED AT ONCE · 5D OMNI-PLANE BORN!', 1.8);
        }
      }
    }

    this.playerBeing.group.position.set(
      this.playerPos.x,
      0.92 + Math.sin(elapsed * 2.6) * 0.1,
      this.playerPos.z
    );
    this.playerBeing.update(elapsed, new THREE.Vector3(0, -3.5, -1.2), 0.55 + Math.abs(dw) * 0.4);
    this.miniHuman.update(dt, elapsed, 0.25, false, 0.48);
    this.miniHuman.group.rotation.y = Math.atan2(this.playerPos.x, this.playerPos.z + 1.2) + Math.PI;

    return {
      lockIndex: this.lockIndex,
      metricText,
      centerPrompt,
      strainLevel: strain,
      warpPulse: warp,
      activePowers: this.blinkFx.isActive() ? ['blink'] : [],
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
    return Math.hypot(x, z) < 5.0;
  }

  usablePowers(): PowerId[] {
    return ['blink'];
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
      this.playerPos.set(0, 0.55, 3.8);
      this.wCoord = 0;
      this.holdingCore = false;
    } else if (lock === 2) {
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
      { key: 'sparkW', kind: 'host', get: () => this.sparkW, set: (v) => (this.sparkW = v as number) },
    ];
  }

  dispose(): void {
    this.ctx.scene.remove(this.root);
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
      const mat = (obj as THREE.Mesh).material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) mat.dispose();
    });
  }
}
