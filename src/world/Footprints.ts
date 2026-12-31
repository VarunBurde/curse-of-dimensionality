import * as THREE from 'three';
import { ground, steep } from '../core/world/Land';

type Surface = { nx: number; ny: number; nz: number };

const TRACKS = 256;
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
  private readonly prints = Array.from({ length: TRACKS }, () => ({ matrix: new THREE.Matrix4(), life: 0, tyre: false }));
  private readonly dummy = new THREE.Object3D();
  private readonly normal = new THREE.Vector3();
  private readonly slope = { nx: 0, ny: 1, nz: 0 };
  private next = 0;
  private rubber = Array.from({ length: 6 }, () => new THREE.Vector3(NaN, 0, 0));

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
          float rubber = (1. - smoothstep(.69, 1., abs(p.x))) * (.70 + .3 * smoothstep(.1,.27,abs(p.x)));
          diffuseColor.a *= vSole.z > .99 ? rubber * (vSole.z - 1.) : abs(vSole.z) * (vSole.z < 0. ? shade : tread);`);
    };
    scene.add(this.mesh);
  }

  begin(dt: number): void {
    this.mesh.count = 0;
    for (const mark of this.prints) {
      if (mark.life <= 0) continue;
      mark.life -= dt;
      const fade = THREE.MathUtils.smoothstep(mark.life, 0, 1.4);
      this.add(mark.matrix, mark.tyre ? 1 + .54 * fade : .29 * fade);
    }
  }

  private add(matrix: THREE.Matrix4, opacity: number): void {
    this.strength.setX(this.mesh.count, opacity);
    this.mesh.setMatrixAt(this.mesh.count++, matrix);
  }

  private orient(floor: Surface, yaw: number): void {
    this.normal.set(floor.nx, floor.ny, floor.nz).normalize();
    this.dummy.quaternion.setFromUnitVectors(up, this.normal);
    this.dummy.rotateY(yaw);
    this.dummy.rotateX(-Math.PI / 2);
  }

  shade(at: THREE.Vector3, yaw: number, size: number, floor: Surface, gap: number): void {
    if (gap > 2.5) return;
    this.orient(floor, yaw);
    this.dummy.position.set(at.x, at.y - gap + 0.028, at.z);
    this.dummy.scale.set((1.42 + gap * 0.3) * size, (1.06 + gap * 0.39) * size, 1);
    this.dummy.updateMatrix();
    this.add(this.dummy.matrix, -0.46 / (1 + gap * 2.3));
  }

  print(at: THREE.Vector3, yaw: number, size: number, floor: Surface): void {
    this.orient(floor, yaw + Math.PI);
    this.dummy.position.set(at.x, at.y + 0.026, at.z);
    this.dummy.scale.set(0.165 * size, 0.34 * size, 1);
    this.dummy.updateMatrix();
    const mark = this.prints[this.next];
    this.next = (this.next + 1) % TRACKS;
    mark.tyre = false;
    mark.life = 6.4;
    mark.matrix.copy(this.dummy.matrix);
  }

  /** Join consecutive contacts under each rear hub. Reset at lift-off,
   * dismount or teleport so a jump never leaves a line across the gap. */
  wheels(slot: number, x: number, z: number, yaw: number, sliding: boolean): void {
    const dx = Math.sin(yaw), dz = Math.cos(yaw);
    for (let i = 0; i < 2; i++) {
      const prev = this.rubber[slot * 2 + i];
      if (!sliding) {
        prev.x = NaN;
        continue;
      }
      const side = i ? .92 : -.92, u = x - dx * 1.27 + dz * side, v = z - dz * 1.27 - dx * side;
      const len = Math.hypot(u - prev.x, v - prev.z);
      if (len < .24) continue;
      const y = ground(u, v);
      if (len <= 3.5 && Math.abs(y - prev.y) < 1.2) {
        const mx = (u + prev.x) * .5, mz = (v + prev.z) * .5;
        this.orient(steep(mx, mz, this.slope), Math.atan2(u - prev.x, v - prev.z));
        this.dummy.position.set(mx, ground(mx, mz) + .035, mz);
        this.dummy.scale.set(.31, Math.hypot(len, y - prev.y) + .023, 1);
        this.dummy.updateMatrix();
        const mark = this.prints[this.next];
        this.next = (this.next + 1) % TRACKS;
        mark.tyre = true;
        mark.life = 5;
        mark.matrix.copy(this.dummy.matrix);
      }
      prev.set(u, y, v);
    }
  }

  chassis(x: number, y: number, z: number, yaw: number, gap: number): void {
    if (gap > 1.5) return;
    this.orient(steep(x, z, this.slope), yaw);
    this.dummy.position.set(x, y - gap + .04, z);
    this.dummy.scale.set(3.2, 5.75, 1);
    this.dummy.updateMatrix();
    this.add(this.dummy.matrix, -.77 / (1 + gap * 2.3));
  }

  /** Everything laid down goes along when the numbers of the place jump (see Globe). */
  shift(dx: number, dz: number): void {
    for (const m of this.prints) (m.matrix.elements[12] += dx), (m.matrix.elements[14] += dz);
    for (const v of this.rubber) (v.x += dx), (v.z += dz);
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
