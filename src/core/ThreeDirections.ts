/**
 * 3D rules. In three directions a pull spreads over a sphere, so it weakens as 1/r², and everything
 * thrown slower than √2 times the circle's speed comes back to where it started (Newton; Bertrand 1873
 * showed that hardly any other law does this).
 */
export const START = 2.2;
/** Chosen so that the circle takes 2.6 s. */
export const PULL = (4 * Math.PI ** 2 * START ** 3) / 2.6 ** 2;
export const CIRCLE_SPEED = Math.sqrt(PULL / START);
export const ESCAPE = Math.SQRT2;
/** The heavy stone's own radius: come this close and the lamp has fallen in. */
export const STONE = 0.45;

/** Where each ring hangs: `turn` round the stone from the hand, and how far out. */
export const RINGS = [
  { turn: Math.PI, far: 3.4 }, // the far point, further than your hand
  { turn: Math.PI, far: 1.0 }, // the far point, nearer than your hand
  { turn: Math.PI / 2, far: 3.3 }, // a quarter of the way round
];
export const RING_SIZE = 0.45;

/** Distance from the stone after `turn`, for a lamp thrown sideways at `v` circle-speeds. Infinity: never gets there. */
export function reach(v: number, turn: number): number {
  const down = 1 + (v * v - 1) * Math.cos(turn);
  return down > 1e-9 ? (START * v * v) / down : Infinity;
}

export interface Falling {
  x: number;
  z: number;
  vx: number;
  vz: number;
}
/** Thrown sideways from the hand, which is START in front (+z) of the stone. */
export function throwLamp(v: number, out: Falling): void {
  out.x = 0;
  out.z = START;
  out.vx = v * CIRCLE_SPEED;
  out.vz = 0;
}
/** One small step under 1/r² (velocity Verlet, which keeps orbits closed). */
export function fall(b: Falling, dt: number): void {
  let r = Math.hypot(b.x, b.z), a = -PULL / (r * r * r);
  b.vx += (a * b.x * dt) / 2;
  b.vz += (a * b.z * dt) / 2;
  b.x += b.vx * dt;
  b.z += b.vz * dt;
  r = Math.hypot(b.x, b.z);
  a = -PULL / (r * r * r);
  b.vx += (a * b.x * dt) / 2;
  b.vz += (a * b.z * dt) / 2;
}
export const ringX = (i: number) => RINGS[i].far * Math.sin(RINGS[i].turn);
export const ringZ = (i: number) => RINGS[i].far * Math.cos(RINGS[i].turn);

/** The square-cube law (Galileo, 1638). */
export const weight = (size: number) => size ** 3;
export const strength = (size: number) => size ** 2;
