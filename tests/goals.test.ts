import { describe, expect, it } from 'vitest';
import { GOALS, YOU_ARE } from '../src/core/Goals';
import { STAGE_CATALOG } from '../src/core/types';

describe('YOUR GOAL: every stage and every lock tells you what to do', () => {
  it('has a "you are" line and one goal per lock for every stage', () => {
    expect(YOU_ARE).toHaveLength(STAGE_CATALOG.length);
    STAGE_CATALOG.forEach((meta, i) => {
      expect(GOALS[i]).toHaveLength(meta.lockTitles.length);
      for (const g of GOALS[i]) {
        expect(g.goal.trim().length).toBeGreaterThan(5);
        expect(g.how.trim().length).toBeGreaterThan(5);
      }
    });
  });
});
