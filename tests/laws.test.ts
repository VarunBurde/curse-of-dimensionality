import { describe, expect, it } from 'vitest';
import {
  KISSING,
  ballVolume,
  cornerBallRadius,
  cross,
  cubeFaces,
  crossExists,
  loopsCanHold,
  orbitsStable,
  rotationPlanes,
  shellFraction,
  walkReturn,
} from '../src/core/expedition/Laws';

const dot = (a: number[], b: number[]) => a.reduce((s, v, i) => s + v * b[i], 0);

describe('The laws of n-dimensional space', () => {
  it('unit ball volumes match π^(n/2)/Γ(n/2+1) and peak in 5D', () => {
    expect(ballVolume(2)).toBeCloseTo(Math.PI, 10);
    expect(ballVolume(3)).toBeCloseTo((4 / 3) * Math.PI, 10);
    expect(ballVolume(5)).toBeCloseTo((8 * Math.PI ** 2) / 15, 10);
    const v = Array.from({ length: 12 }, (_, n) => ballVolume(n));
    expect(v.indexOf(Math.max(...v))).toBe(5);
  });

  it('puts almost all of a 9D ball near its skin', () => {
    expect(shellFraction(9, 0.25)).toBeGreaterThan(0.92);
    expect(shellFraction(2, 0.25)).toBeLessThan(0.44);
  });

  it('counts hypercube faces and rotation planes', () => {
    expect(cubeFaces(3, 0)).toBe(8);
    expect(cubeFaces(3, 2)).toBe(6);
    expect(cubeFaces(4, 3)).toBe(8); // a tesseract has 8 cubic cells
    expect(cubeFaces(4, 1)).toBe(32);
    expect(rotationPlanes(4)).toBe(6);
  });

  it('allows a cross product only in 3D and 7D, and the 7D one is perpendicular with |a×b| = |a||b|', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].filter(crossExists)).toEqual([3, 7]);
    expect(cross([1, 0, 0], [0, 1, 0])).toEqual([0, 0, 1]);
    const rnd = (seed: number) => Array.from({ length: 7 }, (_, i) => Math.sin(seed * 13.1 + i * 7.7));
    for (let s = 1; s < 6; s++) {
      const a = rnd(s),
        b = rnd(s + 40),
        c = cross(a, b);
      expect(dot(c, a)).toBeCloseTo(0, 9);
      expect(dot(c, b)).toBeCloseTo(0, 9);
      expect(dot(c, c)).toBeCloseTo(dot(a, a) * dot(b, b) - dot(a, b) ** 2, 9);
    }
    expect(() => cross([1, 0, 0, 0], [0, 1, 0, 0])).toThrow();
  });

  it('keeps orbits stable and snares holding only where the maths allows', () => {
    expect([1, 2, 3, 4, 5].filter(orbitsStable)).toEqual([2, 3]);
    expect([1, 2, 3, 4, 5].filter(loopsCanHold)).toEqual([2, 3]);
  });

  it('knows at least 604 balls can touch one in 11D', () => {
    expect(KISSING[11]).toEqual({ value: 604, exact: false });
  });

  it('lets the middle ball poke out of its box from 10D on', () => {
    expect(cornerBallRadius(9)).toBeCloseTo(2, 10);
    expect(cornerBallRadius(10)).toBeGreaterThan(2);
  });

  it('reproduces Pólya’s return probabilities (Montroll 1956)', () => {
    expect(walkReturn(2)).toBe(1);
    expect(walkReturn(3)).toBeCloseTo(0.3405, 3);
    expect(walkReturn(4)).toBeCloseTo(0.1932, 3);
    expect(walkReturn(5)).toBeCloseTo(0.1352, 3);
  });
});
