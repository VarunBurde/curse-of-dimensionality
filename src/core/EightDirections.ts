/**
 * 8D, as rules.
 *
 * I · Light can only become matter in pairs, a stone and its anti-stone (Breit and Wheeler, 1934; seen by the STAR
 * experiment in 2021). The twin lands two squares to the side you choose. Matter and antimatter side by side flash back into light.
 */
export const COLS = 7; // x, west to east
export const ROWS = 6; // 0 is the near shore
export type Side = 1 | 2; // the twin goes west (1) or east (2)
export type Pairs = Map<number, Side>;
export const cell = (col: number, row: number): number => row * COLS + col;
export const colOf = (c: number): number => c % COLS;
export const rowOf = (c: number): number => Math.floor(c / COLS);
/** Antimatter that was here before you. */
export const OLD_ANTI: readonly number[] = [cell(4, 2), cell(2, 5)];
export const twinOf = (c: number, side: Side): number => {
  const col = colOf(c) + (side === 1 ? -2 : 2);
  return col < 0 || col >= COLS ? -1 : cell(col, rowOf(c));
};
export const touching = (a: number, b: number): boolean => Math.abs(colOf(a) - colOf(b)) + Math.abs(rowOf(a) - rowOf(b)) <= 1;
export type Made = 'ok' | 'meets' | 'no room';
/** What happens if you make a stone here with its twin on that side. */
export function make(pairs: Pairs, c: number, side: Side, old: readonly number[] = OLD_ANTI): Made {
  const twin = twinOf(c, side);
  if (twin < 0 || pairs.has(c)) return 'no room';
  for (const a of old) if (touching(a, c)) return 'meets';
    else if (a === twin) return 'no room';
  for (const [s, d] of pairs) {
    const t = twinOf(s, d);
    if (t === twin) return 'no room';
    if (touching(t, c) || touching(s, twin)) return 'meets';
  }
  return 'ok';
}

/** III · Every pull doubles the gas, from a hundredth of the Sun's mass. Below about 0.08 it never catches; far above 1 it burns out too soon. */
export const MASSES = Array.from({ length: 11 }, (_, k) => 0.01 * 2 ** k);
export type Fate = 'dwarf' | 'star' | 'giant';
export const fate = (k: number): Fate => (MASSES[k] < 0.075 ? 'dwarf' : MASSES[k] > 1.5 ? 'giant' : 'star');
/** Its life in billions of years (about 10 for the Sun; bigger stars burn far faster). */
export const lifeOf = (k: number): number => 10 * MASSES[k] ** -2.5;

/** IV · How far from each star water stays liquid (Earth's distance is 1), and how bright that star is: the square of it. */
export const HOME_AT: Readonly<Record<number, readonly [number, number]>> = { 3: [1, 60], 4: [1, 20], 5: [1, 10], 6: [1, 3], 7: [3, 2] };
export const brightness = (k: number): number => (HOME_AT[k][0] / HOME_AT[k][1]) ** 2;
/** Which of the three rings is the right one (it differs with your star), and how far out ring `i` is. */
export const homeRing = (k: number): number => [1, 2, 0][k % 3];
export const ringAt = (k: number, i: number): number => (HOME_AT[k][0] / HOME_AT[k][1]) * 2 ** (i - homeRing(k));
/** Starlight on ring `i`, counted in Earths: it thins as the square of the distance. */
export const warmth = (k: number, i: number): number => brightness(k) / ringAt(k, i) ** 2;
/** A length as a small fraction, for a sign. */
export function fraction(x: number): string {
  if (x >= 1) return Number.isInteger(x) ? String(x) : `${Math.round(x * 2)}/2`;
  const d = Math.round(1 / x);
  if (Math.abs(1 / x - d) < 1e-6) return `1/${d}`;
  for (let n = 2; n < 20; n++) for (let q = n + 1; q < 80; q++) if (Math.abs(n / q - x) < 1e-9) return `${n}/${q}`;
  return x.toFixed(2);
}

/**
 * V · Balls of radius √2/2 stacked in n directions leave gaps at their deepest √n/2 from the nearest centres. A second,
 * identical stack fits in when that is √2: at exactly eight. Together they are E8, the densest packing there is
 * (Viazovska, 2016), and each ball touches 240 others.
 */
export const N_LOW = 3;
export const N_HIGH = 9;
export const BALL = Math.SQRT2 / 2;
export const KISSES = 240;
/** Room left over between two seated balls (below 0 it jams, above 0 it rattles). */
export const spare = (n: number): number => Math.sqrt(n) / 2 - 2 * BALL;
/** How high above its seat the copy comes to rest. */
export const jamHeight = (n: number): number => (spare(n) >= -1e-9 ? 0 : Math.sqrt(4 * BALL * BALL - n / 4));

/** The being's own void: its old antimatter lies elsewhere. */
export const OLD_ANTI_BEING: readonly number[] = [cell(2, 2), cell(2, 3), cell(5, 5)];

/**
 * E8's 240 arrows, written as how much of each of its eight basic arrows they hold. Each basic arrow has a mirror
 * at right angles to it; reflecting in these eight mirrors carries any arrow to any other.
 */
const JOINS: readonly (readonly [number, number])[] = [[0, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [1, 3]];
const joined = (i: number, j: number) => JOINS.some(([a, b]) => (a === i && b === j) || (a === j && b === i));
const reflect = (r: readonly number[], m: number): number[] => {
  let d = 2 * r[m];
  for (let j = 0; j < 8; j++) if (joined(m, j)) d -= r[j];
  return r.map((x, i) => (i === m ? x - d : x));
};
export const ARROWS: readonly (readonly number[])[] = (() => {
  const all = [[1, 0, 0, 0, 0, 0, 0, 0]], seen = new Set([all[0].join()]);
  for (let k = 0; k < all.length; k++)
    for (let m = 0; m < 8; m++) {
      const r = reflect(all[k], m);
      if (!seen.has(r.join())) {
        seen.add(r.join());
        all.push(r);
      }
    }
  return all;
})();
/** MIRRORED[arrow][mirror]: where that mirror sends that arrow. */
export const MIRRORED: readonly (readonly number[])[] = (() => {
  const at = new Map(ARROWS.map((r, i) => [r.join(), i]));
  return ARROWS.map((r) => Array.from({ length: 8 }, (_, m) => at.get(reflect(r, m).join())!));
})();
/** The flat picture in which the 240 arrows make a thirty-fold flower (its Coxeter plane), scaled to radius 1. */
export const FLOWER: readonly (readonly [number, number])[] = (() => {
  let v = Array(8).fill(1) as number[];
  for (let k = 0; k < 400; k++) {
    const w = v.map((x, i) => 2 * x + v.reduce((s, y, j) => s + (joined(i, j) ? y : 0), 0)), n = Math.hypot(...w);
    v = w.map((x) => x / n);
  }
  const sign = Array(8).fill(0) as number[];
  sign[0] = 1;
  for (let k = 0; k < 8; k++) for (const [a, b] of JOINS) if (sign[a]) sign[b] = -sign[a]; else if (sign[b]) sign[a] = -sign[b];
  const c = 2 * Math.cos(Math.PI / 30), kx = Math.sqrt(2 - c), ky = Math.sqrt(2 + c);
  const flat = ARROWS.map((r) => [r.reduce((s, x, i) => s + x * v[i], 0) * kx, r.reduce((s, x, i) => s + x * v[i] * sign[i], 0) * ky] as const), far = Math.max(...flat.map((p) => Math.hypot(...p)));
  return flat.map(([x, y]) => [x / far, y / far] as const);
})();
/** Fewest mirrors from one arrow to another. */
export function mirrorsBetween(from: number, to: number): number {
  const far = new Map([[from, 0]]), queue = [from];
  for (const a of queue) {
    if (a === to) return far.get(a)!;
    for (const b of MIRRORED[a]) if (!far.has(b)) {
      far.set(b, far.get(a)! + 1);
      queue.push(b);
    }
  }
  return Infinity;
}
/** Three journeys through the flower, and how many mirrors you may use. */
export const JOURNEYS: readonly { from: number; to: number; moves: number }[] = [
  { from: 10, to: 25, moves: 3 },
  { from: 18, to: 25, moves: 4 },
  { from: 28, to: 42, moves: 5 },
];
