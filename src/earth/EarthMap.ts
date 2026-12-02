import type { P } from './SiddhiEvent';
import type { ThingKind } from './EarthThing';

// +x east, -z north. The mango tree is the centre; the hero starts 5 units south of it.
// Three places share one round land: Tārā's village in the middle, a desert city to the east,
// and a snow city under the mountains to the north-west, joined by dirt roads.
export const EARTH_R = 160;
export const MANGO: P = { x: 0, z: 0 };
export const HERO_START: P = { x: 0, z: 5 };
export const RIVER = { zFrom: 40, zTo: 47 };

export type Terrain = 'village' | 'desert' | 'snow';
export interface City { terrain: Terrain; name: string; title: string; at: P; r: number }

/** The desert city: sandstone houses round an oasis, a palace with a dome. */
export const DESERT: City = { terrain: 'desert', name: 'MARUPUR', title: 'THE DESERT CITY', at: { x: 105, z: -8 }, r: 34 };
/** The snow city: stone houses and a monastery under the peaks. */
export const SNOW: City = { terrain: 'snow', name: 'HIMGIRI', title: 'THE SNOW CITY', at: { x: -78, z: -98 }, r: 34 };
export const VILLAGE: City = { terrain: 'village', name: 'EARTH', title: 'TĀRĀ’S VILLAGE', at: MANGO, r: 58 };
export const CITIES: City[] = [VILLAGE, DESERT, SNOW];

/** How much of each terrain a spot is: 1 inside a city, easing to 0 over `BLEND` past its edge. */
const BLEND = 14;
export function terrainWeight(c: City, x: number, z: number): number {
  const d = Math.hypot(x - c.at.x, z - c.at.z) - c.r;
  if (d <= 0) return 1;
  if (d >= BLEND) return 0;
  const u = 1 - d / BLEND;
  return u * u * (3 - 2 * u);
}

/** The terrain underfoot (the strongest one, village where neither city reaches). */
export function terrainAt(x: number, z: number): Terrain {
  const d = terrainWeight(DESERT, x, z);
  const s = terrainWeight(SNOW, x, z);
  if (d >= 0.5 && d >= s) return 'desert';
  if (s >= 0.5) return 'snow';
  return 'village';
}

/** The city you are in (for the banner), or null on the roads between. */
export function cityAt(x: number, z: number): City | null {
  for (const c of CITIES) if (Math.hypot(x - c.at.x, z - c.at.z) <= c.r + 4) return c;
  return null;
}

export const OASIS = { x: 95, z: -4, r: 4 };

export const LANDMARKS: { tag: number; label: string; at: P }[] = [
  { tag: 0, label: 'mango tree', at: MANGO },
  { tag: 1, label: 'market', at: { x: 26, z: 0 } },
  { tag: 2, label: 'temple', at: { x: 0, z: -32 } },
  { tag: 3, label: 'ghat', at: { x: 4, z: 37 } },
  { tag: 4, label: 'well', at: { x: -24, z: 2 } },
  { tag: 5, label: 'hill', at: { x: -38, z: -36 } },
  { tag: 6, label: 'oasis of Marupur', at: { x: 100, z: -12 } },
  { tag: 7, label: 'monastery of Himgiri', at: { x: -78, z: -104 } },
];

export function inBounds(x: number, z: number): boolean {
  return x * x + z * z <= EARTH_R * EARTH_R;
}

export function isWater(x: number, z: number): boolean {
  if (!inBounds(x, z)) return false;
  return (z >= RIVER.zFrom && z <= RIVER.zTo) || Math.hypot(x - OASIS.x, z - OASIS.z) <= OASIS.r;
}

/** Dirt roads (x0, z0, x1, z1): the village lanes, the two long roads out, and each city's streets. */
export const ROADS: [number, number, number, number][] = [
  [0, 0, 26, 0], [0, 0, 0, -28], [0, 0, 4, 37], [0, 0, -24, 2], [0, 0, -34, -32],
  // to Marupur, past the market
  [40, 0, 72, -6], [72, -6, 111, -8],
  [105, -26, 105, 14],
  // to Himgiri, past the hill
  [-38, -36, -62, -72], [-62, -72, -78, -96], [-78, -96, -78, -108],
  [-96, -97, -58, -97],
];

/** Round mud-and-thatch houses on the village outskirts. */
export const HOUSES: [number, number][] = [[-52, 12], [-54, -8], [52, -14], [54, 6], [-14, -54], [22, -52], [-48, 28], [46, 26]];
/** Market stalls along the lane. */
export const STALLS: [number, number][] = [[26, -3], [33, -3], [37, 3], [33, 3]];
/** Marupur: flat-roofed sandstone houses, the palace, and dunes on the far side. */
export const DESERT_HOUSES: [number, number][] = [[90, -26], [100, -28], [112, -27], [88, 10], [97, 14], [110, 15], [122, 12], [126, -24]];
export const PALACE = { x: 122, z: -6, r: 6.5 };
export const DUNES: [number, number, number][] = [[140, 22, 6], [146, -10, 7], [138, -40, 6], [128, 36, 5]];
/** Himgiri: steep-roofed stone houses, the monastery, and the peaks behind. */
export const SNOW_HOUSES: [number, number][] = [[-96, -106], [-100, -88], [-90, -76], [-64, -78], [-55, -92], [-60, -108], [-68, -86]];
export const MONASTERY = { x: -78, z: -120, r: 6 };
export const MOUNTAINS: [number, number, number][] = [[-100, -122, 10], [-115, -96, 9], [-68, -140, 9], [-124, -66, 8], [-46, -136, 7]];

export const SOLIDS: { x: number; z: number; r: number }[] = [
  { x: 0, z: 0, r: 1.4 }, // mango trunk
  { x: -24, z: 2, r: 1.5 }, // well
  { x: 30, z: -6, r: 1.6 }, { x: 40, z: -6, r: 1.6 }, { x: 30, z: 6, r: 1.6 }, { x: 40, z: 6, r: 1.6 }, // market house corners
  { x: -6, z: -36, r: 1.6 }, { x: 6, z: -36, r: 1.6 }, { x: -6, z: -28, r: 1.6 }, { x: 6, z: -28, r: 1.6 }, // temple corners
  { x: -38, z: -36, r: 2 }, { x: -34, z: -40, r: 1.6 }, { x: -42, z: -32, r: 1.6 }, // hill boulders
  ...HOUSES.map(([x, z]) => ({ x, z, r: 2.6 })),
  ...STALLS.map(([x, z]) => ({ x, z, r: 1.3 })),
  // Marupur
  PALACE,
  { x: 108, z: 2, r: 1.5 }, // the oasis well
  { x: 116, z: -34, r: 1.6 }, { x: 132, z: 6, r: 1.6 }, // sandstone rocks
  ...DESERT_HOUSES.map(([x, z]) => ({ x, z, r: 2.8 })),
  ...DUNES.map(([x, z, r]) => ({ x, z, r })),
  // Himgiri
  MONASTERY,
  { x: -104, z: -78, r: 1.6 }, { x: -50, z: -112, r: 1.6 }, // snowy rocks
  ...SNOW_HOUSES.map(([x, z]) => ({ x, z, r: 2.6 })),
  ...MOUNTAINS.map(([x, z, r]) => ({ x, z, r })),
];

export const WALLS: { x0: number; z0: number; x1: number; z1: number }[] = [
  { x0: -6, z0: -36, x1: 6, z1: -36 },
  { x0: -6, z0: -36, x1: -6, z1: -28 },
  { x0: 6, z0: -36, x1: 6, z1: -28 },
  { x0: 30, z0: -6, x1: 40, z1: -6 },
  { x0: 30, z0: 6, x1: 40, z1: 6 },
];

export interface Spawn { kind: ThingKind; at: P }
const s = (kind: ThingKind, x: number, z: number): Spawn => ({ kind, at: { x, z } });

export const SPAWNS: Spawn[] = [
  // Tārā's village
  s('tara', 3, 3),
  s('child', 6, -4), s('child', -8, 6), s('child', 22, 8),
  s('villager', 14, 4), s('villager', 24, -4), s('villager', 28, 3), s('villager', -14, -4), s('villager', -20, 8), s('villager', 10, -14),
  s('potter', 22, -8),
  s('priest', 0, -26), s('priest', 5, -24),
  s('fisherman', 10, 37),
  s('cow', -10, 12), s('cow', -16, 14), s('cow', 16, 16),
  s('goat', -34, -28), s('goat', -34, -33), s('goat', -26, -24),
  s('dog', 8, 8), s('dog', 20, 2),
  s('bird', -2, -6), s('bird', 4, -8), s('bird', -6, -2), s('bird', 34, -14), s('bird', -36, -38),
  s('pot', 24, 4), s('pot', 26, -6),
  s('bell', 0, -30), s('bell', 3, -33),
  s('lamp', 2, -34), s('lamp', -2, -34), s('lamp', 28, 8),
  s('boat', 8, 43),
  s('ice', 16, -2),
  s('boulder', -38, -36), s('boulder', -34, -40), s('boulder', -42, -32),
  s('well', -24, 2),
  s('kite', 12, -10),
  s('flower', -3, 8), s('flower', 3, -10), s('flower', 12, 12), s('flower', -12, -10),
  s('tree', 0, 0), s('tree', -30, 20), s('tree', 36, 20), s('tree', 40, -24),

  // Marupur, the desert city (cows are camels here, trees are palms, flowers bloom on cacti)
  s('villager', 104, -4), s('villager', 112, -14), s('villager', 98, -18), s('villager', 116, 6), s('villager', 92, 4),
  s('child', 102, 6), s('child', 108, -20),
  s('potter', 94, -16),
  s('priest', 114, 0),
  s('cow', 84, -14), s('cow', 120, 22),
  s('goat', 128, -16), s('goat', 130, -12),
  s('dog', 100, -8),
  s('bird', 96, 2), s('bird', 118, -18),
  s('pot', 92, -18), s('pot', 96, -20), s('pot', 112, 8),
  s('lamp', 116, -2), s('lamp', 116, -10),
  s('bell', 112, -4),
  s('well', 108, 2),
  s('boulder', 116, -34), s('boulder', 132, 6),
  s('flower', 86, -4), s('flower', 124, 2),
  s('kite', 104, 20),
  s('tree', 90, -1), s('tree', 100, -1), s('tree', 92, -10), s('tree', 99, -9),

  // Himgiri, the snow city (cows are yaks, trees are pines, the ice is a frozen fountain)
  s('villager', -86, -92), s('villager', -70, -94), s('villager', -62, -100), s('villager', -92, -84),
  s('child', -80, -88), s('child', -72, -80),
  s('priest', -84, -112), s('priest', -72, -112), s('priest', -78, -110),
  s('cow', -98, -96), s('cow', -58, -84),
  s('goat', -106, -86), s('goat', -54, -102),
  s('dog', -74, -92),
  s('bird', -66, -116),
  s('bell', -82, -114), s('bell', -74, -114),
  s('lamp', -86, -116), s('lamp', -70, -116),
  s('ice', -78, -92),
  s('pot', -64, -90),
  s('boulder', -104, -78), s('boulder', -50, -112),
  s('flower', -88, -100), s('flower', -66, -96),
  s('tree', -88, -96), s('tree', -60, -96), s('tree', -84, -80), s('tree', -64, -114), s('tree', -104, -100),
];

/** Distance to the nearest road. */
export function roadDistance(x: number, z: number): number {
  let best = Infinity;
  for (let i = 0; i < ROADS.length; i++) {
    const [x0, z0, x1, z1] = ROADS[i];
    const dx = x1 - x0;
    const dz = z1 - z0;
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
    const d = Math.hypot(x - (x0 + dx * t), z - (z0 + dz * t));
    if (d < best) best = d;
  }
  return best;
}

/** Walking speed underfoot: deep sand and snow drag at your feet, roads never do. */
export function groundSpeedAt(x: number, z: number): number {
  if (roadDistance(x, z) < 1.3) return 1;
  const t = terrainAt(x, z);
  return t === 'desert' ? 0.82 : t === 'snow' ? 0.85 : 1;
}
