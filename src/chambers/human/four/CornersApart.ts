import * as THREE from 'three';
import { cubeEdges } from '../../../core/FiveDirections';
import { spinPoint } from '../../../core/FourDirections';
import type { Vec4 } from '../../../core/mathND';
import { glowMat } from '../WorldKit';

const N = 16, EDGES = cubeEdges(4), TRACED = [0, 5, 10, 12], STEPS = 150, LAPS = 3;
const CYAN = new THREE.Color(0x22d3ee), MAGENTA = new THREE.Color(0xe879f9);
const at = new THREE.Matrix4(), tint = new THREE.Color(), p3 = new THREE.Vector3(), q: Vec4 = { x: 0, y: 0, z: 0, w: 0 };

/** A tesseract's shadow, turning in two planes that share only a point: its corners, its edges, the path some of
 * its corners will take, and each corner parting into two along a fifth direction. */
export class CornersApart {
  readonly group = new THREE.Group();
  /** How far it has turned in XW and in YZ. */
  a = 0.4;
  b = 0.5;
  /** 0 to 1: the sixteen corners become thirty-two. */
  split = 0;
  private corners: Vec4[] = Array.from({ length: N }, (_, c) => ({ x: c & 1 ? 0.5 : -0.5, y: c & 2 ? 0.5 : -0.5, z: c & 4 ? 0.5 : -0.5, w: c & 8 ? 0.5 : -0.5 }));
  private spots = this.corners.map(() => new THREE.Vector3());
  private depth = new Float32Array(N);
  private dots: THREE.InstancedMesh;
  private lines: THREE.LineSegments;
  private paths: THREE.Line[] = [];
  private pathMat = new THREE.LineBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.8 });

  constructor(private size: number, traced = false) {
    this.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(size * 0.045, 12, 8), glowMat(0xffffff), N * 2);
    for (let i = 0; i < N * 2; i++) this.dots.setColorAt(i, tint.setHex(0xffffff));
    const geo = new THREE.BufferGeometry(), segments = EDGES.length * 2 + N;
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(segments * 6), 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(segments * 6).fill(1), 3));
    this.lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 }));
    this.dots.frustumCulled = this.lines.frustumCulled = false;
    this.group.add(this.dots, this.lines);
    if (traced)
      for (let i = 0; i < TRACED.length; i++) {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((STEPS + 1) * 3), 3));
        const line = new THREE.Line(g, this.pathMat);
        line.frustumCulled = false;
        this.paths.push(line);
        this.group.add(line);
      }
  }

  /** Straight down onto our three directions, looked at from a little aside. Returns its W. */
  private cast(c: Vec4, a: number, b: number, out: THREE.Vector3): number {
    spinPoint(c, a, b, q);
    const x = q.x * 0.92 - q.y * 0.39, y = q.x * 0.39 + q.y * 0.92, z = q.z * 0.8 - q.w * 0.6;
    out.set(x + z * 0.35, y, z * 0.94).multiplyScalar(this.size);
    return q.w;
  }

  /** Draw where the corners go next at these speeds. Equal speeds: every path is one closed loop. */
  trace(va: number, vb: number, even: boolean): void {
    const span = (LAPS * Math.PI * 2) / Math.max(Math.abs(va), Math.abs(vb), 0.25);
    this.pathMat.color.setHex(even ? 0x7cf5c8 : 0xffd166);
    this.pathMat.opacity = even ? 1 : 0.55;
    this.paths.forEach((line, i) => {
      const pos = line.geometry.getAttribute('position') as THREE.BufferAttribute;
      for (let s = 0; s <= STEPS; s++) {
        const t = (s / STEPS) * span;
        this.cast(this.corners[TRACED[i]], this.a + va * t, this.b + vb * t, p3);
        pos.setXYZ(s, p3.x, p3.y, p3.z);
      }
      pos.needsUpdate = true;
    });
  }

  update(): void {
    const far = this.split * this.size * 0.42;
    for (let i = 0; i < N; i++) this.depth[i] = this.cast(this.corners[i], this.a, this.b, this.spots[i]) + 0.5;
    const pos = this.lines.geometry.getAttribute('position') as THREE.BufferAttribute, col = this.lines.geometry.getAttribute('color') as THREE.BufferAttribute;
    const put = (v: number, i: number, s: number) => {
      const p = this.spots[i];
      pos.setXYZ(v, p.x + s * far, p.y + s * far * 0.45, p.z);
      tint.copy(CYAN).lerp(MAGENTA, Math.max(0, Math.min(1, this.depth[i])));
      col.setXYZ(v, tint.r, tint.g, tint.b);
    };
    let v = 0;
    for (const s of [-1, 1]) for (const e of EDGES) {
      put(v++, e[0], s);
      put(v++, e[1], s);
    }
    for (let i = 0; i < N; i++) {
      put(v++, i, -1);
      put(v++, i, 1);
      const p = this.spots[i];
      this.dots.setMatrixAt(i, at.makeTranslation(p.x - far, p.y - far * 0.45, p.z));
      this.dots.setMatrixAt(i + N, at.makeTranslation(p.x + far, p.y + far * 0.45, p.z));
    }
    pos.needsUpdate = col.needsUpdate = this.dots.instanceMatrix.needsUpdate = true;
  }
}
