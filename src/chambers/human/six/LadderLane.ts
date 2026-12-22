import * as THREE from 'three';
import { LADDER, LADDER_ROUNDS, ladderFree, ladderOut, ladderStep, lanternLeads, type Ladder } from '../../../core/SixDirections';
import { glowMat, mat } from '../WorldKit';

const at = new THREE.Matrix4();

/** 6D IV · a long ladder, a tight corner, and the map where the ladder is only a point. */
export class LadderLane {
  readonly group = new THREE.Group();
  round = 0;
  readonly ladder: Ladder = { ...LADDER_ROUNDS[0].start };
  touching = false;
  private mesh = new THREE.Group();
  private blocks: THREE.InstancedMesh[] = [];
  private bay = 0;

  constructor() {
    const wood = mat(0xb07a3f);
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(LADDER, 0.09, 0.09), wood);
      rail.position.set(0, 0, s * 0.2);
      rail.castShadow = true;
      this.mesh.add(rail);
    }
    const rungs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.06, 0.4), wood, 11);
    for (let i = 0; i < 11; i++) rungs.setMatrixAt(i, at.makeTranslation(((i - 5) * LADDER) / 11, 0, 0));
    const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.24), glowMat(0xffc46b));
    lantern.position.set(LADDER / 2, 0.25, 0);
    this.mesh.add(rungs, lantern);
    this.mesh.position.y = 1.25;
    this.group.add(this.mesh);
    for (const [x0, x1, z0, z1] of LADDER_ROUNDS[1].open) {
      const path = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), mat(0xcdb48c));
      path.position.set((x0 + x1) / 2, 0.02, (z0 + z1) / 2);
      path.receiveShadow = true;
      this.group.add(path);
    }
    // Stone everywhere the lanes are not; the bay's own stones sink when it opens
    const near = (r: number, x: number, z: number) => LADDER_ROUNDS[r].open.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1);
    const solid: [number, number][] = [], bay: [number, number][] = [];
    for (let x = -8.5; x < 8; x++) for (let z = -8.5; z < 3; z++) if (!near(0, x, z)) (near(1, x, z) ? bay : solid).push([x, z]);
    for (const cells of [solid, bay]) {
      const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(cells === bay ? 0xb08f5c : 0x9a8468), cells.length), c = new THREE.Color();
      cells.forEach(([x, z], i) => {
        m.setMatrixAt(i, at.makeTranslation(x, 0.45, z));
        m.setColorAt(i, c.setScalar(0.86 + 0.14 * Math.abs(Math.sin(x * 12.9 + z * 78.2))));
      });
      m.castShadow = m.receiveShadow = true;
      this.blocks.push(m);
      this.group.add(m);
    }
  }

  get data() {
    return LADDER_ROUNDS[Math.min(this.round, LADDER_ROUNDS.length - 1)];
  }
  get done(): boolean {
    return this.round >= LADDER_ROUNDS.length;
  }
  get out(): boolean {
    return !this.done && ladderOut(this.data, this.ladder);
  }
  /** Nearly out, but with the dark end in front. */
  get wrongEnd(): boolean {
    return this.data.lanternFirst && this.ladder.z < -3.5 && !lanternLeads(this.ladder);
  }
  goTo(round: number): void {
    this.round = round;
    if (!this.done) this.restart();
  }
  restart(): void {
    Object.assign(this.ladder, this.data.start);
  }
  /** One of its two ends (1 is the lantern's). */
  end(s: number, out: THREE.Vector3): THREE.Vector3 {
    const l = this.ladder;
    return out.set(l.x + (Math.cos(l.a) * LADDER * s) / 2, 0, l.z + (Math.sin(l.a) * LADDER * s) / 2);
  }
  /** Move the whole ladder and turn it. */
  move(dx: number, dz: number, da: number): void {
    this.touching = ladderStep(this.data, this.ladder, dx, dz, da);
  }

  update(dt: number): void {
    this.bay = Math.min(1, Math.max(0, this.bay + (this.round >= 1 ? dt : -dt)));
    this.blocks[1].position.y = -1.05 * this.bay;
    this.mesh.position.x = this.ladder.x;
    this.mesh.position.z = this.ladder.z;
    this.mesh.rotation.y = -this.ladder.a;
  }

  /** The map of every place the ladder's middle could be, at the angle it has now. */
  drawMap(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
    const X0 = -9, Z0 = -9, W = 15.5, H = 10.5, nx = 42, ny = 28, D = this.data;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < ny; j++) {
        const free = ladderFree(D, X0 + ((i + 0.5) / nx) * W, Z0 + ((j + 0.5) / ny) * H, this.ladder.a);
        c.fillStyle = free ? '#2dd4bf' : 'rgba(148,163,184,0.12)';
        c.fillRect(x + (i / nx) * w, y + (j / ny) * h, w / nx - 0.4, h / ny - 0.4);
      }
    c.beginPath();
    c.arc(x + ((this.ladder.x - X0) / W) * w, y + ((this.ladder.z - Z0) / H) * h, 4, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.fill();
  }
}
