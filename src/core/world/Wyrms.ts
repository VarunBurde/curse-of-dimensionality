import { ASCENT_SITES, SEA, TOWNS, ground } from './Land';
import { CAMPS, type Shape } from './Sites';
import { HOUSES } from './Cities';

/** Three old powers that trouble three towns. Beaten, none of them is killed: they give their word, and come when called. */
export interface Wyrm {
  name: string;
  /** For the hint under your hands, and for the map. */
  short: string;
  kind: 'naga' | 'dragon';
  town: number;
  x: number;
  z: number;
  hp: number;
  /** Its blows, in the order they come. */
  blows: Shape[];
  /** What the town says while it is there. Whoever says it is a number in FOLK. */
  plea: string;
  who: number;
  /** What it says at half its strength, when it stops playing. */
  turns: string;
  /** What the same one says, the next time you meet, once it is over. */
  thanks: string;
  /** What it says when it has been beaten. */
  yields: string;
  /** Its colours: back, belly, and whatever it breathes. */
  back: number;
  belly: number;
  breath: number;
  /** How fast it carries you, with and without being hurried; and through the air, if it flies. */
  pace: [number, number];
  wing: [number, number] | null;
}

const WYRM_R = 30;
/** Level, dry ground at a town's edge, out of everyone else's way. */
function lair(town: number, a0: number, from: number): { x: number; z: number } {
  const t = TOWNS[town];
  for (let r = t.r + from; r < t.r + from + 60; r += 4)
    for (let k = 0; k < 24; k++) {
      const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.13,
        x = t.x + Math.cos(a) * r,
        z = t.z + Math.sin(a) * r,
        y = ground(x, z);
      let flat = y > SEA + 0.8;
      for (let i = 0; flat && i < 12; i++) for (const q of [8, 17]) flat &&= Math.abs(ground(x + Math.cos(i * 0.52) * q, z + Math.sin(i * 0.52) * q) - y) < q * 0.26 && ground(x + Math.cos(i * 0.52) * q, z + Math.sin(i * 0.52) * q) > SEA + 0.4;
      if (!flat || CAMPS.some((c) => Math.hypot(c.x - x, c.z - z) < 58) || ASCENT_SITES.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + 26) || HOUSES.some((h) => Math.hypot(h.x - x, h.z - z) < 20)) continue;
      return { x, z };
    }
  return { x: t.x + Math.cos(a0) * (t.r + from), z: t.z + Math.sin(a0) * (t.r + from) };
}
/** Between the lake and the fisherman's landing. */
const SHORE = lair(0, 1.35, 22);

export const WYRMS: Wyrm[] = [
  {
    name: 'Kāliya, the seven-hooded', short: 'Kāliya', kind: 'naga', town: 0, ...SHORE, hp: 110,
    blows: ['cut', 'sweep', 'arrow', 'cut', 'slam'],
    plea: 'He has come up out of the lake, all seven heads of him, and lies across the road to the water. The nets are black. The children sleep in the mill. Nobody will go near.',
    who: 3,
    turns: 'Kāliya: Three of my heads you have made to bow. The other four were the ones holding back.',
    thanks: 'Old Setu the fisherman: He lifted my boat over the sandbar this morning. With one head. The other six said good day. The nets are full, and I have nobody left to be afraid of.',
    yields: 'Kāliya: Enough. Seven heads, and you have made every one of them bow. The lake is theirs again. Call, small one, and I will carry you.',
    back: 0x1d4f52, belly: 0xd8c27a, breath: 0x8aff5a, pace: [23, 31], wing: null,
  },
  {
    name: 'Azhdahā, the ember dragon', short: 'Azhdahā', kind: 'dragon', town: 1, ...lair(1, 1.1, 26), hp: 150,
    blows: ['arrow', 'cut', 'wave', 'sweep', 'leap'],
    plea: 'It lies on the caravan road and it breathes in, and the wells go down. Then it breathes out. We have not baked bread for nine days. The ovens are afraid.',
    who: 4,
    turns: 'Azhdahā: Ah. You are still here. Then I need not be careful with the fire.',
    thanks: 'Zahra of the caravans: We baked at dawn. Forty loaves, and it lit the ovens itself, one after another, like a guest who has brought something. Eat.',
    yields: 'Azhdahā: You did not run from the fire. Good. I was only guarding it. Take it: where you point, I will burn.',
    back: 0x9c2f1c, belly: 0xf0b04a, breath: 0xff7a2a, pace: [16, 21], wing: [29, 46],
  },
  {
    name: 'Druk, the thunder dragon', short: 'Druk', kind: 'dragon', town: 2, ...lair(2, 0.4, 26), hp: 180,
    blows: ['slam', 'arrow', 'leap', 'sweep', 'wave'],
    plea: 'Every night he goes round the roofs, and every night one more roof is gone. The bells ring by themselves. I have asked him to stop. He asked me what I said.',
    who: 5,
    turns: 'Druk: You shout well. Now hear how it is done.',
    thanks: 'Lama Tenzin: He put the roofs back. Not on the same houses. The bells ring by themselves still, but now it is only to say good night.',
    yields: 'Druk: It was so quiet up here. I only wanted someone to shout back. You will do. Call, and I will be the weather.',
    back: 0x2b5a9c, belly: 0xe4ecf6, breath: 0x9ad8ff, pace: [16, 21], wing: [31, 48],
  },
];
/** How far one of them goes from where it lies. */
export const LAIR_R = WYRM_R;
/** How far its shadow falls: people here are frightened. */
export const DREAD = 95;
export const REACHES_FOR: Record<Shape, number> = { cut: 5.6, sweep: 5.6, slam: 6.2, wave: 9, leap: 8, arrow: 17 };
/** Against a wyrm the hardest hitter's harm counts in full and their friends' by this much of it: three together beat it
 * in about the time one alone does. (It only ever grows with a blow, whoever comes or goes, so every screen agrees.) */
export const WITH_FRIENDS = 0.2;
/** Kāliya's venom goes three ways at once while more than half his heads stand up: this far apart (radians). */
export const LANES = [0, -0.42, 0.42];
/** Azhdahā's fire spreads as it goes, by this much on each side for every metre. */
export const SPREAD = 0.13;
/** Druk's lightning is this much quicker than anybody else's shot, and his thunder comes twice: the second ring this many seconds after the first. */
export const BOLT = 1.8;
export const ECHO = 0.55;
/** What its own strike does when it is yours: how far, how wide (the least cosine), how hard, and how long it rests. */
export const MAUL: Record<Wyrm['kind'], { reach: number; wide: number; harm: number; rest: number }> = {
  naga: { reach: 7, wide: -0.1, harm: 4, rest: 0.7 },
  dragon: { reach: 15, wide: 0.82, harm: 5, rest: 1.6 },
};
