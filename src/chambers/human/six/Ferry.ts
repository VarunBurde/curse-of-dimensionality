import * as THREE from 'three';
import { FERRY_ROUNDS, NEAR_PLACE, NEAR_SPEED, POOL_DEEP, ferryAt, glideStep, placeGap, speedGap, together, type Glide } from '../../../core/SixDirections';
import { glowMat, mat } from '../WorldKit';

const START: Glide = { x: -4.5, z: POOL_DEEP - 0.8, vx: 0, vz: 0 };

/** 6D II · a raft that glides, and a ferry that swings on its rope. Board only when place and speed both agree. */
export class Ferry {
  readonly group = new THREE.Group();
  round = 0;
  clock = 0;
  readonly raft: Glide = { ...START };
  readonly boat: Glide = { x: 0, z: 0, vx: 0, vz: 0 };
  readonly raftMesh = new THREE.Group();
  readonly boatMesh = new THREE.Group();
  private arrows: THREE.Mesh[] = [];
  private lamps: THREE.Mesh[] = [];
  private rope: THREE.Line;
  private rope2: THREE.Line;
  /** After a good throw the boats are lashed together for a moment. */
  private lashed = 0;

  constructor() {
    const wood = mat(0x8b5a2b), dark = mat(0x5b3a1c);
    for (let i = 0; i < 5; i++) {
      const log = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 1.7, 9), i % 2 ? wood : dark);
      log.rotation.z = Math.PI / 2;
      log.position.set(0, 0.05, (i - 2) * 0.33);
      log.castShadow = true;
      this.raftMesh.add(log);
    }
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.5, 0.55, 20, 1), dark), deck = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.06, 20), wood);
    hull.scale.set(1.7, 1, 1);
    deck.scale.set(1.7, 1, 1);
    hull.position.y = 0.15;
    deck.position.y = 0.4;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 2.6, 8), wood);
    mast.position.set(0, 1.7, 0);
    hull.castShadow = mast.castShadow = true;
    this.boatMesh.add(hull, deck, mast);
    // Six lamps on the mast: three for place (round), three for speed (pointed)
    for (let i = 0; i < 6; i++) {
      const l = new THREE.Mesh(i < 3 ? new THREE.SphereGeometry(0.15, 12, 8) : new THREE.ConeGeometry(0.15, 0.32, 4), glowMat(0x475569));
      l.position.set((i % 3) * 0.42 - 0.42, i < 3 ? 2.75 : 2.25, 0.1);
      this.lamps.push(l);
      this.boatMesh.add(l);
    }
    for (const c of [0xf5c451, 0x22d3ee]) {
      const a = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1, 8).rotateX(Math.PI / 2).translate(0, 0, 0.5), glowMat(c, 0.9));
      this.arrows.push(a);
      this.group.add(a);
    }
    const line = (c: number) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: c }));
      l.frustumCulled = false;
      this.group.add(l);
      return l;
    };
    this.rope = line(0x7c5a3a);
    this.rope2 = line(0xef4444);
    this.group.add(this.raftMesh, this.boatMesh);
  }

  get done(): boolean {
    return this.round >= FERRY_ROUNDS.length;
  }
  get data() {
    return FERRY_ROUNDS[Math.min(this.round, FERRY_ROUNDS.length - 1)];
  }
  restart(): void {
    Object.assign(this.raft, START);
  }
  goTo(round: number): void {
    if (round > this.round) this.lashed = 1.1;
    this.round = round;
  }
  get resting(): boolean {
    return this.lashed > 0;
  }
  /** Throw the rope now: would it hold? */
  verdict(): 'holds' | 'far' | 'fast' {
    return together(this.raft, this.boat) ? 'holds' : placeGap(this.raft, this.boat) >= NEAR_PLACE * 1.5 ? 'far' : speedGap(this.raft, this.boat) >= NEAR_SPEED ? 'fast' : 'far';
  }
  /** Do the six numbers agree? Place across, up, along; speed across, up, along. */
  agree(i: number): boolean {
    const a = this.raft, b = this.boat, p = NEAR_PLACE / Math.SQRT2, s = NEAR_SPEED / Math.SQRT2;
    return [Math.abs(a.x - b.x) < p, true, Math.abs(a.z - b.z) < p, Math.abs(a.vx - b.vx) < s, true, Math.abs(a.vz - b.vz) < s][i];
  }

  update(dt: number, t: number, px: number, pz: number): void {
    const step = Math.min(dt, 0.1);
    this.clock += step;
    if (this.lashed > 0) {
      this.lashed -= step;
      if (this.lashed <= 0) this.restart();
    } else glideStep(this.raft, px, pz, step);
    if (!this.done || this.lashed > 0) ferryAt(this.data, this.clock, this.boat);
    this.raftMesh.position.set(this.raft.x, 0.04 * Math.sin(t * 1.7), this.raft.z);
    this.raftMesh.rotation.set(this.raft.vz * 0.03, 0, -this.raft.vx * 0.03);
    this.boatMesh.position.set(this.boat.x, 0.05 * Math.sin(t * 1.3 + 1), this.boat.z);
    this.boatMesh.rotation.z = -this.boat.vx * 0.05;
    for (let i = 0; i < 6; i++) (this.lamps[i].material as THREE.MeshBasicMaterial).color.setHex(this.agree(i) ? 0x7cf5c8 : 0x475569);
    [this.raft, this.boat].forEach((g, i) => {
      const v = Math.hypot(g.vx, g.vz), a = this.arrows[i];
      a.visible = v > 0.15 && !this.done;
      a.position.set(g.x, 0.75, g.z);
      a.rotation.y = Math.atan2(g.vx, g.vz);
      a.scale.set(1, 1, Math.max(0.01, v * 0.75));
    });
    const set = (l: THREE.Line, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => {
      const p = l.geometry.getAttribute('position') as THREE.BufferAttribute;
      p.setXYZ(0, x0, y0, z0);
      p.setXYZ(1, x1, y1, z1);
      p.needsUpdate = true;
    };
    set(this.rope, 0, 5.6, -POOL_DEEP - 1.4, this.boat.x, 3, this.boat.z);
    set(this.rope2, this.raft.x, 1.1, this.raft.z, this.boat.x, 0.9, this.boat.z);
    this.rope2.visible = this.lashed > 0;
  }
}
