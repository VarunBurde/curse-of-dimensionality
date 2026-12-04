import * as THREE from 'three';
import type { ChamberContext, ChamberController, ChamberUpdateResult, InputState, SharedField, SharedValue } from '../../core/types';
import { TrialPlan, TrialSpec, lockCount, toCombined } from '../../core/CoopTrials';
import { PART_COLOURS, SOLO, TeamInfo } from '../../core/TeamParts';
import { disposeTree, glowMat, mat, starField } from '../human/WorldKit';
import { ARENA_R, BotStep, Puzzle, makeKit, stick } from './puzzles/kit';
import { PUZZLES } from './puzzles';

/**
 * Co-op team trials: an arena between worlds where the team is lifted just before a world's
 * breakout, so every dimension has ten stages. Every trial is a different puzzle (65 of them, plus
 * 4D's Tesseract; see src/core/TrialCatalog.ts and ./puzzles). Each gives every player a part in
 * their colour, and only they can work it. Played alone in a co-op room, every part is yours.
 *
 * The arena floats high above the world (y = ORIGIN_Y), and the world below is hidden while it runs.
 */

const ORIGIN_Y = 1000;
/** Friends reporting a height above this are in the arena too. */
export const ARENA_MIN_Y = ORIGIN_Y - 100;
const RADIUS = ARENA_R;
const WALK = 7;
const NO_INPUT: InputState = {
  keys: new Set(),
  justPressed: new Set(),
  mouseNDC: new THREE.Vector2(),
  mouseDown: false,
  mouseJustClicked: false,
  mouseDelta: new THREE.Vector2(),
  wheelDelta: 0,
};

interface Trial {
  spec: TrialSpec;
  group: THREE.Group;
  fields: SharedField[];
  puzzle: Puzzle;
}

export interface ArenaHooks {
  /** The world is about to be hidden (the app hides its own panels). */
  onBegin(): void;
  /** The world is back. */
  onEnd(): void;
}

export class TrialArena {
  readonly group = new THREE.Group();
  private ctx!: ChamberContext;
  private trials: Trial[] = [];
  private index = 0;
  private phase: 'waiting' | 'running' | 'done' = 'waiting';
  private team: TeamInfo = SOLO;
  private me = new THREE.Vector3();
  private avatar = new THREE.Group();
  private avatarRing: THREE.Mesh;
  private avatarCore: THREE.Mesh;
  private friendOrbs: THREE.Mesh[] = [];
  private friends: { x: number; y: number; z: number; color?: string }[] = [];
  private hidden: [THREE.Object3D, boolean][] = [];
  private savedBg: THREE.Color | THREE.Texture | null = null;
  private savedFog: THREE.Fog | THREE.FogExp2 | null = null;
  private savedCam = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 50 };
  private camTarget = new THREE.Vector3();
  private camPos = new THREE.Vector3();
  private focus = new THREE.Vector3();
  private move = new THREE.Vector3();
  private fogColour: THREE.Color;
  private bgColour: THREE.Color;
  private sharedIndex = 0;
  private bob = 0;
  private readonly innerLast: number;

  constructor(
    readonly plan: TrialPlan,
    accentHex: string,
    private hooks: ArenaHooks
  ) {
    this.innerLast = plan.innerCount - 1;
    const accent = new THREE.Color(accentHex);
    // The space between worlds: a deep night tinted with this world's colour
    this.bgColour = new THREE.Color(0x05070f).lerp(accent, 0.08);
    this.fogColour = this.bgColour.clone();
    this.group.position.y = ORIGIN_Y;
    this.group.visible = false;
    this.buildArena(accent);

    this.avatarCore = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 14), glowMat(0xf5c451));
    this.avatarCore.position.y = 0.75;
    this.avatarRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.75, 32), glowMat(0xf5c451, 0.8));
    this.avatarRing.rotation.x = -Math.PI / 2;
    this.avatarRing.position.y = 0.04;
    const light = new THREE.PointLight(0xffffff, 6, 7, 1.6);
    light.position.y = 1.2;
    this.avatar.add(this.avatarCore, this.avatarRing, light);
    this.group.add(this.avatar);
    for (let i = 0; i < 2; i++) {
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), glowMat(0x22d3ee));
      orb.visible = false;
      this.friendOrbs.push(orb);
      this.group.add(orb);
    }
  }

  // ───────────── the arena ─────────────

  private buildArena(accent: THREE.Color): void {
    const hemi = new THREE.HemisphereLight(0xbfd8ff, 0x1a1530, 1.1);
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(6, 14, 8);
    this.group.add(hemi, sun);

    const floor = new THREE.Mesh(new THREE.CylinderGeometry(RADIUS + 1.2, RADIUS + 0.4, 0.8, 72), mat(0x161b2e, { roughness: 0.6, metalness: 0.2 }));
    floor.position.y = -0.4;
    this.group.add(floor);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(RADIUS + 1.2, 0.08, 8, 96), glowMat(accent.getHex()));
    rim.rotation.x = Math.PI / 2;
    this.group.add(rim);
    const spokes: number[] = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      spokes.push(Math.cos(a) * (RADIUS - 1), 0.01, Math.sin(a) * (RADIUS - 1), Math.cos(a) * RADIUS, 0.01, Math.sin(a) * RADIUS);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(spokes, 3));
    this.group.add(new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: accent, transparent: true, opacity: 0.4 })));
    this.group.add(starField(700, 90, 0xffffff, 0.4));
  }

  // ───────────── lifecycle ─────────────

  enter(ctx: ChamberContext): void {
    this.ctx = ctx;
    // Build every trial now, so the shared fields exist from the start (friends may be ahead)
    this.plan.trials.forEach((spec, i) => {
      const group = new THREE.Group();
      group.visible = false;
      const fields: SharedField[] = [];
      const make = PUZZLES[spec.id];
      if (!make) throw new Error(`No puzzle for trial ${spec.id}`);
      const kit = makeKit(group, ctx.audio, this.plan.stage, this.plan.stage * 97 + i * 13 + 7, () => this.team, fields, `ct${i}`, (m) => ctx.notifyCenterToast(m, 2.2));
      const puzzle = make(kit);
      this.group.add(group);
      this.trials.push({ spec, group, fields, puzzle });
    });
  }

  /** Every trial's shared pieces, plus which trial the team is on. */
  sharedFields(): SharedField[] {
    const index: SharedField = {
      key: 'ct.index',
      kind: 'max',
      get: () => this.sharedIndex,
      set: (v: SharedValue) => {
        if (typeof v === 'number') this.sharedIndex = Math.max(this.sharedIndex, Math.min(this.trials.length, Math.round(v)));
      },
    };
    return [index, ...this.trials.flatMap((t) => t.fields)];
  }

  isRunning(): boolean {
    return this.phase === 'running';
  }

  private begin(): void {
    if (this.phase !== 'waiting') return;
    this.phase = 'running';
    const scene = this.ctx.scene;
    this.hidden = [];
    for (const child of scene.children) {
      if (child === this.group) continue;
      this.hidden.push([child, child.visible]);
      child.visible = false;
    }
    this.savedBg = scene.background as THREE.Color | THREE.Texture | null;
    this.savedFog = scene.fog;
    scene.background = this.bgColour;
    scene.fog = new THREE.Fog(this.fogColour, 40, 120);
    const cam = this.ctx.camera;
    this.savedCam.pos.copy(cam.position);
    this.savedCam.quat.copy(cam.quaternion);
    this.savedCam.fov = cam.fov;
    if (!this.group.parent) scene.add(this.group);
    this.group.visible = true;
    this.hooks.onBegin();
    this.showTrial(Math.min(this.sharedIndex, this.trials.length - 1), true);
  }

  private end(): void {
    if (this.phase !== 'running') return;
    this.phase = 'done';
    const scene = this.ctx.scene;
    for (const [obj, vis] of this.hidden) obj.visible = vis;
    this.hidden = [];
    scene.background = this.savedBg;
    scene.fog = this.savedFog;
    const cam = this.ctx.camera;
    cam.position.copy(this.savedCam.pos);
    cam.quaternion.copy(this.savedCam.quat);
    cam.fov = this.savedCam.fov;
    cam.updateProjectionMatrix();
    this.group.visible = false;
    this.hooks.onEnd();
  }

  private showTrial(k: number, first = false): void {
    this.index = k;
    this.trials.forEach((t, i) => (t.group.visible = i === k));
    const trial = this.trials[k];
    if (!trial) return;
    const start = trial.puzzle.start ?? [0, RADIUS - 2.5];
    this.me.set(start[0], 0, start[1]);
    const spec = trial.spec;
    if (spec.id === 'tesseract') this.ctx.notifyCenterToast('THE TESSERACT', 2.6);
    else this.ctx.notifyCenterToast(first && k === 0 ? `LIFTED BETWEEN WORLDS · ${spec.name}` : `TRIAL · ${spec.name}`, 2.6);
  }

  /** The combined lock the team is on. */
  private combined(): number {
    return this.innerLast + Math.min(this.index, this.trials.length - 1);
  }

  /**
   * One frame of the stage: the world itself until its breakout comes up, then the trials,
   * then the world again for its breakout (4D: the Tesseract finishes the stage).
   * Lock indices in the result are the combined ones (ten per dimension).
   */
  step(inner: ChamberController, dt: number, t: number, input: InputState): ChamberUpdateResult {
    if (this.phase === 'waiting') {
      const r = inner.update(dt, t, input);
      if (r.lockIndex < this.innerLast && !r.completed) return r;
      this.begin();
      return this.run(0, t, NO_INPUT);
    }
    if (this.phase === 'running') return this.run(dt, t, input);
    const r = inner.update(dt, t, input);
    r.lockIndex = toCombined(this.plan, r.lockIndex);
    return r;
  }

  /** One frame of the trials alone (the app goes through `step`; tests call this). */
  run(dt: number, t: number, input: InputState): ChamberUpdateResult {
    // The team moved on (a friend finished this trial): follow
    while (this.sharedIndex > this.index && this.index < this.trials.length) {
      this.solved(false);
      if (this.phase !== 'running') return this.resultAfterEnd();
    }
    const trial = this.trials[this.index];
    const puzzle = trial.puzzle;
    if (!puzzle.move?.(dt, input, this.me)) this.walk(dt, input);
    this.placeAvatar();
    const done = puzzle.update(dt, t, input, this.me);
    if (done && this.sharedIndex === this.index) {
      this.sharedIndex = this.index + 1;
      this.solved(true);
      if (this.phase !== 'running') return this.resultAfterEnd();
    }
    this.placeCamera(dt);
    this.animateFriends(t);
    const completed = puzzle.entered?.() ?? false;
    return {
      lockIndex: completed ? lockCount(this.plan) - 1 : this.combined(),
      completed,
      metricText: puzzle.metric(),
      centerPrompt: puzzle.prompt(),
      controlsOverride: `${puzzle.walk ?? '<strong>WASD / ←↑→↓</strong> Walk · '}${puzzle.controls ?? '<strong>SPACE</strong> Use'} · <strong>H</strong> Hint`,
      strainLevel: trial.spec.id === 'tesseract' ? 0.15 : 0.05,
      warpPulse: 0,
    };
  }

  private resultAfterEnd(): ChamberUpdateResult {
    return { lockIndex: toCombined(this.plan, this.innerLast) };
  }

  /** The trial is finished (by you, `local`, or by a friend): chime, and on to the next. */
  private solved(local: boolean): void {
    const k = this.index;
    this.ctx.audio.playLockChime(Math.min(9, this.innerLast + k));
    this.ctx.notifyLockSolved(this.innerLast + k);
    if (!local) this.sharedIndex = Math.max(this.sharedIndex, k + 1);
    if (k + 1 >= this.trials.length) {
      this.index = this.trials.length;
      this.end();
      return;
    }
    this.showTrial(k + 1);
  }

  private walk(dt: number, input: InputState): void {
    const [x, z] = stick(input);
    this.move.set(x, 0, z);
    if (this.move.lengthSq() > 0) this.move.normalize().multiplyScalar(WALK * dt);
    this.me.add(this.move);
    const d = Math.hypot(this.me.x, this.me.z);
    if (d > RADIUS - 0.6) {
      this.me.x *= (RADIUS - 0.6) / d;
      this.me.z *= (RADIUS - 0.6) / d;
    }
  }

  private placeAvatar(): void {
    this.avatar.position.copy(this.me);
    const colour = this.team.colours[this.team.rank] ?? PART_COLOURS[0];
    (this.avatarCore.material as THREE.MeshBasicMaterial).color.set(colour);
    (this.avatarRing.material as THREE.MeshBasicMaterial).color.set(colour);
    this.bob += 0.07;
    this.avatarCore.position.y = 0.75 + Math.sin(this.bob) * 0.08;
  }

  private placeCamera(dt: number): void {
    const cam = this.ctx.camera;
    this.camTarget.set(this.me.x * 0.55, ORIGIN_Y + 1.2 + this.me.y * 0.6, this.me.z * 0.55);
    this.camPos.set(this.camTarget.x, ORIGIN_Y + 13 + this.me.y * 0.6, this.camTarget.z + 15);
    const k = dt <= 0 ? 1 : Math.min(1, dt * 4);
    cam.position.lerp(this.camPos, k);
    if (cam.fov !== 55) {
      cam.fov = 55;
      cam.updateProjectionMatrix();
    }
    cam.lookAt(this.camTarget);
  }

  private animateFriends(t: number): void {
    let n = 0;
    for (const f of this.friends) {
      if (f.y < ARENA_MIN_Y || n >= this.friendOrbs.length) continue;
      const orb = this.friendOrbs[n++];
      orb.visible = true;
      orb.position.set(f.x, f.y - ORIGIN_Y + Math.sin(t * 3 + n) * 0.08, f.z);
      if (f.color) (orb.material as THREE.MeshBasicMaterial).color.set(f.color);
    }
    for (; n < this.friendOrbs.length; n++) this.friendOrbs[n].visible = false;
  }

  // ───────────── what the app asks of a stage ─────────────

  setTeam(team: TeamInfo): void {
    this.team = team;
  }

  setCoopFriends(friends: { x: number; y: number; z: number; color?: string }[]): void {
    this.friends.length = 0;
    for (const f of friends) this.friends.push({ x: f.x, y: f.y, z: f.z, color: f.color });
  }

  freeTeamPlay(): boolean {
    return true;
  }

  teamPart(): string | null {
    return this.phase === 'running' ? this.trials[this.index]?.puzzle.part() ?? null : null;
  }

  getFocusPoint(): THREE.Vector3 {
    return this.focus.set(this.me.x, ORIGIN_Y + 0.75 + this.me.y, this.me.z);
  }

  triggerGhostHint(): string {
    return this.trials[this.index]?.spec.hint ?? '';
  }

  /** R: back to where this puzzle starts you. */
  resetCurrentLock(): void {
    const start = this.trials[this.index]?.puzzle.start ?? [0, RADIUS - 2.5];
    this.me.set(start[0], 0, start[1]);
  }

  /** Nārada helps the team past this trial (not the Tesseract: it is the way out). */
  skipTrial(): boolean {
    if (this.phase !== 'running') return false;
    if (this.trials[this.index]?.spec.id === 'tesseract') return false;
    this.sharedIndex = Math.max(this.sharedIndex, this.index + 1);
    return true;
  }

  // ───────────── testing ─────────────

  debugState(): { phase: string; index: number; shared: number; id: string | null; me: [number, number, number]; lock: number } {
    return { phase: this.phase, index: this.index, shared: this.sharedIndex, id: this.trials[this.index]?.spec.id ?? null, me: [this.me.x, this.me.y, this.me.z], lock: this.combined() };
  }

  /** What this player's autoplayer would do now. */
  debugBot(t: number): BotStep | null {
    if (this.phase !== 'running') return null;
    return this.trials[this.index]?.puzzle.bot(this.team.rank, this.me, t) ?? null;
  }

  debugMoveTo(x: number, z: number): void {
    this.me.x = x;
    this.me.z = z;
  }

  /** Testing: start the trials now (as if the world's breakout had come up). */
  debugBegin(): void {
    this.begin();
  }

  dispose(): void {
    if (this.phase === 'running') this.end();
    this.group.removeFromParent();
    disposeTree(this.group);
  }
}
