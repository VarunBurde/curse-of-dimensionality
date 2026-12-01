/**
 * Small animated pictures for the creature cards: how the creature of each dimension senses its
 * world, drawn simply enough for a young child to follow.
 */

const CAPTIONS = [
  'It can only feel the shaking.',
  'Ping… echo! Near things answer first.',
  'One eye sees just one line of colour.',
  'Two eyes, two pictures: that makes depth!',
  'It sees every slice, inside and out, at once.',
  'Time is a road: seed, sapling, tree.',
  'Every choice grows a new branch.',
  'Fold the map, and far worlds touch.',
  'Energy becomes matter, and back again.',
  'Here, the rules of the world are dials.',
  'Up close, a line is a tube you can walk around.',
  'Whole universes float like bubbles.',
];

export function senseCaption(stage: number): string {
  return CAPTIONS[Math.max(0, Math.min(CAPTIONS.length - 1, stage))];
}

export class SenseDiagram {
  private ctx: CanvasRenderingContext2D;
  private stage = 0;
  private raf = 0;
  private start = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
  }

  show(stage: number): void {
    this.stage = stage;
    this.start = performance.now();
    cancelAnimationFrame(this.raf);
    const loop = () => {
      this.draw((performance.now() - this.start) / 1000);
      this.raf = requestAnimationFrame(loop);
    };
    loop();
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
  }

  private draw(t: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(this.canvas.clientWidth * dpr);
    const h = Math.round(this.canvas.clientHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    const c = this.ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0b1222');
    g.addColorStop(1, '#05070d');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.scale(w / 200, h / 140); // draw in a 200 × 140 box
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const pictures = [
      this.spark, this.sonar, this.oneEye, this.twoEyes, this.slices, this.timeRoad,
      this.branches, this.foldMap, this.matterEnergy, this.dials, this.curledTube, this.bubbles,
    ];
    pictures[Math.max(0, Math.min(pictures.length - 1, this.stage))].call(this, c, t);
  }

  // 5D: a seed, a sapling and a tree on one road of time; a marker walks back and forth
  private timeRoad(c: CanvasRenderingContext2D, t: number): void {
    c.strokeStyle = '#ffb800';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(14, 100);
    c.lineTo(186, 100);
    c.stroke();
    c.fillStyle = '#ffd98a';
    c.font = '10px sans-serif';
    c.fillText('PAST', 14, 118);
    c.fillText('FUTURE', 150, 118);
    const stages: [number, number][] = [[40, 6], [100, 22], [160, 44]];
    for (const [x, h] of stages) {
      c.strokeStyle = '#8b5a2b';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x, 100);
      c.lineTo(x, 100 - h);
      c.stroke();
      c.fillStyle = '#4ade80';
      c.beginPath();
      c.arc(x, 100 - h, Math.max(3, h * 0.45), 0, Math.PI * 2);
      c.fill();
    }
    const m = 40 + (Math.sin(t * 0.9) * 0.5 + 0.5) * 120;
    this.glowDot(c, m, 100, 5, '#fff3c4');
    c.fillStyle = '#e2e8f0';
    c.fillText(Math.cos(t * 0.9) > 0 ? 'E · forward →' : '← Q · rewind', m - 30, 20);
  }

  // 7D: a map of worlds folds so two far corners touch
  private foldMap(c: CanvasRenderingContext2D, t: number): void {
    const k = Math.sin(t * 0.8) * 0.5 + 0.5; // 0 flat .. 1 folded
    const w = 150;
    const x0 = 25;
    const fold = x0 + w / 2;
    c.fillStyle = 'rgba(56,189,248,0.18)';
    c.strokeStyle = '#38bdf8';
    c.lineWidth = 1.5;
    c.fillRect(x0, 40, w / 2, 60);
    c.strokeRect(x0, 40, w / 2, 60);
    const rw = (w / 2) * Math.cos(k * Math.PI * 0.92);
    c.fillStyle = 'rgba(244,114,182,0.2)';
    c.strokeStyle = '#f472b6';
    c.beginPath();
    c.moveTo(fold, 40);
    c.lineTo(fold + rw, 40 - k * 18);
    c.lineTo(fold + rw, 100 - k * 18);
    c.lineTo(fold, 100);
    c.closePath();
    c.fill();
    c.stroke();
    this.glowDot(c, x0 + 12, 70, 4, '#fde047');
    this.glowDot(c, fold + rw - 12 * Math.cos(k * Math.PI * 0.92), 70 - k * 18, 4, '#fde047');
    c.fillStyle = '#e2e8f0';
    c.font = '10px sans-serif';
    c.fillText(k > 0.8 ? 'two worlds touch!' : 'fold the map…', 60, 125);
  }

  // 8D: light gathers into a stone, the stone melts back into light
  private matterEnergy(c: CanvasRenderingContext2D, t: number): void {
    const k = Math.sin(t * 1.1) * 0.5 + 0.5; // 1 = matter
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + t * 0.6;
      const r = 14 + (1 - k) * 46;
      this.glowDot(c, 100 + Math.cos(a) * r, 66 + Math.sin(a) * r * 0.7, 1.8, '#fde68a');
    }
    c.fillStyle = `rgba(148,163,184,${k})`;
    c.beginPath();
    c.arc(100, 66, 12 * k + 0.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#e2e8f0';
    c.font = '10px sans-serif';
    c.fillText(k > 0.5 ? 'Q · energy → matter' : 'E · matter → energy', 50, 125);
  }

  // 10D: a rope that looks like a line; zoom in and it's a tube with an ant walking round it
  private curledTube(c: CanvasRenderingContext2D, t: number): void {
    c.strokeStyle = '#c084fc';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(10, 30);
    c.lineTo(190, 30);
    c.stroke();
    c.fillStyle = '#e2e8f0';
    c.font = '10px sans-serif';
    c.fillText('from far: a line', 12, 20);
    c.strokeStyle = '#a78bfa';
    c.lineWidth = 2;
    c.beginPath();
    c.ellipse(60, 90, 10, 26, 0, 0, Math.PI * 2);
    c.stroke();
    c.beginPath();
    c.moveTo(60, 64);
    c.lineTo(170, 64);
    c.moveTo(60, 116);
    c.lineTo(170, 116);
    c.stroke();
    c.beginPath();
    c.ellipse(170, 90, 10, 26, 0, -Math.PI / 2, Math.PI / 2);
    c.stroke();
    const a = t * 1.6;
    this.glowDot(c, 115 + Math.sin(a) * 9, 90 - Math.cos(a) * 26, 4, '#fde047');
    c.fillText('up close: walk around it!', 70, 136);
  }

  private glowDot(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
    c.save();
    c.shadowColor = color;
    c.shadowBlur = 12;
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  // 0D: a point feeling waves pass through it
  private spark(c: CanvasRenderingContext2D, t: number): void {
    for (let i = 0; i < 4; i++) {
      const r = ((t * 30 + i * 25) % 100) + 4;
      c.strokeStyle = `rgba(255,214,140,${1 - r / 104})`;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(100, 70, r, 0, Math.PI * 2);
      c.stroke();
    }
    const shake = Math.sin(t * 18) * 1.5;
    this.glowDot(c, 100 + shake, 70, 5, '#fff3c4');
  }

  // 1D: a bug on a line pings; the echo bounces off a wall and comes back
  private sonar(c: CanvasRenderingContext2D, t: number): void {
    c.strokeStyle = '#67f5d8';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(10, 70);
    c.lineTo(190, 70);
    c.stroke();
    c.fillStyle = '#f5c451';
    c.fillRect(160, 58, 10, 24); // a wall ahead
    const bugX = 60;
    this.glowDot(c, bugX, 70, 7, '#34d399');
    c.fillStyle = '#065f46';
    c.font = 'bold 9px sans-serif';
    const phase = (t % 2) / 2; // 0..1
    const out = phase < 0.5;
    const x = out ? bugX + (160 - bugX) * (phase / 0.5) : 160 - (160 - bugX) * ((phase - 0.5) / 0.5);
    c.strokeStyle = out ? '#a5f3fc' : '#fde047';
    c.lineWidth = 2.5;
    for (let k = 0; k < 3; k++) {
      c.beginPath();
      c.arc(x + (out ? -k * 6 : k * 6), 70, 8 + k * 3, out ? -0.7 : Math.PI - 0.7, out ? 0.7 : Math.PI + 0.7);
      c.stroke();
    }
    c.fillStyle = '#e2e8f0';
    c.font = '11px sans-serif';
    c.fillText(out ? 'ping →' : '← echo!', out ? 80 : 95, 45);
  }

  // 2D: one eye looks at a circle; what it sees is a single line of colour
  private oneEye(c: CanvasRenderingContext2D, t: number): void {
    const ex = 40;
    const ey = 50;
    const cx = 130 + Math.sin(t) * 10;
    c.fillStyle = 'rgba(165,243,252,0.18)';
    c.beginPath();
    c.moveTo(ex, ey);
    c.lineTo(185, 10);
    c.lineTo(185, 90);
    c.closePath();
    c.fill();
    c.fillStyle = '#ff7a59';
    c.beginPath();
    c.ellipse(ex - 6, ey, 14, 10, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(ex + 2, ey, 5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#1e3a8a';
    c.beginPath();
    c.arc(ex + 3.5, ey, 2.5, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#f472b6';
    c.beginPath();
    c.arc(cx, ey, 16, 0, Math.PI * 2);
    c.fill();
    // The strip it sees
    c.fillStyle = '#111827';
    c.fillRect(20, 108, 160, 18);
    const lo = 20 + ((cx - 16 - ex) / (185 - ex)) * 160 * 0.95;
    const hi = 20 + ((cx + 16 - ex) / (185 - ex)) * 160 * 0.95;
    c.fillStyle = '#f472b6';
    c.fillRect(lo, 108, hi - lo, 18);
    c.strokeStyle = 'rgba(255,255,255,0.5)';
    c.strokeRect(20, 108, 160, 18);
  }

  // 3D: two eyes, two slightly different pictures
  private twoEyes(c: CanvasRenderingContext2D, t: number): void {
    // face with two eyes
    c.fillStyle = '#fcd9b6';
    c.beginPath();
    c.ellipse(100, 30, 26, 20, 0, 0, Math.PI * 2);
    c.fill();
    for (const s of [-1, 1]) {
      c.fillStyle = '#fff';
      c.beginPath();
      c.ellipse(100 + s * 10, 28, 6, 4, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#3b2a2a';
      c.beginPath();
      c.arc(100 + s * 10, 28, 2.2, 0, Math.PI * 2);
      c.fill();
    }
    const shift = 7 + Math.sin(t * 1.5) * 4;
    for (const [x0, s, label] of [
      [12, -1, 'LEFT'],
      [108, 1, 'RIGHT'],
    ] as const) {
      c.fillStyle = '#1e293b';
      c.fillRect(x0, 62, 80, 56);
      c.fillStyle = '#22c55e';
      c.fillRect(x0 + 28 - s * shift, 76, 22, 22); // near box shifts a lot
      c.fillStyle = '#60a5fa';
      c.fillRect(x0 + 58 - s * 2, 70, 12, 12); // far box shifts a little
      c.fillStyle = '#cbd5e1';
      c.font = '9px sans-serif';
      c.fillText(label, x0 + 3, 132);
    }
  }

  // 4D: all the slices of a shape, seen at once
  private slices(c: CanvasRenderingContext2D, t: number): void {
    for (let i = 0; i < 5; i++) {
      const s = 10 + 14 * Math.sin(((i + 0.5) / 5) * Math.PI);
      const x = 22 + i * 38;
      const hue = 190 + i * 35;
      c.strokeStyle = `hsl(${hue},90%,65%)`;
      c.lineWidth = 2;
      c.strokeRect(x - s / 2, 70 - s / 2, s, s);
      c.strokeRect(x - s / 2 + 5, 70 - s / 2 - 5, s, s);
      c.beginPath();
      c.moveTo(x - s / 2, 70 - s / 2);
      c.lineTo(x - s / 2 + 5, 70 - s / 2 - 5);
      c.stroke();
    }
    const sel = Math.floor((t * 1.2) % 5);
    c.strokeStyle = '#fff';
    c.strokeRect(22 + sel * 38 - 18, 40, 36, 60);
  }

  // 5D–6D: a life branching like a tree
  private branches(c: CanvasRenderingContext2D, t: number): void {
    const grow = (t * 0.6) % 1.4;
    const branch = (x: number, y: number, a: number, len: number, depth: number) => {
      if (depth > 4 || depth > grow * 4) return;
      const x2 = x + Math.cos(a) * len;
      const y2 = y + Math.sin(a) * len;
      c.strokeStyle = `hsl(${40 + depth * 30},90%,${60 + depth * 5}%)`;
      c.lineWidth = 4 - depth * 0.7;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x2, y2);
      c.stroke();
      branch(x2, y2, a - 0.45, len * 0.72, depth + 1);
      branch(x2, y2, a + 0.45, len * 0.72, depth + 1);
    };
    branch(100, 130, -Math.PI / 2, 38, 0);
    this.glowDot(c, 100, 130, 4, '#fde047');
  }

  // 7D–9D: the rules as dials
  private dials(c: CanvasRenderingContext2D, t: number): void {
    for (const [x, label, v] of [
      [55, 'GRAVITY', Math.sin(t)],
      [145, 'CURVE', Math.sin(t * 0.7 + 1)],
    ] as const) {
      c.strokeStyle = '#334155';
      c.lineWidth = 8;
      c.beginPath();
      c.arc(x, 70, 30, Math.PI * 0.75, Math.PI * 2.25);
      c.stroke();
      c.strokeStyle = '#60a5fa';
      c.beginPath();
      c.arc(x, 70, 30, Math.PI * 0.75, Math.PI * (1.5 + v * 0.75));
      c.stroke();
      c.fillStyle = '#e2e8f0';
      c.font = '10px sans-serif';
      c.textAlign = 'center';
      c.fillText(label, x, 120);
    }
    c.textAlign = 'left';
  }

  // 10D–11D: universes drifting out like bubbles
  private bubbles(c: CanvasRenderingContext2D, t: number): void {
    this.glowDot(c, 100, 120, 10, '#60a5fa');
    for (let i = 0; i < 9; i++) {
      const p = (t * 0.25 + i / 9) % 1;
      const x = 100 + Math.sin(i * 2.3 + t * 0.5) * 60 * p;
      const y = 120 - p * 110;
      const r = 4 + 8 * p;
      c.strokeStyle = `rgba(191,219,254,${1 - p})`;
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.stroke();
    }
  }
}
