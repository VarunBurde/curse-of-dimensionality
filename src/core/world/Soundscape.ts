import { SEA, ground, terrainAt, within, TOWNS } from './Land';
import { countryAt } from './Countries';
import type { Weather } from './Weather';
import type { Rally } from './Rally';

/** The car's controls and wheel contact change faster than the terrain is sampled. */
export interface CarSound {
  readonly speed: number;
  readonly grounded: boolean;
  readonly pull: number;
  readonly rush: number;
  readonly rally: Readonly<Pick<Rally, 'brake' | 'reverse' | 'slip' | 'steer' | 'grip'>>;
}

/** Levels at the listener, each 0–1, plus live references to the weather and vehicle. */
export interface Scape {
  wind: number;
  sea: number;
  birds: number;
  crickets: number;
  crowd: number;
  fight: number;
  /** Someone is speaking: everything else makes room. */
  hush: boolean;
  night: number;
  weather?: Readonly<Weather>;
  car?: CarSound;
}
const ramp = (a: number, b: number, v: number): number => Math.max(0, Math.min(1, (v - a) / (b - a)));
/** 0 by day, 1 by night; `h` is the hour as a share of the day, and matches the sky (`HOURS` in WorldView). */
export const nightAt = (h: number): number => ramp(0.56, 0.66, h) * (1 - ramp(0.88, 0.95, h));

/** `rush`: how fast the air goes past, in m/s. `woken`: whether the lost city has its people back. */
export function scapeAt(x: number, y: number, z: number, h: number, rush: number, woken: boolean): Scape {
  const night = nightAt(h),
    land = terrainAt(x, z),
    high = ramp(4, 60, y),
    open = { wind: 0.5, high: 0.45, snow: 0.45, desert: 0.35, ash: 0.4 }[land as string] ?? 0.16,
    green = ['desert', 'snow', 'ash'].includes(land) ? 0 : 1 - high,
    { land: country, much } = countryAt(x, z);
  // the nearest water, looking eight ways
  let sea = ground(x, z) < SEA ? 1 : 0;
  for (const [r, loud] of [[8, 0.8], [20, 0.5], [40, 0.25]])
    for (let i = 0; i < 8 && sea < loud; i++) if (ground(x + Math.cos(i * 0.785) * r, z + Math.sin(i * 0.785) * r) < SEA) sea = loud;
  let crowd = 0;
  TOWNS.forEach((t, i) => (i < 7 || woken) && (crowd = Math.max(crowd, within({ ...t, r: t.r * 0.4 }, x, z, t.r * 0.7))));
  return {
    wind: Math.min(1, open + 0.4 * high + ramp(8, 34, rush) * 0.6),
    sea: sea * (1 - high),
    birds: green * (1 - night) * Math.min(1, 0.45 + 0.35 * (country ? much * country.wood : 0)),
    crickets: green * night,
    crowd: crowd * (1 - high) * (1 - 0.8 * night),
    fight: 0,
    hush: false,
    night,
  };
}
