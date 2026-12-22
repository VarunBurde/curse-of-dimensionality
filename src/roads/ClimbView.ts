import * as THREE from 'three';
import { AHEAD, BEAT, type Piece } from '../core/story/Course';
import { MODES, ROOT, SWING_R, type Climb } from '../core/story/Climb';
import { ROADS, TONES } from '../core/roads/Atlas';
import { ArenaPost } from '../render/ArenaPost';
import { ArenaWorld } from '../render/ArenaWorld';
import { HumanCharacter, loadHumanAssets } from '../entities/HumanCharacter';
import { PLAYER_COLORS } from '../net/CoopSession';
import { TALES } from '../core/story/Tale';
import { Batch } from './Archipelago';
import { ClimbScenery } from './ClimbScenery';

const GOLD = 0xffc65c;
const WATER = 0x5fe3ff;
const DEEP = 13;

/** What another part of the game needs to know to draw a traveller. */
export interface Figure {
  x: number;
  y: number;
  z: number;
  face: number;
  mode: number;
  speed: number;
  /** Which side the wall is on while running along it (−1, 1); 2 in the air, 0 otherwise. */
  side: number;
  small: boolean;
}

const INTRO = 4.6;
/** The lens stands to the right of the way, a little behind square, so the stairs run left to right with a
 * sliver of their depth showing. */
const SIDE = 1.27;
const PITCH = 0.17;
const BACK = 13.5;
const LENS = 38;

/** Story mode's picture: 2.5D. The play is a line; the stairs, the islands and the sea round it are deep. */
export class ClimbView {
  readonly scene = new THREE.Scene();
  readonly cam = new THREE.PerspectiveCamera(LENS, 1, 0.3, 420);
  yaw = 0;
  /** 0–1 impact and warp for the lens. */
  punch = 0;
  warp = 0;
  shake = 0;
  private pitch = PITCH;
  private free = 0;
  private stone = new Batch(this.scene);
  private fx = new Batch(this.scene);
  private world: ArenaWorld;
  private scenery: ClimbScenery;
  /** Dust and glints: x y z, velocity, life left, colour, size. */
  private puffs: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; c: number; k: number }[] = [];
  private key = new THREE.DirectionalLight();
  /** Keeps the traveller the brightest thing in the picture. */
  private lamp = new THREE.PointLight(0xffe6c4, 9, 7, 1.6);
  private post?: ArenaPost;
  private heroes: (HumanCharacter | undefined)[] = [];
  private loading = new Set<string>();
  private twin?: HumanCharacter;
  private veil = new THREE.MeshBasicMaterial({ color: 0x86d8ff, transparent: true, opacity: 0.3, depthWrite: false });
  private aim = new THREE.Vector3();
  /** Height the camera rides at: held through an ordinary leap (platform snapping). */
  private floor = 0;
  /** Where the aim leans, toward the next stone on the way. */
  private lead = new THREE.Vector2();
  /** Establishing shot: seconds left of the sweep from the goal down to the traveller (0 once done). */
  private intro = INTRO;
  private readonly introFrom = new THREE.Vector3();
  private readonly introAt = new THREE.Vector3();
  private readonly introStart = new THREE.Vector2();
  private want = new THREE.Vector3();
  private near = 1;
  private t = 0;
  private alive = true;
  private low: number;
  private gates: number[];

  constructor(private climb: Climb) {
    const c = climb.course;
    this.low = Math.min(...c.route.map((n) => n.y)) - DEEP;
    this.gates = c.gates.map(() => 0);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0005;
    this.key.shadow.normalBias = 0.03;
    const s = this.key.shadow.camera;
    s.left = s.bottom = -22;
    s.right = s.top = 22;
    s.near = 1;
    s.far = 80;
    this.scene.add(this.key, this.key.target, this.lamp);
    this.world = new ArenaWorld(this.scene, this.key, climb.dim, 0, 44, ROADS[climb.dim].foliage, false);
    this.scene.fog = new THREE.Fog(new THREE.Color(this.world.haze).multiplyScalar(0.8), 34, 190);
    this.scenery = new ClimbScenery(this.scene, c, climb.dim, this.low, ROADS[climb.dim].foliage, this.stone);
    this.build();
    this.yaw = this.heading();
    this.snap();
    // Open wide on the stairs and the islands behind them, then close in on the traveller.
    const r = climb.me,
      [fx, fz] = climb.ahead;
    this.introAt.set(r.x + fx * 12, r.y + 3.5, r.z + fz * 12);
    this.introFrom.set(r.x + fx * 9 + Math.sin(this.yaw) * 27, r.y + 9, r.z + fz * 9 + Math.cos(this.yaw) * 27);
    this.introStart.set(r.x, r.z);
  }

  /** Stone that never moves: slabs with a lip, piers down to the sea, lamps on the corners. */
  private build(): void {
    const b = this.stone,
      warm = new THREE.Color(ROADS[this.climb.dim].foliage);
    const painted = new THREE.Color(0xb5552f).lerp(warm, 0.25).getHex();
    this.climb.course.pieces.forEach((p, i) => {
      if (p.look !== 'floor' && p.look !== 'wall') return;
      if (this.glass(p)) {
        // The Aśvins' mirror: glass in a gold frame, so both lanes are seen.
        b.add('glass', 0xa8d8ff, p.x, p.y, p.z, p.a * 2, p.b * 2, p.c * 2);
        for (const y of [p.y + p.b, p.y + p.b - 6]) b.add('block', 0xd8a848, p.x, y, p.z, p.a * 2 + 0.1, 0.12, p.c * 2 + 0.1);
        return;
      }
      const top = p.y + p.b,
        shade = [0xb9aa93, 0xc4b59d, 0xad9f8b][i % 3];
      b.add('block', p.look === 'wall' ? 0xa8957d : shade, p.x, p.y, p.z, p.a * 2, p.b * 2, p.c * 2);
      if (p.b > 1.3 && (p.look === 'floor' || p.slick)) {
        // Tall blocks: corner piers, a plinth, and a frieze of lozenges under the cornice.
        const foot = Math.max(p.y - p.b, top - 9);
        for (const sx of [-1, 1])
          for (const sz of [-1, 1]) b.add('block', 0x9a8973, p.x + sx * (p.a - 0.16), (top + foot) / 2, p.z + sz * (p.c - 0.16), 0.44, top - foot - 0.02, 0.44);
        b.add('block', 0x8c7d6a, p.x, top - 1.02, p.z, p.a * 2 + 0.08, 0.1, p.c * 2 + 0.08);
        b.add('block', 0xcdb995, p.x, top - 1.5, p.z, p.a * 2 + 0.1, 0.1, p.c * 2 + 0.1);
        for (const [half, out, alongX] of [[p.a, p.c, true], [p.c, p.a, false]] as const) {
          const n = Math.floor((half * 2 - 0.6) / 0.62);
          for (let i = 0; i < n; i++)
            for (const s of [-1, 1]) {
              const f = (i - (n - 1) / 2) * 0.62;
              b.add('jewel', 0xc89a50, p.x + (alongX ? f : s * out), top - 1.26, p.z + (alongX ? s * out : f), alongX ? 0.17 : 0.05, 0.15, alongX ? 0.05 : 0.17);
            }
        }
      }
      if (p.look === 'floor') {
        // The lip shows exactly where the edge is.
        b.add('block', 0xe0cda6, p.x, top - 0.1, p.z, p.a * 2 + 0.16, 0.18, p.c * 2 + 0.16);
        // Temple mouldings (adhiṣṭhāna): a thin projecting band and a recessed dark course on deep slabs.
        if (p.b > 0.45) {
          b.add('block', 0xcdb995, p.x, top - 0.42, p.z, p.a * 2 + 0.1, 0.12, p.c * 2 + 0.1);
          b.add('block', 0x8c7d6a, p.x, top - 0.7, p.z, p.a * 2 - 0.08, 0.3, p.c * 2 - 0.08);
        }
        const wide = Math.min(p.a, p.c);
        if (wide > 1 && p.b < 3) {
          const under = p.y - p.b,
            pw = Math.min(p.a, 1.7) * 1.3,
            pd = Math.min(p.c, 1.7) * 1.3;
          b.add('block', 0x81766a, p.x, under - 0.35, p.z, p.a * 1.7, 0.7, p.c * 1.7);
          b.add('block', 0x6b6259, p.x, (under + this.low) / 2 - 0.5, p.z, pw, under - this.low, pd);
          // A capital under the corbel and a necking band, so the pier reads as a pillar.
          b.add('block', 0x8f8377, p.x, under - 0.9, p.z, pw * 1.3, 0.4, pd * 1.3);
          b.add('block', 0x5a524a, p.x, under - 1.2, p.z, pw * 1.08, 0.12, pd * 1.08);
        }
        if (wide > 1.6)
          for (const [sx, sz] of [[-1, -1], [1, 1]]) {
            const x = p.x + sx * (p.a - 0.2),
              z = p.z + sz * (p.c - 0.2);
            b.add('crown', 0x8a5a34, x, top + 0.09, z, 0.13, 0.18, 0.13);
            b.add('ember', 0xffb34d, x, top + 0.31, z, 0.055, 0.13, 0.055);
          }
      } else if (!p.slick) {
        // Painted bands: this wall can be run.
        for (const u of [0.32, 0.62]) b.add('block', painted, p.x, p.y - p.b + p.b * 2 * u, p.z, p.a * 2 + 0.05, 0.42, p.c * 2 + 0.05);
        b.add('block', 0xe0cda6, p.x, top - 0.12, p.z, p.a * 2 + 0.2, 0.24, p.c * 2 + 0.2);
        // Carving: pilasters, and a lotus niche with a lamp between each pair.
        const long = p.a > p.c,
          len = Math.max(p.a, p.c),
          n = Math.max(1, Math.round((len * 2) / 2.6)),
          foot = p.y - p.b,
          tall = p.b * 2;
        for (let i = 0; i <= n; i++) {
          const f = -len + 0.2 + ((len * 2 - 0.4) * i) / n;
          b.add('block', 0x9a8973, p.x + (long ? f : 0), foot + tall / 2, p.z + (long ? 0 : f), long ? 0.34 : p.a * 2 + 0.09, tall, long ? p.c * 2 + 0.09 : 0.34);
          if (i === n) break;
          const m = f + (len - 0.2) / n,
            y = foot + tall * 0.47,
            x = p.x + (long ? m : 0),
            z = p.z + (long ? 0 : m);
          const slab = (c: number, w: number, h: number, out: number, up = 0) => b.add('block', c, x, y + up, z, long ? w : p.a * 2 + out, h, long ? p.c * 2 + out : w);
          slab(0xcdb995, 1.2, 1.7, 0.05);
          slab(0x3e322b, 0.86, 1.36, 0.08);
          slab(0xe0cda6, 1.4, 0.16, 0.22, 0.92);
          slab(0xe0cda6, 1.3, 0.14, 0.26, -0.82);
          b.add('crown', 0xd8a848, x + (long ? 0 : p.a + 0.08), y - 0.62, z + (long ? p.c + 0.08 : 0), 0.14, 0.2, 0.14);
          b.add('crown', 0xd8a848, x - (long ? 0 : p.a + 0.08), y - 0.62, z - (long ? p.c + 0.08 : 0), 0.14, 0.2, 0.14);
          b.add('ember', 0xffb34d, x + (long ? 0 : p.a + 0.08), y - 0.36, z + (long ? p.c + 0.08 : 0), 0.07, 0.17, 0.07);
          b.add('ember', 0xffb34d, x - (long ? 0 : p.a + 0.08), y - 0.36, z - (long ? p.c + 0.08 : 0), 0.07, 0.17, 0.07);
        }
      }
    });
    for (const v of this.climb.course.vines) {
      b.add('drum', 0x4a3626, v.x, v.y + 5.4, v.z, 0.22, 0.2, 0.22, 0, Math.PI / 2);
      const [fx, fz] = AHEAD[v.dir];
      b.add('block', 0x4a3626, v.x, v.y + 5.6, v.z, Math.abs(fz) * 7 + 0.4, 0.4, Math.abs(fx) * 7 + 0.4);
      for (let i = 0; i < 60; i++) {
        const a = i * 2.4,
          r = 0.35 * Math.sqrt(i);
        b.add('spray', warm.getHex(), v.x + Math.cos(a) * r, v.y + 5.7 + Math.sin(i * 1.7) * 0.7, v.z + Math.sin(a) * r, 0.42, 0.42, 0.42, a, i);
      }
    }
    b.commit();
  }

  /** Square to the way, from its right: on is always to the right of the picture. */
  private heading(): number {
    const [fx, fz] = this.climb.ahead;
    return Math.atan2(-fx, -fz) + SIDE;
  }
  /** A handful of dust at the feet. */
  puff(n: number, c = 0xcdbb9c, force = 1): void {
    const r = this.climb.me;
    for (let i = 0; i < n && this.puffs.length < 90; i++) {
      const a = Math.random() * 6.28,
        v = (0.6 + Math.random()) * force,
        life = 0.35 + Math.random() * 0.3;
      this.puffs.push({ x: r.x, y: r.y + 0.08, z: r.z, vx: Math.cos(a) * v * 1.6, vy: v * 0.9, vz: Math.sin(a) * v * 1.6, life, max: life, c, k: 0.05 + 0.06 * Math.random() });
    }
  }
  private dust(dt: number): void {
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      if ((p.life -= dt) <= 0) {
        this.puffs[i] = this.puffs[this.puffs.length - 1];
        this.puffs.pop();
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 3 * dt;
      const k = (p.life / p.max) * p.k;
      this.fx.add('ember', p.c, p.x, p.y, p.z, k, k, k, i);
    }
  }
  /** Put the camera straight at its place beside the traveller. */
  snap(): void {
    const r = this.climb.me;
    this.yaw = this.heading();
    this.aim.set(r.x, r.y + 1.4, r.z);
    this.floor = r.y;
    this.lead.set(0, 0);
    this.cam.position.set(r.x + Math.sin(this.yaw) * BACK, r.y + 4, r.z + Math.cos(this.yaw) * BACK);
  }
  look(dx: number, dy: number, dt: number): void {
    this.free = Math.max(0, this.free - dt);
    if (!dx && !dy) return;
    this.free = 1.6;
    this.yaw -= dx * 0.0052;
    // A glance about, not a turn: the picture stays a side view.
    const off = Math.atan2(Math.sin(this.yaw - this.heading()), Math.cos(this.yaw - this.heading()));
    this.yaw = this.heading() + THREE.MathUtils.clamp(off, -0.6, 0.5);
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.0036, 0.02, 0.7);
  }

  /** The see-through wall between the Aśvins' two lanes. */
  private glass(p: Piece): boolean {
    return !!p.slick && Math.min(p.a, p.c) < 0.4 && this.climb.course.mirrors.some((m) => Math.abs((m.axis === 'x' ? p.x : p.z) - m.at) < 0.01);
  }
  private hidden(x: number, y: number, z: number): boolean {
    for (const p of this.climb.course.pieces) {
      if (p.look === 'tile' || p.look === 'crumble' || p.look === 'mover' || this.glass(p)) continue;
      if (Math.abs(x - p.x) < p.a + 0.25 && Math.abs(z - p.z) < p.c + 0.25 && Math.abs(y - p.y) < p.b + 0.2 && !(p.gate !== undefined && this.climb.open & (1 << p.gate))) return true;
    }
    return false;
  }

  /** Each root's own swing (radians along its way): held, it follows the hands; let go, it swings on and settles. */
  private roots: { swing: number; spin: number; held: boolean }[] = [];
  /** Which root each traveller holds: the nearest when they caught it, and that one until they let go. */
  private grips = [-1, -1, -1];
  /** How far out the root in traveller `i`'s hands is swung. */
  private swungOut(i: number, f: Figure): number {
    const v = this.climb.course.vines[this.grips[i]];
    if (!v) return 0;
    const [fx, fz] = AHEAD[v.dir];
    return Math.asin(THREE.MathUtils.clamp(((f.x - v.x) * fx + (f.z - v.z) * fz) / SWING_R, -1, 1));
  }
  private swingRoots(figures: (Figure | null)[], dt: number): void {
    const { vines } = this.climb.course;
    vines.forEach((_, i) => ((this.roots[i] ??= { swing: 0, spin: 0, held: false }).held = false));
    figures.forEach((f, who) => {
      if (!f || MODES[f.mode] !== 'vine') return void (this.grips[who] = -1);
      if (this.grips[who] < 0) {
        let near = 25;
        vines.forEach((v, i) => {
          const d = (v.x - f.x) ** 2 + (v.z - f.z) ** 2;
          if (d < near) (near = d), (this.grips[who] = i);
        });
      }
      const root = this.roots[this.grips[who]];
      if (!root) return;
      const swing = this.swungOut(who, f);
      if (dt > 0) root.spin = THREE.MathUtils.clamp((swing - root.swing) / dt, -2, 2);
      root.swing = swing;
      root.held = true;
    });
    const h = Math.min(dt, 0.05);
    for (const root of this.roots) {
      if (root.held) continue;
      root.spin = (root.spin - 7.3 * Math.sin(root.swing) * h) * Math.exp(-0.9 * h);
      root.swing += root.spin * h;
    }
  }

  private figure(i: number, f: Figure, dt: number): void {
    const hero = this.heroes[i],
      colour = parseInt(PLAYER_COLORS[i].slice(1), 16),
      k = f.small ? 0.45 : 1,
      mode = MODES[f.mode];
    if (!hero) {
      this.fx.add('ember', colour, f.x, f.y + 0.9, f.z, 0.3, 0.8, 0.3, this.t);
      this.load('hero' + i, (h) => {
        h.setAccent(PLAYER_COLORS[i]);
        this.heroes[i] = h;
      });
      return;
    }
    const g = hero.group;
    g.visible = true;
    g.position.set(f.x, f.y, f.z);
    g.rotation.order = 'YXZ';
    const turn = Math.atan2(Math.sin(f.face - g.rotation.y), Math.cos(f.face - g.rotation.y));
    g.rotation.y += turn * Math.min(1, dt * 16);
    const ease = Math.min(1, dt * 14);
    g.rotation.z += ((mode === 'wall' ? -0.5 * f.side : 0) - g.rotation.z) * ease;
    g.rotation.x += ((mode === 'climb' ? -0.55 : mode === 'silk' ? 0.9 : mode === 'fallen' ? 1.2 : mode === 'vine' ? this.lean(i, f) : 0) - g.rotation.x) * ease;
    g.scale.setScalar(THREE.MathUtils.damp(g.scale.x, k, 12, dt));
    const hanging = mode === 'ledge' || mode === 'vine' || mode === 'silk',
      climbing = mode === 'climb';
    // Climbing has its own hand-over-hand pose; a wall-run keeps the run cycle, leaning into the wall.
    hero.update(dt, mode === 'wall' ? 7 : hanging || climbing ? 0 : f.speed, 0, f.side === 2 || hanging || mode === 'pull', hanging, climbing);
  }
  /** The body hangs in line with its root. */
  private lean(i: number, f: Figure): number {
    const v = this.climb.course.vines[this.grips[i]];
    if (!v) return 0;
    const [fx, fz] = AHEAD[v.dir];
    return -this.swungOut(i, f) * Math.sign(Math.sin(f.face) * fx + Math.cos(f.face) * fz);
  }
  private load(id: string, done: (h: HumanCharacter) => void): void {
    if (this.loading.has(id)) return;
    this.loading.add(id);
    void loadHumanAssets()
      .then((assets) => {
        if (!this.alive) return;
        const h = new HumanCharacter(assets, 1.72);
        this.scene.add(h.group);
        done(h);
      })
      .catch(() => {});
  }
  /** Chāyā on her plate, or the twin across the mirror. */
  private ghost(dt: number, me: Figure): void {
    const c = this.climb,
      at = c.shadow ?? c.mirrored();
    if (this.twin) this.twin.group.visible = !!at;
    if (!this.twin && (c.dim === 3 || c.course.mirrors.length))
      return this.load('twin', (h) => {
        h.group.traverse((o) => {
          if (o instanceof THREE.Mesh) {
            o.material = this.veil;
            o.castShadow = false;
          }
        });
        this.twin = h;
      });
    if (!at || !this.twin) return;
    const g = this.twin.group,
      mirror = !c.shadow;
    g.position.set(at.x, c.shadow ? c.shadow.y : me.y, at.z);
    const axis = mirror ? c.course.mirrors.find((m) => (m.axis === 'x' ? 2 * m.at - me.x === at.x : 2 * m.at - me.z === at.z))?.axis : null;
    g.rotation.y = axis === 'x' ? -me.face : axis === 'z' ? Math.PI - me.face : me.face;
    this.twin.update(dt, mirror ? me.speed : 0);
  }

  private moving(p: Piece, i: number): void {
    const c = this.climb,
      b = this.fx,
      s = c.sway(p),
      x = p.x + (p.sway?.x ?? 0) * s,
      z = p.z + (p.sway?.z ?? 0) * s,
      top = p.y + p.b;
    if (p.look === 'gate') {
      const up = (this.gates[p.gate!] += ((c.open & (1 << p.gate!) ? 1 : 0) - this.gates[p.gate!]) * 0.035);
      if (up > 0.97) return;
      const y = p.y + up * p.b * 2;
      b.add('block', 0x7a4a2a, p.x, y, p.z, p.a * 2, p.b * 2, p.c * 2);
      for (let k = 0; k < 4; k++) b.add('dash', GOLD, p.x, y - p.b + 1 + k * 1.5, p.z, p.a * 2 + 0.06, 0.07, p.c * 2 + 0.06);
      return;
    }
    if (p.look === 'mover') {
      b.add('block', 0xc7a77c, x, p.y, z, p.a * 2, p.b * 2, p.c * 2);
      b.add('dash', WATER, x, top + 0.005, z, p.a * 1.7, 0.02, p.c * 1.7);
      b.add('block', 0xd9c49a, x, top + 0.01, z, p.a * 1.6, 0.04, p.c * 1.6);
      return;
    }
    const on = c.solid(i);
    if (p.look === 'crumble') {
      const w = c.crumble[i],
        drop = on ? 0 : Math.min(9, (w - 0.7) ** 2 * 11);
      const jit = w && on ? Math.sin(this.t * 60 + i) * 0.03 : 0;
      b.add('block', w ? 0x9a6248 : 0xa08a72, p.x + jit, p.y - drop, p.z - jit, p.a * 1.96, p.b * 2, p.c * 1.96, 0, w && !on ? w : 0);
      return;
    }
    // Stones of the powers: lit when they hold you, glass when they do not.
    const tone = p.layer !== undefined ? TONES[p.layer] : p.beat !== undefined ? [GOLD, WATER][p.beat] : GOLD;
    const soon = p.beat !== undefined && on && !c.me.ring && c.beatLeft < 0.6 ? 0.5 + 0.5 * Math.sin(this.t * 34) : 1;
    if (on) {
      b.add('block', 0xd8cab0, x, p.y, z, p.a * 2, p.b * 2, p.c * 2);
      if (soon > 0.4) {
        b.add('dash', tone, x, top - 0.03, z, p.a * 2 + 0.08, 0.05, p.c * 2 + 0.08);
        b.add('ring', tone, x, top + 0.02, z, Math.min(p.a, p.c) * 0.6);
      }
    } else {
      b.add('glass', tone, x, p.y, z, p.a * 2, p.b * 2, p.c * 2);
      b.add('ring', tone, x, top + 0.02, z, Math.min(p.a, p.c) * 0.6);
    }
  }

  private tideFront = -1;
  private tideDeep = 0;
  /** Saṃśaya's tide on the last stretch: the drowned way behind, a violet wall at its front. */
  private surf(): void {
    const c = this.climb,
      route = c.course.route;
    if (c.tide < 0 || !route.length) return;
    if (this.tideFront < 0) {
      this.tideFront = TALES[c.dim].chase.colour;
      this.tideDeep = new THREE.Color(this.tideFront).multiplyScalar(0.35).getHex();
    }
    const b = this.fx,
      i = Math.max(0, Math.min(route.length - 2, Math.floor(c.tide))),
      u = THREE.MathUtils.clamp(c.tide - i, 0, 1),
      a = route[i],
      n = route[i + 1],
      x = a.x + (n.x - a.x) * u,
      y = a.y + (n.y - a.y) * u,
      z = a.z + (n.z - a.z) * u;
    for (let k = Math.max(0, i - 8); k <= i; k++) {
      const p = route[k];
      b.add('glass', this.tideDeep, p.x, p.y - 5.4, p.z, 5.5, 11.4, 5.5);
    }
    b.add('glass', this.tideFront, x, y - 4.6, z, 6.4, 11.2 + 0.4 * Math.sin(this.t * 6), 6.4, this.t * 0.4);
    for (let k = 0; k < 14; k++) {
      const s = (k * 0.618 + this.t * 0.7) % 1,
        ang = k * 2.4 + this.t;
      b.add('ember', k % 3 ? this.tideFront : 0xffd27a, x + Math.cos(ang) * 2.6, y - 1 + s * 3.4, z + Math.sin(ang) * 2.6, 0.06 + 0.06 * (1 - s));
    }
  }

  private furniture(): void {
    const c = this.climb,
      b = this.fx,
      k = c.course,
      r = c.me,
      t = this.t;
    const close = (p: { x: number; z: number }, d = 60) => Math.abs(p.x - r.x) < d && Math.abs(p.z - r.z) < d;
    k.pieces.forEach((p, i) => {
      if (p.look !== 'floor' && p.look !== 'wall' && close(p)) this.moving(p, i);
    });
    for (const s of c.stones) {
      const p = s.piece,
        w = Math.min(1, s.left);
      b.add('block', 0xf0dca8, p.x, p.y, p.z, p.a * 2 * w, p.b * 2, p.c * 2 * w);
      b.add('dash', GOLD, p.x, p.y + p.b - 0.03, p.z, p.a * 2.06 * w, 0.05, p.c * 2.06 * w);
    }
    k.hazards.forEach((h, i) => {
      if (!close(h, 45)) return;
      const s = c.hazard(i);
      if (h.kind === 'axe') {
        const along = h.a ? 0 : Math.PI / 2,
          reach = (h.a || h.c) * s,
          tilt = Math.asin(THREE.MathUtils.clamp(reach / 5.4, -1, 1));
        const x = h.x + (h.a ? reach : 0),
          z = h.z + (h.c ? reach : 0),
          lift = 5.4 * (1 - Math.cos(tilt));
        const lean = h.a ? tilt : -tilt;
        b.add('block', 0x50463e, (x + h.x) / 2, h.y + 2.9 + lift / 2, (z + h.z) / 2, 0.07, 4.9, 0.07, along, lean);
        b.add('axe', r.still ? 0x9fd6ff : 0xe6ebf2, x, h.y + lift, z, 1.05, 1.05, 1.05, along, lean);
        b.add('block', 0x3c3029, h.x, h.y + 5.5, h.z, h.a ? 6.4 : 0.36, 0.36, h.c ? 6.4 : 0.36);
      } else if (s > 0)
        for (let u = 0; u < 5; u++)
          for (let v = 0; v < 3; v++) {
            const wide = h.a > h.c,
              x = h.x + ((wide ? u / 4 : v / 2) * 2 - 1) * h.a * 0.85,
              z = h.z + ((wide ? v / 2 : u / 4) * 2 - 1) * h.c * 0.85;
            b.add('thorn', 0x8a2f35, x, h.y - 0.45 + s * 0.85, z, 0.12, 0.95, 0.12, u);
          }
      if (h.kind === 'thorns') b.add('dash', s > 0.1 ? 0xff4a3a : 0x7a3a30, h.x, h.y + 0.012, h.z, h.a * 2, 0.012, h.c * 2);
    });
    k.vines.forEach((v, i) => {
      if (!close(v)) return;
      const root = this.roots[i],
        [fx, fz] = AHEAD[v.dir],
        a = root.swing + (root.held ? 0 : Math.sin(t * 0.9 + v.z) * 0.015),
        at = (d: number): [number, number, number] => [v.x + fx * Math.sin(a) * d, v.y + ROOT - Math.cos(a) * d, v.z + fz * Math.sin(a) * d];
      const len = ROOT + 0.35;
      b.add('drum', 0x6b4c30, ...at(len / 2), 0.07, len, 0.07, 0, a * fx, -a * fz);
      for (let q = 0; q < 3; q++) b.add('drum', 0x8a6a44, ...at(ROOT - 0.5 - q * 1.1), 0.1, 0.09, 0.1, 0, a * fx, -a * fz);
      // The moment to let go: the tip flares and a ring opens round the hands (seen by its size, not only its colour)
      const ripe = c.ripe && Math.hypot(v.x - r.tx, v.z - r.tz) < 0.1;
      b.add('ember', ripe ? 0xffffff : GOLD, ...at(ROOT + 0.35), ripe ? 0.24 : 0.12, ripe ? 0.4 : 0.2, ripe ? 0.24 : 0.12, t);
      if (ripe) b.add('ring', GOLD, ...at(ROOT), 0.62, 1, 0.62, Math.PI / 2, Math.PI / 2, 0);
    });
    k.tirthas.forEach((s, i) => {
      if (!close(s)) return;
      const lit = i <= c.tirtha;
      b.add('drum', 0xc9b48c, s.x, s.y + 0.09, s.z, 1.5, 0.18, 1.5);
      b.add('drum', 0x6f6253, s.x, s.y + 0.13, s.z, 1.28, 0.16, 1.28);
      b.add('ring', lit ? WATER : 0x47606b, s.x, s.y + 0.23, s.z, 1.24);
      b.add('ring', lit ? 0xffffff : 0x47606b, s.x, s.y + 0.24, s.z, 0.35 + ((t * 0.5) % 0.8));
      if (lit) for (let j = 0; j < 9; j++) b.add('ember', WATER, s.x + Math.cos(j * 2.4) * 1.05, s.y + 0.4 + ((t * 0.6 + j * 0.37) % 2.4), s.z + Math.sin(j * 2.4) * 1.05, 0.045, 0.1, 0.045);
    });
    k.drops.forEach((d, i) => {
      if (!close(d) || c.taken & (1 << i)) return;
      b.add('ember', 0xc9fff0, d.x, d.y + Math.sin(t * 2) * 0.1, d.z, 0.17, 0.3, 0.17, t);
      b.add('ring', WATER, d.x, d.y - 0.7, d.z, 0.4);
    });
    k.sparks.forEach((s, i) => {
      if (c.got[i] || !close(s, 26)) return;
      const y = s.y + 0.06 * Math.sin(t * 3 + i * 0.7);
      b.add('jewel', 0xffd884, s.x, y, s.z, 0.085, 0.13, 0.085, t * 2 + i * 0.5);
    });
    const aimed = c.dim === 1 ? c.knot() : -1;
    k.knots.forEach((n, i) => {
      if (!close(n)) return;
      const on = i === aimed,
        size = on ? 0.4 + 0.05 * Math.sin(t * 8) : 0.24;
      b.add('jewel', GOLD, n.x, n.y, n.z, size * 0.6, size, size * 0.6, t);
      b.add('ring', on ? 0xffffff : GOLD, n.x, n.y, n.z, size * 1.9, 1, size * 1.9, 0, Math.PI / 2, 0);
      b.add('ring', on ? 0xffffff : GOLD, n.x, n.y, n.z, size * 1.9, 1, size * 1.9, Math.PI / 2, Math.PI / 2, 0);
    });
    if (r.mode === 'silk') {
      const dx = r.tx - r.x,
        dy = r.ty + 1.2 - r.y - 1.6,
        dz = r.tz - r.z,
        far = Math.hypot(dx, dy, dz);
      b.add('dash', 0xfff0c0, r.x + dx / 2, r.y + 1.6 + dy / 2, r.z + dz / 2, 0.03, 0.03, far, Math.atan2(dx, dz), 0, -Math.asin(dy / Math.max(0.01, far)));
    }
    for (const pair of k.folds)
      for (const s of pair) {
        if (!close(s)) continue;
        for (let j = 0; j < 3; j++) b.add('ring', j % 2 ? 0xffffff : WATER, s.x, s.y + 0.03 + 0.01 * j, s.z, 1.3 - 0.36 * ((t * 0.7 + j) % 3));
        b.add('ember', WATER, s.x, s.y + 1.9 + 0.1 * Math.sin(t * 2), s.z, 0.14, 0.34, 0.14, t);
      }
    let j = 0;
    k.gates.forEach((g, gi) =>
      g.plates.forEach((p, pi) => {
        const lit = c.lit[j++] > 0 || !!(c.open & (1 << gi)),
          wanted = pi < c.needed || lit;
        if (!close(p) || (c.team < 3 && pi === 2 && !lit && !wanted)) return;
        b.add('drum', 0xb08c54, p.x, p.y + 0.03, p.z, 0.95, 0.06, 0.95);
        for (let q = 0; q < 8; q++) b.add('jewel', lit ? 0xffa0c4 : 0x8a5a6e, p.x + Math.cos((q * Math.PI) / 4) * 0.78, p.y + 0.08, p.z + Math.sin((q * Math.PI) / 4) * 0.78, 0.3, 0.05, 0.13, (-q * Math.PI) / 4);
        b.add('ring', lit ? 0xffd0e4 : 0xb9718f, p.x, p.y + 0.09, p.z, 0.5);
        if (lit && !(c.open & (1 << gi))) b.add('ember', 0xffa0c4, p.x, p.y + 2.3, p.z, 0.12, 0.3, 0.12, t * 2);
      })
    );
    const e = k.exit;
    if (close(e, 90)) {
      b.add('ring', 0xffffff, e.x, e.y + 0.03, e.z, 2.6);
      for (let q = 0; q < 26; q++) b.add('ember', q % 2 ? GOLD : 0xffffff, e.x + Math.cos(q * 2.4 + t) * 2.3, e.y + ((q * 0.31 + t * 1.2) % 6), e.z + Math.sin(q * 2.4 + t) * 2.3, 0.05, 0.16, 0.05);
    }
    if (c.dim === 0) {
      // The drum, seen: a ring that closes on you as the beat turns.
      const u = 1 - c.beatLeft / BEAT;
      b.add('ring', [GOLD, WATER][c.beat], r.x, r.y + 0.05, r.z, 1.7 - 1.1 * u);
    }
  }

  /** Motes that walk ahead of you to show the way. */
  private guide(show: number): void {
    if (show <= 0) return;
    const c = this.climb,
      way = c.course.route.slice(c.step, c.step + 6);
    for (let i = 0; i + 1 < way.length; i++) {
      const [p, q] = [way[i], way[i + 1]],
        hop = ['jump', 'run', 'climb', 'kick', 'vine', 'air', 'power', 'forge'].includes(p.act) ? 1.3 : 0.1;
      for (let j = 0; j < 9; j++) {
        const u = (j / 9 + this.t * 0.35) % 1;
        this.fx.add('ember', 0xd8b4ff, p.x + (q.x - p.x) * u, p.y + 0.7 + (q.y - p.y) * u + Math.sin(u * Math.PI) * hop, p.z + (q.z - p.z) * u, 0.055, 0.12, 0.055);
      }
    }
  }

  draw(renderer: THREE.WebGLRenderer, dt: number, slot: number, figures: (Figure | null)[], show: number, calm: boolean): void {
    this.t += dt;
    const c = this.climb,
      r = c.me,
      me = figures[slot]!;
    this.world.update(renderer, this.t);
    this.scenery.update(this.t);
    this.world.group.position.set(r.x, this.low, r.z);
    this.fx.begin();
    this.heroes.forEach((h) => h && (h.group.visible = false));
    this.swingRoots(figures, dt);
    figures.forEach((f, i) => f && this.figure(i, f, dt));
    this.ghost(dt, me);
    this.furniture();
    this.dust(dt);
    this.surf();
    this.guide(show);
    this.fx.commit();

    // Beside the way, swinging round with it at the corners.
    if (!this.free) {
      const turn = this.heading() - this.yaw;
      this.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-3.2 * dt));
      this.pitch += (PITCH - this.pitch) * (1 - Math.exp(-1.5 * dt));
    }
    const wall = r.mode === 'wall' ? 1 : 0,
      // Long flights (silk, wings, the light body) are seen from further off.
      back = BACK + (r.mode === 'silk' || (r.light && !r.grounded) ? 3 : 0) - (r.mode === 'fallen' ? 3 : 0);
    const sx = Math.sin(this.yaw) * Math.cos(this.pitch),
      sy = Math.sin(this.pitch),
      sz = Math.cos(this.yaw) * Math.cos(this.pitch);
    // Hold height through a leap; follow on landing, a real rise (over 2.2 m) or any fall.
    const ride = r.mode === 'free' && !r.grounded ? THREE.MathUtils.clamp(this.floor, r.y - 2.2, r.y) : r.y;
    this.floor = THREE.MathUtils.damp(this.floor, ride, ride < this.floor ? 9 : 5, dt);
    const hx = r.x,
      hy = this.floor + (r.small ? 1.2 : 1.9),
      hz = r.z;
    // Look a little ahead, toward the next stone, so the way on is in frame (not while looking about).
    const route = c.course.route,
      next = route[Math.min(route.length - 1, c.step + 1)];
    let lx = 0,
      lz = 0;
    if (!this.free && next) {
      lx = next.x - r.x;
      lz = next.z - r.z;
      const far = Math.hypot(lx, lz),
        reach = Math.min(far, 3.4) / Math.max(far, 1e-3);
      lx *= reach;
      lz *= reach;
    }
    this.lead.set(THREE.MathUtils.damp(this.lead.x, lx, 1.6, dt), THREE.MathUtils.damp(this.lead.y, lz, 1.6, dt));
    let fit = 1;
    for (let i = 2; i <= 12; i++) {
      const d = (back * i) / 12;
      if (this.hidden(hx + sx * d, hy + sy * d, hz + sz * d)) {
        fit = Math.max(0.24, (i - 1) / 12);
        break;
      }
    }
    this.near = fit < this.near ? THREE.MathUtils.damp(this.near, fit, 18, dt) : THREE.MathUtils.damp(this.near, fit, 3, dt);
    const d = back * this.near;
    this.want.set(hx + this.lead.x + sx * d, hy + sy * d, hz + this.lead.y + sz * d);
    const k = 1 - Math.exp(-(calm ? 30 : 9) * dt);
    if (this.cam.position.distanceToSquared(this.want) > 260) this.cam.position.copy(this.want);
    else this.cam.position.lerp(this.want, k);
    this.want.set(hx + this.lead.x, hy, hz + this.lead.y);
    if (this.aim.distanceToSquared(this.want) > 260) this.aim.copy(this.want);
    else this.aim.lerp(this.want, k);
    if (this.intro > 0) {
      // Moving (or calm mode) cuts the shot short; the follow camera simply takes over from there.
      if (calm || Math.hypot(r.x - this.introStart.x, r.z - this.introStart.y) > 0.3) this.intro = 0;
      else this.intro = Math.max(0, this.intro - dt);
      // Hold the view up the course while the fade from black ends, then settle behind the shoulder.
      const u = Math.min(1, Math.max(0, (INTRO - this.intro - 0.9) / (INTRO - 0.9))),
        e = u * u * (3 - 2 * u);
      this.cam.position.lerpVectors(this.introFrom, this.cam.position, e);
      this.aim.lerpVectors(this.introAt, this.aim, e);
    }
    const jolt = calm ? 0 : this.shake * 0.12;
    this.shake *= Math.exp(-8 * dt);
    this.cam.aspect = renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight);
    this.cam.fov = LENS + (calm ? 0 : wall * 2 + (r.mode === 'silk' ? 4 : 0));
    this.cam.updateProjectionMatrix();
    this.cam.lookAt(this.aim.x + (Math.random() - 0.5) * jolt, this.aim.y + (Math.random() - 0.5) * jolt, this.aim.z);
    this.key.target.position.set(r.x, r.y, r.z);
    // The light is staged with the lens: high, from the left and a little in front, so faces are always lit.
    const cy = Math.cos(this.yaw),
      sn = Math.sin(this.yaw);
    this.key.position.set(r.x + (sn * 0.62 - cy * 0.5) * 40, r.y + 0.72 * 40, r.z + (cy * 0.62 + sn * 0.5) * 40);
    this.lamp.position.set(r.x + sn * 2.2, r.y + 2.6, r.z + cy * 2.2);
    this.post ??= new ArenaPost(renderer, this.scene, this.cam);
    this.post.punch = Math.max(this.post.punch, this.punch);
    this.post.warp = Math.max(this.post.warp, this.warp, c.rewinding ? 0.5 : 0);
    this.punch = this.warp = 0;
    this.post.render(dt, calm);
  }

  dispose(): void {
    this.alive = false;
    this.post?.dispose();
    this.stone.dispose();
    this.fx.dispose();
    for (const h of this.heroes) h?.dispose();
    this.twin?.dispose();
    this.veil.dispose();
    this.world.dispose();
    this.scenery.dispose();
    this.key.shadow.dispose();
    this.scene.clear();
  }
}
