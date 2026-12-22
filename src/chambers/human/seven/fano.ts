import { FANO, LINES, cross } from '../../../core/SevenDirections';

/** The seven points and their arrows, on a side panel. `lit`: a direction already touched, so its three lines stand out. */
export function drawFano(c: CanvasRenderingContext2D, w: number, h: number, lit = 0, near = 0): void {
  const R = Math.min(w * 0.4, h * 0.42), x0 = w / 2, y0 = h / 2 + R * 0.08;
  const at = (i: number): [number, number] => [x0 + FANO[i][0] * R, y0 - FANO[i][1] * R];
  const arrow = (x: number, y: number, dx: number, dy: number) => {
    const l = Math.hypot(dx, dy) || 1, a = (dx / l) * 6, b = (dy / l) * 6;
    c.beginPath();
    c.moveTo(x + a, y + b);
    c.lineTo(x - a - b * 0.8, y - b + a * 0.8);
    c.lineTo(x - a + b * 0.8, y - b - a * 0.8);
    c.fill();
  };
  for (const line of LINES) {
    const on = !lit || line.includes(lit), both = lit && near && lit !== near && on && line.includes(near);
    c.strokeStyle = c.fillStyle = both ? '#7cf5c8' : on ? 'rgba(253,230,138,.85)' : 'rgba(148,163,184,.22)';
    c.lineWidth = both ? 3.5 : 1.6;
    c.beginPath();
    if (line.every((p) => p === 3 || p === 4 || p === 6)) {
      const [cx, cy] = at(7), r = Math.hypot(at(4)[0] - cx, at(4)[1] - cy);
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.stroke();
      // (which way round the ring 3 → 4 → 6 goes)
      const [ax, ay] = at(3), [bx, by] = at(4);
      arrow(cx + r * 0.87, cy + r * 0.5, bx - ax, by - ay);
      continue;
    }
    const mid = line.find((p) => p === 3 || p === 4 || p === 6)! , ends = line.filter((p) => p !== mid && p !== 7), m = ends.length === 2 ? mid : 7;
    let [p, q] = ends.length === 2 ? ends : [ends[0], mid];
    if (cross(p, m) < 0) [p, q] = [q, p];
    const [px, py] = at(p), [qx, qy] = at(q), [mx, my] = at(m);
    c.moveTo(px, py);
    c.lineTo(qx, qy);
    c.stroke();
    arrow((px + mx) / 2, (py + my) / 2, qx - px, qy - py);
    arrow((qx + mx) / 2, (qy + my) / 2, qx - px, qy - py);
  }
  c.font = 'bold 13px "Space Grotesk", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  for (let i = 1; i <= 7; i++) {
    const [x, y] = at(i);
    c.beginPath();
    c.arc(x, y, 10, 0, Math.PI * 2);
    c.fillStyle = i === lit ? '#fff' : i === near ? '#7cf5c8' : '#0b1220';
    c.fill();
    c.strokeStyle = '#fde68a';
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = i === lit || i === near ? '#0b1220' : '#fde68a';
    c.fillText(String(i), x, y + 0.5);
  }
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
}
