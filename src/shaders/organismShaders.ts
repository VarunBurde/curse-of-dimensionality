import * as THREE from 'three';

/**
 * Translucent bioluminescent organism membrane shader with Fresnel rim glow,
 * subtle internal cytoplasmic shimmer, and peristaltic pulse waves.
 * Used for the 1D Bacterium-Worm and 2D Flatworm.
 */
export function createBioluminescentMembraneMaterial(
  coreHex: number,
  rimHex: number,
  opacity = 0.86
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uCoreColor: { value: new THREE.Color(coreHex) },
      uRimColor: { value: new THREE.Color(rimHex) },
      uOpacity: { value: opacity },
      uPulseSpeed: { value: 2.6 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;

      uniform float uTime;
      uniform vec3 uCoreColor;
      uniform vec3 uRimColor;
      uniform float uOpacity;
      uniform float uPulseSpeed;

      void main() {
        float ndotv = abs(dot(normalize(vNormal), normalize(vViewDir)));
        float fresnel = pow(1.0 - clamp(ndotv, 0.0, 1.0), 2.1);

        // Organic cytoplasmic wave traveling along organism axis
        float wave = 0.5 + 0.5 * sin(vLocalPos.x * 7.5 - uTime * uPulseSpeed + vLocalPos.y * 4.0);
        float subWave = 0.5 + 0.5 * sin(vLocalPos.z * 9.0 + uTime * (uPulseSpeed * 0.7));

        vec3 col = mix(uCoreColor * (0.48 + 0.28 * wave), uRimColor * 0.96, fresnel);
        col += uRimColor * pow(fresnel, 3.4) * (0.34 + 0.22 * subWave);

        float alpha = clamp(uOpacity * (0.44 + fresnel * 0.68 + wave * 0.12), 0.22, 0.96);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Hypnotic Higher-Dimensional Being Hyper-Eye shader.
 * Renders an iridescent swirling multidimensional iris, shifting cyan/violet/gold
 * caustics, and an abyssal pupil that subtly dilates as it watches the player.
 */
export function createSeraphicEyeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: false,
    uniforms: {
      uTime: { value: 0 },
      uFocus: { value: 0.45 }, // 0..1 intensity when intently observing / pulsing
      uPrimaryColor: { value: new THREE.Color(0x00f0ff) },
      uSecondaryColor: { value: new THREE.Color(0xff00aa) },
      uGoldColor: { value: new THREE.Color(0xf5c451) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vLocalPos = normalize(position);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vLocalPos;
      varying vec3 vNormal;
      varying vec3 vViewDir;

      uniform float uTime;
      uniform float uFocus;
      uniform vec3 uPrimaryColor;
      uniform vec3 uSecondaryColor;
      uniform vec3 uGoldColor;

      void main() {
        // Eye looks forward along +Z in local space
        vec2 irisUV = vLocalPos.xy;
        float r = length(irisUV);
        float angle = atan(irisUV.y, irisUV.x);
        float frontFacing = smoothstep(-0.1, 0.45, vLocalPos.z);

        // Dilating abyssal pupil (crisp unmistakable dark cosmic pupil even under bloom!)
        float pupilRadius = 0.30 - 0.045 * uFocus + 0.015 * sin(uTime * 2.2);
        vec2 pupilCoord = vec2(irisUV.x * (1.0 + uFocus * 0.42), irisUV.y);
        float pupilDist = length(pupilCoord);
        float pupilMask = smoothstep(pupilRadius - 0.025, pupilRadius + 0.025, pupilDist);

        // Radial iris filaments & concentric dimensional rings
        float spokes = 0.5 + 0.5 * sin(angle * 18.0 + sin(r * 16.0 - uTime * 2.4) * 1.4);
        float rings = 0.5 + 0.5 * sin(r * 34.0 - uTime * 3.1);
        float irisBand = smoothstep(0.76, 0.48, r) * frontFacing;

        vec3 irisHue = mix(uPrimaryColor, uSecondaryColor, 0.5 + 0.5 * sin(angle * 3.0 + uTime * 0.9));
        irisHue = mix(irisHue, uGoldColor, pow(rings * spokes, 2.0) * 0.58);

        // Outer metallic obsidian-slate sclera so the iris & dark pupil have dramatic contrast!
        vec3 sclera = mix(vec3(0.03, 0.04, 0.09), vec3(0.22, 0.28, 0.38), smoothstep(0.92, 0.66, r) * frontFacing);

        vec3 col = mix(sclera, irisHue * (0.55 + 0.35 * spokes + uFocus * 0.22), irisBand);

        // Golden limbal ring around iris edge
        float limbal = exp(-abs(r - 0.66) * 26.0) * frontFacing;
        col += uGoldColor * limbal * 0.78;

        // Apply deep cosmic void pupil (true OLED black center!)
        vec3 voidCol = vec3(0.005, 0.005, 0.015) + uSecondaryColor * 0.04 * exp(-pupilDist * 10.0);
        col = mix(voidCol, col, mix(1.0, pupilMask, frontFacing));

        // Subtle razor catchlight sparkle near upper-right edge of pupil
        float glint = exp(-length(irisUV - vec2(0.16, 0.17)) * 26.0) * frontFacing;
        col += vec3(0.95, 0.98, 1.0) * glint * 0.72;

        // Fresnel cosmic sheen on outer rim
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewDir))), 3.0);
        col += mix(uPrimaryColor, uGoldColor, 0.5) * fresnel * (0.38 + uFocus * 0.25);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Translucent luminous skin/astral silhouette shader for the 3D Human POV hands
 * and 3rd-person Human Avatar so it fits the obsidian-emerald-gold Monolith aesthetic.
 */
export function createHumanAuraMaterial(
  baseHex = 0x16242b,
  rimHex = 0x6ee7b7,
  opacity = 0.88
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    uniforms: {
      uTime: { value: 0 },
      uBaseColor: { value: new THREE.Color(baseHex) },
      uRimColor: { value: new THREE.Color(rimHex) },
      uAccentColor: { value: new THREE.Color(0xf5c451) },
      uOpacity: { value: opacity },
      uEnergy: { value: 0.25 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 mvPos = viewMatrix * wp;
        vNormal = normalize(normalMatrix * normal);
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
      uniform vec3 uBaseColor;
      uniform vec3 uRimColor;
      uniform vec3 uAccentColor;
      uniform float uOpacity;
      uniform float uEnergy;

      void main() {
        vec3 n = normalize(vNormal);
        vec3 v = normalize(vViewDir);
        float ndotv = clamp(dot(n, v), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.3);

        // Soft studio key-light shading so sculpted human anatomy reads cleanly in 3D
        vec3 lightDir = normalize(vec3(0.45, 0.8, 0.55));
        float diffuse = 0.35 + 0.65 * max(0.0, dot(n, lightDir));

        // Subtle biometric contour lines flowing softly over the form
        float contour = 0.5 + 0.5 * sin(vWorldPos.y * 22.0 - uTime * 2.0);
        vec3 rimTint = mix(uRimColor, uAccentColor, uEnergy * 0.55);

        vec3 col = uBaseColor * diffuse + rimTint * fresnel * (1.15 + uEnergy * 0.75);
        col += rimTint * pow(contour, 6.0) * 0.14 * (0.4 + uEnergy);

        float alpha = clamp(uOpacity * (0.72 + fresnel * 0.28), 0.25, 0.98);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Luminous bioluminescent energy barrier / organic slice shader for 1D and 2D obstacles.
 */
export function createEnergySliceMaterial(hexColor: number, opacity = 0.92): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(hexColor) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;

      void main() {
        float fresnel = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewDir))), 1.8);
        float band = 0.72 + 0.28 * sin(vUv.x * 16.0 - uTime * 3.8);
        float edge = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.86, vUv.x);
        vec3 col = uColor * (0.65 + 0.45 * band) + vec3(1.0, 0.98, 0.9) * (fresnel * 0.65 + (1.0 - edge) * 0.35);
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
  });
}
