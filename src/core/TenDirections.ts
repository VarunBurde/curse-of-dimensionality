/**
 * 10D, as rules. A direction can hide by being small, and gravity would give it away: field lines spread
 * into every direction they can feel, so with n hidden directions the pull goes as 1 / r^(2 + n) once you are
 * closer than their size. Halve the distance and the pull is 2^(2 + n) times stronger: 4, 16, 64, 256.
 */
export const STONES = 9; // each stone is half as far from the weight as the one before
/** The stones by which a further pair of hidden directions has opened. */
export const PULL_ROUNDS: readonly (readonly number[])[] = [
  [3, 5, 7],
  [2, 5, 6],
];
/** How many times stronger the pull is on this stone than on the one before (stone 0 has none before it). */
export const growth = (round: number, stone: number): number =>
  stone ? 4 ** (1 + PULL_ROUNDS[round].filter((c) => stone >= c).length) : 1;
/** log2 of the pull, counted from the first stone. */
export function pullHeight(round: number, stone: number): number {
  let h = 0;
  for (let i = 1; i <= stone; i++) h += Math.log2(growth(round, i));
  return h;
}

/**
 * A closed string on a circle of size R (in string lengths) can travel round it (n) or be wound round it (w).
 * Its energy: E² = (n / R)² + (w R)². Swap n with w and R with 1 / R and nothing changes: T-duality.
 */
export interface Song { r: number; n: number; w: number }
export const DOORS: readonly Song[] = [
  { r: 3, n: 1, w: 0 },
  { r: 2, n: 2, w: 1 },
  { r: 4, n: 3, w: 1 },
];
/** The circles you have are all far too small: 1/2, 1/3, 1/4. */
export const SMALL = [2, 3, 4] as const;
export const TURNS_MAX = 3;
export const energy = (s: Song): number => Math.hypot(s.n / s.r, s.w * s.r);
export const sameSong = (a: Song, b: Song): boolean => Math.abs(energy(a) - energy(b)) < 1e-6;

/** A held string only rests in whole waves: how strongly it answers when shaken at `f` waves. */
export const answers = (f: number): number => 1 / (1 + ((f - Math.round(f)) / 0.13) ** 2);

/**
 * A curled shape's Euler number, up to sign, is twice the number of families of particles it would give
 * (Candelas, Horowitz, Strominger and Witten, 1985). Nature has three families.
 */
export const families = (euler: number): number => Math.abs(euler) / 2;

/** Real curled shapes, their Euler numbers, and the ways each can be folded onto itself with no crease left. */
export const SHAPES10: readonly { name: string; euler: number; folds: readonly number[] }[] = [
  { name: 'THE QUINTIC', euler: -200, folds: [1, 5, 25] },
  { name: 'THE BICUBIC', euler: -162, folds: [1, 3, 9] },
  { name: 'THE TIAN–YAU', euler: -18, folds: [1, 3] },
];
/** Folding a shape so every `k` of its points become one divides its Euler number by `k`. */
export const familiesOf = (shape: number, fold: number): number => families(SHAPES10[shape].euler / SHAPES10[shape].folds[fold]);
