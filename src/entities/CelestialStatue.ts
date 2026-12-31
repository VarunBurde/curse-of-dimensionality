import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { whenSeen } from '../render/Unseen';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/**
 * The Watchers as colossal ancient statues standing in the sky behind each world (the
 * "Celestials" look): real 3D scans of temple and museum sculptures (see
 * public/assets/statues/manifest.json and CREDITS.md), given a golden glowing outline, a
 * radiance behind them, and clouds at their feet.
 */

export type StatueId = 'shiva' | 'vishnu' | 'hanuman' | 'krishna' | 'brahma' | 'ananta';

const cache = new Map<StatueId, Promise<THREE.Object3D>>();
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

export function loadStatue(id: StatueId): Promise<THREE.Object3D> {
  return new Promise((done) => whenSeen(() => done(fetchStatue(id))));
}
function fetchStatue(id: StatueId): Promise<THREE.Object3D> {
  if (!cache.has(id)) {
    cache.set(
      id,
      loader.loadAsync(`${import.meta.env.BASE_URL}assets/statues/${id}.glb`).then((g) => g.scene)
    );
  }
  return cache.get(id)!.then((scene) => scene.clone(true));
}

/** Fresnel shell: a thin golden glow around the statue's silhouette. */
function rimMaterial(color: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    fog: false,
    uniforms: { uColor: { value: new THREE.Color(color) }, uTime: { value: 0 }, uStrength: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying float vH;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        vH = wp.y;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vN; varying vec3 vV; varying float vH;
      uniform vec3 uColor; uniform float uTime; uniform float uStrength;
      void main() {
        float rim = pow(max(0.0, 1.0 - abs(dot(normalize(vN), normalize(vV)))), 3.0);
        float pulse = 0.85 + 0.15 * sin(uTime * 1.3 + vH * 0.15);
        gl_FragColor = vec4(uColor * rim * pulse * uStrength, 1.0);
      }`,
  });
}

/**
 * The cosmic form (Viśvarūpa: "in Your body I see all the worlds", Bhagavad Gītā 11): the
 * sculpture's body is deep space full of slowly drifting nebulae and twinkling stars, still shaded
 * so its form reads, with a glowing rim.
 */
function cosmicMaterial(glow: number, size: number, opts: { alpha: number; bright: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: opts.alpha < 1,
    depthWrite: true,
    fog: false,
    uniforms: {
      uGlow: { value: new THREE.Color(glow) },
      uTime: { value: 0 },
      uInv: { value: 1 / Math.max(1e-6, size) },
      uAlpha: { value: opts.alpha },
      uBright: { value: opts.bright },
      uLight: { value: new THREE.Vector3(-0.4, 0.7, 0.6).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz);
        vP = position;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vN; varying vec3 vV; varying vec3 vP;
      uniform vec3 uGlow; uniform float uTime; uniform float uInv; uniform float uAlpha; uniform float uBright; uniform vec3 uLight;
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise(vec3 x) {
        vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.07; a *= 0.5; } return s; }
      void main() {
        vec3 p = vP * uInv;                       // the body's own space (the galaxies move with it)
        float n1 = fbm(p * 3.0 + vec3(0.0, uTime * 0.025, 0.0));
        float n2 = fbm(p * 5.5 - vec3(uTime * 0.018, 0.0, uTime * 0.01));
        vec3 col = vec3(0.015, 0.012, 0.05);       // deep space
        col += vec3(0.42, 0.14, 0.7) * smoothstep(0.42, 0.78, n1);   // violet nebula
        col += vec3(0.06, 0.42, 0.8) * smoothstep(0.5, 0.85, n2) * 0.8; // blue nebula
        col += vec3(1.0, 0.62, 0.22) * smoothstep(0.7, 0.95, n1 * n2 * 1.6) * 0.6; // golden clouds
        // Stars
        vec3 sp = p * 70.0; vec3 cell = floor(sp); vec3 f = fract(sp) - 0.5;
        float h = hash(cell);
        float star = step(0.972, h) * smoothstep(0.32, 0.0, length(f)) * (0.55 + 0.45 * sin(uTime * 2.4 + h * 60.0));
        col += vec3(1.0, 0.96, 0.88) * star * 1.6;
        // Keep the sculpted form readable
        vec3 nn = normalize(vN);
        float lit = 0.4 + 0.6 * max(dot(nn, uLight), 0.0);
        col *= lit;
        float rim = pow(max(0.0, 1.0 - abs(dot(nn, normalize(vV)))), 2.4);
        col += uGlow * rim * 0.9;
        gl_FragColor = vec4(col * uBright, uAlpha);
      }`,
  });
}

/**
 * The daylit form: a colossus of weathered stone, as far off as the mountains. The air between turns
 * it the haze's colour, thickest at its feet, so it stands in the landscape instead of over it.
 */
function hazeMaterial(haze: THREE.Color, feet: { value: number }, height: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    fog: false,
    uniforms: { uHaze: { value: haze }, uFeet: feet, uHeight: height, uSun: { value: new THREE.Vector3(-0.48, 0.5, 0.35).normalize() } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vW;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * normal);
        vW = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vN; varying vec3 vW;
      uniform vec3 uHaze; uniform vec3 uSun; uniform float uFeet; uniform float uHeight;
      float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      float noise(vec3 x) {
        vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
        float up = clamp((vW.y - uFeet) / uHeight, 0.0, 1.0);
        float worn = noise(vW * 0.55) * 0.6 + noise(vW * vec3(1.9, 0.5, 1.9)) * 0.4; // rain runs down the stone
        vec3 stone = vec3(0.4, 0.35, 0.29) * (0.7 + 0.55 * worn);
        vec3 c = stone * (0.38 + 1.15 * max(dot(n, uSun), 0.0) + 0.2 * max(n.y, 0.0));
        c += vec3(0.3, 0.22, 0.11) * pow(max(0.0, 1.0 - abs(dot(n, v))), 4.0) * step(0.0, n.y + 0.4) * 0.5;
        c = mix(c, uHaze * 0.42, mix(0.9, 0.42, smoothstep(0.05, 0.75, up))); // (well under the bloom threshold)
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
}

function radianceTexture(): THREE.CanvasTexture {
  const S = 512;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const c = canvas.getContext('2d')!;
  const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,240,200,0.95)');
  g.addColorStop(0.25, 'rgba(255,200,110,0.45)');
  g.addColorStop(0.6, 'rgba(255,170,80,0.12)');
  g.addColorStop(1, 'rgba(255,160,60,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, S, S);
  c.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const len = S * (0.32 + 0.16 * ((i * 7) % 5) / 5);
    const grad = c.createLinearGradient(S / 2, S / 2, S / 2 + Math.cos(a) * len, S / 2 + Math.sin(a) * len);
    grad.addColorStop(0, 'rgba(255,230,170,0.35)');
    grad.addColorStop(1, 'rgba(255,200,120,0)');
    c.strokeStyle = grad;
    c.lineWidth = i % 2 ? 3 : 7;
    c.beginPath();
    c.moveTo(S / 2, S / 2);
    c.lineTo(S / 2 + Math.cos(a) * len, S / 2 + Math.sin(a) * len);
    c.stroke();
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function cloudTexture(): THREE.CanvasTexture {
  const S = 256;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const c = canvas.getContext('2d')!;
  for (let i = 0; i < 26; i++) {
    const x = S * (0.15 + Math.random() * 0.7);
    const y = S * (0.35 + Math.random() * 0.3);
    const r = S * (0.12 + Math.random() * 0.16);
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,244,225,0.22)');
    g.addColorStop(1, 'rgba(255,244,225,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, S, S);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface StatueOptions {
  /** Glow colour of the outline and radiance. */
  glow?: number;
  /** Grow and shrink slowly (Hanumān's aṇimā / mahimā). */
  breathe?: boolean;
  /** How strongly the statue lights itself (dark neon worlds need more). */
  selfLight?: number;
  /** A second statue standing just behind (e.g. Ananta's hoods sheltering Viṣṇu). */
  companion?: StatueId;
  /** Dark neon worlds bloom strongly: soften the halo and clouds there. */
  neon?: boolean;
  /** The cosmic form: a body of stars and nebulae, colossal, with a turning halo of stars. */
  cosmic?: boolean;
  /** Cosmic form in a daylit sky: a stone colossus in haze of this colour instead. */
  daylight?: THREE.Color;
  /** Cosmic form brightness (e.g. dimmer behind a being's puzzle so the puzzle reads). */
  dim?: number;
}

export class CelestialStatue {
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  private rimMats: THREE.ShaderMaterial[] = [];
  private cosmicMats: THREE.ShaderMaterial[] = [];
  private dayMat?: THREE.ShaderMaterial;
  private feet = { value: 0 };
  private tall = { value: 1 };
  private starRing: THREE.Points | null = null;
  private radiance: THREE.Sprite;
  private baseScale = 1;
  private ready = false;
  private disposed = false;

  constructor(
    private id: StatueId,
    private options: StatueOptions = {}
  ) {
    this.group.add(this.body);
    this.radiance = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: radianceTexture(),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
        opacity: 0,
      })
    );
    this.radiance.renderOrder = -6;
    this.group.add(this.radiance);
  }

  /**
   * Stand the statue far away in the world, where the camera currently sees screen point
   * (ndcX, ndcY), `heightFraction` of the screen tall, facing the camera.
   */
  async place(camera: THREE.PerspectiveCamera, ndcX: number, ndcY: number, distance: number, heightFraction: number): Promise<void> {
    camera.updateMatrixWorld();
    const p = new THREE.Vector3(ndcX, ndcY, 0.5).unproject(camera);
    const dir = p.sub(camera.position).normalize();
    const centre = camera.position.clone().addScaledVector(dir, distance);
    const visibleHeight = 2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const height = visibleHeight * heightFraction;

    const model = await loadStatue(this.id);
    if (this.disposed) return;
    const companion = this.options.companion ? await loadStatue(this.options.companion) : null;
    if (this.disposed) return;

    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const s = height / Math.max(1e-6, size.y);
    model.scale.setScalar(s);
    model.position.set(0, -height / 2, 0); // base at y=0 in the file: centre it vertically
    this.dress(model, size.y);
    this.body.add(model);

    if (companion) {
      const cbox = new THREE.Box3().setFromObject(companion);
      const cs = (height * 1.15) / Math.max(1e-6, cbox.getSize(new THREE.Vector3()).y);
      companion.scale.setScalar(cs);
      companion.position.set(0, -height * 0.62, -size.z * s * 1.2);
      this.dress(companion, cbox.getSize(new THREE.Vector3()).y);
      this.body.add(companion);
    }

    // Radiance behind the head, clouds at the feet
    this.radiance.scale.setScalar(height * 1.25);
    this.radiance.position.set(0, height * 0.18, -size.z * s * 0.8);
    const clouds = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: cloudTexture(),
        transparent: true,
        depthWrite: false,
        fog: false,
        opacity: this.options.neon ? 0.22 : 0.9,
        color: this.options.neon ? 0x8a7a66 : 0xffffff,
      })
    );
    clouds.scale.set(height * 1.4, height * 0.55, 1);
    clouds.position.set(0, -height * 0.48, size.z * s * 0.6);
    clouds.renderOrder = -4;
    this.group.add(clouds);
    this.feet.value = centre.y - height / 2;
    this.tall.value = height;
    if (this.options.daylight) clouds.visible = false;
    else if (this.options.cosmic) {
      // The cosmic form: a cool radiance, and a slowly turning ring of stars behind the head
      (this.radiance.material as THREE.SpriteMaterial).color.set(0xb9c8ff);
      clouds.visible = false;
      const n = 260;
      const pts = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const r = height * (0.36 + (i % 3) * 0.018 + Math.random() * 0.01);
        pts[i * 3] = Math.cos(a) * r;
        pts[i * 3 + 1] = Math.sin(a) * r;
        pts[i * 3 + 2] = 0;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
      this.starRing = new THREE.Points(
        g,
        new THREE.PointsMaterial({
          color: this.options.glow ?? 0xffd27a,
          size: height * 0.012,
          transparent: true,
          opacity: 0.85,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        })
      );
      this.starRing.position.set(0, height * 0.24, -size.z * s * 0.7);
      this.starRing.renderOrder = -6;
      this.group.add(this.starRing);
    }

    this.group.position.copy(centre);
    this.group.rotation.y = Math.atan2(camera.position.x - centre.x, camera.position.z - centre.z);
    this.baseScale = 1;
    this.ready = true;
  }

  /** Statue materials glow faintly by their own colours, and get a golden rim shell. */
  private dress(model: THREE.Object3D, modelHeight = 1): void {
    const glow = this.options.glow ?? 0xffc66e;
    const selfLight = this.options.selfLight ?? 0.25;
    // Collect first: adding shells while traversing would visit (and shell) the shells forever
    const meshes: THREE.Mesh[] = [];
    model.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
    });
    for (const mesh of meshes) {
      mesh.renderOrder = -5;
      if (this.options.daylight) {
        mesh.material = this.dayMat ??= hazeMaterial(this.options.daylight, this.feet, this.tall);
        continue;
      }
      if (this.options.cosmic) {
        const cm = cosmicMaterial(glow, modelHeight, {
          alpha: 1,
          bright: this.options.dim ?? (this.options.neon ? 0.85 : 1),
        });
        this.cosmicMats.push(cm);
        mesh.material = cm;
        continue;
      }
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats as THREE.MeshStandardMaterial[]) {
        m.fog = false;
        if (m.map) {
          m.emissiveMap = m.map;
          m.emissive = new THREE.Color(0xffffff);
          m.emissiveIntensity = selfLight;
        } else {
          m.emissive = new THREE.Color(0x8a6a3a);
          m.emissiveIntensity = selfLight;
        }
        m.needsUpdate = true;
      }
      const rim = rimMaterial(glow);
      this.rimMats.push(rim);
      const shell = new THREE.Mesh(mesh.geometry, rim);
      shell.renderOrder = -4;
      mesh.add(shell);
    }
  }

  update(elapsed: number): void {
    if (!this.ready) return;
    const m = this.radiance.material as THREE.SpriteMaterial;
    m.opacity = Math.min(this.options.daylight ? 0.12 : this.options.neon ? 0.42 : 0.85, m.opacity + 0.01);
    this.radiance.material.rotation = elapsed * 0.03;
    for (const r of this.rimMats) r.uniforms.uTime.value = elapsed;
    for (const c of this.cosmicMats) c.uniforms.uTime.value = elapsed;
    if (this.starRing) this.starRing.rotation.z = elapsed * 0.04;
    // Ancient and calm: a slow drift, a slight turn
    this.body.position.y = Math.sin(elapsed * 0.35) * 0.4;
    this.body.rotation.y = Math.sin(elapsed * 0.12) * 0.08;
    if (this.options.breathe) {
      // Passing along W, the part of Him in our world swells and shrinks (aṇimā / mahimā)
      this.group.scale.setScalar(this.baseScale * (0.84 + 0.16 * (0.5 + 0.5 * Math.sin(elapsed * 0.4))));
    }
  }

  dispose(): void {
    this.disposed = true;
    this.rimMats.forEach((m) => m.dispose());
    this.cosmicMats.forEach((m) => m.dispose());
    this.dayMat?.dispose();
    if (this.starRing) {
      this.starRing.geometry.dispose();
      (this.starRing.material as THREE.Material).dispose();
    }
  }
}
