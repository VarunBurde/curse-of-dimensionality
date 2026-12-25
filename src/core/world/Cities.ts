import { CANAL, TOWNS, ground } from './Land';
import { box, drum, type Solid } from './Solid';

/** A building's kind, middle, half-size on the ground, height and turn (quarter turns only, so its walls stay true). */
export type Build = 'hut' | 'stall' | 'temple' | 'desert' | 'dome' | 'palace' | 'snow' | 'monastery' | 'tower' | 'canal' | 'bell' | 'sky' | 'observatory' | 'mill' | 'wind';
export interface House {
  kind: Build;
  town: number;
  x: number;
  z: number;
  hx: number;
  hz: number;
  h: number;
  turn: number;
}
const h = (town: number, kind: Build, x: number, z: number, hx: number, hz: number, tall: number, turn = 0): House => ({ kind, town, x: TOWNS[town].x + x, z: TOWNS[town].z + z, hx, hz, h: tall, turn });
/** Houses round a middle, each turned to face it. */
const ring = (town: number, kind: Build, r: number, n: number, from: number, half: number, tall: number, vary = 0): House[] =>
  Array.from({ length: n }, (_, i) => {
    const a = from + (i / n) * Math.PI * 2;
    return h(town, kind, Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r), half, half, tall + vary * ((i * 7) % 3), (7 - Math.round(a / (Math.PI / 2))) % 4);
  });
const village = (t: number): House[] => [
  h(t, 'temple', 0, -30, 5, 6, 13), h(t, 'tower', 38, -15, 2.2, 2.2, 17),
  h(t, 'hut', -22, -20, 3, 3, 4.4), h(t, 'hut', -32, -4, 3, 3, 4.4, 1), h(t, 'hut', -26, 14, 3, 3, 4.4, 1), h(t, 'hut', -10, 28, 3, 3, 4.4, 2), h(t, 'hut', 14, 30, 3, 3, 4.4, 2), h(t, 'hut', 32, 16, 3, 3, 4.4, 3),
  h(t, 'stall', 20, -4, 1.8, 1.4, 3), h(t, 'stall', 27, -3, 1.8, 1.4, 3), h(t, 'stall', 24, 6, 1.8, 1.4, 3, 2),
];
/** Setupura: tall houses on nine islands. */
const islands = (): House[] => {
  const out: House[] = [h(3, 'bell', 0, -6, 2.4, 2.4, 23)];
  let i = 0;
  for (const s of [-1, 1])
    for (const near of [23, 34])
      for (const side of [-7.4, 7.4]) {
        const tall = 7 + ((i++ * 5) % 4) * 1.6;
        out.push(h(3, 'canal', side, s * near, 3.4, 3.4, tall, side < 0 ? 1 : 3), h(3, 'canal', s * near, side, 3.4, 3.4, tall + 1.2, side < 0 ? 0 : 2));
      }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const [x, z] of [[23, 23], [23, 34], [34, 23]]) out.push(h(3, 'canal', sx * x, sz * z, 3.2, 3.2, 6.5 + ((i++ * 5) % 4) * 1.4, sz < 0 ? 0 : 2));
  return out;
};
export const HOUSES: House[] = [
  ...village(0),
  h(1, 'palace', 6, -24, 8, 7, 13),
  h(1, 'desert', -22, -16, 3.6, 3.6, 5), h(1, 'dome', -28, 0, 3.6, 3.6, 6), h(1, 'desert', -18, 18, 3.6, 3.6, 5, 2), h(1, 'desert', -2, 26, 3.6, 3.6, 5, 2), h(1, 'dome', 16, 22, 3.6, 3.6, 6, 2), h(1, 'desert', 28, 6, 3.6, 3.6, 5, 3), h(1, 'desert', 28, -10, 3.6, 3.6, 5, 3),
  h(1, 'stall', -6, 6, 1.8, 1.4, 3), h(1, 'stall', 7, 6, 1.8, 1.4, 3),
  h(2, 'monastery', 0, -22, 7, 6, 12),
  h(2, 'snow', -22, -14, 3.4, 3.4, 6), h(2, 'snow', -26, 4, 3.4, 3.4, 6, 1), h(2, 'snow', -14, 22, 3.4, 3.4, 6, 2), h(2, 'snow', 10, 24, 3.4, 3.4, 6, 2), h(2, 'snow', 25, 8, 3.4, 3.4, 6, 3), h(2, 'snow', 23, -12, 3.4, 3.4, 6, 3),
  // (those above are counted on by errands: add new ones below)
  ...islands(),
  ...ring(4, 'hut', 35, 11, 0.3, 3, 4.6), h(4, 'stall', -7, 8, 1.8, 1.4, 3), h(4, 'stall', 8, -8, 1.8, 1.4, 3, 2),
  h(5, 'observatory', 0, -34, 6, 6, 19), ...ring(5, 'sky', 40, 11, -0.72, 3.4, 6, 1), ...ring(5, 'sky', 29, 5, 0.35, 3, 5, 1).filter((b) => b.z > TOWNS[5].z - 6), h(5, 'stall', 12, 12, 1.8, 1.4, 3), h(5, 'stall', -11, 13, 1.8, 1.4, 3),
  h(6, 'mill', 0, -20, 2.7, 2.7, 14), h(6, 'mill', 26, -14, 2.7, 2.7, 12), h(6, 'mill', 30, 12, 2.7, 2.7, 15), h(6, 'mill', -28, -12, 2.7, 2.7, 13), h(6, 'mill', -20, 26, 2.7, 2.7, 12),
  ...ring(6, 'wind', 38, 9, 0.25, 3.2, 5, 1), ...ring(6, 'wind', 19, 4, 0.9, 3, 5, 0.6),
  ...village(7),
];
export const BELL = HOUSES.findIndex((b) => b.kind === 'bell');
export const OBSERVATORY = HOUSES.findIndex((b) => b.kind === 'observatory');
export const MILLS = HOUSES.flatMap((b, i) => (b.kind === 'mill' ? [i] : []));

/** Vanapuri's nine great trees, a deck round each, and planks between. */
export const DECK = 7.5;
const wood = (): Solid[] => {
  const c = TOWNS[4],
    at = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((k) => ({ x: c.x + i * 17, z: c.z + k * 17, i, k }))),
    y = ground(c.x, c.z);
  return [
    ...at.map((p) => drum(-1, 'wood', p.x, y + 19 + ((p.i + p.k * 2 + 9) % 3) * 1.5, p.z, 1.5, 24)),
    ...at.map((p) => drum(-1, 'plank', p.x, y + DECK, p.z, 4.4, 0.4)),
    ...at.filter((p) => p.i < 1).map((p) => box(-1, 'plank', p.x + 8.5, y + DECK - 0.05, p.z, 4.6, 0.9, 0.25)),
    ...at.filter((p) => p.k < 1).map((p) => box(-1, 'plank', p.x, y + DECK - 0.05, p.z + 8.5, 0.9, 4.6, 0.25)),
    // two stairs up, winding, and small decks higher still
    ...[0, 8].flatMap((t) => Array.from({ length: 8 }, (_, i) => drum(-1, 'plank', at[t].x + Math.cos(i * 0.5 + t) * 6, y + 0.85 + i * 0.85, at[t].z + Math.sin(i * 0.5 + t) * 6, 1.1, 0.3))),
    ...at.filter((p) => (p.i + p.k) % 2 === 0).map((p) => drum(-1, 'plank', p.x, y + 13.4, p.z, 2.7, 0.35)),
  ];
};
/** Setupura's twelve bridges. */
const bridges = (): Solid[] => {
  const c = TOWNS[3],
    out: Solid[] = [],
    y = ground(c.x, c.z) + 0.3;
  for (const s of [-1, 1])
    for (const at of [0, -27, 27]) out.push(box(-1, 'plank', c.x + s * CANAL, y, c.z + at, 4.8, 1.7, 0.5), box(-1, 'plank', c.x + at, y, c.z + s * CANAL, 1.7, 4.8, 0.5));
  return out;
};
/** Jyotirnagar's great stair, which is a sundial, and two round instruments. */
const dial = (): Solid[] => {
  const c = TOWNS[5],
    y = ground(c.x, c.z);
  return [
    ...Array.from({ length: 24 }, (_, i) => box(-1, 'light', c.x, y + 0.5 + i * 0.5, c.z + 4 - i * 0.95, 1.6, 0.5, 1 + i * 0.5)),
    drum(-1, 'light', c.x + 19, y + 1.1, c.z - 6, 5, 2), drum(-1, 'light', c.x - 19, y + 1.1, c.z - 10, 5, 2),
  ];
};
/** The lost city's south gate: its two posts, and the wall to each side (drawn with the story). */
export const GATE = { x: TOWNS[7].x, z: TOWNS[7].z + 43 };
/** Past the ends of that wall it has fallen: stumps, lower and lower, with ways in between them. */
export const RUIN = [-1, 1].flatMap((s) => [2.4, 1.7, 1.2, 0.8].map((h, i) => {
  const a = 0.62 + i * 0.2;
  return { s, h, x: GATE.x + s * Math.sin(a) * 45, z: GATE.z - 43 + Math.cos(a) * 45 };
}));
const wall = (): Solid[] =>
  [-1, 1].flatMap((s) => [
    ...RUIN.filter((p) => p.s === s).map((p) => box(-1, 'house', p.x, ground(p.x, p.z) + p.h, p.z, 1.3, 0.45, p.h + 1)),
    box(-1, 'house', GATE.x + s * 4, ground(GATE.x, GATE.z) + 5.6, GATE.z, 0.75, 0.75, 6),
    ...Array.from({ length: 5 }, (_, i) => {
      const x = GATE.x + s * (6.6 + i * 3.7),
        z = GATE.z - i * i * 0.35;
      return box(-1, 'house', x, ground(x, z) + 2.6 - (i % 2) * 0.35, z, 1.9, 0.45, 3);
    }),
  ]);
/** What stands in the middle of the towns that have no bell, trees or dial there: a round step to sit on, and something tall. */
export const SQUARES = [
  { town: 0, x: 0, z: -6, r: 2.7 }, // an old banyan, where the village talks
  { town: 1, x: 0, z: -3, r: 3.2 }, // a stepped fountain
  { town: 2, x: 0, z: -2, r: 2.4 }, // a white stupa
  { town: 6, x: 0, z: -4, r: 2.6 }, // a wind-cock as tall as a house
  { town: 7, x: 0, z: -6, r: 2.7 }, // the same banyan, a hundred years dead
].map((s) => ({ ...s, x: TOWNS[s.town].x + s.x, z: TOWNS[s.town].z + s.z }));
const squares = (): Solid[] =>
  SQUARES.flatMap((s) => {
    const y = ground(s.x, s.z);
    return [drum(-1, 'house', s.x, y + 0.5, s.z, s.r, 1.5), drum(-1, 'house', s.x, y + 4.5, s.z, s.town === 2 ? 1.4 : 0.6, 4.5)];
  });
/** Round stone planters along the ways of the three newer cities, wherever nothing else stands. */
export const PLANTER = 0.95;
export const PLANTERS = [
  ...[-1, 1].flatMap((s) => [8, -10].map((z) => ({ town: 3, x: s * 6.6, z }))),
  ...[5, 6].flatMap((town) => Array.from({ length: 10 }, (_, i) => ({ town, x: Math.cos(i * 0.628 + 0.514) * 26, z: Math.sin(i * 0.628 + 0.514) * 26 }))),
]
  .map((p) => ({ ...p, x: TOWNS[p.town].x + p.x, z: TOWNS[p.town].z + p.z }))
  .filter((p) => !HOUSES.some((b) => Math.abs(b.x - p.x) < b.hx + 2.4 && Math.abs(b.z - p.z) < b.hz + 2.4) && !dial().some((d) => d.r && Math.hypot(d.x - p.x, d.z - p.z) < d.r + 2.4));
/** Two practice beams on the west side of the village green. */
export const BEAMS = [[4, 0.85], [-5, 1.14]].map(([z, h]) => box(-1, 'plank', -8, ground(-8, z) + h, z, 1.95, 0.46, h + 0.12));
/** Everything built that is not a house. The nine trees come first. */
export const WORKS: Solid[] = [...wood(), ...bridges(), ...dial(), ...wall(), ...squares(), ...PLANTERS.map((p) => drum(-1, 'house', p.x, ground(p.x, p.z) + 0.6, p.z, PLANTER, 1.6)), ...BEAMS];
