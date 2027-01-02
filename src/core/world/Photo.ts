import { ground } from './Land';
import type { Solid } from './Solid';

/** Kumbha paints on his pots, and has three wishes for what. */
export const KUMBHA = 2;
export const WISHES = ['a goat', 'an animal you can ride', 'you and somebody else'] as const;
/** From farther off than this nobody could paint it. */
export const CLOSE = 16;

type Point = { x: number; y: number; z: number };

/** Whether it stands in the picture, away from its edges: as the camera puts it, −1 to 1 each way. */
export const inFrame = (p: Point): boolean => p.z < 1 && Math.abs(p.x) < 0.9 && Math.abs(p.y) < 0.9;

/** Whether nothing stands between: no wall, and no hill. */
export function clear(near: (x: number, z: number) => readonly Solid[], a: Point, b: Point): boolean {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) * 2);
  for (let i = 1; i < n; i++) {
    const u = i / n, x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u, z = a.z + (b.z - a.z) * u;
    if (y < ground(x, z)) return false;
    if (near(x, z).some((s) => y > s.y0 && y < s.y1 && (s.r ? Math.hypot(s.x - x, s.z - z) < s.r : Math.abs(s.x - x) < s.hx && Math.abs(s.z - z) < s.hz))) return false;
  }
  return true;
}
