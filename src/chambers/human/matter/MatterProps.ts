import * as THREE from 'three';
import { lotusInlay } from '../../../render/Ornament';
import { loadPBRSet } from '../../../render/Environment';
import { mat } from '../WorldKit';
import { softDot } from '../laws/softDot';

/**
 * Props for 8D (the dance of making): floating islands in the void, and the little bursts of
 * light when energy becomes matter (in) or matter becomes energy again (out).
 */

/** A flat stone top (surface at y = 0) with a rough rocky cone hanging beneath it. */
export function floatingIsland(w: number, d: number, top = 0x8a7f9a, under = 0x5b4d6b): THREE.Group {
  const g = new THREE.Group();
  const slabMesh = new THREE.Mesh(new THREE.BoxGeometry(w, 0.8, d), mat(top, loadPBRSet('marble_01',w/6,d/6)));
  slabMesh.position.y = -0.4;
  slabMesh.receiveShadow = true;
  slabMesh.castShadow = true;
  g.add(slabMesh, lotusInlay(Math.min(w,d)*.49));
  const cone = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.55, Math.max(w, d) * 0.7, 7), mat(under));
  cone.rotation.x = Math.PI;
  cone.position.y = -0.8 - Math.max(w, d) * 0.35;
  cone.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d));
  g.add(cone);
  // A few crystals growing at the edges
  for (let i = 0; i < 5; i++) {
    const c = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.25 + Math.random() * 0.25, 0),
      mat(0xc4b5fd, { emissive: 0x7c3aed, emissiveIntensity: 0.5 })
    );
    const side = i % 2 ? 1 : -1;
    c.position.set(side * (w / 2 - 0.6), 0.25, -d / 2 + 1 + Math.random() * (d - 2));
    c.scale.y = 1.8;
    g.add(c);
  }
  return g;
}

/** Sparks converging into a point (energy → matter) or flying out of it (matter → energy). */
export class Burst {
  private points: THREE.Points;
  private vel: THREE.Vector3[] = [];
  private start: THREE.Vector3[] = [];
  private age = 0;
  private readonly life: number;

  constructor(private parent: THREE.Object3D, at: THREE.Vector3, color: number, private dir: 'in' | 'out', count = 40) {
    this.life = dir === 'in' ? 0.45 : 0.9;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 1.6 - 0.3, Math.random() * 2 - 1).normalize();
      this.vel.push(v.multiplyScalar(1.2 + Math.random() * 1.6));
      this.start.push(at.clone());
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.points = new THREE.Points(
      g,
      new THREE.PointsMaterial({ color, size: 0.3, map: softDot(), transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    this.parent.add(this.points);
    this.update(0);
  }

  /** Returns false when finished (and removed). */
  update(dt: number): boolean {
    this.age += dt;
    const k = Math.min(1, this.age / this.life);
    const pos = this.points.geometry.attributes.position.array as Float32Array;
    this.vel.forEach((v, i) => {
      const s = this.dir === 'in' ? 1 - k : k;
      const p = this.start[i].clone().addScaledVector(v, s * 1.2);
      pos[i * 3] = p.x;
      pos[i * 3 + 1] = p.y;
      pos[i * 3 + 2] = p.z;
    });
    this.points.geometry.attributes.position.needsUpdate = true;
    (this.points.material as THREE.PointsMaterial).opacity = this.dir === 'in' ? 0.4 + k * 0.6 : 1 - k;
    if (k >= 1) {
      this.parent.remove(this.points);
      this.points.geometry.dispose();
      (this.points.material as THREE.Material).dispose();
      return false;
    }
    return true;
  }
}
