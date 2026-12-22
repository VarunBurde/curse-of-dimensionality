import * as THREE from 'three';
import { ChamberUpdateResult, InputState, PowerId, SharedField } from '../../core/types';
import {
  BELLS, DARK_EDGES, LANTERN_RADIUS, LANTERN_REACH, PILLARS, bellHit, crossEdges, cubeEdges, isDark, lanternAt, neighbours, simplexEdges, type Edge,
} from '../../core/FiveDirections';
import { isMyPart, partColourHex, partName, partOwner } from '../../core/TeamParts';
import { RHYTHM_WORDS, RhythmTaps, TaraMoment, TaraScene, playBellTap, playTaraRhythm, setBellRung, taraOnDay } from '../../core/TaraStory';
import { drawTaraScene } from '../../ui/TaraArt';
import { Polytope, crossCorners, cubeCorners, simplexCorners } from '../human/five/Polytope';
import { clamp01, glowMat, smooth, textSprite } from '../human/WorldKit';
import { BeingStage } from './BeingStage';

/**
 * 5D as a BEING · THE WHOLE OF IT. A human sees one slice of five directions; you see all five at once.
 *
 *  I    Thirty-two corners: walk the edges of a 5-cube to the far corner. Some of its 80 edges are dark, so the
 *       shortest way of five steps is shut.
 *  II   The straight path (Kaluza and Klein's idea, NOT PROVEN): a lantern going steadily round the curled
 *       direction. Only its shadow in the court bends.
 *  III  Only three perfect shapes: the simplex, the cube and the cross. Tell them apart by counting.
 *  IV   The bell across time: Brahmā's gift, and story. Tārā's whole life is one thread; ring on the night you left.
 *  BREAKOUT  A sixth direction: each of the 32 corners becomes two.
 */

const T_MIN = -6.8;
const T_MAX = 6.8;
const SPEED = 4.2;

const TARA_Y = -2.2;
const LEFT_AT = -6.3;
/** Anywhere left of this is still the night you left. */
const NIGHT_UNTIL = -6.0;
const TARA_LIFE = 80;
/** Her picture never slides further left than this (it would hide behind the HUD). */
const PIC_MIN_X = -5.4;
const PIC_W = 3.5;
const ART_W = 168;
const ART_H = 105;
const TARA_W = 512;
const TARA_PH = 320;
const TARA_H = 416;
const LIFE_LINES: Partial<Record<TaraScene, string>> = {
  gate: 'every evening she waits by the gate',
  sundial: 'she counts the days on the sundial',
  school: 'top of her class, drawing the stars',
  roof: 'a telescope on the roof, looking for you',
  observatory: 'an astronomer, still looking up',
  teacher: 'teaching children about the stars',
  mother: 'her children ask about the little bell',
  grandma: 'a grandmother, still clapping your rhythm',
};

const MOMENTS: [number, string][] = [
  [-6, 'DAWN'],
  [-4, 'MORNING'],
  [0, 'NOON'],
  [3, 'EVENING'],
  [5, 'FESTIVAL NIGHT'],
];

const AXES = ['X', 'Y', 'Z', 'W', 'V'];
const LIT = 0x7dd3fc, DIM = 0x566282, SHUT = 0xff5a7a, HOT = 0xfde68a, UP_Y = new THREE.Vector3(0, 1, 0);
const MID = new THREE.Vector3(-2.4, 0.4, 0);
/** II: the court's shadow below (half size), and the unrolled tube above it. */
const COURT = { x: -2, y: -4, k: 0.5 }, TUBE = { x: -6.6, y: 2.1, w: 8.6, h: 1.7 };
const FLY = 5, TRAIL = 240;
const NAMES = ['SIMPLEX', 'CUBE', 'CROSS'];

interface Shape {
  view: Polytope;
  edges: Edge[];
  corners: number;
  name: string;
  told: THREE.Sprite;
}

export class Being5D_Whole extends BeingStage {
  /** Along your own life, in the bell puzzle. */
  private t = 3;
  private at = new THREE.Vector3();

  // I
  private cube!: Polytope;
  private corner = 0;
  private axisPick = 0;
  private steps = 0;
  private slid = 1;
  private from = new THREE.Vector3();
  private readonly edges = cubeEdges(5);
  private star!: THREE.Mesh;
  /** The edge you are about to step along, drawn thick: gold if it is open, red if it is shut. */
  private bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8), glowMat(HOT));
  private along = new THREE.Vector3();

  // II
  private flight = new THREE.Group();
  private turns = 0;
  private flown = -1;
  private rung = [false, false, false];
  private bellRings: THREE.MeshBasicMaterial[] = [];
  private shadowTrail!: THREE.Line;
  private tubeTrail!: THREE.Points;
  private p = { x: 0, z: 0 };

  // III
  private shapes: Shape[] = [];
  private pick = 0;
  private spot = 0;
  private seen = 1;
  private named = [false, false, false];
  private guess = 0;

  // IV · the bell across time
  private taraGroup = new THREE.Group();
  private taraBead!: THREE.Mesh;
  private taraLink!: THREE.Line;
  private picLink!: THREE.Line;
  private pic = new THREE.Group();
  private ripple!: THREE.Mesh;
  private rippleAge = 9;
  private taraCanvas!: HTMLCanvasElement;
  private taraCtx!: CanvasRenderingContext2D;
  private taraTex!: THREE.CanvasTexture;
  private picMat!: THREE.MeshBasicMaterial;
  private taraKey = '';
  private taraClock = 0;
  private bellRang = false;
  private bellSolveAt = 0;
  private taps = new RhythmTaps();
  private lastTapAt = -99;
  private lastWrongAt = -99;
  constructor() {
    super(5);
  }

  protected build(): void {
    // Looking a little left of centre keeps everything to the right of the HUD's left column
    this.camPos.set(-2.4, 1.4, 15.5);
    this.camLook.set(-2.4, 0.3, 0);
    this.cube = new Polytope(cubeCorners(), this.edges, 4.4, LIT, 0.08);
    this.cube.group.position.copy(MID);
    this.root.add(this.cube.group);
    this.star = this.goalStar();
    this.root.add(this.bar);
    this.buildFlight();
    this.buildShapes();
    this.buildTara();
    // The marks along your own thread belong to the bell puzzle
    this.taraGroup.add(this.line([new THREE.Vector3(T_MIN - 0.4, 0, 0), new THREE.Vector3(T_MAX + 0.4, 0, 0)], 0xf5c451));
    for (const [x, name] of MOMENTS) {
      const s = textSprite(name, '#fde68a', 2.1);
      s.position.set(x, 0.8, 0);
      this.taraGroup.add(s);
    }
  }

  private buildFlight(): void {
    const g = this.flight, ring = (x: number, y: number, r: number, m: THREE.Material) => {
      const o = new THREE.Mesh(new THREE.TorusGeometry(r, 0.045, 8, 36), m);
      o.position.set(x, y, 0);
      g.add(o);
    };
    for (const b of BELLS) {
      const m = glowMat(0xffffff, 0.9) as THREE.MeshBasicMaterial;
      this.bellRings.push(m);
      ring(COURT.x + b.x * COURT.k, COURT.y - b.z * COURT.k, 0.28, m);
    }
    for (const q of PILLARS) {
      const o = new THREE.Mesh(new THREE.CircleGeometry(q.r * COURT.k, 24), glowMat(0x6b5b8a));
      o.position.set(COURT.x + q.x * COURT.k, COURT.y - q.z * COURT.k, 0);
      g.add(o);
    }
    ring(COURT.x, COURT.y, 0.16, glowMat(HOT));
    const { x, y, w, h } = TUBE;
    g.add(this.line([new THREE.Vector3(x, y, 0), new THREE.Vector3(x + w, y, 0)], 0xc4b5fd));
    g.add(this.line([new THREE.Vector3(x, y + h, 0), new THREE.Vector3(x + w, y + h, 0)], 0xc4b5fd));
    const note = (text: string, sub: string, nx: number, ny: number, wide: number) => {
      const s = textSprite(text, '#c4b5fd', wide, sub);
      s.position.set(nx, ny, 0);
      g.add(s);
    };
    note('THE HIDDEN CIRCLE, CUT OPEN', 'its top edge and bottom edge are the same line', x + w / 2, y + h + 0.6, 3.6);
    note('AN IDEA, NOT PROVEN', 'the shadow you would see in the court', COURT.x + 4.6, COURT.y + 1.2, 3.4);
    const strip = () => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 3), 3));
    this.shadowTrail = new THREE.Line(strip(), new THREE.LineBasicMaterial({ color: HOT }));
    this.tubeTrail = new THREE.Points(strip(), new THREE.PointsMaterial({ color: HOT, size: 0.07 }));
    this.shadowTrail.frustumCulled = this.tubeTrail.frustumCulled = false;
    this.shadowTrail.geometry.setDrawRange(0, 0);
    this.tubeTrail.geometry.setDrawRange(0, 0);
    g.add(this.shadowTrail, this.tubeTrail);
    this.root.add(g);
  }

  private buildShapes(): void {
    const all: [Polytope, Edge[], number, string][] = [
      [new Polytope(crossCorners(), crossEdges(5), 1.9, LIT, 0.08), crossEdges(5), 10, 'CROSS'],
      [new Polytope(simplexCorners(), simplexEdges(5), 1.9, LIT, 0.08), simplexEdges(5), 6, 'SIMPLEX'],
      [new Polytope(cubeCorners(), cubeEdges(5), 1.9, LIT, 0.07), cubeEdges(5), 32, 'CUBE'],
    ];
    all.forEach(([view, edges, corners, name], i) => {
      view.group.position.set(-6.8 + i * 4.4, 0.6, 0);
      const told = textSprite(name, '#86efac', 2.2, `${corners} corners`);
      told.position.set(-6.8 + i * 4.4, -2.1, 0);
      this.root.add(view.group, told);
      this.shapes.push({ view, edges, corners, name, told });
    });
  }

  private buildTara(): void {
    const g = this.taraGroup;
    // Her thread: a warm glowing line from the night you left to her old age
    const len = T_MAX + 0.4 - LEFT_AT;
    g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(LEFT_AT, TARA_Y, 0), new THREE.Vector3(T_MAX + 0.4, TARA_Y, 0)]), new THREE.LineBasicMaterial({ color: 0xf9a8d4 })));
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, len, 8), glowMat(0xf472b6, 0.55));
    tube.rotation.z = Math.PI / 2;
    tube.position.set(LEFT_AT + len / 2, TARA_Y, 0);
    g.add(tube);
    // Little ticks for her birthdays every ten years
    for (let y = 10; y < TARA_LIFE; y += 10) {
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.04), glowMat(0xf9a8d4, 0.7));
      tick.position.set(LEFT_AT + (y / TARA_LIFE) * (T_MAX - LEFT_AT), TARA_Y, 0);
      g.add(tick);
    }
    // The night you left: a bright knot where her thread begins, linked up to that moment on yours
    const knot = new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 0), glowMat(0xfde68a));
    knot.position.set(LEFT_AT, TARA_Y, 0);
    g.add(knot);
    const link = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(LEFT_AT, -0.25, 0), new THREE.Vector3(LEFT_AT, TARA_Y + 0.25, 0)]),
      new THREE.LineDashedMaterial({ color: 0xfde68a, dashSize: 0.12, gapSize: 0.1 })
    );
    link.computeLineDistances();
    g.add(link);
    const night = textSprite('THE NIGHT YOU LEFT', '#fde68a', 2.6);
    night.position.set(LEFT_AT + 0.3, -1.55, 0);
    g.add(night);
    const life = textSprite('TĀRĀ’S LIFE →', '#f9a8d4', 2.1);
    life.position.set(-2.6, TARA_Y + 0.5, 0);
    g.add(life);
    const old = textSprite('TĀRĀ, OLD', '#f9a8d4', 1.9);
    old.position.set(T_MAX - 0.3, TARA_Y + 0.5, 0);
    g.add(old);
    // Her moment that lines up with yours, and a dashed line from you down to it
    this.taraBead = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), glowMat(0xf472b6));
    g.add(this.taraBead);
    this.taraLink = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.3, 0), new THREE.Vector3(0, TARA_Y + 0.15, 0)]),
      new THREE.LineDashedMaterial({ color: 0xf9a8d4, dashSize: 0.1, gapSize: 0.1, transparent: true, opacity: 0.6 })
    );
    this.taraLink.computeLineDistances();
    g.add(this.taraLink);
    // A ring that spreads out from her moment when the bell rings
    this.ripple = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 8, 40), new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0, depthWrite: false }));
    this.ripple.visible = false;
    g.add(this.ripple);

    // Her picture at that moment, in a brass frame just below her thread
    this.taraCanvas = document.createElement('canvas');
    this.taraCanvas.width = TARA_W;
    this.taraCanvas.height = TARA_H;
    this.taraCtx = this.taraCanvas.getContext('2d')!;
    this.taraTex = new THREE.CanvasTexture(this.taraCanvas);
    this.taraTex.colorSpace = THREE.SRGBColorSpace;
    const ph = (PIC_W * TARA_H) / TARA_W;
    // (Dimmed: the being worlds bloom anything bright, and a daytime picture would turn white)
    this.picMat = new THREE.MeshBasicMaterial({ map: this.taraTex, toneMapped: false });
    const img = new THREE.Mesh(new THREE.PlaneGeometry(PIC_W, ph), this.picMat);
    const frameMat = glowMat(0xf5c451);
    frameMat.color.multiplyScalar(0.55);
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(PIC_W + 0.14, ph + 0.14), frameMat);
    frame.position.z = -0.02;
    img.position.y = frame.position.y = -ph / 2 - 0.08;
    this.pic.add(frame, img);
    g.add(this.pic);
    this.picLink = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, TARA_Y, 0), new THREE.Vector3(0, TARA_Y - 0.4, 0)]),
      new THREE.LineBasicMaterial({ color: 0xf5c451 })
    );
    g.add(this.picLink);
    this.root.add(g);
  }

  /** Tārā at this moment of yours: years after the night you left (0 all through that night). */
  private taraYears(t = this.t): number {
    if (t < NIGHT_UNTIL) return 0;
    return Math.max(0, Math.min(1, (t - LEFT_AT) / (T_MAX - LEFT_AT))) * TARA_LIFE;
  }

  private taraMoment(): TaraMoment {
    return taraOnDay(this.taraYears());
  }

  private taraDay(): string {
    if (this.t < NIGHT_UNTIL) return 'THE NIGHT YOU LEFT';
    const y = Math.max(1, Math.round(this.taraYears()));
    return `${y} YEAR${y === 1 ? '' : 'S'} AFTER YOU LEFT`;
  }

  /** Draw her picture (only when the moment or her mood changes, or ~10×/s to animate it). */
  private drawTara(dt: number, t: number): void {
    const night = this.t < NIGHT_UNTIL;
    const m = this.taraMoment();
    const day = this.taraDay();
    const key = `${m.age}|${m.scene}|${day}|${this.bellRang}`;
    this.taraClock -= dt;
    if (key === this.taraKey && this.taraClock > 0) return;
    this.taraKey = key;
    this.taraClock = 0.1;
    const c = this.taraCtx;
    c.setTransform(TARA_W / ART_W, 0, 0, TARA_PH / ART_H, 0, 0);
    drawTaraScene(c, ART_W, ART_H, m, { t, mood: night ? (this.bellRang ? 'happy' : 'sad') : undefined, ringing: night && this.bellRang });
    c.setTransform(1, 0, 0, 1, 0, 0);
    this.picMat.color.setScalar(m.night ? 0.9 : 0.5);
    c.fillStyle = '#0a0f1e';
    c.fillRect(0, TARA_PH, TARA_W, TARA_H - TARA_PH);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = night ? '#fde68a' : '#f1f5f9';
    c.font = 'bold 36px "Space Grotesk", sans-serif';
    c.fillText(`TĀRĀ, ${m.age} · ${day}`, TARA_W / 2, TARA_PH + 31, TARA_W - 20);
    c.fillStyle = night ? (this.bellRang ? '#fde047' : '#93c5fd') : '#cbd5e1';
    c.font = '29px "Space Grotesk", sans-serif';
    c.fillText(night ? (this.bellRang ? 'she hears your bell… and she smiles!' : 'she is crying in the dark, by the gate') : LIFE_LINES[m.scene] ?? '', TARA_W / 2, TARA_PH + 72, TARA_W - 20);
    this.taraTex.needsUpdate = true;
  }

  /** One tap of SPACE: the bell rings once. */
  private ringBell(): void {
    playBellTap(this.ctx.audio);
    this.rippleAge = 0;
    if (this.bellRang) return;
    const now = performance.now() / 1000;
    if (this.t >= NIGHT_UNTIL) {
      this.taps.clear();
      if (now - this.lastWrongAt > 2.6) {
        this.lastWrongAt = now;
        this.ctx.notifyCenterToast('SHE ISN’T SAD NOW · FIND THE NIGHT YOU LEFT (A)', 2.4);
      }
      return;
    }
    this.lastTapAt = now;
    if (this.taps.tap(now)) this.ringAcrossTime();
  }

  /** The rhythm reached her: she smiles, her bell answers, and the lock opens. */
  private ringAcrossTime(byFriend = false): void {
    if (this.bellRang) return;
    this.bellRang = true;
    this.taps.clear();
    this.taraKey = '';
    setBellRung();
    if (this.lockIndex !== 3) return;
    this.t = Math.min(this.t, NIGHT_UNTIL - 0.2); // she is seen on that night
    playTaraRhythm(this.ctx.audio, 0.6, 1318.5);
    this.bellSolveAt = this.elapsed + (byFriend ? 2.8 : 2.3);
    if (byFriend) this.ctx.notifyCenterToast('A FRIEND RANG THE BELL ACROSS TIME · TĀRĀ HEARD IT!', 2.4);
  }

  protected onLockStart(lock: number): void {
    if (lock === 0) this.paintCube();
    else if (lock === 2) this.choose(this.shapes.findIndex((_, i) => this.mine(i)));
    else if (lock === 3) {
      this.ctx.grantPower('time');
      // Start out on the right: Tārā, old. Her younger days are back along the thread.
      this.t = 3.5;
      this.taps.clear();
      // (A friend already rang it before you got here: it opens for you too)
      if (this.bellRang && this.bellSolveAt <= 0) this.bellSolveAt = this.elapsed + 2.3;
    } else if (lock === 4) for (let e = 0; e < this.edges.length * 2 + 32; e++) this.cube.paintEdge(e, LIT);
  }

  protected resetLockState(): void {
    if (this.lockIndex === 0) {
      this.corner = this.steps = 0;
      this.slid = 1;
      this.paintCube();
    } else if (this.lockIndex === 1) this.turns = 0;
    else if (this.lockIndex === 3 && !this.bellRang) {
      this.taps.clear();
      this.t = 3.5;
    }
  }

  /** In a team each player has their own directions, bells and shapes; alone they are all yours. */
  private mine(i: number): boolean {
    return isMyPart(i, this.team);
  }

  protected focus(): THREE.Vector3 {
    const at = this.at;
    switch (this.lockIndex) {
      case 0:
        return at.copy(this.cube.spots[this.corner]).add(MID).lerp(this.from, 1 - smooth(clamp01(this.slid)));
      case 1:
        lanternAt(this.turns, Math.max(0, this.flown), this.p);
        return at.set(COURT.x + this.p.x * COURT.k, COURT.y - this.p.z * COURT.k, 0);
      case 2:
        return at.copy(this.shapes[this.pick].view.spots[this.spot]).add(this.shapes[this.pick].view.group.position);
      case 3:
        return at.set(this.t, 0.02, 0);
      default:
        return at.copy(MID);
    }
  }

  usablePowers(): PowerId[] {
    return this.lockIndex === 3 ? ['time'] : [];
  }

  protected hints(): string[] {
    return [
      'Every step changes one of your five numbers. The straight way is shut, so once you will have to change a number and change it back. Seven steps is the fewest.',
      'No turns goes straight up. One turn makes a wide bend, two make a tight one, and minus turns bend to the left. Z / C chooses, SPACE sends.',
      'Go round the corners with E and count until you are back at the first. Six is the simplex, ten is the cross, thirty-two is the cube. Choose the name with W / S, then press SPACE.',
      'Below your thread runs Tārā’s. Hold A to slide all the way back to THE NIGHT YOU LEFT (her picture says so, and she is crying). Then tap SPACE in your rhythm: clap · clap-clap · (pause) · clap.',
      'Hold SPACE, and watch every corner.',
    ];
  }

  private momentName(t: number): string {
    let best = MOMENTS[0];
    for (const m of MOMENTS) if (Math.abs(m[0] - t) < Math.abs(best[0] - t)) best = m;
    return Math.abs(best[0] - t) < 0.9 ? best[1] : t < 0 ? 'BEFORE NOON' : 'AFTER NOON';
  }

  // ───────────── I · thirty-two corners ─────────────

  private paintCube(): void {
    const next = this.corner ^ (1 << this.axisPick);
    this.edges.forEach(([a, b], e) => {
      this.cube.paintEdge(e, isDark(a, b) ? SHUT : LIT);
    });
    (this.bar.material as THREE.MeshBasicMaterial).color.setHex(isDark(this.corner, next) ? 0xef4444 : HOT);
  }

  private goTo(corner: number): void {
    if (corner === this.corner) return;
    this.from.copy(this.focus());
    this.corner = corner;
    this.slid = 0;
    this.paintCube();
    this.ctx.audio.playPulse(392 + 40 * neighbours(this.edges, corner).filter((c) => c < corner).length, 0.14, 'triangle');
  }

  private walkCube(dt: number, input: InputState): [string, string] {
    this.slid += dt * 3;
    const turn = Number(this.pressed(input, 'KeyE') || this.pressed(input, 'KeyD')) - Number(this.pressed(input, 'KeyQ') || this.pressed(input, 'KeyA'));
    if (turn || !this.mine(this.axisPick)) {
      do this.axisPick = (this.axisPick + (turn || 1) + 5) % 5;
      while (!this.mine(this.axisPick));
      this.paintCube();
    }
    const next = this.corner ^ (1 << this.axisPick), dark = isDark(this.corner, next);
    if (this.pressed(input, 'Space')) {
      if (dark) this.ctx.audio.playErrorThud();
      else {
        this.steps++;
        this.goTo(next);
      }
    }
    if (this.corner === 31 && this.slid >= 1) this.solve(0);
    const five = (c: number) => AXES.map((_, b) => (c >> b) & 1).join(', ');
    return [`YOU ARE AT (${five(this.corner)}) · THE STAR IS AT (${five(31)})\nSTEPS ${this.steps} · THE FEWEST IS 7`, dark ? `THE EDGE ALONG ${AXES[this.axisPick]} IS SHUT · Q / E FOR ANOTHER` : `SPACE · STEP ALONG ${AXES[this.axisPick]}`];
  }

  // ───────────── II · the straight path ─────────────

  private fly(dt: number, input: InputState): [string, string] {
    const flying = this.flown >= 0;
    if (!flying) {
      const n = Number(this.pressed(input, 'KeyC') || this.pressed(input, 'KeyE')) - Number(this.pressed(input, 'KeyZ') || this.pressed(input, 'KeyQ'));
      if (n) this.turns = Math.max(-2, Math.min(2, this.turns + n));
      if (this.pressed(input, 'Space')) this.flown = 0;
    } else {
      this.flown += FLY * dt;
      const a = this.shadowTrail.geometry.getAttribute('position') as THREE.BufferAttribute, b = this.tubeTrail.geometry.getAttribute('position') as THREE.BufferAttribute;
      const n = Math.min(TRAIL, Math.ceil((this.flown / LANTERN_REACH) * TRAIL));
      for (let i = 0; i < n; i++) {
        const s = (i / TRAIL) * LANTERN_REACH, round = (this.turns * s) / LANTERN_RADIUS + 0.5;
        lanternAt(this.turns, s, this.p);
        a.setXYZ(i, COURT.x + this.p.x * COURT.k, COURT.y - this.p.z * COURT.k, 0);
        b.setXYZ(i, TUBE.x + (s / LANTERN_REACH) * TUBE.w, TUBE.y + (round - Math.floor(round)) * TUBE.h, 0);
      }
      a.needsUpdate = b.needsUpdate = true;
      this.shadowTrail.geometry.setDrawRange(0, n);
      this.tubeTrail.geometry.setDrawRange(0, n);
      lanternAt(this.turns, this.flown, this.p);
      const bell = bellHit(this.turns),
        there = bell >= 0 ? Math.hypot(this.p.x - BELLS[bell].x, this.p.z - BELLS[bell].z) < 0.35 : PILLARS.some((q) => Math.hypot(this.p.x - q.x, this.p.z - q.z) < q.r);
      if (there || this.flown >= LANTERN_REACH) {
        this.flown = -1;
        if (!there || bell < 0) this.ctx.notifyCenterToast('NO BELL THAT WAY', 1.4);
        // (With two players the third bell is for whoever gets there)
        else if (!this.mine(bell) && bell < this.team.size) this.ctx.notifyCenterToast(`THAT IS THE ${partName(bell, this.team)} BELL · FIND YOUR OWN`, 1.8);
        else {
          playBellTap(this.ctx.audio);
          this.rung[bell] = true;
        }
      }
    }
    if (this.rung.every(Boolean)) this.solve(1);
    const n = this.turns;
    return [`AN IDEA, NOT PROVEN\nTURNS ROUND THE HIDDEN CIRCLE: ${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)} · BELLS ${this.rung.filter(Boolean).length} / 3`, flying ? 'ABOVE, ITS PACE ROUND THE CIRCLE NEVER CHANGES · BELOW, ITS SHADOW' : 'Z / C · TURNS ROUND THE CIRCLE   SPACE · SEND'];
  }

  // ───────────── III · only three perfect shapes ─────────────

  private choose(i: number): void {
    this.pick = Math.max(0, i);
    this.spot = 0;
    this.seen = 1;
    this.paintShape();
  }

  private paintShape(): void {
    this.shapes.forEach((s, i) => {
      const near = i === this.pick ? neighbours(s.edges, this.spot) : [];
      for (let c = 0; c < s.corners; c++) s.view.paintCorner(c, i !== this.pick ? 0x64748b : c === this.spot ? 0xffffff : near.includes(c) ? HOT : LIT);
      s.edges.forEach(([a, b], e) => s.view.paintEdge(e, i === this.pick && (a === this.spot || b === this.spot) ? HOT : i === this.pick ? 0x3b6f8f : DIM));
    });
  }

  private count(input: InputState): [string, string] {
    const side = Number(this.pressed(input, 'KeyD')) - Number(this.pressed(input, 'KeyA')),
      round = Number(this.pressed(input, 'KeyE')) - Number(this.pressed(input, 'KeyQ')),
      word = Number(this.pressed(input, 'KeyS')) - Number(this.pressed(input, 'KeyW'));
    if (side) this.choose((this.pick + side + 3) % 3);
    const s = this.shapes[this.pick];
    if (round) {
      this.spot = (this.spot + round + s.corners) % s.corners;
      this.seen = Math.min(s.corners, Math.max(this.seen, round > 0 ? (this.spot || s.corners - 1) + 1 : 1 + ((s.corners - this.spot) % s.corners)));
      this.paintShape();
      this.ctx.audio.playPulse(440 + 12 * this.spot, 0.06, 'triangle');
    }
    if (word) this.guess = (this.guess + word + 3) % 3;
    const touches = neighbours(s.edges, this.spot).length;
    if (this.pressed(input, 'Space') && !this.named[this.pick]) {
      if (!this.mine(this.pick)) this.ctx.notifyCenterToast(`THAT ONE IS FOR ${partName(partOwner(this.pick, this.team), this.team)}`, 1.6);
      else if (NAMES[this.guess] === s.name) {
        this.named[this.pick] = true;
        this.ctx.audio.playPulse(784, 0.2, 'triangle');
      } else {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast(`NOT THAT ONE · SO FAR YOU HAVE COUNTED ${this.seen} CORNERS, EACH TOUCHING ${touches}`, 2.4);
      }
    }
    if (this.named.every(Boolean)) this.solve(2);
    return [
      `CORNERS COUNTED ${this.seen}${this.seen === s.corners ? ' (ALL OF THEM)' : '…'} · EACH TOUCHES ${touches} OTHERS\nSIMPLEX: 6, EACH TOUCHING ALL · CUBE: 2 × 2 × 2 × 2 × 2 · CROSS: 2 ON EACH OF 5 LINES`,
      this.named[this.pick] ? 'THAT ONE IS NAMED · A / D FOR ANOTHER' : `SPACE · CALL IT THE ${NAMES[this.guess]}   (W / S TO CHANGE)`,
    ];
  }

  // ───────────── per frame ─────────────

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const lock = this.lockIndex;
    let metric = '', prompt = '', warp = 0;
    this.focusGlow = 0.55;
    if (lock === 0) [metric, prompt] = this.walkCube(dt, input);
    else if (lock === 1) [metric, prompt] = this.fly(dt, input);
    else if (lock === 2) [metric, prompt] = this.count(input);
    else if (lock === 3) [metric, prompt] = this.bellTick(dt, t, input);
    else {
      const k = this.holdToSolve(dt, input, true, 2.6, 4);
      warp = k * 0.9;
      this.cube.split = smooth(k);
      metric = `CORNERS · ${k > 0.02 ? '32 × 2 = 64' : '32'}`;
      prompt = k > 0 ? 'EVERY CORNER IS BECOMING TWO…' : 'HOLD SPACE · OPEN A SIXTH DIRECTION';
    }

    const now = this.lockIndex;
    this.cube.group.visible = now === 0 || now === 4;
    if (this.cube.group.visible) this.cube.update(t * 0.18);
    this.star.visible = this.bar.visible = now === 0;
    if (now === 0) {
      const a = this.cube.spots[this.corner], b = this.cube.spots[this.corner ^ (1 << this.axisPick)];
      this.along.subVectors(b, a);
      this.bar.scale.y = Math.max(0.01, this.along.length());
      this.bar.quaternion.setFromUnitVectors(UP_Y, this.along.normalize());
      this.bar.position.addVectors(a, b).multiplyScalar(0.5).add(MID);
    }
    this.star.position.copy(this.cube.spots[31]).add(MID);
    this.star.rotation.y = t * 2;
    this.flight.visible = now === 1;
    this.bellRings.forEach((m, i) => {
      m.color.setHex(partColourHex(i, this.team));
      m.opacity = this.rung[i] ? 1 : 0.4;
    });
    this.shapes.forEach((s, i) => {
      s.view.group.visible = now === 2;
      s.told.visible = now === 2 && this.named[i];
      if (now === 2) s.view.update(t * 0.35);
    });
    this.taraGroup.visible = now === 3;
    if (now === 3) this.placeTara(dt, t);
    return { metricText: metric, centerPrompt: prompt, warpPulse: warp, strainLevel: 0.1 + warp * 0.6 };
  }

  private bellTick(dt: number, t: number, input: InputState): [string, string] {
    const move = this.axis(input, ['KeyA', 'ArrowLeft', 'KeyQ'], ['KeyD', 'ArrowRight', 'KeyE']);
    const now = performance.now() / 1000;
    if (!this.bellRang) this.t = Math.max(T_MIN, Math.min(T_MAX, this.t + move * SPEED * dt));
    const night = this.t < NIGHT_UNTIL;
    if (this.pressed(input, 'Space')) this.ringBell();
    // Four taps or more, then quiet, and it wasn't the rhythm: show it again
    if (!this.bellRang && this.taps.count() >= 4 && now - this.lastTapAt > 1.25) {
      this.taps.clear();
      this.ctx.notifyCenterToast(`NOT QUITE… TAP IT LIKE THIS: ${RHYTHM_WORDS}`, 3);
    }
    if (this.bellRang) {
      if (this.bellSolveAt > 0 && this.elapsed >= this.bellSolveAt) {
        this.bellSolveAt = 0;
        this.solve(3);
      }
    } else if (move !== 0) this.taps.clear();
    this.drawTara(dt, t);
    const n = now - this.lastTapAt < 1.6 ? Math.min(4, this.taps.count()) : 0;
    const m = this.taraMoment();
    return [
      `NOW · ${night ? 'THE NIGHT YOU LEFT' : this.momentName(this.t)}\nTĀRĀ AT THIS MOMENT: ${m.age} · ${this.taraDay()}`,
      this.bellRang
        ? 'SHE HEARD YOU! TĀRĀ IS SMILING ✦'
        : night
          ? n > 0
            ? `RINGING ${'●'.repeat(n)}${'○'.repeat(4 - n)} · ${RHYTHM_WORDS}`
            : `SHE IS CRYING… TAP SPACE IN YOUR RHYTHM: ${RHYTHM_WORDS}`
          : 'SLIDE BACK (A) ALONG TĀRĀ’S THREAD, TO THE NIGHT YOU LEFT',
    ];
  }

  /** Her bead, the dashed line down to it, her picture and the bell's ripple, at your moment. */
  private placeTara(dt: number, t: number): void {
    const x = Math.max(LEFT_AT, this.t);
    this.taraBead.position.set(x, TARA_Y, 0.02);
    const s = 1 + Math.sin(t * 3) * 0.12;
    this.taraBead.scale.setScalar(s);
    (this.taraBead.material as THREE.MeshBasicMaterial).color.setHex(this.bellRang ? 0xfde047 : 0xf472b6);
    this.setLine(this.taraLink, [new THREE.Vector3(this.t, -0.3, 0), new THREE.Vector3(x, TARA_Y + 0.15, 0)]);
    this.taraLink.computeLineDistances();
    const px = Math.max(PIC_MIN_X, this.t);
    this.pic.position.set(px, TARA_Y - 0.4, 0.05);
    this.setLine(this.picLink, [new THREE.Vector3(x, TARA_Y - 0.1, 0.04), new THREE.Vector3(px, TARA_Y - 0.42, 0.04)]);
    this.rippleAge += dt;
    const k = this.rippleAge / 1.1;
    this.ripple.visible = k < 1;
    if (k < 1) {
      this.ripple.position.set(x, TARA_Y, 0.03);
      this.ripple.scale.setScalar(0.3 + k * 1.6);
      (this.ripple.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - k);
    }
  }

  protected stageShared(): SharedField[] {
    const flags = (key: string, list: boolean[]): SharedField => ({
      key,
      kind: 'max',
      get: () => [...list],
      set: (v) => (v as boolean[]).forEach((on, i) => (list[i] ||= on)),
    });
    return [
      { key: 'corner', kind: 'any', get: () => this.corner, set: (v) => this.goTo(Number(v)) },
      flags('bells', this.rung),
      flags('named', this.named),
      // Tārā's bell: anyone can ring it
      {
        key: 'bellRung',
        kind: 'max',
        get: () => this.bellRang,
        set: (v) => {
          if (Boolean(v) && !this.bellRang) this.ringAcrossTime(true);
        },
      },
    ];
  }

  teamPart(): string | null {
    const own = <T>(list: T[]) => list.filter((_, i) => this.mine(i)).join(', ');
    switch (this.lockIndex) {
      case 0:
        return `You all share one corner. You can step along ${own(AXES)}.`;
      case 1:
        return `Ring the ${partName(this.team.rank, this.team)} bell.`;
      case 2:
        return `Count and name shape ${own(['1', '2', '3'])}.`;
      case 3:
        return 'Slide back to the night you left. Any of you can ring the bell in the rhythm.';
      default:
        return null;
    }
  }
}
