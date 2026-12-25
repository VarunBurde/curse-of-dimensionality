import * as THREE from 'three';

/**
 * What the lower half of the body does in a blow, in metres of a grown person's body space (+Z ahead, −X the sword hand):
 * how far the hips turn, sink and go ahead, then where the left and the right foot stand (x, z).
 */
export type Step = readonly number[];
export const STAND: Step = [-0.32, 0.07, 0, 0.13, 0.19, -0.16, -0.17];

const UP = new THREE.Vector3(0, 1, 0),
  SIDE = new THREE.Vector3(1, 0, 0),
  hip = new THREE.Vector3(),
  knee = new THREE.Vector3(),
  ankle = new THREE.Vector3(),
  goal = new THREE.Vector3(),
  dir = new THREE.Vector3(),
  pole = new THREE.Vector3(),
  v = new THREE.Vector3(),
  q = new THREE.Quaternion(),
  p = new THREE.Quaternion();

/** Turn a bone by `by`, given in the world. */
function spin(bone: THREE.Object3D, by: THREE.Quaternion): void {
  bone.parent!.getWorldQuaternion(p);
  bone.quaternion.premultiply(p).premultiply(by).premultiply(p.invert());
}
/** Turn a bone so that its child lies along `to`. */
function point(bone: THREE.Object3D, child: THREE.Object3D, to: THREE.Vector3): void {
  child.getWorldPosition(v).sub(bone.getWorldPosition(hip)).normalize();
  spin(bone, q.setFromUnitVectors(v, to));
}

/** Two-bone solve shared by running, landing and sword stances. Targets
 * are world positions. The caller sets the sole orientation afterwards. */
export function placeFoot(
  thigh: THREE.Object3D, shin: THREE.Object3D, foot: THREE.Object3D,
  at: THREE.Vector3, body: THREE.Quaternion, side: number
): void {
  thigh.getWorldPosition(hip);
  shin.getWorldPosition(knee);
  foot.getWorldPosition(ankle);
  const a = knee.distanceTo(hip),
    b = ankle.distanceTo(knee);
  dir.copy(at).sub(hip);
  const far = dir.length(),
    d = THREE.MathUtils.clamp(far, Math.abs(a - b) + 1e-3, (a + b) * 0.997),
    cos = THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
  dir.normalize();
  // the knee goes where the leg's own knee was going, and ahead
  pole.copy(knee).sub(hip).normalize().multiplyScalar(0.5).add(v.set(side * 0.28, 0, 1).applyQuaternion(body));
  pole.addScaledVector(dir, -pole.dot(dir)).normalize();
  goal.copy(hip).addScaledVector(dir, d);
  knee.copy(hip).addScaledVector(dir, a * cos).addScaledVector(pole, a * Math.sqrt(1 - cos * cos));
  pole.copy(knee).sub(hip).normalize();
  dir.copy(goal).sub(knee).normalize();
  point(thigh, shin, pole);
  point(shin, foot, dir);
}

/** Hips that turn into a blow, and feet that step and then stay where they are put. */
export class Legs {
  private hips: THREE.Object3D;
  private legs: THREE.Object3D[][];
  private bones: THREE.Object3D[];
  private rest: THREE.Quaternion[];
  private low = new THREE.Vector3();
  private now = Float32Array.from(STAND);
  private from = Float32Array.from(STAND);
  private at = [new THREE.Vector3(), new THREE.Vector3()];
  private sole = [new THREE.Quaternion(), new THREE.Quaternion()];
  private lift = [0, 0];
  private applied = false;
  /** How much of this the walk gives way to: the hips, and the feet. */
  private weight = 0;
  private planted = 0;

  constructor(
    private group: THREE.Object3D,
    model: THREE.Object3D
  ) {
    const bone = (n: string) => model.getObjectByName('mixamorig' + n)!;
    this.hips = bone('Hips');
    this.legs = ['Left', 'Right'].map((s) => [bone(s + 'UpLeg'), bone(s + 'Leg'), bone(s + 'Foot')]);
    this.bones = [this.hips, ...this.legs.flat()];
    this.rest = this.bones.map(() => new THREE.Quaternion());
  }
  restore(): void {
    if (!this.applied) return;
    this.bones.forEach((b, i) => b.quaternion.copy(this.rest[i]));
    this.hips.position.copy(this.low);
    this.applied = false;
  }
  /** How far the hips are turned now. */
  get yaw(): number {
    return this.now[0] * this.weight;
  }
  ease(hips: number, feet: number, dt: number): void {
    this.weight = THREE.MathUtils.damp(this.weight, hips, 12, dt);
    this.planted = THREE.MathUtils.damp(this.planted, feet, 14, dt);
  }
  private step(i: number, value: number, dt: number): void {
    // a foot that is going somewhere leaves the ground
    if (i > 2 && dt > 0) this.lift[i > 4 ? 1 : 0] += Math.abs(value - this.now[i]) / dt;
    this.now[i] = value;
  }
  brace(): void {
    this.from.set(this.now);
  }
  toward(s: Step, rate: number, dt: number): void {
    const k = 1 - Math.exp(-rate * dt);
    for (let i = 0; i < 7; i++) this.step(i, this.now[i] + (s[i] - this.now[i]) * k, dt);
  }
  /** From where it was held, `u` of the way to a pose. */
  gather(s: Step, u: number, dt: number): void {
    for (let i = 0; i < 7; i++) this.step(i, this.from[i] + (s[i] - this.from[i]) * u, dt);
  }
  through(keys: readonly Step[], a: number, b: number, c: number, dt: number): void {
    for (let i = 0; i < 7; i++) this.step(i, keys[0][i] * a + keys[1][i] * b + keys[2][i] * c, dt);
  }
  /** After the walk has posed the legs. `body`: which way the body faces in the world. */
  apply(body: THREE.Quaternion): void {
    this.bones.forEach((b, i) => this.rest[i].copy(b.quaternion));
    this.low.copy(this.hips.position);
    this.applied = true;
    const w = this.weight,
      n = this.now,
      size = this.group.getWorldScale(v).y;
    this.legs.forEach(([, , foot], i) => {
      const f = foot.getWorldPosition(this.at[i]);
      foot.getWorldQuaternion(this.sole[i]);
      // where it is to stand, at the height the walk gives it
      this.group.getWorldPosition(goal);
      const y = f.y + Math.min(0.12, this.lift[i] * 0.022) * this.planted * size;
      goal.add(v.set(n[3 + i * 2], 0, n[4 + i * 2]).multiplyScalar(size).applyQuaternion(body));
      f.lerp(goal.setY(y), this.planted);
      this.lift[i] = 0;
    });
    if (w > 0.002) {
      this.hips.getWorldPosition(goal).add(v.set(0, -n[1], n[2]).multiplyScalar(w * size).applyQuaternion(body));
      this.hips.position.copy(this.hips.parent!.worldToLocal(goal));
      spin(this.hips, q.setFromAxisAngle(UP, n[0] * w));
    }
    this.legs.forEach(([thigh, shin, foot], i) => {
      placeFoot(thigh, shin, foot, this.at[i], body, i ? -1 : 1);
      // the sole stays flat; a foot left far behind comes up on its toes
      const heel = Math.min(0.7, Math.max(0, -n[4 + i * 2] - 0.12) * 1.5) * this.planted;
      q.setFromAxisAngle(v.copy(SIDE).applyQuaternion(body), heel).multiply(this.sole[i]);
      foot.parent!.getWorldQuaternion(p).invert();
      foot.quaternion.copy(p).multiply(q);
    });
  }
}
