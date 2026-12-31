import { SPAN, gap, wrap } from './Globe';

/** What the map is drawn with: a shape for each kind of place, so that colour never has to say it alone. */
export type Mark = 'disc' | 'gem' | 'home' | 'tent' | 'star' | 'spike' | 'hoof' | 'flag' | 'wyrm' | 'stall' | 'post' | 'lantern' | 'burst';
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
  // (a milestone on its foot; a sun with eight points, to go behind whoever is it)
  post: [[-0.6, 0.8], [-0.6, -0.8], [0, -1.6], [0.6, -0.8], [0.6, 0.8], [1.1, 0.8], [1.1, 1.4], [-1.1, 1.4], [-1.1, 0.8]],
  // (a paper lantern: a place that has been found)
  lantern: [[-0.45, -1.6], [0.45, -1.6], [0.45, -1.15], [1.15, -0.5], [1.15, 0.35], [0.5, 1.15], [0.5, 1.6], [-0.5, 1.6], [-0.5, 1.15], [-1.15, 0.35], [-1.15, -0.5], [-0.45, -1.15]],
  burst: Array.from({ length: 16 }, (_, i): [number, number] => [Math.sin((i * Math.PI) / 8) * (i % 2 ? 1.18 : 1.8), -Math.cos((i * Math.PI) / 8) * (i % 2 ? 1.18 : 1.8)]),
  flag: [[-0.8, 1.6], [-0.8, -1.6], [1.4, -0.75], [-0.35, 0.1], [-0.35, 1.6]],
};
export function trace(g: CanvasRenderingContext2D, mark: Mark, x: number, y: number, r: number): void {
  g.beginPath();
  if (mark === 'disc') return g.arc(x, y, r, 0, 7);
  for (const [a, b] of CORNERS[mark]) g.lineTo(x + a * r, y + b * r);
  g.closePath();
}

export interface Label { text: string; x: number; y: number; gap: number; wide: number; rank: number }
interface Spot { x: number; y: number; r: number }
/**
 * Names that fit without touching each other, the most wanted (lowest rank) first; rank 0 is always given a place.
 * They keep off the `marks` too (from rank 4 on a name that cannot is left out), and all of them off `you`.
 */
export function placeLabels(labels: Label[], tall: number, size: number, marks: Spot[] = [], you?: Spot): { text: string; x: number; y: number }[] {
  const square = ({ x, y, r }: Spot): [number, number, number, number] => [x - r, y - r, x + r, y + r],
    icons = marks.map(square),
    mine = you ? [square(you)] : [],
    boxes = [...mine],
    out: { text: string; x: number; y: number }[] = [];
  for (const l of [...labels].sort((a, b) => a.rank - b.rank)) {
    const h = l.wide / 2 + 5,
      spots = [[l.x, l.y - l.gap - tall / 2], [l.x, l.y + l.gap + tall / 2], [l.x + l.gap + h, l.y], [l.x - l.gap - h, l.y]].map(([x, y]) => [Math.min(size - h, Math.max(h, x)), y]),
      off = (from: typeof boxes) => ([x, y]: number[]) => from.every((b) => x + h < b[0] || x - h > b[2] || y + tall / 2 < b[1] || y - tall / 2 > b[3]),
      clear = spots.filter(off(boxes)),
      free = clear.find(off(icons)) ?? (l.rank < 4 ? clear[0] : null) ?? (l.rank ? null : spots.find(off(mine)) ?? spots[0]);
    if (!free) continue;
    boxes.push([free[0] - h, free[1] - tall / 2, free[0] + h, free[1] + tall / 2]);
    out.push({ text: l.text, x: free[0], y: free[1] });
  }
  return out;
}

/** The closest look that has all these places in a window this large: its middle, and pixels to a metre. */
export function holding(places: { x: number; z: number }[], wide: number, high: number): { x: number; z: number; k: number } {
  let [west, north, east, south] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { x, z } of places) (west = Math.min(west, x)), (east = Math.max(east, x)), (north = Math.min(north, z)), (south = Math.max(south, z));
  return { x: (west + east) / 2, z: (north + south) / 2, k: Math.min(wide / (east - west), high / (south - north)) };
}

/** The next place that way, the short way round the world: near counts, and so does being straight ahead. −1 when there is none. */
export function towards(places: { x: number; z: number }[], from: { x: number; z: number }, dx: number, dz: number): number {
  let best = -1,
    least = Infinity;
  places.forEach((p, i) => {
    const x = gap(from.x, p.x),
      z = gap(from.z, p.z),
      far = Math.hypot(x, z),
      ahead = (x * dx + z * dz) / (Math.hypot(dx, dz) * far || 1);
    if (far < 1 || ahead < 0.35) return;
    if (far / (ahead * ahead) < least) (least = far / (ahead * ahead)), (best = i);
  });
  return best;
}

/** Metres the small map shows from side to side at this speed (m/s): the lane you walk in, or all that a second's ride brings. */
export function lens(speed: number): number {
  const t = Math.max(0, Math.min(1, (speed - 22) / 160));
  return 170 + 1030 * t * t * (3 - 2 * t);
}
/** Which whole turns of the world show in a window `half` metres to each side of `mid`: the first and the last. */
export const turns = (mid: number, half: number): [number, number] => [Math.floor((mid - half) / SPAN + 0.5), Math.ceil((mid + half) / SPAN + 0.5) - 1];
/**
 * Where a mark goes that lies this far from the middle of the map: there, or, past the edge, on the edge in its direction.
 * A round map has one reach, a square one its own each way. `out` is true on the edge, and `turn` is which way that points
 * (0 up the map, clockwise).
 */
export function rim(dx: number, dy: number, wide: number, high = 0): { x: number; y: number; out: boolean; turn: number } {
  const far = high ? Math.max(Math.abs(dx) / wide, Math.abs(dy) / high) : Math.hypot(dx, dy) / wide,
    k = far > 1 ? 1 / far : 1;
  return { x: dx * k, y: dy * k, out: far > 1, turn: Math.atan2(dx, -dy) };
}
/** Level, dry, open ground by the highway nearest to this place, to be set down on: off the road itself, but in sight of it. */
export function wayside(at: { x: number; z: number }, land: { road: (x: number, z: number) => number; high: (x: number, z: number) => number; clear: (x: number, z: number) => boolean; sea: number; lane: number }): { x: number; z: number } {
  let best = at,
    least = Infinity;
  for (let far = 14; far <= 420; far += 7) {
    // (what is further out than this can no longer be better)
    if (far > least) break;
    const n = Math.max(12, Math.round(far / 2.5));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        x = wrap(at.x + Math.cos(a) * far),
        z = wrap(at.z + Math.sin(a) * far),
        off = land.road(x, z) - land.lane;
      if (off < 2 || off > 14) continue;
      const y = land.high(x, z);
      if (y < land.sea + 0.8) continue;
      const tilt = Math.max(Math.abs(land.high(x + 3, z) - y), Math.abs(land.high(x - 3, z) - y), Math.abs(land.high(x, z + 3) - y), Math.abs(land.high(x, z - 3) - y)),
        cost = far + tilt * 60;
      if (tilt > 1 || cost >= least || !land.clear(x, z)) continue;
      (least = cost), (best = { x, z });
    }
  }
  return best;
}
