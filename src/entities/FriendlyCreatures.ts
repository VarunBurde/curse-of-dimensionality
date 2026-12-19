import * as THREE from 'three';

/**
 * Friendly, toy-like creatures for the lower worlds (made to read well for young children).
 * Their senses match their dimension:
 *  - BeadBug (1D) lives on a wire. It has no use for eyes, so it keeps them happily closed
 *    and listens with its antennae (sonar).
 *  - PaperPal (2D) is a paper cut-out living on a sheet. It has ONE big eye.
 */

const glossy = (color: number, clearcoat = 1) =>
  new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, metalness: 0, clearcoat, clearcoatRoughness: 0.12 });

/** A closed, happy eye ("^"), a smile, or any small arc, as a thin dark tube. */
function arc(radius: number, start: number, length: number, thickness: number, color = 0x1f1a24): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.TorusGeometry(radius, thickness, 8, 24, length),
    new THREE.MeshStandardMaterial({ color, roughness: 0.5 })
  ).rotateZ(start);
}

// ───────────────────────────── 1D: BeadBug ─────────────────────────────
export class BeadBug {
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  private beads: THREE.Mesh[] = [];
  private head = new THREE.Group();
  private antennae: THREE.Group[] = [];
  private facing = 1;

  constructor(scale = 1) {
    this.group.scale.setScalar(scale);
    this.group.add(this.body);

    // Body: a row of glossy beads threaded on the wire (the wire runs along x through their centres)
    const colors = [0x34d399, 0x5eead4, 0x34d399, 0x5eead4];
    const sizes = [0.32, 0.29, 0.25, 0.2];
    let x = -0.42;
    colors.forEach((c, i) => {
      const bead = new THREE.Mesh(new THREE.SphereGeometry(sizes[i], 32, 20), glossy(c));
      bead.castShadow = true;
      bead.position.x = x;
      x -= sizes[i] + (sizes[i + 1] ?? 0.18) - 0.06;
      this.beads.push(bead);
      this.body.add(bead);
    });

    // Head: a bigger bead with a happy face turned toward you
    const headBead = new THREE.Mesh(new THREE.SphereGeometry(0.42, 40, 28), glossy(0x10b981));
    headBead.castShadow = true;
    this.head.add(headBead);
    const face = new THREE.Group();
    // Happy closed eyes: it doesn't need to see, it listens
    const eyeL = arc(0.075, 0.25, Math.PI - 0.5, 0.018);
    eyeL.position.set(-0.13, 0.1, 0.4);
    const eyeR = arc(0.075, 0.25, Math.PI - 0.5, 0.018);
    eyeR.position.set(0.13, 0.1, 0.4);
    const smile = arc(0.11, Math.PI + 0.35, Math.PI - 0.7, 0.02);
    smile.position.set(0, -0.05, 0.4);
    const cheekMat = new THREE.MeshStandardMaterial({ color: 0xff8fab, roughness: 0.6 });
    const cheekL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 10), cheekMat);
    cheekL.scale.set(1, 0.6, 0.4);
    cheekL.position.set(-0.24, -0.04, 0.33);
    const cheekR = cheekL.clone();
    cheekR.position.x = 0.24;
    face.add(eyeL, eyeR, smile, cheekL, cheekR);
    this.head.add(face);

    // Antennae: its sonar "ears"
    for (const side of [-1, 1]) {
      const stalk = new THREE.Group();
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(side * 0.1, 0.32, 0.05),
        new THREE.Vector3(side * 0.24, 0.5, 0.1)
      );
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 16, 0.022, 8, false),
        new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.4 })
      );
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 12), glossy(0xfde047));
      tip.position.copy(curve.getPoint(1));
      stalk.add(tube, tip);
      stalk.position.set(side * 0.1, 0.33, 0.05);
      this.antennae.push(stalk);
      this.head.add(stalk);
    }
    this.body.add(this.head);
  }

  update(dt: number, elapsed: number, velocityX: number, stress = 0): void {
    if (Math.abs(velocityX) > 0.2) this.facing = Math.sign(velocityX);
    // The body can only point along its wire (+x or −x); the head turns its face toward you
    const bodyYaw = this.facing > 0 ? 0 : Math.PI;
    this.body.rotation.y += (bodyYaw - this.body.rotation.y) * Math.min(1, dt * 12);
    const headYaw = this.facing > 0 ? 0.5 : Math.PI - 0.5;
    this.head.rotation.y += (headYaw - this.head.rotation.y) * Math.min(1, dt * 10);

    const moving = Math.min(1, Math.abs(velocityX) / 5);
    this.beads.forEach((b, i) => {
      // A caterpillar ripple when it moves
      b.position.y = Math.sin(elapsed * 14 - i * 1.1) * 0.05 * moving;
      b.scale.setScalar(1 + Math.sin(elapsed * 14 - i * 1.1) * 0.04 * moving);
    });
    this.head.position.set(0, Math.sin(elapsed * 2.4) * 0.03 + stress * 0.08, 0);
    this.antennae.forEach((a, i) => {
      a.rotation.z = Math.sin(elapsed * 6 + i * 1.7) * 0.15 + (i === 0 ? 0.1 : -0.1);
    });
  }
}

// ───────────────────────────── 2D: PaperPal ─────────────────────────────
function paperPalTexture(): { texture: THREE.CanvasTexture; bounds: THREE.Box2 } {
  const W = 512;
  const H = 384;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  // Printed folds and gold leaf echo Ajita's sash, right down to the little clasp.
  const fill = c.createLinearGradient(0, 0, 0, H);
  fill.addColorStop(0, '#be342e');
  fill.addColorStop(0.5, '#ff9860');
  fill.addColorStop(1, '#db4130');
  c.fillStyle = fill;
  c.fillRect(0, 0, W, H);
  const fold = (x: number, y: number, tip: number, colour: string) => {
    c.fillStyle = colour;
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(tip, H / 2);
    c.lineTo(x, H);
    c.lineTo(y, H);
    c.lineTo(y, 0);
    c.closePath();
    c.fill();
  };
  fold(220, 0, 284, '#ffcd78');
  fold(211, 0, 267, '#186170');
  fold(159, 0, 219, '#209297');
  fold(69, 0, 181, '#20415b');
  for (const [radius, colour] of [
    [65, '#ffbf66'],
    [54, '#71372c'],
    [39, '#fbd88d'],
    [26, '#32e8d1'],
  ] as const) {
    c.fillStyle = colour;
    c.beginPath();
    c.arc(148, H / 2, radius, 0, Math.PI * 2);
    c.fill();
  }
  for (let i = 0; i < 2000; i++) {
    c.fillStyle = 'rgba(255,255,240,.09)';
    c.fillRect((i * 139) % W, (i * i * 13) % H, 1 + (i % 5), 1);
  }
  for (const sy of [1, -1]) {
    c.save();
    c.translate(0, H / 2);
    c.scale(1, sy);
    c.fillStyle = '#ffe8ac';
    c.beginPath();
    c.moveTo(289, 96);
    c.lineTo(240, 165);
    c.lineTo(414, 135);
    c.closePath();
    c.fill();
    c.fillStyle = '#b22b2d';
    c.beginPath();
    c.ellipse(425, 73, 21, 10, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  c.strokeStyle = '#642532';
  c.lineWidth = 8;
  c.lineCap = 'round';
  c.beginPath();
  c.arc(W * 0.853, H * 0.5, 34, -0.92, 0.92);
  c.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return { texture, bounds: new THREE.Box2(new THREE.Vector2(-0.95, -0.62), new THREE.Vector2(0.95, 0.62)) };
}

export class PaperPal {
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  private heading = 0;
  private texture: THREE.CanvasTexture;
  private prev = new THREE.Vector2();
  private wobble = 0;
  private iris = new THREE.Group();
  private pupil = new THREE.Group();
  private folds: THREE.Mesh[] = [];

  constructor(scale = 1, x = 0, z = 0) {
    this.group.add(this.body);
    this.body.scale.setScalar(scale);

    // A rounded cut-out silhouette: a plump body with two little feet, front at +x
    const s = new THREE.Shape();
    s.moveTo(0.95, 0);
    s.bezierCurveTo(0.95, 0.42, 0.55, 0.62, 0.05, 0.6);
    s.bezierCurveTo(-0.35, 0.6, -0.55, 0.62, -0.72, 0.5); // back hump
    s.bezierCurveTo(-0.98, 0.32, -0.98, -0.32, -0.72, -0.5);
    s.bezierCurveTo(-0.55, -0.62, -0.35, -0.6, 0.05, -0.6);
    s.bezierCurveTo(0.55, -0.62, 0.95, -0.42, 0.95, 0);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    geo.rotateX(-Math.PI / 2);

    const { texture, bounds } = paperPalTexture();
    this.texture = texture;
    const size = bounds.getSize(new THREE.Vector2());
    texture.repeat.set(1 / size.x, 1 / size.y);
    texture.offset.set(-bounds.min.x / size.x, -bounds.min.y / size.y);
    const top = new THREE.MeshStandardMaterial({
      map: texture,
      roughness: 0.85,
      emissive: 0xffffff,
      emissiveMap: texture,
      emissiveIntensity: 0.42,
    });
    const edge = new THREE.MeshStandardMaterial({ color: 0xe8603f, roughness: 0.9 });
    const mesh = new THREE.Mesh(geo, [top, edge]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.body.add(mesh);
    // Separate paper layers keep the blink and gaze independent of the printed texture.
    const disc = (parent: THREE.Group, radius: number, x: number, y: number, depth: number, colour: number) => {
      const cut = new THREE.Mesh(new THREE.CircleGeometry(radius, 32), new THREE.MeshBasicMaterial({ color: colour }));
      cut.position.set(x, y, depth);
      parent.add(cut);
    };
    this.iris.position.set(0.37, 0.068, 0);
    this.iris.rotation.x = -Math.PI / 2;
    disc(this.iris, 0.283, 0, 0, 0, 0x462330);
    disc(this.iris, 0.25, 0, 0, 0.003, 0xfff6d5);
    disc(this.pupil, 0.166, 0, 0, 0.006, 0x137f90);
    disc(this.pupil, 0.116, 0.008, 0, 0.009, 0x0c1e33);
    disc(this.pupil, 0.046, 0.052, 0.053, 0.012, 0xffffff);
    this.iris.add(this.pupil);
    this.body.add(this.iris);
    for (const side of [-1, 1]) {
      const paper = new THREE.Shape();
      paper.moveTo(0.04, 0);
      paper.lineTo(-0.51, side * 0.26);
      paper.lineTo(-0.31, 0);
      paper.lineTo(-0.51, -side * 0.04);
      paper.closePath();
      const fin = new THREE.Mesh(
        new THREE.ShapeGeometry(paper),
        new THREE.MeshBasicMaterial({
          color: side > 0 ? 0xf1b554 : 0xf46646,
          side: THREE.DoubleSide,
        })
      );
      fin.geometry.rotateX(-Math.PI / 2);
      fin.position.set(-0.71, 0.025, side * 0.12);
      this.folds.push(fin);
      this.body.add(fin);
    }

    this.resetPosition(x, z, 0);
  }

  resetPosition(x: number, z: number, heading = 0): void {
    this.heading = heading;
    this.prev.set(x, z);
    this.group.position.set(x, 0, z);
  }

  /** Same signature as the old Flatworm2D, so the chamber logic is untouched. */
  update(dt: number, elapsed: number, headX: number, headZ: number, baseY = 0.03, lift = 0): void {
    const dx = headX - this.prev.x;
    const dz = headZ - this.prev.y;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.002) {
      let diff = Math.atan2(dz, dx) - this.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.heading += diff * Math.min(1, dt * 14);
    }
    this.prev.set(headX, headZ);
    const speed = dist / Math.max(0.001, dt);
    this.wobble += dt * (speed > 0.3 ? 16 : 2);

    // Lies flat on its paper; waddles side to side when it walks; lifts and tilts in the breakout
    this.group.position.set(headX, baseY + lift * 2.4, headZ);
    this.group.rotation.set(
      lift * 0.9,
      -this.heading + Math.sin(this.wobble) * 0.12 * Math.min(1, speed / 3),
      0,
      'YXZ'
    );
    const squash = 1 + Math.sin(this.wobble * 2) * 0.04 * Math.min(1, speed / 3);
    this.body.children[0].scale.set(squash, 1, 2 - squash);
    const blink = Math.abs((elapsed % 3.85) - 2.61);
    this.iris.scale.x = 0.07 + 0.93 * THREE.MathUtils.smoothstep(blink, 0.014, 0.109);
    this.pupil.position.set(0.043 + 0.025 * Math.min(1, speed / 3), 0.023 * Math.sin(elapsed * 2.1), 0);
    this.folds[0].rotation.y = 0.24 * Math.sin(this.wobble);
    this.folds[1].rotation.y = 0.24 * Math.sin(this.wobble - 0.72);
  }

  /** Geometry and materials are disposed by the enclosing scene. */
  dispose(): void {
    this.texture.dispose();
  }

  getHeading(): number {
    return this.heading;
  }
}
