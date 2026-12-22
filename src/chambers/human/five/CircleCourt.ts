import * as THREE from 'three';
import { BELLS, LANTERN_REACH, PILLARS, bellHit, lanternAt } from '../../../core/FiveDirections';
import { partColourHex, type TeamInfo } from '../../../core/TeamParts';
import type { Wall } from '../HumanStage';
import { glowMat, mat, textSprite } from '../WorldKit';

/** Where lanterns set out from; they fly toward −z. */
export const LAUNCH = new THREE.Vector3(-24, 0, -32);
const SPEED = 4.5, HIGH = 1.15, TRAIL = 160;

/**
 * 5D IV · AN IDEA, NOT PROVEN (Kaluza 1921, Klein 1926): if a fifth direction were curled into a small circle,
 * going round it would look to us like electric charge. The court's magnetic field bends a lantern by how many
 * times it goes round, and which way.
 */
export class CircleCourt {
  readonly group = new THREE.Group();
  /** Shared: which bells have rung. */
  rung = [false, false, false];
  turns = 0;
  /** The bell your lantern has just reached (or −1 for none), until someone reads it. */
  landed: number | null = null;
  private flown = -1;
  private target = -1;
  private p = { x: 0, z: 0 };
  private lantern = new THREE.Group();
  private hoop: THREE.Mesh;
  private bead: THREE.Mesh;
  private trail: THREE.Line;
  private bells: { body: THREE.Group; ring: THREE.MeshBasicMaterial; swing: number }[] = [];

  constructor(walls: Wall[]) {
    this.group.position.copy(LAUNCH);
    const stone = mat(0xa8936b);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(1.1, 36), mat(0xd9c79b));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.05;
    this.group.add(floor);
    // The field points straight up out of the ground: physicists draw that as a dot in a circle
    const dots = new THREE.InstancedMesh(new THREE.RingGeometry(0.12, 0.17, 18), glowMat(0x9fd3ff, 0.4), 60);
    const at = new THREE.Matrix4(), flat = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
    let n = 0;
    for (let x = -8; x <= 8 && n < 60; x += 2) for (let z = -10; z <= 0 && n < 60; z += 2) dots.setMatrixAt(n++, at.makeTranslation(x, 0.05, z).multiply(flat));
    dots.count = n;
    this.group.add(dots);
    for (const q of PILLARS) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(q.r, q.r * 1.15, 2.6, 20), stone);
      m.position.set(q.x, 1.3, q.z);
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
      walls.push({ rect: [LAUNCH.x + q.x - q.r, LAUNCH.x + q.x + q.r, LAUNCH.z + q.z - q.r, LAUNCH.z + q.z + q.r] });
    }
    const brass = mat(0xe0ae45, { metalness: 0.7, roughness: 0.3 });
    BELLS.forEach((b) => {
      const g = new THREE.Group();
      g.position.set(b.x, 0, b.z);
      const wood = mat(0x7c5a32);
      for (const x of [-0.6, 0.6]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.1, 0.12), wood);
        post.position.set(x, 1.05, 0);
        g.add(post);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.14), wood);
      beam.position.y = 2.1;
      const body = new THREE.Group();
      body.position.y = 2;
      const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.42, 0.7, 20), brass);
      shell.position.y = -0.55;
      shell.castShadow = true;
      body.add(shell);
      const ring = glowMat(0xffffff, 0.9) as THREE.MeshBasicMaterial;
      const mark = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 36), ring);
      mark.rotation.x = Math.PI / 2;
      mark.position.y = 0.08;
      g.add(beam, body, mark);
      this.group.add(g);
      this.bells.push({ body, ring, swing: 0 });
    });
    this.lantern.add(new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 12), glowMat(0xffd27a)));
    this.hoop = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.025, 8, 40), glowMat(0xc4b5fd, 0.9));
    this.bead = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), glowMat(0xffffff));
    this.lantern.add(this.hoop, this.bead);
    this.lantern.position.set(0, HIGH, 0);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 3), 3));
    geo.setDrawRange(0, 0);
    this.trail = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.8 }));
    this.trail.frustumCulled = false;
    this.group.add(this.lantern, this.trail);
    const sign = textSprite('AN IDEA, NOT PROVEN', '#c4b5fd', 4.4, 'nobody has ever found this circle');
    sign.position.set(0, 3.5, -12.2);
    this.group.add(sign);
  }

  get flying(): boolean {
    return this.flown >= 0;
  }

  launch(): void {
    if (this.flying) return;
    this.flown = 0;
    this.target = bellHit(this.turns);
    this.trail.geometry.setDrawRange(0, 0);
  }

  ring(i: number): void {
    this.rung[i] = true;
    this.bells[i].swing = 1;
  }

  allRung(): boolean {
    return this.rung.every(Boolean);
  }

  update(dt: number, t: number, team: TeamInfo): void {
    if (this.flying) {
      this.flown += SPEED * dt;
      lanternAt(this.turns, this.flown, this.p);
      this.lantern.position.set(this.p.x, HIGH, this.p.z);
      const pos = this.trail.geometry.getAttribute('position') as THREE.BufferAttribute;
      const n = Math.min(TRAIL, Math.floor((this.flown / LANTERN_REACH) * TRAIL));
      for (let i = this.trail.geometry.drawRange.count; i < n; i++) {
        lanternAt(this.turns, (i / TRAIL) * LANTERN_REACH, this.p);
        pos.setXYZ(i, this.p.x, HIGH, this.p.z);
      }
      this.trail.geometry.setDrawRange(0, n);
      pos.needsUpdate = true;
      lanternAt(this.turns, this.flown, this.p);
      const hit =
        this.target >= 0
          ? Math.hypot(this.p.x - BELLS[this.target].x, this.p.z - BELLS[this.target].z) < 0.3
          : PILLARS.some((q) => Math.hypot(this.p.x - q.x, this.p.z - q.z) < q.r + 0.1);
      if (hit || this.flown >= LANTERN_REACH) {
        this.landed = hit ? this.target : -1;
        this.flown = -1;
        this.lantern.position.set(0, HIGH, 0);
      }
    } else this.lantern.position.y = HIGH + 0.06 * Math.sin(t * 2);
    // Its place on the hidden circle: how often it goes round, and which way
    const a = t * this.turns * 2.6;
    this.bead.position.set(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 0);
    this.bells.forEach((b, i) => {
      b.swing = Math.max(0, b.swing - dt * 0.5);
      b.body.rotation.z = Math.sin(t * 9) * 0.5 * b.swing;
      b.ring.color.setHex(partColourHex(i, team));
      b.ring.opacity = this.rung[i] ? 1 : 0.35;
    });
  }
}
