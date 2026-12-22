import * as THREE from 'three';
import { ChamberUpdateResult, InputState, PowerId, SharedField } from '../../core/types';
import { BeingStage } from './BeingStage';
import { BALL_R, Peel } from './nine/Peel';
import { CornerBall } from './nine/CornerBall';
import { PEEL_ROUNDS, REACH_ROUNDS } from '../../core/NineDirections';
import { isMyPart } from '../../core/TeamParts';
import { keepsTime } from '../human/Pushes';
import { glowMat, mat, textSprite } from '../human/WorldKit';
import { createLawFoldSurfaceMaterial } from '../../shaders/manifoldShaders';
import { COMET_YEARS, LONG_WAY_YEARS, setTaraChoice, taraOnDay } from '../../core/TaraStory';
import { drawTaraScene } from '../../ui/TaraArt';

/**
 * 9D as a BEING · THE LAW-FOLD. A silver plane that is a little universe of its own. In lock II two
 * of its laws are dials: how strong GRAVITY is (Q / E, −1 pulls up … +1 pulls down) and how much
 * SPACE BENDS (Z / C). Two big needles show them; the green part is where the puzzle wants them.
 *
 *  I    All peel: seeds fall evenly through a ball. With two directions they are everywhere; with
 *       nine, 92.5% of them are in its outer quarter. Hold your net where they are.
 *  II   Bend around the dark: a black hole blocks the straight path. Gravity near zero and space
 *       bent a lot make the path curve round it; glide along it (SPACE in the blue ring).
 *  III  The ball that touches the walls: balls fill a box's corners, and the one squeezed in the
 *       middle has radius √n − 1. Say how many directions it needs to reach the lamps: at nine it
 *       touches the box itself. Then it falls in on itself and becomes a star.
 *  IV   The slow star: your star shrinks into a tiny, very heavy one. A comet on a big orbit round
 *       it comes by once every 40 years. QUICK: glide into the ring by the heavy star and hold
 *       SPACE: near it your time runs slow (gravitational time dilation, which is real), so the
 *       comet races round its orbit in seconds… while 40 years pass outside, and at home. LONG:
 *       glide onto the dotted path and all the way round it to meet the comet where it is now.
 *       The first way finished is the one that counts (setTaraChoice).
 *  BREAKOUT  A tiny bright point: hold SPACE and shrink, smaller than small (9D → 10D).
 */

const SPEED = 4.5;
const X_MIN = -7.0;
const X_MAX = 7.8;
const Z_MIN = -4.2;
const Z_MAX = 4.2;
const PLANE_HALF_W = 8.5;
const PLANE_D = 10;
const G_RATE = 0.9;
const K_RATE = 1.0;
const K_MIN = -1.5;
const K_MAX = 1.5;
const WELL = 2.4;
const WELL_FALL = 0.06;
const HOVER = 0.55;

// Lock II
const RING2 = new THREE.Vector3(-5.8, 0, 0);
const GOAL2_X = 6;
const HOLE_R = 1.9;
const RIM_R = 3.25;
const BEND_AMP = 3.1;
const G_CLEAR = 0.35;
const K_CLEAR = 1.05;
const GLIDE_SECONDS = 2.6;
const PATH_N = 56;
const BEADS = 18;

// Lock III
/** The star floats above the plane (never down in the bent well, where the plane would hide it). */
const CLOUD_Y = 1.55;

// Lock IV: the slow star (it sits at the bottom of the well, where your star was)
const HEAVY_UP = 0.5;
const RING4 = new THREE.Vector3(0.95, 0, 1.45);
const RING4_R = 0.7;
/** The comet's orbit: an ellipse with the heavy star at one focus (closest 1.9, farthest 11.6). */
const ORB_Q = 1.9;
const ORB_FAR = 11.6;
/** The comet is now this far round its orbit, the long way (off the edge of the plane). */
const ORB_FRAC = 0.58;
const ORB_HOVER = 0.32;
const PATH_SPEED = 1.0;
const DILATE_S = 7;
const START4 = new THREE.Vector3(-5.2, 0, 1.2);
/** Tārā has been waiting this many years when you reach 9D (she is 38). */
const TARA_NOW = 31;

// Breakout
const POINT = new THREE.Vector3(6.6, 0, -0.6);

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const smooth = (x: number) => x * x * (3 - 2 * x);
const r2 = (v: number) => Math.round(v * 100) / 100;
const sgn = (v: number) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2);

function dotTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.4, 'rgba(255,255,255,0.75)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

interface Gauge {
  group: THREE.Group;
  needle: THREE.Group;
  /** Green zone of each lock (null: none). */
  zones: (THREE.Mesh | null)[];
  min: number;
  max: number;
}

type CometPhase = 'away' | 'coming' | 'here';

export class Being9D_LawFold extends BeingStage {
  // shared (co-op)
  private G = 1;
  private K = 0;
  private glided = false;
  private starMade = false;
  /** IV: years gone by outside (where the comet is) and which way it was caught (1 slow, 2 long). */
  private years = 0;
  private cometWay = 0;

  // this player only
  private p = new THREE.Vector3(0, 0, 0.6);
  private pos = new THREE.Vector3();
  private peel = new Peel();
  private corner = new CornerBall();
  /** How far out every net is, mine first (reused each frame). */
  private depths: number[] = [];
  private glideT = 0;
  private glideA = 0;
  private tmp = new THREE.Vector3();
  private pathPts: THREE.Vector3[] = [];
  private baseCamPos = new THREE.Vector3(-2.4, 13.5, 10.1);
  private baseCamLook = new THREE.Vector3(-2.4, 0.75, -0.5);
  private dot!: THREE.Texture;

  // scene
  private surface!: THREE.ShaderMaterial;
  private full!: THREE.Mesh;
  private g2 = new THREE.Group();
  private g4 = new THREE.Group();
  private gGauge!: Gauge;
  private kGauge!: Gauge;
  private hole!: THREE.Mesh;
  private rim!: THREE.Mesh;
  private holeLabel!: THREE.Sprite;
  private path!: THREE.Line;
  private beads: THREE.Mesh[] = [];
  private beadMat!: THREE.MeshBasicMaterial;
  private blueRing!: THREE.Mesh;
  private goalRing2!: THREE.Mesh;
  private goal2!: THREE.Mesh;
  private star = new THREE.Group();
  private starLabel!: THREE.Sprite;
  private point = new THREE.Group();
  private pointRings: THREE.Mesh[] = [];
  private pointHalo!: THREE.Sprite;

  // IV: the slow star
  private g5 = new THREE.Group();
  private heavy = new THREE.Group();
  private heavyIn = 0;
  private warpRings: { line: THREE.LineLoop; r: number }[] = [];
  private ring4!: THREE.Mesh;
  private startMark!: THREE.Mesh;
  private longLabel!: THREE.Sprite;
  private ringLabel!: THREE.Sprite;
  private orbitPts: THREE.Vector3[] = [];
  private orbitS: number[] = [];
  private orbitLen = 0;
  private pathLen = 0;
  private pathDots!: THREE.Points;
  private restDots!: THREE.Points;
  private pathDotS: number[] = [];
  private pathLit = -1;
  private comet = new THREE.Group();
  private cometTail = new THREE.Group();
  private cometLabel!: THREE.Sprite;
  private cometHalo!: THREE.Sprite;
  private clock!: THREE.Sprite;
  private clockCanvas!: HTMLCanvasElement;
  private clockTex!: THREE.CanvasTexture;
  private clockKey = '';
  private clockAt = 0;
  private stars: THREE.Object3D | null = null;
  private cometPhase: CometPhase = 'away';
  private comeT = 0;
  private comeFrom = 0;
  private hereT = 0;
  private riding = false;
  private onPath = false;
  private pathS = 0;
  private pathBest = 0;
  private waitSecs = 0;
  private dilating = 0;
  private outsideTime = 0;
  private posHeld = false;
  private starTick = 0;
  private starTock = 0;

  constructor() {
    super(9);
  }

  // ───────────── build ─────────────

  protected build(): void {
    this.camPos.copy(this.baseCamPos);
    this.camLook.copy(this.baseCamLook);
    this.dot = dotTexture();
    this.surface = createLawFoldSurfaceMaterial();
    const fullGeo = new THREE.PlaneGeometry(PLANE_HALF_W * 2, PLANE_D, 72, 44);
    fullGeo.rotateX(-Math.PI / 2);
    this.full = new THREE.Mesh(fullGeo, this.surface);
    this.root.add(this.full);
    const sun = new THREE.DirectionalLight(0x93c5fd, 1.6);
    sun.position.set(4, 14, 8);
    this.root.add(sun);
    this.buildHorizon();
    this.buildStar();
    this.buildPoint();
    this.buildSlowStar();
    this.gGauge = this.makeGauge(-4.7, 'GRAVITY', 'Q: less · E: more', '#7dd3fc', -1, 1, ['UP', 'DOWN'], [
      null,
      [-G_CLEAR, G_CLEAR],
      null,
      null,
    ]);
    this.kGauge = this.makeGauge(2.3, 'BEND SPACE', 'Z: less · C: more', '#c4b5fd', K_MIN, K_MAX, ['LESS', 'MORE'], [
      null,
      [K_CLEAR, K_MAX],
      null,
      null,
    ]);
    this.root.add(this.peel.group, this.corner.group, this.g2, this.g4, this.g5);
    this.stars = this.root.children.find((o) => o instanceof THREE.Points) ?? null;
  }

  private label(group: THREE.Object3D, text: string, css: string, x: number, y: number, z: number, w = 2.6, sub?: string): THREE.Sprite {
    const s = textSprite(text, css, w, sub);
    s.position.set(x, y, z);
    group.add(s);
    return s;
  }

  private flatRing(r: number, tube: number, color: number): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 48), glowMat(color));
    m.rotation.x = Math.PI / 2;
    return m;
  }

  private buildHorizon(): void {
    const g = this.g2;
    this.hole = new THREE.Mesh(new THREE.SphereGeometry(HOLE_R, 32, 20), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    this.rim = this.flatRing(RIM_R, 0.08, 0xff2a6d);
    this.holeLabel = this.label(g, 'BLACK HOLE', '#fda4af', 0, 0, -0.5, 2.6, 'light can’t cross inside the red ring');
    g.add(this.hole, this.rim);
    for (let i = 0; i <= PATH_N; i++) this.pathPts.push(new THREE.Vector3());
    this.path = this.line(this.pathPts, 0x38bdf8);
    g.add(this.path);
    this.beadMat = glowMat(0x38bdf8);
    const beadGeo = new THREE.SphereGeometry(0.11, 10, 8);
    for (let i = 0; i < BEADS; i++) {
      const b = new THREE.Mesh(beadGeo, this.beadMat);
      g.add(b);
      this.beads.push(b);
    }
    this.blueRing = this.flatRing(0.95, 0.1, 0x38bdf8);
    g.add(this.blueRing);
    this.goalRing2 = this.flatRing(0.8, 0.09, 0x34d399);
    g.add(this.goalRing2);
    this.goal2 = this.goalStar();
    g.add(this.goal2);
  }

  private buildStar(): void {
    // What the ball of light becomes when it has touched the walls
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 16), glowMat(0xfff3b0));
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, color: 0xfbbf24, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    halo.scale.setScalar(2.4);
    this.star.add(core, halo);
    this.starLabel = this.label(this.star, 'A NEW STAR!', '#fde047', 0, 1.9, 0, 2.6);
    this.star.visible = false;
    this.root.add(this.star);
  }

  private buildPoint(): void {
    const g = this.g4;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), glowMat(0xffffff));
    this.pointHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, color: 0xe0f2fe, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.pointHalo.scale.setScalar(0.9);
    this.point.add(core, this.pointHalo);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 6, 40), glowMat(0xbae6fd, 0.8));
      this.point.add(ring);
      this.pointRings.push(ring);
    }
    this.label(this.point, 'SMALLER THAN SMALL', '#e0f2fe', 0, 1.55, 0, 3);
    g.add(this.point);
  }

  /** IV: the heavy star, its ring, the comet and its dotted orbit (the long way round). */
  private buildSlowStar(): void {
    const g = this.g5;
    // The heavy star: tiny, white-blue, very dense
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 16), new THREE.MeshBasicMaterial({ color: 0xf0f9ff }));
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, color: 0xdbeafe, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.scale.setScalar(1.5);
    const outer = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, color: 0x60a5fa, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    outer.scale.setScalar(3.4);
    this.heavy.add(core, glow, outer);
    this.label(this.heavy, 'HEAVY STAR', '#e0f2fe', 0, 1.25, -0.5, 2.4, 'time runs slow near it');
    g.add(this.heavy);
    // Space sags around it: rings that dip toward the star
    for (const r of [0.55, 0.9, 1.3, 1.75]) {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < 48; i++) pts.push(new THREE.Vector3(Math.cos((i / 48) * Math.PI * 2) * r, 0, Math.sin((i / 48) * Math.PI * 2) * r));
      const line = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.85 }));
      this.warpRings.push({ line, r });
      g.add(line);
    }
    // The ring where you wait
    this.ring4 = this.flatRing(RING4_R, 0.07, 0x93c5fd);
    g.add(this.ring4);
    this.ringLabel = this.label(g, 'QUICK: WAIT HERE', '#bfdbfe', 0, 0, 0, 2.4, 'hold SPACE in the ring');

    // The comet's orbit, sampled by distance along it (from its closest pass, the long way round)
    const a = (ORB_Q + ORB_FAR) / 2;
    const c = a - ORB_Q;
    const b = Math.sqrt(a * a - c * c);
    const N = 900;
    let len = 0;
    for (let i = 0; i <= N; i++) {
      const t = Math.PI - (i / N) * Math.PI * 2;
      const p = new THREE.Vector3(c + a * Math.cos(t), 0, b * Math.sin(t));
      if (i > 0) len += p.distanceTo(this.orbitPts[i - 1]);
      this.orbitPts.push(p);
      this.orbitS.push(len);
    }
    this.orbitLen = len;
    this.pathLen = len * ORB_FRAC;
    // The long way: bright dots; the rest of the orbit (the comet's way): faint ones
    const dots: number[] = [];
    for (let s = 0; s <= this.pathLen; s += 0.42) {
      this.pathDotS.push(s);
      dots.push(0, 0, 0);
    }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3));
    dg.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(dots.length), 3));
    this.pathDots = new THREE.Points(dg, new THREE.PointsMaterial({ size: 0.24, map: this.dot, vertexColors: true, transparent: true, depthWrite: false }));
    this.pathDots.frustumCulled = false;
    g.add(this.pathDots);
    this.colourPath();
    const rest: THREE.Vector3[] = [];
    for (let s = this.pathLen + 0.6; s < this.orbitLen - 0.3; s += 0.6) rest.push(this.orbitAt(s, new THREE.Vector3()));
    const restDots = new THREE.Points(new THREE.BufferGeometry().setFromPoints(rest), new THREE.PointsMaterial({ size: 0.2, map: this.dot, color: 0x7dd3fc, transparent: true, opacity: 0.8, depthWrite: false }));
    restDots.frustumCulled = false;
    this.restDots = restDots;
    g.add(restDots);
    this.startMark = this.flatRing(0.42, 0.06, 0xfde68a);
    g.add(this.startMark);
    this.longLabel = this.label(g, 'LONG WAY ROUND', '#fde68a', 0, 0, 0, 2.4, 'glide onto the dotted path');

    // The comet: bright head, glow, a tail that always points away from the star
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshBasicMaterial({ color: 0xf0fdff }));
    this.cometHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.dot, color: 0x67e8f9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.cometHalo.scale.setScalar(1.2);
    const cone = (r: number, h: number, color: number, opacity: number) => {
      // ConeGeometry's point is at +Y; −90° about X sends it to −Z, then shift it back to z = 0
      const geo = new THREE.ConeGeometry(r, h, 16, 1, true);
      geo.rotateX(-Math.PI / 2);
      geo.translate(0, 0, h / 2);
      return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    };
    this.cometTail.add(cone(0.24, 2.4, 0x93e8ff, 0.35), cone(0.1, 1.6, 0xffffff, 0.5));
    this.comet.add(head, this.cometHalo, this.cometTail);
    this.cometLabel = this.label(this.comet, 'THE COMET', '#a5f3fc', 0, 0.95, 0, 2.4, 'back in 40 years');
    g.add(this.comet);

    // The big clock: outside's years against your seconds (and Tārā, at home)
    this.clockCanvas = document.createElement('canvas');
    this.clockCanvas.width = 1024;
    this.clockCanvas.height = 360;
    this.clockTex = new THREE.CanvasTexture(this.clockCanvas);
    this.clockTex.colorSpace = THREE.SRGBColorSpace;
    // (dimmed: this world blooms anything bright, and the numbers must stay readable)
    this.clock = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.clockTex, color: 0x8c929b, transparent: true, depthWrite: false, depthTest: false }));
    this.clock.scale.set(6, (6 * 360) / 1024, 1);
    this.clock.renderOrder = 30;
    this.clock.visible = false;
    g.add(this.clock);
  }

  /** A point on the comet's orbit, `s` along it from the closest pass (the long way round), on the plane. */
  private orbitAt(s: number, out: THREE.Vector3): THREE.Vector3 {
    const L = this.orbitLen;
    const q = ((s % L) + L) % L;
    let lo = 0;
    let hi = this.orbitS.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.orbitS[mid] <= q) lo = mid;
      else hi = mid;
    }
    const k = (q - this.orbitS[lo]) / Math.max(1e-6, this.orbitS[hi] - this.orbitS[lo]);
    out.lerpVectors(this.orbitPts[lo], this.orbitPts[hi], k);
    out.y = this.surfaceY(out.x, out.z) + ORB_HOVER;
    return out;
  }

  /** Where the comet is along the dotted path (it comes back along it as the years go by). */
  private cometS(): number {
    const u = clamp(this.years / COMET_YEARS, 0, 1);
    return this.pathLen * (1 - u * (0.35 + 0.65 * u));
  }

  private colourPath(): void {
    const best = Math.floor(this.pathBest / 0.42);
    if (best === this.pathLit) return;
    this.pathLit = best;
    const col = this.pathDots.geometry.getAttribute('color') as THREE.BufferAttribute;
    const lit = new THREE.Color(0xfde68a);
    const unlit = new THREE.Color(0xbae6fd);
    for (let i = 0; i < col.count; i++) {
      const cc = i <= best && this.pathBest > 0 ? lit : unlit;
      col.setXYZ(i, cc.r, cc.g, cc.b);
    }
    col.needsUpdate = true;
  }

  /** Someone's comet way has been decided (mine, or a friend's): the first one counts. */
  private setWay(v: number): void {
    if (this.cometWay !== 0 || v <= 0) return;
    this.cometWay = v;
    setTaraChoice(v === 1 ? 'slow' : 'long', v === 1 ? COMET_YEARS : Math.max(LONG_WAY_YEARS, Math.round(this.years)));
  }

  private startComing(): void {
    if (this.cometPhase !== 'away') return;
    this.cometPhase = 'coming';
    this.comeT = 0;
    this.comeFrom = this.cometS();
    this.ctx.audio.playBreakoutRiser(9);
  }

  /** A big dial with a needle; `zones` are the green parts, one per lock. */
  private makeGauge(x: number, name: string, sub: string, css: string, min: number, max: number, ends: [string, string], zones: ([number, number] | null)[]): Gauge {
    const group = new THREE.Group();
    const angle = (v: number) => Math.PI * (1 - (v - min) / (max - min));
    const plate = new THREE.Mesh(new THREE.CircleGeometry(1.75, 40, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x0b1020, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
    plate.position.y = -0.05;
    const arc = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.45, 48, 1, 0, Math.PI), glowMat(0x334155));
    arc.position.z = 0.01;
    group.add(plate, arc);
    const zoneMeshes = zones.map((z) => {
      if (!z) return null;
      const m = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.45, 24, 1, angle(z[1]), angle(z[0]) - angle(z[1])), glowMat(0x22c55e));
      m.position.z = 0.02;
      group.add(m);
      return m;
    });
    // A mark at zero
    const zero = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.5, 0.02), glowMat(0xe2e8f0));
    const a0 = angle(0);
    zero.position.set(Math.cos(a0) * 1.27, Math.sin(a0) * 1.27, 0.03);
    zero.rotation.z = a0 - Math.PI / 2;
    group.add(zero);
    const needle = new THREE.Group();
    const bar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.02), glowMat(0xffffff));
    bar.position.x = 0.75;
    const tip = new THREE.Mesh(new THREE.CircleGeometry(0.1, 12), glowMat(0xffffff));
    tip.position.x = 1.5;
    needle.add(bar, tip);
    needle.position.z = 0.05;
    const hub = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), glowMat(0xffffff));
    hub.position.z = 0.06;
    group.add(needle, hub);
    const lab = textSprite(name, css, 2.6, sub);
    lab.position.set(0, 2.15, 0.1);
    group.add(lab);
    const left = textSprite(ends[0], css, 1.8);
    left.position.set(-1.3, -0.32, 0.1);
    const right = textSprite(ends[1], css, 1.8);
    right.position.set(1.3, -0.32, 0.1);
    group.add(left, right);
    group.scale.setScalar(1.2);
    group.position.set(x, 0.55, -6.3);
    group.lookAt(this.baseCamPos);
    this.root.add(group);
    return { group, needle, zones: zoneMeshes, min, max };
  }

  private setGauge(g: Gauge, v: number, lock: number, t: number): void {
    g.needle.rotation.z = Math.PI * (1 - (v - g.min) / (g.max - g.min));
    g.zones.forEach((z, i) => {
      if (!z) return;
      z.visible = i === lock;
      const inZone = this.inZone(g, v, lock);
      (z.material as THREE.MeshBasicMaterial).color.setHex(inZone ? (Math.sin(t * 8) > 0 ? 0x4ade80 : 0x86efac) : 0x16a34a);
    });
  }

  private inZone(g: Gauge, v: number, lock: number): boolean {
    const z = lock !== 1 ? null : g === this.gGauge ? [-G_CLEAR, G_CLEAR] : [K_CLEAR, K_MAX];
    return !!z && v >= z[0] && v <= z[1];
  }

  // ───────────── laws ─────────────

  /** How much the plane is bent right now (flat for the two balls). */
  private shownK(): number {
    return this.lockIndex === 0 || this.lockIndex === 2 ? 0 : this.K;
  }

  private surfaceY(x: number, z: number): number {
    return -this.shownK() * WELL * Math.exp(-(x * x + z * z) * WELL_FALL);
  }

  private pathClear(): boolean {
    return Math.abs(this.G) < G_CLEAR && this.K > K_CLEAR;
  }

  /** The light path from the blue ring to the goal: it bows round the black hole as space bends. */
  private pathPoint(u: number, amp: number, captured: boolean, out: THREE.Vector3): THREE.Vector3 {
    const x = RING2.x + u * (GOAL2_X - RING2.x);
    const mid = -RING2.x / (GOAL2_X - RING2.x);
    const bump = captured ? Math.exp(-Math.pow((u - mid) / 0.17, 2)) : 0;
    const z = Math.sin(u * Math.PI) * amp * (1 - bump);
    return out.set(x, this.surfaceY(x, z) + 0.3 - bump * 1.4, z);
  }

  private pathAmp(): number {
    return Math.max(0, this.K) * BEND_AMP;
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    this.camPos.copy(this.baseCamPos);
    this.camLook.copy(this.baseCamLook);
    if (lock === 0) {
      this.ctx.grantPower('law');
      this.p.set(0, 0, 0.6);
    } else if (lock === 1) {
      this.glideT = 0;
      this.p.set(RING2.x, 0, RING2.z);
    } else if (lock === 2) {
      this.glideT = 0;
      this.G = 0.5;
      this.K = 0.6;
    } else if (lock === 3) {
      this.glideT = 0;
      this.heavyIn = 0;
      this.onPath = false;
      this.p.copy(START4);
    } else if (lock === 4) {
      // (Caught the comet out on its road, or a friend finished first: back onto the plane)
      this.riding = false;
      this.onPath = false;
      this.cometPhase = 'here';
      this.p.set(clamp(this.p.x, X_MIN, X_MAX), 0, clamp(this.p.z, Z_MIN, Z_MAX));
    }
  }

  protected resetLockState(): void {
    if (this.lockIndex === 0) {
      if (keepsTime(this.team)) this.peel.goTo(this.peel.round);
      this.p.set(0, 0, 0.6);
    } else if (this.lockIndex === 1) {
      this.G = 1;
      this.K = 0;
      this.glideT = 0;
      this.p.set(RING2.x, 0, RING2.z);
    } else if (this.lockIndex === 2) {
      this.corner.growT = -1;
    } else if (this.lockIndex === 3) {
      if (this.cometPhase !== 'away') return;
      // (Playing together the years are shared, and only go forward)
      if (this.teamSize <= 1) {
        this.years = 0;
        this.waitSecs = 0;
      }
      this.onPath = false;
      this.pathS = 0;
      this.pathBest = 0;
      this.p.copy(START4);
    } else {
      this.p.set(3.6, 0, 1.6);
    }
  }

  protected focus(): THREE.Vector3 {
    return this.pos;
  }

  usablePowers(): PowerId[] {
    return ['law'];
  }

  protected hints(): string[] {
    return [
      'With two directions, anywhere near the edge will do. With nine, glide out until your net lies against the rim itself, and stay there: more than nine seeds in ten fall in the outer quarter.',
      'Use Q / E to bring the gravity needle to the middle (near zero), and hold C to bend space a lot, until the blue path curves round the red ring and glows bright. Then stand in the blue ring and press SPACE.',
      'The ball’s radius is the square root of the number of directions, less one. Three directions reach the first lamps, four reach as far as the corner balls (√4 − 1 = 1), and nine touch the walls (√9 − 1 = 2).',
      'Two ways to catch the comet. QUICK: glide into the blue ring next to the heavy star and hold SPACE until 40 years have passed outside (you can let go and carry on later). LONG: glide onto the gold ring where the dotted path starts (just west of the heavy star) and keep gliding, all the way round, until you meet the comet.',
      'Walk east (D) to the tiny bright point and hold SPACE.',
    ];
  }

  /** Walk, but never into a place you can't be (the trench, the black hole). */
  private walk(dt: number, input: InputState, blocked: (x: number, z: number) => boolean): boolean {
    const dx = this.axis(input, ['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);
    const dz = this.axis(input, ['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']);
    if (dx === 0 && dz === 0) return false;
    const n = Math.hypot(dx, dz);
    const step = (SPEED * dt) / n;
    const nx = clamp(this.p.x + dx * step, X_MIN, X_MAX);
    if (!blocked(nx, this.p.z)) this.p.x = nx;
    const nz = clamp(this.p.z + dz * step, Z_MIN, Z_MAX);
    if (!blocked(this.p.x, nz)) this.p.z = nz;
    return true;
  }

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const lock = this.lockIndex;
    // The two laws (shared by everyone in the room)
    const dG = this.axis(input, ['KeyQ'], ['KeyE']);
    const dK = this.axis(input, ['KeyZ'], ['KeyC']);
    const busy = (lock === 1 && this.glideT > 0) || (lock === 3 && this.cometPhase !== 'away');
    const dials = !busy && lock !== 0 && lock !== 2;
    if (dials) {
      this.G = clamp(this.G + dG * G_RATE * dt, -1, 1);
      this.K = clamp(this.K + dK * K_RATE * dt, K_MIN, K_MAX);
    }
    const tuning = dials && (dG !== 0 || dK !== 0);
    this.peel.group.visible = lock === 0;
    this.corner.group.visible = lock === 2 && !this.starMade;
    this.gGauge.group.visible = this.kGauge.group.visible = lock === 1;
    this.g2.visible = lock === 1;
    this.g4.visible = lock === 4;
    this.g5.visible = lock === 3;
    const u = this.surface.uniforms;
    // (While you wait by the heavy star, everything outside runs fast)
    this.outsideTime += dt * 9 * this.dilating;
    u.uTime.value = t + this.outsideTime;
    u.uGravity.value = this.G;
    u.uCurvature.value = this.shownK();
    u.uFoldAngle.value = 0;
    this.setGauge(this.gGauge, this.G, lock, t);
    this.setGauge(this.kGauge, this.K, lock, t);
    this.focusGlow = tuning ? 0.85 : 0.55;

    let r: Partial<ChamberUpdateResult>;
    if (lock === 0) r = this.tickPeel(dt, t, input);
    else if (lock === 1) r = this.tickHorizon(dt, t, input);
    else if (lock === 2) r = this.tickCorner(dt, t, input);
    else if (lock === 3) r = this.tickSlowStar(dt, t, input);
    else r = this.tickPoint(dt, t, input);
    if (!busy && !this.posHeld) this.pos.set(this.p.x, this.surfaceY(this.p.x, this.p.z) + HOVER + Math.sin(t * 2.5) * 0.06, this.p.z);
    this.posHeld = false;
    // The star you made shines on… then (IV) shrinks into a tiny, very heavy star
    const shrink = lock === 3 ? clamp(1 - this.heavyIn / 1.1, 0, 1) : 1;
    this.star.visible = this.starMade && (lock === 2 || (lock === 3 && shrink > 0.02));
    if (this.star.visible) {
      this.star.position.set(0, CLOUD_Y + (this.surfaceY(0, 0) + HEAVY_UP - CLOUD_Y) * (1 - shrink), 0);
      this.star.scale.setScalar(Math.max(0.05, shrink));
      this.star.children[1].scale.setScalar(2.4 + Math.sin(t * 3) * 0.25);
      this.starLabel.visible = lock === 2;
    }
    const lawText =
      `GRAVITY ${sgn(this.G)} · ${this.G > 0.05 ? 'PULLS DOWN' : this.G < -0.05 ? 'PULLS UP' : 'ALMOST NONE'}${this.inZone(this.gGauge, this.G, lock) ? ' ✓ GREEN' : ''}\n` +
      `BEND SPACE ${sgn(this.K)} · ${Math.abs(this.K) < 0.1 ? 'FLAT' : this.K > 0 ? 'BENT' : 'BENT THE OTHER WAY'}${this.inZone(this.kGauge, this.K, lock) ? ' ✓ GREEN' : ''}`;
    return {
      ...r,
      metricText: lock === 1 ? lawText + '\n' + (r.metricText ?? '') : r.metricText,
      activePowers: tuning ? ['law'] : [],
    };
  }

  /** I: seeds come up all through the ball; a net at the right depth catches them. */
  private tickPeel(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const peel = this.peel;
    if (peel.done) {
      this.solve(0);
      return {};
    }
    this.walk(dt, input, (x, z) => Math.hypot(x, z) > BALL_R);
    const mine = Math.hypot(this.p.x, this.p.z) / BALL_R;
    this.depths.length = 0;
    this.depths.push(mine);
    for (const f of this.friends) this.depths.push(Math.min(1, Math.hypot(f.x, f.z) / BALL_R));
    const news = peel.update(dt, t, this.depths, this.team, keepsTime(this.team));
    if (news?.seed !== undefined) this.ctx.audio.playPulse(news.seed ? 523 + peel.count * 26 : 150, news.seed ? 0.12 : 0.05, news.seed ? 'triangle' : 'sine');
    if (news?.over === 'next') this.nextPeel(peel.round + 1);
    if (news?.over === 'again') {
      this.ctx.audio.playErrorThud();
      peel.goTo(peel.round);
    }
    const n = peel.spec.n;
    return {
      metricText: `${n} DIRECTIONS · CAUGHT ${peel.count} OF ${peel.spec.need} · BALL ${peel.round + 1} / ${PEEL_ROUNDS.length}`,
      centerPrompt: peel.clock < 0 ? `A BALL WITH ${n} DIRECTIONS` : undefined,
      strainLevel: 0.12,
    };
  }
  private nextPeel(round: number): void {
    if (round <= this.peel.round) return;
    this.peel.goTo(round);
    this.ctx.audio.playLockChime(1);
  }

  /** III: how many directions until the ball in the middle reaches the lamps? */
  private tickCorner(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    if (this.starMade) {
      this.solve(2);
      return {};
    }
    const c = this.corner, waits = c.growT < 0, dial = isMyPart(0, this.team), swell = isMyPart(1, this.team);
    if (waits && dial) {
      const by = this.pressed(input, 'KeyE') ? 1 : this.pressed(input, 'KeyQ') ? -1 : 0;
      if (by) {
        if (c.turn(by)) this.ctx.audio.playPulse(220 * Math.pow(2, c.n / 12), 0.1, 'triangle');
        else this.ctx.audio.playErrorThud();
      }
    }
    if (waits && swell && this.pressed(input, 'Space')) {
      c.goes++;
      c.go();
    }
    const news = c.update(dt, t);
    if (news?.step) this.ctx.audio.playPulse(196 * Math.pow(2, news.step / 6), 0.12, 'sine');
    if (news?.grown === 'over') this.ctx.audio.playImpact(0.8);
    if (news?.grown && news.grown !== 'right') this.ctx.audio.playErrorThud();
    if (news?.over === 'again') c.growT = -1;
    if (news?.over === 'next') this.nextCorner(c.round + 1);
    // You ride on its edge
    const a = this.team.rank * Math.PI, d = c.edge + 0.55;
    this.p.set(Math.cos(a) * d, 0, Math.sin(a) * d);
    const settled = c.growT > c.n * 0.16;
    return {
      metricText: `${c.n} DIRECTIONS · LAMPS ${Math.min(c.round + 1, REACH_ROUNDS.length)} / ${REACH_ROUNDS.length}`,
      centerPrompt: settled
        ? c.grown === 'right' ? (c.n === 9 ? 'IT TOUCHES THE WALLS' : 'IT REACHES THE LAMPS') : c.grown === 'short' ? 'TOO SMALL' : c.n > 9 ? 'IT BREAKS OUT OF ITS OWN BOX' : 'TOO BIG'
        : waits ? (dial && swell ? 'Q / E · HOW MANY DIRECTIONS? · SPACE LETS IT GROW' : dial ? 'Q / E · HOW MANY DIRECTIONS?' : swell ? 'SPACE · LET IT GROW' : 'HOW MANY DIRECTIONS WILL IT NEED?') : undefined,
      warpPulse: settled && c.grown === 'right' ? 0.25 : 0,
      strainLevel: 0.12 + c.r * 0.1,
    };
  }
  private nextCorner(round: number): void {
    if (round <= this.corner.round) return;
    this.corner.goTo(round);
    this.ctx.audio.playLockChime(1);
    if (this.corner.done) this.starMade = true;
  }

  private tickHorizon(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const clear = this.pathClear();
    const surf0 = this.surfaceY(0, 0);
    this.hole.position.set(0, surf0 + 0.9, 0);
    this.rim.position.set(0, this.surfaceY(RIM_R, 0) + 0.05, 0);
    this.rim.rotation.z = t * 0.5;
    this.holeLabel.position.set(0, surf0 + 0.9 + HOLE_R + 0.6, -0.4);
    this.blueRing.position.set(RING2.x, this.surfaceY(RING2.x, RING2.z) + 0.22, RING2.z);
    this.goalRing2.position.set(GOAL2_X, this.surfaceY(GOAL2_X, 0) + 0.22, 0);
    this.goal2.position.set(GOAL2_X, this.surfaceY(GOAL2_X, 0) + 1.0, 0);
    this.goal2.rotation.y = t * 2;
    // The path of light
    const gliding = this.glideT > 0;
    const amp = gliding ? this.glideA : this.pathAmp();
    const captured = !gliding && Math.abs(this.G) >= G_CLEAR;
    for (let i = 0; i <= PATH_N; i++) this.pathPoint(i / PATH_N, amp, captured, this.pathPts[i]);
    this.setLine(this.path, this.pathPts);
    const bright = clear || gliding;
    (this.path.material as THREE.LineBasicMaterial).color.setHex(bright ? 0xd1fae5 : 0x38bdf8);
    this.beadMat.color.setHex(bright ? 0x6ee7b7 : 0x38bdf8);
    const flow = (t * 0.12) % (1 / BEADS);
    this.beads.forEach((b, i) => {
      this.pathPoint(i / BEADS + flow, amp, captured, b.position);
      b.scale.setScalar(bright ? 1.3 : 1);
    });
    if (this.glided) {
      this.solve(1);
      return {};
    }
    if (gliding) {
      this.glideT += dt;
      const k = Math.min(1, this.glideT / GLIDE_SECONDS);
      this.pathPoint(smooth(k), amp, false, this.pos);
      this.pos.y += HOVER;
      this.p.set(this.pos.x, 0, this.pos.z);
      this.focusGlow = 1;
      if (k >= 1) this.glided = true;
      return { metricText: 'GLIDING ROUND THE BLACK HOLE…', centerPrompt: 'GLIDING ROUND THE BLACK HOLE ON BENT SPACE…', warpPulse: 0.15 + k * 0.25, strainLevel: 0.3 };
    }
    this.walk(dt, input, (x, z) => Math.hypot(x, z) < RIM_R + 0.25);
    const inRing = Math.hypot(this.p.x - RING2.x, this.p.z - RING2.z) < 1.0;
    const gWrong = Math.abs(this.G) >= G_CLEAR;
    const gFix = this.G > 0 ? 'GRAVITY TOO STRONG · HOLD Q: ITS NEEDLE TO THE MIDDLE' : 'GRAVITY PULLS UP · HOLD E: ITS NEEDLE TO THE MIDDLE';
    const kFix = 'NOT BENT ENOUGH · HOLD C UNTIL THE PATH CURVES ROUND THE RED RING';
    if (this.pressed(input, 'Space')) {
      if (!inRing) {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast('STAND IN THE BLUE RING FIRST', 1.8);
      } else if (!clear) {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast(gWrong ? 'THE BLACK HOLE PULLS THE PATH IN · ' + (this.G > 0 ? 'HOLD Q' : 'HOLD E') + ': GRAVITY TO THE MIDDLE' : 'THE PATH STILL CROSSES THE RED RING · HOLD C: BEND MORE', 2.6);
      } else {
        this.glideT = 0.0001;
        this.glideA = this.pathAmp();
        this.ctx.audio.playPulse(659, 0.22, 'triangle');
      }
    }
    const prompt = clear
      ? inRing
        ? 'SPACE · GLIDE ALONG THE CURVED PATH!'
        : 'THE PATH IS CLEAR! · GO BACK TO THE BLUE RING AND PRESS SPACE'
      : gWrong
        ? gFix
        : kFix;
    return {
      metricText: `THE PATH OF LIGHT: ${clear ? 'CLEAR OF THE BLACK HOLE ✓' : gWrong ? 'PULLED INTO THE BLACK HOLE' : 'CROSSES THE RED RING'}`,
      centerPrompt: prompt,
    };
  }

  /** IV · the slow star: wait in the ring (quick) or glide the dotted path round (long). */
  private tickSlowStar(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    this.heavyIn += dt;
    const hy = this.surfaceY(0, 0) + HEAVY_UP;
    this.heavy.position.set(0, hy, 0);
    this.heavy.scale.setScalar(Math.max(0.01, smooth(clamp((this.heavyIn - 0.5) / 0.8, 0, 1))) * (1 + Math.sin(t * 3) * 0.04));
    for (const w of this.warpRings) {
      w.line.position.y = this.surfaceY(w.r, 0) + 0.04 - 0.55 * Math.exp(-w.r * w.r * 0.7);
      w.line.rotation.y = t * 0.2 * (1 + 6 * this.dilating);
    }
    this.ring4.position.set(RING4.x, this.surfaceY(RING4.x, RING4.z) + 0.05, RING4.z);
    this.ring4.rotation.z = t * 0.8;
    this.ringLabel.position.set(RING4.x + 0.3, this.surfaceY(RING4.x, RING4.z) + 1.15, RING4.z + 0.5);
    const start = this.orbitAt(0, new THREE.Vector3());
    this.startMark.position.set(start.x, start.y - ORB_HOVER + 0.05, start.z);
    this.longLabel.position.set(start.x - 1.3, start.y + 0.9, start.z - 0.2);
    // The dotted orbit follows the bent plane
    const pa = this.pathDots.geometry.getAttribute('position') as THREE.BufferAttribute;
    this.pathDotS.forEach((s, i) => {
      this.orbitAt(s, this.tmp);
      pa.setXYZ(i, this.tmp.x, this.tmp.y, this.tmp.z);
    });
    pa.needsUpdate = true;
    const ra = this.restDots.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < ra.count; i++) {
      this.orbitAt(this.pathLen + 0.6 + i * 0.6, this.tmp);
      ra.setXYZ(i, this.tmp.x, this.tmp.y, this.tmp.z);
    }
    ra.needsUpdate = true;
    this.posHeld = true;

    // QUICK: wait in the ring. Your seconds; outside's years.
    const inRing = this.cometPhase === 'away' && !this.onPath && Math.hypot(this.p.x - RING4.x, this.p.z - RING4.z) < RING4_R;
    const holding = inRing && this.held(input, 'Space');
    if (holding && this.years < COMET_YEARS) {
      this.years = Math.min(COMET_YEARS, this.years + (COMET_YEARS / DILATE_S) * dt);
      this.waitSecs += dt;
      this.starTick -= dt;
      if (this.starTick <= 0) {
        this.starTick = 0.16;
        this.ctx.audio.playPulse(1400 + this.years * 6, 0.025, 'sine');
      }
      this.starTock -= dt;
      if (this.starTock <= 0) {
        this.starTock = 1;
        this.ctx.audio.playPulse(260, 0.09, 'triangle');
      }
    }
    this.dilating += ((holding ? 1 : 0) - this.dilating) * Math.min(1, dt * 4);
    if (this.years >= COMET_YEARS) this.setWay(1);
    if (this.stars) this.stars.rotation.y += dt * 1.6 * this.dilating;

    // Moving: free on the plane, or along the dotted path once you are on it
    if (this.cometPhase === 'away') {
      if (this.onPath) {
        const dx = this.axis(input, ['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);
        const dz = this.axis(input, ['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']);
        if (dx !== 0 || dz !== 0) {
          // Any push glides on round (the path turns a lot, and small hands hold one key). Only
          // right at the start does pushing back the way you came step you off again.
          const a = this.orbitAt(this.pathS, new THREE.Vector3());
          const b = this.orbitAt(this.pathS + 0.2, new THREE.Vector3());
          const tx = b.x - a.x;
          const tz = b.z - a.z;
          const dot = (dx * tx + dz * tz) / (Math.hypot(dx, dz) * Math.max(1e-6, Math.hypot(tx, tz)));
          const back = this.pathS < 1.2 && dot < -0.5;
          this.pathS = Math.min(this.pathLen, this.pathS + (back ? -1 : 1) * PATH_SPEED * dt);
        }
        if (this.pathS < 0) {
          this.onPath = false;
          this.p.set(start.x - 0.75, 0, start.z);
        }
        this.pathBest = Math.max(this.pathBest, this.pathS);
      } else {
        this.walk(dt, input, (x, z) => Math.hypot(x, z) < 0.55);
        if (Math.hypot(this.p.x - start.x, this.p.z - start.z) < 0.42) {
          this.onPath = true;
          this.pathS = 0;
          this.ctx.audio.playPulse(587, 0.2, 'triangle');
        }
      }
      // Met the comet out on its road? (If most of the forty years had already gone by, that counts as waiting)
      if (this.onPath && this.pathS >= this.cometS() - 0.4) {
        this.setWay(this.years >= COMET_YEARS / 2 ? 1 : 2);
        this.riding = true;
      }
      if (this.cometWay !== 0) this.startComing();
    }
    this.colourPath();

    // The comet: away, coming in (carrying you, if you caught it), or here
    const cp = this.tmp;
    if (this.cometPhase === 'away') this.orbitAt(this.cometS(), cp);
    else if (this.cometPhase === 'coming') {
      const secs = Math.max(0.8, this.comeFrom / 9);
      this.comeT = Math.min(1, this.comeT + dt / secs);
      this.orbitAt(this.comeFrom * (1 - smooth(this.comeT)), cp);
      if (this.comeT >= 1) {
        this.cometPhase = 'here';
        this.hereT = 0;
        if (this.riding) {
          this.riding = false;
          this.onPath = false;
          this.p.set(start.x - 0.75, 0, start.z);
        }
      }
    } else {
      this.orbitAt(0, cp);
      this.hereT += dt;
      if (this.hereT > 0.9) {
        this.solve(3);
        this.ctx.notifyCenterToast(this.cometWay === 2 ? '✦ YOU MET THE COMET · ONLY 2 YEARS PASSED AT HOME ✦' : '✦ THE COMET CAME · 40 YEARS PASSED OUTSIDE, AND AT HOME ✦', 3);
        return {};
      }
    }
    cp.y += 0.25 + Math.sin(t * 1.4) * 0.05;
    this.comet.position.copy(cp);
    this.cometTail.lookAt(cp.x * 2, cp.y, cp.z * 2);
    this.cometHalo.scale.setScalar(1.2 + Math.sin(t * 5) * 0.12 + (this.cometPhase !== 'away' ? 0.6 : 0));
    this.cometLabel.visible = this.cometPhase === 'away' && this.years < 1;
    // Where the being is
    if (this.onPath || this.riding) {
      this.orbitAt(this.riding ? this.comeFrom * (1 - smooth(this.comeT)) + 0.35 : this.pathS, this.pos);
      this.pos.y += HOVER - ORB_HOVER + 0.15 + Math.sin(t * 2.5) * 0.05;
      this.p.set(clamp(this.pos.x, X_MIN, X_MAX), 0, clamp(this.pos.z, Z_MIN, Z_MAX));
    } else this.pos.set(this.p.x, this.surfaceY(this.p.x, this.p.z) + HOVER + Math.sin(t * 2.5) * 0.06, this.p.z);
    this.focusGlow = Math.max(this.focusGlow, this.dilating, this.cometPhase !== 'away' ? 0.9 : 0);

    // The big clock, over the ring
    this.clock.visible = inRing || (this.cometPhase !== 'away' && this.cometWay === 1);
    if (this.clock.visible) {
      // (down and left of the star, clear of its glow and of the HUD's left column)
      this.clock.position.set(-4.0, Math.max(0.4, this.surfaceY(-4.0, 3.4) + 1.2), 3.4);
      const yrs = Math.floor(this.years);
      const secs = Math.round(this.waitSecs);
      const key = `${yrs}|${secs}`;
      if (key !== this.clockKey || t - this.clockAt > 0.5) {
        this.clockKey = key;
        this.clockAt = t;
        drawStarClock(this.clockCanvas, this.years, secs, t);
        this.clockTex.needsUpdate = true;
      }
    }

    const yrs = Math.floor(this.years);
    const secs = Math.round(this.waitSecs);
    let prompt: string;
    if (this.riding) prompt = 'YOU CAUGHT THE COMET! IT CARRIES YOU BACK…';
    else if (this.cometPhase !== 'away') prompt = this.cometWay === 1 ? 'FORTY YEARS HAVE PASSED OUTSIDE · HERE COMES THE COMET!' : 'HERE COMES THE COMET!';
    else if (inRing) {
      prompt = holding
        ? `OUTSIDE: ${yrs} YEARS · YOU: ${secs} SECOND${secs === 1 ? '' : 'S'}`
        : this.years > 0
          ? `PAUSED · OUTSIDE: ${yrs} YEARS · HOLD SPACE TO KEEP WAITING · TĀRĀ GROWS OLDER TOO`
          : 'HOLD SPACE TO WAIT · NEAR THE HEAVY STAR YOUR TIME RUNS SLOW · TĀRĀ’S DOESN’T';
    } else if (this.onPath) {
      const pct = Math.round((this.pathS / this.pathLen) * 100);
      prompt = `THE LONG WAY ROUND · ${pct}% · AT HOME ONLY ${((LONG_WAY_YEARS * pct) / 100).toFixed(1)} YEARS PASS · HOLD ANY ARROW TO GLIDE ON`;
    } else prompt = 'TWO WAYS: WAIT IN THE BLUE RING (QUICK… BUT TĀRĀ GROWS OLD) OR GLIDE THE DOTTED PATH ROUND (LONG)';
    return {
      metricText: `THE COMET: ${this.cometPhase !== 'away' ? 'HERE!' : `BACK IN ${Math.max(0, Math.ceil(COMET_YEARS - this.years))} YEARS`}\nTIME OUTSIDE ${yrs} OF 40 YEARS · YOURS ${secs} S`,
      centerPrompt: prompt,
      warpPulse: this.dilating * 0.1 + (this.cometPhase !== 'away' ? 0.2 : 0),
      strainLevel: 0.12 + this.dilating * 0.4,
    };
  }

  private tickPoint(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const py = this.surfaceY(POINT.x, POINT.z) + 0.75;
    this.point.position.set(POINT.x, py, POINT.z);
    this.walk(dt, input, () => false);
    const near = Math.hypot(this.p.x - POINT.x, this.p.z - POINT.z) < 1.1;
    const k = this.holdToSolve(dt, input, near, 2.5, 4);
    this.pointRings.forEach((ring, i) => {
      const s = 1 - ((t * 0.5 + i / 3) % 1);
      ring.scale.setScalar(0.1 + s * 1.1);
      ring.lookAt(this.ctx.camera.position);
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.2 + (1 - s) * 0.7;
    });
    this.pointHalo.scale.setScalar(0.9 + Math.sin(t * 6) * 0.2 + k * 1.5);
    // Shrinking: the camera dives toward the point as you hold
    this.tmp.set(POINT.x, py, POINT.z);
    this.camLook.lerpVectors(this.baseCamLook, this.tmp, smooth(k));
    this.tmp.set(POINT.x, py + 1.2, POINT.z + 1.4);
    this.camPos.lerpVectors(this.baseCamPos, this.tmp, smooth(k) * 0.92);
    this.focusGlow = Math.max(this.focusGlow, k);
    return {
      metricText: 'THE TINY BRIGHT POINT: SMALLER THAN AN ATOM',
      centerPrompt: near ? (k > 0 ? 'SHRINKING… SMALLER THAN SMALL…' : 'HOLD SPACE · SHRINK INTO THE TINY BRIGHT POINT') : 'WALK EAST (D) TO THE TINY BRIGHT POINT',
      warpPulse: k * 0.9,
      strainLevel: 0.12 + k * 0.6,
    };
  }

  clearSky(): boolean {
    return this.lockIndex === 0 || this.lockIndex === 2;
  }

  teamPart(): string | null {
    if (this.lockIndex === 0) return 'Each of you holds a thinner net. Two at the same depth catch no more than one.';
    if (this.lockIndex === 2) return isMyPart(0, this.team) ? 'You say how many directions (Q / E).' : isMyPart(1, this.team) ? 'You let the ball grow (SPACE), once you both agree.' : 'Work out the number, and say it.';
    return super.teamPart();
  }

  protected stageShared(): SharedField[] {
    return [
      { key: 'gravity', kind: 'any', get: () => r2(this.G), set: (v) => (this.G = clamp(Number(v), -1, 1)) },
      { key: 'bend', kind: 'any', get: () => r2(this.K), set: (v) => (this.K = clamp(Number(v), K_MIN, K_MAX)) },
      { key: 'peelRound', kind: 'max', get: () => this.peel.round, set: (v) => this.nextPeel(Number(v)) },
      {
        key: 'peel',
        kind: 'host',
        get: () => [this.peel.round, this.peel.caught, Math.round(this.peel.clock * 4) / 4],
        set: (v) => {
          const [round, caught, clock] = (v as number[]).map(Number);
          if (round !== this.peel.round) return;
          this.peel.caught = caught;
          if (Math.abs(this.peel.clock - clock) > 0.6) {
            this.peel.clock = clock;
            this.peel.catchUp();
          }
        },
      },
      { key: 'cornerRound', kind: 'max', get: () => this.corner.round, set: (v) => this.nextCorner(Number(v)) },
      { key: 'cornerN', kind: 'any', get: () => this.corner.n, set: (v) => (this.corner.n = Number(v)) },
      {
        key: 'cornerGo',
        kind: 'max',
        get: () => this.corner.goes,
        set: (v) => {
          if (Number(v) <= this.corner.goes) return;
          this.corner.goes = Number(v);
          this.corner.go();
        },
      },
      { key: 'glided', kind: 'max', get: () => this.glided, set: (v) => (this.glided = this.glided || Boolean(v)) },
      { key: 'starMade', kind: 'max', get: () => this.starMade, set: (v) => (this.starMade = this.starMade || Boolean(v)) },
      // IV: the years gone by outside (where the comet is), and which way the team caught it (first wins)
      { key: 'starYears', kind: 'max', get: () => Math.round(this.years * 10) / 10, set: (v) => (this.years = Math.min(COMET_YEARS, Math.max(this.years, Number(v)))) },
      { key: 'cometWay', kind: 'max', get: () => this.cometWay, set: (v) => this.setWay(Number(v)) },
    ];
  }
}

/** The slow star's clock: years outside (big), your seconds, and Tārā at home growing older. */
function drawStarClock(cv: HTMLCanvasElement, years: number, secs: number, t: number): void {
  const c = cv.getContext('2d')!;
  const W = cv.width;
  const H = cv.height;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, W, H);
  c.fillStyle = 'rgba(6,10,24,0.88)';
  c.beginPath();
  c.roundRect(8, 8, W - 16, H - 16, 36);
  c.fill();
  c.strokeStyle = '#93c5fd';
  c.lineWidth = 5;
  c.stroke();
  // Tārā, at home: her years pass too
  const m = taraOnDay(TARA_NOW + Math.min(COMET_YEARS, years));
  c.save();
  c.translate(34, 38);
  c.scale(300 / 168, 190 / 105);
  drawTaraScene(c, 168, 105, m, { t });
  c.restore();
  c.strokeStyle = '#f5c451';
  c.lineWidth = 4;
  c.strokeRect(34, 38, 300, 190);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#fde68a';
  c.font = 'bold 32px "Space Grotesk", sans-serif';
  c.fillText('TĀRĀ, AT HOME', 184, 272);
  c.textAlign = 'left';
  c.fillStyle = '#cbd5e1';
  c.font = 'bold 36px "Space Grotesk", sans-serif';
  c.fillText('OUTSIDE', 372, 70);
  c.fillStyle = '#ffffff';
  c.font = 'bold 104px "Space Grotesk", sans-serif';
  c.fillText(`${Math.floor(years)} YEARS`, 366, 152, W - 400);
  c.fillStyle = '#93c5fd';
  c.font = 'bold 50px "Space Grotesk", sans-serif';
  c.fillText(`YOU: ${secs} SECOND${secs === 1 ? '' : 'S'}`, 372, 236, W - 400);
  c.fillStyle = '#94a3b8';
  c.font = '28px "Space Grotesk", sans-serif';
  c.fillText('near the heavy star, your time runs slow', 372, 300, W - 400);
}
