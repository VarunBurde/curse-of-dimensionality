import { SPAN, apart, wrap } from './Globe';
import { HIGHWAYS, type Highway } from './Outland';
import { WAYMARKS } from './Waymarks';

/**
 * Where a game of tag on the open road begins: whoever is it at the back, the others well ahead of them, all of them facing the
 * same way along a highway with nothing built over it for a good while.
 */
export interface Stand {
  x: number;
  z: number;
  /** As `Explorer.face`: 0 looks along +z. */
  face: number;
}
interface Start {
  road: Highway;
  /** Metres along its line, and which way they ride. */
  at: number;
  way: 1 | -1;
}

/**
 * How far ahead of whoever is it the others stand. All of them start together and gain alike (some 8 m/s each second) for the 24
 * seconds in which a runner comes up to 700 km/h; from there on whoever is it makes up 28 m every second. So this is a chase
 * from the start, felt after half a minute, and lost soon after that by a runner who only rides straight on.
 */
export const LEAD = 320;
/** Two who run stand side by side, this far to each side of the middle. */
const LANE = 4.5;
/** Clear road ahead of the runners. */
const OPEN = 700;

/** A place on the middle line, and the way it runs there. */
function on(h: Highway, metres: number): Stand {
  // (its points lie as good as evenly, 20 m apart, and the last is the first again)
  const n = h.points.length - 1,
    t = ((((metres / 20) % n) + n) % n),
    i = Math.min(n - 1, Math.floor(t)),
    [ax, az] = h.points[i],
    [bx, bz] = h.points[i + 1];
  return { x: wrap(ax + (bx - ax) * (t - i)), z: wrap(az + (bz - az) * (t - i)), face: Math.atan2(bx - ax, bz - az) };
}
const clear = (s: Start): boolean => {
  for (let d = -40; d < LEAD + OPEN; d += 40) {
    const p = on(s.road, s.at + d * s.way);
    if (WAYMARKS.some((w) => apart(p.x, p.z, w.x, w.z) < w.r + 30)) return false;
  }
  return true;
};
/** The same list for everybody, in the same order: a game only says which. */
export const STARTS: readonly Start[] = HIGHWAYS.filter((h) => h.kind === 'x' || h.kind === 'z').flatMap((road) =>
  Array.from({ length: 8 }, (_, i) => [1, -1].map((way): Start => ({ road, at: (i * SPAN) / 8, way: way as 1 | -1 }))).flat().filter(clear)
);

/** Where one of the players stands: `rank` 0 is whoever is it, 1 and 2 the others, `runners` how many of those there are. */
export function standAt(place: number, rank: number, runners: number): Stand {
  const s = STARTS[place] ?? STARTS[0],
    p = on(s.road, s.at + (rank ? LEAD * s.way : 0)),
    face = s.way > 0 ? p.face : Math.atan2(-Math.sin(p.face), -Math.cos(p.face)),
    side = rank && runners > 1 ? (rank === 1 ? -LANE : LANE) : 0;
  return { x: wrap(p.x + Math.cos(face) * side), z: wrap(p.z - Math.sin(face) * side), face };
}
