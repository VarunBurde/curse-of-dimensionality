import * as THREE from 'three';
import { randomStream } from '../core/roads/Crossing';
import type { Weather } from '../core/world/Weather';

/** A single draw for the moving weather front. Repeat each seeded drop in
 * world space and draw only its nearest copy. Walking, driving or turning
 * the camera moves through the shower without dragging it along. */
export class Downpour {
  private mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private count = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches ? 2700 : 5200;

  constructor(private scene: THREE.Scene) {
    const geometry = new THREE.InstancedBufferGeometry(), rand = randomStream(81675),
      seed = new Float32Array(this.count * 4);
    for (let i = 0; i < seed.length; i++) seed[i] = rand();
    geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    geometry.instanceCount = this.count;
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 }, uSky: { value: scene.fog?.color ?? new THREE.Color(0xffffff) },
        uAir: { value: new THREE.Vector4() }, uCalm: { value: 0 },
      },
      vertexShader: /* glsl */ `
        attribute vec4 seed;
        uniform float uTime, uCalm;
        uniform vec4 uAir;
        uniform vec3 uSky;
        varying vec2 vUv;
        varying vec4 vTint;
        void main(){
          float t = uTime, strength = dot(uAir.xyz,vec3(1.));
          float kind = seed.x * strength;
          float dry = step(uAir.x,kind), dust = step(uAir.x+uAir.y,kind);
          float rain = 1.-dry, snow = dry - dust;
          // Each flake has its own settling speed and a phase in the crosswind.
          float phase = seed.y * 56.7 + t;
          float size = .63 + .65 * seed.w;
          vec3 speed = mix(vec3(4.5,-18.*size,1.4),vec3(1.45,-1.94*size,.45),dry);
          speed = mix(speed,vec3(6.3*size,.24,.97),dust);
          vec3 wind = vec3(sin(phase), cos(phase*.87),sin(phase*1.3)) * dry;
          wind.x += 1.4 * uAir.w;
          vec3 extent = vec3(30.,18.,30.);
          vec3 rel = mod((seed.yzw-.5)*extent + speed*t + wind - cameraPosition,extent) - .5*extent;
          vec3 centre = mat3(viewMatrix)*rel;
          float dist = length(rel);
          float fade = smoothstep(1.15,3.3,dist) * (1.-smoothstep(10.,15.,dist));
          fade *= 1.-smoothstep(6.,9.,abs(rel.y));
          // Project the falling direction as well as the position. Looking
          // straight up shortens the streaks to round drops.
          vec3 fall = mat3(viewMatrix)*speed;
          vec2 projected = fall.xy + centre.xy * fall.z / max(.5,-centre.z);
          vec2 axis = normalize(projected + vec2(.0001));
          float width = mix(.0075,.025,dry) * size + .00053*dist;
          float halfLength = width + (rain+.68*dust) * min(.32, length(projected)*.009) * (1.-.4*uCalm);
          // A few larger, very soft sheets of windblown sand pass the lens.
          float wisp = dust * step(.965,seed.x);
          width += wisp*.48;
          halfLength += wisp*1.2;
          centre.xy += vec2(axis.y,-axis.x)*position.x*width + axis*position.y*halfLength;
          gl_Position = projectionMatrix * vec4(centre,1.);
          vUv = position.xy;
          vec3 tint = mix(vec3(.56,.76,.9), vec3(.91,.95,1.),snow);
          tint = mix(tint,vec3(.96,.56,.19),dust);
          tint *= .62 + .57 * sqrt(uSky);
          float opacity = mix(.43,.84,snow) - .13*dust - .22*wisp;
          vTint = vec4(tint, opacity * fade * strength * (1.-.48*uCalm));
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        varying vec4 vTint;
        void main(){
          float soft = 1.-smoothstep(.02,1.,dot(vUv,vUv));
          gl_FragColor = vec4(vTint.rgb,vTint.a*soft);
        }`,
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 7;
    scene.add(this.mesh);
  }

  update(camera: THREE.Camera, clock: number, weather: Weather, calm: boolean): void {
    const { rain, snow, dust, wind } = weather;
    this.mesh.visible = rain + snow + dust > .006;
    if (!this.mesh.visible) return;
    this.mesh.position.copy(camera.position);
    this.mesh.geometry.instanceCount = calm ? this.count / 2 : this.count;
    const u = this.mesh.material.uniforms;
    if (this.scene.fog) u.uSky.value = this.scene.fog.color;
    u.uAir.value.set(rain, snow, dust, wind);
    u.uTime.value = calm ? clock * .28 : clock;
    u.uCalm.value = +calm;
  }

  dispose(): void {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
