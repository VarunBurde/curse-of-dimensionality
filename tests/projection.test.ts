import { describe, expect, it } from 'vitest';
import { DIMENSIONS, dimensionInfo } from '../src/core/DimensionGuide';
import { project4DTo3D, perspectiveScale4D } from '../src/core/mathND';
import { castOnPage, FLATLAND, tiltLight } from '../src/core/Projection';
import { blockedKeys, jobsFor } from '../src/core/Roles';
import { STAGE_CATALOG } from '../src/core/types';

describe('Ajita’s shadows', () => {
  it('reaches both the ring and the socket from the gold star without walking', () => {
    for (const sign of [-1, 1]) {
      const light = tiltLight(sign * 100);
      const shadow = castOnPage(0, FLATLAND.centreHeight, 5.5, light);
      expect(shadow.onPage).toBe(true);
      expect(shadow.x).toBeCloseTo(sign * 3.2);
      expect(shadow.z).toBeCloseTo(2.5);
      expect(tiltLight(light + sign)).toBe(light);
    }
  });

  it('collapses any two points on the same light ray onto one place on the page', () => {
    const slope = -0.6;
    const first = castOnPage(1, 1, 5, slope);
    const next = castOnPage(1 + slope, 0, 5 + FLATLAND.depthSlope, slope);
    expect(next.x).toBeCloseTo(first.x);
    expect(next.z).toBeCloseTo(first.z);
    expect(castOnPage(first.x, FLATLAND.floor, first.z, 1)).toEqual(first);
  });

  it('keeps off-page shadows out of the puzzle on all four edges', () => {
    for (const sign of [-1, 1]) {
      expect(castOnPage(5.51 * sign, FLATLAND.floor, 2.5, 0).onPage).toBe(false);
      expect(castOnPage(0, FLATLAND.floor, 2.5 + 3.51 * sign, 0).onPage).toBe(false);
    }
  });

  it('assigns light and ring controls to separate players in a shared temple', () => {
    for (const size of [2, 3]) {
      const blocked = Array.from({ length: size }, (_, i) => blockedKeys(3, jobsFor(3, i, size), size, 0));
      const aimers = blocked.filter(keys => !keys.has('KeyQ') && !keys.has('KeyE'));
      expect(aimers).toHaveLength(1);
      expect(aimers[0].has('Space')).toBe(true);
      expect(blocked.filter(keys => !keys.has('Space'))).toHaveLength(1);
    }
  });

  it('grows the entire 3D image by the same factor as W approaches the observer', () => {
    let previous = 0;
    for (const w of [-2, 0, 2]) {
      const scale = perspectiveScale4D(w, 5);
      expect(scale).toBeGreaterThan(previous);
      expect(scale).toBeCloseTo(5 / (5 - w));
      expect(project4DTo3D({ x: 1, y: 2, z: -1, w }, 5)).toEqual({ x: scale, y: 2 * scale, z: -scale });
      previous = scale;
    }
  });

  it('gives every stage its own story about the lower worlds', () => {
    const stories = DIMENSIONS.map(d => d.projection.trim());
    expect(stories).toHaveLength(STAGE_CATALOG.length);
    expect(stories).not.toContain('');
    expect(new Set(stories).size).toBe(stories.length);
  });

  it('keeps the shadow story in character when visiting a stage as a human', () => {
    for (const stage of [0, 1, 2, 4]) {
      const visitor = dimensionInfo(stage, 'human');
      expect(visitor.projection).toBe(visitor.visitorProjection);
      expect(dimensionInfo(stage, 'being').projection).not.toBe(visitor.projection);
    }
  });
});
