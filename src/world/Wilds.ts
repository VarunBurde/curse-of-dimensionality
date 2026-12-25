import * as THREE from 'three';
import type { Batch } from '../roads/Archipelago';
import { Limber, limber } from '../render/Fauna';
import { ground } from '../core/world/Land';
import { LIES, SET, SORTS, feeding, type Beast, type Quarry } from '../core/world/Quarry';
import { HEARTHS, STALLS } from '../core/world/Larder';
import type { Realm } from '../core/world/Realm';

const SEEN = 125;
/** How far each sort goes in one round of its legs, walking and running. */
const STRIDE = [[1.1, 4.4], [0.7, 2.6], [0.5, 2.3], [0.3, 0.75]];
const POTS = [0xb8432e, 0xe0a030, 0x4a8a3a, 0xd8c8a0, 0x8a3a6a];

const LEGS = ['foreL', 'foreR', 'hindL', 'hindR'],
  SHINS = LEGS.map((k) => k + 'Shin'),
  /** How far the neck bends to bring each one's nose to the grass. */
  DOWN = [-1.95, -0.4, -0.7, -0.9];
interface Body {
  mesh: THREE.SkinnedMesh;
  at: Record<string, THREE.Bone>;
  size: number;
  /** Where its legs are in their round, and how far from a walk to a gallop. */
  step: number;
  run: number;
  nose: number;
  look: number;
  /** Seconds since it was taken. */
  gone: number;
}

/** The game that runs in the open, the stalls where food is sold, and every fire that something can be cooked on. */
export class Wilds {
  private bodies: (Body | undefined)[] = [];
  private moulds = new Map<string, Limber>();
  /** Fires lit by the way, mine and my friends'. */
  fires: { x: number; z: number }[] = [];

  constructor(
    private scene: THREE.Scene,
    private realm: Realm
  ) {}

  private body(b: Beast): Body {
    let g = this.bodies[b.id];
    if (g) return g;
    // (one buck among the does, and a boar darker than the last)
    const buck = b.sort === 0 && b.id % 4 === 0,
      [kind, coat, size] = b.sort === 0 ? (['deer', [0x9a6a42, 0xa87a50, 0x8a5c3a][b.id % 3], buck ? 1.4 : 1.15] as const) : b.sort === 1 ? (['boar', b.id % 2 ? 0x3b2e27 : 0x4a382c, 1.35] as const) : b.sort === 2 ? (['hare', b.id % 2 ? 0xa88a64 : 0xb89c78, 1.35] as const) : (['fowl', b.id % 3 ? 0x8a5a34 : 0xa8341e, 1.25] as const),
      key = kind + coat + buck;
    let mould = this.moulds.get(key);
    if (!mould) this.moulds.set(key, (mould = limber(kind, coat, buck)));
    const own = new Limber(mould);
    g = this.bodies[b.id] = { mesh: own.mesh, at: own.at, size, step: b.id, run: 0, nose: 0, look: 0, gone: 0 };
    g.mesh.visible = false;
    g.mesh.rotation.order = 'YXZ';
    this.scene.add(g.mesh);
    return g;
  }

  draw(b: Batch, dt: number, t: number, me: { x: number; z: number }, quarry: Quarry): void {
    for (const q of quarry.beasts) {
      const far = Math.hypot(q.x - me.x, q.z - me.z),
        lies = q.mood === 'dead',
        over = lies && (q.t > LIES || !quarry.mine(q));
      let g = this.bodies[q.id];
      if (g) g.gone = over ? g.gone + dt : 0;
      if (far > SEEN || (over && (!g || g.gone > 0.4))) {
        if (g) g.mesh.visible = false;
        continue;
      }
      g ??= this.body(q);
      const m = g.mesh,
        ease = m.visible ? 1 - Math.exp(-14 * dt) : 1,
        slow = m.visible ? 1 - Math.exp(-7 * dt) : 1,
        y = ground(q.x, q.z),
        // (out of the haze it grows, and is not suddenly there; and what has been taken goes)
        s = g.size * Math.min(1, (SEEN - far) / 12) * (1 - g.gone / 0.4);
      m.visible = true;
      m.scale.setScalar(Math.max(0.01, s));
      const px = m.position.x,
        pz = m.position.z;
      m.position.x += (q.x - px) * ease;
      m.position.z += (q.z - pz) * ease;
      const turn = q.face - Math.PI / 2 - m.rotation.y;
      m.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * ease;
      this.pose(g, q, t, dt, slow, ease < 1 ? Math.min(16 * dt, Math.hypot(m.position.x - px, m.position.z - pz)) : 0, me);
      if (lies) {
        // over on its side, and still
        const u = Math.min(1, q.t / 0.45);
        m.rotation.x = 1.45 * u * (2 - u);
        m.rotation.z = 0;
        m.position.y = y + SORTS[q.sort].girth * 0.28 * u;
        if (!over) b.star(0xffe0a0, q.x, y + 1.35 + 0.08 * Math.sin(t * 3), q.z, 0.3);
        continue;
      }
      // it stands as the ground does: nose and tail, and a little to the side
      const fx = Math.sin(q.face),
        fz = Math.cos(q.face),
        l = q.sort > 1 ? 0.25 : 0.5,
        lift = Math.atan2(ground(q.x + fx * l, q.z + fz * l) - ground(q.x - fx * l, q.z - fz * l), 2 * l),
        side = Math.atan2(ground(q.x - fz * l, q.z + fx * l) - ground(q.x + fz * l, q.z - fx * l), 2 * l);
      m.rotation.z += (lift + g.run * (q.sort === 1 ? 0.07 : 0.13) * Math.sin(g.step + 0.6) - m.rotation.z) * (g.run > 0.1 ? ease : slow);
      m.rotation.x += (-side * 0.7 - m.rotation.x) * slow;
      m.position.y = y + g.run * [0.24, 0.08, 0.2, 0.07][q.sort] * (0.5 + 0.5 * Math.sin(g.step - 1));
      if (q.mood === 'warn') for (let i = 0; i < 7; i++) {
        const at = 1.4 + i * 1.5;
        b.add('dash', q.t > SET ? 0xffffff : 0xff5a3a, q.x + fx * at, ground(q.x + fx * at, q.z + fz * at) + 0.09, q.z + fz * at, 0.32, 0.03, 0.8, q.face);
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

  /** Legs that keep pace with the ground, a neck that goes down to eat and up to look at you. */
  private pose(g: Body, q: Beast, t: number, dt: number, slow: number, gone: number, me: { x: number; z: number }): void {
    const lies = q.mood === 'dead',
      small = q.sort > 1,
      fowl = q.sort === 3,
      pace = lies || !dt ? 0 : gone / dt,
      [walk, bound] = STRIDE[q.sort];
    g.run += (Math.max(0, Math.min(1, (pace - 2) / 4)) - g.run) * slow;
    g.step += ((gone * Math.PI * 2) / (walk + (bound - walk) * g.run));
    const go = Math.min(1, pace / 0.5) * (0.36 + g.run * (fowl ? 0.5 : 0.42)),
      still = lies ? 0.25 : 0;
    for (let i = 0; i < 4; i++) {
      const hip = g.at[LEGS[i]],
        shin = g.at[SHINS[i]],
        hind = i > 1,
        // walking, one after another; running, the fore pair and then the hind; a bird has only the two
        at = g.step + (fowl ? (i % 2) * Math.PI : (1 - g.run) * [0, Math.PI, Math.PI * 1.5, Math.PI / 2][i] + g.run * (hind ? Math.PI * 0.85 : 0) + g.run * (i % 2) * (q.sort === 2 ? 0.12 : 0.5));
      if (!hip) continue;
      // (a boar that means it scrapes with one foot)
      const scrape = q.mood === 'warn' && i === 0 ? 0.35 + 0.45 * Math.sin(t * 17) : 0,
        to = go * Math.sin(at) + scrape + still * (hind ? 1 : -1);
      hip.rotation.z += (to - hip.rotation.z) * Math.min(1, dt * 30);
      if (shin) shin.rotation.z = (hind ? 1 : -1) * go * (0.35 + g.run) * Math.max(0, Math.cos(at)) - scrape * 0.8 - still;
    }
    // the neck
    const eats = feeding(q),
      away = Math.atan2(me.x - q.x, me.z - q.z) - q.face,
      yaw = q.mood === 'wary' ? Math.max(-1.3, Math.min(1.3, Math.atan2(Math.sin(away), Math.cos(away)))) : 0;
    g.nose += ((lies ? -0.3 : eats ? DOWN[q.sort] : q.mood === 'wary' ? 0.22 : q.mood === 'warn' || q.mood === 'charge' ? -0.3 : q.mood === 'spent' ? -0.45 : g.run * -0.35) - g.nose) * slow;
    g.look += (yaw - g.look) * slow;
    const neck = g.at.neck,
      nibble = eats ? (fowl ? 0.5 * Math.max(0, Math.sin(t * 9 + q.id)) : 0.06 * Math.sin(t * 7 + q.id)) : q.mood === 'spent' ? 0.09 * Math.sin(t * 9) : 0;
    neck.rotation.z = g.nose + nibble + (small ? 0 : -0.1 * g.run * Math.sin(g.step));
    neck.rotation.y = g.look;
    if (g.at.head) g.at.head.rotation.z = eats ? -DOWN[q.sort] * 0.3 : -g.nose * 0.5;
    const flap = fowl ? g.run * (0.7 + 0.6 * Math.sin(t * 38)) : 0;
    if (g.at.wingL) (g.at.wingL.rotation.x = flap), (g.at.wingR.rotation.x = -flap);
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
    for (const { mesh } of this.moulds.values()) (mesh.geometry.dispose(), (mesh.material as THREE.Material).dispose());
    for (const g of this.bodies) g?.mesh.skeleton.dispose();
  }
}
const darkerOf = (hex: number): number => ((((hex >> 16) & 255) * 0.75) << 16) | ((((hex >> 8) & 255) * 0.75) << 8) | ((hex & 255) * 0.75);
