import * as THREE from 'three';
import { FALL_ROUNDS, PEG, drops, landing, tooFast } from '../../../core/NineDirections';
import { isMyPart, partColourHex, type TeamInfo } from '../../../core/TeamParts';
import { glowMat, glyph, mat } from '../WorldKit';
import { softDot } from '../laws/softDot';

const MAX_LOCKS = 2, DROPS = 260, REACH = 1.5;
/** The water runs this many times faster than the numbers on the signs, or a pour would drag. */
const HASTE = 1.35;

/** 9D III · Śiva's locks as ledges: no drop may be too high. */
export class Falls {
  readonly group = new THREE.Group();
  round = 0;
  locks: number[] = [];
  /** Which lock Q / E moves. */
  pick = 0;
  /** Seconds into a pour (−1: the river waits). */
  pourT = -1;
  private ledges: { g: THREE.Group; paint: THREE.MeshBasicMaterial }[] = [];
  private top = new THREE.Group();
  private signs: { good: THREE.Sprite; bad: THREE.Sprite }[] = [];
  private water: THREE.Points;
  private seeds = new Float32Array(DROPS * 3);
  private sprouts: THREE.Mesh[] = [];
  private rungs: THREE.Mesh[] = [];

  constructor() {
    const hair = mat(0x334155), rock = mat(0x9aa3b2);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(8.5, 13.2, 1.4), rock);
    wall.position.set(0, 6.1, -2.4);
    wall.castShadow = wall.receiveShadow = true;
    this.group.add(wall);
    // A mark for every metre
    for (let m = 1; m <= 12; m++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(m % 4 ? 0.5 : 1, 0.05, 0.05), glowMat(m % 4 ? 0x94a3b8 : 0xe2e8f0));
      bar.position.set(-3.8, m, -1.66);
      this.rungs.push(bar);
      this.group.add(bar);
      if (m % 4 === 0) {
        const n = glyph(String(m), '#e2e8f0', 0.8);
        n.position.set(-4.8, m, -1.6);
        this.group.add(n);
      }
    }
    for (let i = 0; i < MAX_LOCKS; i++) {
      // A coil of matted hair, lying out from the rock like a ledge
      const g = new THREE.Group(), paint = glowMat(0xffffff);
      for (let r = 0; r < 3; r++) {
        const coil = new THREE.Mesh(new THREE.TorusGeometry(0.55 + r * 0.42, 0.24, 8, 28), hair);
        coil.rotation.x = Math.PI / 2;
        coil.position.y = -0.24 - r * 0.05;
        coil.castShadow = true;
        g.add(coil);
      }
      const edge = new THREE.Mesh(new THREE.TorusGeometry(1.68, 0.05, 6, 40), paint);
      edge.rotation.x = Math.PI / 2;
      g.add(edge);
      this.ledges.push({ g, paint });
      this.group.add(g);
    }
    const lip = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 2.2), rock);
    lip.position.set(0, -0.25, -0.9);
    lip.castShadow = true;
    this.top.add(lip);
    this.group.add(this.top);
    for (let i = 0; i <= MAX_LOCKS; i++) {
      const good = glyph('✓', '#7cf5c8', 1), bad = glyph('✗', '#fb7185', 1);
      this.signs.push({ good, bad });
      this.group.add(good, bad);
    }
    for (let i = 0; i < DROPS; i++) this.seeds.set([Math.random(), Math.random() - 0.5, Math.random() - 0.5], i * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(DROPS * 3), 3));
    this.water = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xc8eeff, size: 0.62, map: softDot(), transparent: true, opacity: 0.95, depthWrite: false }));
    this.water.frustumCulled = false;
    this.group.add(this.water);
    // Seedlings on the ground, for the round that must land softly
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.5, 5), mat(0x4ade80));
      s.position.set(Math.cos(i * 0.7) * 1.9, 0.25, 0.4 + Math.sin(i * 0.7) * 1.3);
      this.sprouts.push(s);
      this.group.add(s);
    }
    this.goTo(0);
  }

  get done(): boolean {
    return this.round >= FALL_ROUNDS.length;
  }
  get spec() {
    return FALL_ROUNDS[Math.min(this.round, FALL_ROUNDS.length - 1)];
  }
  get bad(): number {
    return tooFast(Math.min(this.round, FALL_ROUNDS.length - 1), this.locks);
  }
  get heights(): number[] {
    return drops(this.spec.height, this.locks);
  }
  goTo(round: number): void {
    this.round = round;
    const n = this.spec.limits.length - 1;
    // (they start bunched near the ground, where they help least)
    this.locks = Array.from({ length: n }, (_, i) => 1 + (n - 1 - i));
    this.pick = 0;
    this.pourT = -1;
  }
  /** One peg up or down; a lock can not pass its neighbours. */
  move(i: number, by: 1 | -1): boolean {
    const to = this.locks[i] + by * PEG, above = i ? this.locks[i - 1] : this.spec.height, below = this.locks[i + 1] ?? 0;
    if (to >= above - 0.01 || to <= below + 0.01) return false;
    this.locks[i] = to;
    return true;
  }
  pour(): void {
    if (this.pourT < 0) this.pourT = 0;
  }
  /** When the front of the water lands from drop `i`. */
  private landsAt(i: number): number {
    return this.heights.slice(0, i + 1).reduce((s, h) => s + (2 * h) / landing(h), 0) / HASTE;
  }
  /** Where she is `u` seconds after leaving the top: height and which drop. */
  private fall(u: number): [number, number] {
    let y = this.spec.height;
    for (let i = 0; i < this.heights.length; i++) {
      const h = this.heights[i], T = (2 * h) / landing(h) / HASTE;
      if (u < T) return [y - h * (u / T) ** 2, i];
      u -= T;
      y -= h;
    }
    return [0, this.heights.length];
  }

  /** Returns the drop that has just been landed (and how), then 'next' or 'again' once it is over. */
  update(dt: number, t: number, team: TeamInfo): { land?: number; bad?: boolean; over?: 'next' | 'again' } | null {
    const h = this.heights, was = this.pourT, bad = this.bad, pouring = this.pourT >= 0;
    this.top.position.y = this.spec.height;
    this.ledges.forEach(({ g, paint }, i) => {
      g.visible = i < this.locks.length;
      if (!g.visible) return;
      g.position.y = THREE.MathUtils.damp(g.position.y, this.locks[i], 14, dt);
      const mine = isMyPart(i, team) && (team.size > 1 || i === this.pick);
      paint.color.setHex(mine ? (team.size > 1 ? partColourHex(i, team) : 0xfde68a) : 0x64748b);
      g.scale.setScalar(mine && !pouring ? 1 + Math.sin(t * 4) * 0.02 : 1);
    });
    this.sprouts.forEach((s, i) => {
      s.visible = this.round === 2;
      s.rotation.z = Math.sin(t * 2 + i) * 0.12;
      s.scale.y = this.round === 2 && pouring && bad < 0 && this.pourT > this.landsAt(2) ? 2.4 : 1;
    });
    let news: { land?: number; bad?: boolean; over?: 'next' | 'again' } | null = null;
    const stop = bad < 0 ? h.length - 1 : bad;
    if (pouring && !this.done) {
      this.pourT += dt;
      for (let i = 0; i <= stop; i++) if (was < this.landsAt(i) && this.pourT >= this.landsAt(i)) news = { land: i, bad: i === bad };
      if (this.pourT > this.landsAt(stop) + (bad < 0 ? 1.5 : 1)) news = { over: bad < 0 ? 'next' : 'again' };
    }
    this.signs.forEach(({ good, bad: no }, i) => {
      const known = pouring && i <= stop && this.pourT >= this.landsAt(i), y = (this.locks[i] ?? 0) + 0.8;
      good.visible = known && i !== bad;
      no.visible = known && i === bad;
      good.position.set(2.7, y, 0.4);
      no.position.set(2.7, y, 0.4);
    });
    // The water: a stream down to its front, thrown wide where it lands too hard
    const pos = this.water.geometry.attributes.position.array as Float32Array, front = Math.max(0, this.pourT), end = this.landsAt(stop);
    this.water.visible = pouring && !this.done;
    if (this.water.visible) {
      for (let i = 0; i < DROPS; i++) {
        const u = (this.seeds[i * 3] * end + t * 1) % end, a = this.seeds[i * 3 + 1], b = this.seeds[i * 3 + 2];
        const [y, at] = this.fall(Math.min(u, front)), splash = bad >= 0 && front >= end && i % 2 === 0;
        if (splash) {
          const s = ((t * 1.6 + this.seeds[i * 3]) % 1) * REACH * 2.4;
          pos.set([a * 2 * s, (this.locks[bad] ?? 0) + Math.sin((s / 3.6) * Math.PI) * 2.2, 0.5 + b * 2 * s], i * 3);
        } else pos.set([a * 0.9, y + 0.1, 0.35 + b * 0.8 + at * 0.02], i * 3);
      }
      this.water.geometry.attributes.position.needsUpdate = true;
      (this.water.material as THREE.PointsMaterial).color.setHex(bad >= 0 && front >= end ? 0xffd0d6 : 0xc8eeff);
    }
    return news;
  }

  /** The side panel: every drop's height and speed against what it may be. */
  draw(c: CanvasRenderingContext2D, w: number, hgt: number): void {
    const { height, limits } = this.spec, y = (m: number) => hgt - 16 - (m / 12.5) * (hgt - 30);
    const hs = this.heights;
    let from = height;
    c.lineWidth = 3;
    hs.forEach((d, i) => {
      const to = from - d, v = landing(d), ok = v <= limits[i], known = this.pourT >= 0 && this.pourT >= this.landsAt(i) && (this.bad < 0 || i <= this.bad);
      c.strokeStyle = known ? (ok ? '#7cf5c8' : '#fb7185') : '#7dd3fc';
      c.beginPath();
      c.moveTo(w * 0.24, y(from));
      c.lineTo(w * 0.24, y(to));
      c.stroke();
      c.fillStyle = '#94a3b8';
      c.fillRect(w * 0.1, y(to), w * 0.24, 3);
      c.fillStyle = '#e2e8f0';
      c.fillText(`${d.toFixed(1)} m`, w * 0.38, (y(from) + y(to)) / 2 + 3);
      c.fillStyle = known ? (ok ? '#7cf5c8' : '#fb7185') : '#94a3b8';
      c.fillText(known ? `${v.toFixed(1)} ${ok ? '✓' : '✗'} ${limits[i]}` : `max ${limits[i]}`, w * 0.62, (y(from) + y(to)) / 2 + 3);
      from = to;
    });
  }
}
