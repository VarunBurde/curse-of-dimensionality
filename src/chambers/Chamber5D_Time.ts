import * as THREE from 'three';
import { ChamberUpdateResult, HigherView, InputState, PowerId, STAGE_CATALOG, SharedField } from '../core/types';
import { shrineTrim } from '../render/Ornament';
import { HumanStage } from './human/HumanStage';
import { HumanCharacter, loadHumanAssets } from '../entities/HumanCharacter';
import { Plate, Water, clamp01, glowMat, hut, mat, mountains, rock, slab, smooth, textSprite, tree, villager, well } from './human/WorldKit';
import { ASLEEP_AT, GROVE_BOUNDS, GROVE_GATE, GROVE_HEDGES, HOLLOWS, girlAt, timeLabel } from './human/time/Grove';
import { RHYTHM_WORDS, RhythmTaps, playBellTap, playTaraRhythm, setBellRung, taraOnDay } from '../core/TaraStory';
import { drawTaraScene } from '../ui/TaraArt';

/**
 * 5D · THE RIVER OF TIME. You stay human; time becomes a direction you can walk along.
 *
 *  I    The broken pot: hold Q near it and its pieces fly back together (it was whole a minute ago).
 *       Then the old woman asks a question (a choice): would you rewind her years too?
 *  II   The fallen bridge: it fell in a flood long ago. Rewind it plank by plank, then cross.
 *  III  The mango seed: fast-forward it (E) into a tree whose branches are steps up to the
 *       temple terrace. Too far and it grows old and falls: rewind (Q) to go back.
 *  IV   Two plates at once: the Time Echo (T) brings the you of a minute ago back to stand on
 *       one plate while you stand on the other. (In co-op, a friend can stand on one.)
 *  V    Footprints of yesterday: look back along a lost girl's evening and follow her shadow.
 *  VI   The bell across time: the still pool by the temple shows home. Move along Tārā's days
 *       (Q / E) to the night you left, and ring her bell in your rhythm (SPACE taps).
 *  BREAKOUT  At the sundial the one shadow splits into many: time is about to branch (6D).
 *
 * Every "time thing" has a moment t in 0..1 (0 = the past / whole / seed, 1 = the future / broken /
 * old). Q moves the nearest one toward the past, E toward the future. Each is shared in co-op.
 */

interface TimeThing {
  name: string;
  pos: THREE.Vector3;
  t: number;
  /** Units of t per second while you hold Q/E (slower = further back in time). */
  rate: number;
  /** What its past and future are called, for the HUD. */
  past: string;
  future: string;
  /** How long ago / ahead the ends are, said on the HUD (e.g. "50 YEARS"). */
  span: string;
  /** Can it be scrubbed right now? */
  active: () => boolean;
}

const GOLD = 0xf5c451;
const BLUE = 0x38bdf8;
const TRUNK = new THREE.Vector3(5.5, 0, -11.6);
const TERRACE_Y = 3.2;
const STREAM: [number, number] = [-6, -2];
/** VI: the still pool in the temple courtyard (beside the temple, where the grove stairs come up). */
const POOL = new THREE.Vector3(-7.0, TERRACE_Y, -23.6);
const POOL_STAND = new THREE.Vector3(-7.0, TERRACE_Y, -21.2);
const POOL_REACH = 3.6;
/** Tārā's days in the pool: years since the night you left (0) up to today. */
const TARA_TODAY = 4;
const NIGHT_WINDOW = 0.15;
/** Her picture: the art is drawn at ART_W × ART_H and scaled up; a caption band below. */
const ART_W = 168;
const ART_H = 105;
const TARA_W = 512;
const TARA_PH = 320;
const TARA_H = 416;

export class Chamber5D_Time extends HumanStage {
  readonly meta = STAGE_CATALOG[5];

  // ---- the time things ----
  private pot!: TimeThing;
  private bridge!: TimeThing;
  private mango!: TimeThing;
  private things: TimeThing[] = [];
  private focus: TimeThing | null = null;
  private scrubbing = 0; // −1 rewinding, +1 forwarding, 0 idle
  private tickClock = 0;

  // ---- meshes ----
  private shards: { mesh: THREE.Mesh; whole: THREE.Vector3; wholeRot: THREE.Euler; broken: THREE.Vector3; brokenRot: THREE.Euler }[] = [];
  private planks: { mesh: THREE.Mesh; whole: THREE.Vector3; broken: THREE.Vector3; brokenRot: THREE.Euler }[] = [];
  private ropes: THREE.Mesh[] = [];
  private mangoTree = new THREE.Group();
  private seed!: THREE.Mesh;
  private trunkMesh!: THREE.Mesh;
  private canopy: THREE.Mesh[] = [];
  private fruit: THREE.Mesh[] = [];
  private steps: THREE.Mesh[] = [];
  private stepSpots: [number, number, number][] = [
    [-1.0, 0.6, 0.55],
    [-1.25, -0.6, 1.15],
    [0.0, -1.35, 1.75],
    [1.25, -0.85, 2.35],
    [0.65, -2.25, 2.95],
  ];
  private focusRing!: THREE.Mesh;
  private focusLabel: THREE.Sprite | null = null;
  private focusLabelName = '';
  private woman!: THREE.Group;
  private womanYoung = 0; // 0..1 the choice's little moment
  private choiceAsked = false;
  private water!: Water;
  private door!: THREE.Mesh;
  private doorOpen = false;
  private goldPlate = new Plate(GOLD, 1.0);
  private bluePlate = new Plate(BLUE, 1.0);
  private goldPlatePos = new THREE.Vector3(-7, TERRACE_Y, -17);
  private bluePlatePos = new THREE.Vector3(7, TERRACE_Y, -18);
  private sundialPos = new THREE.Vector3(0, TERRACE_Y, -23);
  private gnomonShadows: THREE.Mesh[] = [];

  // ---- V: footprints of yesterday (the lost girl in the grove) ----
  /** The moment of her evening you are looking at: 0 = 5 PM yesterday … 0.8 asleep … 1 = now. */
  private girlT = 1;
  private girlFound = false;
  private seenAsleep = false;
  private girlLooking = 0; // −1 looking back, +1 toward now
  private ghostGirl!: THREE.Group;
  private realGirl!: THREE.Group;
  private footprints!: THREE.InstancedMesh;
  private zzz!: THREE.Sprite;
  private readonly stairsTop = new THREE.Vector3(-10.2, TERRACE_Y, -23);
  /** The grove stairs' little gate: locked from the temple side until the temple door opens. */
  private stairGate = new THREE.Group();
  private readonly stairsBottom = new THREE.Vector3(-19.6, 0, -23);

  // ---- VI: the bell across time (the still pool shows Tārā, back home) ----
  /** Which of Tārā's days the pool shows (years after the night you left; your own, not shared). */
  private taraYears = TARA_TODAY;
  private taraLooking = 0; // −1 going back through her days, +1 toward today
  private bellRang = false;
  private bellSolveAt = 0;
  private taps = new RhythmTaps();
  private lastTapAt = -99;
  private lastWrongAt = -99;
  private poolTold = false;
  private bellSwing = 0;
  private bell = new THREE.Group();
  private bellBody = new THREE.Group();
  private ripples: { mesh: THREE.Mesh; age: number }[] = [];
  private rippleNext = 0;
  private poolWater!: THREE.Mesh;
  private taraFrame = new THREE.Group();
  private taraCanvas!: HTMLCanvasElement;
  private taraCtx!: CanvasRenderingContext2D;
  private taraTex!: THREE.CanvasTexture;
  private taraKey = '';
  private taraClock = 0;

  // ---- the Time Echo ----
  private echoState: 'idle' | 'recording' | 'playing' = 'idle';
  private samples: { x: number; y: number; z: number; h: number }[] = [];
  private sampleClock = 0;
  private echoIndex = 0;
  private echoHold = 0;
  private echoPos = new THREE.Vector3();
  private echoHuman: HumanCharacter | null = null;
  private echoStand!: THREE.Group;
  private echoGroup = new THREE.Group();
  private echoLast = new THREE.Vector3();
  private recordMarker!: THREE.Mesh;

  protected sky() {
    return { top: 0x4d8ad6, horizon: 0xf6d9a6, bottom: 0x5b4a34, fog: 0xeed8b0, fogNear: 40, fogFar: 150, sun: 0xfff0d0, sunI: 2.6, amb: 0xcfe0ff, ambI: 1.0 };
  }

  usablePowers(): PowerId[] {
    return ['time', 'echo'];
  }

  protected startPose() {
    return { pos: new THREE.Vector3(0, 0, 15), yaw: 0 };
  }

  // ───────────── the world ─────────────

  protected build(): void {
    const r = this.root;
    // Ground: south bank (village), north bank (temple), and the terrace
    // The footpath turns by the broken pot, then curves back to the bridge.
    const path = (x: number, z: number) => {
      const bend = -3.6 * Math.exp(-((z + 7.3) ** 2) / 24);
      const lane = Math.abs(x - bend) - 1.25;
      const clearing = Math.hypot(x + 4.8,z + 7.6) - 2.1;
      return 1 - THREE.MathUtils.smoothstep(Math.min(lane,clearing) + .18*Math.sin(5*z+x), -.27, .67);
    };
    r.add(slab(80, 34, 0x7da35a, 0, .6, path).translateZ(15));
    r.add(slab(80, 40, 0x86a85e, 0).translateZ(-26));
    this.floors.push({ rect: [-40, 40, STREAM[1], 32], y: 0 });
    this.floors.push({ rect: [-40, 40, -46, STREAM[0]], y: 0 });
    r.add(mountains(16, 110));

    // The stream (not walkable) with its banks
    this.water = new Water(80, STREAM[1] - STREAM[0] + 0.6, 0x3b8fc2);
    this.water.mesh.position.set(0, -0.35, (STREAM[0] + STREAM[1]) / 2);
    r.add(this.water.mesh);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(80, 0.4, STREAM[1] - STREAM[0]), mat(0x5c4a33));
    bed.position.set(0, -0.9, (STREAM[0] + STREAM[1]) / 2);
    r.add(bed);

    // Village: huts, trees, rocks
    const huts: [number, number, number][] = [[-12, 10, 0.3], [-14, 3, -0.2], [11, 12, 0.6], [14, 4, -0.5], [-9, 20, 0.1], [9, 22, -0.3]];
    for (const [x, z, ry] of huts) {
      const h = hut(3.2, 3.2, 2.3);
      h.position.set(x, 0, z);
      h.rotation.y = ry + (x < 0 ? Math.PI / 2 : -Math.PI / 2);
      r.add(h);
      this.walls.push({ rect: [x - 1.8, x + 1.8, z - 1.8, z + 1.8] });
    }
    const trees: [number, number, number][] = [[-18, 14, 5], [17, 18, 6], [-20, -14, 6], [18, -20, 7], [-37, -20, 5.5], [20, 0, 5], [-24, 2, 6]];
    for (const [x, z, h] of trees) {
      const t = tree(h, 0x3f8f4a, 0x6b4a2b, Math.random() < 0.4 ? 'palm' : 'round');
      t.position.set(x, 0, z);
      r.add(t);
      this.walls.push({ rect: [x - 0.4, x + 0.4, z - 0.4, z + 0.4] });
    }
    for (let i = 0; i < 18; i++) {
      const k = rock(0.4 + Math.random() * 0.6);
      const side = Math.random() < 0.5 ? 1 : -1;
      k.position.x = side * (6 + Math.random() * 20);
      k.position.z = -30 + Math.random() * 58;
      if (Math.abs(k.position.z - (STREAM[0] + STREAM[1]) / 2) < 3.5) continue;
      r.add(k);
    }

    // ---- I: the old woman, her well and her pot ----
    const wellObj = well(0.9);
    wellObj.position.set(-6.5, 0, 7);
    r.add(wellObj);
    this.walls.push({ rect: [-7.5, -5.5, 6, 8] });
    this.woman = villager(0xb91c1c, 0x8d5a3b, 0xd6d3d1, 1.55);
    this.woman.position.set(-4.6, 0, 6.2);
    this.woman.rotation.y = Math.PI * 0.75;
    r.add(this.woman);
    this.walls.push({ rect: [-5, -4.2, 5.8, 6.6] });
    const potPos = new THREE.Vector3(-3.4, 0, 7.6);
    this.buildPot(potPos);
    this.pot = { name: 'CLAY POT', pos: potPos, t: 1, rate: 0.5, past: 'WHOLE', future: 'BROKEN', span: '1 MINUTE', active: () => this.lockIndex === 0 || this.lockIndex > 0 };

    // ---- II: the fallen bridge ----
    this.buildBridge();
    this.bridge = { name: 'OLD BRIDGE', pos: new THREE.Vector3(0, 0, -1.2), t: 1, rate: 0.26, past: 'STANDING', future: 'FALLEN', span: '50 YEARS', active: () => true };
    this.floors.push({ rect: [-1.3, 1.3, STREAM[0] - 0.4, STREAM[1] + 0.4], y: 0.32, on: () => this.bridge.t < 0.05 });
    const sign = textSprite('THE OLD BRIDGE', '#fde68a', 3.2, 'fell in the great flood');
    sign.position.set(-2.6, 2.2, -1.2);
    r.add(sign);

    // ---- III & IV: the terrace, the mango seed, the temple ----
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(22, TERRACE_Y, 12), mat(0xb7a07a));
    terrace.position.set(0, TERRACE_Y / 2, -20);
    terrace.castShadow = true;
    terrace.receiveShadow = true;
    r.add(terrace);
    this.floors.push({ rect: [-11, 11, -26, -14], y: TERRACE_Y });
    // The terrace walls: solid from below; a lower lip where the mango's last branch arrives
    this.walls.push({ rect: [-11, 4.4, -14.1, -13.9], top: TERRACE_Y });
    this.walls.push({ rect: [7.4, 11, -14.1, -13.9], top: TERRACE_Y });
    this.walls.push({ rect: [4.4, 7.4, -14.1, -13.9], top: 2.9 });
    this.walls.push({ rect: [-11.1, -10.9, -26, -24], top: TERRACE_Y });
    this.walls.push({ rect: [-11.1, -10.9, -22, -14], top: TERRACE_Y });
    // Under the stairs: walkers on the ground can't slip in beneath the terrace
    this.walls.push({ rect: [-11.1, -10.9, -24, -22], top: 2.4 });
    this.walls.push({ rect: [10.9, 11.1, -26, -14], top: TERRACE_Y });
    this.walls.push({ rect: [-11, 11, -26.1, -25.9], top: TERRACE_Y });
    const terraceSign = textSprite('THE TEMPLE OF THE SUNDIAL', '#fde68a', 4.2, 'no stairs: only a mango tree');
    terraceSign.position.set(-3, TERRACE_Y + 2.6, -14.2);
    r.add(terraceSign);

    this.buildMango();
    this.mango = { name: 'MANGO SEED', pos: TRUNK.clone(), t: 0, rate: 0.16, past: 'SEED', future: 'FALLEN, OLD', span: '200 YEARS', active: () => this.lockIndex >= 2 };
    this.mango.pos.z += 0.9;

    this.buildTemple();
    this.buildGrove();
    this.buildPool();
    this.goldPlate.group.position.copy(this.goldPlatePos);
    this.bluePlate.group.position.copy(this.bluePlatePos);
    r.add(this.goldPlate.group, this.bluePlate.group);

    // ---- the Time Echo (a golden see-through you) ----
    this.echoStand = new THREE.Group();
    const ghost = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.1, 4, 10), glowMat(GOLD, 0.45));
    ghost.position.y = 0.9;
    this.echoStand.add(ghost);
    this.echoGroup.add(this.echoStand);
    this.echoGroup.visible = false;
    r.add(this.echoGroup);
    void loadHumanAssets()
      .then((assets) => {
        if (this.disposed) return; // left 5D before the model arrived
        const h = new HumanCharacter(assets, 1.85);
        h.group.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.isMesh) {
            m.material = new THREE.MeshStandardMaterial({ color: GOLD, emissive: 0xb7791f, emissiveIntensity: 0.6, transparent: true, opacity: 0.55, roughness: 0.4 });
            m.castShadow = false;
          }
        });
        this.echoHuman = h;
        this.echoStand.visible = false;
        this.echoGroup.add(h.group);
      })
      .catch(() => {
        // No model: the simple golden stand-in stays as your echo
      });
    this.recordMarker = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.7, 32), glowMat(GOLD, 0.7));
    this.recordMarker.rotation.x = -Math.PI / 2;
    this.recordMarker.visible = false;
    r.add(this.recordMarker);

    // Focus ring around the time thing you'd scrub
    this.focusRing = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.05, 8, 48), glowMat(0xfde68a, 0.85));
    this.focusRing.rotation.x = Math.PI / 2;
    this.focusRing.visible = false;
    r.add(this.focusRing);

    this.things = [this.pot, this.bridge, this.mango];

    // Spots
    this.spots.push({
      pos: this.woman.position,
      radius: 2.6,
      prompt: () => (this.lockIndex >= 1 && !this.choiceAsked ? 'Talk to the old woman' : null),
      use: () => this.askWoman(),
    });
  }

  private buildPot(at: THREE.Vector3): void {
    // A lathe pot cut into six curved shards; each flies between "whole" and "broken"
    const profile = [
      new THREE.Vector2(0.01, 0), new THREE.Vector2(0.28, 0.02), new THREE.Vector2(0.42, 0.2), new THREE.Vector2(0.46, 0.38),
      new THREE.Vector2(0.38, 0.58), new THREE.Vector2(0.22, 0.7), new THREE.Vector2(0.24, 0.8),
    ];
    const clay = mat(0xb45309, { side: THREE.DoubleSide });
    const n = 6;
    for (let i = 0; i < n; i++) {
      const geo = new THREE.LatheGeometry(profile, 6, (i / n) * Math.PI * 2, (Math.PI * 2) / n);
      const m = new THREE.Mesh(geo, clay);
      m.castShadow = true;
      const whole = at.clone();
      const wholeRot = new THREE.Euler(0, 0, 0);
      const a = (i / n) * Math.PI * 2 + 0.4;
      const broken = new THREE.Vector3(at.x + Math.cos(a) * (0.7 + (i % 2) * 0.4), 0.02, at.z + Math.sin(a) * (0.7 + (i % 3) * 0.3));
      const brokenRot = new THREE.Euler(Math.PI / 2 + (i % 2) * 0.4, a, (i % 3) * 0.5);
      this.shards.push({ mesh: m, whole, wholeRot, broken, brokenRot });
      this.root.add(m);
    }
  }

  private buildBridge(): void {
    const wood = mat(0x8b5a2b);
    const n = 11;
    for (let i = 0; i < n; i++) {
      const z = STREAM[1] + 0.4 - (i / (n - 1)) * (STREAM[1] - STREAM[0] + 0.8);
      const p = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.34), wood);
      p.castShadow = true;
      p.receiveShadow = true;
      const whole = new THREE.Vector3(0, 0.26, z);
      const broken = new THREE.Vector3(3 + i * 1.7 + Math.sin(i) * 0.8, -0.32, (STREAM[0] + STREAM[1]) / 2 + Math.cos(i * 1.7) * 1.2);
      const brokenRot = new THREE.Euler(0.15 * Math.sin(i), i * 0.9, 0.1);
      this.planks.push({ mesh: p, whole, broken, brokenRot });
      this.root.add(p);
    }
    const ropeMat = mat(0xd6c29a);
    for (const x of [-1.25, 1.25]) {
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, STREAM[1] - STREAM[0] + 1, 6), ropeMat);
      rope.rotation.x = Math.PI / 2;
      rope.position.set(x, 1.05, (STREAM[0] + STREAM[1]) / 2);
      this.ropes.push(rope);
      this.root.add(rope);
    }
    // Posts on both banks (they never fell)
    for (const z of [STREAM[1] + 0.5, STREAM[0] - 0.5]) {
      for (const x of [-1.25, 1.25]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.3, 6), wood);
        post.position.set(x, 0.65, z);
        post.castShadow = true;
        this.root.add(post);
      }
    }
  }

  private buildMango(): void {
    const g = this.mangoTree;
    g.position.copy(TRUNK);
    this.root.add(g);
    this.seed = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), mat(0x92400e));
    this.seed.scale.set(1, 0.7, 1.3);
    this.seed.position.y = 0.1;
    g.add(this.seed);
    const mound = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 0.12, 12), mat(0x5c3d22));
    mound.position.y = 0.04;
    g.add(mound);
    this.trunkMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 1, 8), mat(0x6b4423));
    this.trunkMesh.castShadow = true;
    g.add(this.trunkMesh);
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6 - i * 0.2, 1), mat(i % 2 ? 0x2f7d32 : 0x3a9440));
      c.castShadow = true;
      this.canopy.push(c);
      g.add(c);
    }
    for (let i = 0; i < 8; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), mat(0xf59e0b));
      this.fruit.push(f);
      g.add(f);
    }
    // Branch steps: the floors appear only while the tree is in its prime
    this.stepSpots.forEach(([dx, dz, y], i) => {
      const step = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.7, 0.22, 10), mat(0x7c4a24));
      step.position.set(dx, y - 0.11, dz);
      step.castShadow = true;
      step.receiveShadow = true;
      this.steps.push(step);
      g.add(step);
      this.floors.push({ disc: [TRUNK.x + dx, TRUNK.z + dz, 0.9], y, on: () => this.treePrime() && this.stepGrown(i) > 0.95 });
    });
    this.walls.push({ rect: [TRUNK.x - 0.4, TRUNK.x + 0.4, TRUNK.z - 0.4, TRUNK.z + 0.4], on: () => this.mango.t > 0.3 && this.mango.t < 0.9 });
  }

  private buildGrove(): void {
    const r = this.root;
    // Stone stairs down the west side of the terrace
    const run = this.stairsTop.x - this.stairsBottom.x;
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(run, TERRACE_Y), 0.3, 2), mat(0xa8936b));
    ramp.position.set((this.stairsTop.x + this.stairsBottom.x) / 2 - 0.4, TERRACE_Y / 2 - 0.12, -23);
    ramp.rotation.z = Math.atan2(TERRACE_Y, run);
    ramp.castShadow = true;
    ramp.receiveShadow = true;
    r.add(ramp);
    for (let i = 0; i < 9; i++) {
      const k = i / 8;
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 2.05), mat(0x8d7a56));
      step.position.set(this.stairsBottom.x + run * k, TERRACE_Y * k + 0.06, -23);
      r.add(step);
    }
    this.floors.push({
      rect: [-19.6, -10.9, -24, -22],
      y: (x) => TERRACE_Y * clamp01((x - this.stairsBottom.x) / run),
    });
    // Until the temple door opens the stairs' gate is shut (the mango tree is the only way up)
    const stairsShut = () => this.lockIndex <= 2;
    this.walls.push({ rect: [-20.1, -15, -24.15, -21.85], on: stairsShut });
    const wood = mat(0x7c5a32);
    for (const z of [-24.15, -21.85]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 0.22), wood);
      post.position.set(-19.9, 0.75, z);
      this.stairGate.add(post);
    }
    for (const y of [0.45, 1.05]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 2.3), wood);
      bar.position.set(-19.9, y, -23);
      this.stairGate.add(bar);
    }
    const lockMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.22), mat(0xf5c451, { metalness: 0.6, roughness: 0.3 }));
    lockMesh.position.set(-20.0, 0.78, -23);
    this.stairGate.add(lockMesh);
    const gateNote = textSprite('LOCKED', '#fde68a', 1.4, 'opened from the temple side');
    gateNote.position.set(-20.4, 2.1, -23);
    this.stairGate.add(gateNote);
    r.add(this.stairGate);
    this.walls.push({ rect: [-15, -11, -24.2, -24.0], top: TERRACE_Y });
    this.walls.push({ rect: [-15, -11, -22.0, -21.8], top: TERRACE_Y });
    const stairSign = textSprite('THE GROVE', '#bbf7d0', 2.8, 'where the little girl got lost');
    stairSign.position.set(-14, 3.2, -25.2);
    r.add(stairSign);

    // The hedge grove (a little maze) and its three hollow trees
    const hedgeMat = mat(0x2f6b34);
    for (const [x0, x1, z0, z1] of GROVE_HEDGES) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 1.8, z1 - z0), hedgeMat);
      h.position.set((x0 + x1) / 2, 0.9, (z0 + z1) / 2);
      h.castShadow = true;
      h.receiveShadow = true;
      r.add(h);
      this.walls.push({ rect: [x0, x1, z0, z1], top: 1.8 });
    }
    const [gx0, gx1, gz0, gz1] = GROVE_BOUNDS;
    const moss = new THREE.Mesh(new THREE.PlaneGeometry(gx1 - gx0, gz1 - gz0), mat(0x5d8a45));
    moss.rotation.x = -Math.PI / 2;
    moss.position.set((gx0 + gx1) / 2, 0.02, (gz0 + gz1) / 2);
    moss.receiveShadow = true;
    r.add(moss);
    const gateSign = textSprite('THE GROVE GATE', '#bbf7d0', 2.6, 'hold Q here to look back to yesterday');
    gateSign.position.set(GROVE_GATE.x, 2.9, GROVE_GATE.z + 1.4);
    r.add(gateSign);
    // Glowing "sand of time" at the gate
    const sand = new THREE.Mesh(new THREE.CircleGeometry(1.4, 32), new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.35, depthWrite: false }));
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(GROVE_GATE.x, 0.04, GROVE_GATE.z - 0.6);
    r.add(sand);

    HOLLOWS.forEach(([hx, hz], i) => {
      const g = new THREE.Group();
      g.position.set(hx, 0, hz);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 3.2, 10), mat(0x5b3a1e));
      trunk.position.y = 1.6;
      trunk.castShadow = true;
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.9, 1), mat(i === 0 ? 0x2f7d32 : 0x3a8a3c));
      crown.position.y = 3.9;
      crown.castShadow = true;
      // The dark hole, facing into the grove
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.42, 18), new THREE.MeshBasicMaterial({ color: 0x0b0704 }));
      const face = new THREE.Vector3(-20 - hx, 0, -36 - hz).normalize();
      hole.position.set(face.x * 0.86, 0.75, face.z * 0.86);
      hole.lookAt(face.x * 3, 0.75, face.z * 3);
      g.add(trunk, crown, hole);
      r.add(g);
      this.walls.push({ rect: [hx - 0.8, hx + 0.8, hz - 0.8, hz + 0.8], top: 3 });
      this.spots.push({
        pos: new THREE.Vector3(hx, 0, hz),
        radius: 2.3,
        prompt: () => (this.lockIndex === 4 && !this.girlFound ? 'Look inside the hollow tree' : null),
        use: () => this.lookInHollow(i),
      });
    });

    // Her golden see-through shadow from yesterday, and her footprints
    this.ghostGirl = villager(0xf5c451, 0xf5c451, 0xf5c451, 1.05);
    this.ghostGirl.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.material = new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xb7791f, emissiveIntensity: 0.8, transparent: true, opacity: 0.5, depthWrite: false });
        m.castShadow = false;
      }
    });
    this.ghostGirl.visible = false;
    r.add(this.ghostGirl);
    const foot = new THREE.CircleGeometry(0.11, 10);
    foot.rotateX(-Math.PI / 2);
    foot.scale(1, 1, 1.7);
    this.footprints = new THREE.InstancedMesh(foot, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }), 28);
    this.footprints.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(28 * 3), 3);
    this.footprints.frustumCulled = false;
    r.add(this.footprints);
    this.zzz = textSprite('z z z', '#fde68a', 1.4);
    this.zzz.visible = false;
    r.add(this.zzz);
    // The girl herself, asleep and out of sight inside her hollow until you find her
    this.realGirl = villager(0xec4899, 0x8d5a3b, 0x1f1a17, 1.05);
    this.realGirl.visible = false;
    r.add(this.realGirl);
  }

  /** VI: a round stone pool of still water beside the temple. From lock VI on it shows Tārā. */
  private buildPool(): void {
    const r = this.root;
    const P = POOL;
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.72, 0.42, 30), mat(0xb8a47c));
    basin.position.set(P.x, TERRACE_Y + 0.21, P.z);
    basin.castShadow = true;
    basin.receiveShadow = true;
    const lip = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.1, 8, 44), mat(0x9c8660));
    lip.rotation.x = Math.PI / 2;
    lip.position.set(P.x, TERRACE_Y + 0.43, P.z);
    this.poolWater = new THREE.Mesh(
      new THREE.CircleGeometry(1.45, 40),
      new THREE.MeshStandardMaterial({ color: 0x1e4f74, emissive: 0x0b2a44, emissiveIntensity: 0.5, roughness: 0.08, metalness: 0.25 })
    );
    this.poolWater.rotation.x = -Math.PI / 2;
    this.poolWater.position.set(P.x, TERRACE_Y + 0.44, P.z);
    r.add(basin, lip, this.poolWater);
    for (const [dx, dz, s] of [[0.75, -0.55, 0.24], [-0.85, -0.35, 0.19], [0.25, -1.0, 0.2]] as [number, number, number][]) {
      const pad = new THREE.Mesh(new THREE.CircleGeometry(s, 12, 0.5, Math.PI * 1.8), mat(0x3f8f4a));
      pad.rotation.x = -Math.PI / 2;
      pad.position.set(P.x + dx, TERRACE_Y + 0.455, P.z + dz);
      r.add(pad);
    }
    // You can't wade in (a low rim: the camera passes over it)
    this.walls.push({ rect: [P.x - 1.7, P.x + 1.7, P.z - 1.7, P.z + 1.7], top: TERRACE_Y + 0.5 });

    // Ripples when the bell rings
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.86, 1.0, 44), new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0, depthWrite: false }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(P.x, TERRACE_Y + 0.46, P.z);
      m.visible = false;
      r.add(m);
      this.ripples.push({ mesh: m, age: 9 });
    }

    // Tārā's bell, hanging over the water from a little wooden post on the rim
    const wood = mat(0x7c5a32);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 0.14), wood);
    post.position.y = 0.725;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.1), wood);
    arm.position.set(0.36, 1.41, 0);
    this.bell.add(post, arm);
    const brass = mat(0xf5c451, { metalness: 0.7, roughness: 0.3, flatShading: false, emissive: 0x7a4f0a, emissiveIntensity: 0.35, side: THREE.DoubleSide });
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 5), mat(0xdc2626));
    cord.position.y = -0.12;
    const shell = new THREE.Mesh(
      new THREE.LatheGeometry([new THREE.Vector2(0.02, 0), new THREE.Vector2(0.1, -0.03), new THREE.Vector2(0.14, -0.15), new THREE.Vector2(0.17, -0.31), new THREE.Vector2(0.25, -0.42), new THREE.Vector2(0.26, -0.45)], 20),
      brass
    );
    shell.position.y = -0.24;
    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), brass);
    clapper.position.y = -0.66;
    this.bellBody.position.set(0.72, 1.37, 0);
    this.bellBody.add(cord, shell, clapper);
    this.bell.add(this.bellBody);
    const bx = P.x + 1.3;
    const bz = P.z + 0.95;
    this.bell.position.set(bx, TERRACE_Y, bz);
    this.bell.rotation.y = Math.atan2(-(P.z - bz), P.x - bx); // the arm points over the water
    r.add(this.bell);

    // Her picture, rising out of the still water in a brass frame (it turns to face you)
    this.taraCanvas = document.createElement('canvas');
    this.taraCanvas.width = TARA_W;
    this.taraCanvas.height = TARA_H;
    this.taraCtx = this.taraCanvas.getContext('2d')!;
    this.taraTex = new THREE.CanvasTexture(this.taraCanvas);
    this.taraTex.colorSpace = THREE.SRGBColorSpace;
    const fw = 3.8;
    const fh = (fw * TARA_H) / TARA_W;
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), new THREE.MeshBasicMaterial({ map: this.taraTex, toneMapped: false, fog: false }));
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(fw + 0.24, fh + 0.24), new THREE.MeshBasicMaterial({ color: 0xf5c451, toneMapped: false, fog: false }));
    frame.position.z = -0.02;
    const halo = new THREE.Mesh(
      new THREE.PlaneGeometry(fw + 1.0, fh + 1.0),
      new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false, fog: false })
    );
    halo.position.z = -0.05;
    this.taraFrame.add(halo, frame, pic);
    this.taraFrame.position.set(P.x, TERRACE_Y + 1.75 + fh / 2, P.z);
    this.taraFrame.visible = false;
    r.add(this.taraFrame);
    // A soft column of light from the water up to the picture
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.35, 1.3, 28, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
    );
    beam.position.set(0, -fh / 2 - 0.62, 0);
    beam.name = 'beam';
    this.taraFrame.add(beam);
  }

  private atPool(): boolean {
    return this.near(POOL, POOL_REACH);
  }

  /** Which of Tārā's days the pool shows, in words. */
  private taraDay(years = this.taraYears): string {
    if (years < NIGHT_WINDOW) return 'THE NIGHT YOU LEFT';
    if (years > TARA_TODAY - 0.06) return 'TODAY';
    if (years < 1) {
      const mo = Math.max(1, Math.min(11, Math.round(years * 12)));
      return `${mo} MONTH${mo === 1 ? '' : 'S'} AFTER YOU LEFT`;
    }
    const y = Math.floor(years);
    return `${y} YEAR${y === 1 ? '' : 'S'} AFTER YOU LEFT`;
  }

  /** Draw her picture (only when the day or her mood changes, or ~10×/s while you are near). */
  private drawTara(dt: number, t: number): void {
    const night = this.taraYears < NIGHT_WINDOW;
    const m = taraOnDay(night ? 0 : this.taraYears);
    const day = this.taraDay();
    const key = `${m.age}|${m.scene}|${day}|${this.bellRang}`;
    this.taraClock -= dt;
    const close = Math.hypot(this.pos.x - POOL.x, this.pos.z - POOL.z) < 30;
    if (key === this.taraKey && (this.taraClock > 0 || !close)) return;
    this.taraKey = key;
    this.taraClock = 0.1;
    const c = this.taraCtx;
    c.setTransform(TARA_W / ART_W, 0, 0, TARA_PH / ART_H, 0, 0);
    drawTaraScene(c, ART_W, ART_H, m, { t, mood: night ? (this.bellRang ? 'happy' : 'sad') : undefined, ringing: night && this.bellRang });
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#0a0f1e';
    c.fillRect(0, TARA_PH, TARA_W, TARA_H - TARA_PH);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = night ? '#fde68a' : '#f1f5f9';
    c.font = 'bold 32px "Space Grotesk", sans-serif';
    c.fillText(`TĀRĀ, ${m.age} · ${day}`, TARA_W / 2, TARA_PH + 32, TARA_W - 24);
    const line = night
      ? this.bellRang
        ? 'she hears your bell… and she smiles!'
        : 'she is crying in the dark, by the gate'
      : m.scene === 'gate'
        ? 'every evening she waits by the gate'
        : 'she counts the days on the sundial';
    c.fillStyle = night ? (this.bellRang ? '#fde047' : '#93c5fd') : '#cbd5e1';
    c.font = '26px "Space Grotesk", sans-serif';
    c.fillText(line, TARA_W / 2, TARA_PH + 70, TARA_W - 24);
    this.taraTex.needsUpdate = true;
  }

  /** One tap of SPACE at the pool: the bell rings once. */
  private ringBell(): void {
    playBellTap(this.ctx.audio);
    this.bellSwing = 1;
    const rp = this.ripples[this.rippleNext];
    this.rippleNext = (this.rippleNext + 1) % this.ripples.length;
    rp.age = 0;
    if (this.bellRang) return;
    const now = performance.now() / 1000;
    if (this.taraYears >= NIGHT_WINDOW) {
      this.taps.clear();
      if (now - this.lastWrongAt > 2.6) {
        this.lastWrongAt = now;
        this.ctx.notifyCenterToast('SHE ISN’T SAD NOW · FIND THE NIGHT YOU LEFT (Q)', 2.4);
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
    this.taraYears = 0;
    this.taps.clear();
    this.taraKey = '';
    setBellRung();
    if (this.lockIndex !== 5) return;
    playTaraRhythm(this.ctx.audio, 0.6, 1318.5);
    this.bellSolveAt = this.elapsed + (byFriend ? 2.8 : 2.3);
    if (byFriend) this.ctx.notifyCenterToast('A FRIEND RANG THE BELL ACROSS TIME · TĀRĀ HEARD IT!', 2.4);
  }

  /** The pool, the bell and her picture, every frame. */
  private drawPool(dt: number, t: number): void {
    const show = this.lockIndex >= 5;
    this.taraFrame.visible = show;
    if (show) {
      this.drawTara(dt, t);
      const cam = this.ctx.camera.position;
      this.taraFrame.rotation.y = Math.atan2(cam.x - this.taraFrame.position.x, cam.z - this.taraFrame.position.z);
    }
    this.bellSwing = Math.max(0, this.bellSwing - dt * 1.4);
    this.bellBody.rotation.x = Math.sin(t * 20) * 0.5 * this.bellSwing * this.bellSwing;
    let flash = 0;
    for (const rp of this.ripples) {
      rp.age += dt;
      const k = rp.age / 1.3;
      rp.mesh.visible = k < 1;
      if (k >= 1) continue;
      const s = 0.15 + k * 1.25;
      rp.mesh.scale.set(s, s, 1);
      (rp.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - k);
      flash = Math.max(flash, 1 - k);
    }
    const w = this.poolWater.material as THREE.MeshStandardMaterial;
    w.emissive.setHex(this.bellRang ? 0x8a5a10 : show ? 0x173f63 : 0x0b2a44);
    w.emissiveIntensity = 0.5 + flash * 0.8 + (show ? 0.15 * Math.sin(t * 1.6) : 0);
  }

  private inGrove(): boolean {
    const [x0, x1, z0, z1] = GROVE_BOUNDS;
    const onStairs = this.pos.x < -11 && this.pos.z > -24.5 && this.pos.z < -21.5;
    return onStairs || (this.pos.x > x0 - 1 && this.pos.x < x1 + 1 && this.pos.z > z0 - 1 && this.pos.z < z1 + 6);
  }

  private lookInHollow(i: number): void {
    if (i !== 0) {
      this.ctx.audio.playPulse(330, 0.1, 'sine');
      this.ctx.notifyCenterToast(i === 1 ? 'JUST AN OLD OWL IN THIS ONE · “HOO?”' : 'ONLY DRY LEAVES IN THIS ONE', 2.0);
      this.ctx.narrate(['Not here. Look back in time (Q) and follow her golden shadow: it shows where she really went.']);
      return;
    }
    if (!this.seenAsleep) {
      this.ctx.notifyCenterToast('IT’S DARK INSIDE… YOU CAN’T TELL IF ANYONE IS THERE · LOOK BACK IN TIME FIRST', 2.4);
      return;
    }
    this.findGirl();
  }

  private findGirl(): void {
    if (this.girlFound) return;
    this.girlFound = true;
    const [hx, hz] = HOLLOWS[0];
    this.realGirl.visible = true;
    this.realGirl.position.set(hx + 1.3, 0, hz + 0.6);
    this.realGirl.rotation.y = Math.atan2(this.pos.x - this.realGirl.position.x, this.pos.z - this.realGirl.position.z);
    this.ctx.audio.playPulse(784, 0.22, 'triangle');
    this.ctx.tell([
      'A sleepy little girl blinks out of the hollow. “Is it morning already? I followed a butterfly and couldn’t find the way back, so I made a bed in this tree!”',
      'She takes your hand. Her grandfather will be so happy. You found her not by guessing, but by walking back along her evening, moment by moment.',
    ]);
    this.solve(4);
  }

  private buildTemple(): void {
    const stone = mat(0xd6c7a1);
    const darker = mat(0xa8936b);
    const z0 = -25.5;
    const z1 = -20;
    const walls: [number, number, number, number][] = [
      [-4, -3.6, z0, z1],
      [3.6, 4, z0, z1],
      [-4, 4, z0, z0 + 0.4],
      [-4, -1.2, z1 - 0.4, z1],
      [1.2, 4, z1 - 0.4, z1],
    ];
    for (const [x0, x1, za, zb] of walls) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 3.4, zb - za), stone);
      m.position.set((x0 + x1) / 2, TERRACE_Y + 1.7, (za + zb) / 2);
      m.castShadow = true;
      m.receiveShadow = true;
      this.root.add(m);
      this.walls.push({ rect: [x0, x1, za, zb] });
    }
    this.root.add(shrineTrim(TERRACE_Y, z1, z1-z0));
    // Shikhara: stacked tiers above the sanctum
    for (let i = 0; i < 5; i++) {
      const w = 8 - i * 1.3;
      const tier = new THREE.Mesh(new THREE.BoxGeometry(w, 0.9, (z1 - z0) - i * 0.8), i % 2 ? stone : darker);
      tier.position.set(0, TERRACE_Y + 3.4 + 0.45 + i * 0.9, (z0 + z1) / 2);
      tier.castShadow = true;
      this.root.add(tier);
    }
    const kalasha = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 10), mat(0xf5c451, { metalness: 0.6, roughness: 0.35 }));
    kalasha.position.set(0, TERRACE_Y + 8.4, (z0 + z1) / 2);
    this.root.add(kalasha);
    this.door = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.0, 0.25), mat(0x7c2d12));
    this.door.position.set(0, TERRACE_Y + 1.5, z1 - 0.2);
    this.door.castShadow = true;
    this.root.add(this.door);
    this.walls.push({ rect: [-1.2, 1.2, z1 - 0.4, z1], on: () => !this.doorOpen });
    const doorSign = textSprite('TWO PLATES · ONE MOMENT', '#fde68a', 3.6, 'both must be pressed at once');
    doorSign.position.set(0, TERRACE_Y + 4.2, z1 + 0.4);
    this.root.add(doorSign);

    // The sundial inside
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 0.7, 20), stone);
    base.position.set(this.sundialPos.x, TERRACE_Y + 0.35, this.sundialPos.z);
    this.root.add(base);
    const face = new THREE.Mesh(new THREE.CircleGeometry(1.05, 32), mat(0xf5ecd7));
    face.rotation.x = -Math.PI / 2;
    face.position.set(this.sundialPos.x, TERRACE_Y + 0.71, this.sundialPos.z);
    this.root.add(face);
    const gnomon = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.9, 4), mat(0x8a6d3b));
    gnomon.position.set(this.sundialPos.x, TERRACE_Y + 1.15, this.sundialPos.z);
    this.root.add(gnomon);
    for (let i = 0; i < 7; i++) {
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.95), new THREE.MeshBasicMaterial({ color: 0x1f2937, transparent: true, opacity: i === 3 ? 0.8 : 0 }));
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(this.sundialPos.x, TERRACE_Y + 0.72, this.sundialPos.z);
      sh.geometry.translate(0, 0.48, 0);
      this.gnomonShadows.push(sh);
      this.root.add(sh);
    }
    this.walls.push({ rect: [this.sundialPos.x - 1.1, this.sundialPos.x + 1.1, this.sundialPos.z - 1.1, this.sundialPos.z + 1.1] });
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    if (lock === 0) {
      this.ctx.grantPower('time');
      this.tellOnce([
        'An old woman sits by the village well. Her clay pot slipped a minute ago and broke. A minute ago… that’s just behind you on the road of time.',
        'Walk up to the pieces and HOLD Q. Watch which way they go.',
      ]);
    } else if (lock === 1) {
      this.ctx.narrate([
        'The village bridge fell in a great flood, fifty years ago. To the villagers it is gone forever. To you, fifty years is just a longer walk.',
        'Stand at the end of the bridge, by the posts, and hold Q. It will take longer: fifty years is a long way back.',
      ]);
      this.setCheckpoint(new THREE.Vector3(0, 0, 1.5), 0);
    } else if (lock === 2) {
      this.setCheckpoint(new THREE.Vector3(0, 0, -8), 0);
      this.ctx.narrate([
        'The temple sits up on a high terrace, and nobody ever built stairs. But someone planted a mango seed right below it…',
        'This time hold E, to go FORWARD. Seed, sapling, tree. Stop when its branches make steps up to the terrace. Too far, and you’ll see what happens to every tree in the end.',
      ]);
    } else if (lock === 3) {
      this.setCheckpoint(new THREE.Vector3(5.5, TERRACE_Y, -16), Math.PI);
      this.ctx.grantPower('echo');
      this.ctx.narrate([
        'The temple door wants two plates pressed at the very same moment, and they are far apart. One person can’t do it. Unless…',
        'Press T, walk onto the GOLD plate, press T again. You’ll jump back to where you started, and the you of a minute ago will walk to the gold plate all over again. Then you take the BLUE one.',
      ]);
    } else if (lock === 4) {
      this.girlT = 1;
      this.setCheckpoint(new THREE.Vector3(-8.5, TERRACE_Y, -23), Math.PI / 2);
      this.ctx.narrate([
        'The door is open… but an old priest is waiting there, worried. His little granddaughter wandered into the grove yesterday evening and never came home.',
        'Take the stone stairs down the west side of the terrace. At the grove gate, hold Q to look back to yesterday: you will see her golden shadow, where she was at each moment. Follow it (E brings it toward now).',
      ]);
    } else if (lock === 5) {
      this.taraYears = this.bellRang ? 0 : TARA_TODAY;
      this.taps.clear();
      // (A friend already rang it before you got here: it opens for you too)
      if (this.bellRang && this.bellSolveAt <= 0) this.bellSolveAt = this.elapsed + 2.3;
      // (R brings you straight to the pool: the walk back from the grove is already done once)
      this.setCheckpoint(POOL_STAND.clone(), 0);
      this.ctx.narrate([
        'Back up the stone stairs, beside the temple, there is a still pool. Look into its water: it shows home… and Tārā.',
      ]);
    } else if (lock === 6) {
      this.setCheckpoint(POOL_STAND.clone(), Math.atan2(-(0 - POOL_STAND.x), -(-19 - POOL_STAND.z)));
      this.ctx.narrate([
        'Now, into the temple. Inside stands a sundial, the oldest clock there is. Walk in, and hold SPACE beside it.',
      ]);
    }
  }

  private askWoman(): void {
    this.choiceAsked = true;
    this.ctx.ask('“Thank you, child! You turned my pot back to a minute ago. Could you turn ME back, fifty years? I’d be young again!”', [
      {
        label: 'Rewind her years',
        run: () => {
          this.womanYoung = 1;
          this.ctx.tell([
            'Her grey hair turns black, and she stands tall… and then she looks at her hands, puzzled.',
            '“Wait. Where are my grandchildren? Where is every song I learned? Put me back, child! Every wrinkle is a memory.”',
            'You let her go forward again. Rewinding a thing also rewinds everything it has lived through. Time is a road, and a life is everything along it.',
          ], () => (this.womanYoung = 0));
        },
      },
      {
        label: 'Leave her as she is',
        run: () =>
          this.ctx.tell([
            '“Ha! Good. I was only testing you,” she laughs. “Every year of mine is full of memories. I wouldn’t give one of them away.”',
            'Rewinding a thing also rewinds everything it has lived through. Some things are best left where time put them.',
          ]),
      },
    ]);
  }

  // ───────────── per frame ─────────────

  dispose(): void {
    this.echoHuman?.dispose();
    this.echoHuman = null;
    super.dispose();
  }

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    this.stairGate.visible = this.lockIndex <= 2;
    this.water.update(t);
    this.handleTimeTouch(dt, input);
    this.handleEcho(dt, input);
    this.drawThings(dt, t);
    this.drawPool(dt, t);

    let metric = '';
    let prompt: string | undefined;
    let strain = 0;
    let warp = 0;

    if (this.lockIndex === 0) {
      if (this.pot.t <= 0.02) {
        this.pot.t = 0;
        this.solve(0);
      }
    } else if (this.lockIndex === 1) {
      if (this.bridge.t < 0.05 && this.pos.z < STREAM[0] - 1.2) this.solve(1);
      if (this.bridge.t < 0.05 && this.pos.z > STREAM[1]) prompt = 'THE BRIDGE IS BACK! WALK ACROSS';
    } else if (this.lockIndex === 2) {
      if (this.pos.y > TERRACE_Y - 0.1 && this.pos.z < -14.2) this.solve(2);
      if (this.mango.t > 0.88 && this.near(this.mango.pos, 5)) prompt = 'TOO FAR! THE OLD TREE FELL. HOLD Q TO GO BACK';
    } else if (this.lockIndex === 3) {
      const gold = this.platePressed(this.goldPlatePos);
      const blue = this.platePressed(this.bluePlatePos);
      if (gold && blue) {
        this.doorOpen = true;
        this.solve(3);
      } else if (gold || blue) {
        prompt = gold ? 'GOLD PLATE PRESSED… THE BLUE ONE TOO, AT THE SAME TIME!' : 'BLUE PLATE PRESSED… THE GOLD ONE TOO, AT THE SAME TIME!';
      }
    } else if (this.lockIndex === 4) {
      this.updateGrove(dt, t);
      if (this.inGrove() && this.pos.y < 1) {
        const g = girlAt(this.girlT);
        const seen = this.ghostGirl.visible;
        prompt =
          this.girlLooking !== 0
            ? `LOOKING ${this.girlLooking < 0 ? 'BACK' : 'FORWARD'} IN TIME · ${timeLabel(this.girlT)}`
            : this.seenAsleep
              ? 'SHE CURLED UP IN THAT HOLLOW TREE! GO AND LOOK INSIDE (SPACE)'
              : seen
                ? g.asleep
                  ? 'SHE’S ASLEEP INSIDE A HOLLOW TREE: GET CLOSER'
                  : 'THERE’S HER SHADOW! WALK TO IT, THEN HOLD E TO SEE WHERE SHE WENT NEXT'
                : this.girlT > 0.95
                  ? 'HOLD Q TO LOOK BACK TO YESTERDAY EVENING'
                  : 'HER SHADOW IS SOMEWHERE ELSE: LOOK BACK (Q) OR FORWARD (E)';
      } else if (!this.girlFound) {
        prompt = this.pos.y > TERRACE_Y - 0.2 ? 'TAKE THE STONE STAIRS DOWN THE WEST SIDE OF THE TERRACE' : 'GO TO THE GROVE GATE';
      }
      metric = `HER EVENING · ${timeLabel(this.girlT)}\n◀ Q back to yesterday · now ▶ E`;
    } else if (this.lockIndex === 5) {
      const at = this.atPool();
      const now = performance.now() / 1000;
      if (at && !this.poolTold) {
        this.poolTold = true;
        this.ctx.narrate([
          'The still water shows home: Tārā, today. You can’t speak across all those years… but her little brass bell can ring across time.',
          'Hold Q to go back along her days, to the night you left. Then ring the bell (tap SPACE) in your rhythm.',
        ]);
      }
      if (at && this.pressed(input, 'Space')) {
        input.justPressed.delete('Space');
        this.ringBell();
      }
      // Four taps or more, then quiet, and it wasn't the rhythm: show it again
      if (!this.bellRang && this.taps.count() >= 4 && now - this.lastTapAt > 1.25) {
        this.taps.clear();
        this.ctx.notifyCenterToast(`NOT QUITE… TAP IT LIKE THIS: ${RHYTHM_WORDS}`, 3);
      }
      if (this.bellRang && this.bellSolveAt > 0 && this.elapsed >= this.bellSolveAt) {
        this.bellSolveAt = 0;
        this.solve(5);
      }
      const night = this.taraYears < NIGHT_WINDOW;
      const n = now - this.lastTapAt < 1.6 ? Math.min(4, this.taps.count()) : 0;
      if (!at) {
        prompt = this.pos.y < TERRACE_Y - 0.2 ? 'GO BACK UP THE STONE STAIRS TO THE TEMPLE COURTYARD' : 'GO TO THE STILL POOL BESIDE THE TEMPLE: IT SHOWS HOME';
      } else {
        prompt = this.bellRang
          ? 'SHE HEARD YOU! TĀRĀ IS SMILING ✦'
          : night
            ? n > 0
              ? `RINGING ${'●'.repeat(n)}${'○'.repeat(4 - n)} · ${RHYTHM_WORDS}`
              : `SHE IS CRYING… TAP SPACE IN YOUR RHYTHM: ${RHYTHM_WORDS}`
            : this.taraLooking !== 0
              ? `${this.taraLooking < 0 ? 'BACK' : 'FORWARD'} THROUGH TĀRĀ’S DAYS · ${this.taraDay()}`
              : 'HOLD Q TO GO BACK THROUGH TĀRĀ’S DAYS, TO THE NIGHT YOU LEFT';
        const age = taraOnDay(night ? 0 : this.taraYears).age;
        metric = `TĀRĀ, ${age} · ${this.taraDay()}\nTHE NIGHT YOU LEFT ◀ Q ${timeBar(this.taraYears / TARA_TODAY)} E ▶ TODAY`;
      }
    } else if (this.lockIndex === 6) {
      const k = this.holdToFinish(dt, input, this.sundialPos, 2.4, 2.6, 6);
      warp = k * 0.8;
      strain = k * 0.5;
      this.gnomonShadows.forEach((sh, i) => {
        const spread = (i - 3) * 0.32 * smooth(k);
        sh.rotation.z = spread + Math.sin(t * 0.3) * 0.05;
        (sh.material as THREE.MeshBasicMaterial).opacity = i === 3 ? 0.8 : 0.65 * smooth(k);
      });
      if (this.near(this.sundialPos, 2.4)) prompt = k > 0 ? `THE SHADOW IS SPLITTING… ${Math.round(k * 100)}%` : 'HOLD SPACE BY THE SUNDIAL';
    }

    if (this.focus) {
      metric = `${this.focus.name} · ${this.focus.past} ◀ ${timeBar(this.focus.t)} ▶ ${this.focus.future} · ${this.focus.span}`;
      if (this.scrubbing !== 0) {
        strain = Math.max(strain, 0.35);
        warp = Math.max(warp, 0.18);
      }
    }
    if (this.echoState === 'recording') {
      const left = Math.max(0, 20 - this.samples.length / 30);
      metric = `${metric ? metric + '\n' : ''}⏺ TIME ECHO RECORDING · press T to send yourself back (${left.toFixed(0)}s left)`;
    } else if (this.echoState === 'playing') {
      metric = `${metric ? metric + '\n' : ''}✦ YOUR ECHO IS WALKING · ${this.echoIndex < this.samples.length ? 'replaying your last minute' : `standing still for ${Math.ceil(this.echoHold)}s`}`;
    }

    const active: PowerId[] = [];
    if (this.scrubbing !== 0) active.push('time');
    if (this.echoState !== 'idle') active.push('echo');
    return { metricText: metric, centerPrompt: prompt, strainLevel: strain, warpPulse: warp, activePowers: active };
  }

  /** Her golden shadow at the moment you're looking at, with footprints just behind it. */
  private updateGrove(dt: number, t: number): void {
    const g = girlAt(this.girlT);
    const near = this.inGrove() && Math.hypot(g.pos.x - this.pos.x, g.pos.z - this.pos.z) < 10 && !this.girlFound;
    this.ghostGirl.visible = near && !g.asleep;
    this.ghostGirl.position.copy(g.pos);
    this.ghostGirl.rotation.y = g.heading + Math.PI;
    this.ghostGirl.position.y = Math.abs(Math.sin(t * 6)) * 0.05;
    this.zzz.visible = near && g.asleep;
    this.zzz.position.set(HOLLOWS[0][0], 3.4 + Math.sin(t * 1.5) * 0.15, HOLLOWS[0][1]);
    if (near && g.asleep) this.seenAsleep = true;
    // Footprints: the last little stretch of her walk before this moment
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    for (let i = 0; i < 28; i++) {
      const tt = Math.min(this.girlT, ASLEEP_AT) - i * 0.006;
      const show = this.inGrove() && !this.girlFound && tt > 0 && i > 0;
      if (!show) {
        m.makeScale(0, 0, 0);
      } else {
        const p = girlAt(tt);
        const side = i % 2 ? 0.13 : -0.13;
        const ox = Math.cos(p.heading) * side;
        const oz = -Math.sin(p.heading) * side;
        const far = Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z) > 10;
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.heading);
        m.compose(new THREE.Vector3(p.pos.x + ox, 0.05, p.pos.z + oz), q, far ? new THREE.Vector3(0, 0, 0) : new THREE.Vector3(1, 1, 1));
      }
      this.footprints.setMatrixAt(i, m);
      const fade = 1 - i / 28;
      col.setRGB(0.99 * fade + 0.2, 0.85 * fade + 0.15, 0.45 * fade + 0.1);
      this.footprints.setColorAt(i, col);
    }
    this.footprints.instanceMatrix.needsUpdate = true;
    if (this.footprints.instanceColor) this.footprints.instanceColor.needsUpdate = true;
    void dt;
  }

  private platePressed(p: THREE.Vector3): boolean {
    if (this.anyoneNear(p, 1.05)) return true;
    return this.echoGroup.visible && Math.hypot(this.echoPos.x - p.x, this.echoPos.z - p.z) < 1.05 && Math.abs(this.echoPos.y - p.y) < 1;
  }

  private handleTimeTouch(dt: number, input: InputState): void {
    // In the grove (lock V), Q / E move the moment of the girl's evening you are looking at
    if (this.lockIndex === 4 && this.inGrove()) {
      this.focus = null;
      this.focusRing.visible = false;
      if (this.focusLabel) this.focusLabel.visible = false;
      const back = this.held(input, 'KeyQ');
      const fwd = this.held(input, 'KeyE');
      this.girlLooking = back !== fwd ? (back ? -1 : 1) : 0;
      this.scrubbing = this.girlLooking;
      if (this.girlLooking !== 0) {
        this.girlT = clamp01(this.girlT + this.girlLooking * 0.075 * dt);
        this.tickClock -= dt;
        if (this.tickClock <= 0) {
          this.tickClock = 0.22;
          this.ctx.audio.playPulse(back ? 660 : 880, 0.04, 'triangle');
        }
      }
      return;
    }
    this.girlLooking = 0;
    // At the still pool (lock VI), Q / E move along Tārā's days back home
    if (this.lockIndex === 5 && this.atPool()) {
      this.focus = null;
      this.focusRing.visible = false;
      if (this.focusLabel) this.focusLabel.visible = false;
      const back = this.held(input, 'KeyQ');
      const fwd = this.held(input, 'KeyE');
      this.taraLooking = back !== fwd && !this.bellRang ? (back ? -1 : 1) : 0;
      this.scrubbing = this.taraLooking;
      const was = this.taraYears;
      this.taraYears = Math.max(0, Math.min(TARA_TODAY, this.taraYears + this.taraLooking * dt));
      if (this.taraYears !== was) {
        this.taps.clear();
        this.tickClock -= dt;
        if (this.tickClock <= 0) {
          this.tickClock = 0.22;
          this.ctx.audio.playPulse(back ? 660 : 880, 0.04, 'triangle');
        }
      }
      return;
    }
    this.taraLooking = 0;
    // The nearest time thing within reach
    let best: TimeThing | null = null;
    let bestD = 4.6;
    for (const th of this.things) {
      if (!th.active()) continue;
      const d = Math.hypot(th.pos.x - this.pos.x, th.pos.z - this.pos.z);
      if (d < bestD && Math.abs(this.pos.y - th.pos.y) < 2) {
        best = th;
        bestD = d;
      }
    }
    this.focus = best;
    const back = this.held(input, 'KeyQ');
    const fwd = this.held(input, 'KeyE');
    this.scrubbing = 0;
    if (best && back !== fwd) {
      this.scrubbing = back ? -1 : 1;
      best.t = clamp01(best.t + this.scrubbing * best.rate * dt);
      this.tickClock -= dt;
      if (this.tickClock <= 0) {
        this.tickClock = 0.16;
        this.ctx.audio.playPulse(back ? 660 : 880, 0.05, 'triangle');
      }
    } else if ((back || fwd) && !best && this.pressed(input, 'KeyQ', 'KeyE')) {
      this.ctx.notifyCenterToast('STAND NEXT TO SOMETHING TO MOVE IT THROUGH TIME', 1.6);
    }
    this.focusRing.visible = !!best;
    if (best) {
      this.focusRing.position.set(best.pos.x, best.pos.y + 0.08, best.pos.z);
      this.focusRing.rotation.z += dt * (this.scrubbing === 0 ? 0.6 : this.scrubbing * -4);
      const s = 1 + Math.sin(this.elapsed * 3) * 0.05;
      this.focusRing.scale.set(s, s, s);
      if (this.focusLabelName !== best.name) {
        this.focusLabelName = best.name;
        if (this.focusLabel) {
          this.root.remove(this.focusLabel);
          this.focusLabel.material.map?.dispose();
          this.focusLabel.material.dispose();
        }
        this.focusLabel = textSprite(best.name, '#fde68a', 2.6, 'Q ◀ past · future ▶ E');
        this.root.add(this.focusLabel);
      }
      this.focusLabel!.visible = true;
      this.focusLabel!.position.set(best.pos.x, best.pos.y + 2.5, best.pos.z);
    } else if (this.focusLabel) this.focusLabel.visible = false;
  }

  private handleEcho(dt: number, input: InputState): void {
    if (this.pressed(input, 'KeyT')) {
      if (!this.ctx.hasPower('echo')) {
        this.ctx.notifyCenterToast('THE TIME ECHO IS A GIFT YOU HAVEN’T RECEIVED YET', 1.8);
      } else if (this.echoState === 'recording') {
        this.releaseEcho();
      } else {
        this.echoState = 'recording';
        this.samples = [];
        this.sampleClock = 0;
        this.echoGroup.visible = false;
        this.recordMarker.visible = true;
        this.recordMarker.position.set(this.pos.x, this.pos.y + 0.04, this.pos.z);
        this.ctx.audio.playPulse(528, 0.12, 'sine');
        this.ctx.notifyCenterToast('⏺ REMEMBERING… WALK, THEN PRESS T AGAIN', 2);
      }
    }
    if (this.echoState === 'recording') {
      this.sampleClock += dt;
      while (this.sampleClock >= 1 / 30) {
        this.sampleClock -= 1 / 30;
        this.samples.push({ x: this.pos.x, y: this.pos.y, z: this.pos.z, h: this.heading });
      }
      if (this.samples.length >= 20 * 30) this.releaseEcho();
    } else if (this.echoState === 'playing') {
      this.sampleClock += dt;
      while (this.sampleClock >= 1 / 30 && this.echoIndex < this.samples.length - 1) {
        this.sampleClock -= 1 / 30;
        this.echoIndex += 1;
      }
      const s = this.samples[Math.min(this.echoIndex, this.samples.length - 1)];
      this.echoPos.set(s.x, s.y, s.z);
      if (this.echoIndex >= this.samples.length - 1) {
        this.echoHold -= dt;
        if (this.echoHold <= 0) {
          this.echoState = 'idle';
          this.echoGroup.visible = false;
        }
      }
      const g = this.echoHuman ? this.echoHuman.group : this.echoStand;
      g.position.copy(this.echoPos);
      g.rotation.y = s.h + Math.PI;
      const speed = this.echoLast.distanceTo(this.echoPos) / Math.max(dt, 1e-4);
      this.echoLast.copy(this.echoPos);
      this.echoHuman?.update(dt, speed);
    }
  }

  /** Send yourself back to where the recording began; your echo now walks it again. */
  private releaseEcho(): void {
    if (this.samples.length < 10) {
      this.echoState = 'idle';
      this.recordMarker.visible = false;
      return;
    }
    const s0 = this.samples[0];
    this.moveTo(new THREE.Vector3(s0.x, s0.y, s0.z), s0.h);
    this.echoState = 'playing';
    this.echoIndex = 0;
    this.sampleClock = 0;
    this.echoHold = 25;
    this.echoPos.set(s0.x, s0.y, s0.z);
    this.echoLast.copy(this.echoPos);
    this.echoGroup.visible = true;
    this.recordMarker.visible = false;
    this.ctx.audio.playBreakoutRiser(5);
    this.ctx.notifyCenterToast('↺ BACK IN TIME! YOUR ECHO WALKS AGAIN', 2);
  }

  private stepGrown(i: number): number {
    // Steps grow one after another between t = 0.5 and 0.66
    return clamp01((this.mango.t - 0.5 - i * 0.025) / 0.04);
  }

  private treePrime(): boolean {
    return this.mango.t >= 0.62 && this.mango.t <= 0.88;
  }

  private drawThings(dt: number, t: number): void {
    // Pot: pieces fly between whole (t=0) and scattered (t=1), arcing through the air
    for (const sh of this.shards) {
      const k = smooth(this.pot.t);
      sh.mesh.position.lerpVectors(sh.whole, sh.broken, k);
      sh.mesh.position.y += Math.sin(k * Math.PI) * 0.7;
      sh.mesh.rotation.set(sh.wholeRot.x + (sh.brokenRot.x - sh.wholeRot.x) * k, sh.wholeRot.y + (sh.brokenRot.y - sh.wholeRot.y) * k, sh.wholeRot.z + (sh.brokenRot.z - sh.wholeRot.z) * k);
    }
    // Bridge: planks drift downstream as the years pass
    this.planks.forEach((p, i) => {
      const k = smooth(clamp01(this.bridge.t * 1.15 - i * 0.012));
      p.mesh.position.lerpVectors(p.whole, p.broken, k);
      p.mesh.position.y += Math.sin(k * Math.PI) * 0.4 + (k > 0.95 ? Math.sin(t * 1.4 + i) * 0.04 : 0);
      p.mesh.rotation.set(p.brokenRot.x * k, p.brokenRot.y * k, p.brokenRot.z * k);
    });
    for (const rope of this.ropes) {
      rope.visible = this.bridge.t < 0.6;
      rope.scale.y = 1 - smooth(clamp01(this.bridge.t / 0.6)) * 0.9;
    }
    // Mango: seed → sapling → tree in its prime → old, leaning, fallen
    const m = this.mango.t;
    const grow = smooth(clamp01((m - 0.05) / 0.55)); // 0..1 height
    const height = 0.2 + grow * 5.8;
    const fall = smooth(clamp01((m - 0.88) / 0.12));
    this.seed.visible = m < 0.08;
    this.trunkMesh.visible = m >= 0.05;
    this.trunkMesh.scale.set(0.3 + grow * 0.7, height, 0.3 + grow * 0.7);
    this.trunkMesh.position.y = height / 2;
    this.canopy.forEach((c, i) => {
      const s = clamp01((grow - 0.15) / 0.85) * (1 - fall * 0.5);
      c.visible = s > 0.02;
      c.scale.setScalar(Math.max(0.01, s));
      const a = (i / 4) * Math.PI * 2;
      c.position.set(Math.cos(a) * 0.9 * s, height - 0.3 + (i % 2) * 0.6 * s, Math.sin(a) * 0.9 * s);
      (c.material as THREE.MeshStandardMaterial).color.setHex(m > 0.86 ? 0x8a7a3a : i % 2 ? 0x2f7d32 : 0x3a9440);
    });
    this.fruit.forEach((f, i) => {
      const ripe = m > 0.66 && m < 0.88;
      f.visible = ripe;
      const a = (i / 8) * Math.PI * 2;
      f.position.set(Math.cos(a) * 1.3, height - 0.9 + (i % 3) * 0.4, Math.sin(a) * 1.3);
    });
    this.mangoTree.rotation.z = -fall * 1.45;
    this.steps.forEach((s, i) => {
      const k = this.stepGrown(i) * (1 - fall);
      s.visible = k > 0.02;
      s.scale.setScalar(Math.max(0.02, k));
    });

    // The old woman: lifts her mended pot; for a moment young (the choice)
    this.womanYoung = Math.max(0, this.womanYoung - dt * 0.05);
    this.woman.traverse((o) => {
      if (o.name === 'hair') ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).color.setHex(this.womanYoung > 0.3 ? 0x1c1917 : 0xd6d3d1);
    });
    this.woman.scale.y = 1 + this.womanYoung * 0.08;

    // Door slides into the floor once opened
    if (this.doorOpen) this.door.position.y = Math.max(TERRACE_Y - 1.6, this.door.position.y - dt * 1.5);
    this.goldPlate.setPressed(this.platePressed(this.goldPlatePos), t);
    this.bluePlate.setPressed(this.platePressed(this.bluePlatePos), t);
    this.recordMarker.rotation.z += dt;
  }

  protected objective(): THREE.Vector3 | null {
    switch (this.lockIndex) {
      case 0:
        return this.pot.pos;
      case 1:
        return this.bridge.t < 0.05 ? new THREE.Vector3(0, 0, -9) : new THREE.Vector3(0, 0, -0.6);
      case 2:
        return this.treePrime() ? new THREE.Vector3(TRUNK.x - 1, 0, TRUNK.z + 0.6) : this.mango.pos;
      case 3:
        return this.platePressed(this.goldPlatePos) ? this.bluePlatePos : this.goldPlatePos;
      case 4: {
        if (!this.inGrove() || this.pos.y > 1) return this.pos.y > TERRACE_Y - 0.2 ? this.stairsTop : GROVE_GATE;
        if (this.seenAsleep) return new THREE.Vector3(HOLLOWS[0][0] + 1.5, 0, HOLLOWS[0][1] + 0.7);
        return this.ghostGirl.visible ? this.ghostGirl.position.clone().setY(0) : GROVE_GATE;
      }
      case 5: {
        // From the grove: out of its gate, to the stairs, up to the pool
        if (this.pos.y < TERRACE_Y - 0.2) {
          const onStairs = this.pos.x < -11 && this.pos.z > -24.5 && this.pos.z < -21.5;
          if (onStairs || this.pos.y > 0.5) return this.stairsTop;
          const [x0, x1, z0, z1] = GROVE_BOUNDS;
          const inside = this.pos.x > x0 && this.pos.x < x1 && this.pos.z > z0 && this.pos.z < z1;
          return inside ? GROVE_GATE : this.stairsBottom;
        }
        return this.atPool() ? null : POOL_STAND;
      }
      default:
        return this.sundialPos.clone().setZ(this.sundialPos.z + 1.6);
    }
  }

  protected hints(): string[] {
    return [
      'Walk right up to the broken pot (a gold ring appears round it) and HOLD Q. Q goes back in time.',
      'Stand between the two bridge posts on this bank and HOLD Q for a few seconds. Fifty years is a long way back!',
      'Stand by the seed and HOLD E. Let go when the tree is big with steps around its trunk. If it falls over, hold Q. Then walk onto the lowest step and climb round.',
      'Press T, walk onto the GOLD plate, then press T again. Now walk to the BLUE plate while your golden echo stands on the gold one.',
      'Go down the stone stairs on the west side of the terrace to the grove gate. Hold Q until the clock says YESTERDAY 5:00 PM: her golden shadow is right there. Then hold E a little at a time and walk after her shadow. Where she falls asleep, look inside that hollow tree (SPACE).',
      'Go back up the stone stairs to the still pool beside the temple. Stand by the water and HOLD Q until the picture says THE NIGHT YOU LEFT (Tārā is crying). Then tap SPACE in your rhythm: clap · clap-clap · (pause) · clap.',
      'Walk in through the open temple door and hold SPACE right next to the sundial.',
    ];
  }

  protected resetLockState(): void {
    if (this.lockIndex === 0) this.pot.t = 1;
    if (this.lockIndex === 1) this.bridge.t = 1;
    if (this.lockIndex === 2) this.mango.t = 0;
    if (this.lockIndex === 4) {
      this.girlT = 1;
      this.seenAsleep = false;
    }
    if (this.lockIndex === 3) {
      this.echoState = 'idle';
      this.echoGroup.visible = false;
      this.recordMarker.visible = false;
    }
    if (this.lockIndex === 5 && !this.bellRang) {
      this.taraYears = TARA_TODAY;
      this.taps.clear();
    }
  }

  protected stageShared(): SharedField[] {
    return [
      { key: 'pot', kind: 'any', get: () => Math.round(this.pot.t * 200) / 200, set: (v) => (this.pot.t = Number(v)) },
      { key: 'bridge', kind: 'any', get: () => Math.round(this.bridge.t * 200) / 200, set: (v) => (this.bridge.t = Number(v)) },
      { key: 'mango', kind: 'any', get: () => Math.round(this.mango.t * 200) / 200, set: (v) => (this.mango.t = Number(v)) },
      { key: 'door', kind: 'max', get: () => (this.doorOpen ? 1 : 0), set: (v) => (this.doorOpen = Number(v) > 0 || this.doorOpen) },
      { key: 'girlT', kind: 'any', get: () => Math.round(this.girlT * 400) / 400, set: (v) => (this.girlT = Number(v)) },
      {
        key: 'girlFound',
        kind: 'max',
        get: () => (this.girlFound ? 1 : 0),
        set: (v) => {
          if (Number(v) > 0 && !this.girlFound) {
            this.girlFound = true;
            this.realGirl.visible = true;
            this.realGirl.position.set(HOLLOWS[0][0] + 1.3, 0, HOLLOWS[0][1] + 0.6);
          }
        },
      },
      // Tārā's bell: anyone can ring it (which of her days the pool shows is your own)
      {
        key: 'bellRung',
        kind: 'max',
        get: () => (this.bellRang ? 1 : 0),
        set: (v) => {
          if (Number(v) > 0 && !this.bellRang) this.ringAcrossTime(true);
        },
      },
    ];
  }

  teamPart(): string | null {
    if (this.lockIndex === 5)
      return this.team.rank === 0
        ? 'At the still pool, hold Q to find the night you left, then ring the bell in your rhythm (SPACE).'
        : 'Help at the still pool: go back to the night you left (Q). Anyone can ring the bell in the rhythm (SPACE).';
    if (this.lockIndex === 4)
      return this.team.rank === 0
        ? 'Hold Q / E in the grove to move the moment everyone sees: you are the timekeeper.'
        : 'Walk ahead to where her golden shadow stands, and look inside the hollow trees.';
    if (this.lockIndex === 3) return this.team.rank === 0 ? 'Stand on the GOLD plate (or leave your Time Echo there).' : 'Stand on the BLUE plate while a friend holds the gold one.';
    if (this.lockIndex === 2) return this.team.rank === 0 ? 'Grow the mango tree (E) to its prime.' : 'Climb the branch steps to the terrace.';
    return null;
  }

  drawHigherView(c: CanvasRenderingContext2D, w: number, h: number, t: number): HigherView {
    // Each thing is a ribbon from its past (left) to its future (right); a bead shows its "now"
    const girlRow = this.lockIndex >= 4;
    const rows: [string, TimeThing, string][] = [
      ['POT', this.pot, '#f59e0b'],
      ['BRIDGE', this.bridge, '#a16207'],
      ['MANGO', this.mango, '#4ade80'],
    ];
    const x0 = 58;
    const x1 = w - 14;
    c.font = '10px "JetBrains Mono", monospace';
    c.fillStyle = '#94a3b8';
    c.fillText('PAST', x0 - 2, 14);
    c.fillText('FUTURE', x1 - 38, 14);
    rows.forEach(([label, th, col], i) => {
      const y = 34 + i * 32;
      const g = c.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, 'rgba(255,255,255,0.08)');
      g.addColorStop(1, col + '55');
      c.fillStyle = g;
      c.fillRect(x0, y - 5, x1 - x0, 10);
      c.fillStyle = th === this.focus ? '#fde68a' : '#cbd5e1';
      c.fillText(label, 8, y + 4);
      const bx = x0 + th.t * (x1 - x0);
      c.beginPath();
      c.arc(bx, y, th === this.focus ? 6 : 4.5, 0, Math.PI * 2);
      c.fillStyle = col;
      c.shadowColor = col;
      c.shadowBlur = th === this.focus ? 12 : 4;
      c.fill();
      c.shadowBlur = 0;
    });
    if (girlRow && this.lockIndex >= 5) {
      // Tārā's days back home, as one ribbon: the night you left at the left, today at the right
      const y = 34 + 3 * 32;
      const g = c.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, 'rgba(244,114,182,0.5)');
      g.addColorStop(1, 'rgba(253,230,138,0.3)');
      c.fillStyle = g;
      c.fillRect(x0, y - 5, x1 - x0, 10);
      c.fillStyle = this.taraLooking !== 0 ? '#fde68a' : '#cbd5e1';
      c.fillText('TĀRĀ', 8, y + 4);
      c.fillStyle = '#f9a8d4';
      c.fillText(this.bellRang ? 'BELL ♪' : 'YOU LEFT', x0, y - 8);
      c.fillText('TODAY', x1 - 32, y - 8);
      c.beginPath();
      c.arc(x0 + (this.taraYears / TARA_TODAY) * (x1 - x0), y, 5.5, 0, Math.PI * 2);
      c.fillStyle = this.bellRang ? '#fde047' : '#f472b6';
      c.shadowColor = c.fillStyle;
      c.shadowBlur = this.bellRang ? 12 : 4;
      c.fill();
      c.shadowBlur = 0;
    } else if (girlRow) {
      // Her evening, as one ribbon: 5 PM at the left, asleep in the hollow, now at the right
      const y = 34 + 3 * 32;
      const asleepX = x0 + ASLEEP_AT * (x1 - x0);
      c.fillStyle = 'rgba(236,72,153,0.35)';
      c.fillRect(x0, y - 5, asleepX - x0, 10);
      c.fillStyle = 'rgba(236,72,153,0.12)';
      c.fillRect(asleepX, y - 5, x1 - asleepX, 10);
      c.fillStyle = this.girlLooking !== 0 ? '#fde68a' : '#cbd5e1';
      c.fillText('GIRL', 8, y + 4);
      c.fillStyle = '#f9a8d4';
      c.fillText('zzz', asleepX + 4, y - 8);
      c.beginPath();
      c.arc(x0 + this.girlT * (x1 - x0), y, 5.5, 0, Math.PI * 2);
      c.fillStyle = '#ec4899';
      c.fill();
    }
    // You: a long worldline; a gold dot for your echo, a second "you" from the past
    const yy = 34 + (girlRow ? 4 : 3) * 32;
    c.strokeStyle = '#e2e8f0';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x0, yy);
    c.lineTo(x1 - 30, yy);
    c.stroke();
    c.fillStyle = '#cbd5e1';
    c.fillText('YOU', 8, yy + 4);
    c.beginPath();
    c.arc(x1 - 30, yy, 5, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.fill();
    if (this.echoState !== 'idle') {
      const ex = this.echoState === 'recording' ? x1 - 30 - Math.min(80, this.samples.length / 6) : x1 - 110 + Math.min(80, this.echoIndex / 6);
      c.beginPath();
      c.arc(ex, yy, 5, 0, Math.PI * 2);
      c.fillStyle = '#f5c451';
      c.fill();
      c.fillStyle = '#fde68a';
      c.fillText('ECHO', ex - 12, yy - 9);
    }
    if (this.lockIndex >= 6) {
      // The road splits ahead
      c.strokeStyle = 'rgba(253,230,138,0.7)';
      for (let k = -2; k <= 2; k++) {
        c.beginPath();
        c.moveTo(x1 - 30, yy);
        c.quadraticCurveTo(x1 - 10, yy, x1, yy + k * 10 + Math.sin(t + k) * 2);
        c.stroke();
      }
    }
    const captions = [
      'From 6D, every thing is a ribbon through time. The pot’s “whole” moment is just a little way back.',
      'The bridge’s ribbon is long: fifty years. Walk its bead back to “standing”.',
      'Seed, sapling, tree, old fallen log: one ribbon. You choose which moment to stand it in.',
      'Your echo is you from a little further back along your own ribbon, walking again.',
      'Her whole evening is one ribbon: 5 PM at one end, asleep in a hollow at the other. Slide along it to see where she was.',
      'Tārā’s life is a ribbon too. Words can’t travel along it, but a bell’s ring can: slide back to the night you left.',
      'Ahead, your ribbon doesn’t go one way. It splits. That is the sixth dimension.',
    ];
    return { title: 'THE VIEW FROM 6D', tag: 'TIME IS A ROAD', caption: captions[Math.min(captions.length - 1, this.lockIndex)] };
  }
}

function timeBar(t: number): string {
  const n = 12;
  const i = Math.round(t * (n - 1));
  let s = '';
  for (let k = 0; k < n; k++) s += k === i ? '●' : '━';
  return s;
}
