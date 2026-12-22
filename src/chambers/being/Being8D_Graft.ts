import * as THREE from 'three';
import { ChamberUpdateResult, InputState, PowerId, SharedField } from '../../core/types';
import { BeingStage } from './BeingStage';
import { glowMat, textSprite } from '../human/WorldKit';
import { MirrorFlower } from './eight/MirrorFlower';
import { PairThread } from './eight/PairThread';
import { COLS, JOURNEYS, ROWS, type Side } from '../../core/EightDirections';
import { isMyPart, partColourHex, partName, partOwner } from '../../core/TeamParts';
import { keepsTime } from '../human/Pushes';

/**
 * 8D as a BEING · THE GRAFT OF BEGINNINGS.
 *
 *  I    Eight mirrors: the 240 arrows of E8, lying flat as a thirty-fold flower. Each of eight mirrors
 *       flips the lit arrow to another. Bring it to the marked one in the mirrors you have.
 *  II   The seed that makes stars: three seeds with a lot, a little, or just enough matter. Ride
 *       each to see its future (a black hole, thin fog, stars), then choose at the start.
 *  III  Matter from light: a wide gap in your thread. Light makes stones only in pairs, and each
 *       anti-stone lands two lanes up (Q) or down (E). Keep them from touching, and cross.
 *  BREAKOUT  The ring of light where the laws are written (8D → 9D).
 */

const SPEED = 4;

// ── Lock II: three seeds, three futures (fixed order, top → bottom)
const SEED_X = -6;
const T2_MIN = -6.3;
const T2_MAX = 7;
const THREAD_Y = [2.6, 0, -2.6];
const HOLE_X = 1.5;
const CHOOSE_BEFORE = -5;
const LOOK_AHEAD = 1.6;
type SeedKind = 'lot' | 'little' | 'enough';
const SEEDS: { kind: SeedKind; name: string; color: number; css: string; r: number; end: number }[] = [
  { kind: 'lot', name: 'A LOT OF MATTER', color: 0xfb923c, css: '#fdba74', r: 0.5, end: HOLE_X - 0.55 },
  { kind: 'little', name: 'A LITTLE MATTER', color: 0xcbd5e1, css: '#e2e8f0', r: 0.22, end: 1.2 },
  { kind: 'enough', name: 'JUST ENOUGH', color: 0xfde047, css: '#fde047', r: 0.36, end: T2_MAX },
];

// ── Lock III / breakout: one thread with a gap
const T3_MIN = -6.6;
const T3_MAX = 6.7;
const GAP_FROM = -1.4;
const STAR_AT = 5;
const RING_AT = 6.1;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (x: number) => x * x * (3 - 2 * x);
const r2 = (v: number) => Math.round(v * 100) / 100;

/** A soft round dot so particles look like sparks and mist instead of squares. */
function dotTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.4, 'rgba(255,255,255,0.8)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

interface Dots {
  points: THREE.Points;
  /** x of every point, sorted (points are revealed left to right). */
  xs: number[];
}

export class Being8D_Graft extends BeingStage {
  // shared (co-op)
  private chosen = false;
  private seen = [SEED_X, SEED_X, SEED_X];
  private flower = new MirrorFlower(new THREE.Vector3(0.7, 1.3, 0));
  private pairs = new PairThread(GAP_FROM);
  /** Which way you face in the gap. */
  private face = { x: 1, y: 0 };

  // your own
  private t = 0.2;
  private thread = 0;
  private threadY = THREAD_Y[0];
  private pos = new THREE.Vector3(0.2, 0, 0);
  private tmpA = new THREE.Vector3();
  private tmpB = new THREE.Vector3();
  private dot!: THREE.Texture;

  // scene
  private g1 = new THREE.Group();
  private g2 = new THREE.Group();
  private g3 = new THREE.Group();
  private g4 = new THREE.Group();
  private seedMeshes: THREE.Mesh[] = [];
  private threadLines: THREE.Line[] = [];
  private unknownLines: THREE.Line[] = [];
  private lastReveal = [NaN, NaN, NaN];
  private lotSegs: THREE.Mesh[] = [];
  private hole!: THREE.Group;
  private holeRim!: THREE.Mesh;
  private fog!: Dots;
  private stars!: Dots;
  private endLabels: THREE.Sprite[] = [];
  private chooseRing!: THREE.Mesh;

  private goal!: THREE.Mesh;
  private ring!: THREE.Mesh;
  private ringDisc!: THREE.Mesh;

  constructor() {
    super(8);
  }

  // ───────────── build ─────────────

  protected build(): void {
    this.camPos.set(-1.9, 1.5, 11.2);
    this.camLook.set(-1.9, 1.15, 0);
    this.dot = dotTexture();
    this.g1.add(this.flower.group);
    this.buildSeeds();
    this.buildGap();
    this.buildRing();
    this.root.add(this.g1, this.g2, this.g3, this.g4);
  }

  private addLine(group: THREE.Group, pts: THREE.Vector3[], color: number, opacity = 1): THREE.Line {
    const l = this.line(pts, color, opacity);
    group.add(l);
    return l;
  }

  private label(group: THREE.Group, text: string, css: string, x: number, y: number, w = 3, sub?: string): THREE.Sprite {
    const s = textSprite(text, css, w, sub);
    s.position.set(x, y, 0.2);
    group.add(s);
    return s;
  }

  private buildSeeds(): void {
    const g = this.g2;
    SEEDS.forEach((s, i) => {
      const y = THREAD_Y[i];
      const seed = new THREE.Mesh(new THREE.IcosahedronGeometry(s.r, 1), glowMat(s.color));
      seed.position.set(SEED_X, y, 0);
      g.add(seed);
      this.seedMeshes.push(seed);
      this.label(g, s.name, s.css, SEED_X + 0.1, y + 0.62 + s.r * 0.4, 3);
      // The thread itself (revealed left to right as you ride it)
      const n = 72;
      const pts: THREE.Vector3[] = [];
      for (let k = 0; k <= n; k++) pts.push(new THREE.Vector3(SEED_X + (k / n) * (s.end - SEED_X), y, 0));
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      let lm: THREE.LineBasicMaterial;
      if (s.kind === 'little') {
        // Fades from pale to almost nothing
        const col = new Float32Array((n + 1) * 3);
        for (let k = 0; k <= n; k++) {
          const f = 1 - 0.75 * (k / n);
          col.set([0.85 * f, 0.88 * f, 0.92 * f], k * 3);
        }
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        lm = new THREE.LineBasicMaterial({ vertexColors: true });
      } else {
        lm = new THREE.LineBasicMaterial({ color: s.kind === 'lot' ? 0xfdba74 : 0xfde047 });
      }
      const l = new THREE.Line(geo, lm);
      g.add(l);
      this.threadLines.push(l);
      // Its unknown future: a faint line until you have seen it
      this.unknownLines.push(this.addLine(g, [new THREE.Vector3(SEED_X, y, -0.05), new THREE.Vector3(T2_MAX + 0.3, y, -0.05)], 0x64748b, 0.35));
    });
    // A LOT: the thread thickens and everything falls into one black hole
    const y0 = THREAD_Y[0];
    const segs = 12;
    for (let k = 0; k < segs; k++) {
      const x0 = SEED_X + 0.5 + (k / segs) * (HOLE_X - 0.9 - SEED_X - 0.5);
      const x1 = SEED_X + 0.5 + ((k + 1) / segs) * (HOLE_X - 0.9 - SEED_X - 0.5);
      const ra = 0.04 + (k / segs) * 0.3;
      const rb = 0.04 + ((k + 1) / segs) * 0.3;
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(rb, ra, x1 - x0, 10), glowMat(k < segs / 2 ? 0xfb923c : 0xea580c, 0.9));
      seg.rotation.z = -Math.PI / 2;
      seg.position.set((x0 + x1) / 2, y0, 0);
      seg.userData.x0 = x0;
      g.add(seg);
      this.lotSegs.push(seg);
    }
    this.hole = new THREE.Group();
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.62, 24, 16), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    this.holeRim = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.07, 10, 40), glowMat(0xff2a4d));
    const disk = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.15, 40), glowMat(0xf97316, 0.45));
    disk.rotation.x = -1.2;
    disk.material.side = THREE.DoubleSide;
    this.hole.add(ball, this.holeRim, disk);
    this.hole.position.set(HOLE_X, y0, 0);
    g.add(this.hole);
    this.endLabels.push(this.label(g, 'ONE BIG BLACK HOLE', '#fda4af', HOLE_X + 2.6, y0 + 0.05, 3.2, 'too much matter'));
    // A LITTLE: thin grey fog, never any stars
    const y1 = THREAD_Y[1];
    const fog: { x: number; y: number; z: number; c: number[] }[] = [];
    for (let k = 0; k < 340; k++) {
      const x = -1 + Math.random() * (T2_MAX + 0.4 + 1);
      const spread = 0.15 + ((x + 1) / (T2_MAX + 1.4)) * 0.85;
      const gv = 0.55 + Math.random() * 0.2;
      fog.push({ x, y: y1 + (Math.random() - 0.5) * 2 * spread, z: (Math.random() - 0.5) * 1.2, c: [gv, gv, gv + 0.05] });
    }
    this.fog = this.dots(fog, 0.42, 0.32);
    g.add(this.fog.points);
    this.endLabels.push(this.label(g, 'ONLY THIN FOG', '#cbd5e1', 5.6, y1 + 1.15, 3, 'too little matter: no stars'));
    // JUST ENOUGH: the thread blooms into clusters of stars
    const y2 = THREAD_Y[2];
    const stars: { x: number; y: number; z: number; c: number[] }[] = [];
    const palette = [
      [1, 0.95, 0.7],
      [1, 1, 1],
      [0.65, 0.8, 1],
      [1, 0.75, 0.45],
    ];
    for (const cx of [0.2, 2.1, 3.9, 5.8]) {
      const cy = y2 + (Math.random() - 0.5) * 0.5;
      for (let k = 0; k < 46; k++) {
        const r = Math.pow(Math.random(), 1.6) * 0.75;
        const a = Math.random() * Math.PI * 2;
        const b = (Math.random() - 0.5) * Math.PI;
        stars.push({ x: cx + Math.cos(a) * Math.cos(b) * r, y: cy + Math.sin(b) * r * 0.9, z: Math.sin(a) * Math.cos(b) * r, c: palette[k % palette.length] });
      }
    }
    this.stars = this.dots(stars, 0.26, 1);
    g.add(this.stars.points);
    this.endLabels.push(this.label(g, 'STARS!', '#fde047', 5.6, y2 - 1.15, 2.4, 'just enough matter'));
    // The start of the thread you are on: where you choose
    this.chooseRing = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.04, 8, 40), glowMat(0xffffff, 0.7));
    g.add(this.chooseRing);
  }

  private dots(list: { x: number; y: number; z: number; c: number[] }[], size: number, opacity: number): Dots {
    list.sort((a, b) => a.x - b.x);
    const pos = new Float32Array(list.length * 3);
    const col = new Float32Array(list.length * 3);
    list.forEach((p, i) => {
      pos.set([p.x, p.y, p.z], i * 3);
      col.set(p.c, i * 3);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.PointsMaterial({ size, map: this.dot, vertexColors: true, transparent: true, opacity, depthWrite: false, sizeAttenuation: true });
    const points = new THREE.Points(geo, m);
    points.frustumCulled = false;
    return { points, xs: list.map((p) => p.x) };
  }

  private buildGap(): void {
    const g = this.g3;
    this.addLine(g, [new THREE.Vector3(T3_MIN - 0.4, 0, 0), new THREE.Vector3(GAP_FROM, 0, 0)], 0xf5c451);
    this.addLine(g, [new THREE.Vector3(this.pairs.x1, 0, 0), new THREE.Vector3(T3_MAX + 0.4, 0, 0)], 0xf5c451);
    g.add(this.pairs.group);
    this.goal = this.goalStar();
    g.add(this.goal);
  }

  private buildRing(): void {
    const g = this.g4;
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.08, 12, 48), glowMat(0xfbbf24));
    this.ring.position.set(RING_AT, 0, 0);
    const discMat = glowMat(0xfde68a, 0.12);
    discMat.side = THREE.DoubleSide;
    this.ringDisc = new THREE.Mesh(new THREE.CircleGeometry(0.9, 40), discMat);
    this.ring.add(this.ringDisc);
    g.add(this.ring);
    this.label(g, 'WHERE THE LAWS ARE WRITTEN', '#fff7d6', RING_AT - 0.4, 1.75, 3.6, 'the way to 9D');
  }

  // ───────────── geometry ─────────────

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    if (lock === 0) {
      this.camPos.set(-1.9, 1.5, 11.2);
      this.camLook.set(-1.9, 1.15, 0);
    } else if (lock === 1) {
      this.thread = 0;
      this.threadY = THREAD_Y[0];
      this.t = SEED_X + 0.2;
      this.camPos.set(-2.8, 0.8, 15.5);
      this.camLook.set(-2.8, 0.1, 0);
    } else if (lock === 2) {
      this.ctx.grantPower('matter');
      this.t = -2.2;
      this.pos.set(this.t, 0, 0);
      this.camPos.set(-1.6, 0.9, 10.6);
      this.camLook.set(-1.6, 0.1, 0);
    } else if (lock === 3) {
      this.t = Math.max(this.t, STAR_AT - 0.2);
      this.camPos.set(-1.6, 0.9, 10.6);
      this.camLook.set(-1.6, 0.1, 0);
    }
  }

  protected resetLockState(): void {
    if (this.lockIndex === 0) {
      if (keepsTime(this.team)) this.flower.goTo(this.flower.round);
    } else if (this.lockIndex === 1) {
      this.thread = 0;
      this.t = SEED_X + 0.2;
    } else if (this.lockIndex === 2) {
      // Co-op: the stones are shared, so R only takes you back to the start
      if (this.teamSize <= 1) this.pairs.pairs.clear();
      this.pos.set(-2.2, 0, 0);
      this.face = { x: 1, y: 0 };
    } else {
      this.t = STAR_AT - 0.2;
    }
  }

  protected focus(): THREE.Vector3 {
    return this.pos;
  }

  usablePowers(): PowerId[] {
    return this.lockIndex >= 2 ? ['matter'] : [];
  }

  protected hints(): string[] {
    return [
      'The numbered points are where each mirror would send the lit arrow. Near on the page is not always near in mirrors: watch the middle of the flower as well as the rim. If you run out you start again, so try a different first mirror. Most journeys can be made in more than one way.',
      'Press W or S to pick a seed, then hold D to ride its thread and see what grows. Too much matter makes one black hole; too little makes only fog. Ride back to the start (A) of the one with stars and press SPACE.',
      'Q sends the twin two lanes up, E two lanes down, and a stone may not touch an anti-stone edge to edge. The top lanes are blocked early on, the bottom ones late. Start one lane below the middle, sending twins up; once past the old anti-stones, step up a lane. SPACE takes back the pair you face.',
      'Slide forward (D) into the ring of light at the end of your thread and hold SPACE.',
    ];
  }

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const lock = this.lockIndex;
    const move = this.axis(input, ['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);
    this.g1.visible = lock === 0;
    this.g2.visible = lock === 1;
    this.g3.visible = lock >= 2;
    this.g4.visible = lock >= 3;
    this.focusGlow = move !== 0 ? 0.75 : 0.5;
    let r: Partial<ChamberUpdateResult>;
    if (lock === 0) r = this.tickFlower(dt, t, input);
    else if (lock === 1) r = this.tickSeeds(dt, t, input, move);
    else r = this.tickGap(dt, t, input, move);
    return r;
  }

  /** I: look into a mirror (A / D), and let it flip the lit arrow (SPACE). */
  private tickFlower(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const f = this.flower;
    if (f.done) {
      this.solve(0);
      return {};
    }
    const live = !f.arrived && f.left > 0, by = (this.pressed(input, 'KeyD') || this.pressed(input, 'ArrowRight') ? 1 : 0) - (this.pressed(input, 'KeyA') || this.pressed(input, 'ArrowLeft') ? 1 : 0);
    if (live && by) {
      f.look(by);
      this.ctx.audio.playPulse(330 * Math.pow(2, f.mirror / 12), 0.07, 'sine');
    }
    if (live && this.pressed(input, 'Space')) {
      if (!isMyPart(f.mirror, this.team)) {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast(`MIRROR ${f.mirror + 1} IS ${partName(f.mirror, this.team)}`, 1.4);
      } else {
        const was = f.at;
        f.flip();
        // A step closer sounds like one
        if (f.nearer(was)) this.ctx.audio.playTwoTones(440, 660, 0.5, 0.15);
        else this.ctx.audio.playTwoTones(440, 415, 0.5, 0.11);
      }
    }
    const news = f.update(dt, t, (m) => (this.team.size > 1 ? partColourHex(partOwner(m, this.team), this.team) : 0xffffff));
    if (news && keepsTime(this.team)) {
      if (news === 'next') this.nextFlower(f.round + 1);
      else {
        this.ctx.audio.playErrorThud();
        f.goTo(f.round);
      }
    }
    this.pos.copy(f.here).add(f.group.position);
    return {
      metricText: `MIRRORS LEFT ${f.left} · JOURNEY ${f.round + 1} / ${JOURNEYS.length}`,
      centerPrompt: f.arrived ? undefined : f.left > 0 ? 'A / D · LOOK INTO A MIRROR · SPACE · LET IT FLIP THE ARROW' : 'NO MIRRORS LEFT · AGAIN',
      warpPulse: f.arrived ? 0.2 : 0,
    };
  }
  private nextFlower(round: number): void {
    if (round <= this.flower.round) return;
    this.flower.goTo(round);
    this.ctx.audio.playLockChime(1);
  }

  private revealX(i: number): number {
    return this.seen[i] + LOOK_AHEAD;
  }

  private updateReveal(t: number): void {
    for (let i = 0; i < 3; i++) {
      const rx = this.revealX(i);
      if (rx === this.lastReveal[i]) continue;
      this.lastReveal[i] = rx;
      const s = SEEDS[i];
      const y = THREAD_Y[i];
      const n = 72;
      const count = clamp(Math.floor(((rx - SEED_X) / (s.end - SEED_X)) * n) + 1, 2, n + 1);
      this.threadLines[i].geometry.setDrawRange(0, count);
      const from = Math.min(rx, s.end);
      const unknownGone = s.kind === 'lot' ? rx >= HOLE_X : rx >= T2_MAX;
      this.unknownLines[i].visible = !unknownGone;
      if (!unknownGone) this.setLine(this.unknownLines[i], [this.tmpA.set(from, y, -0.05), this.tmpB.set(T2_MAX + 0.3, y, -0.05)]);
      if (s.kind === 'lot') {
        for (const seg of this.lotSegs) seg.visible = seg.userData.x0 <= rx;
        this.hole.visible = rx >= HOLE_X - 0.6;
        this.endLabels[0].visible = this.hole.visible;
      } else {
        const d = s.kind === 'little' ? this.fog : this.stars;
        let c = 0;
        while (c < d.xs.length && d.xs[c] <= rx) c++;
        d.points.geometry.setDrawRange(0, c);
        this.endLabels[i].visible = rx >= (s.kind === 'little' ? 4.6 : 2.6);
      }
    }
    // Things that move every frame
    this.holeRim.rotation.z = t * 1.5;
    this.hole.rotation.y = Math.sin(t * 0.7) * 0.3;
    (this.stars.points.material as THREE.PointsMaterial).size = 0.26 + Math.sin(t * 5) * 0.05;
    this.seedMeshes.forEach((m, i) => {
      m.rotation.y = t * (0.6 + i * 0.2);
      m.scale.setScalar(i === this.thread ? 1.15 + Math.sin(t * 4) * 0.06 : 1);
    });
  }

  private tickSeeds(dt: number, t: number, input: InputState, move: number): Partial<ChamberUpdateResult> {
    if (this.chosen) {
      this.solve(1);
      return {};
    }
    if (this.pressed(input, 'KeyW') || this.pressed(input, 'ArrowUp')) this.thread = Math.max(0, this.thread - 1);
    if (this.pressed(input, 'KeyS') || this.pressed(input, 'ArrowDown')) this.thread = Math.min(2, this.thread + 1);
    const s = SEEDS[this.thread];
    const maxT = s.kind === 'lot' ? HOLE_X - 0.95 : T2_MAX;
    this.t = clamp(this.t + move * SPEED * dt, T2_MIN, maxT);
    this.threadY += (THREAD_Y[this.thread] - this.threadY) * Math.min(1, dt * 10);
    this.seen[this.thread] = Math.max(this.seen[this.thread], this.t);
    this.pos.set(this.t, this.threadY, 0);
    this.updateReveal(t);
    const atStart = this.t < CHOOSE_BEFORE;
    this.chooseRing.position.set(SEED_X, THREAD_Y[this.thread], 0);
    this.chooseRing.rotation.z = t;
    (this.chooseRing.material as THREE.MeshBasicMaterial).color.setHex(atStart ? 0x4ade80 : 0xffffff);
    if (this.pressed(input, 'Space')) {
      if (!atStart) {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast('TO CHOOSE A SEED, GO BACK TO THE START OF ITS THREAD (A) AND PRESS SPACE', 2.4);
      } else if (s.kind === 'enough') {
        this.chosen = true;
        this.ctx.audio.playPulse(784, 0.22, 'triangle');
      } else {
        this.ctx.audio.playErrorThud();
        this.seen[this.thread] = T2_MAX;
        this.ctx.notifyCenterToast(
          s.kind === 'lot'
            ? 'TOO MUCH MATTER: EVERYTHING FALLS INTO ONE BIG BLACK HOLE · TRY ANOTHER SEED (W / S)'
            : 'TOO LITTLE MATTER: ONLY THIN FOG, NO STARS · TRY ANOTHER SEED (W / S)',
          3
        );
      }
    }
    const rx = this.revealX(this.thread);
    const future =
      s.kind === 'lot'
        ? rx >= HOLE_X - 0.6
          ? 'IT ALL FALLS INTO ONE BIG BLACK HOLE'
          : 'IT GETS THICKER AND HEAVIER…'
        : s.kind === 'little'
          ? rx >= 2
            ? 'IT FADES INTO THIN FOG · NO STARS'
            : 'IT GETS THINNER AND FAINTER…'
          : rx >= 1
            ? 'STARS AND MORE STARS!'
            : '…';
    const seenAll = SEEDS.map((_, i) => (this.revealX(i) >= (SEEDS[i].kind === 'lot' ? HOLE_X : 2.6) ? 1 : 0) as number).reduce((a, b) => a + b, 0);
    const metric = `THIS SEED: ${s.name}\nWHAT GROWS FROM IT: ${this.seen[this.thread] > SEED_X + 0.5 ? future : '? (ride it to see)'}\nFUTURES SEEN: ${seenAll} / 3`;
    let prompt: string;
    if (atStart) {
      const seenThis = rx >= (s.kind === 'lot' ? HOLE_X : 2.6);
      prompt = seenThis
        ? s.kind === 'enough'
          ? 'SPACE · CHOOSE THIS SEED, THE ONE THAT MAKES STARS'
          : 'NO STARS FROM THIS ONE · W / S: ANOTHER SEED'
        : 'HOLD D · RIDE THIS THREAD TO SEE WHAT GROWS · W / S: ANOTHER SEED';
    } else if (s.kind === 'lot' && this.t >= maxT - 0.05) {
      prompt = 'TOO MUCH MATTER: A BLACK HOLE! · W / S: TRY ANOTHER SEED';
    } else if (s.kind === 'little' && this.t > 2.5) {
      prompt = 'TOO LITTLE MATTER: ONLY FOG · W / S: TRY ANOTHER SEED';
    } else if (s.kind === 'enough' && this.t > 0.5) {
      prompt = 'STARS! · GO BACK TO THE START OF THIS THREAD (A) AND PRESS SPACE';
    } else {
      prompt = 'KEEP RIDING (D) TO SEE WHAT GROWS · W / S: ANOTHER SEED';
    }
    return { metricText: metric, centerPrompt: prompt, activePowers: [] };
  }

  private tickGap(dt: number, t: number, input: InputState, move: number): Partial<ChamberUpdateResult> {
    const lock = this.lockIndex;
    const p = this.pairs;
    if (lock === 2) {
      const up = this.axis(input, ['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']);
      if (move) this.face = { x: move, y: 0 };
      else if (up) this.face = { x: 0, y: up };
      const nx = clamp(this.pos.x + move * SPEED * 0.75 * dt, T3_MIN, T3_MAX), ny = this.pos.y + up * SPEED * 0.75 * dt;
      if (p.solid(nx, this.pos.y)) this.pos.x = nx;
      if (p.solid(this.pos.x, ny)) this.pos.y = ny;
      // (the stone under you was taken back by a friend)
      if (!p.solid(this.pos.x, this.pos.y)) this.pos.set(-2.2, 0, 0);
      p.look(this.pos.x, this.pos.y, this.face.x, this.face.y);
      this.tickPairs(input);
      this.t = this.pos.x;
    } else {
      this.t = clamp(this.t + move * SPEED * dt, p.x1, T3_MAX);
      this.pos.set(this.t, this.pos.y * Math.max(0, 1 - dt * 4), 0);
    }
    p.update(dt, t, lock === 2);
    this.goal.visible = lock === 2;
    this.goal.position.set(STAR_AT, 0.1, 0);
    this.goal.rotation.y = t * 2;
    this.ring.rotation.y = 0.55 + Math.sin(t * 0.8) * 0.12;
    if (lock === 2) {
      if (this.t > STAR_AT - 0.2 && Math.abs(this.pos.y) < 1) {
        this.solve(2);
        return {};
      }
      return { metricText: `PAIRS MADE ${p.pairs.size}`, centerPrompt: p.aim < 0 ? undefined : p.pairs.has(p.aim) ? 'SPACE · TAKE THIS PAIR BACK' : 'Q · TWIN UP · E · TWIN DOWN' };
    }
    // Breakout: the ring of light
    const inRing = this.t > RING_AT - 0.55; // (the thread ends just past it)
    const k = this.holdToSolve(dt, input, inRing, 2.5, 3);
    this.ring.scale.setScalar(1 + k * 0.7 + Math.sin(t * 3) * 0.04);
    (this.ringDisc.material as THREE.MeshBasicMaterial).opacity = 0.12 + k * 0.6;
    this.focusGlow = Math.max(this.focusGlow, k);
    return {
      metricText: 'AHEAD: THE RING OF LIGHT, WHERE THE LAWS ARE WRITTEN',
      centerPrompt: inRing ? (k > 0 ? 'THE LAWS ARE OPENING…' : 'HOLD SPACE · STEP THROUGH THE RING OF LIGHT') : 'SLIDE INTO THE RING OF LIGHT AT THE END (D)',
      warpPulse: k * 0.9,
      strainLevel: 0.12 + k * 0.6,
    };
  }

  private tickPairs(input: InputState): void {
    const p = this.pairs, side = this.pressed(input, 'KeyQ') ? 1 : this.pressed(input, 'KeyE') ? 2 : 0;
    if (side) {
      if (!isMyPart(side - 1, this.team)) {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast(`TWINS SENT ${side === 1 ? 'UP' : 'DOWN'} ARE ${partName(side - 1, this.team)}`, 1.5);
      } else {
        const got = p.make(side as Side);
        if (got === 'ok') this.ctx.audio.playTwoTones(660, side === 1 ? 990 : 440, 0.35, 0.14);
        else {
          this.ctx.audio.playErrorThud();
          if (got === 'meets') this.ctx.audio.playPulse(1320, 0.2, 'sine');
          this.ctx.notifyCenterToast(got === 'meets' ? 'FLASH! MATTER TOUCHED ANTIMATTER' : 'NO ROOM THERE FOR BOTH TWINS', 1.4);
        }
      }
    }
    if (this.pressed(input, 'Space')) {
      if (p.unmake()) this.ctx.audio.playPulse(220, 0.14, 'sawtooth');
      else this.ctx.audio.playErrorThud();
    }
  }

  clearSky(): boolean {
    return this.lockIndex !== 1;
  }

  teamPart(): string | null {
    if (this.lockIndex === 0) return `Mirrors ${[0, 1, 2, 3, 4, 5, 6, 7].filter((m) => isMyPart(m, this.team)).map((m) => m + 1).join(', ')} are yours. Plan the way together.`;
    if (this.lockIndex === 1) return 'Ride different threads: what one of you finds out, everyone sees.';
    if (this.lockIndex === 2) return isMyPart(0, this.team) ? 'You make the pairs whose twin goes UP (Q).' : isMyPart(1, this.team) ? 'You make the pairs whose twin goes DOWN (E).' : 'Say where a twin would block the way, and take back a pair with SPACE.';
    return super.teamPart();
  }

  protected stageShared(): SharedField[] {
    return [
      { key: 'journey', kind: 'max', get: () => this.flower.round, set: (v) => this.nextFlower(Number(v)) },
      {
        key: 'arrow',
        kind: 'any',
        get: () => [this.flower.round, this.flower.at, this.flower.used],
        set: (v) => {
          const [round, at, used] = (v as number[]).map(Number);
          if (round === this.flower.round) this.flower.place(at, used);
        },
      },
      { key: 'chosen', kind: 'max', get: () => this.chosen, set: (v) => (this.chosen = this.chosen || Boolean(v)) },
      {
        key: 'seen',
        kind: 'max',
        get: () => this.seen.map(r2),
        set: (v) => (v as number[]).forEach((x, i) => (this.seen[i] = Math.max(this.seen[i] ?? SEED_X, Number(x)))),
      },
      ...Array.from(
        { length: COLS * ROWS },
        (_, c): SharedField => ({
          key: `pair${c}`,
          kind: 'any',
          get: () => this.pairs.pairs.get(c) ?? 0,
          set: (v) => {
            if (Number(v)) this.pairs.pairs.set(c, Number(v) as Side);
            else this.pairs.pairs.delete(c);
          },
        })
      ),
    ];
  }
}
