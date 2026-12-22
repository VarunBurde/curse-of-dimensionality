import * as THREE from 'three';
import {
  ChamberContext,
  ChamberController,
  ChamberUpdateResult,
  InputState,
  PowerId,
  SharedField,
  StageMetadata,
} from '../../core/types';
import { SOLO, TeamInfo } from '../../core/TeamParts';
import { stageMeta } from '../../core/StageMeta';
import { beingForm } from '../../core/BeingForms';
import { HigherDimensionalBeing } from '../../entities/DimensionalBeings';
import { disposeTree, glowMat, starField } from '../human/WorldKit';

/**
 * The BEING form of a stage (5D–11D): you are a being of that dimension and see the whole of it at
 * once, from outside: a thread of time, a tree of branches, a plane of worlds. The camera looks
 * at the whole scene (drag to look around a little); the being glides along the scene's own
 * directions instead of walking.
 *
 * A stage gives: build() for its scene, tick() for its puzzles, focus() for where the being is,
 * and hints(). Each lock's instructions (Nārada) and goal come from BEING_FORMS.
 */
export abstract class BeingStage implements ChamberController {
  readonly meta: StageMetadata;
  /** Glowing lines in the dark (not daylit realistic worlds). */
  readonly realisticOutput = false;

  protected ctx!: ChamberContext;
  protected root = new THREE.Group();
  protected lockIndex = 0;
  protected completed = false;
  protected being!: HigherDimensionalBeing;
  protected team: TeamInfo = SOLO;
  protected teamSize = 1;
  protected friends: { x: number; y: number; z: number; w: number; color?: string }[] = [];
  protected hintPulse = 0;
  protected holdT = 0;
  protected elapsed = 0;
  /** Where the camera sits and looks (set in build()). */
  protected camPos = new THREE.Vector3(0, 4, 17);
  protected camLook = new THREE.Vector3(0, 0.6, 0);
  private camOff = new THREE.Vector3();
  /** How bright the being's eye glows (0..1): stages raise it while something is happening. */
  protected focusGlow = 0.5;
  protected disposed = false;

  private lookYaw = 0;
  private lookPitch = 0;
  private myHalo!: THREE.Mesh;

  constructor(index: number) {
    this.meta = stageMeta(index, 'being');
  }

  protected abstract build(): void;
  protected abstract tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult>;
  /** Where the being is right now (the avatar is drawn here; co-op friends see you here). */
  protected abstract focus(): THREE.Vector3;
  protected abstract hints(): string[];
  /** A lock begins (also at the start): put things where that puzzle needs them. */
  protected onLockStart(_lock: number): void {}
  /** R: put this puzzle back to its start. */
  protected resetLockState(): void {}
  protected stageShared(): SharedField[] {
    return [];
  }

  enter(ctx: ChamberContext): void {
    this.ctx = ctx;
    this.root = new THREE.Group();
    this.lockIndex = 0;
    this.completed = false;
    this.holdT = 0;
    this.root.add(new THREE.AmbientLight(0xd8c8ff, 0.7));
    const key = new THREE.PointLight(0xffe2a8, 2.4, 40);
    key.position.set(-4, 6, 8);
    this.root.add(key);
    this.root.add(starField(500, 60, 0xd8c8ff, 0.18));
    this.being = new HigherDimensionalBeing({ scale: 0.26, withGazeCone: false });
    this.root.add(this.being.group);
    this.myHalo = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.035, 8, 36), glowMat(0xf5c451, 0.85));
    this.root.add(this.myHalo);
    this.build();
    ctx.scene.add(this.root);
    ctx.audio.setDimensionAmbience(this.meta.index);
    this.placeCamera(1);
    this.startLock(0);
  }

  update(dt: number, elapsed: number, input: InputState): ChamberUpdateResult {
    this.elapsed = elapsed;
    this.hintPulse = Math.max(0, this.hintPulse - dt * 0.4);
    // Drag (mouse or finger) to look around a little; it eases back when you let go
    if (input.mouseDown) {
      this.lookYaw = Math.max(-0.55, Math.min(0.55, this.lookYaw - input.mouseDelta.x * 0.004));
      this.lookPitch = Math.max(-0.25, Math.min(0.35, this.lookPitch + input.mouseDelta.y * 0.003));
    } else {
      this.lookYaw *= Math.max(0, 1 - dt * 0.8);
      this.lookPitch *= Math.max(0, 1 - dt * 0.8);
    }
    const r = this.tick(dt, elapsed, input);
    const at = this.focus();
    this.being.group.position.copy(at);
    this.being.update(elapsed, undefined, Math.min(1, this.focusGlow + this.hintPulse * 0.4));
    this.myHalo.position.copy(at);
    this.myHalo.rotation.set(Math.PI / 2, 0, elapsed * 1.2);
    this.placeCamera(dt);
    return {
      lockIndex: this.lockIndex,
      completed: this.completed,
      metricText: r.metricText,
      centerPrompt: r.centerPrompt,
      controlsOverride: r.controlsOverride,
      strainLevel: r.strainLevel ?? 0.12 + this.hintPulse * 0.2,
      warpPulse: r.warpPulse ?? 0,
      activePowers: r.activePowers,
    };
  }

  resetCurrentLock(): void {
    this.resetLockState();
    this.holdT = 0;
    this.ctx.notifyCenterToast('BACK TO THE START OF THIS PUZZLE', 1.6);
  }

  triggerGhostHint(): string {
    this.hintPulse = 1;
    const h = this.hints();
    return h[Math.min(h.length - 1, this.lockIndex)] ?? '';
  }

  getFocusPoint(): THREE.Vector3 {
    return this.focus().clone();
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
    (this.myHalo.material as THREE.MeshBasicMaterial).color.set(team.colours[team.rank] ?? '#f5c451');
  }

  freeTeamPlay(): boolean {
    return true;
  }

  teamPart(): string | null {
    return 'You share this world: anything one of you does, everyone sees. Work it out together!';
  }

  setCoopFriends(friends: { x: number; y: number; z: number; w: number; color?: string }[]): void {
    this.friends = friends;
  }

  usablePowers(): PowerId[] {
    return [];
  }

  dispose(): void {
    this.disposed = true;
    this.ctx.scene.remove(this.root);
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
    this.startLock(this.lockIndex);
  }

  private startLock(lock: number): void {
    this.onLockStart(lock);
    const intro = beingForm(this.meta.index)?.lockIntros[lock];
    if (intro) this.ctx.narrate([intro]);
  }

  /** Hold SPACE while `ok` for `seconds` to solve `lock`; returns 0..1 (how far along). */
  protected holdToSolve(dt: number, input: InputState, ok: boolean, seconds: number, lock: number): number {
    if (ok && input.keys.has('Space')) this.holdT = Math.min(seconds, this.holdT + dt);
    else this.holdT = Math.max(0, this.holdT - dt * 1.5);
    const k = this.holdT / seconds;
    if (k >= 1) this.solve(lock);
    return k;
  }

  protected pressed(input: InputState, code: string): boolean {
    return input.justPressed.has(code);
  }

  protected held(input: InputState, code: string): boolean {
    return input.keys.has(code);
  }

  /** −1 / 0 / +1 from two keys (and their arrow-key twins). */
  protected axis(input: InputState, minus: string[], plus: string[]): number {
    return (plus.some((k) => input.keys.has(k)) ? 1 : 0) - (minus.some((k) => input.keys.has(k)) ? 1 : 0);
  }

  /** Is any co-op friend's being within `r` of this point? */
  protected friendNear(p: THREE.Vector3, r: number): boolean {
    return this.friends.some((f) => Math.hypot(f.x - p.x, f.y - p.y, f.z - p.z) < r);
  }

  /** A glowing line through points. */
  protected line(points: THREE.Vector3[], color: number, opacity = 1): THREE.Line {
    const g = new THREE.BufferGeometry().setFromPoints(points);
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
    this.root.add(l);
    return l;
  }

  /** Move a line's points (same count as when it was made). */
  protected setLine(l: THREE.Line, points: THREE.Vector3[]): void {
    const a = l.geometry.getAttribute('position') as THREE.BufferAttribute;
    points.forEach((p, i) => a.setXYZ(i, p.x, p.y, p.z));
    a.needsUpdate = true;
    l.geometry.computeBoundingSphere();
  }

  /** The green star you are heading for. */
  protected goalStar(color = 0x34d399): THREE.Mesh {
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshBasicMaterial({ color, wireframe: true }));
    this.root.add(m);
    return m;
  }

  private placeCamera(dt: number): void {
    const cam = this.ctx.camera;
    // (a narrow window stands further back, so a puzzle is never cut off)
    const off = this.camOff.copy(this.camPos).sub(this.camLook).multiplyScalar(THREE.MathUtils.clamp(1.6 / cam.aspect, 1, 1.9));
    off.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.lookYaw);
    const right = new THREE.Vector3().crossVectors(off, new THREE.Vector3(0, 1, 0)).normalize();
    off.applyAxisAngle(right, this.lookPitch);
    const want = off.add(this.camLook);
    cam.position.lerp(want, dt >= 1 ? 1 : Math.min(1, dt * 5));
    cam.up.set(0, 1, 0);
    cam.lookAt(this.camLook);
  }
}
