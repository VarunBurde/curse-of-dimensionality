import * as THREE from 'three';
import { ChamberUpdateResult, InputState, PowerId, SharedField } from '../../core/types';
import { BeingStage } from './BeingStage';
import { glowMat, smooth, textSprite } from '../human/WorldKit';

/**
 * 6D as a BEING · THE TREE OF WORLDS. Three branches grow from the moment you were born (the
 * star on the left): three ways your life could go, side by side. You slide along time (A / D),
 * step to the next branch at the fork (Q / E), and fold the tree so two far-apart branches touch
 * (C folds them together, Z apart).
 *
 *  I    The braided gate: the gate on the UPPER branch opens only while something holds the gold
 *       switch on the LOWER branch. Leave your echo on the switch (T), go back to the fork, step up
 *       twice (E) and walk through. (A friend's being can hold the switch too.)
 *  II   The phase shortcut: a red wave of "too late" cuts off the past, so the fork is gone. Fold
 *       (C) at the cyan rings until the upper and lower branches touch, and step across (Q).
 *  III  The key in another branch: the key only fell in the lower branch. Step down at the fork (Q),
 *       take it (SPACE), fold at the cyan rings (C), step up (E), open the gate (SPACE).
 *  BREAKOUT  At the tips, hold SPACE: every tip folds into one point (7D: one plane of worlds).
 */

const T_START = -7; // where the branches grow from (the moment you were born)
const T_END = 7;
const T_MIN = -6.8;
const T_MAX = 6.8;
const SPEED = 4.6;
const FORK_T = -5.1;
const STEPS = 64;
const LOW = -1;
const MID = 0;
const UP = 1;
/** By branch (index b + 1): lower, middle, upper. */
const COLORS = [0xc084fc, 0xf5c451, 0xfb923c];
const CSS = ['#d8b4fe', '#fcd34d', '#fdba74'];
const NAMES = ['LOWER', 'MIDDLE', 'UPPER'];
const FOLD_RATE = 0.85;
const GAP_TOUCH = 0.75;
const RING_NEAR = 0.85;
const NO_ECHO = -99;

// Lock I · the braided gate
const SWITCH_T = 0.5;
const GATE1_T = 2.0;
const GOAL1_T = 5.4;
const SOLVE1_T = 4.95;
// Lock II · the phase shortcut
const PINCH2_T = 1.5;
const GOAL2_T = 5.2;
const SOLVE2_T = 4.7;
const WALL_FROM = -7.8;
const WALL_TO = -2.2;
const WALL_SPEED = 1.3;
// Lock III · the key in another branch
const KEY_T = 2.0;
const PINCH3_T = 3.2;
const GATE3_T = 4.6;
const GOAL3_T = 5.8;
const SOLVE3_T = 5.45;
// Breakout
const TIPS_T = 5.4;

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();

export class Being6D_Tree extends BeingStage {
  private branch = LOW;
  private t = -6;
  private fold = 0;
  private echoB = LOW;
  private echoT = NO_ECHO;
  private wallT = WALL_FROM;
  private keyTaken = false;
  private gateUnlocked = false;
  /** Breakout: how far the whole tree has folded together (0..1). */
  private conv = 0;
  private here = new THREE.Vector3();
  private powerFlash = 0;
  private hadFriendOnSwitch = false;

  private ribbons: THREE.Mesh[] = [];
  private originStar!: THREE.Mesh;
  private tipLabels: THREE.Sprite[] = [];
  private forkGroup = new THREE.Group();
  private lock1Group = new THREE.Group();
  private lock2Group = new THREE.Group();
  private lock3Group = new THREE.Group();
  private endGroup = new THREE.Group();
  private switchRing!: THREE.Mesh;
  private switchLabel!: THREE.Sprite;
  private gate!: THREE.Mesh;
  private padlock!: THREE.Group;
  private gateLabel1!: THREE.Sprite;
  private gateLabel3!: THREE.Sprite;
  private goal!: THREE.Mesh;
  private echoMesh!: THREE.Mesh;
  private wall!: THREE.Mesh;
  private wallRegion!: THREE.Mesh;
  private wallLabel!: THREE.Sprite;
  private ringUp!: THREE.Mesh;
  private ringLow!: THREE.Mesh;
  private ringLabel!: THREE.Sprite;
  private key!: THREE.Group;
  private keyLabel!: THREE.Sprite;
  private endDisc!: THREE.Mesh;
  private endRing!: THREE.Mesh;
  private endLabel!: THREE.Sprite;

  constructor() {
    super(6);
  }

  // ───────────── the scene ─────────────

  protected build(): void {
    // Looking left of centre puts the whole tree to the right of the HUD's left column
    this.camPos.set(-3.4, 1.4, 15);
    this.camLook.set(-3.4, 0.25, 0);
    const r = this.root;

    for (let b = LOW; b <= UP; b++) this.ribbons.push(this.makeRibbon(COLORS[b + 1]));

    this.originStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), glowMat(0xffd166));
    this.originStar.position.set(T_START - 0.15, 0, 0);
    r.add(this.originStar);
    const born = textSprite('YOU WERE BORN', '#ffd166', 2.3);
    born.position.set(T_START - 0.2, 1.05, 0);
    r.add(born);

    for (let b = LOW; b <= UP; b++) {
      const s = textSprite(`${NAMES[b + 1]} BRANCH`, CSS[b + 1], 2.3);
      this.tipLabels.push(s);
      r.add(s);
    }

    // The fork: the only place (until you fold) where you can step to another branch
    const zone = new THREE.Mesh(new THREE.PlaneGeometry(T_START - FORK_T, 2.1).translate(0, 0, -0.05), glowMat(0x67e8f9, 0.1));
    zone.position.set((T_START + FORK_T) / 2, 0, 0);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.1, 0.02), glowMat(0x67e8f9, 0.45));
    edge.position.set(FORK_T, 0, -0.04);
    const fl = textSprite('THE FORK', '#67e8f9', 2.6, 'step to another branch: Q / E');
    fl.position.set(FORK_T - 0.9, -1.55, 0);
    this.forkGroup.add(zone, edge, fl);
    r.add(this.forkGroup);

    this.buildLock1();
    this.buildLock2();
    this.buildLock3();
    this.buildEnd();

    this.echoMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), new THREE.MeshBasicMaterial({ color: 0xffd166, wireframe: true }));
    this.echoMesh.visible = false;
    r.add(this.echoMesh);
    this.goal = this.goalStar();
  }

  private makeRibbon(color: number): THREE.Mesh {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((STEPS + 1) * 2 * 3), 3));
    const idx: number[] = [];
    for (let s = 0; s < STEPS; s++) {
      const a = s * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    m.frustumCulled = false;
    this.root.add(m);
    return m;
  }

  private buildLock1(): void {
    const g = this.lock1Group;
    this.switchRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.08, 10, 28), glowMat(0xf5c451));
    this.switchLabel = textSprite('GOLD SWITCH', '#fcd34d', 2.5, 'holds the gate open');
    this.gateLabel1 = textSprite('THE GATE', '#fda4af', 2.1);
    g.add(this.switchRing, this.switchLabel, this.gateLabel1);
    this.root.add(g);
    // The gate is shared by locks I and III (III adds a padlock)
    this.gate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.6, 0.5), new THREE.MeshBasicMaterial({ color: 0xff2a6d, transparent: true, opacity: 0.85 }));
    this.padlock = new THREE.Group();
    const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.045, 8, 18, Math.PI), glowMat(0xfde047));
    shackle.position.y = 0.12;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.3, 0.12), glowMat(0xfde047));
    body.position.y = -0.06;
    const hole = new THREE.Mesh(new THREE.CircleGeometry(0.05, 12), glowMat(0x1f2937));
    hole.position.set(0, -0.06, 0.065);
    this.padlock.add(shackle, body, hole);
    this.padlock.position.set(0, 0, 0.32);
    this.gate.add(this.padlock);
    this.root.add(this.gate);
  }

  private buildLock2(): void {
    const g = this.lock2Group;
    this.wall = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 9.4), new THREE.MeshBasicMaterial({ color: 0xff2a6d, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false }));
    this.wallRegion = new THREE.Mesh(new THREE.PlaneGeometry(1, 9.4), new THREE.MeshBasicMaterial({ color: 0xff2a6d, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
    this.wallLabel = textSprite('TOO LATE!', '#fda4af', 2.5, 'the past is cut off');
    g.add(this.wall, this.wallRegion, this.wallLabel);
    this.root.add(g);
    // The cyan rings (where the branches can touch when folded): used in locks II and III
    const ringGeo = new THREE.RingGeometry(0.4, 0.58, 28);
    this.ringUp = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x22e5ff, side: THREE.DoubleSide }));
    this.ringLow = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x22e5ff, side: THREE.DoubleSide }));
    this.ringLabel = textSprite('FOLD HERE', '#67e8f9', 2.5, 'hold C: the rings touch');
    this.root.add(this.ringUp, this.ringLow, this.ringLabel);
  }

  private buildLock3(): void {
    const g = this.lock3Group;
    this.key = new THREE.Group();
    const gold = glowMat(0xfde047);
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.05, 8, 20), gold);
    bow.position.x = -0.24;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.07, 0.07), gold);
    shaft.position.x = 0.1;
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.07), gold);
    t1.position.set(0.24, -0.08, 0);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.07), gold);
    t2.position.set(0.14, -0.06, 0);
    const halo = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), glowMat(0xfde047, 0.18));
    halo.position.z = -0.06;
    this.key.add(bow, shaft, t1, t2, halo);
    this.keyLabel = textSprite('THE KEY', '#fde047', 2.5, 'it only fell in this branch');
    this.gateLabel3 = textSprite('LOCKED GATE', '#fda4af', 2.5, 'it needs a key');
    g.add(this.keyLabel, this.gateLabel3);
    this.root.add(g, this.key);
  }

  private buildEnd(): void {
    const g = this.endGroup;
    this.endDisc = new THREE.Mesh(new THREE.CircleGeometry(1, 40), glowMat(0xe2e8f0, 0.55));
    this.endRing = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.04, 48), glowMat(0xf5c451, 0.9));
    this.endLabel = textSprite('EVERY TIP TOUCHES', '#e2e8f0', 2.8, 'one beginning, every world: 7D');
    g.add(this.endDisc, this.endRing, this.endLabel);
    this.root.add(g);
  }

  // ───────────── the tree's shape ─────────────

  private pinchT(): number | null {
    return this.lockIndex === 1 ? PINCH2_T : this.lockIndex === 2 ? PINCH3_T : null;
  }

  /** Where branch `b` is at time `t` (the old loom's curve), bent by the fold and the breakout. */
  private branchPoint(b: number, t: number, out: THREE.Vector3): THREE.Vector3 {
    const progress = Math.max(0, Math.min(1, (t - T_START) / (T_END - T_START)));
    const spread = Math.sin(progress * Math.PI * 0.72) * 3.35;
    let y = b * spread;
    let z = 0;
    const pinch = this.pinchT();
    if (pinch !== null && b !== MID && this.fold > 0) {
      // Folding curls the upper and lower branches toward each other (and toward you) at the rings
      // (a tighter bend in lock III, so the gate just past the rings stays where it is)
      const lp = Math.exp(-Math.pow((t - pinch) * (this.lockIndex === 2 ? 0.9 : 0.55), 2));
      y *= 1 - this.fold * 0.96 * lp;
      z = this.fold * 1.4 * lp;
    }
    if (this.conv > 0) {
      const w = smooth(Math.max(0, Math.min(1, (t + 1) / 8)));
      y *= 1 - this.conv * w;
    }
    return out.set(t, y, z);
  }

  private updateRibbons(): void {
    for (let b = LOW; b <= UP; b++) {
      const m = this.ribbons[b + 1];
      const a = m.geometry.getAttribute('position') as THREE.BufferAttribute;
      const half = b === this.branch ? 0.075 : 0.05;
      const dz = (b + 1) * 0.004;
      for (let s = 0; s <= STEPS; s++) {
        const t = T_START + (s / STEPS) * (T_END - T_START);
        this.branchPoint(b, t, tmpA);
        a.setXYZ(s * 2, tmpA.x, tmpA.y - half, tmpA.z - dz);
        a.setXYZ(s * 2 + 1, tmpA.x, tmpA.y + half, tmpA.z - dz);
      }
      a.needsUpdate = true;
    }
  }

  /** Gap between the two cyan rings (upper and lower branch at the fold point). */
  private ringGap(): number {
    const p = this.pinchT();
    if (p === null) return 99;
    this.branchPoint(UP, p, tmpA);
    this.branchPoint(LOW, p, tmpB);
    return tmpA.distanceTo(tmpB);
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    this.fold = 0;
    this.conv = 0;
    this.echoT = NO_ECHO;
    if (lock === 0) {
      this.ctx.grantPower('branch');
      this.ctx.grantPower('echo');
      this.branch = LOW;
      this.t = -6;
    } else if (lock === 1) {
      this.branch = UP;
      this.t = -0.8;
      this.wallT = WALL_FROM;
    } else if (lock === 2) {
      this.branch = MID;
      this.t = -6;
      // Co-op: the key and the gate are shared (and only go forward), so R keeps them for the team
      if (this.teamSize <= 1) {
        this.keyTaken = false;
        this.gateUnlocked = false;
      }
    } else {
      this.t = Math.max(this.t, TIPS_T + 0.3);
    }
  }

  protected resetLockState(): void {
    this.fold = 0;
    this.conv = 0;
    this.echoT = NO_ECHO;
    if (this.lockIndex === 0) {
      this.branch = LOW;
      this.t = -6;
    } else if (this.lockIndex === 1) {
      this.branch = UP;
      this.t = Math.max(-0.8, this.wallT + 0.65);
    } else if (this.lockIndex === 2) {
      this.branch = MID;
      this.t = -6;
      this.keyTaken = false;
      this.gateUnlocked = false;
    } else {
      this.t = TIPS_T + 0.3;
    }
  }

  protected focus(): THREE.Vector3 {
    return this.branchPoint(this.branch, this.t, this.here);
  }

  usablePowers(): PowerId[] {
    return ['branch', 'echo'];
  }

  protected hints(): string[] {
    return [
      'The gold switch is on the LOWER branch. Slide right (D) to it and press T: your echo stays there and holds the gate open. Slide back left (A) to the fork, press E twice to step up to the UPPER branch, then slide right through the open gate to the green star.',
      'The red wave has cut off the past, so the fork is gone. Slide to the cyan ring (D), hold C until the two cyan rings touch, then press Q to step across to the lower branch. Slide on to the green star.',
      'At the fork press Q to step down to the lower branch. Slide to the key and press SPACE. Go on to the cyan rings, hold C until they touch and press E to step up. Then press SPACE at the gate and slide on to the green star.',
      'Slide right (D) to the tips of the branches and hold SPACE.',
    ];
  }

  private echoOnSwitch(): boolean {
    return this.echoT !== NO_ECHO && this.echoB === LOW && Math.abs(this.echoT - SWITCH_T) < 0.6;
  }

  private friendOnSwitch(): boolean {
    return this.friendNear(this.branchPoint(LOW, SWITCH_T, tmpB), 0.9);
  }

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const lock = this.lockIndex;
    const move = this.axis(input, ['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);
    let next = Math.max(T_MIN, Math.min(T_MAX, this.t + move * SPEED * dt));
    const atFork = this.t < FORK_T;
    const pinch = this.pinchT();
    let prompt: string | undefined;
    let warp = 0;
    this.focusGlow = move !== 0 ? 0.75 : 0.5;
    this.powerFlash = Math.max(0, this.powerFlash - dt);

    // ── Fold (C together, Z apart): only where there are cyan rings
    const foldIn = (this.held(input, 'KeyC') ? 1 : 0) - (this.held(input, 'KeyZ') ? 1 : 0);
    if (pinch !== null) {
      if (foldIn !== 0) {
        this.fold = Math.max(0, Math.min(1, this.fold + foldIn * FOLD_RATE * dt));
        this.powerFlash = 0.2;
      }
    } else if (this.pressed(input, 'KeyC') || this.pressed(input, 'KeyZ')) {
      this.ctx.notifyCenterToast('NO CYAN RINGS IN THIS PUZZLE · NOTHING TO FOLD HERE', 1.8);
    }
    const gap = this.ringGap();
    const nearRing = pinch !== null && Math.abs(this.t - pinch) < RING_NEAR;
    const touching = nearRing && gap < GAP_TOUCH;

    // ── Step to the next branch (Q down / E up): at the fork, or where the rings touch
    const down = this.pressed(input, 'KeyQ') || this.pressed(input, 'KeyS') || this.pressed(input, 'ArrowDown');
    const up = this.pressed(input, 'KeyE') || this.pressed(input, 'KeyW') || this.pressed(input, 'ArrowUp');
    if (down || up) {
      const dir = up ? 1 : -1;
      if (atFork && lock !== 1) {
        const nb = Math.max(LOW, Math.min(UP, this.branch + dir));
        if (nb !== this.branch) {
          this.branch = nb;
          this.powerFlash = 0.4;
          this.ctx.audio.playPulse(392 + nb * 70, 0.16, 'triangle');
        } else {
          this.ctx.notifyCenterToast(dir > 0 ? 'THIS IS THE TOP BRANCH · Q STEPS DOWN' : 'THIS IS THE BOTTOM BRANCH · E STEPS UP', 1.6);
        }
      } else if (touching && ((dir < 0 && this.branch === UP) || (dir > 0 && this.branch === LOW))) {
        this.branch = dir < 0 ? LOW : UP;
        this.powerFlash = 0.5;
        this.ctx.audio.playPulse(659.25, 0.26, 'triangle');
        this.ctx.notifyCenterToast(dir < 0 ? 'ACROSS! YOU STEPPED DOWN TO THE LOWER BRANCH' : 'ACROSS! YOU STEPPED UP TO THE UPPER BRANCH', 2);
      } else if (nearRing && this.branch !== MID) {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast('THE BRANCHES ARE TOO FAR APART HERE · HOLD C TO FOLD THEM TOGETHER', 2.2);
      } else if (lock === 1 && this.t < this.wallT + 1.6) {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast('THE FORK IS CUT OFF BY THE RED WAVE · FOLD AT THE CYAN RINGS INSTEAD', 2.2);
      } else {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast('YOU CAN ONLY STEP TO ANOTHER BRANCH AT THE FORK, OR WHERE TWO BRANCHES TOUCH', 2.2);
      }
    }

    // ── Echo (T): a you that stays in this branch, at this moment
    if (this.pressed(input, 'KeyT')) {
      this.echoB = this.branch;
      this.echoT = this.t;
      this.powerFlash = 0.5;
      this.ctx.audio.playPulse(523.25, 0.25, 'triangle');
      this.ctx.notifyCenterToast(
        lock === 0 && this.echoOnSwitch() ? 'YOUR ECHO STANDS ON THE GOLD SWITCH · THE GATE OPENS!' : `AN ECHO OF YOU STAYS HERE, IN THE ${NAMES[this.branch + 1]} BRANCH`,
        2.2
      );
    }

    let metric = `BRANCH: ${NAMES[this.branch + 1]} · TIME t = ${this.t.toFixed(1)}${this.fold > 0.005 ? ` · FOLD ${Math.round(this.fold * 100)}%` : ''}`;
    let solveNow = -1;

    if (lock === 0) {
      const echoOn = this.echoOnSwitch();
      const friendOn = this.friendOnSwitch();
      if (friendOn && !this.hadFriendOnSwitch && !echoOn) {
        this.ctx.notifyCenterToast('A FRIEND IS HOLDING THE GOLD SWITCH · THE GATE IS OPEN!', 2.2);
        this.ctx.audio.playPulse(523.25, 0.2, 'triangle');
      }
      this.hadFriendOnSwitch = friendOn;
      const open = echoOn || friendOn;
      if (!open && this.branch === UP && this.t < GATE1_T) next = Math.min(next, GATE1_T - 0.35);
      const onSwitch = this.branch === LOW && Math.abs(this.t - SWITCH_T) < 0.6;
      metric += `\nGOLD SWITCH: ${echoOn ? 'HELD BY YOUR ECHO' : friendOn ? 'HELD BY A FRIEND' : 'NOBODY ON IT'} · GATE ${open ? 'OPEN' : 'SHUT'}`;
      if (this.branch === UP) {
        prompt = open
          ? 'THE GATE IS OPEN · SLIDE ON TO THE GREEN STAR (D)'
          : atFork
            ? 'THE GOLD SWITCH IS ON THE LOWER BRANCH · PRESS Q TWICE TO STEP DOWN'
            : 'THE GATE IS SHUT · SOMETHING MUST HOLD THE GOLD SWITCH · BACK TO THE FORK (A)';
      } else if (this.branch === MID) {
        prompt = atFork
          ? open
            ? 'E · STEP UP TO THE UPPER BRANCH'
            : 'Q · STEP DOWN TO THE LOWER BRANCH, WHERE THE GOLD SWITCH IS'
          : 'THE GATE IS ON THE UPPER BRANCH · BACK TO THE FORK (A)';
      } else if (!open) {
        prompt = onSwitch
          ? 'T · LEAVE AN ECHO OF YOURSELF ON THE GOLD SWITCH'
          : this.t < SWITCH_T
            ? 'SLIDE ALONG THE LOWER BRANCH TO THE GOLD SWITCH (D)'
            : 'BACK TO THE GOLD SWITCH (A)';
      } else if (atFork) {
        prompt = 'E · STEP UP (TWICE) TO THE UPPER BRANCH';
      } else {
        prompt = onSwitch && !echoOn
          ? 'YOU HOLD THE GATE OPEN FOR YOUR FRIENDS · OR PRESS T TO LEAVE AN ECHO'
          : 'THE GATE IS OPEN · SLIDE BACK TO THE FORK (A), THEN STEP UP (E)';
      }
      this.gate.visible = !open;
    } else if (lock === 1) {
      this.wallT = Math.min(WALL_TO, this.wallT + WALL_SPEED * dt);
      const minT = this.wallT + 0.65;
      next = Math.max(next, minT);
      const pushingBack = move < 0 && this.t <= minT + 0.05;
      metric += `\nTHE PAST IS CUT OFF (BEFORE t = ${this.wallT.toFixed(1)}) · GAP BETWEEN THE RINGS: ${gap.toFixed(2)}${gap < GAP_TOUCH ? ' · TOUCHING!' : ''}`;
      if (this.branch === LOW) {
        prompt = 'YOU CROSSED! · SLIDE ON TO THE GREEN STAR (D)';
      } else if (this.branch === UP) {
        prompt = pushingBack
          ? 'THE RED WAVE HAS CUT OFF THE PAST · FOLD THE BRANCHES INSTEAD'
          : !nearRing
            ? this.t < PINCH2_T
              ? 'SLIDE TO THE CYAN RING (D)'
              : 'BACK TO THE CYAN RING (A)'
            : touching
              ? 'THE RINGS TOUCH! · PRESS Q TO STEP ACROSS TO THE LOWER BRANCH'
              : 'HOLD C · FOLD THE BRANCHES UNTIL THE TWO CYAN RINGS TOUCH';
      } else {
        prompt = nearRing ? 'Z / C FOLD THE UPPER AND LOWER BRANCHES · THEY TOUCH IN FRONT OF YOU' : 'SLIDE TO THE CYAN RINGS (D)';
      }
    } else if (lock === 2) {
      const nearKey = this.branch === LOW && Math.abs(this.t - KEY_T) < 0.6;
      const nearGate = this.branch === UP && Math.abs(this.t - GATE3_T) < 0.75;
      if (this.pressed(input, 'Space')) {
        if (nearKey && !this.keyTaken) {
          this.keyTaken = true;
          this.ctx.audio.playPulse(587.33, 0.2, 'triangle');
          this.ctx.notifyCenterToast('THE KEY FROM THE LOWER BRANCH! · NOW TO THE CYAN RINGS', 2.2);
        } else if (nearGate && !this.gateUnlocked) {
          if (this.keyTaken) {
            this.gateUnlocked = true;
            this.ctx.audio.playPulse(784, 0.22, 'triangle');
            this.ctx.notifyCenterToast('CLICK! THE GATE IS OPEN', 1.8);
          } else {
            this.ctx.audio.playErrorThud();
            this.ctx.notifyCenterToast('THE GATE IS LOCKED · THE KEY IS IN THE LOWER BRANCH', 2.2);
          }
        }
      }
      if (!this.gateUnlocked && this.branch === UP && this.t < GATE3_T) next = Math.min(next, GATE3_T - 0.3);
      metric += `\nKEY: ${this.gateUnlocked ? 'USED' : this.keyTaken ? 'WITH YOU' : 'IN THE LOWER BRANCH'} · GATE ${this.gateUnlocked ? 'OPEN' : 'LOCKED'} · RING GAP ${gap.toFixed(2)}`;
      if (this.gateUnlocked) {
        prompt = this.branch === UP ? 'THE GATE IS OPEN · SLIDE ON TO THE GREEN STAR (D)' : 'THE GATE IS OPEN · GET BACK TO THE UPPER BRANCH';
      } else if (!this.keyTaken) {
        if (this.branch === LOW) {
          prompt = nearKey ? 'SPACE · TAKE THE KEY' : this.t < KEY_T ? 'SLIDE ALONG THE LOWER BRANCH TO THE KEY (D)' : 'BACK TO THE KEY (A)';
        } else if (atFork) {
          prompt = this.branch === UP ? 'THE KEY FELL IN THE LOWER BRANCH · PRESS Q TWICE TO STEP DOWN' : 'Q · STEP DOWN TO THE LOWER BRANCH, WHERE THE KEY FELL';
        } else {
          prompt = 'THE KEY IS IN THE LOWER BRANCH · BACK TO THE FORK (A)';
        }
      } else if (this.branch === LOW) {
        prompt = nearRing
          ? touching
            ? 'THE RINGS TOUCH! · PRESS E TO STEP UP TO THE UPPER BRANCH'
            : 'HOLD C · FOLD THE BRANCHES UNTIL THE CYAN RINGS TOUCH'
          : this.t < PINCH3_T
            ? 'GOT IT! · NOW SLIDE TO THE CYAN RINGS (D)'
            : 'BACK TO THE CYAN RINGS (A)';
      } else if (this.branch === UP) {
        prompt = nearGate ? 'SPACE · OPEN THE GATE WITH THE KEY' : this.t < GATE3_T ? 'SLIDE ON TO THE LOCKED GATE (D)' : 'BACK TO THE GATE (A)';
      } else {
        prompt = atFork ? 'E · STEP UP TO THE UPPER BRANCH' : 'THE GATE IS ON THE UPPER BRANCH · FOLD AT THE CYAN RINGS, OR GO BACK TO THE FORK';
      }
      this.gate.visible = !this.gateUnlocked;
    } else {
      const ok = this.t > TIPS_T;
      const k = this.holdToSolve(dt, input, ok, 2.5, 3);
      this.conv = smooth(Math.min(1, k));
      warp = k * 0.7;
      metric += `\nTHE WHOLE TREE FOLDING: ${Math.round(k * 100)}%`;
      prompt = ok ? (k > 0 ? 'THE WHOLE TREE IS FOLDING… KEEP HOLDING SPACE' : 'HOLD SPACE · FOLD THE WHOLE TREE') : 'SLIDE TO THE TIPS OF THE BRANCHES (D)';
    }

    this.t = next;
    // Solved? (checked after moving, so the next puzzle's start position isn't overwritten)
    if (lock === 0 && this.branch === UP && this.t > SOLVE1_T) solveNow = 0;
    else if (lock === 1 && this.branch === LOW && this.t > SOLVE2_T) solveNow = 1;
    else if (lock === 2 && this.gateUnlocked && this.branch === UP && this.t > SOLVE3_T) solveNow = 2;
    if (solveNow >= 0) this.solve(solveNow);

    this.updateScene(t);
    const powers: PowerId[] = this.powerFlash > 0 ? ['branch'] : [];
    return { metricText: metric, centerPrompt: prompt, warpPulse: warp, strainLevel: 0.12 + this.fold * 0.3 + warp * 0.35, activePowers: powers };
  }

  /** Put every object where its branch is right now (the tree bends as you fold it). */
  private updateScene(time: number): void {
    const lock = this.lockIndex;
    this.focus();
    this.updateRibbons();
    this.originStar.rotation.y = time * 0.9;
    for (let b = LOW; b <= UP; b++) {
      this.branchPoint(b, T_END, tmpA);
      const s = this.tipLabels[b + 1];
      s.position.set(tmpA.x + 1.3, tmpA.y, tmpA.z);
      s.visible = this.conv < 0.2;
    }
    this.forkGroup.visible = lock === 0 || lock === 2;
    this.lock1Group.visible = lock === 0;
    this.lock2Group.visible = lock === 1;
    this.lock3Group.visible = lock === 2;
    this.endGroup.visible = lock === 3 && this.conv > 0.01;

    // Gate (locks I and III)
    if (lock === 0 || lock === 2) {
      this.branchPoint(UP, lock === 0 ? GATE1_T : GATE3_T, tmpA);
      this.gate.position.copy(tmpA);
      this.padlock.visible = lock === 2;
      const lbl = lock === 0 ? this.gateLabel1 : this.gateLabel3;
      lbl.position.set(tmpA.x, tmpA.y + (lock === 0 ? 1.3 : 1.45), tmpA.z);
    } else {
      this.gate.visible = false;
    }
    if (lock === 0) {
      this.branchPoint(LOW, SWITCH_T, tmpA);
      this.switchRing.position.copy(tmpA);
      this.switchRing.rotation.y = time * 1.6;
      this.switchLabel.position.set(tmpA.x, tmpA.y - 1.1, tmpA.z);
    }

    // Goal star
    const goalAt = lock === 0 ? [UP, GOAL1_T] : lock === 1 ? [LOW, GOAL2_T] : lock === 2 ? [UP, GOAL3_T] : null;
    this.goal.visible = goalAt !== null;
    if (goalAt) {
      this.branchPoint(goalAt[0], goalAt[1], tmpA);
      this.goal.position.copy(tmpA);
      this.goal.rotation.y = time * 2;
    }

    // Cyan rings (locks II and III)
    const pinch = this.pinchT();
    this.ringUp.visible = this.ringLow.visible = pinch !== null;
    this.ringLabel.visible = lock === 1;
    if (pinch !== null) {
      this.branchPoint(UP, pinch, tmpA);
      this.ringUp.position.copy(tmpA);
      this.branchPoint(LOW, pinch, tmpB);
      this.ringLow.position.copy(tmpB);
      const glow = this.ringGap() < GAP_TOUCH ? 1 : 0.75 + Math.sin(time * 4) * 0.15;
      this.ringUp.scale.setScalar(glow);
      this.ringLow.scale.setScalar(glow);
      this.ringLabel.position.set(tmpA.x, tmpA.y + 1.15, tmpA.z);
    }

    // The red wave (lock II)
    if (lock === 1) {
      this.wall.position.set(this.wallT, 0, 0.1);
      const left = T_START - 0.7;
      this.wallRegion.scale.x = Math.max(0.01, this.wallT - left);
      this.wallRegion.position.set((left + this.wallT) / 2, 0, 0.08);
      this.wallLabel.position.set(Math.max(T_START + 0.6, this.wallT - 1.25), 3.7, 0.2);
    }

    // The key (lock III): lying in the lower branch, then floating with you
    this.key.visible = lock === 2 && !this.gateUnlocked;
    if (lock === 2) {
      if (this.keyTaken) {
        this.key.position.set(this.here.x + 0.05, this.here.y + 0.62, this.here.z + 0.15);
      } else {
        this.branchPoint(LOW, KEY_T, tmpA);
        this.key.position.set(tmpA.x, tmpA.y + 0.45 + Math.sin(time * 2.4) * 0.06, tmpA.z + 0.05);
      }
      this.key.rotation.z = Math.sin(time * 1.7) * 0.25;
      this.keyLabel.visible = !this.keyTaken;
      this.branchPoint(LOW, KEY_T, tmpA);
      this.keyLabel.position.set(tmpA.x, tmpA.y - 1.1, tmpA.z);
    }

    // Your echo
    this.echoMesh.visible = this.echoT !== NO_ECHO;
    if (this.echoMesh.visible) {
      this.branchPoint(this.echoB, this.echoT, tmpA);
      this.echoMesh.position.copy(tmpA);
      this.echoMesh.rotation.y = time * 3;
    }

    // Breakout: every tip folds into one point
    if (this.endGroup.visible) {
      this.branchPoint(MID, T_END, tmpA);
      const s = 0.1 + this.conv * 1.1;
      this.endDisc.position.set(tmpA.x + 0.3, tmpA.y, tmpA.z - 0.1);
      this.endDisc.scale.setScalar(s);
      this.endRing.position.copy(this.endDisc.position);
      this.endRing.scale.setScalar(s);
      this.endRing.rotation.z = time;
      this.endLabel.position.set(tmpA.x - 0.2, tmpA.y + 1.9, tmpA.z);
      this.endLabel.visible = this.conv > 0.45;
    }
  }

  protected stageShared(): SharedField[] {
    return [
      {
        key: 'echo',
        kind: 'any',
        get: () => [this.echoB, Math.round(this.echoT * 100) / 100],
        set: (v) => {
          const a = v as number[];
          this.echoB = Number(a[0]);
          this.echoT = Number(a[1]);
        },
      },
      { key: 'wallT', kind: 'host', get: () => Math.round(this.wallT * 100) / 100, set: (v) => (this.wallT = Number(v)) },
      { key: 'fold', kind: 'any', get: () => Math.round(this.fold * 1000) / 1000, set: (v) => (this.fold = Number(v)) },
      { key: 'keyTaken', kind: 'max', get: () => this.keyTaken, set: (v) => (this.keyTaken = this.keyTaken || Boolean(v)) },
      { key: 'gateUnlocked', kind: 'max', get: () => this.gateUnlocked, set: (v) => (this.gateUnlocked = this.gateUnlocked || Boolean(v)) },
    ];
  }
}
