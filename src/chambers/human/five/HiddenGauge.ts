import * as THREE from 'three';

/** Something worth knowing about on the map of W and V: a spot with a reach, or a band of wall along V. */
export interface HiddenMark {
  w: number;
  v: number;
  r: number;
  color: string;
  label: string;
}

/** The map of the two hidden directions: W across (cyan to magenta), V down (stripes that lean and tighten). */
export function drawHidden(c: CanvasRenderingContext2D, x: number, y: number, size: number, at: { w: number; v: number }, marks: readonly HiddenMark[], wallTo: number | null): void {
  const half = size / 2, cx = x + half, cy = y + half;
  const px = (w: number) => cx + w * half * 0.9, py = (v: number) => cy + v * half * 0.9;
  c.save();
  c.beginPath();
  c.rect(x, y, size, size);
  c.clip();
  const tint = c.createLinearGradient(x, 0, x + size, 0);
  tint.addColorStop(0, '#0e4a5c');
  tint.addColorStop(0.5, '#141b2e');
  tint.addColorStop(1, '#5c1250');
  c.fillStyle = tint;
  c.fillRect(x, y, size, size);
  c.strokeStyle = 'rgba(255,255,255,0.16)';
  c.lineWidth = Math.max(1, size / 130);
  for (const side of [-1, 1]) {
    // Stripes: closer together the further along V, leaning one way above and the other below
    for (let v = 0.12, gap = 0.2; v < 1.1; v += gap, gap *= 0.82) {
      c.beginPath();
      c.moveTo(x, py(side * v) + side * half * 0.08);
      c.lineTo(x + size, py(side * v) - side * half * 0.08);
      c.stroke();
    }
  }
  if (wallTo !== null) {
    c.fillStyle = 'rgba(190,170,130,0.55)';
    c.fillRect(x, y, size, py(wallTo) - y);
  }
  c.textAlign = 'center';
  c.font = `bold ${Math.round(size / 11)}px "Space Grotesk", sans-serif`;
  if (wallTo !== null) {
    c.fillStyle = '#fff3d6';
    c.fillText('WALL', cx, y + size * 0.2);
  }
  for (const m of marks) {
    c.beginPath();
    c.arc(px(m.w), py(m.v), m.r * half * 0.9, 0, Math.PI * 2);
    c.strokeStyle = m.color;
    c.lineWidth = size / 60;
    c.stroke();
    c.fillStyle = m.color;
    c.fillText(m.label, px(m.w), py(m.v) + size / 30);
  }
  c.beginPath();
  c.arc(px(at.w), py(at.v), size / 22, 0, Math.PI * 2);
  c.fillStyle = '#ffffff';
  c.fill();
  c.strokeStyle = '#111827';
  c.lineWidth = size / 70;
  c.stroke();
  c.restore();
  c.strokeStyle = 'rgba(255,255,255,0.6)';
  c.lineWidth = size / 80;
  c.strokeRect(x, y, size, size);
}

/** The same map, floating beside you. It is redrawn only when something on it has moved. */
export class HiddenGauge {
  readonly group = new THREE.Group();
  private canvas = document.createElement('canvas');
  private c: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private drawn = '';

  constructor() {
    this.canvas.width = 256;
    this.canvas.height = 296;
    this.c = this.canvas.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
    s.scale.set(1.75, 1.75 * (296 / 256), 1);
    s.renderOrder = 30;
    this.group.add(s);
  }

  /** `key` names what the marks are, so a new puzzle redraws even if you stand still. */
  show(at: { w: number; v: number }, marks: readonly HiddenMark[], wallTo: number | null, key: string): void {
    const now = `${key}|${at.w.toFixed(2)}|${at.v.toFixed(2)}`;
    if (now === this.drawn) return;
    this.drawn = now;
    const c = this.c;
    c.clearRect(0, 0, 256, 296);
    c.fillStyle = 'rgba(6,10,20,0.85)';
    c.fillRect(0, 0, 256, 296);
    drawHidden(c, 8, 8, 240, at, marks, wallTo);
    c.fillStyle = '#ffffff';
    c.textAlign = 'center';
    c.font = 'bold 26px "JetBrains Mono", monospace';
    const sign = (n: number) => (n < -0.005 ? '−' : '+') + Math.abs(n).toFixed(1);
    c.fillText(`W ${sign(at.w)}  V ${sign(at.v)}`, 128, 282);
    this.tex.needsUpdate = true;
  }
}
