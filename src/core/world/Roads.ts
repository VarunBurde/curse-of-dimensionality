import { LINE } from './Circuit';
import { wrap } from './Globe';
import { WORLD_R } from './Land';
import { HIGHWAY_HALF, LANDING, highwayNear } from './Outland';

/** The roads between places, drawn on the ground. */
const ROADS: [number, number, number, number][] = [
  [0, 10, 0, -22], [-28, 4, 34, 0], [34, 0, 150, -12], [150, -12, 216, -14], [0, -22, 40, -66], [0, 10, 12, 108],
  [-28, 4, -76, 46], [34, 0, 98, 84], [0, -22, -56, -84], [-56, -84, -150, -165], [0, -22, 4, -134], [150, -12, 134, -92], [-28, 4, -150, -16], [216, -14, 242, 76],
  // to the outer cities
  [34, 0, 78, 48], [78, 48, 150, 135], [150, 135, 118, 290], [118, 290, 90, 392], [90, 392, 90, 424],
  [-76, 46, -118, 92], [-118, 92, -205, 105], [-205, 105, -310, 130], [-310, 130, -400, 178],
  [150, -12, 262, -60], [262, -60, 345, -165], [345, -165, 392, -196],
  [-165, -185, -240, -260], [-240, -260, -318, -330],
  [150, 135, 215, 180], [215, 180, 264, 224],
  [264, 224, 370, 310],
];
/** The last road leads to a place nobody remembers: it is not drawn on the ground, only broken off. */
const LOST = ROADS.length - 1;
// Each village cell only samples the stretches that could cross it.
const SEGMENTS = new Map<number, number[]>();
function cell(x: number, z: number): number {
  return Math.floor(x / 12) + 128 * Math.floor(z / 12);
}
for (let i = 1; i < LINE.length; i++) {
  const p = LINE[i - 1];
  for (let dx = -12; dx <= 12; dx += 12) for (let dz = -12; dz <= 12; dz += 12) {
    const key = cell(p.x + dx, p.z + dz);
    if (!SEGMENTS.has(key)) SEGMENTS.set(key, []);
    SEGMENTS.get(key)!.push(i);
  }
}
/** Metres to the middle of the nearest road, in the measure of a homeland road, 2.8 m to each side: a highway is wider, so its metres count for less. */
export function roadNear(x: number, z: number): number {
  x = wrap(x);
  z = wrap(z);
  const r2 = x * x + z * z;
  if (r2 > WORLD_R * WORLD_R) return highwayNear(x, z) * (2.8 / HIGHWAY_HALF);
  let best = 1e9;
  if (r2 >= LANDING * LANDING) {
    // the causeways come up the beach a little way
    const link = highwayNear(x, z) * (2.8 / HIGHWAY_HALF);
    if (link < 10) best = link;
  }
  for (let i = 0; i < LOST; i++) {
    const [x0, z0, x1, z1] = ROADS[i],
      dx = x1 - x0,
      dz = z1 - z0;
    if (x < Math.min(x0, x1) - 12 || x > Math.max(x0, x1) + 12 || z < Math.min(z0, z1) - 12 || z > Math.max(z0, z1) + 12) continue;
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
    // a road wanders a little
    const wob = Math.sin((x + z) * .09) * 1.6 * Math.min(1, Math.min(t, 1 - t) * 8) / Math.hypot(dx, dz);
    best = Math.min(best, Math.hypot(x - x0 - dx * t - wob * dz, z - z0 - dz * t + wob * dx));
  }
  const local = Math.abs(x) < 88 && Math.abs(z) < 75 && SEGMENTS.get(cell(x, z));
  if (local) for (const i of local) {
    const p = LINE[i - 1], q = LINE[i], dx = q.x - p.x, dz = q.z - p.z;
    const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / (dx * dx + dz * dz)));
    // A wider verge for the fast bends.
    best = Math.min(best, .71 * Math.hypot(x - p.x - dx * t, z - p.z - dz * t));
  }
  return best;
}
