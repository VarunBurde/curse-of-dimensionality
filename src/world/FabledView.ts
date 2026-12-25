import * as THREE from 'three';
import type { Batch } from '../roads/Archipelago';
import { FABLED, stance, type Stance } from '../core/world/Fabled';
import type { Companion } from '../core/world/Companion';
import { SEA, ground } from '../core/world/Land';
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

  draw(b: Batch, dt: number, t: number, clock: number, me: { x: number; y: number; z: number }, calm: boolean, pals: readonly (readonly Companion[])[], eye: { x: number; y: number; z: number }): void {
    let room = 1;
    this.beside(b, dt, t, me, calm, pals, eye);
    for (let i = 0; i < FABLED.length; i++) {
      const f = FABLED[i],
        far = Math.hypot(f.x - me.x, f.z - me.z),
        shown = far < SEEN && !this.hidden(f.x, f.z) && !pals.some((all) => all.some((p) => p.kind === i));
      let m = this.made[i];
      if (m) m.group.visible = shown;
      if (!shown) continue;
      const s = stance(i, clock, this.at),
        y = ground(s.x, s.z);
      if (f.kind === 'boitata') {
        this.serpent(b, s, t, me, calm);
        continue;
      }
      if (!m) {
        if (!room--) continue;
        m = this.made[i] = new FabledModel(f.kind, this.skin, this.shine);
        this.scene.add(m.group);
      }
      this.pose(b, m, s, y, dt, t, me, calm);
    }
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
        this.serpent(b, p, t, me, calm);
        continue;
      }
      if (!m) {
        if (!room--) return; // (one a frame, as at home: they come one after another)
        this.called.set(key, (m = new FabledModel(FABLED[p.kind].kind, this.skin, this.shine)));
        this.scene.add(m.group);
      }
      this.pose(b, m, p, p.y, dt, t, me, calm);
    }
  }
  /** By who called it, times a hundred, plus which it is. */
  private called = new Map<number, FabledModel>();
  private pose(b: Batch, m: FabledModel, s: Stance, y: number, dt: number, t: number, me: { x: number; z: number }, calm: boolean): void {
      m.group.position.set(s.x, y + s.up, s.z);
      m.group.rotation.y = s.face;
      const near = Math.hypot(me.x - s.x, me.z - s.z) < 13;
      m.update(dt, t, s.speed, s.up, near ? Math.atan2(Math.sin(Math.atan2(me.x - s.x, me.z - s.z) - s.face), Math.cos(Math.atan2(me.x - s.x, me.z - s.z) - s.face)) : null, calm);
      if (m.kind === 'phoenix' || m.kind === 'firebird') for (let k = 0; k < (calm ? 3 : 10); k++) {
        const u = ((calm ? 0 : t * 0.5) + k * 0.37) % 1,
          a = k * 2.4 + t * 0.3,
          r = 0.35 + 0.5 * ((k * 0.618) % 1);
        b.add('ember', FLAMES[k % 3], s.x + Math.cos(a) * r - Math.sin(s.face) * 0.7, y + s.up + 0.7 + u * 1.5, s.z + Math.sin(a) * r - Math.cos(s.face) * 0.7, 0.028 * (1 - u), 0.07 * (1 - u), 0.028 * (1 - u));
      }
  }
  /** The boitatá has no bones: a long low fire that goes where its head has been, with all the eyes it ever ate alight in it. */
  private serpent(b: Batch, s: Stance, t: number, me: { x: number; z: number }, calm: boolean): void {
    const n = 40,
      slow = calm ? 0 : t;
    const { x, z, face, speed } = s,
      go = Math.min(1, speed);
    for (let k = n; k >= 0; k--) {
      const u = k / n,
        // coiled when it rests, drawn out when it goes
        a = face + Math.PI + 0.7 + u * 7.2,
        r = 1.15 - u * 0.62,
        cx = x + Math.sin(a) * r * (1 - go) + go * (-Math.sin(face) * u * 5 + Math.cos(face) * 0.4 * Math.sin(u * 11 - slow * 5)) + (1 - go) * Math.sin(face) * 0.3,
        cz = z + Math.cos(a) * r * (1 - go) + go * (-Math.cos(face) * u * 5 - Math.sin(face) * 0.4 * Math.sin(u * 11 - slow * 5)) + (1 - go) * Math.cos(face) * 0.3,
        rise = Math.max(0, 1 - u * 6),
        w = 0.21 * (1 - 0.8 * u * u) * (1 + 0.04 * Math.sin(slow * 3 + k)),
        y = Math.max(ground(cx, cz), SEA - 0.25) + w + rise * rise * 0.95 + (1 - go) * u * 0.34;
      b.add('ball', k % 4 < 2 ? 0xe8480f : 0xff8a1a, cx, y, cz, w, w, w);
      b.add('ember', FLAMES[k % 3], cx, y + w * 0.9 + 0.05 * Math.sin(slow * 8 + k * 1.7), cz, w * 0.42, w * (1 + 0.3 * Math.sin(slow * 9 + k * 2.3)), w * 0.42, k);
      if (k % 5 === 2) for (const e of [-1, 1]) {
        const q = a + e * 0.02;
        b.add('ball', 0xfff6d0, cx + Math.sin(q) * w * 0.86 * e, y + w * 0.35, cz + Math.cos(q) * w * 0.86 * e, 0.05);
      }
      if (k) continue;
      // its head looks at whoever is close
      const look = Math.hypot(me.x - cx, me.z - cz) < 13 ? Math.atan2(me.x - cx, me.z - cz) : face,
        fx = Math.sin(look),
        fz = Math.cos(look);
      b.add('ball', 0xe8480f, cx + fx * 0.14, y + 0.06, cz + fz * 0.14, 0.25, 0.19, 0.31, look);
      b.add('ball', 0xff9a30, cx + fx * 0.36, y, cz + fz * 0.36, 0.17, 0.11, 0.17, look);
      for (const e of [-1, 1]) {
        b.add('ball', 0xfff2b0, cx + fx * 0.26 + fz * e * 0.17, y + 0.14, cz + fz * 0.26 - fx * e * 0.17, 0.085);
        b.add('ball', 0x3a1206, cx + fx * 0.325 + fz * e * 0.195, y + 0.15, cz + fz * 0.325 - fx * e * 0.195, 0.036);
      }
    }
  }
  dispose(): void {
    this.made.forEach((m) => m?.dispose());
    this.called.forEach((m) => m.dispose());
    this.skin.dispose();
    this.shine.dispose();
  }
}
