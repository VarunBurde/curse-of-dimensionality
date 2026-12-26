import * as THREE from 'three';
import type { Batch } from '../roads/Archipelago';
import { FABLED, stance, type Stance } from '../core/world/Fabled';
import type { Companion } from '../core/world/Companion';
import { SEA, ground } from '../core/world/Land';
import { GIANTS } from '../core/world/Giants';
import { FabledModel } from '../entities/FabledModels';

/** From how far they are drawn, and from how far one of them may be made (one a frame: they take a moment). */
const SEEN = 170;
const FLAMES = [0xff5a14, 0xff9a1e, 0xffd24a];

/** The creatures of the old tales, wherever they are just now. */
export class FabledView {
  private skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide });
  private shine = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  private made: (FabledModel | undefined)[] = [];
  private at: Stance = { x: 0, z: 0, face: 0, up: 0, speed: 0 };
  constructor(private scene: THREE.Scene, private hidden: (x: number, z: number) => boolean) {}

  draw(b: Batch, dt: number, t: number, clock: number, me: { x: number; y: number; z: number }, calm: boolean, pals: readonly (readonly Companion[])[], eye: { x: number; y: number; z: number }, rides: readonly number[]): void {
    let room = 1;
    this.beside(b, dt, t, me, calm, pals, eye);
    for (let i = 0; i < FABLED.length; i++) {
      const f = FABLED[i],
        far = Math.hypot(f.x - me.x, f.z - me.z),
        shown = far < SEEN && !this.hidden(f.x, f.z) && !rides.includes(i) && !pals.some((all) => all.some((p) => p.kind === i));
      let m = this.made[i];
      if (m) m.group.visible = shown;
      if (!shown) continue;
      const s = stance(i, clock, this.at),
        y = ground(s.x, s.z);
      if (this.within(s, y, i, eye)) {
        if (m) m.group.visible = false;
        continue;
      }
      if (f.kind === 'boitata') {
        this.serpent(b, s, t, me, calm, GIANTS[i].size);
        continue;
      }
      if (!m) {
        if (!room--) continue;
        m = this.made[i] = this.make(i);
        this.scene.add(m.group);
      }
      this.pose(b, m, s, y, dt, t, me, calm, GIANTS[i].size);
    }
  }
  private make(kind: number): FabledModel {
    const m = new FabledModel(FABLED[kind].kind, this.skin, this.shine);
    m.group.scale.setScalar(GIANTS[kind].size);
    m.group.rotation.order = 'YXZ';
    m.beat = 9 / Math.sqrt(GIANTS[kind].size);
    return m;
  }
  /** The eye is inside it, or close enough that it would be all one saw. */
  private within(s: { x: number; z: number; up: number }, y: number, kind: number, eye: { x: number; y: number; z: number }): boolean {
    const g = GIANTS[kind];
    return Math.hypot(s.x - eye.x, s.z - eye.z) < Math.min(g.size, 5.5) * 0.95 && eye.y < y + s.up + g.seat * 1.6;
  }
  /** Those that carry somebody, by who it is. */
  private carrying: ({ kind: number; m: FabledModel | null } | undefined)[] = [];
  carry(b: Batch, slot: number, kind: number, f: { x: number; y: number; z: number; face: number; speed: number; pitch: number; fly: boolean } | null, lean: number, dt: number, t: number, me: { x: number; z: number }, calm: boolean): void {
    let c = this.carrying[slot];
    if (c && c.kind !== kind) {
      c.m?.dispose();
      c = this.carrying[slot] = undefined;
    }
    if (kind < 0 || !f) return;
    const far = Math.hypot(f.x - me.x, f.z - me.z) > 260,
      s = this.at;
    [s.x, s.z, s.face, s.up, s.speed] = [f.x, f.z, f.face, 0, f.speed];
    if (c?.m) c.m.group.visible = !far;
    if (far) return;
    if (FABLED[kind].kind === 'boitata') {
      this.carrying[slot] = { kind, m: null };
      return this.serpent(b, s, t, { x: 1e6, z: 1e6 }, calm, GIANTS[kind].size, f.y);
    }
    if (!c) {
      c = this.carrying[slot] = { kind, m: this.make(kind) };
      this.scene.add(c.m!.group);
    }
    const m = c.m!,
      g = m.group;
    this.pose(b, m, s, f.y, dt, t, { x: 1e6, z: 1e6 }, calm, GIANTS[kind].size, f.fly);
    g.rotation.x += (-f.pitch * (f.fly ? 0.7 : 1) - g.rotation.x) * Math.min(1, dt * 8);
    g.rotation.z += (lean * 0.5 - g.rotation.z) * Math.min(1, dt * 8);
  }
  /** Those at somebody's side. */
  private beside(b: Batch, dt: number, t: number, me: { x: number; z: number }, calm: boolean, pals: readonly (readonly Companion[])[], eye: { x: number; y: number; z: number }): void {
    let room = 1;
    for (const [key, m] of this.called) if (!pals[Math.floor(key / 100)]?.some((p) => p.kind === key % 100)) {
      m.dispose();
      this.called.delete(key);
    }
    for (let i = 0; i < pals.length; i++) for (const p of pals[i]) {
      const key = i * 100 + p.kind;
      let m = this.called.get(key);
      // (one that has walked between you and your own eyes is not drawn: it would be all you saw)
      const shown = !p.waits && Math.hypot(p.x - me.x, p.z - me.z) < SEEN && Math.hypot(p.x - eye.x, p.z - eye.z) + Math.abs(p.y + p.up + 1 - eye.y) * 0.5 > p.wide * 0.8;
      if (m) m.group.visible = shown;
      if (!shown) continue;
      if (FABLED[p.kind].kind === 'boitata') {
        this.serpent(b, p, t, me, calm, p.size);
        continue;
      }
      if (!m) {
        if (!room--) return; // (one a frame, as at home: they come one after another)
        this.called.set(key, (m = this.make(p.kind)));
        this.scene.add(m.group);
      }
      this.pose(b, m, p, p.y, dt, t, me, calm, p.size);
    }
  }
  /** By who called it, times a hundred, plus which it is. */
  private called = new Map<number, FabledModel>();
  private pose(b: Batch, m: FabledModel, s: Stance, y: number, dt: number, t: number, me: { x: number; z: number }, calm: boolean, k = 1, fly = false): void {
      m.group.position.set(s.x, y + s.up, s.z);
      m.group.rotation.y = s.face;
      const near = Math.hypot(me.x - s.x, me.z - s.z) < 13 + k * 3;
      // (long legs take long steps)
      m.update(dt, t, s.speed / k, fly ? 1 : s.up, near ? Math.atan2(Math.sin(Math.atan2(me.x - s.x, me.z - s.z) - s.face), Math.cos(Math.atan2(me.x - s.x, me.z - s.z) - s.face)) : null, calm);
      if (m.kind === 'phoenix' || m.kind === 'firebird') for (let n = 0; n < (calm ? 3 : 10); n++) {
        const u = ((calm ? 0 : t * 0.5) + n * 0.37) % 1,
          a = n * 2.4 + t * 0.3,
          r = (0.35 + 0.5 * ((n * 0.618) % 1)) * k;
        b.add('ember', FLAMES[n % 3], s.x + Math.cos(a) * r - Math.sin(s.face) * 0.7 * k, y + s.up + (0.7 + u * 1.5) * k, s.z + Math.sin(a) * r - Math.cos(s.face) * 0.7 * k, 0.02 * k * (1 - u), 0.05 * k * (1 - u), 0.02 * k * (1 - u));
      }
  }
  /** The boitatá has no bones: a long low fire that goes where its head has been, with all the eyes it ever ate alight in it. */
  private serpent(b: Batch, s: Stance, t: number, me: { x: number; z: number }, calm: boolean, g: number, on?: number): void {
    const n = 52,
      slow = calm ? 0 : t;
    const { x, z, face, speed } = s,
      // (whoever carries somebody does not lie coiled)
      go = on === undefined ? Math.min(1, speed / 2) : 1,
      // (carried over a roof or up a rock, it lies along that)
      floor = (px: number, pz: number): number => {
        const y = Math.max(ground(px, pz), SEA - 0.25);
        return on !== undefined && on > y + 0.6 ? on : y;
      };
    for (let k = n; k >= 0; k--) {
      const u = k / n,
        // coiled when it rests, drawn out when it goes
        a = face + Math.PI + 0.7 + u * 7.2,
        r = (1.15 - u * 0.62) * g,
        side = 0.4 * Math.sin(u * 11 - slow * 3.4) * g * Math.min(1, u * 5),
        cx = x + Math.sin(a) * r * (1 - go) + go * (-Math.sin(face) * u * 5 * g + Math.cos(face) * side) + (1 - go) * Math.sin(face) * 0.3 * g,
        cz = z + Math.cos(a) * r * (1 - go) + go * (-Math.cos(face) * u * 5 * g - Math.sin(face) * side) + (1 - go) * Math.cos(face) * 0.3 * g,
        // (its neck runs level behind the head for as long as it carries somebody there)
        rise = Math.min(1, Math.max(0, 1 - (on === undefined ? u : u - 0.05) * 6)),
        w = 0.21 * g * (1 - 0.8 * u * u) * (1 + 0.04 * Math.sin(slow * 3 + k)),
        y = floor(cx, cz) + w + (rise * rise * 0.95 + (1 - go) * u * 0.34) * g;
      b.add('ball', k % 4 < 2 ? 0xe8480f : 0xff8a1a, cx, y, cz, w, w, w);
      if (on === undefined || k > 4) b.add('ember', FLAMES[k % 3], cx, y + w * 0.9 + 0.05 * g * Math.sin(slow * 8 + k * 1.7), cz, w * 0.42, w * (1 + 0.3 * Math.sin(slow * 9 + k * 2.3)), w * 0.42, k);
      if (k % 5 === 2) for (const e of [-1, 1]) b.add('ball', 0xfff6d0, cx + Math.sin(a + e * 0.02) * w * 0.86 * e, y + w * 0.35, cz + Math.cos(a + e * 0.02) * w * 0.86 * e, 0.05 * g);
      if (k) continue;
      // its head looks at whoever is close
      const look = Math.hypot(me.x - cx, me.z - cz) < 13 + g * 3 ? Math.atan2(me.x - cx, me.z - cz) : face,
        fx = Math.sin(look) * g,
        fz = Math.cos(look) * g;
      b.add('ball', 0xe8480f, cx + fx * 0.14, y + 0.06 * g, cz + fz * 0.14, 0.25 * g, 0.19 * g, 0.31 * g, look);
      b.add('ball', 0xff9a30, cx + fx * 0.36, y, cz + fz * 0.36, 0.17 * g, 0.11 * g, 0.17 * g, look);
      for (const e of [-1, 1]) {
        b.add('ball', 0xfff2b0, cx + fx * 0.26 + fz * e * 0.17, y + 0.14 * g, cz + fz * 0.26 - fx * e * 0.17, 0.085 * g);
        b.add('ball', 0x3a1206, cx + fx * 0.325 + fz * e * 0.195, y + 0.15 * g, cz + fz * 0.325 - fx * e * 0.195, 0.036 * g);
      }
    }
  }
  dispose(): void {
    this.made.forEach((m) => m?.dispose());
    this.called.forEach((m) => m.dispose());
    this.carrying.forEach((c) => c?.m?.dispose());
    this.skin.dispose();
    this.shine.dispose();
  }
}
