import * as THREE from 'three';

const LINKS = 15;
const WIDTH = 12;
/** Spread out as a carpet: how high above the feet's height it lies for one who sits on it, and its size. */
export const SEAT = 0.74;
const BROAD = 1.5;
const LONG = 2.3;

/** A strip of saffron cloth anchored at the moving shoulder. Verlet particles
 * in body space keep the strip the same length when the runner changes pace. */
export class WindSash {
  readonly group = new THREE.Group();
  private cloth = new THREE.PlaneGeometry(1, 1, WIDTH, LINKS);
  private fabric = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.74,
    side: THREE.DoubleSide,
    emissive: 0x391004,
  });
  private strip = new THREE.Mesh(this.cloth, this.fabric);
  private nodes: THREE.Vector3[] = [];
  private previous: THREE.Vector3[] = [];
  private delta = new THREE.Vector3();
  private anchor = new THREE.Vector3();
  private elapsed = 0;
  private travel = 0;
  private accent = '';
  /** Whether it is a carpet to sit on, and how far it has opened (0–1). */
  spread = false;
  private open = 0;
  private collar = new THREE.MeshStandardMaterial({ roughness: 0.76 });

  constructor(
    private body: THREE.Object3D,
    private neck: THREE.Object3D,
    private height: number
  ) {
    const colors = new Float32Array(this.cloth.attributes.position.count * 3);
    for (let i = 0; i <= LINKS; i++) {
      const p = new THREE.Vector3(0.098, -0.05 * i, -0.114 - 0.044 * i);
      this.nodes.push(p);
      this.previous.push(p.clone());
    }
    this.cloth.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    (this.cloth.attributes.position as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    this.strip.castShadow = true;
    this.strip.frustumCulled = false;
    this.group.scale.setScalar(height / 1.85);
    this.group.add(this.strip);
    for (let i = 0; i < 3; i++) {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.114 - i * 0.011, 0.027, 10, 32), this.collar);
      wrap.rotation.x = Math.PI / 2 + 0.17 - 0.11 * i;
      wrap.rotation.y = i % 2 ? 0.16 : -0.12;
      wrap.scale.x = 1.27;
      wrap.position.set(0, -0.027 + i * 0.031, 0);
      this.group.add(wrap);
    }
    this.setAccent('#f5c451');
    this.body.add(this.group);
  }

  setAccent(colour: string): void {
    if (colour === this.accent) return;
    this.accent = colour;
    const dye = new THREE.Color(colour === '#f5c451' ? 0xe83811 : colour);
    this.collar.color.copy(dye);
    this.collar.emissive.copy(dye).multiplyScalar(0.1);
    this.fabric.emissive.copy(dye).multiplyScalar(0.09);
    const gold = new THREE.Color(0xffcf69);
    const dark = dye.clone().multiplyScalar(0.38);
    const colours = this.cloth.attributes.color;
    for (let i = 0; i <= LINKS; i++) {
      for (let j = 0; j <= WIDTH; j++) {
        const edge = Math.min(j, WIDTH - j);
        const embroidery = edge === 0 || i === LINKS - 1 || Math.abs(i - LINKS + 4) + Math.abs(j - WIDTH / 2) === 2;
        const c = embroidery ? gold : edge === 1 || i === LINKS - 2 ? dark : dye;
        colours.setXYZ(i * (WIDTH + 1) + j, c.r, c.g, c.b);
      }
    }
    colours.needsUpdate = true;
  }

  update(dt: number, speed: number, turn = 0): void {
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
        const p = this.nodes[i],
          q = this.previous[i];
        this.delta.subVectors(p, q);
        q.copy(p);
        p.addScaledVector(this.delta, Math.exp(-3.8 * step));
        p.x += (2.7 + turn * i * 17 + 4 * Math.sin(4.3 * t - i * 0.25)) * step * step;
        p.y -= (8.3 - 6 * this.travel + 1.4 * Math.sin(t * 7 - i * 0.56)) * step * step;
        p.z -= (2.9 + this.travel * 17) * step * step;
      }
      for (let pass = 0; pass < 5; pass++) {
        for (let i = 1; i <= LINKS; i++) {
          const p = this.nodes[i],
            q = this.nodes[i - 1];
          this.delta.subVectors(p, q);
          const stretch = 1 - 0.069 / Math.max(0.0001, this.delta.length());
          p.addScaledVector(this.delta, i === 1 ? -stretch : -0.5 * stretch);
          if (i > 1) q.addScaledVector(this.delta, 0.5 * stretch);
          p.z = Math.min(-0.114 - Math.min(i, 4) * 0.025, p.z);
        }
      }
    }
    this.open = THREE.MathUtils.damp(this.open, this.spread ? 1 : 0, this.spread ? 7 : 11, dt);
    if (this.open < 0.002) this.open = 0;
    const pos = this.cloth.attributes.position,
      scale = this.group.scale.x;
    for (let i = 0; i <= LINKS; i++) {
      const p = this.nodes[i];
      const tilt = 0.55 * Math.sin(t * 3.6 - i * 0.38);
      for (let j = 0; j <= WIDTH; j++) {
        const w = (j / WIDTH - 0.5) * (0.2 - (0.04 * i) / LINKS);
        const flute = Math.sin(j * 0.91 + i * 0.35 + t * 2) * 0.012;
        let x = p.x + w * Math.cos(tilt),
          y = p.y + w * Math.sin(tilt) + flute * this.travel,
          z = p.z + flute + w * 0.25;
        if (this.open) {
          // opening, it goes from the neck down and out to lie flat under whoever sits there, a wave running back along it
          const u = i / LINKS,
            side = j / WIDTH - 0.5,
            loose = Math.min(1, Math.abs(u - 0.45) * 2.2) + Math.abs(side) * 0.6;
          x += ((side * BROAD - this.anchor.x) / scale - x) * this.open;
          y += ((SEAT - 0.03 + 0.07 * loose * Math.sin(t * 5.5 - u * 9 + side * 2) - this.anchor.y) / scale - y) * this.open;
          z += (((0.45 - u) * LONG - this.anchor.z) / scale - z) * this.open;
        }
        pos.setXYZ(i * (WIDTH + 1) + j, x, y, z);
      }
    }
    pos.needsUpdate = true;
    this.cloth.computeVertexNormals();
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const item of this.group.children as THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]) {
      item.geometry.dispose();
    }
    this.fabric.dispose();
    this.collar.dispose();
  }
}
