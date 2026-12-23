import * as THREE from 'three';

const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'];
const BENDS = [1.25, 1.45, 0.9];
const m = new THREE.Matrix4(),
  va = new THREE.Vector3(),
  vb = new THREE.Vector3(),
  vc = new THREE.Vector3(),
  s0 = new THREE.Vector3(),
  dir = new THREE.Vector3(),
  axis = new THREE.Vector3(),
  elbow = new THREE.Vector3(),
  wrist = new THREE.Vector3(),
  qa = new THREE.Quaternion(),
  qb = new THREE.Quaternion(),
  qc = new THREE.Quaternion(),
  scale = new THREE.Vector3();
/** A turn that takes X to `f`, and Y as near to `k` as it can go. */
function basis(out: THREE.Quaternion, f: THREE.Vector3, k: THREE.Vector3): THREE.Quaternion {
  va.copy(f).normalize();
  vb.copy(k).addScaledVector(va, -k.dot(va)).normalize();
  return out.setFromRotationMatrix(m.makeBasis(va, vb, vc.crossVectors(va, vb)));
}

/**
 * One arm that can truly take hold of something: the elbow bends to reach it, the wrist turns to meet the handle as
 * far as a wrist can, and the fingers close round it. Works on any skeleton with Mixamo's bone names, because every
 * direction is measured from the bones themselves.
 */
export class Hand {
  private arm: THREE.Object3D;
  private fore: THREE.Object3D;
  private hand: THREE.Object3D;
  private bones: THREE.Object3D[];
  private rest: THREE.Quaternion[];
  private fingers: { bone: THREE.Object3D; open: THREE.Quaternion; shut: THREE.Quaternion; which: number }[] = [];
  /** In the hand's own space: along the fingers with the knuckles, undone; and the middle of the palm. */
  private own = new THREE.Quaternion();
  private palm = new THREE.Vector3();
  private applied = false;
  private side: number;

  constructor(model: THREE.Object3D, side: 'Right' | 'Left') {
    const bone = (n: string) => model.getObjectByName('mixamorig' + side + n)!;
    this.side = side === 'Right' ? 1 : -1;
    this.arm = bone('Arm');
    this.fore = bone('ForeArm');
    this.hand = bone('Hand');
    const f = bone('HandMiddle1').position.clone(),
      size = f.length();
    f.normalize();
    const k = bone('HandIndex1').position.clone().sub(bone('HandPinky1').position);
    k.addScaledVector(f, -k.dot(f)).normalize();
    // out of the palm: right hand palm down has its thumb side ahead
    const p = new THREE.Vector3().crossVectors(f, k).multiplyScalar(-this.side),
      curl = new THREE.Vector3().crossVectors(f, p).normalize();
    basis(this.own, f, k).invert();
    this.palm.copy(f).multiplyScalar(size * 0.88).addScaledVector(p, size * 0.3);
    const chain = (name: string, about: THREE.Vector3, bends: number[], which: number) => {
      const a = about.clone();
      bends.forEach((bend, i) => {
        const b = bone('Hand' + name + (i + 1)),
          open = b.quaternion.clone();
        this.fingers.push({ bone: b, open, shut: new THREE.Quaternion().setFromAxisAngle(a, bend).multiply(open), which });
        a.applyQuaternion(open.clone().invert());
      });
    };
    FINGERS.forEach((n, i) => chain(n, curl, BENDS, i));
    // The thumb comes round the other way, across the front of the fingers.
    chain('Thumb', new THREE.Vector3().crossVectors(k, p).normalize().multiplyScalar(0.8).addScaledVector(curl, 0.6).normalize(), [0.55, 0.5, 0.6], 4);
    this.bones = [this.arm, this.fore, this.hand, ...this.fingers.map((g) => g.bone)];
    this.rest = this.bones.map(() => new THREE.Quaternion());
  }

  /** Remember the bones as the walk left them. Always paired with `restore` before the next walk frame. */
  begin(): void {
    if (this.applied) return;
    this.bones.forEach((b, i) => this.rest[i].copy(b.quaternion));
    this.applied = true;
  }
  restore(): void {
    if (this.applied) this.bones.forEach((b, i) => b.quaternion.copy(this.rest[i]));
    this.applied = false;
  }

  /** Close the fingers: 0 open, 1 round a handle. `lifted`: one finger held off, as on a flute's hole. */
  curl(amount: number, lifted = -1): void {
    for (const g of this.fingers) g.bone.quaternion.copy(g.open).slerp(g.shut, g.which === lifted ? amount * 0.45 : amount);
  }
  private set(bone: THREE.Object3D, world: THREE.Quaternion, weight: number): void {
    bone.parent!.getWorldQuaternion(qc).invert();
    qc.multiply(world);
    if (weight >= 1) bone.quaternion.copy(qc);
    else bone.quaternion.slerp(qc, weight);
  }
  private point(bone: THREE.Object3D, end: THREE.Object3D, to: THREE.Vector3, weight: number): void {
    bone.getWorldQuaternion(qa);
    va.copy(end.position).normalize().applyQuaternion(qa);
    qb.setFromUnitVectors(va, to).multiply(qa);
    this.set(bone, qb, weight);
  }
  /** Turn the wrist so that a handle along `along` lies in the fist, thumb toward its far end. */
  grip(along: THREE.Vector3, up: THREE.Vector3, weight = 1, most = 1.05): void {
    this.fore.getWorldPosition(s0);
    dir.copy(this.hand.getWorldPosition(wrist)).sub(s0).normalize();
    // The straight wrist, rolled so the knuckles run with the handle; then bent toward it, as far as a wrist goes.
    axis.copy(along).addScaledVector(dir, -along.dot(dir)).addScaledVector(up, 0.06);
    const straight = basis(new THREE.Quaternion(), dir, axis);
    // across the handle: what is left of the forearm's own direction
    axis.copy(dir).addScaledVector(along, -dir.dot(along)).addScaledVector(up, -0.06);
    axis.addScaledVector(along, -axis.dot(along)).normalize();
    const bent = basis(new THREE.Quaternion(), axis, along);
    straight.rotateTowards(bent, most).multiply(this.own);
    this.set(this.hand, straight, weight);
  }
  /** Lay the hand flat: fingers along `f`, palm toward `p`. */
  flat(f: THREE.Vector3, p: THREE.Vector3, weight = 1): void {
    axis.crossVectors(p, f).multiplyScalar(-this.side);
    this.set(this.hand, basis(new THREE.Quaternion(), f, axis).multiply(this.own), weight);
  }
  /** Where a held thing sits. */
  middle(out: THREE.Vector3): THREE.Vector3 {
    return this.hand.localToWorld(out.copy(this.palm));
  }
  /** Bend the arm so that the palm comes to `goal`, the elbow toward `pole`; `turn` then sets the wrist. */
  reach(goal: THREE.Vector3, pole: THREE.Vector3, weight: number, turn: () => void): void {
    for (let i = 0; i < 2; i++) {
      this.arm.getWorldPosition(s0);
      const a = this.fore.getWorldPosition(elbow).distanceTo(s0),
        b = this.hand.getWorldPosition(wrist).distanceTo(elbow);
      // from the palm back to the wrist, as the wrist is turned now
      wrist.sub(this.middle(vc)).add(goal);
      dir.copy(wrist).sub(s0);
      const d = THREE.MathUtils.clamp(dir.length(), Math.abs(a - b) + 1e-3, (a + b) * 0.998);
      dir.normalize();
      const cos = THREE.MathUtils.clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1);
      axis.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize();
      elbow.copy(s0).addScaledVector(dir, a * cos).addScaledVector(axis, a * Math.sqrt(1 - cos * cos));
      wrist.copy(s0).addScaledVector(dir, d);
      const upper = elbow.clone().sub(s0).normalize(),
        lower = wrist.clone().sub(elbow).normalize();
      this.point(this.arm, this.fore, upper, weight);
      this.point(this.fore, this.hand, lower, weight);
      turn();
    }
  }
  /** World size of one unit along the arm, for things carried at a person's own scale. */
  get size(): number {
    return this.arm.getWorldScale(scale).y;
  }
}
