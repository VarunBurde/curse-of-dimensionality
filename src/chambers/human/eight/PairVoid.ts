import * as THREE from 'three';
import { COLS, OLD_ANTI, ROWS, colOf, cell, make, rowOf, twinOf, type Made, type Pairs, type Side } from '../../../core/EightDirections';
import { clamp01, glowMat, mat, smooth } from '../WorldKit';
import { Burst } from '../matter/MatterProps';

const SIZE = 2;
interface Block { g: THREE.Group; k: number }

/** 8D I · light becomes matter only in pairs: a stone where you face, its anti-stone two squares to the side. */
export class PairVoid {
  readonly group = new THREE.Group();
  readonly pairs: Pairs = new Map();
  /** The square faced, or −1. */
  aim = -1;
  private stones = new Map<number, Block>();
  private antis = new Map<number, Block>();
  private bursts: Burst[] = [];
  private antiMat = new THREE.MeshStandardMaterial({ roughness: 0.15, metalness: 0.4, transparent: true, opacity: 0.78 });
  private stoneMat = mat(0xb8a6d9, { emissive: 0x6d28d9, emissiveIntensity: 0.15 });
  private underMat = mat(0x6b5a86);
  private box = new THREE.BoxGeometry(1.96, 0.5, 1.96);
  private cone = new THREE.ConeGeometry(0.9, 1.4, 5);
  private edges = new THREE.EdgesGeometry(this.box);
  private ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private marks: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>[] = [];
  private flash = new THREE.PointLight(0xffffff, 0, 18, 1.5);
  private at = new THREE.Vector3();

  /** `near`: the z of the near shore; the void runs away from it. */
  constructor(private near: number) {
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.95, 4, 1), glowMat(0xfde047, 0.9));
    this.ring.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
    this.group.add(this.ring, this.flash);
    // Where each twin would land: west and east
    for (const colour of [0xf0abfc, 0x67e8f9]) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.72, 4, 1), glowMat(colour, 0.75));
      m.rotation.set(-Math.PI / 2, 0, Math.PI / 4);
      this.marks.push(m);
      this.group.add(m);
    }
  }

  centre(c: number, out: THREE.Vector3): THREE.Vector3 {
    return out.set((colOf(c) - (COLS - 1) / 2) * SIZE, 0, this.near - 1 - rowOf(c) * SIZE);
  }
  cellAt(x: number, z: number): number {
    const col = Math.round(x / SIZE + (COLS - 1) / 2), row = Math.round((this.near - 1 - z) / SIZE);
    return col < 0 || col >= COLS || row < 0 || row >= ROWS ? -1 : cell(col, row);
  }
  look(aim: THREE.Vector3): void {
    this.aim = this.cellAt(aim.x, aim.z);
  }
  /** Make a pair at the square faced. */
  make(side: Side): Made {
    if (this.aim < 0) return 'no room';
    const got = make(this.pairs, this.aim, side);
    if (got === 'ok') this.pairs.set(this.aim, side);
    else if (got === 'meets') this.spark(this.aim);
    return got;
  }
  /** Bring a stone and its twin back together: light again. */
  unmake(under: number): boolean {
    if (!this.pairs.has(this.aim) || this.aim === under) return false;
    this.pairs.delete(this.aim);
    return true;
  }
  private spark(c: number): void {
    this.centre(c, this.at).setY(0.4);
    this.bursts.push(new Burst(this.group, this.at.clone(), 0xffffff, 'out', 60));
    this.flash.position.copy(this.at).setY(1.6);
    this.flash.intensity = 60;
  }

  update(dt: number, t: number, active: boolean): void {
    this.ring.visible = active && this.aim >= 0;
    if (this.ring.visible) {
      const taken = this.pairs.has(this.aim);
      this.centre(this.aim, this.ring.position).setY(0.07 + Math.sin(t * 4) * 0.03);
      this.ring.material.color.setHex(taken ? 0xfb923c : 0xfde047);
      this.marks.forEach((m, i) => {
        const twin = taken ? -1 : twinOf(this.aim, (i + 1) as Side);
        m.visible = twin >= 0;
        if (twin >= 0) this.centre(twin, m.position).setY(0.06);
      });
    } else for (const m of this.marks) m.visible = false;
    const hue = (t * 0.12) % 1;
    this.antiMat.color.setHSL(hue, 0.95, 0.62);
    this.antiMat.emissive.setHSL((hue + 0.5) % 1, 1, 0.42);
    this.antiMat.emissiveIntensity = 1 + Math.sin(t * 2.2) * 0.25;
    for (const [c, side] of this.pairs) {
      this.need(this.stones, c, false);
      this.need(this.antis, twinOf(c, side), true);
    }
    for (const c of OLD_ANTI) this.need(this.antis, c, true);
    for (const [c, b] of this.stones) this.settle(b, this.pairs.has(c), dt, t, c, 0);
    for (const [c, b] of this.antis) this.settle(b, OLD_ANTI.includes(c) || this.twinHere(c), dt, t, c, 0.12);
    this.bursts = this.bursts.filter((b) => b.update(dt));
    this.flash.intensity = Math.max(0, this.flash.intensity - dt * 110);
  }
  private twinHere(c: number): boolean {
    for (const [s, side] of this.pairs) if (twinOf(s, side) === c) return true;
    return false;
  }
  private need(map: Map<number, Block>, c: number, anti: boolean): void {
    if (map.has(c)) return;
    const g = new THREE.Group(), top = new THREE.Mesh(this.box, anti ? this.antiMat : this.stoneMat), under = new THREE.Mesh(this.cone, anti ? this.antiMat : this.underMat);
    top.position.y = -0.25;
    top.receiveShadow = top.castShadow = !anti;
    // An anti-stone is a stone in a mirror: its point is up, and it carries a minus
    under.position.y = anti ? 0.7 : -1.2;
    under.rotation.x = anti ? 0 : Math.PI;
    if (anti) {
      under.scale.setScalar(0.75);
      const lines = new THREE.LineSegments(this.edges, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })), minus = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.13, 0.13), glowMat(0xffffff));
      lines.position.y = -0.25;
      minus.position.y = 1.7;
      g.add(lines, minus);
    }
    g.add(top, under);
    this.centre(c, g.position);
    this.group.add(g);
    this.bursts.push(new Burst(this.group, g.position.clone().setY(0.2), anti ? 0xf0abfc : 0xfde047, 'in'));
    map.set(c, { g, k: 0 });
  }
  private settle(b: Block, on: boolean, dt: number, t: number, c: number, bob: number): void {
    const was = b.k;
    b.k = clamp01(b.k + dt * (on ? 3.5 : -4));
    if (!on && was === 1) this.bursts.push(new Burst(this.group, b.g.position.clone().setY(0.2), 0xfb923c, 'out'));
    b.g.visible = b.k > 0;
    b.g.scale.setScalar(Math.max(0.01, smooth(b.k)));
    b.g.position.y = Math.sin(t * 1.4 + c) * bob;
  }

  /** The side panel: the void from above. */
  draw(c: CanvasRenderingContext2D, w: number, h: number, me: THREE.Vector3): void {
    const s = Math.min((w - 16) / COLS, (h - 34) / ROWS), x0 = (w - s * COLS) / 2, y0 = h - 20;
    for (let k = 0; k < COLS * ROWS; k++) {
      const x = x0 + colOf(k) * s, y = y0 - (rowOf(k) + 1) * s, side = this.pairs.get(k), anti = OLD_ANTI.includes(k) || this.twinHere(k);
      c.fillStyle = side ? '#a78bfa' : anti ? '#f0abfc' : 'rgba(255,255,255,0.05)';
      c.fillRect(x + 1.5, y + 1.5, s - 3, s - 3);
      if (anti) {
        c.fillStyle = '#0b0418';
        c.fillRect(x + s * 0.28, y + s / 2 - 1.5, s * 0.44, 3);
      }
      if (k === this.aim) {
        c.strokeStyle = '#fde047';
        c.strokeRect(x + 1.5, y + 1.5, s - 3, s - 3);
      }
    }
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(x0 + (me.x / SIZE + COLS / 2) * s, Math.min(y0 + 6, y0 - ((this.near - me.z) / SIZE) * s), 3.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#cbd5e1';
    c.fillText('FAR SHORE', w / 2 - 28, 11);
  }
}
