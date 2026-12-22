import * as THREE from 'three';
import type { AudioHooks, InputState, SharedField } from '../../core/types';
import { answers, HIGH, hum, HUMS, LOW, noteAt } from '../../core/ZeroDirections';

const N = 220, WIDE = 6.4, ROOT = 176;

/** 0D II · one hum, several pure notes. Find a note with your own, take it out, until nothing is left. */
export class ThreeNotes {
  readonly group = new THREE.Group();
  round = 0;
  mine = LOW;
  caught: boolean[] = [];
  flash = 0;
  private clock = 0;
  private step = 0;
  private lines: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>[] = [];
  private mark: THREE.Mesh<THREE.OctahedronGeometry, THREE.MeshBasicMaterial>;
  private found: THREE.Mesh<THREE.OctahedronGeometry, THREE.MeshBasicMaterial>[] = [];

  constructor() {
    for (const [colour, y] of [[0xffd27a, 2.5], [0x67e8f9, 1.85]]) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: colour, transparent: true }));
      line.position.y = y;
      line.frustumCulled = false;
      this.lines.push(line);
      this.group.add(line);
    }
    // Low to high: your note slides along this, and the notes you find stay on it
    const rail = new THREE.Mesh(new THREE.BoxGeometry(WIDE * 0.7, 0.012, 0.01), new THREE.MeshBasicMaterial({ color: 0x64748b }));
    rail.position.y = 1.42;
    this.mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.12), new THREE.MeshBasicMaterial({ color: 0x67e8f9 }));
    this.group.add(rail, this.mark);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), new THREE.MeshBasicMaterial({ color: 0xffd27a }));
      this.found.push(m);
      this.group.add(m);
    }
    this.goTo(0);
  }
  private railX(f: number): number {
    return ((f - LOW) / (HIGH - LOW) - 0.5) * WIDE * 0.7;
  }
  goTo(round: number): void {
    this.round = round;
    if (round < HUMS.length) this.caught = HUMS[round].notes.map(() => false);
  }
  /** Your note against the ones still hidden, 0..1. */
  get answer(): number {
    return Math.max(0, ...HUMS[this.round].notes.map((n, i) => (this.caught[i] ? 0 : answers(this.mine, n))));
  }
  update(dt: number, t: number, input: InputState, audio: AudioHooks): boolean {
    const key = (...c: string[]) => c.some((k) => input.keys.has(k)), h = HUMS[this.round];
    const by = Number(key('KeyD', 'ArrowRight')) - Number(key('KeyA', 'ArrowLeft'));
    // It drags a little on a hidden note, so you can feel it there
    this.mine = Math.max(LOW, Math.min(HIGH, this.mine + by * 0.3 * (1 - 0.65 * this.answer) * dt));
    this.flash = Math.max(0, this.flash - dt * 1.6);
    if (input.justPressed.has('Space')) {
      const i = noteAt(this.round, this.caught, this.mine);
      if (i >= 0) {
        this.caught[i] = true;
        this.flash = 1;
        audio.playTwoTones(ROOT * h.notes[i], ROOT * 2 * h.notes[i], 0.9, 0.18);
      } else audio.playErrorThud();
    }
    // The hum, note over note, then yours alone: hear them side by side
    this.clock -= dt;
    if (this.clock <= 0) {
      this.clock = 0.55;
      if (++this.step % 2) h.notes.forEach((n, i) => !this.caught[i] && audio.playPulse(ROOT * n, 0.09 * h.loud[i], 'sine'));
      else audio.playPulse(ROOT * this.mine, 0.05 + 0.13 * this.answer, 'sine');
    }
    const [left, own] = this.lines.map((l) => l.geometry.attributes.position as THREE.BufferAttribute), a = this.answer;
    for (let i = 0; i < N; i++) {
      const x = i / (N - 1), s = x * 5 + t * 0.35, soft = Math.sin(Math.PI * x);
      left.setXYZ(i, (x - 0.5) * WIDE, hum(this.round, this.caught, s) * 0.27 * soft, 0);
      own.setXYZ(i, (x - 0.5) * WIDE, Math.sin(2 * Math.PI * this.mine * s) * (0.09 + 0.3 * a) * soft, 0);
    }
    left.needsUpdate = own.needsUpdate = true;
    this.mark.position.set(this.railX(this.mine), 1.42, 0.05);
    this.mark.scale.setScalar(0.8 + a * 1.1);
    this.mark.material.color.setHex(a > 0.5 ? 0x9dffe6 : 0x67e8f9);
    this.found.forEach((m, i) => {
      m.visible = !!this.caught[i];
      if (m.visible) m.position.set(this.railX(h.notes[i]), 1.42, 0);
    });
    return this.caught.every(Boolean);
  }
  fields(next: (round: number) => void): SharedField[] {
    return [
      { key: 'humRound', kind: 'max', get: () => this.round, set: (v) => next(Number(v)) },
      { key: 'humNote', kind: 'any', get: () => Math.round(this.mine * 500) / 500, set: (v) => (this.mine = Math.max(LOW, Math.min(HIGH, Number(v) || LOW))) },
      { key: 'humFound', kind: 'any', get: () => [this.round, ...this.caught.map(Number)], set: (v) => {
        const [round, ...got] = (v as number[]).map(Number);
        if (round === this.round) this.caught = this.caught.map((c, i) => c || !!got[i]);
      } },
    ];
  }
}
