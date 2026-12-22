import { describe, expect, it } from 'vitest';
import { DOORS, PULL_ROUNDS, SHAPES10, SMALL, STONES, TURNS_MAX, answers, families, familiesOf, growth, pullHeight, sameSong } from '../src/core/TenDirections';

describe('10D rules', () => {
  it('each pair of hidden directions makes a halving sixteen, then sixty-four, then 256 times stronger', () => {
    PULL_ROUNDS.forEach((changes, r) => {
      expect(changes).toHaveLength(3);
      expect(growth(r, 1)).toBe(4);
      expect(changes.map((c) => growth(r, c))).toEqual([16, 64, 256]);
      expect(changes.map((c) => growth(r, c - 1))).toEqual([4, 16, 64]);
      expect(changes[2]).toBeLessThan(STONES);
      expect(pullHeight(r, STONES - 1)).toBeLessThanOrEqual(44);
    });
  });
  it('the small circle sings the big one’s song only with travel and winding swapped', () => {
    for (const d of DOORS) {
      const fits = [];
      for (const k of SMALL) for (let n = 0; n <= TURNS_MAX; n++) for (let w = 0; w <= TURNS_MAX; w++) if (sameSong(d, { r: 1 / k, n, w })) fits.push([k, n, w]);
      expect(fits).toEqual([[d.r, d.w, d.n]]);
    }
  });
  it('a held string rests only in whole waves', () => {
    expect(answers(2)).toBe(1);
    expect(answers(2.5)).toBeLessThan(0.1);
  });
  it('the quintic would give a hundred families, and only ±6 gives three', () => {
    expect(families(-200)).toBe(100);
    expect(SHAPES10.flatMap((s, i) => s.folds.map((_, f) => familiesOf(i, f)))).toEqual([100, 20, 4, 81, 27, 9, 9, 3]);
    expect(families(6)).toBe(3);
    expect(families(-6)).toBe(3);
  });
});
