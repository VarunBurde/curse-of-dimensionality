import { describe, it, expect } from 'vitest';
import { CITIES, DESERT, EARTH_R, HERO_START, MANGO, RIVER, LANDMARKS, ROADS, SNOW, SPAWNS, SOLIDS, groundSpeedAt, isWater, inBounds, roadDistance, terrainAt } from '../src/earth/EarthMap';
import type { ThingKind } from '../src/earth/EarthThing';

const KINDS: ThingKind[] = ['tara', 'child', 'villager', 'potter', 'priest', 'fisherman', 'cow', 'goat', 'dog', 'bird', 'pot', 'bell', 'lamp', 'boat', 'ice', 'boulder', 'well', 'kite', 'flower', 'tree'];
const LIVING: ThingKind[] = ['tara', 'child', 'villager', 'potter', 'priest', 'fisherman', 'cow', 'goat', 'dog', 'bird'];

describe('EarthMap', () => {
  it('water at the river centre, not at the mango', () => {
    expect(isWater(0, (RIVER.zFrom + RIVER.zTo) / 2)).toBe(true);
    expect(isWater(MANGO.x, MANGO.z)).toBe(false);
  });
  it('landmarks are on dry land in bounds', () => {
    expect(LANDMARKS.length).toBe(8);
    for (const l of LANDMARKS) {
      expect(inBounds(l.at.x, l.at.z)).toBe(true);
      expect(isWater(l.at.x, l.at.z)).toBe(false);
    }
  });
  it('bounds follow EARTH_R', () => {
    expect(inBounds(EARTH_R + 1, 0)).toBe(false);
  });
  it('spawns cover every kind, at most 30 living', () => {
    const have = new Set(SPAWNS.map((s) => s.kind));
    for (const k of KINDS) expect(have.has(k)).toBe(true);
    // only things near the hero animate (Earth's LIVE_R), so the cap is per place, not for the whole land
    for (const c of CITIES) {
      const near = SPAWNS.filter((s) => LIVING.includes(s.kind) && Math.hypot(s.at.x - c.at.x, s.at.z - c.at.z) < 70);
      expect(near.length, c.name).toBeLessThanOrEqual(30);
    }
    expect(SOLIDS.length).toBeGreaterThan(0);
  });
  it('hero starts dry and clear of solids; spawns are dry except the boat', () => {
    expect(isWater(HERO_START.x, HERO_START.z)).toBe(false);
    for (const o of SOLIDS) expect(Math.hypot(HERO_START.x - o.x, HERO_START.z - o.z)).toBeGreaterThan(o.r);
    for (const sp of SPAWNS) if (sp.kind !== 'boat') expect(isWater(sp.at.x, sp.at.z), sp.kind).toBe(false);
  });
  it('three terrains: the village, the desert city and the snow city', () => {
    expect(terrainAt(MANGO.x, MANGO.z)).toBe('village');
    expect(terrainAt(DESERT.at.x, DESERT.at.z)).toBe('desert');
    expect(terrainAt(SNOW.at.x, SNOW.at.z)).toBe('snow');
    // each city keeps its own look all the way in, and the land between stays the village's
    for (const c of [DESERT, SNOW]) expect(terrainAt(c.at.x + c.r * 0.9, c.at.z)).toBe(c.terrain);
    expect(terrainAt(55, -3)).toBe('village');
  });
  it('both cities sit inside the land, apart from the village and each other', () => {
    for (const c of [DESERT, SNOW]) {
      expect(Math.hypot(c.at.x, c.at.z) + c.r).toBeLessThan(EARTH_R);
      expect(Math.hypot(c.at.x, c.at.z)).toBeGreaterThan(90);
    }
    expect(Math.hypot(DESERT.at.x - SNOW.at.x, DESERT.at.z - SNOW.at.z)).toBeGreaterThan(DESERT.r + SNOW.r);
  });
  it('a road runs from the village into each city', () => {
    for (const c of [DESERT, SNOW]) {
      // walk the straight line out from the market or hill: some road is always close by
      const from = c === DESERT ? { x: 40, z: 0 } : { x: -38, z: -36 };
      for (let u = 0; u <= 1; u += 0.05) {
        const x = from.x + (c.at.x - from.x) * u;
        const z = from.z + (c.at.z - from.z) * u;
        expect(roadDistance(x, z), `${c.name} at ${u.toFixed(2)}`).toBeLessThan(9);
      }
    }
    for (const [x0, z0, x1, z1] of ROADS) {
      expect(inBounds(x0, z0) && inBounds(x1, z1)).toBe(true);
    }
  });
  it('sand and snow slow you off the road; roads and the village never do', () => {
    expect(groundSpeedAt(DESERT.at.x + 6, DESERT.at.z + 30)).toBeLessThan(1);
    expect(groundSpeedAt(SNOW.at.x - 14, SNOW.at.z + 14)).toBeLessThan(1);
    expect(groundSpeedAt(105, 0)).toBe(1); // Marupur's main street
    expect(groundSpeedAt(10, 20)).toBe(1);
  });
  it('no spawn stands inside a solid, except the solid things themselves', () => {
    for (const sp of SPAWNS) {
      if (sp.kind === 'boulder' || sp.kind === 'well' || (sp.kind === 'tree' && sp.at.x === MANGO.x && sp.at.z === MANGO.z)) continue;
      for (const o of SOLIDS) expect(Math.hypot(sp.at.x - o.x, sp.at.z - o.z), `${sp.kind} at ${sp.at.x},${sp.at.z}`).toBeGreaterThan(o.r + 0.3);
    }
  });
});
