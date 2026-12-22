import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * The island's look: physically lit surfaces, stylised water with foam and wave
 * glints, wind-blown grass, swirling gate portals, and small living things (butterflies,
 * fireflies at dusk, drifting pollen, cloud shadows).
 */

// ───────────── Materials ─────────────

export type MatteParams = THREE.MeshStandardMaterialParameters;

/** The physically lit surface every free-roam area shares with the arenas and climbs (no cel bands, no ink). */
export function matte(color: number | THREE.Color, extra: MatteParams = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, ...extra });
}

let baked: THREE.MeshStandardMaterial | null = null;
/**
 * Many small still meshes as one draw: each part's geometry moved by its transform relative to `space`
 * (or its own parent chain up to it) and painted with its material's colour as vertex colour.
 */
export function bake(parts: THREE.Mesh[], space: THREE.Object3D): THREE.Mesh {
  space.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(space.matrixWorld).invert(),
    m = new THREE.Matrix4(),
    c = new THREE.Color();
  const geos = parts.map((p) => {
    const g = (p.geometry.index ? p.geometry.toNonIndexed() : p.geometry.clone()).applyMatrix4(m.multiplyMatrices(inv, p.matrixWorld));
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    c.copy((p.material as THREE.MeshStandardMaterial).color ?? c.set(0xffffff));
    const n = g.getAttribute('position').count,
      col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  });
  const mesh = new THREE.Mesh(mergeGeometries(geos)!, (baked ??= matte(0xffffff, { vertexColors: true })));
  geos.forEach((g) => g.dispose());
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// ───────────── Glow sprites ─────────────

let glowTexture: THREE.Texture | null = null;
export function getGlowTexture(): THREE.Texture {
  if (glowTexture) return glowTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  glowTexture = new THREE.CanvasTexture(c);
  return glowTexture;
}

export function glowSprite(color: number, size: number, opacity = 1): THREE.Sprite {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: getGlowTexture(), color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  s.scale.set(size, size, 1);
  return s;
}

// ───────────── Noise ─────────────

function hash(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function valueNoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// ───────────── Terrain ─────────────

export interface TerrainSpec {
  radius: number;
  /** Paths as segments [x0, z0, x1, z1]. */
  paths: [number, number, number, number][];
  /** Darker, damp ground near water. Returns distance to the nearest water (∞ if none near). */
  waterDistance: (x: number, z: number) => number;
  /** Grid vertices per unit (default 2.2). A large land can use fewer. */
  density?: number;
  /** Recolour a vertex after grass, damp and paths (e.g. sand or snow); `onPath` is 0–1. */
  tint?: (x: number, z: number, c: THREE.Color, onPath: number) => void;
}

function segDist(px: number, pz: number, s: [number, number, number, number]): number {
  const [x0, z0, x1, z1] = s;
  const dx = x1 - x0;
  const dz = z1 - z0;
  const t = Math.max(0, Math.min(1, ((px - x0) * dx + (pz - z0) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(px - (x0 + dx * t), pz - (z0 + dz * t));
}

/** A painted grass ground with soft dirt paths, sloping down into the beach at the edge. */
export function buildTerrain(spec: TerrainSpec): THREE.Mesh {
  const size = (spec.radius + 4) * 2;
  const seg = Math.round(size * (spec.density ?? 2.2)); // keep paths crisp however big the island is
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const grassA = new THREE.Color(0x587f32);
  const grassB = new THREE.Color(0x46702a);
  const grassC = new THREE.Color(0x7d8f44);
  const dirt = new THREE.Color(0xb89a6a);
  const dirtEdge = new THREE.Color(0x8a7048);
  const damp = new THREE.Color(0x355f2a);
  const sand = new THREE.Color(0xf1dca4);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    let y = 0;
    if (r > spec.radius - 0.4) y = -Math.min(1.4, (r - (spec.radius - 0.4)) * 0.9);
    pos.setY(i, y);

    const n = valueNoise(x * 0.18, z * 0.18) * 0.65 + valueNoise(x * 0.6, z * 0.6) * 0.35;
    c.copy(grassB).lerp(grassA, THREE.MathUtils.smoothstep(n, 0.3, 0.6));
    c.lerp(grassC, THREE.MathUtils.smoothstep(n, 0.68, 0.85) * 0.7);
    const wd = spec.waterDistance(x, z);
    if (wd < 1.6) c.lerp(damp, (1 - wd / 1.6) * 0.6);
    let pd = Infinity;
    for (const s of spec.paths) pd = Math.min(pd, segDist(x, z, s));
    const wobble = (valueNoise(x * 0.9, z * 0.9) - 0.5) * 0.35;
    const onPath = pd < 1.05 + wobble ? THREE.MathUtils.smoothstep(1.05 + wobble - pd, 0, 0.35) : 0;
    if (pd < 1.05 + wobble) c.copy(dirtEdge).lerp(dirt, onPath);
    spec.tint?.(x, z, c, pd < 1.05 + wobble ? Math.max(onPath, 0.5) : 0);
    if (r > spec.radius - 1.2) c.lerp(sand, THREE.MathUtils.smoothstep(r, spec.radius - 1.2, spec.radius + 0.3));
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, matte(0xffffff, { vertexColors: true }));
  mesh.receiveShadow = true;
  return mesh;
}

// ───────────── Grass ─────────────

export interface Windy {
  update(time: number, duskMix: number): void;
}

/** Thousands of swaying grass tufts (one instanced mesh, wind in the vertex shader). */
export function buildGrass(count: number, place: () => [number, number] | null): THREE.InstancedMesh & Windy {
  const blades: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const g = new THREE.PlaneGeometry(0.09, 0.42, 1, 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const yy = p.getY(i);
      if (yy > 0.2) p.setX(i, 0); // pointed tip
    }
    g.translate(0, 0.21, 0);
    g.rotateZ((k - 1) * 0.35);
    g.rotateY((k * Math.PI) / 3);
    blades.push(g);
  }
  const geo = mergeGeometries(blades)!;
  blades.forEach((b) => b.dispose());
  const uniforms = { uTime: { value: 0 } };
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; varying float vBlade;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vBlade = clamp(position.y * 2.0, 0.0, 1.0);
        vec4 gpos = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float sway = sin(uTime * 1.8 + gpos.x * 0.45 + gpos.z * 0.3) * 0.5 + sin(uTime * 3.1 + gpos.x * 1.3) * 0.2;
        transformed.x += sway * 0.14 * position.y * 2.0;
        transformed.z += sway * 0.06 * position.y * 2.0;`
      );
    // dark at the root where blades crowd out the light, sunlit at the tip
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vBlade;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(0.38, 1.12, vBlade);');
  };
  mat.customProgramCacheKey = () => 'island-grass-2';
  const mesh = new THREE.InstancedMesh(geo, mat, count) as unknown as THREE.InstancedMesh & Windy;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const color = new THREE.Color();
  const greens = [0x5b8a34, 0x6f9a3c, 0x4a7a2e, 0x8f9c4a]; // meadow greens, a few dry tips
  let n = 0;
  for (let tries = 0; tries < count * 3 && n < count; tries++) {
    const p = place();
    if (!p) continue;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * Math.PI * 2);
    const k = 0.7 + Math.random() * 0.8;
    s.set(k, k * (0.8 + Math.random() * 0.6), k);
    m.compose(new THREE.Vector3(p[0], 0, p[1]), q, s);
    mesh.setMatrixAt(n, m);
    color.setHex(greens[n % greens.length]);
    mesh.setColorAt(n, color);
    n++;
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.receiveShadow = true;
  mesh.update = (time: number) => {
    uniforms.uTime.value = time;
  };
  return mesh;
}

// ───────────── Water ─────────────

export type WaterMode = 'sea' | 'river' | 'pond';

export interface WaterOptions {
  mode: WaterMode;
  /** sea: shore radius · pond: [cx, cz, inner, outer] · river: [northZ, southZ, isletX, isletZ, isletR] */
  shape: number[];
}

export function buildWaterMaterial(opts: WaterOptions): THREE.ShaderMaterial & Windy {
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uTime: { value: 0 },
      uDusk: { value: 0 },
      uMode: { value: opts.mode === 'sea' ? 0 : opts.mode === 'river' ? 1 : 2 },
      uShape: { value: new THREE.Vector4(...[...opts.shape, 0, 0, 0, 0].slice(0, 4)) },
      uShape2: { value: opts.shape[4] ?? 0 },
      uDeep: { value: new THREE.Color(0x1f6fc9) },
      uShallow: { value: new THREE.Color(0x46c8e8) },
      uFoam: { value: new THREE.Color(0xf4fdff) },
    },
  ]);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    fog: true,
    transparent: true,
    vertexShader: /* glsl */ `
      #include <common>
      #include <fog_pars_vertex>
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform float uDusk;
      uniform int uMode;
      uniform vec4 uShape;
      uniform float uShape2;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uFoam;
      varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz;
        float t = uTime;
        float edge;
        if (uMode == 0) {
          edge = length(p) - uShape.x;
        } else if (uMode == 1) {
          edge = min(p.y - uShape.x, uShape.y - p.y);
          edge = min(edge, length(p - uShape.zw) - uShape2);
        } else {
          float d = length(p - uShape.xy);
          edge = min(d - uShape.z, uShape.w - d);
        }
        float wob = sin(p.x * 1.7 + t * 1.6) * 0.06 + sin(p.y * 2.3 - t * 1.3) * 0.06;
        float foam = 1.0 - step(0.32 + wob, edge);
        float foam2 = (1.0 - step(0.75 + wob * 2.0, edge)) * step(0.5, fract(edge * 1.2 - t * 0.35));
        vec2 q = p * 0.9;
        float w = sin(q.x * 1.3 + t * 0.9 + sin(q.y * 1.1 + t * 0.7) * 1.8) * sin(q.y * 1.2 - t * 0.8 + sin(q.x * 0.7 - t * 0.4) * 1.5);
        float glint = step(0.86, w);
        vec3 col = mix(uShallow, uDeep, smoothstep(0.0, 5.0, edge));
        col = mix(col, vec3(0.92, 0.98, 1.0), glint * 0.55);
        col = mix(col, uFoam, max(foam, foam2 * 0.75));
        vec3 duskTint = vec3(0.55, 0.42, 0.75);
        col *= mix(vec3(1.0), duskTint, uDusk);
        gl_FragColor = vec4(col, 0.94);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  }) as THREE.ShaderMaterial & Windy;
  mat.update = (time: number, dusk: number) => {
    mat.uniforms.uTime.value = time;
    mat.uniforms.uDusk.value = dusk;
  };
  return mat;
}

// ───────────── Gate portal ─────────────

export function buildPortalMaterial(color: THREE.Color, sealed: boolean): THREE.ShaderMaterial & Windy {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uColor: { value: color.clone() }, uPower: { value: sealed ? 0.18 : 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uColor; uniform float uPower;
      varying vec2 vUv;
      void main() {
        vec2 c = (vUv - vec2(0.5, 0.42)) * vec2(1.0, 0.75);
        float r = length(c);
        float a = atan(c.y, c.x);
        float swirl = sin(a * 3.0 + r * 18.0 - uTime * 3.0) * 0.5 + 0.5;
        float rings = sin(r * 30.0 - uTime * 4.0) * 0.5 + 0.5;
        float core = smoothstep(0.55, 0.0, r);
        vec3 col = uColor * (0.6 + swirl * 0.8) + vec3(1.0) * pow(core, 3.0) * 0.8;
        float alpha = (0.35 + swirl * 0.35 + rings * 0.1) * smoothstep(0.62, 0.42, r) * uPower;
        gl_FragColor = vec4(min(col * (0.75 + 0.45 * uPower), vec3(1.6)), alpha);
      }
    `,
  }) as THREE.ShaderMaterial & Windy;
  mat.update = (time: number) => {
    mat.uniforms.uTime.value = time;
  };
  return mat;
}

/** A curtain of rising light lines (the sound-seal). */
export function buildSealMaterial(color: THREE.Color): THREE.ShaderMaterial & Windy & { fade: number } {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uColor: { value: color.clone() }, uFade: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uColor; uniform float uFade;
      varying vec2 vUv;
      void main() {
        float lines = step(0.82, fract(vUv.x * 36.0 + sin(vUv.y * 6.0 + uTime) * 0.15));
        float wave = step(0.9, fract(vUv.y * 5.0 - uTime * 0.8));
        float fall = 1.0 - vUv.y;
        float a = (0.08 + lines * 0.45 + wave * 0.25) * fall * uFade;
        gl_FragColor = vec4(uColor * 1.6, a);
      }
    `,
  }) as THREE.ShaderMaterial & Windy & { fade: number };
  mat.update = (time: number) => {
    mat.uniforms.uTime.value = time;
  };
  Object.defineProperty(mat, 'fade', {
    get: () => mat.uniforms.uFade.value,
    set: (v: number) => (mat.uniforms.uFade.value = v),
  });
  return mat;
}

// ───────────── Living details ─────────────

let softTex: THREE.Texture | null = null;
export function softDot(): THREE.Texture {
  if (softTex) return softTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.3, 'rgba(255,255,255,0.5)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  softTex = new THREE.CanvasTexture(c);
  return softTex;
}

/** Floating motes: pollen by day, rising sparks above an open gate, etc. */
export function buildMotes(count: number, color: number, size: number, spread: [number, number, number], additive = true, fall = false): THREE.Points & Windy & { seeds: Float32Array } {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * spread[0];
    pos[i * 3 + 1] = Math.random() * spread[1];
    pos[i * 3 + 2] = (Math.random() - 0.5) * spread[2];
    seeds[i] = Math.random() * 100;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color,
    size,
    map: softDot(),
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    sizeAttenuation: true,
  });
  const pts = new THREE.Points(geo, mat) as unknown as THREE.Points & Windy & { seeds: Float32Array };
  pts.seeds = seeds;
  const base = pos.slice();
  pts.update = (time: number) => {
    const p = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const cyc = ((time * (fall ? 0.18 : 0.35) + s) % 1) * spread[1];
      const rise = fall ? spread[1] - cyc : cyc;
      p.setXYZ(i, base[i * 3] + Math.sin(time * 0.7 + s) * 0.4, rise, base[i * 3 + 2] + Math.cos(time * 0.6 + s) * 0.4);
    }
    p.needsUpdate = true;
  };
  return pts;
}

/** Butterflies that wander, flapping (two wings each). */
export function buildButterflies(count: number, radius: number): THREE.Group & Windy {
  const group = new THREE.Group() as THREE.Group & Windy;
  const colors = [0xffd23a, 0xff8fc8, 0x8fd8ff, 0xffffff, 0xffa64a];
  const flies: { g: THREE.Group; l: THREE.Mesh; r: THREE.Mesh; s: number; cx: number; cz: number }[] = [];
  const wingGeo = new THREE.CircleGeometry(0.13, 6);
  wingGeo.translate(0.12, 0, 0);
  for (let i = 0; i < count; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: colors[i % colors.length], side: THREE.DoubleSide });
    const g = new THREE.Group();
    const l = new THREE.Mesh(wingGeo, mat);
    const r = new THREE.Mesh(wingGeo, mat);
    r.scale.x = -1;
    g.add(l, r);
    const a = Math.random() * Math.PI * 2;
    const d = 5 + Math.random() * (radius - 8);
    flies.push({ g, l, r, s: Math.random() * 50, cx: Math.cos(a) * d, cz: Math.sin(a) * d });
    group.add(g);
  }
  group.update = (time: number, dusk: number) => {
    group.visible = dusk < 0.7;
    for (const f of flies) {
      const t = time * 0.5 + f.s;
      const x = f.cx + Math.sin(t) * 2.5 + Math.sin(t * 2.3) * 0.8;
      const z = f.cz + Math.cos(t * 0.8) * 2.5;
      f.g.position.set(x, 0.8 + Math.sin(t * 3) * 0.3, z);
      f.g.rotation.y = Math.atan2(Math.cos(t), -Math.sin(t * 0.8));
      const flap = Math.sin(time * 22 + f.s) * 1.1;
      f.l.rotation.y = flap;
      f.r.rotation.y = -flap;
      f.l.rotation.x = f.r.rotation.x = -Math.PI / 2;
    }
  };
  return group;
}

/** Drifting cloud shadows on the ground. */
export function buildCloudShadows(count: number, radius: number): THREE.Group & Windy {
  const group = new THREE.Group() as THREE.Group & Windy;
  const mat = new THREE.MeshBasicMaterial({ map: softDot(), color: 0x0a2a10, transparent: true, opacity: 0.16, depthWrite: false });
  const items: { m: THREE.Mesh; x: number; z: number; s: number }[] = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    m.rotation.x = -Math.PI / 2;
    const s = 9 + Math.random() * 9;
    m.scale.set(s, s * 0.7, 1);
    m.position.y = 0.06;
    m.renderOrder = 1;
    items.push({ m, x: (Math.random() - 0.5) * radius * 2, z: (Math.random() - 0.5) * radius * 2, s: 0.6 + Math.random() * 0.6 });
    group.add(m);
  }
  group.update = (time: number, dusk: number) => {
    group.visible = dusk < 0.5;
    for (const it of items) {
      const span = radius * 2 + 20;
      const x = ((it.x + time * it.s + span * 10) % span) - span / 2;
      it.m.position.set(x, 0.06, it.z);
    }
  };
  return group;
}
