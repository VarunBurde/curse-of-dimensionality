import * as THREE from 'three';
import { FLOWER, JOURNEYS, MIRRORED, mirrorsBetween } from '../../../core/EightDirections';
import { glowMat, glyph } from '../../human/WorldKit';
import { softDot } from '../../human/laws/softDot';

const R = 3.75, GOLD = 0xffc65c, GREEN = 0x7cf5c8;

/** 8D being I · the 240 arrows of E8 as a flower; eight mirrors flip the lit one to another. */
export class MirrorFlower {
  readonly group = new THREE.Group();
  round = 0;
  at = JOURNEYS[0].from;
  used = 0;
  /** The mirror looked into. */
  mirror = 0;
  /** Seconds since it arrived, or since the mirrors ran out. */
  endT = 0;
  readonly here = new THREE.Vector3();
  private dots: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private web: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private arrow: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  private goal: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>;
  private tags: THREE.Sprite[] = [];
  private ghost: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private trail: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private steps: number[] = [];
  private flash = 0;

  constructor(centre: THREE.Vector3) {
    this.group.position.copy(centre);
    const pos = new Float32Array(720), col = new Float32Array(720), c = new THREE.Color(), lines: number[] = [];
    FLOWER.forEach(([x, y], i) => {
      pos.set([x * R, y * R, 0], i * 3);
      c.setHSL(0.55 + Math.hypot(x, y) * 0.33, 0.75, 0.68);
      col.set([c.r, c.g, c.b], i * 3);
    });
    // Its web: every arrow joined to the ones a mirror can send it to
    MIRRORED.forEach((to, a) => to.forEach((b) => b > a && lines.push(FLOWER[a][0] * R, FLOWER[a][1] * R, -0.05, FLOWER[b][0] * R, FLOWER[b][1] * R, -0.05)));
    const geo = new THREE.BufferGeometry(), web = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    web.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
    this.dots = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.34, map: softDot(), vertexColors: true, transparent: true, depthWrite: false }));
    this.web = new THREE.LineSegments(web, new THREE.LineBasicMaterial({ color: 0x818cf8, transparent: true, opacity: 0.3, depthWrite: false }));
    this.arrow = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.055, 1, 8), glowMat(GOLD));
    this.goal = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 8, 32), glowMat(GREEN));
    const line = (n: number, colour: number, o: number) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: colour, transparent: true, opacity: o }));
      l.frustumCulled = false;
      return l;
    };
    this.ghost = line(2, 0xffffff, 0.95);
    this.trail = line(8, GOLD, 0.6);
    this.group.add(this.web, this.dots, this.arrow, this.goal, this.ghost, this.trail);
    for (let m = 0; m < 8; m++) {
      const s = glyph(String(m + 1), '#ffffff', 0.44);
      this.tags.push(s);
      this.group.add(s);
    }
    this.goTo(0);
  }

  get done(): boolean {
    return this.round >= JOURNEYS.length;
  }
  get journey() {
    return JOURNEYS[Math.min(this.round, JOURNEYS.length - 1)];
  }
  get left(): number {
    return this.journey.moves - this.used;
  }
  get arrived(): boolean {
    return this.at === this.journey.to;
  }
  goTo(round: number): void {
    this.round = round;
    this.place(this.journey.from, 0);
    this.steps = [this.at];
    this.look(0);
  }
  place(at: number, used: number): void {
    if (at !== this.at || used < this.used) {
      if (used > this.used) this.steps.push(at);
      else this.steps = [at];
      this.flash = 1;
    }
    this.at = at;
    this.used = used;
    this.endT = 0;
    if (MIRRORED[this.at][this.mirror] === this.at) this.look(1);
  }
  /** On to the next mirror that would move the lit arrow. */
  look(by: number): void {
    for (let k = 0; k < 8; k++) {
      this.mirror = (this.mirror + by + 8) % 8;
      if (MIRRORED[this.at][this.mirror] !== this.at) return;
      by = by || 1;
    }
  }
  flip(): void {
    this.place(MIRRORED[this.at][this.mirror], this.used + 1);
  }
  /** Is it nearer than it was (in mirrors, not in distance on the page)? */
  nearer(from: number): boolean {
    return mirrorsBetween(this.at, this.journey.to) < mirrorsBetween(from, this.journey.to);
  }

  update(dt: number, t: number, colour: (m: number) => number): 'next' | 'again' | null {
    const [x, y] = FLOWER[this.at], [gx, gy] = FLOWER[this.journey.to], won = this.arrived && !this.done;
    this.here.lerp(TMP.set(x * R, y * R, 0.25), Math.min(1, dt * 9));
    this.flash = Math.max(0, this.flash - dt * 2.2);
    const len = Math.hypot(this.here.x, this.here.y);
    this.arrow.position.set(this.here.x / 2, this.here.y / 2, 0.1);
    this.arrow.scale.set(1 + this.flash, Math.max(0.01, len), 1 + this.flash);
    this.arrow.rotation.z = Math.atan2(this.here.y, this.here.x) - Math.PI / 2;
    this.arrow.material.color.setHex(won ? GREEN : GOLD);
    this.goal.position.set(gx * R, gy * R, 0.12);
    this.goal.scale.setScalar(won ? 1.6 + this.endT : 1 + Math.sin(t * 4) * 0.16);
    this.web.material.opacity = 0.3 + this.flash * 0.3 + (won ? 0.35 : 0);
    this.dots.material.size = 0.34 + (won ? 0.14 : 0) + this.flash * 0.04;
    this.tags.forEach((s, m) => {
      const to = MIRRORED[this.at][m], [tx, ty] = FLOWER[to];
      s.visible = to !== this.at && !this.arrived && this.left > 0;
      s.position.set(tx * R, ty * R, 0.3);
      s.scale.setScalar(m === this.mirror ? 0.72 : 0.44);
      s.material.color.setHex(colour(m));
      s.material.opacity = m === this.mirror ? 1 : 0.75;
    });
    const [mx, my] = FLOWER[MIRRORED[this.at][this.mirror]], g = this.ghost.geometry.attributes.position as THREE.BufferAttribute;
    g.setXYZ(0, x * R, y * R, 0.15);
    g.setXYZ(1, mx * R, my * R, 0.15);
    g.needsUpdate = true;
    this.ghost.visible = !this.arrived && this.left > 0;
    const p = this.trail.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 8; i++) {
      const [sx, sy] = FLOWER[this.steps[Math.min(i, this.steps.length - 1)]];
      p.setXYZ(i, sx * R, sy * R, 0.08);
    }
    p.needsUpdate = true;
    if (this.done || (!this.arrived && this.left > 0)) return null;
    const was = this.endT;
    this.endT += dt;
    const end = this.arrived ? 1.4 : 0.9;
    return was < end && this.endT >= end ? (this.arrived ? 'next' : 'again') : null;
  }
}
const TMP = new THREE.Vector3();
