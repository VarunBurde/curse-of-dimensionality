import { EyeStripView, SenseView, SonarView } from '../core/types';
import { echoReturnTime, SONAR_SPEED } from '../core/Senses';

/**
 * "Two Eyes" lower panel: what the creature living in this dimension actually senses.
 * The main scene above it is the view from one dimension up.
 *
 *  - 1D, sonar: a trace of echoes ahead (right) and behind (left) of the creature.
 *  - 2D, one eye: a single line of colours, stretched just enough to read.
 *  - 3D, two eyes: two windows the main renderer draws the left/right eye views into.
 */
export class BeingEyePanel {
  private root = document.getElementById('eye-panel')!;
  private titleEl = document.getElementById('eye-title')!;
  private captionEl = document.getElementById('eye-caption')!;
  private watcherEl = document.getElementById('eye-watcher')!;
  private stripWrap = document.getElementById('eye-strip-wrap')!;
  private edgeLeftEl = document.getElementById('eye-edge-left')!;
  private edgeRightEl = document.getElementById('eye-edge-right')!;
  private stereoWrap = document.getElementById('eye-stereo')!;
  private windowLeft = document.getElementById('eye-window-left')!;
  private windowRight = document.getElementById('eye-window-right')!;
  private canvas = document.getElementById('eye-canvas') as HTMLCanvasElement;
  private ctx = this.canvas.getContext('2d')!;
  private src = document.createElement('canvas');
  private srcCtx = this.src.getContext('2d')!;
  private image: ImageData | null = null;
  private lastKey = '';
  private shown = false;

  render(view: SenseView | null): void {
    if (!view) {
      if (this.shown) {
        this.root.classList.add('hidden');
        this.shown = false;
        this.lastKey = '';
      }
      return;
    }
    if (!this.shown) {
      this.root.classList.remove('hidden');
      this.shown = true;
    }
    const key = `${view.kind}|${view.title}`;
    if (key !== this.lastKey) {
      this.lastKey = key;
      this.titleEl.textContent = view.title;
      this.captionEl.textContent = view.caption;
      this.watcherEl.textContent = view.watcherLabel;
      const stereo = view.kind === 'stereo';
      this.root.classList.toggle('stereo', stereo);
      this.stripWrap.classList.toggle('hidden', stereo);
      this.stereoWrap.classList.toggle('hidden', !stereo);
      this.edgeLeftEl.textContent = view.kind === 'sonar' ? 'BEHIND' : 'LEFT';
      this.edgeRightEl.textContent = view.kind === 'sonar' ? 'AHEAD' : 'RIGHT';
    }

    if (view.kind === 'strip') this.drawStrip(view);
    else if (view.kind === 'sonar') this.drawSonar(view);
    // stereo: the main renderer paints into the windows (see getStereoRects)
  }

  /** Screen rectangles (CSS px) of the left/right eye windows, when the stereo view is showing. */
  getStereoRects(): { left: DOMRect; right: DOMRect } | null {
    if (!this.shown || this.stereoWrap.classList.contains('hidden')) return null;
    return { left: this.windowLeft.getBoundingClientRect(), right: this.windowRight.getBoundingClientRect() };
  }

  // ───────────── 1D: sonar ─────────────
  private drawSonar(view: SonarView): void {
    this.resizeIfNeeded();
    const w = this.canvas.width;
    const h = this.canvas.height;
    const c = this.ctx;
    const mid = w / 2;
    const cy = h / 2;
    const scale = (w / 2 - 14) / view.range;

    c.save();
    c.clearRect(0, 0, w, h);
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#02060a');
    bg.addColorStop(0.5, '#04121a');
    bg.addColorStop(1, '#02060a');
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);

    // The line itself, and distance ticks every 2 units
    c.strokeStyle = 'rgba(103,245,216,0.35)';
    c.lineWidth = Math.max(1, h * 0.012);
    c.beginPath();
    c.moveTo(0, cy);
    c.lineTo(w, cy);
    c.stroke();
    c.fillStyle = 'rgba(148,163,184,0.5)';
    c.font = `${Math.round(h * 0.13)}px JetBrains Mono, monospace`;
    c.textAlign = 'center';
    for (let d = 2; d <= view.range; d += 2) {
      for (const sgn of [-1, 1]) {
        const x = mid + sgn * d * scale;
        c.fillRect(x - 0.5, cy - h * 0.06, 1, h * 0.12);
        if (d % 4 === 0) c.fillText(`${echoReturnTime(d).toFixed(2)}s`, x, h * 0.95);
      }
    }

    // Outgoing ping wavefront
    const front = view.pingAge * SONAR_SPEED;
    if (front < view.range) {
      const a = 1 - front / view.range;
      c.strokeStyle = `rgba(103,245,216,${0.85 * a})`;
      c.lineWidth = Math.max(1.5, h * 0.025);
      for (const sgn of [-1, 1]) {
        c.beginPath();
        c.arc(mid + sgn * (front * scale - h * 0.25), cy, h * 0.28, sgn > 0 ? -0.9 : Math.PI - 0.9, sgn > 0 ? 0.9 : Math.PI + 0.9);
        c.stroke();
      }
    }

    // Echoes: nothing shows until this ping's echo is home, so further really is later
    const drawEchoes = (list: SonarView['ahead'], sgn: number) => {
      for (const e of list) {
        const x = mid + sgn * e.distance * scale;
        const t = echoReturnTime(e.distance);
        const since = view.pingAge - t;
        if (since < 0) continue;
        const flare = Math.max(0, 1 - since / (view.pingInterval * 0.8));
        const height = h * (0.22 + 0.6 * e.strength) * (0.6 + 0.4 * flare);
        c.globalAlpha = 0.5 + 0.5 * flare;
        c.shadowColor = e.color;
        c.shadowBlur = h * 0.35 * flare;
        c.fillStyle = e.color;
        const bw = Math.max(3, h * 0.07);
        c.fillRect(x - bw / 2, cy - height / 2, bw, height);
        c.shadowBlur = 0;
        c.globalAlpha = 1;
      }
    };
    drawEchoes(view.behind, -1);
    drawEchoes(view.ahead, 1);

    // You: a point on the line
    c.shadowColor = '#67f5d8';
    c.shadowBlur = h * 0.3;
    c.fillStyle = '#e0fffa';
    c.beginPath();
    c.arc(mid, cy, Math.max(3, h * 0.07), 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  // ───────────── 2D: one eye ─────────────
  private drawStrip(view: EyeStripView): void {
    this.resizeIfNeeded();
    this.paintSource(view.colors, view.count);

    const w = this.canvas.width;
    const h = this.canvas.height;
    const c = this.ctx;
    c.save();
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    c.filter = 'none';
    c.clearRect(0, 0, w, h);
    c.imageSmoothingEnabled = true;

    // 1) The retina stretched into a readable band
    c.drawImage(this.src, 0, 0, view.count, 1, 0, 0, w, h);

    // 2) Fade the band toward top/bottom so it reads as a stretched LINE, not a picture
    const fade = c.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, 'rgba(0,0,0,0.78)');
    fade.addColorStop(0.32, 'rgba(0,0,0,0.1)');
    fade.addColorStop(0.5, 'rgba(0,0,0,0)');
    fade.addColorStop(0.68, 'rgba(0,0,0,0.1)');
    fade.addColorStop(1, 'rgba(0,0,0,0.78)');
    c.fillStyle = fade;
    c.fillRect(0, 0, w, h);

    // 3) Glow
    c.globalCompositeOperation = 'lighter';
    c.filter = `blur(${Math.round(h * 0.16)}px)`;
    c.globalAlpha = 0.55;
    c.drawImage(this.src, 0, 0, view.count, 1, 0, h * 0.2, w, h * 0.6);
    c.filter = 'none';

    // 4) The true 1-pixel-tall image: a bright filament through the middle
    c.globalAlpha = 1;
    const filament = Math.max(2, Math.round(h * 0.045));
    c.drawImage(this.src, 0, 0, view.count, 1, 0, h / 2 - filament / 2, w, filament);
    c.drawImage(this.src, 0, 0, view.count, 1, 0, h / 2 - filament / 2, w, filament);

    // 5) Scanlines
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 0.16;
    c.fillStyle = '#000';
    const pitch = Math.max(3, Math.round(h / 26));
    for (let y = 0; y < h; y += pitch) c.fillRect(0, y, w, 1);

    // 6) Edge markers matching the edge rays of the sight fan in the 3D view, plus "ahead"
    c.globalAlpha = 0.95;
    const bar = Math.max(2, Math.round(w / 420));
    c.fillStyle = '#22d3ee';
    c.fillRect(0, 0, bar, h);
    c.fillStyle = '#f472b6';
    c.fillRect(w - bar, 0, bar, h);
    c.globalAlpha = 0.45;
    c.fillStyle = '#ffffff';
    c.fillRect(w / 2 - 0.5, 0, 1, h * 0.14);
    c.fillRect(w / 2 - 0.5, h * 0.86, 1, h * 0.14);
    c.restore();
  }

  private resizeIfNeeded(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    const ch = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }
  }

  private paintSource(colors: Float32Array, count: number): void {
    if (this.src.width !== count || !this.image) {
      this.src.width = count;
      this.src.height = 1;
      this.image = this.srcCtx.createImageData(count, 1);
    }
    const data = this.image.data;
    for (let i = 0; i < count; i++) {
      // Soft HDR tone-map so bright slices bloom instead of clipping flat
      data[i * 4] = 255 * (1 - Math.exp(-colors[i * 3] * 1.7));
      data[i * 4 + 1] = 255 * (1 - Math.exp(-colors[i * 3 + 1] * 1.7));
      data[i * 4 + 2] = 255 * (1 - Math.exp(-colors[i * 3 + 2] * 1.7));
      data[i * 4 + 3] = 255;
    }
    this.srcCtx.putImageData(this.image, 0, 0);
  }
}
