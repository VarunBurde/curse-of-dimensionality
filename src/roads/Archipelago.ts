import * as THREE from 'three';
import { ShadowDouble } from './ShadowDouble';
import { Crossing, randomStream } from '../core/roads/Crossing';
import { ROADS, TONES } from '../core/roads/Atlas';
import { Temple, RADIUS } from '../core/roads/Temple';
import { HumanCharacter, loadHumanAssets } from '../entities/HumanCharacter';

const TAU = Math.PI * 2;
const GOLD = 0xf6bc57,
  INK = 0x18283b,
  SKY = 0x5ceaff,
  FIRE = 0xff484c;
const PLAYERS = [GOLD, SKY, 0xff74bf];
const colours = [0x93b2a9, 0x9bb8ae, 0x96b2a6, 0x8da8a4];
const shapes = () => ({
  block: new THREE.BoxGeometry(),
  drum: new THREE.CylinderGeometry(1, 1, 1, 48),
  crown: new THREE.CylinderGeometry(0.42, 1, 1, 8),
  leaf: new THREE.DodecahedronGeometry(1),
  jewel: new THREE.OctahedronGeometry(1),
  ring: new THREE.RingGeometry(0.937, 1, 48).rotateX(-Math.PI / 2),
  dash: new THREE.BoxGeometry(),
  disc: new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2),
  ember: new THREE.OctahedronGeometry(1),
  blade: new THREE.RingGeometry(0.87, 1, 48, 1, 0, Math.PI * 1.57).rotateX(-Math.PI / 2),
});
type Shape = keyof ReturnType<typeof shapes>;

/** Reuse per-shape instance buffers across frames. The stonework goes in a
 * separate, static batch so a moving lamp never reuploads the whole coast. */
class Batch {
  private meshes = new Map<Shape, THREE.InstancedMesh>();
  private lit = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  private bright = new THREE.MeshBasicMaterial({ toneMapped: false, side: THREE.DoubleSide });
  private shade = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.38, depthWrite: false });
  private parts = shapes();
  private tmp = new THREE.Object3D();
  private colour = new THREE.Color();
  constructor(private scene: THREE.Scene) {}

  begin(): void {
    for (const mesh of this.meshes.values()) mesh.count = 0;
  }

  add(key: Shape, c: number, x: number, y: number, z: number, w: number, h = w, d = w, ry = 0, rz = 0, rx = 0): void {
    let mesh = this.meshes.get(key);
    if (!mesh) {
      const material =
        key === 'disc' ? this.shade : ['ring', 'dash', 'ember', 'blade'].includes(key) ? this.bright : this.lit;
      mesh = new THREE.InstancedMesh(this.parts[key], material, key === 'block' ? 4096 : 2048);
      mesh.frustumCulled = false;
      mesh.receiveShadow = material === this.lit;
      mesh.count = 0;
      this.scene.add(mesh);
      this.meshes.set(key, mesh);
    }
    const m = this.tmp;
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    m.rotation.set(rx, ry, rz, 'YXZ');
    m.updateMatrix();
    mesh.setMatrixAt(mesh.count, m.matrix);
    mesh.setColorAt(mesh.count++, this.colour.setHex(c));
  }

  commit(): void {
    for (const mesh of this.meshes.values()) {
      if (!mesh.count) continue;
      mesh.instanceMatrix.clearUpdateRanges();
      mesh.instanceMatrix.addUpdateRange(0, 16 * mesh.count);
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) {
        mesh.instanceColor.clearUpdateRanges();
        mesh.instanceColor.addUpdateRange(0, 3 * mesh.count);
        mesh.instanceColor.needsUpdate = true;
      }
    }
  }
  dispose(): void {
    for (const m of this.meshes.values()) m.dispose();
    for (const g of Object.values(this.parts)) g.dispose();
    this.lit.dispose();
    this.bright.dispose();
    this.shade.dispose();
  }
}

function sea(tint: number): THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> {
  const material = new THREE.ShaderMaterial({
    uniforms: { tide: { value: 0 }, tint: { value: new THREE.Color(tint) } },
    vertexShader: `
      varying vec2 p;
      void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }
    `,
    fragmentShader: `
      varying vec2 p;
      uniform float tide;
      uniform vec3 tint;
      void main(){
        vec2 q=p*vec2(.7,2.3);
        float wave=sin(q.x*.6+tide+cos(q.y*.7))+sin(q.y+sin(q.x*.37+tide*.4));
        float w=sin(q.y*4.+wave+tide+cos(q.x*1.35))+sin(q.x*1.3+tide*.4+wave);
        vec3 col=tint*(.8+.19*wave+.065*w);
        col+=smoothstep(1.73,2.,w)*vec3(.09,.16,.19)*(.5+.5*sin(p.y*8.));
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -0.72;
  return mesh;
}

export class Archipelago {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.OrthographicCamera(-12, 12, 10, -10, 0.1, 150);
  private stone = new Batch(this.scene);
  private fx = new Batch(this.scene);
  private water: ReturnType<typeof sea>;
  private heroes: (HumanCharacter | undefined)[] = [];
  private shadows: (ShadowDouble | undefined)[] = [];
  private alive = true;
  private t = 0;
  private last = -1;
  private hop = 0;
  private x = 0;
  private z = 0;
  private yaw = 0;
  private cx = 0;
  private cz = 0;
  private zoom = 0;
  private current: Crossing | null;
  private key = new THREE.DirectionalLight(0xffe6bb, 2.75);

  constructor(
    private dim: number,
    readonly leg: number,
    map: Crossing | null
  ) {
    this.current = map;
    this.water = sea(ROADS[dim].sea);
    this.scene.add(this.water, new THREE.HemisphereLight(0xeafaff, 0xa99199, 1.72), this.key, this.key.target);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    Object.assign(this.key.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 0.5, far: 65 });
    this.key.shadow.camera.updateProjectionMatrix();
    this.key.shadow.bias = -0.0003;
    this.key.shadow.normalBias = 0.023;
    if (map) {
      this.coast(map);
      this.last = map.state.at;
      this.cx = this.x = this.px(this.last);
      this.cz = this.z = this.pz(this.last);
    } else this.court();
    this.stone.commit();
    void loadHumanAssets()
      .then((assets) => {
        if (!this.alive) return;
        this.heroes[0] = new HumanCharacter(assets, map ? 1.68 : 2.12);
        this.scene.add(this.heroes[0].group);
      })
      .catch(() => {
        /* The guiding flame remains playable without the model. */
      });
  }

  private px(p: number): number {
    return 2 * (p % this.current!.width) - this.current!.width + 1;
  }
  private pz(p: number): number {
    return 2 * Math.floor(p / this.current!.width) - this.current!.height + 1;
  }

  private tree(x: number, z: number, k: number): void {
    const b = this.stone;
    b.add('leaf', 0x374b51, x, -0.62, z, 1.12 * k, 0.85 * k, 1.1 * k);
    b.add('crown', 0x602f26, x, 0.58 * k, z, 0.19 * k, 1.7 * k, 0.19 * k, 0, -0.15);
    for (let i = 0; i < 5; i++) {
      const a = (TAU * i) / 5;
      const c = i === 1 ? 0xffb65c : ROADS[this.dim].foliage;
      b.add(
        'leaf',
        c,
        x + Math.cos(a) * 0.55 * k,
        (1.58 + 0.34 * Math.cos(a)) * k,
        z + Math.sin(a) * 0.53 * k,
        0.81 * k,
        0.76 * k,
        0.8 * k,
        i
      );
      b.add('leaf', 0xffdf94, x + Math.cos(a) * 0.95 * k, 1.93 * k, z + Math.sin(a) * 0.95 * k, 0.12 * k);
    }
  }

  private arch(x: number, z: number, k: number): void {
    const b = this.stone;
    for (const sign of [-1, 1]) {
      b.add('crown', 0xc87038, x + sign * 0.94 * k, 1.22 * k, z, 0.22 * k, 2.6 * k, 0.22 * k);
      for (const y of [0.16, 0.4, 2.24, 2.48])
        b.add('block', GOLD, x + sign * 0.94 * k, y * k, z, 0.41 * k, 0.14 * k, 0.42 * k);
    }
    b.add('block', 0xc84e2d, x, 2.58 * k, z, 2.9 * k, 0.25 * k, 0.52 * k);
    b.add('crown', INK, x, 2.86 * k, z, 1.93 * k, 0.48 * k, 0.7 * k);
    b.add('block', GOLD, x, 3.08 * k, z, 2.1 * k, 0.09 * k, 0.35 * k);
    b.add('crown', GOLD, x, 3.34 * k, z, 0.18 * k, 0.52 * k, 0.18 * k);
    b.add('ember', 0xffdd8b, x, 2.17 * k, z, 0.19 * k, 0.34 * k, 0.19 * k);
  }

  private coast(map: Crossing): void {
    const b = this.stone,
      rand = randomStream(781 + this.dim * 36 + this.leg);
    for (let p = 0; p < map.floor.length; p++) {
      const x = this.px(p),
        z = this.pz(p);
      if (!map.floor[p]) {
        if (!map.floor[p - map.width] && this.dim !== 8 && rand() < 0.12) this.tree(x, z, 0.32 + rand() * 0.23);
        else if (rand() < 0.28) {
          b.add('leaf', 0x477578, x, -0.69, z, 0.71, 0.18, 0.66);
          for (let i = 0; i < 5; i++) b.add('jewel', 0xff92b0, x, -0.46, z, 0.11, 0.28, 0.11, i * 1.257, 0.75);
        }
        continue;
      }
      if (map.seal[p] >= 0) continue;
      const thin = this.dim === 1 && Math.floor(p / map.width) % 2;
      if (thin) {
        b.add('dash', SKY, x, -0.18, z, 0.085, 0.04, 2.1);
        continue;
      }
      b.add('block', 0x304757, x, -0.74, z, 1.94, 1.13, 1.94);
      b.add('block', 0xcd8f46, x, -0.27, z, 1.99, 0.07, 1.99);
      b.add('block', colours[Math.floor(rand() * 4)], x, -0.11, z, 1.975, 0.22, 1.975);
      if (map.strands.has(p) || (this.dim === 9 && map.junctions.has(p))) {
        b.add('ring', this.dim === 1 ? SKY : INK, x, 0.03, z, 0.53, 1, 0.53);
        b.add('dash', INK, x, 0.023, z, 0.31, 0.025, 0.31, 0.785);
      } else {
        b.add('block', 0x658589, x, 0.004, z, 0.27, 0.015, 0.27, 0.785);
      }
      for (let j = 0; j < 4; j++) {
        if (map.floor[p + map.directions[j]] && !(j % 2 && x === (j === 1 ? map.width - 1 : 1 - map.width))) continue;
        const a = (j * TAU) / 4;
        b.add('block', 0x5e766d, x + 0.89 * Math.sin(a), 0.05, z - 0.89 * Math.cos(a), 1.79, 0.11, 0.12, a);
      }
    }
    this.arch(this.px(map.exit), this.pz(map.exit) - 0.45, 0.94);
    for (let i = 0; i < 62; i++) {
      const a = rand() * TAU,
        r = 1.22 + rand() * 0.32;
      const x = Math.sin(a) * (map.width + 1) * r,
        z = Math.cos(a) * (map.height + 1) * r;
      if (Math.abs(x) > map.width + 2 || Math.abs(z) > map.height + 4) this.tree(x, z, 0.6 + rand());
    }
  }

  private court(): void {
    const b = this.stone;
    b.add('drum', 0x314962, 0, -1.05, 0, 10.3, 1.63, 10.3);
    b.add('drum', 0x965337, 0, -0.27, 0, 10, 0.29, 10);
    b.add('drum', 0x496271, 0, -0.08, 0, 9.76, 0.16, 9.76);
    for (const r of [1.25, 1.5, 4.9, 5, 8.64, 9.05, 9.36]) {
      b.add('ring', r === 9.05 ? GOLD : 0x28424e, 0, 0.008, 0, r, 1, r);
    }
    for (let i = 0; i < 32; i++) {
      const a = (TAU * i) / 32,
        x = Math.sin(a),
        z = Math.cos(a);
      b.add('block', 0xa69361, x * 7, 0.01, z * 7, 0.035, 0.012, 3.8, a);
      b.add('block', 0xddac59, x * 8.34, 0.015, z * 8.34, 0.29, 0.022, 0.29, a + 0.785);
      if (i % 2 === 0) {
        b.add('leaf', 0x3e535f, x * 3, 0.012, z * 3, 0.66, 0.052, 1.87, a);
        b.add('jewel', 0x96714b, x * 3.4, 0.06, z * 3.4, 0.12, 0.022, 0.79, a);
        if (i % 4) {
          b.add('drum', 0x384150, x * 9.8, 0.37, z * 9.8, 0.49, 1.13, 0.49);
          b.add('crown', GOLD, x * 9.8, 1.13, z * 9.8, 0.47, 0.45, 0.47);
          b.add('ember', 0xffce65, x * 9.8, 1.6, z * 9.8, 0.22, 0.56, 0.22);
        }
      }
      if (i % 4 === 1 || i % 4 === 0) this.tree(x * 13, z * 14.7, 1.2 + 0.31 * Math.sin(i));
      if (i % 4 === 2) {
        b.add('crown', 0x2c4858, x * 15, 0, z * 15, 1.6, 3, 1.6);
        for (let j = 0; j < 4; j++) {
          b.add('crown', j % 2 ? 0x935638 : INK, x * 15, 1.6 + j * 0.73, z * 15, 2 - j * 0.32, 0.95, 2 - j * 0.32);
          b.add('crown', GOLD, x * 15, 1.3 + j * 0.73, z * 15, 2.04 - j * 0.32, 0.17, 2.04 - j * 0.32);
        }
      }
    }
    this.arch(0, -9.3, 1.8);
  }

  private lamp(x: number, z: number, colour: number, k = 1): void {
    const b = this.fx,
      y = (1.28 + 0.14 * Math.sin(this.t * 3 + x)) * k;
    b.add('crown', 0x613b33, x, 0.25 * k, z, 0.4 * k, 0.5 * k, 0.4 * k);
    b.add('drum', GOLD, x, 0.57 * k, z, 0.34 * k, 0.18 * k, 0.34 * k);
    b.add('ember', colour, x, y, z, 0.33 * k, 0.69 * k, 0.33 * k, this.t);
    b.add('ring', colour, x, 0.08, z, 0.76 * k, 1, 0.76 * k);
    b.add('ring', colour, x, y, z, 0.66 * k, 1, 0.66 * k, this.t, 0.1, Math.PI / 2);
    b.add('disc', colour, x, 0.04, z, 1.08 * k, 1, 1.08 * k);
    for (let j = 0; j < 5; j++) {
      const a = this.t + j * 1.257;
      b.add('ember', colour, x + 0.53 * Math.cos(a), y + 0.3 * Math.sin(a * 2), z + 0.53 * Math.sin(a), 0.064);
    }
  }

  private double(slot: number, x: number, z: number): void {
    const hero = this.heroes[slot];
    if (!hero) return;
    let shadow = this.shadows[slot];
    if (!shadow) {
      shadow = this.shadows[slot] = new ShadowDouble(hero.group, [0x82a7ff, 0x53f8ff, 0xfa82d9][slot]);
      this.scene.add(shadow.group);
    }
    shadow.project(x, z);
  }

  private traveller(
    slot: number,
    x: number,
    z: number,
    face: number,
    speed: number,
    dt: number,
    cast: number,
    lift = 0,
    k = 1
  ): void {
    const b = this.fx,
      colour = PLAYERS[slot];
    b.add('disc', 0x060f19, x, 0.083, z, 0.56 * k, 1, 0.46 * k);
    b.add('ring', colour, x, 0.09, z, 0.71 * k, 1, 0.71 * k);
    const hero = this.heroes[slot];
    if (hero) {
      hero.group.visible = true;
      hero.group.position.set(x, lift + 0.08, z);
      hero.group.rotation.y = face;
      hero.group.scale.setScalar(k);
      hero.update(dt, speed, cast, lift > 0.1);
    } else {
      b.add('ember', colour, x, 0.96 + lift, z, 0.43, 0.88, 0.43, this.t);
      if (slot && !this.loading.has(slot)) {
        this.loading.add(slot);
        void loadHumanAssets()
          .then((assets) => {
            if (!this.alive) return;
            const other = new HumanCharacter(assets, this.current ? 1.68 : 2.12);
            other.setAccent('#' + colour.toString(16).padStart(6, '0'));
            this.heroes[slot] = other;
            this.scene.add(other.group);
          })
          .catch(() => {});
      }
    }
  }
  private loading = new Set<number>();

  private walk(dt: number, map: Crossing, slot: number, party: number[], overview: boolean): void {
    const b = this.fx,
      s = map.state;
    for (let p = 0; p < map.floor.length; p++) {
      if (map.seal[p] < 0) continue;
      const c = TONES[map.seal[p]],
        solid = map.solid(p);
      const x = this.px(p),
        z = this.pz(p);
      b.add('block', solid ? c : INK, x, solid ? -0.13 : -0.48, z, 1.96, 0.27, 1.96);
      for (let j = 0; j <= map.seal[p]; j++)
        b.add('dash', solid ? INK : c, x + 0.39 * (j - map.seal[p] / 2), solid ? 0.02 : -0.31, z, 0.17, 0.05, 1.08);
      if (!solid) b.add('ring', c, x, -0.3, z, 0.81, 1, 0.81);
    }
    if (map.leg === 1) this.lamp(this.px(map.start), this.pz(map.start), SKY);
    const targets = map.targets;
    for (let i = 0; i < map.lights.length; i++) {
      const p = map.lights[i],
        x = this.px(p),
        z = this.pz(p);
      if (s.lit & (1 << i)) b.add('ring', 0x56be91, x, 0.036, z, 0.46, 1, 0.46);
      else if (i !== s.cargo) {
        const active = targets.includes(p);
        this.lamp(x, z, active ? (this.dim === 6 && i % 2 ? SKY : GOLD) : 0x738499, active ? 1.25 : 0.64);
      }
    }
    const anchor = map.anchor;
    if (anchor >= 0) {
      const ax = this.px(anchor),
        az = this.pz(anchor);
      b.add('ring', 0xc784ff, ax, 0.06, az, 0.85, 1, 0.85);
      for (let i = 0; i < 4; i++)
        b.add('dash', 0xab53ff, ax, 0.074, az, 1.24, 0.03, 0.15, this.t * 0.24 + (i * Math.PI) / 4);
    }
    const exit = this.px(map.exit),
      ez = this.pz(map.exit);
    b.add('ring', s.lit === map.full ? 0xffffff : 0x697374, exit, 0.04, ez, 0.76, 1, 0.76);
    if (s.lit === map.full) b.add('ember', 0xfff8e9, exit, 1, ez, 0.55, 1.14, 0.55, this.t);
    const x = this.px(s.at),
      z = this.pz(s.at);
    if (s.at !== this.last) {
      this.hop = Math.hypot(this.x - x, this.z - z) > 2.6 ? 1 : 0;
      this.yaw = Math.atan2(x - this.x, z - this.z);
      this.last = s.at;
    }
    const speed = Math.hypot(x - this.x, z - this.z);
    this.hop = Math.max(0, this.hop - dt * 4.5);
    this.x = THREE.MathUtils.damp(this.x, x, 22, dt);
    this.z = THREE.MathUtils.damp(this.z, z, 22, dt);
    if (!map.floor[s.at]) b.add('block', GOLD, x, -0.11, z, 1.7, 0.22, 1.7);
    const k = this.dim === 10 && !s.mode ? 0.58 : 1;
    this.traveller(
      slot,
      this.x,
      this.z,
      this.yaw,
      Math.min(6, speed * 12),
      dt,
      s.mode === 1 ? 0.45 : 0,
      Math.sin(Math.PI * this.hop) * 0.63,
      k
    );
    if (s.cargo >= 0) b.add('ember', GOLD, this.x, 2.28, this.z, 0.29, 0.48, 0.29, this.t);
    if (s.other >= 0) {
      const a = this.px(s.other),
        c = this.pz(s.other);
      b.add('ring', SKY, a, 0.08, c, 0.73, 1, 0.73);
      if (s.other !== s.at) this.double(slot, a + this.x, c + this.z);
      else b.add('ember', SKY, a, 1.96, c, 0.15, 0.27, 0.15);
      if (this.dim !== 6) {
        b.add('dash', SKY, a, 0.03, 0, 0.04, 0.02, map.height * 2);
        b.add('dash', SKY, 0, 0.03, c, map.width * 2, 0.02, 0.04);
      }
    }
    if (this.dim === 7 || this.dim === 11) {
      b.add('ring', 0xf39afa, -x, 0.18, z, 0.64, 1, 0.64);
      if (this.dim === 7) b.add('ring', SKY, x, 0.18, -z, 0.64, 1, 0.64);
    }
    for (let i = 0; i < party.length; i++)
      if (i !== slot && party[i] >= 0) this.traveller(i, this.px(party[i]), this.pz(party[i]), 0, 0, dt, 0);
    this.cx = THREE.MathUtils.damp(this.cx, overview ? 0 : this.x, 8, dt);
    this.cz = THREE.MathUtils.damp(this.cz, overview ? 0 : this.z, 8, dt);
  }

  private fight(dt: number, arena: Temple): void {
    const b = this.fx;
    if (arena.leg === 1) this.lamp(0, 0, GOLD, 1.5);
    arena.fighters.forEach((p, i) => {
      if (!p) return;
      if (!p.health) {
        b.add('ring', PLAYERS[i], p.x, 0.06, p.z, 0.76, 1, 0.76);
        return;
      }
      const x = p.x,
        z = p.z;
      const hero = this.heroes[i];
      const speed = hero ? Math.min(6, Math.hypot(x - hero.group.position.x, z - hero.group.position.z) / dt) : 0;
      this.traveller(i, x, z, p.face, speed, dt, p.swing > 0 ? 1 : 0, p.sprint ? 0.3 : 0);
      if (p.flash || p.ward) {
        b.add('ring', p.ward ? GOLD : SKY, x, 0.4, z, 1.04, 1, 1.04, this.t, 0.34);
        b.add('ring', SKY, x, 1.12, z, 1.09, 1, 1.09, -this.t, -0.37);
      }
      if (p.decoy) this.lamp(p.lureX, p.lureZ, SKY);
      // An independent silhouette across the plane of the temple.
      b.add('disc', 0x170c32, -x, 0.09, -z, 0.74, 1, 0.74);
      b.add('ring', 0x96baff, -x, 0.12, -z, 0.77, 1, 0.77);
      if (Math.hypot(x, z) > 0.3) this.double(i, 0, 0);
      if (p.swing > 0.1) {
        const r = p.combo === 0 ? 3.3 : 2.65;
        for (const dir of [1, -1]) {
          const c = dir === 1 ? 0xffed9c : 0x8ddaff;
          b.add('blade', c, dir * x, 0.76, dir * z, r, 1, r, p.face + dir * p.swing * 11, 0.19);
          b.add('ring', c, dir * x, 0.14, dir * z, r, 1, r);
        }
      }
      if (p.cooldown > 9) {
        const r = 10 * (10 - p.cooldown);
        b.add('ring', ROADS[p.spell].foliage, x, 0.25, z, r, 1, r);
        b.add('ring', GOLD, -x, 0.2, -z, r * 0.7, 1, r * 0.7);
      }
    });
    for (const e of arena.enemies) {
      const x = e.x,
        z = e.z,
        boss = e.kind === 2,
        archer = e.kind === 1;
      const k = boss ? 1.64 : archer ? 0.84 : 1;
      const y = k * (1.28 + 0.12 * Math.sin(this.t * 3 + x));
      const glow = e.bound ? SKY : e.kind === 3 ? GOLD : archer ? 0xff76ce : 0xff6347;
      const cloth = e.hit ? 0xffc16d : archer ? 0x672460 : 0x771d34;
      b.add('disc', 0x120719, x, 0.08, z, k * 0.72, 1, k * 0.65);
      b.add('crown', cloth, x, y * 0.65, z, 0.64 * k, 1.26 * k, 0.57 * k, this.t * 0.32);
      b.add('leaf', e.hit ? 0xffffff : 0x301d36, x, y + 0.4 * k, z, 0.54 * k, 0.6 * k, 0.48 * k);
      b.add('ring', glow, x, y - 0.1 * k, z, 0.58 * k, 1, 0.58 * k);
      for (const d of [-1, 1]) {
        b.add(
          'crown',
          boss ? GOLD : cloth,
          x + d * 0.41 * k,
          y + 0.89 * k,
          z,
          0.18 * k,
          0.76 * k,
          0.16 * k,
          0,
          -d * 0.52
        );
        b.add(
          'ember',
          glow,
          x + d * 0.195 * k,
          y + 0.46 * k,
          z + 0.429 * k,
          0.172 * k,
          0.083 * k,
          0.123 * k,
          0,
          d * 0.3
        );
        b.add('jewel', 0x302437, x + d * 0.69 * k, y - 0.14 * k, z, 0.24 * k, 0.41 * k, 0.31 * k);
      }
      if (boss) {
        b.add('ring', GOLD, x, y + 0.48 * k, z - 0.4 * k, 1.1 * k, 1, 1.1 * k, 0, 0, 1.24);
        b.add('jewel', GOLD, x, y + 1.08 * k, z, 0.19 * k, 0.55 * k, 0.19 * k);
      }
      if (e.kind === 3) {
        b.add('block', GOLD, x + 0.72, y, z, 0.086, 2.52, 0.086, 0, -0.18);
        b.add('jewel', GOLD, x + 0.96, y + 1.27, z, 0.19, 0.47, 0.19, 0, -0.18);
      }
      if (archer) b.add('blade', glow, x + 0.7, y, z, 0.74, 1, 0.52, 0, 0, 1.36);
      const v = e.health / e.max;
      b.add('dash', 0x321722, x, 2.54 * k, z, 1.62 * k, 0.15, 0.08);
      b.add('dash', glow, x - (1 - v) * 0.8 * k, 2.56 * k, z + 0.05, 1.6 * k * v, 0.13, 0.08);
      if (e.wind > 0) {
        const r = boss ? 3.45 : archer ? 0.8 : 1.9;
        const c = e.wind < 0.3 ? 0xffbb54 : FIRE;
        b.add('disc', FIRE, e.aimX, 0.155, e.aimZ, r, 1, r);
        b.add('ring', c, e.aimX, 0.18, e.aimZ, r, 1, r);
        b.add('ring', c, e.aimX, 0.19, e.aimZ, r * e.wind, 1, r * e.wind);
        if (e.kind === 3) {
          b.add('block', GOLD, x + 0.72, y, z, 0.086, 2.52, 0.086, 0, -0.18);
          b.add('jewel', GOLD, x + 0.96, y + 1.27, z, 0.19, 0.47, 0.19, 0, -0.18);
        }
        if (archer)
          b.add(
            'dash',
            FIRE,
            (x + e.aimX) / 2,
            0.19,
            (z + e.aimZ) / 2,
            0.083,
            0.05,
            Math.hypot(x - e.aimX, z - e.aimZ),
            Math.atan2(x - e.aimX, z - e.aimZ)
          );
      }
    }
    for (const p of arena.shots) {
      b.add('ember', 0xff6d43, p.x, 0.62, p.z, 0.31, 0.26, 0.48, Math.atan2(p.dx, p.dz));
      b.add('ember', 0xfff9cc, p.x, 0.76, p.z, 0.19);
      b.add('disc', FIRE, p.x, 0.07, p.z, 0.49, 1, 0.49);
    }
  }

  draw(
    renderer: THREE.WebGLRenderer,
    dt: number,
    slot: number,
    party: number[],
    arena: Temple | null,
    overview: boolean,
    calm: boolean
  ): void {
    this.t += dt * (calm ? 0.2 : 1);
    this.water.material.uniforms.tide.value = this.t * 0.44;
    for (const hero of this.heroes) if (hero) hero.group.visible = false;
    for (const shadow of this.shadows) if (shadow) shadow.group.visible = false;
    this.fx.begin();
    if (arena) this.fight(dt, arena);
    if (this.current) this.walk(dt, this.current, slot, party, overview);
    for (let i = 0; i < 76; i++) {
      const a = this.t * 0.2 + i * 5.154;
      this.fx.add(
        'ember',
        0xffe598,
        this.cx + Math.sin(a) * (i % 23),
        1 + 1.5 * Math.sin(i + this.t * 0.6),
        this.cz + Math.cos(3 * i + this.t * 0.12) * (i % 17),
        0.035,
        0.061,
        0.035
      );
    }
    this.fx.commit();
    const cam = this.camera;
    const aspect = renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight);
    const m = this.current;
    const size = !m
      ? Math.max(11.1, (RADIUS + 2) / aspect)
      : overview
        ? Math.max((m.height + 2) * 1.42, ((m.width + 2) * 1.12) / aspect)
        : Math.max(8, 5.6 / aspect);
    this.zoom = !this.zoom || calm ? size : THREE.MathUtils.damp(this.zoom, size, 10, dt);
    cam.right = this.zoom * aspect;
    cam.left = -cam.right;
    cam.top = this.zoom;
    cam.bottom = -this.zoom;
    cam.updateProjectionMatrix();
    cam.position.set(this.cx, 44, this.cz + (overview ? 11 : 36));
    cam.lookAt(this.cx, 0.5, this.cz);
    this.key.position.set(this.cx + 12, 20, this.cz + 7);
    this.key.target.position.set(this.cx, 0, this.cz);
    renderer.render(this.scene, cam);
  }

  dispose(): void {
    this.alive = false;
    this.stone.dispose();
    this.fx.dispose();
    for (const shadow of this.shadows) shadow?.dispose();
    for (const hero of this.heroes) hero?.dispose();
    this.water.geometry.dispose();
    this.water.material.dispose();
    this.key.shadow.dispose();
    this.scene.clear();
  }
}
