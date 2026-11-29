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
  private visible = true;

  private readonly logicalW = 264;
  private readonly logicalH = 176;

  constructor() {
    this.container = document.getElementById('cartesian-panel')!;
    this.canvas = document.getElementById('cartesian-canvas') as HTMLCanvasElement;
    this.headerAxesEl = document.getElementById('cartesian-missing-tag')!;
    this.captionEl = document.getElementById('cartesian-caption')!;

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
      case 5:
        this.draw5D6D(c, W, H, lockIndex, elapsed, ch);
        break;
      case 6:
        this.draw7D9D(c, W, H, lockIndex, elapsed, ch);
        break;
      case 7:
      default:
        this.draw10D11D(c, W, H, lockIndex, elapsed, ch);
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

    this.headerAxesEl.textContent = lock === 2 ? 'MISSING: V (5D PROBABILITY)' : 'LIVE X–W HYPER-SLICE MAP';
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

  // ==================== 5D-6D: Time (T) x Branches (V) x 6D Fold (U) ====================
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private draw5D6D(c: CanvasRenderingContext2D, W: number, H: number, lock: number, _elapsed: number, ch: any): void {
    const ox = 30;
    const cy = H * 0.56;
    const st = 15.5;
    const fold = ch.fold6D ?? 0;

    this.headerAxesEl.textContent = lock === 2 ? 'MISSING: 7D FOREIGN ORIGIN' : 'T (TIME) × V (5D) × U (6D FOLD)';
    this.label(c, 'ORIGIN', 10, cy + 16, '#ffd166');
    this.label(c, '+TIME →', W - 10, H - 8, '#cbd5e1', 'right');

    const mapT = (t: number) => ox + (t + 7) * st;
    const mapY = (b: number, t: number) => {
      const p = Math.max(0, Math.min(1, (t + 7) / 14));
      let y = b * Math.sin(p * Math.PI * 0.72) * 38;
      if (lock === 1) {
        const pinch = Math.exp(-Math.pow((t - 1.5) * 0.55, 2));
        y *= 1 - fold * 0.94 * pinch;
      } else if (lock === 2 && b === 1) {
        const lift = Math.exp(-Math.pow((t - 4.2) * 0.5, 2));
        y += fold * 22 * lift;
      }
      return cy - y;
    };

    // Draw 3 worldlines
    for (const [b, col] of [
      [-1, '#9d4edd'],
      [0, '#f5c451'],
      [1, '#ff9f1c'],
    ] as [number, string][]) {
      c.strokeStyle = col;
      c.lineWidth = 1.8;
      c.beginPath();
      for (let t = -7; t <= 7; t += 0.5) {
        const x = mapT(t);
        const y = mapY(b, t);
        if (t === -7) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
    }

    // Foreign 7D filament above
    c.strokeStyle = '#38bdf8';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(mapT(-1.5), 18);
    c.quadraticCurveTo(mapT(4.2), 40, W - 10, 16);
    c.stroke();

    if (lock === 1) {
      const ex = mapT(ch.entropyT ?? -5);
      this.drawAxisLine(c, ex, 12, ex, H - 12, '#ff2a6d', false, 2.5);
      this.captionEl.textContent = 'Entropy severs the past—fold 6D [E] so distant branches kiss directly!';
    } else if (lock === 2) {
      this.captionEl.textContent = 'All local timelines fail—fold up [E] to graft onto a 7D Foreign Big Bang!';
    } else {
      this.captionEl.textContent = '5D forks parallel timelines from one Origin so Echo & Self cooperate.';
    }

    const px = mapT(ch.timeT ?? -6);
    const py = mapY(ch.currentBranch ?? -1, ch.timeT ?? -6);
    this.dot(c, px, py, 4.5, '#ffffff');
  }

  // ==================== 7D-9D: (G, kappa) Law Plane & 9D Crease ====================
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private draw7D9D(c: CanvasRenderingContext2D, W: number, H: number, lock: number, _elapsed: number, ch: any): void {
    const cx = W * 0.5;
    const cy = H * 0.54;

    if (lock < 2) {
      this.headerAxesEl.textContent = '8D LAW PLANE: G × κ';
      this.drawAxisLine(c, 16, cy, W - 16, cy, '#3b82f6', false, 1.5);
      this.drawAxisLine(c, cx, 14, cx, H - 14, '#38bdf8', false, 1.5);
      this.label(c, '−G [Q]', 12, cy - 6, '#93c5fd');
      this.label(c, '+G [E]', W - 12, cy - 6, '#93c5fd', 'right');
      this.label(c, '+κ [C]', cx + 6, 16, '#38bdf8');

      // Target sweet-spot zone in Law Space!
      c.fillStyle = 'rgba(16, 185, 129, 0.25)';
      c.strokeStyle = '#10b981';
      c.lineWidth = 1.4;
      if (lock === 0) {
        c.fillRect(18, 22, 58, H - 44);
        c.strokeRect(18, 22, 58, H - 44);
        this.captionEl.textContent = 'Instead of moving in space, move along 7D Gravity (G < -0.5) [Q]!';
      } else {
        c.fillRect(cx - 24, 18, 48, 32);
        c.strokeRect(cx - 24, 18, 48, 32);
        this.captionEl.textContent = 'Move to (G≈0, κ>1.1) in 8D Law-Space to bend geodesics around the horizon!';
      }

      const gx = cx + (ch.gravityG ?? 1) * 90;
      const ky = cy - (ch.curvatureK ?? 0) * 44;
      this.dot(c, gx, ky, 5.5, '#ffffff');
    } else {
      this.headerAxesEl.textContent = 'MISSING: 9D MANIFOLD CREASE';
      const fold = ch.foldAngle9D ?? 0;
      const len = 84;
      // Left half stays flat (-X)
      this.drawAxisLine(c, cx - len, cy + 16, cx, cy + 16, '#3b82f6', false, 3.5);
      // Right half folds through 9D upward & over onto left half!
      const rx = cx + Math.cos(fold) * len;
      const ry = cy + 16 - Math.sin(fold) * len;
      this.drawAxisLine(c, cx, cy + 16, rx, ry, '#7dd3fc', false, 3.5);
      this.dot(c, cx - len, cy + 16, 5, '#ffffff');
      this.dot(c, rx, ry, 5.5, '#ff7af5');
      this.label(c, 'YOU', cx - len, cy + 30, '#ffffff', 'center');
      this.label(c, '10D SHRINE', rx, ry - 8, '#ff7af5', 'center');
      this.captionEl.textContent = 'Why cross ∞? Hold [SPACE] to crease the 8D sheet 180° through 9D!';
    }
  }

  // ==================== 10D-11D: Calabi-Yau Modes & 11D Ouroboros ====================
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private draw10D11D(c: CanvasRenderingContext2D, W: number, H: number, lock: number, _elapsed: number, ch: any): void {
    if (lock === 0) {
      this.headerAxesEl.textContent = '10D CALABI-YAU 6D COMPACT MODES';
      const vals: number[] = ch.modeValues ?? [0.2, 0.8, 0.2];
      const targetY = H - 28 - 0.55 * 110;
      this.drawAxisLine(c, 22, targetY, W - 22, targetY, '#ffe082', true, 1.5);
      this.label(c, 'UNISON (55%)', W - 14, targetY - 5, '#ffe082', 'right');

      vals.forEach((v, i) => {
        const bx = 46 + i * 74;
        const bh = v * 110;
        const aligned = Math.abs(v - 0.55) < 0.065;
        c.fillStyle = aligned ? '#ffe082' : i === ch.selectedMode ? '#00f0ff' : '#64748b';
        c.fillRect(bx, H - 28 - bh, 34, bh);
        this.label(c, `M${i + 1}`, bx + 17, H - 12, '#e2e8f0', 'center');
      });
      this.captionEl.textContent = 'Tune all 6 compact string axes (M1–M3) to 55% unison [A/D + Q/E].';
    } else {
      this.headerAxesEl.textContent = '11D M-THEORY BULK → 0D LOOP';
      const cx = W * 0.5;
      const cy = H * 0.5;
      const rings = [
        { r: 12, col: '#ffffff', tag: '0D' },
        { r: 26, col: '#e8f0ff', tag: '1D' },
        { r: 40, col: '#f5c451', tag: '2D' },
        { r: 54, col: '#10b981', tag: '3D' },
        { r: 70, col: '#ff7af5', tag: '11D' },
      ];
      rings.forEach((rg, i) => {
        const done = i < 4 ? Boolean(ch.portals?.[i]?.dispatched) : lock === 2;
        c.strokeStyle = done ? '#10b981' : rg.col;
        c.lineWidth = i === 4 ? 2.2 : 1.5;
        c.beginPath();
        c.arc(cx, cy, rg.r, 0, Math.PI * 2);
        c.stroke();
        this.label(c, rg.tag, cx + rg.r + 3, cy + 3, done ? '#10b981' : rg.col);
      });
      this.captionEl.textContent =
        lock === 1
          ? '11D holds every lower world: send your light down to each spark in 0D–3D.'
          : 'All 11 axes unified—containing everything collapses cleanly back to 0D.';
    }
  }
}
