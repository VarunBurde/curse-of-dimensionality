import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ResolutionGovernor } from '../core/Resolution';
import type { Place, Stretch, Wall } from '../core/unfold/Course';
import type { Run } from '../core/unfold/Run';
import { SCARVES } from '../core/unfold/Records';
import { CORE_FRAGMENT, CORE_VERTEX, SKY_FRAGMENT, SKY_VERTEX, SPARK_FRAGMENT, SPARK_VERTEX, TILE_FRAGMENT, TILE_VERTEX } from './shaders';

/** Between the middles of two places. */
const L = 2;
/** The three places along the fourth direction, as colours: told apart by how light they are as well. */
export const HUES = [0xffc247, 0x2fa8ff, 0xff3f86] as const;
const GOLD = 0xffcf7a,
  MINE = 0x8fdcff,
  THEIRS = 0xff9ad0;
/** The night of each world, and the light at its end. */
const NIGHT = [0x05060d, 0x071022, 0x0b1230, 0x0a1638, 0x160f3a, 0x0a2236, 0x1a0f30, 0x06263a, 0x101c30, 0x1e0e26, 0x260f26, 0x0c0f2e],
  GLOW = [0x3a3f66, 0x35508a, 0x4a66c0, 0xff9440, 0xb06cff, 0x38c8b8, 0xff6a9a, 0x3aa4ff, 0x9fd8e8, 0xff6a3a, 0xff8ac0, 0xffd070];
/** Metres flown in a beat: a point goes nowhere. */
const PACE = [0, 3.2, 4.2, 8, 8, 8, 8, 8, 8, 8, 8, 8];
const TILES = 240,
  SPARKS = 700,
  STREAKS = 90,
  LINKS = 30,
  /** Seconds the scarf remembers where I was. */
  MEMORY = 48;

interface View {
  q: THREE.Quaternion;
  /** Where it looks, from where I am. */
  at: THREE.Vector3;
  /** Half the height it takes in at my distance, half the width it must take in, and its angle. */
  size: number;
  need: number;
  fov: number;
  /** How much it comes along as I move aside. */
  follow: number;
}
const turn = (x: number, y: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, 0, 'YXZ'));
/** A point seen from behind; a line from the side; a plane from above; and space from inside it. */
const VIEWS: View[] = [
  { q: turn(0, 0), at: new THREE.Vector3(), size: 4.2, need: 3, fov: 34, follow: 0 },
  { q: turn(-0.08, Math.PI / 2), at: new THREE.Vector3(0, 0, -4.4), size: 4.6, need: 6.4, fov: 24, follow: 0 },
  { q: turn(-Math.PI / 2 + 0.001, 0), at: new THREE.Vector3(0, 0, -6.8), size: 10.5, need: 4.2, fov: 22, follow: 0 },
  { q: turn(-0.07, 0), at: new THREE.Vector3(0, 0.55, 0), size: 4.5, need: 3.9, fov: 66, follow: 0.5 },
];
const viewOf = (s: Stretch): View => VIEWS[s.home ? 3 : Math.min(3, s.dim)];
const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * u * (u * (6 * u - 15) + 10));
const lerp = (a: number, b: number, u: number): number => a + (b - a) * u;

/** Somebody's light, with its own way through the walls: a friend's, or my best of today. */
export interface Ghost {
  path: readonly Place[];
  name: string;
  mine: boolean;
  /** Somebody who flies now, in the same race: then there is no path, only where they are. */
  live?: { place: Place; alive: boolean };
  hue?: number;
}
interface Shade {
  ghost: Ghost;
  core: THREE.Mesh;
  label: THREE.Sprite;
  flag: THREE.Sprite;
  x: number;
  y: number;
}

/** Everything there is to see. It reads the run and never changes it. */
export class Stage {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private governor: ResolutionGovernor;
  private sky: THREE.ShaderMaterial;
  private tile: THREE.ShaderMaterial;
  private tiles: THREE.InstancedMesh;
  private kinds = new THREE.InstancedBufferAttribute(new Float32Array(TILES * 4), 4);
  private lits = new THREE.InstancedBufferAttribute(new Float32Array(TILES * 4), 4);
  private me = new THREE.Group();
  private bodies: THREE.Mesh[];
  private coreSkin: THREE.ShaderMaterial;
  private halo: THREE.Sprite;
  private studs: THREE.Mesh[] = [];
  private twin = new THREE.Group();
  private twinHalo: THREE.Sprite;
  private cloth: THREE.Mesh;
  private twinCloth: THREE.Mesh;
  private cord: THREE.Mesh;
  private rails: THREE.InstancedMesh;
  private railSkin = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending });
  private streaks: THREE.InstancedMesh;
  private streakSkin = new THREE.MeshBasicMaterial({ color: 0xbfd6ff, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending });
  private streakAt: Float32Array;
  private hoops: THREE.Mesh[] = [];
  private beads: THREE.Mesh[] = [];
  private closing: THREE.Mesh[] = [];
  private sparks: THREE.Points;
  private sparkSkin: THREE.ShaderMaterial;
  private sv = new Float32Array(SPARKS * 4);
  private spark = 0;
  private shades: Shade[] = [];
  private bed = new Map<number, number>();
  private trail = new Float32Array(MEMORY * 2);
  private head = 0;
  private clock = 0;
  private x = 0;
  private y = 0;
  private kick = 0;
  private shake = 0;
  private flash = 0;
  private spin = 0;
  private lean = 0;
  private falling = 0;
  private night = new THREE.Color(NIGHT[0]);
  private glow = new THREE.Color(GLOW[0]);
  private hue = new THREE.Color(HUES[0]);
  private from: View | null = null;
  private glowing = true;
  private seen = new WeakMap<Wall, number>();
  calm = false;
  private m = new THREE.Matrix4();
  private v = new THREE.Vector3();
  private w = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);
  private q = new THREE.Quaternion();
  private none = new THREE.Quaternion();
  private tint = new THREE.Color();

  constructor(canvas: HTMLCanvasElement, light: boolean) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: light, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.governor = new ResolutionGovernor(Math.min(devicePixelRatio || 1, light ? 1.5 : 2), Math.min(1, devicePixelRatio || 1));
    this.glowing = !light;
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.4, 0.55, 0.78);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    const gold = new THREE.Color(GOLD);
    this.sky = new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      depthTest: false,
      depthWrite: false,
      uniforms: { uTime: { value: 0 }, uBeat: { value: 0 }, uDim: { value: 1 }, uAspect: { value: 1 }, uDepth: { value: 0 }, uCalm: { value: 0 }, uFall: { value: 0 }, uRich: { value: light ? 0 : 1 }, uEye: { value: new THREE.Vector2() }, uNight: { value: this.night }, uGlow: { value: this.glow }, uGold: { value: gold } },
    });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.sky);
    sky.frustumCulled = false;
    sky.renderOrder = -10;

    this.tile = new THREE.ShaderMaterial({
      vertexShader: TILE_VERTEX,
      fragmentShader: TILE_FRAGMENT,
      transparent: true,
      depthWrite: false,
      uniforms: { uHue: { value: HUES.map((h) => new THREE.Color(h)) }, uGold: { value: gold }, uDeep: { value: new THREE.Color(0x18224e) }, uMine: { value: this.hue }, uTime: { value: 0 }, uBeat: { value: 0 }, uFlat: { value: 0 } },
    });
    const slab = new THREE.BoxGeometry(1, 1, 1);
    slab.setAttribute('aKind', this.kinds);
    slab.setAttribute('aLit', this.lits);
    this.tiles = new THREE.InstancedMesh(slab, this.tile, TILES);
    this.tiles.frustumCulled = false;
    this.tiles.renderOrder = 2;

    // ── me ──
    this.coreSkin = this.skin(HUES[0]);
    this.bodies = [new THREE.OctahedronGeometry(0.46), new THREE.SphereGeometry(0.42, 28, 20), new THREE.BoxGeometry(0.64, 0.64, 0.64), new THREE.ConeGeometry(0.52, 0.8, 3)].map((g) => new THREE.Mesh(g, this.coreSkin));
    this.halo = this.glare(0xffffff, 2.7);
    this.me.add(...this.bodies, this.halo);
    for (let i = 0; i < 3; i++) {
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      this.studs.push(stud);
      this.me.add(stud);
    }
    this.twinHalo = this.glare(MINE, 2.5);
    this.twin.add(new THREE.Mesh(this.bodies[0].geometry, this.skin(MINE)), this.twinHalo);
    this.cloth = this.ribbon();
    this.twinCloth = this.ribbon();
    this.scarf(0);
    const thread = new THREE.CylinderGeometry(0.018, 0.018, 1, 6).rotateZ(Math.PI / 2);
    this.cord = new THREE.Mesh(thread, new THREE.MeshBasicMaterial({ color: MINE, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }));

    // ── the lines that open into a plane, and then into space ──
    this.rails = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), this.railSkin, 16);
    this.rails.frustumCulled = false;
    this.streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), this.streakSkin, STREAKS);
    this.streaks.frustumCulled = false;
    this.streakAt = Float32Array.from({ length: STREAKS * 3 }, (_, i) => {
      const k = Math.floor(i / 3),
        a = k * 2.4,
        r = 5.2 + ((k * 7.7) % 9);
      return i % 3 === 0 ? Math.cos(a) * r : i % 3 === 1 ? Math.sin(a) * r : -((k * 37.7) % 120);
    });
    const torus = new THREE.TorusGeometry(1, 0.011, 8, 96),
      band = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
    for (let i = 0; i < 5; i++) this.hoops.push(new THREE.Mesh(torus, band(GOLD, 0.6)));
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.022, 8, 96), band(0xffe2a6, 0.9));
      (ring.material as THREE.Material).depthTest = false;
      ring.renderOrder = 5;
      this.closing.push(ring);
    }
    const pearl = new THREE.SphereGeometry(0.3, 24, 16);
    for (let i = 0; i < 5; i++) {
      const b = new THREE.Mesh(pearl, this.skin(0x8fb6ff));
      b.add(this.glare(0x6f9cff, 1.7));
      this.beads.push(b);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
    g.setAttribute('aHue', new THREE.BufferAttribute(new Float32Array(SPARKS * 4), 4));
    g.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(SPARKS), 1));
    this.sparkSkin = new THREE.ShaderMaterial({ vertexShader: SPARK_VERTEX, fragmentShader: SPARK_FRAGMENT, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uPixels: { value: 400 } } });
    this.sparks = new THREE.Points(g, this.sparkSkin);
    this.sparks.frustumCulled = false;
    this.sparks.renderOrder = 6;
    this.cloth.renderOrder = this.twinCloth.renderOrder = 4;
    this.me.renderOrder = 5;
    this.scene.add(sky, this.rails, this.streaks, ...this.hoops, ...this.beads, ...this.closing, this.tiles, this.cloth, this.twinCloth, this.cord, this.me, this.twin, this.sparks);
    this.resize();
  }

  private skin(hue: number): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({ vertexShader: CORE_VERTEX, fragmentShader: CORE_FRAGMENT, transparent: true, uniforms: { uHue: { value: new THREE.Color(hue) }, uPulse: { value: 0 }, uShow: { value: 1 } } });
  }
  private glare(hue: number, size: number): THREE.Sprite {
    const c = (Stage.soft ??= (() => {
        const k = document.createElement('canvas');
        k.width = k.height = 128;
        const x = k.getContext('2d')!,
          f = x.createRadialGradient(64, 64, 0, 64, 64, 64);
        f.addColorStop(0, 'rgba(255,255,255,.95)');
        f.addColorStop(0.18, 'rgba(255,255,255,.42)');
        f.addColorStop(0.5, 'rgba(255,255,255,.1)');
        f.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = f;
        x.fillRect(0, 0, 128, 128);
        return k;
      })()),
      s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: hue, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.3 }));
    s.scale.setScalar(size);
    return s;
  }
  private static soft?: HTMLCanvasElement;
  private ribbon(): THREE.Mesh {
    const g = new THREE.BufferGeometry(),
      index: number[] = [];
    for (let i = 0; i < LINKS - 1; i++) for (let j = 0; j < 2; j++) {
      const a = i * 3 + j;
      index.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LINKS * 9), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(LINKS * 9), 3));
    g.setIndex(index);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    m.frustumCulled = false;
    return m;
  }
  private dye = [new THREE.Color(), new THREE.Color()];
  /** Which scarf I wear. */
  scarf(i: number): void {
    this.dye[0].setHex(SCARVES[i].hue);
    this.dye[1].setHex(SCARVES[i].tip);
  }

  resize(): void {
    const w = innerWidth,
      h = innerHeight;
    this.renderer.setPixelRatio(this.governor.scale);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.governor.scale);
    this.composer.setSize(w, h);
    this.cam.aspect = w / h;
    this.sky.uniforms.uAspect.value = w / h;
    this.sparkSkin.uniforms.uPixels.value = (h * this.governor.scale) / 2;
  }

  /** A new run: nothing of the last one is left. */
  begin(run: Run, ghosts: readonly Ghost[]): void {
    this.bed.clear();
    this.bed.set(run.stretch.n, 0);
    this.x = this.y = this.kick = this.shake = this.flash = this.falling = this.lean = 0;
    this.trail.fill(0);
    this.sv.fill(0);
    this.from = null;
    this.seen = new WeakMap();
    for (const s of this.shades) {
      this.scene.remove(s.core, s.label, s.flag);
      for (const l of [s.label, s.flag]) l.material.map?.dispose(), l.material.dispose();
    }
    this.shades = ghosts.map((ghost) => {
      const hue = ghost.hue ?? (ghost.mine ? MINE : THEIRS),
        core = new THREE.Mesh(this.bodies[0].geometry, this.skin(hue)),
        label = this.sign(ghost.mine ? 'your best' : ghost.name, hue),
        flag = this.sign(ghost.mine ? 'your best ended here' : `${ghost.name} fell here`, hue);
      (core.material as THREE.ShaderMaterial).uniforms.uShow.value = 0.42;
      core.add(this.glare(hue, 1.9));
      core.scale.setScalar(0.72);
      if (ghost.live) (core.material as THREE.ShaderMaterial).uniforms.uShow.value = 0.7;
      core.visible = label.visible = flag.visible = false;
      core.renderOrder = label.renderOrder = flag.renderOrder = 5;
      this.scene.add(core, label, flag);
      return { ghost, core, label, flag, x: 0, y: 0 };
    });
  }
  private sign(text: string, hue: number): THREE.Sprite {
    const c = document.createElement('canvas'),
      x = c.getContext('2d')!,
      font = '600 44px "Space Grotesk", system-ui, sans-serif';
    x.font = font;
    c.width = Math.ceil(x.measureText(text).width) + 36;
    c.height = 68;
    x.font = font;
    x.fillStyle = 'rgba(4,8,20,.62)';
    x.beginPath();
    x.roundRect(0, 0, c.width, c.height, 18);
    x.fill();
    x.fillStyle = '#' + new THREE.Color(hue).getHexString();
    x.textBaseline = 'middle';
    x.fillText(text, 18, 37);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false }));
    s.userData.wide = c.width / c.height;
    return s;
  }

  // ── what has just happened ─────────────────────────────────────────────
  /** Metres from the start to this beat. */
  private z(run: Run, s: Stretch, beat: number): number {
    return this.ground(run, s) + (beat - s.from) * PACE[s.home ? 11 : s.dim];
  }
  private ground(run: Run, s: Stretch): number {
    let z = this.bed.get(s.n);
    if (z === undefined) {
      const before = run.course.stretches.find((o) => o.n === s.n - 1)!;
      z = this.ground(run, before) + (before.to - before.from) * PACE[before.home ? 11 : before.dim];
      this.bed.set(s.n, z);
    }
    return z;
  }
  opened(run: Run): void {
    const before = run.course.stretches.find((o) => o.n === run.stretch.n - 1);
    this.from = before ? viewOf(before) : null;
    if (before) this.burst(0, 0, 60, 0xffe0a0, 9, 1.1), (this.flash = this.calm ? 0.15 : 0.5);
  }
  passed(close: boolean, hue = GOLD): void {
    this.kick = this.calm ? 0.2 : close ? 1 : 0.55;
    this.burst(0, 0, close ? 46 : 16, close ? 0xfff0c0 : hue, close ? 8 : 5, close ? 0.7 : 0.45);
  }
  moved(dx: number, dy: number, round: boolean): void {
    this.spin = dx * 1.2 - dy * 0.4;
    if (round) this.burst(0, 0, 18, 0x9ad8ff, 6, 0.5);
  }
  turned(hue: number): void {
    this.burst(0, 0, 14, HUES[hue], 4.5, 0.4);
  }
  struck(good: boolean): void {
    this.burst(0, 0, good ? 40 : 18, good ? 0xffffff : 0x9ad8ff, good ? 8 : 5, 0.5);
    this.kick = good ? 0.8 : 0.4;
  }
  fell(): void {
    this.shake = this.calm ? 0.15 : 1;
    this.flash = this.calm ? 0.2 : 1;
    this.falling = 0.0001;
    this.burst(0, 0, 130, HUES[0], 11, 1.3);
    this.burst(0, 0, 70, 0xffffff, 6, 0.9);
  }
  /** Someone else in the race has fallen: where they were. */
  lost(g: Ghost): void {
    const s = this.shades.find((o) => o.ghost === g);
    if (s) this.burst(s.x - this.me.position.x, s.y - this.me.position.y, 60, g.hue ?? THEIRS, 8, 0.9);
  }
  private burst(x: number, y: number, n: number, hue: number, speed: number, life: number): void {
    const p = this.sparks.geometry.attributes.position as THREE.BufferAttribute,
      c = this.sparks.geometry.attributes.aHue as THREE.BufferAttribute;
    this.tint.setHex(hue);
    if (this.calm) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) {
      const k = (this.spark = (this.spark + 1) % SPARKS),
        a = Math.random() * 6.283,
        u = Math.random() * 2 - 1,
        r = Math.sqrt(1 - u * u),
        v = speed * (0.3 + 0.7 * Math.random());
      p.setXYZ(k, this.me.position.x + x, this.me.position.y + y, this.me.position.z);
      this.sv.set([Math.cos(a) * r * v, Math.sin(a) * r * v, u * v * 0.6, life * (0.6 + 0.4 * Math.random())], k * 4);
      c.setXYZW(k, this.tint.r, this.tint.g, this.tint.b, 1);
    }
  }

  // ── one frame ──────────────────────────────────────────────────────────
  draw(run: Run, dt: number): void {
    if (this.governor.update(dt)) this.resize();
    this.clock += dt;
    const s = run.stretch,
      beat = run.beat,
      lead = Math.max(1, s.first - s.from),
      opening = ease((beat - s.from) / Math.min(lead, 4)),
      dim = s.home ? Math.max(0, 11 - Math.max(0, Math.floor(beat - s.first + 0.5))) : s.dim,
      pulse = Math.exp(-((beat % 1) + 1) % 1 * 4.5),
      z = -this.z(run, s, beat),
      p = run.place,
      quick = 1 - Math.exp(-dt * 26);
    if (this.falling) this.falling = Math.min(1, this.falling + dt * 1.6);
    const falls = this.falling;
    // where I am: a press is answered in the same frame, and done in a twentieth of a second
    const tx = (p.x - 1) * L,
      ty = (p.y - 1) * L;
    if (run.wraps) {
      if (Math.abs(tx - this.x) > 3.2) this.round(0, tx + Math.sign(tx) * 1.6 - this.x);
      if (Math.abs(ty - this.y) > 3.2) this.round(1, ty + Math.sign(ty) * 1.6 - this.y);
    }
    this.x += (tx - this.x) * quick;
    this.y += (ty - this.y) * quick;
    this.head = (this.head + 1) % MEMORY;
    this.trail[this.head * 2] = this.x;
    this.trail[this.head * 2 + 1] = this.y;
    this.me.position.set(this.x, this.y, z);

    this.look(s, opening, dt, z);
    const far = s.home ? 1 : ease(s.dim < 3 ? 0 : s.dim === 3 ? opening : 1);

    // ── the night ──
    const k = 1 - Math.exp(-dt * 2.4),
      u = this.sky.uniforms;
    this.night.lerp(this.tint.setHex(NIGHT[dim]), k);
    this.glow.lerp(this.tint.setHex(run.colours ? HUES[p.c] : GLOW[dim]), run.colours ? k * 2.4 : k);
    u.uTime.value = this.clock;
    u.uBeat.value = pulse * (this.calm ? 0.3 : 1);
    u.uDim.value += (Math.max(1, dim) - u.uDim.value) * (1 - Math.exp(-dt * 6));
    u.uDepth.value = far;
    u.uCalm.value = +this.calm;
    u.uFall.value = falls;
    this.v.set(0, 0, z - 300).project(this.cam);
    (u.uEye.value as THREE.Vector2).set(far * this.v.x * Math.max(1, this.cam.aspect), (far * this.v.y) / Math.min(1, this.cam.aspect));

    this.body(run, dt, pulse, falls);
    this.walls(run, beat, z, pulse);
    this.lines(run, s, opening, z, dt, beat);
    this.ghosts(run, z, dt, beat);
    this.fly(dt);

    this.kick *= Math.exp(-dt * 9);
    this.flash *= Math.exp(-dt * 7);
    this.shake *= Math.exp(-dt * 5);
    this.bloom.strength = 0.36 + 0.16 * this.kick + 0.5 * this.flash;
    if (this.glowing) this.composer.render(dt);
    else this.renderer.render(this.scene, this.cam);
  }

  /** Out at one edge and in at the other: the scarf comes too, rather than stretch across the world. */
  private round(axis: 0 | 1, by: number): void {
    if (axis) this.y += by;
    else this.x += by;
    for (let i = axis; i < MEMORY * 2; i += 2) this.trail[i] += by;
  }

  private look(s: Stretch, opening: number, dt: number, z: number): void {
    const to = viewOf(s),
      from = this.from ?? to,
      u = opening,
      angle = lerp(from.fov, to.fov, u) + this.kick * 2.2 * (to.fov > 50 ? 1 : 0.2),
      half = Math.tan((angle * Math.PI) / 360),
      wide = (v: View) => Math.max(v.size, v.need / this.cam.aspect),
      far = lerp(wide(from), wide(to), u) / Math.tan((lerp(from.fov, to.fov, u) * Math.PI) / 360),
      follow = lerp(from.follow, to.follow, u);
    this.cam.quaternion.slerpQuaternions(from.q, to.q, u);
    this.v.lerpVectors(from.at, to.at, u);
    this.v.x += this.x * follow;
    this.v.y += this.y * follow;
    this.v.z += z;
    this.w.set(0, 0, 1).applyQuaternion(this.cam.quaternion);
    this.cam.position.copy(this.v).addScaledVector(this.w, far);
    // leaning into a move, and into whatever pulls
    this.lean += ((to.fov > 50 ? -this.spin * 0.05 : 0) + this.tilt - this.lean) * (1 - Math.exp(-dt * 7));
    this.spin *= Math.exp(-dt * 8);
    this.cam.rotateZ(this.calm ? this.lean * 0.3 : this.lean);
    if (this.shake > 0.01) {
      this.cam.position.x += Math.sin(this.clock * 71) * 0.28 * this.shake;
      this.cam.position.y += Math.sin(this.clock * 93) * 0.28 * this.shake;
    }
    this.cam.fov = (Math.atan(half) * 360) / Math.PI;
    this.cam.updateProjectionMatrix();
    this.cam.updateMatrixWorld();
  }
  private tilt = 0;

  private body(run: Run, dt: number, pulse: number, falls: number): void {
    const p = run.place,
      s = run.stretch,
      shown = run.shapes ? p.s + 1 : s.dim === 0 && !s.home ? 1 : 0;
    this.bodies.forEach((b, i) => {
      b.visible = i === shown && !falls;
      if (!b.visible) return;
      if (i === 3) b.rotation.set(0.25, Math.sin(this.clock * 1.4) * 0.5 + Math.PI, 0);
      else if (i === 2) b.rotation.set(0.3, Math.sin(this.clock * 1.4) * 0.6, 0);
      else b.rotation.set(0, this.clock * 2.2, this.spin * 0.5);
      b.scale.setScalar((shown && !(s.dim === 0) ? 1.2 : 1) * (1 + pulse * 0.1 + this.kick * 0.14));
    });
    this.hue.lerp(this.tint.setHex(HUES[run.colours ? p.c : 0]), 1 - Math.exp(-dt * 30));
    (this.coreSkin.uniforms.uHue.value as THREE.Color).copy(this.hue);
    this.coreSkin.uniforms.uPulse.value = pulse + this.kick;
    this.halo.visible = !falls;
    this.halo.material.color.copy(this.hue);
    this.halo.scale.setScalar(2.4 + pulse * 0.5 + this.kick * 1.4);
    this.studs.forEach((d, i) => {
      d.visible = run.colours && i <= p.c && !falls;
      const a = this.clock * 1.6 + (i * 6.283) / (p.c + 1);
      d.position.set(Math.cos(a) * 0.78, Math.sin(a) * 0.78, 0);
    });
    const two = s.dim === 6 && !s.home && !falls;
    this.twin.visible = this.twinCloth.visible = this.cord.visible = two;
    if (two) {
      this.twin.position.set(-this.x, this.y, this.me.position.z);
      this.twin.children[0].rotation.y = -this.clock * 2.2;
      this.twin.children[0].scale.setScalar(1 + pulse * 0.1);
      this.cord.position.set(0, this.y, this.me.position.z);
      this.cord.scale.x = Math.max(0.01, Math.abs(this.x) * 2);
      this.weave(this.twinCloth, -1);
    }
    this.cloth.visible = !falls && !(s.dim === 0 && !s.home);
    if (this.cloth.visible) this.weave(this.cloth, 1);
  }
  /** The scarf lies where I have just been, and the wind is in it. */
  private weave(m: THREE.Mesh, side: 1 | -1): void {
    const at = m.geometry.attributes.position as THREE.BufferAttribute,
      hue = m.geometry.attributes.color as THREE.BufferAttribute,
      z = this.me.position.z;
    for (let i = 0; i < LINKS; i++) {
      const u = i / (LINKS - 1),
        j = ((this.head - Math.round(i * 0.8)) % MEMORY) + MEMORY,
        k = (j % MEMORY) * 2,
        wave = this.clock * 7 - i * 0.42,
        x = this.trail[k] * side + Math.sin(wave) * 0.26 * u + 0.5 * u * u * side,
        y = this.trail[k + 1] + Math.cos(wave * 0.8) * 0.2 * u - 0.12 - 0.3 * u * u,
        half = 0.05 + 0.15 * Math.sin(Math.min(1, u * 2.4) * 1.57) * (1 - 0.35 * u),
        a = 0.35 + Math.sin(wave * 0.9 + 1) * 0.75 * u,
        light = 0.62 + 0.5 * Math.abs(Math.cos(a + 0.6));
      for (let e = 0; e < 3; e++) {
        const w = (e - 1) * half;
        at.setXYZ(i * 3 + e, x + Math.cos(a) * w, y + Math.sin(a) * w, z + 0.15 + u * 2.3);
        this.tint.lerpColors(this.dye[0], this.dye[1], e === 1 ? u * u * 0.5 : 0.25 + 0.75 * u).multiplyScalar(light);
        if (side < 0) this.tint.lerp(Stage.pale, 0.55);
        hue.setXYZ(i * 3 + e, this.tint.r, this.tint.g, this.tint.b);
      }
    }
    at.needsUpdate = hue.needsUpdate = true;
  }
  private static pale = new THREE.Color(MINE);

  /** Every wall from the farthest to the nearest, so that one shows through another. */
  private walls(run: Run, beat: number, z: number, pulse: number): void {
    const s = run.stretch,
      next = run.ahead,
      kinds = this.kinds.array as Float32Array,
      lits = this.lits.array as Float32Array,
      flat = s.dim === 2 && !s.home,
      reach = flat ? 24 : 78;
    let n = 0;
    for (const o of [...this.closing, ...this.beads]) o.visible = false;
    for (let i = s.walls.length - 1, rings = 0, pearls = 0; i >= 0; i--) {
      const w = s.walls[i],
        at = this.z(run, s, w.at),
        ahead = at + z, // (z runs away from us)
        past = -ahead;
      if (w.kind === 'ring') {
        const left = w.at - beat;
        if (left < -0.6 || left > (s.home ? 9 : 2.6) || rings >= this.closing.length) continue;
        const ring = this.closing[rings++],
          o = ring.material as THREE.MeshBasicMaterial;
        ring.visible = true;
        if (s.home) {
          ring.position.set(0, 0, -at);
          ring.scale.setScalar(2.9);
          o.opacity = Math.max(0, 1 - left / 9);
        } else {
          // a point has no outside to come from: the ring is time, closing in
          ring.position.set(0, 0, z);
          ring.scale.setScalar(left > 0 ? 0.55 + left * 1.5 : 0.55 - left * 2.4);
          o.opacity = left > 0 ? Math.min(1, 1.5 - left * 0.5) : Math.max(0, 1 + left * 2.4);
        }
        continue;
      }
      if (w.kind === 'bead') {
        if (pearls >= this.beads.length || ahead < -7 || ahead > 16) continue;
        const b = this.beads[pearls++];
        b.visible = true;
        const gone = Math.max(0, past);
        b.position.set(0, gone ? Math.sin(Math.min(1, gone / 5) * 3) * 0.7 : 0, -at);
        b.scale.setScalar(Math.max(0.001, 1 - gone / 6));
        continue;
      }
      if (ahead > reach || n + 9 > TILES) continue;
      // behind me it opens outward and is gone before it can hide anything
      const gone = Math.max(0, past / (flat ? 7 : 5));
      if (gone >= 1) continue;
      const mine = w === next,
        solid = (1 - gone) ** 2 * ease((beat - s.from) / 2 - Math.max(0, ahead - 20) / 60) * (mine || flat ? 1 : 0.82),
        mist = Math.min(1, Math.max(0, (ahead - 14) / (reach - 14))),
        left = Math.min(1, Math.max(0, (w.at - beat) / 2)),
        thick = flat ? 0.9 : w.dim === 10 ? 1.7 : 0.3,
        lit = this.seen.get(w) ?? 0;
      for (let y = 2; y >= 0; y--) for (let x = 0; x < 3; x++) {
        if (flat && y !== 1) continue;
        const door = w.kind === 'wall' ? w.doors.find((d) => d.x === x && d.y === y) : undefined,
          kind = w.kind === 'stone' ? 3 : !door ? 0 : door.c < 0 ? 1 : 2,
          here = mine && ((run.place.x === x && run.place.y === y) || (w.twin && 2 - run.place.x === x && run.place.y === y)),
          out = 1 + gone * 0.9,
          size = L * 0.95 * (1 - gone * 0.3);
        this.v.set((x - 1) * L * out, (y - 1) * L * out, -at);
        this.w.set(size, size, thick);
        this.m.compose(this.v, this.none, this.w);
        this.tiles.setMatrixAt(n, this.m);
        kinds.set([kind, Math.max(0, door?.c ?? 0), door ? door.s : -1, left], n * 4);
        lits.set([here && ahead < (flat ? 12 : 24) ? 1 : 0, solid, lit, mist], n * 4);
        n++;
      }
      if (w.kind === 'stone' && mine && w.at - beat < 2.2) {
        // the same ring as in 0D says when
        const ring = this.closing[3],
          k = Math.max(0, w.at - beat);
        ring.visible = true;
        ring.position.set(this.x, this.y, -at + 0.5);
        ring.scale.setScalar(0.6 + k * 1.5);
        (ring.material as THREE.MeshBasicMaterial).opacity = 1;
      }
    }
    this.tiles.count = n;
    this.tiles.instanceMatrix.needsUpdate = this.kinds.needsUpdate = this.lits.needsUpdate = true;
    const u = this.tile.uniforms;
    u.uTime.value = this.clock;
    u.uBeat.value = this.calm ? 0 : pulse;
    u.uFlat.value = +flat;
  }

  /** One line; four lines in a plane; sixteen in space: the same ones, drawn apart. */
  private lines(run: Run, s: Stretch, opening: number, z: number, dt: number, beat: number): void {
    const d = s.home ? 3 : s.dim,
      long = d === 0 ? 0.001 : d === 1 ? lerp(0.001, 1, opening) : 1,
      wide = d < 2 ? 0 : d === 2 ? opening : 1,
      high = d < 3 ? 0 : d === 3 ? opening : 1,
      thin = d < 3 ? 0.045 : 0.016;
    this.railSkin.opacity = (d === 1 ? 0.7 : d === 2 ? 0.34 : 0.14) * (run.wraps ? 1.6 : 1);
    for (let i = 0; i < 16; i++) {
      this.v.set(((i % 4) - 1.5) * L * wide, (Math.floor(i / 4) - 1.5) * L * high, z - 60 * long + (d < 3 ? 14 * long : 8));
      this.w.set(thin, thin, 140 * long);
      this.m.compose(this.v, this.none, this.w);
      this.rails.setMatrixAt(i, this.m);
    }
    // (lines that lie on each other would only burn brighter)
    this.rails.count = d < 2 ? 1 : d === 2 && opening < 0.02 ? 1 : d < 3 || (d === 3 && opening < 0.02) ? 4 : 16;
    this.rails.instanceMatrix.needsUpdate = true;

    const pull = s.dim === 9 && !s.home ? (run.ahead.pull ?? run.course.walls[run.ahead.index - 1]?.pull ?? null) : null,
      side = pull ? pull.x : 0,
      down = pull ? pull.y : 0;
    this.tilt += ((pull ? -side * 0.16 : 0) - this.tilt) * (1 - Math.exp(-dt * 4));
    this.streakSkin.opacity = high * (this.calm ? 0.07 : pull ? 0.42 : 0.2);
    this.streaks.visible = high > 0.02;
    if (this.streaks.visible) {
      for (let i = 0; i < STREAKS; i++) {
        const a = this.streakAt;
        a[i * 3] += side * 16 * dt;
        a[i * 3 + 1] += down * 16 * dt;
        for (const e of [0, 1]) if (Math.abs(a[i * 3 + e]) > 15) a[i * 3 + e] *= -0.98;
        // (never through the middle, where the walls are read)
        const depth = (((a[i * 3 + 2] - z) % 120) + 120) % 120,
          near = Math.max(Math.abs(a[i * 3]), Math.abs(a[i * 3 + 1])) < 4.4;
        this.v.set(a[i * 3], a[i * 3 + 1], z + 8 - depth);
        this.w.set(near ? 0 : pull && side ? 1.6 : 0.03, near ? 0 : pull && down ? 1.6 : 0.03, pull ? 0.03 : 5);
        this.m.compose(this.v, this.none, this.w);
        this.streaks.setMatrixAt(i, this.m);
      }
      this.streaks.instanceMatrix.needsUpdate = true;
    }
    // gates of gold, one to every bar
    const bar = Math.ceil(beat / 4);
    this.hoops.forEach((h, i) => {
      const at = this.z(run, s, (bar + i) * 4 - 1),
        ahead = at + z;
      h.visible = high > 0.5 && ahead > -6 && !s.home;
      h.position.set(0, 0, -at);
      h.scale.setScalar(5.1);
      h.rotation.z = i;
      (h.material as THREE.MeshBasicMaterial).opacity = 0.55 * Math.max(0, 1 - ahead / 120);
    });
  }

  private ghosts(run: Run, z: number, dt: number, beat: number): void {
    const s = run.stretch,
      next = run.ahead,
      flat = !s.home && s.dim < 3;
    for (const g of this.shades) {
      // the wall they are on their way to, and the last they reached
      const n = next.count < 0 ? -1 : next.count,
        live = g.ghost.live,
        place = live ? live.place : n >= 0 ? g.ghost.path[n] : undefined,
        last = live ? undefined : run.course.walls.find((w) => w.count === g.ghost.path.length),
        ended = live ? !live.alive : !!last && run.doors >= g.ghost.path.length && n >= 0;
      g.core.visible = !!place && !ended;
      if (place) {
        const u = 1 - Math.exp(-dt * (live ? 20 : 9));
        g.x += ((place.x - 1) * L - g.x) * u;
        g.y += ((place.y - 1) * L - g.y) * u;
      }
      g.core.position.set(g.x, g.y, z - (flat ? 1.1 : 1.6));
      g.core.rotation.y = this.clock * 1.7;
      g.label.visible = g.core.visible && !g.ghost.mine;
      if (g.label.visible) this.post(g.label, g.x, g.y + (flat ? 0 : 0.82), g.core.position.z - (flat ? 1.2 : 0), flat ? 0.9 : 0.42);
      g.flag.visible = false;
      if (last && last.at > s.from && last.at <= s.to && !s.home) {
        const at = this.z(run, s, last.at),
          ahead = at + z;
        if (ahead > -2 && ahead < (flat ? 26 : 70) && beat > s.from) {
          g.flag.visible = true;
          this.post(g.flag, flat ? L * 3.4 : 0, flat ? 0 : L * 1.5 + 0.7 + (g.ghost.mine ? 0.9 : 0), -at, flat ? 0.9 : 0.8);
        }
      }
    }
  }
  private post(s: THREE.Sprite, x: number, y: number, z: number, size: number): void {
    s.position.set(x, y, z);
    s.scale.set(size * s.userData.wide, size, 1);
  }

  private fly(dt: number): void {
    const g = this.sparks.geometry,
      p = g.attributes.position.array as Float32Array,
      h = g.attributes.aHue.array as Float32Array,
      size = g.attributes.aSize.array as Float32Array,
      v = this.sv,
      drag = Math.exp(-dt * 2.6);
    for (let i = 0; i < SPARKS; i++) {
      const k = i * 4;
      if (v[k + 3] <= 0) {
        size[i] = 0;
        continue;
      }
      v[k + 3] -= dt;
      for (let e = 0; e < 3; e++) (p[i * 3 + e] += v[k + e] * dt), (v[k + e] *= drag);
      size[i] = 0.1 + 0.34 * Math.min(1, v[k + 3] * 2);
      h[k + 3] = Math.min(1, Math.max(0, v[k + 3] * 2.5));
    }
    for (const a of ['position', 'aHue', 'aSize']) g.attributes[a].needsUpdate = true;
  }

  dispose(): void {
    const all = new Set<{ dispose(): void }>();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) all.add(m.geometry);
      for (const k of [m.material].flat()) if (k) all.add(k), (k as THREE.SpriteMaterial).map && all.add((k as THREE.SpriteMaterial).map!);
    });
    for (const a of all) a.dispose();
    this.bloom.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
