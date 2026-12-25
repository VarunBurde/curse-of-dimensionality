/** What the map is drawn with: a shape for each kind of place, so that colour never has to say it alone. */
export type Mark = 'disc' | 'gem' | 'home' | 'tent' | 'star' | 'spike' | 'hoof' | 'flag' | 'wyrm' | 'stall';
const CORNERS: Record<Exclude<Mark, 'disc'>, [number, number][]> = {
  gem: [[0, -1.25], [1.1, 0], [0, 1.25], [-1.1, 0]],
  home: [[0, -1.2], [1, -0.3], [1, 1], [-1, 1], [-1, -0.3]],
  tent: [[0, -1.15], [1.2, 0.95], [-1.2, 0.95]],
  star: [[0, -1.5], [0.38, -0.38], [1.5, 0], [0.38, 0.38], [0, 1.5], [-0.38, 0.38], [-1.5, 0], [-0.38, -0.38]],
  spike: [[0, -1.7], [0.7, 0], [0, 1.7], [-0.7, 0]],
  hoof: [[-1.1, -0.8], [1.1, -0.8], [0, 1.1]],
  // (a crest of three points; an awning on its counter)
  wyrm: [[-1.4, -0.9], [-0.55, 0], [0, -1.5], [0.55, 0], [1.4, -0.9], [0.95, 1.2], [-0.95, 1.2]],
  stall: [[-1.2, -1], [1.2, -1], [1.2, 0], [0.8, 0], [0.8, 1.1], [-0.8, 1.1], [-0.8, 0], [-1.2, 0]],
  flag: [[-0.8, 1.6], [-0.8, -1.6], [1.4, -0.75], [-0.35, 0.1], [-0.35, 1.6]],
};
export function trace(g: CanvasRenderingContext2D, mark: Mark, x: number, y: number, r: number): void {
  g.beginPath();
  if (mark === 'disc') return g.arc(x, y, r, 0, 7);
  for (const [a, b] of CORNERS[mark]) g.lineTo(x + a * r, y + b * r);
  g.closePath();
}

export interface Label { text: string; x: number; y: number; gap: number; wide: number; rank: number }
/** Names that fit without touching each other, the most wanted (lowest rank) first; rank 0 is always given a place. */
export function placeLabels(labels: Label[], tall: number, size: number): { text: string; x: number; y: number }[] {
  const boxes: [number, number, number, number][] = [],
    out: { text: string; x: number; y: number }[] = [];
  for (const l of [...labels].sort((a, b) => a.rank - b.rank)) {
    const h = l.wide / 2 + 5,
      spots = [[l.x, l.y - l.gap - tall / 2], [l.x, l.y + l.gap + tall / 2], [l.x + l.gap + h, l.y], [l.x - l.gap - h, l.y]].map(([x, y]) => [Math.min(size - h, Math.max(h, x)), y]),
      free = spots.find(([x, y]) => boxes.every((b) => x + h < b[0] || x - h > b[2] || y + tall / 2 < b[1] || y - tall / 2 > b[3])) ?? (l.rank ? null : spots[0]);
    if (!free) continue;
    boxes.push([free[0] - h, free[1] - tall / 2, free[0] + h, free[1] + tall / 2]);
    out.push({ text: l.text, x: free[0], y: free[1] });
  }
  return out;
}

/** The next place that way: near counts, and so does being straight ahead. −1 when there is none. */
export function towards(places: { x: number; z: number }[], from: { x: number; z: number }, dx: number, dz: number): number {
  let best = -1,
    least = Infinity;
  places.forEach((p, i) => {
    const x = p.x - from.x,
      z = p.z - from.z,
      far = Math.hypot(x, z),
      ahead = (x * dx + z * dz) / (Math.hypot(dx, dz) * far || 1);
    if (far < 1 || ahead < 0.35) return;
    if (far / (ahead * ahead) < least) (least = far / (ahead * ahead)), (best = i);
  });
  return best;
}
