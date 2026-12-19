import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Combine the painted pieces that move together, keeping one draw per joint. */
class PaintedParts {
  private parts: THREE.BufferGeometry[] = [];

  private paint(g: THREE.BufferGeometry, colour: number): void {
    const c = new THREE.Color(colour);
    const count = g.attributes.position.count;
    const colours = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) c.toArray(colours, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    this.parts.push(g);
  }

  oval(x: number, y: number, z: number, w: number, h: number, d: number, colour: number, tilt = 0): void {
    const shape = new THREE.SphereGeometry(1, 16, 10);
    shape.scale(w, h, d).rotateZ(tilt).translate(x, y, z);
    this.paint(shape, colour);
  }

  flare(base: number, top: number, lo: number, hi: number, d: number, colour: number): void {
    const shape = new THREE.CylinderGeometry(hi, lo, top - base, 24);
    shape.scale(1, 1, d).translate(0, (base + top) / 2, 0);
    this.paint(shape, colour);
  }

  mesh(): THREE.Mesh {
    const geometry = mergeGeometries(this.parts);
    for (const part of this.parts) part.dispose();
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.69 }));
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }
}

/** The village women and the lost child track the traveller, nod and greet.
 * Hair stays separate because the time puzzle rewinds the potter's age. */
export class Villager extends THREE.Group {
  private face = new THREE.Group();
  private arms: THREE.Group[] = [];
  private hairDye: THREE.MeshStandardMaterial;
  private attention = 0;

  constructor(sari: number, skin: number, hair: number, height: number) {
    super();
    const gold = 0xffc870,
      henna = 0x9f3b29,
      lash = 0x241929;
    const child = height < 1.2;
    const dress = new PaintedParts();
    const shadow = new THREE.Color(sari).multiplyScalar(0.49).getHex();
    const light = new THREE.Color(sari).lerp(new THREE.Color(0xffd08c), 0.21).getHex();
    dress.flare(0.043, 0.455, 0.183, 0.104, 0.8, sari);
    dress.flare(0.062, 0.082, 0.183, 0.18, 0.83, gold);
    dress.flare(0.092, 0.101, 0.178, 0.176, 0.82, shadow);
    dress.flare(0.445, 0.684, 0.103, 0.134, 0.81, shadow);
    dress.oval(0, 0.695, 0, 0.151, 0.077, 0.094, sari);
    dress.oval(0, 0.763, 0, 0.058, 0.088, 0.051, skin);
    dress.oval(0.012, 0.605, 0.08, 0.045, 0.205, 0.028, light, -0.63);
    dress.oval(-0.021, 0.603, 0.096, 0.008, 0.178, 0.009, gold, -0.63);
    dress.oval(0.06, 0.69, 0.113, 0.017, 0.021, 0.01, gold);
    dress.flare(0.456, 0.475, 0.118, 0.115, 0.87, gold);
    const face = new PaintedParts();
    face.oval(0, 0, 0, 0.114, 0.13, 0.108, skin);
    face.oval(0, -0.039, 0.104, 0.011, 0.013, 0.012, skin);
    face.oval(0, -0.065, 0.092, 0.029, 0.006, 0.004, henna);
    face.oval(0, 0.022, 0.109, 0.009, 0.012, 0.005, henna);
    for (const side of [-1, 1]) {
      dress.oval(0.072 * side, 0.03, 0.022, 0.046, 0.029, 0.08, 0x59271a);
      face.oval(0.044 * side, -0.011, 0.097, 0.023, 0.014, 0.011, lash);
      face.oval(0.04 * side, -0.006, 0.108, 0.006, 0.005, 0.004, 0xffedba);
      face.oval(0.044 * side, 0.014, 0.096, 0.026, 0.004, 0.007, lash, -0.15 * side);
      face.oval(0.112 * side, -0.017, 0, 0.021, 0.03, 0.02, skin);
      face.oval(0.116 * side, -0.053, 0.004, 0.013, 0.021, 0.012, gold);
      const shoulder = new THREE.Group();
      shoulder.position.set(0.137 * side, 0.7, 0);
      const arm = new PaintedParts();
      arm.oval(0, -0.054, 0, 0.046, 0.088, 0.046, sari);
      arm.flare(-0.127, -0.115, 0.039, 0.042, 1, gold);
      arm.oval(0, -0.179, 0.018, 0.031, 0.107, 0.031, skin);
      arm.oval(0, -0.252, 0.035, 0.036, 0.026, 0.04, skin);
      arm.oval(0, -0.219, 0.031, 0.033, 0.009, 0.034, gold);
      shoulder.add(arm.mesh());
      this.arms.push(shoulder);
    }
    this.hairDye = new THREE.MeshStandardMaterial({ color: hair, roughness: 0.76 });
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), this.hairDye);
    cap.scale.set(0.123, 0.104, 0.115);
    cap.position.set(0, 0.056, -0.026);
    const knot = cap.clone();
    knot.scale.set(0.075, 0.074, 0.065);
    knot.position.set(0, 0.059, -0.132);
    this.face.position.y = 0.844;
    this.face.add(face.mesh(), cap, knot);
    if (child) this.face.scale.setScalar(1.17);
    const figure = new THREE.Group();
    figure.add(dress.mesh(), this.face, ...this.arms);
    figure.scale.setScalar(height);
    this.add(figure);
  }

  setAge(young: number): void {
    this.hairDye.color.setHex(young > 0.3 ? 0x1c1917 : 0xd6d3d1);
    this.scale.y = 1 + young * 0.08;
  }

  animate(dt: number, t: number, player: THREE.Vector3, walking = false): void {
    if (!this.visible) return;
    const dx = player.x - this.position.x,
      dz = player.z - this.position.z;
    const angle = Math.atan2(dx, dz) - this.rotation.y;
    const yaw = Math.atan2(Math.sin(angle), Math.cos(angle));
    const greeting = !walking && Math.abs(yaw) < 1.6 && dx * dx + dz * dz < 19;
    this.attention = THREE.MathUtils.damp(this.attention, greeting ? 1 : 0, 5, dt);
    this.face.rotation.y = THREE.MathUtils.damp(
      this.face.rotation.y,
      THREE.MathUtils.clamp(yaw, -0.69, 0.69) * this.attention,
      8,
      dt
    );
    this.face.rotation.x = 0.058 * Math.sin(t * 2.2) - 0.095 * this.attention;
    const stride = walking ? 0.68 * Math.sin(t * 6) : 0.06 * Math.sin(t * 2.8);
    this.arms[0].rotation.set(-0.14 + stride, -0.04, -0.1 - this.attention * (1.98 + 0.2 * Math.sin(t * 5)));
    this.arms[1].rotation.set(-0.18 - stride, 0.04, 0.1);
  }
}
