import * as THREE from 'three';

const LINKS = 15;
const WIDTH = 6;

/** A strip of saffron cloth anchored at the moving shoulder. Verlet particles
 * in body space keep the strip the same length when the runner changes pace. */
export class WindSash {
  readonly group = new THREE.Group();
  private cloth = new THREE.PlaneGeometry(1, 1, WIDTH, LINKS);
  private fabric = new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .74, side: THREE.DoubleSide, emissive: 0x391004,
  });
  private strip = new THREE.Mesh(this.cloth, this.fabric);
  private nodes: THREE.Vector3[] = [];
  private previous: THREE.Vector3[] = [];
  private delta = new THREE.Vector3();
  private anchor = new THREE.Vector3();
  private elapsed = 0;
  private travel = 0;

  constructor(private body: THREE.Object3D, private neck: THREE.Object3D, private height: number) {
    const colors = new Float32Array(this.cloth.attributes.position.count * 3);
    const gold = new THREE.Color(0xffbe52), red = new THREE.Color(0xfa3e0b);
    for (let i = 0; i <= LINKS; i++) {
      const p = new THREE.Vector3(.13, -.05 * i, -.17 - .036 * i);
      this.nodes.push(p);
      this.previous.push(p.clone());
      for (let j = 0; j <= WIDTH; j++) {
        const border = j === 0 || j === WIDTH || i === LINKS - 1;
        (border ? gold : red).toArray(colors, (i * (WIDTH + 1) + j) * 3);
      }
    }
    this.cloth.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    (this.cloth.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    this.strip.castShadow = true;
    this.strip.frustumCulled = false;
    this.group.scale.setScalar(height / 1.85);
    this.group.add(this.strip);
    const wrap = new THREE.Mesh(new THREE.TorusGeometry(.166, .063, 8, 24),
      new THREE.MeshStandardMaterial({color: 0xf45112, emissive:0x361102}));
    wrap.rotation.x = Math.PI / 2;
    wrap.rotation.y = .22;
    wrap.position.set(0, -.024, 0);
    this.group.add(wrap);
    this.body.add(this.group);
  }

  update(dt: number, speed: number): void {
    this.neck.getWorldPosition(this.anchor);
    this.body.worldToLocal(this.anchor);
    this.group.position.copy(this.anchor);
    this.elapsed += dt;
    const t = this.elapsed;
    this.travel += (Math.min(1, speed / 5) - this.travel) * Math.min(1, 6 * dt);
    const steps = Math.max(1, Math.ceil(dt * 90));
    const step = dt / steps;
    for (let n = 0; n < steps; n++) {
      for (let i = 1; i <= LINKS; i++) {
        const p = this.nodes[i], q = this.previous[i];
        this.delta.subVectors(p, q);
        q.copy(p);
        p.addScaledVector(this.delta, Math.exp(-3.8 * step));
        p.x += (2.7 + 4 * Math.sin(4.3 * t - i * .25)) * step * step;
        p.y -= (8.3 - 6 * this.travel + 1.4 * Math.sin(t * 7 - i * .56)) * step * step;
        p.z -= (2.9 + this.travel * 17) * step * step;
      }
      for (let pass = 0; pass < 5; pass++) {
        for (let i = 1; i <= LINKS; i++) {
          const p = this.nodes[i], q = this.nodes[i-1];
          this.delta.subVectors(p, q);
          const stretch = 1 - .069 / Math.max(.0001, this.delta.length());
          p.addScaledVector(this.delta, i === 1 ? -stretch : -.5 * stretch);
          if (i > 1) q.addScaledVector(this.delta, .5 * stretch);
          p.z = Math.min(-.17 - Math.min(i, 4) * .025, p.z);
        }
      }
    }
    const pos = this.cloth.attributes.position;
    for (let i = 0; i <= LINKS; i++) {
      const p = this.nodes[i];
      const tilt = .55 * Math.sin(t * 3.6 - i * .38);
      for (let j = 0; j <= WIDTH; j++) {
        const w = (j / WIDTH - .5) * (.20 - .04 * i / LINKS);
        const flute = Math.sin(j * 1.8 + i * .35 + t * 2) * .018;
        pos.setXYZ(i * (WIDTH + 1) + j, p.x + w * Math.cos(tilt),
          p.y + w * Math.sin(tilt) + flute * this.travel, p.z + flute + w * .25);
      }
    }
    pos.needsUpdate = true;
    this.cloth.computeVertexNormals();
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const item of this.group.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) {
      item.geometry.dispose();
      item.material.dispose();
    }
  }
}
