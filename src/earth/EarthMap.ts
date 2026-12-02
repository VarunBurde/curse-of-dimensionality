import type { P } from './SiddhiEvent';
import type { ThingKind } from './EarthThing';

// +x east, -z north. The mango tree is the centre; the hero starts 5 units south of it.
export const EARTH_R = 70;
export const MANGO: P = { x: 0, z: 0 };
export const HERO_START: P = { x: 0, z: 5 };
export const RIVER = { zFrom: 40, zTo: 47 };

export const LANDMARKS: { tag: number; label: string; at: P }[] = [
  { tag: 0, label: 'mango tree', at: MANGO },
  { tag: 1, label: 'market', at: { x: 26, z: 0 } },
  { tag: 2, label: 'temple', at: { x: 0, z: -32 } },
  { tag: 3, label: 'ghat', at: { x: 4, z: 37 } },
  { tag: 4, label: 'well', at: { x: -24, z: 2 } },
  { tag: 5, label: 'hill', at: { x: -38, z: -36 } },
];

export function inBounds(x: number, z: number): boolean {
  return x * x + z * z <= EARTH_R * EARTH_R;
}

export function isWater(x: number, z: number): boolean {
  return inBounds(x, z) && z >= RIVER.zFrom && z <= RIVER.zTo;
}

/** Round mud-and-thatch houses on the outskirts. */
export const HOUSES: [number, number][] = [[-52, 12], [-54, -8], [52, -14], [54, 6], [-14, -54], [22, -52], [-48, 28], [46, 26]];
/** Market stalls along the lane. */
export const STALLS: [number, number][] = [[26, -3], [33, -3], [37, 3], [33, 3]];

export const SOLIDS: { x: number; z: number; r: number }[] = [
  { x: 0, z: 0, r: 1.4 }, // mango trunk
  { x: -24, z: 2, r: 1.5 }, // well
  { x: 30, z: -6, r: 1.6 }, { x: 40, z: -6, r: 1.6 }, { x: 30, z: 6, r: 1.6 }, { x: 40, z: 6, r: 1.6 }, // market house corners
  { x: -6, z: -36, r: 1.6 }, { x: 6, z: -36, r: 1.6 }, { x: -6, z: -28, r: 1.6 }, { x: 6, z: -28, r: 1.6 }, // temple corners
  { x: -38, z: -36, r: 2 }, { x: -34, z: -40, r: 1.6 }, { x: -42, z: -32, r: 1.6 }, // hill boulders
  ...HOUSES.map(([x, z]) => ({ x, z, r: 2.6 })),
  ...STALLS.map(([x, z]) => ({ x, z, r: 1.3 })),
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
];
