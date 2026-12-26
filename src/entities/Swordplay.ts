import * as THREE from 'three';
import { Legs, type Step } from './Footwork';
import { Hand } from './Grip';

/** Full-body combat poses laid over the walk cycle, in body space: +Z ahead, −X the sword hand. */

/** Directions of right upper arm, right forearm, left upper arm, left forearm and blade, then
 * torso twist, torso lean, and how far each arm leaves the walk cycle (right, left). */
export type Stance = readonly number[];
export const REST: Stance = [-0.42, -0.88, 0.05, -0.12, -0.72, 0.62, 0.4, -0.9, 0.1, 0.1, -0.7, 0.6, -0.12, -0.32, 0.94, 0.12, 0.04, 0.85, 0];
export const GUARD: Stance = [-0.5, -0.5, 0.7, 0.3, 0.4, 0.86, 0.5, -0.45, 0.72, -0.34, 0.42, 0.84, 0.78, 0.62, 0.12, -0.2, 0.08, 1, 1];
export const BOW: Stance = [-0.75, -0.05, 0.6, 0.55, 0.15, 0.8, 0.45, -0.02, 0.9, 0.12, 0, 1, 0, 1, 0, 0.35, 0, 1, 1];
export const LOW: Stance = [-0.3, -0.95, 0.25, 0, -0.95, 0.3, 0.3, -0.95, 0.25, 0, -0.95, 0.3, -0.35, -0.75, 0.55, 0, 0.55, 1, 1];
/** Arms flung wide, the weapon with them. */
export const SPRAWL: Stance = [-0.9, 0.35, 0.25, -0.7, 0.6, 0.3, 0.9, 0.3, 0.3, 0.75, 0.55, 0.2, -0.9, 0.3, 0.3, 0, -0.1, 1, 1];
const DOWN: Stance = [-0.12, -0.25, 0.95, 0.12, -0.45, 0.9, 0.18, -0.3, 0.93, -0.12, -0.42, 0.9, 0, -0.45, 0.9, 0, 0.42, 1, 1];
/** Overhead, forward, buried. */
export const CHOP: readonly Stance[] = [
  [-0.42, 0.72, 0.4, 0.14, 0.75, -0.45, 0.45, 0.55, 0.6, -0.4, 0.75, 0, 0.12, 0.55, -0.83, -0.18, -0.2, 1, 1],
  [-0.25, 0.3, 0.92, 0.08, 0.35, 0.9, 0.3, 0.2, 0.93, -0.2, 0.3, 0.9, 0, 0.7, 0.72, 0, 0.1, 1, 1],
  DOWN,
];
/** A flat cut from the sword side across the body. */
export const ACROSS: readonly Stance[] = [
  [-0.94, 0.1, -0.2, -0.72, 0.35, 0.1, 0.55, -0.6, 0.4, -0.2, -0.2, 0.9, -0.75, 0.45, -0.5, -0.75, -0.04, 1, 0.7],
  [-0.4, -0.05, 0.92, 0.1, -0.02, 1, 0.6, -0.5, 0.4, -0.1, -0.2, 0.9, 0.05, 0.05, 1, 0, 0.14, 1, 0.7],
  [0.3, -0.12, 0.93, 0.8, -0.05, 0.5, 0.8, -0.5, -0.1, 0.4, -0.5, 0.6, 0.96, -0.12, 0.1, 0.7, 0.16, 1, 0.7],
];
export const BACK: readonly Stance[] = [ACROSS[2], ACROSS[1], ACROSS[0]];
export const THRUST: readonly Stance[] = [
  [-0.7, -0.4, -0.55, -0.1, 0.1, 0.95, 0.3, -0.2, 0.9, -0.5, 0, 0.85, 0.05, 0.05, 1, -0.6, -0.06, 1, 1],
  [-0.4, -0.2, 0.7, 0, 0, 1, 0.3, -0.2, 0.9, 0, 0, 1, 0.02, 0, 1, 0.1, 0.15, 1, 1],
  [-0.15, -0.05, 1, 0.05, 0, 1, 0.3, -0.15, 0.95, 0.05, 0, 1, 0, -0.04, 1, 0.45, 0.3, 1, 1],
];
export const CUTS = [ACROSS, BACK, CHOP];

/** The feet and hips under each of those. */
export const ACROSS_FEET: readonly Step[] = [
  [-0.6, 0.11, -0.08, 0.14, 0.24, -0.19, -0.24],
  [0, 0.16, 0.12, 0.15, 0.16, -0.16, 0.22],
  [0.55, 0.19, 0.2, 0.17, -0.18, -0.1, 0.5],
];
export const BACK_FEET: readonly Step[] = [ACROSS_FEET[2], [0, 0.15, 0.12, 0.16, 0.26, -0.16, 0.16], [-0.6, 0.18, 0.2, 0.12, 0.52, -0.19, -0.2]];
export const CHOP_FEET: readonly Step[] = [
  [-0.25, 0.0, -0.1, 0.14, 0.18, -0.17, -0.26],
  [0.05, 0.14, 0.14, 0.16, 0.04, -0.15, 0.3],
  [0.2, 0.32, 0.26, 0.18, -0.32, -0.13, 0.6],
];
export const THRUST_FEET: readonly Step[] = [
  [-0.7, 0.14, -0.14, 0.12, 0.3, -0.2, -0.3],
  [-0.1, 0.18, 0.14, 0.13, 0.5, -0.19, -0.32],
  [0.3, 0.24, 0.32, 0.13, 0.68, -0.18, -0.34],
];

const LINKS = [['RightArm', 'RightForeArm'], ['RightForeArm', 'RightHand'], ['LeftArm', 'LeftForeArm'], ['LeftForeArm', 'LeftHand']];
const UP = new THREE.Vector3(0, 1, 0),
  FORWARD = new THREE.Vector3(0, 0, 1),
  ZERO = new THREE.Vector3();

export interface Hold {
  /** Where along the handle the other hand goes when both are used (blade side positive). */
  off?: number;
  /** The bow's own way: held in the left hand, its string drawn by the right. */
  bow?: boolean;
  /** It has weight and an edge: it is lifted clear of the head on its way to the shoulder, and does not roll in the hands. */
  heavy?: boolean;
  /** Keep the old wrist-held way, for things modelled across the hand. */
  loose?: boolean;
}
/** Up in front of the shoulder, clear of the face: on the way from a blow to the shoulder it is carried on. */
const LIFTED: Stance = [-0.55, -0.5, 0.6, 0.02, 0.7, 0.6, 0.35, -0.65, 0.5, -0.4, 0.25, 0.8, -0.3, 0.94, 0.2, 0.05, 0.06, 1, 0.5];
const F = new THREE.Vector3(),
  AT = new THREE.Vector3(),
  POLE = new THREE.Vector3();

export class SwordBody {
  private bones: THREE.Object3D[];
  private ends: THREE.Object3D[];
  /** The back, lowest first; then the neck and the head. */
  private back: THREE.Object3D[];
  private touched: THREE.Object3D[];
  private rest: THREE.Quaternion[];
  private now = Float32Array.from(REST);
  private applied = false;
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private m = new THREE.Matrix4();
  private e = new THREE.Euler();
  private q = new THREE.Quaternion();
  private parent = new THREE.Quaternion();
  private body = new THREE.Quaternion();
  private up = new THREE.Vector3();
  private right?: Hand;
  private left?: Hand;
  readonly legs?: Legs;
  private from = Float32Array.from(REST);
  private edge = new THREE.Vector3(0, 1, 0);
  private was = new THREE.Vector3();
  /** What a heavy one is doing, for its edge: carried, wound up, cutting, or staying where it bit. */
  private doing: 'carried' | 'wound' | 'cutting' | 'bitten' = 'carried';
  /** Where its back will be as the blow begins. */
  private first = new THREE.Vector3();
  private round = new THREE.Quaternion();
  /** Seconds since the last pose, for how fast the blade goes. */
  private dt = 0;
  /** The whole body turned about, in radians: a spin. */
  spin = 0;
  /** The back thrown over by a blow: forward, and to the side. */
  readonly reel = { x: 0, z: 0 };
  /** How far a bow is drawn, 0–1. */
  draw = 0;

  constructor(
    private group: THREE.Object3D,
    model: THREE.Object3D,
    /** Modelled along +Z from the grip. */
    readonly weapon: THREE.Object3D,
    private hold: Hold = {}
  ) {
    const bone = (n: string) => model.getObjectByName('mixamorig' + n)!;
    this.bones = LINKS.map((l) => bone(l[0]));
    this.ends = LINKS.map((l) => bone(l[1]));
    this.back = ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head'].map(bone);
    this.touched = [...this.back, ...this.bones];
    this.rest = this.touched.map(() => new THREE.Quaternion());
    if (!hold.loose) {
      this.right = new Hand(model, 'Right');
      this.left = new Hand(model, 'Left');
      this.legs = new Legs(group, model);
    }
    group.add(weapon);
  }

  /** Give the bones back before the mixer samples: it skips values it believes unchanged. */
  restore(): void {
    this.right?.restore();
    this.left?.restore();
    if (this.applied) this.touched.forEach((b, i) => b.quaternion.copy(this.rest[i]));
    this.applied = false;
    this.legs?.restore();
  }
  /** Ease toward a held stance. */
  toward(s: Stance, rate: number, dt: number, step?: Step, bitten = false): void {
    this.dt = dt;
    this.doing = bitten ? 'bitten' : 'carried';
    if (step) this.legs?.toward(step, rate, dt);
    const k = 1 - Math.exp(-rate * dt);
    for (let i = 0; i < 19; i++) this.now[i] += (s[i] - this.now[i]) * k;
  }
  /** Back to how it is carried. A heavy one goes up in front first: the short way is through the head. */
  settle(rest: Stance, rate: number, dt: number, step?: Step): void {
    const [x, y, z] = [this.now[12], this.now[13], this.now[14]],
      l = Math.hypot(x, y, z) || 1;
    if (this.hold.heavy && y / l < 0.78 && z / l > -0.3) this.toward(LIFTED, 13, dt, step);
    else this.toward(rest, rate, dt, step);
  }
  /** Remember how the body is, to wind up from there. */
  brace(): void {
    this.from.set(this.now);
    this.legs?.brace();
  }
  /** The wind-up: `u` of the way from there to the first pose of a blow. */
  gather(keys: readonly Stance[], u: number, dt: number, steps?: readonly Step[]): void {
    this.dt = dt;
    this.doing = 'wound';
    const [a, b, c] = keys;
    this.first.set(3 * a[12] - 4 * b[12] + c[12], 3 * a[13] - 4 * b[13] + c[13], 3 * a[14] - 4 * b[14] + c[14]).normalize();
    for (let j = 0; j < 19; j++) this.now[j] = this.from[j] + (keys[0][j] - this.from[j]) * u;
    if (steps) this.legs?.gather(steps[0], u, dt);
  }
  /** A cut at `u` of its way, 0 → 1 and a little past: one smooth arc through its three poses. */
  cut(keys: readonly Stance[], u: number, dt = 0, steps?: readonly Step[]): void {
    this.dt = dt;
    this.doing = 'cutting';
    const v = Math.min(1.12, Math.max(0, u)),
      a = (1 - v) * (1 - 2 * v),
      b = 4 * v * (1 - v),
      c = v * (2 * v - 1);
    for (let j = 0; j < 17; j++) this.now[j] = keys[0][j] * a + keys[1][j] * b + keys[2][j] * c;
    this.now[17] = this.now[18] = 1;
    const w = Math.min(1, v) * 2,
      i = Math.min(1, Math.floor(w));
    for (let j = 17; j < 19; j++) this.now[j] = keys[i][j] + (keys[i + 1][j] - keys[i][j]) * (w - i);
    if (steps) this.legs?.through(steps, a, b, c, dt);
  }
  private turn(bone: THREE.Object3D): void {
    // Rotate a bone by `q`, given in body space.
    bone.parent!.getWorldQuaternion(this.parent);
    this.parent.premultiply(this.q.copy(this.body).invert());
    this.q.setFromEuler(this.e);
    bone.quaternion.premultiply(this.parent).premultiply(this.q).premultiply(this.parent.invert());
  }
  /** After the mixer has posed the legs and breath. */
  apply(): void {
    this.touched.forEach((b, i) => this.rest[i].copy(b.quaternion));
    this.applied = true;
    this.group.getWorldQuaternion(this.body).multiply(this.round.setFromAxisAngle(UP, this.spin));
    const n = this.now;
    this.legs?.apply(this.body);
    // the hips have done some of the turning; the back shares the rest, and the eyes stay on whoever it is
    const twist = n[15] - (this.legs?.yaw ?? 0);
    this.e.set(n[16] / 3 + this.reel.x, twist / 3, this.reel.z, 'YXZ');
    for (let i = 0; i < 3; i++) this.turn(this.back[i]);
    this.e.set(-n[16] * 0.35, -n[15] * 0.4, 0, 'YXZ');
    for (let i = 3; i < 5; i++) this.turn(this.back[i]);
    this.right?.begin();
    this.left?.begin();
    this.bones.forEach((bone, i) => {
      bone.parent!.getWorldQuaternion(this.parent).invert();
      this.b.set(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]).normalize().applyQuaternion(this.body).applyQuaternion(this.parent);
      this.a.copy(this.ends[i].position).normalize().applyQuaternion(bone.quaternion);
      this.q.setFromUnitVectors(this.a, this.b).multiply(bone.quaternion);
      bone.quaternion.slerp(this.q, n[i < 2 ? 17 : 18]);
    });
    const w = this.weapon;
    this.b.set(n[12], n[13], n[14]).normalize();
    if (!this.right || !this.left) {
      this.group.worldToLocal(this.ends[1].getWorldPosition(this.a));
      w.position.copy(this.a);
      w.quaternion.setFromRotationMatrix(this.m.lookAt(this.b, ZERO, UP)).premultiply(this.round);
      return;
    }
    const { bow, off } = this.hold,
      lead = bow ? this.left : this.right,
      other = bow ? this.right : this.left;
    if (bow) {
      // limbs along +Z, the back of the bow (+Y) toward whoever is aimed at
      F.set(0, 0, 1).addScaledVector(this.b, -this.b.z).normalize();
      w.quaternion.setFromRotationMatrix(this.m.makeBasis(this.a.crossVectors(F, this.b), F, this.b));
      w.quaternion.premultiply(this.round);
    } else {
      // The edge goes first: its back is turned to wherever the blade has just come from.
      F.copy(this.b).applyQuaternion(this.round);
      AT.copy(this.was).sub(F);
      this.was.copy(F);
      const fast = this.dt > 0 ? AT.length() / this.dt : 0;
      if (this.hold.heavy && this.doing !== 'cutting') {
        // turned to the blow before it falls, left as it fell, and carried edge foremost
        if (this.doing === 'wound') this.edge.lerp(POLE.copy(this.first).applyQuaternion(this.round), Math.min(1, this.dt * 16));
        else if (this.doing === 'carried') this.edge.lerp(POLE.set(0, F.z, -F.y), Math.min(1, this.dt * 9));
      } else if (fast > 3) this.edge.lerp(AT.normalize(), Math.min(1, this.dt * 30));
      else this.edge.lerp(Math.abs(F.y) > 0.97 ? POLE.copy(FORWARD).applyQuaternion(this.round) : UP, Math.min(1, this.dt * 8));
      if (POLE.crossVectors(this.edge, F).lengthSq() < 0.02) this.edge.copy(Math.abs(F.y) > 0.9 ? FORWARD : UP);
      w.quaternion.setFromRotationMatrix(this.m.lookAt(F, ZERO, this.edge));
    }
    this.b.applyQuaternion(this.body);
    this.up.copy(UP).applyQuaternion(this.body);
    lead.grip(this.b, this.up);
    lead.curl(1);
    w.position.copy(this.group.worldToLocal(lead.middle(this.a)));
    const both = bow ? this.draw : off === undefined ? 0 : THREE.MathUtils.smoothstep(n[18], 0.75, 1);
    if (both < 0.02) return;
    w.updateWorldMatrix(true, false);
    if (bow) AT.set(0, -0.17 - 0.42 * this.draw, 0);
    else AT.set(0, 0, off!);
    w.localToWorld(AT);
    POLE.set(bow ? -0.75 : 0.65, bow ? 0.15 : -0.9, -0.35).applyQuaternion(this.body);
    const along = this.b;
    other.reach(AT, POLE, both, () => other.grip(along, this.up, both));
    other.curl(bow ? 0.8 * both : both);
  }
}

/** A curved blade with a brass hilt, along +Z. */
export function forgeSword(length = 1.35, width = 0.075): THREE.Group {
  const s = new THREE.Shape();
  s.moveTo(0.1, -width / 2);
  s.quadraticCurveTo(length * 0.6, -width * 0.9, length, width * 1.6);
  s.quadraticCurveTo(length * 0.6, width * 0.4, 0.1, width / 2);
  const blade = new THREE.Mesh(
    new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.009, bevelSegments: 1, curveSegments: 14 }).rotateY(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xb4bcc8, metalness: 0.9, roughness: 0.42, emissive: 0x6a8cb0, emissiveIntensity: 0.12 })
  );
  const brass = new THREE.MeshStandardMaterial({ color: 0xc98f3c, metalness: 1, roughness: 0.32 });
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.025, 16).rotateX(Math.PI / 2).translate(0, 0, 0.09), brass);
  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.026, 0.3, 8).rotateX(Math.PI / 2).translate(0, 0, -0.06),
    new THREE.MeshStandardMaterial({ color: 0x5a1a16, roughness: 0.8 })
  );
  const g = new THREE.Group();
  g.add(blade, hilt, grip);
  for (const m of g.children) m.castShadow = true;
  return g;
}

export function disposeMeshes(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    (o.material as THREE.Material).dispose();
  });
}

const SAMPLES = 12,
  BETWEEN = 5,
  ROWS = (SAMPLES - 1) * BETWEEN + 1;
/** The light left along the way a blade has really gone: a ribbon in the world, from the middle of the blade to its point. */
export class BladeTrail {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** Root and tip of the last few frames, newest first, and how long ago each was. */
  private held = new Float32Array(SAMPLES * 7);
  private count = 0;
  private a = new THREE.Vector3();
  constructor(
    private owner: THREE.Object3D,
    private weapon: THREE.Object3D,
    colour: number,
    /** Along the weapon, from where to where; and how far the ribbon stands out sideways, for a thrust. */
    private span: [number, number],
    private life = 0.17
  ) {
    const g = new THREE.BufferGeometry(),
      side = new Float32Array(ROWS * 2),
      ix: number[] = [];
    for (let i = 0; i < ROWS; i++) {
      side[i * 2 + 1] = 1;
      if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    }
    for (const [name, size] of [['position', 3], ['age', 1]] as const) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(ROWS * 2 * size), size).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('side', new THREE.BufferAttribute(side, 1));
    g.setIndex(ix);
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { c: { value: new THREE.Color(colour) } },
        vertexShader: `attribute float age; attribute float side; varying float a; varying float s;
          void main(){ a=age; s=side; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
        fragmentShader: `varying float a; varying float s; uniform vec3 c;
          void main(){
            float left=1.-clamp(a,0.,1.), streak=.72+.28*sin(s*46.+sin(s*17.)*3.);
            float edge=smoothstep(.0,.96,s)*smoothstep(1.,.985,s);
            float v=left*left*(pow(edge,3.)+edge*.26*streak);
            gl_FragColor=vec4(mix(c,vec3(1.),pow(edge,5.)*left*.85)*v,v);
          }`,
      })
    );
    this.mesh.name = 'Trail';
    this.mesh.frustumCulled = this.mesh.visible = false;
  }
  /** Once a frame, after the weapon has moved. */
  update(dt: number, cutting: boolean, thrust = false): void {
    const h = this.held;
    for (let i = 0; i < this.count; i++) h[i * 7 + 6] += dt;
    while (this.count && h[(this.count - 1) * 7 + 6] > this.life) this.count--;
    if (cutting && dt > 0) {
      h.copyWithin(7, 0, (SAMPLES - 1) * 7);
      this.weapon.updateWorldMatrix(true, false);
      const [from, to] = this.span;
      this.weapon.localToWorld(this.a.set(0, thrust ? 0.09 : 0, thrust ? to : from)).toArray(h, 0);
      this.weapon.localToWorld(this.a.set(0, thrust ? -0.09 : 0, to)).toArray(h, 3);
      h[6] = 0;
      this.count = Math.min(SAMPLES, this.count + 1);
    }
    this.mesh.visible = this.count > 1;
    if (!this.mesh.visible) return;
    if (!this.mesh.parent) this.scene()?.add(this.mesh);
    const at = this.mesh.geometry.attributes.position as THREE.BufferAttribute,
      age = this.mesh.geometry.attributes.age as THREE.BufferAttribute,
      last = this.count - 1;
    for (let r = 0; r < ROWS; r++) {
      const u = Math.min(last, r / BETWEEN),
        i = Math.min(last - 1, Math.floor(u)),
        f = u - i,
        // a smooth curve through the frames, however few they were
        p0 = Math.max(0, i - 1) * 7,
        p1 = i * 7,
        p2 = (i + 1) * 7,
        p3 = Math.min(last, i + 2) * 7;
      for (let k = 0; k < 6; k++) {
        const b = h[p1 + k],
          c = h[p2 + k],
          m = (c - h[p0 + k]) / 2,
          n = (h[p3 + k] - b) / 2;
        at.array[r * 6 + k] = b + f * (m + f * (3 * (c - b) - 2 * m - n + f * (2 * (b - c) + m + n)));
      }
      age.array[r * 2] = age.array[r * 2 + 1] = u >= last ? 1 : (h[p1 + 6] + (h[p2 + 6] - h[p1 + 6]) * f) / this.life;
    }
    at.needsUpdate = age.needsUpdate = true;
  }
  /** The world, so that the ribbon stays behind when its owner moves on. */
  private scene(): THREE.Object3D | null {
    let o = this.owner;
    while (o.parent) o = o.parent;
    return o === this.owner ? null : o;
  }
  clear(): void {
    this.count = 0;
    this.mesh.visible = false;
  }
  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

/** The light a fast blade leaves behind: one crescent, brightest at the edge. */
export class SlashArc {
  readonly mesh: THREE.Mesh<THREE.RingGeometry, THREE.ShaderMaterial>;
  constructor(parent: THREE.Object3D, colour: number) {
    this.mesh = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 1, 64, 4).rotateX(-Math.PI / 2),
      new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { u: { value: 0 }, c: { value: new THREE.Color(colour) } },
        vertexShader: `varying vec2 p; void main(){ p=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `varying vec2 p; uniform float u; uniform vec3 c;
          void main(){
            float a=atan(p.x,p.y), r=length(p), head=mix(-1.9,1.75,min(1.,u*2.4));
            float tail=smoothstep(head-2.3,head,a)*step(a,head)*step(-1.9,a);
            float edge=smoothstep(.45,.97,r)*smoothstep(1.,.975,r);
            float v=tail*(pow(edge,2.5)*1.5+.10*smoothstep(.35,.9,r))*(1.-smoothstep(.35,.85,u));
            gl_FragColor=vec4(mix(c,vec3(1.),pow(edge,6.)*tail)*v,v);
          }`,
      })
    );
    this.mesh.name = 'Slash';
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
  }
  /** `kind` 0 cuts right to left, 1 back again, 2 falls from overhead. */
  show(u: number, kind: number, reach: number, y: number): void {
    const m = this.mesh;
    m.visible = u > 0 && u < 0.85;
    m.material.uniforms.u.value = u;
    m.position.set(0, y, 0);
    m.scale.set(kind === 1 ? -reach : reach, reach, reach);
    m.rotation.set(0, 0, kind === 2 ? -Math.PI / 2 : kind === 1 ? 0.16 : -0.16);
  }
  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
