import type { Country } from './Countries';
import type { Town } from './Land';
import { HALF, SPAN, wrap } from './Globe';

/**
 * The outland: everything past the sea round the homeland, all the way round the world and back. Fast, open ground.
 *
 * How it is made, from the bottom up:
 *  - `bed`: very long, low waves. A highway lies on this and on nothing else, so it can be ridden flat out.
 *  - what lies on the bed: the roll of the plains, or of the country it is in; hills, mesas, craters; lakes cut down through it.
 *  - highways press all that flat again, down to the bed, with wide shoulders.
 *  - the sea ring, with six causeways over it.
 * Every wave goes a whole number of times round the world, and every place is measured the short way round: there is no seam.
 *
 * For whoever draws it:
 *  - `OUTLANDS` are its countries (the same shape as `COUNTRIES`: earth, grass, flowers, trees). `outAt(x, z)` says which one this is
 *    and how much so; between them are the open `PLAINS`. `countryAt` and `terrainAt` answer from here too.
 *  - `HIGHWAYS` have their middle line as points about 20 m apart. The points run on past the seam and are NOT wrapped, so a line
 *    can be drawn in one go: a loop's last point is its first plus SPAN. `highwayNear` is the metres to the nearest middle;
 *    tarmac goes HIGHWAY_HALF to each side, and the ground is level across to FLAT. `STRAIGHTS` run exactly along x or z.
 *  - `HILLS`, `MESAS`, `CRATERS`, `LAKES` and `LEVELS` are the landmarks of the ground itself. Water stands at SEA everywhere, in lakes too.
 */
type Terrain = Town['terrain'];
export interface Outcountry extends Country {
  terrain: Terrain;
}
/** What is between the countries. */
export const PLAINS = { name: 'The open plains', earth: 0x8d9a55, grass: [0x86984f, 0xbdb66a] as [number, number], tall: 0.8, bloom: 0.12, petals: [0xffffff, 0xffe27a, 0xd8b0ff], wood: 0.15 };
export const OUTLANDS: Outcountry[] = [
  { name: 'The red dunes', terrain: 'desert', x: 1720, z: -420, r: 430, earth: 0xcf7d48, grass: [0xc08a4a, 0xd8a860], tall: 0.5, bloom: 0, petals: [0xffd27a], wood: 0 },
  { name: 'The white fells', terrain: 'snow', x: -1780, z: -1700, r: 430, earth: 0xe6edf2, grass: [0xb8c4c4, 0xdfe6e6], tall: 0.4, bloom: 0, petals: [0xffffff], tree: ['pine', 8, 0x3f6455], wood: 0.5 },
  { name: 'The deep pines', terrain: 'forest', x: -1780, z: 250, r: 380, earth: 0x55683a, grass: [0x55753a, 0x7f9450], tall: 1, bloom: 0.06, petals: [0xffffff, 0xffb0a0], tree: ['pine', 10, 0x2f5a3e], wood: 1.4 },
  { name: 'The long downs', terrain: 'wind', x: 1750, z: -1800, r: 430, earth: 0x7f9a5c, grass: [0x8cae62, 0xc4cf8c], tall: 1.4, bloom: 0.14, petals: [0xffffff, 0xbfe0ff], wood: 0.05 },
  { name: 'The cinder field', terrain: 'ash', x: 1760, z: 1780, r: 360, earth: 0x4d4648, grass: [0x6a5f58, 0x8a7a68], tall: 0.5, bloom: 0.02, petals: [0xff6a3a], wood: 0 },
  // (these two lie across the seam)
  { name: 'The salt mirror', terrain: 'desert', x: -80, z: 2130, r: 400, earth: 0xe9e2d4, grass: [0xd8d0b8, 0xe6dec8], tall: 0.3, bloom: 0, petals: [0xffffff], wood: 0 },
  { name: 'The flower sea', terrain: 'village', x: 2330, z: 1000, r: 330, earth: 0x86a052, grass: [0x7fa04e, 0xb4bc66], tall: 1.1, bloom: 0.7, petals: [0xff6a8a, 0xffd24a, 0xffffff, 0x9a8aff], wood: 0.1 },
  { name: 'The standing mesas', terrain: 'desert', x: -40, z: -1640, r: 370, earth: 0xb8623c, grass: [0xb08a52, 0xc9a066], tall: 0.6, bloom: 0.03, petals: [0xffe27a], wood: 0.05 },
  { name: 'The golden steppe', terrain: 'wind', x: -1500, z: 1760, r: 400, earth: 0xc2a04e, grass: [0xd2ac50, 0xecd080], tall: 1.7, bloom: 0.08, petals: [0xff8a4a, 0xffffff], wood: 0.05 },
];
/** How far past its edge a country goes on fading out. No two reach into each other, so mixing one with the plains is always enough. */
export const FADE = 130;

/** Once round the world, in radians a metre. Every wave below is a whole multiple of it. */
const TURN = (2 * Math.PI) / SPAN;
const smooth = (a: number, b: number, v: number): number => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** The homeland's own low hills. They go on under the sea; the outland takes over from them there. */
export const hills = (x: number, z: number): number =>
  3.2 + 2.6 * Math.sin(x * 0.031 + 1.3) * Math.cos(z * 0.027) + 1.7 * Math.sin(x * 0.013 - z * 0.019) + 1.1 * Math.sin(z * 0.058 + x * 0.021);

// ---- highways ----
/** Tarmac to each side of the middle, how far the ground is level, and where the shoulder ends. */
export const HIGHWAY_HALF = 9;
export const FLAT = 13;
const SHOULDER = 64;
/** The road along the shore, all the way round the homeland. */
export const RING_R = 880;
export interface Highway {
  name: string;
  /** Round the world along x, round it along z, round the homeland, or out from it over a causeway. */
  kind: 'x' | 'z' | 'ring' | 'link';
  /** It comes back to where it began (over the seam, if it is `x` or `z`). */
  closed: boolean;
  points: [number, number][];
}
/** A loop: where it lies, how far it swings to each side of that, and where (radians round) it crosses over. */
type Loop = [name: string, kind: 'x' | 'z', at: number, swing: number, from: number];
const LOOPS: Loop[] = [
  ['The North Road', 'x', -1290, 100, 0.6],
  ['The South Road', 'x', 1310, 105, 3.4],
  ['The Far Road', 'x', 2360, 95, 1.2],
  ['The West Road', 'z', -1300, 100, 2.2],
  ['The East Road', 'z', 1290, 95, 5.2],
  ['The Long Meridian', 'z', 2350, 95, 4.4],
];
/** The part of a swing, each way, in which a loop runs dead straight. */
const EASE = 0.25;
const middle = (l: Loop, v: number): number => {
  const s = Math.sin(v * TURN - l[4]),
    k = Math.max(0, Math.abs(s) - EASE) / (1 - EASE);
  return l[2] + Math.sign(s) * l[3] * k * k;
};
const lean = (l: Loop, v: number): number => middle(l, v + 0.5) - middle(l, v - 0.5);
/** Where a loop runs exactly along its axis: `at` is its other number (z for an `x` road), `from`–`to` along it, not wrapped. */
export const STRAIGHTS: { name: string; kind: 'x' | 'z'; at: number; from: number; to: number }[] = LOOPS.flatMap((l) =>
  [0, Math.PI].map((half) => {
    const mid = wrap((l[4] + half) / TURN),
      long = Math.asin(EASE) / TURN;
    return { name: l[0], kind: l[1], at: l[2], from: mid - long, to: mid + long };
  }),
);
/** The loops' middles every 4 m, and what a step straight across is worth there: read far more often than sines could be. */
const STEP = 4,
  MANY = SPAN / STEP;
const LINES = LOOPS.map((l) => {
  const at = new Float64Array(MANY + 1),
    across = new Float64Array(MANY + 1);
  for (let i = 0; i <= MANY; i++) (at[i] = middle(l, (i % MANY) * STEP - HALF)), (across[i] = 1 / Math.hypot(1, lean(l, (i % MANY) * STEP - HALF)));
  return { along: l[1] === 'x', at, across };
});
/** Metres from loop `i`, for canonical x, z. */
function toLoop(i: number, x: number, z: number): number {
  const l = LINES[i],
    u = ((l.along ? x : z) + HALF) / STEP,
    k = u | 0,
    f = u - k;
  return Math.abs(wrap((l.along ? z : x) - l.at[k] - (l.at[k + 1] - l.at[k]) * f)) * (l.across[k] + (l.across[k + 1] - l.across[k]) * f);
}
/** Which ways the causeways go (radians, as atan2(z, x)). Each is one straight road from the homeland's beach out to the first loop. */
export const CAUSEWAYS = [0, 1, 2, 3, 4, 5].map((k) => (k * 60 + 15) * (Math.PI / 180));
/** Where a link begins, in the homeland, and where the ground of the homeland begins to be shaped for it. */
export const LANDING = 540;
export const LINKS = CAUSEWAYS.map((a) => {
  const ux = Math.cos(a),
    uz = Math.sin(a);
  let end = RING_R;
  for (; end < 2200; end += 0.5) if (LOOPS.some((_, i) => toLoop(i, ux * end, uz * end) < 0.6)) break;
  return { ux, uz, end };
});
/** Metres to the middle of the nearest link. */
function toLink(x: number, z: number): number {
  let best = 1e9;
  for (let i = 0; i < 6; i++) {
    const l = LINKS[i],
      far = x * l.ux + z * l.uz;
    if (far <= 0) continue;
    const side = x * l.uz - z * l.ux,
      past = far > l.end ? far - l.end : far < LANDING ? LANDING - far : 0;
    best = Math.min(best, side * side + past * past);
  }
  return Math.sqrt(best);
}
/** Metres to the middle of the nearest highway, from anywhere. (Right close by; a hundredth or two out from far off.) */
export function highwayNear(x: number, z: number): number {
  x = wrap(x);
  z = wrap(z);
  let best = Math.min(Math.abs(Math.sqrt(x * x + z * z) - RING_R), toLink(x, z));
  for (let i = 0; i < LINES.length; i++) best = Math.min(best, toLoop(i, x, z));
  return best;
}
const run = (n: number, f: (t: number) => [number, number]): [number, number][] => Array.from({ length: n + 1 }, (_, i) => f(i / n));
export const HIGHWAYS: Highway[] = [
  ...LOOPS.map((l): Highway => ({ name: l[0], kind: l[1], closed: true, points: run(SPAN / 20, (t) => { const v = t * SPAN - HALF, m = middle(l, wrap(v)); return l[1] === 'x' ? [v, m] : [m, v]; }) })),
  { name: 'The Shore Road', kind: 'ring', closed: true, points: run(288, (t) => [RING_R * Math.cos((t % 1) * 2 * Math.PI), RING_R * Math.sin((t % 1) * 2 * Math.PI)]) },
  ...LINKS.map((l, i): Highway => ({ name: ['The Lamp', 'The Bridge', 'The Reed', 'The Amber', 'The Blossom', 'The Star'][i] + ' Causeway', kind: 'link', closed: false, points: run(Math.round((l.end - LANDING) / 20), (t) => { const r = LANDING + t * (l.end - LANDING); return [l.ux * r, l.uz * r]; }) })),
];

// ---- landmarks of the ground ----
/** Something that stands up out of the ground (or, a lake, is cut into it), measured the short way round. */
export interface Rise {
  x: number;
  z: number;
  /** Out to where it ends; for a mesa, out to the edge of its top. */
  r: number;
  h: number;
}
/** Flat on top, sheer all round but for one long side that can be ridden up: `ux, uz` points down it. */
export interface Mesa extends Rise {
  ux: number;
  uz: number;
}
/** A mesa's wall, and how much further out its long side goes. */
const WALL = 13,
  RUNUP = 105;

/** How high the causeways and the shore lie. The sea stands at -1.2. */
export const DECK = 1.8;
/** The long low waves everything lies on: level round the shore, then up to 26 m, so gently that nothing leaves the road. */
function waves(x: number, z: number, r: number): number {
  if (r <= 800) return DECK;
  return DECK + smooth(800, 1800, r) * (13 + 5 * Math.sin(2 * TURN * x + 0.7) * Math.cos(TURN * z + 0.4) + 3.6 * Math.sin(TURN * (2 * z - x) + 2) + 2 * Math.sin(TURN * (3 * x + 3 * z) + 4.1));
}
/** Dead level ground out to `r`, at height `h`, beside a highway: something large can be built there. Its edge is 20 m from the road's middle. */
const EVEN = 340,
  APRON = 80;
const level = (loop: number, v: number, side: number, r: number): Rise => {
  const l = LOOPS[loop],
    // (clear of the road even where it bends towards it)
    m = Math.max(...[-1, -0.5, 0, 0.5, 1].map((k) => middle(l, v + k * r) * side)) * side + side * (r + 20),
    x = wrap(l[1] === 'x' ? v : m),
    z = wrap(l[1] === 'x' ? m : v);
  return { x, z, r, h: waves(x, z, Math.hypot(x, z)) };
};
export const LEVELS: Rise[] = [level(2, -900, -1, 80), level(1, 420, 1, 60), level(5, -300, -1, 65), level(3, -560, -1, 65), level(0, 560, -1, 45), level(4, 700, 1, 65), level(5, 1500, 1, 65)];

/** The same land for everybody, always: scattered by a fixed throw of the dice, clear of the roads and of one another. */
let seed = 20260;
const dice = (): number => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const taken: Rise[] = LEVELS.map((l) => ({ ...l, r: l.r + APRON }));
/** Finds room for one: within `about` if given, else anywhere past the shore road. */
function room(r: number, h: number, about?: { x: number; z: number; r: number }): Rise | null {
  for (let i = 0; i < 120; i++) {
    const a = dice() * Math.PI * 2,
      d = about ? Math.sqrt(dice()) * about.r : 0,
      x = wrap(about ? about.x + Math.cos(a) * d : dice() * SPAN),
      z = wrap(about ? about.z + Math.sin(a) * d : dice() * SPAN);
    if (Math.hypot(x, z) < RING_R + SHOULDER + r || highwayNear(x, z) < r + SHOULDER * 0.7) continue;
    if (taken.some((t) => Math.hypot(wrap(x - t.x), wrap(z - t.z)) < (t.r + r) * 0.95)) continue;
    // (open ground stays open: no hills on the salt, and no lakes among the cinders or the mesas)
    if (!about && (h < 0 ? [4, 5, 7] : [5]).some((k) => Math.hypot(wrap(x - OUTLANDS[k].x), wrap(z - OUTLANDS[k].z)) < OUTLANDS[k].r + r)) continue;
    const it = { x, z, r, h };
    taken.push(it);
    return it;
  }
  return null;
}
const found = (n: number, f: () => Rise | null): Rise[] => Array.from({ length: n }, f).filter((r): r is Rise => !!r);
/** Water to go round: `r` is out to the brow of the bowl; the shore lies well inside it (`shoreOf`). */
export const LAKES: Rise[] = [...found(5, () => room(260 + dice() * 60, -6)), ...found(2, () => room(170, -5)), ...found(1, () => room(110, -4))];
const mesa = (about: Outcountry, n: number): Mesa[] =>
  found(n, () => {
    // (it takes some of the room of its long side too, and then keeps only its top)
    const top = 26 + dice() * 34,
      at = room(top + 70, 15 + dice() * 11, about);
    return at && { ...at, r: top };
  }).map((m) => {
    // its long side goes down whichever way is clear of roads
    let a = dice() * Math.PI * 2;
    for (let i = 0; i < 24 && highwayNear(m.x + Math.cos(a) * (m.r + 90), m.z + Math.sin(a) * (m.r + 90)) < SHOULDER + 30; i++) a += 0.3;
    return { ...m, ux: Math.cos(a), uz: Math.sin(a) };
  });
export const MESAS: Mesa[] = [...mesa(OUTLANDS[7], 9), ...mesa(OUTLANDS[0], 2)];
export const CRATERS: Rise[] = found(5, () => room(70 + dice() * 60, 7 + dice() * 5, OUTLANDS[4]));
export const HILLS: Rise[] = [...found(16, () => room(130 + dice() * 90, 13 + dice() * 9)), ...found(22, () => room(75 + dice() * 45, 8 + dice() * 7))];

/** The world in squares, each with the landmarks and countries that reach into it: most have one or none. */
const CELL = 100,
  ROW = SPAN / CELL;
const HILL = 0,
  MESA = 1,
  CRATER = 2,
  LAKE = 3;
interface Stand extends Mesa {
  kind: number;
}
const squares = <T>(): T[][] => Array.from({ length: ROW * ROW }, () => []);
const STANDS = squares<Stand>(),
  LANDS = squares<Outcountry>(),
  EVENS = squares<Rise>();
function spread<T>(cells: T[][], what: T, x: number, z: number, reach: number): void {
  for (let i = 0; i < ROW; i++)
    for (let k = 0; k < ROW; k++)
      if (Math.hypot(wrap((i + 0.5) * CELL - HALF - x), wrap((k + 0.5) * CELL - HALF - z)) < reach + CELL * 0.72) cells[i + ROW * k].push(what);
}
// (lakes last: they are cut through whatever else is there)
for (const [kind, all] of [[HILL, HILLS], [MESA, MESAS], [CRATER, CRATERS], [LAKE, LAKES]] as [number, Rise[]][])
  for (const s of all) spread(STANDS, { ux: 0, uz: 0, ...s, kind }, s.x, s.z, s.r + (kind === MESA ? WALL + RUNUP : 0));
for (const c of OUTLANDS) spread(LANDS, c, c.x, c.z, c.r + FADE);
for (const l of LEVELS) spread(EVENS, l, l.x, l.z, l.r + EVEN);
const cellOf = (x: number, z: number): number => (((x + HALF) / CELL) | 0) + ROW * (((z + HALF) / CELL) | 0);

const farFrom = (s: { x: number; z: number }, x: number, z: number): number => {
  const dx = wrap(x - s.x),
    dz = wrap(z - s.z);
  return Math.sqrt(dx * dx + dz * dz);
};
/** 1 at the heart of a country, 0 past its fading edge. */
const share = (c: Outcountry, x: number, z: number): number => 1 - smooth(c.r, c.r + FADE, farFrom(c, x, z));
/** Which country of the outland this is, and how much so (0–1); null on the plains. The answer is reused: read it, do not keep it. */
const here: { land: Outcountry | null; much: number } = { land: null, much: 0 };
export function outAt(x: number, z: number): typeof here {
  x = wrap(x);
  z = wrap(z);
  here.land = null;
  here.much = 0;
  for (const c of LANDS[cellOf(x, z)]) {
    const k = share(c, x, z);
    if (k > here.much) (here.much = k), (here.land = c);
  }
  return here;
}
export function outTerrain(x: number, z: number): Terrain {
  const { land, much } = outAt(x, z);
  return land && much > 0.5 ? land.terrain : 'village';
}

// ---- the ground ----
/** What the land of a country does, above its bed. */
function lie(c: Outcountry, x: number, z: number): number {
  const u = x * TURN,
    v = z * TURN;
  switch (c) {
    // dunes, their crests bending
    case OUTLANDS[0]: return 2.6 + 3.4 * Math.sin(20 * u + 9 * v + 1.3 * Math.sin(5 * v - 2 * u));
    // fells: high, and softly humped
    case OUTLANDS[1]: return 8 + 4 * Math.sin(11 * u + 3 * v) * Math.sin(12 * v + 1) + 1.2 * Math.sin(23 * v - 9 * u);
    // knolls
    case OUTLANDS[2]: return 3 + 3 * Math.sin(21 * u + 6 * v) * Math.cos(20 * v - 4 * u) + 1.2 * Math.sin(13 * u - 11 * v);
    // downs: one long wave after another
    case OUTLANDS[3]: return 4 + 5 * Math.sin(7 * u + 10 * v + 0.8 * Math.sin(4 * u));
    case OUTLANDS[4]: return 0.8 + 1.1 * Math.sin(25 * u) * Math.sin(27 * v) + 0.8 * Math.sin(14 * u + 17 * v);
    // salt: as flat as the world gets
    case OUTLANDS[5]: return 0;
    case OUTLANDS[6]: return 2 + 2.6 * Math.sin(12 * u - 5 * v) * Math.cos(9 * v + 1);
    case OUTLANDS[7]: return 0.8 + 1.4 * Math.sin(13 * u + 9 * v) * Math.cos(15 * v - 5 * u);
    default: return 1.5 + 2.4 * Math.sin(9 * u - 6 * v);
  }
}
/** 0 on a highway, 1 clear of its shoulders. Where two meet, both press. */
function clear(x: number, z: number, r: number): number {
  let k = Math.abs(r - RING_R) < SHOULDER ? smooth(FLAT, SHOULDER, Math.abs(r - RING_R)) : 1;
  for (let i = 0; i < LINES.length && k > 0; i++) {
    const d = toLoop(i, x, z);
    if (d < SHOULDER) k *= smooth(FLAT, SHOULDER, d);
  }
  if (r < 1900 && k > 0) {
    const d = toLink(x, z);
    if (d < SHOULDER) k *= smooth(FLAT, SHOULDER, d);
  }
  return k;
}
/** How much a causeway holds here: 1 along its top, 0 where its banks have gone down into the sea. */
export const CAUSEWAY_HALF = 18;
const BANKS = 34;
export function causeway(x: number, z: number): number {
  for (let i = 0; i < 6; i++) {
    const l = LINKS[i];
    if (x * l.ux + z * l.uz <= 0) continue;
    const side = Math.abs(x * l.uz - z * l.ux);
    if (side < BANKS) return 1 - smooth(CAUSEWAY_HALF, BANKS, side);
  }
  return 0;
}
/** Height of the ground past the homeland (r > WORLD_R), for any x, z. `ground` is what to call: it knows both. */
export function outland(x: number, z: number): number {
  x = wrap(x);
  z = wrap(z);
  const r = Math.sqrt(x * x + z * z);
  let shore = 1;
  if (r < 775) {
    const a = Math.atan2(z, x),
      edge = 675 + 9 * Math.sin(a * 4 + 2) + 6 * Math.sin(a * 9);
    shore = smooth(edge, edge + 74, r);
    if (!shore) {
      const deep = hills(x, z) - 14;
      return deep + (DECK - deep) * causeway(x, z);
    }
  }
  const at = cellOf(x, z),
    evens = EVENS[at];
  let bed = waves(x, z, r),
    open = clear(x, z, r);
  for (let i = 0; i < evens.length; i++) {
    const l = evens[i],
      d = farFrom(l, x, z);
    bed += (l.h - bed) * (1 - smooth(l.r, l.r + EVEN, d));
    if (open) open *= smooth(l.r, l.r + APRON, d);
  }
  let y = bed;
  if (open > 0) {
    const u = x * TURN,
      v = z * TURN,
      plain = 1.3 + 1.9 * Math.sin(9 * u + 4 * v) * Math.cos(8 * v - 3 * u + 1) + Math.sin(15 * v + 7 * u),
      lands = LANDS[at],
      stands = STANDS[at];
    let up = plain;
    for (let i = 0; i < lands.length; i++) {
      const k = share(lands[i], x, z);
      if (k > 0) up += (lie(lands[i], x, z) - plain) * k;
    }
    for (let i = 0; i < stands.length; i++) {
      const s = stands[i],
        dx = wrap(x - s.x),
        dz = wrap(z - s.z),
        d = Math.sqrt(dx * dx + dz * dz);
      if (s.kind === MESA) {
        const down = d > 1 ? Math.max(0, (dx * s.ux + dz * s.uz) / d) : 0;
        up += s.h * (1 - smooth(s.r, s.r + WALL + RUNUP * down * down * down, d));
      } else if (d < s.r) {
        const q = 1 - (d * d) / (s.r * s.r);
        if (s.kind === HILL) up += s.h * q * q;
        else if (s.kind === CRATER) up += s.h * 6.75 * (1 - q) * q * q;
        else up += (s.h - bed - up) * (1 - smooth(0.36, 1, d / s.r));
      }
    }
    y = bed + up * open;
  }
  if (r < 830) {
    if (shore < 1) {
      const deep = hills(x, z) - 14;
      y = deep + (y - deep) * shore;
    }
    y += (DECK - y) * causeway(x, z) * (1 - smooth(775, 830, r));
  }
  return y;
}
/** How far out from a lake's middle its water goes, on the average. */
export function shoreOf(lake: Rise): number {
  let sum = 0;
  for (let i = 0; i < 16; i++) {
    let d = 0;
    while (d < lake.r && outland(lake.x + Math.cos(i * 0.3927) * d, lake.z + Math.sin(i * 0.3927) * d) < -1.2) d += 2;
    sum += d / 16;
  }
  return sum;
}
