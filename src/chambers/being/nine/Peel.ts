import * as THREE from 'three';
import { NET, PEEL_ROUNDS, SEEDS, seedDepth } from '../../../core/NineDirections';
import { partColourHex, type TeamInfo } from '../../../core/TeamParts';
import { glowMat, glyph } from '../../human/WorldKit';

export const BALL_R = 3.7;
const EVERY = 0.34, RIPE = 0.62, SEG = 72, GOLD = 0xffc65c, GREEN = 0x7cf5c8;

/** 9D being I · seeds fall evenly through a ball; the more directions it has, the more of them are in its skin. */
export class Peel {
  readonly group = new THREE.Group();
  round = 0;
  /** Seconds into this burst (below 0: a breath before it starts), and which seeds were caught, as bits. */
  clock = -1.2;
  caught = 0;
  private seeds: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>[] = [];
  private pips: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>[] = [];
  private nets: { band: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; depth: number }[] = [];
  private names: THREE.Sprite[] = [];
  private judged = 0;

  constructor() {
    for (const k of [0.25, 0.5, 0.75, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(BALL_R * k, k === 1 ? 0.06 : 0.018, 8, 96), glowMat(k === 1 ? 0xbae6fd : 0x64748b, k === 1 ? 1 : 0.7));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.06;
      this.group.add(ring);
    }
    for (let i = 0; i < SEEDS; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), glowMat(0xffffff)), p = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), glowMat(0x334155)), a = Math.PI * (1.12 + (i / (SEEDS - 1)) * 0.76);
      p.position.set(Math.cos(a) * (BALL_R + 0.55), 0.15, Math.sin(a) * (BALL_R + 0.55));
      this.seeds.push(s);
      this.pips.push(p);
      this.group.add(s, p);
    }
    for (let k = 0; k < 4; k++) {
      const geo = new THREE.BufferGeometry(), idx: number[] = [];
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((SEG + 1) * 6), 3));
      for (let i = 0; i < SEG; i++) idx.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
      geo.setIndex(idx);
      const mat = glowMat(0xffffff, 0.34);
      mat.side = THREE.DoubleSide;
      const band = new THREE.Mesh(geo, mat);
      band.frustumCulled = false;
      band.visible = false;
      this.nets.push({ band, depth: 0 });
      this.group.add(band);
    }
    for (const { n } of PEEL_ROUNDS) {
      const s = glyph(`${n}D`, '#bae6fd', 1.5);
      s.position.set(0, 1.2, 0);
      this.names.push(s);
      this.group.add(s);
    }
  }

  get done(): boolean {
    return this.round >= PEEL_ROUNDS.length;
  }
  get spec() {
    return PEEL_ROUNDS[Math.min(this.round, PEEL_ROUNDS.length - 1)];
  }
  get count(): number {
    let n = 0;
    for (let i = 0; i < SEEDS; i++) n += (this.caught >> i) & 1;
    return n;
  }
  goTo(round: number): void {
    this.round = round;
    this.clock = -1.2;
    this.caught = this.judged = 0;
  }
  /** A net of this width covers these depths; near the rim it lies flat against the skin. */
  static covers(depth: number, seed: number, team: number): boolean {
    const half = NET / team / 2;
    return Math.abs(seed - Math.min(1 - half, depth)) <= half + 1e-9;
  }

  /** `depths`: how far out each player's net is (0..1), mine first. Says what the newest seed did, or how the burst ended. */
  update(dt: number, t: number, depths: readonly number[], team: TeamInfo, host: boolean): { seed?: boolean; over?: 'next' | 'again' } | null {
    this.clock += dt;
    let news: { seed?: boolean; over?: 'next' | 'again' } | null = null;
    const n = this.spec.n;
    for (let i = 0; i < SEEDS; i++) {
      const age = this.clock - i * EVERY, s = this.seeds[i], d = seedDepth(n, i), a = i * 2.39996 + this.round;
      s.visible = age > 0 && age < RIPE + 0.5 && !this.done;
      if (age >= RIPE && this.judged === i) {
        this.judged++;
        if (host && depths.some((x) => Peel.covers(x, d, team.size))) this.caught |= 1 << i;
        news = { seed: !!(this.caught & (1 << i)) };
      }
      if (!s.visible) continue;
      const got = !!(this.caught & (1 << i)), after = Math.max(0, age - RIPE) / 0.5;
      s.position.set(Math.cos(a) * d * BALL_R, 0.25 + (got ? after * 1.4 : 0), Math.sin(a) * d * BALL_R);
      s.scale.setScalar(age < RIPE ? Math.min(1, age / 0.25) * 1.1 : got ? 1.6 * (1 - after) + 0.01 : 1 - after * 0.7);
      s.material.color.setHex(age < RIPE ? 0xffffff : got ? GOLD : 0x475569);
    }
    const have = this.count;
    this.pips.forEach((p, i) => {
      p.material.color.setHex(i < have ? (have >= this.spec.need ? GREEN : GOLD) : i < this.spec.need ? 0x94a3b8 : 0x2b3444);
      p.scale.setScalar(i === this.spec.need - 1 ? 1.7 : 1);
    });
    this.names.forEach((s, i) => (s.visible = i === this.round));
    const half = NET / team.size / 2;
    this.nets.forEach((net, k) => {
      net.band.visible = k < depths.length && !this.done;
      if (!net.band.visible) return;
      net.depth = Math.min(1 - half, depths[k]);
      const pos = net.band.geometry.attributes.position as THREE.BufferAttribute, r0 = Math.max(0, net.depth - half) * BALL_R, r1 = (net.depth + half) * BALL_R;
      for (let i = 0; i <= SEG; i++) {
        const c = Math.cos((i / SEG) * Math.PI * 2), s = Math.sin((i / SEG) * Math.PI * 2);
        pos.setXYZ(i * 2, c * r0, 0.09, s * r0);
        pos.setXYZ(i * 2 + 1, c * r1, 0.09, s * r1);
      }
      pos.needsUpdate = true;
      net.band.material.color.setHex(team.size > 1 ? (k ? 0x94a3b8 : partColourHex(team.rank, team)) : 0x67e8f9);
      net.band.material.opacity = 0.3 + Math.sin(t * 4) * 0.05;
    });
    if (this.clock > SEEDS * EVERY + RIPE + 0.9 && host && !this.done) news = { over: have >= this.spec.need ? 'next' : 'again' };
    return news;
  }
  /** (After news from the host.) */
  catchUp(): void {
    this.judged = Math.max(0, Math.min(SEEDS, Math.floor((this.clock - RIPE) / EVERY) + 1));
  }
}
