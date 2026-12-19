import * as THREE from 'three';

/** The same three rays join each pair of bodies. The moving spark travels
 * down the middle ray so the direction is clear even with a stationary pair.
 * Geometry and materials belong to the chamber's root for disposal. */
export class ProjectionBeam {
  readonly group = new THREE.Group();
  private positions = new THREE.BufferAttribute(new Float32Array(18), 3);
  private spark: THREE.Mesh;
  private rays: THREE.LineBasicMaterial;

  constructor(color = 0xffce6a) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', this.positions);
    this.rays = new THREE.LineBasicMaterial({ color, transparent: true, depthWrite: false });
    const lines = new THREE.LineSegments(geometry, this.rays);
    lines.frustumCulled = false;
    this.spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.065), new THREE.MeshBasicMaterial({ color }));
    this.group.add(lines, this.spark);
  }

  update(from: THREE.Vector3, to: THREE.Vector3, time: number, topRadius: number, bottomRadius: number, lit = false): void {
    for (let i = 0; i < 3; i++) {
      this.positions.setXYZ(i * 2, from.x + (i - 1) * topRadius, from.y, from.z);
      this.positions.setXYZ(i * 2 + 1, to.x + (i - 1) * bottomRadius, to.y, to.z);
    }
    this.positions.needsUpdate = true;
    this.rays.opacity = lit ? 0.92 : 0.48;
    this.spark.position.lerpVectors(from, to, (time * 0.72) % 1);
    this.spark.scale.setScalar(lit ? 1.6 : 1);
  }
}
