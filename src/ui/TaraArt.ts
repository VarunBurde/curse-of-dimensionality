import { TaraMoment } from '../core/TaraStory';

/**
 * Tārā's Window: a small, warm picture of home, drawn on a 2D canvas (no assets). The same
 * house and mango tree in every picture; Tārā grows up, the tree grows, the scene changes
 * with her life (the gate, school, the telescope, the observatory, her children…).
 */

const SARI = ['#f97316', '#ec4899', '#a855f7', '#0ea5e9', '#22c55e', '#eab308'];

export interface TaraArtOptions {
  /** Ajita too (the meeting, and coming home). */
  withAjita?: boolean;
  /** Time in seconds (stars twinkle, the bell swings). */
  t?: number;
  /** A glow on the bell (it is ringing). */
  ringing?: boolean;
  /** A tear (the night you left) or a happy sparkle (she heard the bell). */
  mood?: 'sad' | 'happy';
}

export function drawTaraScene(c: CanvasRenderingContext2D, w: number, h: number, m: TaraMoment, opts: TaraArtOptions = {}): void {
  const t = opts.t ?? 0;
  const years = Math.max(0, m.age - 7);
  c.save();
  c.clearRect(0, 0, w, h);

  // Sky
  const sky = c.createLinearGradient(0, 0, 0, h);
  if (m.night) {
    sky.addColorStop(0, '#0b1030');
    sky.addColorStop(0.7, '#3b2a5a');
    sky.addColorStop(1, '#a8557a');
  } else {
    sky.addColorStop(0, '#7cc4f0');
    sky.addColorStop(0.75, '#fde7b0');
    sky.addColorStop(1, '#f6c47a');
  }
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  if (m.night) {
    for (let i = 0; i < 40; i++) {
      const x = (i * 97.3) % w;
      const y = ((i * 53.7) % (h * 0.55)) + 2;
      const tw = 0.5 + 0.5 * Math.sin(t * 2 + i);
      c.fillStyle = `rgba(255,255,255,${0.35 + tw * 0.6})`;
      c.fillRect(x, y, 1.6, 1.6);
    }
    c.fillStyle = '#fef3c7';
    c.beginPath();
    c.arc(w * 0.86, h * 0.16, h * 0.07, 0, Math.PI * 2);
    c.fill();
  } else {
    c.fillStyle = 'rgba(255, 236, 160, 0.95)';
    c.beginPath();
    c.arc(w * 0.84, h * 0.2, h * 0.08, 0, Math.PI * 2);
    c.fill();
  }

  // Ground
  const groundY = h * 0.78;
  c.fillStyle = m.night ? '#2a3b25' : '#7fa35a';
  c.beginPath();
  c.moveTo(0, groundY + 6);
  c.quadraticCurveTo(w * 0.5, groundY - 10, w, groundY + 4);
  c.lineTo(w, h);
  c.lineTo(0, h);
  c.closePath();
  c.fill();

  // The house (always the same house)
  const hx = w * 0.12;
  const hw = w * 0.26;
  const hh = h * 0.24;
  c.fillStyle = m.night ? '#7a5b45' : '#d9b98a';
  c.fillRect(hx, groundY - hh, hw, hh);
  c.fillStyle = m.night ? '#5b2a1d' : '#9c4a2e';
  c.beginPath();
  c.moveTo(hx - 6, groundY - hh);
  c.lineTo(hx + hw / 2, groundY - hh - h * 0.13);
  c.lineTo(hx + hw + 6, groundY - hh);
  c.closePath();
  c.fill();
  c.fillStyle = m.night ? '#fcd34d' : '#6b4423';
  c.fillRect(hx + hw * 0.4, groundY - hh * 0.62, hw * 0.2, hh * 0.62);
  if (m.scene === 'observatory') {
    // A little dome on the roof
    c.fillStyle = '#cbd5e1';
    c.beginPath();
    c.arc(hx + hw * 0.5, groundY - hh - h * 0.12, h * 0.07, Math.PI, 0);
    c.fill();
  }

  // The mango tree grows with the years (fruit after about five)
  const tx = w * 0.66;
  const grow = Math.min(1, 0.18 + years / 30);
  const trunkH = h * 0.32 * grow + 6;
  c.fillStyle = '#6b4423';
  c.fillRect(tx - 3 - grow * 3, groundY - trunkH, 6 + grow * 6, trunkH);
  const crownR = h * 0.2 * grow + 6;
  c.fillStyle = m.night ? '#1f5130' : '#2f8a45';
  for (const [ox, oy, r] of [
    [0, -0.5, 1],
    [-0.7, -0.2, 0.75],
    [0.7, -0.2, 0.75],
  ]) {
    c.beginPath();
    c.arc(tx + ox * crownR, groundY - trunkH + oy * crownR, crownR * r, 0, Math.PI * 2);
    c.fill();
  }
  if (years >= 5) {
    c.fillStyle = '#fbbf24';
    for (let i = 0; i < Math.min(9, 2 + Math.floor(years / 6)); i++) {
      const a = i * 2.4;
      c.beginPath();
      c.arc(tx + Math.cos(a) * crownR * 0.7, groundY - trunkH - crownR * 0.4 + Math.sin(a) * crownR * 0.5, 3, 0, Math.PI * 2);
      c.fill();
    }
  }

  // Her bell's twin: a little brass bell on a red thread at the doorway
  const bx = hx + hw * 0.5;
  const by = groundY - hh * 0.75;
  c.strokeStyle = '#dc2626';
  c.lineWidth = 1.2;
  c.beginPath();
  c.moveTo(bx, groundY - hh);
  c.lineTo(bx + Math.sin(t * 3) * (opts.ringing ? 3 : 0.6), by);
  c.stroke();
  c.fillStyle = '#f5c451';
  c.beginPath();
  c.arc(bx + Math.sin(t * 3) * (opts.ringing ? 3 : 0.6), by + 3, 4, 0, Math.PI * 2);
  c.fill();
  if (opts.ringing) {
    c.strokeStyle = `rgba(253, 224, 71, ${0.5 + 0.5 * Math.sin(t * 10)})`;
    c.lineWidth = 1.5;
    for (const r of [9, 14]) {
      c.beginPath();
      c.arc(bx, by + 3, r, -0.8, 0.8);
      c.stroke();
    }
  }

  // Props for her life (and the people): sized with the picture, so they read at any size
  const px = w * 0.5;
  const u = h / 150;
  c.save();
  c.translate(px, groundY);
  c.scale(u, u);
  c.translate(-px, -groundY);
  if (m.scene === 'gate') {
    c.strokeStyle = '#a16207';
    c.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.moveTo(px - 26 + i * 9, groundY);
      c.lineTo(px - 26 + i * 9, groundY - 18);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(px - 28, groundY - 12);
    c.lineTo(px + 12, groundY - 12);
    c.stroke();
  } else if (m.scene === 'sundial') {
    c.fillStyle = '#d6d3d1';
    c.fillRect(px + 18, groundY - 10, 16, 10);
    c.strokeStyle = '#57534e';
    c.beginPath();
    c.moveTo(px + 26, groundY - 10);
    c.lineTo(px + 32, groundY - 22);
    c.stroke();
  } else if (m.scene === 'school') {
    c.fillStyle = '#1e293b';
    c.fillRect(px + 14, groundY - 34, 26, 18);
    c.fillStyle = '#fef9c3';
    for (let i = 0; i < 5; i++) c.fillRect(px + 17 + ((i * 7) % 20), groundY - 31 + ((i * 5) % 12), 2, 2);
  } else if (m.scene === 'roof' || m.scene === 'observatory' || m.scene === 'teacher') {
    // The telescope on its tripod, pointing up
    c.strokeStyle = '#e2e8f0';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(px + 22, groundY);
    c.lineTo(px + 28, groundY - 16);
    c.lineTo(px + 34, groundY);
    c.stroke();
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(px + 22, groundY - 14);
    c.lineTo(px + 40, groundY - 30);
    c.stroke();
  } else if (m.scene === 'porch' || m.scene === 'grandma' || m.scene === 'home') {
    // A low cot to sit on
    c.fillStyle = '#92400e';
    c.fillRect(px - 20, groundY - 12, 40, 5);
    c.fillRect(px - 18, groundY - 7, 3, 7);
    c.fillRect(px + 15, groundY - 7, 3, 7);
  }

  // Children around her
  const kids = m.scene === 'teacher' ? 3 : m.scene === 'mother' ? 2 : m.scene === 'grandma' ? 3 : m.scene === 'home' ? 2 : 0;
  for (let i = 0; i < kids; i++) person(c, px + 34 + i * 13, groundY, 0.42, SARI[(i + 2) % SARI.length], '#1c1917', false);

  // Tārā
  const child = m.age < 13;
  const old = m.age >= 55;
  const scale = child ? 0.55 + (m.age - 7) * 0.05 : 1;
  const seated = m.scene === 'porch' || m.scene === 'grandma' || m.scene === 'home';
  const hair = old ? '#f1f5f9' : m.age >= 45 ? '#6b7280' : '#1c1917';
  const tY = seated ? groundY - 8 : groundY;
  person(c, px, tY, scale, SARI[Math.floor(m.age / 9) % SARI.length], hair, old);
  const headY = tY - 44 * scale * 0.84;
  if (opts.mood === 'sad') {
    // Tears (big enough to see in a small picture)
    c.fillStyle = '#7dd3fc';
    for (const side of [-1, 1]) {
      const fall = (t * 6 + (side > 0 ? 2 : 0)) % 7;
      c.beginPath();
      c.ellipse(px + side * 44 * scale * 0.08, headY + 3 + fall, 2.6, 3.4, 0, 0, Math.PI * 2);
      c.fill();
    }
  } else if (opts.mood === 'happy') {
    c.fillStyle = '#fde047';
    for (let i = 0; i < 5; i++) {
      const a = t * 2 + i * 1.26;
      c.fillRect(px + Math.cos(a) * 14 - 1, headY + Math.sin(a) * 10 - 1, 2.4, 2.4);
    }
  }

  if (opts.withAjita) person(c, px - 30, groundY, m.scene === 'meeting' ? 0.85 : 1, '#f5c451', '#1c1917', false, true);
  c.restore();
  c.restore();
}

/** A simple standing (or seated) figure: head, hair, sari. */
function person(c: CanvasRenderingContext2D, x: number, footY: number, s: number, sari: string, hair: string, stooped: boolean, boy = false): void {
  const H = 44 * s;
  c.save();
  c.translate(x, footY);
  if (stooped) c.rotate(0.08);
  // Body
  c.fillStyle = sari;
  c.beginPath();
  if (boy) {
    c.fillRect(-H * 0.14, -H * 0.72, H * 0.28, H * 0.42);
    c.fillStyle = '#e7e5e4';
    c.fillRect(-H * 0.13, -H * 0.3, H * 0.1, H * 0.3);
    c.fillRect(H * 0.03, -H * 0.3, H * 0.1, H * 0.3);
  } else {
    c.moveTo(-H * 0.12, -H * 0.72);
    c.lineTo(H * 0.12, -H * 0.72);
    c.lineTo(H * 0.22, 0);
    c.lineTo(-H * 0.22, 0);
    c.closePath();
    c.fill();
  }
  // Head
  c.fillStyle = '#8d5a3b';
  c.beginPath();
  c.arc(0, -H * 0.84, H * 0.12, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = hair;
  c.beginPath();
  c.arc(0, -H * 0.88, H * 0.12, Math.PI, 0);
  c.fill();
  if (!boy) {
    c.beginPath();
    c.arc(H * 0.1, -H * 0.86, H * 0.06, 0, Math.PI * 2); // a bun
    c.fill();
  }
  c.restore();
}
