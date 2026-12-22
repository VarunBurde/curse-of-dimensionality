import * as THREE from 'three';
import { ballBend, ECHOES, LAMP_BEHIND, LIAR_LAMPS, NEED, sweep, WHEEL_BEATS, WHEELS, wheelAt } from '../../../core/ElevenEchoes';
import { odd } from '../../../core/SevenDirections';
import { fate } from '../../../core/EightDirections';

const W = 480, H = 300, TAU = Math.PI * 2;
export type EchoNews = 'hit' | 'miss' | 'done' | null;

/** 11D IV · the window over a lamp: ten seconds of the world it remembers. */
export class EchoPane {
  readonly sprite: THREE.Sprite;
  /** The world on show, or −1. */
  dim = -1;
  /** Missed twice: the windows widen. */
  private misses = 0;
  private t = 0;
  private hits = 0;
  private dial = 0;
  private flash = 0;
  private good = false;
  private closing = 0;
  private c: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;

  constructor() {
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    this.c = cv.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthTest: false }));
    this.sprite.scale.set(4.2, 4.2 * (H / W), 1);
    this.sprite.renderOrder = 20;
    this.sprite.visible = false;
  }
  open(dim: number, at: THREE.Vector3): void {
    this.dim = dim;
    this.t = this.hits = this.flash = this.closing = this.misses = 0;
    this.dial = ECHOES[dim].start ?? 0;
    this.sprite.position.set(at.x, at.y + 3.1, at.z);
    this.sprite.visible = true;
  }
  close(): void {
    this.dim = -1;
    this.sprite.visible = false;
  }
  private get value(): number {
    const e = ECHOES[this.dim];
    return e.kind === 'dial' ? this.dial : sweep(this.t, e.period!);
  }
  turn(by: number): boolean {
    const e = ECHOES[this.dim], v = Math.max(0, Math.min(e.max ?? 0, this.dial + by));
    if (e.kind !== 'dial' || v === this.dial || this.closing) return false;
    this.dial = v;
    return true;
  }
  /** SPACE. */
  press(): EchoNews {
    if (this.t < 0.2 || this.closing || this.flash > 0.5) return null;
    const e = ECHOES[this.dim];
    this.good = e.right(this.value, 1 + 0.4 * Math.min(3, this.misses));
    this.flash = 1;
    if (!this.good) {
      this.hits = 0;
      this.misses++;
      return 'miss';
    }
    if (e.kind === 'beat' && ++this.hits < NEED) return 'hit';
    this.closing = 0.9;
    return 'hit';
  }
  update(dt: number): EchoNews {
    if (this.dim < 0) return null;
    // A stopped thing stays stopped for a moment, so you can see where
    if (this.flash <= 0 || ECHOES[this.dim].kind === 'beat') this.t += dt;
    this.flash = Math.max(0, this.flash - dt * 1.6);
    this.draw();
    if (this.closing > 0 && (this.closing -= dt) <= 0) {
      this.close();
      return 'done';
    }
    return null;
  }

  private dot(x: number, y: number, r: number, colour: string): void {
    const c = this.c;
    c.fillStyle = colour;
    c.beginPath();
    c.arc(x, y, Math.max(0, r), 0, TAU);
    c.fill();
  }
  private ring(x: number, y: number, r: number, colour: string, w = 3): void {
    const c = this.c;
    c.strokeStyle = colour;
    c.lineWidth = w;
    c.beginPath();
    c.arc(x, y, Math.max(0, r), 0, TAU);
    c.stroke();
  }
  private line(x0: number, y0: number, x1: number, y1: number, colour: string, w = 3): void {
    const c = this.c;
    c.strokeStyle = colour;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.stroke();
  }
  private words(s: string, x: number, y: number, size = 18, colour = '#e9d5ff'): void {
    const c = this.c;
    c.fillStyle = colour;
    c.font = `600 ${size}px "Space Grotesk", sans-serif`;
    c.textAlign = 'center';
    c.fillText(s, x, y);
  }

  private draw(): void {
    const c = this.c, v = this.value, e = ECHOES[this.dim];
    c.clearRect(0, 0, W, H);
    c.fillStyle = 'rgba(9,5,32,0.92)';
    c.beginPath();
    c.roundRect(4, 4, W - 8, H - 8, 22);
    c.fill();
    c.lineWidth = 5;
    c.strokeStyle = this.flash > 0 ? (this.good ? '#6ee7b7' : '#f87171') : '#fde68a';
    c.stroke();
    this.words(`${this.dim}D`, 38, 36, 22, '#fde68a');
    this.pictures[this.dim](v);
    if (e.kind === 'beat') for (let i = 0; i < NEED; i++) this.dot(W / 2 - 30 + i * 30, 270, 8, i < this.hits ? '#6ee7b7' : '#475569');
    else if (e.kind === 'dial') this.words('Q  ◀   ▶  E', W / 2, 278, 18, '#94a3b8');
    if (this.flash > 0) this.words(this.good ? '✓' : '✕', W - 38, 42, 30, this.good ? '#6ee7b7' : '#f87171');
    this.tex.needsUpdate = true;
  }

  private pictures: ((v: number) => void)[] = [
    // 0D: a point that swells
    (v) => {
      this.ring(240, 145, 80, '#475569', 2);
      this.dot(240, 145, 8 + v * 72, `rgba(255,240,200,${0.25 + v * 0.7})`);
      this.dot(240, 145, 6, '#ffffff');
    },
    // 1D: beads on a wire
    (v) => {
      const k = (this.t % 2.4) / 2.4, x = -150 * Math.max(0, 1 - k * 2);
      this.line(30, 150, 450, 150, '#67f5d8', 2);
      for (let i = 0; i < 5; i++) this.dot(180 + i * 30, 150, 14, i < 3 ? '#fde68a' : '#94a3b8');
      for (let i = 0; i < 3; i++) this.ring(90 + i * 30 + x * 0.3, 150, 14, '#fde68a');
      for (let i = 0; i < v; i++) this.dot(345 + i * 26 + Math.max(0, k - 0.5) * 30, 150, 12, '#6ee7b7');
      this.words(`${v} FLY OUT`, 390, 205);
    },
    // 2D: a ball sinking through a page
    (v) => {
      const y = 80 + v * 130, r = 55, cut = Math.sqrt(Math.max(0, r * r - (y - 145) ** 2));
      this.ring(140, y, r, '#fbcfe8');
      this.line(50, 145, 230, 145, '#fde68a', 4);
      this.ring(350, 145, 75, '#475569', 2);
      this.dot(350, 145, cut, '#f472b6');
      this.words('ON THE PAGE', 350, 245, 14);
    },
    // 3D: throw speeds round a world
    (v) => {
      const s = v * 2, land = s < 1, gone = s >= Math.SQRT2;
      this.dot(170, 155, 34, '#38bdf8');
      c2(this.c, land ? '#fb923c' : gone ? '#f87171' : '#6ee7b7');
      const h = s * s, e2 = h - 1; // p = h·r, eccentricity from a sideways throw at the top
      this.c.beginPath();
      for (let i = 0; i <= 80; i++) {
        const a = (i / 80) * (land || !gone ? TAU : 2.2), r = (62 * h) / (1 + e2 * Math.cos(a));
        if (r < 34 || r > 260) break;
        this.c.lineTo(170 + r * Math.sin(a), 155 - r * Math.cos(a));
      }
      this.c.stroke();
      this.line(420, 240, 420, 60, '#475569', 8);
      this.dot(420, 240 - v * 180, 11, '#fde68a');
      this.words('SPEED', 420, 40, 14);
    },
    // 4D: a sandal turning over through W
    (v) => {
      const flip = Math.cos((v * Math.PI) / 4);
      const foot = (x: number, sx: number, colour: string) => {
        const c = this.c;
        c.save();
        c.translate(x, 150);
        c.scale(Math.abs(sx) < 0.08 ? 0.08 : sx, 1);
        c.fillStyle = colour;
        c.beginPath();
        c.moveTo(-24, 70);
        c.bezierCurveTo(-34, 10, -46, -60, -6, -72);
        c.bezierCurveTo(44, -70, 30, 0, 22, 70);
        c.closePath();
        c.fill();
        c.restore();
      };
      foot(140, flip, '#22d3ee');
      foot(340, -1, 'rgba(244,114,182,0.45)');
      this.words(`${v * 45}° THROUGH W`, 140, 255, 15);
    },
    // 5D: two lanterns round two hidden circles
    (v) => {
      const p = this.t / 8;
      [[150, 2, '#fbbf24'], [330, 3, '#67e8f9']].forEach(([x, n, colour]) => {
        const a = p * TAU * (n as number);
        this.ring(x as number, 155, 70, '#475569', 2);
        this.words('▲', x as number, 78, 18, '#fde68a');
        this.dot((x as number) + 70 * Math.sin(a), 155 - 70 * Math.cos(a), 12, colour as string);
      });
      if (v < 0.03) this.ring(240, 155, 26, '#fde68a', 5);
    },
    // 6D: three wheels, three speeds
    (v) => {
      WHEELS.forEach((_, i) => {
        const x = 110 + i * 130, a = (wheelAt(i, v) / WHEEL_BEATS) * TAU;
        this.ring(x, 145, 46, ['#fbbf24', '#f472b6', '#67e8f9'][i]);
        this.line(x, 145, x + 40 * Math.sin(a), 145 + 40 * Math.cos(a), '#ffffff', 5);
        this.words('▼', x, 215, 14, '#94a3b8');
      });
      this.words(`BEAT ${v}`, 240, 250, 16);
    },
    // 7D: seven lamps in three circles; each circle should hold an even number of lit ones
    (v) => {
      const at: [number, number][] = [[0, 0], [-78, 38], [78, 38], [0, 62], [0, -72], [-46, -20], [46, -20], [0, 12]];
      const centre: [number, number][] = [[-38, 26], [38, 26], [0, -34]];
      centre.forEach(([x, y], b) => {
        const bad = odd(LIAR_LAMPS, b);
        this.c.setLineDash(bad ? [10, 7] : []);
        this.ring(240 + x, 145 + y, 72, bad ? '#f87171' : '#6ee7b7');
        this.c.setLineDash([]);
      });
      for (let n = 1; n <= 7; n++) {
        const [x, y] = at[n];
        this.dot(240 + x, 145 + y, 13, LIAR_LAMPS[n - 1] ? '#fde68a' : '#1e293b');
        this.words(String(n), 240 + x, 150 + y, 14, LIAR_LAMPS[n - 1] ? '#1e1b4b' : '#cbd5e1');
        if (n === v) this.ring(240 + x, 145 + y, 19, '#ffffff', 3);
      }
      this.words('SOLID: EVEN', 74, 120, 13, '#6ee7b7');
      this.words('DASHED: ODD', 74, 140, 13, '#f87171');
    },
    // 8D: how much matter
    (v) => {
      const f = fate(v), r = 14 + v * 6;
      this.dot(240, 140, r, f === 'dwarf' ? '#7c2d12' : f === 'star' ? '#fde047' : '#60a5fa');
      if (f === 'star') for (let i = 0; i < 12; i++) this.line(240 + (r + 8) * Math.cos((i * TAU) / 12), 140 + (r + 8) * Math.sin((i * TAU) / 12), 240 + (r + 24) * Math.cos((i * TAU) / 12), 140 + (r + 24) * Math.sin((i * TAU) / 12), '#fde047');
      this.words(f === 'dwarf' ? 'NEVER LIGHTS' : f === 'star' ? 'BURNS LONG AND STEADY' : 'BURNS OUT TOO SOON', 240, 250, 16);
    },
    // 9D: light bending round a dark star
    (v) => {
      this.dot(240, 150, 20, '#000000');
      this.ring(240, 150, 22, '#a78bfa', 2);
      const y = 150 - v * 85, end = 150 - ballBend(v) * 85;
      this.line(30, y, 240, y, '#fde68a');
      this.line(240, y, 440, Math.max(20, Math.min(285, end)), '#fde68a');
      this.ring(440, 150 - LAMP_BEHIND * 85, 15, '#6ee7b7', 4);
    },
    // 10D: a big circle's song, and a small one's
    (v) => {
      const small = v;
      this.ring(110, 130, 66, '#f0abfc');
      this.ring(360, 130, 66 / Math.max(1, small), '#6ee7b7', 4);
      this.words('3 WIDE', 110, 225, 16);
      this.words(v ? `1/${v} WIDE` : 'NO CIRCLE', 360, 225, 16);
      for (let i = 1; i <= 4; i++) {
        this.line(196, 230 - i * 40, 226, 230 - i * 40, '#f0abfc', 5);
        this.line(250, 230 - (i * 40 * v) / 3, 280, 230 - (i * 40 * v) / 3, '#6ee7b7', 5);
      }
    },
  ];
}
function c2(c: CanvasRenderingContext2D, colour: string): void {
  c.strokeStyle = colour;
  c.lineWidth = 3;
}
