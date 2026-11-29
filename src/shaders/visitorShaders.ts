import * as THREE from 'three';

/**
 * "Visitor" hologram material: how a higher-dimensional object looks to the WATCHER above a
 * lower world.
 *
 *  - Fresnel glass body so the whole shape reads at a glance.
 *  - Horizontal contour lines: the stack of slices the shape is made of. Every one of them is a
 *    2D shape a flat creature could meet; the brightest one, where the object pierces the y = 0
 *    world-sheet, is the slice the creature actually sees right now.
 *  - `side` splits the object at the sheet: the part below the world is drawn dim and cool,
 *    underneath the translucent floor, so it reads as "on the other side" of an infinitely thin
 *    world.
 */
export function createVisitorMaterial(colorHex: number, side: 1 | -1): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    // Above the sheet only the outer skin is needed; below it we look INTO the cut, so both sides
    side: side > 0 ? THREE.FrontSide : THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uSide: { value: side },
      uHighlight: { value: 0 },
      uSheetY: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uSide;
      uniform float uHighlight;
      uniform float uSheetY;

      void main() {
        float h = vWorldPos.y - uSheetY;
        if (uSide > 0.0 && h < -0.001) discard;
        if (uSide < 0.0 && h > 0.001) discard;

        vec3 n = normalize(vWorldNormal);
        vec3 v = normalize(cameraPosition - vWorldPos);
        float fres = pow(1.0 - abs(dot(n, v)), 2.2);

        // Stack of cross-sections, every 0.45 units of height
        float f = h / 0.45;
        float lineDist = abs(fract(f - 0.5) - 0.5) / max(fwidth(f), 1e-4);
        float contour = 1.0 - min(lineDist / 1.2, 1.0);

        // A slow scan travels through the slices, reading the shape one layer at a time
        float scanH = mod(uTime * 0.9, 7.0) - 3.5;
        float scan = exp(-abs(h - scanH) * 7.0);

        // The slice that touches the flat world blazes
        float band = exp(-abs(h) * 22.0);

        vec3 base = uColor * (0.03 + 0.48 * fres + 0.28 * contour + 0.12 * scan);
        vec3 col = base + vec3(1.0, 0.95, 0.8) * band * 0.75;
        col *= 0.6 + 0.55 * uHighlight;

        if (uSide < 0.0) {
          // Beneath the world: dimmer and colder
          col = mix(col, vec3(dot(col, vec3(0.3, 0.5, 0.2))) * vec3(0.55, 0.7, 1.0), 0.45) * 0.62;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

export interface VisitorHologram {
  /** Add this to the scene; position/rotate it like a normal object. */
  group: THREE.Group;
  materials: THREE.ShaderMaterial[];
  setTime(t: number): void;
  setHighlight(amount: number): void;
}

/**
 * Builds a visitor from one geometry as two meshes split at the world-sheet so the part
 * below can render underneath a translucent floor (renderOrder −2) and the part above on top
 * of it (renderOrder 2).
 */
export function createVisitorHologram(geometry: THREE.BufferGeometry, colorHex: number): VisitorHologram {
  const above = createVisitorMaterial(colorHex, 1);
  const below = createVisitorMaterial(colorHex, -1);
  const group = new THREE.Group();
  const aboveMesh = new THREE.Mesh(geometry, above);
  const belowMesh = new THREE.Mesh(geometry, below);
  aboveMesh.renderOrder = 2;
  belowMesh.renderOrder = -2;
  group.add(belowMesh, aboveMesh);
  const materials = [above, below];
  return {
    group,
    materials,
    setTime: (t) => materials.forEach((m) => (m.uniforms.uTime.value = t)),
    setHighlight: (a) => materials.forEach((m) => (m.uniforms.uHighlight.value = a)),
  };
}
