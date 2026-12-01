import * as THREE from 'three';
import { ChamberUpdateResult, InputState, PowerId, SharedField } from '../../core/types';
import { BeingStage } from './BeingStage';
import { glowMat, textSprite } from '../human/WorldKit';

/**
 * 8D as a BEING · THE GRAFT OF BEGINNINGS. Every universe is a thread that starts at its own
 * glowing seed (its Big Bang) and runs along time (left to right). You ride a thread, and you
 * can reach across to threads that began differently.
 *
 *  I    Graft onto another Big Bang: every branch of your home tree ends in a red collapse. A blue
 *       thread from a different beginning dips close to your upper branch: bend up (Z) and jump.
 *  II   The seed that makes stars: three seeds with a lot, a little, or just enough matter. Ride
 *       each to see its future (a black hole, thin fog, stars), then choose at the start.
 *  III  Matter from light: a gap in your thread. Q turns energy into a stepping stone; E turns a
 *       boulder (or a stone behind you) back into energy. Nothing from nothing.
 *  BREAKOUT  The ring of light where the laws are written (8D → 9D).
 */

const SPEED = 4;

// ── Lock I: the home tree and the blue thread of another Big Bang
const HOME_X = -7;
const BRANCH_END = 6.4;
const SPREAD = 2.7;
const GRAFT_T = 4.2;
const RIDE_MIN = -2;
const RIDE_MAX = 5.5;
const LIFT = 1.35;
const GRAFT_GAP = 0.6;
const STEPS = 64;
const FOREIGN_X0 = -2.6;
const FOREIGN_SPAN = 13.6;
const FOREIGN_Y = 5.5;
const FOREIGN_DIP = 1.6;
const FOREIGN_U_MAX = 0.9;
const GRAFT_SECONDS = 1.6;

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
const GAP_FROM = -1;
const CELLS = 4;
const BOULDERS = [-5, -3.5];
const E_START = 2;
const E_MAX = 6;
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
  private bend = 0;
  private grafted = false;
  private chosen = false;
  private seen = [SEED_X, SEED_X, SEED_X];
  private energy = E_START;
  private stones = [false, false, false, false];
  private bouldersGone = [false, false];

  // this player only
  private t = 0.2;
  private thread = 0;
  private threadY = THREAD_Y[0];
  private facing = 1;
  private graftAnim = 0;
  private graftFrom = new THREE.Vector3();
  private pos = new THREE.Vector3(0.2, 0, 0);
  private tmpA = new THREE.Vector3();
  private tmpB = new THREE.Vector3();
  private dot!: THREE.Texture;

  // scene
  private g1 = new THREE.Group();
  private g2 = new THREE.Group();
  private g3 = new THREE.Group();
  private g4 = new THREE.Group();
  private upperBranch!: THREE.Line;
  private upperPts: THREE.Vector3[] = [];
  private upperCollapse!: THREE.Group;
  private collapseMarks: THREE.Group[] = [];
  private foreignStar!: THREE.Mesh;
  private gapLine!: THREE.Line;
  private jumpRing!: THREE.Mesh;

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

  private stoneMeshes: THREE.Mesh[] = [];
  private ghostCells: THREE.LineSegments[] = [];
  private boulderMeshes: THREE.Group[] = [];
  private boulderLabel!: THREE.Sprite;
  private gapLabel!: THREE.Sprite;
  private pips: THREE.Mesh[] = [];
  private pipGroup = new THREE.Group();
  private arrow!: THREE.Mesh;
  private goal!: THREE.Mesh;
  private ring!: THREE.Mesh;
  private ringDisc!: THREE.Mesh;
  private burst!: THREE.Mesh;
  private burstT = 0;

  constructor() {
    super(8);
  }

  // ───────────── build ─────────────

  protected build(): void {
    this.camPos.set(-3.3, 2.2, 15.5);
    this.camLook.set(-3.3, 1.4, 0);
    this.dot = dotTexture();
    this.buildTree();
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

  private collapseMark(): THREE.Group {
    const g = new THREE.Group();
    const m = glowMat(0xff3b5c);
    for (const a of [Math.PI / 4, -Math.PI / 4]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.11, 0.11), m);
      bar.rotation.z = a;
      g.add(bar);
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), glowMat(0xff3b5c, 0.45));
    g.add(core);
    return g;
  }

  private buildTree(): void {
    const g = this.g1;
    const home = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 1), glowMat(0xffd166));
    home.position.set(HOME_X, 0, 0);
    g.add(home);
    this.label(g, 'YOUR BIG BANG', '#fde68a', HOME_X - 0.1, 1.05, 2.8);
    const colours = [0xa78bfa, 0xff9f1c, 0xfde047];
    [-1, 0, 1].forEach((b, i) => {
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= STEPS; s++) pts.push(this.branchPoint(b, HOME_X + (s / STEPS) * (BRANCH_END - HOME_X), new THREE.Vector3()));
      const l = this.addLine(g, pts, colours[i]);
      const mark = this.collapseMark();
      mark.position.copy(pts[STEPS]);
      g.add(mark);
      this.collapseMarks.push(mark);
      if (b === 1) {
        this.upperBranch = l;
        this.upperPts = pts;
        this.upperCollapse = mark;
      }
    });
    this.label(g, 'EVERY BRANCH ENDS IN COLLAPSE', '#fda4af', BRANCH_END - 0.2, -2.95, 3.8);
    // The blue thread from another Big Bang
    this.foreignStar = new THREE.Mesh(new THREE.IcosahedronGeometry(0.6, 1), glowMat(0x38bdf8));
    this.foreignPoint(0, this.foreignStar.position);
    g.add(this.foreignStar);
    this.label(g, 'ANOTHER BIG BANG', '#7dd3fc', FOREIGN_X0, FOREIGN_Y + 0.95, 3);
    const fp: THREE.Vector3[] = [];
    for (let s = 0; s <= STEPS; s++) fp.push(this.foreignPoint((s / STEPS) * FOREIGN_U_MAX, new THREE.Vector3()));
    this.addLine(g, fp, 0x38bdf8);
    // Where you can reach it: a ring on your branch and a line showing the gap
    this.jumpRing = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 8, 28), glowMat(0x67e8f9));
    this.jumpRing.rotation.y = Math.PI / 2;
    g.add(this.jumpRing);
    this.gapLine = this.addLine(g, [new THREE.Vector3(), new THREE.Vector3()], 0xffffff, 0.55);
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
    this.addLine(g, [new THREE.Vector3(GAP_FROM + CELLS, 0, 0), new THREE.Vector3(T3_MAX + 0.4, 0, 0)], 0xf5c451);
    for (const x of [GAP_FROM, GAP_FROM + CELLS]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.06), glowMat(0xfde68a));
      edge.position.set(x, 0, 0);
      g.add(edge);
    }
    const ghostGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.86, 0.34, 0.6));
    const stoneGeo = new THREE.BoxGeometry(0.86, 0.34, 0.6);
    for (let i = 0; i < CELLS; i++) {
      const cx = GAP_FROM + i + 0.5;
      const ghost = new THREE.LineSegments(ghostGeo, new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.6 }));
      ghost.position.set(cx, -0.17, 0);
      g.add(ghost);
      this.ghostCells.push(ghost);
      const stone = new THREE.Mesh(stoneGeo, glowMat(0x0284c7));
      stone.position.set(cx, -0.17, 0);
      const rim = new THREE.LineSegments(ghostGeo, new THREE.LineBasicMaterial({ color: 0xbae6fd }));
      stone.add(rim);
      g.add(stone);
      this.stoneMeshes.push(stone);
    }
    this.gapLabel = this.label(g, 'THE GAP', '#94a3b8', GAP_FROM + CELLS / 2, 1.05, 2.2, 'nothing here… yet');
    this.label(g, 'ENERGY ⇄ MATTER', '#fde68a', GAP_FROM + CELLS / 2, 2.25, 3, 'E = mc²');
    BOULDERS.forEach((bx, i) => {
      const b = new THREE.Group();
      const rockMesh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 0), glowMat(0xd97706));
      const rim = new THREE.LineSegments(new THREE.EdgesGeometry(rockMesh.geometry), new THREE.LineBasicMaterial({ color: 0xfde68a }));
      rockMesh.add(rim);
      rockMesh.position.y = 0.48;
      rockMesh.rotation.x = i * 0.7;
      b.add(rockMesh);
      b.position.set(bx, 0, 0);
      g.add(b);
      this.boulderMeshes.push(b);
    });
    this.boulderLabel = this.label(g, 'BOULDERS', '#fcd34d', (BOULDERS[0] + BOULDERS[1]) / 2, 1.5, 2.4, 'E: turn one into energy');
    this.burst = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 10), glowMat(0xfde68a, 0.8));
    this.burst.visible = false;
    g.add(this.burst);
    // Your energy, as little lights above you
    for (let i = 0; i < E_MAX; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 8), glowMat(0xfde047));
      p.position.set((i - (E_MAX - 1) / 2) * 0.27, 0, 0);
      this.pipGroup.add(p);
      this.pips.push(p);
    }
    g.add(this.pipGroup);
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.3, 10), glowMat(0xffffff, 0.9));
    g.add(this.arrow);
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

  /** A point on branch b (−1, 0, +1) of your home tree at time t; the upper branch bends up. */
  private branchPoint(b: number, t: number, out: THREE.Vector3): THREE.Vector3 {
    const p = clamp((t - HOME_X) / (BRANCH_END - HOME_X), 0, 1);
    let y = b * Math.sin(p * Math.PI * 0.72) * SPREAD;
    let z = 0;
    if (b === 1) {
      const lift = Math.exp(-Math.pow((t - GRAFT_T) * 0.5, 2));
      y += this.bend * LIFT * lift;
      z -= this.bend * 0.5 * lift;
    }
    return out.set(t, y, z);
  }

  /** A point on the blue thread from the other Big Bang (u: 0 at its seed → 1). */
  private foreignPoint(u: number, out: THREE.Vector3): THREE.Vector3 {
    return out.set(FOREIGN_X0 + u * FOREIGN_SPAN, FOREIGN_Y - Math.sin(u * Math.PI) * FOREIGN_DIP, -(1 - u));
  }

  private graftGap(): number {
    return this.branchPoint(1, GRAFT_T, this.tmpA).distanceTo(this.foreignPoint(0.5, this.tmpB));
  }

  private cellAt(x: number): number {
    return x > GAP_FROM && x < GAP_FROM + CELLS ? Math.floor(x - GAP_FROM) : -1;
  }

  private solidAt(x: number): boolean {
    const c = this.cellAt(x);
    return c < 0 || this.stones[c];
  }

  /** The first empty gap cell in the direction you face, or −1. */
  private frontCell(): number {
    if (this.facing > 0) {
      for (let i = 0; i < CELLS; i++) if (GAP_FROM + i + 0.5 > this.t && !this.stones[i]) return i;
    } else {
      for (let i = CELLS - 1; i >= 0; i--) if (GAP_FROM + i + 0.5 < this.t && !this.stones[i]) return i;
    }
    return -1;
  }

  private frontEdge(c: number): number {
    return this.facing > 0 ? GAP_FROM + c : GAP_FROM + c + 1;
  }

  private nearBoulder(): number {
    for (let i = 0; i < BOULDERS.length; i++) if (!this.bouldersGone[i] && Math.abs(this.t - BOULDERS[i]) < 0.85) return i;
    return -1;
  }

  /** A stone you could unmake: next to you (never the one under you), the one behind you first. */
  private stoneToUnmake(): number {
    const under = this.cellAt(this.t);
    const has = (c: number) => c >= 0 && c < CELLS && this.stones[c];
    if (under >= 0) {
      if (has(under - this.facing)) return under - this.facing;
      if (has(under + this.facing)) return under + this.facing;
      return -1;
    }
    // On the thread itself, right by the gap: the stone at its edge
    if (this.t <= GAP_FROM && GAP_FROM - this.t < 0.8 && has(0)) return 0;
    if (this.t >= GAP_FROM + CELLS && this.t - (GAP_FROM + CELLS) < 0.8 && has(CELLS - 1)) return CELLS - 1;
    return -1;
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    if (lock === 0) {
      this.t = 0.2;
      this.camPos.set(-3.3, 2.2, 15.5);
      this.camLook.set(-3.3, 1.4, 0);
      this.branchPoint(1, this.t, this.pos);
    } else if (lock === 1) {
      this.graftAnim = 0;
      this.thread = 0;
      this.threadY = THREAD_Y[0];
      this.t = SEED_X + 0.2;
      this.camPos.set(-2.8, 0.8, 15.5);
      this.camLook.set(-2.8, 0.1, 0);
    } else if (lock === 2) {
      this.ctx.grantPower('matter');
      this.t = -2.2;
      this.facing = 1;
      this.camPos.set(-3, 1.3, 12.4);
      this.camLook.set(-3, 0.35, 0);
    } else if (lock === 3) {
      this.t = Math.max(this.t, STAR_AT - 0.2);
      this.camPos.set(-3, 1.3, 12.4);
      this.camLook.set(-3, 0.35, 0);
    }
  }

  protected resetLockState(): void {
    if (this.lockIndex === 0) {
      this.bend = 0;
      this.graftAnim = 0;
      this.t = 0.2;
    } else if (this.lockIndex === 1) {
      this.thread = 0;
      this.t = SEED_X + 0.2;
    } else if (this.lockIndex === 2) {
      // Co-op: stones, energy and boulders are shared, so R only takes you back to the start
      if (this.teamSize <= 1) {
        this.energy = E_START;
        this.stones = [false, false, false, false];
        this.bouldersGone = [false, false];
      }
      this.t = -2.2;
      this.facing = 1;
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
      'Hold D to ride your upper branch to the glowing ring, right under the blue thread. Hold Z to bend your branch up until it touches the blue thread, then press SPACE to jump onto it.',
      'Press W or S to pick a seed, then hold D to ride its thread and see what grows. Too much matter makes one black hole; too little makes only fog. Ride back to the start (A) of the one with stars and press SPACE.',
      'Go to the edge of the gap and press Q: energy becomes a stepping stone. When your energy lights run out, slide back (A) to a boulder and press E to turn it into energy, then make more stones. Cross to the green star.',
      'Slide forward (D) into the ring of light at the end of your thread and hold SPACE.',
    ];
  }

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const lock = this.lockIndex;
    const move = this.graftAnim > 0 ? 0 : this.axis(input, ['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);
    this.g1.visible = lock === 0;
    this.g2.visible = lock === 1;
    this.g3.visible = lock >= 2;
    this.g4.visible = lock >= 3;
    this.focusGlow = move !== 0 ? 0.75 : 0.5;
    let r: Partial<ChamberUpdateResult>;
    if (lock === 0) r = this.tickGraft(dt, t, input, move);
    else if (lock === 1) r = this.tickSeeds(dt, t, input, move);
    else r = this.tickGap(dt, t, input, move);
    return r;
  }

  private tickGraft(dt: number, t: number, input: InputState, move: number): Partial<ChamberUpdateResult> {
    this.foreignStar.rotation.y = t * 0.8;
    for (const m of this.collapseMarks) {
      m.rotation.z = t * 0.6;
      m.scale.setScalar(1 + Math.sin(t * 4) * 0.12);
    }
    if (this.grafted) {
      this.solve(0);
      return {};
    }
    if (this.graftAnim > 0) {
      this.graftAnim += dt;
      const k = Math.min(1, this.graftAnim / GRAFT_SECONDS);
      if (k < 0.4) this.pos.lerpVectors(this.graftFrom, this.foreignPoint(0.5, this.tmpA), smooth(k / 0.4));
      else this.foreignPoint(0.5 + ((k - 0.4) / 0.6) * 0.26, this.pos);
      this.focusGlow = 1;
      if (k >= 1) this.grafted = true;
      return { centerPrompt: 'JUMPING ONTO A UNIVERSE WITH ANOTHER BEGINNING…', warpPulse: k * 0.8, strainLevel: 0.3 + k * 0.5, metricText: 'GRAFTING…' };
    }
    const bendIn = this.axis(input, ['KeyC'], ['KeyZ']);
    this.bend = clamp(this.bend + bendIn * 0.8 * dt, 0, 1);
    this.t = clamp(this.t + move * SPEED * dt, RIDE_MIN, RIDE_MAX);
    // The upper branch bends with you
    for (let s = 0; s <= STEPS; s++) this.branchPoint(1, HOME_X + (s / STEPS) * (BRANCH_END - HOME_X), this.upperPts[s]);
    this.setLine(this.upperBranch, this.upperPts);
    this.upperCollapse.position.copy(this.upperPts[STEPS]);
    this.branchPoint(1, this.t, this.pos);
    const gap = this.graftGap();
    const atPlace = Math.abs(this.t - GRAFT_T) < 0.9;
    const canGraft = atPlace && gap < GRAFT_GAP;
    this.setLine(this.gapLine, [this.branchPoint(1, GRAFT_T, this.tmpA), this.foreignPoint(0.5, this.tmpB)]);
    (this.gapLine.material as THREE.LineBasicMaterial).color.setHex(gap < GRAFT_GAP ? 0x4ade80 : 0xffffff);
    (this.gapLine.material as THREE.LineBasicMaterial).opacity = gap < GRAFT_GAP ? 1 : 0.55;
    this.branchPoint(1, GRAFT_T, this.jumpRing.position);
    this.jumpRing.scale.setScalar(1 + Math.sin(t * 3) * 0.1);
    (this.jumpRing.material as THREE.MeshBasicMaterial).color.setHex(canGraft ? 0x4ade80 : 0x67e8f9);
    if (this.pressed(input, 'Space')) {
      if (canGraft) {
        this.graftAnim = 0.0001;
        this.graftFrom.copy(this.pos);
        this.ctx.audio.playPulse(659, 0.22, 'triangle');
      } else {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast(
          !atPlace ? 'TOO FAR FROM THE BLUE THREAD · RIDE TO THE GLOWING RING UNDER IT' : 'NOT TOUCHING YET · HOLD Z TO BEND YOUR BRANCH UP TO IT',
          2.2
        );
      }
    }
    const metric = `YOUR HOME UNIVERSE: EVERY BRANCH ENDS IN COLLAPSE\nGAP TO THE BLUE THREAD: ${gap.toFixed(2)}${gap < GRAFT_GAP ? ' ✓ TOUCHING' : ''}\nYOUR BRANCH BENT UP: ${Math.round(this.bend * 100)}%`;
    const prompt = canGraft
      ? 'SPACE · JUMP ONTO THE BLUE THREAD!'
      : atPlace
        ? 'HOLD Z · BEND YOUR BRANCH UP UNTIL IT TOUCHES THE BLUE THREAD'
        : this.t < GRAFT_T
          ? 'RIDE YOUR BRANCH (D) TO THE GLOWING RING UNDER THE BLUE THREAD'
          : 'BACK A LITTLE (A) · TO THE GLOWING RING UNDER THE BLUE THREAD';
    return { metricText: metric, centerPrompt: prompt, activePowers: [] };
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
    if (move !== 0) this.facing = move;
    // Move along the thread, but never into an empty gap cell
    let next = clamp(this.t + move * SPEED * dt, T3_MIN, T3_MAX);
    if (!this.solidAt(next)) {
      const c = this.cellAt(next);
      next = move > 0 ? GAP_FROM + c - 0.12 : GAP_FROM + c + 1.12;
      if (!this.solidAt(next)) next = this.t;
    }
    this.t = next;
    if (!this.solidAt(this.t)) {
      // The stone under you was unmade (by a friend): step back onto solid ground
      let l = this.t;
      while (!this.solidAt(l)) l -= 0.25;
      this.t = l;
    }
    let made = false;
    if (lock === 2 || lock === 3) {
      if (this.pressed(input, 'KeyQ')) made = this.makeStone();
      if (this.pressed(input, 'KeyE')) made = this.unmake() || made;
    }
    this.pos.set(this.t, 0.02, 0);
    // Scene
    for (let i = 0; i < CELLS; i++) {
      this.stoneMeshes[i].visible = this.stones[i];
      this.ghostCells[i].visible = !this.stones[i];
    }
    this.boulderMeshes.forEach((b, i) => {
      b.visible = !this.bouldersGone[i];
      b.children[0].rotation.y = t * 0.4 + i;
    });
    this.boulderLabel.visible = this.bouldersGone.some((g) => !g);
    this.gapLabel.visible = !this.stones.every(Boolean);
    this.pipGroup.position.set(this.pos.x, 0.85, 0.15);
    this.pips.forEach((p, i) => {
      const on = i < this.energy;
      (p.material as THREE.MeshBasicMaterial).color.setHex(on ? 0xfde047 : 0x475569);
      p.scale.setScalar(on ? 1 + Math.sin(t * 5 + i) * 0.12 : 0.8);
    });
    this.arrow.position.set(this.pos.x + this.facing * 0.72, 0.02, 0.1);
    this.arrow.rotation.z = this.facing > 0 ? -Math.PI / 2 : Math.PI / 2;
    if (this.burstT > 0) {
      this.burstT = Math.max(0, this.burstT - dt);
      this.burst.visible = this.burstT > 0;
      this.burst.scale.setScalar(0.3 + (0.6 - this.burstT) * 2.2);
      (this.burst.material as THREE.MeshBasicMaterial).opacity = this.burstT / 0.6;
    }
    this.goal.visible = lock === 2;
    this.goal.position.set(STAR_AT, 0.1, 0);
    this.goal.rotation.y = t * 2;
    this.ring.rotation.y = 0.55 + Math.sin(t * 0.8) * 0.12;
    const pipsText = '●'.repeat(this.energy) + '○'.repeat(E_MAX - this.energy);
    if (lock === 2) {
      if (this.t > STAR_AT - 0.2) {
        this.solve(2);
        return {};
      }
      const stonesMade = this.stones.filter(Boolean).length;
      const metric = `ENERGY ${pipsText}  ${this.energy} / ${E_MAX}\nSTEPPING STONES: ${stonesMade} / ${CELLS}  ·  1 ENERGY → 1 STONE`;
      return { metricText: metric, centerPrompt: this.gapPrompt(), activePowers: made ? ['matter'] : [] };
    }
    // Breakout: the ring of light
    const inRing = Math.abs(this.t - RING_AT) < 0.55;
    const k = this.holdToSolve(dt, input, inRing, 2.5, 3);
    this.ring.scale.setScalar(1 + k * 0.7 + Math.sin(t * 3) * 0.04);
    (this.ringDisc.material as THREE.MeshBasicMaterial).opacity = 0.12 + k * 0.6;
    this.focusGlow = Math.max(this.focusGlow, k);
    return {
      metricText: `ENERGY ${pipsText}  ${this.energy} / ${E_MAX}\nAHEAD: THE RING OF LIGHT, WHERE THE LAWS ARE WRITTEN`,
      centerPrompt: inRing ? (k > 0 ? 'THE LAWS ARE OPENING…' : 'HOLD SPACE · STEP THROUGH THE RING OF LIGHT') : 'SLIDE INTO THE RING OF LIGHT AT THE END (D)',
      warpPulse: k * 0.9,
      strainLevel: 0.12 + k * 0.6,
      activePowers: made ? ['matter'] : [],
    };
  }

  private gapPrompt(): string {
    const allMade = this.stones.every(Boolean);
    if (allMade || this.t > GAP_FROM + CELLS) return 'THE PATH IS READY · SLIDE ON TO THE GREEN STAR (D)';
    const b = this.nearBoulder();
    if (b >= 0) return this.energy >= E_MAX ? 'YOUR ENERGY IS FULL · GO MAKE STONES (D)' : 'E · TURN THE BOULDER INTO ENERGY (+2)';
    const front = this.frontCell();
    const adjacent = front >= 0 && Math.abs(this.t - this.frontEdge(front)) < 0.75;
    const bouldersLeft = this.bouldersGone.some((g) => !g);
    if (adjacent) {
      if (this.energy > 0) return 'Q · TURN 1 ENERGY INTO A STEPPING STONE';
      return bouldersLeft ? 'OUT OF ENERGY · GO BACK TO A BOULDER (A) AND PRESS E' : 'OUT OF ENERGY · PRESS E ON THE STONE BEHIND YOU TO TAKE IT BACK';
    }
    if (this.energy === 0) {
      if (bouldersLeft) return 'OUT OF ENERGY · GO BACK TO A BOULDER (A) AND PRESS E';
      return this.stoneToUnmake() >= 0 ? 'E · UNMAKE THE STONE BEHIND YOU (+1 ENERGY)' : 'OUT OF ENERGY · STAND ON A STONE AND PRESS E ON THE ONE BEHIND YOU';
    }
    if (this.facing < 0 && this.t > GAP_FROM - 0.5) return 'TURN AROUND (D) · FACE THE GAP';
    return this.t > GAP_FROM ? 'SLIDE TO THE END OF YOUR STONES (D)' : 'SLIDE TO THE EDGE OF THE GAP (D)';
  }

  private makeStone(): boolean {
    const front = this.frontCell();
    if (front < 0) {
      this.ctx.audio.playErrorThud();
      this.ctx.notifyCenterToast('NO GAP IN FRONT OF YOU · FACE THE GAP (A / D)', 2);
      return false;
    }
    if (Math.abs(this.t - this.frontEdge(front)) > 0.75) {
      this.ctx.audio.playErrorThud();
      this.ctx.notifyCenterToast('GO RIGHT UP TO THE EDGE OF THE GAP FIRST', 2);
      return false;
    }
    if (this.energy < 1) {
      this.ctx.audio.playErrorThud();
      this.ctx.notifyCenterToast(
        this.bouldersGone.some((g) => !g) ? 'NO ENERGY LEFT · PRESS E AT A BOULDER TO TURN IT INTO ENERGY' : 'NO ENERGY LEFT · PRESS E ON A STONE BEHIND YOU TO TAKE IT BACK',
        2.6
      );
      return false;
    }
    this.stones[front] = true;
    this.energy -= 1;
    this.ctx.audio.playPulse(523 + front * 66, 0.2, 'triangle');
    this.flash(GAP_FROM + front + 0.5, -0.17);
    return true;
  }

  private unmake(): boolean {
    const b = this.nearBoulder();
    if (b >= 0) {
      if (this.energy >= E_MAX) {
        this.ctx.notifyCenterToast('YOUR ENERGY IS FULL · USE IT FIRST (Q)', 2);
        return false;
      }
      this.bouldersGone[b] = true;
      this.energy = Math.min(E_MAX, this.energy + 2);
      this.ctx.audio.playPulse(392, 0.22, 'sine');
      this.ctx.notifyCenterToast('THE BOULDER BECOMES LIGHT · +2 ENERGY', 1.8);
      this.flash(BOULDERS[b], 0.48);
      return true;
    }
    const s = this.stoneToUnmake();
    if (s >= 0) {
      if (this.energy >= E_MAX) {
        this.ctx.notifyCenterToast('YOUR ENERGY IS FULL · USE IT FIRST (Q)', 2);
        return false;
      }
      this.stones[s] = false;
      this.energy = Math.min(E_MAX, this.energy + 1);
      this.ctx.audio.playPulse(440, 0.18, 'sine');
      this.flash(GAP_FROM + s + 0.5, -0.17);
      return true;
    }
    this.ctx.audio.playErrorThud();
    this.ctx.notifyCenterToast('NOTHING TO UNMAKE HERE · E WORKS AT A BOULDER OR A STONE BEHIND YOU', 2.4);
    return false;
  }

  private flash(x: number, y: number): void {
    this.burst.position.set(x, y, 0.1);
    this.burstT = 0.6;
    this.burst.visible = true;
  }

  protected stageShared(): SharedField[] {
    return [
      { key: 'bend', kind: 'any', get: () => r2(this.bend), set: (v) => (this.bend = Number(v)) },
      { key: 'grafted', kind: 'max', get: () => this.grafted, set: (v) => (this.grafted = this.grafted || Boolean(v)) },
      { key: 'chosen', kind: 'max', get: () => this.chosen, set: (v) => (this.chosen = this.chosen || Boolean(v)) },
      {
        key: 'seen',
        kind: 'max',
        get: () => this.seen.map(r2),
        set: (v) => (v as number[]).forEach((x, i) => (this.seen[i] = Math.max(this.seen[i] ?? SEED_X, Number(x)))),
      },
      { key: 'energy', kind: 'any', get: () => this.energy, set: (v) => (this.energy = clamp(Math.round(Number(v)), 0, E_MAX)) },
      ...this.stones.map(
        (_, i): SharedField => ({ key: `stone${i}`, kind: 'any', get: () => this.stones[i], set: (v) => (this.stones[i] = Boolean(v)) })
      ),
      {
        key: 'bouldersGone',
        kind: 'max',
        get: () => [...this.bouldersGone],
        set: (v) => (v as boolean[]).forEach((g, i) => (this.bouldersGone[i] = this.bouldersGone[i] || Boolean(g))),
      },
    ];
  }
}
