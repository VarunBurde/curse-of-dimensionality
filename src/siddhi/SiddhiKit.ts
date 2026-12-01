import * as THREE from 'three';
import type { InputState } from '../core/types';
import { AbilityId, hopSeconds } from '../overworld/OverworldRules';
import { BoonId } from '../overworld/Villagers';
import type { AudioHooks, PowerKeys, SiddhiBody, SiddhiWorld } from './SiddhiWorld';

/**
 * The hero's body and the siddhis, usable in any world that implements SiddhiWorld.
 * The kit owns the body; the world owns the ground, the walls and the things powers act on.
 */
export class SiddhiKit {
  readonly body: SiddhiBody = {
    pos: new THREE.Vector2(),
    vel: new THREE.Vector2(),
    facing: new THREE.Vector2(0, -1),
    knock: new THREE.Vector2(),
    size: 'normal',
    hopT: -1,
    dashT: -1,
    diveT: -1,
    flyT: 0,
    sitting: false,
    bushForm: false,
    wardT: 0,
    videhaT: 0,
    dreamT: 0,
    farsight: false,
    dusk: false,
    rainbowT: -1,
    twinPos: null,
    trail: [],
    walkPhase: 0,
    runT: 0,
    idle: true,
  };
  abilities = new Set<AbilityId>();
  boons = new Set<BoonId>();
  /** This frame's walking speed (hop and dive launch at least this fast). */
  speed = 0;
  private move = new THREE.Vector2();
  private next = new THREE.Vector2();

  constructor(
    private root: THREE.Object3D,
    private audio: AudioHooks,
    private toast: (msg: string, s?: number) => void,
    private world: SiddhiWorld
  ) {}

  update(dt: number, input: InputState, keys: PowerKeys): void {
    const b = this.body;
    const k = input.keys;
    const move = this.move.set(
      (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0),
      (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0)
    );
    const speed = (this.speed =
      (b.size === 'tiny' ? 3.6 : b.size === 'giant' ? 5.2 : 5.6) *
      (this.abilities.has('anurmi') ? 1.3 : 1) *
      (this.boons.has('lunggom') && b.runT > 3 ? 1.5 : 1) *
      this.world.groundSpeed(b.pos));
    if (move.lengthSq() > 0) {
      b.sitting = false; // walking stands you up
      b.runT += dt;
    } else b.runT = 0;
    if (b.bushForm || b.sitting) move.set(0, 0); // a bush stays planted; a sitter stays sitting
    b.idle = move.lengthSq() === 0;
    if (!b.idle) {
      move.normalize();
      b.facing.lerp(move, Math.min(1, dt * 14)).normalize();
    }
    const target = move.multiplyScalar(speed);
    if (b.dashT >= 0) {
      b.dashT += dt;
      b.vel.copy(b.facing).multiplyScalar(18);
      if (b.dashT > (this.boons.has('ksut') ? 0.33 : 0.22)) b.dashT = -1;
    } else b.vel.lerp(target, Math.min(1, dt * (b.hopT >= 0 ? 2 : 12)));
    if (b.hopT >= 0) {
      b.hopT += dt;
      if (b.hopT > this.hopLength()) {
        b.hopT = -1;
        this.audio.playPulse(180, 0.06, 'triangle');
      }
    }
    b.knock.multiplyScalar(Math.max(0, 1 - dt * 6));
    this.resolveMove(this.next.copy(b.pos).addScaledVector(b.vel, dt).addScaledVector(b.knock, dt));
    b.walkPhase += b.vel.length() * dt * 2.2;
  }

  /** Move from pos towards next, respecting the world's walls, water and solid things. */
  resolveMove(next: THREE.Vector2, ignoreWalls = false): void {
    const b = this.body;
    const w = this.world;
    const underground = b.diveT >= 0 || b.flyT > 0; // under the ground or above it: nothing is in the way
    if (!underground) w.collide(b.pos, next, b, this.radius(), ignoreWalls);
    if (w.walkable(next.x, next.y, b)) {
      b.pos.copy(next);
      return;
    }
    // slide along water edges
    if (w.walkable(next.x, b.pos.y, b)) b.pos.x = next.x;
    else if (w.walkable(b.pos.x, next.y, b)) b.pos.y = next.y;
    if (w.isWater(next.x, next.y)) w.waterBlocked(next);
  }

  radius(): number {
    const s = this.body.size;
    return s === 'tiny' ? 0.18 : s === 'giant' ? 0.85 : 0.42;
  }

  hopLength(): number {
    return hopSeconds(this.abilities) * (this.boons.has('yufeng') ? 1.5 : 1);
  }

  /** Back on your feet at `at`: normal size, on the ground, nothing carrying you along. */
  reset(at: THREE.Vector2, facing: THREE.Vector2): void {
    const b = this.body;
    b.pos.copy(at);
    b.vel.set(0, 0);
    b.knock.set(0, 0);
    b.facing.copy(facing).normalize();
    b.size = 'normal';
    b.hopT = -1;
    b.bushForm = false;
    b.diveT = -1;
    b.sitting = false;
    b.flyT = 0;
  }

  dispose(): void {
    // nothing of the kit's own is in the scene yet
  }
}
