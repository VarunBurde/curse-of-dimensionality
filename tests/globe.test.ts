import { describe, expect, it } from 'vitest';
import { HALF, SPAN, apart, beside, gap, wrap } from '../src/core/world/Globe';

describe('the way round the world', () => {
  it('brings every number home', () => {
    expect([wrap(0), wrap(HALF), wrap(-HALF), wrap(HALF - 1), wrap(3 * SPAN + 5), wrap(-SPAN - 7)]).toEqual([0, -HALF, -HALF, HALF - 1, 5, -7]);
  });
  it('goes the short way over the seam', () => {
    expect(gap(HALF - 10, -HALF + 10)).toBe(20);
    expect(gap(-HALF + 10, HALF - 10)).toBe(-20);
    expect(beside(-HALF + 10, HALF - 10)).toBe(HALF + 10);
    expect(apart(HALF - 3, HALF - 4, -HALF, -HALF)).toBe(5);
  });
});
