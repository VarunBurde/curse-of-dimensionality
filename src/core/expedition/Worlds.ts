import { KISSING, ballVolume, cornerBallRadius, walkReturn } from './Laws';

/** anchors: light two far-apart lamps at once · visitor: catch a ball from one dimension up at its
 * widest slice · seal: find a hidden centre by its slice alone · beam: hit both sigils with one
 * cross-product beam · wind: walk once all the way round a curled direction · push: shove a bead
 * into its socket (on a line, nothing passes it) · loop: walk a closed loop round a stake (a loop
 * holds only in 2D and 3D) · hold: keep a drifting ring against the doubts · shards: catch drifting
 * light, which in high dimensions lies almost all far out · turn: rotate an arrow, one plane at a
 * time, until it lies wholly in your world · escort: walk a lantern home through the hidden axes. */
export type Puzzle = 'anchors' | 'visitor' | 'seal' | 'beam' | 'wind' | 'push' | 'loop' | 'hold' | 'shards' | 'turn' | 'escort';

/** One expedition per dimension, 1D to 11D. Axis 0 and 1 are the floor you see (x, z);
 * every other axis is a direction off the floor you shift along with Q / E. */
export interface World {
  dim: number;
  /** Space directions. 10D and 11D count time as one of their dimensions (string and M-theory). */
  space: number;
  /** Axis indices that are curled into small circles. */
  curled: number[];
  /** Axis index of the M-theory interval between two end-of-world branes, or −1. */
  brane: number;
  name: string;
  guardian: string;
  /** Six different puzzles, one per puzzle room, two an act; the later ones come harder (tier 2). */
  puzzles: [Puzzle, Puzzle, Puzzle, Puzzle, Puzzle, Puzzle];
  /** The real facts this world plays by, shown on its card. */
  laws: string[];
}

const AXIS = ['X', 'Z', 'Y', 'W', 'V', 'U', 'T', 'S', 'R'];
const pct = (p: number) => Math.round(p * 1000) / 10 + '%';
const kiss = (n: number) => (KISSING[n].exact ? 'exactly ' : 'at least ') + KISSING[n].value;

export const WORLDS: World[] = [
  {
    dim: 1,
    space: 1,
    curled: [],
    brane: -1,
    name: 'The Single Track',
    guardian: 'Rekhā, the Unpassable',
    puzzles: ['anchors', 'push', 'visitor', 'shards', 'escort', 'hold'],
    laws: [
      'One direction only. Nothing can pass anything: not you, not a friend, not a foe.',
      'Only ' + kiss(1) + ' things can touch you at once, one on each side.',
      'A point mass pulls with the same strength at every distance here (1/r⁰).',
    ],
  },
  {
    dim: 2,
    space: 2,
    curled: [],
    brane: -1,
    name: 'The Flat Steppe',
    guardian: 'Vṛtta, the Closed Curve',
    puzzles: ['visitor', 'push', 'loop', 'shards', 'escort', 'hold'],
    laws: [
      'A closed loop fences a point in (Jordan curve theorem), so a snare holds.',
      'Up to ' + kiss(2) + ' equal circles can touch one circle.',
      'Gravity falls off as 1/r, and a lost walker always finds the way home (Pólya, 1921).',
    ],
  },
  {
    dim: 3,
    space: 3,
    curled: [],
    brane: -1,
    name: 'The Orbit Gardens',
    guardian: 'Granthi, the Knot',
    puzzles: ['anchors', 'loop', 'seal', 'push', 'beam', 'escort'],
    laws: [
      'Y is up. Shots bend around the wells on stable orbits: 1/r² is the last law that allows them.',
      'Only here are knots and chains truly tied. Only here and in 7D does a cross product exist.',
      'A lost walker returns home only ' + pct(walkReturn(3)) + ' of the time.',
    ],
  },
  {
    dim: 4,
    space: 4,
    curled: [],
    brane: -1,
    name: 'The Tesseract Wilds',
    guardian: 'Caturbhuja, the Eight-Celled',
    puzzles: ['anchors', 'turn', 'seal', 'escort', 'shards', 'hold'],
    laws: [
      'W is at right angles to all three. A foe at another W shows only a shrinking slice of itself, or nothing.',
      'Every knot slips loose and no chain can hold: snares fail.',
      'Gravity falls as 1/r³: no stable orbits. Shots near a well spiral in or fly free.',
    ],
  },
  {
    dim: 5,
    space: 5,
    curled: [],
    brane: -1,
    name: 'The Roomiest Ball',
    guardian: 'Pañcaka, the Five-Fold',
    puzzles: ['shards', 'anchors', 'turn', 'seal', 'escort', 'push'],
    laws: [
      'The unit ball is largest here: ' + ballVolume(5).toFixed(3) + ', more than in any other dimension.',
      'From 5D up only three regular solids exist: the simplex, the cube and the cross-polytope.',
      kiss(5) + ' foes could touch you at once. Nobody yet knows the exact number.',
    ],
  },
  {
    dim: 6,
    space: 6,
    curled: [],
    brane: -1,
    name: 'The Hexeract Marsh',
    guardian: 'Ṣaḍaṅga, the Six-Limbed',
    puzzles: ['turn', 'seal', 'hold', 'shards', 'escort', 'anchors'],
    laws: [
      'A 6-cube has 64 corners and 15 independent planes of rotation.',
      'The unit ball has started shrinking: ' + ballVolume(6).toFixed(3) + '.',
      'Supplies and foes appear mostly far out in the off-floor axes: most of a ball’s volume lies near its skin.',
    ],
  },
  {
    dim: 7,
    space: 7,
    curled: [],
    brane: -1,
    name: 'The Octonion Spires',
    guardian: 'Saptarṣi, the Seven Seers',
    puzzles: ['anchors', 'beam', 'turn', 'escort', 'seal', 'hold'],
    laws: [
      'The cross product returns: 7D is the only place besides 3D where it exists, built from the octonions.',
      'The Seers’ beam fires along aim × axis. Change your axis and the beam turns into a different direction.',
      'The 7-sphere has 28 different smooth shapes (exotic spheres: Milnor 1956, counted by Kervaire and Milnor 1963).',
    ],
  },
  {
    dim: 8,
    space: 8,
    curled: [],
    brane: -1,
    name: 'The E8 Lattice',
    guardian: 'Aṣṭamūrti, the Lattice',
    puzzles: ['seal', 'shards', 'hold', 'turn', 'escort', 'anchors'],
    laws: [
      'The densest way to pack balls in 8D is the E8 lattice (proved by Maryna Viazovska, 2016).',
      'In it each ball touches ' + kiss(8) + ' others.',
      'Two random directions here are nearly at right angles. Unaimed sprays mostly miss.',
    ],
  },
  {
    dim: 9,
    space: 9,
    curled: [],
    brane: -1,
    name: 'The Skin of the Ball',
    guardian: 'Navagraha, the Nine',
    puzzles: ['shards', 'turn', 'escort', 'hold', 'seal', 'push'],
    laws: [
      'Over 92% of a 9-ball’s volume lies in its outer quarter. Everything spawns near the rim.',
      'Pack 2⁹ balls in a box: the ball squeezed between them has radius ' + cornerBallRadius(9).toFixed(0) + ' and just touches the walls.',
      'A lost walker comes home only ' + pct(walkReturn(9)) + ' of the time.',
    ],
  },
  {
    dim: 10,
    space: 9,
    curled: [3, 4, 5, 6, 7, 8],
    brane: -1,
    name: 'The Curled Strings',
    guardian: 'Kuṇḍalī, the Coiled',
    puzzles: ['anchors', 'wind', 'shards', 'hold', 'seal', 'escort'],
    laws: [
      'Superstring theory needs 10 dimensions: time, three large directions and six curled into tiny circles.',
      'Walk far along a curled axis and you come back where you started.',
      'Near a well gravity feels all nine directions (1/r⁸). Farther out than a curl it feels only three (1/r²).',
    ],
  },
  {
    dim: 11,
    space: 10,
    curled: [3, 4, 5, 6, 7, 8],
    brane: 9,
    name: 'Between the Branes',
    guardian: 'Mahā-Brahmāṇḍa, the Bubble of Worlds',
    puzzles: ['anchors', 'wind', 'turn', 'escort', 'seal', 'hold'],
    laws: [
      'M-theory has 11: string theory’s ten plus a short interval M with a brane wall at each end.',
      'M is bounded: you cannot pass a brane. The guardian leaps from wall to wall.',
      'All of this is an unproven idea. The mathematics is exact; nature has not been asked yet.',
    ],
  },
];

export const worldFor = (dim: number): World => WORLDS[Math.max(1, Math.min(11, dim)) - 1];

/** Off-floor axes of a world, by axis index. */
export const offAxes = (w: World): number[] => Array.from({ length: Math.max(0, w.space - 2) }, (_, i) => i + 2);

export function axisName(w: World, axis: number): string {
  if (w.brane === axis) return 'M';
  const c = w.curled.indexOf(axis);
  return c >= 0 ? 'C' + (c + 1) : AXIS[axis];
}

/** Ten rooms a world: three acts of two puzzle rooms and a champion, then the guardian. */
export const ROOMS = 10;
export const actOf = (room: number): number => Math.min(2, Math.floor(room / 3));
export interface RoomPlan {
  act: number;
  kind: 'puzzle' | 'champion' | 'guardian';
  /** 0–5: which puzzle room of the world this is. */
  slot: number;
  puzzle: Puzzle | null;
  tier: number;
}
export function roomPlan(w: World, room: number): RoomPlan {
  const act = actOf(room);
  if (room >= ROOMS - 1) return { act: 2, kind: 'guardian', slot: -1, puzzle: null, tier: 2 };
  if (room % 3 === 2) return { act, kind: 'champion', slot: -1, puzzle: null, tier: act + 1 };
  const slot = 2 * act + (room % 3);
  return { act, kind: 'puzzle', slot, puzzle: w.puzzles[slot], tier: slot < 3 ? 1 : 2 };
}
/** How many pieces a puzzle room has: lamps, visitors or seals grow the second time round. */
export function pieces(w: World, room: number): number {
  const plan = roomPlan(w, room);
  if (!plan.puzzle) return 0;
  const before = w.puzzles.slice(0, plan.slot).filter((k, s) => k === plan.puzzle && (s < 3) === plan.tier < 2).length;
  switch (plan.puzzle) {
    case 'anchors':
      return plan.tier + 1;
    case 'beam':
      return 2;
    case 'wind':
    case 'loop':
    case 'turn':
      return plan.tier;
    case 'push':
    case 'hold':
    case 'escort':
      return 1;
    case 'shards':
      return plan.tier === 1 ? 3 : 5;
    case 'visitor':
      return plan.tier === 1 ? before + 1 : 3;
    default:
      return plan.tier === 1 ? 1 : Math.min(3, before + 2);
  }
}
