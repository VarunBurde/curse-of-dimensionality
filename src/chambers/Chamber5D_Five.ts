import * as THREE from 'three';
import { ChamberUpdateResult, HigherView, InputState, PowerId, STAGE_CATALOG, SharedField } from '../core/types';
import { shrineTrim } from '../render/Ornament';
import { Villager } from '../entities/Villager';
import { CELLS, CELL_TOP, STONES, STREAM, cubeEdges, slideHidden, stoneRadius, type Hidden } from '../core/FiveDirections';
import { isMyPart, partName, partOwner } from '../core/TeamParts';
import { RHYTHM_WORDS, RhythmTaps, playBellTap, playTaraRhythm, setBellRung, taraOnDay } from '../core/TaraStory';
import { drawTaraScene } from '../ui/TaraArt';
import { HumanStage } from './human/HumanStage';
import { Water, clamp01, hedge, hut, mat, mountains, rock, slab, smooth, textSprite, tree, well } from './human/WorldKit';
import { Cells } from './human/five/Cells';
import { CircleCourt, LAUNCH } from './human/five/CircleCourt';
import { HiddenGauge, drawHidden, type HiddenMark } from './human/five/HiddenGauge';
import { LAMPS, Moons, ORBITS_NEEDED } from './human/five/Moons';
import { Polytope, cubeCorners } from './human/five/Polytope';
import { ROD_FOOT, ROD_LENGTH, Rod } from './human/five/Rod';
import { Stones } from './human/five/Stones';

/**
 * 5D · FIVE DIRECTIONS. You stay human, with a place of your own along two hidden directions: W (Q / E) and
 * V (Z / C). You see only the slice of the world that is where you are.
 *
 *  I    The room 4D could not open: its walls run the whole length of W, but end along V.
 *  II   The stones that swell: each round stone has its own place in W and V; its slice is √(R² − Δw² − Δv²).
 *  III  The rod that looks too short: the rest of its length lies along W and V. Turn it into our space.
 *  IV   Round the hidden circle (Kaluza and Klein's idea, NOT PROVEN): going round a curled V acts as charge.
 *  V    The moon that will not stay: with five open directions gravity is 1/r⁴, and no orbit is stable.
 *  VI   The bell across time: Brahmā's gift, and story. The still pool shows home, on the night you left.
 *  BREAKOUT  At the sundial each of the 5-cube's 32 corners parts into two: a sixth direction.
 *
 * The rules and the puzzles' layout are in core/FiveDirections.ts, where the tests prove them solvable.
 */

const TERRACE_Y = 3.2;
/** Where the stream's far bank begins. */
const FAR_BANK = STREAM[0];
/** The hedges round the circle court, with a gate in the north side. */
const COURT_HEDGES: [number, number, number, number][] = [
  [-34, -22, -28.3, -27.7],
  [-19, -14, -28.3, -27.7],
  [-34, -14, -44.3, -43.7],
  [-34.3, -33.7, -44, -28],
  [-14.3, -13.7, -44, -28],
];
const COURT_GATE = new THREE.Vector3(-20.5, 0, -28.6);
const SLIDE = 0.8;
const TURN = 0.5;
const STONE_COLOURS = ['#f5c97a', '#8fd6e0', '#f0a6c8'];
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
export class Chamber5D_Five extends HumanStage {
  readonly meta = STAGE_CATALOG[5];

  /** Your place along the two hidden directions. */
  private readonly hidden: Hidden = { w: 0, v: 0 };
  private gauge!: HiddenGauge;
  private marks: HiddenMark[] = [];
  private lastBlockToast = -9;
  private step = new THREE.Vector2();

  private cells!: Cells;
  private stones!: Stones;
  private rod!: Rod;
  private court!: CircleCourt;
  private moons!: Moons;
  private cube!: Polytope;

  private woman!: Villager;
  private womanYoung = 0; // 0..1 the choice's little moment
  private choiceAsked = false;
  private water!: Water;
  private door!: THREE.Mesh;
  private sundialPos = new THREE.Vector3(0, TERRACE_Y, -23);
  private gnomonShadows: THREE.Mesh[] = [];
  private readonly stairsTop = new THREE.Vector3(-10.2, TERRACE_Y, -23);
  private readonly stairsBottom = new THREE.Vector3(-19.6, 0, -23);
  /** The stairs' little gate: locked from the temple side until you have climbed the rod. */
  private stairGate = new THREE.Group();

  // ---- VI: the bell across time (the still pool shows Tārā, back home) ----
  /** Which of Tārā's days the pool shows (years after the night you left; your own, not shared). */
  private taraYears = TARA_TODAY;
  private taraLooking = 0; // −1 going back through her days, +1 toward today
  private tickClock = 0;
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

  protected sky() {
    return { top: 0x4d8ad6, horizon: 0xf6d9a6, bottom: 0x5b4a34, fog: 0xeed8b0, fogNear: 40, fogFar: 150, sun: 0xfff0d0, sunI: 2.6, amb: 0xcfe0ff, ambI: 1.0 };
  }

  usablePowers(): PowerId[] {
    return this.lockIndex === 5 ? ['time'] : [];
  }

  protected startPose() {
    return { pos: new THREE.Vector3(0, 0, 15), yaw: 0 };
  }

  getW(): number {
    return this.hidden.w;
  }

  getV(): number {
    return this.hidden.v;
  }

  /** Co-op: a friend somewhere else along W and V is only a faint ghost to you. */
  friendIsGhost(w: number, v = 0): boolean {
    return Math.hypot(w - this.hidden.w, v - this.hidden.v) > 0.5;
  }

  // ───────────── the world ─────────────

  protected build(): void {
    this.footing = 'grass';
    const r = this.root;
    // Ground: south bank (village), north bank (temple), and the terrace
    const path = (x: number, z: number) => {
      const bend = -3.6 * Math.exp(-((z + 7.3) ** 2) / 24);
      return 1 - THREE.MathUtils.smoothstep(Math.abs(x - bend) - 1.25 + 0.18 * Math.sin(5 * z + x), -0.27, 0.67);
    };
    r.add(slab(80, 34, 0x7da35a, 0, 0.6, path).translateZ(15));
    r.add(slab(80, 37, 0x86a85e, 0).translateZ(FAR_BANK - 18.5));
    this.floors.push({ rect: [-40, 40, STREAM[1], 32], y: 0 });
    this.floors.push({ rect: [-40, 40, -46, FAR_BANK], y: 0 });
    r.add(mountains(16, 110));

    const wide = STREAM[1] - STREAM[0], mid = (STREAM[0] + STREAM[1]) / 2;
    this.water = new Water(80, wide + 0.6, 0x3b8fc2);
    this.water.mesh.position.set(0, -0.35, mid);
    const bed = new THREE.Mesh(new THREE.BoxGeometry(80, 0.4, wide), mat(0x5c4a33));
    bed.position.set(0, -0.9, mid);
    r.add(this.water.mesh, bed);

    // Village: huts, a well, trees, rocks
    const huts: [number, number, number][] = [[-12, 10, 0.3], [-14, 3, -0.2], [13, 12, 0.6], [14, 4, -0.5], [-9, 20, 0.1], [9, 22, -0.3]];
    for (const [x, z, ry] of huts) {
      const h = hut(3.2, 3.2, 2.3);
      h.position.set(x, 0, z);
      h.rotation.y = ry + (x < 0 ? Math.PI / 2 : -Math.PI / 2);
      r.add(h);
      this.walls.push({ rect: [x - 1.8, x + 1.8, z - 1.8, z + 1.8] });
    }
    const wellObj = well(0.9);
    wellObj.position.set(-7.5, 0, 7);
    r.add(wellObj);
    this.walls.push({ rect: [-8.5, -6.5, 6, 8] });
    const trees: [number, number, number][] = [[-18, 14, 5], [17, 18, 6], [-20, -14, 6], [18, -20, 7], [-37, -20, 5.5], [20, 0, 5], [-24, 2, 6]];
    for (const [x, z, h] of trees) {
      const t = tree(h, 0x3f8f4a, 0x6b4a2b, x % 3 ? 'round' : 'palm');
      t.position.set(x, 0, z);
      r.add(t);
      this.walls.push({ rect: [x - 0.4, x + 0.4, z - 0.4, z + 0.4] });
    }
    for (let i = 0; i < 18; i++) {
      const k = rock(0.4 + Math.random() * 0.6);
      k.position.set((Math.random() < 0.5 ? 1 : -1) * (11 + Math.random() * 15), k.position.y, -30 + Math.random() * 58);
      if (Math.abs(k.position.z - mid) < 5 || (k.position.z < -27 && k.position.x < 0)) continue;
      r.add(k);
    }

    // The terrace: solid from below, with a low lip where the rod arrives
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(22, TERRACE_Y, 12), mat(0xb7a07a));
    terrace.position.set(0, TERRACE_Y / 2, -20);
    terrace.castShadow = terrace.receiveShadow = true;
    r.add(terrace);
    this.floors.push({ rect: [-11, 11, -26, -14], y: TERRACE_Y });
    this.walls.push({ rect: [-11, -1.1, -14.1, -13.9], top: TERRACE_Y });
    this.walls.push({ rect: [1.1, 11, -14.1, -13.9], top: TERRACE_Y });
    this.walls.push({ rect: [-1.1, 1.1, -14.1, -13.9], top: 2.5 });
    this.walls.push({ rect: [-11.1, -10.9, -26, -24], top: TERRACE_Y });
    this.walls.push({ rect: [-11.1, -10.9, -22, -14], top: TERRACE_Y });
    this.walls.push({ rect: [-11.1, -10.9, -24, -22], top: 2.4 });
    this.walls.push({ rect: [10.9, 11.1, -26, -14], top: TERRACE_Y });
    this.walls.push({ rect: [-11, 11, -26.1, -25.9], top: TERRACE_Y });
    const sign = textSprite('THE TEMPLE OF THE SUNDIAL', '#fde68a', 4.2, 'no stairs on this side');
    sign.position.set(-4.5, TERRACE_Y + 2.4, -14.2);
    r.add(sign);

    this.cells = new Cells(this.walls, this.hidden, () => Math.max(1, this.team.size));
    this.stones = new Stones(this.floors, this.hidden);
    this.rod = new Rod(this.floors);
    this.court = new CircleCourt(this.walls);
    this.moons = new Moons(TERRACE_Y);
    r.add(this.cells.group, this.stones.group, this.rod.group, this.court.group, this.moons.group);
    for (const [x, z] of LAMPS) this.walls.push({ rect: [x - 0.3, x + 0.3, z - 0.3, z + 0.3], on: () => LAMPS.findIndex((l) => l[0] === x && l[1] === z) < Math.max(1, this.team.size) });
    CELLS.forEach((c, i) =>
      this.spots.push({
        pos: new THREE.Vector3(c.x, 0, c.z),
        radius: 1.35,
        prompt: () => (this.lockIndex === 0 && i < Math.max(1, this.team.size) && !this.cells.lit[i] ? (isMyPart(i, this.team) ? 'Light the lamp' : `This is the ${partName(i, this.team)} lamp`) : null),
        use: () => {
          if (!isMyPart(i, this.team)) return;
          this.cells.lit[i] = true;
          this.ctx.audio.playPulse(784, 0.22, 'triangle');
        },
      })
    );
    this.spots.push({
      pos: LAUNCH.clone(),
      radius: 2.2,
      prompt: () => (this.lockIndex === 3 && !this.court.flying ? 'Send your lantern' : null),
      use: () => {
        this.court.launch();
        this.ctx.audio.playPulse(523, 0.18, 'sine');
      },
    });

    this.buildTemple();
    this.buildCourt();
    this.buildPool();
    this.woman = new Villager(0xb91c1c, 0x8d5a3b, 0xd6d3d1, 1.55);
    this.woman.position.set(-10.2, TERRACE_Y, -25.2); // (behind the pool, clear of the way to the stairs)
    this.woman.rotation.y = 1.1;
    r.add(this.woman);
    this.walls.push({ rect: [-10.6, -9.8, -25.6, -24.8] });
    this.spots.push({
      pos: this.woman.position,
      radius: 2.4,
      prompt: () => (this.lockIndex >= 6 && !this.choiceAsked ? 'Talk to the old woman' : null),
      use: () => this.askWoman(),
    });
    this.gauge = new HiddenGauge();
    r.add(this.gauge.group);
  }

  /** The stairs down the west side, and the hedged court at the foot of them. */
  private buildCourt(): void {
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
    // Until the temple door opens the stairs' gate is shut (the rod is the only way up)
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
    const stairSign = textSprite('THE CIRCLE COURT', '#c4b5fd', 2.8, 'down these stairs');
    stairSign.position.set(-14, 3.2, -25.2);
    r.add(stairSign);
    for (const [x0, x1, z0, z1] of COURT_HEDGES) {
      const h = hedge(x1 - x0, 1.8, z1 - z0);
      h.position.set((x0 + x1) / 2, 0.9, (z0 + z1) / 2);
      r.add(h);
      this.walls.push({ rect: [x0, x1, z0, z1], top: 1.8 });
    }
  }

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
    this.walls.push({ rect: [-1.2, 1.2, z1 - 0.4, z1], on: () => this.lockIndex < 5 });
    const doorSign = textSprite('THE MOON’S DOOR', '#fde68a', 3.6, 'it opens for a moon that stays');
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
    for (let i = 0; i < 2; i++) {
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.95), new THREE.MeshBasicMaterial({ color: 0x1f2937, transparent: true, opacity: 0.8 }));
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(this.sundialPos.x, TERRACE_Y + 0.72, this.sundialPos.z);
      sh.geometry.translate(0, 0.48, 0);
      this.gnomonShadows.push(sh);
      this.root.add(sh);
    }
    this.cube = new Polytope(cubeCorners(), cubeEdges(5), 1.15, 0xfde68a, 0.045);
    this.cube.group.position.set(this.sundialPos.x, TERRACE_Y + 2.35, this.sundialPos.z);
    this.root.add(this.cube.group);
    this.walls.push({ rect: [this.sundialPos.x - 1.1, this.sundialPos.x + 1.1, this.sundialPos.z - 1.1, this.sundialPos.z + 1.1] });
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    // Everything an earlier puzzle opened is open now, however you got here: played, resumed, or a friend solved it
    this.stones.settled = lock >= 2;
    if (lock === 2) this.rod.reset(this.team.size);
    if (lock >= 3) this.rod.finish();
    if (lock >= 2) this.hidden.w = this.hidden.v = 0;
    if (lock === 0) {
      this.tellOnce([
        'Nārada: Beyond W there is another direction, at right angles to all four. We call it V. You are in it already; you only never moved along it.',
        'Nārada: See that room? It has no door. In 4D you would have stepped round its walls through W. Try it.',
      ]);
    } else if (lock === 1) {
      this.setCheckpoint(new THREE.Vector3(0, 0, -0.6), 0);
      this.ctx.narrate([
        'Nārada: Round stones stand in the stream, and each has its own place in W and in V. You only ever see the slice of them that is where you are.',
        'Nārada: Move toward a stone in the hidden directions and it swells. Move away, and it shrinks, even with you on it.',
      ]);
    } else if (lock === 2) {
      this.setCheckpoint(new THREE.Vector3(0, 0, -9.6), 0);
      this.ctx.narrate([
        'Nārada: A bronze ramp, long enough to reach the terrace. It looks short because most of it points into W and V, and you see only its shadow.',
        'Nārada: Turning never changes its length. Turn it until all of it lies in your own three directions.',
      ]);
    } else if (lock === 3) {
      this.setCheckpoint(new THREE.Vector3(-9.8, TERRACE_Y, -23), Math.PI / 2);
      this.ctx.narrate([
        'Nārada: Down the west stairs is a court about an idea, and only an idea. Kaluza and Klein wondered: what if a fifth direction were curled up, too small to see?',
        'Nārada: Then going round it would look, to us, like electric charge. Nobody has ever found this circle, and the simplest version of the idea gives the electron the wrong mass. It is still a beautiful one.',
      ]);
    } else if (lock === 4) {
      this.setCheckpoint(new THREE.Vector3(3.6, TERRACE_Y, -16.4), -Math.PI / 2);
      for (let i = 0; i < LAMPS.length; i++) this.moons.restart(i);
      this.ctx.narrate([
        'Nārada: Up on the terrace a little moon circles a lamp. While W and V are curled up small, it can do that for ever.',
        'Nārada: When they open, its pull spreads into five directions and fades too fast. No orbit in five directions is steady. Help it round twice, and the door will open.',
      ]);
    } else if (lock === 5) {
      this.ctx.grantPower('time');
      this.taraYears = this.bellRang ? 0 : TARA_TODAY;
      this.taps.clear();
      // (A friend already rang it before you got here: it opens for you too)
      if (this.bellRang && this.bellSolveAt <= 0) this.bellSolveAt = this.elapsed + 2.3;
      this.setCheckpoint(POOL_STAND.clone(), 0);
      this.ctx.narrate([
        'Nārada: Five directions are what this world is. Time is something else: a gift. Brahmā lends it to you now.',
        'Nārada: Beside the temple there is a still pool. Look into its water: it shows home… and Tārā.',
      ]);
    } else if (lock === 6) {
      this.setCheckpoint(POOL_STAND.clone(), Math.atan2(-(0 - POOL_STAND.x), -(-19 - POOL_STAND.z)));
      this.ctx.narrate([
        'Nārada: Now, into the temple. Over the sundial hangs the shadow of a five-dimensional cube. It has 32 corners. Hold SPACE beside it, and count again.',
      ]);
    }
  }

  private askWoman(): void {
    this.choiceAsked = true;
    this.ctx.ask('“I saw what you did, child. You walked back four years, to the night your sister cried. Could you turn ME back, fifty years? I’d be young again!”', [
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

  protected respawn(): void {
    super.respawn();
    this.hidden.w = this.hidden.v = 0;
  }

  /** Q / E along W, Z / C along V. */
  private slide(dt: number, input: InputState): void {
    const w = Number(this.held(input, 'KeyE')) - Number(this.held(input, 'KeyQ')),
      v = Number(this.held(input, 'KeyC')) - Number(this.held(input, 'KeyZ'));
    if (!w && !v) return;
    if (!slideHidden(this.hidden, w * SLIDE * dt, v * SLIDE * dt, (h) => this.cells.inWall(this.pos.x, this.pos.z, h.v) && !this.cells.inWall(this.pos.x, this.pos.z, this.hidden.v)) && this.elapsed - this.lastBlockToast > 2.2) {
      this.lastBlockToast = this.elapsed;
      this.ctx.notifyCenterToast('A WALL WOULD BE RIGHT WHERE YOU STAND · STEP AWAY FIRST', 2.2);
    }
    this.stones.update();
    if (this.stones.keepOn(this.pos.x, this.pos.z, this.step)) {
      this.pos.x = this.step.x;
      this.pos.z = this.step.y;
    }
  }

  /** Turn the rod: alone you make both turns, in a team each player makes one. */
  private turnRod(dt: number, input: InputState): boolean {
    const a = this.rod.angles,
      qe = (Number(this.held(input, 'KeyE')) - Number(this.held(input, 'KeyQ'))) * TURN * dt,
      zc = (Number(this.held(input, 'KeyC')) - Number(this.held(input, 'KeyZ'))) * TURN * dt;
    if (this.team.size < 3) a.side = 0; // (nobody left to turn it aside)
    if (this.team.size <= 1) {
      a.w += qe;
      a.v += zc;
    } else if (this.team.rank === 0) a.w += qe || zc;
    else if (this.team.rank === 1) a.v += qe || zc;
    else a.side += qe || zc;
    return qe !== 0 || zc !== 0;
  }

  private hiddenMarks(): HiddenMark[] {
    if (this.lockIndex === 1) return this.marks.length ? this.marks : (this.marks = STONES.map((s, i) => ({ w: s.w, v: s.v, r: 0.22, color: STONE_COLOURS[i], label: String(i + 1) })));
    if (this.lockIndex === 2) return ROD_MARK;
    return NO_MARKS;
  }

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    this.stairGate.visible = this.lockIndex <= 2;
    this.water.update(t);
    let metric = '';
    let prompt: string | undefined;
    let strain = 0;
    let warp = 0;
    let gauge: { w: number; v: number } | null = null;
    const lock = this.lockIndex, team = this.team;

    if (lock <= 1) {
      this.slide(dt, input);
      gauge = this.hidden;
    }
    if (lock === 0) {
      if (this.cells.allLit()) this.solve(0);
      metric = `W ${num(this.hidden.w)} · V ${num(this.hidden.v)}\nTHE WALLS: ALL ALONG W · UP TO V = ${num(CELL_TOP)}`;
      if (this.hidden.v > CELL_TOP) prompt = 'YOU ARE PAST THE END OF THE WALLS · WALK IN';
      else if (Math.abs(this.hidden.w) > 0.95) prompt = 'THE WALLS GO ON FOR EVER ALONG W · TRY V (Z / C)';
    } else if (lock === 1) {
      metric = `STONES · ${STONES.map((s, i) => `${i + 1}: ${stoneRadius(s, this.hidden).toFixed(1)} m`).join(' · ')}\nW ${num(this.hidden.w)} · V ${num(this.hidden.v)}`;
      const over = (z: number) => z < FAR_BANK - 0.4;
      if (over(this.pos.z)) {
        if (this.friends.every((f) => over(f.z))) this.solve(1);
        else prompt = 'YOU ARE ACROSS · WAIT FOR YOUR FRIENDS';
      }
    } else if (lock === 2) {
      const atFoot = this.near(ROD_FOOT, 3);
      if (!this.rod.solid) {
        const turning = atFoot && this.turnRod(dt, input);
        if (turning) strain = 0.3;
        if (this.rod.ready()) {
          this.rod.finish();
          this.ctx.audio.playPulse(392, 0.3, 'triangle');
          this.ctx.notifyCenterToast('ALL OF IT IS HERE NOW · IT IS SOLID', 2);
        }
        if (atFoot) gauge = this.rodShown();
        prompt = !atFoot
          ? 'STAND AT THE FOOT OF THE ROD'
          : team.size <= 1
            ? 'TURN IT · Q / E OUT OF W · Z / C OUT OF V'
            : `TURN IT ${['OUT OF W', 'OUT OF V', 'STRAIGHT AHEAD'][team.rank]} · Q / E`;
      } else prompt = 'WALK UP THE ROD TO THE TERRACE';
      metric = `THE ROD IS ${ROD_LENGTH.toFixed(1)} m LONG · YOU SEE ${this.rod.length().toFixed(1)} m OF IT`;
      if (this.rod.solid && this.pos.y > TERRACE_Y - 0.1 && this.pos.z < -14.2) this.solve(2);
    } else if (lock === 3) {
      const before = this.court.turns;
      if (this.near(LAUNCH, 3) && !this.court.flying) {
        if (this.pressed(input, 'KeyC', 'KeyE')) this.court.turns = Math.min(2, before + 1);
        if (this.pressed(input, 'KeyZ', 'KeyQ')) this.court.turns = Math.max(-2, before - 1);
        if (this.court.turns !== before) this.ctx.audio.playPulse(440 + 60 * this.court.turns, 0.08, 'triangle');
      }
      if (this.court.landed !== null) this.lanternLanded(this.court.landed);
      this.court.landed = null;
      if (this.court.allRung()) this.solve(3);
      const n = this.court.turns;
      metric = `AN IDEA, NOT PROVEN\nTURNS ROUND THE HIDDEN CIRCLE: ${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)} · BELLS ${this.court.rung.filter(Boolean).length} / 3`;
      if (!this.near(LAUNCH, 3)) prompt = this.pos.y > TERRACE_Y - 0.2 ? 'TAKE THE STONE STAIRS DOWN THE WEST SIDE' : 'GO TO THE ROUND STONE IN THE COURT';
    } else if (lock === 4) {
      const mine = Math.min(LAMPS.length - 1, team.rank), [x, z] = LAMPS[mine];
      if (Math.hypot(this.pos.x - x, this.pos.z - z) < 5.5 && this.pos.y > TERRACE_Y - 0.5) {
        const nudge = Number(this.held(input, 'KeyE', 'KeyC')) - Number(this.held(input, 'KeyQ', 'KeyZ'));
        if (!this.moons.lit[mine] && !this.moons.run(mine, dt, nudge)) {
          this.ctx.audio.playErrorThud();
          this.ctx.notifyCenterToast('THE MOON IS LOST · HERE IT COMES AGAIN', 1.8);
        }
        const gone = this.moons.gone[mine];
        prompt = this.moons.lit[mine] ? 'YOUR MOON HAS STAYED · HELP YOUR FRIENDS' : !this.moons.open(mine) ? 'W AND V ARE CURLED UP SMALL · THE ORBIT HOLDS ITSELF' : 'FIVE OPEN DIRECTIONS · Q PULLS IT IN · E PUSHES IT OUT';
        metric = `GRAVITY 1/r${this.moons.open(mine) ? '⁴' : '²'} · DISTANCE ${this.moons.radius(mine).toFixed(2)} (AIM FOR 1)\nORBITS ${Math.max(0, gone - 1).toFixed(1)} / ${ORBITS_NEEDED}`;
      } else prompt = this.pos.y > TERRACE_Y - 0.5 ? `GO TO THE ${partName(mine, team)} LAMP` : 'GO BACK UP THE STAIRS TO THE TERRACE';
      if (this.moons.allLit(team.size)) this.solve(4);
    } else if (lock === 5) {
      [metric, prompt] = this.poolTick(dt, input);
    } else {
      const k = this.holdToFinish(dt, input, this.sundialPos, 2.4, 2.6, 6);
      warp = k * 0.8;
      strain = k * 0.5;
      this.cube.split = smooth(k);
      metric = `CORNERS · ${k > 0.02 ? '32 × 2 = 64' : '32'}`;
      prompt = this.near(this.sundialPos, 2.4) ? (k > 0 ? `EVERY CORNER IS BECOMING TWO… ${Math.round(k * 100)}%` : 'HOLD SPACE BY THE SUNDIAL') : undefined;
    }

    this.cells.update(t, team);
    this.stones.update();
    this.rod.update();
    this.court.update(dt, t, team);
    this.moons.update(t, team);
    this.cube.update(t * 0.5);
    this.gnomonShadows.forEach((sh, i) => (sh.rotation.z = (i ? 0.45 : -0.45) * this.cube.split + Math.sin(t * 0.3) * 0.05));
    this.drawPool(dt, t);
    this.womanYoung = Math.max(0, this.womanYoung - dt * 0.05);
    this.woman.setAge(this.womanYoung);
    this.woman.animate(dt, t, this.pos);
    // The door slides into the floor once a moon has stayed
    this.door.position.y = this.lockIndex >= 5 ? Math.max(TERRACE_Y - 1.6, this.door.position.y - dt * 1.5) : TERRACE_Y + 1.5;

    this.gauge.group.visible = !!gauge;
    if (gauge) {
      const f = this.camForward();
      this.gauge.group.position.set(this.pos.x - f.y * 2.5, this.pos.y + 2.3, this.pos.z + f.x * 2.5);
      this.gauge.show(gauge, this.hiddenMarks(), lock === 0 ? CELL_TOP : null, String(lock));
    }
    return { metricText: metric, centerPrompt: prompt, strainLevel: strain, warpPulse: warp, activePowers: this.taraLooking ? ['time'] : [] };
  }

  /** How much of the rod points along W and V. */
  private rodHidden = { w: 0, v: 0 };
  private rodShown(): Hidden {
    this.rodHidden.w = this.rod.dir[3];
    this.rodHidden.v = this.rod.dir[4];
    return this.rodHidden;
  }

  private lanternLanded(bell: number): void {
    if (bell < 0) {
      this.ctx.notifyCenterToast('NO BELL THAT WAY · MORE TURNS BEND IT MORE', 1.8);
      return;
    }
    // (With two players the third bell is for whoever gets there)
    if (partOwner(bell, this.team) !== this.team.rank && bell < this.team.size) {
      this.ctx.notifyCenterToast(`THAT IS THE ${partName(bell, this.team)} BELL · FIND YOUR OWN`, 1.8);
      return;
    }
    if (!this.court.rung[bell]) playBellTap(this.ctx.audio);
    this.court.ring(bell);
  }

  /** The still pool: Q / E along Tārā's days, SPACE rings her bell. */
  private poolTick(dt: number, input: InputState): [string, string] {
    const at = this.atPool();
    const now = performance.now() / 1000;
    const back = this.held(input, 'KeyQ'), fwd = this.held(input, 'KeyE');
    this.taraLooking = at && back !== fwd && !this.bellRang ? (back ? -1 : 1) : 0;
    const was = this.taraYears;
    this.taraYears = Math.max(0, Math.min(TARA_TODAY, was + this.taraLooking * dt));
    if (this.taraYears !== was) {
      this.taps.clear();
      this.tickClock -= dt;
      if (this.tickClock <= 0) {
        this.tickClock = 0.22;
        this.ctx.audio.playPulse(back ? 660 : 880, 0.04, 'triangle');
      }
    }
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
      this.taraLooking = 0;
      this.solve(5);
    }
    if (!at) return ['', this.pos.y < TERRACE_Y - 0.2 ? 'GO BACK UP THE STONE STAIRS TO THE TEMPLE COURTYARD' : 'GO TO THE STILL POOL BESIDE THE TEMPLE: IT SHOWS HOME'];
    const night = this.taraYears < NIGHT_WINDOW;
    const n = now - this.lastTapAt < 1.6 ? Math.min(4, this.taps.count()) : 0;
    const prompt = this.bellRang
      ? 'SHE HEARD YOU! TĀRĀ IS SMILING ✦'
      : night
        ? n > 0
          ? `RINGING ${'●'.repeat(n)}${'○'.repeat(4 - n)} · ${RHYTHM_WORDS}`
          : `SHE IS CRYING… TAP SPACE IN YOUR RHYTHM: ${RHYTHM_WORDS}`
        : this.taraLooking !== 0
          ? `${this.taraLooking < 0 ? 'BACK' : 'FORWARD'} THROUGH TĀRĀ’S DAYS · ${this.taraDay()}`
          : 'HOLD Q TO GO BACK THROUGH TĀRĀ’S DAYS, TO THE NIGHT YOU LEFT';
    const age = taraOnDay(night ? 0 : this.taraYears).age;
    return [`TĀRĀ, ${age} · ${this.taraDay()}\nTHE NIGHT YOU LEFT ◀ Q ${timeBar(this.taraYears / TARA_TODAY)} E ▶ TODAY`, prompt];
  }

  protected objective(): THREE.Vector3 | null {
    const up = this.pos.y > TERRACE_Y - 0.2;
    switch (this.lockIndex) {
      case 0: {
        const i = CELLS.findIndex((_, k) => k < Math.max(1, this.team.size) && !this.cells.lit[k] && isMyPart(k, this.team));
        return i < 0 ? null : new THREE.Vector3(CELLS[i].x, 0, CELLS[i].z);
      }
      case 1:
        return new THREE.Vector3(0, 0, FAR_BANK - 0.8);
      case 2:
        return this.rod.solid ? new THREE.Vector3(0, TERRACE_Y, -15.2) : ROD_FOOT;
      case 3:
        if (up && this.pos.x > -11) return this.stairsTop;
        return this.pos.z > -28 ? COURT_GATE : LAUNCH;
      case 4: {
        const [x, z] = LAMPS[Math.min(LAMPS.length - 1, this.team.rank)];
        return up ? new THREE.Vector3(x, TERRACE_Y, z) : this.wayUp();
      }
      case 5:
        return up ? (this.atPool() ? null : POOL_STAND) : this.wayUp();
      default:
        return this.sundialPos.clone().setZ(this.sundialPos.z + 1.6);
    }
  }

  private wayUp(): THREE.Vector3 {
    if (this.pos.y > 0.5) return this.stairsTop;
    return this.pos.z < -28.5 ? COURT_GATE : this.stairsBottom;
  }

  protected hints(): string[] {
    return [
      'E and Q move you along W, but these walls never end that way. Hold C to move along V. Past V = +0.3 the walls stop: walk in and press SPACE at the lamp.',
      'On the map beside you, each number is a stone and the white dot is you. Go near stone 1, step on, then move part of the way to stone 2 until both are big enough to touch. Stay near the middle of a stone while you retune.',
      'Stand in the ring at the rod’s foot. On the map, bring the white dot to the middle: Q turns it out of W, Z turns it out of V.',
      'Stand on the round stone. No turns goes straight ahead. One turn bends wide, two bend tight, and minus turns bend to the left.',
      'Watch the pale ring: that is distance 1. The moment the moon drifts outside it, tap Q; inside it, tap E. Short taps, early.',
      'Stand by the still pool and HOLD Q until the picture says THE NIGHT YOU LEFT (Tārā is crying). Then tap SPACE in your rhythm: clap · clap-clap · (pause) · clap.',
      'Walk in through the open temple door and hold SPACE right next to the sundial.',
    ];
  }

  protected resetLockState(): void {
    if (this.lockIndex === 0) this.cells.lit.fill(false);
    if (this.lockIndex === 2) this.rod.reset(this.team.size);
    if (this.lockIndex === 3) this.court.turns = 0;
    if (this.lockIndex === 4) this.moons.restart(Math.min(LAMPS.length - 1, this.team.rank));
    if (this.lockIndex === 5 && !this.bellRang) {
      this.taraYears = TARA_TODAY;
      this.taps.clear();
    }
  }

  protected stageShared(): SharedField[] {
    const flags = (key: string, list: boolean[], set: (i: number) => void = (i) => (list[i] = true)): SharedField => ({
      key,
      kind: 'max',
      get: () => [...list],
      set: (v) => (v as boolean[]).forEach((on, i) => on && !list[i] && set(i)),
    });
    const angle = (key: 'w' | 'v' | 'side'): SharedField => ({
      key: `rod-${key}`,
      kind: 'any',
      get: () => Math.round(this.rod.angles[key] * 500) / 500,
      set: (v) => {
        if (!this.rod.solid) this.rod.angles[key] = Number(v);
      },
    });
    return [
      flags('lamps', this.cells.lit),
      angle('w'),
      angle('v'),
      angle('side'),
      flags('bells', this.court.rung, (i) => this.court.ring(i)),
      flags('moonsLit', this.moons.lit),
      // Each moon is run by its own player; the rest of the team only sees where it is
      ...LAMPS.map((_, i): SharedField => ({
        key: `moon${i}`,
        kind: 'any',
        get: () => [this.moons.orbits[i].x, this.moons.orbits[i].y].map((n) => Math.round(n * 50) / 50),
        set: (v) => {
          if (isMyPart(i, this.team)) return;
          [this.moons.orbits[i].x, this.moons.orbits[i].y] = v as number[];
        },
      })),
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
    const mine = partName(this.team.rank, this.team);
    switch (this.lockIndex) {
      case 0:
        return `Light the ${mine} lamp, in the room with no door.`;
      case 1:
        return 'Cross on the stones. Each of you sees them from your own place in W and V. Everyone must get over.';
      case 2:
        return `At the rod’s foot, hold Q / E: you turn it ${['out of W', 'out of V', 'straight ahead'][this.team.rank] ?? 'out of W'}. It needs all of you.`;
      case 3:
        return `Ring the ${mine} bell with your own lantern.`;
      case 4:
        return `Keep the ${mine} moon circling. The door needs every moon.`;
      case 5:
        return 'At the still pool, hold Q to find the night you left. Any of you can ring the bell in the rhythm (SPACE).';
      default:
        return null;
    }
  }

  drawHigherView(c: CanvasRenderingContext2D, w: number, h: number, t: number): HigherView {
    const size = Math.min(h - 16, 150), x = (w - size) / 2, lock = this.lockIndex;
    if (lock <= 2) drawHidden(c, x, 8, size, lock === 2 ? this.rodShown() : this.hidden, this.hiddenMarks(), lock === 0 ? CELL_TOP : null);
    else {
      // A square, and the same square a little way along each new direction: its corners double every time
      const cy = 8 + size / 2, cx = w / 2, dirs = [[34, 0], [0, 34], [16, -13], [-9, -22], [24, 9], [-26, 12 + 2 * Math.sin(t)]], n = lock >= 6 ? 6 : 5;
      c.strokeStyle = 'rgba(253,230,138,0.55)';
      c.fillStyle = '#ffffff';
      const at = (k: number, a: 0 | 1) => dirs.slice(0, n).reduce((s, d, b) => s + ((k >> b) & 1 ? 0.5 : -0.5) * d[a], a ? cy : cx);
      for (let k = 0; k < 1 << n; k++) {
        for (let b = 0; b < n; b++) {
          if ((k >> b) & 1) continue;
          c.beginPath();
          c.moveTo(at(k, 0), at(k, 1));
          c.lineTo(at(k | (1 << b), 0), at(k | (1 << b), 1));
          c.stroke();
        }
        c.fillRect(at(k, 0) - 1.5, at(k, 1) - 1.5, 3, 3);
      }
    }
    const captions = [
      'From 6D, W and V are plain to see. The walls fill the whole width of W, and stop part of the way along V.',
      'Every stone has a middle in W and V. How far you are from it decides how big a slice you get.',
      'The dot is the part of the rod that points along W and V. In the middle, all of it is in your own space.',
      'A 5-cube has 32 corners. If one of its directions closed into a tiny circle, it would look like a 4-cube.',
      'In five open directions a pull spreads out so fast that no orbit can hold itself.',
      'Time is not on this map. It is Brahmā’s gift, not the fifth direction.',
      'One more direction, and every corner becomes two: 64. That is a 6-cube.',
    ];
    return { title: 'THE VIEW FROM 6D', tag: 'FIVE NUMBERS SAY WHERE YOU ARE', caption: captions[Math.min(captions.length - 1, lock)] };
  }
}

const NO_MARKS: HiddenMark[] = [];
const ROD_MARK: HiddenMark[] = [{ w: 0, v: 0, r: 0.12, color: '#fde68a', label: '' }];

const num = (n: number): string => (n < -0.005 ? '−' : '+') + Math.abs(n).toFixed(1);

function timeBar(t: number): string {
  const n = 12;
  const i = Math.round(t * (n - 1));
  let s = '';
  for (let k = 0; k < n; k++) s += k === i ? '●' : '━';
  return s;
}
