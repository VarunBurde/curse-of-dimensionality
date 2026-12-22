import * as THREE from 'three';
import { turn5, type Dir5, type Edge } from '../../../core/FiveDirections';
import { glowMat } from '../WorldKit';

const lit = new THREE.Color(), at = new THREE.Matrix4(), scratch: number[] = [];

/** The turning shadow of a shape in five directions or more: its corners and edges, squashed straight down onto our three. */
export class Polytope {
  readonly group = new THREE.Group();
  /** Where each corner's shadow is now. */
  readonly spots: THREE.Vector3[];
  /** 0 to 1: every corner parts into two along one direction more. */
  split = 0;
  private dots: THREE.InstancedMesh;
  private lines: THREE.LineSegments;
  private n: number;

  constructor(private corners: number[][], private edges: Edge[], private size: number, color: number, dot = 0.07) {
    this.n = corners.length;
    this.spots = corners.map(() => new THREE.Vector3());
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(dot, 10, 8), glowMat(0xffffff), this.n * 2);
    this.dots.frustumCulled = false;
    for (let i = 0; i < this.n * 2; i++) this.dots.setColorAt(i, lit.setHex(color));
    const segments = edges.length * 2 + this.n, geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(segments * 6), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(segments * 6).fill(1), 3));
    this.lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.75 }));
    this.lines.frustumCulled = false;
    this.group.add(this.dots, this.lines);
    for (let e = 0; e < segments; e++) this.paintEdge(e, color);
  }

  paintCorner(i: number, color: number): void {
    lit.setHex(color);
    this.dots.setColorAt(i, lit);
    this.dots.setColorAt(i + this.n, lit);
    this.dots.instanceColor!.needsUpdate = true;
  }

  paintEdge(e: number, color: number): void {
    const c = this.lines.geometry.getAttribute('color') as THREE.BufferAttribute;
    lit.setHex(color);
    // (an edge has a twin, drawn in the same place until the shape splits)
    for (const i of e < this.edges.length ? [e, e + this.edges.length] : [e]) {
      c.setXYZ(i * 2, lit.r, lit.g, lit.b);
      c.setXYZ(i * 2 + 1, lit.r, lit.g, lit.b);
    }
    c.needsUpdate = true;
  }

  /** `angle` turns it through the hidden directions as well as ours. */
  update(angle: number): void {
    for (let i = 0; i < this.n; i++) {
      const D = this.corners[i].length;
      for (let k = 0; k < D; k++) scratch[k] = this.corners[i][k];
      // (each direction past the fifth is turned into one of ours, at its own pace)
      for (let k = 5; k < D; k++) turn5(scratch, k % 3, k, 0.45 + k * 0.17 + angle * (0.1 + 0.037 * k));
      turn5(scratch, 0, 3, 0.6 + angle * 0.31);
      turn5(scratch, 1, 4, 0.5 + angle * 0.23);
      turn5(scratch, 2, 3, 0.4);
      turn5(scratch, 0, 2, angle * 0.4);
      turn5(scratch, 1, 2, 0.35);
      this.spots[i].set(scratch[0], scratch[1], scratch[2]).multiplyScalar(this.size);
    }
    const pos = this.lines.geometry.getAttribute('position') as THREE.BufferAttribute, far = this.split * this.size * 0.75, E = this.edges.length;
    const put = (v: number, i: number, s: number) => pos.setXYZ(v, this.spots[i].x + s * far, this.spots[i].y + s * far * 0.35, this.spots[i].z);
    for (let i = 0; i < this.n; i++)
      for (const s of [0, 1]) {
        const p = this.spots[i], k = s * 2 - 1;
        this.dots.setMatrixAt(i + s * this.n, at.makeTranslation(p.x + k * far, p.y + k * far * 0.35, p.z));
        put((2 * E + i) * 2 + s, i, k);
      }
    this.edges.forEach(([a, b], e) => {
      put(e * 2, a, -1);
      put(e * 2 + 1, b, -1);
      put((E + e) * 2, a, 1);
      put((E + e) * 2 + 1, b, 1);
    });
    pos.needsUpdate = true;
    this.dots.instanceMatrix.needsUpdate = true;
  }
}

/** Corners of the n-cube (as bit masks), the 5-simplex and the 5-cross, all at distance 1 from the middle. */
export const cubeCorners = (n = 5): number[][] =>
  Array.from({ length: 1 << n }, (_, c) => Array.from({ length: n }, (_, b) => ((c >> b) & 1 ? 1 : -1) / Math.sqrt(n)));
export const crossCorners = (): Dir5[] =>
  Array.from({ length: 10 }, (_, c) => [0, 1, 2, 3, 4].map((b) => (c >> 1 === b ? (c & 1 ? -1 : 1) : 0)) as Dir5);
/** Six points, every two the same distance apart: five axis tips and the one point as far from each. */
export const simplexCorners = (): Dir5[] => {
  const last = (1 - Math.sqrt(6)) / 5,
    all = [...Array.from({ length: 5 }, (_, c) => [0, 1, 2, 3, 4].map((b) => (b === c ? 1 : 0))), Array(5).fill(last)] as Dir5[],
    mid = (1 + last) / 6;
  return all.map((p) => p.map((x) => x - mid) as Dir5).map((p) => p.map((x) => x / Math.hypot(...p)) as Dir5);
};
