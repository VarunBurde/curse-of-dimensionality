import * as THREE from 'three';
import { BALL, KISSES, N_HIGH, N_LOW, jamHeight, spare } from '../../../core/EightDirections';
import { glowMat, glyph, mat, smooth } from '../WorldKit';

const PERIODS = 3, ACROSS = 5, GOLD = 0xf2bd52, BLUE = 0x5ad1e8, HOVER = 2.4;

/** 8D V · a stack of balls with gaps, and its twin above. In eight directions the twin drops in, and the road is exactly long enough. */
export class SecondStack {
  readonly group = new THREE.Group();
  n = N_LOW;
  /** Drops so far, and seconds into this one (−1: the copy hangs above). */
  drops = 0;
  t = -1;
  private one: THREE.InstancedMesh;
  private two: THREE.InstancedMesh;
  private lights: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private maps: THREE.Texture[];
  private name: THREE.Sprite;
  private m = new THREE.Matrix4();
  private root = N_LOW ** 0.5;
  private high = HOVER;
  private unit: number;
  private radius: number;

  /** From `z0` to `z1` (away), its tops level with the ground. */
  constructor(private z0: number, z1: number) {
    // At eight directions three periods reach exactly from shore to shore
    this.unit = (z0 - z1) / PERIODS / Math.sqrt(8);
    this.radius = BALL * this.unit;
    const ball = new THREE.SphereGeometry(this.radius, 26, 18);
    this.one = new THREE.InstancedMesh(ball, mat(GOLD, { metalness: 0.45, roughness: 0.32 }), ACROSS * (PERIODS + 1));
    this.two = new THREE.InstancedMesh(ball, mat(BLUE, { metalness: 0.45, roughness: 0.32, emissive: 0x0e7490, emissiveIntensity: 0.35 }), ACROSS * PERIODS);
    this.one.frustumCulled = this.two.frustumCulled = false;
    this.one.castShadow = this.two.castShadow = true;
    const pos = new Float32Array(KISSES * 3);
    for (let i = 0; i < KISSES; i++) {
      const y = 1 - ((i + 0.5) * 2) / KISSES, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      pos.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.lights = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xfde68a, size: 0.16, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.lights.position.set(0, 0.4, (z0 + z1) / 2);
    this.maps = Array.from({ length: N_HIGH + 1 }, (_, i) => (glyph(`${i}D`, '#fde68a').material as THREE.SpriteMaterial).map!);
    this.name = glyph('3D', '#fde68a', 1.1);
    this.group.add(this.one, this.two, this.lights, this.name);
    // The shores' lips, so a road too short or too long is easy to see
    for (const z of [z0, z1]) {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(ACROSS * this.radius * 2, 0.05, 0.12), glowMat(0xfde68a, 0.9));
      lip.position.set(0, 0.03, z);
      this.group.add(lip);
    }
  }

  get seated(): boolean {
    return this.t > 1 && this.n === 8;
  }
  turn(by: number): boolean {
    const to = this.n + by;
    if (this.t >= 0 || to < N_LOW || to > N_HIGH) return false;
    this.n = to;
    return true;
  }
  drop(): void {
    this.drops++;
    this.t = 0;
  }

  /** 'jam', 'fit' or 'loose' as it lands; 'done' when a fit has been seen, 'up' when the copy has risen again. */
  update(dt: number, t: number): 'jam' | 'fit' | 'loose' | 'done' | 'up' | null {
    let news: 'jam' | 'fit' | 'loose' | 'done' | 'up' | null = null;
    const rest = jamHeight(this.n) * this.unit, fits = this.n === 8;
    if (this.t >= 0) {
      const was = this.t;
      this.t += dt;
      if (was < 0.55 && this.t >= 0.55) news = fits ? 'fit' : spare(this.n) > 0 ? 'loose' : 'jam';
      if (!fits && this.t > 1.7) {
        this.t = -1;
        news = 'up';
      } else if (fits && was < 2.4 && this.t >= 2.4) news = 'done';
    }
    const fall = this.t < 0 ? HOVER : this.t < 0.55 ? HOVER + (rest - HOVER) * (this.t / 0.55) ** 2 : rest;
    this.high = this.t < 0 ? this.high + (HOVER - this.high) * Math.min(1, dt * 5) : fall;
    this.root += (Math.sqrt(this.n) - this.root) * Math.min(1, dt * 7);
    const period = this.root * this.unit, r = this.radius, rattle = this.t > 0.55 && !fits ? Math.sin(t * 34) * Math.exp(-(this.t - 0.55) * 4) * (spare(this.n) > 0 ? 0.09 : 0.03) : 0;
    let a = 0, b = 0;
    for (let i = 0; i < ACROSS; i++) {
      const x = (i - (ACROSS - 1) / 2) * r * 2;
      for (let k = 0; k <= PERIODS; k++) this.one.setMatrixAt(a++, this.m.makeTranslation(x, -r, this.z0 - k * period));
      for (let k = 0; k < PERIODS; k++) this.two.setMatrixAt(b++, this.m.makeTranslation(x + rattle, -r + this.high + (this.t < 0 ? Math.sin(t * 1.6) * 0.07 : 0), this.z0 - (k + 0.5) * period + rattle));
    }
    this.one.instanceMatrix.needsUpdate = this.two.instanceMatrix.needsUpdate = true;
    const ring = fits && this.t > 0.55 ? this.t - 0.55 : -1;
    this.lights.material.opacity = ring < 0 ? 0 : Math.max(0, 1 - ring / 5);
    this.lights.scale.setScalar(ring < 0 ? 0.01 : 0.8 + smooth(Math.min(1, ring / 1.6)) * 3.4);
    this.lights.rotation.y = t * 0.4;
    (this.name.material as THREE.SpriteMaterial).map = this.maps[this.n];
    this.name.position.set(0, 4.4, this.z0 - 3);
    return news;
  }

  /** The side panel: one gap, cut along its longest line, with the ball that wants to sit in it. */
  draw(c: CanvasRenderingContext2D, w: number, h: number): void {
    const s = (w - 40) / 5.2, y = h * 0.55, gap = (this.root * s) / 1, x0 = w / 2 - gap / 2, r = BALL * s;
    for (const [x, col] of [[x0, '#f2bd52'], [x0 + gap, '#f2bd52'], [w / 2, spare(this.n) < -1e-9 ? 'rgba(251,113,133,0.55)' : spare(this.n) > 0.01 ? 'rgba(90,209,232,0.5)' : '#7cf5c8']] as [number, string][]) {
      c.fillStyle = col;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#e2e8f0';
    c.fillText(`${this.n} DIRECTIONS`, 8, 14);
    const left = spare(this.n);
    c.fillText(left < -1e-9 ? 'NO ROOM: THEY OVERLAP' : left > 0.01 ? 'LOOSE: IT WOULD RATTLE' : 'EXACTLY ENOUGH ROOM', 8, h - 10);
  }
}
