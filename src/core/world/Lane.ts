import { ASCENT_SITES, TOWNS, type Site } from './Land';

/**
 * The one way out of the homeland that the mist never holds: from Tārā's village east past Marupur, over the poppy hills to the
 * causeway at 15 degrees. Each corner has how far the lane reaches to either side there: least where it slips between city and
 * climb. Whoever has only just begun can ride it to the outland, and home again.
 */
export const LANE: readonly (readonly [x: number, z: number, wide: number])[] = [[0, 0, 46], [34, 0, 38], [72, -38, 30], [108, -57, 20], [160, -66, 20], [188, -77, 24], [225, -77, 30], [262, -66, 30], [320, -48, 30], [400, 40, 30], [460, 100, 30], [583, 156, 30], [641, 172, 30]];
const WIDER = 46;
const at = { x: 0, z: 0, d: 0, s: 0, w: 0 };
/** It touches no other town and no ascent: those are for the story to open. */
const KEPT_OUT: Site[] = [...TOWNS.slice(1).map((t) => ({ x: t.x, z: t.z, r: t.r + 3 })), ...ASCENT_SITES.map((s) => ({ x: s.x, z: s.z, r: s.r + 14 }))]
  .filter((c) => nearest(c.x, c.z).d < c.r + WIDER);

/** The nearest place on its middle line: where, how far off, how far along, and how wide it is there. The answer is reused: read it, do not keep it. */
function nearest(x: number, z: number): typeof at {
  at.d = Infinity;
  let s = 0;
  for (let i = 1; i < LANE.length; i++) {
    const [ax, az] = LANE[i - 1],
      dx = LANE[i][0] - ax,
      dz = LANE[i][1] - az,
      l = Math.hypot(dx, dz),
      t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (l * l))),
      d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < at.d) (at.d = d), (at.x = ax + dx * t), (at.z = az + dz * t), (at.s = s + l * t), (at.w = LANE[i - 1][2] + (LANE[i][2] - LANE[i - 1][2]) * t);
    s += l;
  }
  return at;
}

/** Whether this place lies in the lane that is always open. */
export function openLane(x: number, z: number): boolean {
  if (x < -WIDER || x > 672 || z < -110 || z > 205) return false;
  const p = nearest(x, z);
  if (p.d > p.w) return false;
  for (const c of KEPT_OUT) if (Math.hypot(x - c.x, z - c.z) < c.r) return false;
  return true;
}
/** The nearest place just inside it, for whoever has strayed over its edge; or null when that is not near. */
export function laneBack(x: number, z: number): { x: number; z: number } | null {
  const p = nearest(x, z),
    w = p.w - 0.05,
    k = p.d > w ? w / p.d : 1,
    out = { x: p.x + (x - p.x) * k, z: p.z + (z - p.z) * k };
  for (const c of KEPT_OUT) {
    const dx = out.x - c.x,
      dz = out.z - c.z,
      d = Math.hypot(dx, dz) || 1;
    if (d < c.r) (out.x = c.x + (dx / d) * (c.r + 0.05)), (out.z = c.z + (dz / d) * (c.r + 0.05));
  }
  return openLane(out.x, out.z) ? out : null;
}
/** Where to steer for to follow it from here: `by` metres further along its middle (less than nothing: homeward). */
export function laneAhead(x: number, z: number, by: number): { x: number; z: number } {
  let s = Math.max(0, nearest(x, z).s + by);
  for (let i = 1; i < LANE.length; i++) {
    const [ax, az] = LANE[i - 1],
      [bx, bz] = LANE[i],
      l = Math.hypot(bx - ax, bz - az);
    if (s <= l || i === LANE.length - 1) return { x: ax + ((bx - ax) * Math.min(s, l)) / l, z: az + ((bz - az) * Math.min(s, l)) / l };
    s -= l;
  }
  return { x: LANE[0][0], z: LANE[0][1] };
}
