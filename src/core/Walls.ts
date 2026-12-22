/** How far a body keeps from a wall. */
const MARGIN = 0.3;

/**
 * Does this wall stop a step from (x, z) to (nx, nz)? If you are already inside its margin (you
 * dropped off a ledge beside it, or it closed on you) you may still leave by the side you are nearest.
 */
export function wallStops([x0, x1, z0, z1]: readonly [number, number, number, number], x: number, z: number, nx: number, nz: number): boolean {
  if (nx < x0 - MARGIN || nx > x1 + MARGIN || nz < z0 - MARGIN || nz > z1 + MARGIN) return false;
  const west = x - x0 + MARGIN, east = x1 + MARGIN - x, north = z - z0 + MARGIN, south = z1 + MARGIN - z;
  const near = Math.min(west, east, north, south);
  if (near < 0) return true;
  if (near === west) return nx >= x;
  if (near === east) return nx <= x;
  if (near === north) return nz >= z;
  return nz <= z;
}
