import * as THREE from 'three';

/** One player's motorbike: rides ground, walls and water, and folds its wheels flat to fly. Faces +Z, wheels at y = 0. */
export class Motorbike {
  readonly group = new THREE.Group();
  /** Turned by speed, pitch and lean, about the wheels. */
  private body = new THREE.Group();
  private fork = new THREE.Group();
  private wheels: THREE.Group[] = [];
  private hubs: THREE.Group[] = [];
  private glow: THREE.MeshBasicMaterial;
  private jets: THREE.Mesh[] = [];
  readonly bars = [new THREE.Object3D(), new THREE.Object3D()];
  private lean = 0;
  private yaw?: number;
  private open = 0;
  private spun = 0;

  constructor(colour: string) {
    const paint = new THREE.MeshStandardMaterial({ color: colour, metalness: 0.55, roughness: 0.22 }),
      dark = new THREE.MeshStandardMaterial({ color: 0x15161c, metalness: 0.4, roughness: 0.5 }),
      steel = new THREE.MeshStandardMaterial({ color: 0xb8c0cc, metalness: 1, roughness: 0.22 }),
      seat = new THREE.MeshStandardMaterial({ color: 0x2a1c18, roughness: 0.85 });
    this.glow = new THREE.MeshBasicMaterial({ color: colour, toneMapped: false });
    const add = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
      const o = new THREE.Mesh(g, m);
      o.position.set(x, y, z);
      o.castShadow = m !== this.glow;
      to.add(o);
      return o;
    };
    const tube = (to: THREE.Object3D, pts: [number, number, number][], r: number, m: THREE.Material) =>
      add(to, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 24, r, 8), m);
    this.group.add(this.body);
    this.body.rotation.order = 'YXZ';
    const wheel = (to: THREE.Object3D, z: number, y: number, wide: number) => {
      const pivot = new THREE.Group(),
        w = new THREE.Group();
      pivot.position.set(0, y, z);
      pivot.add(w);
      to.add(pivot);
      add(w, new THREE.TorusGeometry(0.27, wide, 12, 36).rotateY(Math.PI / 2), dark);
      add(w, new THREE.TorusGeometry(0.2, 0.014, 6, 36).rotateY(Math.PI / 2), this.glow, wide * 0.75);
      add(w, new THREE.TorusGeometry(0.2, 0.014, 6, 36).rotateY(Math.PI / 2), this.glow, -wide * 0.75);
      add(w, new THREE.CylinderGeometry(0.05, 0.05, wide * 2.3, 14).rotateZ(Math.PI / 2), steel);
      for (let i = 0; i < 5; i++) add(w, new THREE.BoxGeometry(0.03, 0.42, 0.045).rotateX((i * Math.PI) / 5), steel);
      this.wheels.push(w);
      this.hubs.push(pivot);
    };
    // frame, engine, tank, seat
    wheel(this.body, -0.62, 0.35, 0.095);
    tube(this.body, [[0, 0.35, -0.62], [0, 0.42, -0.25], [0, 0.5, 0.1], [0, 0.84, 0.42]], 0.035, dark);
    for (const s of [-1, 1]) {
      tube(this.body, [[s * 0.11, 0.35, -0.62], [s * 0.12, 0.42, -0.2], [s * 0.1, 0.36, 0.12]], 0.024, steel);
      tube(this.body, [[s * 0.12, 0.34, 0.16], [s * 0.18, 0.24, 0], [s * 0.19, 0.27, -0.4], [s * 0.2, 0.42, -0.86]], 0.034, steel);
      add(this.body, new THREE.BoxGeometry(0.16, 0.03, 0.07), dark, s * 0.22, 0.34, -0.08);
      const jet = add(this.body, new THREE.ConeGeometry(0.05, 0.5, 10, 1, true).rotateX(-Math.PI / 2), this.glow, s * 0.2, 0.44, -1.12);
      this.jets.push(jet);
      // the side fins open like wings when it flies
    }
    add(this.body, new THREE.CylinderGeometry(0.13, 0.15, 0.3, 14).rotateX(0.35), steel, 0, 0.44, 0.08);
    for (let i = 0; i < 5; i++) add(this.body, new THREE.CylinderGeometry(0.165, 0.165, 0.012, 16).rotateX(0.35), dark, 0, 0.36 + i * 0.045, 0.05 + i * 0.016);
    add(this.body, new THREE.SphereGeometry(0.19, 22, 16).scale(0.85, 0.72, 1.6), paint, 0, 0.76, 0.16);
    add(this.body, new THREE.SphereGeometry(0.17, 20, 12).scale(0.95, 0.36, 1.9), seat, 0, 0.74, -0.24);
    add(this.body, new THREE.SphereGeometry(0.15, 18, 12).scale(0.85, 0.7, 1.7), paint, 0, 0.78, -0.62);
    add(this.body, new THREE.BoxGeometry(0.16, 0.035, 0.03), this.glow, 0, 0.8, -0.87);
    // fork, bars, lamp
    this.fork.position.set(0, 0.84, 0.42);
    this.body.add(this.fork);
    wheel(this.fork, 0.3, -0.49, 0.075);
    for (const s of [-1, 1]) {
      tube(this.fork, [[s * 0.105, -0.49, 0.3], [s * 0.1, -0.1, 0.1], [s * 0.09, 0.12, -0.01]], 0.022, steel);
      tube(this.fork, [[0, 0.12, 0], [s * 0.18, 0.17, -0.02], [s * 0.33, 0.15, -0.1]], 0.016, steel);
      add(this.fork, new THREE.CylinderGeometry(0.021, 0.021, 0.13, 10).rotateZ(Math.PI / 2).rotateY(s * 0.32), dark, s * 0.33, 0.15, -0.1);
      this.bars[s > 0 ? 0 : 1].position.set(s * 0.33, 0.15, -0.1);
      this.fork.add(this.bars[s > 0 ? 0 : 1]);
    }
    add(this.fork, new THREE.SphereGeometry(0.1, 18, 12).scale(1, 1, 0.7), paint, 0, 0.06, 0.12);
    add(this.fork, new THREE.CircleGeometry(0.075, 20), new THREE.MeshBasicMaterial({ color: 0xfff6d8, toneMapped: false }), 0, 0.06, 0.195);
    add(this.fork, new THREE.SphereGeometry(0.29, 20, 8, 0, Math.PI, 0, 0.9).scale(0.34, 1, 1).rotateX(-0.2), paint, 0, -0.42, 0.3);
  }

  /** `pitch`: nose above level. `spin`: heading on a wall. */
  pose(dt: number, t: number, speed: number, pitch: number, spin: number, fly: boolean, ridden: boolean): void {
    const y = this.group.rotation.y,
      d = Math.atan2(Math.sin(y - (this.yaw ?? y)), Math.cos(y - (this.yaw ?? y))) / Math.max(dt, 1e-3);
    this.yaw = y;
    this.lean = THREE.MathUtils.damp(this.lean, THREE.MathUtils.clamp(-d * Math.min(1, speed / 14) * 0.36, -0.8, 0.8), 7, dt);
    this.open = THREE.MathUtils.damp(this.open, +fly, 7, dt);
    this.body.rotation.set(-pitch, 0, 0);
    this.body.rotateY(spin);
    this.body.rotateZ(this.lean + (ridden ? 0 : 0.2));
    this.body.position.y = fly ? 0.12 * Math.sin(t * 2.3) : 0;
    this.fork.rotation.y = THREE.MathUtils.clamp(-this.lean * 0.5, -0.4, 0.4);
    this.spun += (speed / 0.36) * dt;
    this.wheels.forEach((w, i) => {
      w.rotation.x = this.spun;
      this.hubs[i].rotation.z = (this.open * Math.PI) / 2;
    });
    for (const j of this.jets) {
      const k = ridden ? (0.25 + Math.min(1, speed / 26) + this.open * 0.5) * (0.85 + 0.15 * Math.sin(t * 60)) : 0;
      j.visible = k > 0.3;
      j.scale.set(0.8 + 0.4 * this.open, 0.8 + 0.4 * this.open, k);
    }
  }
  /** The tilt a rider shares. */
  tilt(out: THREE.Quaternion): THREE.Quaternion {
    return out.copy(this.body.quaternion);
  }
  dispose(): void {
    this.group.traverse((o) => o instanceof THREE.Mesh && (o.geometry.dispose(), (o.material as THREE.Material).dispose()));
    this.group.removeFromParent();
  }
}
