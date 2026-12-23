import * as THREE from 'three';
import { Hand } from './Grip';

/** Full-body combat poses laid over the walk cycle, in body space: +Z ahead, −X the sword hand. */

/** Directions of right upper arm, right forearm, left upper arm, left forearm and blade, then
 * torso twist, torso lean, and how far each arm leaves the walk cycle (right, left). */
export type Stance = readonly number[];
export const REST: Stance = [-0.42, -0.88, 0.05, -0.12, -0.72, 0.62, 0.4, -0.9, 0.1, 0.1, -0.7, 0.6, -0.12, -0.32, 0.94, 0.12, 0.04, 0.85, 0];
export const GUARD: Stance = [-0.5, -0.5, 0.7, 0.3, 0.4, 0.86, 0.5, -0.45, 0.72, -0.34, 0.42, 0.84, 0.78, 0.62, 0.12, -0.2, 0.08, 1, 1];
export const BOW: Stance = [-0.75, -0.05, 0.6, 0.55, 0.15, 0.8, 0.45, -0.02, 0.9, 0.12, 0, 1, 0, 1, 0, 0.35, 0, 1, 1];
export const LOW: Stance = [-0.3, -0.95, 0.25, 0, -0.95, 0.3, 0.3, -0.95, 0.25, 0, -0.95, 0.3, -0.35, -0.75, 0.55, 0, 0.55, 1, 1];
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

const LINKS = [['RightArm', 'RightForeArm'], ['RightForeArm', 'RightHand'], ['LeftArm', 'LeftForeArm'], ['LeftForeArm', 'LeftHand']];
const UP = new THREE.Vector3(0, 1, 0),
  FORWARD = new THREE.Vector3(0, 0, 1),
  ZERO = new THREE.Vector3();

export interface Hold {
  /** Where along the handle the other hand goes when both are used (blade side positive). */
  off?: number;
  /** The bow's own way: held in the left hand, its string drawn by the right. */
  bow?: boolean;
  /** Keep the old wrist-held way, for things modelled across the hand. */
  loose?: boolean;
}
const F = new THREE.Vector3(),
  AT = new THREE.Vector3(),
  POLE = new THREE.Vector3();

export class SwordBody {
  private bones: THREE.Object3D[];
  private ends: THREE.Object3D[];
  private spine: THREE.Object3D;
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
    this.spine = bone('Spine1');
    this.touched = [this.spine, ...this.bones];
    this.rest = this.touched.map(() => new THREE.Quaternion());
    if (!hold.loose) {
      this.right = new Hand(model, 'Right');
      this.left = new Hand(model, 'Left');
    }
    group.add(weapon);
  }

  /** Give the bones back before the mixer samples: it skips values it believes unchanged. */
  restore(): void {
    this.right?.restore();
    this.left?.restore();
    if (this.applied) this.touched.forEach((b, i) => b.quaternion.copy(this.rest[i]));
    this.applied = false;
  }
  /** Ease toward a held stance. */
  toward(s: Stance, rate: number, dt: number): void {
    const k = 1 - Math.exp(-rate * dt);
    for (let i = 0; i < 19; i++) this.now[i] += (s[i] - this.now[i]) * k;
  }
  /** A cut at `u` of its way, 0 → 1. */
  cut(keys: readonly Stance[], u: number): void {
    const v = Math.min(1.999, Math.max(0, u) * 2),
      i = Math.floor(v);
    for (let j = 0; j < 19; j++) this.now[j] = keys[i][j] + (keys[i + 1][j] - keys[i][j]) * (v - i);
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
    this.group.getWorldQuaternion(this.body);
    const n = this.now;
    this.e.set(n[16], n[15], 0, 'YXZ');
    this.turn(this.spine);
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
      w.quaternion.setFromRotationMatrix(this.m.lookAt(this.b, ZERO, UP));
      return;
    }
    const { bow, off } = this.hold,
      lead = bow ? this.left : this.right,
      other = bow ? this.right : this.left;
    if (bow) {
      // limbs along +Z, the back of the bow (+Y) toward whoever is aimed at
      F.set(0, 0, 1).addScaledVector(this.b, -this.b.z).normalize();
      w.quaternion.setFromRotationMatrix(this.m.makeBasis(this.a.crossVectors(F, this.b), F, this.b));
    } else w.quaternion.setFromRotationMatrix(this.m.lookAt(this.b, ZERO, Math.abs(this.b.y) > 0.97 ? FORWARD : UP));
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
