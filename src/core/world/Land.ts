import { CAUSEWAYS, DECK, LANDING, causeway, hills, outTerrain, outland } from './Outland';
import { wrap } from './Globe';

/** The one world every ascent stands in: its ground, waters and places. +x east, +z south, metres. */
export const WORLD_R = 640;
export const SEA = -1.2;

export interface Site {
  x: number;
  z: number;
  r: number;
}
export interface Town extends Site {
  name: string;
  terrain: 'village' | 'desert' | 'snow' | 'lagoon' | 'forest' | 'high' | 'wind' | 'ash';
  /** How far it stands above the land round it. */
  lift?: number;
}
export const TOWNS: Town[] = [
  { x: 0, z: 0, r: 46, name: 'Tārā’s village', terrain: 'village' },
  { x: 195, z: -15, r: 42, name: 'Marupur, the desert city', terrain: 'desert' },
  { x: -165, z: -185, r: 42, name: 'Himgiri, the snow city', terrain: 'snow' },
  { x: 90, z: 440, r: 52, name: 'Setupura, the city of bridges', terrain: 'lagoon' },
  { x: -430, z: 190, r: 48, name: 'Vanapuri, the city in the trees', terrain: 'forest' },
  { x: 400, z: -210, r: 52, name: 'Jyotirnagar, where stars are counted', terrain: 'high', lift: 13 },
  { x: -340, z: -350, r: 46, name: 'Vāyugaḍh, the city of mills', terrain: 'wind', lift: 17 },
  { x: 370, z: 310, r: 46, name: 'Smṛtipura', terrain: 'ash' },
];

/** Where each dimension's ascent stands, by dimension. `r` is the ground it keeps level. */
export const ASCENT_SITES: Site[] = [
  { x: 52, z: -78, r: 20 },
  { x: -88, z: 62, r: 26 },
  { x: 105, z: 92, r: 34 },
  { x: 5, z: -215, r: 78 },
  { x: -70, z: -95, r: 20 },
  { x: 130, z: -110, r: 20 },
  { x: -175, z: -20, r: 26 },
  { x: -150, z: 150, r: 34 },
  { x: 245, z: 95, r: 22 },
  { x: 125, z: -225, r: 28 },
  { x: 15, z: 185, r: 66 },
  { x: -262, z: 60, r: 26 },
];
export const MOUNTAIN = { ...ASCENT_SITES[3], h: 58 };
export const LAKE = { ...ASCENT_SITES[10], r: 58 };

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** 1 at the heart of a place, easing to 0 over `blend` past its edge. */
export const within = (s: Site, x: number, z: number, blend: number): number => {
  const dx = x - s.x,
    dz = z - s.z,
    far = s.r + blend;
  return dx > far || dx < -far || dz > far || dz < -far ? 0 : 1 - smooth(s.r, far, Math.hypot(dx, dz));
};
/** Setupura's canals: two each way, this far from its middle, this wide to each side. */
export const CANAL = 15;
export const BANK = 3.5;
/** How deep the water has cut here: canals through the city, a lagoon round it, and a road in from north, east and west. */
function lagoon(x: number, z: number): number {
  const c = TOWNS[3],
    dx = x - c.x,
    dz = z - c.z,
    d = Math.hypot(dx, dz);
  if (d > c.r + 50) return 0;
  const line = Math.min(Math.abs(Math.abs(dx) - CANAL), Math.abs(Math.abs(dz) - CANAL)),
    road = Math.min(dz < 0 ? Math.abs(dx) : 99, Math.abs(dz)),
    ring = smooth(c.r - 1, c.r + 7, d) * (1 - smooth(c.r + 28, c.r + 48, d));
  return Math.max(4.2 * (1 - smooth(BANK - 2, BANK, line)) * (1 - smooth(c.r - 1, c.r + 3, d)), 6 * ring * smooth(3.5, 8, road));
}
/** Where the land ends, by direction: no straight shore. */
export const coast = (x: number, z: number): number => {
  const a = Math.atan2(z, x);
  return 604 + 14 * Math.sin(a * 3 + 1) + 12 * Math.sin(a * 5);
};

/** How far in from the mountain's foot this is, in metres: its foot goes in and out in ridges, so every side is a different climb. */
const inward = (d: number, a: number): number => {
  const u = (1 - d / (MOUNTAIN.r * Math.min(1, 1 + 0.13 * Math.sin(a * 3 + 0.6) + 0.07 * Math.sin(a * 7 + 1.9)))) * MOUNTAIN.r;
  // (the walls bulge and draw back a little as they go round)
  return u + Math.min(1, Math.max(0, u / 12)) * Math.max(0, 1 - u / 70) * (1.6 * Math.sin(a * 5 + u * 0.05) + 0.7 * Math.sin(a * 13));
};
/** Which way the last wall is broken by a ledge halfway up: round to the east, out of sight of whoever comes from the village. */
export const BROKEN = 0.3;
/** 1 there, 0 `half` a radian to each side. */
const broken = (a: number, half: number): number => 1 - smooth(half * 0.6, half, Math.abs(Math.atan2(Math.sin(a - BROKEN), Math.cos(a - BROKEN))));
const wall = (from: number, to: number, v: number): number => 0.75 * Math.min(1, Math.max(0, (v - from) / (to - from))) + 0.25 * smooth(from, to, v);
/**
 * Hanumān's mountain: three walls with ledges between. The first two go in one breath each, with a rest before them. The last
 * is taller than a breath: round to where it is broken, or off the second ledge on the wind that rises there. (Under the broken
 * side the lower two are one wall, so that walking straight on gets nobody up.)
 */
function mountain(x: number, z: number): number {
  const dx = x - MOUNTAIN.x,
    dz = z - MOUNTAIN.z,
    d = Math.hypot(dx, dz);
  if (d >= MOUNTAIN.r) return 0;
  const a = Math.atan2(dz, dx),
    u = inward(d, a);
  if (u <= 0) return 0;
  const k = u > 40 ? broken(a, 0.55) : 0,
    m = broken(a, 1);
  return 6 * Math.min(1, u / 66) + (1 - m) * (8 * wall(9, 12, u) + 15 * wall(24, 29.5, u)) + 23 * m * wall(21.5, 29.5, u) + 34 * (k * (wall(42, 47.5, u) * 0.5 + wall(52, 57.5, u) * 0.5) + (1 - k) * wall(42, 53, u)) + 5 * Math.min(1, Math.max(0, (u - 58) / 18));
}

const HIGH = { ...TOWNS[2], r: 20 };
/** How high the homeland is where each causeway leaves it: a road goes down from there to the level of the deck. */
const LEAVES: number[] = [];
/** Height of the bare ground, anywhere in the world: whoever goes past the seam is brought round. */
export function ground(x: number, z: number): number {
  x = wrap(x);
  z = wrap(z);
  const r2 = x * x + z * z;
  if (r2 > WORLD_R * WORLD_R) return outland(x, z);
  const y = homeland(x, z);
  // where a causeway comes ashore, and nowhere else, the beach is built up to meet it
  if (r2 < LANDING * LANDING) return y;
  const k = causeway(x, z);
  if (!k) return y;
  if (!LEAVES.length) for (const a of CAUSEWAYS) LEAVES.push(Math.max(DECK, homeland(Math.cos(a) * LANDING, Math.sin(a) * LANDING)));
  const r = Math.sqrt(r2),
    from = LEAVES[(Math.round((Math.atan2(z, x) / Math.PI) * 3 - 0.25) + 6) % 6],
    deck = from + (DECK - from) * smooth(LANDING, WORLD_R - 4, r);
  return y + (deck - y) * k * smooth(LANDING, LANDING + 12, r);
}
function homeland(x: number, z: number): number {
  let level = 0;
  for (const s of TOWNS) level = Math.max(level, within(s, x, z, 26));
  for (let i = 0; i < ASCENT_SITES.length; i++) level = Math.max(level, within(ASCENT_SITES[i], x, z, 18));
  let y = hills(x, z) * (1 - level) + 1.2 * level;
  // the high country round Himgiri
  y += 4 * within(HIGH, x, z, 95);
  for (const s of TOWNS) if (s.lift) y += s.lift * within(s, x, z, 78);
  y -= lagoon(x, z);
  // the lake, deepest in the middle
  const lake = Math.hypot(x - LAKE.x, z - LAKE.z);
  y -= 6.5 * (1 - smooth(LAKE.r * 0.55, LAKE.r + 6, lake));
  // out to sea
  const out = Math.hypot(x, z);
  if (out > 330) {
    // the outer country rolls higher
    y += 5 * smooth(330, 420, out) * (1 - level) * (1 - smooth(500, 560, out)) * (0.5 + 0.5 * Math.sin(x * 0.017 + 2) * Math.cos(z * 0.021 - 1));
    const edge = coast(x, z);
    y -= 14 * smooth(edge - 34, edge, out);
  }
  return y + mountain(x, z);
}

/** Upward part of the ground's normal: 1 flat, 0 sheer. Written into `out`, which is given back. */
export function steep(x: number, z: number, out = { nx: 0, ny: 1, nz: 0 }): { nx: number; ny: number; nz: number } {
  const e = 0.35,
    dx = (ground(x + e, z) - ground(x - e, z)) / (2 * e),
    dz = (ground(x, z + e) - ground(x, z - e)) / (2 * e),
    l = Math.hypot(dx, 1, dz);
  out.nx = -dx / l;
  out.ny = 1 / l;
  out.nz = -dz / l;
  return out;
}

export function terrainAt(x: number, z: number): Town['terrain'] {
  x = wrap(x);
  z = wrap(z);
  if (x * x + z * z > WORLD_R * WORLD_R) return outTerrain(x, z);
  for (const s of TOWNS) if ((s.terrain === 'high' || s.terrain === 'wind' || s.terrain === 'ash') && within(s, x, z, 60) > 0.5) return s.terrain;
  if (within({ ...TOWNS[1], r: 62 }, x, z, 40) > 0.5) return 'desert';
  if (within({ ...TOWNS[2], r: 70 }, x, z, 40) > 0.5 || homeland(x, z) > 30) return 'snow';
  return 'village';
}
export const townAt = (x: number, z: number): Town | null => TOWNS.find((t) => Math.hypot(x - t.x, z - t.z) < t.r) ?? null;
