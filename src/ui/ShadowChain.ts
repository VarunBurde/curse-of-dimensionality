import type { InputState } from '../core/types';

/**
 * One articulated body, drawn four ways on the title and in the book.
 * Each joint is a sphere. From above we see x and a little of z, on the
 * page only x and y remain, on the wire only the extent along x survives.
 * The point at the end is invariant even while the body turns edge-on.
 */
type Joint = [x: number, y: number, z: number, radius: number];
const TAU = 2 * Math.PI;
const gold = '#ffda87', aqua = '#7cf6ed', lilac = '#b1b4ff';
const X = 224;
const BODY = 149, PAGE = 333, WIRE = 428, SPARK = 493;
const limbs: Joint[][] = [
  // Head, topknot, neck, chest and waist
  [[0,-103,1,7], [0,-91,0,12], [0,-83,-1,11], [0,-77,-3,7], [0,-69,0,5],
    [0,-53,0,16], [0,-40,0,18], [0,-21,0,12], [0,-12,0,12], [0,0,0,16]],
  // Weight on one leg, the other tucked back
  [[-7,1,0,11], [-10,22,-2,10], [-11,46,-2,6], [-11,60,0,7], [-10,88,1,4], [-9,95,-3,4], [-8,102,-10,3]],
  [[7,1,0,11], [13,16,-4,10], [20,38,-12,6], [17,50,-8,7], [8,71,4,4], [9,78,4,4], [13,85,2,2]],
];
for (const s of [-1, 1]) {
  limbs.push([[s*10,-55,0,10], [s*21,-54,0,8], [s*32,-47,1,7.5], [s*48,-38,0,5],
    [s*55,-37,-2,5.5], [s*75,-41,-9,3.1], [s*82,-41,-12,4], [s*92,-45,-15,1.2]]);
  limbs.push([[s*79,-41,-12,2.5], [s*83,-46,-14,1]]);
}

const joints = limbs.flat();
const bones: [number, number][] = [];
let base = 0;
for (const limb of limbs) {
  for (let i = 1; i < limb.length; i++) bones.push([base + i - 1, base + i]);
  base += limb.length;
}

// Small, stable stars on the surface of the body, never random per frame.
let seed = 342;
function rand(): number {
  seed = seed * 16807 % 2147483647;
  return seed / 2147483647;
}
const stars = Array.from({ length: 190 }, () => [rand() * 540, rand() * 536, rand()]);
const dust = bones.flatMap(([a, b]) => {
  const r = joints[a][3];
  const n = Math.ceil(0.48 * r * r);
  return Array.from({ length: n }, () => {
    const phase = rand() * TAU, h = 2 * rand() - 1, w = Math.sqrt(1 - h * h);
    return { a, b, t: rand(), u: w * Math.cos(phase), v: h, z: w * Math.sin(phase), size: 0.4 + rand() };
  });
});

export class ShadowChain {
  private c: CanvasRenderingContext2D;
  private angle = 0.36;
  private dragX: number | null = null;
  private turned = false;
  private last = -1;
  private media = window.matchMedia('(prefers-reduced-motion: reduce)');
  private pose = joints.map(() => ({ x: 0, y: 0, z: 0, r: 0 }));
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d')!;
    canvas.addEventListener('pointerdown', e => {
      this.dragX = e.clientX;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (this.dragX === null || !canvas.hasPointerCapture(e.pointerId)) return;
      this.turn((e.clientX - this.dragX) * TAU / canvas.clientWidth);
      this.dragX = e.clientX;
    });
    canvas.addEventListener('lostpointercapture', () => { this.dragX = null; });
  }

  private turn(delta: number): void {
    this.turned = true;
    this.angle += delta;
    this.last = -1;
  }

  private line(x: number, y: number, x1: number, y1: number, color: string, width = 1): void {
    const c = this.c;
    c.beginPath();
    c.strokeStyle = color;
    c.lineWidth = width;
    c.moveTo(x, y);
    c.lineTo(x1, y1);
    c.stroke();
  }

  private star(x: number, y: number, r: number, color: string): void {
    const c = this.c;
    const glow = c.createRadialGradient(x, y, 0, x, y, r * 5);
    glow.addColorStop(0, color);
    glow.addColorStop(0.18, color + '94');
    glow.addColorStop(1, color + '00');
    c.fillStyle = glow;
    c.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8, d = i % 2 ? r * 0.28 : r * 1.8;
      c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    c.fillStyle = '#fffbe4';
    c.fill();
  }

  private halo(t: number): void {
    const c = this.c;
    c.save();
    c.translate(X, 120);
    const light = c.createRadialGradient(0, 0, 0, 0, 0, 193);
    light.addColorStop(0, '#13c4d252');
    light.addColorStop(0.54, '#188aaf18');
    light.addColorStop(1, '#126ba600');
    c.fillStyle = light;
    c.fillRect(-193, -193, 386, 386);
    c.lineWidth = 0.8;
    for (const r of [53, 100, 110, 114]) {
      c.beginPath();
      c.arc(0, 0, r, 0, TAU);
      c.strokeStyle = r === 110 ? '#efc47575' : '#90eff840';
      c.stroke();
    }
    c.rotate(t * 0.032);
    for (let i = 0; i < 24; i++) {
      c.rotate(TAU / 24);
      c.beginPath();
      c.moveTo(0, -53);
      c.quadraticCurveTo(22, -77, 0, -100);
      c.quadraticCurveTo(-22, -77, 0, -53);
      c.strokeStyle = '#9ff6ff36';
      c.stroke();
      this.line(0, -105, 0, i % 3 ? -116 : -122, '#fbc57068', 0.7);
      if (i % 3 === 0) this.star(0, -114, 2.8, gold);
    }
    c.restore();
  }

  private silhouette(flat: boolean): Path2D {
    const shape = new Path2D();
    const height = (i: number) => this.pose[i].y + (flat ? 0 : this.pose[i].z * 0.27);
    // Join successive round sections with a tapered strip.
    for (const [i, j] of bones) {
      const a = this.pose[i], b = this.pose[j];
      const y1 = height(i), y2 = height(j);
      const angle = Math.atan2(y2 - y1, b.x - a.x);
      const u = Math.sin(angle), v = -Math.cos(angle);
      shape.moveTo(a.x + u*a.r, y1 + v*a.r);
      shape.lineTo(b.x + u*b.r, y2 + v*b.r);
      shape.lineTo(b.x - u*b.r, y2 - v*b.r);
      shape.lineTo(a.x - u*a.r, y1 - v*a.r);
      shape.closePath();
    }
    this.pose.forEach(({ x, r }, i) => {
      shape.moveTo(x + r, height(i));
      shape.arc(x, height(i), r, 0, TAU);
    });
    return shape;
  }

  private figure(t: number, ca: number, sa: number): void {
    const c = this.c;
    const shape = this.silhouette(false);
    const skin = c.createLinearGradient(0, BODY - 110, 0, BODY + 105);
    skin.addColorStop(0, '#8afff3');
    skin.addColorStop(0.26, '#16a6bc');
    skin.addColorStop(0.58, '#245388');
    skin.addColorStop(1, '#7198fa');
    c.save();
    c.shadowBlur = 18;
    c.shadowColor = '#5bdcff';
    c.fillStyle = skin;
    c.fill(shape);
    c.shadowBlur = 0;
    c.clip(shape);
    c.fillStyle = '#d8ffff';
    for (const d of dust) {
      const a = this.pose[d.a], b = this.pose[d.b], r = a.r + (b.r - a.r) * d.t;
      const x = a.x + (b.x - a.x) * d.t + r * (d.u * ca + d.z * sa);
      const z = a.z + (b.z - a.z) * d.t + r * (d.z * ca - d.u * sa);
      const y = a.y + (b.y - a.y) * d.t + r * d.v + z * 0.27;
      c.globalAlpha = 0.38 + 0.34 * Math.sin(d.u * 24 + t * 1.6);
      c.fillRect(x, y, d.size, d.size);
    }
    c.globalAlpha = 0.8;
    for (const [i, j] of bones) {
      const a = this.pose[i], b = this.pose[j];
      this.line(a.x, a.y + a.z * 0.27, b.x, b.y + b.z * 0.27, '#bcfcff80', 0.7);
    }
    c.restore();
    // A little sun at the heart, echoed in every projection.
    const heart = this.pose[6];
    this.star(heart.x, heart.y, 7, gold);
    c.strokeStyle = '#fff4ae';
    c.lineWidth = 0.95;
    c.beginPath();
    c.arc(heart.x, heart.y, 10, 0, TAU);
    c.stroke();
    for (const i of [1, 16, 22, 29, 39]) {
      const p = this.pose[i];
      this.star(p.x, p.y + p.z * 0.27, 2.3, gold);
    }
  }

  private label(y: number, edge: number, dim: number, name: string, color: string): void {
    const c = this.c;
    this.line(edge, y, 395, y, color + '63', 0.8);
    c.fillStyle = color;
    c.fillRect(393, y - 1.5, 3, 3);
    c.textBaseline = 'middle';
    c.font = '600 22px Georgia, serif';
    c.fillText(dim + 'D', 408, y);
    c.font = '500 16px "Space Grotesk", sans-serif';
    c.fillText(name, 449, y);
  }

  /** Driven by the game's clock. No animation or GPU work off screen. */
  render(time: number, dt: number, { keys, justPressed }: InputState, calm: boolean): void {
    const direction = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'));
    const tap = Number(justPressed.has('ArrowRight')) - Number(justPressed.has('ArrowLeft'));
    if (direction || tap) this.turn(direction * dt * 2 + tap * Math.PI / 18);
    const still = calm || this.media.matches;
    const canvas = this.canvas, c = this.c;
    const w = Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio, 2));
    const h = Math.round(w * 536 / 540);
    if (!w) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    } else if (this.last >= 0 && (still || time - this.last < 1 / 35)) return;
    this.last = time;
    const t = still ? 0 : time;
    if (!this.turned) this.angle = 0.3 + 0.68 * Math.sin(t * 0.52);
    const ca = Math.cos(this.angle), sa = Math.sin(this.angle);
    c.setTransform(w / 540, 0, 0, h / 536, 0, 0);
    c.clearRect(0, 0, 540, 536);
    for (const [x, y, r] of stars) {
      c.fillStyle = r > 0.84 ? '#ffeeacaa' : '#9bd4ff80';
      c.fillRect(x, y, 0.45 + r, 0.45 + r);
    }
    this.halo(t);

    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < joints.length; i++) {
      const [x, y, z, r] = joints[i];
      const p = this.pose[i];
      p.x = X + x * ca + z * sa;
      p.y = BODY + y + Math.abs(x) * Math.sin(t * 1.3) * 0.075 + 3 * Math.sin(t);
      p.z = z * ca - x * sa;
      p.r = r;
      lo = Math.min(lo, p.x - r);
      hi = Math.max(hi, p.x + r);
    }
    // Tilt the receiving sheet toward the viewer.
    c.save();
    c.translate(X, PAGE);
    c.transform(1, 0, -0.27, 0.47, 0, 0);
    c.fillStyle = '#ffd58a10';
    c.fillRect(-139, -135, 278, 270);
    for (let i = -5; i <= 5; i++) {
      this.line(-139, i * 27, 139, i * 27, gold + (Math.abs(i) === 5 ? '88' : '2b'));
      this.line(i * 27.8, -135, i * 27.8, 135, gold + (Math.abs(i) === 5 ? '88' : '2b'));
    }
    c.restore();

    const flatY = (y: number) => PAGE + (y - BODY) * 0.47;
    for (const i of [1, 6, 16, 22, 29, 39]) {
      const p = this.pose[i];
      const y = flatY(p.y);
      this.line(p.x, p.y + p.z * 0.27, p.x, y, gold + '74', 0.8);
      this.line(p.x, y, p.x, WIRE, lilac + '60', 0.8);
      this.line(p.x, WIRE, X, SPARK, '#fff1ba61', 0.8);
    }
    c.save();
    c.translate(0, PAGE);
    c.scale(1, 0.47);
    c.translate(0, -BODY);
    c.shadowColor = '#ffae36';
    c.shadowBlur = 12;
    c.fillStyle = gold;
    c.fill(this.silhouette(true));
    c.restore();
    this.figure(t, ca, sa);
    this.star(X, flatY(this.pose[6].y), 4, gold);
    this.line(X - 140, WIRE, X + 140, WIRE, '#a9baff61');
    this.line(lo, WIRE, hi, WIRE, lilac, 3.5);
    this.star(lo, WIRE, 3.6, lilac);
    this.star(hi, WIRE, 3.6, lilac);
    this.star(X, SPARK, 8 + Math.sin(t * 2.2), gold);
    this.label(88, 348, 3, 'Body', aqua);
    this.label(PAGE, 369, 2, 'Shadow', gold);
    this.label(WIRE, 371, 1, 'Thread', lilac);
    this.label(SPARK, X + 23, 0, 'Spark', '#fff5d8');
  }
}
