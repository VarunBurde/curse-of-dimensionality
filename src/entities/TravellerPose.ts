import * as THREE from 'three';
import type { InputState } from '../core/types';
import { gestureAt } from './Gestures';
import { WallGrip } from './WallGrip';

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
  /** The back and neck, lowest first. */
  private back: Link[];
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
  private grip?: WallGrip;
  /** Height of the ledge above the feet, and progress over it. */
  ledge = Infinity;
  mantle = 0;
  private look = 0;
  private impactTime = 1;
  private impactX = 0;
  private impactZ = 0;
  private sit = 0;
  /** Astride a beast: knees out and bent, hands to its neck. */
  seated = false;
  /** Feet drawn up and back, as on a motorbike. */
  tucked = false;
  /** Legs crossed on the ground, hands on the knees. */
  lotus = false;
  /** Head over heels: knees to the chest and the back round. */
  rolling = false;
  swimming = false;
  /** Which hill's power is being used, and for how long it has been (see Gestures). */
  deed = -1;
  since = 0;
  private act = 0;
  private readonly now: number[] = Array(14).fill(0);
  private roll = 0;
  private swim = 0;
  private stroke = 0;
  /** How far the knees give on landing: more, the harder it is. */
  private landing = 0;
  private landed = 1;
  private compression = 0;
  private height = NaN;
  private rise = 0;
  private pace = 0;
  private push = 0;
  private wasAirborne = false;
  private yaw?: number;
  private lean = 0;
  private applied = false;
  private nextBlink = 2.68;
  attacking = false;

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
    this.back = [link('Spine', 'Spine1'), link('Spine1', 'Spine2'), link('Neck', 'Head')];
    this.links = [...this.back, this.right, this.left, this.elbow, this.thigh, this.shin, this.leftElbow, this.leftThigh, this.rightShin];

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
    this.grip?.restore();
    if (this.applied) for (const link of this.links) link.bone.quaternion.copy(link.rest);
    this.applied = false;
  }

  /** World-space impulse, resolved in the character's frame at contact. */
  impact(x: number, z: number, strength: number): void {
    const angle = Math.atan2(x, z) - this.group.rotation.y;
    this.impactX = Math.sin(angle) * strength;
    this.impactZ = Math.cos(angle) * strength;
    this.impactTime = 0;
  }

  private aim(link: Link, x: number, y: number, z: number, weight: number): void {
    if (weight <= 0.001) return;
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
    // up or down, and gathering speed or losing it: all told from where the body has gone
    const y = this.group.position.y,
      climbed = dt > 0 && Math.abs(y - this.height) < 2 ? (y - this.height) / dt : 0;
    this.height = y;
    if (this.wasAirborne && !airborne && !climbing && !this.swimming && !this.seated) {
      this.compression = THREE.MathUtils.clamp(-this.rise * 0.025, 0.06, 0.34);
      this.landed = 0;
    }
    this.wasAirborne = airborne;
    this.rise = airborne ? THREE.MathUtils.damp(this.rise, climbed, 20, dt) : 0;
    // Build compression after contact, then extend. An immediate second
    // jump or a roll takes over the energy of the landing.
    this.landed += dt;
    const load = this.landed / 0.073;
    if (airborne || this.rolling) this.compression = 0;
    this.landing = this.compression * load * Math.exp(1 - load);
    this.impactTime += dt;
    const recoil = Math.sin(Math.min(this.impactTime * 15, Math.PI * 2)) * Math.exp(-this.impactTime * 7);
    const flinch = Math.abs(recoil) * Math.hypot(this.impactX, this.impactZ);
    this.push = THREE.MathUtils.damp(this.push, dt > 0 && !airborne ? THREE.MathUtils.clamp((speed - this.pace) / dt / 60, -1, 1) : 0, 10, dt);
    this.pace = speed;
    this.roll = THREE.MathUtils.damp(this.roll, this.rolling ? 1 : 0, 22, dt);
    this.swim = THREE.MathUtils.damp(this.swim, this.swimming ? 1 : 0, 9, dt);
    this.act = THREE.MathUtils.damp(this.act, gestureAt(this.deed, this.since, this.now) ? 1 : 0, this.deed >= 0 ? 26 : 9, dt);
    const over = Math.sin(this.mantle * Math.PI);
    const brake = Math.max(0, -this.push) * (1 - this.roll);
    const dip = this.landing + 0.12 * brake + 0.13 * flinch + 0.41 * over + (airborne ? 0 : this.act * this.now[12] * (1 - 0.7 * travel));
    const breath = (1 - travel) * Math.sin(t * 2.42);
    this.model.rotation.z = this.lean - 0.28 * recoil * this.impactX;
    this.model.rotation.x = 0.007 * breath + 0.36 * this.landing + 0.09 * THREE.MathUtils.smoothstep(speed, 4.5, 9) + 0.12 * this.push + 0.28 * recoil * this.impactZ;
    this.model.position.y = (-dip + 0.005 * breath) * this.model.scale.y;
    this.look = THREE.MathUtils.damp(this.look, THREE.MathUtils.clamp(turn * 0.066, -0.52, 0.52) + (1 - travel) * 0.09 * Math.sin(t * 1.31), 10, dt);
    const blink = Math.abs(t - this.nextBlink);
    if (t > this.nextBlink + 0.14) this.nextBlink = t + 3.63 + 0.93 * Math.sin(t * 7.4);
    const expression = this.costume.morphTargetInfluences!;
    const effort = this.attacking ? 1 : Math.min(1, 0.5 * travel + 0.7 * this.climb + this.landing + this.roll + flinch);
    expression[0] = Math.max(1 - THREE.MathUtils.smoothstep(blink, 0.012, 0.094), Math.min(1, flinch * 1.58));
    if (expression.length > 1) expression[1] = THREE.MathUtils.damp(expression[1], effort, effort > expression[1] ? 14 : 4, dt);

    if (cast) {
      this.handedness = cast;
      this.reaching = 0.24;
    } else this.reaching = Math.max(0, this.reaching - dt);
    this.raise = THREE.MathUtils.damp(this.raise, this.reaching > 0 ? 1 : 0, this.reaching > 0 ? 15 : 9, dt);
    this.orbit.visible = this.raise > 0.04;
    this.hang = THREE.MathUtils.damp(this.hang, hanging ? 1 : 0, 20, dt);
    this.climb = THREE.MathUtils.damp(this.climb, climbing ? 1 : 0, 14, dt);
    this.sit = THREE.MathUtils.damp(this.sit, this.seated ? 1 : 0, 14, dt);
    if (climbing) this.grip ??= new WallGrip(this.model);
    const reach = this.grip?.advance(this.group.position, climbing, this.mantle) ?? 0;
    const relaxed = (1 - travel) * (1 - this.flight) * (1 - this.climb) * (1 - this.roll) * (1 - this.sit) * (1 - this.swim);
    if (relaxed > 0.002 || Math.abs(this.look) > 0.001 || this.sit > 0.002 || this.flight > 0.002 || this.raise > 0.002 || this.hang > 0.002 || this.climb > 0.002 || dip > 0.004 || this.act > 0.002 || this.roll > 0.002 || this.swim > 0.002) {
      this.applied = true;
      for (const link of this.links) link.rest.copy(link.bone.quaternion);
      this.group.getWorldQuaternion(this.bodyRotation);
      // Lead a turn with the eyes. On hard stops the shoulders continue
      // forward over the knees, and the arms open to counterbalance.
      const neck = this.back[2].bone;
      neck.rotateY(this.look * (1 - this.roll));
      // Keep the cuffs clear of the belt and let the elbows hang loosely.
      this.aim(this.left, 0.45, -1, -0.1, relaxed * 0.72);
      this.aim(this.right, -0.47, -1, -0.12, relaxed * 0.72);
      this.aim(this.leftElbow, 0.16, -1, 0.33 + 0.04 * breath, relaxed * 0.7);
      this.aim(this.elbow, -0.17, -1, 0.4 - 0.04 * breath, relaxed * 0.7);
      const brace = Math.min(1, 1.6 * this.landing + brake * 0.68 + flinch);
      if (brace > 0.01) {
        this.aim(this.back[1], -this.impactX * recoil, 1, 0.35 + this.impactZ * recoil, brace);
        this.aim(this.left, 0.78, -0.88, -0.27, brace);
        this.aim(this.right, -0.78, -0.88, -0.27, brace);
      }
      const a = this.raise,
        f = this.flight;
      // going up, the arms are thrown ahead and one knee drives; coming down, they spread and the legs reach for the ground
      const up = THREE.MathUtils.smoothstep(this.rise, -5, 5),
        beat = 0.12 * Math.sin(t * 11) * (1 - up);
      this.aim(this.left, 0.95 - 0.5 * up, -0.05 + 0.1 * up + beat, -0.12 + 0.75 * up, Math.max(f, a * 0.37));
      this.aim(this.right, -0.95 + 0.45 * up * f + 0.42 * a, -0.05 - 0.7 * up * f + beat, 0.05 - 0.45 * up * f + 0.8 * a, Math.max(f, a));
      this.aim(this.leftElbow, 0.35 - 0.3 * up, 0.35 + 0.3 * up, 0.5 + 0.4 * up, f * 0.8);
      this.aim(this.elbow, -0.5, -0.1 - 0.4 * up, 0.55, f * 0.8 * (1 - a));
      this.aim(this.elbow, 0.03, 0.5 + 0.15 * Math.sin(t * 3), 1, a);
      this.aim(this.thigh, -0.13, -0.75 + 0.3 * up, 0.5 + 0.4 * up, f * 0.9);
      this.aim(this.rightShin, -0.05, -1, -0.15 - 0.3 * up, f * 0.9);
      this.aim(this.leftThigh, 0.12, -0.95, 0.24 - 0.5 * up, f * 0.9);
      this.aim(this.shin, 0.08, -0.85 + 0.2 * up, -0.4 - 0.45 * up, f);
      if (dip > 0.004) {
        // the knees give, and the feet stay on the ground
        const bend = Math.acos(1 - Math.min(0.6, dip / 0.84)),
          c = Math.cos(bend),
          s = Math.sin(bend),
          k = Math.min(1, dip * 14) * (1 - 0.7 * travel);
        this.aim(this.thigh, -0.14, -c, s, k);
        this.aim(this.leftThigh, 0.14, -c, s, k);
        this.aim(this.rightShin, -0.02, -c, -s, k);
        this.aim(this.shin, 0.02, -c, -s, k);
      }
      if (this.act > 0.002) {
        const [ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz, , bend] = this.now,
          w = this.act;
        this.aim(this.back[0], 0, Math.cos(bend * 0.6), Math.sin(bend * 0.6), w * 0.8);
        this.aim(this.back[1], 0, Math.cos(bend), Math.sin(bend), w * 0.8);
        this.aim(this.back[2], 0, Math.cos(bend * 0.5), Math.sin(bend * 0.5), w * 0.8);
        this.aim(this.left, ax, ay, az, w);
        this.aim(this.leftElbow, bx, by, bz, w);
        this.aim(this.right, cx, cy, cz, w);
        this.aim(this.elbow, dx, dy, dz, w);
      }
      if (this.swim > 0.002) {
        // hand over hand, the legs beating behind
        const w = this.swim;
        this.stroke += dt * 4.6;
        for (const [upper, lower, x, o] of [[this.left, this.leftElbow, 0.22, 0], [this.right, this.elbow, -0.22, Math.PI]] as const) {
          const p = this.stroke + o,
            back = Math.max(0, -Math.sin(p));
          this.aim(upper, x + x * 2 * back, Math.cos(p), Math.sin(p), w);
          this.aim(lower, x * 0.3, Math.cos(p - 0.35 + 0.9 * back), Math.sin(p - 0.35 + 0.9 * back), w);
        }
        const kick = 0.24 * Math.sin(this.stroke * 2.6);
        this.aim(this.leftThigh, 0.07, -1, 0.06 + kick, w);
        this.aim(this.thigh, -0.07, -1, 0.06 - kick, w);
        this.aim(this.shin, 0.02, -1, -0.12 + kick * 0.6, w);
        this.aim(this.rightShin, -0.02, -1, -0.12 - kick * 0.6, w);
        this.aim(this.back[2], 0, 0.75, -0.55, w * 0.7);
      }
      if (this.roll > 0.002) {
        const r = this.roll;
        this.aim(this.back[0], 0, 0.9, 0.45, r);
        this.aim(this.back[1], 0, 0.6, 0.8, r);
        this.aim(this.back[2], 0, 0.1, 1, r);
        this.aim(this.thigh, -0.16, 0.12, 1, r);
        this.aim(this.leftThigh, 0.16, 0.02, 1, r);
        this.aim(this.rightShin, -0.02, -0.8, -0.6, r);
        this.aim(this.shin, 0.02, -0.75, -0.65, r);
        this.aim(this.left, 0.35, -0.5, 0.8, r);
        this.aim(this.right, -0.35, -0.5, 0.8, r);
        this.aim(this.leftElbow, -0.6, -0.35, 0.7, r);
        this.aim(this.elbow, 0.6, -0.35, 0.7, r);
      }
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
          p = reach,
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
        if (over > 0) {
          this.aim(this.back[0], 0, 0.8, 0.65, over);
          this.aim(this.back[1], 0, 0.52, 0.8, over);
          this.aim(this.thigh, -0.3, 0.22, 0.95, over);
          this.aim(this.rightShin, 0, -1, -0.45, over);
          this.aim(this.leftThigh, 0.23, -0.42, 0.93, over);
          this.aim(this.shin, 0, -0.65, -0.88, over);
          this.aim(this.left, 0.53, -0.84, 0.24, over);
          this.aim(this.right, -0.6, -0.8, 0.29, over);
          this.aim(this.leftElbow, 0, -1, 0.2, over);
          this.aim(this.elbow, 0, -1, 0.1, over);
        }
        if (Number.isFinite(this.ledge)) this.grip?.apply(this.group, c, this.ledge, this.mantle);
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
