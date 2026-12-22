import * as THREE from 'three';
import { DIRS, HOME_ROUNDS, HOME_SIZE, pairHome, stepPair, type HomeRound, type Pair } from '../../../core/SixDirections';
import { glowMat, mat, textSprite } from '../WorldKit';

export const TILE = 1.15;
/** Where the middle of each room is, across. */
export const ROOM_X = [-5.3, 5.3];
const GOLD = 0xf5c451, CYAN = 0x22d3ee;
const mid = (HOME_SIZE - 1) / 2, at = new THREE.Matrix4(), v = new THREE.Vector3(), q = new THREE.Quaternion(), size = new THREE.Vector3();

/** 6D I · two rooms side by side, the road and home, and one step taken in both. */
export class TwinHomes {
  readonly group = new THREE.Group();
  round = 0;
  /** Both places at once: the shared truth. */
  p: Pair = [...HOME_ROUNDS[0].start];
  steps = 0;
  /** Where each is drawn, easing to its square. */
  readonly shown = [new THREE.Vector3(), new THREE.Vector3()];
  private blocks: THREE.InstancedMesh[] = [];
  private marks: THREE.Group[] = [];
  private bump = [0, 0];
  private thread: THREE.Line;
  private built = -1;
  private rise = 0;
  private goneT = 0;

  constructor() {
    const looks = [
      { tile: 0x51607c, edge: 0x2b3750, name: 'THE ROAD', sub: 'the Ajita who left' },
      { tile: 0xc99a63, edge: 0x8a5a2b, name: 'HOME', sub: 'the Ajita who stayed' },
    ];
    ROOM_X.forEach((cx, i) => {
      const L = looks[i], tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(TILE * 0.95, 0.12, TILE * 0.95), mat(L.tile), HOME_SIZE * HOME_SIZE);
      const shade = new THREE.Color();
      for (let k = 0; k < HOME_SIZE * HOME_SIZE; k++) {
        const c = k % HOME_SIZE, r = (k / HOME_SIZE) | 0;
        tiles.setMatrixAt(k, at.makeTranslation(cx + (c - mid) * TILE, 0, (r - mid) * TILE));
        tiles.setColorAt(k, shade.setScalar((c + r) % 2 ? 0.86 : 1));
      }
      tiles.receiveShadow = true;
      const rim = new THREE.Group(), long = HOME_SIZE * TILE + 0.5, stone = mat(L.edge);
      for (const [x, z, w, d] of [[0, -long / 2, long + 0.3, 0.3], [0, long / 2, long + 0.3, 0.3], [-long / 2, 0, 0.3, long], [long / 2, 0, 0.3, long]]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, z < 0 ? 0.9 : 0.4, d), stone);
        b.position.set(cx + x, z < 0 ? 0.45 : 0.2, z);
        b.castShadow = b.receiveShadow = true;
        rim.add(b);
      }
      const sign = textSprite(L.name, i ? '#a5f3fc' : '#fde68a', 3.2, L.sub, true);
      sign.position.set(cx, 1.5, -long / 2 - 0.9);
      // The road's walls are boulders, home's are chests
      const shape = i ? new THREE.BoxGeometry(0.98, 1, 0.98) : new THREE.IcosahedronGeometry(0.62, 1);
      const blocks = new THREE.InstancedMesh(shape, mat(i ? 0x7c4a24 : 0x77808f), 12);
      blocks.castShadow = blocks.receiveShadow = true;
      blocks.frustumCulled = false;
      this.blocks.push(blocks);
      const mark = new THREE.Group(), ring = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.5, 32), glowMat(i ? CYAN : GOLD));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.09;
      mark.add(ring);
      if (i) {
        for (let k = 0; k < 14; k++) {
          const f = new THREE.Mesh(new THREE.SphereGeometry(0.075, 7, 5), mat(k % 2 ? 0xf59e0b : 0xfacc15)), a = (k / 14) * Math.PI * 2;
          f.position.set(Math.cos(a) * 0.3, 1.5 + Math.sin(a) * 0.3, 0);
          mark.add(f);
        }
      } else {
        const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.12, 0.14, 14), mat(0xb45309)), flame = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.34, 8), glowMat(0xffc46b));
        bowl.position.y = 1.4;
        flame.position.y = 1.65;
        mark.add(bowl, flame);
      }
      this.marks.push(mark);
      this.group.add(tiles, rim, sign, blocks, mark);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(25 * 3), 3));
    this.thread = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xef4444 }));
    this.thread.frustumCulled = false;
    this.group.add(this.thread);
    this.snap();
  }

  get data(): HomeRound {
    return HOME_ROUNDS[Math.min(this.round, HOME_ROUNDS.length - 1)];
  }
  get done(): boolean {
    return this.round >= HOME_ROUNDS.length;
  }
  get home(): boolean {
    return !this.done && pairHome(this.data, this.p);
  }
  place(i: number, out: THREE.Vector3): THREE.Vector3 {
    return out.set(ROOM_X[i] + (this.p[i * 2] - mid) * TILE, 0.06, (this.p[i * 2 + 1] - mid) * TILE);
  }
  snap(): void {
    for (const i of [0, 1]) this.place(i, this.shown[i]);
  }
  restart(): void {
    if (this.done) return;
    this.p = [...this.data.start];
    this.steps = 0;
  }
  goTo(round: number): void {
    this.round = round;
    this.restart();
  }

  /** Returns how many of them could take the step. */
  step(dir: number, who: 0 | 1 | 'both'): number {
    const [dc, dr] = DIRS[dir], was = this.p;
    this.p = stepPair(this.data, was, dc, dr, who);
    let n = 0;
    for (const i of [0, 1]) {
      if (who !== 'both' && who !== i) continue;
      if (this.p[i * 2] !== was[i * 2] || this.p[i * 2 + 1] !== was[i * 2 + 1]) n++;
      else this.bump[i] = 1;
    }
    this.steps++;
    return n;
  }

  update(dt: number, t: number): void {
    this.goneT = Math.min(1, Math.max(0, this.goneT + (this.done ? dt : -dt)));
    if (this.built !== this.round && !this.done) {
      this.rise = Math.max(0, this.rise - dt * 4);
      if (this.rise === 0) this.built = this.round;
    } else this.rise = Math.min(1, Math.max(0, this.rise + (this.done ? -dt * 2 : dt * 2.5)));
    const D = HOME_ROUNDS[Math.max(0, Math.min(this.built, HOME_ROUNDS.length - 1))];
    for (const i of [0, 1]) {
      let n = 0;
      D.rooms[i].forEach((row, r) => {
        for (let c = 0; c < HOME_SIZE; c++)
          if (row[c] === '#') {
            const k = this.rise * (1 + this.bump[i] * 0.04 * Math.sin(t * 60));
            this.blocks[i].setMatrixAt(n++, at.compose(v.set(ROOM_X[i] + (c - mid) * TILE, 0.5 * k, (r - mid) * TILE), q, size.set(k || 1e-4, k || 1e-4, k || 1e-4)));
          }
      });
      this.blocks[i].count = n;
      this.blocks[i].instanceMatrix.needsUpdate = true;
      this.bump[i] = Math.max(0, this.bump[i] - dt * 4);
      this.place(i, v);
      this.shown[i].lerp(v, 1 - Math.exp(-14 * dt));
      const G = this.data.goal, there = this.p[i * 2] === G[i * 2] && this.p[i * 2 + 1] === G[i * 2 + 1];
      this.marks[i].visible = !this.done;
      this.marks[i].position.set(ROOM_X[i] + (G[i * 2] - mid) * TILE, 0, (G[i * 2 + 1] - mid) * TILE);
      this.marks[i].scale.setScalar(there ? 1.25 : 1 + 0.06 * Math.sin(t * 4 + i));
    }
    // The red thread between them: slack in the first room, tied from the second on
    const pos = this.thread.geometry.getAttribute('position') as THREE.BufferAttribute, joined = this.data.joined;
    for (let k = 0; k <= 24; k++) {
      const s = k / 24, lift = 1.1 + Math.sin(s * Math.PI) * (joined ? 0.5 : -0.75);
      v.lerpVectors(this.shown[0], this.shown[1], s);
      pos.setXYZ(k, v.x, v.y + lift + 0.03 * Math.sin(t * 5 + k), v.z);
    }
    pos.needsUpdate = true;
    this.thread.visible = this.goneT < 1;
  }
}
