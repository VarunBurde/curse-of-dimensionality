export const tau = Math.PI * 2;
export const gold = '#ffce70',
  jade = '#6affe1',
  ink = '#081526',
  pearl = '#fff3d5',
  rose = '#ff8785',
  lilac = '#c6aaFF';
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
type Colour = string | CanvasGradient;

/** Small vector primitives shared by the painted scenes and their atlas miniatures. */
export class Paint {
  constructor(readonly c: CanvasRenderingContext2D) {}
  line(x: number, y: number, u: number, v: number, colour: Colour, thickness = 2) {
    const c = this.c;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.strokeStyle = colour;
    c.lineWidth = thickness;
    c.stroke();
  }
  path(coords: number[], colour: Colour, border?: string, width = 1) {
    const c = this.c;
    c.beginPath();
    c.moveTo(coords[0], coords[1]);
    for (let i = 2; i < coords.length; i += 2) c.lineTo(coords[i], coords[i + 1]);
    c.closePath();
    c.fillStyle = colour;
    c.fill();
    if (border) {
      c.strokeStyle = border;
      c.lineWidth = width;
      c.stroke();
    }
  }
  box(x: number, y: number, w: number, h: number, r: number, colour: Colour, border?: string, width = 1) {
    const c = this.c;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = colour;
    c.fill();
    if (border) {
      c.strokeStyle = border;
      c.lineWidth = width;
      c.stroke();
    }
  }
  circle(x: number, y: number, r: number, colour: Colour, border?: string, width = 1) {
    const c = this.c;
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fillStyle = colour;
    c.fill();
    if (border) {
      c.strokeStyle = border;
      c.lineWidth = width;
      c.stroke();
    }
  }
  ring(x: number, y: number, r: number, stroke: string, width = 1) {
    this.circle(x, y, r, 'transparent', stroke, width);
  }
  glow(x: number, y: number, r: number, colour: string, strength = '65') {
    const gradient = this.c.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, colour + strength);
    gradient.addColorStop(1, colour + '00');
    this.c.fillStyle = gradient;
    this.c.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  star(x: number, y: number, r: number, colour = gold) {
    this.glow(x, y, r * 2.5, colour, 'a0');
    this.path(
      [
        x,
        y - r,
        x + r * 0.2,
        y - r * 0.2,
        x + r * 0.82,
        y,
        x + r * 0.2,
        y + r * 0.2,
        x,
        y + r,
        x - r * 0.2,
        y + r * 0.2,
        x - r * 0.82,
        y,
        x - r * 0.2,
        y - r * 0.2,
      ],
      colour
    );
    this.circle(x, y, r * 0.17, pearl);
  }
  label(x: number, y: number, s: string, size = 20, colour = pearl) {
    const c = this.c;
    c.font = '600 ' + size + 'px "Space Grotesk", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = colour;
    c.shadowColor = '#040816';
    c.shadowBlur = 4;
    c.fillText(s, x, y);
    c.shadowBlur = 0;
  }
  /** Ajita's flame, with a pair of small ink eyes and a flickering wick. */
  spirit(x: number, y: number, r: number, colour: string, t: number) {
    const c = this.c;
    this.glow(x, y, r * 2.75, colour, '95');
    c.save();
    c.translate(x, y);
    c.scale(r, r);
    c.beginPath();
    c.moveTo(-0.92, 0.04);
    c.bezierCurveTo(-0.92, -0.71, -0.14, -0.82, 0.18 + 0.18 * Math.sin(t * 3), -1.66);
    c.bezierCurveTo(0.26, -0.8, 1.08, -0.69, 0.93, 0.24);
    c.bezierCurveTo(0.76, 1.21, -0.89, 1.18, -0.92, 0.04);
    const g = c.createLinearGradient(0, -1, 0, 1);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.56, colour);
    g.addColorStop(1, colour + 'aa');
    c.fillStyle = g;
    c.fill();
    c.lineWidth = 0.055;
    c.strokeStyle = pearl;
    c.stroke();
    this.circle(-0.28, 0.03, 0.115, ink);
    this.circle(0.28, 0.03, 0.115, ink);
    this.circle(-0.68, 0.26, 0.11, '#ffffffa0');
    this.circle(0.68, 0.26, 0.11, '#ffffffa0');
    c.restore();
  }
  bell(x: number, y: number, r: number, colour = gold) {
    const c = this.c;
    this.glow(x, y, r * 2.1, colour, '60');
    c.save();
    c.translate(x, y);
    c.scale(r, r);
    this.ring(0, -0.91, 0.17, colour, 0.1);
    this.circle(0, 0.68, 0.16, colour);
    c.beginPath();
    c.moveTo(-0.83, 0.43);
    c.bezierCurveTo(-0.46, 0.28, -0.75, -0.78, 0, -0.78);
    c.bezierCurveTo(0.75, -0.78, 0.46, 0.28, 0.83, 0.43);
    c.closePath();
    const gradient = c.createLinearGradient(-0.88, 0, 0.88, 0);
    gradient.addColorStop(0, colour);
    gradient.addColorStop(0.29, pearl);
    gradient.addColorStop(0.65, colour);
    gradient.addColorStop(1, '#ae6323');
    c.fillStyle = gradient;
    c.fill();
    this.line(-0.76, 0.39, 0.76, 0.39, '#613314', 0.06);
    this.line(-0.85, 0.52, 0.85, 0.52, colour, 0.13);
    this.star(0, -0.08, 0.27, '#aa561c');
    c.restore();
  }
}

/** Paint the mountains, bells and their reflections once on resize. The
 * board is independent so a move does not regenerate the landscape. */
export function night(canvas: HTMLCanvasElement, hue: number) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const scale = Math.min(2, window.devicePixelRatio);
  canvas.width = w * scale;
  canvas.height = h * scale;
  const c = canvas.getContext('2d')!,
    b = new Paint(c);
  c.scale(scale, scale);
  let seed = 157 + hue;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const horizon = h * 0.7;
  const tone = (l: number, s = 55) => `hsl(${hue} ${s}% ${l}%)`;
  const sky = c.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#030919');
  sky.addColorStop(0.38, tone(15));
  sky.addColorStop(0.69, tone(43));
  sky.addColorStop(0.71, tone(22));
  sky.addColorStop(1, '#050c1b');
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < Math.round((w * h) / 2300); i++) {
    const x = rand() * w,
      y = rand() * horizon;
    if (i % 16 === 0) b.star(x, y, 1.1 + rand() * 2, pearl);
    else b.circle(x, y, 0.24 + rand() * 0.94, '#ece9ff99');
  }
  const moonX = w * 0.82,
    moonY = h * 0.33,
    radius = Math.min(w, h) * 0.06;
  b.glow(moonX, moonY, radius * 4.7, '#ffe8bf', '60');
  b.ring(moonX, moonY, radius * 1.4, '#ffdda94a');
  b.ring(moonX, moonY, radius * 1.55, '#ffdda92e');
  b.circle(moonX, moonY, radius, '#ffdfad');
  b.circle(moonX - radius * 0.27, moonY - radius * 0.17, radius * 0.95, tone(19));
  for (let row = 0; row < 5; row++) {
    // Receding ridges, each with a slightly broken edge.
    const pts = [0, horizon];
    let noise = 0;
    for (let x = 0; x < w + 6; x += 5) {
      noise = noise * 0.85 + rand() * 0.018 - 0.009;
      const slope = Math.abs(x / w - 0.5);
      const a =
        0.08 * Math.sin(x * 0.013 + row * 3) + 0.05 * Math.sin(x * 0.026 + row) + 0.02 * Math.sin(x * 0.095) + noise;
      pts.push(x, horizon - h * (0.31 - row * 0.061 + slope * 0.1 + a) * (0.48 + slope));
    }
    pts.push(w, horizon);
    b.path(pts, tone(31 - row * 5, 42 + row * 3));
  }
  b.line(0, horizon, w, horizon, '#ffc67955');
  for (let i = 0; i < 790; i++) {
    const v = rand(),
      y = horizon + v * (h - horizon),
      x = rand() * w;
    const len = rand() * w * 0.057;
    b.line(x, y, x + len, y, Math.abs(x - moonX) < w * v * 0.075 ? '#ffc67290' : '#bee9ff20', rand() * 1.7);
  }
  // A temple across the water.
  for (let i = 0; i < 5; i++) {
    const m = Math.min(w, h) * 0.08 * (i === 2 ? 1.65 : 0.66 + rand() * 0.45);
    const x = w * 0.13 + (i - 2) * Math.min(w, h) * 0.049;
    b.box(x - m * 0.23, horizon - m * 0.37, m * 0.46, m * 0.37, 0, '#061424');
    for (let j = 0; j < 6; j++) {
      const y = horizon - m * (0.34 + j * 0.087),
        r = m * (0.31 - j * 0.045);
      b.path([x - r, y, x - r * 0.67, y - m * 0.06, x, y - m * 0.24, x + r * 0.67, y - m * 0.06, x + r, y], '#061424');
    }
    b.line(x, horizon - m, x, horizon - m * 1.1, gold, 1);
    b.circle(x, horizon - m * 1.1, 1.6, gold);
    for (let j = -1; j <= 1; j++) b.box(x + j * m * 0.119 - 1.4, horizon - m * 0.245, 2.8, m * 0.107, 1, gold);
    b.glow(x, horizon - m * 0.18, m * 0.28, gold, '40');
  }
  // Strands of gold and suspended bells frame the sky.
  for (const side of [1, -1]) {
    c.save();
    if (side < 0) {
      c.translate(w, 0);
      c.scale(-1, 1);
    }
    const reach = Math.min(w * 0.34, 420);
    for (let i = 0; i <= 54; i++) {
      const t = i / 54,
        x = t * reach,
        y = h * (0.08 + 0.12 * Math.sin(t * Math.PI) - 0.11 * t);
      b.circle(x, y, 1.5, '#d7a764b0');
      if (i % 12 === 3) {
        const drop = (0.04 + 0.11 * rand()) * h;
        b.line(x, y, x, y + drop, '#fdc56c80', 1);
        b.bell(x, y + drop, Math.min(12, w * 0.009));
      }
    }
    for (let i = 0; i < 180; i++) {
      const x = rand() * w * 0.26;
      const y = h - rand() * h * 0.22 * Math.exp(-x / (w * 0.085));
      c.fillStyle = '#040c17';
      c.beginPath();
      c.ellipse(x, y, rand() * 22 + 2, 6 + rand() * 22, rand(), 0, tau);
      c.fill();
    }
    c.restore();
  }
  const shade = c.createRadialGradient(w * 0.5, h * 0.54, 0, w * 0.5, h * 0.54, w * 0.51);
  shade.addColorStop(0, '#020816e8');
  shade.addColorStop(0.53, '#040c1aaa');
  shade.addColorStop(0.96, '#040c1a10');
  c.fillStyle = shade;
  c.fillRect(0, 0, w, h);
}
