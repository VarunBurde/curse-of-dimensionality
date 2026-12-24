import { TOWNS } from '../core/world/Land';

/** What someone holds up for you to see, drawn in crayon by a child. `hole`: which place the crayon slides off. */
export type Paper = 'map' | 'drawing' | 'finished';
export const PAPERS: Record<Paper, string> = {
  map: 'Tārā’s map in crayon. In the south-east there is a hole where the crayon will not stay.',
  drawing: 'A crayon drawing: a house, a bell, and somebody with a long scarf, waving.',
  finished: 'Tārā’s finished map. The hole in the south-east is filled in. Now there is a hole where her own house is.',
};
const W = 640,
  H = 460;

export function drawPaper(what: Paper): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  let n = what.length * 17;
  const wob = (k: number): number => (Math.abs(Math.sin(++n * 12.9898) * 43758.5453) % 1) * 2 * k - k,
    /** A crayon line through these points: three rough strokes over each other. */
    line = (hue: string, wide: number, ...p: [number, number][]): void => {
      g.strokeStyle = hue;
      g.lineCap = g.lineJoin = 'round';
      for (let s = 0; s < 3; s++) {
        g.globalAlpha = 0.55;
        g.lineWidth = wide * (0.6 + 0.3 * s);
        g.beginPath();
        p.forEach(([x, y], i) => {
          if (!i) return g.moveTo(x + wob(2), y + wob(2));
          const [a, b] = p[i - 1];
          for (let k = 1; k <= 6; k++) g.lineTo(a + ((x - a) * k) / 6 + wob(1.6), b + ((y - b) * k) / 6 + wob(1.6));
        });
        g.stroke();
      }
      g.globalAlpha = 1;
    },
    round = (hue: string, wide: number, x: number, y: number, r: number): void => line(hue, wide, ...Array.from({ length: 13 }, (_, i): [number, number] => [x + Math.cos(i * 0.5236) * r, y + Math.sin(i * 0.5236) * r])),
    fill = (hue: string, x: number, y: number, w: number, h: number): void => {
      for (let i = 0; i <= h; i += 9) line(hue, 5, [x, y + i], [x + w, y + i + 5]);
    },
    house = (x: number, y: number, k: number, wall: string, roof: string): void => {
      fill(wall, x - 22 * k, y - 26 * k, 44 * k, 26 * k);
      line('#4a3428', 3, [x - 24 * k, y], [x - 24 * k, y - 28 * k], [x + 24 * k, y - 28 * k], [x + 24 * k, y], [x - 24 * k, y]);
      line(roof, 7 * k, [x - 32 * k, y - 27 * k], [x, y - 54 * k], [x + 32 * k, y - 27 * k]);
      line('#4a3428', 4, [x - 5 * k, y], [x - 5 * k, y - 15 * k], [x + 6 * k, y - 15 * k], [x + 6 * k, y]);
    };
  g.fillStyle = '#f3e9d2';
  g.fillRect(0, 0, W, H);
  // folded in four, and carried about for a long time
  for (const [x, y, w, h] of [[W / 2 - 1, 0, 3, H], [0, H / 2 - 1, W, 3]]) (g.fillStyle = '#d9c9a4'), g.fillRect(x, y, w, h);
  if (what === 'drawing') {
    line('#5f9a48', 9, [20, 385], [180, 374], [400, 388], [620, 376]);
    house(165, 378, 2.7, '#e8a050', '#c8452f');
    // the bell, in its frame
    line('#6d4a2c', 7, [330, 380], [330, 205], [430, 205], [430, 380]);
    line('#d9a020', 9, [355, 290], [366, 232], [394, 232], [405, 290], [355, 290]);
    round('#8a5a14', 7, 380, 302, 6);
    // somebody waving, and it is mostly scarf
    round('#4a3428', 5, 527, 222, 22);
    line('#4a3428', 6, [527, 246], [527, 320], [508, 380]);
    line('#4a3428', 6, [527, 320], [548, 380]);
    line('#4a3428', 6, [527, 268], [562, 214]);
    line('#4a3428', 6, [527, 268], [500, 306]);
    line('#e8562a', 14, [508, 252], [546, 252], [516, 262], [470, 272], [448, 312], [462, 350]);
    round('#f0b030', 8, 74, 74, 32);
    for (let i = 0; i < 9; i++) line('#f0b030', 5, [74 + Math.cos(i * 0.7) * 44, 74 + Math.sin(i * 0.7) * 44], [74 + Math.cos(i * 0.7) * 62, 74 + Math.sin(i * 0.7) * 62]);
    return c;
  }
  const at = (x: number, z: number): [number, number] => [W / 2 + x * 0.42, H / 2 + z * 0.36];
  line('#4a90c8', 10, ...Array.from({ length: 25 }, (_, i): [number, number] => at(Math.cos(i * 0.2618) * (640 + 30 * Math.sin(i * 2)), Math.sin(i * 0.2618) * (560 + 24 * Math.cos(i * 3)))));
  // the mountain, the lake, and the roads she knows
  line('#7d746a', 8, at(-90, -140), at(5, -330), at(100, -140));
  round('#4a90c8', 8, ...at(15, 185), 20);
  for (const i of [1, 2, 3, 4]) line('#a88458', 4, at(0, 0), at(TOWNS[i].x * 0.86, TOWNS[i].z * 0.86));
  const hole = what === 'map' ? 7 : 0,
    roofs = ['#c8452f', '#d99a2b', '#5a7fb8', '#2f8f8a', '#4f8a3a', '#7a4fa0', '#b0702c', '#8a4a5a'];
  TOWNS.forEach((t, i) => i !== hole && house(...at(t.x, t.z + 30), i ? 0.8 : 1.15, i === 1 ? '#f0cf78' : i === 2 ? '#dfe8f0' : '#e8b080', roofs[i]));
  // where the crayon slides off: bare paper, and strokes that swerve round it
  const [x, y] = at(TOWNS[hole].x, TOWNS[hole].z);
  g.fillStyle = '#f8f1e0';
  g.beginPath();
  g.ellipse(x, y, 47, 40, 0, 0, 7);
  g.fill();
  for (let i = 0; i < 16; i++) {
    const a = i * 0.3927;
    line(['#7a6a8a', '#8a94a8'][i % 2], 4, [x + Math.cos(a) * 50, y + Math.sin(a) * 43], [x + Math.cos(a + 0.5) * 56, y + Math.sin(a + 0.5) * 48], [x + Math.cos(a + 0.75) * 74, y + Math.sin(a + 0.75) * 62]);
  }
  return c;
}
