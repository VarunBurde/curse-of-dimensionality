import * as THREE from 'three';
import {
  ChamberContext,
  ChamberController,
  ChamberUpdateResult,
  HigherView,
  InputState,
  Footing,
  PowerId,
  SharedField,
  StageMetadata,
} from '../../core/types';
import { castingDirection } from '../../entities/TravellerPose';
import { HumanCharacter, loadHumanAssets } from '../../entities/HumanCharacter';
import { steer } from '../../core/Steer';
import { wallStops } from '../../core/Walls';
import { SOLO, TeamInfo } from '../../core/TeamParts';
import { Beacon, disposeTree, glowMat, mat, skyDome } from './WorldKit';

/**
 * The human-scale worlds (5D → 11D): you stay a human, in your own body, and each dimension
 * gives you one new power over the world (time, choice, possibility, matter, law, the hidden
 * curled dimensions, whole universes). This base class does everything those stages share:
 *
 *  - a third-person human (the same rigged human as 3D) walking on floors you can see
 *  - a 2.5D camera: a fixed, raised angle on the room, like a stage set. Walking is up, down, left and
 *    right in the picture; only the stage itself turns the view (dragging just peeks, and springs back)
 *  - "spots" you can use with SPACE (the nearest one shows its prompt)
 *  - locks, checkpoints, a beacon that shows where to go, co-op sharing
 *  - the "view from one dimension up" drawn into the side panel (drawHigherView)
 *
 * A stage only builds its world, says what each lock needs, and adds its power.
 */

export type FloorHeight = number | ((x: number, z: number) => number);

export interface Floor {
  /** Axis-aligned rectangle (x0..x1, z0..z1) or a disc (cx, cz, r). */
  rect?: [number, number, number, number];
  disc?: [number, number, number];
  y: FloorHeight;
  /** Only solid while this returns true (bridges that appear, ice that melts…). */
  on?: () => boolean;
}

export interface Wall {
  rect: [number, number, number, number];
  /** Walls lower than this can be stepped/jumped over. */
  top?: number;
  on?: () => boolean;
}

export interface Spot {
  pos: THREE.Vector3;
  radius: number;
  /** What SPACE would do here, or null if nothing right now. */
  prompt: () => string | null;
  use?: () => void;
}

/** Lines of sight kept clear: feet, head, and an arm's length to each side. */
const SIGHT = [[0, 0.3], [0, 1.6], [-0.9, 1], [0.9, 1]] as const;
const STEP_UP = 0.65;
const WALK_SPEED = 4.6;
const RUN_SPEED = 7.2;
/** m/s²: about an eighth of a second to a full walk, or to a stop; far less grip in the air. */
const GRIP = 36;
const AIR_GRIP = 14;

export abstract class HumanStage implements ChamberController {
  abstract readonly meta: StageMetadata;
  readonly realisticOutput = true;

  protected ctx!: ChamberContext;
  protected root = new THREE.Group();
  protected floors: Floor[] = [];
  protected walls: Wall[] = [];
  protected spots: Spot[] = [];
  protected lockIndex = 0;
  protected completed = false;
  /** Feet position. */
  protected pos = new THREE.Vector3();
  protected vy = 0;
  protected grounded = true;
  protected heading = 0;
  protected camYaw = 0;
  protected camPitch = 0.44;
  protected camDist = 10.5;
  /** How far a drag has the camera glancing aside; it springs back. */
  private peek = new THREE.Vector2();
  protected checkpoint = new THREE.Vector3();
  protected checkpointYaw = 0;
  protected team: TeamInfo = SOLO;
  protected teamSize = 1;
  protected friends: { x: number; y: number; z: number; w: number; color?: string }[] = [];
  protected hintPulse = 0;
  /** Seconds the breakout key has been held (most stages end with "hold SPACE"). */
  protected holdT = 0;
  protected beacon = new Beacon(0x7cf5c8);
  protected sun!: THREE.DirectionalLight;
  protected elapsed = 0;
  /** Where the Sun's light comes from, seen from you. */
  protected sunFrom = new THREE.Vector3(18, 30, 12);
  /** Set by subclasses for low-gravity / jumping stages. */
  protected gravity = 24;
  protected jumpSpeed = 0;
  protected speedScale = 1;
  /** Set by a puzzle that moves you itself (a board, a boat): your keys no longer walk you. */
  protected still = false;
  /** A puzzle's own picture: the camera frames this place instead of you (same fixed angle, eased in and out). */
  protected view: { at: THREE.Vector3; dist: number; pitch: number } | null = null;
  private lastView = { at: new THREE.Vector3(), dist: 0, pitch: 0 };
  private viewK = 0;
  private camBase = new THREE.Vector3();
  /** What the ground is, for the sound of your steps. */
  protected footing: Footing = 'stone';
  /** How far the camera stands to your right, so you never hide what you are walking to. */
  protected shoulder = 0;

  private human: HumanCharacter | null = null;
  private stand: THREE.Group;
  private cameraAim = new THREE.Vector3();
  private cameraGoal = new THREE.Vector3();
  private direction = new THREE.Group();
  private pointer = new THREE.Mesh(
    new THREE.ConeGeometry(.105, .30, 4),
    new THREE.MeshBasicMaterial({ color: 0xffd17a })
  );
  private myRing: THREE.Mesh;
  private lastPos = new THREE.Vector3();
  protected disposed = false;
  private toldIntro = false;
  private speed = 0;
  private velocity = new THREE.Vector2();
  /** Metres since the last footfall. */
  private stride = 0;
  private wasGrounded = true;
  private fallTimer = 0;

  constructor() {
    // A simple stand-in shown while the real human loads
    this.stand = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 1.1, 4, 10), mat(0xd6a56f));
    body.position.y = 0.9;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), mat(0xc58c5a));
    head.position.y = 1.75;
    this.stand.add(body, head);
    this.myRing = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.66, 36), glowMat(0xf5c451, 0.8));
    this.myRing.rotation.x = -Math.PI / 2;
  }

  // ───────────── what each stage provides ─────────────

  /** Build the world into this.root (and push floors / walls / spots). */
  protected abstract build(): void;
  /** Where you start (feet) and which way you face. */
  protected abstract startPose(): { pos: THREE.Vector3; yaw: number };
  /** Called whenever a new lock begins (also at the start with 0). */
  protected onLockStart(_lock: number): void {}
  /** The stage's own per-frame logic (powers, puzzle checks). Return extra HUD bits. */
  protected abstract tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult>;
  /** Where the beacon stands for this lock (null hides it). */
  protected abstract objective(): THREE.Vector3 | null;
  /** One hint per lock. */
  protected abstract hints(): string[];
  /** Put this lock's puzzle back to its start (R). */
  protected abstract resetLockState(): void;
  /** Co-op: the pieces of this world everyone shares (besides the lock). */
  protected stageShared(): SharedField[] {
    return [];
  }
  /** The picture from one dimension up. */
  abstract drawHigherView(c: CanvasRenderingContext2D, w: number, h: number, t: number): HigherView;
  /** The sky (top, horizon, bottom colours) and fog. */
  protected sky(): { top: number; horizon: number; bottom: number; fog: number; fogNear: number; fogFar: number; sun: number; sunI: number; amb: number; ambI: number } {
    return { top: 0x3d7cc9, horizon: 0xf3d7a8, bottom: 0x40372c, fog: 0xe9d3ae, fogNear: 30, fogFar: 120, sun: 0xfff1d6, sunI: 2.4, amb: 0xbfd8ff, ambI: 0.9 };
  }

  // ───────────── ChamberController ─────────────

  enter(ctx: ChamberContext): void {
    this.ctx = ctx;
    this.disposed = false;
    this.root = new THREE.Group();
    this.floors = [];
    this.walls = [];
    this.spots = [];
    this.lockIndex = 0;
    this.completed = false;

    const s = this.sky();
    const dome = skyDome(s.top, s.horizon, s.bottom);
    this.root.add(dome);
    // Everything is lit by, and reflects, its own sky.
    const pmrem = new THREE.PMREMGenerator(ctx.renderer),
      heavens = new THREE.Scene();
    heavens.add(new THREE.Mesh(dome.geometry, dome.material));
    this.skyLight = pmrem.fromScene(heavens, 0.03, 1, 400);
    pmrem.dispose();
    ctx.scene.environment = this.skyLight.texture;
    ctx.scene.environmentIntensity = 0.55;
    ctx.scene.fog = new THREE.Fog(s.fog, s.fogNear, s.fogFar);
    const hemi = new THREE.HemisphereLight(s.amb, 0x5a4a38, s.ambI * 0.6);
    this.root.add(hemi);
    this.sun = new THREE.DirectionalLight(s.sun, s.sunI);
    this.sun.position.set(18, 30, 12);
    this.sun.castShadow = true;
    // Phones and tablets: a smaller shadow map keeps the frame rate up
    const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    this.sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -26;
    sc.right = 26;
    sc.top = 26;
    sc.bottom = -26;
    sc.near = 1;
    sc.far = 90;
    this.sun.shadow.bias = -0.0006;
    this.root.add(this.sun, this.sun.target);

    this.build();

    // A compass at the feet still points to the objective behind the camera.
    this.pointer.rotation.x = Math.PI / 2;
    this.pointer.position.set(0, .115, .9);
    this.direction.add(this.pointer);
    this.root.add(this.stand, this.myRing, this.beacon.group, this.direction);
    const rim = new THREE.DirectionalLight(0xb5d9ff, .5);
    rim.position.set(-8, 7, -14);
    this.root.add(rim);
    void loadHumanAssets()
      .then((assets) => {
        if (this.disposed) return;
        this.human = new HumanCharacter(assets, 1.85);
        this.human.setAccent(this.team.colours[this.team.rank] ?? '#f5c451');
        this.root.add(this.human.group);
        this.stand.visible = false;
      })
      .catch((err) => console.warn('Human failed to load', err));

    const start = this.startPose();
    this.pos.copy(start.pos);
    this.lastPos.copy(start.pos);
    this.heading = start.yaw;
    this.camYaw = start.yaw;
    this.checkpoint.copy(start.pos);
    this.checkpointYaw = start.yaw;

    ctx.scene.add(this.root);
    ctx.audio.setDimensionAmbience(this.meta.index);
    this.onLockStart(0);
    this.placeCamera(1);
  }

  update(dt: number, elapsed: number, input: InputState): ChamberUpdateResult {
    this.elapsed = elapsed;
    this.hintPulse = Math.max(0, this.hintPulse - dt * 0.35);
    this.turnCamera(dt, input);
    if (!this.still) this.walk(dt, input);
    const extra = this.tick(dt, elapsed, input);

    // The nearest usable spot
    let best: Spot | null = null;
    let bestD = Infinity;
    let bestPrompt: string | null = null;
    for (const s of this.spots) {
      const d = Math.hypot(s.pos.x - this.pos.x, s.pos.z - this.pos.z);
      if (d > s.radius || d >= bestD || Math.abs(s.pos.y - this.pos.y) > 3) continue;
      const p = s.prompt();
      if (!p) continue;
      best = s;
      bestD = d;
      bestPrompt = p;
    }
    if (best && input.justPressed.has('Space') && best.use) {
      best.use();
      input.justPressed.delete('Space');
    }

    // Beacon, avatar, ring, sun follow
    const goal = this.completed ? null : this.objective();
    this.beacon.group.visible = !!goal;
    this.direction.visible = !!goal && this.pos.distanceToSquared(goal) > 3.24;
    if (goal) {
      this.beacon.group.position.copy(goal);
      this.direction.position.copy(this.pos);
      this.direction.rotation.y = Math.atan2(goal.x - this.pos.x, goal.z - this.pos.z);
      this.pointer.position.z = .98 + .09 * Math.sin(elapsed * 3.6);
    }
    this.beacon.update(elapsed);
    this.animateAvatar(dt,castingDirection(input));
    this.sun.position.copy(this.pos).add(this.sunFrom);
    this.sun.target.position.copy(this.pos);
    this.placeCamera(dt);
    this.cutaway(dt);

    return {
      lockIndex: this.lockIndex,
      completed: this.completed,
      metricText: extra.metricText,
      centerPrompt: extra.centerPrompt ?? (bestPrompt ? `SPACE · ${bestPrompt}` : undefined),
      controlsOverride: extra.controlsOverride,
      strainLevel: extra.strainLevel ?? 0.04 + this.hintPulse * 0.2,
      warpPulse: extra.warpPulse ?? 0,
      activePowers: extra.activePowers,
    };
  }

  resetCurrentLock(): void {
    this.resetLockState();
    this.respawn();
    this.ctx.notifyCenterToast('BACK TO THE START OF THIS PUZZLE', 1.6);
  }

  standAtCheckpoint(): void {
    this.respawn();
    this.placeCamera(1);
  }

  triggerGhostHint(): string {
    this.hintPulse = 1;
    const h = this.hints();
    return h[Math.min(h.length - 1, this.lockIndex)] ?? '';
  }

  getFocusPoint(): THREE.Vector3 {
    return this.pos.clone();
  }

  sharedFields(): SharedField[] {
    return [
      {
        key: 'lock',
        kind: 'lock',
        get: () => this.lockIndex,
        set: (v) => {
          const target = Number(v);
          while (this.lockIndex < target && !this.completed) this.solve(this.lockIndex, true);
        },
      },
      ...this.stageShared(),
    ];
  }

  setTeamSize(players: number): void {
    this.teamSize = players;
  }

  setTeam(team: TeamInfo): void {
    this.team = team;
    this.human?.setAccent(team.colours[team.rank] ?? '#f5c451');
    (this.myRing.material as THREE.MeshBasicMaterial).color.set(team.colours[team.rank] ?? '#f5c451');
  }

  freeTeamPlay(): boolean {
    return true;
  }

  setCoopFriends(friends: { x: number; y: number; z: number; w: number; color?: string }[]): void {
    this.friends = friends;
  }

  usablePowers(): PowerId[] {
    return [];
  }

  dispose(): void {
    this.disposed = true;
    this.human?.dispose();
    this.ctx.scene.remove(this.root);
    this.ctx.scene.fog = null;
    this.ctx.scene.environment = null;
    this.skyLight?.dispose();
    disposeTree(this.root);
  }

  // ───────────── helpers for stages ─────────────

  /** Solve lock `i` (ignored unless it's the current lock). `quiet`: a teammate solved it. */
  protected solve(i: number, quiet = false): void {
    if (i !== this.lockIndex || this.completed) return;
    const last = this.meta.lockTitles.length - 1;
    this.ctx.audio.playLockChime(Math.min(2, i));
    if (i >= last) {
      this.completed = true;
      this.ctx.audio.playBreakoutRiser(this.meta.index);
      return;
    }
    this.ctx.notifyLockSolved(i);
    this.lockIndex = i + 1;
    this.holdT = 0;
    if (!quiet) this.ctx.notifyCenterToast('✦ SOLVED ✦', 1.4);
    this.onLockStart(this.lockIndex);
  }

  /** Remember where to come back to (falls, R). */
  protected setCheckpoint(p: THREE.Vector3, yaw = this.heading): void {
    this.checkpoint.copy(p);
    this.checkpointYaw = yaw;
  }

  protected respawn(): void {
    this.pos.copy(this.checkpoint);
    this.lastPos.copy(this.checkpoint);
    this.vy = 0;
    this.velocity.set(0, 0);
    this.heading = this.checkpointYaw;
  }

  /** Teleport (the picture keeps its angle). */
  protected moveTo(p: THREE.Vector3, yaw?: number): void {
    this.pos.copy(p);
    this.lastPos.copy(p);
    this.vy = 0;
    this.velocity.set(0, 0);
    if (yaw !== undefined) this.heading = yaw;
  }

  protected near(p: THREE.Vector3, r: number): boolean {
    return Math.hypot(p.x - this.pos.x, p.z - this.pos.z) <= r && Math.abs(p.y - this.pos.y) < 2.5;
  }

  /** Me or any co-op friend standing within r of p. */
  protected anyoneNear(p: THREE.Vector3, r: number): boolean {
    if (this.near(p, r)) return true;
    return this.friends.some((f) => Math.hypot(f.x - p.x, f.z - p.z) <= r && Math.abs(f.y - p.y) < 2.5);
  }

  /** How many people (me + friends) are standing within r of p. */
  protected countNear(p: THREE.Vector3, r: number): number {
    let n = this.near(p, r) ? 1 : 0;
    for (const f of this.friends) if (Math.hypot(f.x - p.x, f.z - p.z) <= r && Math.abs(f.y - p.y) < 2.5) n += 1;
    return n;
  }

  /** Point on the ground in front of you (where powers land). */
  protected aimPoint(dist = 2.4): THREE.Vector3 {
    return new THREE.Vector3(this.pos.x - Math.sin(this.heading) * dist, this.pos.y, this.pos.z - Math.cos(this.heading) * dist);
  }

  /** The direction the camera looks along the ground. */
  protected camForward(): THREE.Vector2 {
    return new THREE.Vector2(-Math.sin(this.camYaw), -Math.cos(this.camYaw));
  }

  /** Is the human holding a key this frame (respecting co-op jobs, which main already filtered)? */
  protected held(input: InputState, ...codes: string[]): boolean {
    return codes.some((c) => input.keys.has(c));
  }

  protected pressed(input: InputState, ...codes: string[]): boolean {
    return codes.some((c) => input.justPressed.has(c));
  }

  /** "Hold SPACE here" progress: returns 0..1 and solves `lock` at 1. */
  protected holdToFinish(dt: number, input: InputState, where: THREE.Vector3, r: number, seconds: number, lock: number): number {
    if (this.near(where, r) && input.keys.has('Space')) this.holdT = Math.min(seconds, this.holdT + dt);
    else this.holdT = Math.max(0, this.holdT - dt * 1.5);
    const k = this.holdT / seconds;
    if (k >= 1) this.solve(lock);
    return k;
  }

  protected heightOf(f: Floor, x: number, z: number): number {
    return typeof f.y === 'function' ? f.y(x, z) : f.y;
  }

  /** The floor height you'd stand on at (x, z) coming from height `fromY`, or null (no floor / too high). */
  protected groundAt(x: number, z: number, fromY: number): number | null {
    let best: number | null = null;
    for (const f of this.floors) {
      if (f.on && !f.on()) continue;
      if (f.rect) {
        const [x0, x1, z0, z1] = f.rect;
        if (x < x0 || x > x1 || z < z0 || z > z1) continue;
      } else if (f.disc) {
        const [cx, cz, r] = f.disc;
        if ((x - cx) ** 2 + (z - cz) ** 2 > r * r) continue;
      } else continue;
      const y = this.heightOf(f, x, z);
      if (y > fromY + STEP_UP) continue;
      if (best === null || y > best) best = y;
    }
    return best;
  }

  protected blocked(x: number, z: number, y: number): boolean {
    for (const w of this.walls) {
      if (w.on && !w.on()) continue;
      if (w.top !== undefined && y >= w.top - 0.05) continue;
      if (wallStops(w.rect, this.pos.x, this.pos.z, x, z)) return true;
    }
    return false;
  }

  // ───────────── internals ─────────────

  private turnCamera(dt: number, input: InputState): void {
    // (Drag movement only builds up while a mouse button or finger is down, so a quick swipe that
    // ends before this frame still turns the camera.)
    if (input.mouseDown || input.mouseDelta.lengthSq() > 0) {
      this.peek.x = THREE.MathUtils.clamp(this.peek.x - input.mouseDelta.x * 0.004, -0.6, 0.6);
      this.peek.y = THREE.MathUtils.clamp(this.peek.y + input.mouseDelta.y * 0.003, -0.35, 0.45);
    } else this.peek.multiplyScalar(Math.exp(-3 * dt));
    if (input.wheelDelta) this.camDist = THREE.MathUtils.clamp(this.camDist + input.wheelDelta * 0.8, 6, 16);
  }

  private walk(dt: number, input: InputState): void {
    const k = input.keys;
    const fwd = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    const side = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    const fx = -Math.sin(this.camYaw), fz = -Math.cos(this.camYaw);
    let dx = fx * fwd - fz * side; // (right of the camera is (-fz, fx))
    let dz = fz * fwd + fx * side;
    const len = Math.hypot(dx, dz);
    const speed = (k.has('ShiftLeft') || k.has('ShiftRight') ? RUN_SPEED : WALK_SPEED) * this.speedScale;
    if (len > 0.1) {
      dx /= len;
      dz /= len;
      let dh = Math.atan2(-dx, -dz) - this.heading;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      this.heading += dh * Math.min(1, dt * 12);
    } else dx = dz = 0;
    const v = this.velocity;
    steer(v, dx * speed, dz * speed, (this.grounded ? GRIP : AIR_GRIP) * dt);
    if (v.x || v.y) {
      const x = this.pos.x, z = this.pos.z;
      this.tryMove(v.x * dt, v.y * dt);
      // A wall takes the speed that ran into it
      if (this.pos.x === x) v.x = 0;
      if (this.pos.z === z) v.y = 0;
    }

    // Jumping (only in stages that allow it) and gravity
    if (this.jumpSpeed > 0 && this.grounded && input.justPressed.has('Space') && !this.spotInReach()) {
      this.vy = this.jumpSpeed;
      this.grounded = false;
    }
    const ground = this.groundAt(this.pos.x, this.pos.z, this.pos.y);
    if (ground === null) {
      // The floor vanished under you (or you were pushed off): fall, then come back
      this.vy -= this.gravity * dt;
      this.pos.y += this.vy * dt;
      this.grounded = false;
      this.fallTimer += dt;
      if (this.fallTimer > 0.9 || this.pos.y < -30) {
        this.fallTimer = 0;
        this.respawn();
        this.ctx.notifyCenterToast('OOPS! BACK TO SOLID GROUND', 1.4);
      }
    } else {
      this.fallTimer = 0;
      if (this.pos.y > ground + 0.001 || this.vy > 0) {
        this.vy -= this.gravity * dt;
        this.pos.y += this.vy * dt;
        if (this.pos.y <= ground) {
          this.pos.y = ground;
          this.vy = 0;
          this.grounded = true;
        } else this.grounded = false;
      } else {
        // Walking up a small step / ramp: glide up
        this.pos.y = ground < this.pos.y ? ground : THREE.MathUtils.lerp(this.pos.y, ground, Math.min(1, dt * 18));
        this.vy = 0;
        this.grounded = true;
      }
    }
  }

  /** Is a usable spot (with something to do right now) within reach? */
  protected spotInReach(): boolean {
    return this.spots.some(
      (s) => Math.hypot(s.pos.x - this.pos.x, s.pos.z - this.pos.z) <= s.radius && Math.abs(s.pos.y - this.pos.y) <= 3 && !!s.prompt()
    );
  }

  private canStand(x: number, z: number): boolean {
    if (this.blocked(x, z, this.pos.y)) return false;
    // While in the air you may move over gaps; on the ground you can't walk off an edge
    if (!this.grounded) return true;
    return this.groundAt(x, z, this.pos.y) !== null;
  }

  private tryMove(dx: number, dz: number): void {
    const nx = this.pos.x + dx;
    const nz = this.pos.z + dz;
    if (this.canStand(nx, nz)) {
      this.pos.x = nx;
      this.pos.z = nz;
    } else if (this.canStand(nx, this.pos.z)) {
      this.pos.x = nx;
    } else if (this.canStand(this.pos.x, nz)) {
      this.pos.z = nz;
    }
  }

  private animateAvatar(dt: number, cast: number): void {
    const moved = Math.hypot(this.pos.x - this.lastPos.x, this.pos.z - this.lastPos.z);
    this.speed = THREE.MathUtils.lerp(this.speed, moved / Math.max(dt, 1e-4), Math.min(1, dt * 10));
    this.lastPos.copy(this.pos);
    this.footfalls(moved);
    const g = this.human ? this.human.group : this.stand;
    g.position.copy(this.pos);
    g.rotation.y = this.heading + Math.PI;
    this.human?.update(dt, this.speed, cast, !this.grounded);
    this.myRing.position.set(this.pos.x, this.pos.y + 0.03, this.pos.z);
  }

  /** A step every stride, quicker and firmer at a run, and a heavier one on landing. */
  private footfalls(moved: number): void {
    if (this.grounded && !this.wasGrounded) {
      this.ctx.audio.playFootstep(this.footing, 1);
      this.stride = 0;
    } else if (this.grounded && this.speed > 0.6 && moved < 1) {
      this.stride += moved;
      const running = this.speed > 5.5;
      if (this.stride > (running ? 1.35 : 0.85)) {
        this.stride = 0;
        this.ctx.audio.playFootstep(this.footing, running ? 0.6 : 0.3);
      }
    }
    this.wasGrounded = this.grounded;
  }

  /** Would the camera at this point be inside the ground? (Walls are cut away instead: see cutaway.) */
  protected cameraBlocked(x: number, y: number, z: number): boolean {
    // Under a floor that is higher than the camera (a terrace edge, a cliff)
    for (const f of this.floors) {
      if (f.on && !f.on()) continue;
      let inside = false;
      if (f.rect) inside = x >= f.rect[0] && x <= f.rect[1] && z >= f.rect[2] && z <= f.rect[3];
      else if (f.disc) inside = (x - f.disc[0]) ** 2 + (z - f.disc[1]) ** 2 <= f.disc[2] ** 2;
      if (!inside) continue;
      const h = this.heightOf(f, x, z);
      if (h > y + 0.25 && h - this.pos.y > 0.8 && !f.disc) return true;
    }
    return false;
  }

  private readonly ray = new THREE.Raycaster();
  private readonly rayFrom = new THREE.Vector3();
  private readonly rayTo = new THREE.Vector3();
  private readonly ball = new THREE.Sphere();
  private readonly maybe: THREE.Mesh[] = [];
  private readonly hits: THREE.Intersection[] = [];
  private cut = new Set<THREE.Object3D>();
  private cutIn = 0;
  /** Like the open side of a doll's house: walls (and trees, and roofs) between you and the lens go. */
  private cutaway(dt: number): void {
    this.cutIn -= dt;
    if (this.cutIn > 0) return;
    this.cutIn = 0.15;
    const cam = this.ctx.camera.position,
      seen = new Set<THREE.Object3D>();
    const over = (x: number, z: number, pad: number) =>
      this.walls.some((w) => (!w.on || w.on()) && x > w.rect[0] - pad && x < w.rect[1] + pad && z > w.rect[2] - pad && z < w.rect[3] + pad);
    // What could hide you: walls, and things small enough not to be the land. Never the meadow, never the sky.
    this.maybe.length = 0;
    this.root.traverseVisible((m) => {
      if (!(m instanceof THREE.Mesh) || m === this.myRing) return;
      const g = m.geometry as THREE.BufferGeometry;
      if (m instanceof THREE.InstancedMesh ? m.count > 64 : (m.material as THREE.Material).transparent) return;
      if (!g.boundingSphere) g.computeBoundingSphere();
      const heavy = (g.index?.count ?? g.attributes.position.count) > 9000;
      this.ball.copy(g.boundingSphere!).applyMatrix4(m.matrixWorld);
      if (heavy && this.ball.radius > 7) return;
      if (!(m instanceof THREE.InstancedMesh) && this.ball.center.distanceTo(cam) - this.ball.radius > this.pos.distanceTo(cam) + 2) return;
      this.maybe.push(m);
    });
    const mine = this.human?.group ?? this.stand;
    for (const [side, up] of SIGHT) {
      this.rayTo.set(this.pos.x + side, this.pos.y + up, this.pos.z);
      this.ray.far = this.rayTo.distanceTo(cam) - 0.6;
      this.ray.set(this.rayFrom.copy(cam), this.rayTo.sub(cam).normalize());
      for (const m of this.maybe) {
        if (seen.has(m)) continue;
        this.ball.copy(m.geometry.boundingSphere!).applyMatrix4(m.matrixWorld);
        const lone = !(m instanceof THREE.InstancedMesh);
        if (lone && !this.ray.ray.intersectsSphere(this.ball)) continue;
        const small = lone && this.ball.radius < 7;
        if (small && (m.geometry.index?.count ?? m.geometry.attributes.position.count) > 9000) {
          // A crown of leaves: its ball is shape enough.
          this.ball.radius *= 0.7;
          if (this.ray.ray.intersectsSphere(this.ball) && this.ball.center.y > this.pos.y + 0.4) seen.add(m);
          continue;
        }
        this.hits.length = 0;
        m.raycast(this.ray, this.hits);
        if (this.hits.some((h) => h.distance < this.ray.far && h.point.y > this.pos.y + 0.4 && (small || over(h.point.x, h.point.z, 0.8)))) seen.add(m);
      }
    }
    for (const m of seen) for (let o: THREE.Object3D | null = m; o; o = o.parent) if (o === mine) seen.delete(m);
    for (const o of this.cut) if (!seen.has(o)) o.layers.set(0);
    for (const o of seen) o.layers.set(1); // the lens draws layer 0
    this.cut = seen;
  }

  private camShrink = 1;
  private skyLight?: THREE.WebGLRenderTarget;

  private placeCamera(dt: number): void {
    if (this.view) this.lastView = this.view;
    this.viewK = THREE.MathUtils.clamp(this.viewK + (this.view ? 1 : -1) * dt * 1.4, 0, 1);
    const framed = this.viewK * this.viewK * (3 - 2 * this.viewK),
      from = this.camBase.copy(this.pos).lerp(this.lastView.at, framed),
      cam = this.ctx.camera,
      yaw = this.camYaw + this.peek.x,
      pitch = THREE.MathUtils.clamp(THREE.MathUtils.lerp(this.camPitch, this.lastView.pitch, framed) + this.peek.y, 0.06, 1.3),
      reach = THREE.MathUtils.lerp(this.camDist, this.lastView.dist * THREE.MathUtils.clamp(1.6 / this.ctx.camera.aspect, 1, 1.9), framed); // (a narrow window stands further back, so a puzzle is never cut off)
    // Pull the camera in front of walls and cliffs between it and you
    let d = reach;
    const steps = 14;
    let fit = 1;
    for (let i = 1; i <= steps; i++) {
      const k = i / steps;
      const dd = reach * k;
      const x = from.x + Math.sin(yaw) * dd * Math.cos(pitch);
      const y = from.y + 1.5 + dd * Math.sin(pitch);
      const z = from.z + Math.cos(yaw) * dd * Math.cos(pitch);
      if (this.cameraBlocked(x, y, z)) {
        fit = Math.max(0.22, (i - 1) / steps);
        break;
      }
    }
    // Pull in fast, ease back out slowly
    this.camShrink = fit < this.camShrink ? fit : this.camShrink + (fit - this.camShrink) * Math.min(1, (dt >= 1 ? 1 : dt) * 2.5);
    d *= this.camShrink;
    const side = this.shoulder * this.camShrink;
    const sx = Math.cos(yaw) * side, sz = -Math.sin(yaw) * side;
    // Aim a little past you, so the picture shows more of where you are going than where you were.
    const on = 0.16 * d;
    const target = this.cameraAim.set(from.x + sx - Math.sin(yaw) * on, from.y + 1.5, from.z + sz - Math.cos(yaw) * on);
    const want = this.cameraGoal.set(
      target.x + Math.sin(yaw) * d * Math.cos(pitch),
      from.y + 1.5 + d * Math.sin(pitch),
      target.z + Math.cos(yaw) * d * Math.cos(pitch)
    );
    const k = dt >= 1 ? 1 : Math.min(1, dt * 7);
    cam.position.lerp(want, k);
    cam.lookAt(target);
  }

  /** The human you see (the rigged human once loaded, else the stand-in). */
  protected avatarGroup(): THREE.Group {
    return this.human ? this.human.group : this.stand;
  }

  /** The coloured ring at your feet. */
  protected footRing(): THREE.Mesh {
    return this.myRing;
  }

  /** Where the walk animation thinks you were last frame (stages that move you themselves set it). */
  protected setLastPos(p: THREE.Vector3): void {
    this.lastPos.copy(p);
  }

  /** First lock's story beat, told once when the stage begins (after its card). */
  protected tellOnce(lines: string[]): void {
    if (this.toldIntro) return;
    this.toldIntro = true;
    this.ctx.narrate(lines);
  }
}
