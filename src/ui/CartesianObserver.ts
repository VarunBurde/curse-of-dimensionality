import { ChamberController } from '../core/types';

/**
 * Live "Higher-Dimensional Cartesian Observer" HUD schematic.
 * Renders a crisp 2D Cartesian coordinate plane alongside the 3D WebGL view,
 * explicitly labeling the axes the player inhabits vs. the MISSING (N+1)D axis
 * that explains every puzzle visually in real time.
 */
export class CartesianObserver {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private headerAxesEl: HTMLElement;
  private captionEl: HTMLElement;
  private titleEl: HTMLElement;
  private visible = true;

  private readonly logicalW = 264;
  private readonly logicalH = 176;

  constructor() {
    this.container = document.getElementById('cartesian-panel')!;
    this.canvas = document.getElementById('cartesian-canvas') as HTMLCanvasElement;
    this.headerAxesEl = document.getElementById('cartesian-missing-tag')!;
    this.captionEl = document.getElementById('cartesian-caption')!;
    this.titleEl = this.container.querySelector('.cartesian-title') as HTMLElement;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = this.logicalW * dpr;
    this.canvas.height = this.logicalH * dpr;
    this.canvas.style.width = `${this.logicalW}px`;
    this.canvas.style.height = `${this.logicalH}px`;

    const context = this.canvas.getContext('2d');
    if (!context) throw new Error('Could not initialize 2D CartesianObserver canvas');
    this.ctx = context;
    this.ctx.scale(dpr, dpr);
  }

  toggle(): boolean {
    this.visible = !this.visible;
    this.container.classList.toggle('hidden', !this.visible);
    return this.visible;
  }

  isVisible(): boolean {
    return this.visible;
  }

  setVisible(show: boolean): void {
    this.visible = show;
    this.container.classList.toggle('hidden', !this.visible);
  }

  render(stageIndex: number, lockIndex: number, elapsed: number, chamber: ChamberController | null): void {
    if (!this.visible || !chamber) return;
    // Read-only live chamber fields for mathematically synced diagrams
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ch = chamber as any;
    const c = this.ctx;
    const W = this.logicalW;
    const H = this.logicalH;

    // Clear with crisp blueprint background
    c.clearRect(0, 0, W, H);
    c.fillStyle = '#050812';
    c.fillRect(0, 0, W, H);

    // Subtle Cartesian grid
    c.strokeStyle = 'rgba(148, 163, 184, 0.11)';
    c.lineWidth = 1;
    for (let x = 22; x < W; x += 22) {
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x, H);
      c.stroke();
    }
    for (let y = 22; y < H; y += 22) {
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(W, y);
      c.stroke();
    }

    // Human-scale worlds draw their own "view from one dimension up"
    if (typeof ch.drawHigherView === 'function') {
      const view = ch.drawHigherView(c, W, H, elapsed) as { title: string; tag: string; caption: string };
      if (this.titleEl.textContent !== view.title) this.titleEl.textContent = view.title;
      if (this.headerAxesEl.textContent !== view.tag) this.headerAxesEl.textContent = view.tag;
      if (this.captionEl.textContent !== view.caption) this.captionEl.textContent = view.caption;
      return;
    }
    if (this.titleEl.textContent !== 'CARTESIAN VIEW') this.titleEl.textContent = 'CARTESIAN VIEW';

    switch (stageIndex) {
      case 0:
        this.draw0D(c, W, H, lockIndex, elapsed, ch);
        break;
      case 1:
        this.draw1D(c, W, H, lockIndex, elapsed, ch);
        break;
      case 2:
        this.draw2D(c, W, H, lockIndex, elapsed, ch);
        break;
      case 3:
        this.draw3D(c, W, H, lockIndex, elapsed, ch);
        break;
      case 4:
        this.draw4D(c, W, H, lockIndex, elapsed, ch);
        break;
      default:
        break;
    }
  }

  private drawAxisLine(
    c: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    dashed = false,
    width = 1.5
  ): void {
    c.save();
    c.strokeStyle = color;
    c.lineWidth = width;
    if (dashed) c.setLineDash([4, 4]);
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
    c.restore();
  }

  private label(
    c: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    color = '#cbd5e1',
    align: CanvasTextAlign = 'left'
  ): void {
    c.save();
    c.font = '600 9px "JetBrains Mono", monospace';
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(text, x, y);
    c.restore();
  }

  private dot(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
    c.save();
    c.fillStyle = color;
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  private drawBacteriumIcon(c: CanvasRenderingContext2D, x: number, y: number, elapsed: number): void {
    c.save();
    // Wavy flagellum trailing left
    c.strokeStyle = '#67f5d8';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(x - 6, y);
    c.quadraticCurveTo(x - 11, y + Math.sin(elapsed * 11) * 4, x - 16, y - Math.sin(elapsed * 11) * 3);
    c.stroke();
    // Glowing bacillus capsule
    c.fillStyle = '#38f9d7';
    c.beginPath();
    c.ellipse(x, y, 7.5, 3.6, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(x + 3.5, y - 1, 1.3, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  private drawFlatwormIcon(c: CanvasRenderingContext2D, x: number, y: number, elapsed: number): void {
    c.save();
    // Undulating flatworm tail
    c.strokeStyle = '#f5c451';
    c.lineWidth = 4.2;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x - 8, y + Math.sin(elapsed * 7) * 3.5, x - 16, y - Math.sin(elapsed * 7) * 2.5);
    c.stroke();
    // Glowing flatworm head & tiny eyespot
    c.fillStyle = '#fff3b0';
    c.beginPath();
    c.arc(x + 1, y, 4.2, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#050814';
    c.beginPath();
    c.arc(x + 2.5, y - 1.2, 1.1, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  private drawHumanAndWatcher(
    c: CanvasRenderingContext2D,
    hx: number,
    hy: number,
    wx: number,
    wy: number,
    elapsed: number
  ): void {
    c.save();
    // Volumetric gaze beam from the 4D Higher-Dimensional Eye straight onto the 3D Human!
    const grad = c.createLinearGradient(wx, wy, hx, hy);
    grad.addColorStop(0, 'rgba(0, 240, 255, 0.34)');
    grad.addColorStop(1, 'rgba(255, 0, 170, 0.04)');
    c.fillStyle = grad;
    c.beginPath();
    c.moveTo(wx, wy);
    c.lineTo(hx - 14, hy + 4);
    c.lineTo(hx + 14, hy + 4);
    c.closePath();
    c.fill();

    // Glowing 4D Higher-Dimensional Eye above!
    c.strokeStyle = '#f5c451';
    c.lineWidth = 1.4;
    c.beginPath();
    c.ellipse(wx, wy, 11, 6 + Math.sin(elapsed * 2.5) * 0.8, 0, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = '#00f0ff';
    c.beginPath();
    c.arc(wx, wy, 4.2, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#050812';
    c.beginPath();
    c.arc(wx, wy, 1.8, 0, Math.PI * 2);
    c.fill();

    // Stylized 3D Human silhouette below
    c.strokeStyle = '#6ee7b7';
    c.lineWidth = 1.8;
    c.beginPath();
    c.arc(hx, hy - 12, 3, 0, Math.PI * 2); // head
    c.moveTo(hx, hy - 9);
    c.lineTo(hx, hy - 2); // torso
    c.moveTo(hx - 4, hy - 6);
    c.lineTo(hx + 4, hy - 6); // arms
    c.moveTo(hx, hy - 2);
    c.lineTo(hx - 3, hy + 3); // left leg
    c.moveTo(hx, hy - 2);
    c.lineTo(hx + 3, hy + 3); // right leg
    c.stroke();
    c.restore();
  }

  // ==================== 0D: Missing X Axis ====================
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private draw0D(c: CanvasRenderingContext2D, W: number, H: number, lock: number, elapsed: number, ch: any): void {
    const cx = W * 0.5;
    const cy = H * 0.54;
    this.headerAxesEl.textContent = 'MISSING: X (LENGTH)';

    // Hidden X-axis (dashed!)
    this.drawAxisLine(c, 16, cy, W - 16, cy, 'rgba(0, 240, 255, 0.55)', true, 1.5);
    this.label(c, '−X (HIDDEN)', 14, cy - 8, '#00f0ff');
    this.label(c, '+X (HIDDEN)', W - 14, cy - 8, '#f5c451', 'right');

    // Vertical observation slice at x = 0 (the ONLY point 0D experiences!)
    this.drawAxisLine(c, cx, 18, cx, H - 18, 'rgba(255,255,255,0.28)', true, 1);
    this.label(c, 'YOU = POINT (0)', cx, 14, '#ffffff', 'center');

    if (lock === 0) {
      // Unseen 1D standing wave traveling across hidden X
      c.strokeStyle = '#00f0ff';
      c.lineWidth = 2;
      c.beginPath();
      for (let px = 18; px <= W - 18; px += 3) {
        const xn = (px - cx) / 52;
        const val = 0.55 * Math.sin(elapsed * 2.1 - xn * 2.2) + 0.45 * Math.sin(elapsed * 3.15 + xn * 2.2);
        const py = cy - val * 36;
        if (px === 18) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.stroke();

      const amp0 = 0.55 * Math.sin(elapsed * 2.1) + 0.45 * Math.sin(elapsed * 3.15);
      this.dot(c, cx, cy - amp0 * 36, 5.5, amp0 > 0.56 ? '#ffe082' : '#ffffff');
      this.captionEl.textContent = '0D has no X-space: you only feel the 1D wave’s height right at x = 0.';
    } else if (lock === 1) {
      const phase = Math.sin(elapsed * 1.45);
      const coldX = cx - 64 + Math.max(0, -phase) * 44;
      const warmX = cx + 64 - Math.max(0, phase) * 44;
      this.dot(c, coldX, cy, 7, '#00f0ff');
      this.dot(c, warmX, cy, 7, '#ffc857');
      this.label(c, 'COLD [A]', coldX, cy + 20, '#00f0ff', 'center');
      this.label(c, 'WARM [D]', warmX, cy + 20, '#ffc857', 'center');
      this.dot(c, cx, cy, 5, '#ffffff');
      this.captionEl.textContent = 'Two opposite tides arrive from unseen −X and +X through one point.';
    } else if (lock === 2) {
      // The rhythm drawn as beats along TIME: the one direction even a point has
      const pattern: number[] = [[0, 0.55, 1.1], [0, 0.4, 0.8, 1.6], [0, 0.3, 0.9, 1.2, 1.8]][Math.min(2, ch.rhythmRound ?? 0)];
      const x0 = 24;
      const span = W - 48;
      this.drawAxisLine(c, x0, cy + 30, x0 + span, cy + 30, '#94a3b8', false, 1.5);
      this.label(c, 'TIME →', x0 + span - 40, cy + 46, '#94a3b8');
      pattern.forEach((p) => this.dot(c, x0 + (p / 2) * span, cy - 10, 6, '#ffe082'));
      const taps: number[] = ch.rhythmTaps ?? [];
      if (taps.length > 0) taps.forEach((t) => this.dot(c, x0 + ((t - taps[0]) / 2) * span, cy + 14, 5, '#4ade80'));
      this.label(c, 'NĀRADA', 6, cy - 26, '#ffe082');
      this.label(c, 'YOU', 6, cy + 4, '#4ade80');
      this.captionEl.textContent = 'A point has no length, but it has time: beats come before and after each other.';
    } else if (lock === 3) {
      // Two waves and their sum: nearly equal notes make "beats" (the sum swells and fades)
      const f2 = ch.myNote ?? 1;
      const x0 = 14;
      const span = W - 28;
      const wave = (y0: number, color: string, fn: (u: number) => number, amp: number) => {
        c.strokeStyle = color;
        c.lineWidth = 1.5;
        c.beginPath();
        for (let i = 0; i <= 160; i++) {
          const u = i / 160;
          const y = y0 - fn(u) * amp;
          if (i === 0) c.moveTo(x0 + u * span, y);
          else c.lineTo(x0 + u * span, y);
        }
        c.stroke();
      };
      const k = 28 * Math.PI;
      wave(34, '#ffe082', (u) => Math.sin(u * k), 10);
      wave(70, '#f472b6', (u) => Math.sin(u * k * f2), 10);
      wave(124, Math.abs(f2 - 1) < 0.018 ? '#4ade80' : '#e2e8f0', (u) => (Math.sin(u * k) + Math.sin(u * k * f2)) / 2, 18);
      this.label(c, 'NĀRADA', 6, 22, '#ffe082');
      this.label(c, 'YOU', 6, 58, '#f472b6');
      this.label(c, 'TOGETHER', 6, 98, '#e2e8f0');
      this.captionEl.textContent = 'Nearly the same notes add up to a sound that swells and fades: beats. Exactly the same: no wobble at all.';
    } else if (lock === 4) {
      // The incoming wave, yours (shifted), and their sum
      const ph = ch.myPhase ?? 0;
      const x0 = 14;
      const span = W - 28;
      const wave = (y0: number, color: string, fn: (u: number) => number, amp: number) => {
        c.strokeStyle = color;
        c.lineWidth = 1.6;
        c.beginPath();
        for (let i = 0; i <= 120; i++) {
          const u = i / 120;
          const y = y0 - fn(u) * amp;
          if (i === 0) c.moveTo(x0 + u * span, y);
          else c.lineTo(x0 + u * span, y);
        }
        c.stroke();
      };
      const k = 6 * Math.PI;
      const t0 = elapsed * 3;
      wave(34, '#ffe082', (u) => Math.sin(u * k - t0), 10);
      wave(70, '#f472b6', (u) => Math.sin(u * k - t0 + ph), 10);
      const calm = Math.abs(Math.cos(ph / 2)) < 0.07;
      wave(124, calm ? '#4ade80' : '#e2e8f0', (u) => (Math.sin(u * k - t0) + Math.sin(u * k - t0 + ph)) / 2, 18);
      this.label(c, 'THE WAVE', 6, 22, '#ffe082');
      this.label(c, 'YOURS', 6, 58, '#f472b6');
      this.label(c, 'TOGETHER', 6, 98, '#e2e8f0');
      this.captionEl.textContent = 'When your wave pushes exactly as the other pulls, the two add up to nothing at all: stillness.';
    } else {
      const stretch = (ch.ruptureProgress ?? 0) * 86;
      this.drawAxisLine(c, cx - stretch, cy, cx + stretch, cy, '#ffffff', false, 4);
      this.dot(c, cx - stretch - 8, cy, 6, '#00f0ff');
      this.dot(c, cx + stretch + 8, cy, 6, '#ffc857');
      this.captionEl.textContent = 'Pulling −X and +X simultaneously ruptures 0D into a 1D line segment!';
    }
  }

  // ==================== 1D: X-Y Cartesian Plane (Missing Y) ====================
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private draw1D(c: CanvasRenderingContext2D, W: number, H: number, lock: number, elapsed: number, ch: any): void {
    const cx = W * 0.5;
    const cy = H * 0.54;
    const sx = 11.5; // pixels per world unit
    this.headerAxesEl.textContent = 'MISSING: Y (WIDTH)';

    // Missing Y axis (vertical dashed)
    this.drawAxisLine(c, cx, 12, cx, H - 12, 'rgba(0, 240, 255, 0.45)', true, 1.2);
    this.label(c, '+Y (UNSEEN 2D)', cx + 6, 16, '#00f0ff');

    // Player's entire 1D world: solid horizontal line y = 0
    this.drawAxisLine(c, 12, cy, W - 12, cy, '#e8f0ff', false, 2);
    this.label(c, 'YOUR 1D LINE (y=0)', 12, H - 10, '#e8f0ff');

    const px = cx + (ch.playerX ?? -7.5) * sx;
    const gx = cx + 7.8 * sx;

    if (lock === 0) {
      const diskY = Math.sin(elapsed * 1.15) * 3.85;
      const dy = cy - diskY * sx;
      // Full unseen 2D Disk in X-Y plane!
      c.strokeStyle = 'rgba(245, 196, 81, 0.85)';
      c.fillStyle = 'rgba(245, 196, 81, 0.16)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(cx, dy, 2.6 * sx, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Highlight exact 1D slice on y = 0!
      if (Math.abs(diskY) < 2.6) {
        const half = Math.sqrt(2.6 * 2.6 - diskY * diskY) * sx;
        this.drawAxisLine(c, cx - half, cy, cx + half, cy, '#ffe082', false, 5);
      }
      this.dot(c, gx, cy, 4.5, '#10b981');
      this.drawBacteriumIcon(c, px, cy, elapsed);
      this.captionEl.textContent = 'Your 1D bacterium only sees the slice of a 2D Disk sliding across Y.';
    } else if (lock === 1) {
      const ang = elapsed * 0.85;
      // Rotating 2D C-Ring Airlock in X-Y plane!
      c.save();
      c.translate(cx, cy);
      c.rotate(-ang);
      c.strokeStyle = '#f5c451';
      c.lineWidth = 8;
      c.beginPath();
      c.arc(0, 0, 2.35 * sx, 0.58, Math.PI * 2 - 0.58);
      c.stroke();
      c.restore();

      // Safe cyan cavity on y = 0
      this.drawAxisLine(c, cx - 1.75 * sx, cy, cx + 1.75 * sx, cy, 'rgba(0,240,255,0.65)', false, 4);
      const swx = cx + (ch.sweeperX ?? 8) * sx;
      this.dot(c, swx, cy, 4.5, '#ff2a6d');
      this.dot(c, gx, cy, 4.5, '#10b981');
      this.drawBacteriumIcon(c, px, cy, elapsed);
      this.captionEl.textContent = 'A rotating 2D C-Ring opens left, shields your bacterium, then opens right!';
    } else if (lock === 2) {
      // Slice width over time for each kind of shape: what the worm has to read
      const kinds: [string, string, (y: number) => number][] = [
        ['SQUARE', '#60a5fa', (y) => (Math.abs(y) < 1.8 ? 3.6 : 0)],
        ['CIRCLE', '#f472b6', (y) => (Math.abs(y) < 2.2 ? 2 * Math.sqrt(4.84 - y * y) : 0)],
        ['TRIANGLE', '#facc15', (y) => (-y >= -1.8 && -y <= 1.8 ? (4 * (1.8 + y)) / 3.6 : 0)],
      ];
      kinds.forEach(([name, col, f], row) => {
        const y0 = 34 + row * 44;
        this.label(c, name, 8, y0 - 12, col);
        c.strokeStyle = col;
        c.lineWidth = 2;
        c.beginPath();
        for (let i = 0; i <= 60; i++) {
          const y = 2.6 - (i / 60) * 5.2;
          const px = 70 + i * 3;
          const py = y0 - f(y) * 5;
          if (i === 0) c.moveTo(px, py);
          else c.lineTo(px, py);
        }
        c.stroke();
      });
      this.captionEl.textContent = 'How wide is the slice, moment by moment? Each flat shape draws its own curve.';
    } else if (lock === 3) {
      // The doors seen from 2D: they are rings of Ananta's coil lifting on and off the wire
      const xs = [-2.2, 1.6, 5.2];
      const sp = [0.9, 1.25, 0.7];
      const ph = [0, 2, 4];
      const sx = (W - 30) / 19;
      const px = (x: number) => 15 + (x + 9.5) * sx;
      this.drawAxisLine(c, 10, H * 0.6, W - 10, H * 0.6, '#67f5d8', false, 2);
      xs.forEach((x, i) => {
        const shut = Math.sin(elapsed * sp[i] + ph[i]) > -0.25;
        const lift = shut ? 0 : 30;
        c.strokeStyle = shut ? '#cbd5e1' : 'rgba(203,213,225,0.35)';
        c.lineWidth = 3;
        c.beginPath();
        c.arc(px(x), H * 0.6 - lift, 14, 0, Math.PI * 2);
        c.stroke();
      });
      this.dot(c, px(ch.playerX ?? -4.3), H * 0.6, 5, '#34d399');
      this.dot(c, px(8.2), H * 0.6, 5, '#10b981');
      this.captionEl.textContent = 'From 2D you can see the doors: coils lifting off the wire and dropping back. The worm only hears them.';
    } else if (lock === 4) {
      // From 2D the wire is a ring: the wall, the beacon, and you, all on one circle
      const cx = W / 2;
      const cy = H / 2;
      const R = Math.min(W, H) * 0.36;
      const ang = (x: number) => Math.PI / 2 + (x / 20.4) * Math.PI * 2;
      c.strokeStyle = '#67f5d8';
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(cx, cy, R, 0, Math.PI * 2);
      c.stroke();
      const at = (x: number): [number, number] => [cx + Math.cos(ang(x)) * R, cy + Math.sin(ang(x)) * R];
      const [wx, wy] = at(1.25);
      this.dot(c, wx, wy, 6, '#f43f5e');
      const [gx, gy] = at(3.6);
      this.dot(c, gx, gy, 6, '#10b981');
      const [px, py] = at(ch.playerX ?? -1);
      this.dot(c, px, py, 5, '#34d399');
      this.label(c, 'WALL', wx + 8, wy, '#f43f5e');
      this.label(c, 'BEACON', gx + 8, gy, '#10b981');
      this.captionEl.textContent = 'From 2D your “straight” line is a circle. Go far enough one way and you arrive from the other side.';
    } else {
      const b = ch.buckleProgress ?? 0;
      // Buckling 1D filament bending upward into +Y!
      c.strokeStyle = '#00f0ff';
      c.lineWidth = 2.5;
      c.beginPath();
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        const wx = 12 + t * (W - 24);
        const arch = Math.sin(t * Math.PI);
        const wy = cy - arch * arch * b * 52;
        if (i === 0) c.moveTo(wx, wy);
        else c.lineTo(wx, wy);
      }
      c.stroke();
      const prx = cx + (ch.prismX ?? 1.8) * sx;
      c.fillStyle = '#f5c451';
      c.fillRect(prx - 5, cy - 5, 10, 10);
      this.drawBacteriumIcon(c, px, cy - b * 36, elapsed);
      this.captionEl.textContent = 'Packed tight on X with zero room left, the line buckles into +Y (2D)!';
    }
  }

  // ==================== 2D: Side-View X-Z Cross-Section (Missing Z Height!) ====================
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private draw2D(c: CanvasRenderingContext2D, W: number, H: number, lock: number, elapsed: number, ch: any): void {
    const cx = W * 0.5;
    const floorY = H * 0.62;
    const sc = 14.5;
    this.headerAxesEl.textContent = 'SIDE VIEW · MISSING: Z (HEIGHT)';

    // Missing Z axis (vertical dashed!)
    this.drawAxisLine(c, cx, 12, cx, H - 10, 'rgba(16, 185, 129, 0.45)', true, 1.2);
    this.label(c, '+Z (UNSEEN HEIGHT)', cx + 6, 16, '#10b981');

    // Flatland floor z = 0
    this.drawAxisLine(c, 12, floorY, W - 12, floorY, '#f5c451', false, 2);
    this.label(c, 'FLATLAND (z=0)', 12, floorY + 13, '#f5c451');

    const px = cx + (ch.playerPos?.x ?? -5) * sc;

    if (lock === 0) {
      // Chasm gap in floor
      this.drawAxisLine(c, cx - 2.45 * sc, floorY, cx + 2.45 * sc, floorY, '#050812', false, 5);
      const tz = ch.torusZ ?? 0;
      const ty = floorY - tz * sc;
      // Side-view of upright 3D Torus (donut circle moving up/down along Z!)
      c.strokeStyle = Math.abs(tz) > 1.45 && Math.abs(tz) < 2.75 ? '#10b981' : '#00f0ff';
      c.lineWidth = 10;
      c.beginPath();
      c.arc(cx, ty, 2.55 * sc, 0, Math.PI * 2);
      c.stroke();

      this.dot(c, cx + 5.8 * sc, floorY, 4.5, '#10b981');
      this.drawFlatwormIcon(c, px, floorY, elapsed);
      this.captionEl.textContent = 'At z=0 the torus hole splits the bridge; raise Z [E] so its rim bridges!';
    } else if (lock === 1) {
      // Sealed 2D walls at x = ±2.4 on z = 0
      c.fillStyle = '#92400e';
      c.fillRect(cx - 2.4 * sc - 3, floorY - 12, 6, 14);
      c.fillRect(cx + 2.4 * sc - 3, floorY - 12, 6, 14);
      // Overhead 3D Hollow Arch vaulting OVER the 2D wall in +Z!
      const dir = Math.cos(ch.archAngle ?? 0) >= 0 ? 1 : -1;
      const archCenterX = cx + dir * 2.25 * sc;
      c.strokeStyle = '#00f0ff';
      c.lineWidth = 4;
      c.beginPath();
      c.arc(archCenterX, floorY, 2.25 * sc, Math.PI, 0);
      c.stroke();
      // Key inside vault or carried
      this.dot(c, ch.keyExtracted ? px : cx, floorY - 5, 4.5, '#f5c451');
      this.dot(c, cx + 5.4 * sc, floorY, 4.5, '#10b981');
      this.drawFlatwormIcon(c, px, floorY, elapsed);
      this.captionEl.textContent = 'No 2D door exists—the 3D Cyan Arch vaults OVER the obsidian wall in +Z!';
    } else {
      // Unbreakable 2D walls at x = ±4.5
      c.fillStyle = '#475569';
      c.fillRect(cx - 4.5 * sc - 3, floorY - 12, 6, 14);
      c.fillRect(cx + 4.5 * sc - 3, floorY - 12, 6, 14);
      // 3D Golden Sphere dropping through z = 0 and rising back into +Z!
      const sz = ch.sphereZ ?? 0;
      const sy = floorY - sz * sc;
      const r = 2.6 * sc;
      c.strokeStyle = '#f5c451';
      c.fillStyle = 'rgba(245, 196, 81, 0.18)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(cx, sy, r, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Exact Z=0 slice line glowing on floor
      if (Math.abs(sz) < 2.6) {
        const sr = Math.sqrt(2.6 * 2.6 - sz * sz) * sc;
        this.drawAxisLine(c, cx - sr, floorY, cx + sr, floorY, '#10b981', false, 5);
      }
      this.drawFlatwormIcon(c, px, floorY - (ch.latchProgress ?? 0) * 18, elapsed);
      this.captionEl.textContent = 'The rising 3D Sphere lifts your 2D flatworm straight off the plane into +Z!';
    }
  }

  // ==================== 3D: X-W Hyperspace Plane (Missing W!) ====================
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private draw3D(c: CanvasRenderingContext2D, W: number, H: number, lock: number, elapsed: number, ch: any): void {
    const cx = W * 0.5;
    const cy = H * 0.62;
    const sc = 13.5;

    if (lock === 0) {
      this.headerAxesEl.textContent = '3D HUMAN OVER 2D FLATWORM';
      this.drawAxisLine(c, 16, cy + 20, W - 16, cy + 20, '#f5c451', false, 2);
      c.fillStyle = '#f5c451';
      c.fillRect(cx - 3, cy + 8, 6, 14);
      const rx = cx + (ch.flatRingMesh?.position?.x ?? -3.2) * sc;
      const ry = ch.holdingFlatRing ? cy - 14 : cy + 16;
      this.dot(c, rx, ry, 5.5, '#ffe082');
      this.dot(c, cx + 3.2 * sc, cy + 20, 4.5, '#10b981');
      this.drawFlatwormIcon(c, cx - 28 + Math.sin(elapsed) * 10, cy + 18, elapsed);
      this.drawHumanAndWatcher(c, cx + (ch.playerPos?.x ?? 0) * 6, cy - 4, cx, 24, elapsed);
      this.captionEl.textContent = 'You see 2D Flatland from +Z—while a 4D Being watches YOU from +W!';
      return;
    }

    this.headerAxesEl.textContent = 'MISSING: W (4D BEING ABOVE)';
    this.drawAxisLine(c, cx, 12, cx, H - 12, 'rgba(255, 0, 170, 0.5)', true, 1.2);
    this.label(c, '+W (4D)', cx + 6, 16, '#ff00aa');
    this.drawAxisLine(c, 12, cy, W - 12, cy, '#10b981', false, 2);
    this.label(c, '3D WORLD (w=0)', 12, cy + 14, '#10b981');

    if (lock === 1) {
      // Chirality rotation in X-W plane!
      const ang = ch.xwAngle ?? 0;
      const len = 46;
      const dx = -Math.cos(ang) * len;
      const dw = Math.sin(ang) * len;
      this.drawAxisLine(c, cx, cy, cx + dx, cy - dw, '#a855f7', false, 3);
      this.dot(c, cx + dx, cy - dw, 5, '#ff00aa');
      this.drawAxisLine(c, cx, cy, cx + dx, cy, ang > 2.4 ? '#10b981' : '#00f0ff', false, 5);
      this.drawHumanAndWatcher(c, cx + 48, cy - 2, cx, 24, elapsed);
      this.label(c, `XW = ${Math.round((ang * 180) / Math.PI)}°`, W - 12, 16, '#00f0ff', 'right');
      this.captionEl.textContent = 'Rotating 180° in X–W flips a Left-Handed 3D crystal into Right-Handed!';
    } else {
      // Sealed 6-wall 3D room at x = ±3.7 on w = 0, bypassed via +W Tesseract arch!
      c.fillStyle = '#10b981';
      c.fillRect(cx - 3.7 * sc - 3, cy - 14, 6, 26);
      c.fillRect(cx + 3.7 * sc - 3, cy - 14, 6, 26);
      const aligned = Math.abs(Math.sin(ch.tesseractPhase ?? 0)) > 0.92;
      c.strokeStyle = aligned ? '#ff00aa' : '#00f0ff';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(cx + 3.7 * sc, cy, 3.7 * sc, Math.PI, 0);
      c.stroke();
      const px = cx + (ch.playerPos?.x ?? 0) * sc;
      this.drawHumanAndWatcher(c, px, cy - (ch.wShiftProgress ?? 0) * 32, cx, 24, elapsed);
      this.captionEl.textContent = '6 walls seal w=0, yet the 4D Being sees right inside—step into +W!';
    }
  }

  // ==================== 4D: X-W Slice Map (Missing V Probability!) ====================
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private draw4D(c: CanvasRenderingContext2D, W: number, H: number, lock: number, _elapsed: number, ch: any): void {
    const cx = W * 0.5;
    const cy = H * 0.52;
    const sx = 14.5;
    const sw = 30;
    const wCoord = ch.wCoord ?? 0;
    const sliceY = cy - wCoord * sw;

    this.headerAxesEl.textContent = lock === 5 ? 'MISSING: T (5D TIME)' : lock === 4 ? 'TURNING IN THE X–W PLANE' : lock === 3 ? 'THE KNOT, SEEN ALONG W' : lock === 2 ? 'A BOX, SEEN FROM W' : 'LIVE X–W HYPER-SLICE MAP';
    this.label(c, '+W MAGENTA', 10, 14, '#ff00aa');
    this.label(c, '−W CYAN', 10, H - 8, '#00f0ff');

    if (lock === 0) {
      // Draw platform (X, W) existence rectangles!
      const rects: [number, number, number, number, string][] = [
        [-5.6, 4.0, -2.1, 2.1, 'rgba(148,163,184,0.28)'],
        [-1.9, 4.2, -2.0, 0.45, 'rgba(0,240,255,0.32)'],
        [1.9, 4.2, -0.45, 2.0, 'rgba(255,0,170,0.32)'],
        [5.6, 4.0, -2.1, 2.1, 'rgba(148,163,184,0.28)'],
      ];
      for (const [rx, rw, wMin, wMax, fill] of rects) {
        c.fillStyle = fill;
        const x0 = cx + (rx - rw * 0.5) * sx;
        const y0 = cy - wMax * sw;
        c.fillRect(x0, y0, rw * sx, (wMax - wMin) * sw);
      }
      this.captionEl.textContent = 'Bridges exist at different W heights—slide your slice [Q/E] mid-crossing!';
    } else if (lock === 1) {
      // 6-wall 3D box open at ±W until capped!
      c.strokeStyle = '#94a3b8';
      c.lineWidth = 2;
      this.drawAxisLine(c, cx - 36, cy - 42, cx - 36, cy + 42, '#94a3b8', false, 2.5);
      this.drawAxisLine(c, cx + 36, cy - 42, cx + 36, cy + 42, '#94a3b8', false, 2.5);
      this.drawAxisLine(c, cx - 36, cy + 42, cx + 36, cy + 42, ch.negWSealed ? '#00f0ff' : 'rgba(255,255,255,0.2)', !ch.negWSealed, 3);
      this.drawAxisLine(c, cx - 36, cy - 42, cx + 36, cy - 42, ch.posWSealed ? '#ff00aa' : 'rgba(255,255,255,0.2)', !ch.posWSealed, 3);
      this.dot(c, cx, cy - (ch.sparkW ?? 0) * sw, 5, '#f5c451');
      this.captionEl.textContent = 'A 6-wall cube leaks along ±W—cap both W-ends to complete an 8-Cell cage!';
    } else if (lock === 2) {
      // A square drawn on paper is open to you from above; a box is open to a 4D eye from W
      const see = Math.max(0, Math.min(1, (Math.abs(ch.wCoord ?? 0) - 0.35) / 0.75));
      c.strokeStyle = '#8b5a2b';
      c.lineWidth = 3;
      c.strokeRect(cx - 40, cy - 28 + see * 0, 80, 56);
      c.fillStyle = `rgba(139,90,43,${0.85 - see * 0.75})`;
      c.fillRect(cx - 40, cy - 28, 80, 56);
      this.dot(c, cx, cy, 6, '#ffd166');
      this.label(c, see > 0.6 ? 'FROM W: THE INSIDE IS OPEN' : 'AT W = 0: SOLID WALLS', cx - 70, cy + 52, see > 0.6 ? '#4ade80' : '#fca5a5');
      this.captionEl.textContent = 'You see inside a square drawn on paper. A 4D eye sees inside a closed box the same way.';
    } else if (lock === 4) {
      // A square turning in the X–W plane: its shadow on X grows and shrinks, just like the tesseract's
      const a = ch.shadowAngle ?? 0;
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, w]) => [x * Math.cos(a) - w * Math.sin(a), x * Math.sin(a) + w * Math.cos(a)]);
      c.strokeStyle = '#67e8f9';
      c.lineWidth = 2;
      c.beginPath();
      corners.forEach(([x, w], i) => {
        const px = cx + x * 34;
        const py = cy - w * 34;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      });
      c.closePath();
      c.stroke();
      const xs = corners.map(([x]) => x);
      this.drawAxisLine(c, cx + Math.min(...xs) * 34, cy + 62, cx + Math.max(...xs) * 34, cy + 62, '#4ade80', false, 4);
      this.label(c, 'SHADOW ON X', cx - 34, cy + 76, '#4ade80');
      this.captionEl.textContent = 'Turning through W swaps a little of X for W, so the shadow in our 3D world changes shape.';
    } else if (lock === 3) {
      // Two strands of the knot: in 3D they cross at one place; along W one is lifted over the other
      const lift = Math.max(0, Math.min(1, ((ch.wCoord ?? 0) + 0.2) / 1.5));
      const un = ch.knotUntie ?? 0;
      this.drawAxisLine(c, cx - 70, cy, cx + 70, cy, '#f5c451', false, 3);
      const upperY = cy - (lift * 40 + un * 20);
      this.drawAxisLine(c, cx, cy - 60, cx, upperY - 4, '#ff00aa', false, 3);
      this.drawAxisLine(c, cx, upperY + 4, cx, cy + 50, lift > 0.95 ? '#ff00aa' : 'rgba(255,0,170,0.35)', lift <= 0.95, 3);
      this.label(c, lift > 0.95 ? 'LIFTED ALONG W: NO COLLISION' : 'SAME W: THE STRANDS BLOCK', cx - 70, cy + 70, lift > 0.95 ? '#4ade80' : '#fca5a5');
      this.captionEl.textContent = 'In 3D two strands must collide. Lift one along W, and it passes the other freely: every knot falls open in 4D.';
    } else {
      const ws = [-1.5, 0, 1.5];
      const xs = [-2.8, 0, 2.8];
      for (let i = 0; i < 3; i++) {
        const px = cx + xs[i] * sx;
        const py = cy - ws[i] * sw;
        const pinned = ch.pinnedEchoWs?.has?.(i);
        this.dot(c, px, py, 6, pinned ? '#ffd166' : i === 0 ? '#00f0ff' : i === 1 ? '#a855f7' : '#ff00aa');
      }
      this.captionEl.textContent = 'One 4D body occupies only 1 W-line. Split along 5D (V) to press all 3!';
    }

    // Active horizontal W-slice line + player dot
    this.drawAxisLine(c, 8, sliceY, W - 8, sliceY, '#ffffff', true, 1.4);
    const playerX = cx + (ch.playerPos?.x ?? 0) * sx;
    this.dot(c, playerX, sliceY, 4.5, '#ffffff');
  }

}
