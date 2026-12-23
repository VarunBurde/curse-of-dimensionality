import * as THREE from 'three';
import { Hand } from './Grip';

const bamboo = 0xc99a52,
  red = 0x7a2a20,
  gold = 0xd8a040,
  hide = 0xe8d8b8;
const mesh = (g: THREE.BufferGeometry, color: number, rough = 0.6, metal = 0) => {
  const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
  o.castShadow = true;
  return o;
};
/** 0 bansuri, along −X from the mouth. 1 dholak, along X. 2 vīṇā, its neck along +X from the gourd. 3 śaṅkha, mouthpiece at the origin. */
function build(kind: number): THREE.Group {
  const g = new THREE.Group();
  if (kind === 0) {
    g.add(mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.66, 12).rotateZ(Math.PI / 2).translate(-0.25, 0, 0), bamboo));
    for (const x of [0.07, -0.02, -0.33, -0.57]) g.add(mesh(new THREE.CylinderGeometry(0.0145, 0.0145, 0.018, 12).rotateZ(Math.PI / 2).translate(x, 0, 0), red));
    for (let i = 0; i < 6; i++) g.add(mesh(new THREE.CircleGeometry(0.0045, 8).rotateX(-Math.PI / 2).translate(-0.17 - i * 0.05 - (i > 2 ? 0.03 : 0), 0.0128, 0), 0x1a100a));
    const tassel = mesh(new THREE.ConeGeometry(0.018, 0.12, 8).translate(-0.57, -0.08, 0), 0xe0a030);
    g.add(tassel);
  } else if (kind === 1) {
    const pts = [0.115, 0.15, 0.165, 0.15, 0.115].map((r, i) => new THREE.Vector2(r, -0.25 + i * 0.125));
    g.add(mesh(new THREE.LatheGeometry(pts, 24).rotateZ(Math.PI / 2), red));
    for (const s of [-1, 1]) {
      g.add(mesh(new THREE.CylinderGeometry(0.114, 0.114, 0.01, 24).rotateZ(Math.PI / 2).translate(s * 0.25, 0, 0), hide));
      g.add(mesh(new THREE.TorusGeometry(0.116, 0.011, 6, 24).rotateY(Math.PI / 2).translate(s * 0.245, 0, 0), gold, 0.4, 0.7));
      g.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.003, 18).rotateZ(Math.PI / 2).translate(s * 0.257, 0, 0), 0x1a1210));
    }
    for (let i = 0; i < 10; i++) {
      const rope = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([-0.24, 0, 0.24].map((x) => new THREE.Vector3(x, Math.cos(i * 0.628 + x) * (x ? 0.122 : 0.17), Math.sin(i * 0.628 + x) * (x ? 0.122 : 0.17)))), 8, 0.004, 4), hide);
      g.add(rope);
    }
    // the strap, up round the neck
    const strap = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.2, 0.12, 0], [-0.13, 0.42, -0.2], [0, 0.5, -0.3], [0.13, 0.42, -0.2], [0.2, 0.12, 0]].map((p) => new THREE.Vector3(...p))), 24, 0.011, 5), 0xc84a2a);
    strap.name = 'strap';
    g.add(strap);
  } else if (kind === 2) {
    g.add(mesh(new THREE.SphereGeometry(0.17, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.15, 0.95, 1).rotateX(-Math.PI / 2), 0x9a5a28, 0.35));
    g.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.012, 28).scale(1.15, 1, 1).rotateX(Math.PI / 2), 0xd9a860, 0.45));
    g.add(mesh(new THREE.BoxGeometry(0.72, 0.05, 0.035).translate(0.5, 0, -0.012), 0x6a3416, 0.4));
    for (let i = 0; i < 12; i++) g.add(mesh(new THREE.BoxGeometry(0.006, 0.05, 0.01).translate(0.24 + i * 0.045, 0, 0.012), gold, 0.3, 0.9));
    for (let i = 0; i < 4; i++) g.add(mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 0.98, 4).rotateZ(Math.PI / 2).translate(0.36, -0.014 + i * 0.0095, 0.026), 0xf4e8c8, 0.3, 0.8));
    for (const y of [-0.05, 0.05]) for (const x of [0.79, 0.84]) g.add(mesh(new THREE.CylinderGeometry(0.009, 0.013, 0.06, 7).translate(x, y, 0), 0x2a1410));
    g.add(mesh(new THREE.SphereGeometry(0.075, 16, 12).translate(0.7, 0, -0.1), 0xb8763a, 0.5));
    g.add(mesh(new THREE.TorusGeometry(0.045, 0.014, 6, 14, 4).translate(0.9, 0.01, 0), gold, 0.35, 0.8));
  } else {
    const spire = [0.012, 0.02, 0.045, 0.075, 0.085, 0.06, 0.03, 0.008].map((r, i) => new THREE.Vector2(r, i * 0.034));
    g.add(mesh(new THREE.LatheGeometry(spire, 20).rotateX(Math.PI / 2), 0xf6eee0, 0.25));
    for (let i = 0; i < 4; i++) g.add(mesh(new THREE.TorusGeometry([0.03, 0.055, 0.08, 0.084][i], 0.004, 5, 24).translate(0, 0, [0.045, 0.075, 0.115, 0.14][i]), 0xe0b0a0, 0.3));
    g.add(mesh(new THREE.TorusGeometry(0.014, 0.005, 6, 14), gold, 0.3, 0.9));
    const lip = mesh(new THREE.SphereGeometry(0.06, 14, 10, 0, 2.4).scale(0.6, 1, 1.5).translate(0.05, 0, 0.13), 0xf0a898, 0.3);
    (lip.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
    g.add(lip);
  }
  return g;
}

/** Someone playing: the instrument held where it belongs, and both hands on it, moving with the beat. */
export class Band {
  private items: (THREE.Group | undefined)[] = [];
  private right: Hand;
  private left: Hand;
  private head: THREE.Object3D;
  private hips: THREE.Object3D;
  private neck: THREE.Object3D;
  private neckRest = new THREE.Quaternion();
  private bent = false;
  private turn = new THREE.Quaternion();
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private f = new THREE.Vector3();
  private p = new THREE.Vector3();
  private up = new THREE.Vector3();
  private pole = new THREE.Vector3();
  private e = new THREE.Euler();
  private hit = [0, 0];

  constructor(
    private group: THREE.Object3D,
    model: THREE.Object3D
  ) {
    this.right = new Hand(model, 'Right');
    this.left = new Hand(model, 'Left');
    this.head = model.getObjectByName('mixamorigHead')!;
    this.neck = model.getObjectByName('mixamorigNeck')!;
    this.hips = model.getObjectByName('mixamorigHips')!;
  }
  restore(): void {
    this.right.restore();
    this.left.restore();
    if (this.bent) this.neck.quaternion.copy(this.neckRest);
    this.bent = false;
  }
  hide(): void {
    for (const i of this.items) if (i) i.visible = false;
  }
  private dir(out: THREE.Vector3, x: number, y: number, z: number): THREE.Vector3 {
    return out.set(x, y, z).applyQuaternion(this.turn);
  }

  /** `beat`: beats since the world began, with its fraction. `struck`: whether this beat has a note. */
  play(kind: number, beat: number, struck: boolean, t: number): void {
    this.items.forEach((i, k) => i && (i.visible = k === kind));
    const item = (this.items[kind] ??= this.make(kind)),
      n = Math.floor(beat),
      u = beat - n,
      { right, left, a, b, f, p, up, pole } = this;
    this.group.getWorldQuaternion(this.turn);
    // The head goes to the music: down to a flute, over a string.
    this.neckRest.copy(this.neck.quaternion);
    this.bent = true;
    this.e.set([0.1, 0.12, 0.2, -0.22][kind] + 0.04 * Math.sin(t * 2.6), [-0.12, 0, -0.18, 0][kind], [0.1, 0.05 * Math.sin(t * 5.2), 0.08, 0][kind]);
    this.neck.quaternion.multiply(new THREE.Quaternion().setFromEuler(this.e));
    right.begin();
    left.begin();
    this.dir(up, 0, 1, 0);
    const head = this.group.worldToLocal(this.head.getWorldPosition(new THREE.Vector3())),
      hips = this.group.worldToLocal(this.hips.getWorldPosition(new THREE.Vector3()));
    const at = (out: THREE.Vector3, x: number, y: number, z: number) => item.localToWorld(out.set(x, y, z));
    if (kind === 0) {
      item.position.set(head.x - 0.005, head.y + 0.035, head.z + 0.135);
      item.rotation.set(0, 0.16, 0.13 + 0.03 * Math.sin(t * 1.7));
      item.updateWorldMatrix(true, false);
      // toward the mouth: both thumbs that way
      const along = at(b, 1, 0, 0).sub(at(a, 0, 0, 0)).normalize().clone();
      left.reach(at(a, -0.215, 0, 0), this.dir(pole, 0.8, -0.8, 0.35), 1, () => left.grip(along, up, 1, 1.3));
      right.reach(at(a, -0.43, 0, 0), this.dir(pole, -0.75, -0.85, 0.1), 1, () => right.grip(along, up, 1, 1.3));
      left.curl(0.62, struck ? n % 3 : -1);
      right.curl(0.62, struck ? (n + 1) % 3 : -1);
    } else if (kind === 1) {
      item.position.set(0, hips.y + 0.03, hips.z + 0.27);
      item.getObjectByName('strap')!.scale.y = Math.max(0.5, (head.y - 0.07 - item.position.y) / 0.5);
      item.rotation.set(0.05 * Math.sin(t * 5), 0, 0.05);
      item.updateWorldMatrix(true, false);
      const who = n % 2,
        blow = struck ? Math.exp(-u * 5) : 0;
      this.hit[who] = blow;
      this.hit[1 - who] *= 0.8;
      for (const [s, hand] of [[1, left], [-1, right]] as const) {
        // off the skin before the beat, on it as the note sounds
        const off = 0.13 * (1 - this.hit[s > 0 ? 0 : 1]) + 0.012;
        hand.reach(at(a, s * (0.262 + off), 0.02 + off * 0.35, 0.01), this.dir(pole, s, -0.5, -0.75), 1, () => hand.flat(this.dir(f, -s * 0.12, -0.18, 1), this.dir(p, -s, -0.1, 0)));
        hand.curl(0.16);
      }
    } else if (kind === 2) {
      item.position.set(-0.19, hips.y + 0.15, hips.z + 0.27);
      item.rotation.set(-0.16, 0.05, 0.5);
      item.updateWorldMatrix(true, false);
      const along = at(b, 1, 0, 0).sub(at(a, 0, 0, 0)).normalize().clone(),
        // the left hand goes up and down the neck with the tune
        slide = 0.46 + 0.13 * Math.sin(n * 1.7) + 0.012 * Math.sin(t * 30) * (u < 0.6 ? 1 : 0);
      left.reach(at(a, slide, 0, 0.004), this.dir(pole, 0.8, -0.9, 0.1), 1, () => left.grip(b.copy(along).negate(), up, 1, 1.2));
      left.curl(0.7, struck ? n % 4 : -1);
      const pluck = struck ? 0.035 * Math.sin(Math.min(1, u * 2) * Math.PI) : 0;
      right.reach(at(a, 0.09, 0.03 - pluck, 0.055), this.dir(pole, -1, -0.2, -0.3), 1, () => {
        at(b, 0.55, -1, -0.12).sub(at(a, 0, 0, 0)).normalize();
        right.flat(f.copy(b), at(p, 0, 0, -1).sub(at(a, 0, 0, 0)).normalize());
      });
      right.curl(0.34 + pluck * 6);
    } else {
      item.position.set(head.x, head.y + 0.045, head.z + 0.135);
      item.rotation.set(-0.42, 0, 0);
      item.updateWorldMatrix(true, false);
      for (const [s, hand] of [[1, left], [-1, right]] as const) {
        hand.reach(at(a, s * 0.075, -0.02, 0.1), this.dir(pole, s * 0.9, -0.7, 0), 1, () => hand.flat(at(f, -s * 0.25, 0.75, 0.6).sub(at(b, 0, 0, 0)).normalize(), at(p, -s, 0, 0.1).sub(at(b, 0, 0, 0)).normalize()));
        hand.curl(0.42);
      }
    }
  }
  /** Both fists on a bar: the handles of a motorbike. */
  steer(l: THREE.Vector3, r: THREE.Vector3): void {
    this.group.getWorldQuaternion(this.turn);
    this.left.begin();
    this.right.begin();
    this.dir(this.up, 0, 1, 0);
    for (const [s, hand, goal] of [[1, this.left, l], [-1, this.right, r]] as const) {
      hand.reach(goal, this.dir(this.pole, s * 0.75, -0.35, -0.7), 1, () => hand.grip(this.dir(this.b, -s, 0.05, -0.12).normalize(), this.up, 1, 1.2));
      hand.curl(0.95);
    }
  }
  private make(kind: number): THREE.Group {
    const g = build(kind);
    this.group.add(g);
    return g;
  }
  dispose(): void {
    for (const i of this.items) {
      i?.traverse((o) => o instanceof THREE.Mesh && (o.geometry.dispose(), (o.material as THREE.Material).dispose()));
      i?.removeFromParent();
    }
  }
}
