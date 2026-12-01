import * as THREE from 'three';

/**
 * 5D LOCK V · FOOTPRINTS OF YESTERDAY: the hedge grove west of the temple terrace, and the path
 * a little girl walked through it yesterday evening before curling up asleep in a hollow tree.
 *
 * Her whole evening is one "worldline": girlAt(t) is where she was at moment t (0 = 5:00 PM
 * yesterday at the grove's gate … 0.8 = 7:30 PM, asleep in the hollow … 1 = now, this morning).
 */

/** Hedges: [x0, x1, z0, z1] (1.8 m tall; they block walking but not the camera). */
export const GROVE_HEDGES: [number, number, number, number][] = [
  // the border, with a gate in the north side (x −22 … −19)
  [-34, -22, -28.3, -27.7],
  [-19, -14, -28.3, -27.7],
  [-34, -14, -44.3, -43.7],
  [-34.3, -33.7, -44, -28],
  [-14.3, -13.7, -44, -28],
  // inside: three rows joined by gaps at alternate ends, and two stubs
  [-28, -14, -33.3, -32.7],
  [-34, -20, -38.3, -37.7],
  [-25.3, -24.7, -31, -28],
  [-24.3, -23.7, -41, -38],
];

export const GROVE_GATE = new THREE.Vector3(-20.5, 0, -28.6);
export const GROVE_BOUNDS: [number, number, number, number] = [-34, -14, -44, -28];

/** The hollow trees: [x, z]. Index 0 is hers; the other two are empty (an owl lives in one). */
export const HOLLOWS: [number, number][] = [
  [-32.3, -42.6],
  [-32.2, -29.6],
  [-15.4, -42.6],
];

/** Where she walked (on the ground), in order. */
const PATH: [number, number][] = [
  [-20.5, -29.5],
  [-20.5, -32.0],
  [-27.0, -32.0],
  [-30.6, -30.6],
  [-31.0, -35.5],
  [-17.0, -35.5],
  [-17.0, -40.5],
  [-16.7, -41.1],
  [-22.0, -42.6],
  [-30.0, -41.5],
  [-30.9, -41.9],
];

/** The moment she reached the hollow and fell asleep (after this she doesn't move). */
export const ASLEEP_AT = 0.8;

const seg: number[] = [];
let total = 0;
for (let i = 1; i < PATH.length; i++) {
  const d = Math.hypot(PATH[i][0] - PATH[i - 1][0], PATH[i][1] - PATH[i - 1][1]);
  seg.push(d);
  total += d;
}

/** Where she was at moment t (0 … 1), and which way she was walking. */
export function girlAt(t: number): { pos: THREE.Vector3; heading: number; asleep: boolean } {
  const walk = Math.max(0, Math.min(1, t / ASLEEP_AT));
  let d = walk * total;
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) {
      const k = seg[i] > 0 ? Math.min(1, d / seg[i]) : 0;
      const [ax, az] = PATH[i];
      const [bx, bz] = PATH[i + 1];
      return {
        pos: new THREE.Vector3(ax + (bx - ax) * k, 0, az + (bz - az) * k),
        heading: Math.atan2(-(bx - ax), -(bz - az)),
        asleep: t >= ASLEEP_AT,
      };
    }
    d -= seg[i];
  }
  const [x, z] = PATH[PATH.length - 1];
  return { pos: new THREE.Vector3(x, 0, z), heading: 0, asleep: true };
}

/** "YESTERDAY 6:15 PM" for a moment t of her evening (and the night after, until now). */
export function timeLabel(t: number): string {
  if (t >= 0.995) return 'NOW · THIS MORNING';
  const minutes = t <= ASLEEP_AT ? 17 * 60 + (t / ASLEEP_AT) * 150 : 19.5 * 60 + ((t - ASLEEP_AT) / (1 - ASLEEP_AT)) * 12.5 * 60;
  const dayMin = minutes % (24 * 60);
  const h24 = Math.floor(dayMin / 60);
  const m = Math.floor(dayMin % 60);
  const h12 = ((h24 + 11) % 12) + 1;
  const day = minutes >= 24 * 60 ? 'TODAY' : 'YESTERDAY';
  return `${day} ${h12}:${String(m).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`;
}

/** Points along her path, for the bot and for drawing (every waypoint). */
export function groveWaypoints(): [number, number][] {
  return PATH.map(([x, z]) => [x, z]);
}
