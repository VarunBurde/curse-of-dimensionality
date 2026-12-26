import type { FabledKind } from './Fabled';

/** What is seen when a power is used: a ring over the ground, a breath ahead, threads to whoever it holds, flames that find them, light about the riders. */
export type Show = 'ring' | 'breath' | 'threads' | 'flames' | 'light';
export interface Power {
  /** For the button, and for the satchel. */
  word: string;
  does: string;
  /** How far, how wide (the least cosine: −1 is all round), how hard, and how long it rests afterwards. */
  reach: number;
  wide: number;
  harm: number;
  rest: number;
  /** At most this many, the nearest first. */
  most?: number;
  /** Seconds that whoever it reaches stands open. */
  opens?: number;
  /** Thrown away from it (1), or drawn in before it (−1). */
  push?: 1 | -1;
  /** It is good for everybody near, and not only for whoever rides (Fight.favour). */
  shared?: boolean;
  show: Show[];
}
/**
 * The creatures of the old tales are giants. A friend among them carries you, as the wyrms do, and each has one power that is its own,
 * out of its own tale. In the order of FABLED (which this file does not read: Towns needs it, and Fabled needs Towns).
 */
export interface Giant {
  kind: FabledKind;
  short: string;
  /** How many times the size it was modelled at, and how high its back is then. */
  size: number;
  seat: number;
  pace: [number, number];
  wing: [number, number] | null;
  /** The colour of its power. */
  breath: number;
  power: Power;
}
const AIR: [number, number] = [25, 41];
export const GIANTS: Giant[] = [
  { kind: 'jackalope', short: 'the jackalope', size: 7.4, seat: 3.65, pace: [21, 34], wing: null, breath: 0xf2d9a0,
    power: { word: 'Moon leap', does: 'It leaps as high as a tower, and throws back whoever stood there.', reach: 8, wide: -1, harm: 2, rest: 1.8, push: 1, show: ['ring'] } },
  { kind: 'griffin', short: 'the griffin', size: 3.8, seat: 5.0, pace: [17, 26], wing: AIR, breath: 0xffd24a,
    power: { word: 'Talons', does: 'Its talons close on one doubt before it, harder than any other blow.', reach: 19, wide: 0.3, harm: 10, rest: 1.4, most: 1, show: ['threads'] } },
  { kind: 'sphinx', short: 'the sphinx', size: 4.0, seat: 4.9, pace: [17, 27], wing: null, breath: 0xe8c070,
    power: { word: 'Riddle', does: 'It asks its riddle. Every doubt around you stops to think, and stands open for five seconds.', reach: 17, wide: -1, harm: 0, rest: 5, opens: 5, show: ['ring', 'threads'] } },
  { kind: 'phoenix', short: 'the phoenix', size: 3.6, seat: 5.1, pace: [16, 24], wing: AIR, breath: 0xff7a1e,
    power: { word: 'Ash and flame', does: 'It burns all around you. For twenty seconds, whoever falls near it rises again.', reach: 11, wide: -1, harm: 3, rest: 4, shared: true, show: ['ring', 'light'] } },
  { kind: 'pegasus', short: 'Pegasus', size: 3.5, seat: 5.4, pace: [20, 32], wing: [29, 48], breath: 0x8adcff,
    power: { word: 'Hoof spring', does: 'Its hoof opens a spring, as on Helicon. Doubts are washed back, and nobody near it tires for a minute.', reach: 11, wide: -1, harm: 2, rest: 2.4, push: 1, shared: true, show: ['ring', 'light'] } },
  { kind: 'qilin', short: 'the qilin', size: 3.5, seat: 5.2, pace: [20, 32], wing: null, breath: 0x7be0b0,
    power: { word: 'Blessing', does: 'It harms nothing that lives. It blesses you and whoever is near: the next three blows do nothing.', reach: 0, wide: -1, harm: 0, rest: 6, shared: true, show: ['light'] } },
  { kind: 'kitsune', short: 'the nine-tailed fox', size: 5.0, seat: 3.8, pace: [20, 33], wing: null, breath: 0x7aa8ff,
    power: { word: 'Foxfire', does: 'A blue flame from each of its nine tails, and each finds a doubt by itself.', reach: 24, wide: -1, harm: 3, rest: 1.8, most: 9, show: ['flames'] } },
  { kind: 'haetae', short: 'the haetae', size: 4.2, seat: 5.0, pace: [18, 28], wing: null, breath: 0xff9a50,
    power: { word: 'Judgement', does: 'It knows who is in the wrong. Doubts that are after somebody are struck twice as hard.', reach: 15, wide: 0.7, harm: 4, rest: 1.6, show: ['breath'] } },
  { kind: 'sleipnir', short: 'Sleipnir', size: 3.5, seat: 5.8, pace: [23, 38], wing: null, breath: 0xb8ccff,
    power: { word: 'Eight hooves', does: 'Eight hooves at once. It is through them before a blow can land, and rides down whoever is in the way.', reach: 6, wide: 0, harm: 3, rest: 2, show: ['light'] } },
  { kind: 'cusith', short: 'the cù-sìth', size: 4.0, seat: 5.1, pace: [20, 33], wing: null, breath: 0x6ad88a,
    power: { word: 'Bark', does: 'It barks three times, as it always has. The third bark is the one to fear.', reach: 9, wide: -1, harm: 1, rest: 0.5, show: ['ring'] } },
  { kind: 'simurgh', short: 'the Sīmurgh', size: 3.2, seat: 5.9, pace: [15, 23], wing: [27, 44], breath: 0xffa0c0,
    power: { word: 'Wing gale', does: 'The gale that shook the seeds from the tree. Doubts are blown away, and everybody near has two hearts back.', reach: 20, wide: 0.2, harm: 1, rest: 5, push: 1, shared: true, show: ['breath', 'light'] } },
  { kind: 'yali', short: 'the yāḷi', size: 3.9, seat: 5.2, pace: [18, 28], wing: null, breath: 0xd89a60,
    power: { word: 'Trunk and tusk', does: 'Trunk, tusk and claw, all the way round, for whoever crowds you.', reach: 9, wide: -1, harm: 6, rest: 1, show: ['ring'] } },
  { kind: 'lamassu', short: 'the lamassu', size: 3.5, seat: 5.9, pace: [15, 23], wing: null, breath: 0xe0c89a,
    power: { word: 'Shut gate', does: 'It is a gate, and the gate is shut. For four seconds no blow reaches you, or anybody near.', reach: 8, wide: -1, harm: 1, rest: 6, push: 1, shared: true, show: ['ring', 'light'] } },
  { kind: 'anansi', short: 'Anansi', size: 5.0, seat: 4.7, pace: [18, 29], wing: null, breath: 0xf4f0e0,
    power: { word: 'Web', does: 'One web for all of them. They are drawn together before you and held for three seconds.', reach: 18, wide: 0, harm: 1, rest: 3.4, opens: 3, push: -1, show: ['threads'] } },
  { kind: 'ahuizotl', short: 'the ahuizotl', size: 5.5, seat: 4.2, pace: [19, 30], wing: null, breath: 0x7ad0d8,
    power: { word: 'Hand on the tail', does: 'The hand on its tail takes hold of the doubt farthest off, and brings it to your feet.', reach: 28, wide: -1, harm: 5, rest: 1.6, most: 1, opens: 2, push: -1, show: ['threads'] } },
  { kind: 'sarimanok', short: 'the sarimanok', size: 3.5, seat: 5.2, pace: [16, 25], wing: AIR, breath: 0xffc050,
    power: { word: 'Good fortune', does: 'It brings good fortune. For twelve seconds every blow counts twice, for you and whoever is near.', reach: 8, wide: -1, harm: 2, rest: 5, shared: true, show: ['light', 'ring'] } },
  { kind: 'firebird', short: 'the firebird', size: 3.8, seat: 5.0, pace: [16, 25], wing: [27, 45], breath: 0xffb020,
    power: { word: 'Burning feather', does: 'The light of one feather, in a line as long as a street. It goes through everybody.', reach: 36, wide: 0.975, harm: 5, rest: 1.2, show: ['breath'] } },
  { kind: 'boitata', short: 'the boitatá', size: 4.0, seat: 5.5, pace: [20, 32], wing: null, breath: 0xff5a14,
    power: { word: 'Eyes of fire', does: 'Whoever is looking at it is blinded, burned, and left open. Only those who look away are spared the worst.', reach: 19, wide: -1, harm: 1, rest: 2.4, show: ['ring', 'flames'] } },
];
/** Every third bark of the cù-sìth, and what those who stare at the boitatá get. */
export const THIRD = { harm: 8, reach: 20 };
export const BLINDED = { harm: 4, opens: 2.5 };
/** How long the shared ones last: seconds, blows, hearts. */
export const FAVOUR = { risen: 20, tireless: 60, blows: 3, blessed: 20, hearts: 2, gate: 4, fortune: 12 };
/** How far from a power its good reaches. */
export const SHARED = 18;
