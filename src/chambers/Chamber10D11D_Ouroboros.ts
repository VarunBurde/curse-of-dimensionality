import * as THREE from 'three';
import {
  ChamberContext,
  ChamberController,
  ChamberUpdateResult,
  InputState,
  STAGE_CATALOG,
  SharedField,
} from '../core/types';
import { calabiYauPoint } from '../core/mathND';
import { createCalabiYauMaterial } from '../shaders/manifoldShaders';
import { Bacterium1D, Flatworm2D, Human3DAvatar } from '../entities/DimensionalBeings';

interface NestedPortal {
  label: string;
  visitorName: string;
  color: number;
  group: THREE.Group;
  ring: THREE.Mesh;
  visitorMesh: THREE.Mesh;
  dispatched: boolean;
  dispatchAnim: number;
}

export class Chamber10D11D_Ouroboros implements ChamberController {
  readonly meta = STAGE_CATALOG[7];

  private ctx!: ChamberContext;
  private root = new THREE.Group();

  private calabiGroup = new THREE.Group();
  private calabiMat!: THREE.ShaderMaterial;

  // Lock 1: 3 paired Calabi-Yau String Harmonic Modes (6 curled compact dimensions!)
  private modeRings: THREE.Mesh[] = [];
  private modeValues = [0.22, 0.78, 0.15];
  private readonly modeTargets = [0.55, 0.55, 0.55];
  private selectedMode = 0;

  // Lock 2: The Cosmic Ouroboros Twist — 4 nested portals into 0D, 1D, 2D, and 3D!
  private portals: NestedPortal[] = [];
  private selectedPortal = 0;
  private portalBacterium!: Bacterium1D;
  private portalFlatworm!: Flatworm2D;
  private portalHuman!: Human3DAvatar;

  // Lock 3: Total Unification (11D Bulk -> 0D Singularity Collapse!)
  private collapseProgress = 0;
  private breakoutTimer = 0;

  private lockIndex = 0;
  private hintIntensity = 0;

  enter(ctx: ChamberContext): void {
    this.ctx = ctx;
    this.root = new THREE.Group();
    this.lockIndex = 0;
    this.modeValues = [0.18, 0.85, 0.24];
    this.selectedMode = 0;
    this.selectedPortal = 0;
    this.collapseProgress = 0;
    this.breakoutTimer = 0;
    this.hintIntensity = 0;

    ctx.camera.position.set(0, 3.6, 13.5);
    ctx.camera.lookAt(0, 0, 0);

    this.root.add(new THREE.AmbientLight(0xffffff, 0.55));
    const prismLight = new THREE.PointLight(0xffd166, 3.0, 40);
    prismLight.position.set(4, 8, 8);
    this.root.add(prismLight);

    // Build parametric Quintic Calabi-Yau Manifold (10D curled 6-manifold cross-section!)
    this.calabiMat = createCalabiYauMaterial();
    this.calabiGroup = new THREE.Group();
    this.buildCalabiYauMesh();
    this.root.add(this.calabiGroup);

    // 3 Paired Compactified Harmonic String Rings orbiting the Calabi-Yau manifold
    this.modeRings = [];
    const ringColors = [0x00f0ff, 0xf5c451, 0xff00aa];
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(
        new THREE.TorusGeometry(3.4 + i * 0.72, 0.055, 12, 80),
        new THREE.MeshBasicMaterial({ color: ringColors[i], transparent: true, opacity: 0.85 })
      );
      r.rotation.set(i * 0.65, i * 0.45, 0);
      this.modeRings.push(r);
      this.root.add(r);
    }

    // Build the 4 Nested Lower-Dimensional Diorama Portals (0D, 1D, 2D, 3D) for Lock 2!
    this.buildNestedPortals();

    // Iridescent M-Theory Bulk dust halo
    const pts: number[] = [];
    const cols: number[] = [];
    for (let i = 0; i < 520; i++) {
      const rad = 5.5 + Math.random() * 9.5;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      pts.push(
        rad * Math.sin(ph) * Math.cos(th),
        rad * Math.cos(ph),
        rad * Math.sin(ph) * Math.sin(th)
      );
      const c = new THREE.Color().setHSL(Math.random(), 0.85, 0.72);
      cols.push(c.r, c.g, c.b);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    pGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    this.root.add(
      new THREE.Points(
        pGeo,
        new THREE.PointsMaterial({
          size: 0.085,
          vertexColors: true,
          transparent: true,
          opacity: 0.75,
          blending: THREE.AdditiveBlending,
        })
      )
    );

    ctx.scene.add(this.root);
    ctx.audio.setDimensionAmbience(7);
  }

  private buildCalabiYauMesh(): void {
    const n = 5;
    const uSteps = 9;
    const vSteps = 7;

    // Render all 25 symmetric sheets (5 x 5) of the quintic Calabi-Yau projection for full 5-fold lotus symmetry!
    for (let k1 = 0; k1 < n; k1++) {
      for (let k2 = 0; k2 < n; k2++) {
        const positions: number[] = [];
        const indices: number[] = [];

        for (let iu = 0; iu <= uSteps; iu++) {
          const u = (iu / uSteps) * (Math.PI * 0.5);
          for (let iv = 0; iv <= vSteps; iv++) {
            const v = -0.72 + (iv / vSteps) * 1.44;
            const p = calabiYauPoint(u, v, n, k1, k2, 0.65);
            positions.push(p.x * 2.15, p.y * 2.15, p.z * 2.15);
          }
        }

        const stride = vSteps + 1;
        for (let iu = 0; iu < uSteps; iu++) {
          for (let iv = 0; iv < vSteps; iv++) {
            const a = iu * stride + iv;
            const b = (iu + 1) * stride + iv;
            const c = (iu + 1) * stride + (iv + 1);
            const d = iu * stride + (iv + 1);
            indices.push(a, b, d, b, c, d);
          }
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        this.calabiGroup.add(new THREE.Mesh(geo, this.calabiMat));
      }
    }
  }

  private buildNestedPortals(): void {
    this.portals = [];
    const specs: {
      label: string;
      visitorName: string;
      color: number;
      pos: [number, number, number];
      geo: THREE.BufferGeometry;
    }[] = [
      {
        label: '0D SINGULARITY',
        visitorName: 'NĀRADA’S STRING',
        color: 0xffffff,
        pos: [-5.6, 1.4, 2.2],
        geo: new THREE.TorusGeometry(0.45, 0.08, 10, 24),
      },
      {
        label: '1D THREAD',
        visitorName: 'ANANTA’S COIL',
        color: 0xe8f0ff,
        pos: [-2.0, -2.2, 3.2],
        geo: new THREE.TorusGeometry(0.55, 0.14, 12, 28),
      },
      {
        label: '2D FLATLAND',
        visitorName: 'TRIVIKRAMA’S FOOT',
        color: 0xf5c451,
        pos: [2.0, -2.2, 3.2],
        geo: new THREE.SphereGeometry(0.52, 20, 16),
      },
      {
        label: '3D MONOLITH',
        visitorName: 'HANUMĀN’S LEAP',
        color: 0x10b981,
        pos: [5.6, 1.4, 2.2],
        geo: new THREE.OctahedronGeometry(0.55, 0),
      },
    ];

    for (let idx = 0; idx < specs.length; idx++) {
      const s = specs[idx];
      const g = new THREE.Group();
      g.position.set(s.pos[0], s.pos[1], s.pos[2]);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.18, 0.07, 12, 48),
        new THREE.MeshBasicMaterial({ color: s.color })
      );
      g.add(ring);

      // Inside each lower-dimensional portal lives your past evolutionary form!
      if (idx === 0) {
        const coreSpark = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 16, 16),
          new THREE.MeshBasicMaterial({ color: 0xffffff })
        );
        g.add(coreSpark);
      } else if (idx === 1) {
        const miniLine = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-0.95, 0, 0),
            new THREE.Vector3(0.95, 0, 0),
          ]),
          new THREE.LineBasicMaterial({ color: 0xe8f9ff, transparent: true, opacity: 0.75 })
        );
        this.portalBacterium = new Bacterium1D(0.52);
        g.add(miniLine, this.portalBacterium.group);
      } else if (idx === 2) {
        const miniDisk = new THREE.Mesh(
          new THREE.CircleGeometry(0.92, 32),
          new THREE.MeshBasicMaterial({
            color: 0x0b1224,
            transparent: true,
            opacity: 0.65,
            side: THREE.DoubleSide,
          })
        );
        const wormTilt = new THREE.Group();
        wormTilt.rotation.x = Math.PI * 0.5;
        this.portalFlatworm = new Flatworm2D(0.42, 0, 0);
        wormTilt.add(this.portalFlatworm.group);
        g.add(miniDisk, wormTilt);
      } else {
        this.portalHuman = new Human3DAvatar(0.54, 0x6ee7b7);
        this.portalHuman.group.position.set(0, -0.58, 0);
        g.add(this.portalHuman.group);
      }

      // The Higher-Dimensional Visitor hovering above the portal, ready to be dispatched by YOU!
      const visitorMesh = new THREE.Mesh(
        s.geo,
        new THREE.MeshBasicMaterial({ color: s.color, wireframe: true })
      );
      visitorMesh.position.set(0, 1.65, 0.35);
      g.add(visitorMesh);

      g.visible = false;
      this.root.add(g);
      this.portals.push({
        label: s.label,
        visitorName: s.visitorName,
        color: s.color,
        group: g,
        ring,
        visitorMesh,
        dispatched: false,
        dispatchAnim: 0,
      });
    }
  }

  resetCurrentLock(): void {
    if (this.lockIndex === 0) {
      this.modeValues = [0.18, 0.85, 0.24];
      this.selectedMode = 0;
    } else if (this.lockIndex === 1) {
      this.portals.forEach((p) => {
        p.dispatched = false;
        p.dispatchAnim = 0;
        p.visitorMesh.position.set(0, 1.65, 0.35);
      });
    } else {
      this.collapseProgress = 0;
    }
    this.ctx.audio.playPulse(280, 0.14);
  }

  triggerGhostHint(): string {
    this.hintIntensity = 1.0;
    if (this.lockIndex === 0) {
      return 'INTUITION: The six curled-up dimensions are the petals of the lotus. Switch between the 3 modes with [A / D] and tune each to 55% with [Q / E] until the lotus opens in golden unison.';
    }
    if (this.lockIndex === 1) {
      return 'INTUITION: Select each lower world (0D, 1D, 2D, 3D) with [A / D] and press [SPACE] to send your light down to the spark still climbing there, as the Watchers once helped you.';
    }
    return 'INTUITION: Every spark below has a light. HOLD [SPACE] to return through all 11 dimensions to the point you began as.';
  }

  update(dt: number, elapsed: number, input: InputState): ChamberUpdateResult {
    this.hintIntensity = Math.max(0, this.hintIntensity - dt * 0.4);

    this.calabiMat.uniforms.uTime.value = elapsed;
    this.calabiGroup.rotation.y = elapsed * 0.32;
    this.calabiGroup.rotation.x = Math.sin(elapsed * 0.25) * 0.35;

    // Animate miniature past incarnations inside the 4 lower-dimensional portals
    if (this.lockIndex >= 1) {
      const bx = Math.sin(elapsed * 1.4) * 0.45;
      this.portalBacterium.group.position.x = bx;
      this.portalBacterium.update(dt, elapsed, Math.cos(elapsed * 1.4) * 1.4, 0);

      this.portalFlatworm.update(
        dt,
        elapsed,
        Math.cos(elapsed * 1.6) * 0.44,
        Math.sin(elapsed * 1.6) * 0.44,
        0.04,
        0
      );

      this.portalHuman.update(dt, elapsed, 0.15, false, 0.45);
      this.portalHuman.group.rotation.y = Math.sin(elapsed * 0.7) * 0.5;
    }

    let metricText = '';
    let centerPrompt = '';
    let strain = 0.18;
    let warp = 0;

    if (this.lockIndex === 0) {
      // Lock 1: Tune the 3 paired Calabi-Yau string modes (6 compact dimensions) into unison!
      if (input.justPressed.has('KeyD') || input.justPressed.has('ArrowRight')) {
        this.selectedMode = (this.selectedMode + 1) % 3;
        this.ctx.audio.playPulse(330 + this.selectedMode * 90, 0.16);
      }
      if (input.justPressed.has('KeyA') || input.justPressed.has('ArrowLeft')) {
        this.selectedMode = (this.selectedMode + 2) % 3;
        this.ctx.audio.playPulse(330 + this.selectedMode * 90, 0.16);
      }

      const tune =
        (input.keys.has('KeyE') ? 1 : 0) -
        (input.keys.has('KeyQ') ? 1 : 0) +
        input.wheelDelta * 0.25;
      this.modeValues[this.selectedMode] = Math.max(
        0,
        Math.min(1, this.modeValues[this.selectedMode] + tune * 0.55 * dt)
      );

      let totalHarmony = 0;
      let lockedModes = 0;
      for (let i = 0; i < 3; i++) {
        const err = Math.abs(this.modeValues[i] - this.modeTargets[i]);
        const modeH = Math.max(0, 1 - err * 3.2);
        totalHarmony += modeH / 3;
        const aligned = err < 0.065;
        if (aligned) lockedModes += 1;

        const ring = this.modeRings[i];
        ring.rotation.z += dt * (0.4 + (1 - modeH) * 2.5);
        ring.scale.setScalar(i === this.selectedMode ? 1.07 : 0.96);
        (ring.material as THREE.MeshBasicMaterial).color.setHex(
          aligned ? 0xffe082 : i === this.selectedMode ? 0x00f0ff : 0x64748b
        );
      }

      this.calabiMat.uniforms.uHarmony.value = totalHarmony;
      strain = 0.15 + totalHarmony * 0.35;

      const labels = ['MODE I (d5–d6)', 'MODE II (d7–d8)', 'MODE III (d9–d10)'];
      const pctStr = this.modeValues
        .map((v, i) => `${i === this.selectedMode ? '▶' : ' '}M${i + 1}: ${Math.round(v * 100)}%`)
        .join('  ');

      metricText = `CALABI-YAU RESONANCE: ${Math.round(totalHarmony * 100)}% (${lockedModes}/3 LOCKED)\n${pctStr}  (TARGET ~55%)`;
      centerPrompt = `TUNING ${labels[this.selectedMode]} · [A/D] SWITCH · [Q/E] HARMONIZE TO GOLD`;

      if (lockedModes === 3) {
        this.lockIndex = 1;
        this.calabiMat.uniforms.uHarmony.value = 1.0;
        this.portals.forEach((p) => (p.group.visible = true));
        this.ctx.audio.playLockChime(1);
        this.ctx.notifyLockSolved(0);
        this.ctx.notifyCenterToast(
          'THE LOTUS OPENS · LOOK DOWN: SPARKS ARE STILL CLIMBING',
          3.0
        );
      }
    } else if (this.lockIndex === 1) {
      // Lock 2: THE OUROBOROS REVEAL — YOU dispatch all 4 Higher-Dimensional Visitors into 0D, 1D, 2D, 3D!
      this.calabiMat.uniforms.uHarmony.value = 1.0;
      this.modeRings.forEach((r, i) => {
        r.rotation.z += dt * 0.35;
        (r.material as THREE.MeshBasicMaterial).opacity = 0.28 + i * 0.05;
      });

      if (input.justPressed.has('KeyD') || input.justPressed.has('ArrowRight')) {
        this.selectedPortal = (this.selectedPortal + 1) % this.portals.length;
        this.ctx.audio.playPulse(380 + this.selectedPortal * 70, 0.16);
      }
      if (input.justPressed.has('KeyA') || input.justPressed.has('ArrowLeft')) {
        this.selectedPortal = (this.selectedPortal + this.portals.length - 1) % this.portals.length;
        this.ctx.audio.playPulse(380 + this.selectedPortal * 70, 0.16);
      }

      const active = this.portals[this.selectedPortal];
      if (!active.dispatched && input.justPressed.has('Space')) {
        active.dispatched = true;
        this.ctx.audio.playLockChime(this.selectedPortal);
        this.ctx.notifyCenterToast(
          `YOUR LIGHT REACHES THE SPARK IN ${active.label}`,
          2.0
        );
      }

      let dispatchedCount = 0;
      this.portals.forEach((p, idx) => {
        const selected = idx === this.selectedPortal;
        p.ring.scale.setScalar(selected ? 1.18 + Math.sin(elapsed * 4) * 0.04 : 0.92);
        (p.ring.material as THREE.MeshBasicMaterial).color.setHex(
          p.dispatched ? 0x10b981 : selected ? 0xffe082 : p.color
        );
        p.visitorMesh.rotation.y = elapsed * 2.0;
        p.visitorMesh.rotation.x = elapsed * 1.2;

        if (p.dispatched) {
          dispatchedCount += 1;
          p.dispatchAnim = Math.min(1, p.dispatchAnim + dt * 1.5);
          // Visitor visibly plunges into the miniature lower-dimensional portal below!
          p.visitorMesh.position.y = 1.65 * (1 - p.dispatchAnim);
          p.visitorMesh.scale.setScalar(Math.max(0.18, 1 - p.dispatchAnim * 0.72));
        }
      });

      metricText = `11D CAUSAL OCEAN · SPARKS REACHED: ${dispatchedCount} / 4\nSELECTED: ${active.label} · where ${active.visitorName} once passed`;
      centerPrompt = active.dispatched
        ? 'LIGHT SENT · PRESS [A / D] TO CHOOSE THE NEXT LOWER WORLD'
        : `PRESS [SPACE] TO SEND YOUR LIGHT DOWN INTO ${active.label}`;

      if (dispatchedCount === 4) {
        this.lockIndex = 2;
        this.ctx.audio.playLockChime(2);
        this.ctx.notifyLockSolved(1);
        this.ctx.notifyCenterToast(
          'EVERY SPARK HAS A LIGHT · HOLD [SPACE] TO RETURN 11D → 0D',
          3.0
        );
      }
    } else {
      // Lock 3: Total Unification (11D Bulk -> 0D Singularity Implosion!)
      if (this.breakoutTimer > 0) {
        this.breakoutTimer += dt;
        const p = Math.min(1, this.breakoutTimer / 1.8);
        this.collapseProgress = 1;
        this.calabiMat.uniforms.uCollapse.value = 1;
        warp = Math.min(1, p);
        strain = 1.0;
        this.portals.forEach((pt) => pt.group.position.multiplyScalar(Math.max(0.01, 1 - dt * 3.5)));
        if (this.breakoutTimer >= 1.85) {
          return {
            lockIndex: 2,
            completed: true,
            strainLevel: 1,
            warpPulse: 1,
          };
        }
      } else {
        if (input.keys.has('Space')) {
          this.collapseProgress = Math.min(1, this.collapseProgress + dt * 0.48);
          this.ctx.audio.setTensionModulation(0.45 + this.collapseProgress * 0.55);
        } else {
          this.collapseProgress = Math.max(0, this.collapseProgress - dt * 0.18);
        }

        this.calabiMat.uniforms.uCollapse.value = this.collapseProgress;
        const s = 1 - this.collapseProgress * 0.85;
        this.modeRings.forEach((r) => r.scale.setScalar(s));
        this.portals.forEach((pt) => pt.group.scale.setScalar(s));

        strain = 0.25 + this.collapseProgress * 0.75;
        warp = this.collapseProgress * 0.45;

        metricText = `RETURNING TO THE POINT (11D → 0D): ${Math.round(this.collapseProgress * 100)}%\nDIMENSIONS LEFT: ${(11 * (1 - this.collapseProgress)).toFixed(1)}D`;
        centerPrompt = 'HOLD [SPACE] · SMALLER THAN THE SMALLEST, GREATER THAN THE GREATEST';

        if (this.collapseProgress >= 1) {
          this.breakoutTimer = 0.001;
          this.ctx.audio.playBreakoutRiser(7);
          this.ctx.notifyLockSolved(2);
          this.ctx.notifyCenterToast('THE BREATH RETURNS · BACK TO THE SPARK', 2.0);
        }
      }
    }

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
    if (lock === 1) {
      this.calabiMat.uniforms.uHarmony.value = 1.0;
      this.portals.forEach((p) => (p.group.visible = true));
    }
    this.ctx.audio.playLockChime(lock);
  }

  /** Co-op: one lotus to tune together, and one set of lights to send down. */
  sharedFields(): SharedField[] {
    return [
      { key: 'selectedMode', kind: 'any', get: () => this.selectedMode, set: (v) => (this.selectedMode = v as number) },
      { key: 'selectedPortal', kind: 'any', get: () => this.selectedPortal, set: (v) => (this.selectedPortal = v as number) },
      { key: 'lockIndex', kind: 'lock', get: () => this.lockIndex, set: (v) => this.applyTeamLock(v as number) },
      {
        key: 'modeValues',
        kind: 'any',
        get: () => [...this.modeValues],
        set: (v) => (v as number[]).forEach((x, i) => (this.modeValues[i] = x)),
      },
      {
        key: 'dispatched',
        kind: 'max',
        get: () => this.portals.map((p) => p.dispatched),
        set: (v) => (v as boolean[]).forEach((d, i) => this.portals[i] && (this.portals[i].dispatched = d)),
      },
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
