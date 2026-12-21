import * as THREE from 'three';
import { actOf } from '../core/Chapters';

/** Distant, dim scenery behind the emissive projection worlds. Only the
 * stars, figures and controls in front of the horizon are interactive. */
export class Horizon {
  private plate: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  constructor(stage: number) {
    const act = actOf(stage);
    this.plate = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms: {
        art: { value: new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}assets/ascent/acts.webp`) },
        corner: { value: new THREE.Vector2(act % 2, act < 2 ? 1 : 0) },
        strength: { value: stage === 1 ? .45 : .27 },
        aspect: { value: window.innerWidth / window.innerHeight },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, .9999, 1.);
        }`,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D art;
        uniform float aspect, strength;
        uniform vec2 corner;
        void main(){
          vec2 p = vUv - .5;
          vec2 uv = .5 + .985 * p * min(vec2(1.), vec2(aspect / 1.77778, 1.77778 / aspect));
          vec3 color = texture2D(art, (uv + corner) * .5).rgb;
          float fade = .36 + smoothstep(.0,.46,abs(p.y))*.64;
          gl_FragColor = vec4(vec3(.012,.033,.062) + color * strength * fade, 1.);
        }`,
    }));
    this.plate.frustumCulled = false;
    this.plate.renderOrder = -100;
  }
  add(scene: THREE.Scene): void { scene.add(this.plate); }
  resize(): void { this.plate.material.uniforms.aspect.value = window.innerWidth / window.innerHeight; }
  dispose(): void {
    this.plate.removeFromParent();
    this.plate.geometry.dispose();
    this.plate.material.uniforms.art.value.dispose();
    this.plate.material.dispose();
  }
}

/** A single draw for the grass, with darker roots and scattered sunlit seed heads. */
export function meadow(w: number, d: number, path?: (x: number, z: number) => number): THREE.Mesh {
  let seed = Math.floor(w * 479 + d * 3127);
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const count = Math.min(70000, Math.round(w * d * 14));
  const coords = new Float32Array(count * 9), rgb = new Float32Array(count * 9);
  const shade = new THREE.Color(0x6b8149);
  const olive = new THREE.Color(0x99ab66), sun = new THREE.Color(0xf8d369);
  const tip = new THREE.Color();
  let blades = 0;
  for (let i = 0; i < count; i++) {
    const x = (rnd() - .5) * w, z = (rnd() - .5) * d;
    if (path && path(x,z) > rnd()) continue;
    const angle = rnd() * Math.PI;
    const width = rnd() * .034 + .009;
    const dx = Math.sin(angle) * width, dz = Math.cos(angle) * width;
    const patch = .5 + .25 * Math.sin(x * .71 + z) + .25 * Math.cos(z * 1.8 - x);
    const h = .05 + patch * (.09 + rnd() * .27);
    const k = blades++ * 9;
    coords.set([x-dx,0,z-dz,x+dx,0,z+dz,x+.035+dx,h,z+dz], k);
    shade.toArray(rgb, k);
    shade.toArray(rgb, k + 3);
    tip.copy(olive).lerp(sun, rnd() * patch).toArray(rgb, k + 6);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(coords, 3));
  g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  g.setDrawRange(0, blades*3);
  g.computeVertexNormals();
  const turf = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x242c0f });
  // Gusts roll across the field; roots stay put.
  const wind = { value: 0 };
  turf.onBeforeCompile = (s) => {
    s.uniforms.uWind = wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float gust=sin(position.x*.35+position.z*.2-uWind*1.6)*.5+sin(position.x*1.7-position.z*1.1-uWind*3.1)*.25+.35;
      transformed.xz+=vec2(.9,.45)*gust*position.y*.55;`
    );
  };
  const field = new THREE.Mesh(g, turf);
  field.onBeforeRender = () => { wind.value = performance.now() / 1000; };
  field.receiveShadow = true;
  return field;
}

/** Continuous ridges with two distances, one mesh and snow that collects on flatter slopes. */
export function peaks(count: number, radius: number, color: number): THREE.Mesh {
  const columns = count * 18;
  const rows = 12;
  const pos: number[] = [], colors: number[] = [], faces: number[] = [];
  const rock = new THREE.Color(color), snow = new THREE.Color(0xffedd2), tone = new THREE.Color();
  for (let layer = 0; layer < 2; layer++) {
    const base = pos.length / 3;
    for (let i = 0; i <= columns; i++) {
      const a = i / columns * Math.PI * 2;
      const h = (21 + 7 * Math.sin(a * 7 + layer) + 5 * Math.cos(a * 18 - layer) +
        2.5 * Math.cos(a * 37) + 2.6 * Math.sin(a * 81 + layer)) * (1 - layer * .53);
      for (let j = 0; j <= rows; j++) {
        const v = j/rows, r = radius * (0.64 + .38 * v - .22 * layer) + Math.cos(a * 33) * 3;
        const y = h * v + (1 - v) * (-6 + Math.cos(a * 54 + j) * 2.9);
        pos.push(r * Math.cos(a), y, r * Math.sin(a));
        const frost = THREE.MathUtils.smoothstep(y + Math.sin(a * 121)*2, 19, 25);
        tone.copy(rock).multiplyScalar(.54 + .15 * Math.sin(a * 29) - .2 * layer).lerp(snow,frost);
        colors.push(tone.r, tone.g, tone.b);
        if (i < columns && j < rows) {
          const k = base + i * (rows + 1) + j, next = k + rows + 1;
          faces.push(k,next,k+1, k+1,next,next+1);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide}));
}
