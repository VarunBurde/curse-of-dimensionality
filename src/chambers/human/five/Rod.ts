import * as THREE from 'three';
import { ROD_START, rodAt, rodReady, shadowLength, type Dir5 } from '../../../core/FiveDirections';
import type { Floor } from '../HumanStage';
import { glowMat, mat } from '../WorldKit';

export const ROD_FOOT = new THREE.Vector3(0, 0, -9.8);
const RISE = 3.2, RUN = 4.2;
export const ROD_LENGTH = Math.hypot(RISE, RUN);
const HALF_WIDE = 0.8;

/** 5D III · a bronze ramp, part of whose length lies along W and V. Turned wholly into our space, it is a bridge. */
export class Rod {
  readonly group = new THREE.Group();
  /** Shared: how far it is still turned into W, into V, and aside. One player each. */
  readonly angles = { w: ROD_START.w, v: ROD_START.v, side: 0 };
  solid = false;
  readonly dir: Dir5 = [1, 0, 0, 0, 0];
  private body = new THREE.Group();
  private shadow: THREE.MeshStandardMaterial;
  private bronze: THREE.MeshStandardMaterial;
  private parts: THREE.Mesh[] = [];
  private aim = new THREE.Vector3();
  private x = new THREE.Vector3();
  private y = new THREE.Vector3();
  private m = new THREE.Matrix4();

  constructor(floors: Floor[]) {
    this.shadow = mat(0x9fd3ff, { transparent: true, opacity: 0.42, depthWrite: false, emissive: 0x2a5f8a, emissiveIntensity: 0.5 }) as THREE.MeshStandardMaterial;
    this.bronze = mat(0xb9853f, { metalness: 0.65, roughness: 0.38 }) as THREE.MeshStandardMaterial;
    // Unit length along +z, so scaling z is the length of its shadow
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2 * HALF_WIDE, 0.16, 1), this.shadow);
    plank.position.set(0, -0.08, 0.5);
    this.parts.push(plank);
    for (const x of [-HALF_WIDE, HALF_WIDE]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.24, 1), this.shadow);
      rail.position.set(x, 0, 0.5);
      this.parts.push(rail);
    }
    for (const p of this.parts) p.castShadow = p.receiveShadow = true;
    this.body.add(...this.parts);
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.2, 14), this.bronze);
    pin.rotation.z = Math.PI / 2;
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.7, 2.85, 48), glowMat(0xfde68a, 0.45));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    this.group.position.copy(ROD_FOOT);
    this.group.add(this.body, pin, ring);
    floors.push({
      rect: [ROD_FOOT.x - HALF_WIDE, ROD_FOOT.x + HALF_WIDE, ROD_FOOT.z - RUN - 0.3, ROD_FOOT.z],
      y: (_x, z) => Math.min(RISE, (RISE * (ROD_FOOT.z - z)) / RUN),
      on: () => this.solid,
    });
    this.reset(1);
  }

  reset(players: number): void {
    this.angles.w = ROD_START.w;
    this.angles.v = ROD_START.v;
    this.angles.side = players >= 3 ? ROD_START.side : 0;
    this.solid = false;
    this.update();
  }

  finish(): void {
    this.angles.w = this.angles.v = this.angles.side = 0;
    this.solid = true;
    this.update();
  }

  /** Metres of it that you can see. */
  length(): number {
    return shadowLength(this.dir, ROD_LENGTH);
  }

  ready(): boolean {
    return rodReady(this.dir);
  }

  update(): void {
    const d = rodAt(this.angles.w, this.angles.v, this.angles.side, this.dir);
    // Axis 0 of the rod's frame climbs to the terrace; axis 2 points to the right
    this.aim.set(d[2], (d[0] * RISE) / ROD_LENGTH, (-d[0] * RUN) / ROD_LENGTH);
    const len = Math.max(0.02, this.aim.length());
    this.aim.divideScalar(len);
    this.x.set(0, 1, 0).cross(this.aim).normalize();
    this.y.crossVectors(this.aim, this.x);
    this.body.quaternion.setFromRotationMatrix(this.m.makeBasis(this.x, this.y, this.aim));
    this.body.scale.set(1, 1, len * ROD_LENGTH);
    const look = this.solid ? this.bronze : this.shadow;
    if (this.parts[0].material !== look) for (const p of this.parts) p.material = look;
  }
}
