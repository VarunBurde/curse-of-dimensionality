import * as THREE from 'three';

/**
 * Architectural golden-ratio blueprint floor shader for Chamber 2D: Flatland.
 * Renders etched luminous gold geometry on dark obsidian slate, subtle circuit pulses,
 * and dynamic overhead 3D shadow darkening + glowing Z=0 slice rim highlight.
 */
export function createBlueprintFloorMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uShadowCenter: { value: new THREE.Vector2(0, 0) },
      uShadowRadius: { value: 2.2 },
      uShadowRingInner: { value: 0.9 },
      uShadowStrength: { value: 0.55 },
      uSliceCenter: { value: new THREE.Vector2(0, 0) },
      uSliceRadius: { value: 0.0 },
      uGoldPulse: { value: 0.0 },
      uAlpha: { value: 1.0 },
      uVoidHalfX: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vWorldPos;

      uniform float uTime;
      uniform vec2 uShadowCenter;
      uniform float uShadowRadius;
      uniform float uShadowRingInner;
      uniform float uShadowStrength;
      uniform vec2 uSliceCenter;
      uniform float uSliceRadius;
      uniform float uGoldPulse;
      uniform float uAlpha;
      uniform float uVoidHalfX;

      float gridLine(vec2 p, float spacing, float width) {
        vec2 g = abs(fract(p / spacing - 0.5) - 0.5) / fwidth(p / spacing);
        return 1.0 - min(min(g.x, g.y), 1.0) * (1.0 / max(0.05, width));
      }

      void main() {
        vec2 p = vWorldPos.xz;

        // Dark architectural slate base
        vec3 slate = vec3(0.032, 0.042, 0.072);
        vec3 gold = vec3(0.96, 0.77, 0.32);
        vec3 cyan = vec3(0.0, 0.92, 1.0);

        // Multi-scale golden ratio blueprint grid (1.0 and 1.618 phi)
        float fineGrid = clamp(gridLine(p, 1.0, 1.0), 0.0, 1.0);
        float phiGrid = clamp(gridLine(p, 1.618034 * 2.0, 1.3), 0.0, 1.0);

        // Concentric compass arcs etched into the temple floor
        float r = length(p);
        float arc1 = exp(-abs(fract(r / 4.2) - 0.5) * 42.0) * 0.22;

        vec3 col = slate;
        col += gold * fineGrid * 0.085;
        col += gold * phiGrid * 0.22;
        col += gold * arc1 * (0.45 + 0.25 * sin(uTime * 1.4 - r * 0.6));

        // Overhead unseen 3D object shadow cast onto the 2D slate floor
        float dShadow = length(p - uShadowCenter);
        float outerS = 1.0 - smoothstep(uShadowRadius - 0.45, uShadowRadius + 0.45, dShadow);
        float innerHole = uShadowRingInner > 0.05
          ? 1.0 - smoothstep(uShadowRingInner - 0.35, uShadowRingInner + 0.35, dShadow)
          : 0.0;
        float shadowMask = clamp(outerS - innerHole, 0.0, 1.0) * uShadowStrength;

        // Shadow darkens slate and subtly outlines its penumbra in cold blue-violet
        col = mix(col, vec3(0.008, 0.01, 0.022), shadowMask * 0.78);
        float penumbra = exp(-abs(dShadow - uShadowRadius) * 5.0) * uShadowStrength;
        col += vec3(0.32, 0.45, 0.85) * penumbra * 0.32;

        // Luminous Z=0 intersection rim when a 3D visitor physically pierces the 2D plane
        if (uSliceRadius > 0.02) {
          float dSlice = length(p - uSliceCenter);
          float rim = exp(-abs(dSlice - uSliceRadius) * 9.0);
          col += mix(gold, vec3(1.0, 0.96, 0.82), 0.5) * rim * (0.9 + uGoldPulse * 0.8);
          if (dSlice < uSliceRadius) {
            col += cyan * 0.08;
          }
        }

        // Subtle radial vignette towards edges of flatland temple
        float edgeFade = smoothstep(22.0, 8.0, r);
        col *= (0.45 + 0.55 * edgeFade);

        // A strip of "nothing" (no world at all): the Watcher can look straight through it
        float alpha = uAlpha;
        if (uVoidHalfX > 0.0 && abs(p.x) < uVoidHalfX) {
          col = vec3(0.012, 0.004, 0.03) + col * 0.12;
          alpha = 0.22;
        }

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}
