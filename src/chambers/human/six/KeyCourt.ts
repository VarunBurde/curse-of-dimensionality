import * as THREE from 'three';
import { AXES, KEY_FITS, KEY_PARTS, KEY_ROUNDS, PLANES, keyFits, turnKey, type Key6 } from '../../../core/SixDirections';
import { partColourHex, type TeamInfo } from '../../../core/TeamParts';
import { glowMat, glyph, mat, smooth } from '../WorldKit';

const RING = 4.2, HEIGHT = 2.4, PART_COLOURS = [0xf5c451, 0x22d3ee, 0xf472b6], LONG = [2.3, 1.4, 1.6];
export const PILLARS = AXES.map((_, i) => {
  const a = Math.PI / 2 + ((i + 0.5) / 6) * Math.PI * 2;
  return [Math.cos(a) * RING, Math.sin(a) * RING] as [number, number];
});
const dir = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

/** 6D III · a key with parts along six directions, six pillars, and the fifteen lines between them. */
export class KeyCourt {
  readonly group = new THREE.Group();
  round = 0;
  key: Key6 = [...KEY_ROUNDS[0]];
  turns = 0;
  /** The pillar already touched, or −1. */
  lit = -1;
  private was: Key6 = [...KEY_ROUNDS[0]];
  private turning: { a: number; b: number; k: number } | null = null;
  private parts: THREE.Group[] = [];
  private icons: THREE.Group[] = [];
  private caps: THREE.MeshBasicMaterial[] = [];
  private lines: THREE.MeshBasicMaterial[] = [];

  constructor() {
    const stone = mat(0x9b8a74);
    PILLARS.forEach(([x, z], i) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.46, 1, 6), stone), paint = glowMat(0xf5c451);
      post.position.set(x, 0.5, z);
      post.castShadow = true;
      const cap = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.06, 8, 30), paint);
      cap.rotation.x = Math.PI / 2;
      cap.position.set(x, 1.02, z);
      const name = glyph(AXES[i], i < 3 ? '#fde68a' : '#d8b4fe', 0.85);
      name.position.set(x * 1.24, 0.6, z * 1.24);
      this.caps.push(paint);
      this.group.add(post, cap, name);
    });
    for (const [a, b] of PLANES) {
      const [x0, z0] = PILLARS[a], [x1, z1] = PILLARS[b], m = glowMat(0xf5e6c4, 0.2);
      const l = new THREE.Mesh(new THREE.PlaneGeometry(0.07, Math.hypot(x1 - x0, z1 - z0)).rotateX(-Math.PI / 2), m);
      l.position.set((x0 + x1) / 2, 0.04, (z0 + z1) / 2);
      l.rotation.y = Math.atan2(x1 - x0, z1 - z0);
      this.lines.push(m);
      this.group.add(l);
    }
    // The key's three parts, and beneath each the hollow place it must fill
    KEY_PARTS.forEach((_, i) => {
      const make = (m: THREE.Material) => {
        const g = new THREE.Group(), bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1, 10).translate(0, 0.5, 0), m);
        g.add(bar);
        const end = i === 0 ? new THREE.TorusGeometry(0.17, 0.05, 8, 20) : i === 1 ? new THREE.BoxGeometry(0.34, 0.14, 0.14) : new THREE.ConeGeometry(0.2, 0.34, 3);
        const e = new THREE.Mesh(end, m);
        e.position.y = 1;
        g.add(e);
        return g;
      };
      const part = make(mat(PART_COLOURS[i], { metalness: 0.5, roughness: 0.3, emissive: PART_COLOURS[i], emissiveIntensity: 0.35 })), hollow = make(glowMat(0xffffff, 0.16));
      part.traverse((o) => (o.castShadow = true));
      this.place(hollow, dir.set(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0), i);
      const icon = make(glowMat(PART_COLOURS[i]));
      icon.scale.setScalar(0.75);
      this.parts.push(part);
      this.icons.push(icon);
      this.group.add(part, hollow, icon);
    });
  }

  private place(g: THREE.Object3D, d: THREE.Vector3, i: number): void {
    const len = d.length();
    g.visible = len > 0.04;
    g.position.set(0, HEIGHT, 0);
    if (!g.visible) return;
    g.scale.set(1.5, len * LONG[i], 1.5);
    g.quaternion.setFromUnitVectors(up, d.divideScalar(len));
  }

  get done(): boolean {
    return this.round >= KEY_ROUNDS.length;
  }
  get moving(): boolean {
    return !!this.turning;
  }
  get fits(): boolean {
    return !this.moving && keyFits(this.key);
  }
  goTo(round: number): void {
    this.round = round;
    this.restart();
  }
  restart(): void {
    if (!this.done) this.key = [...KEY_ROUNDS[this.round]];
    this.was = [...this.key];
    this.turning = null;
    this.lit = -1;
    this.turns = 0;
  }
  /** A new state from a friend: show the turn that led there, if it was one. */
  take(key: Key6, turns: number): void {
    if (key.join() === this.key.join()) return void (this.turns = turns);
    const hit = PLANES.flatMap(([a, b]) => [[a, b], [b, a]]).find(([a, b]) => turnKey(this.key, a, b).join() === key.join());
    this.was = [...this.key];
    this.key = key;
    this.turns = turns;
    this.turning = hit ? { a: hit[0], b: hit[1], k: 0 } : null;
  }
  turn(a: number, b: number): void {
    this.take(turnKey(this.key, a, b), this.turns + 1);
  }
  /** Would a turn between these two directions move any part of the key? */
  matters(a: number, b: number): boolean {
    return this.key.some((v) => Math.abs(v) - 1 === a || Math.abs(v) - 1 === b);
  }

  update(dt: number, t: number, team: TeamInfo): void {
    if (this.turning) {
      this.turning.k += dt / 0.7;
      if (this.turning.k >= 1) {
        this.turning = null;
        this.was = [...this.key];
      }
    }
    const T = this.turning, ang = T ? (smooth(T.k) * Math.PI) / 2 : 0;
    for (let i = 0; i < 3; i++) {
      const from = Math.abs(this.was[i]) - 1, s = Math.sign(this.was[i]), to = Math.abs(this.key[i]) - 1, s2 = Math.sign(this.key[i]);
      dir.set(0, 0, 0);
      // (a direction beyond Z has no length here: that part of the key is out of sight)
      if (from < 3) dir.setComponent(from, s * Math.cos(ang));
      if (T && to !== from && to < 3) dir.setComponent(to, s2 * Math.sin(ang));
      this.place(this.parts[i], dir, i);
      const [x, z] = PILLARS[to], icon = this.icons[i], stack = [0, 1, 2].filter((k) => k < i && Math.abs(this.key[k]) === to + 1).length;
      icon.position.set(x + stack * 0.3, s2 > 0 ? 1.2 : 2.2, z);
      icon.rotation.x = s2 > 0 ? 0 : Math.PI;
      icon.visible = !this.done;
    }
    PILLARS.forEach((_, i) => {
      this.caps[i].color.setHex(i === this.lit ? 0xffffff : partColourHex(i, team));
      this.caps[i].opacity = i === this.lit ? 1 : 0.7;
      this.caps[i].transparent = true;
    });
    PLANES.forEach(([a, b], i) => {
      const near = this.lit < 0 || this.lit === a || this.lit === b, on = !!T && ((T.a === a && T.b === b) || (T.a === b && T.b === a));
      const useful = this.matters(a, b);
      this.lines[i].opacity = on ? 1 : near && useful ? (this.lit < 0 ? 0.32 : 0.65 + 0.2 * Math.sin(t * 5)) : 0.07;
    });
  }
}
export const KEY_WANTS = KEY_FITS.map((v, i) => `${KEY_PARTS[i]} along ${AXES[v - 1]}`).join(', ');
