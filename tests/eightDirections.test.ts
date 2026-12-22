import { describe, expect, it } from 'vitest';
import { ARROWS, FLOWER, JOURNEYS, MIRRORED, OLD_ANTI_BEING, mirrorsBetween, BALL, COLS, HOME_AT, MASSES, N_HIGH, N_LOW, OLD_ANTI, ROWS, cell, fate, fraction, homeRing, jamHeight, lifeOf, make, ringAt, rowOf, spare, touching, twinOf, warmth, type Pairs, type Side } from '../src/core/EightDirections';

/** Fewest pairs that reach the far shore, walking stone to stone. */
function crossing(sides: Side[], old = OLD_ANTI): Pairs | null {
  let layer: Pairs[] = [new Map()];
  for (let d = 0; d < 11 && layer.length; d++) {
    const next: Pairs[] = [], seen = new Set<string>();
    for (const p of layer) {
      const last = [...p.keys()].pop();
      for (let c = 0; c < COLS * ROWS; c++) {
        if (last === undefined ? rowOf(c) !== 0 : !touching(c, last)) continue;
        for (const s of sides) {
          if (make(p, c, s, old) !== 'ok') continue;
          const q = new Map(p).set(c, s), key = [...q].join();
          if (seen.has(key)) continue;
          seen.add(key);
          if (rowOf(c) === ROWS - 1) return q;
          next.push(q);
        }
      }
    }
    layer = next;
  }
  return null;
}

describe('8D rules', () => {
  it('the void can be crossed, but only by sending twins both ways', () => {
    const way = crossing([1, 2])!;
    expect(way.size).toBe(8);
    expect(crossing([1])).toBeNull();
    expect(crossing([2])).toBeNull();
    expect(crossing([1, 2], OLD_ANTI_BEING)!.size).toBeGreaterThanOrEqual(7);
    expect(crossing([1], OLD_ANTI_BEING)).toBeNull();
    expect(crossing([2], OLD_ANTI_BEING)).toBeNull();
    // Straight up the middle meets the old antimatter
    expect(OLD_ANTI.some((a) => touching(a, cell(3, 2)))).toBe(true);
  });
  it('matter and antimatter side by side flash, and a twin needs somewhere to land', () => {
    expect(make(new Map(), cell(3, 0), 1)).toBe('ok');
    expect(make(new Map(), cell(1, 0), 1)).toBe('no room');
    expect(make(new Map(), cell(4, 1), 1)).toBe('meets');
    expect(make(new Map([[cell(3, 0), 1 as Side]]), cell(1, 1), 2)).toBe('meets');
    expect(twinOf(cell(3, 0), 1)).toBe(cell(1, 0));
  });
  it('only stars between about 0.08 and 1.5 Suns both catch and last', () => {
    const good = MASSES.map((_, k) => k).filter((k) => fate(k) === 'star');
    expect(good).toEqual([3, 4, 5, 6, 7]);
    for (const k of good) expect(lifeOf(k)).toBeGreaterThan(4);
    expect(lifeOf(8)).toBeLessThan(1.1);
  });
  it('one ring in three gets Earth’s light, and which one depends on the star', () => {
    for (const k of Object.keys(HOME_AT).map(Number)) {
      expect([0, 1, 2].filter((i) => Math.abs(warmth(k, i) - 1) < 1e-9)).toEqual([homeRing(k)]);
      for (const i of [0, 1, 2]) expect(fraction(ringAt(k, i))).toMatch(/^\d+(\/\d+)?$/);
    }
    expect(new Set([3, 4, 5].map(homeRing)).size).toBe(3);
  });
  it('the second stack fits at eight directions and at no fewer, without a hair to spare', () => {
    for (let n = N_LOW; n < 8; n++) expect(jamHeight(n)).toBeGreaterThan(0.3);
    expect(spare(8)).toBeCloseTo(0, 12);
    expect(jamHeight(8)).toBe(0);
    expect(spare(N_HIGH)).toBeGreaterThan(0.05);
    expect(2 * BALL).toBeCloseTo(Math.SQRT2);
  });
  it('eight mirrors carry one arrow to all 240, which lie flat as eight rings of thirty', () => {
    expect(ARROWS).toHaveLength(240);
    const rings = new Map<string, number>();
    for (const [x, y] of FLOWER) rings.set(Math.hypot(x, y).toFixed(4), (rings.get(Math.hypot(x, y).toFixed(4)) ?? 0) + 1);
    expect([...rings.values()]).toEqual(Array(8).fill(30));
    MIRRORED.forEach((to, a) => to.forEach((b, m) => expect(MIRRORED[b][m]).toBe(a)));
  });
  it('every journey can be made, the last without a move to spare', () => {
    expect(JOURNEYS.map((j) => mirrorsBetween(j.from, j.to))).toEqual([2, 3, 5]);
    expect(JOURNEYS.map((j) => j.moves)).toEqual([3, 4, 5]);
  });
});
