import { SEA, WORLD_R, coast, ground, within, type Site } from './Land';
import { wrap } from './Globe';
import { outAt } from './Outland';
import { box, drum, type Solid } from './Solid';

/** The open land between the places, in parts that do not look alike. Only looks: the ground itself is the same for all. */
export interface Country extends Site {
  name: string;
  earth: number;
  grass: [number, number];
  /** How tall the grass stands, and how many of its tufts are in flower (0–1), in which colours. */
  tall: number;
  bloom: number;
  petals: number[];
  /** Which trees, by kind, height and leaf; how thickly; and what drifts down from them. */
  tree?: ['broad' | 'pine' | 'palm' | 'bamboo', number, number];
  wood: number;
  drift?: number;
}
export const COUNTRIES: Country[] = [
  { name: 'The blossom country', x: -10, z: -400, r: 120, earth: 0x8a9a5c, grass: [0x7f9a55, 0xb9b27a], tall: 0.8, bloom: 0.34, petals: [0xffc2d8, 0xffffff, 0xff9cc0], tree: ['broad', 7, 0xeb9fbd], wood: 1.5, drift: 0xffbcd6 },
  { name: 'The amber wood', x: -335, z: -75, r: 95, earth: 0xa06a34, grass: [0xa87a3a, 0xc9963e], tall: 0.9, bloom: 0.08, petals: [0xffd27a], tree: ['broad', 8.5, 0xd8642a], wood: 1.6, drift: 0xe07a2e },
  { name: 'The violet heath', x: 225, z: -350, r: 90, earth: 0x7a5f86, grass: [0x7d5f92, 0xa684b4], tall: 0.7, bloom: 0.5, petals: [0xb98cff, 0x8f6ae0, 0xe0b8ff], tree: ['pine', 6, 0x3f6a5a], wood: 0.5 },
  { name: 'The bamboo hollows', x: -205, z: 300, r: 88, earth: 0x5d7a3c, grass: [0x5f8a3c, 0x86a84c], tall: 1.1, bloom: 0.05, petals: [0xfff6c0], tree: ['bamboo', 9, 0x86b84a], wood: 2.6, drift: 0xb8d67a },
  { name: 'The barley sea', x: 218, z: 345, r: 78, earth: 0xc49a45, grass: [0xd8ab4a, 0xf0cf78], tall: 1.9, bloom: 0.1, petals: [0xff5a3a, 0x5a8aff], wood: 0.12 },
  { name: 'The poppy fields', x: 262, z: 215, r: 62, earth: 0x7f8f48, grass: [0x7a9448, 0xa8a858], tall: 0.9, bloom: 0.62, petals: [0xff3b26, 0xff5a34, 0xe82a1e], wood: 0.2 },
  { name: 'The singing moor', x: 505, z: 60, r: 105, earth: 0x6f8478, grass: [0x7f9a8a, 0xb4bfa0], tall: 0.75, bloom: 0.16, petals: [0xffffff, 0xbfe0ff], tree: ['pine', 5, 0x4a6a66], wood: 0.25 },
  { name: 'The tall reeds', x: -225, z: 440, r: 92, earth: 0x758a5c, grass: [0x8fa864, 0xd0c48a], tall: 2.3, bloom: 0.12, petals: [0xf0dcb0, 0xffffff], tree: ['palm', 6, 0x6f9a4a], wood: 0.4 },
];
/** The green country round the village is whatever none of these is. */
export const HOME = { grass: [0x6b7f45, 0x9a9a58], tall: 1, bloom: 0.1, petals: [0xffffff, 0xffe27a, 0xf2a0c0] } as const;
/** Which country this is, and how much so (0–1). The answer is reused: read it, do not keep it. */
const here: { land: Country | null; much: number } = { land: null, much: 0 };
export function countryAt(x: number, z: number): typeof here {
  x = wrap(x);
  z = wrap(z);
  if (x * x + z * z > WORLD_R * WORLD_R) return outAt(x, z);
  here.land = null;
  here.much = 0;
  for (const c of COUNTRIES) {
    const k = within(c, x, z, 45);
    if (k > here.much) (here.much = k), (here.land = c);
  }
  return here;
}

/** One block of a wonder, from its middle: what is seen, stood on and climbed. `y` is its top; a hue of 0 is under something rounder, and is not drawn. */
export type Block = [shape: 'box' | 'drum', hue: number, x: number, y: number, z: number, w: number, h: number, d: number];
export interface Wonder {
  name: string;
  x: number;
  z: number;
  /** Nārada, as its lamp is lit. */
  said: string;
  /** Where its lamp stands, from the middle. */
  crown: [number, number, number];
  parts: Block[];
}
const round = (n: number, r: number, f: (x: number, y: number, i: number) => Block): Block[] => Array.from({ length: n }, (_, i) => f(Math.sin((i / n) * Math.PI * 2) * r, Math.cos((i / n) * Math.PI * 2) * r, i));
const STONE = 0xb0a48e,
  DARK = 0x6e675e;
/** Twelve things somebody made and nobody can explain. Climb one and light its lamp: from then on you can travel to it. */
export const WONDERS: Wonder[] = [
  {
    name: 'The Listening Hand', x: 0, z: -390, crown: [0, 3.4, 0.6],
    said: 'Nārada: A hand as big as a house, and it is not asking for anything. It is only listening. I have always found that suspicious.',
    parts: [['drum', STONE, 0, 3, 0, 7.4, 5, 7.4], ['drum', 0, 0, 1.2, 0, 9, 3, 9], ...[-2.5, -0.85, 0.8, 2.35].map((x, i): Block => ['drum', STONE, x, [6.2, 7.6, 7.1, 5.4][i], -2.7 + Math.abs(i - 1.3) * 0.3, 1.45, 7, 1.45]), ['drum', STONE, 3.6, 4.7, 0.9, 1.6, 5, 1.6]],
  },
  {
    name: 'The Thousand Gates', x: -330, z: -95, crown: [0, 7.7, -13],
    said: 'Nārada: There were a thousand. I count seven. Either somebody stole the rest, or somebody was a very bad counter and a very good carpenter.',
    parts: Array.from({ length: 7 }, (_, i): Block[] => { const y = 4 + i * 0.5, z = 13 - i * 4.3; return [['box', 0xc23a22, -2.3, y - 0.5, z, 0.55, y + 1.5, 0.55], ['box', 0xc23a22, 2.3, y - 0.5, z, 0.55, y + 1.5, 0.55], ['box', 0xd8482c, 0, y, z, 6.4, 0.5, 1.3]]; }).flat().concat([['drum', DARK, 1.4, 1.2, 18.4, 2.6, 2.6, 2.6], ['drum', DARK, 0, 2.6, 16, 2.4, 4, 2.4]]),
  },
  {
    name: 'The Sleeper', x: 225, z: -375, crown: [0.4, 4.7, 0],
    said: 'Nārada: He lay down for one night, they say. The heather came up round him, very politely. Nobody has had the heart to wake him.',
    parts: [['drum', 0, 0, 3, 0, 6.6, 5, 6.6], ['drum', 0, 0.4, 4.2, 0, 4, 2, 4], ['drum', 0, 6.4, 1.4, 0, 6.4, 3, 6.4], ['drum', 0, -3.4, 2, 0, 4, 4, 4]],
  },
  {
    name: 'The Upside-down Well', x: 213, z: 331, crown: [0, 7, 0],
    said: 'Nārada: Other people dig a well down until they find water. These people built one up until they found rain.',
    parts: Array.from({ length: 6 }, (_, i): Block => ['box', i % 2 ? 0xc99a62 : 0xb8844e, 0, 1.1 * (i + 1), 0, 15 - i * 2.3, 2.2, 15 - i * 2.3]),
  },
  {
    name: 'The Wind’s Harp', x: 505, z: 110, crown: [0, 10.4, 0],
    said: 'Nārada: I was asked to play it, once. I said no. One does not take the seat of a better musician.',
    parts: [['box', DARK, -4, 9.2, 0, 1.6, 11, 1.6], ['box', DARK, 4, 9.2, 0, 1.6, 11, 1.6], ['box', STONE, 0, 10, 0, 8, 0.9, 1.4], ['box', STONE, 0, 0.7, 0, 11, 2, 3]],
  },
  {
    name: 'The Bridge to Nothing', x: 245, z: 245, crown: [12.6, 7.9, 0],
    said: 'Nārada: Three arches and the start of a fourth, and no river. Smṛtipura is that way. I think this was the road to it, before the road forgot where it was going.',
    parts: [-12, -4, 4, 12].flatMap((x, i): Block[] => [['box', STONE, x, 6.2, 0, 2.2, 8, 3], ['box', 0xc4b89e, x + (i === 3 ? 0.4 : 0.9), 7.5, 0, i === 1 ? 3.6 : 5.4, 1, 3.6]]).concat([['box', STONE, -15.6, 6.2, 0, 2.2, 8, 2.6], ['box', STONE, -17.4, 4.5, 0, 2.2, 7, 2.6], ['box', STONE, -19.4, 2.8, 0, 2.2, 5, 2.6], ['box', STONE, -21.2, 1.3, 0, 2.2, 3, 2.6], ['box', DARK, 7.8, 1, 2.6, 2, 2.4, 1.6]]),
  },
  {
    name: 'The Ship in the Reeds', x: -225, z: 440, crown: [0.9, 10, 0],
    said: 'Nārada: Two hundred metres from the sea, and not a scratch on her keel. She was not wrecked. She was waiting for the water to come to her.',
    parts: [['box', 0x7a4a2c, 0, 2.4, 0, 13, 4, 4.6], ['box', 0x8a5836, -5.4, 4.6, 0, 3, 3, 4.6], ['box', 0x8a5836, 6, 3.7, 0, 2.4, 2, 3.6], ['drum', 0x5a3420, -0.6, 9.6, 0, 0.9, 9, 0.9], ['drum', 0x9a6a40, 0.9, 9.6, 0, 2.5, 0.9, 2.5], ['box', 0xa87c50, -4.2, 6, 1.5, 2.2, 0.3, 1.8], ['box', 0xa87c50, -3.2, 7.4, -1.2, 2.2, 0.3, 1.8], ['box', 0xa87c50, -2.6, 8.8, 1.3, 2.2, 0.3, 1.8]],
  },
  {
    name: 'The Moon Gate', x: -200, z: 290, crown: [0, 11.2, 0],
    said: 'Nārada: On one night in the year the moon rolls exactly through it. On the other nights it is very good at being a hole.',
    parts: [...round(18, 4.9, (x, y): Block => ['box', 0xe6e0cf, x, 5.9 + y, 0, 2, 1.9, 2]), ['box', DARK, 0, 0.6, 0, 7, 2, 3.4], ...[1.4, 2.8, 4.2, 5.6].map((y, i): Block => ['drum', DARK, 11.4 - i * 1.35, y, i % 2 ? 0.7 : -0.7, 2, y + 1.5, 2])],
  },
  {
    name: 'The Nine Aunts', x: 520, z: 10, crown: [0, 6.1, -7],
    said: 'Nārada: Nine stones in a ring. People here call them the aunts. You may sit with them, but you will be asked when you are getting married.',
    parts: [...round(9, 7, (x, y, i): Block => ['box', 0, x, i ? 3 + ((i * 7) % 5) * 0.42 : 5.6, -y, 1.9, 7, 1.3]), ['drum', DARK, 0, 1, 0, 3, 2.4, 3]],
  },
  {
    name: 'The Fallen Star', x: 230, z: -290, crown: [0.4, 5.1, 0.2],
    said: 'Nārada: It fell the night a town went out of the world. I was not here, I said. I say that a great deal, do I not?',
    parts: [['drum', 0x3a3448, 0, 1.3, 0, 9, 3.4, 9], ['drum', 0x4a4260, 0.5, 3, 0.3, 5.8, 3, 5.8], ['drum', 0x5a5078, 0.4, 4.6, 0.2, 3, 2.4, 3], ...round(5, 5.4, (x, y): Block => ['drum', 0, x, 3.1, y, 1.3, 3.6, 1.3])],
  },
  {
    name: 'The Sun’s Lost Chariot', x: 290, z: 20, crown: [0.6, 8.2, 0],
    said: 'Nārada: Seven horses pulled it. When it stopped they unhitched themselves and walked on. The sun has gone on foot ever since. That is why it is late in winter.',
    parts: [['box', 0xc8925a, 0, 2.6, 0, 11, 4, 5.4], ['box', 0xb87e48, 0, 3.4, 0, 9.4, 1, 4.6], ['box', 0xd0a068, 0.6, 6.2, 0, 4.4, 3, 3.6], ['box', 0xb87e48, 0.6, 7.7, 0, 2.8, 1.8, 2.4]],
  },
  {
    name: 'Grandmother Banyan', x: -250, z: 200, crown: [0, 8.3, 1.4],
    said: 'Nārada: She has been walking for eight hundred years, one root at a time. By my reckoning she reaches Vanapuri in time for supper.',
    parts: [['drum', 0x6a4c34, 0, 7.4, 0, 3, 9, 3], ['drum', 0xa87c50, 0, 7.9, 0, 6, 0.5, 6], ...Array.from({ length: 7 }, (_, i): Block => ['drum', 0xa87c50, Math.cos(i * 0.72) * 4.4, 1 + i * 0.95, Math.sin(i * 0.72) * 4.4, 1.9, 0.4, 1.9])],
  },
];
/** Things along the shore, where the land would otherwise only stop. By direction from the middle of the world. */
export const SHORES: { x: number; z: number; parts: Block[] }[] = (
  [
    // a light for ships, long out
    [0.35, 30, [['drum', 0xd8d0c0, 0, 6, 0, 5, 8, 5], ['drum', 0xb8543a, 0, 10, 0, 4.2, 4, 4.2], ['drum', 0xd8d0c0, 0, 13.4, 0, 3.6, 3.6, 3.6], ['drum', 0x6d4a2c, 0, 13.8, 0, 5, 0.4, 5], ['box', 0x8d8270, 3.4, 1.6, 0, 3, 3, 2.2], ['box', 0x8d8270, 3.2, 3.2, 2, 2.4, 1.2, 2.4]]],
    // steps down to the water, and parasols
    [-1.1, 22, Array.from({ length: 7 }, (_, i): Block => ['box', i % 2 ? 0xc9b48c : 0xb8a27a, 0, 2.1 - i * 0.42, -i * 1.5, 18, 2.4, 1.6])],
    // rocks that stand in the surf
    [2.3, 8, [['drum', 0x6f675c, 0, 7, 0, 7, 16, 7], ['drum', 0x7d746a, 9, 3.4, 4, 5, 12, 5], ['drum', 0x6a6258, -7, 1.6, -5, 4.4, 10, 4.4], ['drum', 0x7d746a, 4, 1, -9, 3, 9, 3]]],
    [-2.55, 10, [['drum', 0x7d746a, 0, 5, 0, 6, 14, 6], ['drum', 0x6f675c, -8, 8.4, 3, 6.4, 18, 6.4], ['drum', 0x6a6258, 6, 1.8, -7, 4, 10, 4]]],
    // a boat drawn up, and a rack of nets
    [1.05, 22, [['box', 0x7a4a2c, 0, 1.2, 0, 2.6, 1.6, 8], ['box', 0x6d4a2c, 7, 2.6, -3, 0.3, 3.4, 0.3], ['box', 0x6d4a2c, 7, 2.6, 3, 0.3, 3.4, 0.3], ['box', 0x6d4a2c, 7, 2.6, 0, 0.2, 0.2, 6.4]]],
  ] as [number, number, Block[]][]
).map(([a, inland, parts]) => {
  const r = coast(Math.cos(a), Math.sin(a)) - inland;
  return { x: Math.cos(a) * r, z: Math.sin(a) * r, parts };
});
/** The lamp of a wonder, in the world. */
export const crownOf = (w: Wonder): { x: number; y: number; z: number } => ({ x: w.x + w.crown[0], y: ground(w.x, w.z) + w.crown[1], z: w.z + w.crown[2] });
export const wonderSolids = (): Solid[] =>
  [...WONDERS, ...SHORES].flatMap((w) => {
    const g = Math.max(SEA, ground(w.x, w.z));
    return w.parts.map(([shape, , x, y, z, wide, h, deep]) => (shape === 'box' ? box(-1, 'house', w.x + x, g + y, w.z + z, wide / 2, deep / 2, h) : drum(-1, 'house', w.x + x, g + y, w.z + z, wide / 2, h)));
  });
