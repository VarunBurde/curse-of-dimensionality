/**
 * The world goes all the way round: whoever leaves by one side comes in by the other, as on a globe. Both x and z come back
 * to themselves after SPAN metres. Every place is kept by its own numbers, from -HALF up to HALF; the homeland lies in the
 * middle, so only what stands in the outland is ever near the seam. Never subtract two places by hand if either can be out
 * there: use `gap`, `apart` or `beside`.
 */
export const SPAN = 4800;
export const HALF = SPAN / 2;

/** The curve the land is drawn with, in metres: gentler than the true way round, so that one still sees ahead at speed. */
export const CURVE = 2600;
/** How far the drawn land has sunk at this far off. All that is played stays flat; only what is aimed by eye must allow for it. */
export const sunk = (far: number): number => (far * far) / (2 * CURVE);

/** A place's own number along one axis: -HALF <= v < HALF. */
export const wrap = (v: number): number => (v >= -HALF && v < HALF ? v : v - SPAN * Math.floor((v + HALF) / SPAN));
/** The short way from `from` to `to` along one axis, and its sign. */
export const gap = (from: number, to: number): number => wrap(to - from);
/** The number `v` goes by for somebody standing at `near`: the image of it that is closest to them. */
export const beside = (v: number, near: number): number => near + wrap(v - near);
/** How far apart two places are over the ground, the short way round. */
export const apart = (ax: number, az: number, bx: number, bz: number): number => Math.hypot(wrap(bx - ax), wrap(bz - az));
/** Which way that is, in words: x runs east, z south. */
export const compass = (dx: number, dz: number): string =>
  ['east', 'south-east', 'south', 'south-west', 'west', 'north-west', 'north', 'north-east'][(Math.round(Math.atan2(dz, dx) / (Math.PI / 4)) + 8) % 8];
