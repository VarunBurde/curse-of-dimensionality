import { describe, expect, it } from 'vitest';
import { chapterHeading, current, objectives, partsOf } from '../src/core/Campaign';
import { ROADS } from '../src/core/roads/Atlas';

describe('campaign chapters', () => {
  it('gives every world a chapter: chamber, road, climb, then (from 1D) the guardian', () => {
    expect(partsOf(0)).toEqual(['chamber', 'road', 'climb']);
    expect(ROADS.length).toBe(12);
    for (let d = 1; d < 12; d++) {
      const list = objectives(d, () => false);
      expect(list.map((o) => o.part)).toEqual(['chamber', 'road', 'climb', 'expedition']);
      for (const o of list) expect(o.label).not.toMatch(/undefined|the guardian$/);
    }
    expect(chapterHeading(3).chapter).toBe('Chapter III · The Brass Bell');
  });
  it('points at the first part not yet done, and at nothing once all are', () => {
    const done = new Set(['chamber', 'road']);
    expect(current(objectives(3, (p) => done.has(p)))?.part).toBe('climb');
    expect(current(objectives(3, () => true))).toBeNull();
  });
});
