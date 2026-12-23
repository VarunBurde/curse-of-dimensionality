import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Has } from '../core/world/People';
import { Hand } from './Grip';

/** Things townsfolk carry, in metres, about where they are held. Each is made once and shared. */
const things = new Map<Has, THREE.BufferGeometry>(),
  stuff = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
function thing(has: Has): THREE.BufferGeometry | null {
  const parts: THREE.BufferGeometry[] = [],
    add = (g: THREE.BufferGeometry, hue: number, x: number, y: number, z: number, sx = 1, sy = sx, sz = sx) => {
      const c = new THREE.Color(hue),
        flat = g.index ? g.toNonIndexed() : g;
      flat.scale(sx, sy, sz).translate(x, y, z).deleteAttribute('uv');
      flat.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: flat.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
      parts.push(flat);
    },
    tube = (r1: number, r0: number, h: number) => new THREE.CylinderGeometry(r1, r0, h, 16),
    ball = () => new THREE.SphereGeometry(1, 14, 10),
    pot = (hue: number, k: number) => {
      add(ball(), hue, 0, 0, 0, 0.15 * k, 0.13 * k, 0.15 * k);
      add(tube(0.06, 0.09, 0.07), hue, 0, 0.14 * k, 0, k);
      add(tube(0.085, 0.085, 0.018), hue, 0, 0.18 * k, 0, k);
      add(tube(0.142, 0.142, 0.014), 0xe8d0a0, 0, 0.05 * k, 0, k);
    };
  switch (has) {
    case 'staff':
      add(tube(0.017, 0.021, 1.62), 0x7a5230, 0, 0.81, 0);
      add(ball(), 0x5a3a22, 0, 1.63, 0, 0.034);
      for (const y of [1.12, 1.16, 1.2]) add(tube(0.024, 0.024, 0.02), 0xb0402a, 0, y, 0);
      break;
    case 'pot':
      pot(0xb0603a, 1);
      break;
    case 'load':
      add(new THREE.TorusGeometry(0.065, 0.026, 8, 16).rotateX(Math.PI / 2), 0xc8402f, 0, -0.12, 0);
      pot(0xc08a4a, 0.95);
      break;
    case 'basket':
      add(tube(0.19, 0.13, 0.16), 0xa87c50, 0, 0, 0);
      add(new THREE.TorusGeometry(0.19, 0.014, 6, 20).rotateX(Math.PI / 2), 0x7a5636, 0, 0.08, 0);
      for (let i = 0; i < 9; i++) add(ball(), [0xf0a83a, 0xd8482f, 0x7fa040][i % 3], i ? Math.cos(i * 0.785) * 0.11 : 0, i ? 0.09 : 0.12, i ? Math.sin(i * 0.785) * 0.11 : 0, 0.052);
      break;
    case 'book':
      for (const s of [-1, 1]) {
        add(new THREE.BoxGeometry(0.13, 0.012, 0.19).rotateZ(s * 0.16), 0x7a2a22, s * 0.066, 0, 0);
        add(new THREE.BoxGeometry(0.12, 0.016, 0.175).rotateZ(s * 0.16), 0xf0e6cc, s * 0.064, 0.013, 0);
      }
      break;
    default:
      return null;
  }
  const g = mergeGeometries(parts)!;
  parts.forEach((x) => x.dispose());
  return g;
}

/** Metres a second, at a stroll. */
export const PACE = 1.35;
const goal = new THREE.Vector3(),
  pole = new THREE.Vector3(),
  f = new THREE.Vector3(),
  p = new THREE.Vector3(),
  turn = new THREE.Quaternion();

/** What somebody does with their hands, laid over the idle and the walk. Places are metres from the feet of a person 1.68 m tall; `s` is −1 for the right hand. */
export class Manner {
  private right: Hand;
  private left: Hand;
  private held?: THREE.Mesh;
  /** Seconds left of a greeting, and how far the hands have come together. */
  private greeting = 0;
  private met = false;
  private bow = 0;
  private talk = 0;
  private t: number;
  /** How far into a walk, 0 to 1, and seconds walked with a staff. */
  private stride = 0;
  private steps = 0;
  /** The knees of somebody in a long skirt: they take smaller steps than the walk they borrow. */
  private knees: { bone: THREE.Object3D; straight: THREE.Quaternion; was: THREE.Quaternion }[] = [];

  constructor(
    private group: THREE.Group,
    body: THREE.Object3D,
    private has: Has,
    private scale: number,
    phase: number,
    long: boolean
  ) {
    if (long) for (const side of ['Left', 'Right']) {
      const bone = body.getObjectByName(`mixamorig${side}Leg`)!;
      this.knees.push({ bone, straight: bone.quaternion.clone(), was: bone.quaternion.clone() });
    }
    this.t = phase * 1.7;
    this.right = new Hand(body, 'Right');
    this.left = new Hand(body, 'Left');
    let g = things.get(has) ?? null;
    if (!g && (g = thing(has))) things.set(has, g);
    if (!g) return;
    this.held = new THREE.Mesh(g, stuff);
    this.held.castShadow = true;
    this.held.scale.setScalar(scale);
    if (has === 'staff') this.held.position.set(-0.36, 0, 0.2).multiplyScalar(scale);
    if (has === 'pot') this.held.position.set(0.31, 1.03, 0.07).multiplyScalar(scale);
    if (has === 'basket') this.held.position.set(0.31, 1.0, 0.1).multiplyScalar(scale);
    if (has === 'book') (this.held.position.set(0.04, 1.13, 0.34).multiplyScalar(scale), this.held.rotation.set(0.5, 0, 0));
    if (has === 'load') {
      // it rides on the head, and goes wherever the head goes
      const head = body.getObjectByName('mixamorigHead')!;
      group.updateMatrixWorld(true);
      const at = group.localToWorld(new THREE.Vector3(0, 1.725, -0.03).multiplyScalar(scale));
      this.held.scale.setScalar(scale / head.getWorldScale(new THREE.Vector3()).y);
      head.add(this.held);
      this.held.position.copy(head.worldToLocal(at));
      head.getWorldQuaternion(this.held.quaternion).invert();
    } else group.add(this.held);
  }

  /** How far off the traveller is: somebody new is greeted once, and again after they have been away. */
  notice(far: number): void {
    if (far > 16) this.met = false;
    if (far > 5 || this.met) return;
    this.met = true;
    this.greeting = 2.2;
  }
  /** Before the animation moves the bones. */
  restore(): void {
    this.right.restore();
    this.left.restore();
    for (const k of this.knees) k.bone.quaternion.copy(k.was);
  }
  private dir(out: THREE.Vector3, x: number, y: number, z: number): THREE.Vector3 {
    return out.set(x, y, z).applyQuaternion(turn).normalize();
  }
  private put(hand: Hand, weight: number, x: number, y: number, z: number, elbow: [number, number, number], fingers: [number, number, number], palm: [number, number, number], curl = 0.25): void {
    if (weight < 0.01) return;
    this.group.localToWorld(goal.set(x, y, z).multiplyScalar(this.scale));
    hand.curl(curl * weight);
    hand.reach(goal, this.dir(pole, ...elbow), weight, () => hand.flat(this.dir(f, ...fingers), this.dir(p, ...palm), weight));
  }
  /** The staff stands still on the ground while its owner walks past it, then swings forward; `goal` is where the hand goes. */
  private plant(dt: number): void {
    this.steps = this.stride < 0.02 ? 0.36 : this.steps + dt;
    const down = 0.72,
      up = 0.5,
      u = this.steps % (down + up),
      swing = Math.max(0, u - down) / up,
      reach = (PACE * down) / this.scale,
      tip = 0.2 + this.stride * reach * (swing ? THREE.MathUtils.smoothstep(swing, 0, 1) - 0.5 : 0.5 - u / down),
      lift = this.stride * 0.12 * Math.sin(swing * Math.PI),
      lean = Math.asin(((0.2 - tip) * 0.85) / 1.16);
    this.held!.position.set(-0.36, lift, tip).multiplyScalar(this.scale);
    this.held!.rotation.x = lean;
    this.group.localToWorld(goal.set(-0.36, lift + 1.16 * Math.cos(lean), tip + 1.16 * Math.sin(lean)).multiplyScalar(this.scale));
  }
  /** After it. */
  update(dt: number, speaking: boolean, walking: boolean): void {
    const t = (this.t += dt),
      busy = this.has === 'staff' || this.has === 'pot' || this.has === 'basket' || this.has === 'book' || this.has === 'load';
    this.greeting = Math.max(0, this.greeting - dt);
    this.bow = THREE.MathUtils.damp(this.bow, +(this.greeting > 0 && !busy && !speaking && !walking), 7, dt);
    this.talk = THREE.MathUtils.damp(this.talk, +speaking, 5, dt);
    this.stride = THREE.MathUtils.damp(this.stride, +walking, 8, dt);
    for (const k of this.knees) {
      k.was.copy(k.bone.quaternion);
      k.bone.quaternion.slerp(k.straight, 0.55 * this.stride);
    }
    this.group.updateWorldMatrix(true, true);
    this.group.getWorldQuaternion(turn);
    this.right.begin();
    this.left.begin();
    const breath = 0.006 * Math.sin(t * 1.7);
    // at rest: what the hands are for
    switch (this.has) {
      case 'staff':
        this.plant(walking ? dt : 0);
        this.right.curl(0.95);
        this.right.reach(goal, this.dir(pole, -0.7, -0.7, -0.4), 1, () => this.right.grip(this.dir(f, 0, Math.cos(this.held!.rotation.x), Math.sin(this.held!.rotation.x)), this.dir(p, 0, 0, 1), 1, 1.3));
        break;
      case 'pot':
        this.put(this.left, 1, 0.43, 0.98, 0.17, [0.8, -0.1, -0.7], [-0.35, -0.2, 0.9], [-0.9, 0.2, -0.3], 0.3);
        break;
      case 'basket':
        this.put(this.left, 1, 0.46, 0.97, 0.2, [0.8, -0.1, -0.7], [-0.35, -0.2, 0.9], [-0.9, 0.3, -0.3], 0.35);
        break;
      case 'book':
        this.put(this.left, 1, 0.09, 1.09, 0.33, [0.8, -0.8, -0.2], [-0.5, 0.1, 0.8], [0, 1, 0.1], 0.35);
        // the other hand writes a line, and goes back to its start
        this.put(this.right, 1 - this.talk, -0.09 + 0.05 * ((t * 0.35) % 1), 1.17 + 0.004 * Math.sin(t * 13), 0.33, [-0.9, -0.6, -0.1], [0.5, -0.35, 0.7], [0.3, -0.9, 0], 0.6);
        break;
      case 'load':
        this.put(this.right, 1, -0.16, 1.7, 0, [-1, 0.1, 0.1], [0.1, 1, 0], [1, 0, 0], 0.15);
        break;
      case 'hips':
      case 'clasp':
      case 'behind': {
        const w = walking ? 0 : 1 - this.bow;
        for (const [hand, s] of [[this.right, -1], [this.left, 1]] as const) {
          const k = s < 0 ? w * (1 - this.talk) : w;
          if (this.has === 'hips') this.put(hand, k, s * 0.2, 1.02 + breath, 0.05, [s, 0, -0.6], [-s * 0.5, -0.5, 0.6], [-s, 0, -0.2], 0.4);
          else if (this.has === 'clasp') this.put(hand, k, s * 0.03, 1.02 + breath + s * 0.012, 0.23 - s * 0.012, [s, -0.7, -0.2], [-s * 0.95, -0.2, 0.25], [0, s * 0.1, -1], 0.5);
          else this.put(hand, k, s * 0.03, 0.97 + breath + s * 0.015, -0.24, [s, -0.4, -0.5], [-s * 0.95, -0.3, -0.1], [0, 0, 1], 0.4);
        }
      }
    }
    // a greeting: palms together at the heart
    for (const [hand, s] of [[this.right, -1], [this.left, 1]] as const) this.put(hand, this.bow, s * 0.008, 1.2 + breath, 0.25, [s, -0.55, -0.1], [-s * 0.06, 1, 0.12], [-s, 0, 0], 0);
    // talk: the right hand is never quite still, unless it is needed elsewhere
    if (this.has !== 'staff' && this.has !== 'load') this.put(this.right, this.talk * 0.9, -0.24 + 0.07 * Math.sin(t * 2.3), 1.13 + 0.07 * Math.sin(t * 3.7) * Math.sin(t * 1.1), 0.3 + 0.04 * Math.sin(t * 2.9), [-0.8, -0.8, -0.2], [0.15, 0.35, 0.9], [0.45, 0.85, -0.1], 0.25 + 0.15 * Math.sin(t * 2.1));
  }
}
