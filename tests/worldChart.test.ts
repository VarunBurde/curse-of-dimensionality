import { describe, expect, it } from 'vitest';
import { holding, lens, placeLabels, rim, towards, turns, wayside } from '../src/core/world/Chart';
import { HALF, SPAN, gap } from '../src/core/world/Globe';

describe('the map', () => {
  it('never prints one name over another, and always prints the one asked for', () => {
    const at = (text: string, x: number, rank: number) => ({ text, x, y: 100, gap: 10, wide: 120, rank }),
      crowd = [at('a', 100, 2), at('b', 110, 2), at('c', 120, 2), at('d', 105, 2), at('e', 115, 2), at('f', 108, 2), at('asked', 112, 0)],
      out = placeLabels(crowd, 16, 900);
    expect(out[0].text).toBe('asked');
    for (const p of out) for (const q of out) if (p !== q) expect(Math.abs(p.x - q.x) >= 120 || Math.abs(p.y - q.y) >= 16).toBe(true);
    expect(placeLabels([at('a', 100, 0), at('b', 100, 0), at('c', 100, 0), at('d', 100, 0), at('e', 100, 0)], 16, 900)).toHaveLength(5);
  });
  it('keeps names off the marks, and always off whoever holds the map', () => {
    const at = (rank: number) => [{ text: 'a', x: 200, y: 100, gap: 10, wide: 60, rank }],
      above = { x: 200, y: 82, r: 6 },
      round = [above, { x: 200, y: 118, r: 6 }, { x: 240, y: 100, r: 6 }, { x: 160, y: 100, r: 6 }];
    expect(placeLabels(at(7), 16, 900)[0].y).toBe(82);
    expect(placeLabels(at(7), 16, 900, [above])[0].y).toBe(118);
    // no room at all: a lesser name goes, a town's is printed over a mark
    expect(placeLabels(at(7), 16, 900, round)).toEqual([]);
    expect(placeLabels(at(3), 16, 900, round)[0].y).toBe(82);
    for (const rank of [0, 3, 7]) expect(placeLabels(at(rank), 16, 900, [], above)[0].y).toBe(118);
    expect(placeLabels(at(0), 16, 900, round, above)[0].y).toBe(118);
  });
  it('opens on just what is to be seen', () => {
    const see = holding([{ x: -100, z: 0 }, { x: 300, z: 50 }, { x: 0, z: -50 }], 800, 300);
    expect(see).toEqual({ x: 100, z: 0, k: 2 });
    expect(holding([{ x: 5, z: 6 }], 800, 300)).toEqual({ x: 5, z: 6, k: Infinity });
  });
  it('steps to the place that lies that way', () => {
    const places = [{ x: 50, z: 0 }, { x: 0, z: -40 }, { x: -30, z: 5 }];
    expect(towards(places, { x: 0, z: 0 }, 1, 0)).toBe(0);
    expect(towards(places, { x: 0, z: 0 }, 0, -1)).toBe(1);
    expect(towards(places, { x: 0, z: 0 }, 0, 1)).toBe(-1);
  });
});

describe('the map of a world that goes all the way round', () => {
  it('steps over the seam to what is just beyond it', () => {
    const places = [{ x: -HALF + 60, z: 0 }, { x: 0, z: 0 }];
    expect(towards(places, { x: HALF - 60, z: 0 }, 1, 0)).toBe(0);
    expect(towards(places, { x: HALF - 60, z: 0 }, -1, 0)).toBe(1);
  });
  it('lays just so many worlds side by side as the window shows', () => {
    expect(turns(0, 100)).toEqual([0, 0]);
    expect(turns(HALF - 50, 100)).toEqual([0, 1]);
    expect(turns(-HALF, 100)).toEqual([-1, 0]);
    expect(turns(0, HALF)).toEqual([0, 0]);
    expect(turns(0, SPAN)).toEqual([-1, 1]);
    for (let mid = -HALF; mid < HALF; mid += 37) for (const half of [80, 600, 3100]) {
      const [a, b] = turns(mid, half);
      expect(a * SPAN - HALF).toBeLessThanOrEqual(mid - half);
      expect(b * SPAN + HALF).toBeGreaterThanOrEqual(mid + half);
      expect(b - a).toBeLessThanOrEqual(Math.ceil((2 * half) / SPAN));
    }
  });
  it('keeps a friend past the edge on the rim, in the direction of the short way', () => {
    const me = HALF - 20, friend = -HALF + 480,
      to = rim(gap(me, friend), 0, 85);
    expect(to).toMatchObject({ y: 0, out: true });
    expect(to.x).toBeCloseTo(85);
    expect(to.turn).toBeCloseTo(Math.PI / 2);
    expect(rim(0, -300, 85)).toMatchObject({ x: 0, turn: 0, out: true });
    expect(rim(30, 40, 85)).toMatchObject({ x: 30, y: 40, out: false });
    const corner = rim(400, 300, 100, 60);
    expect(corner.x).toBeCloseTo(80);
    expect(corner.y).toBeCloseTo(60);
  });
  it('shows further ahead the faster you go, and never less than before', () => {
    expect(lens(0)).toBe(170);
    expect(lens(14)).toBe(170);
    for (let v = 0; v < 220; v += 5) expect(lens(v + 5)).toBeGreaterThanOrEqual(lens(v));
    // at 650 km/h a friend 450 m off is on it
    expect(lens(650 / 3.6) / 2).toBeGreaterThan(450);
  });
  it('sets you down beside the road on level, dry, open ground, over the seam if that is nearest', () => {
    // a road along the seam; the sea to one side of it
    const road = (x: number) => Math.abs(gap(HALF, x)),
      land = { road, high: (x: number) => (gap(HALF, x) > 0 ? 3 : -5), clear: (_x: number, z: number) => Math.abs(z) > 10, sea: -1.2, lane: 9 },
      at = wayside({ x: HALF - 30, z: 0 }, land);
    expect(at.x).toBeLessThan(-HALF + 25);
    expect(road(at.x)).toBeGreaterThan(9);
    expect(Math.abs(at.z)).toBeGreaterThan(10);
    // nowhere at all: the place itself
    expect(wayside({ x: 5, z: 6 }, { ...land, high: () => -9 })).toEqual({ x: 5, z: 6 });
  });
});
