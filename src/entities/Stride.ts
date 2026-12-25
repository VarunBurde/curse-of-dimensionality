import * as THREE from 'three';
import { placeFoot } from './Footwork';

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils;

/** Both retargeted clips touch down on the left at frame 8 of 24, on the
 * right half a cycle later. Use one clock for the clips, contacts and sound. */
export class Stride {
  phase = 0.17;
  travel = 0;
  run = 0;
  /** Contact this frame, +1 left, −1 right. */
  step = 0;
  stance = 0.43;

  advance(dt: number, speed: number, airborne: boolean): void {
    this.travel = damp(this.travel, smoothstep(speed, 0.06, 1.26), 17, dt);
    this.run = damp(this.run, smoothstep(speed, 1.9, 4.9), 13, dt);
    // Walk covers 1.46 m per cycle. Fast runs gain distance in the flight
    // between steps, so ground contact is shorter at sprint speed.
    const length = lerp(1.46, 2.64 + 0.34 * Math.max(0, speed - 4.2), this.run);
    this.stance = lerp(0.43, 0.62 / length, this.run);
    const before = this.phase;
    const after = before + dt * Math.min(2.36, speed / length) * (airborne ? 0.3 : 1);
    this.step = 0;
    if (!airborne && speed > 0.65) {
      if (before < 1 / 3 && after >= 1 / 3) this.step = 1;
      if (before < 5 / 6 && after >= 5 / 6) this.step = -1;
    }
    this.phase = after % 1;
  }
}

/** Surface normal and the motion of a platform beneath the character. */
export interface Footing {
  nx: number;
  ny: number;
  nz: number;
  dx: number;
  dz: number;
}

const up = new THREE.Vector3(0, 1, 0), normal = new THREE.Vector3(), ankle = new THREE.Vector3();
const sole = new THREE.Quaternion(), body = new THREE.Quaternion(), inverse = new THREE.Quaternion();
const shift = new THREE.Vector3();

class Boot {
  readonly bones: THREE.Object3D[];
  private readonly original = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
  private readonly flat = new THREE.Quaternion();
  private readonly anchor = new THREE.Vector3();
  private pinned = false;

  constructor(model: THREE.Object3D, readonly side: number) {
    const prefix = side > 0 ? 'mixamorigLeft' : 'mixamorigRight';
    this.bones = ['UpLeg', 'Leg', 'Foot'].map(n => model.getObjectByName(prefix + n)!);
    // The bind pose stands flat. Keep each foot's own bone orientation.
    this.bones[2].getWorldQuaternion(this.flat);
  }

  restore(): void {
    for (let i = 0; i < 3; i++) this.bones[i].quaternion.copy(this.original[i]);
  }

  release(): void {
    this.pinned = false;
  }

  plant(stride: Stride, floor: Footing, root: THREE.Vector3, scale: number): void {
    const [thigh, shin, foot] = this.bones;
    for (let i = 0; i < 3; i++) this.original[i].copy(this.bones[i].quaternion);
    foot.getWorldPosition(ankle);
    const beforeY = ankle.y;
    foot.getWorldQuaternion(sole);
    const age = (stride.phase + (this.side > 0 ? 2 / 3 : 1 / 6)) % 1;
    const t = age / stride.stance;
    // Roll from the heel to the ball of the foot as the heel comes up.
    const load = t < 1 ? 1 - smoothstep(t, 0.68, 1) : smoothstep(age, 0.93, 1);
    const weight = lerp(1, load, stride.travel);
    if (t < 1 && stride.travel > 0.45) {
      if (!this.pinned || stride.step === this.side) this.anchor.copy(ankle);
      else {
        this.anchor.x += floor.dx;
        this.anchor.z += floor.dz;
        // Give up a pin on a sharp pivot or a discontinuity, never stretch a leg.
        shift.subVectors(this.anchor, ankle).setY(0);
        const offset = shift.length() / scale;
        if (offset > 0.39) this.anchor.copy(ankle);
        else ankle.addScaledVector(shift, load * stride.travel * (1 - smoothstep(offset, 0.22, 0.39)));
      }
      this.pinned = true;
    } else this.pinned = false;
    const rise = -((ankle.x - root.x) * normal.x + (ankle.z - root.z) * normal.z) / normal.y;
    const soleY = root.y + 0.117 * scale + clamp(rise, -0.18 * scale, 0.18 * scale);
    ankle.y = lerp(Math.max(ankle.y, soleY - 0.008 * scale), soleY, weight);
    inverse.setFromUnitVectors(up, normal).multiply(body).multiply(this.flat);
    sole.slerp(inverse, weight * 0.92);
    if (weight < 0.01 && beforeY >= ankle.y) return;
    placeFoot(thigh, shin, foot, ankle, body, this.side);
    shin.getWorldQuaternion(inverse).invert();
    foot.quaternion.copy(inverse).multiply(sole);
  }
}

/** A final leg pass on walkable ground. Never pin while climbing, riding,
 * rolling, in flight or in a dimension with a different up direction. */
export class GroundContact {
  private readonly left: Boot;
  private readonly right: Boot;
  private applied = false;
  private readonly root = new THREE.Vector3();

  constructor(model: THREE.Object3D, private readonly height: number) {
    this.left = new Boot(model, 1);
    this.right = new Boot(model, -1);
  }

  restore(): void {
    if (!this.applied) return;
    this.left.restore();
    this.right.restore();
    this.applied = false;
  }

  apply(group: THREE.Group, stride: Stride, floor: Footing | null): void {
    if (!floor) {
      this.left.release();
      this.right.release();
      return;
    }
    group.getWorldQuaternion(body);
    group.getWorldPosition(this.root);
    const scale = group.getWorldScale(shift).y * this.height / 1.72;
    normal.set(floor.nx, Math.max(0.68, floor.ny), floor.nz).normalize();
    this.left.plant(stride, floor, this.root, scale);
    this.right.plant(stride, floor, this.root, scale);
    this.applied = true;
  }

  position(side: number, out: THREE.Vector3): THREE.Vector3 {
    return (side > 0 ? this.left : this.right).bones[2].getWorldPosition(out);
  }
}
