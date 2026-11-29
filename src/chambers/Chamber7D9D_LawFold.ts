import * as THREE from 'three';
import {
  ChamberContext,
  ChamberController,
  ChamberUpdateResult,
  InputState,
  STAGE_CATALOG,
  SharedField,
} from '../core/types';
import { foldedGeodesicDistance } from '../core/mathND';
import { createLawFoldSurfaceMaterial } from '../shaders/manifoldShaders';
import { HigherDimensionalBeing } from '../entities/DimensionalBeings';

export class Chamber7D9D_LawFold implements ChamberController {
  readonly meta = STAGE_CATALOG[6];

  private ctx!: ChamberContext;
  private root = new THREE.Group();
  private surfaceMat!: THREE.ShaderMaterial;

  private playerBeing!: HigherDimensionalBeing;
  private playerPos = new THREE.Vector3(-6.2, 0.6, 0);

  // Lock 1: Sunken monolith bridge blocks lifted via 7D Gravitational Constant G!
  private lock1Group = new THREE.Group();
  private monolithBlocks: THREE.Mesh[] = [];
  private monolithY = -3.0;
  private monolithsLocked = false;
  private lock1Goal!: THREE.Mesh;

  // Lock 2: Event Horizon + Non-Euclidean Geodesic Arc bent by 8D Curvature (G x kappa)!
  private lock2Group = new THREE.Group();
  private horizonSphere!: THREE.Mesh;
  private geodesicLine!: THREE.Line;
  private geodesicRing!: THREE.Mesh;
  private lock2Goal!: THREE.Mesh;

  // Lock 3: 9D Manifold Crease — fold the +X sheet across x=0 so Origin (-5.5) and Infinity (+5.5) touch!
  private lock3Group = new THREE.Group();
  private farShrineMesh!: THREE.Mesh;
  private creaseBeam!: THREE.Mesh;

  // Physical constants of this pocket universe!
  private gravityG = 1.0;       // [-1.0 .. +1.0]
  private curvatureK = 0.0;     // [-1.5 .. +1.5]
  private foldAngle9D = 0.0;    // [0 .. PI]
  private breakoutTimer = 0;

  private lockIndex = 0;
  private hintIntensity = 0;

  enter(ctx: ChamberContext): void {
    this.ctx = ctx;
    this.root = new THREE.Group();
    this.lockIndex = 0;
    this.playerPos.set(-6.2, 0.6, 0);
    this.gravityG = 1.0;
    this.curvatureK = 0.0;
    this.foldAngle9D = 0.0;
    this.monolithY = -3.0;
    this.monolithsLocked = false;
    this.breakoutTimer = 0;
    this.hintIntensity = 0;

    ctx.camera.position.set(0, 10.5, 15.5);
    ctx.camera.lookAt(0, 0.8, 0);

    this.root.add(new THREE.AmbientLight(0x93c5fd, 0.55));
    const ultraLight = new THREE.DirectionalLight(0x60a5fa, 2.2);
    ultraLight.position.set(5, 14, 7);
    this.root.add(ultraLight);

    // Non-Euclidean liquid-mercury Law-Plane with live GLSL curvature & 9D crease hinge!
    this.surfaceMat = createLawFoldSurfaceMaterial();
    const planeGeo = new THREE.PlaneGeometry(18, 12, 72, 40);
    planeGeo.rotateX(-Math.PI / 2);
    const floor = new THREE.Mesh(planeGeo, this.surfaceMat);
    this.root.add(floor);

    this.playerBeing = new HigherDimensionalBeing({
      scale: 0.28,
      withGazeCone: false,
    });
    this.root.add(this.playerBeing.group);

    this.buildLock1();
    this.buildLock2();
    this.buildLock3();
    this.updateLockVisibility();

    ctx.scene.add(this.root);
    ctx.audio.setDimensionAmbience(6);
  }

  private buildLock1(): void {
    this.lock1Group = new THREE.Group();
    this.monolithBlocks = [];

    // Void trench at x in [-2.6, +2.6]
    const trench = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.14, 12),
      new THREE.MeshBasicMaterial({ color: 0x020308 })
    );
    trench.position.set(0, 0.05, 0);
    this.lock1Group.add(trench);

    const monoMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.35,
      metalness: 0.85,
      roughness: 0.2,
    });
    for (const bx of [-1.4, 1.4]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.7, 3.2), monoMat);
      b.position.set(bx, -3.0, 0);
      this.monolithBlocks.push(b);
      this.lock1Group.add(b);
    }

    this.lock1Goal = new THREE.Mesh(
      new THREE.TorusGeometry(0.8, 0.12, 12, 32),
      new THREE.MeshBasicMaterial({ color: 0x10b981 })
    );
    this.lock1Goal.rotation.x = Math.PI / 2;
    this.lock1Goal.position.set(6.0, 0.25, 0);
    this.lock1Group.add(this.lock1Goal);

    this.root.add(this.lock1Group);
  }

  private buildLock2(): void {
    this.lock2Group = new THREE.Group();

    // Central dark Event Horizon blocking direct Euclidean paths
    this.horizonSphere = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 32, 24),
      new THREE.MeshBasicMaterial({ color: 0x020206 })
    );
    this.horizonSphere.position.set(0, 1.0, 0);
    const horizonRim = new THREE.Mesh(
      new THREE.TorusGeometry(2.3, 0.08, 12, 48),
      new THREE.MeshBasicMaterial({ color: 0xff2a6d })
    );
    horizonRim.rotation.x = Math.PI / 2;
    horizonRim.position.set(0, 0.25, 0);
    this.lock2Group.add(this.horizonSphere, horizonRim);

    // Dynamic Geodesic Light-Bridge curving around the horizon as kappa increases!
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(41 * 3), 3));
    this.geodesicLine = new THREE.Line(
      geo,
      new THREE.LineBasicMaterial({ color: 0x38bdf8 })
    );
    this.lock2Group.add(this.geodesicLine);

    this.geodesicRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.1, 10, 32),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    this.geodesicRing.rotation.x = Math.PI / 2;
    this.geodesicRing.position.set(-5.8, 0.25, 0);
    this.lock2Group.add(this.geodesicRing);

    this.lock2Goal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.65, 0),
      new THREE.MeshBasicMaterial({ color: 0x10b981, wireframe: true })
    );
    this.lock2Goal.position.set(6.0, 0.9, 0);
    this.lock2Group.add(this.lock2Goal);

    this.root.add(this.lock2Group);
  }

  private buildLock3(): void {
    this.lock3Group = new THREE.Group();

    // Luminous 9D Hinge Line at x = 0
    this.creaseBeam = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.22, 12.2),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc })
    );
    this.creaseBeam.position.set(0, 0.15, 0);
    this.lock3Group.add(this.creaseBeam);

    // Distant 10D Shrine perched at +5.8 on the unfolded plane — swings directly onto -5.8 when folded through 9D!
    this.farShrineMesh = new THREE.Mesh(
      new THREE.TorusKnotGeometry(0.75, 0.18, 64, 12),
      new THREE.MeshBasicMaterial({ color: 0xff7af5, wireframe: true })
    );
    this.farShrineMesh.position.set(5.8, 1.1, 0);
    this.lock3Group.add(this.farShrineMesh);

    this.root.add(this.lock3Group);
  }

  private updateLockVisibility(): void {
    this.lock1Group.visible = this.lockIndex === 0;
    this.lock2Group.visible = this.lockIndex === 1;
    this.lock3Group.visible = this.lockIndex === 2;
  }

  resetCurrentLock(): void {
    this.gravityG = 1.0;
    this.curvatureK = 0.0;
    this.foldAngle9D = 0.0;
    if (this.lockIndex === 0) {
      this.playerPos.set(-6.2, 0.6, 0);
      this.monolithY = -3.0;
      this.monolithsLocked = false;
    } else if (this.lockIndex === 1) {
      this.playerPos.set(-5.8, 0.6, 0);
    } else {
      this.playerPos.set(-5.8, 0.6, 0);
    }
    this.ctx.audio.playPulse(240, 0.14);
  }

  getFocusPoint(): THREE.Vector3 {
    return this.playerPos.clone();
  }

  triggerGhostHint(): string {
    this.hintIntensity = 1.0;
    if (this.lockIndex === 0) {
      return 'INTUITION: Hold [Q] to invert Gravity (G < -0.5) so the sunken bridge monoliths float flush to y = 0, then press SPACE to lock them and walk east!';
    }
    if (this.lockIndex === 1) {
      return 'INTUITION: Tune Gravity near zero [Q/E] (|G| < 0.35) AND bend Spatial Curvature high [C] (κ > +1.05) so the blue geodesic bends cleanly around the Event Horizon, then press SPACE to glide across!';
    }
    return 'INTUITION: Stand at x = -5.8 and HOLD [SPACE] to crease the entire 8D Law-Plane across the 9th Dimension until the distant pink 10D Shrine folds directly onto your feet!';
  }

  update(dt: number, elapsed: number, input: InputState): ChamberUpdateResult {
    this.hintIntensity = Math.max(0, this.hintIntensity - dt * 0.4);

    // 7D Gravity Constant G via Q/E
    const dG = (input.keys.has('KeyE') ? 1 : 0) - (input.keys.has('KeyQ') ? 1 : 0);
    this.gravityG = Math.max(-1.0, Math.min(1.0, this.gravityG + dG * 1.15 * dt));

    // 8D Curvature Constant kappa via Z/C
    const dK = (input.keys.has('KeyC') ? 1 : 0) - (input.keys.has('KeyZ') ? 1 : 0);
    this.curvatureK = Math.max(-1.5, Math.min(1.5, this.curvatureK + dK * 1.25 * dt));

    const dx =
      (input.keys.has('KeyD') || input.keys.has('ArrowRight') ? 1 : 0) -
      (input.keys.has('KeyA') || input.keys.has('ArrowLeft') ? 1 : 0);
    const dz =
      (input.keys.has('KeyS') || input.keys.has('ArrowDown') ? 1 : 0) -
      (input.keys.has('KeyW') || input.keys.has('ArrowUp') ? 1 : 0);
    const move = new THREE.Vector3(dx, 0, dz);
    if (move.lengthSq() > 0) move.normalize().multiplyScalar(5.8 * dt);

    this.surfaceMat.uniforms.uTime.value = elapsed;
    this.surfaceMat.uniforms.uGravity.value = this.gravityG;
    this.surfaceMat.uniforms.uCurvature.value = this.curvatureK;
    this.surfaceMat.uniforms.uFoldAngle.value = this.foldAngle9D;

    let metricText = '';
    let centerPrompt = '';
    let strain = 0.14;
    let warp = 0;

    if (this.lockIndex === 0) {
      // Lock 1: Invert 7D Gravity G to levitate sunken bridge monoliths up to y = 0!
      if (!this.monolithsLocked) {
        const targetY = this.gravityG < -0.35 ? 0.0 : -3.0;
        this.monolithY += (targetY - this.monolithY) * Math.min(1, dt * 2.8);
        if (Math.abs(this.monolithY) < 0.25 && input.justPressed.has('Space')) {
          this.monolithsLocked = true;
          this.monolithY = 0;
          this.ctx.audio.playPulse(523.25, 0.24, 'triangle');
          this.ctx.notifyCenterToast('BRIDGE MONOLITHS LOCKED · CROSS TO EAST CONDUIT', 1.8);
        }
      }
      this.monolithBlocks.forEach((b) => {
        b.position.y = this.monolithY - 0.18;
        (b.material as THREE.MeshStandardMaterial).emissive.setHex(
          this.monolithsLocked ? 0x10b981 : 0x1d4ed8
        );
      });

      const candidate = this.playerPos.clone().add(move);
      candidate.x = Math.max(-7.8, Math.min(7.8, candidate.x));
      candidate.z = Math.max(-4.8, Math.min(4.8, candidate.z));
      const overTrench = Math.abs(candidate.x) < 2.6;
      const bridgeReady = Math.abs(this.monolithY) < 0.35 && Math.abs(candidate.z) < 1.75;
      if (!overTrench || bridgeReady) {
        this.playerPos.copy(candidate);
      }

      metricText = `7D GRAVITY CONSTANT (G): ${this.gravityG >= 0 ? '+' : ''}${this.gravityG.toFixed(2)} g\nBRIDGE ELEVATION: ${this.monolithY.toFixed(2)}  ${this.monolithsLocked ? '(LOCKED ✓)' : ''}`;
      centerPrompt =
        !this.monolithsLocked && Math.abs(this.monolithY) < 0.25
          ? 'MONOLITHS ALIGNED · PRESS [SPACE] TO LOCK IN PLACE'
          : !this.monolithsLocked
            ? 'HOLD [Q] TO INVERT GRAVITY (G < -0.5) & FLOAT THE BRIDGE'
            : 'CROSS THE LEVITATED MONOLITHS TO THE GREEN RING';

      if (this.playerPos.distanceTo(new THREE.Vector3(6.0, 0.6, 0)) < 1.3) {
        this.lockIndex = 1;
        this.playerPos.set(-5.8, 0.6, 0);
        this.gravityG = 0.85;
        this.curvatureK = 0.0;
        this.updateLockVisibility();
        this.ctx.audio.playLockChime(1);
        this.ctx.notifyLockSolved(0);
        this.ctx.notifyCenterToast('LOCK I SOLVED · BEND 8D CURVATURE AROUND THE HORIZON', 2.4);
      }
    } else if (this.lockIndex === 1) {
      // Lock 2: 8D Law Plane (G x kappa) — curve a geodesic arc cleanly around the Event Horizon!
      const candidate = this.playerPos.clone().add(move);
      candidate.x = Math.max(-7.5, Math.min(7.5, candidate.x));
      candidate.z = Math.max(-4.8, Math.min(4.8, candidate.z));
      if (Math.hypot(candidate.x, candidate.z) > 2.6) {
        this.playerPos.copy(candidate);
      }

      const geodesicAttr = this.geodesicLine.geometry.getAttribute('position') as THREE.BufferAttribute;
      const bendAmp = this.curvatureK * 3.1;
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        const x = -5.8 + t * 11.8;
        const z = Math.sin(t * Math.PI) * bendAmp;
        const y = 0.35 + Math.sin(t * Math.PI) * (1 - Math.abs(this.gravityG)) * 0.9;
        geodesicAttr.setXYZ(i, x, y, z);
      }
      geodesicAttr.needsUpdate = true;

      const clearOfHorizon = Math.abs(bendAmp) >= 3.15 && Math.abs(this.gravityG) < 0.38;
      (this.geodesicLine.material as THREE.LineBasicMaterial).color.setHex(
        clearOfHorizon ? 0x10b981 : 0x38bdf8
      );
      this.lock2Goal.rotation.y = elapsed * 2.0;

      if (clearOfHorizon && input.justPressed.has('Space')) {
        this.lockIndex = 2;
        this.playerPos.set(-5.8, 0.6, 0);
        this.gravityG = 0.0;
        this.curvatureK = 0.0;
        this.foldAngle9D = 0.0;
        this.updateLockVisibility();
        this.ctx.audio.playLockChime(2);
        this.ctx.notifyLockSolved(1);
        this.ctx.notifyCenterToast('GEODESIC TRAVERSED · NOW FOLD INFINITY TO ZERO IN 9D!', 2.6);
      }

      strain = 0.18 + Math.abs(this.curvatureK) * 0.22;
      metricText = `8D LAW COORDINATES: G = ${this.gravityG.toFixed(2)} (TARGET ~0.0) | κ = ${this.curvatureK.toFixed(2)} (TARGET ±1.1)\nGEODESIC PATH: ${clearOfHorizon ? 'CLEARS EVENT HORIZON ✓' : 'INTERSECTS SINGULARITY'}`;
      centerPrompt = clearOfHorizon
        ? 'NON-EUCLIDEAN GEODESIC STABLE · PRESS [SPACE] TO GLIDE AROUND HORIZON!'
        : 'USE [Q/E] (G ≈ 0) AND [Z/C] (κ > +1.05) TO BEND THE BLUE PATH AROUND THE HORIZON';
    } else {
      // Lock 3: Breakout (9D Manifold Crease — fold +X half across x=0 until Origin & Infinity touch!)
      if (this.breakoutTimer > 0) {
        this.breakoutTimer += dt;
        const p = Math.min(1, this.breakoutTimer / 1.55);
        warp = Math.min(1, p);
        strain = 1.0;
        this.foldAngle9D = Math.PI;
        this.surfaceMat.uniforms.uFoldAngle.value = Math.PI;
        if (this.breakoutTimer >= 1.6) {
          return {
            lockIndex: 2,
            completed: true,
            strainLevel: 1,
            warpPulse: 1,
          };
        }
      } else {
        // Confined to West half while unfolded
        const candidate = this.playerPos.clone().add(move);
        candidate.x = Math.max(-7.2, Math.min(-1.4, candidate.x));
        candidate.z = Math.max(-4.5, Math.min(4.5, candidate.z));
        this.playerPos.copy(candidate);

        if (input.keys.has('Space')) {
          this.foldAngle9D = Math.min(Math.PI, this.foldAngle9D + dt * 1.35);
          this.ctx.audio.setTensionModulation(0.35 + (this.foldAngle9D / Math.PI) * 0.65);
        } else {
          this.foldAngle9D = Math.max(0, this.foldAngle9D - dt * 0.45);
        }

        // Compute exact folded 3D position of the distant +5.8 10D Shrine swinging through 9D!
        const c = Math.cos(this.foldAngle9D);
        const s = Math.sin(this.foldAngle9D);
        const shrineX = 5.8 * c - 1.1 * s;
        const shrineY = 5.8 * s + 1.1 * c;
        this.farShrineMesh.position.set(shrineX, Math.max(0.85, shrineY), 0);
        this.farShrineMesh.rotation.y = elapsed * 2.2;
        this.farShrineMesh.rotation.x = elapsed * 1.4;

        const effDist = foldedGeodesicDistance(11.6, this.foldAngle9D);
        strain = 0.2 + (this.foldAngle9D / Math.PI) * 0.78;
        warp = Math.pow(this.foldAngle9D / Math.PI, 2) * 0.35;

        metricText = `9D MANIFOLD CREASE ANGLE: ${Math.round((this.foldAngle9D * 180) / Math.PI)}° / 180°\nEFFECTIVE DISTANCE TO 10D SHRINE: ${effDist < 0.25 ? '0.00 (CONTACT!)' : effDist.toFixed(2)}`;
        centerPrompt = 'HOLD [SPACE] TO FOLD THE 8D LAW-PLANE IN HALF THROUGH 9D!';

        if (this.foldAngle9D >= Math.PI - 0.04) {
          this.breakoutTimer = 0.001;
          this.ctx.audio.playBreakoutRiser(6);
          this.ctx.notifyLockSolved(2);
          this.ctx.notifyCenterToast('ORIGIN AND INFINITY TOUCH · ASCENDING INTO 10D–11D BULK!', 1.8);
        }
      }
    }

    this.playerBeing.group.position.set(
      this.playerPos.x,
      0.85 + Math.sin(elapsed * 2.5) * 0.1,
      this.playerPos.z
    );
    this.playerBeing.setWColor(this.curvatureK);
    this.playerBeing.update(elapsed, undefined, 0.55 + Math.abs(this.curvatureK) * 0.25);

    return {
      lockIndex: this.lockIndex,
      metricText,
      centerPrompt,
      strainLevel: strain,
      warpPulse: warp,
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
    this.playerPos.set(-5.8, 0.6, 0);
    if (lock === 2) this.foldAngle9D = 0;
    this.updateLockVisibility();
    this.ctx.audio.playLockChime(lock);
  }

  /** Co-op: one set of laws for everyone: the same gravity, the same curvature, the same monoliths. */
  sharedFields(): SharedField[] {
    return [
      { key: 'lockIndex', kind: 'lock', get: () => this.lockIndex, set: (v) => this.applyTeamLock(v as number) },
      { key: 'gravityG', kind: 'any', get: () => this.gravityG, set: (v) => (this.gravityG = v as number) },
      { key: 'curvatureK', kind: 'any', get: () => this.curvatureK, set: (v) => (this.curvatureK = v as number) },
      { key: 'monolithY', kind: 'host', get: () => this.monolithY, set: (v) => (this.monolithY = v as number) },
      { key: 'monolithsLocked', kind: 'max', get: () => this.monolithsLocked, set: (v) => (this.monolithsLocked = v as boolean) },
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
