import * as THREE from 'three';
import { ChamberUpdateResult, HigherView, InputState, SharedField } from '../../../core/types';
import { stageMeta } from '../../../core/StageMeta';
import { humanForm } from '../../../core/HumanForms';
import { TARA_RHYTHM } from '../../../core/TaraStory';
import { HumanStage } from '../HumanStage';
import { clamp01, glowMat, mat, slab, smooth, starField, textSprite, tree } from '../WorldKit';

/**
 * 0D as a HUMAN · THE TEMPLE OF BELLS. A small temple courtyard at night. In the middle floats
 * the bindu, a point with no size, right above Nārada's veena (he is only ever there as his veena).
 * A point can't be seen or walked round, only heard: so every puzzle here is about sound and time.
 *
 *  I    The wobble: Nārada's bell and yours ring together. Nearly the same note → a wobble
 *       ("beats", |f1 − f2| times a second). Hold Q / E at your bell until the wobble stops.
 *  II   Nārada's rhythm: the veena plays a few notes (its string glows), then you strike your
 *       bell (SPACE) with the same gaps. Three rounds; the last is Tārā's rhythm (paid off in 11D).
 *  III  The shaking pool: a wave keeps shaking the lotus pool. Slide your own wave earlier / later
 *       (Q / E) until it is exactly opposite (half a wave apart) and the water goes still.
 *  BREAKOUT  At the veena hold A and D together: its two notes pull apart, the point sinks onto the
 *       string and stretches into a long line (0D → 1D).
 */

/** Nārada's bell (Hz). Yours starts a few Hz above it. */
const NARADA_F = 330;
const TUNE_START = 5.5;
const TUNE_RANGE = 12;
/** Fewer wobbles a second than this counts as "still". */
const IN_TUNE = 0.4;
const HOLD_STILL = 2;

// Lock I & II: the bell frame (east of the bindu). You stand east of your bell, looking west:
// your bell in front, Nārada's to the right, the veena and the bindu beyond.
const BELL_X = 6;
const BELL_TOP = 3.05;
const MY_BELL_Z = 1.2;
const HIS_BELL_Z = -1.2;
const BELL_SPOT = new THREE.Vector3(8.1, 0, 1.2);
const BELL_REACH = 2.4;
const BELL_YAW = Math.PI / 2;

// Lock III: the lotus pool (west), seen from its west edge, looking east
const POOL = new THREE.Vector3(-6.4, 0, 0);
const POOL_R = 2.6;
const POOL_SPOT = new THREE.Vector3(-9.6, 0, 0);
const POOL_YAW = -Math.PI / 2;
const PHASE_START = 0.7;
/** The pool's wave: radians a second, and radians per metre (for the rings). */
const WAVE_W = 4.4;
const WAVE_K = 4.2;

// The veena (in the middle, lying east–west) and the bindu floating above its string
const VEENA = new THREE.Vector3(0, 0, -0.3);
const VEENA_SPOT = new THREE.Vector3(0, 0, 2.3);
const VEENA_REACH = 1.9;
const BINDU_Y = 2.05;
const STRING_Y = 1.13;
const STRING_X0 = -1.42;
const STRING_X1 = 1.2;
const STRETCH_SECONDS = 2.5;

/** Nārada's three rhythms (seconds from the first note). The last is Tārā's. */
const PATTERNS: number[][] = [[0, 0.55, 1.1], [0, 0.4, 0.8, 1.6], TARA_RHYTHM];
const NOTE_F = [392, 440, 494, 587];
const DOTS_Z = 1.6;
const DOT_SPAN = 3.2;

const WALL = 18;

type RhythmPhase = 'wait' | 'listen' | 'answer';

export class Human0D_Bells extends HumanStage {
  readonly meta = stageMeta(0, 'human');

  // ---- I: the wobble ----
  private myF = NARADA_F + TUNE_START;
  private tuneHold = 0;
  private toneClock = 0;
  private bellSwing = 0;
  private myBell = new THREE.Group();
  private hisBell = new THREE.Group();
  private myBellMat!: THREE.MeshStandardMaterial;
  private hisBellMat!: THREE.MeshStandardMaterial;
  private meter!: THREE.Mesh;
  private meterMat!: THREE.MeshBasicMaterial;
  private meterHalo!: THREE.Mesh;

  // ---- II: Nārada's rhythm ----
  private rhythmRound = 0;
  private rPhase: RhythmPhase = 'wait';
  private rStart = 0;
  private rPlayed = 0;
  private rTaps: number[] = [];
  /** The last answer (for colouring your dots): +1 right, −1 wrong, 0 none; and when. */
  private rVerdict = 0;
  private rVerdictAt = -9;
  private rShown: number[] = [];
  private noteAt: number[] = [];
  private hisDots: THREE.Mesh[] = [];
  private myDots: THREE.Mesh[] = [];
  private dotGuide!: THREE.Mesh;
  private stringGlow = 0;
  private ripples: { mesh: THREE.Mesh; age: number }[] = [];

  // ---- III: the shaking pool ----
  private phase = PHASE_START;
  private calmHold = 0;
  private ampShown = 1;
  private plopClock = 0;
  private waterMat!: THREE.ShaderMaterial;
  private lotus = new THREE.Group();
  private pads: THREE.Mesh[] = [];
  private paddle = new THREE.Group();
  private diagram!: { canvas: HTMLCanvasElement; c: CanvasRenderingContext2D; tex: THREE.CanvasTexture; sprite: THREE.Sprite };
  private diagramClock = 0;

  // ---- breakout: two notes make a line ----
  private stretch = 0;
  private stretching = false;
  private stretchClock = 0;
  private aHeld = false;
  private dHeld = false;
  private bindu = new THREE.Group();
  private binduCore!: THREE.Mesh;
  private binduGlow!: THREE.Sprite;
  private binduHalo!: THREE.Sprite;
  private binduRing!: THREE.Mesh;
  private stringMat!: THREE.MeshBasicMaterial;
  private stringHalo!: THREE.Mesh;
  private line!: THREE.Mesh;
  private lineMat!: THREE.MeshBasicMaterial;
  private veenaEnds: THREE.MeshStandardMaterial[] = [];

  // ---- the courtyard ----
  private flames: { s: THREE.Sprite; base: number; seed: number }[] = [];
  private lamps: { light: THREE.PointLight; base: number; seed: number }[] = [];
  private glowTex!: THREE.Texture;
  /** Turn the camera to face a station once per lock, when you arrive and stand still. */
  private assistYaw: number | null = null;
  private assistT = 0;
  private assistedLock = -1;

  protected sky() {
    return { top: 0x050a24, horizon: 0x2e2456, bottom: 0x0a0814, fog: 0x171032, fogNear: 34, fogFar: 120, sun: 0xc9d6ff, sunI: 1.25, amb: 0x9fb0e8, ambI: 0.75 };
  }

  protected startPose() {
    return { pos: new THREE.Vector3(0, 0, 12), yaw: 0 };
  }

  // ───────────── the world ─────────────

  protected build(): void {
    const r = this.root;
    this.glowTex = radialTexture();
    r.add(starField(700, 150, 0xffffff, 0.55));
    const moon = new THREE.Mesh(new THREE.SphereGeometry(5, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff4d6, fog: false }));
    moon.position.set(48, 58, -96);
    r.add(moon);
    const moonGlow = this.glowSprite(0xfff1c2, 34, 0.35);
    moonGlow.position.copy(moon.position);
    r.add(moonGlow);

    // The courtyard: warm sandstone, a darker inlaid path, a kolam round the middle
    r.add(slab(WALL * 2 + 2, WALL * 2 + 2, 0x8b7258, 0));
    this.floors.push({ rect: [-WALL, WALL, -WALL, WALL], y: 0 });
    const path = new THREE.Mesh(new THREE.PlaneGeometry(2.4, WALL * 2), mat(0x735d47));
    path.rotation.x = -Math.PI / 2;
    path.position.y = 0.01;
    path.receiveShadow = true;
    r.add(path);
    const cross = path.clone();
    cross.rotation.z = Math.PI / 2;
    r.add(cross);
    for (const [rad, op] of [[3.2, 0.32], [3.5, 0.18], [5.2, 0.16]] as [number, number][]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(rad - 0.05, rad + 0.05, 72), glowMat(0xfde68a, op));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(VEENA.x, 0.02, VEENA.z);
      r.add(ring);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const dot = new THREE.Mesh(new THREE.CircleGeometry(0.09, 10), glowMat(0xfff7e0, 0.55));
      dot.rotation.x = -Math.PI / 2;
      dot.position.set(VEENA.x + Math.cos(a) * 4.35, 0.025, VEENA.z + Math.sin(a) * 4.35);
      r.add(dot);
    }

    this.buildWalls();
    this.buildVeena();
    this.buildBindu();
    this.buildBells();
    this.buildPool();

    // Brass standing lamps (kuthuvilakku) by each station: the only real lights
    this.lamp(new THREE.Vector3(10.2, 0, -3.2));
    this.lamp(new THREE.Vector3(-10.4, 0, -2.8));
    this.lamp(new THREE.Vector3(-2.9, 0, 1.9));
    this.lamp(new THREE.Vector3(2.9, 0, 1.9));

    // Labels
    const binduSign = textSprite('THE BINDU', '#fde68a', 2.6, 'a point: no size at all');
    binduSign.position.set(VEENA.x, 3.3, VEENA.z);
    r.add(binduSign);
    const veenaSign = textSprite('NĀRADA’S VEENA', '#f5c451', 2.4);
    veenaSign.position.set(VEENA.x + 2.6, 1.95, VEENA.z - 0.4);
    r.add(veenaSign);
    const mine = textSprite('YOUR BELL', '#fdba74', 2.0);
    mine.position.set(BELL_X, BELL_TOP + 0.62, MY_BELL_Z);
    r.add(mine);
    const his = textSprite('NĀRADA’S BELL', '#fde68a', 2.0);
    his.position.set(BELL_X, BELL_TOP + 0.62, HIS_BELL_Z);
    r.add(his);
    const poolSign = textSprite('THE LOTUS POOL', '#7dd3fc', 2.4);
    poolSign.position.set(POOL.x, 1.5, POOL.z - POOL_R - 0.9);
    r.add(poolSign);
  }

  private buildWalls(): void {
    const r = this.root;
    const stone = mat(0x7d6650);
    const dark = mat(0x5e4b3a);
    const sides: [number, number, number, number][] = [
      [0, -WALL, WALL * 2, 0],
      [0, WALL, WALL * 2, 0],
      [-WALL, 0, WALL * 2, Math.PI / 2],
      [WALL, 0, WALL * 2, Math.PI / 2],
    ];
    for (const [x, z, len, ry] of sides) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(len + 0.6, 1.5, 0.6), stone);
      wall.position.set(x, 0.75, z);
      wall.rotation.y = ry;
      wall.castShadow = true;
      wall.receiveShadow = true;
      r.add(wall);
      const beam = new THREE.Mesh(new THREE.BoxGeometry(len + 1.2, 0.35, 1.3), dark);
      beam.position.set(x, 3.9, z);
      beam.rotation.y = ry;
      r.add(beam);
      const n = Math.round(len / 4);
      for (let i = 0; i <= n; i++) {
        const u = -len / 2 + (i / n) * len;
        const px = ry === 0 ? x + u : x;
        const pz = ry === 0 ? z : z + u;
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.8, 0.55), stone);
        pillar.position.set(px, 1.9, pz);
        pillar.castShadow = true;
        r.add(pillar);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.22, 0.8), dark);
        cap.position.set(px, 3.66, pz);
        r.add(cap);
        // A little oil lamp (diya) on the wall between pillars
        if (i < n) {
          const v = -len / 2 + ((i + 0.5) / n) * len;
          const fx = ry === 0 ? x + v : x;
          const fz = ry === 0 ? z : z + v;
          const diya = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.07, 0.08, 8), mat(0xa0522d));
          diya.position.set(fx, 1.54, fz);
          r.add(diya);
          this.flame(new THREE.Vector3(fx, 1.7, fz), 0.32);
        }
      }
      const half = len / 2 + 0.3;
      this.walls.push({ rect: ry === 0 ? [x - half, x + half, z - 0.3, z + 0.3] : [x - 0.3, x + 0.3, z - half, z + half] });
    }

    // The temple tower (gopuram) beyond the north wall, and palms outside
    const tower = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const w = 11 - i * 1.35;
      const tier = new THREE.Mesh(new THREE.BoxGeometry(w, 1.7, w * 0.55), mat(i % 2 ? 0x6e5a46 : 0x7d6853));
      tier.position.y = 0.85 + i * 1.7;
      tier.castShadow = true;
      tower.add(tier);
      for (let k = -1; k <= 1; k += 2) {
        const f = this.glowSprite(0xffb14a, 0.5, 0.9);
        f.position.set(k * (w / 2 - 0.4), 0.6 + i * 1.7, w * 0.28 + 0.05);
        tower.add(f);
      }
    }
    const kalash = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), mat(0xd4a017, { metalness: 0.7, roughness: 0.35 }));
    kalash.position.y = 7 * 1.7 + 0.4;
    tower.add(kalash);
    tower.position.set(0, 0, -WALL - 5.5);
    this.root.add(tower);
    for (const [x, z, h] of [[-24, -10, 7], [-26, 8, 8], [25, -6, 7.5], [23, 14, 6.5], [-14, 25, 7], [12, 26, 8]] as [number, number, number][]) {
      const t = tree(h, 0x1f3d2a, 0x3b2a1e, 'palm');
      t.position.set(x, 0, z);
      r.add(t);
    }
  }

  private buildVeena(): void {
    const g = new THREE.Group();
    g.position.copy(VEENA);
    this.root.add(g);
    const wood = mat(0x5a2d12, { roughness: 0.55 });
    const gold = mat(0xd4a017, { metalness: 0.75, roughness: 0.35 });
    // A carved stone altar, and two wooden cradles
    const altar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.42, 1.3), mat(0x6f5b49));
    altar.position.y = 0.21;
    altar.castShadow = true;
    altar.receiveShadow = true;
    g.add(altar);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.08, 1.4), gold);
    trim.position.y = 0.44;
    g.add(trim);
    for (const x of [-0.9, 0.95]) {
      const cradle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.7), wood);
      cradle.position.set(x, 0.66, 0);
      g.add(cradle);
    }
    // The big resonator (kudam), the neck with frets, the small gourd, the dragon head (yāḷi)
    const kudamMat = mat(0x6b3410, { roughness: 0.5, emissive: 0xffb347, emissiveIntensity: 0 });
    const kudam = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 14), kudamMat);
    kudam.scale.set(1.0, 0.85, 0.95);
    kudam.position.set(1.35, 0.95, 0);
    kudam.castShadow = true;
    g.add(kudam);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.03, 6, 28), gold);
    band.rotation.y = Math.PI / 2;
    band.position.copy(kudam.position);
    g.add(band);
    const neck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.22), wood);
    neck.position.set(-0.15, 1.0, 0);
    neck.castShadow = true;
    g.add(neck);
    for (let i = 0; i < 12; i++) {
      const fret = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.05, 0.24), gold);
      fret.position.set(0.85 - i * 0.17, 1.095, 0);
      g.add(fret);
    }
    const gourdMat = mat(0x7a4a1c, { roughness: 0.55, emissive: 0xffb347, emissiveIntensity: 0 });
    const gourd = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10), gourdMat);
    gourd.position.set(-0.95, 0.74, 0);
    g.add(gourd);
    const yaliNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.5, 8), wood);
    yaliNeck.position.set(-1.5, 1.18, 0);
    yaliNeck.rotation.z = 0.7;
    g.add(yaliNeck);
    const yali = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 6), gold);
    yali.position.set(-1.72, 1.36, 0);
    yali.rotation.z = Math.PI / 2 + 0.3;
    g.add(yali);
    this.veenaEnds = [kudamMat, gourdMat];
    // The strings: one bright (the note), three faint
    const len = STRING_X1 - STRING_X0;
    this.stringMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 6), this.stringMat);
    str.rotation.z = Math.PI / 2;
    str.position.set((STRING_X0 + STRING_X1) / 2, STRING_Y, 0);
    g.add(str);
    for (const dz of [-0.07, -0.035, 0.035]) {
      const s2 = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, len, 4), glowMat(0xcbd5e1, 0.5));
      s2.rotation.z = Math.PI / 2;
      s2.position.set((STRING_X0 + STRING_X1) / 2, STRING_Y - 0.01, dz);
      g.add(s2);
    }
    this.stringHalo = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, len, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.stringHalo.rotation.z = Math.PI / 2;
    this.stringHalo.position.copy(str.position);
    g.add(this.stringHalo);
    // The breakout line (grows out through the bindu, along the string)
    this.lineMat = new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.line = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 8, 1, true), this.lineMat);
    this.line.rotation.z = Math.PI / 2;
    this.line.position.set(0, STRING_Y, 0);
    this.line.visible = false;
    g.add(this.line);
    // Floor ripples: a ring runs out from the veena on each of Nārada's notes
    for (let i = 0; i < 5; i++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.0, 64), glowMat(0xfde68a, 0));
      m.rotation.x = -Math.PI / 2;
      m.position.set(VEENA.x, 0.05, VEENA.z);
      m.visible = false;
      this.root.add(m);
      this.ripples.push({ mesh: m, age: 9 });
    }
    // Can't walk into the altar (or the point above it)
    this.walls.push({ rect: [VEENA.x - 2.15, VEENA.x + 2.15, VEENA.z - 0.7, VEENA.z + 0.7] });
  }

  private buildBindu(): void {
    this.bindu.position.set(VEENA.x, BINDU_Y, VEENA.z);
    this.root.add(this.bindu);
    this.binduCore = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    this.binduGlow = this.glowSprite(0xfff3c4, 0.9, 0.95);
    this.binduHalo = this.glowSprite(0xfde68a, 2.6, 0.28);
    this.binduRing = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.008, 6, 48), glowMat(0xfde68a, 0.6));
    this.bindu.add(this.binduCore, this.binduGlow, this.binduHalo, this.binduRing);
  }

  private bellMesh(color: number): { pivot: THREE.Group; mat: THREE.MeshStandardMaterial } {
    const pivot = new THREE.Group();
    const m = mat(color, { metalness: 0.7, roughness: 0.32, side: THREE.DoubleSide, flatShading: false, emissive: color, emissiveIntensity: 0 });
    const profile = [
      [0.0, 0.0], [0.12, 0.0], [0.2, -0.05], [0.26, -0.18], [0.29, -0.42], [0.34, -0.66], [0.44, -0.84], [0.5, -0.92], [0.5, -0.96],
    ].map(([x, y]) => new THREE.Vector2(x * 1.1, y * 1.1));
    const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 28), m);
    body.position.y = -0.3;
    body.castShadow = true;
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.025, 6, 12), m);
    loop.position.y = -0.22;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 6), mat(0x3f3f46));
    rod.position.y = -0.11;
    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), mat(0x52525b));
    clapper.position.y = -1.22;
    pivot.add(body, loop, rod, clapper);
    return { pivot, mat: m };
  }

  private buildBells(): void {
    const r = this.root;
    const wood = mat(0x6b3f1f);
    const gold = mat(0xd4a017, { metalness: 0.7, roughness: 0.35 });
    for (const z of [-2.35, 2.35]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, BELL_TOP + 0.2, 0.3), wood);
      post.position.set(BELL_X, (BELL_TOP + 0.2) / 2, z);
      post.castShadow = true;
      r.add(post);
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), gold);
      knob.position.set(BELL_X, BELL_TOP + 0.36, z);
      r.add(knob);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 5.2), wood);
    beam.position.set(BELL_X, BELL_TOP, 0);
    beam.castShadow = true;
    r.add(beam);
    const mine = this.bellMesh(0xc2733a);
    this.myBell = mine.pivot;
    this.myBellMat = mine.mat;
    this.myBell.position.set(BELL_X, BELL_TOP - 0.13, MY_BELL_Z);
    const his = this.bellMesh(0xe0b03a);
    this.hisBell = his.pivot;
    this.hisBellMat = his.mat;
    this.hisBell.position.set(BELL_X, BELL_TOP - 0.13, HIS_BELL_Z);
    r.add(this.myBell, this.hisBell);
    this.walls.push({ rect: [BELL_X - 0.6, BELL_X + 0.6, -2.6, 2.6] });

    // The wobble meter: a ring between the two bells (faces you, east)
    this.meterMat = glowMat(0xf472b6, 0.95);
    this.meter = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.055, 10, 48), this.meterMat);
    this.meter.rotation.y = Math.PI / 2;
    this.meter.position.set(BELL_X + 0.15, 2.15, 0);
    r.add(this.meter);
    this.meterHalo = new THREE.Mesh(new THREE.CircleGeometry(0.4, 32), glowMat(0xf472b6, 0.18));
    this.meterHalo.rotation.y = Math.PI / 2;
    this.meterHalo.position.copy(this.meter.position);
    r.add(this.meterHalo);

    // Beat dots for Nārada's rhythm (gold: his notes · green: your strikes), placed by time
    this.dotGuide = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, DOT_SPAN + 0.4), glowMat(0xe2e8f0, 0.25));
    this.dotGuide.position.set(BELL_X + 0.2, 4.17, DOTS_Z - DOT_SPAN / 2);
    r.add(this.dotGuide);
    for (let i = 0; i < 4; i++) {
      const h = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), new THREE.MeshBasicMaterial({ color: 0xfacc15, fog: false }));
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), new THREE.MeshBasicMaterial({ color: 0x4ade80, fog: false }));
      h.visible = false;
      m.visible = false;
      r.add(h, m);
      this.hisDots.push(h);
      this.myDots.push(m);
    }
  }

  private buildPool(): void {
    const r = this.root;
    const g = new THREE.Group();
    g.position.copy(POOL);
    r.add(g);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(POOL_R + 0.12, 0.24, 8, 48), mat(0x9a8468));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.14;
    rim.receiveShadow = true;
    g.add(rim);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(POOL_R, POOL_R, 0.7, 40, 1, true), mat(0x4b3d30, { side: THREE.BackSide }));
    inner.position.y = -0.3;
    g.add(inner);
    const bottom = new THREE.Mesh(new THREE.CircleGeometry(POOL_R, 32), mat(0x0d2a33));
    bottom.rotation.x = -Math.PI / 2;
    bottom.position.y = -0.6;
    g.add(bottom);
    // The water: rings run out from the lotus, as tall as the two waves together
    this.waterMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: { uTime: { value: 0 }, uAmp: { value: 1 }, uShift: { value: 0 } },
      vertexShader: /* glsl */ `
        uniform float uTime; uniform float uAmp; uniform float uShift;
        varying float vH; varying float vR;
        void main() {
          float r = length(position.xy);
          vR = r;
          float h = uAmp * sin(r * ${WAVE_K.toFixed(2)} - uTime * ${WAVE_W.toFixed(2)} + uShift) * smoothstep(0.0, 0.5, r);
          vH = h;
          vec3 p = position;
          p.z += h * 0.07;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uAmp;
        varying float vH; varying float vR;
        void main() {
          vec3 deep = vec3(0.04, 0.18, 0.26);
          vec3 crest = vec3(0.55, 0.85, 1.0);
          float k = smoothstep(0.35, 1.0, vH);
          vec3 c = mix(deep, crest, k * 0.85);
          // A still pool is a mirror: a soft moonlit sheen
          c += vec3(0.10, 0.14, 0.22) * (1.0 - uAmp) * (0.6 + 0.4 * sin(vR * 2.0));
          gl_FragColor = vec4(c, 0.9);
        }`,
    });
    const water = new THREE.Mesh(new THREE.RingGeometry(0.02, POOL_R, 72, 26), this.waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.06;
    g.add(water);
    // The lotus in the middle, and lily pads
    for (let i = 0; i < 10; i++) {
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), mat(i < 5 ? 0xf9a8d4 : 0xf472b6, { emissive: 0x9d174d, emissiveIntensity: 0.25 }));
      const a = (i / 5) * Math.PI * 2 + (i >= 5 ? 0.6 : 0);
      const rr = i < 5 ? 0.24 : 0.14;
      petal.scale.set(0.55, 0.45, 1.25);
      petal.position.set(Math.cos(a) * rr, i < 5 ? 0.08 : 0.18, Math.sin(a) * rr);
      petal.rotation.y = -a + Math.PI / 2;
      petal.rotation.x = i < 5 ? -0.5 : -0.9;
      this.lotus.add(petal);
    }
    const heart = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mat(0xfde047, { emissive: 0xca8a04, emissiveIntensity: 0.5 }));
    heart.position.y = 0.2;
    this.lotus.add(heart);
    const leaf = new THREE.Mesh(new THREE.CircleGeometry(0.55, 18, 0.3, Math.PI * 2 - 0.3), mat(0x2f7d32, { side: THREE.DoubleSide }));
    leaf.rotation.x = -Math.PI / 2;
    leaf.position.y = 0.01;
    this.lotus.add(leaf);
    g.add(this.lotus);
    for (const [x, z, s] of [[1.4, 0.8, 0.4], [-1.2, -1.1, 0.35], [0.6, -1.6, 0.3], [-1.5, 0.9, 0.32]] as [number, number, number][]) {
      const pad = new THREE.Mesh(new THREE.CircleGeometry(s, 14, 0.4, Math.PI * 2 - 0.4), mat(0x3f8f4a, { side: THREE.DoubleSide }));
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(x, 0.08, z);
      g.add(pad);
      this.pads.push(pad);
    }
    // Your wave-maker: a brass paddle at your edge of the pool (it dips in YOUR timing)
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.9, 8), mat(0x6b3f1f));
    post.position.set(-POOL_R + 0.15, 0.45, 1.05);
    g.add(post);
    this.paddle.position.set(-POOL_R + 0.15, 0.85, 1.05);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.06), mat(0xd4a017, { metalness: 0.7, roughness: 0.35 }));
    arm.position.x = 0.55;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.4), mat(0xd4a017, { metalness: 0.7, roughness: 0.35, emissive: 0x38bdf8, emissiveIntensity: 0.25 }));
    blade.position.set(1.1, -0.25, 0);
    this.paddle.add(arm, blade);
    g.add(this.paddle);
    this.walls.push({ rect: [POOL.x - POOL_R - 0.25, POOL.x + POOL_R + 0.25, POOL.z - POOL_R - 0.25, POOL.z + POOL_R + 0.25] });

    // A floating picture of the two waves (gold: the pool's · blue: yours · white: together)
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 300;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
    sprite.scale.set(3.6, 3.6 * (300 / 512), 1);
    sprite.position.set(POOL.x + 1.1, 2.75, POOL.z);
    sprite.renderOrder = 21;
    r.add(sprite);
    this.diagram = { canvas, c: canvas.getContext('2d')!, tex, sprite };
    this.drawDiagram(0);
  }

  private glowSprite(color: number, size: number, opacity: number): THREE.Sprite {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    s.scale.set(size, size, 1);
    return s;
  }

  private flame(at: THREE.Vector3, size: number): void {
    const s = this.glowSprite(0xffb347, size, 0.95);
    s.position.copy(at);
    this.root.add(s);
    this.flames.push({ s, base: size, seed: Math.random() * 10 });
  }

  private lamp(at: THREE.Vector3): void {
    const g = new THREE.Group();
    g.position.copy(at);
    const brass = mat(0xc9a227, { metalness: 0.75, roughness: 0.35 });
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 0.12, 14), brass);
    foot.position.y = 0.06;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.55, 8), brass);
    stem.position.y = 0.85;
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.12, 0.1, 14), brass);
    dish.position.y = 1.65;
    const top = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 8), brass);
    top.position.y = 1.86;
    for (const m of [foot, stem, dish, top]) m.castShadow = true;
    g.add(foot, stem, dish, top);
    this.root.add(g);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      this.flame(new THREE.Vector3(at.x + Math.cos(a) * 0.24, 1.8, at.z + Math.sin(a) * 0.24), 0.36);
    }
    const light = new THREE.PointLight(0xffb35c, 9, 15, 1.4);
    light.position.set(at.x, 2.0, at.z);
    this.root.add(light);
    this.lamps.push({ light, base: 9, seed: Math.random() * 10 });
    this.walls.push({ rect: [at.x - 0.35, at.x + 0.35, at.z - 0.35, at.z + 0.35] });
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    const intro = humanForm(0)?.lockIntros[lock];
    if (intro) this.ctx.narrate([intro]);
    if (lock === 0) this.setCheckpoint(BELL_SPOT, BELL_YAW);
    if (lock === 1) {
      this.rPhase = 'wait';
      this.rTaps = [];
      this.setCheckpoint(BELL_SPOT, BELL_YAW);
    }
    if (lock === 2) this.setCheckpoint(POOL_SPOT, POOL_YAW);
    if (lock === 3) this.setCheckpoint(VEENA_SPOT, 0);
  }

  update(dt: number, elapsed: number, input: InputState): ChamberUpdateResult {
    this.aHeld = input.keys.has('KeyA');
    this.dHeld = input.keys.has('KeyD');
    // At the veena in the breakout, A and D hold the two ends of the string (you don't walk)
    if (this.lockIndex === 3 && this.near(VEENA_SPOT, VEENA_REACH)) {
      const keys = new Set(input.keys);
      keys.delete('KeyA');
      keys.delete('KeyD');
      return super.update(dt, elapsed, { ...input, keys });
    }
    return super.update(dt, elapsed, input);
  }

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    this.assistCamera(dt, input);
    let prompt: string | undefined;
    let metric = '';
    let strain = 0.04;
    let warp = 0;

    if (this.completed) {
      this.animateWorld(dt, t, 0);
      return { centerPrompt: 'THE POINT BECAME A LINE ✦', strainLevel: 0.3 };
    }

    if (this.lockIndex === 0) {
      const at = this.near(BELL_SPOT, BELL_REACH);
      if (at) this.arrive(BELL_YAW);
      const down = this.held(input, 'KeyQ');
      const up = this.held(input, 'KeyE');
      if (at && down !== up) {
        const rate = Math.abs(this.myF - NARADA_F) < 1.5 ? 0.7 : 1.8;
        this.myF = THREE.MathUtils.clamp(this.myF + (up ? 1 : -1) * rate * dt, NARADA_F - TUNE_RANGE, NARADA_F + TUNE_RANGE);
      }
      const beat = Math.abs(this.myF - NARADA_F);
      const inTune = beat < IN_TUNE;
      if (at) {
        // Both bells, again and again, so the wobble can be heard
        this.toneClock -= dt;
        if (this.toneClock <= 0) {
          this.toneClock = 1.4;
          this.ctx.audio.playTwoTones(NARADA_F, this.myF, 1.5, 0.11);
          this.bellSwing = 1;
        }
      } else this.toneClock = 0;
      const still = at && inTune && !down && !up;
      this.tuneHold = still ? this.tuneHold + dt : Math.max(0, this.tuneHold - dt * 2);
      if (this.tuneHold >= HOLD_STILL) {
        this.tuneHold = 0;
        this.myF = NARADA_F;
        this.solve(0);
      }
      const bar = Math.round(Math.min(1, beat / 6) * 10);
      metric = `WOBBLE ${'▮'.repeat(bar)}${'▯'.repeat(10 - bar)} ${inTune ? 'STILL!' : `${beat.toFixed(1)} TIMES A SECOND`}\nIF THE WOBBLE GETS FASTER, GO THE OTHER WAY`;
      prompt = !at
        ? 'WALK TO YOUR BELL (THE BRONZE ONE) · FOLLOW THE LIGHT'
        : inTune
          ? down || up
            ? 'IN TUNE! LET GO OF Q / E AND HOLD STILL'
            : `IN TUNE! HOLD STILL… ${Math.round((this.tuneHold / HOLD_STILL) * 100)}%`
          : 'HOLD Q (LOWER) OR E (HIGHER) UNTIL THE WOBBLE STOPS';
      strain = 0.06 + Math.min(0.25, beat * 0.04);
    } else if (this.lockIndex === 1) {
      ({ prompt, metric } = this.rhythmTick(t, input));
      strain = 0.06 + this.stringGlow * 0.15;
    } else if (this.lockIndex === 2) {
      const at = this.near(POOL_SPOT, 2.6) || Math.hypot(this.pos.x - POOL.x, this.pos.z - POOL.z) < POOL_R + 1.4;
      if (at) this.arrive(POOL_YAW);
      const earlier = this.held(input, 'KeyQ');
      const later = this.held(input, 'KeyE');
      let amp = Math.abs(Math.cos(this.phase / 2));
      if (at && earlier !== later) {
        const rate = amp < 0.3 ? 0.35 : 0.95;
        this.phase = wrapAngle(this.phase + (later ? 1 : -1) * rate * dt);
        amp = Math.abs(Math.cos(this.phase / 2));
      }
      const calm = amp < 0.08;
      this.calmHold = calm && at && !earlier && !later ? this.calmHold + dt : Math.max(0, this.calmHold - dt * 2);
      if (this.calmHold >= HOLD_STILL) {
        this.calmHold = 0;
        this.phase = Math.PI;
        this.solve(2);
      }
      // You hear the waves slap the rim: quieter as they cancel
      this.plopClock -= dt;
      if (at && this.plopClock <= 0) {
        this.plopClock = (Math.PI * 2) / WAVE_W;
        if (amp > 0.12) this.ctx.audio.playPulse(150, 0.05 + amp * 0.12, 'sine');
      }
      const bar = Math.round(amp * 10);
      metric = `SHAKING ${'▮'.repeat(bar)}${'▯'.repeat(10 - bar)} ${calm ? 'STILL!' : amp > 0.7 ? 'THE WAVES ADD UP' : 'CALMER…'}\nGOLD = THE POOL’S WAVE · BLUE = YOUR WAVE · Q EARLIER · E LATER`;
      prompt = !at
        ? 'GO TO THE LOTUS POOL · FOLLOW THE LIGHT'
        : calm
          ? earlier || later
            ? 'STILL! LET GO OF Q / E…'
            : `THE WATER IS STILL! HOLD IT… ${Math.round((this.calmHold / HOLD_STILL) * 100)}%`
          : 'HOLD Q (EARLIER) OR E (LATER) UNTIL THE WATER GOES STILL';
      strain = 0.05 + amp * 0.2;
    } else {
      const at = this.near(VEENA_SPOT, VEENA_REACH);
      if (at) this.arrive(0);
      this.stretching = at && this.aHeld && this.dHeld;
      if (this.stretching) this.stretch = Math.min(1, this.stretch + dt / STRETCH_SECONDS);
      else this.stretch = Math.max(0, this.stretch - dt * 0.5);
      if (this.stretching) {
        this.stretchClock -= dt;
        if (this.stretchClock <= 0) {
          this.stretchClock = 0.5;
          const k = this.stretch;
          this.ctx.audio.playTwoTones(220 * (1 - 0.3 * k), 220 * (1 + 0.8 * k), 0.55, 0.08);
        }
      } else this.stretchClock = 0;
      if (this.stretch >= 1) this.solve(3);
      metric = `THE STRING PULLS TIGHT ${'▮'.repeat(Math.round(this.stretch * 10))}${'▯'.repeat(10 - Math.round(this.stretch * 10))} ${Math.round(this.stretch * 100)}%\nA POINT HAS NO LENGTH… UNTIL TWO NOTES PULL IT APART`;
      prompt = !at
        ? 'GO TO NĀRADA’S VEENA, IN THE MIDDLE'
        : this.stretching
          ? `PULLING THE TWO NOTES APART… ${Math.round(this.stretch * 100)}%`
          : 'HOLD A AND D TOGETHER: PULL THE STRING TIGHT';
      strain = 0.1 + this.stretch * 0.6;
      warp = this.stretch * 0.35;
    }

    this.animateWorld(dt, t, this.lockIndex === 3 ? this.stretch : 0);
    return { metricText: metric, centerPrompt: prompt, strainLevel: strain, warpPulse: warp };
  }

  /** Lock II: listen to the veena, then answer on your bell. */
  private rhythmTick(t: number, input: InputState): { prompt: string; metric: string } {
    const pattern = PATTERNS[Math.min(2, this.rhythmRound)];
    const at = this.near(BELL_SPOT, BELL_REACH);
    const metric = `NĀRADA’S RHYTHM · ROUND ${Math.min(3, this.rhythmRound + 1)} / 3 · ${pattern.length} NOTES\nGOLD DOTS = HIS NOTES · GREEN DOTS = YOUR STRIKES (THE SAME GAPS!)`;
    if (!at) {
      if (this.rPhase !== 'wait') {
        this.rPhase = 'wait';
        this.rTaps = [];
      }
      return { prompt: 'GO BACK TO YOUR BELL TO HEAR NĀRADA’S RHYTHM', metric };
    }
    this.arrive(BELL_YAW);
    if (this.rPhase === 'wait') this.startListening(t + 1.2);
    if (this.rPhase === 'listen') {
      const lt = t - this.rStart;
      while (this.rPlayed < pattern.length && lt >= pattern[this.rPlayed]) {
        const f = NOTE_F[this.rPlayed % NOTE_F.length];
        this.ctx.audio.playPulse(f, 0.24, 'triangle');
        this.ctx.audio.playPulse(f * 2, 0.07, 'sine');
        this.noteAt[this.rPlayed] = t;
        this.stringGlow = 1;
        this.spawnRipple();
        this.rPlayed += 1;
      }
      if (this.pressed(input, 'Space')) {
        input.justPressed.delete('Space');
        this.ctx.notifyCenterToast('SHH… LISTEN FIRST. YOUR TURN COMES NEXT', 1.4);
      }
      if (lt > pattern[pattern.length - 1] + 0.9) {
        this.rPhase = 'answer';
        this.rStart = t;
        this.rTaps = [];
        this.ctx.audio.playPulse(660, 0.08, 'sine');
      }
      const n = this.rPlayed;
      return { prompt: n === 0 ? 'SHH… LISTEN TO NĀRADA’S VEENA' : `LISTEN… ${'●'.repeat(n)}${'○'.repeat(pattern.length - n)}`, metric };
    }
    // Your turn
    if (this.pressed(input, 'Space')) {
      input.justPressed.delete('Space');
      this.rTaps.push(t);
      this.ctx.audio.playPulse(659, 0.26, 'triangle');
      this.ctx.audio.playPulse(1318, 0.08, 'sine');
      this.bellSwing = 1;
      this.rShown = this.rTaps.slice();
      this.rVerdict = 0;
      if (this.rTaps.length >= pattern.length) {
        const ok = rhythmMatches(pattern, this.rTaps);
        this.rVerdict = ok ? 1 : -1;
        this.rVerdictAt = t;
        if (ok) {
          this.rhythmRound += 1;
          this.ctx.audio.playPulse(784, 0.2, 'sine');
          if (this.rhythmRound >= 3) {
            this.solve(1);
            return { prompt: 'YOU KEPT HIS RHYTHM ✦', metric };
          }
          this.ctx.notifyCenterToast(`RHYTHM ${this.rhythmRound} / 3 · NĀRADA NODS!`, 1.6);
        } else {
          this.ctx.audio.playErrorThud();
          this.ctx.notifyCenterToast('NOT QUITE THE SAME GAPS · LISTEN AGAIN', 1.8);
        }
        this.startListening(t + 1.6);
        return { prompt: ok ? 'YES! LISTEN TO THE NEXT ONE…' : 'LISTEN AGAIN…', metric };
      }
    }
    const last = this.rTaps.length ? this.rTaps[this.rTaps.length - 1] : this.rStart;
    if (t - last > (this.rTaps.length ? 3.5 : 6)) {
      this.ctx.notifyCenterToast('LISTEN AGAIN…', 1.2);
      this.startListening(t + 0.8);
    }
    const n = this.rTaps.length;
    return { prompt: `YOUR TURN! STRIKE YOUR BELL (SPACE) ${'●'.repeat(n)}${'○'.repeat(pattern.length - n)}`, metric };
  }

  private startListening(at: number): void {
    this.rPhase = 'listen';
    this.rStart = at;
    this.rPlayed = 0;
    this.rTaps = [];
    this.noteAt = [];
  }

  private spawnRipple(): void {
    const r = this.ripples.find((p) => p.age > 1.3) ?? this.ripples[0];
    r.age = 0;
    r.mesh.visible = true;
  }

  /** The first time you reach this lock's station (and stand still), turn the camera to face it. */
  private arrive(yaw: number): void {
    if (this.assistedLock === this.lockIndex) return;
    this.assistedLock = this.lockIndex;
    this.assistYaw = yaw;
    this.assistT = 1.4;
  }

  private assistCamera(dt: number, input: InputState): void {
    if (this.assistYaw === null) return;
    const walking = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown'].some((k) => input.keys.has(k));
    if (input.mouseDown || input.keys.has('ArrowLeft') || input.keys.has('ArrowRight')) {
      this.assistYaw = null;
      return;
    }
    if (walking) return;
    const raw = this.assistYaw - this.camYaw;
    const d = Math.atan2(Math.sin(raw), Math.cos(raw)); // the short way round (−π..π)
    this.camYaw += d * Math.min(1, dt * 4);
    this.assistT -= dt;
    if (this.assistT <= 0 || Math.abs(d) < 0.01) this.assistYaw = null;
  }

  // ───────────── animation ─────────────

  private animateWorld(dt: number, t: number, stretch: number): void {
    // Lamps flicker
    for (const f of this.flames) {
      const k = 0.85 + 0.15 * Math.sin(t * 13 + f.seed) * Math.sin(t * 7.3 + f.seed * 2);
      f.s.scale.set(f.base * k, f.base * 1.35 * k, 1);
    }
    for (const l of this.lamps) l.light.intensity = l.base * (0.88 + 0.12 * Math.sin(t * 11 + l.seed) * Math.sin(t * 5.7 + l.seed));

    // The bindu: a steady point, breathing softly
    const s = 1 + Math.sin(t * 1.6) * 0.08;
    this.binduGlow.scale.set(0.9 * s + this.stringGlow * 0.5, 0.9 * s + this.stringGlow * 0.5, 1);
    this.binduHalo.material.opacity = 0.22 + this.stringGlow * 0.3;
    this.binduRing.rotation.x = t * 0.7;
    this.binduRing.rotation.y = t * 0.45;

    // The bells: swing when struck; glow with the wobble's loudness (still when in tune)
    this.bellSwing = Math.max(0, this.bellSwing - dt * 0.9);
    const sw = Math.sin(t * 5.5) * 0.09 * this.bellSwing;
    this.myBell.rotation.x = sw;
    this.hisBell.rotation.x = -sw * 0.8;
    const beat = Math.abs(this.myF - NARADA_F);
    const tuning = this.lockIndex === 0 && this.near(BELL_SPOT, BELL_REACH);
    const inTune = beat < IN_TUNE || this.lockIndex > 0;
    const loud = inTune ? 1 : 0.5 + 0.5 * Math.cos(Math.PI * 2 * Math.min(beat, 8) * t);
    this.myBellMat.emissiveIntensity = tuning ? 0.05 + 0.3 * loud : 0.04;
    this.hisBellMat.emissiveIntensity = tuning ? 0.05 + 0.3 * loud : 0.04;
    const wob = inTune ? 0 : Math.sin(Math.PI * 2 * Math.min(beat, 8) * t);
    const col = inTune ? 0x4ade80 : beat < 1.5 ? 0xfacc15 : 0xf472b6;
    this.meterMat.color.setHex(col);
    (this.meterHalo.material as THREE.MeshBasicMaterial).color.setHex(col);
    const ms = 1 + wob * 0.3 * Math.min(1, 0.35 + beat / 4);
    this.meter.scale.set(ms, ms, ms);
    this.meterHalo.scale.set(ms, ms, ms);
    this.meter.visible = this.lockIndex <= 1;
    this.meterHalo.visible = this.lockIndex <= 1;

    // The veena: its string glows on each note
    this.stringGlow = Math.max(0, this.stringGlow - dt * 2.4);
    const glow = Math.max(this.stringGlow, stretch);
    this.stringMat.color.setRGB(0.99, 0.9 + glow * 0.1, 0.54 + glow * 0.46);
    (this.stringHalo.material as THREE.MeshBasicMaterial).opacity = 0.12 + glow * 0.6;
    this.stringHalo.scale.set(1 + glow * 1.5, 1, 1 + glow * 1.5);
    for (const m of this.veenaEnds) m.emissiveIntensity = glow * 0.8;
    for (const r of this.ripples) {
      r.age += dt;
      const k = r.age / 1.3;
      r.mesh.visible = k < 1;
      if (k < 1) {
        const sc = 1 + k * 4.2;
        r.mesh.scale.set(sc, sc, sc);
        (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.7 * (1 - k);
      }
    }
    this.drawDots(t);

    // The pool: the two waves together
    const amp = Math.abs(Math.cos(this.phase / 2));
    this.ampShown += (amp - this.ampShown) * Math.min(1, dt * 3);
    const shift = this.phase / 2 + (Math.cos(this.phase / 2) < 0 ? Math.PI : 0);
    this.waterMat.uniforms.uTime.value = t;
    this.waterMat.uniforms.uAmp.value = this.ampShown;
    this.waterMat.uniforms.uShift.value = shift;
    const bob = Math.sin(t * WAVE_W - shift) * this.ampShown;
    this.lotus.position.y = 0.07 + bob * 0.09;
    this.lotus.rotation.z = bob * 0.12;
    this.lotus.rotation.x = Math.cos(t * WAVE_W - shift) * this.ampShown * 0.08;
    this.pads.forEach((p, i) => (p.position.y = 0.08 + Math.sin(t * WAVE_W - shift - 3 - i) * this.ampShown * 0.05));
    this.paddle.rotation.z = Math.sin(t * WAVE_W - this.phase) * 0.3;
    // The two-wave picture only matters (and is only shown) while you still the pool
    this.diagram.sprite.visible = this.lockIndex === 2;
    this.diagramClock -= dt;
    if (this.diagram.sprite.visible && this.diagramClock <= 0) {
      this.diagramClock = 1 / 24;
      this.drawDiagram(t);
    }

    // Breakout: the point sinks onto the string, then the string stretches into a long line
    const sink = smooth(clamp01(stretch / 0.35));
    const grow = smooth(clamp01((stretch - 0.25) / 0.75));
    const done = this.completed ? 1 : 0;
    const k = Math.max(grow, done);
    this.bindu.position.y = THREE.MathUtils.lerp(BINDU_Y, STRING_Y, Math.max(sink, done));
    this.binduCore.scale.set(1 + k * 6, 1, 1);
    this.line.visible = k > 0.001;
    const len = THREE.MathUtils.lerp(STRING_X1 - STRING_X0, 90, k);
    this.line.scale.set(1, len, 1);
    this.lineMat.opacity = Math.min(1, 0.2 + k);
  }

  private drawDots(t: number): void {
    const show = this.lockIndex === 1 && this.rPhase !== 'wait';
    this.dotGuide.visible = show;
    const pattern = PATTERNS[Math.min(2, this.rhythmRound)];
    const span = pattern[pattern.length - 1];
    for (let i = 0; i < 4; i++) {
      const h = this.hisDots[i];
      h.visible = show && i < pattern.length;
      if (h.visible) {
        h.position.set(BELL_X + 0.2, 4.32, DOTS_Z - (pattern[i] / span) * DOT_SPAN);
        const played = this.rPhase === 'answer' || i < this.rPlayed;
        const flash = played && this.noteAt[i] !== undefined ? Math.max(0, 1 - (t - this.noteAt[i]) * 3) : 0;
        (h.material as THREE.MeshBasicMaterial).color.setHex(flash > 0.3 ? 0xfff7cc : played ? 0xfacc15 : 0x57534e);
        h.scale.setScalar(1 + flash * 0.6);
      }
      const m = this.myDots[i];
      const recent = t - this.rVerdictAt < 1.5;
      const taps = this.rPhase === 'answer' ? this.rTaps : recent ? this.rShown : [];
      m.visible = this.lockIndex === 1 && i < taps.length && i < pattern.length;
      if (m.visible) {
        const z = DOTS_Z - THREE.MathUtils.clamp((taps[i] - taps[0]) / span, -0.1, 1.25) * DOT_SPAN;
        m.position.set(BELL_X + 0.2, 4.02, z);
        (m.material as THREE.MeshBasicMaterial).color.setHex(this.rVerdict < 0 && recent ? 0xf87171 : 0x4ade80);
      }
    }
  }

  /** The two-wave picture over the pool. */
  private drawDiagram(t: number): void {
    const { c, canvas, tex } = this.diagram;
    const W = canvas.width;
    const H = canvas.height;
    c.clearRect(0, 0, W, H);
    c.fillStyle = 'rgba(6,10,20,0.95)';
    c.beginPath();
    c.roundRect(6, 6, W - 12, H - 12, 24);
    c.fill();
    const amp = Math.abs(Math.cos(this.phase / 2));
    const calm = amp < 0.08;
    c.strokeStyle = calm ? '#4ade80' : '#7dd3fc';
    c.lineWidth = 4;
    c.stroke();
    const rows: [string, string, (x: number) => number][] = [
      ['POOL', '#facc15', (x) => Math.sin(x * 2.2 - t * WAVE_W)],
      ['YOU', '#38bdf8', (x) => Math.sin(x * 2.2 - t * WAVE_W - this.phase)],
      ['BOTH', calm ? '#4ade80' : '#ffffff', (x) => 0.5 * (Math.sin(x * 2.2 - t * WAVE_W) + Math.sin(x * 2.2 - t * WAVE_W - this.phase))],
    ];
    c.font = 'bold 30px "Space Grotesk", sans-serif';
    c.textBaseline = 'middle';
    rows.forEach(([label, col, f], i) => {
      const cy = 58 + i * 86;
      c.fillStyle = col;
      c.fillText(label, 24, cy);
      c.strokeStyle = col;
      c.lineWidth = i === 2 ? 5 : 4;
      c.beginPath();
      for (let px = 0; px <= 360; px += 4) {
        const y = cy - f((px / 360) * Math.PI * 4) * 30;
        if (px === 0) c.moveTo(118 + px, y);
        else c.lineTo(118 + px, y);
      }
      c.stroke();
    });
    c.strokeStyle = 'rgba(148,163,184,0.35)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(20, 101);
    c.lineTo(W - 20, 101);
    c.moveTo(20, 187);
    c.lineTo(W - 20, 187);
    c.stroke();
    tex.needsUpdate = true;
  }

  // ───────────── stage API ─────────────

  protected objective(): THREE.Vector3 | null {
    switch (this.lockIndex) {
      case 0:
      case 1:
        return this.near(BELL_SPOT, BELL_REACH * 0.8) ? null : BELL_SPOT;
      case 2:
        return this.near(POOL_SPOT, 1.8) ? null : POOL_SPOT;
      default:
        return this.near(VEENA_SPOT, VEENA_REACH * 0.8) ? null : VEENA_SPOT;
    }
  }

  protected hints(): string[] {
    return [
      'Stand at YOUR bell (the bronze one, by the gold Nārada’s bell). Listen to the wah-wah-wah and hold E (higher) or Q (lower). If the wobble gets faster, you are going the wrong way. When the ring turns green, let go and hold still.',
      'Stand at your bell and just listen first: the veena plays a few notes (gold dots). When it says YOUR TURN, tap SPACE with the same gaps: the green dots should sit under the gold ones.',
      'Stand at the pool’s edge by the brass paddle. Hold E (or Q) and watch the BOTH line in the picture: when the blue wave is exactly upside-down from the gold one, the white line goes flat and the water is still. Let go and wait.',
      'Stand in front of the veena (in the middle) and hold A and D together until the point stretches into a line.',
    ];
  }

  protected resetLockState(): void {
    if (this.lockIndex === 0) {
      this.myF = NARADA_F + TUNE_START;
      this.tuneHold = 0;
    }
    if (this.lockIndex === 1) {
      this.rPhase = 'wait';
      this.rTaps = [];
    }
    if (this.lockIndex === 2) {
      this.phase = PHASE_START;
      this.calmHold = 0;
    }
    if (this.lockIndex === 3) this.stretch = 0;
    this.assistedLock = -1;
  }

  protected stageShared(): SharedField[] {
    return [
      { key: 'bellF', kind: 'any', get: () => Math.round(this.myF * 100) / 100, set: (v) => (this.myF = Number(v)) },
      { key: 'rhythmRound', kind: 'max', get: () => this.rhythmRound, set: (v) => (this.rhythmRound = Math.max(this.rhythmRound, Number(v))) },
      { key: 'wavePhase', kind: 'any', get: () => Math.round(this.phase * 1000) / 1000, set: (v) => (this.phase = Number(v)) },
    ];
  }

  teamPart(): string | null {
    const lead = this.team.rank === 0;
    switch (this.lockIndex) {
      case 0:
        return lead
          ? 'Tune YOUR bell (the bronze one): hold Q or E at it until the wobble stops.'
          : 'Stand by the bells and listen: call “faster!” if your friend goes the wrong way. You can tune it too (Q / E).';
      case 1:
        return lead
          ? 'Listen to the veena, then strike the bell (SPACE) with the same gaps.'
          : 'Count the gaps out loud with your friend. Anyone at the bell can answer (SPACE).';
      case 2:
        return lead
          ? 'At the pool, slide your wave earlier or later (Q / E) until the water is still.'
          : 'Watch the lotus: shout “STOP!” when it stops bobbing. You can slide the wave too (Q / E).';
      default:
        return 'Everyone: stand at the veena and hold A and D together.';
    }
  }

  drawHigherView(c: CanvasRenderingContext2D, w: number, h: number, t: number): HigherView {
    c.save();
    c.font = '10px "JetBrains Mono", monospace';
    if (this.lockIndex === 0) {
      // Two notes as waves along a line of time, and what they make together: a wobble
      const beat = Math.abs(this.myF - NARADA_F);
      const inTune = beat < IN_TUNE;
      const f1 = 9;
      const f2 = f1 + Math.min(beat, 4) * 0.5;
      waveRow(c, 16, w - 10, 30, 11, '#facc15', 'HIS', (u) => Math.sin(u * f1 * Math.PI * 2 - t * 4));
      waveRow(c, 16, w - 10, 64, 11, '#fb923c', 'YOURS', (u) => Math.sin(u * f2 * Math.PI * 2 - t * 4));
      waveRow(c, 16, w - 10, 112, 22, inTune ? '#4ade80' : '#ffffff', 'BOTH', (u) => 0.5 * (Math.sin(u * f1 * Math.PI * 2 - t * 4) + Math.sin(u * f2 * Math.PI * 2 - t * 4)));
      if (!inTune) {
        c.strokeStyle = 'rgba(244,114,182,0.8)';
        c.setLineDash([3, 3]);
        c.beginPath();
        for (let x = 0; x <= w - 60; x += 3) {
          const u = x / (w - 60);
          const y = 112 - Math.abs(Math.cos(Math.PI * (f2 - f1) * u * 1)) * 22;
          if (x === 0) c.moveTo(50 + x, y);
          else c.lineTo(50 + x, y);
        }
        c.stroke();
        c.setLineDash([]);
      }
      c.fillStyle = inTune ? '#4ade80' : '#f9a8d4';
      c.fillText(inTune ? 'NO WOBBLE: THE NOTES AGREE' : `WOBBLE: ${beat.toFixed(1)} A SECOND`, 50, h - 14);
    } else if (this.lockIndex === 1) {
      // Time is a line: his notes and your strikes as dots along it
      const pattern = PATTERNS[Math.min(2, this.rhythmRound)];
      const span = pattern[pattern.length - 1];
      const x0 = 36;
      const x1 = w - 24;
      for (const [y, label] of [[62, 'HIS'], [112, 'YOU']] as [number, string][]) {
        c.strokeStyle = '#e2e8f0';
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x0 - 6, y);
        c.lineTo(x1 + 8, y);
        c.stroke();
        c.fillStyle = '#cbd5e1';
        c.fillText(label, 4, y + 4);
      }
      pattern.forEach((p, i) => {
        const lit = this.rPhase === 'answer' || i < this.rPlayed;
        dot(c, x0 + (p / span) * (x1 - x0), 62, 6, lit ? '#facc15' : 'rgba(250,204,21,0.25)');
      });
      const recent = t - this.rVerdictAt < 1.5;
      const taps = this.rPhase === 'answer' ? this.rTaps : recent ? this.rShown : [];
      taps.slice(0, pattern.length).forEach((tp) => {
        const u = THREE.MathUtils.clamp((tp - taps[0]) / span, -0.1, 1.25);
        dot(c, x0 + u * (x1 - x0), 112, 6, this.rVerdict < 0 && recent ? '#f87171' : '#4ade80');
      });
      c.fillStyle = '#94a3b8';
      c.fillText('BEFORE', x0 - 6, 150);
      c.fillText('AFTER', x1 - 26, 150);
      c.fillText(`ROUND ${Math.min(3, this.rhythmRound + 1)} / 3`, w / 2 - 30, 22);
    } else if (this.lockIndex === 2) {
      const amp = Math.abs(Math.cos(this.phase / 2));
      waveRow(c, 16, w - 10, 30, 12, '#facc15', 'POOL', (u) => Math.sin(u * 4 * Math.PI - t * WAVE_W));
      waveRow(c, 16, w - 10, 70, 12, '#38bdf8', 'YOU', (u) => Math.sin(u * 4 * Math.PI - t * WAVE_W - this.phase));
      waveRow(c, 16, w - 10, 118, 16, amp < 0.08 ? '#4ade80' : '#ffffff', 'BOTH', (u) => 0.5 * (Math.sin(u * 4 * Math.PI - t * WAVE_W) + Math.sin(u * 4 * Math.PI - t * WAVE_W - this.phase)));
      c.fillStyle = amp < 0.08 ? '#4ade80' : '#cbd5e1';
      c.fillText(amp < 0.08 ? 'OPPOSITE: THEY CANCEL OUT' : 'CREST MEETS CREST: THEY ADD UP', 50, h - 14);
    } else {
      // The point, stretched along the line it always sat on
      const k = this.completed ? 1 : this.stretch;
      const cy = h / 2;
      c.strokeStyle = 'rgba(148,163,184,0.35)';
      c.setLineDash([4, 4]);
      c.beginPath();
      c.moveTo(10, cy);
      c.lineTo(w - 10, cy);
      c.stroke();
      c.setLineDash([]);
      const half = 4 + k * (w / 2 - 14);
      c.strokeStyle = '#fff3c4';
      c.lineWidth = 4;
      c.shadowColor = '#fde68a';
      c.shadowBlur = 10;
      c.beginPath();
      c.moveTo(w / 2 - half, cy);
      c.lineTo(w / 2 + half, cy);
      c.stroke();
      c.shadowBlur = 0;
      dot(c, w / 2, cy, 5, '#ffffff');
      c.fillStyle = '#fde68a';
      c.fillText('A ◀', w / 2 - half - 26, cy - 10);
      c.fillText('▶ D', w / 2 + half + 2, cy - 10);
      c.fillStyle = '#cbd5e1';
      c.fillText(`LENGTH: ${(k * 1).toFixed(2)} · ${k >= 1 ? '1D!' : '0D'}`, w / 2 - 44, h - 16);
    }
    c.restore();
    const tags = ['TWO NOTES, ONE WOBBLE', 'TIME IS A LINE', 'OPPOSITE WAVES CANCEL', 'A POINT BECOMES A LINE'];
    const captions = [
      'From 1D, each note is a wave along a line. Two nearly-equal waves drift in and out of step: that drifting is the wobble.',
      'A point has no size, but its sounds lie along a line: “before” and “after”. Match the gaps between the dots.',
      'Crest on trough, trough on crest: two exactly opposite waves add up to nothing at all.',
      'The point was a spot on the veena’s string all along. Pull the two notes apart and you get length: 1D.',
    ];
    const i = Math.min(3, this.lockIndex);
    return { title: 'THE VIEW FROM 1D', tag: tags[i], caption: captions[i] };
  }
}

// ───────────── helpers ─────────────

function wrapAngle(a: number): number {
  const two = Math.PI * 2;
  return ((a % two) + two) % two;
}

/** Same gaps as the pattern (lenient): close in seconds, or the same shape at a different speed. */
function rhythmMatches(pattern: number[], taps: number[]): boolean {
  const t = taps.slice(-pattern.length);
  const want = pattern.slice(1).map((v, i) => v - pattern[i]);
  const got = t.slice(1).map((v, i) => v - t[i]);
  if (want.every((wv, i) => Math.abs(got[i] - wv) <= Math.max(0.2, wv * 0.38))) return true;
  const wt = want.reduce((a, b) => a + b, 0);
  const gt = got.reduce((a, b) => a + b, 0);
  if (gt < wt * 0.55 || gt > wt * 1.8) return false;
  return want.every((wv, i) => Math.abs(got[i] / gt - wv / wt) < 0.12);
}

function radialTexture(): THREE.Texture {
  const cv = document.createElement('canvas');
  cv.width = 64;
  cv.height = 64;
  const c = cv.getContext('2d')!;
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.7)');
  g.addColorStop(0.6, 'rgba(255,255,255,0.15)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function waveRow(c: CanvasRenderingContext2D, x0: number, x1: number, cy: number, a: number, col: string, label: string, f: (u: number) => number): void {
  c.fillStyle = col;
  c.fillText(label, x0 - 10, cy + 4);
  c.strokeStyle = col;
  c.lineWidth = 2;
  c.beginPath();
  const left = x0 + 34;
  for (let x = left; x <= x1; x += 2) {
    const y = cy - f((x - left) / (x1 - left)) * a;
    if (x === left) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.stroke();
}

function dot(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string): void {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = col;
  c.fill();
}
