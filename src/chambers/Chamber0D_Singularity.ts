import * as THREE from 'three';
import { Bacterium1D } from '../entities/DimensionalBeings';
import { ProjectionBeam } from '../entities/ProjectionBeam';
import { aligned, CHIMES, swim } from '../core/Resonance';
import { TARA_RHYTHM, playBellTap } from '../core/TaraStory';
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
  private source = new THREE.Group();
  private worm = new Bacterium1D(0.87);
  private beam = new ProjectionBeam();
  private sourceX = 0;
  private chime = new THREE.Group();
  private halo = new THREE.MeshBasicMaterial({ color: 0xffbf57, transparent: true, depthWrite: false });
  private beatMarks: THREE.Mesh<THREE.OctahedronGeometry, THREE.MeshBasicMaterial>[] = [];

  private lockIndex = 0;
  private harmonicHits = 0;
  private pulseFlash = 0;

  private coldCharge = 0;
  private warmCharge = 0;
  private ruptureProgress = 0;
  private breakoutTimer = 0;
  private hintIntensity = 0;

  // Lock III: Nārada's rhythm. He plays a pattern; the spark answers it with SPACE.
  /** The last one is Tārā's clapping rhythm, sent down from 11D by your own light (you'll find out). */
  private static readonly PATTERNS = [
    [0, 0.55, 1.1],
    [0, 0.4, 0.8, 1.6],
    TARA_RHYTHM,
  ];
  private rhythmRound = 0;
  private rhythmPhase: 'listen' | 'answer' = 'listen';
  private rhythmStart = 0;
  private rhythmPlayed = 0;
  private rhythmTaps: number[] = [];

  // Lock IV: tune your note to Nārada's (two nearly-equal notes wobble: "beats")
  private static readonly TUNE_STARTS = [0.72, 1.33];
  private tuneRound = 0;
  private myNote = 0.72;
  private tuneHold = 0;
  private toneClock = 0;

  // Lock V: two waves cancel when exactly opposite (shift your wave's timing with A / D)
  private static readonly CANCEL_STARTS = [0.6, 4.6];
  private cancelRound = 0;
  private myPhase = 0.6;
  private calmHold = 0;

  enter(ctx: ChamberContext): void {
    this.ctx = ctx;
    this.root = new THREE.Group();
    this.lockIndex = 0;
    this.sourceX = 0;
    this.harmonicHits = 0;
    this.coldCharge = 0;
    this.warmCharge = 0;
    this.ruptureProgress = 0;
    this.breakoutTimer = 0;
    this.pulseFlash = 0;
    this.hintIntensity = 0;
    this.rhythmRound = 0;
    this.rhythmPhase = 'listen';
    this.rhythmStart = -1;
    this.rhythmPlayed = 0;
    this.rhythmTaps = [];
    this.tuneRound = 0;
    this.myNote = Chamber0D_Singularity.TUNE_STARTS[0];
    this.tuneHold = 0;
    this.toneClock = 0;
    this.cancelRound = 0;
    this.myPhase = Chamber0D_Singularity.CANCEL_STARTS[0];
    this.calmHold = 0;

    ctx.camera.position.set(0, 0, 8);
    ctx.camera.lookAt(0, 0, 0);

    // The well, its water and the standing waves around the point.
    this.backdropMat = createSingularityBackdropMaterial();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.backdropMat);
    quad.frustumCulled = false;
    quad.renderOrder = -10;
    this.root.add(quad);

    // Volumetric floating cosmic dust particles disturbed by scalar ripples
    const count = 540;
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
      colors[i * 3] = tint;
      colors[i * 3 + 1] = tint * 0.63;
      colors[i * 3 + 2] = tint * 0.23;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    dustGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const dustMat = new THREE.PointsMaterial({
      size: 0.022,
      vertexColors: true,
      transparent: true,
      opacity: 0.48,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.dustPoints = new THREE.Points(dustGeo, dustMat);
    this.root.add(this.dustPoints);

    // Harmonic resonance ring around the 0D core
    const ringGeo = new THREE.RingGeometry(1.055, 1.073, 128);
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

    // See both ends of the projection for the first experiment. Above, a
    // worm can swim the length of a thread. Below, every x lands at Bindu.
    const thread = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-2.8, 2.36, 0), new THREE.Vector3(2.8, 2.36, 0)]),
      new THREE.LineBasicMaterial({ color: 0x42bfb7 })
    );
    // The brass gate hangs across the moving creature's path. The inner
    // diamond spins out of plane so alignment is visible without colour.
    const outer = new THREE.Mesh(new THREE.RingGeometry(0.405, 0.425, 64), this.halo);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), this.halo);
    gem.scale.y = 1.55;
    const diamond = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.535, 4), this.halo);
    diamond.scale.y = 1.12;
    this.chime.add(outer, gem, diamond);
    this.source.add(this.worm.group, thread, this.beam.group, this.chime);
    for (let i = 0; i < 4; i++) {
      const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), new THREE.MeshBasicMaterial());
      this.root.add(mark);
      this.beatMarks.push(mark);
    }
    this.root.add(this.source);
    ctx.scene.add(this.root);
    ctx.audio.setDimensionAmbience(0);
  }

  resetCurrentLock(): void {
    if (this.lockIndex === 0) {
      this.harmonicHits = 0;
      this.sourceX = 0;
    }
    if (this.lockIndex === 1) {
      this.coldCharge = 0;
      this.warmCharge = 0;
    }
    if (this.lockIndex === 2) {
      this.rhythmPhase = 'listen';
      this.rhythmStart = -1;
      this.rhythmTaps = [];
    }
    if (this.lockIndex === 3) {
      this.myNote = Chamber0D_Singularity.TUNE_STARTS[Math.min(1, this.tuneRound)];
      this.tuneHold = 0;
    }
    if (this.lockIndex === 4) {
      this.myPhase = Chamber0D_Singularity.CANCEL_STARTS[Math.min(1, this.cancelRound)];
      this.calmHold = 0;
    }
    if (this.lockIndex === 5) {
      this.ruptureProgress = 0;
      this.breakoutTimer = 0;
    }
    this.ctx.audio.playPulse(160, 0.14);
  }

  triggerGhostHint(): string {
    this.hintIntensity = 1.0;
    if (this.lockIndex === 0) {
      return 'Swim along the thread with A or D. Stop inside the gold diamond and tap SPACE. Watch where each note lands.';
    }
    if (this.lockIndex === 1) {
      return 'INTUITION: Hold A during Cold Cyan troughs (−X) and D during Warm Gold crests (+X).';
    }
    if (this.lockIndex === 4) {
      return 'HINT: Watch how hard the ring shakes. Hold A or D to slide your wave. If the shaking gets bigger, go the other way. When the ring is almost still, let go and wait.';
    }
    if (this.lockIndex === 3) {
      return 'HINT: Listen to the wobble (wah-wah-wah). Hold A to slide your note down or D to slide it up. If the wobble gets FASTER, go the other way. When it stops, hold still.';
    }
    if (this.lockIndex === 2) {
      return 'HINT: First just listen: Nārada plays a few beats and the ring flashes with each one. When the ring turns green (“YOUR TURN”), tap SPACE with the same rhythm: the same gaps between beats.';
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

    this.source.visible = this.lockIndex === 0;
    if (this.lockIndex === 0) {
      const left = input.keys.has('KeyA') || input.keys.has('ArrowLeft');
      const right = input.keys.has('KeyD') || input.keys.has('ArrowRight');
      const previous = this.sourceX;
      const tap = Number(input.justPressed.has('KeyD') || input.justPressed.has('ArrowRight')) -
        Number(input.justPressed.has('KeyA') || input.justPressed.has('ArrowLeft'));
      const limit = Math.min(2.58, this.ctx.camera.aspect * 3.05);
      const note = Math.min(CHIMES.length - 1, this.harmonicHits);
      this.sourceX = swim(previous, Number(right) - Number(left), tap, note, dt);
      const hit = aligned(this.sourceX, note);
      const target = CHIMES[note];
      this.worm.group.position.set(this.sourceX * limit, 2.36, 0);
      this.worm.update(dt, elapsed, THREE.MathUtils.clamp((this.sourceX - previous) * limit / dt, -3, 3), this.pulseFlash);
      this.chime.position.set(target * limit, 2.36, 0.06);
      this.chime.children[1].visible = !hit;
      this.chime.children[1].rotation.y = elapsed * 2;
      this.chime.scale.setScalar(hit ? 1.16 : 1 + Math.sin(elapsed * 3.5) * 0.065);
      this.halo.color.setHex(hit ? 0x9dffe6 : 0xffcf68);
      this.halo.opacity = hit ? 1 : 0.84;
      this.beam.update(this.worm.group.position, this.ringMesh.position, elapsed, 0.38, 0, hit || this.pulseFlash > 0.2);
      const ringMat = this.ringMesh.material as THREE.MeshBasicMaterial;
      this.ringMesh.scale.setScalar(0.73 + note * 0.09 + this.pulseFlash * 0.6);
      ringMat.color.setHex(hit ? 0xffdb90 : 0x59b9c5);
      ringMat.opacity = hit ? 0.85 : 0.42;
      if (input.justPressed.has('Space')) {
        if (hit) {
          this.pulseFlash = 1;
          this.harmonicHits++;
          playBellTap(this.ctx.audio, [392, 494, 587][note]);
          if (this.harmonicHits >= CHIMES.length) {
            this.lockIndex = 1;
            this.ctx.audio.playLockChime(1);
            this.ctx.notifyLockSolved(0);
            this.ctx.notifyCenterToast('THREE NOTES  ·  ONE SHADOW', 1.6);
          }
        } else {
          this.pulseFlash = 0.16;
          this.ctx.audio.playPulse(118, 0.08);
          this.ctx.notifyCenterToast(target < this.sourceX ? 'SWIM LEFT TO THE DIAMOND' : 'SWIM RIGHT TO THE DIAMOND', 0.65);
        }
      }
      metricText = `BELL NOTES   ${this.harmonicHits} / 3`;
      centerPrompt = hit ? '[SPACE]  RING THE BELL' : target < this.sourceX ? '←  [A]  SWIM LEFT' : 'SWIM RIGHT  [D]  →';
      strain = 0.03 + note * 0.03;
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
        this.rhythmStart = -1;
        this.ctx.audio.playLockChime(2);
        this.ctx.notifyLockSolved(1);
        this.ctx.notifyCenterToast('BOTH TIDES FELT · NOW LISTEN TO NĀRADA’S RHYTHM', 2.4);
      }
    } else if (this.lockIndex === 2) {
      // Lock III: listen to a rhythm, then answer it (a point has no size, but it has "before" and "after")
      const pattern = Chamber0D_Singularity.PATTERNS[Math.min(2, this.rhythmRound)];
      const ringMat = this.ringMesh.material as THREE.MeshBasicMaterial;
      if (this.rhythmStart < 0) {
        this.rhythmStart = elapsed + 1.2;
        this.rhythmPlayed = 0;
        this.rhythmPhase = 'listen';
        this.rhythmTaps = [];
      }
      let flash = 0;
      if (this.rhythmPhase === 'listen') {
        const t = elapsed - this.rhythmStart;
        while (this.rhythmPlayed < pattern.length && t >= pattern[this.rhythmPlayed]) {
          this.ctx.audio.playPulse(392 + this.rhythmPlayed * 66, 0.22, 'triangle');
          this.pulseFlash = 0.55;
          this.rhythmPlayed += 1;
        }
        if (this.rhythmPlayed > 0) flash = Math.max(0, 1 - (t - pattern[this.rhythmPlayed - 1]) * 4);
        if (t > pattern[pattern.length - 1] + 0.9) {
          this.rhythmPhase = 'answer';
          this.rhythmStart = elapsed;
          this.rhythmTaps = [];
          this.ctx.audio.playPulse(660, 0.08, 'sine');
        }
        ringMat.color.setHex(0xffe082);
        centerPrompt = this.rhythmPlayed === 0 ? 'LISTEN…' : `LISTEN… ${this.rhythmPlayed} / ${pattern.length}`;
      } else {
        if (input.justPressed.has('Space')) {
          this.rhythmTaps.push(elapsed);
          this.pulseFlash = 0.45;
          this.ctx.audio.playPulse(392 + (this.rhythmTaps.length - 1) * 66, 0.22, 'triangle');
          if (this.rhythmTaps.length >= pattern.length) {
            const t0 = this.rhythmTaps[0];
            let ok = true;
            for (let i = 1; i < pattern.length; i++) {
              const want = pattern[i] - pattern[i - 1];
              const got = this.rhythmTaps[i] - this.rhythmTaps[i - 1];
              if (Math.abs(got - want) > Math.max(0.2, want * 0.38)) ok = false;
            }
            void t0;
            if (ok) {
              this.rhythmRound += 1;
              this.ctx.audio.playPulse(784, 0.2, 'sine');
              this.ctx.notifyCenterToast(`RHYTHM ${this.rhythmRound} / 3 · NĀRADA NODS`, 1.4);
              if (this.rhythmRound >= 3) {
                this.lockIndex = 3;
                this.myNote = Chamber0D_Singularity.TUNE_STARTS[0];
                this.tuneHold = 0;
                this.ctx.audio.playLockChime(2);
                this.ctx.notifyLockSolved(2);
                this.ctx.notifyCenterToast('YOU KEPT HIS RHYTHM · NOW, MATCH HIS NOTE', 2.4);
              }
            } else {
              this.ctx.audio.playErrorThud();
              this.ctx.notifyCenterToast('NOT QUITE THE SAME GAPS · LISTEN AGAIN', 1.6);
            }
            this.rhythmStart = elapsed + 1.0;
            this.rhythmPhase = 'listen';
            this.rhythmPlayed = 0;
            this.rhythmTaps = [];
            // Count the gap before the next listening round from "now"
            this.rhythmStart = elapsed + 1.0;
          }
        }
        // Too long without finishing: listen again
        const last = this.rhythmTaps.length ? this.rhythmTaps[this.rhythmTaps.length - 1] : this.rhythmStart;
        if (this.rhythmPhase === 'answer' && elapsed - last > 4) {
          this.rhythmStart = elapsed + 0.6;
          this.rhythmPhase = 'listen';
          this.rhythmPlayed = 0;
          this.rhythmTaps = [];
        }
        ringMat.color.setHex(0x4ade80);
        flash = Math.max(0.5, this.pulseFlash);
        centerPrompt = `YOUR TURN · TAP [SPACE] ${this.rhythmTaps.length} / ${pattern.length}`;
      }
      ringMat.opacity = 0.35 + flash * 0.6;
      this.ringMesh.scale.setScalar(0.9 + flash * 0.5);
      metricText = `NĀRADA’S RHYTHM · ROUND ${Math.min(3, this.rhythmRound + 1)} / 3 · ${pattern.length} BEATS\nA point has no size, but it can feel “before” and “after”.`;
      strain = 0.1 + flash * 0.2;
    } else if (this.lockIndex === 3) {
      // Lock IV: two notes that are nearly the same wobble ("beats"); in tune, the wobble stops
      const down = input.keys.has('KeyA') || input.keys.has('ArrowLeft');
      const up = input.keys.has('KeyD') || input.keys.has('ArrowRight');
      if (down !== up) this.myNote = Math.max(0.5, Math.min(1.6, this.myNote + (up ? 1 : -1) * 0.22 * dt));
      const diff = this.myNote - 1;
      const beat = Math.abs(diff) * 7; // wobbles per second
      const inTune = Math.abs(diff) < 0.018;
      this.tuneHold = inTune ? this.tuneHold + dt : Math.max(0, this.tuneHold - dt * 2);
      // Play both notes together, again and again, so the wobble can be heard
      this.toneClock -= dt;
      if (this.toneClock <= 0) {
        this.toneClock = 1.15;
        this.ctx.audio.playTwoTones(264, 264 * this.myNote, 1.2, 0.1);
      }
      const wob = inTune ? 0 : Math.sin(elapsed * Math.PI * 2 * Math.min(beat, 9));
      const ringMat = this.ringMesh.material as THREE.MeshBasicMaterial;
      ringMat.color.setHex(inTune ? 0x4ade80 : Math.abs(diff) < 0.08 ? 0xfacc15 : 0xf472b6);
      ringMat.opacity = 0.55 + 0.35 * Math.abs(wob);
      this.ringMesh.scale.setScalar(1 + wob * Math.min(0.35, Math.abs(diff) * 1.2));
      this.backdropMat.uniforms.uWaveSignal.value = wob * 0.6;
      if (this.tuneHold >= 1.4) {
        this.tuneRound += 1;
        this.tuneHold = 0;
        this.ctx.audio.playPulse(528, 0.24, 'sine');
        if (this.tuneRound >= 2) {
          this.lockIndex = 4;
          this.myPhase = Chamber0D_Singularity.CANCEL_STARTS[0];
          this.calmHold = 0;
          this.ctx.audio.playLockChime(2);
          this.ctx.notifyLockSolved(3);
          this.ctx.notifyCenterToast('ONE NOTE, PERFECTLY TOGETHER · NOW, MAKE THE SHAKING STOP', 2.6);
        } else {
          this.myNote = Chamber0D_Singularity.TUNE_STARTS[1];
          this.ctx.notifyCenterToast('IN TUNE! NOW HIS NOTE IS BELOW YOURS · 1 / 2', 2.0);
        }
      }
      const bar = Math.round(Math.min(1, beat / 3) * 10);
      metricText = `MATCH NĀRADA’S NOTE · ${Math.min(2, this.tuneRound + 1)} / 2\nWOBBLE ${'▮'.repeat(bar)}${'▯'.repeat(10 - bar)} ${inTune ? 'STILL · IN TUNE!' : beat > 1.2 ? 'FAST' : 'SLOW'}`;
      centerPrompt = inTune
        ? `IN TUNE · HOLD STILL… ${Math.round((this.tuneHold / 1.4) * 100)}%`
        : 'HOLD [A] (LOWER) OR [D] (HIGHER) UNTIL THE WOBBLE STOPS';
      strain = 0.1 + Math.min(0.3, Math.abs(diff));
    } else if (this.lockIndex === 4) {
      // Lock V: the incoming wave plus yours. Exactly opposite (half a wave apart): they cancel.
      const earlier = input.keys.has('KeyA') || input.keys.has('ArrowLeft');
      const later = input.keys.has('KeyD') || input.keys.has('ArrowRight');
      if (earlier !== later) this.myPhase = (this.myPhase + (later ? 1 : -1) * 0.9 * dt + Math.PI * 2) % (Math.PI * 2);
      const amp = Math.abs(Math.cos(this.myPhase / 2)); // 1 = waves add up, 0 = they cancel
      const calm = amp < 0.07;
      this.calmHold = calm ? this.calmHold + dt : Math.max(0, this.calmHold - dt * 2);
      const shake = Math.sin(elapsed * 9) * amp;
      const ringMat = this.ringMesh.material as THREE.MeshBasicMaterial;
      ringMat.color.setHex(calm ? 0x4ade80 : amp < 0.35 ? 0xfacc15 : 0xf472b6);
      ringMat.opacity = 0.5 + 0.4 * amp;
      this.ringMesh.scale.setScalar(1 + shake * 0.45);
      this.backdropMat.uniforms.uWaveSignal.value = shake;
      this.pulseFlash = Math.max(this.pulseFlash, amp * 0.25);
      if (this.calmHold >= 1.4) {
        this.cancelRound += 1;
        this.calmHold = 0;
        this.ctx.audio.playPulse(660, 0.18, 'sine');
        if (this.cancelRound >= 2) {
          this.lockIndex = 5;
          this.ctx.audio.playLockChime(2);
          this.ctx.notifyLockSolved(4);
          this.ctx.notifyCenterToast('PERFECT STILLNESS · HOLD [A] + [D] TO TEAR INTO 1D', 2.6);
        } else {
          this.myPhase = Chamber0D_Singularity.CANCEL_STARTS[1];
          this.ctx.notifyCenterToast('STILL! THE WAVE CHANGED · DO IT ONCE MORE · 1 / 2', 2.0);
        }
      }
      const bar = Math.round(amp * 10);
      metricText = `MAKE THE SHAKING STOP · ${Math.min(2, this.cancelRound + 1)} / 2\nSHAKING ${'▮'.repeat(bar)}${'▯'.repeat(10 - bar)} ${calm ? 'STILL!' : amp > 0.7 ? 'THE WAVES ADD UP' : 'GETTING CALMER'}`;
      centerPrompt = calm ? `STILL · HOLD IT… ${Math.round((this.calmHold / 1.4) * 100)}%` : 'HOLD [A] (EARLIER) OR [D] (LATER) UNTIL THE RING STOPS SHAKING';
      strain = 0.1 + amp * 0.3;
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
            lockIndex: 5,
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
          this.ctx.notifyLockSolved(5);
          this.ctx.notifyCenterToast('SYMMETRY BROKEN · AXIS +X BORN', 1.4);
        }
      }

      metricText = `OPPOSING TENSION: ${Math.round(this.ruptureProgress * 100)}%\nDIMENSIONAL EXTENT: ${(this.ruptureProgress * 1.0).toFixed(2)}D`;
      centerPrompt = this.breakoutTimer > 0 ? 'TEARING INTO 1D...' : 'HOLD [A] + [D] SIMULTANEOUSLY';
    }

    // Spatial score for the call-and-response. Long and short gaps use
    // the same scale during playback and when the player answers.
    const score = Chamber0D_Singularity.PATTERNS[Math.min(2, this.rhythmRound)];
    for (let i = 0; i < this.beatMarks.length; i++) {
      const mark = this.beatMarks[i];
      const echo = this.lockIndex === 2;
      mark.visible = echo ? i < score.length : this.lockIndex === 0 && i < CHIMES.length;
      if (!mark.visible) continue;
      const lit = echo ? i < (this.rhythmPhase === 'listen' ? this.rhythmPlayed : this.rhythmTaps.length) : i < this.harmonicHits;
      const x = echo ? (score[i] - score[score.length - 1] / 2) * 2.6 : (i - 1) * 0.34;
      mark.position.set(x, echo ? 2.05 : -1.32, 0);
      mark.material.color.setHex(lit ? (echo && this.rhythmPhase === 'answer' ? 0x48efaf : 0xffc558) : 0x889fae);
      mark.scale.setScalar(lit ? 1.08 : 0.63);
      mark.rotation.y = elapsed;
    }
    this.backdropMat.uniforms.uPulseWave.value = this.pulseFlash;

    return {
      lockIndex: this.lockIndex,
      metricText,
      centerPrompt,
      controlsOverride: this.lockIndex === 0
        ? '<strong>A / D</strong> Swim left / right · <strong>SPACE</strong> Ring bell'
        : this.lockIndex === 1 ? '<strong>A</strong> Cold · <strong>D</strong> Warm'
        : this.lockIndex === 2 ? '<strong>SPACE</strong> Answer the rhythm'
        : this.lockIndex === 3 ? '<strong>A</strong> Lower · <strong>D</strong> Higher'
        : this.lockIndex === 4 ? '<strong>A</strong> Earlier · <strong>D</strong> Later'
        : '<strong>A+D</strong> Stretch the point',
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

  private onTeamLock(_lock: number): void {
    this.ctx.audio.playLockChime(this.lockIndex);
  }

  /** Co-op: everyone shares the same point's pulses and tides; tearing into 1D is personal. */
  sharedFields(): SharedField[] {
    return [
      { key: 'lockIndex', kind: 'lock', get: () => this.lockIndex, set: (v) => this.applyTeamLock(v as number) },
      { key: 'harmonicHits', kind: 'max', get: () => this.harmonicHits, set: (v) => (this.harmonicHits = v as number) },
      { key: 'threadPosition', kind: 'any', get: () => this.sourceX, set: (v) => {
        if (typeof v === 'number' && Number.isFinite(v)) this.sourceX = THREE.MathUtils.clamp(v, -1, 1);
      } },
      { key: 'coldCharge', kind: 'max', get: () => this.coldCharge, set: (v) => (this.coldCharge = v as number) },
      { key: 'warmCharge', kind: 'max', get: () => this.warmCharge, set: (v) => (this.warmCharge = v as number) },
      { key: 'cancelRound', kind: 'max', get: () => this.cancelRound, set: (v) => (this.cancelRound = Math.max(this.cancelRound, v as number)) },
      { key: 'myPhase', kind: 'any', get: () => Math.round(this.myPhase * 1000) / 1000, set: (v) => (this.myPhase = v as number) },
      { key: 'tuneRound', kind: 'max', get: () => this.tuneRound, set: (v) => (this.tuneRound = Math.max(this.tuneRound, v as number)) },
      { key: 'myNote', kind: 'any', get: () => Math.round(this.myNote * 1000) / 1000, set: (v) => (this.myNote = v as number) },
      { key: 'rhythmRound', kind: 'max', get: () => this.rhythmRound, set: (v) => (this.rhythmRound = Math.max(this.rhythmRound, v as number)) },
    ];
  }

  dispose(): void {
    this.ctx.scene.remove(this.root);
    this.backdropMat.uniforms.uLake.value.dispose();
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Sprite) obj.material.map?.dispose();
      else if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
      const mat = (obj as THREE.Mesh).material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) mat.dispose();
    });
  }
}
