import * as THREE from 'three';
import { TOWNS, WORLD_R, ground } from '../core/world/Land';
import { countryOf } from '../core/world/Journey';
import { openLane } from '../core/world/Lane';
import type { Realm } from '../core/world/Realm';

const MOST = 1500,
  STEP = 15,
  /** Nobody's country, and never shut: the way out, and all that lies past the homeland. */
  OPEN = TOWNS.length;
const open = (x: number, z: number): boolean => Math.hypot(x, z) > WORLD_R || openLane(x, z);
/** A bank is wide: it stands back from the way out by as much, so that this can be seen to be one. */
const crowds = (x: number, z: number): boolean => {
  for (let a = 0; a < 8; a++) for (const r of [8, 16]) if (openLane(x + Math.cos(a * 0.785) * r, z + Math.sin(a * 0.785) * r)) return true;
  return false;
};
/** The mist along the edge of every country the story has not come to. It stands where walking in is walking out again. */
export class MistWall {
  private mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private key = '';
  private still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  /** Whose country each point of the land is, worked out once. */
  private static land: Int8Array | null = null;
  private static readonly n = Math.ceil((WORLD_R * 2 + 40) / STEP);

  constructor(private scene: THREE.Scene, private realm: Realm) {
    const plane = new THREE.PlaneGeometry(1, 1);
    this.mesh = new THREE.InstancedMesh(
      plane,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uT: { value: 0 }, uK: { value: 1 }, uC: { value: new THREE.Color() } },
        // (each bank faces the eye, thins out close by so that it never fills the glass, and is not drawn far off)
        vertexShader: `uniform float uT; varying vec2 vU; varying float vS, vA;
          void main(){ vec3 o=instanceMatrix[3].xyz; float s=instanceMatrix[0].x, w=o.x*.7+o.z; vU=uv*2.-1.; vS=w;
            o.y+=1.6*sin(uT*.3+w*1.7); o.xz+=2.*vec2(sin(uT*.21+w),cos(uT*.17+w*1.3));
            vec4 p=viewMatrix*vec4(o,1.); float d=length(p.xyz); vA=smoothstep(7.,34.,d)*(1.-smoothstep(330.,470.,d));
            p.xy+=position.xy*vec2(s,s*.72)*step(.004,vA); gl_Position=projectionMatrix*p; }`,
        fragmentShader: `uniform float uK; uniform vec3 uC; varying vec2 vU; varying float vS, vA;
          void main(){ float r=length(vU+.14*sin(vU.yx*5.+vS)); float a=.9*uK*vA*smoothstep(1.,.12,r); if(a<.004) discard; gl_FragColor=vec4(uC*(.8+.09*vU.y),a);
            #include <colorspace_fragment>
          }`,
      }),
      MOST
    );
    this.mesh.count = 0;
    this.mesh.renderOrder = 6;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  private build(): void {
    const n = MistWall.n,
      at = (i: number) => (i + 0.5) * STEP - (n * STEP) / 2;
    if (!MistWall.land) {
      MistWall.land = new Int8Array(n * n);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) MistWall.land[j * n + i] = open(at(i), at(j)) ? OPEN : countryOf(at(i), at(j));
    }
    const land = MistWall.land,
      shut = TOWNS.map((_, t) => this.realm.lost(t)),
      o = new THREE.Object3D();
    let k = 0;
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) {
      const x = at(i),
        z = at(j);
      if (!shut[land[j * n + i]] ) continue;
      // how deep in: on the edge itself, or one or two steps behind it
      let deep = 9;
      for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
        const c = land[Math.min(n - 1, Math.max(0, j + b)) * n + Math.min(n - 1, Math.max(0, i + a))];
        if (!shut[c]) deep = Math.min(deep, Math.max(Math.abs(a), Math.abs(b)));
      }
      if (deep > 2 || crowds(x, z)) continue;
      for (let up = 0; up < deep + 1 && k < MOST; up++) {
        const w = i * 5 + j * 11 + up * 3;
        o.position.set(x + ((w * 7) % 9) - 4, Math.max(-1, ground(x, z)) + 4 + up * 17 + (w % 5), z + ((w * 5) % 9) - 4);
        o.scale.setScalar(30 + (w % 5) * 3 + up * 5);
        o.updateMatrix();
        this.mesh.setMatrixAt(k++, o.matrix);
      }
    }
    this.mesh.count = k;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  draw(dt: number, t: number, fog: THREE.Color): void {
    const u = this.mesh.material.uniforms;
    let key = '';
    for (let i = 0; i < TOWNS.length; i++) key += this.realm.lost(i) ? 1 : 0;
    if (key !== this.key) {
      // what has gone thins away first; then the wall stands where it now belongs
      if (this.key) u.uK.value -= this.still ? 1 : dt / 3.5;
      if (!this.key || u.uK.value <= 0) {
        this.key = key;
        this.build();
      }
    } else if (u.uK.value < 1) u.uK.value = Math.min(1, u.uK.value + dt / 2);
    u.uT.value = this.still ? 0 : t;
    (u.uC.value as THREE.Color).copy(fog).lerp(WHITE, 0.25);
    this.mesh.visible = this.mesh.count > 0;
  }
  dispose(): void {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.dispose();
  }
}
const WHITE = new THREE.Color(1, 1, 1);
