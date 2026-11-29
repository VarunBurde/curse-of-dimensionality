import * as THREE from 'three';

/**
 * Iridescent Cyan (-W) <-> Violet (0) <-> Magenta (+W) glass & cross-section shader
 * for 4D Tesseract hyper-surfaces and 3D->4D morphing polyhedra.
 */
export function createHyperSliceMaterial(initialW = 0): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uWValue: { value: initialW }, // -2..+2
      uOpacity: { value: 0.52 },
      uPulse: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = viewMatrix * wp;
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;

      uniform float uTime;
      uniform float uWValue;
      uniform float uOpacity;
      uniform float uPulse;

      vec3 wSpectrum(float w) {
        float t = clamp((w + 2.0) * 0.25, 0.0, 1.0);
        vec3 cyan = vec3(0.0, 0.94, 1.0);
        vec3 violet = vec3(0.55, 0.28, 1.0);
        vec3 magenta = vec3(1.0, 0.05, 0.68);
        return t < 0.5
          ? mix(cyan, violet, t * 2.0)
          : mix(violet, magenta, (t - 0.5) * 2.0);
      }

      void main() {
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewDir))), 2.2);
        vec3 base = wSpectrum(uWValue);

        float scan = 0.85 + 0.15 * sin(vWorldPos.y * 12.0 - uTime * 3.0);
        float glow = (0.28 + fresnel * 1.15 + uPulse * 0.55) * scan;

        vec3 col = base * glow + vec3(1.0) * pow(fresnel, 4.0) * 0.45;
        float alpha = clamp(uOpacity * (0.35 + fresnel * 0.85 + uPulse * 0.35), 0.08, 0.95);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Helper converting a continuous W coordinate (-2..+2) into a Three.js Color
 * matching the game's Cyan (-W) <-> Magenta (+W) spatial language.
 */
export function colorForW(w: number): THREE.Color {
  const t = Math.max(0, Math.min(1, (w + 2) / 4));
  const c = new THREE.Color();
  if (t < 0.5) {
    c.setRGB(0 + t * 1.1, 0.94 - t * 1.32, 1.0);
  } else {
    const u = (t - 0.5) * 2;
    c.setRGB(0.55 + u * 0.45, 0.28 - u * 0.22, 1.0 - u * 0.32);
  }
  return c;
}
