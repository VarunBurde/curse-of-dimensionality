import { QUESTS } from './Towns';
import type { Realm } from './Realm';

/** Six ways to fight. Each has its own hold, its own three moves and its own weight. */
export interface Family {
  name: string;
  /** Seconds of each of three blows, and how far into one it lands. */
  swing: [number, number, number];
  bite: number;
  reach: number;
  /** How wide it cuts: the least cosine between where you face and what is hit. */
  wide: number;
  harm: [number, number, number];
  /** Walking speed while striking. */
  pace: number;
  /** It leaves the hand. */
  flies?: boolean;
  /** Its third blow knocks a guard open. */
  breaks?: boolean;
}
export const FAMILIES: Family[] = [
  { name: 'Sword', swing: [0.4, 0.4, 0.62], bite: 0.13, reach: 2.7, wide: 0.3, harm: [1, 1, 2], pace: 2.2 },
  { name: 'Spear', swing: [0.44, 0.44, 0.66], bite: 0.17, reach: 3.7, wide: 0.75, harm: [1, 1, 2], pace: 2.6 },
  { name: 'Mace', swing: [0.66, 0.66, 0.9], bite: 0.3, reach: 2.8, wide: 0.1, harm: [2, 2, 3], pace: 1.4, breaks: true },
  { name: 'Axe', swing: [0.58, 0.58, 0.8], bite: 0.24, reach: 3, wide: -0.2, harm: [1, 2, 3], pace: 1.8 },
  { name: 'Bow', swing: [0.72, 0.72, 0.72], bite: 0.4, reach: 28, wide: 0.75, harm: [1, 1, 1], pace: 2.4, flies: true },
  { name: 'Chakra', swing: [0.8, 0.8, 0.8], bite: 0.24, reach: 10, wide: 0.6, harm: [1, 1, 1], pace: 3, flies: true },
];
/** With the axe away there are still two hands. */
export const FISTS: Family = { name: 'Fists', swing: [0.34, 0.34, 0.56], bite: 0.1, reach: 2.1, wide: 0.2, harm: [1, 1, 2], pace: 3, breaks: true };
export const AXE = 3;
/** Strike held until the weapon rings, then let go: each family's great blow. */
export const GREAT = [
  { name: 'Whirl', how: 'Hold strike until it rings, then let go: a cut all the way round.' },
  { name: 'Lunge', how: 'Hold strike until it rings, then let go: through everyone in a line.' },
  { name: 'Quake', how: 'Hold strike until it rings, then let go: the ground jumps, and guards fall open.' },
  { name: 'Throw', how: 'Aim and strike to throw it. It stays where it lands. Call it back (Q) and it cuts its way home.' },
  { name: 'Full draw', how: 'Hold strike until it rings, then let go: an arrow that goes through everything.' },
  { name: 'Three wheels', how: 'Hold strike until it rings, then let go: one becomes three.' },
];
/** Seconds of holding until it rings. */
export const RINGS_AT = 0.6;
/** How each family fights, in a few words. */
export const FEEL = ['Quick cuts in threes.', 'Long reach: they fall before they are near you.', 'Slow and heavy. Breaks a guard.', 'Wide and heavy. The third blow is the great one.', 'Shoots from afar.', 'Thrown wide, and always ready again.'];
export const BOW = 4;
export const CHAKRA = 5;

/** What every weapon of a dimension does besides cut. */
export const TRAITS = [
  'Every blow is heard again a moment later.',
  'Reaches further along the line. Arrows go on through.',
  'Too thin to be blocked: guards mean nothing.',
  'Every blow is heavier.',
  'As you strike, blows pass through you.',
  'The third blow stops a doubt where it stands.',
  'The second blow happens twice.',
  'Folds the ground between you and whoever you strike.',
  'Splinters fly to whoever stands near.',
  'Twice the blow while you are in the air.',
  'Begins as a grain. The third blow is a mountain.',
  'Each doubt sent home gives back a heart.',
];
export interface Arm {
  name: string;
  family: number;
  /** Whose weapon it is, or −1 for the plain sword you begin with. */
  dim: number;
}
const FORGED: [string, number][][] = [
  [['Bindu, the point', 0], ['Ḍamaru’s mace', 2], ['Wheel of the first sound', 5]],
  [['Vāsuki’s spear', 1], ['The strung line', 4], ['Takṣaka’s fang', 0]],
  [['The painter’s edge', 0], ['The long brush', 1], ['The paper wheel', 5]],
  [['The mountain’s mace', 2], ['Ridge-splitter', 3], ['The herb-finder’s bow', 4]],
  [['The hour-blade', 0], ['Yesterday’s bow', 4], ['The eight-cube axe', 3]],
  [['The passing wheel', 5], ['Kaluza’s spear', 1], ['The swelling mace', 2]],
  [['The wish-tree bow', 4], ['Three-branched spear', 1], ['The bud axe', 3]],
  [['The fish’s blade', 0], ['The folded wheel', 5], ['The crease', 1]],
  [['The crystal mace', 2], ['The glass axe', 3], ['The spire bow', 4]],
  [['The axe that falls up', 3], ['The upward blade', 0], ['The skyward mace', 2]],
  [['The lotus bow', 4], ['Grain and mountain', 2], ['The petal wheel', 5]],
  [['The last wheel', 5], ['Ananta’s trident', 1], ['The breath-blade', 0]],
];
/** The plain sword, then three for each dimension. */
export const ARMS: Arm[] = [{ name: 'Traveller’s sword', family: 0, dim: -1 }, ...FORGED.flatMap((three, dim) => three.map(([name, family]) => ({ name, family, dim })))];
/** The quest that wins this weapon, or −1. */
export const deedOf = (arm: number): number => (arm ? ARMS[arm].dim * 4 + 1 + ((arm - 1) % 3) : -1);
/** The three weapons of a dimension. */
export const armsOf = (dim: number): number[] => [1, 2, 3].map((n) => dim * 3 + n);
/** How many weapons are carried at once. */
export const BELT = 4;
export const hasArm = (r: Realm, i: number): boolean => i === 0 || r.deedDone(deedOf(i));

export const TUNES = [
  { name: 'Bansuri', how: 'The flute calls the nearest beast to you.', after: 0 },
  { name: 'Dholak', how: 'The drum: everyone who hears it runs without tiring for a while.', after: 1 },
  { name: 'Vīṇā', how: 'Its strings heal everyone who listens.', after: 2 },
  { name: 'Śaṅkha', how: 'The conch rouses everyone near: blows land harder for a while.', after: 4 },
];
export const errands = (r: Realm): number => QUESTS.reduce((n, _, q) => n + +(r.questStage(q) === 3), 0);
export const hasTune = (r: Realm, i: number): boolean => errands(r) >= TUNES[i].after;
export const HEARD = 14;

/** Beats a second, and each instrument's phrase in steps of rāga Bhūpālī (null: a breath). */
export const BEAT = 0.3;
const PHRASE: (number | null)[][] = [
  [0, null, 1, 2, null, 3, null, 2, 4, null, null, 3, 2, 1, null, null, 2, null, 3, 5, null, 4, null, 3, 2, null, 1, null, 0, null, null, null],
  [0, null, 1, 1, 0, null, 1, null, 0, 1, 1, null, 0, null, 1, 1],
  [0, 2, 3, 5, 3, 2, 1, 2, 4, 3, 2, 1, 0, null, 0, null],
  [0, null, null, null, null, null, null, null, 3, null, null, null, null, null, null, null],
];
const SCALE = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2];
/** The pitch (from one shared Sa, so friends playing together agree) at this beat of the world's clock, or 0. */
export function noteAt(tune: number, beat: number): number {
  const p = PHRASE[tune],
    n = p[((beat % p.length) + p.length) % p.length];
  return n === null ? 0 : [528, 88, 264, 198][tune] * SCALE[n];
}

/** Something loosed: an arrow, or the wheel that comes back. */
export interface Shot {
  /** Bow or chakra, and the colour of whose it is. */
  family: number;
  dim: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  t: number;
  back: boolean;
  hit: Set<number>;
  /** Fully drawn: harder, and through everyone. */
  full?: boolean;
  /** Sunlight, thrown from the hand (see Surya). */
  light?: boolean;
}
/** How much further a dimension's thrown weapons go: 1D is one long line, 7D folds the ground. */
export const stretch = (dim: number): number => (dim === 1 ? 1.35 : dim === 7 ? 1.5 : 1);
export function loose(family: number, dim: number, x: number, y: number, z: number, dx: number, dy: number, dz: number): Shot {
  const v = (family === BOW ? 38 : 20) * stretch(dim);
  return { family, dim, x, y, z, vx: dx * v, vy: dy * v, vz: dz * v, t: 0, back: false, hit: new Set() };
}
/** Moves it on; false once it is spent or caught. */
export function fly(s: Shot, dt: number, home: { x: number; y: number; z: number }): boolean {
  s.t += dt;
  if (s.family === CHAKRA && s.t > 0.5) {
    if (!s.back) {
      // it comes round in a loop, out to the side of the hand that will catch it
      const l = Math.hypot(s.vx, s.vz) || 1,
        [ox, oz] = [s.vx / l, s.vz / l];
      [s.vx, s.vy, s.vz] = [s.vx / 2 - oz * 8, s.vy / 2, s.vz / 2 + ox * 8];
      s.hit.clear();
      s.back = true;
    }
    const dx = home.x - s.x,
      dy = home.y + 1.1 - s.y,
      dz = home.z - s.z,
      d = Math.hypot(dx, dy, dz);
    if (d < 24 * dt + 0.6) return false;
    // (surer of its way the longer it has been coming, so that it never circles)
    const k = 1 - Math.exp(-(7 + (s.t - 0.5) * 40) * dt);
    s.vx += ((dx / d) * 24 - s.vx) * k;
    s.vy += ((dy / d) * 24 - s.vy) * k;
    s.vz += ((dz / d) * 24 - s.vz) * k;
  }
  // a wheel leaves the hand fast and has slowed by the time it turns: as far, in the same time
  const go = s.family === CHAKRA && !s.back ? dt * (1.5 - 2 * (s.t - dt / 2)) : dt;
  s.x += s.vx * go;
  s.y += s.vy * go;
  s.z += s.vz * go;
  return s.t < (s.family === BOW ? 0.8 : 3);
}
