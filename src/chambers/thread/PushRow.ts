import * as THREE from 'three';
import type { AudioHooks, InputState, SharedField } from '../../core/types';
import { advance, BEAD, Bead, leaves, lineUp, PUSHES, strike } from '../../core/OneDirections';

const SPEED = 11, CUP = 8.2, JUDGE = 2.3;
const LIGHT = 0x7dd3fc, HEAVY = 0xf5c451;

/** 1D III · a row of beads you cannot pass. Your push can: so many in, so many off the far end. */
export class PushRow {
  readonly group = new THREE.Group();
  round = 0;
  near = 1;
  far = 0;
  /** What came off each end last time, for the read-out. */
  last: { left: number; right: number } | null = null;
  private code = 0;
  private age = -1;
  private beads: Bead[] = [];
  private balls: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>[] = [];
  private glow: number[] = [];
  private cups: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[][] = [[], []];

  constructor() {
    const ball = new THREE.SphereGeometry(BEAD, 24, 16), ring = new THREE.TorusGeometry(0.24, 0.035, 8, 28), dot = new THREE.CircleGeometry(0.17, 24);
    for (let i = 0; i < 21; i++) {
      const m = new THREE.Mesh(ball, new THREE.MeshStandardMaterial({ roughness: 0.25, metalness: 0.3 }));
      this.balls.push(m);
      this.glow.push(0);
      this.group.add(m);
    }
    // Over each end, one ring for every bead that must arrive there; a dot fills it when one does
    for (const side of [0, 1]) for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(i % 2 ? dot : ring, new THREE.MeshBasicMaterial({ color: i % 2 ? 0xfff3c4 : 0x6ee7b7, transparent: true }));
      m.position.set((side ? 1 : -1) * CUP, 0.85 + Math.floor(i / 2) * 0.58, 0);
      this.cups[side].push(m);
      this.group.add(m);
    }
    this.goTo(0);
  }
  get moving(): boolean {
    return this.age >= 0;
  }
  get want(): { left: number; right: number } {
    return PUSHES[Math.min(this.round, PUSHES.length - 1)];
  }
  goTo(round: number): void {
    this.round = round;
    this.near = 1;
    this.far = 0;
    this.last = null;
    this.rest();
  }
  private rest(): void {
    this.age = -1;
    if (this.round < PUSHES.length) this.beads = lineUp(PUSHES[this.round].row, this.near, this.far);
  }
  private fire(): void {
    this.rest();
    this.last = null;
    strike(this.beads, this.near, this.far, SPEED);
    this.age = 0;
  }
  /** Returns true when the last round is done. */
  update(dt: number, input: InputState, audio: AudioHooks, say: (text: string) => void): boolean {
    if (this.round >= PUSHES.length) return true;
    const hit = (...c: string[]) => c.some((k) => input.justPressed.has(k));
    if (this.moving) {
      const struck = advance(this.beads, dt);
      if (struck >= 0) {
        this.glow[struck] = this.glow[struck - 1] = 1;
        audio.playPulse(520 + struck * 38, 0.14, 'triangle');
      }
      this.age += dt;
      if (this.age > JUDGE) {
        const o = (this.last = leaves(PUSHES[this.round].row, this.near, this.far)), w = this.want;
        if (o.left === w.left && o.right === w.right) {
          audio.playTwoTones(523, 784, 0.7, 0.2);
          say(`${o.left} AND ${o.right}. JUST RIGHT!`);
          this.goTo(this.round + 1);
          return this.round >= PUSHES.length;
        }
        const close = Math.abs(o.left - w.left) + Math.abs(o.right - w.right) === 1;
        if (close) audio.playTwoTones(523, 698, 0.4, 0.14);
        else audio.playErrorThud();
        say(`${o.left} CAME OFF THE LEFT, ${o.right} OFF THE RIGHT${close ? ' · SO CLOSE' : ''}`);
        this.rest();
      }
    } else {
      const near = THREE.MathUtils.clamp(this.near + Number(hit('KeyD', 'ArrowRight')) - Number(hit('KeyA', 'ArrowLeft')), 0, 3);
      const far = THREE.MathUtils.clamp(this.far + Number(hit('KeyE')) - Number(hit('KeyQ')), 0, 3);
      if (near !== this.near || far !== this.far) {
        this.near = near;
        this.far = far;
        audio.playPulse(330 + 60 * (near + far), 0.12, 'sine');
      }
      if (this.beads.length !== PUSHES[this.round].row.length + this.near + this.far) this.rest();
      if (hit('Space')) {
        if (this.near + this.far === 0) audio.playErrorThud();
        else {
          this.code = (Math.floor(this.code / 100) + 1) * 100 + this.near * 10 + this.far;
          audio.playImpact(0.5);
          this.fire();
        }
      }
    }
    return false;
  }
  draw(dt: number, t: number): void {
    const row = PUSHES[Math.min(this.round, PUSHES.length - 1)].row.length;
    this.balls.forEach((m, i) => {
      const b = this.beads[i];
      m.visible = !!b && Math.abs(b.x) < CUP;
      if (!m.visible) return;
      const waiting = !this.moving && (i < this.near || i >= this.near + row);
      this.glow[i] = Math.max(0, this.glow[i] - dt * 2.5);
      m.position.set(b.x, waiting ? Math.sin(t * 4 + i) * 0.04 : 0, 0.05);
      m.scale.setScalar(b.m > 1 ? 1.45 : 1);
      m.material.color.setHex(b.m > 1 ? HEAVY : LIGHT);
      m.material.emissive.setHex(b.m > 1 ? HEAVY : LIGHT);
      m.material.emissiveIntensity = 0.18 + (waiting ? 0.35 : 0) + this.glow[i] * 1.4;
    });
    const w = this.want;
    this.cups.forEach((cup, side) => {
      let got = this.last ? (side ? this.last.right : this.last.left) : 0;
      if (this.moving) got = this.beads.reduce((n, b) => n + Number(side ? b.x >= CUP : b.x <= -CUP), 0);
      const wanted = side ? w.right : w.left;
      cup.forEach((m, i) => (m.visible = Math.floor(i / 2) < (i % 2 ? got : wanted)));
    });
  }
  fields(): SharedField[] {
    return [
      { key: 'pushNear', kind: 'any', get: () => this.near, set: (v) => (this.near = Number(v)) },
      { key: 'pushFar', kind: 'any', get: () => this.far, set: (v) => (this.far = Number(v)) },
      { key: 'pushRound', kind: 'max', get: () => this.round, set: (v) => { if (Number(v) > this.round) this.goTo(Number(v)); } },
      // One number: which strike this is, and how many beads went in at each end
      { key: 'pushStrike', kind: 'max', get: () => this.code, set: (v) => {
        const n = Number(v);
        if (n <= this.code) return;
        this.code = n;
        this.near = Math.floor(n / 10) % 10;
        this.far = n % 10;
        this.fire();
      } },
    ];
  }
}
