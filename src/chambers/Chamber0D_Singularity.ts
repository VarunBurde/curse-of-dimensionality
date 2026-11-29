import * as THREE from 'three';
import {
  ChamberContext,
  ChamberController,
  ChamberUpdateResult,
  InputState,
  STAGE_CATALOG,
  SharedField,
} from '../core/types';
import { createSingularityBackdropMaterial } from '../shaders/singularityShaders';

export class Chamber0D_Singularity implements ChamberController {
  readonly meta = STAGE_CATALOG[0];

  private ctx!: ChamberContext;
  private root = new THREE.Group();
  private backdropMat!: THREE.ShaderMaterial;
  private dustPoints!: THREE.Points;
  private ringMesh!: THREE.Mesh;
  private ghostAxisGroup = new THREE.Group();

  private lockIndex = 0;
  private harmonicHits = 0;
  private lastPeakSoundTime = -10;
  private pulseFlash = 0;

  private coldCharge = 0;
  private warmCharge = 0;
  private ruptureProgress = 0;
  private breakoutTimer = 0;
  private hintIntensity = 0;

  enter(ctx: ChamberContext): void {
    this.ctx = ctx;
    this.root = new THREE.Group();
    this.lockIndex = 0;
    this.harmonicHits = 0;
    this.coldCharge = 0;
    this.warmCharge = 0;
    this.ruptureProgress = 0;
    this.breakoutTimer = 0;
    this.pulseFlash = 0;
    this.hintIntensity = 0;

    ctx.camera.position.set(0, 0, 8);
    ctx.camera.lookAt(0, 0, 0);

    // Full-screen OLED Singularity plasma shader quad
    this.backdropMat = createSingularityBackdropMaterial();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.backdropMat);
    quad.frustumCulled = false;
    quad.renderOrder = -10;
    this.root.add(quad);

    // Volumetric floating cosmic dust particles disturbed by scalar ripples
    const count = 420;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 1.6 + Math.random() * 7.5;
      const theta = Math.random() * Math.PI * 2;
      const z = (Math.random() - 0.5) * 4.5;
      positions[i * 3] = Math.cos(theta) * r;
      positions[i * 3 + 1] = Math.sin(theta) * r;
      positions[i * 3 + 2] = z;

      const tint = 0.65 + Math.random() * 0.35;
      colors[i * 3] = tint * 0.85;
      colors[i * 3 + 1] = tint * 0.92;
      colors[i * 3 + 2] = tint;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    dustGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const dustMat = new THREE.PointsMaterial({
      size: 0.065,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.root.add(this.dustPoints);

    // Harmonic resonance ring around the 0D core
    const ringGeo = new THREE.RingGeometry(1.05, 1.12, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    this.ringMesh = new THREE.Mesh(ringGeo, ringMat);
    this.root.add(this.ringMesh);

    // Ghost Echo: reveals the hidden 1D axis passing through the 0D point
    this.ghostAxisGroup = new THREE.Group();
    const axisGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-8, 0, 0.2),
      new THREE.Vector3(8, 0, 0.2),
    ]);
    const axisLine = new THREE.Line(
      axisGeo,
      new THREE.LineBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.0 })
    );
    this.ghostAxisGroup.add(axisLine);
    this.root.add(this.ghostAxisGroup);

    ctx.scene.add(this.root);
    ctx.audio.setDimensionAmbience(0);
  }

  resetCurrentLock(): void {
    if (this.lockIndex === 0) this.harmonicHits = 0;
    if (this.lockIndex === 1) {
      this.coldCharge = 0;
      this.warmCharge = 0;
    }
    if (this.lockIndex === 2) {
      this.ruptureProgress = 0;
      this.breakoutTimer = 0;
    }
    this.ctx.audio.playPulse(160, 0.14);
  }

  triggerGhostHint(): string {
    this.hintIntensity = 1.0;
    if (this.lockIndex === 0) {
      return 'INTUITION: A 1D wave passes through your point—tap SPACE when the ring peaks white-gold.';
    }
    if (this.lockIndex === 1) {
      return 'INTUITION: Hold A during Cold Cyan troughs (−X) and D during Warm Gold crests (+X).';
    }
    return 'INTUITION: Hold A and D simultaneously until opposing forces rip your 0D point into a 1D line.';
  }

  update(dt: number, elapsed: number, input: InputState): ChamberUpdateResult {
    this.backdropMat.uniforms.uTime.value = elapsed;
    this.backdropMat.uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);

    this.pulseFlash = Math.max(0, this.pulseFlash - dt * 1.9);
    this.hintIntensity = Math.max(0, this.hintIntensity - dt * 0.42);
    this.backdropMat.uniforms.uHintGlow.value = this.hintIntensity;

    // 3:2 polyrhythmic 1D standing wave intersecting our 0D existence
    const wave3 = Math.sin(elapsed * 2.1);
    const wave2 = Math.sin(elapsed * 3.15);
    const combinedWave = 0.55 * wave3 + 0.45 * wave2; // [-1, 1]
    this.backdropMat.uniforms.uWaveSignal.value = combinedWave;

    // Gentle swirl of cosmic dust
    this.dustPoints.rotation.z = elapsed * 0.05;
    const dustScale = 1.0 + this.pulseFlash * 0.18 + Math.abs(combinedWave) * 0.05;
    this.dustPoints.scale.setScalar(dustScale);

    // Update ghost line opacity
    const axisLine = this.ghostAxisGroup.children[0] as THREE.Line;
    (axisLine.material as THREE.LineBasicMaterial).opacity = this.hintIntensity * 0.65;

    let metricText = '';
    let centerPrompt = '';
    let strain = 0;
    let warp = 0;

    if (this.lockIndex === 0) {
      // Lock 1: Tap Space in sync with constructive 1D interference peaks
      const isPeak = combinedWave > 0.56;
      const ringMat = this.ringMesh.material as THREE.MeshBasicMaterial;
      const ringScale = 0.72 + (combinedWave + 1) * 0.42;
      this.ringMesh.scale.setScalar(ringScale);
      ringMat.color.setHex(isPeak ? 0xffe082 : 0x4cc9f0);
      ringMat.opacity = isPeak ? 0.95 : 0.25;

      if (isPeak && elapsed - this.lastPeakSoundTime > 0.85) {
        this.lastPeakSoundTime = elapsed;
        this.ctx.audio.playPulse(330, 0.12, 'sine');
      }

      if (input.justPressed.has('Space')) {
        this.pulseFlash = 1.0;
        if (isPeak) {
          this.harmonicHits += 1;
          this.ctx.audio.playPulse(440 + this.harmonicHits * 110, 0.24, 'triangle');
          this.ctx.notifyCenterToast(`HARMONIC SYNC ${this.harmonicHits} / 3`, 1.1);
          if (this.harmonicHits >= 3) {
            this.lockIndex = 1;
            this.ctx.audio.playLockChime(1);
            this.ctx.notifyLockSolved(0);
          }
        } else {
          this.ctx.audio.playErrorThud();
          this.ctx.notifyCenterToast('OFF-PHASE · WAIT FOR GOLDEN PEAK', 0.9);
        }
      }

      metricText = `SCALAR INTENSITY: ${(combinedWave * 100).toFixed(0)}%\nHARMONIC LOCKS: ${this.harmonicHits} / 3`;
      centerPrompt = isPeak ? 'PEAK CONVERGENCE · TAP [SPACE]' : '';
      strain = isPeak ? 0.25 : 0.05;
    } else if (this.lockIndex === 1) {
      // Lock 2: Trap Cold (-X, A) during negative phase & Warm (+X, D) during positive phase
      const phase = Math.sin(elapsed * 1.45);
      const isColdPhase = phase < -0.12;
      const isWarmPhase = phase > 0.12;

      const holdingA = input.keys.has('KeyA') || input.keys.has('ArrowLeft');
      const holdingD = input.keys.has('KeyD') || input.keys.has('ArrowRight');

      if (holdingA && isColdPhase) {
        this.coldCharge = Math.min(1, this.coldCharge + dt * 0.58);
        this.pulseFlash = Math.max(this.pulseFlash, 0.35);
      }
      if (holdingD && isWarmPhase) {
        this.warmCharge = Math.min(1, this.warmCharge + dt * 0.58);
        this.pulseFlash = Math.max(this.pulseFlash, 0.35);
      }

      const ringMat = this.ringMesh.material as THREE.MeshBasicMaterial;
      ringMat.color.setHex(isColdPhase ? 0x00f0ff : isWarmPhase ? 0xffc857 : 0xffffff);
      ringMat.opacity = 0.72;
      this.ringMesh.scale.setScalar(1.0 + Math.abs(phase) * 0.35);

      this.backdropMat.uniforms.uWaveSignal.value = phase;
      this.backdropMat.uniforms.uColdCharge.value = this.coldCharge;
      this.backdropMat.uniforms.uWarmCharge.value = this.warmCharge;

      metricText = `COLD POLE [A]: ${Math.round(this.coldCharge * 100)}%   |   WARM POLE [D]: ${Math.round(this.warmCharge * 100)}%\nACTIVE TIDE: ${isColdPhase ? 'COLD CYAN (−X)' : isWarmPhase ? 'WARM GOLD (+X)' : 'NEUTRAL NODE'}`;
      centerPrompt =
        isColdPhase && this.coldCharge < 1
          ? 'COLD TIDE · HOLD [A]'
          : isWarmPhase && this.warmCharge < 1
            ? 'WARM TIDE · HOLD [D]'
            : '';

      strain = 0.2 + (this.coldCharge + this.warmCharge) * 0.22;
      this.ctx.audio.setTensionModulation(strain);

      if (this.coldCharge >= 1 && this.warmCharge >= 1) {
        this.lockIndex = 2;
        this.ctx.audio.playLockChime(2);
        this.ctx.notifyLockSolved(1);
        this.ctx.notifyCenterToast('BOTH POLES TRAPPED · HOLD [A] + [D] TO RUPTURE 0D', 2.4);
      }
    } else {
      // Lock 3: Hold A + D simultaneously to rip 0D point into 1D line
      const holdingA = input.keys.has('KeyA') || input.keys.has('ArrowLeft');
      const holdingD = input.keys.has('KeyD') || input.keys.has('ArrowRight');

      if (this.breakoutTimer > 0) {
        this.breakoutTimer += dt;
        this.ruptureProgress = 1;
        warp = Math.min(1, this.breakoutTimer / 1.15);
        strain = 1;
        this.backdropMat.uniforms.uStretch.value = 1;
        if (this.breakoutTimer >= 1.25) {
          return {
            lockIndex: 2,
            completed: true,
            strainLevel: 1,
            warpPulse: 1,
          };
        }
      } else {
        if (holdingA && holdingD) {
          this.ruptureProgress = Math.min(1, this.ruptureProgress + dt * 0.48);
          this.pulseFlash = 0.65;
        } else {
          this.ruptureProgress = Math.max(0, this.ruptureProgress - dt * 0.22);
        }

        this.backdropMat.uniforms.uColdCharge.value = 1;
        this.backdropMat.uniforms.uWarmCharge.value = 1;
        this.backdropMat.uniforms.uStretch.value = this.ruptureProgress;
        this.ringMesh.scale.set(1 + this.ruptureProgress * 2.4, Math.max(0.08, 1 - this.ruptureProgress * 0.88), 1);

        strain = 0.35 + this.ruptureProgress * 0.65;
        warp = this.ruptureProgress * 0.35;
        this.ctx.audio.setTensionModulation(strain);

        if (this.ruptureProgress >= 1) {
          this.breakoutTimer = 0.001;
          this.ctx.audio.playBreakoutRiser(0);
          this.ctx.notifyLockSolved(2);
          this.ctx.notifyCenterToast('SYMMETRY BROKEN · AXIS +X BORN', 1.4);
        }
      }

      metricText = `OPPOSING TENSION: ${Math.round(this.ruptureProgress * 100)}%\nDIMENSIONAL EXTENT: ${(this.ruptureProgress * 1.0).toFixed(2)}D`;
      centerPrompt = this.breakoutTimer > 0 ? 'TEARING INTO 1D...' : 'HOLD [A] + [D] SIMULTANEOUSLY';
    }

    this.backdropMat.uniforms.uPulseWave.value = this.pulseFlash;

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

  private onTeamLock(_lock: number): void {
    this.ctx.audio.playLockChime(this.lockIndex);
  }

  /** Co-op: everyone shares the same point's pulses and tides; tearing into 1D is personal. */
  sharedFields(): SharedField[] {
    return [
      { key: 'lockIndex', kind: 'lock', get: () => this.lockIndex, set: (v) => this.applyTeamLock(v as number) },
      { key: 'harmonicHits', kind: 'max', get: () => this.harmonicHits, set: (v) => (this.harmonicHits = v as number) },
      { key: 'coldCharge', kind: 'max', get: () => this.coldCharge, set: (v) => (this.coldCharge = v as number) },
      { key: 'warmCharge', kind: 'max', get: () => this.warmCharge, set: (v) => (this.warmCharge = v as number) },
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
