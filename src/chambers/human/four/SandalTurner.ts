import * as THREE from 'three';
import { SANDAL_START, sandalFit, sandalFrame } from '../../../core/FourDirections';
import { partColourHex, type TeamInfo } from '../../../core/TeamParts';
import { glowMat, mat, smooth } from '../WorldKit';

export const WHEEL_NAMES = ['FLAT', 'OVER', 'THROUGH W'];
/** Where the wheels stand, from the footprint. */
export const WHEELS: [number, number][] = [
  [-4, 2.6],
  [0, 4.2],
  [4, 2.6],
];
/** Seconds for a quarter turn. The one through W is slow enough to watch. */
const SECONDS = [0.45, 0.45, 1.3];
const SIZE = 2.2, HOVER = 1.7;

/** 4D III · a left sandal over a right footprint, and three wheels that turn it: flat, over, and through W. */
export class SandalTurner {
  readonly group = new THREE.Group();
  /** Shared: quarter turns so far, one number for each wheel. */
  readonly turns = [...SANDAL_START];
  placed = false;
  private shown = SANDAL_START.map((q) => (q * Math.PI) / 2);
  private from = [...this.shown];
  private along = [1, 1, 1];
  private target = [...SANDAL_START];
  private land = 0;
  private holder = new THREE.Group();
  private m: number[] = Array(9).fill(0);
  private rims: { rim: THREE.Group; paint: THREE.MeshBasicMaterial }[] = [];

  constructor(body: THREE.Object3D) {
    this.holder.add(body);
    this.holder.matrixAutoUpdate = false;
    this.group.add(this.holder);
    WHEELS.forEach(([x, z], i) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 0.8, 14), mat(0x8c6d4f));
      post.position.y = 0.4;
      post.castShadow = true;
      const paint = glowMat(0xf5c451) as THREE.MeshBasicMaterial, rim = new THREE.Group();
      rim.position.y = 1.25;
      // Each wheel lies in the plane it turns. The last has a second ring standing out of it, for W
      rim.rotation.x = i === 0 ? Math.PI / 2 : 0;
      rim.add(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 10, 36), paint));
      for (let k = 0; k < 4; k++) {
        const peg = new THREE.Mesh(new THREE.SphereGeometry(k ? 0.07 : 0.12, 10, 8), paint);
        peg.position.set(0.42 * Math.cos((k * Math.PI) / 2), 0.42 * Math.sin((k * Math.PI) / 2), 0);
        rim.add(peg);
      }
      if (i === 2) {
        const second = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.04, 8, 30), glowMat(0xe879f9));
        second.rotation.y = Math.PI / 2;
        rim.add(second);
      }
      g.add(post, rim);
      this.group.add(g);
      this.rims.push({ rim, paint });
    });
  }

  turn(i: number): void {
    this.turns[i]++;
  }

  /** The next turn has begun, or is still going on. */
  get moving(): boolean {
    return this.along.some((k) => k < 1) || this.turns.some((q, i) => q !== this.target[i]);
  }
  /** 0 to 1: how much of the sandal's width is out of our space right now. */
  get hidden(): number {
    return Math.abs(Math.sin(this.shown[2]));
  }
  fit(): 'fits' | 'upside-down' | 'no' {
    return this.moving ? 'no' : sandalFit(this.turns[0], this.turns[1], this.turns[2]);
  }
  /** Which foot it is for now: turned past edge-on through W, it is a right sandal. */
  get right(): boolean {
    return Math.cos(this.shown[2]) < 0;
  }

  restart(): void {
    SANDAL_START.forEach((q, i) => (this.turns[i] = q));
  }

  update(dt: number, t: number, team: TeamInfo): void {
    for (let i = 0; i < 3; i++) {
      if (this.turns[i] !== this.target[i] && this.along[i] >= 1) {
        this.from[i] = this.shown[i];
        this.target[i] = this.turns[i];
        this.along[i] = 0;
      }
      this.along[i] = Math.min(1, this.along[i] + dt / SECONDS[i]);
      this.shown[i] = this.from[i] + ((this.target[i] * Math.PI) / 2 - this.from[i]) * smooth(this.along[i]);
      this.rims[i].rim.rotation.z = this.shown[i];
      this.rims[i].paint.color.setHex(partColourHex(i, team));
    }
    this.land = Math.max(0, Math.min(1, this.land + (this.placed ? dt / 0.6 : -dt * 3)));
    const m = this.m, y = 0.18 + (HOVER + 0.08 * Math.sin(t * 1.6)) * (1 - smooth(this.land));
    sandalFrame(this.shown[0], this.shown[1], this.shown[2], m);
    // (edge-on it keeps a sliver of width, so there is always something to see)
    const sliver = Math.abs(Math.cos(this.shown[2])) < 0.03 ? 0.03 / Math.max(1e-4, Math.abs(Math.cos(this.shown[2]))) : 1;
    this.holder.matrix.set(
      m[0] * SIZE * sliver, m[3] * SIZE, m[6] * SIZE, 0,
      m[1] * SIZE * sliver, m[4] * SIZE, m[7] * SIZE, y,
      m[2] * SIZE * sliver, m[5] * SIZE, m[8] * SIZE, 0,
      0, 0, 0, 1
    );
    this.holder.matrixWorldNeedsUpdate = true;
  }
}
export const PRINT_SIZE = SIZE;
