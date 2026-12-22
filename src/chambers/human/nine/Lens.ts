import * as THREE from 'three';
import { AIM_MAX, LAMP_AT_X, LIGHT_ROUNDS, STAR_AT, swallowR, trace, type LightEnd } from '../../../core/NineDirections';
import { isMyPart, partColourHex, type TeamInfo } from '../../../core/TeamParts';
import { glowMat, mat } from '../WorldKit';
import { softDot } from '../laws/softDot';

const SPEED = 26, GOLD = 0xffe08a, RED = 0xfb7185, LINE = 460;
interface Ray {
  aim: number;
  path: [number, number][];
  end: LightEnd;
  /** How far the light has run (−1: not sent yet). */
  run: number;
  lit: boolean;
  line: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  dots: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  spark: THREE.Sprite;
  sight: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
}

/** 9D V · one star behind something dark and heavy, one lamp, and two ways round for the light. */
export class Lens {
  /** Its own space: x along the light, y up, 0 at the middle of the way. */
  readonly group = new THREE.Group();
  round = 0;
  pick = 0;
  /** Lights sent so far, for each ray (so friends see them too). */
  shots = [0, 0];
  readonly rays: Ray[] = [];
  private darks: THREE.Group[] = [];
  private lamp = new THREE.Group();
  private flames: THREE.Mesh[] = [];
  private glow: THREE.PointLight;
  private halo: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>;
  private pole: THREE.Mesh;
  private wonT = 0;

  constructor(private readonly ground: number) {
    const dot = softDot(), star = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 14), new THREE.MeshBasicMaterial({ color: 0xfff7d6 })), shine = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xffd27a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    star.position.set(STAR_AT[0], STAR_AT[1], 0);
    shine.position.copy(star.position);
    shine.scale.setScalar(6);
    this.group.add(star, shine);
    for (let i = 0; i < 2; i++) {
      const g = new THREE.Group(), core = new THREE.Mesh(new THREE.SphereGeometry(1, 30, 20), new THREE.MeshBasicMaterial({ color: 0x000000 })), rim = new THREE.Mesh(new THREE.TorusGeometry(1.03, 0.045, 8, 56), glowMat(0xffa04d)), disk = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.75, 56), new THREE.MeshBasicMaterial({ color: 0xc2571a, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
      disk.rotation.x = -1.32;
      g.add(core, rim, disk);
      this.darks.push(g);
      this.group.add(g);
    }
    // The lamp: two flames, one for the light over the top and one for the light from below
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.6, 16, 9, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0xb45309));
    this.lamp.add(bowl);
    for (const s of [1, -1]) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.62, 10), glowMat(0x334155));
      f.position.set(-s * 0.24, 0.32, 0);
      this.flames.push(f);
      this.lamp.add(f);
    }
    this.halo = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.06, 8, 48), glowMat(GOLD, 0));
    this.glow = new THREE.PointLight(0xffb347, 0, 18, 1.6);
    this.lamp.add(this.halo, this.glow);
    this.pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, 1, 8), mat(0x78716c));
    this.pole.castShadow = true;
    this.group.add(this.lamp, this.pole);
    for (let i = 0; i < 2; i++) {
      const geo = new THREE.BufferGeometry(), points = new THREE.BufferGeometry(), buf = new THREE.BufferAttribute(new Float32Array(LINE * 3), 3);
      geo.setAttribute('position', buf);
      points.setAttribute('position', buf);
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: GOLD, transparent: true })), dots = new THREE.Points(points, new THREE.PointsMaterial({ size: 0.42, map: dot, color: GOLD, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      line.frustumCulled = dots.frustumCulled = false;
      const spark = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), sight = new THREE.Mesh(new THREE.BoxGeometry(5, 0.09, 0.09), glowMat(0x67e8f9));
      spark.scale.setScalar(1.5);
      sight.geometry.translate(-3.7, 0, 0);
      sight.position.set(STAR_AT[0], STAR_AT[1], 0);
      this.rays.push({ aim: 0, path: [], end: 'past', run: -1, lit: false, line, dots, spark, sight });
      this.group.add(line, dots, spark, sight);
    }
    this.goTo(0);
  }

  get done(): boolean {
    return this.round >= LIGHT_ROUNDS.length;
  }
  get spec() {
    return LIGHT_ROUNDS[Math.min(this.round, LIGHT_ROUNDS.length - 1)];
  }
  goTo(round: number): void {
    this.round = round;
    this.wonT = this.pick = 0;
    this.rays.forEach((r, i) => {
      r.aim = i ? -4 : 4;
      r.run = -1;
      r.lit = false;
      r.path = [];
      r.line.geometry.setDrawRange(0, 0);
      r.dots.geometry.setDrawRange(0, 0);
    });
    const { lamp, dark } = this.spec;
    this.lamp.position.set(LAMP_AT_X, lamp, 0);
    this.pole.scale.y = lamp - this.ground - 0.3;
    this.pole.position.set(LAMP_AT_X, (lamp + this.ground - 0.6) / 2, 0);
    this.darks.forEach((g, i) => {
      g.visible = !!dark[i];
      if (dark[i]) g.position.set(dark[i].x, dark[i].y, 0), g.scale.setScalar(swallowR(dark[i]) * 0.75);
    });
  }
  /** Wider (+) or closer (−): the upper ray looks up, the lower one down. */
  aim(i: number, by: number): void {
    const r = this.rays[i], s = i ? -1 : 1;
    r.aim = s * THREE.MathUtils.clamp(s * r.aim + by, 0, AIM_MAX);
  }
  flying(i: number): boolean {
    return this.rays[i].run >= 0 && this.rays[i].run < this.rays[i].path.length * 0.1;
  }
  shine(i: number): void {
    const r = this.rays[i], { path, end } = trace(this.round, r.aim);
    r.path = path;
    r.end = end;
    r.run = 0;
    const a = r.line.geometry.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < LINE; k++) {
      const p = path[Math.min(path.length - 1, k)];
      a.setXYZ(k, p[0], p[1], 0);
    }
    a.needsUpdate = true;
  }

  /** What has just happened to a ray, or 'next' when both have arrived and the lamp has had its moment. */
  update(dt: number, t: number, team: TeamInfo): { ray?: number; end?: LightEnd; next?: boolean } | null {
    let news: { ray?: number; end?: LightEnd; next?: boolean } | null = null;
    this.rays.forEach((r, i) => {
      const mine = isMyPart(i, team), whole = r.path.length * 0.1;
      if (this.flying(i)) {
        r.run += dt * SPEED;
        if (r.run >= whole) {
          r.run = whole;
          if (r.end === 'lamp') r.lit = true;
          news = { ray: i, end: r.end };
        }
      }
      const n = Math.max(0, Math.min(LINE, r.path.length, Math.ceil(r.run / 0.1)));
      r.line.geometry.setDrawRange(0, n);
      r.dots.geometry.setDrawRange(0, n);
      const hex = r.lit || this.flying(i) ? GOLD : RED;
      r.line.material.color.setHex(hex);
      r.dots.material.color.setHex(hex);
      r.dots.material.opacity = r.lit ? 0.85 : this.flying(i) ? 0.9 : 0.3;
      r.spark.visible = n > 0 && this.flying(i);
      if (r.spark.visible) r.spark.position.set(r.path[n - 1][0], r.path[n - 1][1], 0);
      r.sight.visible = !r.lit && !this.done;
      r.sight.rotation.z = -(r.aim * Math.PI) / 180;
      r.sight.material.color.setHex(team.size > 1 ? partColourHex(i, team) : i === this.pick ? 0x67e8f9 : 0x475569);
      r.sight.scale.set(1, mine && (team.size > 1 || i === this.pick) ? 1.6 : 0.8, 1);
      const f = this.flames[i], on = r.lit || this.done;
      (f.material as THREE.MeshBasicMaterial).color.setHex(on ? 0xffb347 : 0x334155);
      f.scale.y = on ? 1.4 + Math.sin(t * 12 + i) * 0.15 : 0.6;
    });
    this.darks.forEach((g, i) => (g.children[2].rotation.z = t * (0.6 + i * 0.2)));
    const both = this.done || this.rays.every((r) => r.lit);
    this.glow.intensity = (this.done ? 2 : this.rays.filter((r) => r.lit).length) * 9;
    this.halo.material.opacity += ((both ? 0.95 : 0) - this.halo.material.opacity) * Math.min(1, dt * 5);
    this.halo.scale.setScalar(1 + (both ? Math.sin(t * 3) * 0.05 : 0));
    if (both && !this.done) {
      this.wonT += dt;
      if (this.wonT > 1.5) news = { next: true };
    }
    return news;
  }

  /** The side panel: the same thing flat, with the last lights still drawn. */
  draw(c: CanvasRenderingContext2D, w: number, h: number): void {
    const k = (w - 24) / 40, X = (x: number) => 12 + (x - LAMP_AT_X + 1.5) * k, Y = (y: number) => h / 2 - y * k;
    const { lamp, dark } = this.spec, disc = (x: number, y: number, r: number, col: string) => {
      c.fillStyle = col;
      c.beginPath();
      c.arc(X(x), Y(y), r, 0, Math.PI * 2);
      c.fill();
    };
    for (const s of dark) disc(s.x, s.y, swallowR(s) * k + 2, '#ffa04d'), disc(s.x, s.y, swallowR(s) * k, '#05060c');
    disc(STAR_AT[0], STAR_AT[1], 5, '#fde68a');
    disc(LAMP_AT_X, lamp, 4, this.rays.every((r) => r.lit) ? '#ffb347' : '#94a3b8');
    c.lineWidth = 1.6;
    for (const r of this.rays) {
      c.strokeStyle = r.lit ? '#fde68a' : '#fb7185';
      c.beginPath();
      for (let i = 0; i < Math.min(r.path.length, r.run / 0.1); i += 4) (i ? c.lineTo : c.moveTo).call(c, X(r.path[i][0]), Y(r.path[i][1]));
      c.stroke();
    }
  }
}
