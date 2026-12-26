import { ground } from './Land';
import { box, type Solid } from './Solid';

/** The most a motorbike does by its engine, anywhere but on a ramp: 799 km/h, in metres a second. */
export const MOST = 799 / 3.6;
/** The way a ramp throws it off, past the 800 km/h of light: how fast, and how fast upward. */
export const THROW = 850 / 3.6;
export const TOSS = 24;
/** How long and how high a ramp is, how wide to each side, and in how many boards (each low enough for a boot). */
export const RAMP = { long: 28, high: 7, wide: 3.2, boards: 14 };

/** Its foot, the way it points (along one axis), and the town it belongs to. */
export interface Ramp {
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
  town: number;
}
/** x, z, and the way it points, town by town: on dry ground with a clear run-up, away from everything and everyone, with open air of the
 * town's own country beyond the lip (`worldRamps.test.ts` holds them to it). Tārā's is down the western road, for want of room. */
const SPOTS = [
  [-171, 27, 1, 0],
  [186, -64, 1, 0],
  [-175, -136, -1, 0],
  [14, 465, 0, 1],
  [-384, 222, 0, -1],
  [456, -222, 0, 1],
  [-331, -287, -1, 0],
  [335, 269, -1, 0],
];
/** Every ramp, with its boards added to `solids`. */
export function raiseRamps(solids: Solid[]): Ramp[] {
  const each = RAMP.long / RAMP.boards;
  return SPOTS.map(([x, z, dx, dz], town) => {
    const y = ground(x, z);
    for (let i = 0; i < RAMP.boards; i++) {
      const s = (i + 0.5) * each,
        up = ((i + 1) * RAMP.high) / RAMP.boards;
      solids.push(box(-1, 'plank', x + dx * s, y + up, z + dz * s, dx ? each / 2 : RAMP.wide, dz ? each / 2 : RAMP.wide, up + 5, { slick: true }));
    }
    return { x, y, z, dx, dz, town };
  });
}
/** Whether something `wide` across here would be on a ramp or in the run-up to it. */
export const inWay = (x: number, z: number, wide: number): boolean =>
  SPOTS.some(([rx, rz, dx, dz]) => {
    const s = (x - rx) * dx + (z - rz) * dz;
    return s > -32 - wide && s < RAMP.long + 10 + wide && Math.abs((x - rx) * dz - (z - rz) * dx) < RAMP.wide + 2 + wide;
  });
/** How far to the side of its boards a machine is still drawn on. */
const DRAWN = 2.4;
/** The ramp whose foot a machine at x, z is just riding on to, heading `face`, or will be within `reach` metres. */
export function rampAt(ramps: readonly Ramp[], x: number, y: number, z: number, face: number, reach = 0): Ramp | null {
  for (const r of ramps) {
    const along = (x - r.x) * r.dx + (z - r.z) * r.dz,
      side = Math.abs((x - r.x) * r.dz - (z - r.z) * r.dx);
    if (along > -2.5 - reach && along < 2 && side < RAMP.wide + DRAWN && Math.abs(y - r.y) < 1.5 && Math.sin(face) * r.dx + Math.cos(face) * r.dz > 0.7) return r;
  }
  return null;
}
