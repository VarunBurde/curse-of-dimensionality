import * as THREE from 'three';
import type { Footing } from '../entities/Stride';

const TRACKS = 48;
const up = new THREE.Vector3(0, 1, 0);

/** Soft contact under the player, and impressions left in snow and sand.
 * One small, fixed-size batch. All marks lie in the plane under their feet. */
export class Footprints {
  private readonly plane = new THREE.PlaneGeometry(1, 1);
  private readonly material = new THREE.MeshBasicMaterial({
    color: 0x211727, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  private readonly strength = new THREE.InstancedBufferAttribute(new Float32Array(TRACKS + 3), 1);
  private readonly mesh = new THREE.InstancedMesh(this.plane, this.material, TRACKS + 3);
  private readonly prints = Array.from({ length: TRACKS }, () => ({ matrix: new THREE.Matrix4(), life: 0 }));
  private readonly dummy = new THREE.Object3D();
  private readonly normal = new THREE.Vector3();
  private next = 0;

  constructor(scene: THREE.Scene) {
    this.plane.setAttribute('strength', this.strength);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.material.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float strength; varying vec3 vSole;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSole = vec3(uv * 2. - 1., strength);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vSole;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 p = vSole.xy;
          float shade = pow(max(0., 1. - dot(p,p)), 2.);
          float heel = length((p - vec2(0., -.54)) * vec2(1.45, 2.91));
          float toe = length((p - vec2(0., .33)) * vec2(1.17, 1.71));
          float tread = 1. - smoothstep(.6, 1., min(heel, toe));
          diffuseColor.a *= abs(vSole.z) * (vSole.z < 0. ? shade : tread);`);
    };
    scene.add(this.mesh);
  }

  begin(dt: number): void {
    this.mesh.count = 0;
    for (const mark of this.prints) {
      if (mark.life <= 0) continue;
      mark.life -= dt;
      this.add(mark.matrix, 0.29 * THREE.MathUtils.smoothstep(mark.life, 0, 1.4));
    }
  }

  private add(matrix: THREE.Matrix4, opacity: number): void {
    this.strength.setX(this.mesh.count, opacity);
    this.mesh.setMatrixAt(this.mesh.count++, matrix);
  }

  private orient(floor: Footing, yaw: number): void {
    this.normal.set(floor.nx, floor.ny, floor.nz).normalize();
    this.dummy.quaternion.setFromUnitVectors(up, this.normal);
    this.dummy.rotateY(yaw);
    this.dummy.rotateX(-Math.PI / 2);
  }

  shade(at: THREE.Vector3, yaw: number, size: number, floor: Footing, gap: number): void {
    if (gap > 2.5) return;
    this.orient(floor, yaw);
    this.dummy.position.set(at.x, at.y - gap + 0.028, at.z);
    this.dummy.scale.set((1.42 + gap * 0.3) * size, (1.06 + gap * 0.39) * size, 1);
    this.dummy.updateMatrix();
    this.add(this.dummy.matrix, -0.46 / (1 + gap * 2.3));
  }

  print(at: THREE.Vector3, yaw: number, size: number, floor: Footing): void {
    this.orient(floor, yaw + Math.PI);
    this.dummy.position.set(at.x, at.y + 0.026, at.z);
    this.dummy.scale.set(0.165 * size, 0.34 * size, 1);
    this.dummy.updateMatrix();
    const mark = this.prints[this.next];
    this.next = (this.next + 1) % TRACKS;
    mark.life = 6.4;
    mark.matrix.copy(this.dummy.matrix);
  }

  commit(): void {
    this.strength.needsUpdate = this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.plane.dispose();
    this.material.dispose();
  }
}
