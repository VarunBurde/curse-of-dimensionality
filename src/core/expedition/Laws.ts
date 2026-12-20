/**
 * True facts about n-dimensional space, used as the rules of the expeditions.
 * Every number here is either computed exactly or quoted from the literature,
 * and `exact: false` marks a value that is only the best known so far.
 */

/** Volume of the unit n-ball: V0 = 1, V1 = 2, Vn = 2π/n · V(n−2). It peaks at n = 5. */
export function ballVolume(n: number, r = 1): number {
  let v = n % 2 ? 2 : 1;
  for (let k = n % 2 ? 3 : 2; k <= n; k += 2) v *= (2 * Math.PI) / k;
  return v * r ** n;
}

/** Share of an n-ball's volume within `skin` (as a fraction of the radius) of its surface. */
export const shellFraction = (n: number, skin: number): number => 1 - (1 - skin) ** n;

const choose = (n: number, k: number): number => {
  let c = 1;
  for (let i = 1; i <= k; i++) c = (c * (n - k + i)) / i;
  return Math.round(c);
};
/** Number of k-dimensional faces of the n-cube: C(n,k)·2^(n−k). k = 0 gives its 2^n corners. */
export const cubeFaces = (n: number, k: number): number => choose(n, k) * 2 ** (n - k);

/** Independent planes of rotation in n dimensions: n(n−1)/2. */
export const rotationPlanes = (n: number): number => (n * (n - 1)) / 2;

/** Kissing numbers: how many equal balls can touch one ball. Exact only in 1–4, 8 and 24. */
export const KISSING: Record<number, { value: number; exact: boolean }> = {
  1: { value: 2, exact: true },
  2: { value: 6, exact: true },
  3: { value: 12, exact: true },
  4: { value: 24, exact: true },
  5: { value: 40, exact: false },
  6: { value: 72, exact: false },
  7: { value: 126, exact: false },
  8: { value: 240, exact: true },
  9: { value: 306, exact: false },
  10: { value: 510, exact: false },
  11: { value: 593, exact: false },
};

/** Regular polytopes: infinitely many polygons, 5 Platonic solids, 6 in 4D, only 3 from 5D up. */
export const regularPolytopes = (n: number): number => (n <= 1 ? 1 : n === 2 ? Infinity : n === 3 ? 5 : n === 4 ? 6 : 3);

/** Gauss's law: a point mass's pull falls off as 1/r^(n−1) in n space dimensions. */
export const gravityPower = (n: number): number => n - 1;

/** Stable circular orbits around a point mass exist only below four space dimensions (Ehrenfest, 1917). */
export const orbitsStable = (n: number): boolean => n >= 2 && n <= 3;

/** A closed loop can be linked around a body only when 1 + 1 = n − 1, so chains and snares hold only in 3D.
 * In 2D a loop still fences a point in (Jordan curve theorem). */
export const loopsCanHold = (n: number): boolean => n === 2 || n === 3;

/** A knotted circle stays knotted only in 3D; in 4D and up every knot slips loose. */
export const knotsHold = (n: number): boolean => n === 3;

/** A cross product of two vectors exists only in 3 and 7 dimensions (from the octonions). */
export const crossExists = (n: number): boolean => n === 3 || n === 7;

/** The 7D cross product: e_i × e_j = e_k for each line (i, j, k) of the Fano plane, 1-based. */
const FANO = [
  [1, 2, 4],
  [2, 3, 5],
  [3, 4, 6],
  [4, 5, 7],
  [5, 6, 1],
  [6, 7, 2],
  [7, 1, 3],
];
export function cross(a: readonly number[], b: readonly number[]): number[] {
  if (a.length === 3) return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  if (a.length !== 7) throw new Error('A cross product exists only in 3 or 7 dimensions');
  const c = [0, 0, 0, 0, 0, 0, 0];
  for (const [i, j, k] of FANO) {
    const [x, y, z] = [i - 1, j - 1, k - 1];
    c[z] += a[x] * b[y] - a[y] * b[x];
    c[x] += a[y] * b[z] - a[z] * b[y];
    c[y] += a[z] * b[x] - a[x] * b[z];
  }
  return c;
}

/** Radius of the ball between the 2^n unit balls packed in the box [−2, 2]^n: √n − 1.
 * It touches the box walls in 9D and pokes outside from 10D on. */
export const cornerBallRadius = (n: number): number => Math.sqrt(n) - 1;

/** Typical |cos| between two random directions: about √(2/(πn)), so in high dimensions almost every pair is nearly perpendicular. */
export const typicalCosine = (n: number): number => Math.sqrt(2 / (Math.PI * n));

/** Scaled Bessel function e^(−x)·I0(x) (Abramowitz & Stegun 9.8.1–9.8.2, error below 2e−7). */
function i0e(x: number): number {
  if (x < 3.75) {
    const t = (x / 3.75) ** 2;
    return (
      Math.exp(-x) *
      (1 + t * (3.5156229 + t * (3.0899424 + t * (1.2067492 + t * (0.2659732 + t * (0.0360768 + t * 0.0045813))))))
    );
  }
  const t = 3.75 / x;
  return (
    (0.39894228 +
      t *
        (0.01328592 +
          t *
            (0.00225319 +
              t * (-0.00157565 + t * (0.00916281 + t * (-0.02057706 + t * (0.02635537 + t * (-0.01647633 + t * 0.00392377)))))))) /
    Math.sqrt(x)
  );
}

const walkCache = new Map<number, number>();
/** Pólya's theorem: the chance a random walk on the n-dimensional grid ever returns to its start.
 * Certain in 1D and 2D; 0.3405 in 3D. Computed as 1 − 1/u with u = ∫₀^∞ (e^(−t/n) I0(t/n))^n dt. */
export function walkReturn(n: number): number {
  if (n <= 2) return 1;
  const hit = walkCache.get(n);
  if (hit !== undefined) return hit;
  // Substitute t = s² so the slow t^(−n/2) tail is easy to integrate, then add the tail analytically.
  const S = 120,
    steps = 24000,
    h = S / steps;
  const f = (s: number) => 2 * s * i0e((s * s) / n) ** n;
  let u = f(0) + f(S);
  for (let i = 1; i < steps; i++) u += (i % 2 ? 4 : 2) * f(i * h);
  u *= h / 3;
  const T = S * S;
  u += (n / (2 * Math.PI)) ** (n / 2) * (T ** (1 - n / 2) / (n / 2 - 1));
  const p = 1 - 1 / u;
  walkCache.set(n, p);
  return p;
}
