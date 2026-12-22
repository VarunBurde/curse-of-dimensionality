import * as THREE from 'three';
import { CLAP, SOUND, W_METRES } from '../../../core/FourDirections';

const POOL = 6, REACH = 16;

/** Claps spreading over the ground, seen at your own W: a bright front, and behind it the tail that waves leave in
 * an even number of directions. The shader works out `tail` (FourDirections) at every point. */
export class ClapWaves {
  readonly group = new THREE.Group();
  private discs: { mesh: THREE.Mesh; age: { value: number }; off: { value: number }; w: number }[] = [];
  private next = 0;

  constructor() {
    const geo = new THREE.CircleGeometry(REACH, 96);
    for (let i = 0; i < POOL; i++) {
      const age = { value: 99 }, off = { value: 0 };
      const mesh = new THREE.Mesh(
        geo,
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: { uAge: age, uOff: off, uTint: { value: new THREE.Color(0xa78bfa) } },
          vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: `
            varying vec2 vP; uniform float uAge; uniform float uOff; uniform vec3 uTint;
            void main() {
              float d = length(vP), r = sqrt(d * d + uOff * uOff), s = uAge - r / ${SOUND.toFixed(1)};
              if (s < 0.0) discard;
              float p = 2.0 * r / ${SOUND.toFixed(1)}, c = ${CLAP.toFixed(3)};
              float loud = s <= c ? 1.0 : pow(c * (c + p) / (s * (s + p)), 1.5);
              float front = 1.0 - smoothstep(0.0, 0.09, s);
              float a = (0.55 * sqrt(loud) + 0.4 * front) * exp(-r / 9.0) * (1.0 - smoothstep(${(REACH * 0.7).toFixed(1)}, ${REACH.toFixed(1)}, d));
              if (a < 0.012) discard;
              gl_FragColor = vec4(mix(uTint, vec3(1.0, 0.93, 0.7), max(front, loud * loud)), a);
              #include <tonemapping_fragment>
              #include <colorspace_fragment>
            }`,
        })
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = 0.06 + i * 0.004;
      mesh.renderOrder = 3;
      mesh.visible = false;
      this.group.add(mesh);
      this.discs.push({ mesh, age, off, w: 0 });
    }
  }

  clap(x: number, z: number, w: number, tint: number): void {
    const d = this.discs[this.next];
    this.next = (this.next + 1) % POOL;
    d.mesh.position.x = x;
    d.mesh.position.z = z;
    d.w = w;
    d.age.value = 0;
    ((d.mesh.material as THREE.ShaderMaterial).uniforms.uTint.value as THREE.Color).setHex(tint);
  }

  update(dt: number, myW: number): void {
    for (const d of this.discs) {
      d.age.value += dt;
      d.off.value = (d.w - myW) * W_METRES;
      d.mesh.visible = d.age.value < 6;
    }
  }
}
