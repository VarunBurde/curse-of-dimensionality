import type { Block } from './Countries';
import { SPAN, apart, wrap } from './Globe';
import { ground } from './Land';
import { LAKES, LEVELS, STRAIGHTS, shoreOf } from './Outland';
import { box, drum, type Solid } from './Solid';

/**
 * The places of the outland: things to race to, circle, weave through and jump off. Each can be told from the rest by its
 * outline alone. They ask nothing of anybody.
 *
 * How the world takes them in:
 * - `Realm.near`, before it returns: `gatherWaymarks(x, z, out);` (they are not among `realm.towns`: that list is short, and
 *   searched whole). The solids it gives are numbered for whoever stands at x, z, also when the seam runs between them.
 * - `Explorer.step`, where a machine leaves what it stood on: `this.vy = bike && this.on ? kick(this.on, this.vx, this.vz) : 0;`
 *   so that a jump throws it up and not only off. (Nothing here opens another time: see `Ramps.ts` for those that do.)
 */
export type WaymarkKind =
  | 'aqueduct' | 'stupa' | 'stepwell' | 'pillars' | 'mills' | 'rocks' | 'lakeleap' | 'roadleap'
  | 'arches' | 'elephants' | 'wheels' | 'lamps' | 'sundial' | 'umbrellas' | 'serpent';
export interface Waymark {
  name: string;
  kind: WaymarkKind;
  x: number;
  z: number;
  /** Everything of it stands within this of its middle. */
  r: number;
  /** How many quarter turns it has been given (its long side lies along x at 0). */
  turn: number;
  /** Nārada, the first time you come by. */
  said: string;
}
/** The middle of a straight stretch of highway, along it. */
const mid = (i: number): number => wrap((STRAIGHTS[i].from + STRAIGHTS[i].to) / 2);
/** The smallest lake. */
const POOL = LAKES.reduce((a, b) => (b.r < a.r ? b : a));
/** Beside the highways or over them, on the ground the outland keeps level, or where it is open. The snake lies across the seam
 * itself, the gates and the umbrellas and the lamps close by it: whoever plays there plays on both sides of the map.
 * (Saves count on their order: a new one goes at the end.) */
const SPOTS: (Omit<Waymark, 'r'> & { h?: number })[] = [
  { kind: 'aqueduct', name: 'The Thirsty Bridge', x: mid(1), z: STRAIGHTS[1].at + 34, turn: 0, said: 'Nārada: It carried water once. Then the river moved house and did not leave an address.' },
  { kind: 'stupa', name: 'The Patient Dome', ...LEVELS[1], turn: 0, said: 'Nārada: One walks round it slowly, thinking of nothing. At six hundred kilometres an hour you may manage the second half.' },
  { kind: 'stepwell', name: 'The Well Without a Rope', ...LEVELS[0], turn: 0, said: 'Nārada: All these stairs, because one bucket had no rope. Mind the last stair. Everybody forgets the last one.' },
  { kind: 'pillars', name: 'The Hall Without a Roof', x: -1180, z: 180, turn: 0, said: 'Nārada: They finished the pillars and stopped to talk about the roof. That was nine hundred years ago. Somebody has just made a good point.' },
  { kind: 'mills', name: 'The Nine Arguing Mills', x: STRAIGHTS[9].at - 36, z: mid(9), turn: 1, said: 'Nārada: All nine say the wind is theirs. The wind has never been asked.' },
  { kind: 'rocks', name: 'The Herd That Lay Down', x: 1700, z: -1030, turn: 0, said: 'Nārada: A cowherd told them to wait here. He was very well obeyed.' },
  { kind: 'lakeleap', name: 'The Heron’s Leap', x: POOL.x, z: POOL.z, turn: 1, said: 'Nārada: A heron crosses this lake with two beats of her wings. She would like to see you try it with none.' },
  { kind: 'roadleap', name: 'The Monkey’s Short Cut', x: STRAIGHTS[8].at, z: mid(8), turn: 0, said: 'Nārada: Why wait for the road to be empty? A monkey asked me that. I am still thinking, and he is already across.' },
  { kind: 'arches', name: 'The Procession of Gates', x: mid(4), z: STRAIGHTS[4].at, turn: 0, said: 'Nārada: Nine gates and not one wall. Somebody wished only to say welcome, and found it hard to stop.' },
  { kind: 'elephants', name: 'The Three Who Carry Evening', ...LEVELS[5], turn: 0, said: 'Nārada: They are carrying the evening home. Nobody told them to hurry, and see how careful they have been.' },
  { kind: 'wheels', name: 'The Axle of the World', ...LEVELS[4], turn: 0, said: 'Nārada: Two wheels, one axle, no cart. Somewhere there is a very large bullock with the day off.' },
  { kind: 'lamps', name: 'The Tower of a Thousand Lamps', ...LEVELS[2], turn: 0, said: 'Nārada: One lamp for everybody who ever lost the road. Yours is on the left, a little higher than you would like.' },
  { kind: 'sundial', name: 'The Stair That Tells the Hour', ...LEVELS[3], turn: 0, said: 'Nārada: It is right about the hour and silent about everything else. I tried that once. I lasted until noon.' },
  { kind: 'umbrellas', name: 'The Queens’ Umbrellas', ...LEVELS[6], turn: 0, said: 'Nārada: Thirteen queens came out to meet the rain. It was late. They left their umbrellas, so that it would know the place.' },
  { kind: 'serpent', name: 'The Thread of Stone', x: -60, z: -2310, turn: 1, said: 'Nārada: Under and over, under and over. He is sewing one end of the world to the other, so that nobody falls off.' },
];

/** One row of boards that rises to a lip: its foot, the way it points (along one axis), and its size. */
export interface Jump {
  x: number;
  y: number;
  z: number;
  dx: number;
  dz: number;
  long: number;
  high: number;
  /** To each side. */
  wide: number;
  mark: number;
}
/** The leaps, over the smallest lake and over a road: this long and high, this wide to each side, and so many boards.
 * (No step of any of these is higher than 0.3: that is all a machine takes in its stride if it comes to it off the ground.) */
export const LEAP = {
  wide: 7,
  side: 11,
  // (that one starts from beyond the brow of the lake's bowl)
  lakeleap: { long: 64, high: 13, boards: 48, over: Math.round(shoreOf(POOL)) * 2 + 12 },
  roadleap: { long: 44, high: 9, boards: 33, over: 52 },
};
/** The bowl: its floor to each side, its stairs, how far each goes in and up, and the ways in through them. */
export const BOWL = { half: 42, stairs: 32, tread: 1, rise: 0.25, door: 11, rim: 3 };
export const DOME = { r: 24, tall: 26, plinth: 3, gates: 52 };
export const ARCHES = { many: 9, apart: 44, open: 34, thick: 4 };
export const WHEEL = { r: 22, hub: 15, side: 30, spokes: 8, thick: 3.6 };
export const DIAL = { boards: 80, tread: 0.88, rise: 0.275, half: 5, from: -45 };
export const SNAKE = { humps: 6, apart: 46, r: 15, thick: 5.6, sway: 13 };
export const HERD = { apart: 64 };
export const MILL = { many: 9, apart: 54, hub: 21, sail: 13.5 };
export const TOWER = { tall: 66, ring: 48, posts: 16 };
export const DUCT = { span: 24, spans: 14, top: 17, wide: 7, drop: 1.2, gaps: [3, 6, 9, 12], ramp: 68 };
export const PILLAR = { apart: 27, w: 5, tall: 26 };
export const SHADE = { leg: 7.5, tall: 11 };

const SAND = 0xc9a678,
  STONE = 0xb0a48e,
  ROSE = 0xc07a5c,
  DARK = 0x7d7366,
  WHITE = 0xe9e2d2,
  WOOD = 0xa87c50;
/** Always the same luck. */
const luck = (i: number): number => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
/** Heights are from the ground at the middle; `on` is the ground anywhere else, from there. */
type Lie = (x: number, z: number) => number;
type Rise = Omit<Jump, 'mark'>;
const boards = (out: Block[], j: Rise, n: number, hue = WOOD): void => {
  for (let i = 0; i < n; i++) {
    const s = ((i + 0.5) * j.long) / n,
      up = ((i + 1) * j.high) / n;
    out.push(['box', i % 2 ? hue : 0x966c44, j.x + j.dx * s, j.y + up, j.z + j.dz * s, j.dx ? j.long / n : j.wide * 2, up + 26, j.dz ? j.long / n : j.wide * 2]);
  }
};
const post = (on: Lie, shape: Block[0], hue: number, x: number, z: number, top: number, w: number, d = w): Block => [shape, hue, x, top, z, w, top - on(x, z) + 4, d];
/** Where the thirteen umbrellas stand: one in the middle, and two rings. */
export const SHADES: [x: number, z: number, big: number][] = Array.from({ length: 13 }, (_, i) => {
  const ring = i === 0 ? 0 : i < 5 ? 36 : 66,
    a = i < 5 ? (i * Math.PI) / 2 + 0.4 : ((i - 5) * Math.PI) / 4 + 0.1;
  return [Math.cos(a) * ring, Math.sin(a) * ring, i ? 1 : 1.7];
});
/** Where the rocks lie, how wide and how tall. The first is the mother of the herd. */
export const ROCKS: [x: number, z: number, w: number, h: number][] = Array.from({ length: 27 }, (_, i) => {
  const a = i * 2.39996,
    r = i ? 14 + 18.2 * Math.sqrt(i) : 0;
  return [Math.cos(a) * r, Math.sin(a) * r, i ? 8 + 5 * luck(i) : 17, i ? 5 + 6 * luck(i + 50) : 21];
});
/** Where the pillars stand and how tall: some have been broken off, and the middle was left open to dance in. */
export const PILLARS: [x: number, z: number, top: number][] = Array.from({ length: 64 }, (_, i): [number, number, number] => [((i % 8) - 3.5) * PILLAR.apart + 5 * (luck(i) - 0.5), ((i >> 3) - 3.5) * PILLAR.apart + 5 * (luck(i + 99) - 0.5), luck(i + 7) < 0.24 ? 7 + 12 * luck(i + 31) : PILLAR.tall]).filter(([x, z]) => Math.hypot(x, z) > 24);
/** Points along the snake's back, from its tail: where, and how it leans there. */
export const COILS: { x: number; y: number; z: number; a: number }[] = Array.from({ length: SNAKE.humps }, (_, n) =>
  Array.from({ length: 11 }, (_, k) => {
    const a = (k / 10) * Math.PI;
    return { x: (n - SNAKE.humps / 2) * SNAKE.apart - Math.cos(a) * SNAKE.r, y: Math.sin(a) * (SNAKE.r + 2 * (n % 2)) - 1, z: SNAKE.sway * Math.sin(n * 1.9 + (k / 10 - 0.5) * 1.1), a };
  })
).flat();
/** The height of the aqueduct's channel over each span: a little lower after each break, so whoever flies one can land. */
export const ductTop = (i: number): number => DUCT.top - DUCT.drop * DUCT.gaps.filter((g) => g < i).length;

const BUILD: Record<WaymarkKind, (on: Lie, jump: (j: Rise, n: number) => Block[]) => Block[]> = {
  aqueduct: (on) => {
    const out: Block[] = [],
      { span, spans, wide, gaps, ramp } = DUCT,
      from = (-span * spans) / 2;
    for (let i = 0; i <= spans; i++) {
      const x = from + i * span,
        top = ductTop(i);
      out.push(post(on, 'box', i % 3 ? SAND : ROSE, x, 0, top - 1.6, 4, wide - 1.4));
      if (i === spans) break;
      if (!gaps.includes(i)) out.push(['box', SAND, x + span / 2, top, 0, span, 1.7, wide], ...[-1, 1].map((s): Block => ['box', SAND, x + span / 2 + s * (span / 2 - 3.4), top - 1.6, 0, 3, 3, wide - 2]));
      else out.push(['box', SAND, x + 3, top, 0, 6, 1.7, wide]);
    }
    boards(out, { x: from - ramp, y: on(from - ramp, 0), z: 0, dx: 1, dz: 0, long: ramp, high: DUCT.top - on(from - ramp, 0), wide: wide / 2 }, 68, SAND);
    return out;
  },
  stupa: (on) => {
    const { r, tall, plinth, gates } = DOME,
      out: Block[] = Array.from({ length: 12 }, (_, i): Block => ['drum', i % 4 > 1 ? WHITE : STONE, 0, ((i + 1) * plinth) / 12, 0, 2 * (r + 13 - i), 7, 0]);
    for (let i = 0; i < 13; i++) out.push(['drum', 0, 0, plinth + ((i + 1) * tall) / 13, 0, 2 * r * Math.sqrt(1 - ((i + 0.6) / 13) ** 2), tall / 13 + 1, 0]);
    out.push(['box', 0xd8b25a, 0, plinth + tall + 4, 0, 9, 5, 9], ...[5, 3.8, 2.6, 1.4].map((w, i): Block => ['drum', 0xd8b25a, 0, plinth + tall + 8 + i * 4, 0, w, 4.2, 0]));
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const g = on(x * gates, z * gates);
      for (const s of [-1, 1]) out.push(['box', ROSE, x * gates + z * s * 10, g + 17, z * gates + x * s * 10, 2.6, 21, 2.6]);
      for (const [y, w] of [[11.5, 27], [14.7, 30], [17.9, 33]]) out.push(['box', SAND, x * gates, g + y, z * gates, z ? w : 1.6, 1.3, x ? w : 1.6]);
    }
    return out;
  },
  stepwell: (_on, jump) => {
    const { half, stairs, tread, rise, door, rim } = BOWL,
      out: Block[] = [];
    for (let k = 0; k < stairs; k++) {
      const last = k === stairs - 1,
        d = tread + (last ? rim : 0),
        at = half + k * tread + d / 2,
        end = half + (k + 1) * tread + (last ? rim : 0),
        w = end - door;
      for (const s of [-1, 1]) for (const e of [-1, 1]) {
        const mid = e * (door + w / 2),
          hue = k % 8 > 6 ? ROSE : k % 2 ? SAND : 0xb8906a;
        out.push(['box', hue, mid, (k + 1) * rise, s * at, w, (k + 1) * rise + 5, d], ['box', hue, s * at, (k + 1) * rise, mid, d, (k + 1) * rise + 5, w]);
      }
    }
    const top = stairs * rise,
      c = half + stairs * tread - 3;
    for (const x of [-c, c]) for (const z of [-c, c]) out.push(['box', SAND, x, top + 9, z, 7, 9, 7], ['drum', 0, x, top + 12, z, 7, 3, 0]);
    // (its water stands in a round basin, low enough to ride over)
    out.push(['drum', STONE, 0, 0.28, 0, 15, 5, 0]);
    // whoever comes up the stairs at speed goes over the rim
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (const e of [-1, 1]) {
      const w = (half - door) / 2,
        m = e * (door + w);
      jump({ x: dx * half + dz * m, y: 0, z: dz * half + dx * m, dx, dz, long: stairs * tread + rim, high: top, wide: w }, 0);
    }
    return out;
  },
  pillars: (on) => PILLARS.map(([x, z, top]) => post(on, 'drum', top < PILLAR.tall ? DARK : SAND, x, z, top < PILLAR.tall ? on(x, z) + top : top, PILLAR.w)),
  mills: (on) => Array.from({ length: MILL.many }, (_, i): Block[] => {
    const x = (i - (MILL.many - 1) / 2) * MILL.apart,
      z = 9 * Math.sin(i * 2.2),
      g = on(x, z);
    return [['drum', 0, x, g + 9, z, 9, 13, 0], ['drum', 0, x, g + MILL.hub + 2, z, 7.4, 14, 0], ['drum', STONE, x, g + 0.28, z, 13, 5, 0]];
  }).flat(),
  // (each a dome, as near as four drums come to it)
  rocks: (on) => ROCKS.flatMap(([x, z, w, h]) => [[0.35, 0.98], [0.65, 0.87], [0.87, 0.65], [1, 0.37]].map(([up, wide]): Block => ['drum', 0, x, on(x, z) + h * up, z, w * wide, h * 0.35 + (up < 0.5 ? 4 : 0), 0])),
  lakeleap: (on, jump) => leap(on, jump, LEAP.lakeleap),
  roadleap: (on, jump) => leap(on, jump, LEAP.roadleap),
  arches: (on) => {
    const out: Block[] = [],
      { many, apart: a, open, thick } = ARCHES;
    for (let i = 0; i < many; i++) {
      const x = (i - (many - 1) / 2) * a,
        far = Math.abs(i - (many - 1) / 2),
        top = Math.max(on(x, open / 2), on(x, -open / 2), on(x, 0)) + 27 - far * 2,
        hue = i % 2 ? ROSE : SAND;
      for (const s of [-1, 1]) out.push(post(on, 'box', hue, x, s * (open / 2 + thick / 2), top, thick), ['box', hue, x, top - 3, s * (open / 2 - 1.5), thick, 5, 3], ['box', hue, x, top - 3, s * (open / 2 - 4.5), thick, 2.6, 3]);
      out.push(['box', hue, x, top, 0, thick, 3, open], ['box', WHITE, x, top + 1.2, 0, thick + 1.6, 1.2, open + 2 * thick + 2], ['box', hue, x, top + 4.4, 0, thick, 3.2, 10]);
    }
    return out;
  },
  elephants: (on) => [-1, 0, 1].flatMap((n): Block[] => {
    const x = n * HERD.apart,
      g = on(x, 0),
      out: Block[] = [];
    for (const a of [-9.5, 9.5]) for (const b of [-5, 5]) out.push(post(on, 'drum', DARK, x + a, b, g + 14, 5.4));
    // belly and back, head, brow, and a trunk that reaches the ground
    out.push(['box', 0, x, g + 25, 0, 25, 12.4, 13], ['box', 0, x, g + 27.4, 0, 18, 3, 9], ['box', 0, x + 18, g + 28.6, 0, 11, 11.5, 9.5]);
    for (let k = 0; k < 6; k++) out.push(['drum', 0, x + 24.4 + Math.sin(k * 0.62) * 2.2, g + 21 - k * 3.7, 0, 4.4 - k * 0.42, k === 5 ? 5 : 4.2, 0]);
    out.push(['box', ROSE, x - 1, g + 29.4, 0, 11, 2.4, 9], ['drum', 0, x - 1, g + 36, 0, 8, 1.4, 0]);
    return out;
  }),
  wheels: () => {
    const { r, hub, side, spokes, thick } = WHEEL,
      out: Block[] = [['box', WOOD, 0, hub + 1.4, 0, 2.8, 2.8, side * 2]];
    for (const z of [-side, side]) {
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2,
          y = hub + Math.sin(a) * r;
        if (y > -4) out.push(['box', 0, Math.cos(a) * r, y + thick / 2, z, thick, thick, thick]);
      }
      for (let i = 0; i < spokes; i++) {
        const a = ((i + 0.5) / spokes) * Math.PI * 2;
        for (let k = 4; k < r - 2; k += 1.6) if (hub + Math.sin(a) * k > -3) out.push(['box', 0, Math.cos(a) * k, hub + Math.sin(a) * k + 0.8, z, 1.6, 1.6, 1.8]);
      }
      out.push(['box', 0, 0, hub + 4, z, 8, 8, thick]);
    }
    return out;
  },
  lamps: (on) => {
    const out: Block[] = [0.25, 0.5, 0.75, 1].map((y, i) => ['drum', STONE, 0, y, 0, 26 - i * 2, 6, 0]);
    for (let i = 0; i < 8; i++) out.push(['drum', i % 2 ? WHITE : 0xd9cdb4, 0, 1 + ((i + 1) * (TOWER.tall - 5)) / 8, 0, 9.5 - i * 0.85, (TOWER.tall - 5) / 8 + 0.2, 0]);
    for (let i = 0; i < TOWER.posts; i++) {
      const a = (i / TOWER.posts) * Math.PI * 2,
        x = Math.cos(a) * TOWER.ring,
        z = Math.sin(a) * TOWER.ring;
      out.push(post(on, 'drum', WHITE, x, z, on(x, z) + 9, 2.6));
    }
    return out;
  },
  sundial: (on, jump) => {
    const { boards: n, tread, rise, half, from } = DIAL,
      foot = on(from, 0),
      out = jump({ x: from, y: foot, z: 0, dx: 1, dz: 0, long: n * tread, high: n * rise, wide: half }, n).map(([s, , ...b], i): Block => [s, i % 2 ? ROSE : 0xb06a50, ...b]);
    // the two wings its shadow falls on
    for (const s of [-1, 1]) for (let i = 0; i < 13; i++) {
      const u = (i + 1) / 13;
      out.push(['box', i % 2 ? WHITE : 0xd9cdb4, 10, 2.5 + 17 * (1 - Math.sqrt(1 - (u * 0.985) ** 2)), s * (half + 1 + i * 2), 5, 8 + 17 * (1 - Math.sqrt(1 - (u * 0.985) ** 2)), 2]);
    }
    return out;
  },
  umbrellas: (on) => SHADES.flatMap(([x, z, big]): Block[] => {
    const g = on(x, z),
      l = SHADE.leg * big,
      t = g + SHADE.tall * big;
    return [
      ...[-l, l].flatMap((a) => [-l, l].map((b) => post(on, 'drum', SAND, x + a, z + b, t, 1.7 * big))),
      ['box', ROSE, x, t + 1.2, z, l * 2 + 4.5, 1.3, l * 2 + 4.5],
      ...[0, 1, 2, 3].map((i): Block => ['drum', 0, x, t + 1.2 + (i + 1) * 1.7 * big, z, 2 * 6.6 * big * Math.sqrt(1 - ((i + 0.5) / 4) ** 2), 1.8 * big, 0]),
    ];
  }),
  serpent: (on) => {
    const t = SNAKE.thick,
      out = COILS.map((c): Block => ['box', 0, c.x, on(c.x, c.z) + c.y + t / 2, c.z, t * 0.86, t, t * 0.94]),
      x = (SNAKE.humps / 2) * SNAKE.apart + 4,
      g = on(x, 0);
    for (let k = 0; k < 6; k++) out.push(['drum', 0, x + Math.sin(k * 0.6) * 3, g + 4 + k * 3.4, 0, 6.6 - k * 0.35, k ? 3.6 : 8, 0]);
    out.push(['box', 0, x + 1, g + 27, 0, 3.4, 12, 15], ['box', 0, x + 4.5, g + 26, 0, 8, 4, 5.4]);
    return out;
  },
};
/** Two rows of boards, one for each way, side by side so that neither stands where the other comes down. */
function leap(on: Lie, jump: (j: Rise, n: number) => Block[], { long, high, boards: n, over }: typeof LEAP.roadleap): Block[] {
  const out: Block[] = [];
  for (const s of [-1, 1]) {
    const x = -s * (over / 2 + long),
      z = s * LEAP.side;
    out.push(...jump({ x, y: on(x, z), z, dx: s, dz: 0, long, high, wide: LEAP.wide }, n));
    // two tall masts at the lip
    for (const e of [-1, 1]) out.push(post(on, 'drum', ROSE, (-s * over) / 2, z + e * (LEAP.wide + 1.6), on(x, z) + high + 15, 1.6));
  }
  return out;
}

/** A place in the waymark's own numbers, put into the world's: a quarter turn at a time. */
export function turned(turn: number, x: number, z: number): [number, number] {
  return turn === 1 ? [z, -x] : turn === 2 ? [-x, -z] : turn === 3 ? [-z, x] : [x, z];
}
export const lieOf = (w: { x: number; z: number; turn: number }): Lie => {
  const y = ground(w.x, w.z);
  return (x, z) => {
    const [a, b] = turned(w.turn, x, z);
    return ground(wrap(w.x + a), wrap(w.z + b)) - y;
  };
};
/** Every jump there is, numbered as its waymark is (so its foot may lie a little beyond HALF). */
export const JUMPS: Jump[] = [];
/** The blocks of each, in its own numbers before it is turned: what `WaymarkArt` draws. A hue of 0 is drawn as something rounder. */
export const PARTS: Block[][] = [];
/** Their solids, waymark by waymark, numbered as the waymark is. */
const HOMES: Solid[][] = [];
/** Which solids are lips, and how steeply they throw. */
const LIPS = new WeakMap<Solid, { dx: number; dz: number; slope: number }[]>();

export const WAYMARKS: Waymark[] = SPOTS.map((w, mark) => {
  const y = ground(w.x, w.z),
    { name, kind, x, z, turn, said } = w,
    mine: Jump[] = [],
    parts = BUILD[w.kind](lieOf(w), (j, n) => {
      const [jx, jz] = turned(w.turn, j.x, j.z),
        [dx, dz] = turned(w.turn, j.dx, j.dz),
        out: Block[] = [];
      mine.push({ ...j, x: w.x + jx, y: y + j.y, z: w.z + jz, dx: dx || 0, dz: dz || 0, mark });
      if (n) boards(out, j, n);
      return out;
    }),
    odd = w.turn % 2;
  let r = 0;
  PARTS.push(parts);
  JUMPS.push(...mine);
  HOMES.push(
    parts.map(([shape, , px, py, pz, wide, h, deep]) => {
      const [ox, oz] = turned(w.turn, px, pz),
        [hx, hz] = odd ? [deep / 2, wide / 2] : [wide / 2, deep / 2],
        s = shape === 'box' ? box(-1, 'house', w.x + ox, y + py, w.z + oz, hx, hz, h) : drum(-1, 'house', w.x + ox, y + py, w.z + oz, wide / 2, h);
      r = Math.max(r, Math.hypot(Math.abs(ox) + s.hx, Math.abs(oz) + s.hz));
      for (const j of mine) {
        const along = (s.x - j.x) * j.dx + (s.z - j.z) * j.dz,
          half = j.dx ? s.hx : s.hz,
          side = j.dx ? s.hz : s.hx;
        if (Math.abs(s.y1 - j.y - j.high) < 0.01 && Math.abs(along + half - j.long) < 0.1 && Math.abs((s.x - j.x) * j.dz - (s.z - j.z) * j.dx) < j.wide + side - 1) LIPS.set(s, [...(LIPS.get(s) ?? []), { dx: j.dx, dz: j.dz, slope: j.high / j.long }]);
      }
      return s;
    })
  );
  return { name, kind, x, z, turn, said, r: Math.ceil(r) };
});

/** The same solids as they are numbered from beyond the seam, made when somebody first stands there. */
const IMAGES = new Map<number, Solid[]>();
function image(i: number, ox: number, oz: number): Solid[] {
  if (!ox && !oz) return HOMES[i];
  const key = i * 9 + (ox + 1) * 3 + oz + 1;
  let out = IMAGES.get(key);
  if (!out)
    IMAGES.set(key, (out = HOMES[i].map((s) => {
      const twin = { ...s, x: s.x + ox * SPAN, z: s.z + oz * SPAN },
        lip = LIPS.get(s);
      if (lip) LIPS.set(twin, lip);
      return twin;
    })));
  return out;
}
/** Every solid of a waymark, for whoever stands at x, z: its own numbers there, whichever side of the seam that is. */
export const waymarkSolids = (i: number, x = WAYMARKS[i].x, z = WAYMARKS[i].z): readonly Solid[] => image(i, Math.round((x - WAYMARKS[i].x) / SPAN), Math.round((z - WAYMARKS[i].z) / SPAN));
/** Adds to `out` whatever of them could be touched from x, z. */
export function gatherWaymarks(x: number, z: number, out: Solid[], reach = 4): void {
  // (none stands on the island or in the sea round it)
  if (x * x + z * z < 490000) return;
  for (let i = 0; i < WAYMARKS.length; i++) {
    const w = WAYMARKS[i],
      far = w.r + reach;
    if (Math.abs(wrap(x - w.x)) > far || Math.abs(wrap(z - w.z)) > far) continue;
    for (const s of waymarkSolids(i, x, z)) if (Math.abs(s.x - x) < s.hx + reach && Math.abs(s.z - z) < s.hz + reach) out.push(s);
  }
}
/** The most a jump throws anything upward, in metres a second: enough for a lake, not for the clouds. */
export const KICK = 13;
/** How fast upward a machine goes as it leaves this solid at this pace: 0 unless it is the lip of a jump, taken the right way. */
export function kick(s: Solid, vx: number, vz: number): number {
  const lips = LIPS.get(s);
  let up = 0;
  if (lips) for (const l of lips) up = Math.max(up, Math.min(KICK, (vx * l.dx + vz * l.dz) * l.slope));
  return up;
}
/** The nearest of them, if its edge is within `reach` metres of here, the short way round. */
export function waymarkNear(x: number, z: number, reach = Infinity): Waymark | null {
  let best: Waymark | null = null,
    near = reach;
  for (const w of WAYMARKS) {
    const d = apart(x, z, w.x, w.z) - w.r;
    if (d <= near) (near = d), (best = w);
  }
  return best;
}
