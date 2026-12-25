import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** A slice across a body: how far along, how high its middle is, half its width and half its height. */
export type Slice = [z: number, y: number, w: number, h: number];
export type P3 = [number, number, number];
/** A smooth, slightly squared body through slices from back to front. */
export function loft(slices: Slice[], square = 2.6): THREE.BufferGeometry {
  const n = 22,
    p = 2 / square,
    at: number[] = [],
    tri: number[] = [];
  const bend = (v: number): number => Math.sign(v) * Math.abs(v) ** p;
  for (const [z, y, w, h] of slices) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    at.push(bend(Math.cos(a)) * w, y + bend(Math.sin(a)) * h, z);
  }
  for (let r = 0; r + 1 < slices.length; r++) for (let i = 0; i < n; i++) {
    const a = r * n + i,
      b = r * n + ((i + 1) % n);
    tri.push(a, b, a + n, b, b + n, a + n);
  }
  for (const [r, out] of [[0, false], [slices.length - 1, true]] as const) {
    const c = at.length / 3;
    at.push(0, slices[r][1], slices[r][0]);
    for (let i = 0; i < n; i++) {
      const a = r * n + i,
        b = r * n + ((i + 1) % n);
      if (out) tri.push(c, a, b);
      else tri.push(c, b, a);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(tri);
  g.computeVertexNormals();
  return g;
}
/** A panel seen from the side, `x` out from the middle. Points are [along, up]. */
export function plate(points: [number, number][], x: number, thick: number, bevel = 0.006): THREE.BufferGeometry {
  const s = new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y)));
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }).rotateY(-Math.PI / 2).translate(x + thick / 2, 0, 0);
}
export const tube = (pts: P3[], r: number): THREE.BufferGeometry => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 20, r, 8);
/** A round bar along x. */
export const pin = (r: number, long: number, sides = 20): THREE.BufferGeometry => new THREE.CylinderGeometry(r, r, long, sides).rotateZ(Math.PI / 2);
export const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d);

// Parts are gathered by what they hang on and what they are made of, and each heap is drawn in one go.
export function assembly() {
  const heaps = new Map<THREE.Object3D, Map<THREE.Material, THREE.BufferGeometry[]>>();
  const add = (to: THREE.Object3D, m: THREE.Material, g: THREE.BufferGeometry, x = 0, y = 0, z = 0): void => {
    const mine = heaps.get(to) ?? heaps.set(to, new Map()).get(to)!,
      flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    flat.deleteAttribute('uv');
    flat.translate(x, y, z);
    mine.get(m)?.push(flat) ?? mine.set(m, [flat]);
  };
  const build = (): void => {
    for (const [to, mine] of heaps) for (const [m, list] of mine) {
      const o = new THREE.Mesh(mergeGeometries(list), m);
      list.forEach((g) => g.dispose());
      o.castShadow = m instanceof THREE.MeshStandardMaterial;
      to.add(o);
    }
  };
  return { add, build };
}
