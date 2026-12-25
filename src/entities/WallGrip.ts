import * as THREE from 'three';
import { Hand } from './Grip';

const { smoothstep } = THREE.MathUtils;
const goal = new THREE.Vector3(), elbow = new THREE.Vector3(), fingers = new THREE.Vector3(), palm = new THREE.Vector3();

/** The hands alternate support and recovery every half stride. During support
 * the palm comes down in body space by the distance the climber went up. */
export class WallGrip {
  private readonly hands: Hand[];
  private readonly flatten = [() => this.hands[0].flat(fingers, palm), () => this.hands[1].flat(fingers, palm)];
  private readonly last = new THREE.Vector3();
  private active = false;
  private phase = 0;

  constructor(model: THREE.Object3D) {
    this.hands = [new Hand(model, 'Left'), new Hand(model, 'Right')];
  }

  restore(): void {
    this.hands[0].restore();
    this.hands[1].restore();
  }

  advance(at: THREE.Vector3, climbing: boolean, mantle: number): number {
    if (climbing && this.active && !mantle) {
      const dy = at.y - this.last.y, across = Math.hypot(at.x - this.last.x, at.z - this.last.z);
      if (Math.abs(dy) + across < 1.25) this.phase += (Math.abs(dy) > across ? dy : across) / 1.04;
    } else if (!climbing) this.phase = 0.13;
    this.active = climbing;
    this.last.copy(at);
    return Math.cos((this.phase - 0.055) * Math.PI * 2);
  }

  apply(group: THREE.Group, weight: number, top: number, mantle: number): void {
    if (!this.active) return;
    const press = smoothstep(mantle, 0, 0.25);
    const hold = weight * (1 - smoothstep(mantle, 0.22, 0.62));
    if (hold < 0.01) return;
    // As the torso passes the edge, the hands roll from the face onto the top.
    const reach = smoothstep(1.64 - top, 0, 0.31);
    fingers.set(0, 1 - reach, reach).normalize().applyQuaternion(group.quaternion);
    palm.set(0, -reach, 1 - reach).normalize().applyQuaternion(group.quaternion);
    for (let i = 0; i < 2; i++) {
      const s = i ? -1 : 1;
      const u = THREE.MathUtils.euclideanModulo(this.phase + i * 0.5, 1);
      const free = Math.sin(Math.PI * Math.max(0, (u - 0.53) / 0.47)) ** 2;
      const high = 1.73 - 1.04 * u + 1.04 * smoothstep(u, 0.53, 1);
      goal.set(s * (0.205 + 0.055 * free), THREE.MathUtils.lerp(high, top + 0.035, reach),
        0.324 - 0.115 * free + 0.08 * reach - 0.12 * press);
      group.localToWorld(goal);
      elbow.set(s * 0.75, -0.93 + press * 0.94, -0.62).applyQuaternion(group.quaternion);
      const hand = this.hands[i];
      hand.begin();
      hand.curl(0.05 + free * 0.15);
      hand.reach(goal, elbow, hold, this.flatten[i]);
    }
  }
}
