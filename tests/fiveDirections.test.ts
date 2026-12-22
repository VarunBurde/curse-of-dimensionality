import { describe, expect, it } from 'vitest';
import {
  BELLS, DARK_EDGES, LANTERN_RADIUS, ROD_START, STONES, STREAM, bellHit, cellSolid, crossEdges, crossable, cubeEdges, cubeWalk,
  lanternAt, neighbours, orbitStep, rodAt, rodReady, shadowLength, simplexEdges, sliceRadius, slideHidden, standingOn, turn5,
  type Dir5,
} from '../src/core/FiveDirections';

describe('five directions: the rules are true, and every puzzle can be solved', () => {
  it('slices exactly', () => {
    expect(sliceRadius(1.5, 0, 0)).toBeCloseTo(1.5);
    expect(sliceRadius(5, 3, 0)).toBeCloseTo(4);
    expect(sliceRadius(1, 1, 1)).toBe(0);
  });

  it('a turn keeps length and changes only its own two axes', () => {
    const d: Dir5 = [0.6, 0, 0, 0.8, 0];
    turn5(d, 0, 3, -Math.atan2(0.8, 0.6));
    expect(Math.hypot(...d)).toBeCloseTo(1);
    expect(shadowLength(d, 5)).toBeCloseTo(5);
    expect(d[4]).toBe(0);
  });

  it('clamps the hidden position and never slides you into a wall', () => {
    const h = { w: 0.9, v: 0.5 };
    slideHidden(h, 0.5, 0, () => false);
    expect(h.w).toBe(1);
    slideHidden(h, 0, -0.4, (n) => cellSolid(n.v));
    expect(h.v).toBe(0.5);
  });

  it('only V opens a cell', () => {
    expect(cellSolid(0)).toBe(true);
    expect(cellSolid(0.31)).toBe(false);
  });

  it('the stream can be crossed, but not with the fourth direction alone', () => {
    expect(crossable(STONES, STREAM)).toBe(true);
    expect(crossable(STONES, STREAM, 0)).toBe(false);
  });

  it('you stand on a stone only while its slice is big enough', () => {
    const s = STONES[1];
    expect(standingOn(STONES, s.x, s.z, { w: s.w, v: s.v })).toBe(1);
    expect(standingOn(STONES, STONES[0].x, STONES[0].z, { w: 1, v: 1 })).toBe(-1);
  });

  it('the rod keeps its length, and needs every turn undone', () => {
    const { w, v, side } = ROD_START, d: Dir5 = [0, 0, 0, 0, 0];
    for (const turns of [[w, v, side], [w, v, 0], [w, 0, 0], [0, v, 0], [0, 0, side]] as const) {
      rodAt(turns[0], turns[1], turns[2], d);
      expect(Math.hypot(...d)).toBeCloseTo(1);
      expect(rodReady(d)).toBe(false);
    }
    expect(rodReady(rodAt(0, 0, 0, d))).toBe(true);
    expect(rodReady(rodAt(0.05, -0.05, 0.02, d))).toBe(true); // a steady hand is enough
    expect(shadowLength(rodAt(w, v, 0, d), 1)).toBeLessThan(0.5);
  });

  it('each bell answers exactly one number of turns', () => {
    const hits = [-2, -1, 0, 1, 2].map(bellHit);
    for (let b = 0; b < BELLS.length; b++) expect(hits.filter((h) => h === b)).toHaveLength(1);
  });

  it('a lantern bends by 1/turns', () => {
    const p = { x: 0, z: 0 };
    lanternAt(2, (Math.PI * LANTERN_RADIUS) / 2, p); // half a circle of radius R/2
    expect(Math.abs(p.x)).toBeCloseTo(LANTERN_RADIUS);
    lanternAt(0, 3, p);
    expect(p.x).toBe(0);
  });

  it('a nudged orbit stays in three dimensions and fails in five', () => {
    const range = (power: number, dt: number) => {
      const o = { x: 1, y: 0, vx: 0, vy: 1.001 };
      let lo = 1, hi = 1;
      for (let s = 0; s < 4 * Math.PI; s += dt) {
        orbitStep(o, power, dt, 0);
        const r = Math.hypot(o.x, o.y);
        lo = Math.min(lo, r);
        hi = Math.max(hi, r);
      }
      return hi - lo;
    };
    expect(range(2, 1 / 60)).toBeLessThan(0.02);
    expect(range(4, 1 / 60)).toBeGreaterThan(0.5);
  });

  it('small early nudges hold the five-dimensional orbit', () => {
    const o = { x: 1, y: 0, vx: 0, vy: 1.01 };
    for (let s = 0; s < 4 * Math.PI; s += 1 / 60) {
      const r = Math.hypot(o.x, o.y), out = (o.x * o.vx + o.y * o.vy) / r, lean = r - 1 + out;
      orbitStep(o, 4, 1 / 60, Math.abs(lean) < 0.03 ? 0 : -0.45 * Math.sign(lean));
    }
    expect(Math.abs(Math.hypot(o.x, o.y) - 1)).toBeLessThan(0.3);
  });

  it('a long pause does not throw the moon', () => {
    const o = { x: 1, y: 0, vx: 0, vy: 1 };
    orbitStep(o, 2, 5, 0);
    expect(Math.hypot(o.x, o.y)).toBeCloseTo(1, 1);
  });

  it('counts the regular shapes and their neighbours', () => {
    expect([cubeEdges(5).length, simplexEdges(5).length, crossEdges(5).length]).toEqual([80, 15, 40]);
    expect([cubeEdges(5), simplexEdges(5), crossEdges(5)].map((e) => neighbours(e, 0).length)).toEqual([5, 5, 8]);
  });

  it('the corner walk is a detour, and possible', () => {
    expect(cubeWalk([])).toBe(5);
    expect(cubeWalk(DARK_EDGES)).toBe(7);
  });
});
