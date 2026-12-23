import { describe, expect, it } from 'vitest';
import { nightAt, scapeAt } from '../src/core/world/Soundscape';
import { TOWNS, ground } from '../src/core/world/Land';

const at = (x: number, z: number, h = 0.2, up = 0, rush = 0, woken = false) => scapeAt(x, ground(x, z) + up, z, h, rush, woken);

describe('What the open world sounds like', () => {
  it('has birds and voices in the village by day, crickets by night', () => {
    const day = at(0, 0),
      night = at(0, 0, 0.75);
    expect(day.birds).toBeGreaterThan(0.3);
    expect(day.crickets).toBe(0);
    expect(day.crowd).toBeGreaterThan(night.crowd);
    expect(night.birds).toBe(0);
    expect(night.crickets).toBeGreaterThan(0.5);
  });
  it('changes with the land: no birds in desert or snow, waves by the sea', () => {
    for (const t of [1, 2]) expect(at(TOWNS[t].x, TOWNS[t].z).birds).toBe(0);
    expect(at(600, 0).sea).toBeGreaterThan(0.7);
    expect(at(0, 0).sea).toBe(0);
  });
  it('blows harder up high and at speed', () => {
    expect(at(0, 0, 0.2, 60).wind).toBeGreaterThan(at(0, 0).wind);
    expect(at(0, 0, 0.2, 0, 32).wind).toBeGreaterThan(at(0, 0).wind);
  });
  it('is silent of people in the forgotten city until it is remembered', () => {
    expect(at(TOWNS[7].x, TOWNS[7].z).crowd).toBe(0);
    expect(at(TOWNS[7].x, TOWNS[7].z, 0.2, 0, 0, true).crowd).toBeGreaterThan(0.5);
  });
  it('stays between 0 and 1 everywhere, at every hour', () => {
    for (let i = 0; i < 400; i++) {
      const s = at(Math.sin(i * 12.9) * 620, Math.sin(i * 78.2) * 620, (i % 24) / 24, i % 70, i % 50);
      for (const v of [s.wind, s.sea, s.birds, s.crickets, s.crowd]) (expect(v).toBeGreaterThanOrEqual(0), expect(v).toBeLessThanOrEqual(1));
    }
    expect(nightAt(0.75)).toBe(1);
  });
});
