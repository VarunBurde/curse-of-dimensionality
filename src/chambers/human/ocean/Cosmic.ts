import * as THREE from 'three';

/**
 * Shared looks for the two highest worlds (10D lotus waters, 11D Causal Ocean):
 *  - cosmicWater: a vast, softly glowing sea drawn in one shader (no per-vertex work)
 *  - bubbleMaterial: an iridescent soap-bubble skin (works on InstancedMesh and single meshes)
 *  - radiance: a big soft additive glow sprite (the "breath", a Watcher's presence as light)
 */

export interface CosmicWater {
  mesh: THREE.Mesh;
  update(t: number, breath?: number): void;
}

export function cosmicWater(size: number, deep: number, glow: number, horizon: number, y = 0): CosmicWater {
  const m = new THREE.ShaderMaterial({
    fog: false,
    transparent: false,
    uniforms: {
      uTime: { value: 0 },
      uBreath: { value: 0 },
      uDeep: { value: new THREE.Color(deep) },
      uGlow: { value: new THREE.Color(glow) },
      uHorizon: { value: new THREE.Color(horizon) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uBreath;
      uniform vec3 uDeep; uniform vec3 uGlow; uniform vec3 uHorizon;
      varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz;
        float w1 = sin(p.x * 0.35 + uTime * 0.6) * cos(p.y * 0.31 - uTime * 0.45);
        float w2 = sin((p.x + p.y) * 0.21 - uTime * 0.8) * 0.6;
        float w3 = sin(length(p) * 0.18 - uTime * 0.9);
        float ripple = (w1 + w2 + w3) / 2.6;
        float lines = pow(max(0.0, 1.0 - abs(ripple) * 4.5), 3.0);
        vec3 c = mix(uDeep, uGlow, lines * (0.35 + uBreath * 0.25));
        c += uGlow * 0.05 * (0.5 + 0.5 * sin(uTime * 0.3 + p.x * 0.05));
        float d = length(vWorld.xz - cameraPosition.xz);
        c = mix(c, uHorizon, smoothstep(30.0, 160.0, d));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 1, 1), m);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.renderOrder = -5;
  return {
    mesh,
    update(t: number, breath = 0) {
      m.uniforms.uTime.value = t;
      m.uniforms.uBreath.value = breath;
    },
  };
}

/** An iridescent bubble skin. On an InstancedMesh each bubble takes its instance colour. */
export function bubbleMaterial(color = 0x9ad7ff, glow = 1): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uGlow: { value: glow },
      uColor: { value: new THREE.Color(color) },
    },
    vertexShader: /* glsl */ `
      uniform vec3 uColor;
      varying vec3 vN; varying vec3 vV; varying vec3 vCol;
      void main() {
        vec4 p = vec4(position, 1.0);
        vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
          n = mat3(instanceMatrix) * n;
        #endif
        vec4 wp = modelMatrix * p;
        vN = normalize(mat3(modelMatrix) * n);
        vV = normalize(cameraPosition - wp.xyz);
        vCol = uColor;
        #ifdef USE_INSTANCING_COLOR
          vCol = instanceColor;
        #endif
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uGlow;
      varying vec3 vN; varying vec3 vV; varying vec3 vCol;
      vec3 rainbow(float t) { return 0.55 + 0.45 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67))); }
      void main() {
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
        vec3 c = mix(vCol, rainbow(f * 1.3 + uTime * 0.05 + vN.y * 0.3), 0.5);
        gl_FragColor = vec4(c * (0.3 + f * 1.3) * uGlow, 0.1 + f * 0.75);
      }`,
  });
}

let radianceTex: THREE.Texture | null = null;

/** A big soft additive glow (a Watcher shown only as light). */
export function radiance(color: number, size: number, opacity = 0.5): THREE.Sprite {
  if (!radianceTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.18, 'rgba(255,255,255,0.65)');
    grad.addColorStop(0.45, 'rgba(255,255,255,0.18)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    radianceTex = new THREE.CanvasTexture(c);
    radianceTex.colorSpace = THREE.SRGBColorSpace;
  }
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: radianceTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
  );
  s.scale.setScalar(size);
  return s;
}

/** A tiny spiral galaxy of points (what's inside a bubble universe). */
export function miniGalaxy(radius: number, count = 90, color = 0xfff1c2): THREE.Points {
  const pts = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const arm = i % 2;
    const r = Math.sqrt(Math.random()) * radius;
    const a = r * 3.2 + arm * Math.PI + (Math.random() - 0.5) * 0.6;
    pts.set([Math.cos(a) * r, (Math.random() - 0.5) * radius * 0.15, Math.sin(a) * r], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  return new THREE.Points(
    g,
    new THREE.PointsMaterial({ color, size: radius * 0.06, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
  );
}

/** Ananta's coils as a symbol on the horizon: a few dark, softly rimmed arcs. */
export function coilArcs(radius: number, color = 0x0f766e): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color, emissive: 0x0d9488, emissiveIntensity: 0.25, roughness: 0.6, metalness: 0.1 });
  for (let i = 0; i < 4; i++) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(radius * (1 - i * 0.12), radius * 0.07, 10, 64, Math.PI * 1.15), m);
    t.rotation.x = Math.PI / 2 + 0.12;
    t.rotation.z = i * 0.9;
    t.position.y = i * radius * 0.06;
    g.add(t);
  }
  return g;
}
