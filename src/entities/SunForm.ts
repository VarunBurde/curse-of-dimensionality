import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** The middle of the head as the costume is bound, in metres, and how far the hair stands from it. */
const HEAD = new THREE.Vector3(0, 1.485, -0.035);
const R = 0.108;
const ROOT = new THREE.Color(0xb8560a),
  TIP = new THREE.Color(0xffc648);

/** One lock: a cone, bent as it rises, dark at the root. `a` round the head from the brow, `b` up from the ears. */
function lock(a: number, b: number, long: number, thick: number): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(thick, long, 7, 7).translate(0, long / 2, 0).toNonIndexed(),
    p = g.attributes.position,
    out = new THREE.Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)),
    turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), out),
    v = new THREE.Vector3(),
    c = new THREE.Color(),
    hue = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const u = Math.max(0, v.y / long); // (rounding can put the root a hair below 0, and its colour would be NaN)
    v.x *= 1.5; // (flat, as a flame is)
    v.applyQuaternion(turn).addScaledVector(out, R * 0.72);
    // it leaves the head sideways, and then goes up and a little back
    v.y += long * 0.75 * u * u;
    v.x -= out.x * long * 0.42 * u * u;
    v.z -= (out.z * 0.42 + 0.22) * long * u * u;
    v.add(HEAD);
    p.setXYZ(i, v.x, v.y, v.z);
    c.copy(ROOT).lerp(TIP, u ** 0.7).toArray(hue, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(hue, 3));
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return g;
}
export function mane(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // rings of locks from the ears to the crown; the brow is left free
  for (const [up, n, long, thick] of [[0.1, 9, 0.15, 0.036], [0.55, 9, 0.18, 0.044], [1, 7, 0.22, 0.048], [1.45, 3, 0.25, 0.048]] as const)
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5 * (up > 0.3 && up < 0.8 ? 1 : 0)) / n) * Math.PI * 2;
      if (up < 0.4 && Math.cos(a) > 0.45) continue;
      parts.push(lock(a, up, long * (0.86 + 0.28 * ((i * 0.618) % 1)), thick));
    }
  // under them the hair itself, turned to gold, from the brow back
  const cap = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(R * 1.06, R * 1.14, R * 1.12).rotateX(-0.42).translate(HEAD.x, HEAD.y + 0.022, HEAD.z - 0.006).toNonIndexed(),
    hue = new Float32Array(cap.attributes.position.count * 3);
  for (let i = 0; i < hue.length; i += 3) new THREE.Color(0xc9720f).toArray(hue, i);
  cap.setAttribute('color', new THREE.BufferAttribute(hue, 3));
  cap.deleteAttribute('uv');
  parts.push(cap);
  const g = mergeGeometries(parts)!;
  parts.forEach((p) => p.dispose());
  return g;
}
/** The disc of light behind a head, as the old sculptors cut it: a thin ring with small flames along its rim. */
function disc(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [new THREE.TorusGeometry(0.27, 0.0075, 6, 56).toNonIndexed(), new THREE.TorusGeometry(0.235, 0.003, 5, 56).toNonIndexed()];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    parts.push(new THREE.ConeGeometry(0.014, i % 2 ? 0.045 : 0.07, 4).scale(1, 1, 0.5).translate(0, 0.3, 0).rotateZ(a).toNonIndexed());
  }
  const g = mergeGeometries(parts)!.translate(HEAD.x, HEAD.y + 0.03, HEAD.z - 0.15);
  parts.forEach((p) => p.dispose());
  return g;
}

const flame = {
  vertexShader: /* glsl */ `
    uniform float uTime; varying vec2 vAt; varying float vRim;
    void main() {
      vAt = uv;
      vec3 p = position;
      float up = uv.y;
      p.xz *= sqrt(max(0.0, sin(min(1.0, up * 1.6 + 0.12) * 1.5708))) * (1.0 - 0.45 * up * up) * (1.0 + 0.09 * sin(uTime * 6.0 + up * 9.0 + uv.x * 18.85) * up);
      vec4 q = modelViewMatrix * vec4(p, 1.0);
      vRim = abs(dot(normalize(normalMatrix * normal), -q.xyz / max(length(q.xyz), 1e-4)));
      gl_Position = projectionMatrix * q;
    }`,
  fragmentShader: /* glsl */ `
    uniform float uTime; uniform float uOn; varying vec2 vAt; varying float vRim;
    float n1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float no(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
      vec2 w = vec2(12.0, 1.0); // (the noise closes round the body)
      return mix(mix(n1(vec2(mod(i.x, w.x), i.y)), n1(vec2(mod(i.x + 1.0, w.x), i.y)), f.x), mix(n1(vec2(mod(i.x, w.x), i.y + 1.0)), n1(vec2(mod(i.x + 1.0, w.x), i.y + 1.0)), f.x), f.y); }
    void main() {
      float t = no(vec2(vAt.x * 12.0, vAt.y * 3.0 - uTime * 2.6)) * 0.65 + no(vec2(vAt.x * 12.0 + 5.0, vAt.y * 9.0 - uTime * 4.4)) * 0.35;
      float tongue = smoothstep(0.34 + vAt.y * 0.4, 0.52 + vAt.y * 0.4, t);
      // strongest at the outline, so that the body inside stays plain to see
      // (and gone again at the very edge: fire has no edge)
      // (between corners vRim can pass 1. Never take pow() of what that leaves: one pixel that is not a number, and the bloom blacks out the screen)
      float rim = (0.22 + 0.78 * clamp(1.0 - vRim, 0.0, 1.0)) * smoothstep(0.02, 0.45, vRim);
      float a = tongue * rim * smoothstep(0.0, 0.08, vAt.y) * uOn;
      gl_FragColor = vec4(mix(vec3(1.0, 0.45, 0.08), vec3(1.0, 0.72, 0.28), t) * a, 1.0);
    }`,
};

let shared: { mane: THREE.BufferGeometry; disc: THREE.BufferGeometry; shell: THREE.BufferGeometry } | undefined;

/** What Sūrya form looks like on a body: hair that has become fire, the disc behind the head, and flame along the outline. */
export class SunForm {
  private hair: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private halo: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private shell: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private crown = new THREE.Group();
  private on = 0;
  private t = 0;

  constructor(body: THREE.Group, costume: THREE.SkinnedMesh, height: number) {
    shared ??= { mane: mane(), disc: disc(), shell: new THREE.CylinderGeometry(0.3, 0.46, 2.35, 36, 14, true).translate(0, 1.12, 0) };
    this.hair = new THREE.Mesh(shared.mane, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, emissive: 0xc8780c, emissiveIntensity: 0.3 }));
    this.halo = new THREE.Mesh(shared.disc, new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true }));
    this.shell = new THREE.Mesh(shared.shell, new THREE.ShaderMaterial({ ...flame, uniforms: { uTime: { value: 0 }, uOn: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    this.hair.castShadow = true;
    this.crown.add(this.hair, this.halo);
    const at = costume.skeleton.bones.findIndex((b) => b.name === 'mixamorigHead');
    if (at >= 0) {
      // built where the costume is bound, and carried by the head from there
      this.crown.matrixAutoUpdate = false;
      this.crown.matrix.copy(costume.skeleton.boneInverses[at]).multiply(costume.bindMatrix);
      costume.skeleton.bones[at].add(this.crown);
    }
    this.shell.scale.setScalar(height / 1.72);
    body.add(this.shell);
    this.show();
  }
  private show(): void {
    this.crown.visible = this.shell.visible = this.on > 0.01;
  }
  /** `calm`: the picture holds still for whoever has asked it to. */
  update(on: boolean, dt: number, calm: boolean, flying: boolean): void {
    if (!on && !this.on) return;
    this.on = calm ? +on : Math.min(1, Math.max(0, this.on + dt * (on ? 3.5 : -2.5)));
    this.t += calm ? dt * 0.15 : dt;
    // it springs up past its length and settles
    const u = this.on,
      grown = calm ? u : u * (1 + 0.55 * Math.sin(u * Math.PI)),
      breath = calm ? 1 : 1 + 0.035 * Math.sin(this.t * 9);
    this.hair.scale.setScalar(Math.max(0.001, 0.75 + 0.25 * grown));
    this.hair.scale.y *= breath;
    this.hair.position.copy(HEAD).multiplyScalar(1 - this.hair.scale.x);
    this.hair.position.y = HEAD.y * (1 - this.hair.scale.y);
    this.halo.material.opacity = u;
    this.shell.material.uniforms.uTime.value = this.t;
    this.shell.material.uniforms.uOn.value = u * (calm ? 0.6 : 1) * (flying ? 0.45 : 1);
    this.show();
  }
  dispose(): void {
    this.crown.removeFromParent();
    this.shell.removeFromParent();
    this.hair.material.dispose();
    this.halo.material.dispose();
    this.shell.material.dispose();
  }
}
