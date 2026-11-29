import * as THREE from 'three';

/**
 * Non-Euclidean space-law curvature & 9D manifold fold vertex shader for Chamber 6 (7D-9D).
 * Physically bends the liquid-mercury cathedral floor according to Gravity (G), Curvature (kappa),
 * and the 9D Fold Angle (theta) that brings Origin and Infinity into direct contact.
 */
export function createLawFoldSurfaceMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uGravity: { value: 1.0 },
      uCurvature: { value: 0.0 },
      uFoldAngle: { value: 0.0 }, // 0..PI
      uHorizonPos: { value: new THREE.Vector2(0, 0) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uGravity;
      uniform float uCurvature;
      uniform float uFoldAngle;

      varying vec3 vWorldPos;
      varying vec2 vOrigXZ;
      varying float vFoldGlow;

      void main() {
        vec3 pos = position;
        vOrigXZ = pos.xz;

        // 8D spatial curvature warps vertical geodesic height around central horizon
        float distC = length(pos.xz);
        float well = -uCurvature * 2.4 * exp(-distC * distC * 0.06);
        pos.y += well + sin(pos.x * 0.4 + uTime) * 0.08 * (1.0 - abs(uGravity));

        // 9D Manifold Crease: fold the +X half of the Law-Plane across Z=0 toward -X!
        float fold = clamp(uFoldAngle, 0.0, 3.14159);
        if (pos.x > 0.0 && fold > 0.001) {
          float pivot = 0.0;
          float dx = pos.x - pivot;
          float dy = pos.y;
          float c = cos(fold);
          float s = sin(fold);
          // Smooth hinge lift near x=0 so crease glows cleanly
          pos.x = pivot + dx * c - dy * s;
          pos.y = dx * s + dy * c;
        }

        vFoldGlow = exp(-abs(vOrigXZ.x) * 1.4) * (fold / 3.14159);
        vec4 wp = modelMatrix * vec4(pos, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vWorldPos;
      varying vec2 vOrigXZ;
      varying float vFoldGlow;

      uniform float uTime;
      uniform float uGravity;
      uniform float uCurvature;
      uniform float uFoldAngle;

      void main() {
        vec2 g = abs(fract(vOrigXZ * 0.5 - 0.5) - 0.5) / fwidth(vOrigXZ * 0.5);
        float grid = 1.0 - min(min(g.x, g.y), 1.0);

        vec3 mercury = vec3(0.08, 0.12, 0.20);
        vec3 ultramarine = vec3(0.23, 0.51, 0.96);
        vec3 silver = vec3(0.88, 0.93, 0.99);

        float ripple = 0.5 + 0.5 * sin(length(vOrigXZ) * 1.6 - uTime * 2.2);
        vec3 col = mix(mercury, ultramarine * 0.4, ripple * 0.35);
        col += mix(ultramarine, silver, clamp(abs(uCurvature), 0.0, 1.0)) * grid * 0.42;

        // Glowing 9D crease line along x = 0
        col += vec3(0.65, 0.92, 1.0) * vFoldGlow * 1.35;

        // Gravity indicator sheen (inverted gravity shifts toward violet-white)
        if (uGravity < 0.0) {
          col += vec3(0.55, 0.3, 1.0) * abs(uGravity) * 0.18;
        }

        gl_FragColor = vec4(col, 0.94);
      }
    `,
    transparent: true,
  });
}

/**
 * Thin-film spectral opalescence shader for the 10D-11D Calabi-Yau manifold & Ouroboros bulk.
 */
export function createCalabiYauMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uHarmony: { value: 0 }, // 0..1 string resonance lock
      uCollapse: { value: 0 }, // 0..1 final 11D -> 0D unification
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uHarmony;
      uniform float uCollapse;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying float vPhase;

      void main() {
        vec3 pos = position;
        // Un-tuned strings shimmer chaotically; tuned strings hum in smooth golden unison
        float jitter = (1.0 - uHarmony) * 0.16;
        pos += normal * sin(pos.x * 4.0 + pos.y * 4.0 + uTime * (4.5 - uHarmony * 2.5)) * jitter;
        pos *= (1.0 - uCollapse * 0.96);

        vPhase = pos.x * 0.6 + pos.y * 0.6 + pos.z * 0.6;
        vec4 wp = modelMatrix * vec4(pos, 1.0);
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
      varying float vPhase;

      uniform float uTime;
      uniform float uHarmony;
      uniform float uCollapse;

      vec3 rainbow(float t) {
        return 0.55 + 0.45 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
      }

      void main() {
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewDir))), 2.0);
        vec3 opal = rainbow(vPhase * 0.35 + uTime * 0.12 + fresnel * 0.45);
        vec3 goldWhite = vec3(1.0, 0.96, 0.85);
        vec3 col = mix(opal, goldWhite, uHarmony * 0.45 + uCollapse * 0.55);

        float intensity = (0.35 + fresnel * 1.1) * (0.75 + uHarmony * 0.6 + uCollapse * 1.4);
        gl_FragColor = vec4(col * intensity, clamp(0.32 + fresnel * 0.62, 0.1, 0.95));
      }
    `,
  });
}
