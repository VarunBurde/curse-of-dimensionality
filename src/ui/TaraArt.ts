import { TaraMoment } from '../core/TaraStory';

/**
 * Tārā's Window: a small, warm painting of home, drawn on a 2D canvas (no assets). The same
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

/** The same scatter every time, so a picture never shimmers between frames. */
function stream(seed: number): () => number {
  let k = seed;
  return () => (k = (k * 16807) % 2147483647) / 2147483647;
}

/** Everything that holds still (sky, hills, house, tree, grass), painted once per picture and kept. */
const painted = new Map<string, HTMLCanvasElement>();
function backdrop(w: number, h: number, m: TaraMoment): HTMLCanvasElement {
  const key = [w, h, m.age, m.scene, m.night].join();
  const kept = painted.get(key);
  if (kept) return kept;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  paintHome(cv.getContext('2d')!, w, h, m);
  if (painted.size >= 12) painted.delete(painted.keys().next().value!); // (9D's years race by)
  painted.set(key, cv);
  return cv;
}

/** A soft round of light. */
function glow(c: CanvasRenderingContext2D, x: number, y: number, r: number, rgb: string, strength: number): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${strength})`);
  g.addColorStop(0.35, `rgba(${rgb},${strength * 0.35})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

function shaded(c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, ...stops: string[]): CanvasGradient {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}

function paintHome(c: CanvasRenderingContext2D, w: number, h: number, m: TaraMoment): void {
  const rnd = stream(4711);
  const night = m.night;
  const years = Math.max(0, m.age - 7);
  const groundY = h * 0.78;
  const lx = w * 0.84, ly = h * (night ? 0.18 : 0.3); // sun or moon

  c.fillStyle = night ? shaded(c, 0, 0, 0, groundY, '#070b24', '#1c2352', '#5a3d6e', '#c0697a') : shaded(c, 0, 0, 0, groundY, '#3f7fb5', '#8fbccb', '#f3d9a4', '#f2a765');
  c.fillRect(0, 0, w, h);
  glow(c, lx, ly, h * 0.75, night ? '190,205,255' : '255,214,140', night ? 0.3 : 0.75);
  c.fillStyle = night ? '#f6f0dc' : '#fff3cf';
  c.beginPath();
  c.arc(lx, ly, h * (night ? 0.055 : 0.06), 0, 7);
  c.fill();

  // Clouds: many soft puffs along low banks, lit from the light's side
  for (let bank = 0; bank < 5; bank++) {
    const bx = rnd() * w, by = h * (0.12 + 0.34 * rnd()), wide = w * (0.12 + 0.14 * rnd());
    for (let i = 0; i < 26; i++) {
      const u = rnd() * 2 - 1;
      glow(c, bx + u * wide, by - (1 - u * u) * h * 0.035 * rnd(), h * (0.03 + 0.05 * rnd()), night ? '120,110,170' : '255,238,214', night ? 0.1 : 0.2);
    }
  }

  // Hills in three veils, each nearer one darker
  const veils = night ? ['#4c3a68', '#33305a', '#1e2745'] : ['#c79a86', '#93896f', '#6d7d4f'];
  veils.forEach((tone, k) => {
    c.fillStyle = tone;
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w; x += Math.max(2, w / 160)) {
      const u = x / w;
      const y = groundY - h * (0.2 - k * 0.06) * (0.62 + 0.3 * Math.sin(u * (5 + k * 2) + k * 2.1) + 0.12 * Math.sin(u * 23 + k * 5) + 0.05 * Math.sin(u * 61 + k));
      c.lineTo(x, y);
    }
    c.lineTo(w, h);
    c.fill();
  });

  // The meadow, with a worn path to the door
  c.fillStyle = night ? shaded(c, 0, groundY - 8, 0, h, '#2c4030', '#101a14') : shaded(c, 0, groundY - 8, 0, h, '#9aa852', '#4c6a2e');
  c.beginPath();
  c.moveTo(0, groundY + 6);
  c.quadraticCurveTo(w * 0.5, groundY - 10, w, groundY + 4);
  c.lineTo(w, h);
  c.lineTo(0, h);
  c.fill();
  const hx = w * 0.12, hw = w * 0.26, hh = h * 0.24, door = hx + hw / 2;
  c.fillStyle = night ? 'rgba(120,95,80,0.45)' : 'rgba(214,176,118,0.85)';
  c.beginPath();
  c.moveTo(door - hw * 0.1, groundY);
  c.quadraticCurveTo(door + w * 0.02, h * 0.88, door + w * 0.1, h);
  c.lineTo(door + w * 0.3, h);
  c.quadraticCurveTo(door + w * 0.1, h * 0.88, door + hw * 0.1, groundY);
  c.fill();

  // The house (always the same house): sunlit mud walls, a red dado, deep thatch
  const top = groundY - hh;
  c.fillStyle = 'rgba(20,14,24,0.28)';
  c.beginPath();
  c.ellipse(door - hw * 0.06, groundY + h * 0.008, hw * 0.62, h * 0.018, 0, 0, 7);
  c.fill();
  c.fillStyle = night ? shaded(c, hx, 0, hx + hw, 0, '#3c2f3e', '#7c5a4c') : shaded(c, hx, 0, hx + hw, 0, '#a97b52', '#ecc892');
  c.fillRect(hx, top, hw, hh);
  c.fillStyle = night ? '#4b2527' : '#a4502f';
  c.fillRect(hx, groundY - hh * 0.2, hw, hh * 0.2);
  c.fillStyle = shaded(c, 0, top, 0, top + hh * 0.4, 'rgba(30,14,20,0.55)', 'rgba(30,14,20,0)');
  c.fillRect(hx, top, hw, hh * 0.4);
  // doorway and windows: lamplight at night
  const lit = (x: number, y: number, ww: number, hy: number) => {
    c.fillStyle = night ? shaded(c, 0, y, 0, y + hy, '#ffd98a', '#e8923a') : shaded(c, 0, y, 0, y + hy, '#2c1a14', '#5b3823');
    c.fillRect(x, y, ww, hy);
    c.strokeStyle = night ? '#2b1712' : '#5d351d';
    c.lineWidth = Math.max(1, h * 0.008);
    c.strokeRect(x, y, ww, hy);
  };
  lit(hx + hw * 0.4, groundY - hh * 0.62, hw * 0.2, hh * 0.62);
  for (const u of [0.12, 0.74]) {
    lit(hx + hw * u, groundY - hh * 0.6, hw * 0.14, hh * 0.26);
    c.beginPath();
    c.moveTo(hx + hw * (u + 0.07), groundY - hh * 0.6);
    c.lineTo(hx + hw * (u + 0.07), groundY - hh * 0.34);
    c.stroke();
  }
  if (night) glow(c, door, groundY - hh * 0.3, h * 0.24, '255,176,84', 0.4);
  // thatch: a dark mass, then straws laid down its slope
  const eave = hw * 0.1, peak = top - h * 0.17;
  c.fillStyle = night ? '#3a2c2c' : '#8a6632';
  c.beginPath();
  c.moveTo(hx - eave, top + h * 0.025);
  c.quadraticCurveTo(hx + hw * 0.22, top - h * 0.09, door - hw * 0.1, peak);
  c.lineTo(door + hw * 0.1, peak);
  c.quadraticCurveTo(hx + hw * 0.78, top - h * 0.09, hx + hw + eave, top + h * 0.025);
  c.closePath();
  c.fill();
  c.lineWidth = Math.max(0.6, h * 0.0035);
  for (let i = 0; i < 420; i++) {
    const v = Math.sqrt(rnd()), half = hw * (0.1 + 0.5 * Math.pow(v, 1.25)), u = rnd() * 2 - 1;
    const x = door + u * half, y = peak + v * (top + h * 0.02 - peak), l = h * 0.035;
    const sun = (u + 1) / 2;
    c.strokeStyle = night ? `rgba(${90 + 60 * sun},${72 + 40 * sun},${78},0.5)` : `rgba(${150 + 90 * sun * rnd() + 15},${112 + 70 * sun},${56 + 40 * sun},0.6)`;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + u * l * 0.7, y + l);
    c.stroke();
  }
  if (m.scene === 'observatory') {
    c.fillStyle = shaded(c, door - h * 0.07, 0, door + h * 0.07, 0, '#64748b', '#f1f5f9');
    c.beginPath();
    c.arc(door, peak + h * 0.02, h * 0.07, Math.PI, 0);
    c.fill();
    c.fillStyle = '#1e293b';
    c.fillRect(door + h * 0.008, peak - h * 0.05, h * 0.014, h * 0.06);
  }

  // The mango tree grows with the years (fruit after about five)
  const tx = w * 0.66, grow = Math.min(1, 0.18 + years / 30);
  const trunkH = h * 0.32 * grow + h * 0.017, crownR = h * 0.2 * grow + h * 0.017, tw = h * (0.012 + 0.022 * grow);
  c.fillStyle = 'rgba(12,16,20,0.3)';
  c.beginPath();
  c.ellipse(tx - crownR * 0.3, groundY + h * 0.012, crownR * 1.5, h * 0.022, 0, 0, 7);
  c.fill();
  c.fillStyle = night ? shaded(c, tx - tw, 0, tx + tw, 0, '#1a1418', '#54403a') : shaded(c, tx - tw, 0, tx + tw, 0, '#3f2818', '#94683f');
  c.beginPath();
  c.moveTo(tx - tw * 1.7, groundY + h * 0.006);
  c.quadraticCurveTo(tx - tw * 0.6, groundY - trunkH * 0.3, tx - tw * 0.6, groundY - trunkH);
  c.lineTo(tx + tw * 0.6, groundY - trunkH);
  c.quadraticCurveTo(tx + tw * 0.6, groundY - trunkH * 0.3, tx + tw * 1.7, groundY + h * 0.006);
  c.fill();
  c.lineCap = 'round';
  c.strokeStyle = night ? '#2a2024' : '#5e3f26';
  for (const [ox, oy] of [[-0.8, -0.35], [0.8, -0.4], [-0.2, -0.9], [0.35, -0.8]]) {
    c.lineWidth = tw * 0.55;
    c.beginPath();
    c.moveTo(tx, groundY - trunkH * 0.86);
    c.quadraticCurveTo(tx + ox * crownR * 0.3, groundY - trunkH, tx + ox * crownR, groundY - trunkH + oy * crownR);
    c.stroke();
  }
  const leaf = h * (0.008 + 0.006 * grow);
  for (let i = 0; i < 1500; i++) {
    const late = i / 1500; // dark leaves first, sunlit ones over them
    const puff = i % 5, px = [0, -0.85, 0.85, -0.4, 0.45][puff], py = [-0.75, -0.25, -0.3, -0.5, -0.45][puff];
    const a = rnd() * 6.283, r = Math.sqrt(rnd()) * crownR * [0.8, 0.62, 0.66, 0.7, 0.7][puff];
    const dx = Math.cos(a) * r, dy = Math.sin(a) * r * 0.75;
    const sun = Math.max(0, Math.min(1, 0.35 + (dx - dy * 1.3) / crownR * 0.5 + (late - 0.5) * 0.7));
    c.fillStyle = night ? `rgb(${16 + 40 * sun},${32 + 52 * sun},${40 + 40 * sun})` : `rgb(${36 + 130 * sun},${66 + 100 * sun},${28 + 34 * sun})`;
    c.beginPath();
    c.ellipse(tx + px * crownR + dx, groundY - trunkH + py * crownR + dy, leaf * 1.5, leaf * 0.6, rnd() * 3.14, 0, 7);
    c.fill();
  }
  if (years >= 5)
    for (let i = 0; i < Math.min(11, 3 + Math.floor(years / 6)); i++) {
      const a = i * 2.4, fx = tx + Math.cos(a) * crownR * 0.95, fy = groundY - trunkH - crownR * 0.25 + Math.sin(a) * crownR * 0.45;
      c.fillStyle = night ? '#a8703a' : '#f2a42c';
      c.beginPath();
      c.ellipse(fx, fy, h * 0.0095, h * 0.013, 0.3, 0, 7);
      c.fill();
      c.fillStyle = 'rgba(255,240,190,0.65)';
      c.fillRect(fx + h * 0.002, fy - h * 0.006, h * 0.004, h * 0.004);
    }

  // Grass toward the front, catching the light; a few flowers
  c.lineWidth = Math.max(0.7, h * 0.004);
  for (let i = 0; i < 620; i++) {
    const v = Math.pow(rnd(), 0.8), x = rnd() * w, y = groundY + h * 0.012 + v * h * 0.21, l = h * (0.012 + 0.035 * v) * (0.6 + 0.7 * rnd());
    const sun = rnd();
    c.strokeStyle = night ? `rgba(${50 + 40 * sun},${80 + 40 * sun},${74 + 30 * sun},0.55)` : `rgba(${110 + 110 * sun},${135 + 70 * sun},${50 + 30 * sun},0.6)`;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x, y - l * 0.6, x + l * 0.35, y - l);
    c.stroke();
    if (i % 31 === 0) {
      c.fillStyle = night ? '#8d7fb0' : ['#f7d154', '#f5f0e2', '#e8705a'][i % 3];
      c.beginPath();
      c.arc(x + l * 0.35, y - l, h * 0.0055, 0, 7);
      c.fill();
    }
  }
  // One light over all of it, and a soft dark edge
  c.globalCompositeOperation = 'lighter';
  glow(c, lx, ly, w * 0.8, night ? '90,105,190' : '255,170,90', 0.2);
  c.globalCompositeOperation = 'source-over';
  const edge = c.createRadialGradient(w / 2, h * 0.52, h * 0.7, w / 2, h * 0.52, w * 0.66);
  edge.addColorStop(0, 'rgba(18,10,26,0)');
  edge.addColorStop(1, 'rgba(18,10,26,0.42)');
  c.fillStyle = edge;
  c.fillRect(0, 0, w, h);
}

export function drawTaraScene(c: CanvasRenderingContext2D, w: number, h: number, m: TaraMoment, opts: TaraArtOptions = {}): void {
  const t = opts.t ?? 0;
  c.save();
  c.clearRect(0, 0, w, h);
  c.drawImage(backdrop(w, h, m), 0, 0);
  if (m.night)
    for (let i = 0; i < 60; i++) {
      const x = (i * 97.3) % w, y = ((i * 53.7) % (h * 0.42)) + 2;
      c.fillStyle = `rgba(255,250,235,${0.2 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2 + i))})`;
      const z = Math.max(1, h * (i % 7 ? 0.004 : 0.007));
      c.fillRect(x, y, z, z);
    }
  const groundY = h * 0.78;
  const hx = w * 0.12, hw = w * 0.26, hh = h * 0.24;

  // Her bell's twin: a little brass bell on a red thread at the doorway
  const bu = h / 200; // (sized with the picture)
  const bx = hx + hw * 0.5 + Math.sin(t * 3) * (opts.ringing ? 3 : 0.6) * bu;
  const by = groundY - hh * 0.75;
  c.strokeStyle = '#dc2626';
  c.lineWidth = 1.2 * bu;
  c.beginPath();
  c.moveTo(hx + hw * 0.5, groundY - hh);
  c.lineTo(bx, by);
  c.stroke();
  if (opts.ringing) glow(c, bx, by + 3 * bu, 26 * bu, '255,214,110', 0.5 + 0.25 * Math.sin(t * 10));
  c.fillStyle = shaded(c, bx - 4 * bu, 0, bx + 4 * bu, 0, '#a8741c', '#ffe08a', '#c98f2a');
  c.beginPath();
  c.moveTo(bx - 1.6 * bu, by);
  c.quadraticCurveTo(bx - 2.6 * bu, by + 5 * bu, bx - 4.4 * bu, by + 6.6 * bu);
  c.lineTo(bx + 4.4 * bu, by + 6.6 * bu);
  c.quadraticCurveTo(bx + 2.6 * bu, by + 5 * bu, bx + 1.6 * bu, by);
  c.fill();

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
  person(c, px, groundY, scale, SARI[Math.floor(m.age / 9) % SARI.length], hair, old && !seated, false, seated);
  const headY = groundY - 44 * scale * (0.88 - (seated ? SIT : 0));
  if (opts.mood === 'sad') {
    c.fillStyle = '#bfe6ff';
    for (const side of [-1, 1]) {
      const fall = (t * 0.7 + (side > 0 ? 0.5 : 0)) % 1;
      c.globalAlpha = 1 - fall * fall;
      c.beginPath();
      c.ellipse(px + (0.009 + side * 0.026) * 44 * scale, headY + 44 * scale * (0.012 + 0.07 * fall), 0.35, 0.65, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
  } else if (opts.mood === 'happy') {
    for (let i = 0; i < 6; i++) {
      const a = t * 0.8 + i * 1.047;
      glow(c, px + Math.cos(a) * 13, headY - 2 + Math.sin(a) * 9, 2.6, '255,226,130', 0.55 + 0.4 * Math.sin(t * 4 + i * 2));
    }
  }

  if (opts.withAjita) person(c, px - 30, groundY, m.scene === 'meeting' ? 0.85 : 1, '#f5c451', '#1c1917', false, true);
  c.restore();
  c.restore();
}

/** How far down (in body heights) someone sits. */
const SIT = 0.22;

/** A standing (or seated) figure lit from the right: a woman or girl in a sari, or Ajita in his travelling clothes. */
function person(c: CanvasRenderingContext2D, x: number, footY: number, s: number, sari: string, hair: string, stooped: boolean, boy = false, seated = false): void {
  const H = 44 * s;
  c.save();
  c.translate(x, footY);
  c.fillStyle = 'rgba(14,10,20,0.35)';
  c.beginPath();
  c.ellipse(-H * 0.06, 0, H * 0.26, H * 0.035, 0, 0, 7);
  c.fill();
  if (stooped) c.rotate(0.08);
  c.scale(H, H); // (from here on, 1 is the person's height)
  c.lineCap = c.lineJoin = 'round';
  const skin = shaded(c, -0.12, 0, 0.12, 0, '#6b4028', '#b87d54');
  /** Light and shadow laid over the last shape, so any cloth colour gets both. */
  const drape = (path: Path2D, cloth: string) => {
    c.fillStyle = cloth;
    c.fill(path);
    c.fillStyle = shaded(c, -0.17, 0, 0.17, 0, 'rgba(24,8,30,0.5)', 'rgba(24,8,30,0.05)', 'rgba(255,232,190,0.35)');
    c.fill(path);
  };
  const arm = (pts: [number, number][], width: number, style: string | CanvasGradient) => {
    c.strokeStyle = style;
    c.lineWidth = width;
    c.beginPath();
    pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
    c.stroke();
  };
  if (boy) {
    for (const side of [-1, 1]) {
      arm([[side * 0.055, -0.42], [side * 0.07, -0.1]], 0.085, '#1f2937');
      arm([[side * 0.07, -0.15], [side * 0.07, -0.03], [side * 0.07 + 0.02, -0.02]], 0.08, '#4a2c1c');
    }
    drape(new Path2D('M-.1 -.8 Q0 -.84 .1 -.8 L.115 -.52 L.16 -.3 Q0 -.25 -.16 -.3 L-.115 -.52Z'), '#1d4f63');
    arm([[-0.1, -0.76], [-0.15, -0.58], [-0.1, -0.45]], 0.055, '#17303f');
    arm([[0.1, -0.76], [0.16, -0.6], [0.2, -0.5]], 0.055, '#1f5468');
    arm([[0.2, -0.5], [0.215, -0.47]], 0.045, skin);
    arm([[-0.105, -0.53], [0.105, -0.53]], 0.04, '#d8a23c');
    drape(new Path2D('M.09 -.81 Q-.03 -.74 -.11 -.77 Q-.26 -.6 -.24 -.24 L-.17 -.2 Q-.17 -.55 -.05 -.68 Q.06 -.7 .11 -.76Z'), '#d0341f');
  } else {
    if (seated) {
      // her lap and knees on the cot, feet on the ground; the rest of her sits lower
      drape(new Path2D('M-.12 -.4 Q0 -.44 .1 -.4 Q.24 -.4 .25 -.3 L.27 -.01 Q.17 .02 .09 -.01 L.09 -.24 L-.13 -.25Z'), sari);
      arm([[0.095, -0.012], [0.26, -0.018]], 0.022, '#f0c04c');
      c.translate(0, SIT);
    }
    drape(new Path2D(seated ? 'M-.075 -.79 Q0 -.82 .075 -.79 L.09 -.54 L-.1 -.54Z' : 'M-.075 -.79 Q0 -.82 .075 -.79 L.085 -.56 Q.13 -.3 .19 -.01 Q0 .03 -.19 -.01 Q-.13 -.3 -.085 -.56Z'), sari);
    c.strokeStyle = 'rgba(40,10,30,0.3)';
    c.lineWidth = 0.008;
    for (const k of seated ? [] : [-0.6, -0.2, 0.2, 0.6]) {
      c.beginPath();
      c.moveTo(k * 0.06, -0.5);
      c.quadraticCurveTo(k * 0.1, -0.25, k * 0.17, -0.01);
      c.stroke();
    }
    if (!seated) arm([[-0.175, -0.025], [0, 0.005], [0.175, -0.025]], 0.022, '#f0c04c'); // the gold hem
    arm([[-0.075, -0.75], [-0.13, -0.6], [-0.04, -0.52]], 0.045, skin);
    arm([[0.075, -0.75], [0.125, -0.6], [0.03, -0.52]], 0.045, skin);
    drape(new Path2D(seated ? 'M.08 -.8 Q-.02 -.7 -.1 -.55 L-.13 -.46 L-.07 -.46 Q-.03 -.58 .09 -.68Z' : 'M.08 -.8 Q-.02 -.7 -.09 -.55 L-.17 -.2 L-.11 -.19 Q-.05 -.5 .09 -.68Z'), sari); // the pallu
    arm([[0.08, -0.79], [-0.02, -0.69], [-0.09, -0.54], ...(seated ? [] : [[-0.165, -0.2] as [number, number]])], 0.014, '#f0c04c');
  }
  // Neck, hair behind, face, hair in front
  arm([[0, -0.82], [0, -0.79]], 0.05, skin);
  c.fillStyle = hair;
  c.beginPath();
  c.ellipse(-0.012, -0.9, 0.078, 0.085, 0, 0, 7);
  c.fill();
  c.beginPath();
  if (boy) c.arc(-0.01, -1.005, 0.036, 0, 7); // his topknot
  else c.arc(-0.085, -0.87, 0.042, 0, 7); // her bun
  c.fill();
  c.fillStyle = skin;
  c.beginPath();
  c.ellipse(0.006, -0.885, 0.06, 0.072, 0, 0, 7);
  c.fill();
  c.fillStyle = hair;
  c.beginPath();
  c.ellipse(0, -0.925, 0.068, 0.048, -0.12, Math.PI, 0);
  c.fill();
  c.strokeStyle = '#1d0f0a';
  c.lineWidth = 0.009;
  for (const ex of [-0.016, 0.034]) {
    c.beginPath();
    c.arc(ex, -0.888, 0.011, 0.2, Math.PI - 0.2);
    c.stroke();
  }
  c.strokeStyle = '#7a2f24';
  c.beginPath();
  c.arc(0.01, -0.857, 0.016, 0.3, Math.PI - 0.3);
  c.stroke();
  if (!boy) {
    c.fillStyle = '#c81e2c';
    c.beginPath();
    c.arc(0.009, -0.913, 0.008, 0, 7);
    c.fill();
  }
  c.restore();
}
