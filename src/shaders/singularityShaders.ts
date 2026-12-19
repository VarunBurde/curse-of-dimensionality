import * as THREE from 'three';

/**
 * Custom GLSL shader for Chamber 0D: The Singularity.
 * Renders a temple pool with radial gravitational wave interference,
 * cold (-X) / warm (+X) scalar phase fields, and dramatic horizontal symmetry rupture (0D -> 1D).
 */
export function createSingularityBackdropMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: false,
    depthWrite: false,
    uniforms: {
      uLake: { value: new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}assets/ascent/well.webp`) },
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(1280, 720) },
      uPulseWave: { value: 0 },
      uWaveSignal: { value: 0 },
      uColdCharge: { value: 0 },
      uWarmCharge: { value: 0 },
      uStretch: { value: 0 }, // 0 = pure 0D point, 1 = ruptured 1D laser line
      uHintGlow: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;

      uniform sampler2D uLake;
      uniform float uTime;
      uniform vec2 uResolution;
      uniform float uPulseWave;
      uniform float uWaveSignal;
      uniform float uColdCharge;
      uniform float uWarmCharge;
      uniform float uStretch;
      uniform float uHintGlow;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        vec2 aspect = vec2(uResolution.x / max(1.0, uResolution.y), 1.0);
        vec2 p = (vUv - 0.5) * 2.0 * aspect;

        // When uStretch rises, the 0D point tears horizontally into a 1D line segment
        float halfLen = uStretch * 1.45;
        vec2 q = p;
        q.x = p.x - clamp(p.x, -halfLen, halfLen);
        float d = length(q);

        // Deep OLED void with subtle cosmic dust warped by scalar ripples
        float ripple = sin(d * 18.0 - uTime * 3.2) * exp(-d * 2.4) * (0.18 + 0.65 * uPulseWave);
        vec2 dustUv = p * 3.5 + normalize(p + 0.0001) * ripple * 0.25;
        float dust = pow(noise(dustUv + uTime * 0.06), 4.0) * 0.45;
        dust += pow(noise(dustUv * 2.3 - uTime * 0.09), 6.0) * 0.35;

        // Scalar standing wave interference halo (1D wave observed from 0D!)
        float waveRing = exp(-abs(d - (0.35 + 0.16 * uWaveSignal)) * 76.0);
        float secondHarmonic = exp(-abs(d - (0.62 - 0.16 * uWaveSignal)) * 52.0) * 0.5;

        // Plasma core glow
        float core = exp(-d * 87.0) * (2.0 + uPulseWave);
        float corona = exp(-d * 9.0) * (0.34 + 0.11 * abs(uWaveSignal) + 0.24 * uPulseWave);

        vec2 crop = min(vec2(1.), vec2(aspect.x / 1.77778, 1.77778 / aspect.x));
        vec2 uv = (vUv - 0.5) * crop + 0.5;
        vec3 lake = texture2D(uLake, uv).rgb;
        vec3 col = lake * vec3(0.88, 0.91, 0.97);
        // A projected shaft of light breaks up into bright and dark
        // streaks over the pool. The point itself never leaves centre.
        float water = max(0., 0.407 - uv.y);
        float facet = noise(vec2(uv.x * 42., uv.y * 360. + uTime * 1.6));
        float shaft = exp(-abs(p.x + (facet - 0.5) * (water + 0.035)) / (0.013 + water * 0.35));
        float fresnel = smoothstep(0., 0.04, water) * (1. - smoothstep(0.04, 0.37, water));
        col += vec3(1., .66, .25) * fresnel * shaft * (0.27 + 0.6 * uPulseWave) * smoothstep(.23,.86,facet);
        // Brass dial, twelve chapter marks and a slowly turning lotus.
        float a = atan(p.y, p.x + 0.00001);
        float rim = exp(-abs(d - 0.236) * 480.) + 0.36 * exp(-abs(d - 0.29) * 590.);
        float ticks = smoothstep(.91, .99, cos(a * 72.)) * smoothstep(.263,.276,d) * (1. - smoothstep(.281,.284,d));
        float jewels = exp(-length(vec2(d - .29, sin(a * 6.) * .052)) * 180.);
        float petals = exp(-abs(d - .155 - .047 * cos(8. * a + uTime * .5)) * 235.);
        float rays = pow(abs(cos(2. * a)), 70.) * exp(-d * 15.);
        col += vec3(1.,.68,.28) * (rim*.54 + ticks*.5 + jewels*1.6 + petals*.35 + rays*.84) * (1.-uStretch);
        col += vec3(0.15, 0.26, 0.34) * dust * (0.55 + uPulseWave * 0.9);

        // Cold Cyan (-X) and Warm Gold (+X) phase separation aura
        float leftMask = 1.0 - smoothstep(-0.75, 0.15, p.x);
        float rightMask = smoothstep(-0.15, 0.75, p.x);
        vec3 coldCol = vec3(0.0, 0.92, 1.0);
        vec3 warmCol = vec3(1.0, 0.78, 0.28);

        col += coldCol * (uColdCharge * 0.16 * exp(-d * 3.0) * (0.45 + 0.55 * leftMask));
        col += warmCol * (uWarmCharge * 0.16 * exp(-d * 3.0) * (0.45 + 0.55 * rightMask));

        // Standing wave concentric ring
        vec3 ringColor = mix(coldCol, warmCol, 0.5 + 0.5 * uWaveSignal);
        col += ringColor * (waveRing * 0.16 + secondHarmonic * 0.09);

        // Incandescent core
        vec3 coreColor = mix(vec3(1.0, 0.78, 0.34), vec3(0.8, 0.98, 1.0), uStretch);
        col += coreColor * (core + corona * 0.7);

        // Ghost hint reveals the hidden 1D X-axis line running through the 0D point!
        if (uHintGlow > 0.001) {
          float axisLine = exp(-abs(p.y) * 42.0) * uHintGlow;
          float travelingNode = exp(-length(p - vec2(sin(uTime * 2.2) * 0.95, 0.0)) * 9.0) * uHintGlow;
          col += vec3(0.0, 0.94, 1.0) * (axisLine * 0.55 + travelingNode * 1.1);
        }

        // Shockwave ring on Space pulse
        float shockR = fract(uTime * 0.8) * 1.8;
        float shock = exp(-abs(d - shockR) * 42.0) * uPulseWave * 0.27;
        col += vec3(0.85, 0.92, 1.0) * shock;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}
