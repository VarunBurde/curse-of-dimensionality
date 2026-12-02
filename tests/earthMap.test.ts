import { describe, it, expect } from 'vitest';
import { EARTH_R, HERO_START, MANGO, RIVER, LANDMARKS, SPAWNS, SOLIDS, isWater, inBounds } from '../src/earth/EarthMap';
import type { ThingKind } from '../src/earth/EarthThing';

const KINDS: ThingKind[] = ['tara', 'child', 'villager', 'potter', 'priest', 'fisherman', 'cow', 'goat', 'dog', 'bird', 'pot', 'bell', 'lamp', 'boat', 'ice', 'boulder', 'well', 'kite', 'flower', 'tree'];
const LIVING: ThingKind[] = ['tara', 'child', 'villager', 'potter', 'priest', 'fisherman', 'cow', 'goat', 'dog', 'bird'];

describe('EarthMap', () => {
  it('water at the river centre, not at the mango', () => {
    expect(isWater(0, (RIVER.zFrom + RIVER.zTo) / 2)).toBe(true);
    expect(isWater(MANGO.x, MANGO.z)).toBe(false);
  });
  it('landmarks are on dry land in bounds', () => {
    expect(LANDMARKS.length).toBe(6);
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
    expect(SPAWNS.filter((s) => LIVING.includes(s.kind)).length).toBeLessThanOrEqual(30);
    expect(SOLIDS.length).toBeGreaterThan(0);
  });
  it('hero starts dry and clear of solids; spawns are dry except the boat', () => {
    expect(isWater(HERO_START.x, HERO_START.z)).toBe(false);
    for (const o of SOLIDS) expect(Math.hypot(HERO_START.x - o.x, HERO_START.z - o.z)).toBeGreaterThan(o.r);
    for (const sp of SPAWNS) if (sp.kind !== 'boat') expect(isWater(sp.at.x, sp.at.z), sp.kind).toBe(false);
  });
});
