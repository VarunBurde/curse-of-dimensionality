import * as THREE from 'three';
import { cornerBallRadius } from '../../../core/expedition/Laws';
import { N_MAX, REACH_ROUNDS } from '../../../core/NineDirections';
import { glowMat, glyph } from '../../human/WorldKit';

const S = 1.7, STEP = 0.16, GOLD = 0xffc65c, GREEN = 0x7cf5c8, RED = 0xfb7185;
export type Grown = 'right' | 'short' | 'over';

/** 9D being III · balls fill a box's corners, and the one squeezed in the middle grows with every new direction. */
export class CornerBall {
  readonly group = new THREE.Group();
  round = 0;
  n = 2;
  /** Seconds since it was let go (−1: it waits), and how often that has happened. */
  growT = -1;
  goes = 0;
  r = 0;
  private ball: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private rim: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>;
  private lamps: THREE.Mesh<THREE.OctahedronGeometry, THREE.MeshBasicMaterial>[] = [];
  private walls: THREE.MeshBasicMaterial[] = [];
  private maps: THREE.Texture[];
  private name: THREE.Sprite;
  private told = 0;

  constructor() {
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const ghost = new THREE.Mesh(new THREE.SphereGeometry(S, 32, 20), glowMat(0x7dd3fc, 0.13)), edge = new THREE.Mesh(new THREE.TorusGeometry(S, 0.035, 8, 64), glowMat(0x7dd3fc, 0.9));
      ghost.position.set(x * S, 0.4, z * S);
      edge.position.copy(ghost.position);
      edge.rotation.x = Math.PI / 2;
      this.group.add(ghost, edge);
      const paint = glowMat(0x93c5fd), wall = new THREE.Mesh(new THREE.BoxGeometry(x === z ? S * 4 + 0.2 : 0.12, 0.5, x === z ? 0.12 : S * 4 + 0.2), paint);
      wall.position.set(x === z ? 0 : x * (S * 2 + 0.06), 0.3, x === z ? z * (S * 2 + 0.06) : 0);
      this.walls.push(paint);
      this.group.add(wall);
    }
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 26), glowMat(GOLD, 0.5));
    this.rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 8, 72), glowMat(GOLD));
    this.rim.rotation.x = Math.PI / 2;
    this.ball.position.y = this.rim.position.y = 0.4;
    this.group.add(this.ball, this.rim);
    for (let i = 0; i < 4; i++) {
      const l = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), glowMat(0xffffff));
      this.lamps.push(l);
      this.group.add(l);
    }
    this.maps = Array.from({ length: N_MAX + 1 }, (_, i) => (glyph(String(i), '#fde68a').material as THREE.SpriteMaterial).map!);
    this.name = glyph('2', '#fde68a', 1.1);
    this.group.add(this.name);
  }

  get done(): boolean {
    return this.round >= REACH_ROUNDS.length;
  }
  get spec() {
    return REACH_ROUNDS[Math.min(this.round, REACH_ROUNDS.length - 1)];
  }
  get grown(): Grown {
    return this.n === this.spec.n ? 'right' : this.n < this.spec.n ? 'short' : 'over';
  }
  turn(by: number): boolean {
    const to = this.n + by;
    if (this.growT >= 0 || to < 1 || to > N_MAX) return false;
    this.n = to;
    return true;
  }
  goTo(round: number): void {
    this.round = round;
    this.growT = -1;
  }
  go(): void {
    this.growT = 0;
    this.told = 0;
  }

  /** Each direction as it opens ('step'), what it came to (Grown), and once that has been seen, 'next' or 'again'. */
  update(dt: number, t: number): { step?: number; grown?: Grown; over?: 'next' | 'again' } | null {
    let news: { step?: number; grown?: Grown; over?: 'next' | 'again' } | null = null;
    let want = 0;
    if (this.growT >= 0) {
      this.growT += dt;
      const at = Math.min(this.n, 1 + Math.floor(this.growT / STEP)), end = this.n * STEP;
      want = cornerBallRadius(at);
      if (at > this.told) news = { step: (this.told = at) };
      if (this.growT >= end && this.growT - dt < end) news = { grown: this.grown };
      if (this.growT > end + (this.grown === 'right' ? 1.6 : 1.1)) news = { over: this.grown === 'right' ? 'next' : 'again' };
    }
    const shown = this.growT >= 0 ? Math.min(this.n, Math.max(1, this.told)) : this.n;
    this.r += (want - this.r) * Math.min(1, dt * 16);
    const settled = this.growT > this.n * STEP, col = settled ? (this.grown === 'right' ? GREEN : this.grown === 'over' ? RED : GOLD) : GOLD, size = Math.max(0.02, this.r * S);
    this.ball.scale.setScalar(size);
    this.rim.scale.set(size, size, 1);
    this.ball.material.color.setHex(col);
    this.rim.material.color.setHex(col);
    this.lamps.forEach((l, i) => {
      const a = (i * Math.PI) / 2, d = this.spec.reach * S;
      l.position.set(Math.cos(a) * d, 0.55, Math.sin(a) * d);
      l.rotation.y = t * 1.5;
      l.material.color.setHex(settled && this.grown === 'right' ? GREEN : 0xf8fafc);
      l.scale.setScalar(settled && this.grown === 'right' ? 1.6 : 1 + Math.sin(t * 4 + i) * 0.1);
    });
    for (const w of this.walls) w.color.setHex(settled && this.r > 2.05 ? RED : settled && this.grown === 'right' && this.n === 9 ? GREEN : 0x93c5fd);
    (this.name.material as THREE.SpriteMaterial).map = this.maps[shown];
    this.name.position.set(0, 1.5 + this.r * 0.5, 0);
    return news;
  }
  /** The ball's edge, in the scene's own metres. */
  get edge(): number {
    return this.r * S;
  }
}
