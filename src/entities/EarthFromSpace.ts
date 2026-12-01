import * as THREE from 'three';
import { textSprite } from '../chambers/human/WorldKit';

/**
 * HOME, seen from space: the Earth Tārā is on, far behind every world from 4D up.
 * It gets smaller the higher you climb, and spins faster: a whole day back home passes in a few
 * seconds up here (time runs differently up the ladder). A warm light on the night side is
 * Tārā's village. All textures are drawn in code (no image files), once, and shared.
 */

// Tārā's village (on land, in the northern tropics), in degrees
const HOME_LAT = 22;
const HOME_LON = 78;

let textures: { day: THREE.CanvasTexture; night: THREE.CanvasTexture; clouds: THREE.CanvasTexture } | null = null;

// ── a little 3D value noise, so the map has no seam ──
function hash(x: number, y: number, z: number): number {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function noise3(x: number, y: number, z: number): number {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const s = (t: number) => t * t * (3 - 2 * t);
  const u = s(xf), v = s(yf), w = s(zf);
  const L = (a: number, b: number, t: number) => a + (b - a) * t;
  const c = (dx: number, dy: number, dz: number) => hash(xi + dx, yi + dy, zi + dz);
  return L(
    L(L(c(0, 0, 0), c(1, 0, 0), u), L(c(0, 1, 0), c(1, 1, 0), u), v),
    L(L(c(0, 0, 1), c(1, 0, 1), u), L(c(0, 1, 1), c(1, 1, 1), u), v),
    w
  );
}
function fbm(x: number, y: number, z: number, oct = 5): number {
  let a = 0.5, f = 1, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += a * noise3(x * f, y * f, z * f);
    norm += a;
    a *= 0.5;
    f *= 2.03;
  }
  return sum / norm;
}

function makeTextures(): NonNullable<typeof textures> {
  const W = 512;
  const H = 256;
  const mk = () => {
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    return cv;
  };
  const dayCv = mk(), nightCv = mk(), cloudCv = mk();
  const day = dayCv.getContext('2d')!.createImageData(W, H);
  const night = nightCv.getContext('2d')!.createImageData(W, H);
  const cloud = cloudCv.getContext('2d')!.createImageData(W, H);
  const home = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - HOME_LAT), THREE.MathUtils.degToRad(HOME_LON));
  const p = new THREE.Vector3();
  for (let j = 0; j < H; j++) {
    const lat = 90 - (j + 0.5) * (180 / H);
    for (let i = 0; i < W; i++) {
      const lon = (i + 0.5) * (360 / W) - 180;
      p.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - lat), THREE.MathUtils.degToRad(lon));
      // Land: noise, plus a bump so Tārā's village is always on land
      let n = fbm(p.x * 1.6 + 7, p.y * 1.6 + 3, p.z * 1.6 + 11);
      n += Math.max(0, 0.16 - p.distanceTo(home) * 0.45);
      const k = (j * W + i) * 4;
      const polar = Math.abs(lat) > 68 + fbm(p.x * 4, p.y * 4, p.z * 4, 3) * 10;
      let r: number, g: number, b: number;
      if (polar) {
        r = 232; g = 240; b = 248;
      } else if (n > 0.53) {
        const dry = Math.abs(Math.abs(lat) - 24) < 9 ? 1 : 0;
        const tone = fbm(p.x * 6, p.y * 6, p.z * 6, 3);
        r = dry ? 170 + tone * 50 : 50 + tone * 60;
        g = dry ? 140 + tone * 40 : 110 + tone * 60;
        b = dry ? 90 + tone * 20 : 50 + tone * 30;
        // City lights on the night side (and Tārā's village, brightest)
        const lights = fbm(p.x * 22, p.y * 22, p.z * 22, 2) > 0.66 ? 160 : 0;
        night.data[k] = lights * 1.0;
        night.data[k + 1] = lights * 0.75;
        night.data[k + 2] = lights * 0.35;
        night.data[k + 3] = 255;
      } else {
        const shallow = Math.max(0, (n - 0.45) / 0.08);
        r = 12 + shallow * 30;
        g = 46 + shallow * 60;
        b = 110 + shallow * 60;
      }
      day.data[k] = r;
      day.data[k + 1] = g;
      day.data[k + 2] = b;
      day.data[k + 3] = 255;
      if (night.data[k + 3] === 0) night.data[k + 3] = 255;
      const cl = fbm(p.x * 2.4 + 31, p.y * 3.2 + 17, p.z * 2.4 + 5, 5);
      cloud.data[k] = 255;
      cloud.data[k + 1] = 255;
      cloud.data[k + 2] = 255;
      cloud.data[k + 3] = Math.max(0, Math.min(255, (cl - 0.5) * 900));
    }
  }
  dayCv.getContext('2d')!.putImageData(day, 0, 0);
  const nctx = nightCv.getContext('2d')!;
  nctx.putImageData(night, 0, 0);
  // Tārā's village: one warm, bright light
  const hx = ((HOME_LON + 180) / 360) * W;
  const hy = ((90 - HOME_LAT) / 180) * H;
  const glow = nctx.createRadialGradient(hx, hy, 0, hx, hy, 7);
  glow.addColorStop(0, 'rgba(255,230,150,1)');
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  nctx.fillStyle = glow;
  nctx.fillRect(hx - 8, hy - 8, 16, 16);
  cloudCv.getContext('2d')!.putImageData(cloud, 0, 0);
  const tex = (cv: HTMLCanvasElement) => {
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    return t;
  };
  return { day: tex(dayCv), night: tex(nightCv), clouds: tex(cloudCv) };
}

const EARTH_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vN = normalize(mat3(modelMatrix) * normal);
    vView = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const EARTH_FRAG = /* glsl */ `
  uniform sampler2D uDay;
  uniform sampler2D uNight;
  uniform sampler2D uClouds;
  uniform vec3 uSun;
  uniform float uCloudShift;
  uniform float uBright;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vView;
  void main() {
    vec3 n = normalize(vN);
    float lit = dot(n, normalize(uSun));
    float day = smoothstep(-0.12, 0.25, lit);
    vec3 col = texture2D(uDay, vUv).rgb * (0.06 + 0.94 * day);
    float c = texture2D(uClouds, vUv + vec2(uCloudShift, 0.0)).a;
    col = mix(col, vec3(1.0) * (0.08 + 0.9 * day), c * 0.85);
    vec3 lights = texture2D(uNight, vUv).rgb * (1.0 - day) * (1.0 - c * 0.7);
    col += lights * 1.4;
    float rim = pow(1.0 - max(dot(n, normalize(vView)), 0.0), 3.0);
    col += vec3(0.35, 0.6, 1.0) * rim * (0.25 + 0.9 * max(lit + 0.3, 0.0));
    gl_FragColor = vec4(col * uBright, 1.0);
  }
`;

const ATMO_FRAG = /* glsl */ `
  uniform vec3 uSun;
  uniform float uBright;
  varying vec3 vN;
  varying vec3 vView;
  varying vec2 vUv;
  void main() {
    vec3 n = normalize(vN);
    float rim = pow(1.0 - abs(dot(n, normalize(vView))), 2.4);
    float lit = 0.35 + 0.65 * max(dot(n, normalize(uSun)) + 0.25, 0.0);
    gl_FragColor = vec4(vec3(0.35, 0.62, 1.0) * rim * lit * uBright, rim * lit * uBright);
  }
`;

export interface EarthOptions {
  /** Seconds for one day back home (it races as you climb). */
  dayLength: number;
  /** "HOME · TĀRĀ IS 15". */
  label?: string;
  /** Glowing (bloom-heavy) worlds: draw it dimmer so it stays a blue marble, not a white blob. */
  neon?: boolean;
}

export class EarthFromSpace {
  readonly group = new THREE.Group();
  private earth: THREE.Mesh;
  private atmo: THREE.Mesh;
  private moon: THREE.Mesh;
  private label: THREE.Sprite | null = null;
  private mat: THREE.ShaderMaterial;
  private atmoMat: THREE.ShaderMaterial;
  private spin = 0;
  private cloudShift = 0;
  private radius = 1;

  constructor(private opts: EarthOptions) {
    textures ??= makeTextures();
    const sun = new THREE.Vector3(-1, 0.35, 0.6).normalize();
    this.mat = new THREE.ShaderMaterial({
      vertexShader: EARTH_VERT,
      fragmentShader: EARTH_FRAG,
      uniforms: {
        uDay: { value: textures.day },
        uNight: { value: textures.night },
        uClouds: { value: textures.clouds },
        uSun: { value: sun },
        uCloudShift: { value: 0 },
        uBright: { value: opts.neon ? 0.34 : 1 },
      },
      fog: false,
    });
    this.earth = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), this.mat);
    this.earth.rotation.z = 0.41; // Earth's tilt
    this.atmoMat = new THREE.ShaderMaterial({
      vertexShader: EARTH_VERT,
      fragmentShader: ATMO_FRAG,
      uniforms: { uSun: { value: sun }, uBright: { value: opts.neon ? 0.4 : 1 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      fog: false,
    });
    this.atmo = new THREE.Mesh(new THREE.SphereGeometry(1.08, 48, 32), this.atmoMat);
    this.moon = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 24, 16),
      new THREE.MeshBasicMaterial({ color: opts.neon ? 0x3a3d44 : 0x9ca0aa, fog: false })
    );
    this.group.add(this.earth, this.atmo, this.moon);
    if (opts.label) {
      this.label = textSprite(opts.label, '#bfdbfe', 4.2);
      this.group.add(this.label);
    }
    this.group.renderOrder = -1;
  }

  /** Stand it in the sky: `ndcX/Y` where on screen, `heightFraction` of the view it fills. */
  place(camera: THREE.PerspectiveCamera, ndcX: number, ndcY: number, distance: number, heightFraction: number): void {
    camera.updateMatrixWorld();
    const p = new THREE.Vector3(ndcX, ndcY, 0.5).unproject(camera);
    const dir = p.sub(camera.position).normalize();
    this.group.position.copy(camera.position).addScaledVector(dir, distance);
    const visibleHeight = 2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    this.radius = (visibleHeight * heightFraction) / 2;
    this.earth.scale.setScalar(this.radius);
    this.atmo.scale.setScalar(this.radius);
    this.moon.scale.setScalar(this.radius);
    if (this.label) {
      const s = Math.max(this.radius * 1.9, visibleHeight * 0.13); // readable even when Earth is a dot
      this.label.scale.set(s, s * (this.label.scale.y / this.label.scale.x), 1);
      this.label.position.set(0, -this.radius * 1.35 - s * 0.12, 0);
    }
  }

  update(dt: number): void {
    this.spin += (dt * Math.PI * 2) / Math.max(0.2, this.opts.dayLength);
    this.earth.rotation.y = this.spin;
    this.cloudShift += dt * 0.004;
    this.mat.uniforms.uCloudShift.value = this.cloudShift;
    // The Moon goes round once every ~27 days back home
    const a = this.spin / 27.3 + 1.2;
    this.moon.position.set(Math.cos(a) * this.radius * 3.2, Math.sin(a) * this.radius * 0.5, Math.sin(a) * this.radius * 3.2);
  }

  dispose(): void {
    this.earth.geometry.dispose();
    this.atmo.geometry.dispose();
    this.moon.geometry.dispose();
    this.mat.dispose();
    this.atmoMat.dispose();
    (this.moon.material as THREE.Material).dispose();
    if (this.label) {
      this.label.material.map?.dispose();
      this.label.material.dispose();
    }
    // (the Earth's textures are shared and kept)
  }
}
