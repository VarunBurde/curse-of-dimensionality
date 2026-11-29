import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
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
        float rim = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.0);
        float pulse = 0.85 + 0.15 * sin(uTime * 1.3 + vH * 0.15);
        gl_FragColor = vec4(uColor * rim * pulse * uStrength, 1.0);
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
}

export class CelestialStatue {
  readonly group = new THREE.Group();
  private body = new THREE.Group();
  private rimMats: THREE.ShaderMaterial[] = [];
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
    this.dress(model);
    this.body.add(model);

    if (companion) {
      const cbox = new THREE.Box3().setFromObject(companion);
      const cs = (height * 1.15) / Math.max(1e-6, cbox.getSize(new THREE.Vector3()).y);
      companion.scale.setScalar(cs);
      companion.position.set(0, -height * 0.62, -size.z * s * 1.2);
      this.dress(companion);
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

    this.group.position.copy(centre);
    this.group.rotation.y = Math.atan2(camera.position.x - centre.x, camera.position.z - centre.z);
    this.baseScale = 1;
    this.ready = true;
  }

  /** Statue materials glow faintly by their own colours, and get a golden rim shell. */
  private dress(model: THREE.Object3D): void {
    const glow = this.options.glow ?? 0xffc66e;
    const selfLight = this.options.selfLight ?? 0.25;
    // Collect first: adding shells while traversing would visit (and shell) the shells forever
    const meshes: THREE.Mesh[] = [];
    model.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
    });
    for (const mesh of meshes) {
      mesh.renderOrder = -5;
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
    m.opacity = Math.min(this.options.neon ? 0.42 : 0.85, m.opacity + 0.01);
    this.radiance.material.rotation = elapsed * 0.03;
    for (const r of this.rimMats) r.uniforms.uTime.value = elapsed;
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
  }
}
