import { describe, expect, it } from 'vitest';
import { advance, leaves, lineUp, PUSHES, pushNeeded, strike } from '../src/core/OneDirections';

describe('1D rules', () => {
  it('equal beads: as many leave the far end as went in, from both ends at once', () => {
    for (let l = 0; l <= 3; l++) for (let r = 0; r <= 3; r++) expect(leaves([1, 1, 1, 1, 1], l, r)).toEqual({ left: r, right: l });
  });
  it('momentum and energy are the same before and after, heavy bead or not', () => {
    for (const { row } of PUSHES) {
      const b = lineUp(row, 3, 1);
      strike(b, 3, 1);
      const sum = (f: (v: number) => number) => b.reduce((s, q) => s + q.m * f(q.v), 0);
      const p = sum((v) => v), e = sum((v) => v * v);
      for (let i = 0; i < 400; i++) advance(b, 0.05);
      expect(sum((v) => v)).toBeCloseTo(p, 6);
      expect(sum((v) => v * v)).toBeCloseTo(e, 6);
      for (let i = 1; i < b.length; i++) expect(b[i].x - b[i - 1].x).toBeGreaterThan(0.599); // nothing passed anything
    }
  });
  it('every round can be done with up to three beads a side, and not by striking with nothing', () => {
    for (const { row, left, right } of PUSHES) {
      let ways = 0;
      for (let l = 0; l <= 3; l++) for (let r = 0; r <= 3; r++) {
        const o = leaves(row, l, r);
        if (o.left === left && o.right === right) ways++;
      }
      expect(ways).toBeGreaterThan(0);
      expect(ways).toBeLessThan(4);
      expect(left + right).toBeGreaterThan(0);
    }
  });
  it('the heavy bead sends part of a push back', () => {
    expect(leaves([1, 1, 3], 1, 0)).toEqual({ left: 1, right: 1 });
  });
  it('half the free length takes four times the push', () => {
    expect(pushNeeded([false, false])).toBeCloseTo(1);
    expect(pushNeeded([true, true])).toBeCloseTo(9);
    expect(pushNeeded([false, true])).toBeCloseTo(2.25);
  });
});
