import * as THREE from 'three';
import { ChamberUpdateResult, InputState, PowerId, SharedField } from '../../core/types';
import { BeingStage } from './BeingStage';
import { glowMat, mat, textSprite } from '../human/WorldKit';
import { RHYTHM_WORDS, RhythmTaps, TaraMoment, TaraScene, playBellTap, playTaraRhythm, setBellRung, taraOnDay } from '../../core/TaraStory';
import { drawTaraScene } from '../../ui/TaraArt';

/**
 * 5D as a BEING · THE LOOM OF TIME. Your whole life is one glowing thread, the past on the left
 * and the future on the right, and you can slide along it. Above and below run the threads of
 * other things: a clay vase, a mango tree, a hungry calf.
 *
 *  I    The whole vase: it broke at noon. Take it from a moment before noon and carry it on to the
 *       festival table (you don't mend it: you bring it from when it was whole).
 *  II   Tomorrow's mango: the tree only fruits in the future; the calf is hungry this morning.
 *  III  Your echo holds the switch: a gate along time stays open only while someone stands on the
 *       gold switch. Leave an echo of yourself there (T), or a friend can stand on it.
 *  IV   The bell across time: below your thread runs Tārā's, her whole life from the night you
 *       left. Slide to that night (she is crying) and ring her bell in your rhythm (SPACE taps).
 *  BREAKOUT  The road splits: at the end the thread frays into many (6D: branches).
 */

const T_MIN = -6.8;
const T_MAX = 6.8;
const SPEED = 4.2;
const ABOVE = 2.4;
const BELOW = -2.4;
const NOON = 0;
const FESTIVAL = 5;
const FRUIT_FROM = 2.3;
const CALF_AT = -4;
const SWITCH_AT = -1;
const GATE_AT = 2;
const GOAL_AT = 4.8;
const FRAY_AT = 5.4;
const NO_ECHO = -99;
/** IV: Tārā's thread, from the night you left (just before dawn) to her old age. */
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

export class Being5D_Loom extends BeingStage {
  private t = 3;
  private carryVase = false;
  private vaseHome = false;
  private carryMango = false;
  private calfFed = false;
  private echoT = NO_ECHO;

  private vaseGroup = new THREE.Group();
  private mangoGroup = new THREE.Group();
  private echoGroup = new THREE.Group();
  private frayGroup = new THREE.Group();
  private carried!: THREE.Mesh;
  private carriedMango!: THREE.Mesh;
  private table!: THREE.Group;
  private echoMesh!: THREE.Mesh;
  private switchRing!: THREE.Mesh;
  private gate!: THREE.Mesh;
  private goal!: THREE.Mesh;
  private calfLabel!: THREE.Sprite;
  private nowMarker!: THREE.Mesh;

  // ---- IV: the bell across time ----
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
    // Looking a little left of centre puts the whole thread to the right of the HUD's left column
    this.camPos.set(-2.4, 1.4, 15.5);
    this.camLook.set(-2.4, 0.3, 0);
    const r = this.root;
    // Your thread: the past is dimmer, the future brighter
    this.line([new THREE.Vector3(T_MIN - 0.4, 0, 0), new THREE.Vector3(T_MAX + 0.4, 0, 0)], 0xf5c451);
    for (const [x, name] of MOMENTS) {
      const tick = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.05), glowMat(0xfde68a, 0.8));
      tick.position.set(x, 0, 0);
      r.add(tick);
      const s = textSprite(name, '#fde68a', 2.1);
      s.position.set(x, -0.8, 0);
      r.add(s);
    }
    const past = textSprite('← THE PAST', '#c4b5fd', 1.9);
    past.position.set(-6.6, 0.85, 0);
    const future = textSprite('THE FUTURE →', '#c4b5fd', 1.9);
    future.position.set(6.6, 0.85, 0);
    r.add(past, future);
    // "Now": a soft ring under you
    this.nowMarker = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.32, 28), glowMat(0xffffff, 0.6));
    r.add(this.nowMarker);

    this.buildVase();
    this.buildMango();
    this.buildEcho();
    this.buildTara();
    this.buildFray();
    this.goal = this.goalStar();
  }

  private buildVase(): void {
    const g = this.vaseGroup;
    const whole = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(T_MIN, ABOVE, 0), new THREE.Vector3(NOON, ABOVE, 0)]),
      new THREE.LineBasicMaterial({ color: 0x60a5fa })
    );
    const broken = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(NOON, ABOVE, 0), new THREE.Vector3(T_MAX, ABOVE, 0)]),
      new THREE.LineDashedMaterial({ color: 0xf87171, dashSize: 0.25, gapSize: 0.18 })
    );
    broken.computeLineDistances();
    g.add(whole, broken);
    for (const x of [-6, -4, -2]) g.add(this.vase(x, ABOVE + 0.05, false));
    for (const x of [1.5, 3.5, 5.5]) g.add(this.vase(x, ABOVE + 0.05, true));
    const crack = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), glowMat(0xf87171, 0.95));
    crack.position.set(NOON, ABOVE, 0);
    g.add(crack);
    const label = textSprite('THE CLAY VASE', '#93c5fd', 2.6, 'whole until noon · broken after');
    label.position.set(-3, ABOVE + 1.05, 0);
    g.add(label);
    // The festival table, on your own thread
    this.table = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 0.6), mat(0xb45309));
    top.position.y = -0.42;
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), mat(0x92400e));
    leg.position.y = -0.72;
    this.table.add(top, leg);
    this.table.position.set(FESTIVAL, 0, 0.35);
    const tl = textSprite('FESTIVAL TABLE', '#fcd34d', 1.9);
    tl.position.set(0, -1.45, 0);
    this.table.add(tl);
    g.add(this.table);
    this.carried = this.vase(0, 0, false);
    this.carried.visible = false;
    this.root.add(this.carried);
    this.root.add(g);
  }

  private vase(x: number, y: number, broken: boolean): THREE.Mesh {
    const m = broken
      ? new THREE.Mesh(new THREE.TetrahedronGeometry(0.24, 0), mat(0xf97316, { emissive: 0x9a3412, emissiveIntensity: 0.9 }))
      : new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), glowMat(0xfb923c));
    if (!broken) m.scale.set(1, 1.25, 1);
    m.position.set(x, y + 0.25, 0);
    return m;
  }

  private buildMango(): void {
    const g = this.mangoGroup;
    const seg = (a: number, b: number, color: number) =>
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a, ABOVE, 0), new THREE.Vector3(b, ABOVE, 0)]), new THREE.LineBasicMaterial({ color })));
    seg(T_MIN, -3, 0x92400e);
    seg(-3, FRUIT_FROM, 0x86efac);
    seg(FRUIT_FROM, T_MAX, 0x22c55e);
    const seed = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), mat(0x78350f));
    seed.position.set(-5, ABOVE + 0.15, 0);
    const sapling = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.5, 8), mat(0x4ade80));
    sapling.position.set(-0.4, ABOVE + 0.3, 0);
    g.add(seed, sapling);
    for (const x of [3.4, 5.6]) {
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 0), mat(0x15803d));
      crown.position.set(x, ABOVE + 0.75, 0);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.5, 6), mat(0x78350f));
      trunk.position.set(x, ABOVE + 0.25, 0);
      g.add(crown, trunk);
      for (let k = 0; k < 3; k++) {
        const fruit = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), glowMat(0xfbbf24));
        fruit.position.set(x - 0.25 + k * 0.25, ABOVE + 0.55, 0.32);
        g.add(fruit);
      }
    }
    const tl = textSprite('THE MANGO TREE', '#86efac', 2.6, 'a seed now · mangoes later');
    tl.position.set(0, ABOVE + 1.35, 0);
    g.add(tl);
    // The hungry calf, this morning
    const calf = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.35), mat(0xe8dcc8));
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.3), mat(0xe8dcc8));
    head.position.set(0.45, 0.15, 0);
    calf.add(body, head);
    calf.position.set(CALF_AT, BELOW, 0);
    g.add(calf);
    this.calfLabel = textSprite('HUNGRY CALF', '#fde68a', 2.2, 'this morning');
    this.calfLabel.position.set(CALF_AT, BELOW - 0.85, 0);
    g.add(this.calfLabel);
    const link = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(CALF_AT, BELOW + 0.3, 0), new THREE.Vector3(CALF_AT, -0.25, 0)]),
      new THREE.LineDashedMaterial({ color: 0xfde68a, dashSize: 0.12, gapSize: 0.1 })
    );
    link.computeLineDistances();
    g.add(link);
    this.carriedMango = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), glowMat(0xfbbf24));
    this.carriedMango.visible = false;
    this.root.add(this.carriedMango);
    this.root.add(g);
  }

  private buildEcho(): void {
    const g = this.echoGroup;
    this.switchRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 10, 28), glowMat(0xf5c451));
    this.switchRing.position.set(SWITCH_AT, 0, 0);
    const sl = textSprite('GOLD SWITCH', '#fcd34d', 1.8, 'holds the gate open');
    sl.position.set(SWITCH_AT, 1.15, 0);
    this.gate = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.2, 0.5), new THREE.MeshBasicMaterial({ color: 0xff2a6d, transparent: true, opacity: 0.85 }));
    this.gate.position.set(GATE_AT, 0, 0);
    const gl = textSprite('THE GATE', '#fda4af', 1.5);
    gl.position.set(GATE_AT, 1.55, 0);
    this.echoMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), new THREE.MeshBasicMaterial({ color: 0xffd166, wireframe: true }));
    this.echoMesh.visible = false;
    g.add(this.switchRing, sl, this.gate, gl);
    this.root.add(g, this.echoMesh);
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

  private buildFray(): void {
    const g = this.frayGroup;
    const colours = [0x9d4edd, 0xf5c451, 0xff9f1c, 0x22d3ee, 0xf472b6];
    colours.forEach((c, i) => {
      const k = i - 2;
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 12; s++) {
        const u = s / 12;
        pts.push(new THREE.Vector3(FRAY_AT + u * 2.4, Math.sin(u * Math.PI * 0.5) * k * 0.9, -Math.abs(k) * u * 0.4));
      }
      g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: c })));
    });
    const fl = textSprite('THE ROAD SPLITS', '#e9d5ff', 2.2);
    fl.position.set(FRAY_AT + 1.2, 2.3, 0);
    g.add(fl);
    this.root.add(g);
  }

  protected onLockStart(lock: number): void {
    if (lock === 0) {
      this.ctx.grantPower('time');
      this.t = 3; // start in the evening, by the broken pieces
    } else if (lock === 1) {
      this.t = CALF_AT;
    } else if (lock === 2) {
      this.ctx.grantPower('echo');
      this.t = -4.5;
    } else if (lock === 3) {
      // Start out on the right: Tārā, old. Her younger days are back along the thread.
      this.t = Math.max(this.t, 3.5);
      this.taps.clear();
      // (A friend already rang it before you got here: it opens for you too)
      if (this.bellRang && this.bellSolveAt <= 0) this.bellSolveAt = this.elapsed + 2.3;
    }
    // (The breakout starts wherever you are: slide on to the end of your thread.)
  }

  protected resetLockState(): void {
    if (this.lockIndex === 0) {
      this.carryVase = false;
      this.t = 3;
    } else if (this.lockIndex === 1) {
      this.carryMango = false;
      this.t = CALF_AT;
    } else if (this.lockIndex === 2) {
      this.echoT = NO_ECHO;
      this.t = -4.5;
    } else if (this.lockIndex === 3) {
      if (!this.bellRang) {
        this.taps.clear();
        this.t = 3.5;
      }
    } else {
      this.t = 3.5;
    }
  }

  protected focus(): THREE.Vector3 {
    return new THREE.Vector3(this.t, 0.02, 0);
  }

  usablePowers(): PowerId[] {
    return this.lockIndex >= 2 ? ['time', 'echo'] : ['time'];
  }

  protected hints(): string[] {
    return [
      'The vase is only broken AFTER noon. Hold A to slide back before noon, press SPACE to take it while it is whole, then hold D to carry it forward to the festival table and press SPACE.',
      'There are no mangoes yet this morning. Hold D to slide forward until the tree has fruit, press SPACE to take one, then hold A to go back to the calf and press SPACE.',
      'Stand on the gold switch and press T: your echo stays there and holds the gate open. Then hold D to slide past the gate to the green star.',
      'Below your thread runs Tārā’s. Hold A to slide all the way back to THE NIGHT YOU LEFT (her picture says so, and she is crying). Then tap SPACE in your rhythm: clap · clap-clap · (pause) · clap.',
      'Hold D to the end of your thread where it frays, then hold SPACE.',
    ];
  }

  private momentName(t: number): string {
    let best = MOMENTS[0];
    for (const m of MOMENTS) if (Math.abs(m[0] - t) < Math.abs(best[0] - t)) best = m;
    return Math.abs(best[0] - t) < 0.9 ? best[1] : t < 0 ? 'BEFORE NOON' : 'AFTER NOON';
  }

  private gateOpen(): boolean {
    const sw = new THREE.Vector3(SWITCH_AT, 0, 0);
    return Math.abs(this.echoT - SWITCH_AT) < 0.6 || this.friendNear(sw, 0.9);
  }

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const move = this.axis(input, ['KeyA', 'ArrowLeft', 'KeyQ'], ['KeyD', 'ArrowRight', 'KeyE']);
    let next = Math.max(T_MIN, Math.min(T_MAX, this.t + move * SPEED * dt));
    const lock = this.lockIndex;
    let prompt: string | undefined;
    let metric = `NOW · ${this.momentName(this.t)}   (t = ${this.t.toFixed(1)})`;
    let warp = 0;
    this.focusGlow = move !== 0 ? 0.75 : 0.5;

    this.vaseGroup.visible = lock === 0;
    this.mangoGroup.visible = lock === 1;
    this.echoGroup.visible = lock === 2;
    this.frayGroup.visible = lock >= 4;
    this.taraGroup.visible = lock === 3;
    this.goal.visible = lock === 2;

    if (lock === 0) {
      if (this.vaseHome) this.solve(0);
      const atTable = Math.abs(this.t - FESTIVAL) < 0.8;
      if (this.pressed(input, 'Space')) {
        if (this.carryVase && atTable) {
          this.carryVase = false;
          this.vaseHome = true;
          this.ctx.audio.playPulse(784, 0.2, 'triangle');
        } else if (!this.carryVase) {
          if (this.t < NOON - 0.1) {
            this.carryVase = true;
            this.ctx.audio.playPulse(523, 0.16, 'triangle');
            this.ctx.notifyCenterToast('THE VASE, WHOLE, FROM THIS MOMENT · NOW CARRY IT FORWARD (D)', 2.2);
          } else {
            this.ctx.audio.playErrorThud();
            this.ctx.notifyCenterToast('AT THIS MOMENT THE VASE IS IN PIECES · SLIDE BACK BEFORE NOON (A)', 2.4);
          }
        }
      }
      metric += `\nTHE VASE AT THIS MOMENT: ${this.t < NOON ? 'WHOLE' : 'IN PIECES'}${this.carryVase ? ' · YOU ARE CARRYING IT WHOLE' : ''}`;
      prompt = this.carryVase
        ? atTable
          ? 'SPACE · PUT THE WHOLE VASE ON THE FESTIVAL TABLE'
          : 'CARRY IT FORWARD TO THE FESTIVAL TABLE (D)'
        : this.t < NOON - 0.1
          ? 'SPACE · TAKE THE VASE FROM THIS MOMENT (IT IS STILL WHOLE)'
          : 'THE VASE IS BROKEN HERE · SLIDE BACK BEFORE NOON (A)';
    } else if (lock === 1) {
      if (this.calfFed) this.solve(1);
      const atCalf = Math.abs(this.t - CALF_AT) < 0.8;
      if (this.pressed(input, 'Space')) {
        if (this.carryMango && atCalf) {
          this.carryMango = false;
          this.calfFed = true;
          this.ctx.audio.playPulse(659, 0.2, 'triangle');
        } else if (!this.carryMango) {
          if (this.t >= FRUIT_FROM) {
            this.carryMango = true;
            this.ctx.audio.playPulse(587, 0.16, 'triangle');
            this.ctx.notifyCenterToast('A MANGO FROM THE FUTURE! · NOW BACK TO THE CALF (A)', 2.2);
          } else {
            this.ctx.audio.playErrorThud();
            this.ctx.notifyCenterToast('NO MANGOES YET AT THIS MOMENT · SLIDE FORWARD (D)', 2.2);
          }
        }
      }
      const tree = this.t < -3 ? 'A SEED' : this.t < FRUIT_FROM ? 'A SAPLING' : 'A TREE FULL OF MANGOES';
      metric += `\nTHE MANGO TREE AT THIS MOMENT: ${tree}${this.carryMango ? ' · YOU HAVE A MANGO' : ''}`;
      prompt = this.carryMango
        ? atCalf
          ? 'SPACE · GIVE THE CALF TOMORROW’S MANGO'
          : 'BRING IT BACK TO THE HUNGRY CALF (A)'
        : this.t >= FRUIT_FROM
          ? 'SPACE · PICK A MANGO FROM THIS MOMENT'
          : 'NO FRUIT YET · SLIDE FORWARD TO WHEN THERE IS (D)';
    } else if (lock === 2) {
      const open = this.gateOpen();
      // You can't pass the gate's moment while it is shut
      if (!open && this.t <= GATE_AT - 0.35) next = Math.min(next, GATE_AT - 0.35);
      if (this.pressed(input, 'KeyT')) {
        this.echoT = this.t;
        this.ctx.audio.playPulse(523.25, 0.25, 'triangle');
        this.ctx.notifyCenterToast(Math.abs(this.t - SWITCH_AT) < 0.6 ? 'YOUR ECHO STANDS ON THE SWITCH · THE GATE OPENS!' : 'AN ECHO OF YOU STAYS HERE, IN THIS MOMENT', 2.2);
      }
      this.gate.visible = !open;
      this.switchRing.rotation.y = t * 1.6;
      this.goal.position.set(GOAL_AT, 0.05, 0);
      this.goal.rotation.y = t * 2;
      if (this.t > GOAL_AT - 0.2) this.solve(2);
      const onSwitch = Math.abs(this.t - SWITCH_AT) < 0.6;
      metric += `\nGOLD SWITCH: ${Math.abs(this.echoT - SWITCH_AT) < 0.6 ? 'HELD BY YOUR ECHO' : open ? 'HELD BY A FRIEND' : 'NOBODY ON IT'} · GATE ${open ? 'OPEN' : 'SHUT'}`;
      prompt = open
        ? 'THE GATE IS OPEN · SLIDE ON TO THE GREEN STAR (D)'
        : onSwitch
          ? 'T · LEAVE AN ECHO OF YOURSELF ON THE SWITCH'
          : this.t > SWITCH_AT
            ? 'THE GATE IS SHUT · GO BACK TO THE GOLD SWITCH (A)'
            : 'SLIDE TO THE GOLD SWITCH (D)';
    } else if (lock === 3) {
      const now = performance.now() / 1000;
      const night = this.t < NIGHT_UNTIL;
      if (this.pressed(input, 'Space')) this.ringBell();
      // Four taps or more, then quiet, and it wasn't the rhythm: show it again
      if (!this.bellRang && this.taps.count() >= 4 && now - this.lastTapAt > 1.25) {
        this.taps.clear();
        this.ctx.notifyCenterToast(`NOT QUITE… TAP IT LIKE THIS: ${RHYTHM_WORDS}`, 3);
      }
      if (this.bellRang) {
        next = this.t; // stay with her on that night until the lock opens
        if (this.bellSolveAt > 0 && this.elapsed >= this.bellSolveAt) {
          this.bellSolveAt = 0;
          this.solve(3);
        }
      } else if (move !== 0) this.taps.clear();
      this.drawTara(dt, t);
      const n = now - this.lastTapAt < 1.6 ? Math.min(4, this.taps.count()) : 0;
      const m = this.taraMoment();
      metric = `NOW · ${night ? 'THE NIGHT YOU LEFT' : this.momentName(this.t)}   (t = ${this.t.toFixed(1)})\nTĀRĀ AT THIS MOMENT: ${m.age} · ${this.taraDay()}`;
      prompt = this.bellRang
        ? 'SHE HEARD YOU! TĀRĀ IS SMILING ✦'
        : night
          ? n > 0
            ? `RINGING ${'●'.repeat(n)}${'○'.repeat(4 - n)} · ${RHYTHM_WORDS}`
            : `SHE IS CRYING… TAP SPACE IN YOUR RHYTHM: ${RHYTHM_WORDS}`
          : 'SLIDE BACK (A) ALONG TĀRĀ’S THREAD, TO THE NIGHT YOU LEFT';
    } else {
      const k = this.holdToSolve(dt, input, this.t > FRAY_AT - 0.2, 2.4, 4);
      warp = k * 0.9;
      prompt = this.t > FRAY_AT - 0.2 ? (k > 0 ? 'THE ROAD IS SPLITTING…' : 'HOLD SPACE · STEP ONTO THE ROAD WHERE TIME SPLITS') : 'SLIDE TO THE END OF YOUR THREAD, WHERE IT FRAYS (D)';
    }

    // (A puzzle solved this frame has already put you at the next one's start)
    if (this.lockIndex === lock) this.t = next;
    // Carried things float with you
    const at = this.focus();
    this.carried.visible = this.carryVase && lock === 0;
    this.carried.position.set(at.x, 0.75, 0.1);
    this.carriedMango.visible = this.carryMango && lock === 1;
    this.carriedMango.position.set(at.x, 0.7, 0.1);
    this.nowMarker.position.set(at.x, 0, -0.05);
    this.echoMesh.visible = this.echoT !== NO_ECHO && lock === 2;
    this.echoMesh.position.set(this.echoT, 0.05, 0);
    this.echoMesh.rotation.y = t * 3;
    if (lock === 3) this.placeTara(dt, t);
    return { metricText: metric, centerPrompt: prompt, warpPulse: warp, strainLevel: 0.1 + warp * 0.6, activePowers: move !== 0 ? ['time'] : [] };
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
    return [
      // Tārā's bell: anyone can ring it
      {
        key: 'bellRung',
        kind: 'max',
        get: () => this.bellRang,
        set: (v) => {
          if (Boolean(v) && !this.bellRang) this.ringAcrossTime(true);
        },
      },
      { key: 'vaseHome', kind: 'max', get: () => this.vaseHome, set: (v) => (this.vaseHome = this.vaseHome || Boolean(v)) },
      { key: 'calfFed', kind: 'max', get: () => this.calfFed, set: (v) => (this.calfFed = this.calfFed || Boolean(v)) },
      { key: 'echoT', kind: 'any', get: () => Math.round(this.echoT * 100) / 100, set: (v) => (this.echoT = Number(v)) },
    ];
  }
}
