import * as THREE from 'three';
import { randomStream } from '../core/roads/Crossing';

/** The air stands in a box this wide round the eye (it divides the way round the world, so the seam does not show). */
const BOX = 40;
/** How plainly the air is seen at `v` metres a second. */
export const streaks = (v: number, lift: number): number =>
  0.08 * THREE.MathUtils.smoothstep(v, 24, 45) + 0.52 * THREE.MathUtils.smoothstep(v, 95, 215) + 0.35 * lift;
/**
 * Very fast, the air itself is seen: a few pale streaks that stand still in the world while the eye goes through them. They
 * keep to the edges of the picture: barely there from about 100 km/h, and plain only above 350. One draw.
 */
export class Slipstream {
  private mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private way = new THREE.Vector3();
  constructor(scene: THREE.Scene) {
    const g = new THREE.InstancedBufferGeometry(),
      rand = randomStream(4417),
      n = matchMedia('(pointer: coarse)').matches ? 140 : 260,
      seed = new Float32Array(n * 4);
    for (let i = 0; i < seed.length; i++) seed[i] = rand();
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.instanceCount = n;
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: { uWay: { value: this.way }, uShow: { value: 0 }, uTint: { value: new THREE.Color(0xfff4e2) } },
        vertexShader: /* glsl */ `
          attribute vec4 seed; uniform vec3 uWay; uniform float uShow; varying float vA; varying vec2 vUv;
          void main(){
            vec3 rel = mod(seed.xyz * ${BOX}. - cameraPosition, ${BOX}.) - ${BOX / 2}.;
            // (as long as the way gone while a shutter is open)
            vec3 a = mat3(viewMatrix) * (rel - uWay * .5), b = mat3(viewMatrix) * (rel + uWay * .5);
            vec3 mid = mix(a, b, position.y), across = cross(b - a, mid);
            across /= max(length(across), 1e-4);
            float d = length(mid);
            mid += across * position.x * (.009 + .0019 * d);
            gl_Position = projectionMatrix * vec4(mid, 1.);
            vec2 at = gl_Position.xy / max(.01, gl_Position.w);
            vA = uShow * (.35 + .65 * seed.w) * smoothstep(.5, 1.05, length(at)) * smoothstep(3., 6., d) * (1. - smoothstep(13., 20., d));
            // (behind the glass, or half behind it: not at all)
            if (max(a.z, b.z) > -.6) { vA = 0.; gl_Position = vec4(2., 2., 2., 1.); }
            vUv = position.xy;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uTint; varying float vA; varying vec2 vUv;
          void main(){
            float a = vA * (1. - vUv.x * vUv.x) * smoothstep(0., .35, vUv.y) * (1. - smoothstep(.65, 1., vUv.y));
            if (a < .004) discard;
            gl_FragColor = vec4(uTint, a);
          }`,
      })
    );
    this.mesh.name = 'Slipstream';
    this.mesh.frustumCulled = this.mesh.visible = false;
    this.mesh.renderOrder = 7;
    scene.add(this.mesh);
  }
  /** `lift`: 0 to 1, a second wind. `light`: how bright the air is. */
  update(vx: number, vy: number, vz: number, lift: number, light: number, calm: boolean): void {
    const v = Math.hypot(vx, vy, vz),
      show = calm ? 0 : streaks(v, lift);
    this.mesh.visible = show > 0.01 && v > 20;
    if (!this.mesh.visible) return;
    const u = this.mesh.material.uniforms;
    this.way.set(vx, vy, vz).multiplyScalar(0.026);
    u.uShow.value = Math.min(0.85, show);
    (u.uTint.value as THREE.Color).setRGB(0.95 + 0.4 * lift, 0.93 + 0.12 * lift, 0.9 - 0.3 * lift).multiplyScalar(0.35 + 0.65 * light);
  }
  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
