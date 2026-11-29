import * as THREE from 'three';
import {
  ChamberContext,
  ChamberController,
  ChamberUpdateResult,
  InputState,
  STAGE_CATALOG,
  SharedField,
} from '../core/types';
import { HigherDimensionalBeing } from '../entities/DimensionalBeings';

export class Chamber5D6D_WorldlineLoom implements ChamberController {
  readonly meta = STAGE_CATALOG[5];

  private ctx!: ChamberContext;
  private root = new THREE.Group();

  // Three curved 5D worldlines sprouting from Origin Star (t = -7) -> (t = +7)
  // Branch 0 = Upper (+1), Branch 1 = Middle (0), Branch 2 = Lower (-1)
  private branchLines: THREE.Line[] = [];
  private foreignLine!: THREE.Line;
  private playerBeing!: HigherDimensionalBeing;
  private echoMesh!: THREE.Mesh;
  private entropyWall!: THREE.Mesh;
  private switchMesh!: THREE.Mesh;
  private gateMesh!: THREE.Mesh;
  private beaconMesh!: THREE.Mesh;
  private phaseNodeA!: THREE.Mesh;
  private phaseNodeB!: THREE.Mesh;
  private foreignStarMesh!: THREE.Mesh;

  private lockIndex = 0;
  private currentBranch = 0; // -1 (bottom), 0 (mid), +1 (top)
  private timeT = -6.0; // -7 .. +6.5
  private fold6D = 0.0; // 0 = unfolded 5D tree, 1 = 6D phase-folded so branches touch!
  private echoAnchored = false;
  private entropyT = -7.5;
  private onForeignOrigin = false;
  private breakoutTimer = 0;
  private hintIntensity = 0;
  // ---- Co-op: friends riding the same loom ----
  private coopFriends: { x: number; y: number; z: number }[] = [];
  private friendHeldSwitch = false;

  private readonly curveSteps = 60;

  enter(ctx: ChamberContext): void {
    this.ctx = ctx;
    this.root = new THREE.Group();
    this.lockIndex = 0;
    this.currentBranch = -1;
    this.timeT = -6.0;
    this.fold6D = 0.0;
    this.echoAnchored = false;
    this.entropyT = -7.8;
    this.onForeignOrigin = false;
    this.breakoutTimer = 0;
    this.hintIntensity = 0;

    ctx.camera.position.set(0, 4.5, 16.5);
    ctx.camera.lookAt(0, 0.5, 0);

    this.root.add(new THREE.AmbientLight(0xd8b4fe, 0.6));
    const starLight = new THREE.PointLight(0xffb800, 3.0, 35);
    starLight.position.set(-7.2, 0, 2);
    this.root.add(starLight);

    // Home Universe Origin Star (t = -7)
    const originStar = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.62, 1),
      new THREE.MeshBasicMaterial({ color: 0xffd166 })
    );
    originStar.position.set(-7.0, 0, 0);
    this.root.add(originStar);

    // Three 5D Worldline branches
    this.branchLines = [];
    const branchColors = [0x9d4edd, 0xf5c451, 0xff9f1c];
    for (let i = 0; i < 3; i++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array((this.curveSteps + 1) * 3), 3)
      );
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: branchColors[i] }));
      this.branchLines.push(line);
      this.root.add(line);
    }

    // Foreign 7D Origin Star & Ultramarine Worldline (from an alternate Big Bang!)
    this.foreignStarMesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.65, 1),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    this.foreignStarMesh.position.set(-1.5, 6.2, -1.0);
    this.root.add(this.foreignStarMesh);

    const foreignGeo = new THREE.BufferGeometry();
    foreignGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array((this.curveSteps + 1) * 3), 3)
    );
    this.foreignLine = new THREE.Line(
      foreignGeo,
      new THREE.LineBasicMaterial({ color: 0x38bdf8 })
    );
    this.root.add(this.foreignLine);

    // Player Astral Higher-Dimensional Being & 5D Anchored Echo
    this.playerBeing = new HigherDimensionalBeing({
      scale: 0.24,
      withGazeCone: false,
    });
    this.root.add(this.playerBeing.group);

    this.echoMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.46, 0),
      new THREE.MeshBasicMaterial({ color: 0xffd166, wireframe: true })
    );
    this.echoMesh.visible = false;
    this.root.add(this.echoMesh);

    // Lock 1 switch (Branch -1, t = 0.5) & Gate (Branch +1, t = 2.0)
    this.switchMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.1, 10, 24),
      new THREE.MeshBasicMaterial({ color: 0xffb800 })
    );
    this.root.add(this.switchMesh);

    this.gateMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 1.6, 0.5),
      new THREE.MeshBasicMaterial({ color: 0xff2a6d, transparent: true, opacity: 0.85 })
    );
    this.root.add(this.gateMesh);

    // Target Temporal Beacon
    this.beaconMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.52, 0),
      new THREE.MeshBasicMaterial({ color: 0x10b981, wireframe: true })
    );
    this.root.add(this.beaconMesh);

    // Lock 2: Entropy Horizon wall sweeping forward from past + 6D Phase Jump nodes
    this.entropyWall = new THREE.Mesh(
      new THREE.PlaneGeometry(0.35, 11),
      new THREE.MeshBasicMaterial({
        color: 0xff2a6d,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      })
    );
    this.entropyWall.visible = false;
    this.root.add(this.entropyWall);

    const nodeGeo = new THREE.RingGeometry(0.45, 0.68, 24);
    this.phaseNodeA = new THREE.Mesh(
      nodeGeo,
      new THREE.MeshBasicMaterial({ color: 0x00f0ff, side: THREE.DoubleSide })
    );
    this.phaseNodeB = new THREE.Mesh(
      nodeGeo,
      new THREE.MeshBasicMaterial({ color: 0x00f0ff, side: THREE.DoubleSide })
    );
    this.root.add(this.phaseNodeA, this.phaseNodeB);

    // Starfield dust
    const pts: number[] = [];
    for (let i = 0; i < 360; i++) {
      pts.push((Math.random() - 0.5) * 34, (Math.random() - 0.5) * 20, -4 - Math.random() * 14);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    this.root.add(
      new THREE.Points(
        pGeo,
        new THREE.PointsMaterial({ color: 0xc084fc, size: 0.08, transparent: true, opacity: 0.55 })
      )
    );

    ctx.scene.add(this.root);
    ctx.audio.setDimensionAmbience(5);
  }

  /** Computes 3D visual position on a 5D branch (-1, 0, +1) deformed smoothly by 6D Phase Fold! */
  private getBranchPoint(branch: number, t: number): THREE.Vector3 {
    const progress = Math.max(0, Math.min(1, (t + 7.0) / 14.0));
    const spread = Math.sin(progress * Math.PI * 0.72) * 3.35;
    let y = branch * spread;
    let z = 0;

    if (this.lockIndex === 1) {
      // Folding 6D Phase Space curls top (+1) and bottom (-1) branches smoothly into contact at t ~ +1.5!
      const localPinch = Math.exp(-Math.pow((t - 1.5) * 0.55, 2));
      y *= 1.0 - this.fold6D * 0.96 * localPinch;
      z = Math.abs(branch) * this.fold6D * 1.4 * localPinch;
    } else if (this.lockIndex === 2) {
      // Folding toward the 7D Foreign Origin lifts Branch +1 cleanly into direct contact with the ultramarine 7D arc at t ~ +4.2!
      const lift = Math.exp(-Math.pow((t - 4.2) * 0.5, 2));
      if (branch === 1) {
        y += this.fold6D * 1.32 * lift;
        z -= this.fold6D * 0.5 * lift;
      }
    }

    return new THREE.Vector3(t, y, z);
  }

  private getForeignPoint(tNorm: number): THREE.Vector3 {
    // Curves from foreign star (-1.5, 6.2) down toward tangent point (4.2, 4.9) then off into 7D (+9, 6.4)
    const x = -1.5 + tNorm * 11.5;
    const dip = Math.sin(tNorm * Math.PI) * 1.65;
    const y = 6.2 - dip;
    const z = -1.0 * (1 - tNorm);
    return new THREE.Vector3(x, y, z);
  }

  private updateCurves(): void {
    const branches = [-1, 0, 1];
    branches.forEach((b, idx) => {
      const attr = this.branchLines[idx].geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let s = 0; s <= this.curveSteps; s++) {
        const t = -7.0 + (s / this.curveSteps) * 14.0;
        const p = this.getBranchPoint(b, t);
        attr.setXYZ(s, p.x, p.y, p.z);
      }
      attr.needsUpdate = true;
    });

    const fAttr = this.foreignLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let s = 0; s <= this.curveSteps; s++) {
      const p = this.getForeignPoint(s / this.curveSteps);
      fAttr.setXYZ(s, p.x, p.y, p.z);
    }
    fAttr.needsUpdate = true;
  }

  resetCurrentLock(): void {
    this.fold6D = 0;
    if (this.lockIndex === 0) {
      this.currentBranch = -1;
      this.timeT = -6.0;
      this.echoAnchored = false;
      this.echoMesh.visible = false;
    } else if (this.lockIndex === 1) {
      this.currentBranch = 1;
      this.timeT = -1.0;
      this.entropyT = -6.5;
    } else {
      this.currentBranch = 1;
      this.timeT = 0.0;
      this.onForeignOrigin = false;
    }
    this.ctx.audio.playPulse(260, 0.14);
  }

  triggerGhostHint(): string {
    this.hintIntensity = 1.0;
    if (this.lockIndex === 0) {
      return 'INTUITION: Travel to the gold switch on the Lower Branch (t = 0.5), press SPACE to anchor a 5D Echo, rewind to Origin (t < -5.2), press W to take the Upper Branch, and cross the opened gate!';
    }
    if (this.lockIndex === 1) {
      return 'INTUITION: The red Entropy Wave cut off the Origin! Ride to the Cyan Ring (t = 1.5), HOLD [E] to fold 6D Phase Space until both cyan rings touch, press SPACE to jump sideways onto the Lower Branch!';
    }
    return 'INTUITION: Every home branch ends in red collapse! Ride the Upper Branch to t = 4.2, HOLD [E] to fold upward until you graze the blue 7D Foreign Filament, and press SPACE to graft onto a new universe!';
  }

  update(dt: number, elapsed: number, input: InputState): ChamberUpdateResult {
    this.hintIntensity = Math.max(0, this.hintIntensity - dt * 0.4);

    const moveT =
      (input.keys.has('KeyD') || input.keys.has('ArrowRight') ? 1 : 0) -
      (input.keys.has('KeyA') || input.keys.has('ArrowLeft') ? 1 : 0);

    const foldInput =
      (input.keys.has('KeyE') ? 1 : 0) -
      (input.keys.has('KeyQ') ? 1 : 0) +
      input.wheelDelta * 0.28;

    this.fold6D = Math.max(0, Math.min(1, this.fold6D + foldInput * 0.85 * dt));

    this.updateCurves();
    this.beaconMesh.rotation.y = elapsed * 2.2;
    this.foreignStarMesh.rotation.y = elapsed * 0.9;

    let metricText = '';
    let centerPrompt = '';
    let strain = 0.15 + this.fold6D * 0.35;
    let warp = 0;

    if (this.lockIndex === 0) {
      // Lock 1: 5D Timeline Braiding
      this.entropyWall.visible = false;
      this.phaseNodeA.visible = false;
      this.phaseNodeB.visible = false;
      this.switchMesh.visible = true;
      this.gateMesh.visible = true;
      this.beaconMesh.visible = true;

      let nextT = Math.max(-6.8, Math.min(6.2, this.timeT + moveT * 5.6 * dt));

      // Can switch branches ONLY when near the Origin Fork (t < -5.1)!
      if (this.timeT < -5.1) {
        if (input.justPressed.has('KeyW') || input.justPressed.has('ArrowUp')) {
          this.currentBranch = Math.min(1, this.currentBranch + 1);
          this.ctx.audio.playPulse(340 + this.currentBranch * 60, 0.14);
        }
        if (input.justPressed.has('KeyS') || input.justPressed.has('ArrowDown')) {
          this.currentBranch = Math.max(-1, this.currentBranch - 1);
          this.ctx.audio.playPulse(340 + this.currentBranch * 60, 0.14);
        }
      }

      // The gate on the Upper Branch opens while something holds the switch on the Lower Branch:
      // your own 5D echo, or (playing together) a friend standing on it
      const swPos = this.getBranchPoint(-1, 0.5);
      const friendOnSwitch = this.coopFriends.some((f) => swPos.distanceTo(new THREE.Vector3(f.x, f.y, f.z)) < 0.9);
      if (friendOnSwitch && !this.friendHeldSwitch && !this.echoAnchored) {
        this.ctx.notifyCenterToast('A FRIEND IS STANDING ON THE GOLD SWITCH · THE GATE IS OPEN!', 2.4);
        this.ctx.audio.playPulse(523.25, 0.2, 'triangle');
      }
      this.friendHeldSwitch = friendOnSwitch;
      const gateOpen = this.echoAnchored || friendOnSwitch;
      if (this.currentBranch === 1 && !gateOpen && nextT > 1.55) {
        nextT = 1.55;
      }
      this.timeT = nextT;

      this.switchMesh.position.copy(swPos);
      this.switchMesh.rotation.y = elapsed * 1.8;

      const gatePos = this.getBranchPoint(1, 2.0);
      this.gateMesh.position.copy(gatePos);
      this.gateMesh.visible = !gateOpen;

      const goalPos = this.getBranchPoint(1, 5.4);
      this.beaconMesh.position.copy(goalPos);

      if (this.echoAnchored) {
        this.echoMesh.visible = true;
        this.echoMesh.position.copy(swPos);
        this.echoMesh.rotation.y = elapsed * 3.0;
      }

      const onSwitch = this.currentBranch === -1 && Math.abs(this.timeT - 0.5) < 0.75;
      if (onSwitch && !this.echoAnchored && input.justPressed.has('Space')) {
        this.echoAnchored = true;
        this.ctx.audio.playPulse(523.25, 0.25, 'triangle');
        this.ctx.notifyCenterToast('5D ECHO ANCHORED · REWIND TO ORIGIN & TAKE UPPER BRANCH (+1)', 2.4);
      }

      metricText = `BRANCH: ${this.currentBranch > 0 ? '+1 (UPPER)' : this.currentBranch < 0 ? '-1 (LOWER)' : '0 (CENTER)'}  |  TIME t = ${this.timeT.toFixed(1)}\nGOLD SWITCH: ${
        this.echoAnchored ? 'HELD BY YOUR 5D ECHO (GATE OPEN!)' : friendOnSwitch ? 'HELD BY A FRIEND (GATE OPEN!)' : 'NOBODY ON IT (GATE SHUT)'
      }`;
      centerPrompt = onSwitch && !this.echoAnchored
        ? this.coopFriends.length > 0
          ? 'YOU ARE HOLDING THE GATE OPEN FOR YOUR FRIENDS · OR PRESS [SPACE] TO LEAVE AN ECHO HERE'
          : 'PRESS [SPACE] TO ANCHOR 5D ECHO ON THIS WORLDLINE'
        : this.timeT < -5.1
          ? 'AT ORIGIN FORK · PRESS [W / S] TO CHOOSE BRANCH'
          : this.echoAnchored && this.currentBranch !== 1
            ? 'HOLD [A] TO REWIND TO ORIGIN FORK, THEN SWITCH UP [W]'
            : '';

      if (this.currentBranch === 1 && this.timeT > 4.95) {
        this.lockIndex = 1;
        this.currentBranch = 1;
        this.timeT = -0.8;
        this.entropyT = -6.8;
        this.fold6D = 0;
        this.echoMesh.visible = false;
        this.ctx.audio.playLockChime(1);
        this.ctx.notifyLockSolved(0);
        this.ctx.notifyCenterToast('LOCK I SOLVED · ENTROPY SEVERS THE PAST — FOLD 6D PHASE SPACE!', 2.6);
      }
    } else if (this.lockIndex === 1) {
      // Lock 2: 6D Phase-Space Shortcut! Entropy severs origin -> must fold branches together at t = 1.5!
      this.switchMesh.visible = false;
      this.gateMesh.visible = false;
      this.entropyWall.visible = true;
      this.phaseNodeA.visible = true;
      this.phaseNodeB.visible = true;
      this.beaconMesh.visible = true;

      // Entropy advances up to t = -2.2, permanently sealing the Origin Fork!
      this.entropyT = Math.min(-2.2, this.entropyT + dt * 1.15);
      this.entropyWall.position.set(this.entropyT, 0, 0);

      const minAllowedT = this.entropyT + 0.65;
      this.timeT = Math.max(minAllowedT, Math.min(6.0, this.timeT + moveT * 5.6 * dt));

      const pA = this.getBranchPoint(1, 1.5);
      const pB = this.getBranchPoint(-1, 1.5);
      this.phaseNodeA.position.copy(pA);
      this.phaseNodeB.position.copy(pB);
      this.beaconMesh.position.copy(this.getBranchPoint(-1, 5.2));

      const gap = pA.distanceTo(pB);
      const canJump = this.currentBranch === 1 && Math.abs(this.timeT - 1.5) < 0.85 && gap < 0.75;

      if (canJump && input.justPressed.has('Space')) {
        this.currentBranch = -1;
        this.ctx.audio.playPulse(659.25, 0.28, 'triangle');
        this.ctx.notifyCenterToast('6D PHASE TUNNEL COMPLETE · RIDE LOWER BRANCH TO BEACON!', 2.0);
      }

      metricText = `ORIGIN FORK: SEVERED BY ENTROPY (t ≤ ${this.entropyT.toFixed(1)})\n6D PHASE FOLD: ${Math.round(this.fold6D * 100)}%   |   INTER-BRANCH GAP: ${gap.toFixed(2)}`;
      centerPrompt =
        this.currentBranch === 1
          ? canJump
            ? 'BRANCHES TOUCHING IN 6D · PRESS [SPACE] TO JUMP SIDEWAYS!'
            : 'MOVE TO CYAN RING (t = 1.5) & HOLD [E] TO FOLD 6D PHASE SPACE'
          : 'ON LOWER BRANCH · ADVANCE RIGHT [D] TO BEACON';

      if (this.currentBranch === -1 && this.timeT > 4.7) {
        this.lockIndex = 2;
        this.currentBranch = 1;
        this.timeT = 0.2;
        this.fold6D = 0;
        this.entropyWall.visible = false;
        this.phaseNodeA.visible = false;
        this.phaseNodeB.visible = false;
        this.ctx.audio.playLockChime(2);
        this.ctx.notifyLockSolved(1);
        this.ctx.notifyCenterToast('LOCK II SOLVED · LEAP ONTO A 7D FOREIGN-ORIGIN UNIVERSE!', 2.6);
      }
    } else {
      // Lock 3: Breakout (6D -> 7D Foreign-Origin Graft!)
      this.beaconMesh.visible = true;
      this.beaconMesh.position.copy(this.getForeignPoint(0.86));

      if (this.breakoutTimer > 0) {
        this.breakoutTimer += dt;
        const p = Math.min(1, this.breakoutTimer / 1.55);
        warp = Math.min(1, p);
        strain = 0.95;
        this.playerBeing.group.position.copy(this.getForeignPoint(0.5 + p * 0.5));
        this.playerBeing.update(elapsed, undefined, 0.9);
        if (this.breakoutTimer >= 1.6) {
          return {
            lockIndex: 2,
            completed: true,
            strainLevel: 1,
            warpPulse: 1,
          };
        }
      } else {
        this.timeT = Math.max(-2.0, Math.min(5.5, this.timeT + moveT * 5.2 * dt));
        const tipHome = this.getBranchPoint(1, 4.2);
        const tangentForeign = this.getForeignPoint(0.5);
        const foreignGap = tipHome.distanceTo(tangentForeign);

        const canGraft = Math.abs(this.timeT - 4.2) < 0.9 && foreignGap < 0.95;

        if (canGraft && input.justPressed.has('Space')) {
          this.onForeignOrigin = true;
          this.breakoutTimer = 0.001;
          this.ctx.audio.playBreakoutRiser(5);
          this.ctx.notifyLockSolved(2);
          this.ctx.notifyCenterToast('GRAFTED TO FOREIGN BIG BANG · ENTERING 7D–9D LAW-SPACE!', 1.8);
        }

        metricText = `HOME UNIVERSE BRANCHES: ALL TERMINATE IN COLLAPSE\n7D FOREIGN FILAMENT GAP: ${foreignGap.toFixed(2)}  |  6D LIFT FOLD: ${Math.round(this.fold6D * 100)}%`;
        centerPrompt = canGraft
          ? 'FOREIGN UNIVERSE TANGENT REACHED · PRESS [SPACE] TO GRAFT INTO 7D!'
          : 'RIDE UPPER BRANCH TO t = 4.2 & HOLD [E] TO FOLD UP TOWARD THE BLUE 7D ARC';
      }
    }

    if (this.breakoutTimer <= 0) {
      this.playerBeing.group.position.copy(this.getBranchPoint(this.currentBranch, this.timeT));
      this.playerBeing.update(elapsed, undefined, 0.5 + this.fold6D * 0.4);
    }

    return {
      lockIndex: this.lockIndex,
      metricText,
      centerPrompt,
      strainLevel: strain,
      warpPulse: warp,
    };
  }

  /** Where you are on the loom (friends see a glowing orb here). */
  getFocusPoint(): THREE.Vector3 {
    return this.playerBeing.group.position.clone();
  }

  setCoopFriends(friends: { x: number; y: number; z: number; w: number }[]): void {
    this.coopFriends = friends;
  }

  /** Co-op: a teammate solved a lock: catch up through each lock transition in order. */
  private applyTeamLock(target: number): void {
    while (this.lockIndex < Math.min(2, target)) {
      this.lockIndex += 1;
      this.onTeamLock(this.lockIndex);
    }
  }

  private onTeamLock(lock: number): void {
    this.currentBranch = 1;
    this.fold6D = 0;
    if (lock === 1) {
      this.timeT = -0.8;
      this.echoMesh.visible = false;
    } else if (lock === 2) {
      this.timeT = 0.2;
      this.entropyWall.visible = false;
      this.phaseNodeA.visible = false;
      this.phaseNodeB.visible = false;
    }
    this.ctx.audio.playLockChime(lock);
  }

  /** Co-op: one loom: the same anchored echo, the same rising entropy, the same 6D fold. */
  sharedFields(): SharedField[] {
    return [
      { key: 'lockIndex', kind: 'lock', get: () => this.lockIndex, set: (v) => this.applyTeamLock(v as number) },
      { key: 'echoAnchored', kind: 'max', get: () => this.echoAnchored, set: (v) => (this.echoAnchored = v as boolean) },
      { key: 'entropyT', kind: 'host', get: () => this.entropyT, set: (v) => (this.entropyT = v as number) },
      { key: 'fold6D', kind: 'any', get: () => this.fold6D, set: (v) => (this.fold6D = v as number) },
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
