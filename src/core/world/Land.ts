/** The one world every ascent stands in: its ground, waters and places. +x east, +z south, metres. */
export const WORLD_R = 330;
export const SEA = -1.2;

export interface Site {
  x: number;
  z: number;
  r: number;
}
export interface Town extends Site {
  name: string;
  terrain: 'village' | 'desert' | 'snow';
}
export const TOWNS: Town[] = [
  { x: 0, z: 0, r: 46, name: 'Tārā’s village', terrain: 'village' },
  { x: 195, z: -15, r: 42, name: 'Marupur, the desert city', terrain: 'desert' },
  { x: -165, z: -185, r: 42, name: 'Himgiri, the snow city', terrain: 'snow' },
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
export const within = (s: Site, x: number, z: number, blend: number): number => 1 - smooth(s.r, s.r + blend, Math.hypot(x - s.x, z - s.z));

/** Hanumān's mountain: bands of cliff between ledges wide enough to rest on, broken by ridges, so every side is a different climb. */
function mountain(x: number, z: number): number {
  const dx = x - MOUNTAIN.x,
    dz = z - MOUNTAIN.z,
    d = Math.hypot(dx, dz);
  if (d >= MOUNTAIN.r) return 0;
  const a = Math.atan2(dz, dx),
    ridge = 1 + 0.13 * Math.sin(a * 3 + 0.6) + 0.07 * Math.sin(a * 7 + 1.9),
    t = Math.max(0, 1 - d / (MOUNTAIN.r * Math.min(1, ridge))),
    // ledges wander up and down as they go round, and none is quite level
    wander = 4 * t * (1 - t) * (0.07 * Math.sin(a * 2 + 1 + t * 5) + 0.05 * Math.sin(a * 5 - t * 9) + 0.02 * Math.sin(x * 0.4) * Math.cos(z * 0.33)),
    rise = Math.min(1, Math.max(0, t * 1.1 + wander)),
    band = Math.min(6, rise * 6),
    step = Math.floor(band);
  return MOUNTAIN.h * ((0.6 * (step + smooth(0.6, 1, band - step))) / 6 + 0.4 * rise);
}

const hills = (x: number, z: number): number =>
  3.2 + 2.6 * Math.sin(x * 0.031 + 1.3) * Math.cos(z * 0.027) + 1.7 * Math.sin(x * 0.013 - z * 0.019) + 1.1 * Math.sin(z * 0.058 + x * 0.021);

/** Height of the bare ground. */
export function ground(x: number, z: number): number {
  let level = 0;
  for (const s of TOWNS) level = Math.max(level, within(s, x, z, 26));
  for (let i = 0; i < ASCENT_SITES.length; i++) level = Math.max(level, within(ASCENT_SITES[i], x, z, 18));
  let y = hills(x, z) * (1 - level) + 1.2 * level;
  // the high country round Himgiri
  y += 4 * within({ ...TOWNS[2], r: 20 }, x, z, 95);
  // the lake, deepest in the middle
  const lake = Math.hypot(x - LAKE.x, z - LAKE.z);
  y -= 6.5 * (1 - smooth(LAKE.r * 0.55, LAKE.r + 6, lake));
  // out to sea
  y -= 14 * smooth(WORLD_R - 34, WORLD_R, Math.hypot(x, z));
  return y + mountain(x, z);
}

/** Upward part of the ground's normal: 1 flat, 0 sheer. */
export function steep(x: number, z: number): { nx: number; ny: number; nz: number } {
  const e = 0.35,
    dx = (ground(x + e, z) - ground(x - e, z)) / (2 * e),
    dz = (ground(x, z + e) - ground(x, z - e)) / (2 * e),
    l = Math.hypot(dx, 1, dz);
  return { nx: -dx / l, ny: 1 / l, nz: -dz / l };
}

export function terrainAt(x: number, z: number): Town['terrain'] {
  if (within({ ...TOWNS[1], r: 62 }, x, z, 40) > 0.5) return 'desert';
  if (within({ ...TOWNS[2], r: 70 }, x, z, 40) > 0.5 || ground(x, z) > 30) return 'snow';
  return 'village';
}
export const townAt = (x: number, z: number): Town | null => TOWNS.find((t) => Math.hypot(x - t.x, z - t.z) < t.r) ?? null;
