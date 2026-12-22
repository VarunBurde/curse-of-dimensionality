import * as THREE from 'three';
import { PULL_ROUNDS, STONES, growth, pullHeight } from '../../../core/TenDirections';
import { disposeTree, glowMat, glyph, mat } from '../WorldKit';
import { softDot } from '../laws/softDot';

const GAP = 1.42, X0 = -7.1, UNIT = 0.11, GOLD = 0xffc65c, GREEN = 0x7cf5c8, PINK = 0xf9a8d4;

/** 10D II · carry a bead towards a weight, one halving a stone: where its pull grows faster, a hidden pair of directions has opened. */
export class PullStones {
  readonly group = new THREE.Group();
  round = 0;
  /** Stones stood on, and changes marked with a petal, as bits. */
  seen = 0;
  planted = 0;
  private bars: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>[] = [];
  private signs: THREE.Sprite[] = [];
  private maps = new Map<number, THREE.Texture>();
  private pads: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshStandardMaterial>[] = [];
  private petals: THREE.Group[] = [];
  private wilt = -1;
  private wiltAt = 0;
  private bead: THREE.Mesh;
  private cord: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  private halo: THREE.Sprite;
  readonly weight = new THREE.Vector3(X0 + STONES * GAP + 0.55, 1.5, 0);

  constructor(at: THREE.Vector3) {
    this.group.position.copy(at);
    for (let i = 0; i < STONES; i++) {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.66, 0.12, 24), mat(0x6d5aa8, { emissive: 0x000000 }));
      pad.position.set(X0 + i * GAP, 0.06, 0);
      pad.receiveShadow = true;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1, 0.3), glowMat(0x8b5cf6, 0.9));
      bar.visible = false;
      const sign = glyph('?', '#fde68a', 0.62);
      sign.visible = false;
      this.pads.push(pad);
      this.bars.push(bar);
      this.signs.push(sign);
      this.group.add(pad, bar, sign);
    }
    for (const g of [1, 4, 16, 64, 256]) this.maps.set(g, (glyph(g === 1 ? '·' : `×${g}`, '#fde68a').material as THREE.SpriteMaterial).map!);
    this.maps.set(0, (glyph('?', '#fde68a').material as THREE.SpriteMaterial).map!);
    for (let k = 0; k < 4; k++) {
      const g = new THREE.Group();
      for (const s of [-1, 1]) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), mat(PINK, { emissive: 0x9d174d, emissiveIntensity: 0.4 }));
        p.scale.set(0.45, 1.25, 0.2);
        p.position.set(s * 0.2, 0.42, 0);
        p.rotation.z = -s * 0.5;
        g.add(p);
      }
      g.visible = false;
      this.petals.push(g);
      this.group.add(g);
    }
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.62, 28, 20), mat(0xd9a441, { metalness: 0.7, roughness: 0.3 })), foot = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 0.9, 16), mat(0x4c3f7a));
    ball.position.copy(this.weight);
    foot.position.set(this.weight.x, 0.45, 0);
    ball.castShadow = true;
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: GOLD, transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.halo.position.copy(this.weight);
    this.bead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), glowMat(0xffffff));
    this.cord = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 6), glowMat(GOLD, 0.8));
    this.cord.rotation.z = Math.PI / 2;
    this.group.add(ball, foot, this.halo, this.bead, this.cord);
  }

  get done(): boolean {
    return this.round >= PULL_ROUNDS.length;
  }
  private get r(): number {
    return Math.min(this.round, PULL_ROUNDS.length - 1);
  }
  /** The stone under this point of the chamber, or −1. */
  stoneAt(p: THREE.Vector3): number {
    const i = Math.round((p.x - this.group.position.x - X0) / GAP);
    return i >= 0 && i < STONES && Math.abs(p.z - this.group.position.z) < 0.95 ? i : -1;
  }
  placeOf(i: number, out: THREE.Vector3): THREE.Vector3 {
    return out.set(this.group.position.x + X0 + i * GAP, this.group.position.y, this.group.position.z);
  }
  /** The next stone worth standing on: one not yet felt, else a change with no petal. */
  next(): number {
    for (let i = 0; i < STONES; i++) if (!((this.seen >> i) & 1)) return i;
    const k = [0, 1, 2].find((c) => !((this.planted >> c) & 1));
    return k === undefined ? -1 : PULL_ROUNDS[this.r][k];
  }
  growthAt(i: number): number {
    return growth(this.r, i);
  }
  /** Which change happens at this stone (0, 1, 2), or −1. */
  changeAt(i: number): number {
    return PULL_ROUNDS[this.r].indexOf(i);
  }
  goTo(round: number): void {
    this.round = round;
    this.seen = this.planted = 0;
  }
  wither(i: number): void {
    this.wilt = 0.9;
    this.wiltAt = i;
  }

  update(dt: number, t: number, who: THREE.Vector3 | null): void {
    const at = who ? this.stoneAt(who) : -1;
    for (let i = 0; i < STONES; i++) {
      const on = !!((this.seen >> i) & 1), bar = this.bars[i], h = Math.max(0.05, pullHeight(this.r, i) * UNIT), change = this.changeAt(i), marked = change >= 0 && !!((this.planted >> change) & 1);
      bar.visible = this.signs[i].visible = on;
      if (on) {
        const now = bar.scale.y + (h - bar.scale.y) * Math.min(1, dt * 7);
        bar.scale.y = now;
        bar.position.set(X0 + i * GAP, now / 2, -1.5);
        this.signs[i].position.set(X0 + i * GAP, now + 0.42, -1.5);
        // The first time the numbers are given; the second, you read them off the heights
        (this.signs[i].material as THREE.SpriteMaterial).map = this.maps.get(this.r === 0 || marked ? this.growthAt(i) : 0)!;
        bar.material.color.setHex(marked ? GREEN : i === at ? GOLD : 0x8b5cf6);
      } else bar.scale.y = 0.05;
      this.pads[i].material.emissive.setHex(i === at ? 0x7c5a18 : marked ? 0x14532d : 0x000000);
    }
    for (let k = 0; k < 3; k++) {
      const p = this.petals[k];
      p.visible = !!((this.planted >> k) & 1);
      p.position.set(X0 + PULL_ROUNDS[this.r][k] * GAP, 0.12, -0.72);
      p.scale.setScalar(1 + Math.sin(t * 2 + k) * 0.05);
    }
    this.wilt -= dt;
    const w = this.petals[3];
    w.visible = this.wilt > 0;
    if (w.visible) {
      w.position.set(X0 + this.wiltAt * GAP, 0.12, -0.72);
      w.scale.setScalar(Math.max(0.05, this.wilt));
      w.rotation.z = (0.9 - this.wilt) * 1.6;
    }
    // The bead in your hand leans towards the weight, and its cord thickens, as the pull grows
    this.bead.visible = this.cord.visible = at >= 0;
    if (at >= 0) {
      const k = pullHeight(this.r, at) / 44, x = X0 + at * GAP + 0.35 + k * 0.45, len = this.weight.x - 0.6 - x;
      this.bead.position.set(x + Math.sin(t * 30) * 0.03 * k, 1.35 + Math.cos(t * 27) * 0.03 * k, 0);
      this.cord.position.set(x + len / 2, 1.4, 0);
      this.cord.scale.set(0.008 + k * 0.05, len, 0.008 + k * 0.05);
      this.halo.scale.setScalar(2 + k * 3 + Math.sin(t * (3 + k * 10)) * 0.2);
    } else this.halo.scale.setScalar(2);
  }

  /** The side panel: the same bars as a curve that bends up at every hidden pair. */
  draw(c: CanvasRenderingContext2D, w: number, h: number, colour: (k: number) => string): void {
    c.strokeStyle = '#a78bfa';
    c.lineWidth = 2.5;
    c.beginPath();
    let first = true;
    for (let i = 0; i < STONES; i++) {
      if (!((this.seen >> i) & 1)) continue;
      const x = 18 + (i * (w - 36)) / (STONES - 1), y = h - 24 - (pullHeight(this.r, i) / 46) * (h - 56);
      if (first) c.moveTo(x, y);
      else c.lineTo(x, y);
      first = false;
      c.fillStyle = '#e9d5ff';
      c.fillRect(x - 2.5, y - 2.5, 5, 5);
    }
    c.stroke();
    PULL_ROUNDS[this.r].forEach((s, k) => {
      if (!((this.planted >> k) & 1)) return;
      const x = 18 + (s * (w - 36)) / (STONES - 1), y = h - 24 - (pullHeight(this.r, s) / 46) * (h - 56);
      c.fillStyle = colour(k);
      c.beginPath();
      c.arc(x, y, 7, 0, Math.PI * 2);
      c.fill();
      c.fillText('+2', x - 6, y - 12);
    });
    c.fillStyle = '#cbd5e1';
    c.fillText('PULL', 6, 14);
    c.fillText('HALF AS FAR, EACH STEP  →', 18, h - 6);
  }

  dispose(): void {
    for (const m of this.maps.values()) m.dispose();
    disposeTree(this.group);
  }
}
