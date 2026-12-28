import * as THREE from 'three';
import { ARMS, BOW, type Shot } from '../core/world/Arms';
import { forge, lightOf } from '../entities/Smithy';
import { BladeTrail, disposeMeshes } from '../entities/Swordplay';
import type { Batch } from '../roads/Archipelago';

/** Whoever loosed it: where they stand and face now, and where the hand it left is. */
export interface Thrower {
  x: number;
  y: number;
  z: number;
  face: number;
}
interface Piece {
  key: number;
  shot: Shot | null;
  seen: boolean;
  age: number;
  /** Which way it was thrown. */
  way: number;
  /** From the shot to the hand it left. */
  from: THREE.Vector3;
  g: THREE.Group;
  turns: THREE.Object3D;
  wake: THREE.Object3D;
  wakes: BladeTrail[];
}
/** How long it takes to come from the hand onto its own line. */
const JOIN = 0.16;
/** The hub of a wheel lies this far from the fist that holds it (see Smithy). */
const HUB = 0.21;

/** A ribbon keeps the last few places its blade was at: they go along when the numbers of the place jump (see Globe). */
export function carryTrail(trail: BladeTrail | undefined, dx: number, dz: number): void {
  if (!trail) return;
  const held = trail['held'],
    n = trail['count'] * 7;
  for (let i = 0; i < n; i += 7) (held[i] += dx), (held[i + 2] += dz), (held[i + 3] += dx), (held[i + 5] += dz);
}

/** Arrows and wheels in the air: the same ones that were in the hand, kept and used again. */
export class Missiles {
  private pieces: Piece[] = [];
  constructor(private scene: THREE.Scene) {}

  private make(key: number, family: number, dim: number): Piece {
    const arm = Math.max(ARMS.findIndex((a) => a.family === family && a.dim === dim), ARMS.findIndex((a) => a.family === family)),
      made = forge(arm),
      g = new THREE.Group(),
      turns = new THREE.Group(),
      wake = new THREE.Object3D(),
      wakes: BladeTrail[] = [];
    g.rotation.order = 'YXZ';
    if (family === BOW) {
      const arrow = made.getObjectByName('arrow')!;
      arrow.removeFromParent();
      disposeMeshes(made);
      arrow.visible = true;
      arrow.position.set(0, 0, 0);
      arrow.rotation.x = Math.PI / 2; // (built to fly toward +Y)
      turns.add(arrow);
      g.add(turns);
    } else {
      // lying flat, its face a little toward whoever threw it, and turning about its own hub
      const flat = new THREE.Group();
      flat.rotation.set(-0.38, 0, Math.PI / 2);
      made.position.z = -HUB;
      turns.add(made);
      flat.add(turns);
      g.add(flat);
      for (const s of [-1, 1]) wakes.push(new BladeTrail(g, wake, lightOf(dim), [0.1 * s, 0.25 * s], 0.15));
    }
    this.scene.add(g, wake);
    return { key, shot: null, seen: false, age: 0, way: 0, from: new THREE.Vector3(), g, turns, wake, wakes };
  }

  /** One of them, this frame. `hand`: where it was let go from, if that is known. */
  draw(b: Batch, s: Shot, who: Thrower, hand: THREE.Vector3 | null, dt: number, calm: boolean): void {
    const key = s.family * 100 + s.dim;
    let p: Piece | undefined;
    for (const q of this.pieces) if (q.shot === s) p = q;
    if (!p) {
      for (const q of this.pieces) if (!q.shot && q.key === key) p = q;
      if (!p) this.pieces.push((p = this.make(key, s.family, s.dim)));
      p.shot = s;
      p.age = 0;
      p.way = Math.atan2(s.vx, s.vz);
      p.from.set(0, 0, 0);
      if (hand && Math.hypot(hand.x - s.x, hand.y - s.y, hand.z - s.z) < 3) p.from.set(hand.x - s.x, hand.y - s.y, hand.z - s.z);
      p.wakes.forEach((w) => w.clear());
      p.turns.rotation.set(0, 0, 0);
    }
    p.seen = true;
    p.age += dt;
    const v = Math.hypot(s.vx, s.vy, s.vz) || 1,
      join = Math.max(0, 1 - p.age / JOIN) ** 2,
      g = p.g;
    g.visible = true;
    g.position.set(s.x, s.y, s.z).addScaledVector(p.from, join);
    if (s.family === BOW) {
      g.rotation.set(-Math.asin(s.vy / v), Math.atan2(s.vx, s.vz), 0);
      g.scale.setScalar(s.full ? 2 : 1.6);
      p.turns.rotation.z += dt * 9;
      // its light: never longer than the way it has come, and thinner the older it is
      const long = Math.min(p.age * v * 0.8, (s.full ? 5 : 2.6) * (calm ? 0.5 : 1)),
        c = lightOf(s.dim),
        // (from behind it is only a dot: it widens as it goes, to stay as plain as it was)
        w = (s.full ? 1.5 : 1) * (1 + (p.age * v) / 9);
      b.add('ember', 0xffffff, g.position.x, g.position.y, g.position.z, 0.036 * w, 0.036 * w, 0.3 * w, g.rotation.y, 0, g.rotation.x);
      let gone = 0;
      for (let i = 0; i < 3; i++) {
        const l = long * [0.2, 0.32, 0.48][i],
          k = (gone + l / 2) / v;
        gone += l;
        if (l > 0.02) b.add('dash', i ? c : 0xffffff, g.position.x - s.vx * k, g.position.y - s.vy * k, g.position.z - s.vz * k, [0.04, 0.034, 0.018][i] * w, [0.04, 0.034, 0.018][i] * w, l, g.rotation.y, 0, g.rotation.x);
      }
      return;
    }
    // coming home, it makes for the open hand and not for the heart
    const d = Math.hypot(who.x - s.x, who.z - s.z),
      home = s.back ? Math.max(0, 1 - d / 3.5) : 0;
    g.position.x += (-Math.cos(who.face) * 0.42 + Math.sin(who.face) * 0.4) * home;
    g.position.y += 0.25 * home;
    g.position.z += (Math.sin(who.face) * 0.42 + Math.cos(who.face) * 0.4) * home;
    g.rotation.y = p.way;
    const size = 1 + (s.full ? 1.6 : 0.9) * (1 - join) * (1 - home);
    g.scale.setScalar(size);
    p.turns.rotation.x -= dt * (calm ? 9 : 24);
    p.wake.position.copy(g.position);
    p.wake.rotation.y = Math.atan2(s.vx, s.vz) + Math.PI / 2;
    p.wake.scale.setScalar(size);
    for (const w of p.wakes) w.update(dt, !calm);
  }

  /** After all of them: what is no longer in the air is put by. `ended` hears where. */
  rest(dt: number, ended: (s: Shot) => void): void {
    for (const p of this.pieces) {
      if (p.shot && !p.seen) {
        ended(p.shot);
        p.shot = null;
        p.g.visible = false;
      }
      if (!p.shot) for (const w of p.wakes) w.update(dt, false);
      p.seen = false;
    }
  }
  /** (The shots themselves belong to whoever loosed them, and are moved there.) */
  shift(dx: number, dz: number): void {
    for (const p of this.pieces) {
      for (const o of [p.g, p.wake]) (o.position.x += dx), (o.position.z += dz);
      for (const w of p.wakes) carryTrail(w, dx, dz);
    }
  }
  dispose(): void {
    for (const p of this.pieces) {
      p.g.removeFromParent();
      p.wake.removeFromParent();
      disposeMeshes(p.g);
      p.wakes.forEach((w) => w.dispose());
    }
    this.pieces.length = 0;
  }
}
