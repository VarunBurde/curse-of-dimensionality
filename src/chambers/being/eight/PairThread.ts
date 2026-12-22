import * as THREE from 'three';
import { COLS, OLD_ANTI_BEING, ROWS, cell, colOf, make, rowOf, twinOf, type Made, type Pairs, type Side } from '../../../core/EightDirections';
import { clamp01, glowMat } from '../../human/WorldKit';

const SIZE = 0.8, ANTI = 0xf0abfc;

/** 8D being III · the same law seen flat: rows run along time, and each twin lands two lanes up or down. */
export class PairThread {
  readonly group = new THREE.Group();
  readonly pairs: Pairs = new Map();
  aim = -1;
  readonly x1: number;
  private tiles: { stone: THREE.Mesh; anti: THREE.Group; ghost: THREE.LineSegments; s: number; a: number }[] = [];
  private frame: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial>;
  private marks: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial>[];
  private burst: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private boom = 0;

  constructor(private x0: number) {
    this.x1 = x0 + ROWS * SIZE;
    const box = new THREE.BoxGeometry(SIZE * 0.92, SIZE * 0.92, 0.3), edge = new THREE.EdgesGeometry(box), stone = glowMat(0x0284c7), anti = glowMat(ANTI, 0.75), rim = new THREE.LineBasicMaterial({ color: 0xbae6fd }), ghost = new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.35 }), dark = glowMat(0x1a0526);
    for (let c = 0; c < COLS * ROWS; c++) {
      const s = new THREE.Mesh(box, stone), a = new THREE.Group(), g = new THREE.LineSegments(edge, ghost), minus = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.05), dark);
      s.add(new THREE.LineSegments(edge, rim));
      minus.position.z = 0.2;
      a.add(new THREE.Mesh(box, anti), minus);
      for (const o of [s, a, g]) {
        o.position.set(this.xOf(c), this.yOf(c), -0.2);
        this.group.add(o);
      }
      this.tiles.push({ stone: s, anti: a, ghost: g, s: 0, a: 0 });
    }
    for (const x of [x0 - 0.05, this.x1 + 0.05]) {
      const bank = new THREE.Mesh(new THREE.BoxGeometry(0.1, COLS * SIZE, 0.3), glowMat(0xf5c451));
      bank.position.set(x, 0, -0.2);
      this.group.add(bank);
    }
    const wire = (colour: number) => new THREE.LineSegments(edge, new THREE.LineBasicMaterial({ color: colour }));
    this.frame = wire(0xfde047);
    this.marks = [wire(ANTI), wire(0x67e8f9)];
    for (const m of [this.frame, ...this.marks]) this.group.add(m);
    this.burst = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 10), glowMat(0xffffff, 0.8));
    this.group.add(this.burst);
  }
  private xOf(c: number): number {
    return this.x0 + (rowOf(c) + 0.5) * SIZE;
  }
  private yOf(c: number): number {
    return ((COLS - 1) / 2 - colOf(c)) * SIZE;
  }
  cellAt(x: number, y: number): number {
    const row = Math.floor((x - this.x0) / SIZE), col = Math.round((COLS - 1) / 2 - y / SIZE);
    return row < 0 || row >= ROWS || col < 0 || col >= COLS ? -1 : cell(col, row);
  }
  /** May you float here? On either bank, or on a stone. */
  solid(x: number, y: number): boolean {
    if (Math.abs(y) > (COLS / 2) * SIZE) return false;
    const c = this.cellAt(x, y);
    return c < 0 || this.pairs.has(c);
  }
  look(x: number, y: number, dx: number, dy: number): void {
    this.aim = this.cellAt(x + dx * SIZE * 0.85, y + dy * SIZE * 0.85);
    if (this.aim >= 0 && this.aim === this.cellAt(x, y)) this.aim = -1;
  }
  make(side: Side): Made {
    if (this.aim < 0) return 'no room';
    const got = make(this.pairs, this.aim, side, OLD_ANTI_BEING);
    if (got === 'ok') this.pairs.set(this.aim, side);
    if (got === 'meets') this.flash();
    return got;
  }
  unmake(): boolean {
    return this.aim >= 0 && this.pairs.delete(this.aim);
  }
  private flash(): void {
    this.burst.position.set(this.xOf(this.aim), this.yOf(this.aim), 0.2);
    this.boom = 0.6;
  }
  update(dt: number, t: number, active: boolean): void {
    for (let c = 0; c < this.tiles.length; c++) {
      const q = this.tiles[c];
      let anti = OLD_ANTI_BEING.includes(c);
      if (!anti) for (const [s, side] of this.pairs) anti ||= twinOf(s, side) === c;
      q.s = clamp01(q.s + (this.pairs.has(c) ? dt : -dt) * 5);
      q.a = clamp01(q.a + (anti ? dt : -dt) * 5);
      q.stone.visible = q.s > 0;
      q.stone.scale.setScalar(q.s || 0.01);
      q.anti.visible = q.a > 0;
      q.anti.scale.setScalar(q.a ? q.a * (1 + Math.sin(t * 3 + c) * 0.04) : 0.01);
      q.ghost.visible = !q.stone.visible && !q.anti.visible;
    }
    const on = active && this.aim >= 0, taken = on && this.pairs.has(this.aim);
    this.frame.visible = on;
    if (on) this.frame.position.set(this.xOf(this.aim), this.yOf(this.aim), 0.05);
    this.frame.material.color.setHex(taken ? 0xfb923c : 0xfde047);
    this.marks.forEach((m, i) => {
      const twin = on && !taken ? twinOf(this.aim, (i + 1) as Side) : -1;
      m.visible = twin >= 0;
      if (twin >= 0) m.position.set(this.xOf(twin), this.yOf(twin), 0.05);
    });
    this.boom = Math.max(0, this.boom - dt);
    this.burst.visible = this.boom > 0;
    this.burst.scale.setScalar(0.3 + (0.6 - this.boom) * 3);
    this.burst.material.opacity = this.boom / 0.6;
  }
}
