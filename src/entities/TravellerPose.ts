import * as THREE from 'three';
import type { InputState } from '../core/types';

/** Sign selects the direction of the wrist's orbit. A quick tap still gets a complete gesture. */
export function castingDirection(input: InputState): number {
  const k = input.keys,
    p = input.justPressed;
  if (k.has('KeyQ') || p.has('KeyQ')) return -1;
  if (k.has('KeyE') || p.has('KeyE') || p.has('KeyF') || p.has('KeyT')) return 1;
  return 0;
}

interface Link {
  bone: THREE.Object3D;
  end: THREE.Object3D;
  rest: THREE.Quaternion;
}

/** Pose over the locomotion clips in body space. Keep the elbow bent when
 * reaching, spread the arms for balance and tuck the trailing leg in the air. */
export class TravellerPose {
  private right: Link;
  private left: Link;
  private elbow: Link;
  private thigh: Link;
  private shin: Link;
  private leftElbow: Link;
  private leftThigh: Link;
  private rightShin: Link;
  private links: Link[];
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly parentInverse = new THREE.Quaternion();
  private readonly bodyRotation = new THREE.Quaternion();
  private readonly aimRotation = new THREE.Quaternion();
  private readonly world = new THREE.Vector3();
  private readonly orbit = new THREE.Group();
  private readonly shine = new THREE.MeshBasicMaterial({ color: 0xffda74, transparent: true, depthWrite: false });
  private readonly circle = new THREE.TorusGeometry(0.14, 0.004, 5, 48);
  private readonly star = new THREE.OctahedronGeometry(0.023);
  private time = 0;
  private raise = 0;
  private reaching = 0;
  private handedness = 1;
  private flight = 0;
  private hang = 0;
  private climb = 0;
  private sit = 0;
  /** Astride a beast: knees out and bent, hands to its neck. */
  seated = false;
  /** Feet drawn up and back, as on a motorbike. */
  tucked = false;
  /** Legs crossed on the ground, hands on the knees. */
  lotus = false;
  private landing = 0;
  private wasAirborne = false;
  private yaw?: number;
  private lean = 0;
  private applied = false;
  private nextBlink = 2.68;

  constructor(
    private group: THREE.Group,
    private model: THREE.Object3D,
    private costume: THREE.SkinnedMesh
  ) {
    const link = (bone: string, end: string): Link => ({
      bone: model.getObjectByName('mixamorig' + bone)!,
      end: model.getObjectByName('mixamorig' + end)!,
      rest: new THREE.Quaternion(),
    });
    this.right = link('RightArm', 'RightForeArm');
    this.left = link('LeftArm', 'LeftForeArm');
    this.elbow = link('RightForeArm', 'RightHand');
    this.thigh = link('RightUpLeg', 'RightLeg');
    this.shin = link('LeftLeg', 'LeftFoot');
    this.leftElbow = link('LeftForeArm', 'LeftHand');
    this.leftThigh = link('LeftUpLeg', 'LeftLeg');
    this.rightShin = link('RightLeg', 'RightFoot');
    this.links = [this.right, this.left, this.elbow, this.thigh, this.shin, this.leftElbow, this.leftThigh, this.rightShin];

    const inner = new THREE.Mesh(this.circle, this.shine);
    const outer = new THREE.Mesh(this.circle, this.shine);
    outer.scale.setScalar(1.23);
    inner.rotation.y = 0.53;
    this.orbit.add(inner, outer);
    for (let i = 0; i < 6; i++) {
      const spark = new THREE.Mesh(this.star, this.shine);
      const angle = (i * Math.PI) / 3;
      spark.position.set(0.172 * Math.sin(angle), 0.172 * Math.cos(angle), 0);
      spark.rotation.z = -angle;
      spark.scale.set(0.62, 1.65, 0.62);
      this.orbit.add(spark);
    }
    this.orbit.visible = false;
    this.orbit.name = 'Wrist light';
    this.group.add(this.orbit);
  }

  /** Remove the additive pose before the mixer samples the next frame. */
  restore(): void {
    if (this.applied) for (const link of this.links) link.bone.quaternion.copy(link.rest);
    this.applied = false;
  }

  private aim(link: Link, x: number, y: number, z: number, weight: number): void {
    const bone = link.bone;
    bone.parent!.getWorldQuaternion(this.parentInverse).invert();
    this.to.set(x, y, z).normalize().applyQuaternion(this.bodyRotation).applyQuaternion(this.parentInverse);
    this.from.copy(link.end.position).normalize().applyQuaternion(bone.quaternion);
    this.aimRotation.setFromUnitVectors(this.from, this.to).multiply(bone.quaternion);
    bone.quaternion.slerp(this.aimRotation, weight);
  }

  update(dt: number, speed: number, cast: number, airborne: boolean, hanging = false, climbing = false): number {
    this.time += dt;
    const t = this.time;
    const delta = this.group.rotation.y - (this.yaw ?? this.group.rotation.y);
    this.yaw = this.group.rotation.y;
    const turn = Math.atan2(Math.sin(delta), Math.cos(delta)) / Math.max(dt, 0.001);
    const travel = THREE.MathUtils.smoothstep(speed, 0, 5);
    this.lean = THREE.MathUtils.damp(this.lean, THREE.MathUtils.clamp(-turn * 0.024, -0.16, 0.16) * travel, 9, dt);
    this.flight = THREE.MathUtils.damp(this.flight, airborne ? 1 : 0, airborne ? 12 : 18, dt);
    if (this.wasAirborne && !airborne) this.landing = 1;
    this.wasAirborne = airborne;
    this.landing *= Math.exp(-11 * dt);
    const breath = (1 - travel) * Math.sin(t * 2.42);
    this.model.rotation.z = this.lean;
    this.model.rotation.x = 0.007 * breath + 0.085 * this.landing;
    this.model.position.y = -0.067 * this.landing + 0.005 * breath;
    const blink = Math.abs(t - this.nextBlink);
    if (t > this.nextBlink + 0.14) this.nextBlink = t + 3.63 + 0.93 * Math.sin(t * 7.4);
    this.costume.morphTargetInfluences![0] = 1 - THREE.MathUtils.smoothstep(blink, 0.012, 0.094);

    if (cast) {
      this.handedness = cast;
      this.reaching = 0.24;
    } else this.reaching = Math.max(0, this.reaching - dt);
    this.raise = THREE.MathUtils.damp(this.raise, this.reaching > 0 ? 1 : 0, this.reaching > 0 ? 15 : 9, dt);
    this.orbit.visible = this.raise > 0.04;
    this.hang = THREE.MathUtils.damp(this.hang, hanging ? 1 : 0, 20, dt);
    this.climb = THREE.MathUtils.damp(this.climb, climbing ? 1 : 0, 14, dt);
    this.sit = THREE.MathUtils.damp(this.sit, this.seated ? 1 : 0, 14, dt);
    if (this.sit > 0.002 || this.flight > 0.002 || this.raise > 0.002 || this.hang > 0.002 || this.climb > 0.002) {
      this.applied = true;
      for (const link of this.links) link.rest.copy(link.bone.quaternion);
      this.group.getWorldQuaternion(this.bodyRotation);
      const a = this.raise,
        f = this.flight;
      this.aim(this.left, 0.93, -0.35, -0.18, Math.max(f, a * 0.37));
      this.aim(this.right, -0.87 + 0.42 * a, -0.27, 0.14 + 0.7 * a, Math.max(f, a));
      this.aim(this.elbow, 0.03, 0.5 + 0.15 * Math.sin(t * 3), 1, a);
      this.aim(this.thigh, -0.13, -0.57, 0.78, f * 0.85);
      this.aim(this.shin, 0.12, -0.61, -0.83, f);
      if (this.sit > 0.002) {
        this.aim(this.leftThigh, 0.62, -0.42, 0.66, this.sit);
        this.aim(this.thigh, -0.62, -0.42, 0.66, this.sit);
        const back = this.tucked ? -1.15 : -0.12;
        this.aim(this.shin, 0.12, -1, back, this.sit);
        this.aim(this.rightShin, -0.12, -1, back, this.sit);
        this.aim(this.left, 0.3, -0.75, 0.55, this.sit);
        this.aim(this.right, -0.3, -0.75, 0.55, this.sit);
        this.aim(this.leftElbow, -0.1, -0.1, 1, this.sit);
        this.aim(this.elbow, 0.1, -0.1, 1, this.sit);
      }
      if (this.lotus) {
        const s = this.sit;
        this.aim(this.leftThigh, 0.8, -0.1, 0.6, s);
        this.aim(this.thigh, -0.8, -0.1, 0.6, s);
        this.aim(this.shin, -0.95, -0.12, 0.12, s);
        this.aim(this.rightShin, 0.95, -0.12, 0.3, s);
        this.aim(this.left, 0.5, -0.8, 0.3, s);
        this.aim(this.right, -0.5, -0.8, 0.3, s);
        this.aim(this.leftElbow, 0.3, -0.45, 0.85, s);
        this.aim(this.elbow, -0.3, -0.45, 0.85, s);
      }
      if (this.hang > 0.002) {
        this.aim(this.left, 0.2, 1, 0.3, this.hang);
        this.aim(this.right, -0.2, 1, 0.3, this.hang);
        this.aim(this.elbow, 0.04, 1, 0.12, this.hang);
        this.aim(this.leftElbow, -0.04, 1, 0.12, this.hang);
        // Legs hang loose and drift a little, as a body does from its hands.
        const sway = 0.12 * Math.sin(t * 1.9);
        this.aim(this.thigh, -0.06, -1, 0.12 + sway, this.hang * 0.8);
        this.aim(this.leftThigh, 0.06, -1, 0.12 - sway, this.hang * 0.8);
      }
      if (this.climb > 0.002) {
        // Hand over hand: one arm reaches high while the other pulls, and the opposite knee steps up.
        const c = this.climb,
          p = Math.sin(t * 7.5),
          up = Math.max(0, p),
          down = Math.max(0, -p);
        this.aim(this.left, 0.28, 0.5 + 0.55 * p, 0.42, c);
        this.aim(this.right, -0.28, 0.5 - 0.55 * p, 0.42, c);
        this.aim(this.leftElbow, -0.05, 1, 0.35 + 0.4 * down, c);
        this.aim(this.elbow, 0.05, 1, 0.35 + 0.4 * up, c);
        this.aim(this.thigh, -0.12, -0.75 + 0.6 * up, 0.55, c);
        this.aim(this.leftThigh, 0.12, -0.75 + 0.6 * down, 0.55, c);
        this.aim(this.rightShin, -0.04, -1, -0.15 - 0.5 * up, c);
        this.aim(this.shin, 0.04, -1, -0.15 - 0.5 * down, c);
      }
      if (this.orbit.visible) {
        this.elbow.end.getWorldPosition(this.world);
        this.orbit.position.copy(this.group.worldToLocal(this.world));
        this.orbit.position.z += 0.073;
        this.orbit.rotation.set(0.26, -0.24, t * this.handedness * 1.94);
        this.orbit.scale.setScalar(a * (1 + 0.045 * Math.sin(t * 5)));
        this.shine.color.setHex(this.handedness < 0 ? 0x86fff2 : 0xffd47b);
        this.shine.opacity = a * 0.88;
      }
    }
    return this.lean;
  }

  dispose(): void {
    this.costume.skeleton.dispose();
    this.orbit.removeFromParent();
    this.circle.dispose();
    this.star.dispose();
    this.shine.dispose();
  }
}
