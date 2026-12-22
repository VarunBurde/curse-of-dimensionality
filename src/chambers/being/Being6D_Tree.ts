import * as THREE from 'three';
import { ChamberUpdateResult, InputState, PowerId, SharedField } from '../../core/types';
import { cubeEdges } from '../../core/FiveDirections';
import { APART, BEATS, MAP_H, MAP_ROUNDS, MAP_W, SPACES, SPIN_MAX, SPIN_ROUNDS, facingBeat, mapFree, mapJoined, moveArrow } from '../../core/SixDirections';
import { isMyPart, partColourHex, type TeamInfo } from '../../core/TeamParts';
import { BeingStage } from './BeingStage';
import { keepsTime } from '../human/Pushes';
import { Polytope, cubeCorners } from '../human/five/Polytope';
import { glowMat, smooth, textSprite } from '../human/WorldKit';

/**
 * 6D as a BEING · THE PAIR OF PATHS. Two people are one point in six numbers, and you are that point.
 *
 *  I    One line, two lives: draw one path on the map of pairs, and both Ajitas walk their roads at once. A gate on
 *       one road is open only while the other Ajita stands in the right stretch of theirs.
 *  II   Three spins at once: six directions hold three planes that never disturb each other. Set three speeds so all
 *       three faces turn to you at one beat.
 *  III  Can they change places? On a line never, on a page yes (and which way round matters), in space yes (and it
 *       does not). Swap where it can be done, and light the lamp where it cannot.
 *  BREAKOUT  Hold SPACE: 64 corners part into 128.
 */

const CELL = 0.42;
const MAP_X = -((MAP_W - 1) / 2) * CELL, MAP_Y = -1.1;
const GOLD = 0xf5c451, CYAN = 0x22d3ee, GREEN = 0x7cf5c8, GREY = 0x475569;
const COLOURS = [GOLD, CYAN];
const at = new THREE.Matrix4(), tint = new THREE.Color(), v = new THREE.Vector3();
const paint = (m: THREE.Mesh, c: number, o = 1) => {
  const k = m.material as THREE.MeshBasicMaterial;
  k.color.setHex(c);
  k.opacity = o;
  k.transparent = o < 1;
};

export class Being6D_Tree extends BeingStage {
  // I
  private mapGroup = new THREE.Group();
  private round = 0;
  private cells!: THREE.InstancedMesh;
  private drawn: boolean[] = Array(MAP_W * MAP_H).fill(false);
  private a = 0;
  private b = 0;
  private stepT = 0;
  private walkers: THREE.Mesh[] = [];
  private roadDots!: THREE.InstancedMesh[];
  private bars: THREE.Mesh[] = [];
  private mapWon = 0;
  // II
  private spinGroup = new THREE.Group();
  private spinRound = 0;
  private speeds = [1, 1, 1];
  private pick = 0;
  private beat = 0;
  private hands: THREE.Group[] = [];
  private wheels: THREE.Mesh[] = [];
  private speedDots: THREE.Mesh[][] = [];
  private spinWon = 0;
  // III
  private swapGroup = new THREE.Group();
  private space = 0;
  private arrows = [[2, 0, 0], [2, 0, 0], [2, 0, 0]];
  private turned = [0, 0, 0];
  /** Shared, only forward: line's lamp, page one way, page the other way, space swapped. */
  private found = [false, false, false, false];
  private pairs: THREE.Mesh[] = [];
  private stages: THREE.Mesh[] = [];
  private lamps: THREE.Mesh[] = [];
  private trail!: THREE.Line;
  private trailN = 0;
  private bumpT = 0;
  // breakout
  private cube!: Polytope;
  private here = new THREE.Vector3();

  constructor() {
    super(6);
  }

  protected build(): void {
    this.camPos.set(-1.6, 1.2, 14);
    this.camLook.set(-1.6, 0.2, 0);
    this.buildMap();
    this.buildSpins();
    this.buildSwap();
    this.cube = new Polytope(cubeCorners(6), cubeEdges(6), 2.6, 0xfde68a, 0.05);
    this.root.add(this.mapGroup, this.spinGroup, this.swapGroup, this.cube.group);
  }

  private buildMap(): void {
    this.cells = new THREE.InstancedMesh(new THREE.PlaneGeometry(CELL * 0.88, CELL * 0.88), glowMat(0xffffff), MAP_W * MAP_H);
    for (let i = 0; i < MAP_W * MAP_H; i++) {
      this.cells.setMatrixAt(i, at.makeTranslation(MAP_X + (i % MAP_W) * CELL, MAP_Y + Math.floor(i / MAP_W) * CELL, 0));
      this.cells.setColorAt(i, tint.setHex(GREY));
    }
    this.cells.frustumCulled = false;
    this.mapGroup.add(this.cells);
    // Below, the two roads as people walk them
    this.roadDots = [MAP_W, MAP_H].map((n, i) => {
      const m = new THREE.InstancedMesh(new THREE.CircleGeometry(0.09, 14), glowMat(0xffffff), n);
      for (let k = 0; k < n; k++) {
        m.setMatrixAt(k, at.makeTranslation(MAP_X + k * CELL, this.roadY(i), 0));
        m.setColorAt(k, tint.setHex(GREY));
      }
      m.frustumCulled = false;
      this.mapGroup.add(m);
      const w = new THREE.Mesh(i ? new THREE.OctahedronGeometry(0.24) : new THREE.SphereGeometry(0.2, 16, 12), glowMat(COLOURS[i]));
      this.walkers.push(w);
      const name = textSprite(i ? 'WHO STAYED' : 'WHO LEFT', i ? '#a5f3fc' : '#fde68a', 1.7);
      name.position.set(MAP_X - 1.35, this.roadY(i), 0);
      this.mapGroup.add(w, name);
      return m;
    });
    for (let i = 0; i < 3; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 0.06), glowMat(0xf43f5e));
      this.bars.push(bar);
      this.mapGroup.add(bar);
    }
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.24), glowMat(GREEN));
    star.position.set(MAP_X + (MAP_W - 1) * CELL, MAP_Y + (MAP_H - 1) * CELL, 0.1);
    this.mapGroup.add(star);
  }
  private roadY(i: number): number {
    return MAP_Y - 1 - i * 0.85;
  }

  private buildSpins(): void {
    const names = ['X WITH Y', 'Z WITH W', 'V WITH U'];
    for (let i = 0; i < 3; i++) {
      const x = -5.2 + i * 3.9, ring = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.045, 8, 60), glowMat(0xffffff));
      ring.position.set(x, 0.8, 0);
      const hand = new THREE.Group(), face = new THREE.Mesh(new THREE.CircleGeometry(0.3, 24), glowMat(0xffffff)), stem = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.05, 0.02).translate(0, 0.55, 0), glowMat(0xffffff));
      face.position.y = 1.35;
      hand.add(face, stem);
      hand.position.set(x, 0.8, 0.05);
      const gate = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.46, 30), glowMat(GREEN));
      gate.position.set(x, 2.15, 0);
      const label = textSprite(names[i], '#e9d5ff', 1.9);
      label.position.set(x, -1.15, 0);
      this.wheels.push(ring);
      this.hands.push(hand);
      const dots: THREE.Mesh[] = [];
      for (let k = 0; k < SPIN_MAX; k++) {
        const d = new THREE.Mesh(new THREE.CircleGeometry(0.11, 16), glowMat(GREY));
        d.position.set(x + (k - 2) * 0.34, -1.75, 0);
        dots.push(d);
        this.spinGroup.add(d);
      }
      this.speedDots.push(dots);
      this.spinGroup.add(ring, hand, gate, label);
      for (let k = 0; k < BEATS; k++) {
        const tick = new THREE.Mesh(new THREE.CircleGeometry(k % 6 ? 0.025 : 0.05, 8), glowMat(0x94a3b8)), an = (k / BEATS) * Math.PI * 2;
        tick.position.set(x + Math.sin(an) * 1.35, 0.8 + Math.cos(an) * 1.35, 0.03);
        this.spinGroup.add(tick);
      }
    }
  }

  private buildSwap(): void {
    SPACES.forEach((name, i) => {
      const x = this.swapX(i), geo = i === 0 ? new THREE.BoxGeometry(3.4, 0.06, 0.06) : i === 1 ? new THREE.PlaneGeometry(3.4, 3) : new THREE.BoxGeometry(3.2, 2.8, 2.4);
      const st = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x94a3b8, wireframe: i === 2, transparent: true, opacity: i === 1 ? 0.14 : 0.5, side: THREE.DoubleSide, depthWrite: false }));
      st.position.set(x, 0.6, 0);
      const label = textSprite(name, '#e2e8f0', 1.8, ['one direction', 'two directions', 'three directions'][i]);
      label.position.set(x, -1.55, 0);
      const lamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.26), glowMat(GREY));
      lamp.position.set(x, 2.75, 0);
      this.stages.push(st);
      this.lamps.push(lamp);
      this.swapGroup.add(st, label, lamp);
      for (let k = 0; k < 2; k++) {
        const m = new THREE.Mesh(k ? new THREE.OctahedronGeometry(0.27) : new THREE.SphereGeometry(0.23, 16, 12), glowMat(COLOURS[k]));
        this.pairs.push(m);
        this.swapGroup.add(m);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(240 * 3), 3));
    this.trail = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.7 }));
    this.trail.frustumCulled = false;
    this.swapGroup.add(this.trail);
  }
  private swapX(i: number): number {
    return -5.4 + i * 4;
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    if (lock === 0) this.ctx.grantPower('branch');
    this.beat = 0;
    this.spinWon = this.mapWon = 0;
    if (lock === 0) this.startMap(0);
    if (lock === 2) this.trailN = 0;
  }
  protected resetLockState(): void {
    if (this.lockIndex === 0) this.startMap(this.round);
    if (this.lockIndex === 1) this.beat = 0;
    if (this.lockIndex === 2) this.resetArrow();
  }
  private startMap(round: number): void {
    this.round = round;
    this.drawn.fill(false);
    this.mapWon = 0;
    this.toOwnEnd();
  }
  /** Together, each starts from another end, and the lines must meet. */
  private toOwnEnd(): void {
    const r = this.team.size > 1 ? this.team.rank : 0;
    [this.a, this.b] = r === 0 ? [0, 0] : r === 1 ? [MAP_W - 1, MAP_H - 1] : [7, 7];
    this.mark();
  }
  setTeam(team: TeamInfo): void {
    // (the first map is laid out before the chapter hears who is playing)
    const moved = team.size > 1 && team.rank !== (this.team.size > 1 ? this.team.rank : 0);
    super.setTeam(team);
    if (moved && this.lockIndex === 0 && !this.mapWon) this.toOwnEnd();
  }
  private mark(): void {
    this.drawn[this.b * MAP_W + this.a] = true;
  }
  private resetArrow(): void {
    this.arrows[this.space] = [2, 0, 0];
    this.turned[this.space] = 0;
    this.trailN = 0;
  }

  usablePowers(): PowerId[] {
    return ['branch'];
  }
  protected focus(): THREE.Vector3 {
    if (this.lockIndex === 0) return this.here.set(MAP_X + this.a * CELL, MAP_Y + this.b * CELL, 0.35);
    if (this.lockIndex === 1) return this.here.set(-5.2 + this.pick * 3.9, -2.6, 0.3);
    if (this.lockIndex === 2) return this.here.set(this.swapX(this.space), -2.5, 0.3);
    return this.here.set(-1.6, -2.4, 1);
  }

  protected hints(): string[] {
    return [
      'Each step right on the map moves the one who left. Each step up moves the one who stayed. A red wall across the map has one gap: line the other walker up with the gap first, then go through.',
      'Count how many ticks each face still has to go, clockwise, to reach the top. They must all arrive at the same beat, so a face twice as far away needs twice the speed. A face may also need one full turn more.',
      'On the PAGE, walk one of them right round the other, first one way, then the other way. In SPACE any way round will do. On the LINE they only ever bump: press SPACE there to light its lamp.',
      'Hold SPACE.',
    ];
  }
  teamPart(): string | null {
    const me = this.team.rank;
    if (this.lockIndex === 0) return ['You draw from the beginning.', 'You draw from the green star, back toward your friend.', 'You draw from the middle, both ways.'][me] + ' The lines must join.';
    if (this.lockIndex === 1) return 'The wheel in your colour is yours. Agree on one beat for all three.';
    if (this.lockIndex === 2) return ['You move the gold one.', 'You move the cyan one.', 'You choose the space (Q / E) and light the lamp (SPACE).'][me];
    return super.teamPart();
  }

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const out = [() => this.tickMap(dt, input), () => this.tickSpins(dt, t, input), () => this.tickSwap(dt, input), () => this.tickEnd(dt, input)][this.lockIndex]();
    this.mapGroup.visible = this.lockIndex === 0;
    this.spinGroup.visible = this.lockIndex === 1;
    this.swapGroup.visible = this.lockIndex === 2;
    this.cube.group.visible = this.lockIndex === 3;
    if (this.cube.group.visible) this.cube.update(t * 0.5);
    this.cube.group.position.set(-1.6, 0.6, 0);
    return out;
  }

  private tickMap(dt: number, input: InputState): Partial<ChamberUpdateResult> {
    const R = MAP_ROUNDS[this.round], dx = this.axis(input, ['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']), dy = this.axis(input, ['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']);
    this.stepT -= dt;
    if ((dx || dy) && this.stepT <= 0 && !this.mapWon) {
      this.stepT = 0.11;
      let moved = false;
      for (const [x, y] of [[dx, 0], [0, dy]])
        if ((x || y) && mapFree(R, this.a + x, this.b + y)) {
          this.a += x;
          this.b += y;
          this.mark();
          moved = true;
        }
      if (moved) this.ctx.audio.playPulse(260 + this.a * 14 + this.b * 9, 0.04, 'sine');
      else this.ctx.audio.playImpact(0.12);
    }
    if (!this.mapWon && mapJoined(R, (a, b) => this.drawn[b * MAP_W + a])) {
      this.mapWon = 0.001;
      this.ctx.audio.playLockChime(1);
    }
    if (this.mapWon) {
      this.mapWon += dt;
      if (this.mapWon > 1.4 && keepsTime(this.team)) {
        if (this.round + 1 >= MAP_ROUNDS.length) this.solve(0);
        else this.startMap(this.round + 1);
      }
    }
    // The map shows a wall as soon as one of the two walkers has stood in front of it: in the second round you find them
    for (let i = 0; i < MAP_W * MAP_H; i++) {
      const a = i % MAP_W, b = (i / MAP_W) | 0, free = mapFree(R, a, b);
      const seen = this.round === 0 || (Math.abs(a - this.a) < 3 && Math.abs(b - this.b) < 3);
      this.cells.setColorAt(i, tint.setHex(this.drawn[i] ? 0xfde68a : free ? 0x243047 : seen ? 0xf43f5e : 0x3b2440));
    }
    this.cells.instanceColor!.needsUpdate = true;
    const p = [this.a, this.b];
    this.walkers.forEach((w, i) => w.position.lerp(v.set(MAP_X + p[i] * CELL, this.roadY(i), 0.1), Math.min(1, dt * 14)));
    this.bars.forEach((bar, i) => {
      const g = R.gates[i];
      bar.visible = !!g;
      if (!g) return;
      const open = p[1 - g.road] >= g.from && p[1 - g.road] <= g.to;
      bar.position.set(MAP_X + g.at * CELL, this.roadY(g.road) + (open ? 0.42 : 0), 0.05);
      paint(bar, open ? GREEN : 0xf43f5e);
    });
    this.roadDots.forEach((m, road) => {
      for (let k = 0; k < (road ? MAP_H : MAP_W); k++) {
        // The stretch that holds the other road's gate open glows
        const holds = R.gates.some((g) => g.road !== road && k >= g.from && k <= g.to);
        m.setColorAt(k, tint.setHex(holds ? GREEN : GREY));
      }
      m.instanceColor!.needsUpdate = true;
    });
    return { metricText: `ONE POINT · (${this.a}, ${this.b})\nMAP ${this.round + 1} / ${MAP_ROUNDS.length}`, centerPrompt: this.mapWon ? 'ONE LINE · TWO WHOLE WALKS' : undefined };
  }

  private tickSpins(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const phases = SPIN_ROUNDS[this.spinRound], solo = this.team.size <= 1;
    if (this.spinWon) {
      this.spinWon += dt;
      if (this.spinWon > 1.4 && keepsTime(this.team)) {
        this.spinWon = 0;
        if (this.spinRound + 1 >= SPIN_ROUNDS.length) this.solve(1);
        else this.startSpins(this.spinRound + 1);
      }
    } else {
      const side = (this.pressed(input, 'KeyD') || this.pressed(input, 'ArrowRight') ? 1 : 0) - (this.pressed(input, 'KeyA') || this.pressed(input, 'ArrowLeft') ? 1 : 0);
      if (solo || !isMyPart(this.pick, this.team)) this.pick = solo ? (this.pick + side + 3) % 3 : this.team.rank;
      else if (side) do this.pick = (this.pick + side + 3) % 3; while (!isMyPart(this.pick, this.team));
      const up = (['KeyW', 'KeyE', 'ArrowUp'].some((k) => this.pressed(input, k)) ? 1 : 0) - (['KeyS', 'KeyQ', 'ArrowDown'].some((k) => this.pressed(input, k)) ? 1 : 0);
      if (up) {
        const s = Math.max(1, Math.min(SPIN_MAX, this.speeds[this.pick] + up));
        if (s !== this.speeds[this.pick]) {
          this.speeds[this.pick] = s;
          this.beat = 0; // from the start again, so you can watch them race
          this.ctx.audio.playPulse(220 * s, 0.08, 'triangle');
        }
      }
      const was = Math.floor(this.beat), goal = facingBeat(phases, this.speeds);
      this.beat += dt * 3.2;
      if (Math.floor(this.beat) !== was) {
        const facing = phases.filter((p, i) => (p + this.speeds[i] * Math.floor(this.beat)) % BEATS === 0).length;
        if (facing) this.ctx.audio.playPulse([0, 392, 494, 784][facing], 0.05 * facing, 'triangle');
      }
      if (goal > 0 && this.beat >= goal) {
        this.beat = goal;
        this.spinWon = 0.001;
        this.ctx.audio.playLockChime(1);
      } else if (this.beat >= BEATS) this.beat = 0;
    }
    phases.forEach((p, i) => {
      const angle = ((p + this.speeds[i] * this.beat) / BEATS) * Math.PI * 2, up = Math.cos(angle) > 0.995;
      this.hands[i].rotation.z = -angle;
      const c = up ? GREEN : partColourHex(i, this.team);
      this.hands[i].children.forEach((m) => paint(m as THREE.Mesh, c));
      this.hands[i].scale.setScalar(up ? 1.08 : 1);
      paint(this.wheels[i], c, i === this.pick ? 1 : 0.4);
      this.speedDots[i].forEach((d, k) => paint(d, k < this.speeds[i] ? c : GREY));
    });
    const left = phases.map((p) => (BEATS - p) % BEATS);
    return {
      metricText: `TICKS TO THE TOP · ${left.join(' · ')}\nSPEEDS · ${this.speeds.join(' · ')}   (SET ${this.spinRound + 1} / ${SPIN_ROUNDS.length})`,
      centerPrompt: this.spinWon ? 'THREE TURNS, AND NONE DISTURBED ANOTHER' : `A / D · WHICH WHEEL   ·   W / S · ITS SPEED`,
      strainLevel: 0.12 + 0.05 * Math.sin(t),
    };
  }
  private startSpins(round: number): void {
    this.spinRound = round;
    this.spinWon = this.beat = 0;
    this.speeds = [1, 1, 1];
  }

  private tickSwap(dt: number, input: InputState): Partial<ChamberUpdateResult> {
    const n = this.team.size, r = this.team.rank, chooser = n <= 2 || r === 2;
    if (chooser) {
      const d = (this.pressed(input, 'KeyE') ? 1 : 0) - (this.pressed(input, 'KeyQ') ? 1 : 0);
      if (d) {
        this.space = (this.space + d + 3) % 3;
        this.resetArrow();
        this.ctx.audio.playPulse(330 + this.space * 110, 0.1, 'triangle');
      }
      if (this.pressed(input, 'Space')) {
        if (this.space === 0) {
          if (!this.found[0]) this.ctx.audio.playLockChime(1);
          this.found[0] = true;
        } else {
          this.ctx.audio.playErrorThud();
          this.ctx.notifyCenterToast('HERE THEY CAN · GO ROUND', 1.4);
        }
      }
    }
    // The arrow runs from gold to cyan: moving gold is the arrow moving the other way
    const s = n <= 1 || r === 0 ? -1 : r === 1 ? 1 : 0, i = this.space, w = this.arrows[i], before = Math.atan2(w[1], w[0]), wasX = w[0];
    const push = [this.axis(input, ['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']), this.axis(input, ['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']), this.axis(input, ['KeyZ'], ['KeyC'])].map((k) => k * s * 3 * Math.min(dt, 0.1));
    const pushing = push.some(Boolean);
    if (pushing) moveArrow(w, push, i + 1);
    this.bumpT = Math.max(0, this.bumpT - dt);
    if (pushing && i === 0 && w[0] <= APART + 1e-6 && push[0] < 0 && !this.bumpT) {
      this.bumpT = 0.5;
      this.ctx.audio.playImpact(0.25);
    }
    if (i === 1) {
      const d = Math.atan2(w[1], w[0]) - before;
      this.turned[1] += Math.atan2(Math.sin(d), Math.cos(d));
      const way = this.turned[1] > 2.9 ? 1 : this.turned[1] < -2.9 ? 2 : 0;
      if (way && !this.found[way]) {
        this.found[way] = true;
        this.ctx.audio.playLockChime(0);
        this.ctx.notifyCenterToast(this.found[1] && this.found[2] ? 'TWO DIFFERENT SWAPS · THE PATHS CROSS THE OTHER WAY' : 'SWAPPED · NOW ROUND THE OTHER WAY', 2);
      }
    }
    if (i === 2 && !this.found[3] && wasX > -0.95 && w[0] <= -0.95) {
      this.found[3] = true;
      this.ctx.audio.playLockChime(0);
      this.ctx.notifyCenterToast('SWAPPED · HERE EVERY WAY ROUND IS THE SAME WAY', 2.2);
    }
    if (this.found.every(Boolean)) this.solve(2);
    this.drawSwap(pushing);
    const lit = [this.found[0], this.found[1] && this.found[2], this.found[3]];
    this.lamps.forEach((l, k) => paint(l, lit[k] ? GREEN : k === i ? 0xfde68a : GREY));
    return {
      metricText: `LINE ${lit[0] ? '✓ NEVER' : '?'} · PAGE ${[this.found[1], this.found[2]].filter(Boolean).length} / 2 WAYS · SPACE ${lit[2] ? '✓' : '?'}`,
      centerPrompt: i === 0 ? (this.bumpT || lit[0] ? 'CAN THEY EVER PASS?   SPACE · “NEVER”' : 'A / D · TRY TO PASS   ·   Q / E · ANOTHER SPACE') : i === 1 ? 'WASD · GO ROUND THE OTHER ONE' : 'WASD, Z / C · GO ROUND ANY WAY YOU LIKE',
    };
  }
  private drawSwap(moving: boolean): void {
    for (let k = 0; k < 3; k++) {
      const w = this.arrows[k], x = this.swapX(k);
      for (const j of [0, 1]) {
        const e = (j ? 1 : -1) * 0.33;
        // (depth in the third space is drawn a little up and across, so it can be seen)
        this.pairs[k * 2 + j].position.set(x + w[0] * e + w[2] * e * 0.4, 0.6 + w[1] * e + w[2] * e * 0.35, w[2] * e * 0.6);
      }
      this.stages[k].visible = true;
      paint(this.stages[k], k === this.space ? 0xfde68a : 0x94a3b8, k === 1 ? 0.16 : k === this.space ? 0.8 : 0.35);
    }
    const g = this.trail.geometry, pos = g.getAttribute('position') as THREE.BufferAttribute, p = this.pairs[this.space * 2].position;
    if (moving && this.trailN < 240) {
      pos.setXYZ(this.trailN++, p.x, p.y, p.z);
      pos.needsUpdate = true;
    }
    g.setDrawRange(0, this.trailN);
  }

  private tickEnd(dt: number, input: InputState): Partial<ChamberUpdateResult> {
    const k = this.holdToSolve(dt, input, true, 2.6, 3);
    this.cube.split = smooth(this.completed ? 1 : k);
    return { metricText: `CORNERS ${k > 0.5 ? 128 : 64}`, centerPrompt: k > 0 ? undefined : 'HOLD SPACE', warpPulse: k * 0.7 };
  }

  protected stageShared(): SharedField[] {
    return [
      {
        key: 'map',
        kind: 'any',
        get: () => this.round,
        set: (x) => {
          if (Number(x) > this.round) this.startMap(Number(x));
        },
      },
      // Everyone draws at once, so the marks add up ('max'); each carries its round, so an old line never lands on a new map
      {
        key: 'drawn',
        kind: 'max',
        get: () => this.drawn.map((d) => (d ? this.round + 1 : 0)),
        set: (x) => (x as number[]).forEach((r, i) => r === this.round + 1 && i < this.drawn.length && (this.drawn[i] = true)),
      },
      {
        key: 'spins',
        kind: 'any',
        get: () => [this.spinRound, ...this.speeds],
        set: (x) => {
          const [r, ...s] = x as number[];
          if (r > this.spinRound) this.startSpins(r);
          if (r === this.spinRound && !this.spinWon) {
            this.speeds = s;
            this.beat = 0;
          }
        },
      },
      {
        key: 'space',
        kind: 'any',
        get: () => this.space,
        set: (x) => {
          this.space = Number(x);
          this.resetArrow();
        },
      },
      { key: 'arrow', kind: 'any', get: () => this.arrows[this.space].map((n) => Math.round(n * 100) / 100), set: (x) => (this.arrows[this.space] = (x as number[]).slice()) },
      { key: 'found', kind: 'max', get: () => this.found.slice(), set: (x) => (x as boolean[]).forEach((b, i) => b && (this.found[i] = true)) },
    ];
  }
}
