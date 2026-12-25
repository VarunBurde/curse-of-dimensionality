import * as THREE from 'three';
import type { Batch } from '../roads/Archipelago';
import { beast } from '../render/Fauna';
import { ground } from '../core/world/Land';
import { SORTS, type Beast, type Quarry } from '../core/world/Quarry';
import { HEARTHS, STALLS } from '../core/world/Larder';
import type { Realm } from '../core/world/Realm';

const SEEN = 105;
const POTS = [0xb8432e, 0xe0a030, 0x4a8a3a, 0xd8c8a0, 0x8a3a6a];

/** The game that runs in the open, the stalls where food is sold, and every fire that something can be cooked on. */
export class Wilds {
  private bodies: (THREE.Group | undefined)[] = [];
  private moulds = new Map<string, THREE.Group>();
  /** Fires lit by the way, mine and my friends'. */
  fires: { x: number; z: number }[] = [];

  constructor(
    private scene: THREE.Scene,
    private realm: Realm
  ) {}

  private body(b: Beast): THREE.Group {
    let g = this.bodies[b.id];
    if (g) return g;
    // (bucks among the does, and a boar darker than the last)
    const [kind, coat, size] = b.sort === 0 ? (['deer', [0x9a6a42, 0xa87a50, 0x8a5c3a][b.id % 3], b.id % 4 ? 1.15 : 1.45] as const) : b.sort === 1 ? (['boar', b.id % 2 ? 0x3b2e27 : 0x4a382c, 1.35] as const) : b.sort === 2 ? (['hare', b.id % 2 ? 0xa88a64 : 0xb89c78, 1.35] as const) : (['fowl', b.id % 3 ? 0x8a5a34 : 0xa8341e, 1.25] as const),
      key = kind + coat;
    let mould = this.moulds.get(key);
    if (!mould) this.moulds.set(key, (mould = beast(kind, coat)));
    g = this.bodies[b.id] = mould.clone();
    g.scale.setScalar(size);
    g.rotation.order = 'YXZ';
    this.scene.add(g);
    return g;
  }

  draw(b: Batch, dt: number, t: number, me: { x: number; z: number }, quarry: Quarry): void {
    for (const q of quarry.beasts) {
      const near = Math.hypot(q.x - me.x, q.z - me.z) < SEEN,
        there = near && !(q.mood === 'dead' && (q.t > 60 || (!quarry.mine(q) && q.t > 4)));
      if (!there) {
        const g = this.bodies[q.id];
        if (g) g.visible = false;
        continue;
      }
      const g = this.body(q),
        fresh = !g.visible,
        ease = fresh ? 1 : 1 - Math.exp(-14 * dt),
        y = ground(q.x, q.z),
        run = q.speed > 4,
        beat = t * (q.sort === 2 ? 13 : 9) + q.id;
      g.visible = true;
      g.position.x += (q.x - g.position.x) * ease;
      g.position.z += (q.z - g.position.z) * ease;
      const turn = q.face - Math.PI / 2 - g.rotation.y;
      g.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * ease;
      if (q.mood === 'dead') {
        // over on its side, and still
        const u = Math.min(1, q.t / 0.45);
        g.rotation.x = 1.45 * u * (2 - u);
        g.rotation.z = 0;
        g.position.y = y + SORTS[q.sort].girth * 0.28 * u;
        if (quarry.mine(q)) b.star(0xffe0a0, q.x, y + 1.35 + 0.08 * Math.sin(t * 3), q.z, 0.3);
        continue;
      }
      g.rotation.x = 0;
      g.position.y = y + (run ? (q.sort === 1 ? 0.14 : 0.36) * Math.abs(Math.sin(beat)) : 0);
      // galloping it pitches; grazing its nose goes down; warned, a boar scrapes and lowers its tusks
      g.rotation.z = run ? 0.17 * Math.sin(beat * (q.sort === 1 ? 1 : 0.5)) : q.mood === 'warn' ? -0.22 + 0.06 * Math.sin(t * 26) : q.mood === 'graze' && !q.speed && q.t % 6 > 1.4 && q.t % 6 < 3.9 ? -0.16 : 0;
      if (q.mood === 'warn') for (let i = 0; i < 7; i++) {
        const at = 1.4 + i * 1.5;
        b.add('dash', q.t > 0.65 ? 0xffffff : 0xff5a3a, q.x + Math.sin(q.face) * at, ground(q.x + Math.sin(q.face) * at, q.z + Math.cos(q.face) * at) + 0.09, q.z + Math.cos(q.face) * at, 0.32, 0.03, 0.8, q.face);
      }
      if (q.hurt < 1.6) {
        const left = q.hp / SORTS[q.sort].hp,
          up = y + SORTS[q.sort].tall + 0.55;
        b.add('dash', 0x14101a, q.x, up, q.z, 0.86, 0.11, 0.02, b.eye);
        b.add('dash', 0xff5a4a, q.x - (Math.cos(b.eye) * 0.8 * (1 - left)) / 2 + Math.sin(b.eye) * 0.03, up, q.z + (Math.sin(b.eye) * 0.8 * (1 - left)) / 2 + Math.cos(b.eye) * 0.03, 0.8 * left, 0.07, 0.02, b.eye);
      }
    }
    for (const [i, s] of STALLS.entries()) if (Math.hypot(s.x - me.x, s.z - me.z) < 150) this.stall(b, t, i);
    for (const f of [...HEARTHS, ...this.fires]) if (Math.hypot(f.x - me.x, f.z - me.z) < 150) this.fire(b, t, f.x, f.z);
  }

  private stall(b: Batch, t: number, n: number): void {
    const s = STALLS[n],
      y = ground(s.x, s.z),
      sx = Math.sin(s.face),
      sz = Math.cos(s.face),
      shut = this.realm.trouble(s.town) >= 0 && s.town > 0,
      // `a` to its left, `f` toward whoever buys
      put = (shape: 'block' | 'dash' | 'ball' | 'drum' | 'crown', c: number, a: number, h: number, f: number, w: number, tall: number, d: number, rx = 0) => b.add(shape, c, s.x + sz * a + sx * f, y + h, s.z - sx * a + sz * f, w, tall, d, s.face, 0, rx),
      cloth = POTS[n % POTS.length];
    put('block', 0x6a4a2c, 0, 0.48, 0.55, 2.6, 0.96, 0.7);
    put('block', 0x8a6238, 0, 0.99, 0.55, 2.8, 0.08, 0.86);
    for (const a of [-1.35, 1.35]) for (const f of [-0.95, 0.95]) put('drum', 0x5a3e26, a, 1.2, f, 0.05, 2.5, 0.05);
    // a striped awning, sagging a little between its poles
    for (let i = 0; i < 6; i++) put('block', i % 2 ? 0xf0e4c8 : cloth, -1.25 + i * 0.5, 2.5 + 0.03 * Math.sin(t * 1.7 + i), 0.1, 0.5, 0.05, 2.5, 0.16);
    for (let i = 0; i < 6; i++) put('dash', i % 2 ? 0xe0d2b0 : darkerOf(cloth), -1.25 + i * 0.5, 2.2, 1.36, 0.48, 0.26, 0.03, 0.12 * Math.sin(t * 2.2 + i * 0.8));
    if (shut) {
      // boards across, until it is safe to be out
      for (const h of [1.3, 1.62, 1.94]) put('block', 0x4a3524, 0, h, 0.92, 2.7, 0.2, 0.06);
      return;
    }
    // sacks, spice in open bowls, and bottles
    for (let i = 0; i < 4; i++) {
      put('drum', 0x7a4a2a, -1.05 + i * 0.42, 1.08, 0.72, 0.17, 0.1, 0.17);
      put('ball', [0xd8481e, 0xe8b030, 0x5a8a2e, 0xf0e8d0][i], -1.05 + i * 0.42, 1.13, 0.72, 0.15, 0.09, 0.15);
    }
    for (let i = 0; i < 4; i++) {
      put('ball', [0xd8303a, 0x8ad0e8, 0xb090ff, 0x6ab070][i], 0.68 + (i % 2) * 0.3, 1.13, 0.42 + Math.floor(i / 2) * 0.28, 0.085, 0.1, 0.085);
      put('drum', 0xc8a878, 0.68 + (i % 2) * 0.3, 1.26, 0.42 + Math.floor(i / 2) * 0.28, 0.03, 0.1, 0.03);
    }
    for (const [a, c] of [[-1.75, 0xd8c8a0], [-1.7, 0xb8a078]] as const) put('ball', c, a, 0.3, c === 0xd8c8a0 ? 0.3 : -0.35, 0.34, 0.38, 0.34);
  }

  /** Stones, wood and flame, and a pot over it. */
  private fire(b: Batch, t: number, x: number, z: number): void {
    const y = ground(x, z);
    for (let i = 0; i < 8; i++) b.add('ball', i % 2 ? 0x77706a : 0x8a837a, x + Math.cos(i * 0.785) * 0.52, y + 0.07, z + Math.sin(i * 0.785) * 0.52, 0.15, 0.12, 0.13);
    for (let i = 0; i < 4; i++) b.add('block', 0x4a3524, x, y + 0.13, z, 0.13, 0.13, 0.85, i * 0.785, 0, 0.12);
    for (let i = 0; i < 26; i++) {
      const k = (t * (0.9 + (i % 3) * 0.25) + i / 26) % 1,
        w = i * 2.4 + t;
      b.add('ember', i % 3 ? 0xff8a3a : 0xffd06a, x + Math.cos(w) * 0.26 * (1 - k), y + 0.18 + k * 0.85, z + Math.sin(w) * 0.26 * (1 - k), 0.055 * (1 - k), 0.2 * (1 - k), 0.055 * (1 - k));
    }
    for (const s of [-1, 1]) b.add('drum', 0x4a3524, x + s * 0.72, y + 0.55, z, 0.035, 1.15, 0.035);
    b.add('block', 0x3a2a1c, x, y + 1.1, z, 1.55, 0.05, 0.05);
    b.add('ball', 0x2e2a2c, x, y + 0.82, z, 0.27, 0.23, 0.27);
    b.add('drum', 0x46403e, x, y + 0.98, z, 0.25, 0.05, 0.25);
    for (let i = 0; i < 4; i++) {
      const k = (t * 0.32 + i / 4) % 1;
      b.add('ember', 0xd8d4cc, x + 0.1 * Math.sin(t + i * 2), y + 1.1 + k * 1.1, z, 0.035 * (1 - k), 0.12 * (1 - k), 0.035 * (1 - k));
    }
  }
  dispose(): void {
    for (const g of this.moulds.values()) g.traverse((o) => o instanceof THREE.Mesh && (o.geometry.dispose(), (o.material as THREE.Material).dispose()));
  }
}
const darkerOf = (hex: number): number => ((((hex >> 16) & 255) * 0.75) << 16) | ((((hex >> 8) & 255) * 0.75) << 8) | ((hex & 255) * 0.75);
