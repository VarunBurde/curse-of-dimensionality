import { describe, expect, it } from 'vitest';
import { placeLabels, towards } from '../src/core/world/Chart';

describe('the map', () => {
  it('never prints one name over another, and always prints the one asked for', () => {
    const at = (text: string, x: number, rank: number) => ({ text, x, y: 100, gap: 10, wide: 120, rank }),
      crowd = [at('a', 100, 2), at('b', 110, 2), at('c', 120, 2), at('d', 105, 2), at('e', 115, 2), at('f', 108, 2), at('asked', 112, 0)],
      out = placeLabels(crowd, 16, 900);
    expect(out[0].text).toBe('asked');
    for (const p of out) for (const q of out) if (p !== q) expect(Math.abs(p.x - q.x) >= 120 || Math.abs(p.y - q.y) >= 16).toBe(true);
    expect(placeLabels([at('a', 100, 0), at('b', 100, 0), at('c', 100, 0), at('d', 100, 0), at('e', 100, 0)], 16, 900)).toHaveLength(5);
  });
  it('steps to the place that lies that way', () => {
    const places = [{ x: 50, z: 0 }, { x: 0, z: -40 }, { x: -30, z: 5 }];
    expect(towards(places, { x: 0, z: 0 }, 1, 0)).toBe(0);
    expect(towards(places, { x: 0, z: 0 }, 0, -1)).toBe(1);
    expect(towards(places, { x: 0, z: 0 }, 0, 1)).toBe(-1);
  });
});
