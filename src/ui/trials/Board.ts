import type { Trial } from '../../core/trials/Library';
import type { Action, Position } from '../../core/trials/Trial';
import { Paint, gold, ink, jade, lilac, mix, pearl, rose, tau } from './Paint';

const axes = ['L', 'R', 'U', 'D'] as const;
const pigments = [gold, jade, rose, lilac];
const tones = ['#c67838', '#218b99', '#ac3d54', '#8056bc'];
type Pt = [number, number];
const polar = (r: number, a: number): Pt => [Math.sin(a) * r, -Math.cos(a) * r];

export interface Shot {
  puzzle: Trial;
  pos: Position;
  prev: Position;
  key?: Action;
  progress: number;
  time: number;
  mini?: boolean;
  landings?: number[];
  winTime?: number;
}

/** Scene coordinates are centred, with 480 units of height. Horizontal
 * puzzles frame themselves more widely than a portrait of a single spark. */
export function drawBoard(canvas: HTMLCanvasElement, shot: Shot) {
  const { puzzle: q, pos: p, prev: o, progress: f, time: t, key, mini } = shot;
  const scale = Math.min(devicePixelRatio, 2);
  const w = Math.round(canvas.clientWidth * scale),
    h = Math.round(canvas.clientHeight * scale);
  if (!w || !h) return;
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const c = canvas.getContext('2d')!;
  const b = new Paint(c);
  const span = [500, 1000, 750, 1020, 630, 800, 1040, 620, 520, 750, 520, 1030][q.dim];
  const stacked = q.dim === 11 && !mini && w / h < 1.75;
  const s =
    q.dim === 11 && !mini
      ? stacked
        ? Math.min(w / 1000, h / 865)
        : Math.min(w / 1330, h / 480)
      : Math.min(w / span, h / 480);
  c.setTransform(s, 0, 0, s, w / 2, h / 2);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.clearRect(-w / (2 * s), -h / (2 * s), w / s, h / s);
  const pulse = Math.sin(t * 2.4);
  const wave = Math.sin(f * Math.PI);
  const blend = (a: Pt, z: Pt): Pt => [mix(a[0], z[0], f), mix(a[1], z[1], f)];

  function socket([x, y]: Pt, r: number, colour: string, filled: boolean) {
    b.glow(x, y, r * 1.7, colour, filled ? 'bb' : '48');
    b.ring(x, y, r, colour, 3);
    c.setLineDash([3, 6]);
    b.ring(x, y, r * 1.2, colour, 2);
    c.setLineDash([]);
  }
  function frame(cols: number, rows: number, size: number, cx = 0, cy = 0) {
    const x0 = cx - (cols * size) / 2,
      y0 = cy - (rows * size) / 2;
    b.box(x0 - 11, y0 - 11, cols * size + 22, rows * size + 26, 16, '#020916df', '#7292ad9c', 2);
    return (i: number): Pt => [x0 + ((i % cols) + 0.5) * size, y0 + (Math.floor(i / cols) + 0.5) * size];
  }
  function tile([x, y]: Pt, size: number, wall: boolean) {
    const r = size * 0.46,
      round = size * 0.09;
    b.box(x - r, y - r + 4, r * 2, r * 2, round, wall ? '#091525' : '#0a172a');
    b.box(x - r, y - r, r * 2, r * 2, round, wall ? '#364764' : '#101f35', wall ? '#637796' : '#27425c', 1.5);
    if (wall) {
      b.line(x - r * 0.65, y - r * 0.78, x + r * 0.65, y - r * 0.78, '#8293b192', 2.5);
      b.path([x, y - r * 0.38, x + r * 0.38, y, x, y + r * 0.38, x - r * 0.38, y], '#24354d', '#637796');
    } else b.circle(x, y, size * 0.024, '#7499b779');
  }
  function gem(x: number, y: number, r: number, colour: string) {
    b.glow(x, y, r * 2.3, colour);
    b.path([x, y - r, x + r * 0.76, y, x, y + r, x - r * 0.76, y], colour, pearl, 1.1);
    b.path([x, y - r, x + r * 0.76, y, x, y + r], '#1d09283e');
    b.path([x - r * 0.47, y, x, y - r, x, y], '#ffffffa0');
  }

  switch (q.dim) {
    case 0: {
      const unit = tau / q.count;
      b.glow(0, 0, 206, jade, '37');
      for (let i = 0; i < 64; i++) {
        const a = (i * tau) / 64;
        b.line(...polar(i % 4 ? 197 : 189, a), ...polar(201, a), '#98cbdb70', 1.4);
      }
      for (const r of [64, 77, 125, 151, 185, 210]) b.ring(0, 0, r, '#86cdd957', 1.5);
      for (let i = 0; i < q.count; i++) {
        const a = i * unit;
        const [x, y] = polar(172, a);
        const lit = !!(q.target & (1 << i));
        const active = !!(p[0] & (1 << i));
        b.line(...polar(61, a), x, y, lit ? '#ffd56999' : '#85bfc55c', 2);
        b.circle(x, y, 18, ink, lit ? gold : '#75859a', 2);
        if (lit) b.star(x, y, 17);
        const [u, v] = polar(108, a);
        b.circle(u, v, 22, ink, active === lit ? jade : '#8291a8', 2);
        if (q.mask & (1 << i)) {
          c.save();
          c.rotate(a);
          b.path([-11, -233, 11, -233, 0, -211], gold);
          c.restore();
        }
        if (active) {
          const [lu, lv] = polar(108, a + (1 - f) * (key === 'L' ? unit : key === 'R' ? -unit : 0));
          b.star(lu, lv, 17, jade);
        }
      }
      if (key === 'P') b.ring(0, 0, 52 + f * 145, 'rgba(255,211,125,' + (1 - f) + ')', 3);
      b.glow(0, 0, 84 + 5 * pulse, gold, 'af');
      b.spirit(0, 0, 28, gold, t);
      break;
    }
    case 1: {
      const n = q.strand.length,
        gap = 880 / (n - 1);
      const x = (i: number) => (i - (n - 1) / 2) * gap;
      for (const a of ['L', 'R'] as const) {
        const aim = q.move(p, a);
        const sign = a === 'L' ? -1 : 1;
        const len = q.strides[a === 'L' ? p[1] : 1 - p[1]];
        const x1 = x(p[0]),
          x2 = x1 + gap * sign * len;
        if (Math.abs(x2) > 441) continue;
        const high = 95 + len * 19;
        c.beginPath();
        c.moveTo(x1, 0);
        c.quadraticCurveTo((x1 + x2) / 2, -high, x2, 0);
        c.setLineDash([7, 8]);
        c.strokeStyle = aim ? jade : rose + '90';
        c.lineWidth = 3;
        c.stroke();
        c.setLineDash([]);
        if (aim) {
          b.label((x1 + x2) / 2, -high / 2 - 20, String(len), 23, jade);
          b.path([x2 - 9, -35, x2 + 9, -35, x2, -22], jade);
        }
      }
      b.line(-470, 0, 470, 0, '#f8d48c95', 4);
      for (let i = 0; i < n; i++) {
        const cx = x(i);
        if (q.strand[i] === 'X') {
          b.circle(cx, 0, 19, ink);
          b.line(cx - 9, -9, cx + 9, 9, rose, 3);
          b.line(cx - 9, 9, cx + 9, -9, rose, 3);
          continue;
        }
        b.circle(cx, 0, 12, ink, gold, 2);
        b.circle(cx, 0, 6, pearl);
        const ci = q.lights.indexOf(i);
        if (ci >= 0 && !(p[2] & (1 << ci))) {
          b.line(cx, 0, cx, 52, gold + 'aa');
          b.star(cx, 66 + Math.sin(t * 2 + i) * 5, 21, jade);
          b.circle(cx + 12, 53, 5, '#ffffff9f');
          b.circle(cx - 12, 53, 5, '#ffffff9f');
        }
        if (q.strand[i] === 'B') {
          b.line(cx, 0, cx, 66, gold, 2);
          b.bell(cx, 93 + 3 * pulse, 30);
        }
      }
      const px = mix(x(o[0]), x(p[0]), f),
        py = -wave * 83;
      for (let i = 5; i > 0; i--)
        b.circle(px + (p[1] ? 1 : -1) * i * 7, py + Math.sin(t * 5 + i) * 4, 17 - i * 2.4, '#e7853a');
      b.spirit(px, py, 24, gold, t);
      break;
    }
    case 2:
    case 5:
    case 9: {
      const grid = q.grid;
      const size = Math.min(426 / grid.height, 700 / grid.width);
      const pt = frame(grid.width, grid.height, size);
      for (let i = 0; i < grid.cells.length; i++) tile(pt(i), size, grid.cells[i] === '#');
      if (q.dim === 9) {
        for (let i = 0; i < q.lights.length; i++)
          if (!(p[1] & (1 << i))) b.star(...pt(q.lights[i]), size * 0.29 + pulse * 2);
        b.bell(...pt(grid.at('B')), size * 0.34);
        const [x, y] = blend(pt(o[0]), pt(p[0]));
        b.line(...pt(o[0]), x, y, '#65ffdc65', 9);
        b.line(...pt(o[0]), x, y, '#65ffdcc0', 2);
        b.spirit(x, y, size * 0.267, jade, t);
        break;
      }
      const delay = q.dim === 5;
      const a = delay ? p.length - 1 : 0;
      const [left, right] = delay ? q.pairs[Math.min(p[0], q.pairs.length - 1)] : [grid.at('b'), grid.at('a')];
      socket(pt(left), size * 0.316, jade, p[1] === left);
      socket(pt(right), size * 0.316, gold, p[a] === right);
      if (delay) {
        for (let i = 1; i < a; i++) {
          b.line(...pt(p[i]), ...pt(p[i + 1]), '#84dad970', 4);
          b.circle(...pt(p[i]), 6, jade);
        }
      }
      for (const index of [1, a]) {
        const [x, y] = blend(pt(o[index]), pt(p[index]));
        const overlap = p[a] === p[1];
        b.spirit(
          x + (overlap ? (index === 1 ? -1 : 1) * size * 0.2 : 0),
          y + 2 * Math.sin(t * 3 + index),
          size * (overlap ? 0.18 : 0.26),
          index === 1 ? jade : gold,
          t
        );
      }
      break;
    }
    case 3: {
      // Interpolate a rigid 90° rotation in 3D, then project all eight corners
      // of each voxel. Paint only the three visible faces, back to front.
      const angle = (key === 'L' || key === 'D' ? -1 : 1) * Math.PI * 0.5 * (1 - f);
      const s = Math.sin(angle),
        k = Math.cos(angle);
      const project = (x: number, y: number, z: number) => {
        if (key === 'L' || key === 'R') [x, z] = [x * k - z * s, z * k + x * s];
        if (key === 'U' || key === 'D') [y, z] = [y * k - z * s, z * k + y * s];
        return [(x - z) * 51, (x + z) * 23 - y * 65, x + y * 0.92 + z];
      };
      const faces: { depth: number; poly: number[]; colour: string }[] = [];
      for (let i = 0; i < p.length; i += 3) {
        const v = Array.from({ length: 8 }, (_, j) =>
          project(p[i] + (j & 1 ? 0.49 : -0.49), p[i + 1] + (j & 2 ? 0.49 : -0.49), p[i + 2] + (j & 4 ? 0.49 : -0.49))
        );
        const sides = [
          [0, 2, 6, 4],
          [1, 3, 7, 5],
          [0, 1, 5, 4],
          [2, 3, 7, 6],
          [0, 1, 3, 2],
          [4, 5, 7, 6],
        ];
        for (const [j, side] of sides.entries()) {
          const center = side.reduce((sum, a) => sum + v[a][2], 0) / 4;
          if (center < project(p[i], p[i + 1], p[i + 2])[2]) continue;
          faces.push({
            depth: center,
            poly: side.flatMap((a) => v[a].slice(0, 2)),
            colour: ['#407789', '#458e9c', '#98ddd0', '#b3f7e7', '#216579', '#165465'][j],
          });
        }
      }
      b.glow(0, 0, 230, jade, '50');
      for (const face of faces.sort((a, b) => a.depth - b.depth)) b.path(face.poly, face.colour, '#edffdf', 2);
      q.project(p).forEach((mask, i) => {
        const cx = (i ? 1 : -1) * 363;
        const ok = mask === q.targets[i];
        for (const sign of [-1, 1]) b.line(cx, sign * 77, cx * 0.36, sign * 40, '#f9d7845a', 2);
        b.box(cx - 130, -130, 260, 260, 18, '#06152cf4', ok ? jade : '#adc3d0', 2);
        for (let j = 0; j < 9; j++) {
          const x = cx + ((j % 3) - 1) * 76,
            y = (Math.floor(j / 3) - 1) * 76;
          const target = q.targets[i] & (1 << j),
            on = mask & (1 << j);
          b.box(x - 34, y - 34, 68, 68, 5, on ? (target ? '#328d81' : '#925452') : '#19293f');
          if (target) {
            c.setLineDash([5, 5]);
            b.box(x - 29, y - 29, 58, 58, 3, 'transparent', gold, 3);
            c.setLineDash([]);
          }
        }
        if (!mini) b.label(cx, 166, ok ? 'Matched' : i ? 'Side wall' : 'Front wall', 24, ok ? jade : pearl);
      });
      break;
    }
    case 4: {
      const pt = (i: number): Pt => {
        const k = i & 8 ? 0.426 : 1;
        return [
          ((i & 1 ? 1 : -1) * 199 + (i & 4 ? 1 : -1) * 68) * k,
          ((i & 2 ? 1 : -1) * 163 + (i & 4 ? -1 : 1) * 47) * k,
        ];
      };
      for (let i = 0; i < 16; i++)
        for (const axis of axes) {
          const j = i ^ q.axes[axis];
          if (i < j) b.line(...pt(i), ...pt(j), axis === 'D' ? '#c3a4ff99' : '#9ecffea0', 2.5);
        }
      for (const [j, axis] of axes.entries()) {
        const next = q.move(p, axis);
        if (!next) continue;
        const [x, y] = pt(p[0]),
          [u, v] = pt(next[0]);
        b.line(x, y, u, v, pigments[j], 4);
        const cx = mix(x, u, 0.5),
          cy = mix(y, v, 0.5);
        b.circle(cx, cy, 14, ink, pigments[j]);
        b.label(cx, cy, q.controls[axis], 18, pigments[j]);
      }
      for (let i = 0; i < 16; i++) {
        const [x, y] = pt(i);
        if ((p[1] | q.closed) & (1 << i) && i !== p[0]) {
          b.circle(x, y, 11, '#071121', '#7d829c');
          b.line(x - 5, y - 5, x + 5, y + 5, rose);
          b.line(x - 5, y + 5, x + 5, y - 5, rose);
        } else {
          b.circle(x, y, 15, ink, '#98abd0', 2);
          if (q.lights.includes(i)) b.star(x, y, 21, gold);
          if (i === q.end) b.bell(x, y, 21);
        }
      }
      b.spirit(...blend(pt(o[0]), pt(p[0])), 16, jade, t);
      break;
    }
    default:
      drawWorld(b, { ...shot, puzzle: q }, frame, tile, gem, stacked);
  }
  // Tiny sparks arc out of the board when a light returns to the bell.
  const win = shot.winTime ?? 1;
  if (win < 1) {
    c.save();
    c.globalAlpha = Math.sin(Math.PI * win);
    for (let i = 0; i < 24; i++) {
      const [x, y] = polar(85 + (1 - (1 - win) ** 3) * (136 + (i % 4) * 28), i * 2.4 + 0.21 * win);
      b.star(x, y + win * win * 76, 5 + (i % 6), i % 3 ? gold : jade);
    }
    c.restore();
  }
}

type Later = Extract<Trial, { dim: 6 | 7 | 8 | 10 | 11 }>;
function drawWorld(
  b: Paint,
  shot: Shot & { puzzle: Later },
  frame: (w: number, h: number, r: number, x?: number, y?: number) => (i: number) => Pt,
  tile: (p: Pt, size: number, wall: boolean) => void,
  gem: (x: number, y: number, r: number, colour: string) => void,
  stacked: boolean
) {
  const { puzzle: q, pos: p, prev: o, progress: f, time: t, key, mini } = shot;
  const { c } = b;
  const pulse = Math.sin(t * 2.4);
  switch (q.dim) {
    case 6: {
      const pt = (depth: number, i: number): Pt => [
        ((i + 0.5) / 2 ** depth - 0.5) * 960,
        178 - (depth * 360) / q.depth,
      ];
      b.glow(0, 0, 270, jade, '42');
      for (let depth = 0; depth < q.depth; depth++)
        for (let node = 0; node < 2 ** depth; node++) {
          const [x, y] = pt(depth, node);
          for (const right of [false, true]) {
            const child = q.child(depth, node, right);
            const [u, v] = pt(depth + 1, child);
            const active = p[0] === depth && p.slice(1).includes(node);
            const past = depth < p[0] && p.slice(1).some((i) => i >> (p[0] - depth - 1) === child);
            const colour = right ? gold : jade;
            c.beginPath();
            c.moveTo(x, y);
            c.bezierCurveTo(x, y + (v - y) * 0.46, u, y + (v - y) * 0.45, u, v);
            c.strokeStyle = past ? pearl : colour + (active ? 'ff' : '96');
            c.lineWidth = active || past ? 5 : 2.8;
            c.stroke();
            if (active && !mini && Math.abs(u - x) > 34) {
              b.label(mix(x, u, 0.65), mix(y, v, 0.58), right ? 'R' : 'L', 18, colour);
            }
          }
          b.circle(x, y, 6, ink, '#c7ede4');
        }
      for (let i = 0; i < 2 ** q.depth; i++) {
        const [x, y] = pt(q.depth, i);
        if (!q.flowers.includes(i)) {
          b.circle(x, y, 6, '#243c52', '#93a6b5');
          continue;
        }
        c.save();
        c.translate(x, y - 6);
        b.glow(0, 0, 32, rose);
        for (let j = 0; j < 6; j++) {
          c.rotate(tau / 6);
          c.beginPath();
          c.ellipse(0, 9, 5.5, 10, 0, 0, tau);
          c.fillStyle = '#ffa5b5';
          c.fill();
        }
        b.circle(0, 0, 6, gold);
        c.restore();
      }
      for (let j = 1; j < p.length; j++) {
        const [x, y] = pt(p[0], p[j]);
        const [u, v] = pt(o[0], o[key === 'P' ? 1 + Math.floor((j - 1) / 2) : j]);
        b.spirit(mix(u, x, f), mix(v, y, f), p[0] === q.depth ? 11 : 17, pearl, t);
      }
      break;
    }
    case 7: {
      const w = p[0],
        h = (p.length - 1) / w;
      const size = Math.min(104, 430 / ((q.start.length - 1) / q.start[0]), 560 / q.start[0]);
      c.save();
      const drift = ((1 - f) * size) / 2;
      c.translate(key === 'L' ? drift : key === 'R' ? -drift : 0, key === 'U' ? drift : key === 'D' ? -drift : 0);
      const x0 = (-w * size) / 2,
        y0 = (-h * size) / 2;
      b.box(x0 - 3, y0 + 4, w * size + 6, h * size + 4, 3, '#976039');
      for (let i = 0; i < p.length - 1; i++) {
        const x = x0 + ((i % w) + 0.5) * size,
          y = y0 + (Math.floor(i / w) + 0.5) * size;
        b.box(
          x - size / 2,
          y - size / 2,
          size,
          size,
          1,
          ((i % w) + Math.floor(i / w)) % 2 ? '#f0daad' : '#ffebc4',
          '#916846',
          1.6
        );
        const v = p[i + 1];
        if (v) {
          c.save();
          c.translate(x, y);
          for (let j = 0; j < v + 2; j++) {
            c.rotate(tau / (v + 2));
            c.beginPath();
            c.ellipse(0, size * 0.177, size * 0.096, size * 0.2, 0, 0, tau);
            c.fillStyle = tones[v - 1];
            c.fill();
          }
          b.circle(0, 0, size * 0.079, pearl, tones[v - 1], 2);
          c.restore();
        }
      }
      // The folded edge turns through 180° and throws a moving shadow.
      if (f < 1 && key) {
        const vertical = key === 'U' || key === 'D';
        const length = (vertical ? w : h) * size;
        c.save();
        c.rotate(key === 'D' ? Math.PI : key === 'L' ? -tau / 4 : key === 'R' ? tau / 4 : 0);
        c.translate(-length / 2, (-size * (vertical ? h : w)) / 2);
        const extent = Math.cos(f * Math.PI) * size;
        b.box(0, 0, length, -extent, 1, extent > 0 ? '#ead6b6' : '#ad7241aa', '#b68e57');
        c.restore();
      }
      c.restore();
      break;
    }
    case 8: {
      const n = q.size,
        size = 420 / n;
      const pt = frame(n, n, size);
      for (let i = 0; i < p.length; i++) {
        const [x, y] = pt(i);
        tile([x, y], size, false);
        const nest = q.nests.find(([j]) => j === i);
        if (nest) {
          const colour = nest[1] === p[i] ? jade : gold;
          b.box(x - size * 0.44, y - size * 0.44, size * 0.88, size * 0.88, 12, '#ffba5220', colour, 3);
          b.label(x - size * 0.31, y - size * 0.3, String(nest[1]), 23, colour);
        }
      }
      const sliding = f < 0.84 && key && shot.landings;
      const stars = sliding ? o : p;
      for (let i = 0; i < stars.length; i++) {
        const mass = stars[i];
        if (!mass) continue;
        let [x, y] = pt(i);
        if (sliding) {
          const [u, v] = pt(sliding[i]);
          x = mix(x, u, f / 0.84);
          y = mix(y, v, f / 0.84);
        }
        const r = (20 + Math.log2(mass) * 5) * (sliding ? 1 : 1 + 0.16 * Math.sin(((1 - f) * Math.PI) / 0.16));
        const colour = pigments[Math.log2(mass) % 4];
        b.glow(x, y, 2 * r, colour);
        b.circle(x, y, r, ink, colour, 3);
        b.ring(x, y, r - 4, colour + '86');
        c.save();
        c.translate(x, y);
        c.rotate(-0.4);
        c.beginPath();
        c.ellipse(0, 0, r * 1.28, r * 0.4, 0, 0, tau);
        c.strokeStyle = colour + '88';
        c.stroke();
        c.restore();
        b.circle(x, y, r * 0.68, '#11223b');
        b.label(x, y, String(mass), r, pearl);
      }
      break;
    }
    case 10: {
      const step = tau / q.ticks;
      b.glow(0, 0, 228, lilac, '45');
      const outer = q.neighbour(p);
      b.line(0, 0, 0, -222, gold + 'dd', 4);
      b.path([-10, -233, 10, -233, 0, -220], gold);
      for (let j = 1; j < p.length; j++) {
        const radius = 32 + (j * 173) / (p.length - 1);
        const colour = j === p[0] ? jade : j === outer ? lilac : '#818eb0';
        b.ring(0, 0, radius, colour, j === p[0] ? 4 : 2);
        b.ring(0, 0, radius - 6, colour + '66', 1.4);
        for (let i = 0; i < q.ticks; i++) {
          const [x, y] = polar(radius, step * i);
          b.circle(x, y, 5, ink, i === 0 ? gold : colour, 2);
        }
        const a = p[j] === o[j] ? p[j] : p[j] + (1 - f) * ((o[j] - p[j] + q.ticks) % q.ticks === 1 ? 1 : -1);
        const [x, y] = polar(radius, step * a);
        b.glow(x, y, 36, colour, 'ce');
        b.circle(x, y, 12, p[j] === 0 ? gold : colour, pearl, 2);
        b.circle(x - 4, y - 4, 4, pearl);
        if (!mini) {
          const [u, v] = polar(radius, Math.PI - 0.34);
          b.circle(u, v, 12, ink);
          b.label(u, v, '' + j, 17, colour);
        }
      }
      b.star(0, 0, 19 + pulse, gold);
      if (!mini && c.canvas.width / c.getTransform().a >= 815) {
        b.label(-353, -10, 'Turning', 22, jade);
        b.label(-353, 20, 'ring ' + p[0], 22, jade);
        b.label(353, -10, 'Reverse', 22, lilac);
        b.label(353, 20, 'ring ' + outer, 22, lilac);
      }
      break;
    }
    case 11: {
      // Two depth planes feed one flat being. Travel in depth leaves the
      // page unchanged, travel up the page leaves the thread unchanged.
      const n = q.grids[0].width,
        size = Math.min(67, 430 / n);
      const [at, lit] = p;
      const layer = Math.floor(at / q.area);
      const bodyY = mini ? -32 : stacked ? -210 : 0;
      const bodyX = mini || stacked ? 245 : 423;
      const flatY = stacked ? 145 : -48;
      const flatSize = stacked ? 54 : 45;
      const lineY = mini ? 147 : stacked ? 312 : 106;
      const sparkY = stacked ? 397 : 207;
      const marker = (pt: (i: number) => Pt): Pt => {
        const [x, y] = pt(at % q.area),
          [u, v] = pt(o[0] % q.area);
        return [mix(u, x, f), mix(v, y, f)];
      };
      const seal = (x: number, y: number, r: number) => {
        b.ring(x, y, r, rose, 2);
        b.line(x - r * 0.68, y - r * 0.68, x + r * 0.68, y + r * 0.68, rose, 3);
      };
      let source: Pt = [0, 0];
      for (let z = 0; z < 2; z++) {
        const grid = q.grids[z],
          cx = z ? bodyX : -bodyX;
        const pt = frame(n, grid.height, size, cx, bodyY);
        if (!mini)
          b.label(cx, bodyY - 176, z ? 'Far sheet' : 'Near sheet', stacked ? 32 : 27, z === layer ? gold : '#b7cae0');
        for (let i = 0; i < q.area; i++) {
          const [x, y] = pt(i);
          const cell = i + z * q.area;
          tile([x, y], size, grid.cells[i] === '#');
          if (q.seals.includes(i)) seal(x, y, size * 0.27);
          const j = q.lights.indexOf(cell);
          if (j >= 0 && !(lit & (1 << j))) gem(x, y, size * 0.3, jade);
          if (cell === q.end) b.bell(x, y, size * 0.31);
        }
        const [px, py] = marker(pt);
        if (z === layer) {
          source = [px, py];
          b.spirit(px, py, size * 0.32, gold, t);
        } else b.circle(px, py, size * 0.25, '#53ccc563', jade, 2);
        if (mini) {
          b.line(cx - (n * size) / 2, lineY, cx + (n * size) / 2, lineY, jade + '80');
          b.line(px, py, px, lineY, jade + '88');
          b.line(px, lineY, 0, sparkY, gold + '77');
          b.star(px, lineY, 11, jade);
        }
      }
      if (!mini) {
        const pt = frame(n, q.grids[0].height, flatSize, 0, flatY);
        for (let i = 0; i < q.area; i++) {
          const [x, y] = pt(i);
          b.box(x - flatSize * 0.47, y - flatSize * 0.47, flatSize * 0.94, flatSize * 0.94, 5, '#0d2833', '#306370');
          if (q.seals.includes(i)) seal(x, y, flatSize * 0.32);
        }
        const [x, y] = marker(pt);
        const half = (n * flatSize) / 2;
        c.setLineDash([6, 8]);
        b.line(...source, x, y, '#ffe7a299', 2.4);
        c.setLineDash([]);
        b.line(x, y, x, lineY, jade + 'a0');
        b.line(x, lineY, 0, sparkY, gold + '8e');
        b.line(-half, lineY, half, lineY, lilac, 3);
        for (let j = 0; j < n; j++) b.circle((j - (n - 1) / 2) * flatSize, lineY, 4, lilac);
        b.spirit(x, y, flatSize * 0.34, jade, t);
        b.glow(x, lineY, 34, lilac, 'd0');
        b.box(x - 16, lineY - 6, 32, 12, 6, lilac, pearl, 2);
        const font = stacked ? 31 : 23;
        b.label(0, stacked ? -10 : -176, '2D shadow', font, jade);
        b.label(-half - (stacked ? 39 : 20), lineY, '1D', font, lilac);
        b.label(-56, sparkY, '0D', font, gold);
      }
      b.star(0, sparkY, 17 + pulse * 3);
      break;
    }
  }
}
