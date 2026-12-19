import * as THREE from 'three';
import {
  createBioluminescentMembraneMaterial,
  createHumanAuraMaterial,
  createSeraphicEyeMaterial,
} from '../shaders/organismShaders';
import { colorForW } from '../shaders/hyperSliceShaders';

/**
 * 1D Bioluminescent Bacterium-Worm (Flagellate Bacillus).
 * Elongated glowing translucent cell capsule with internal pulsing organelles,
 * sensory eyespots, rhythmically beating cilia, and a dynamic sinusoidal flagellum tail.
 */
export class Bacterium1D {
  readonly group = new THREE.Group();
  private bodyGroup = new THREE.Group();
  private membraneMat: THREE.ShaderMaterial;
  private organelles: THREE.Mesh[] = [];
  private ciliaPairs: { top: THREE.Mesh; bot: THREE.Mesh; phase: number }[] = [];
  private flagellumLine: THREE.Line;
  private flagellumNodes: THREE.Mesh[] = [];
  private flagellumPositions: Float32Array;
  private haloMesh: THREE.Mesh;

  private facing = 1; // +1 right, -1 left
  private smoothFacing = 1;
  private readonly flagellumSteps = 14;

  constructor(scale = 1.0) {
    this.group.scale.setScalar(scale);

    // Translucent bioluminescent bacillus membrane oriented along X
    this.membraneMat = createBioluminescentMembraneMaterial(0x0ea5e9, 0x67f5d8, 0.88);
    const capsuleGeo = new THREE.CapsuleGeometry(0.19, 0.52, 12, 20);
    capsuleGeo.rotateZ(Math.PI / 2);
    const capsuleMesh = new THREE.Mesh(capsuleGeo, this.membraneMat);
    this.bodyGroup.add(capsuleMesh);

    // Soft additive bioluminescent outer glow aura
    const haloGeo = new THREE.CapsuleGeometry(0.27, 0.56, 8, 16);
    haloGeo.rotateZ(Math.PI / 2);
    this.haloMesh = new THREE.Mesh(
      haloGeo,
      new THREE.MeshBasicMaterial({
        color: 0x38f9d7,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.bodyGroup.add(this.haloMesh);

    // Internal glowing nucleoid / organelle beads floating inside the translucent cell
    const orgColors = [0xffffff, 0xffe082, 0x67e8f9, 0x34d399, 0xa5f3fc];
    const orgSizes = [0.062, 0.075, 0.082, 0.068, 0.055];
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(orgSizes[i], 10, 10),
        new THREE.MeshBasicMaterial({ color: orgColors[i] })
      );
      const xOff = -0.22 + i * 0.11;
      m.position.set(xOff, (i % 2 === 0 ? 1 : -1) * 0.025, 0.02);
      m.userData = { baseX: xOff, phase: i * 1.15 };
      this.organelles.push(m);
      this.bodyGroup.add(m);
    }

    // Leading sensory chemoreceptor cap & cute glowing eyespots at +X front pole
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x04111d });
    for (const ey of [-0.065, 0.065]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), eyeMat);
      eye.position.set(0.32, ey, 0.11);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), pupilMat);
      pupil.position.set(0.35, ey, 0.135);
      this.bodyGroup.add(eye, pupil);
    }

    // Delicate shimmering cilia bristles along top & bottom edges of capsule
    const ciliumGeo = new THREE.CylinderGeometry(0.006, 0.011, 0.14, 5);
    const ciliumMat = new THREE.MeshBasicMaterial({
      color: 0x99f6e4,
      transparent: true,
      opacity: 0.72,
    });
    for (let i = 0; i < 6; i++) {
      const x = -0.24 + i * 0.095;
      const top = new THREE.Mesh(ciliumGeo, ciliumMat);
      top.position.set(x, 0.22, 0);
      const bot = new THREE.Mesh(ciliumGeo, ciliumMat);
      bot.position.set(x, -0.22, 0);
      this.bodyGroup.add(top, bot);
      this.ciliaPairs.push({ top, bot, phase: i * 0.75 });
    }

    this.group.add(this.bodyGroup);

    // Dynamic whip-like Flagellum tail (trailing behind the bacterium!)
    this.flagellumPositions = new Float32Array((this.flagellumSteps + 1) * 3);
    const fGeo = new THREE.BufferGeometry();
    fGeo.setAttribute('position', new THREE.BufferAttribute(this.flagellumPositions, 3));
    this.flagellumLine = new THREE.Line(
      fGeo,
      new THREE.LineBasicMaterial({
        color: 0x67f5d8,
        transparent: true,
        opacity: 0.92,
      })
    );
    this.group.add(this.flagellumLine);

    // Glowing micro-beads along the flagellum so it reads clearly even at thick bloom
    const fBeadGeo = new THREE.SphereGeometry(0.032, 6, 6);
    for (let i = 1; i <= 7; i++) {
      const t = i / 7;
      const bead = new THREE.Mesh(
        fBeadGeo,
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0x67e8f9 : 0x34d399,
          transparent: true,
          opacity: 0.85 * (1 - t * 0.55),
        })
      );
      bead.scale.setScalar(1.0 - t * 0.58);
      this.flagellumNodes.push(bead);
      this.group.add(bead);
    }
  }

  update(dt: number, elapsed: number, velocityX: number, stress = 0): void {
    this.membraneMat.uniforms.uTime.value = elapsed;
    const speed = Math.abs(velocityX);
    this.membraneMat.uniforms.uPulseSpeed.value = 2.6 + speed * 1.4 + stress * 4.0;

    if (velocityX > 0.15) this.facing = 1;
    else if (velocityX < -0.15) this.facing = -1;

    this.smoothFacing += (this.facing - this.smoothFacing) * Math.min(1, dt * 12);

    // Peristaltic worm-like stretch & contract when crawling along the 1D thread!
    const crawlWave = Math.sin(elapsed * (5.2 + speed * 2.2));
    const stretchX = 1.0 + crawlWave * (0.045 + Math.min(0.12, speed * 0.018)) - stress * 0.12;
    const squishY = 1.0 / Math.sqrt(Math.max(0.65, stretchX));
    this.bodyGroup.scale.set(
      (this.smoothFacing >= 0 ? 1 : -1) * Math.max(0.35, Math.abs(this.smoothFacing)) * stretchX,
      squishY,
      squishY
    );

    // Subtle organic wriggle tilt
    this.bodyGroup.rotation.z = Math.sin(elapsed * (4.0 + speed * 1.8)) * (0.04 + Math.min(0.08, speed * 0.012));

    // Pulse internal organelles in a traveling cytoplasmic wave
    for (const org of this.organelles) {
      const { baseX, phase } = org.userData as { baseX: number; phase: number };
      org.position.x = baseX + Math.sin(elapsed * 4.5 + phase) * 0.032;
      org.position.y = Math.cos(elapsed * 3.8 + phase) * 0.042;
      const pulse = 0.88 + 0.22 * Math.sin(elapsed * 6.0 - phase);
      org.scale.setScalar(pulse);
    }

    // Metachronal cilia wave
    for (const pair of this.ciliaPairs) {
      const beat = Math.sin(elapsed * (9.5 + speed * 3.0) - pair.phase);
      pair.top.rotation.z = -0.35 + beat * 0.45;
      pair.bot.rotation.z = 0.35 - beat * 0.45;
    }

    // Sinusoidal whip flagellum trailing behind the posterior pole (-facing)
    const dir = this.smoothFacing >= 0 ? 1 : -1;
    const tailLen = 0.72 + Math.min(0.28, speed * 0.045);
    const freq = 9.0 + speed * 3.8 + stress * 8.0;
    const posAttr = this.flagellumLine.geometry.getAttribute('position') as THREE.BufferAttribute;

    for (let i = 0; i <= this.flagellumSteps; i++) {
      const t = i / this.flagellumSteps;
      const x = -dir * (0.42 + t * tailLen);
      const amp = (0.04 + t * 0.22) * (0.65 + Math.min(0.85, speed * 0.14));
      const y = Math.sin(t * 6.8 - elapsed * freq) * amp;
      const z = Math.cos(t * 5.2 - elapsed * freq * 0.85) * amp * 0.45;
      posAttr.setXYZ(i, x, y, z);

      if (i > 0 && i % 2 === 0) {
        const nodeIdx = i / 2 - 1;
        if (this.flagellumNodes[nodeIdx]) {
          this.flagellumNodes[nodeIdx].position.set(x, y, z);
        }
      }
    }
    posAttr.needsUpdate = true;

    (this.haloMesh.material as THREE.MeshBasicMaterial).opacity =
      0.14 + 0.07 * Math.sin(elapsed * 4.0) + stress * 0.14;
  }
}

/**
 * 2D Articulated Planarian / Bioluminescent Ribbon Worm.
 * True follow-the-leader kinematic spine so the worm gracefully bends, curls, and slithers
 * across the 2D blueprint plane with expressive eyespots and undulating lateral membrane fins.
 */
export class Flatworm2D {
  readonly group = new THREE.Group();
  private readonly segmentCount = 13;
  private readonly baseSpacing: number;
  private readonly wormScale: number;

  private spine: THREE.Vector2[] = [];
  private segmentGroups: THREE.Group[] = [];
  private leftFins: THREE.Mesh[] = [];
  private rightFins: THREE.Mesh[] = [];
  private dorsalNodes: THREE.Mesh[] = [];
  private membraneMat: THREE.ShaderMaterial;
  private headGroup = new THREE.Group();
  private trailLine: THREE.Line;
  private trailHistory: THREE.Vector3[] = [];
  private readonly maxTrail = 28;
  private heading = 0;

  constructor(scale = 1.0, initialX = 0, initialZ = 0) {
    this.wormScale = scale;
    this.baseSpacing = 0.21 * scale;

    this.membraneMat = createBioluminescentMembraneMaterial(0xd97706, 0xfff3b0, 0.92);

    // Initialize spine extending behind initial position (-X)
    for (let i = 0; i < this.segmentCount; i++) {
      this.spine.push(new THREE.Vector2(initialX - i * this.baseSpacing, initialZ));
    }
    for (let i = 0; i < this.maxTrail; i++) {
      this.trailHistory.push(new THREE.Vector3(initialX, 0.04 * scale, initialZ));
    }

    // ---- Expressive Planarian Spade Head (Segment 0) ----
    const headShape = new THREE.Shape();
    headShape.moveTo(0.36 * scale, 0);
    headShape.quadraticCurveTo(0.18 * scale, 0.26 * scale, -0.14 * scale, 0.30 * scale); // Left auricle
    headShape.quadraticCurveTo(-0.26 * scale, 0.18 * scale, -0.22 * scale, 0);
    headShape.quadraticCurveTo(-0.26 * scale, -0.18 * scale, -0.14 * scale, -0.30 * scale); // Right auricle
    headShape.quadraticCurveTo(0.18 * scale, -0.26 * scale, 0.36 * scale, 0);

    const headGeo = new THREE.ExtrudeGeometry(headShape, {
      depth: 0.07 * scale,
      bevelEnabled: true,
      bevelThickness: 0.03 * scale,
      bevelSize: 0.03 * scale,
      bevelSegments: 2,
    });
    headGeo.rotateX(Math.PI / 2);
    headGeo.translate(0, 0.07 * scale, 0);

    const headMesh = new THREE.Mesh(headGeo, this.membraneMat);
    this.headGroup.add(headMesh);

    // Subtle crown crest on head (balanced brightness so dark eyespots stay razor sharp!)
    const crownMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.12 * scale, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xf5c451, transparent: true, opacity: 0.58 })
    );
    crownMesh.scale.set(1.1, 0.4, 0.9);
    crownMesh.position.set(0.02 * scale, 0.07 * scale, 0);
    this.headGroup.add(crownMesh);

    // Classic cute Planarian paired eyespots!
    const scleraMat = new THREE.MeshBasicMaterial({ color: 0xffe8a3 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x02040a });
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.068 * scale, 10, 8), scleraMat);
      eye.scale.set(1.0, 0.55, 1.0);
      eye.position.set(0.08 * scale, 0.12 * scale, side * 0.115 * scale);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.042 * scale, 8, 8), pupilMat);
      pupil.position.set(0.112 * scale, 0.14 * scale, side * 0.11 * scale);
      this.headGroup.add(eye, pupil);
    }

    this.group.add(this.headGroup);

    // ---- Tapered Articulated Body Segments (1 .. N-1) with Lateral Frills ----
    const finMat = new THREE.MeshBasicMaterial({
      color: 0x38f9d7,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    for (let i = 1; i < this.segmentCount; i++) {
      const t = i / (this.segmentCount - 1);
      // Graceful flatworm profile: widest around segment 2-4, smoothly tapering to pointed tail
      const width = (0.24 * Math.sin(Math.pow(1 - t, 0.72) * Math.PI * 0.85) + 0.055 * (1 - t)) * scale;
      const height = (0.095 * (1 - t * 0.65) + 0.025) * scale;
      const length = this.baseSpacing * 1.38;

      const segGroup = new THREE.Group();

      const bodyGeo = new THREE.SphereGeometry(1, 12, 8);
      bodyGeo.scale(length * 0.65, height, width);
      const segMesh = new THREE.Mesh(bodyGeo, this.membraneMat);
      segGroup.add(segMesh);

      // Luminous dorsal spine jewel
      const node = new THREE.Mesh(
        new THREE.SphereGeometry(Math.max(0.02, width * 0.36), 8, 6),
        new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0x67f5d8 : 0xffe082,
          transparent: true,
          opacity: 0.92,
        })
      );
      node.scale.set(1.15, 0.45, 0.85);
      node.position.y = height * 0.85;
      segGroup.add(node);
      this.dorsalNodes.push(node);

      // Undulating translucent side membrane frills (classic aquatic flatworm ribbon!)
      const finW = width * 1.15;
      const finGeo = new THREE.PlaneGeometry(length * 1.1, finW);
      finGeo.rotateX(-Math.PI / 2);

      const leftFin = new THREE.Mesh(finGeo, finMat);
      leftFin.position.set(0, 0.01 * scale, width * 0.92);
      const rightFin = new THREE.Mesh(finGeo, finMat);
      rightFin.position.set(0, 0.01 * scale, -width * 0.92);
      segGroup.add(leftFin, rightFin);

      this.leftFins.push(leftFin);
      this.rightFins.push(rightFin);
      this.segmentGroups.push(segGroup);
      this.group.add(segGroup);
    }

    // Phosphorescent ribbon wake left briefly on the 2D blueprint plane
    const trailPos = new Float32Array(this.maxTrail * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
    this.trailLine = new THREE.Line(
      trailGeo,
      new THREE.LineBasicMaterial({
        color: 0x38f9d7,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
      })
    );
    this.group.add(this.trailLine);
  }

  /** Teleport/reset entire worm spine cleanly without stretching across the map */
  resetPosition(x: number, z: number, heading = 0): void {
    this.heading = heading;
    const dx = Math.cos(heading);
    const dz = Math.sin(heading);
    for (let i = 0; i < this.segmentCount; i++) {
      this.spine[i].set(x - dx * i * this.baseSpacing, z - dz * i * this.baseSpacing);
    }
    for (let i = 0; i < this.maxTrail; i++) {
      this.trailHistory[i].set(x, 0.04 * this.wormScale, z);
    }
  }

  /**
   * Update articulated 2D worm spine from head world (x, z), optional floor height baseY,
   * and optional breakoutLift (0..1) that coils the flatworm up into 3D space!
   */
  update(
    dt: number,
    elapsed: number,
    headX: number,
    headZ: number,
    baseY = 0.09,
    breakoutLift = 0
  ): void {
    this.membraneMat.uniforms.uTime.value = elapsed;

    const prevHead = this.spine[0];
    const moveX = headX - prevHead.x;
    const moveZ = headZ - prevHead.y;
    const moveDist = Math.hypot(moveX, moveZ);
    const speed = moveDist / Math.max(0.001, dt);

    // Smoothly turn heading toward actual velocity
    if (moveDist > 0.002) {
      const targetHeading = Math.atan2(moveZ, moveX);
      let diff = targetHeading - this.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.heading += diff * Math.min(1, dt * 16);
    }

    this.spine[0].set(headX, headZ);

    // Follow-the-leader kinematic chain with natural sinusoidal lateral slither
    const swimFreq = 5.5 + Math.min(6.0, speed * 1.15);
    for (let i = 1; i < this.segmentCount; i++) {
      const prev = this.spine[i - 1];
      const curr = this.spine[i];
      let vx = curr.x - prev.x;
      let vz = curr.y - prev.y;
      let d = Math.hypot(vx, vz);
      if (d < 0.0001) {
        vx = -Math.cos(this.heading);
        vz = -Math.sin(this.heading);
        d = 1;
      }
      curr.x = prev.x + (vx / d) * this.baseSpacing;
      curr.y = prev.y + (vz / d) * this.baseSpacing;
    }

    // Position head
    const headY = baseY + breakoutLift * 2.2;
    this.headGroup.position.set(this.spine[0].x, headY, this.spine[0].y);
    this.headGroup.rotation.set(0, -this.heading, breakoutLift * 0.45);

    // Position articulated segments + lateral slither + undulating ribbon fins
    for (let i = 1; i < this.segmentCount; i++) {
      const prev = this.spine[i - 1];
      const curr = this.spine[i];
      const segAng = Math.atan2(prev.y - curr.y, prev.x - curr.x);
      const t = i / (this.segmentCount - 1);

      // Perpendicular slither wave (stronger toward the tail!)
      const perpX = -Math.sin(segAng);
      const perpZ = Math.cos(segAng);
      const slitherAmp = (0.045 + 0.09 * Math.min(1, speed / 4.0)) * t * this.wormScale;
      const slither = Math.sin(elapsed * swimFreq - i * 0.65) * slitherAmp;

      // During 2D->3D breakout, tail coils gracefully beneath the rising head!
      const coilY = baseY + breakoutLift * Math.max(0, 2.2 - t * 2.15 + Math.sin(elapsed * 4 - i * 0.6) * 0.25);

      const segGroup = this.segmentGroups[i - 1];
      segGroup.position.set(curr.x + perpX * slither, coilY, curr.y + perpZ * slither);
      segGroup.rotation.set(0, -segAng, breakoutLift * 0.3);

      // Undulating lateral ribbon frills
      const finWave = Math.sin(elapsed * (swimFreq * 1.35) - i * 0.8);
      this.leftFins[i - 1].rotation.x = finWave * 0.42;
      this.rightFins[i - 1].rotation.x = -finWave * 0.42;

      // Traveling bioluminescent pulse along dorsal spine
      const glowPulse = 0.72 + 0.42 * Math.sin(elapsed * 5.0 - i * 0.55);
      this.dorsalNodes[i - 1].scale.setScalar(glowPulse);
    }

    // Update trailing phosphorescent ribbon wake
    const tail = this.spine[this.segmentCount - 1];
    if (this.trailHistory[0].distanceToSquared(new THREE.Vector3(tail.x, baseY, tail.y)) > 0.015 * this.wormScale) {
      this.trailHistory.pop();
      this.trailHistory.unshift(new THREE.Vector3(tail.x, baseY * 0.6, tail.y));
    }
    const tAttr = this.trailLine.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < this.maxTrail; i++) {
      const p = this.trailHistory[i];
      tAttr.setXYZ(i, p.x, p.y, p.z);
    }
    tAttr.needsUpdate = true;
    this.trailLine.visible = breakoutLift < 0.05;
  }

  getHeading(): number {
    return this.heading;
  }
}

/**
 * Sculpted luminous stylized 3D Human Avatar (for 3rd-person view, Higher-Being view,
 * and miniature 3D cameos inside 4D & 11D chambers).
 */
export class Human3DAvatar {
  readonly group = new THREE.Group();
  private bodyRoot = new THREE.Group();
  private auraMat: THREE.ShaderMaterial;
  private headGroup = new THREE.Group();
  private leftArmPivot = new THREE.Group();
  private rightArmPivot = new THREE.Group();
  private leftLegPivot = new THREE.Group();
  private rightLegPivot = new THREE.Group();
  private heartCore: THREE.Mesh;

  private walkPhase = 0;

  constructor(scale = 1.0, rimHex = 0x6ee7b7, baseHex = 0x13222b) {
    this.group.scale.setScalar(scale);
    this.auraMat = createHumanAuraMaterial(baseHex, rimHex, 0.92);

    // ---- Head & Luminous Visor Eyes ----
    this.headGroup.position.set(0, 1.72, 0);
    const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.165, 16, 14), this.auraMat);
    cranium.scale.set(0.92, 1.12, 0.98);
    this.headGroup.add(cranium);

    // Subtle luminous human eyes facing -Z (forward)
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xe6fff8 });
    for (const sx of [-0.052, 0.052]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), eyeMat);
      eye.position.set(sx, 0.015, -0.145);
      this.headGroup.add(eye);
    }

    // Neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.072, 0.14, 10), this.auraMat);
    neck.position.set(0, 1.54, 0);
    this.bodyRoot.add(this.headGroup, neck);

    // ---- Sculpted Torso & Glowing Sternum Core ----
    const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.30, 8, 14), this.auraMat);
    chest.scale.set(1.18, 1.0, 0.72);
    chest.position.set(0, 1.24, 0);

    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.22, 12), this.auraMat);
    waist.scale.set(1.05, 1.0, 0.74);
    waist.position.set(0, 0.96, 0);

    this.heartCore = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.055, 0),
      new THREE.MeshBasicMaterial({ color: 0xf5c451 })
    );
    this.heartCore.position.set(0, 1.30, -0.135);
    this.bodyRoot.add(chest, waist, this.heartCore);

    // ---- Articulated Arms ----
    const buildArm = (pivot: THREE.Group, xPos: number) => {
      pivot.position.set(xPos, 1.44, 0);
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), this.auraMat);
      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.24, 6, 10), this.auraMat);
      upper.position.set(0, -0.18, 0);
      const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.24, 6, 10), this.auraMat);
      lower.position.set(0, -0.44, -0.04);
      lower.rotation.x = 0.18;
      const hand = new THREE.Mesh(
        new THREE.SphereGeometry(0.05, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x6ee7b7, transparent: true, opacity: 0.9 })
      );
      hand.scale.set(0.85, 1.2, 0.65);
      hand.position.set(0, -0.60, -0.08);
      pivot.add(shoulder, upper, lower, hand);
      this.bodyRoot.add(pivot);
    };
    buildArm(this.leftArmPivot, -0.27);
    buildArm(this.rightArmPivot, 0.27);

    // ---- Articulated Legs ----
    const buildLeg = (pivot: THREE.Group, xPos: number) => {
      pivot.position.set(xPos, 0.86, 0);
      const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.32, 6, 10), this.auraMat);
      thigh.position.set(0, -0.22, 0);
      const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.34, 6, 10), this.auraMat);
      calf.position.set(0, -0.60, 0.02);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.20), this.auraMat);
      foot.position.set(0, -0.82, -0.04);
      pivot.add(thigh, calf, foot);
      this.bodyRoot.add(pivot);
    };
    buildLeg(this.leftLegPivot, -0.11);
    buildLeg(this.rightLegPivot, 0.11);

    this.group.add(this.bodyRoot);
  }

  update(
    dt: number,
    elapsed: number,
    moveSpeed: number,
    holdingObject = false,
    lookUpAngle = 0
  ): void {
    this.auraMat.uniforms.uTime.value = elapsed;
    this.auraMat.uniforms.uEnergy.value = holdingObject ? 0.85 : 0.25;

    const moving = Math.min(1, moveSpeed / 4.5);
    this.walkPhase += dt * (2.5 + moving * 6.5);

    const stride = Math.sin(this.walkPhase) * 0.55 * moving;
    this.leftLegPivot.rotation.x = stride;
    this.rightLegPivot.rotation.x = -stride;

    if (holdingObject) {
      // Arms reach forward gracefully cradling the relic!
      this.leftArmPivot.rotation.x = 1.05 + Math.sin(elapsed * 3) * 0.05;
      this.rightArmPivot.rotation.x = 1.05 - Math.sin(elapsed * 3) * 0.05;
      this.leftArmPivot.rotation.z = -0.22;
      this.rightArmPivot.rotation.z = 0.22;
    } else {
      this.leftArmPivot.rotation.x = -stride * 0.72;
      this.rightArmPivot.rotation.x = stride * 0.72;
      this.leftArmPivot.rotation.z = 0.08;
      this.rightArmPivot.rotation.z = -0.08;
    }

    // Subtle breathing + walking bounce
    this.bodyRoot.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.055 * moving + Math.sin(elapsed * 2.2) * 0.015;
    this.headGroup.rotation.x = lookUpAngle + Math.sin(elapsed * 1.4) * 0.04;
    this.heartCore.rotation.y = elapsed * 2.0;
  }
}

export type HumanHandPose = 'idle' | 'reach_down' | 'hold_ring' | 'hold_crystal' | 'tesseract_awe';

/**
 * Immersive First-Person Human POV Hands Rig.
 * Renders stylized luminous human forearms, palms, and articulated fingers in the lower
 * foreground of the camera so the 3D chamber genuinely feels like a Human Point of View.
 */
export class HumanFirstPersonRig {
  readonly group = new THREE.Group();
  private leftHandGroup = new THREE.Group();
  private rightHandGroup = new THREE.Group();
  private auraMat: THREE.ShaderMaterial;
  private energyArc: THREE.Mesh;

  private smoothEnergy = 0.2;

  constructor() {
    this.auraMat = createHumanAuraMaterial(0x112028, 0x6ee7b7, 0.86);

    this.leftHandGroup = this.buildStylizedHand(-1);
    this.rightHandGroup = this.buildStylizedHand(1);

    // Subtle emerald-gold energy mote shimmering between hands when interacting / holding
    this.energyArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.008, 8, 28),
      new THREE.MeshBasicMaterial({
        color: 0x00f0ff,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.energyArc.position.set(0, -0.24, -0.82);

    this.group.add(this.leftHandGroup, this.rightHandGroup, this.energyArc);
  }

  private buildStylizedHand(side: -1 | 1): THREE.Group {
    const hand = new THREE.Group();

    // Slender luminous forearm entering from lower corner
    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.36, 8, 12), this.auraMat);
    forearm.rotation.x = Math.PI * 0.44;
    forearm.position.set(side * 0.05, -0.12, 0.22);
    hand.add(forearm);

    // Glowing wrist cuff ring
    const cuff = new THREE.Mesh(
      new THREE.TorusGeometry(0.054, 0.007, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xf5c451, transparent: true, opacity: 0.72 })
    );
    cuff.position.set(side * 0.015, -0.025, 0.04);
    cuff.rotation.x = Math.PI * 0.08;
    hand.add(cuff);

    // Palm
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.036, 0.115), this.auraMat);
    palm.position.set(0, 0, -0.035);
    hand.add(palm);

    // 4 articulated fingers (index -> pinky)
    const fingerOffsets = [-0.038, -0.013, 0.013, 0.037];
    const fingerLengths = [0.095, 0.108, 0.098, 0.078];
    for (let i = 0; i < 4; i++) {
      const fx = fingerOffsets[i] * side;
      const len = fingerLengths[i];
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, len * 0.65, 5, 8), this.auraMat);
      f.rotation.x = Math.PI * 0.45;
      f.position.set(fx, 0.006, -0.11 - len * 0.32);
      hand.add(f);
    }

    // Opposable thumb on inner side!
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.068, 5, 8), this.auraMat);
    thumb.rotation.set(Math.PI * 0.38, side * 0.45, -side * 0.32);
    thumb.position.set(-side * 0.068, 0.012, -0.055);
    hand.add(thumb);

    return hand;
  }

  /**
   * Aligns first-person hands directly to the active camera transform with walking bob
   * and expressive contextual hand poses.
   */
  syncToCamera(
    camera: THREE.Camera,
    dt: number,
    elapsed: number,
    moveSpeed: number,
    pose: HumanHandPose
  ): void {
    this.group.position.copy(camera.position);
    this.group.quaternion.copy(camera.quaternion);

    const moving = Math.min(1, moveSpeed / 5.0);
    const bobX = Math.sin(elapsed * 7.2) * 0.018 * moving;
    const bobY = Math.abs(Math.cos(elapsed * 7.2)) * 0.022 * moving;
    const breathe = Math.sin(elapsed * 2.1) * 0.008;

    // Target left & right hand transforms in camera local space (framed cleanly ABOVE bottom HUD!)
    let lx = -0.32;
    let ly = -0.17;
    let lz = -0.58;
    let lrx = 0.28;
    let lry = 0.32;
    let lrz = -0.22;

    let rx = 0.32;
    let ry = -0.17;
    let rz = -0.58;
    let rrx = 0.28;
    let rry = -0.32;
    let rrz = 0.22;

    let targetEnergy = 0.32;

    if (pose === 'reach_down') {
      rx = 0.21;
      ry = -0.14;
      rz = -0.74;
      rrx = -0.16;
      rry = -0.18;
      rrz = 0.38;
      targetEnergy = 0.72;
    } else if (pose === 'hold_ring') {
      lx = -0.21;
      ly = -0.14;
      lz = -0.70;
      lrx = 0.12;
      lry = 0.42;
      lrz = -0.55;
      rx = 0.21;
      ry = -0.14;
      rz = -0.70;
      rrx = 0.12;
      rry = -0.42;
      rrz = 0.55;
      targetEnergy = 0.82;
    } else if (pose === 'hold_crystal') {
      lx = -0.18;
      ly = -0.12;
      lz = -0.72;
      lrx = 0.16;
      lry = 0.52;
      lrz = -0.75;
      rx = 0.18;
      ry = -0.12;
      rz = -0.72;
      rrx = 0.16;
      rry = -0.52;
      rrz = 0.75;
      targetEnergy = 0.92;
    } else if (pose === 'tesseract_awe') {
      lx = -0.27;
      ly = -0.10;
      lz = -0.66;
      lrx = 0.45;
      lry = 0.35;
      lrz = -0.42;
      rx = 0.27;
      ry = -0.10;
      rz = -0.66;
      rrx = 0.45;
      rry = -0.35;
      rrz = 0.42;
      targetEnergy = 1.0;
    }

    const lerpAmt = Math.min(1, dt * 8.5);
    this.smoothEnergy += (targetEnergy - this.smoothEnergy) * lerpAmt;
    this.auraMat.uniforms.uTime.value = elapsed;
    this.auraMat.uniforms.uEnergy.value = this.smoothEnergy;

    this.leftHandGroup.position.lerp(new THREE.Vector3(lx + bobX, ly - bobY + breathe, lz), lerpAmt);
    this.rightHandGroup.position.lerp(new THREE.Vector3(rx - bobX, ry - bobY - breathe, rz), lerpAmt);

    this.leftHandGroup.rotation.x += (lrx - this.leftHandGroup.rotation.x) * lerpAmt;
    this.leftHandGroup.rotation.y += (lry - this.leftHandGroup.rotation.y) * lerpAmt;
    this.leftHandGroup.rotation.z += (lrz - this.leftHandGroup.rotation.z) * lerpAmt;

    this.rightHandGroup.rotation.x += (rrx - this.rightHandGroup.rotation.x) * lerpAmt;
    this.rightHandGroup.rotation.y += (rry - this.rightHandGroup.rotation.y) * lerpAmt;
    this.rightHandGroup.rotation.z += (rrz - this.rightHandGroup.rotation.z) * lerpAmt;

    const arcOpacity = pose === 'tesseract_awe' || pose === 'hold_crystal' ? 0.55 : pose === 'hold_ring' ? 0.35 : 0.0;
    const arcMat = this.energyArc.material as THREE.MeshBasicMaterial;
    arcMat.opacity += (arcOpacity - arcMat.opacity) * lerpAmt;
    arcMat.color.setHex(pose === 'tesseract_awe' ? 0xff00aa : pose === 'hold_ring' ? 0xf5c451 : 0x00f0ff);
    this.energyArc.rotation.z = elapsed * 2.4;
    this.energyArc.rotation.x = Math.sin(elapsed * 1.7) * 0.4;
  }
}

/**
 * Seraphic 4D+ Higher-Dimensional Observer Being.
 * An awe-inspiring celestial entity with a tracking multidimensional Hyper-Eye,
 * nested counter-rotating ophanim gimbal rings dotted with sentinel eye-beads,
 * floating spectral crystal wings, and optional volumetric gaze beams peering into 3D space.
 */
export class HigherDimensionalBeing {
  readonly group = new THREE.Group();
  private eyeGroup = new THREE.Group();
  private eyeMat: THREE.ShaderMaterial;
  private rings: THREE.Group[] = [];
  private ringMats: THREE.MeshBasicMaterial[] = [];
  private wingsGroup = new THREE.Group();
  private wingMeshes: THREE.Mesh[] = [];
  private wingMat: THREE.MeshBasicMaterial;
  private gazeCone: THREE.Mesh | null = null;
  private gazeRings: THREE.Mesh[] = [];

  constructor(options?: { scale?: number; withGazeCone?: boolean; coneLength?: number }) {
    const scale = options?.scale ?? 1.0;
    const withGazeCone = options?.withGazeCone ?? true;
    const coneLength = options?.coneLength ?? 10.5;
    this.group.scale.setScalar(scale);

    // ---- Central Tracking Hyper-Eye ----
    this.eyeMat = createSeraphicEyeMaterial();
    const eyeSphere = new THREE.Mesh(new THREE.SphereGeometry(0.88, 32, 24), this.eyeMat);
    this.eyeGroup.add(eyeSphere);

    // Faceted diamond sclera crown / orbital brow arcs around the eye
    const crownMat = new THREE.MeshBasicMaterial({
      color: 0xf5c451,
      transparent: true,
      opacity: 0.85,
    });
    const eyeCollar = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.032, 10, 48), crownMat);
    this.eyeGroup.add(eyeCollar);

    // 4 sculpted celestial crest points around the eye
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), crownMat);
      shard.scale.set(0.55, 2.2, 0.55);
      shard.position.set(Math.cos(ang) * 1.24, Math.sin(ang) * 1.24, 0.08);
      shard.rotation.z = ang - Math.PI / 2;
      this.eyeGroup.add(shard);
    }

    // Optional volumetric gaze cone projecting straight along +Z (where the eye looks!)
    if (withGazeCone) {
      const coneGeo = new THREE.ConeGeometry(coneLength * 0.34, coneLength, 32, 1, true);
      // Orient apex at eye (0,0,0) and open base projecting outward along +Z
      coneGeo.rotateX(-Math.PI / 2);
      coneGeo.translate(0, 0, coneLength * 0.5 + 0.65);

      this.gazeCone = new THREE.Mesh(
        coneGeo,
        new THREE.MeshBasicMaterial({
          color: 0x00f0ff,
          transparent: true,
          opacity: 0.075,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      this.eyeGroup.add(this.gazeCone);

      // Scanning dimensional iris-rings traveling along the gaze beam
      for (let i = 0; i < 3; i++) {
        const gr = new THREE.Mesh(
          new THREE.RingGeometry(0.85, 0.94, 36),
          new THREE.MeshBasicMaterial({
            color: i % 2 === 0 ? 0x00f0ff : 0xff00aa,
            transparent: true,
            opacity: 0.22,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        gr.userData = { offset: i / 3, coneLength };
        this.gazeRings.push(gr);
        this.eyeGroup.add(gr);
      }
    }

    this.group.add(this.eyeGroup);

    // ---- 3 Nested Counter-Rotating Ophanim Gimbal Rings with Sentinel Eye-Beads ----
    const ringSpecs = [
      { radius: 1.62, tube: 0.036, color: 0x00f0ff, beads: 8 },
      { radius: 2.15, tube: 0.032, color: 0xf5c451, beads: 12 },
      { radius: 2.72, tube: 0.026, color: 0xff00aa, beads: 16 },
    ];
    const beadGeo = new THREE.OctahedronGeometry(0.085, 0);

    for (const spec of ringSpecs) {
      const rg = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({
        color: spec.color,
        transparent: true,
        opacity: 0.82,
      });
      this.ringMats.push(mat);

      const torus = new THREE.Mesh(new THREE.TorusGeometry(spec.radius, spec.tube, 10, 64), mat);
      rg.add(torus);

      for (let b = 0; b < spec.beads; b++) {
        const theta = (b / spec.beads) * Math.PI * 2;
        const bead = new THREE.Mesh(
          beadGeo,
          new THREE.MeshBasicMaterial({ color: b % 2 === 0 ? 0xffffff : spec.color })
        );
        bead.position.set(Math.cos(theta) * spec.radius, Math.sin(theta) * spec.radius, 0);
        rg.add(bead);
      }

      this.rings.push(rg);
      this.group.add(rg);
    }

    // ---- 6 Translucent Spectral Crystal Wings / 4D Tendrils ----
    this.wingMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.quadraticCurveTo(1.2, 0.72, 2.9, 0.28);
    wingShape.quadraticCurveTo(1.5, -0.15, 0, -0.35);
    wingShape.closePath();
    const wingGeo = new THREE.ShapeGeometry(wingShape, 12);

    const wingAngles = [0.22, 0.75, -0.32, Math.PI - 0.22, Math.PI - 0.75, Math.PI + 0.32];
    for (let i = 0; i < wingAngles.length; i++) {
      const wMesh = new THREE.Mesh(wingGeo, this.wingMat);
      const isLeft = i >= 3;
      const idx = i % 3;
      wMesh.position.set(isLeft ? -1.15 : 1.15, (idx - 1) * 0.45, -0.25);
      wMesh.rotation.y = isLeft ? Math.PI : 0;
      wMesh.rotation.z = (idx - 1) * 0.48;
      wMesh.userData = { isLeft, idx };
      this.wingMeshes.push(wMesh);
      this.wingsGroup.add(wMesh);
    }
    this.group.add(this.wingsGroup);
  }

  /** Shifts rings & wings cleanly along the 4D Cyan (-W) <-> Magenta (+W) spectrum */
  setWColor(wCoord: number): void {
    const col = colorForW(wCoord);
    this.eyeMat.uniforms.uPrimaryColor.value.copy(col);
    this.wingMat.color.copy(col);
    if (this.ringMats[0]) this.ringMats[0].color.copy(col);
  }

  update(
    elapsed: number,
    lookTarget?: THREE.Vector3,
    focusIntensity = 0.45
  ): void {
    this.eyeMat.uniforms.uTime.value = elapsed;
    this.eyeMat.uniforms.uFocus.value = focusIntensity;

    // Orient the Hyper-Eye & its gaze beam smoothly toward the watched target (e.g., 3D Human!)
    if (lookTarget) {
      this.eyeGroup.lookAt(lookTarget);
    } else {
      this.eyeGroup.rotation.set(Math.sin(elapsed * 0.6) * 0.18, Math.cos(elapsed * 0.5) * 0.25, 0);
    }

    // Counter-rotating non-Euclidean ophanim gimbal rings
    this.rings[0].rotation.set(elapsed * 0.75, elapsed * 0.52, elapsed * 0.25);
    this.rings[1].rotation.set(-elapsed * 0.48 + 0.8, elapsed * 0.64, -elapsed * 0.35);
    this.rings[2].rotation.set(elapsed * 0.32 + 1.4, -elapsed * 0.42, elapsed * 0.55);

    // Gentle ethereal wing breathing + flare on high focus/intuition
    const flare = 0.18 + focusIntensity * 0.32;
    this.wingMat.opacity = 0.18 + focusIntensity * 0.24 + Math.sin(elapsed * 2.2) * 0.04;
    for (const w of this.wingMeshes) {
      const { isLeft, idx } = w.userData as { isLeft: boolean; idx: number };
      const flap = Math.sin(elapsed * 1.9 + idx * 0.9) * 0.14;
      w.rotation.z = (idx - 1) * (0.45 + flare * 0.22) + flap;
      w.rotation.y = (isLeft ? Math.PI : 0) + (isLeft ? 1 : -1) * (0.28 + flap * 0.5);
    }

    // Animate volumetric gaze cone & scanning rings
    if (this.gazeCone) {
      (this.gazeCone.material as THREE.MeshBasicMaterial).opacity =
        0.045 + focusIntensity * 0.085 + Math.sin(elapsed * 2.6) * 0.015;
      for (const gr of this.gazeRings) {
        const { offset, coneLength } = gr.userData as { offset: number; coneLength: number };
        const phase = (elapsed * 0.32 + offset) % 1;
        gr.position.z = 1.0 + phase * (coneLength - 1.2);
        gr.scale.setScalar(0.45 + phase * (coneLength * 0.29));
        (gr.material as THREE.MeshBasicMaterial).opacity =
          Math.sin(phase * Math.PI) * (0.16 + focusIntensity * 0.26);
      }
    }
  }
}
