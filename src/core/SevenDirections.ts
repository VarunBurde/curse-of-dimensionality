/**
 * 7D, as rules. Two arrows give a third at right angles to both only in 3 and in 7 dimensions, and in 7 the third
 * arrow comes from the octonions, where even the brackets matter. Seven points on seven lines hold the whole table;
 * the same seven points find a false lamp (Hamming's code, 1950), and make a game that is never drawn.
 */

/** The seven lines: first × second = third, going round (e1 e2 = e4, then add one to each). */
export const LINES: [number, number, number][] = Array.from({ length: 7 }, (_, i) => [i + 1, ((i + 1) % 7) + 1, ((i + 3) % 7) + 1]);

const TABLE: number[][] = Array.from({ length: 8 }, () => Array(8).fill(0));
for (const [a, b, c] of LINES)
  for (const [x, y, z] of [[a, b, c], [b, c, a], [c, a, b]]) {
    TABLE[x][y] = z;
    TABLE[y][x] = -z;
  }
/** Signed direction × signed direction (±1…±7). 0 when they lie along one another: then there is no third arrow. */
export const cross = (a: number, b: number): number => Math.sign(a) * Math.sign(b) * TABLE[Math.abs(a)][Math.abs(b)] || 0;

/** The seven points drawn on a page: three corners, three middles, and the one inside (the ring joins the middles). */
export const FANO: [number, number][] = [[0, 0], [-1, -0.75], [1, -0.75], [0.5, 0.115], [0, -0.75], [0, 0.98], [-0.5, 0.115], [0, -0.17]];

// ───────────── II · the third arrow: seven pillars, and the bridges that grow from them ─────────────

/** Where you can stand. Pillars 1, 2, 3 stand on the shore; 7 is the island. */
export type Isle = 'shore' | 4 | 5 | 6 | 7;
/** Each pillar's bridge reaches one way for + and the other way for −. Only one way ever leads anywhere. */
export const BRIDGES: Record<4 | 5 | 6 | 7, { needs: 1 | -1; joins: [Isle, Isle] }> = {
  4: { needs: 1, joins: [4, 'shore'] },
  5: { needs: -1, joins: [5, 4] },
  6: { needs: 1, joins: [6, 5] },
  7: { needs: 1, joins: [7, 6] },
};
export const SHORE_PILLARS = [1, 2, 3];
/** Everywhere you can walk to with these bridges standing (index = pillar, value = −1, 0, +1). */
export function reach(bridges: number[], from: Isle = 'shore'): Set<Isle> {
  const seen = new Set<Isle>([from]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const p of [4, 5, 6, 7] as const) {
      const { needs, joins: [a, b] } = BRIDGES[p];
      if (bridges[p] !== needs || seen.has(a) === seen.has(b)) continue;
      seen.add(a).add(b);
      grew = true;
    }
  }
  return seen;
}
export const pillarsOn = (where: Set<Isle>): number[] => [...where].flatMap((w) => (w === 'shore' ? SHORE_PILLARS : [w]));

// ───────────── III · the lamp that lies ─────────────

/** Lamps are numbered 1…7; bell k hears the four lamps whose number has bit k. So the three answers spell the liar. */
export const hears = (bell: number, lamp: number): boolean => ((lamp >> bell) & 1) === 1;
export const odd = (lit: boolean[], bell: number): boolean => lit.reduce((n, on, i) => n + (on && hears(bell, i + 1) ? 1 : 0), 0) % 2 === 1;
/** The false lamp (1…7), or 0 when every bell hears an even number: nobody is lying. */
export const liar = (lit: boolean[]): number => [0, 1, 2].reduce((n, b) => n + (odd(lit, b) ? 1 << b : 0), 0);
const lamps = (s: string): boolean[] => [...s].map((c) => c === '1');
/** Lamps 1…7 as you find them: a lone circle lies, then a shared one, then no lamp at all, then the one in the middle. */
export const LAMP_ROUNDS: boolean[][] = [lamps('1111000'), lamps('1011100'), lamps('0101010'), lamps('0001110')];

// ───────────── IV · order is not enough: only the brackets are yours ─────────────

/** Three or four directions in a row. Join neighbours until one is left: + lifts the stair, − sinks it. */
export const BRACKET_ROUNDS: number[][] = [[1, 2, 3], [1, 2, 5], [1, 2, 6, 5]];
export const joinAt = (row: number[], gap: number): number[] => [...row.slice(0, gap), cross(row[gap], row[gap + 1]), ...row.slice(gap + 2)];
/** Every way to bracket a row, and what it comes to. */
export function brackets(row: number[]): { order: number[]; to: number }[] {
  if (row.length === 1) return [{ order: [], to: row[0] }];
  return row.slice(1).flatMap((_, g) => brackets(joinAt(row, g)).map((r) => ({ order: [g, ...r.order], to: r.to })));
}

// ───────────── V · the bow stands 42° round the shadow of your head ─────────────

export const BOW = (42 * Math.PI) / 180;
/** How high the Sun stands (degrees) in each of the map's five rows, hot to ice age. */
export const SUN_HEIGHT = [75, 50, 14, 9, 5];
/** Raindrops, and a Sun not hidden by them: neither a dry sky, nor a downpour, nor snow. */
export const dropsAndSun = (rain: number, cold: number): boolean => rain >= 1 && rain <= 3 && cold <= 2;
/** The bow on a sheet of rain one metre away: its height `u` metres to the side (0 where it is below the ground). */
export function bowHeight(u: number, sunDegrees: number, angle = BOW): number {
  const s = Math.sin((sunDegrees * Math.PI) / 180), c = Math.cos((sunDegrees * Math.PI) / 180), k = Math.cos(angle) ** 2;
  const a = k - s * s, b = 2 * c * s, d = k * (u * u + 1) - c * c, root = b * b - 4 * a * d;
  return root <= 0 ? 0 : Math.max(0, (-b + Math.sqrt(root)) / (2 * a));
}
/** How far to the side of straight-away-from-the-Sun the bow meets the ground (radians), or null: no bow above ground. */
export function bowFoot(sunDegrees: number): number | null {
  const c = Math.cos(BOW) / Math.cos((sunDegrees * Math.PI) / 180);
  return c < 1 ? Math.acos(c) : null;
}
/** Stand this far from two stones `apart` metres apart, and the bow's two feet rest on them. */
export const bowDistance = (sunDegrees: number, apart: number): number => apart / 2 / Math.tan(bowFoot(sunDegrees) ?? NaN);
/** Each player's own pair of stones, in metres apart: every bow is private, so every place is too. */
export const BOW_STONES = [12, 9, 15];

// ───────────── the being · seven points, no draw ─────────────

const holdsLine = (mine: number): boolean => LINES.some((l) => l.every((p) => mine & (1 << p)));
const bits = (ps: number[]): number => ps.reduce((n, p) => n | (1 << p), 0);
const memo = new Map<number, number>();
/** + the mover wins, − the mover loses; larger means sooner. (Never 0: the seven points have no draw.) */
function worth(me: number, you: number): number {
  const key = me * 256 + you, known = memo.get(key);
  if (known !== undefined) return known;
  let best = -99;
  for (let p = 1; p <= 7; p++) {
    const b = 1 << p;
    if ((me | you) & b) continue;
    const next = me | b, w = holdsLine(next) ? 20 : -worth(you, next);
    best = Math.max(best, w > 0 ? w - 1 : w + 1);
  }
  memo.set(key, best);
  return best;
}
/** Points in the order they were taken; the starter took the 1st, 3rd, 5th… */
export const sides = (moves: number[]): [number[], number[]] => [moves.filter((_, i) => i % 2 === 0), moves.filter((_, i) => i % 2 === 1)];
/** 0: the starter holds a line; 1: the other does; null: not yet. */
export function lineOf(moves: number[]): { who: 0 | 1; line: [number, number, number] } | null {
  for (const who of [0, 1] as const) {
    const mine = sides(moves)[who], line = LINES.find((l) => l.every((p) => mine.includes(p)));
    if (line) return { who, line };
  }
  return null;
}
/** The best answer, or (at `ease` 1) only a careful one: it takes a line, or stops yours, and otherwise does not think ahead. */
export function reply(moves: number[], ease = 0): number {
  const [a, b] = sides(moves), me = bits(moves.length % 2 ? b : a), you = bits(moves.length % 2 ? a : b);
  const free = [1, 2, 3, 4, 5, 6, 7].filter((p) => !moves.includes(p));
  const score = (p: number): number => {
    const next = me | (1 << p);
    if (holdsLine(next)) return 100;
    if (ease) return holdsLine(you | (1 << p)) ? 50 : -((p * 3 + moves.length) % 7);
    return -worth(you, next);
  };
  return free.reduce((x, y) => (score(y) > score(x) ? y : x));
}

// ───────────── the being · twenty-eight skies ─────────────

/** Kervaire and Milnor, 1963: the ways to be a smooth seven-dimensional sphere add up like hours on a 28-hour clock. */
export const SKIES = 28;
/** Where you start, and the twists you hold. Glue in the right ones, each once, and come back to the ordinary sky, 0. */
export const SKY_ROUNDS: { from: number; twists: number[] }[] = [
  { from: 20, twists: [18, 7, 5, 3] },
  { from: 9, twists: [7, 24, 9, 5, 16] },
  { from: 3, twists: [9, 23, 11, 13, 15, 18] },
];
export const skyAt = (r: { from: number; twists: number[] }, on: boolean[]): number => (r.from + r.twists.reduce((n, t, i) => n + (on[i] ? t : 0), 0)) % SKIES;
