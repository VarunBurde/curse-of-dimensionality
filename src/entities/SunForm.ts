import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type At = [number, number, number];
const ROOT = new THREE.Color(0xa84e06),
  TIP = new THREE.Color(0xffc648);

/** One lock of hair, broad and flat, that follows a bent line to a point. In metres, as the costume is bound. */
function lock(line: At[], wide: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(line.map((p) => new THREE.Vector3(...p)), false, 'centripetal'),
    n = 14,
    m = 10,
    pos: number[] = [],
    hue: number[] = [],
    sway: number[] = [],
    idx: number[] = [],
    p = new THREE.Vector3(),
    t = new THREE.Vector3(),
    side = new THREE.Vector3(),
    up = new THREE.Vector3(),
    c = new THREE.Color();
  for (let i = 0; i <= n; i++) {
    const u = i / n,
      // swells a little out of the head, then runs to a point
      w = wide * (0.85 + 0.75 * u) * (1 - u) ** 0.9 + 0.0008;
    curve.getPoint(u, p);
    curve.getTangent(u, t);
    side.set(1, 0, 0).addScaledVector(t, -t.x).normalize();
    up.crossVectors(t, side);
    for (let j = 0; j < m; j++) {
      const a = (j / m) * Math.PI * 2,
        x = Math.cos(a) * w,
        y = Math.sin(a) * w * 0.55;
      pos.push(p.x + side.x * x + up.x * y, p.y + side.y * x + up.y * y, p.z + side.z * x + up.z * y);
      c.copy(ROOT).lerp(TIP, Math.min(1, u * 1.15) * (j % 5 ? 1 : 0.6)).toArray(hue, hue.length);
      sway.push(u * u);
      if (i) idx.push((i - 1) * m + j, i * m + j, (i - 1) * m + ((j + 1) % m), (i - 1) * m + ((j + 1) % m), i * m + j, i * m + ((j + 1) % m));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(hue, 3));
  g.setAttribute('sway', new THREE.Float32BufferAttribute(sway, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
/** Hair the wind of its own heat has swept up and back: a crest along the middle, and eight locks to a side. */
export function mane(): THREE.BufferGeometry {
  const parts = [
    lock([[0.006, 1.585, 0.052], [0.014, 1.66, 0.05], [0.012, 1.735, 0], [-0.006, 1.8, -0.08]], 0.027),
    lock([[-0.012, 1.6, 0.01], [-0.02, 1.7, -0.005], [-0.014, 1.81, -0.06], [0.004, 1.9, -0.155]], 0.031),
    lock([[0.004, 1.6, -0.05], [0.012, 1.71, -0.085], [0.012, 1.84, -0.15], [0, 1.955, -0.25]], 0.036),
    lock([[0, 1.58, -0.1], [-0.008, 1.68, -0.155], [-0.006, 1.78, -0.235], [0.004, 1.86, -0.345]], 0.034),
    lock([[0, 1.53, -0.13], [0.006, 1.6, -0.205], [0.004, 1.67, -0.29], [0, 1.72, -0.4]], 0.032),
  ];
  // [from the middle, up, forward, how long, how far back it leans, how wide]
  for (const s of [1, -1]) for (const [x, y, z, long, back, wide] of [
    [0.034, 1.585, 0.042, 0.19, 0.45, 0.025], [0.05, 1.585, -0.005, 0.27, 0.5, 0.029], [0.052, 1.575, -0.07, 0.3, 0.72, 0.031],
    [0.082, 1.55, 0.012, 0.19, 0.66, 0.024], [0.088, 1.54, -0.05, 0.25, 0.8, 0.029], [0.07, 1.52, -0.105, 0.27, 1.05, 0.029],
    [0.096, 1.5, -0.035, 0.16, 1.05, 0.021], [0.08, 1.475, -0.095, 0.2, 1.3, 0.024],
  ]) {
    // out from the head first, then in again to a point: together they close like one flame
    const up = Math.cos(back) * long,
      off = Math.sin(back) * long;
    parts.push(lock([[s * x, y, z], [s * (x + 0.024), y + up * 0.36, z - off * 0.24], [s * (x + 0.022), y + up * 0.72, z - off * 0.6], [s * x * 0.62, y + up, z - off]], wide));
  }
  const g = mergeGeometries(parts)!;
  parts.forEach((q) => q.dispose());
  return g;
}

/** The time and strength that every shader of one traveller's form reads. */
type Clock = { uTime: { value: number }; uOn: { value: number } };

/** The costume's own cloth, with the hair turned to gold and warm light along every edge. */
function lit(cloth: THREE.MeshStandardMaterial, clock: Clock, hatted: boolean): THREE.MeshStandardMaterial {
  const m = cloth.clone();
  m.onBeforeCompile = (sh, renderer) => {
    cloth.onBeforeCompile(sh, renderer);
    Object.assign(sh.uniforms, clock);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; uniform float uOn;')
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        // (and whatever ties it, which would show dark between the locks)
        if (abs(vSurface - 4.) < .5 || ${hatted ? 'false' : '(abs(vSurface - 1.5) > .9 && (vCut.y > 157. || (vCut.y > 150. && (vCut.z < -2. || dot(diffuseColor.rgb, vec3(1.)) < .25))))'}) {
          vec3 gold = mix(vec3(.47, .13, .008), vec3(.95, .46, .055), smoothstep(140., 166., vCut.y));
          diffuseColor.rgb = mix(diffuseColor.rgb, gold, uOn);
          totalEmissiveRadiance += gold * .16 * uOn;
        } else if (abs(vSurface - 1.) < .5) totalEmissiveRadiance += vec3(.36, .16, .02) * uOn;`)
      .replace('#include <opaque_fragment>', `
        float warm = 1. - saturate(abs(dot(normal, normalize(vViewPosition))));
        outgoingLight = mix(outgoingLight, outgoingLight * vec3(1.16, 1.02, .84), uOn);
        outgoingLight += vec3(1., .5, .12) * warm * warm * warm * (.85 + .15 * sin(uTime * 5. - vCut.y * .09)) * uOn;
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `sunlit${hatted}`;
  return m;
}
function hot(clock: Clock): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide, emissive: 0xd07a10, emissiveIntensity: 0.14 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, clock);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float sway; uniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed += sway * vec3(.02 * sin(uTime * 5. + position.y * 24.), .016 * sin(uTime * 7. + position.x * 40.), .014 * sin(uTime * 6. + position.x * 30.));`);
    // (a tip finer than a pixel can catch no light at all, and would show as a dark speck)
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = max(outgoingLight, max(vColor.rgb, vec3(.3, .1, .01)) * .5);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'sun-hair';
  return m;
}

/** A sheet that always faces whoever looks, set a little behind the body it belongs to. It stands along the body's own upright, so it
 * leans and lies down as the body does. */
const SHEET = /* glsl */ `
  uniform vec2 uSize; uniform float uBack; varying vec2 vAt;
  void main() {
    vAt = uv * 2.0 - 1.0;
    vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    vec3 up = (modelViewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
    float size = max(length(up), 1e-4), flat_ = length(up.xy) / size;
    vec2 y = flat_ > 0.02 ? normalize(up.xy) : vec2(0.0, 1.0), x = vec2(y.y, -y.x);
    c.xy += size * (x * vAt.x * uSize.x + y * vAt.y * mix(uSize.x, uSize.y, flat_));
    // (only its depth is further off: its place on the glass is the body's own)
    vec4 at = projectionMatrix * c, far = projectionMatrix * (c - vec4(0.0, 0.0, uBack * size, 0.0));
    gl_Position = vec4(at.xy, far.z / far.w * at.w, at.w);
  }`;
const NOISE = /* glsl */ `
  float n1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float no(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(n1(i), n1(i + vec2(1.0, 0.0)), f.x), mix(n1(i + vec2(0.0, 1.0)), n1(i + vec2(1.0, 1.0)), f.x), f.y); }`;
/** Flame that rises round the whole body: broad at the hips, licking to points over the head, and with no edge anywhere. */
const FLAME = /* glsl */ `
  uniform float uTime; uniform float uOn; varying vec2 vAt; ${NOISE}
  void main() {
    float y = vAt.y * 0.5 + 0.5, x = abs(vAt.x);
    float big = no(vec2(vAt.x * 3.0 + 9.0, y * 2.6 - uTime * 1.9)), small = no(vec2(vAt.x * 8.0 + 30.0, y * 6.5 - uTime * 3.7));
    float lick = big * 0.6 + small * 0.4;
    // how wide the fire is at this height: broad at the hips, a point far over the head
    float wide = 0.6 * smoothstep(-0.12, 0.3, y) * pow(max(0.0, 1.0 - y), 0.55) + 0.05;
    // the tongues eat into it from outside, more the higher they are
    float d = x / wide + (lick - 0.5) * mix(0.9, 2.4, y);
    float body = 1.0 - smoothstep(0.3, 1.0, d), core = 1.0 - smoothstep(0.1, 0.72, d);
    float a = clamp(body * 0.46 + core * lick * 0.34, 0.0, 1.0) * smoothstep(0.1, 0.36, y) * (1.0 - smoothstep(0.7, 0.98, y)) * (1.0 - smoothstep(0.82, 1.0, x)) * uOn;
    vec3 c = mix(vec3(1.0, 0.26, 0.02), vec3(1.0, 0.6, 0.13), clamp(core * 0.8 + small * 0.25, 0.0, 1.0));
    gl_FragColor = vec4(c * a * 0.9, a * 0.8);
  }`;
/** The disc behind the head, as the old sculptors cut it: a fine ring, and rays that are long and short by turns. */
const DISC = /* glsl */ `
  uniform float uTime; uniform float uOn; varying vec2 vAt;
  void main() {
    float r = length(vAt), a = atan(vAt.x, vAt.y) / 6.2831853 * 16.0 + uTime * 0.12;
    float px = max(fwidth(r), 1e-4) * 1.2;
    float ring = 1.0 - smoothstep(0.012, 0.012 + px, abs(r - 0.6));
    ring = max(ring, 0.55 * (1.0 - smoothstep(0.004, 0.004 + px, abs(r - 0.54))));
    float odd = mod(floor(a + 0.5), 2.0), u = clamp((r - 0.65) / mix(0.31, 0.2, odd), 0.0, 1.0);
    float off = abs(fract(a + 0.5) - 0.5) / 16.0 * 6.2831853 * r;
    float ray = (1.0 - smoothstep(0.0, px, off - mix(0.036, 0.022, odd) * (1.0 - u))) * step(0.65, r) * (1.0 - step(1.0, u));
    float glow = 0.12 * (1.0 - smoothstep(0.0, 0.62, r));
    float k = clamp(max(ring, ray) * 0.95 + glow, 0.0, 1.0) * uOn;
    gl_FragColor = vec4(vec3(1.0, 0.58, 0.13) * k, k * 0.92);
  }`;
const sheet = (fragmentShader: string, clock: Clock, size: [number, number], back: number): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> => {
  const m = new THREE.Mesh(shared!.plane, new THREE.ShaderMaterial({
    vertexShader: SHEET, fragmentShader, uniforms: { ...clock, uSize: { value: new THREE.Vector2(...size) }, uBack: { value: back } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true,
  }));
  m.frustumCulled = false; // (it is not where its corners say)
  return m;
};

let shared: { mane: THREE.BufferGeometry; plane: THREE.BufferGeometry } | undefined;

/** What Sūrya form looks like on a body: its own hair gone to gold and swept up, light along its edges, the disc behind the head, and fire
 * rising round all of it. */
export class SunForm {
  private clock: Clock = { uTime: { value: 0 }, uOn: { value: 0 } };
  private fire: Clock = { uTime: this.clock.uTime, uOn: { value: 0 } };
  private hair: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private halo: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private flame: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private crown = new THREE.Group();
  private cloth: THREE.Material | THREE.Material[];
  private sunlit: THREE.MeshStandardMaterial;
  private on = 0;

  /** `hatted`: under a hat the hair only turns to gold. */
  constructor(body: THREE.Group, private costume: THREE.SkinnedMesh, height: number, private hatted = false) {
    shared ??= { mane: mane(), plane: new THREE.PlaneGeometry(1, 1) };
    this.cloth = costume.material;
    this.sunlit = lit(costume.material as THREE.MeshStandardMaterial, this.clock, hatted);
    this.hair = new THREE.Mesh(shared.mane, hot(this.clock));
    this.hair.castShadow = true;
    this.halo = sheet(DISC, this.clock, [0.42, 0.42], 0.24);
    this.halo.position.set(0, 1.52, -0.03);
    this.crown.add(this.hair, this.halo);
    const at = costume.skeleton.bones.findIndex((b) => b.name === 'mixamorigHead');
    if (at >= 0) {
      // built where the costume is bound, and carried by the head from there
      this.crown.matrixAutoUpdate = false;
      this.crown.matrix.copy(costume.skeleton.boneInverses[at]).multiply(costume.bindMatrix);
      costume.skeleton.bones[at].add(this.crown);
    }
    this.flame = sheet(FLAME, this.fire, [0.95, 1.42], 0.42);
    this.flame.position.y = 1.2;
    const root = new THREE.Group();
    root.scale.setScalar(height / 1.72);
    root.add(this.flame);
    body.add(root);
    this.show();
  }
  private show(): void {
    const on = this.on > 0.01;
    this.crown.visible = this.flame.visible = on;
    this.hair.visible = !this.hatted;
    this.costume.material = on ? this.sunlit : this.cloth;
  }
  /** `calm`: the picture holds still for whoever has asked it to. */
  update(on: boolean, dt: number, calm: boolean, flying: boolean): void {
    if (!on && !this.on) return;
    this.on = calm ? +on : Math.min(1, Math.max(0, this.on + dt * (on ? 3.5 : -2.5)));
    this.clock.uTime.value += calm ? dt * 0.15 : dt;
    const u = this.on;
    this.clock.uOn.value = u;
    // it flares as it takes, and settles
    this.fire.uOn.value = u * (calm ? 0.6 : 1 + 0.7 * Math.sin(u * Math.PI)) * (flying ? 0.75 : 1);
    // the locks rise out of the head they lie in
    const k = Math.max(0.001, 0.6 + 0.4 * u * (calm ? 1 : 1 + 0.4 * Math.sin(u * Math.PI)));
    this.hair.scale.setScalar(k);
    this.hair.position.set(0, 1.5 * (1 - k), -0.035 * (1 - k));
    this.show();
  }
  dispose(): void {
    this.costume.material = this.cloth;
    this.crown.removeFromParent();
    this.flame.parent?.removeFromParent();
    for (const m of [this.hair, this.halo, this.flame]) m.material.dispose();
    this.sunlit.dispose();
  }
}
