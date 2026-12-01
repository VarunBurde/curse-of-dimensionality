import { afterEach, describe, expect, it } from 'vitest';
import { BEING_FORMS } from '../src/core/BeingForms';
import { formFor, hasBeingForm, setActiveForm } from '../src/core/Form';
import { stageMeta } from '../src/core/StageMeta';
import { goalFor, youAre } from '../src/core/Goals';
import { getStageStory } from '../src/core/characters';
import { STAGE_CATALOG } from '../src/core/types';

afterEach(() => setActiveForm('human'));

describe('being forms (5D–11D)', () => {
  it('exist for exactly 5D–11D, each with puzzles, goals, lines and intros that line up', () => {
    for (let s = 0; s < STAGE_CATALOG.length; s++) {
      expect(hasBeingForm(s)).toBe(s >= 5);
      const b = BEING_FORMS[s];
      if (s < 5) {
        expect(b).toBeUndefined();
        continue;
      }
      expect(b.lockTitles.length).toBeGreaterThanOrEqual(4);
      expect(b.goals).toHaveLength(b.lockTitles.length);
      expect(b.naradaLocks).toHaveLength(b.lockTitles.length);
      expect(b.lockIntros).toHaveLength(b.lockTitles.length);
      expect(b.lockTitles[b.lockTitles.length - 1]).toMatch(/BREAKOUT|FINALE/);
      expect(b.intro.length).toBeGreaterThan(20);
      expect(b.creature.can.length).toBeGreaterThan(0);
    }
  });

  it('switches the stage’s title, puzzles, goals and story when played as a being', () => {
    setActiveForm('being');
    expect(formFor(6)).toBe('being');
    expect(formFor(3)).toBe('human'); // below 5D there is only one form
    expect(stageMeta(6).title).toBe(BEING_FORMS[6].title);
    expect(stageMeta(6).lockTitles).toEqual(BEING_FORMS[6].lockTitles);
    expect(stageMeta(6).dimTag).toBe('6D');
    expect(goalFor(6, 0)?.goal).toBe(BEING_FORMS[6].goals[0].goal);
    expect(youAre(6)).toBe(BEING_FORMS[6].youAre);
    expect(getStageStory(6).creature.name).toBe(BEING_FORMS[6].creature.name);
    expect(getStageStory(6).narada.locks).toEqual(BEING_FORMS[6].naradaLocks);
    // The Watcher of the dimension is the same in both forms
    setActiveForm('human');
    const watcher = getStageStory(6).watcher.name;
    setActiveForm('being');
    expect(getStageStory(6).watcher.name).toBe(watcher);
  });

  it('keeps the human form unchanged', () => {
    setActiveForm('human');
    expect(stageMeta(7)).toBe(STAGE_CATALOG[7]);
    expect(stageMeta(7, 'being').title).toBe(BEING_FORMS[7].title);
  });
});

import { HUMAN_FORMS } from '../src/core/HumanForms';
import { defaultForm, hasFormChoice, hasHumanForm } from '../src/core/Form';

describe('human forms (0D, 1D, 2D, 4D)', () => {
  it('exist for 0D, 1D, 2D, 4D only; 3D has one form (the human IS its being)', () => {
    for (let s = 0; s < STAGE_CATALOG.length; s++) {
      expect(hasHumanForm(s)).toBe(s === 0 || s === 1 || s === 2 || s === 4);
      expect(hasFormChoice(s)).toBe(s !== 3);
    }
    expect(defaultForm(0)).toBe('being'); // the original creature stage
    expect(defaultForm(3)).toBe('human');
    expect(defaultForm(5)).toBe('human');
  });

  it('have puzzles, goals, lines and intros that line up, ending in a breakout', () => {
    for (const s of [0, 1, 2, 4]) {
      const h = HUMAN_FORMS[s];
      expect(h.lockTitles.length).toBe(4);
      expect(h.goals).toHaveLength(4);
      expect(h.naradaLocks).toHaveLength(4);
      expect(h.lockIntros).toHaveLength(4);
      expect(h.lockTitles[3]).toMatch(/BREAKOUT/);
    }
  });

  it('switch the lower stages’ words when played as a human', () => {
    setActiveForm('human');
    expect(stageMeta(2).title).toBe(HUMAN_FORMS[2].title);
    expect(goalFor(0, 1)?.goal).toBe(HUMAN_FORMS[0].goals[1].goal);
    expect(getStageStory(4).creature.name).toBe(HUMAN_FORMS[4].creature.name);
    setActiveForm('being');
    expect(stageMeta(2)).toBe(STAGE_CATALOG[2]); // the creature: the original stage
    expect(stageMeta(3)).toBe(STAGE_CATALOG[3]); // 3D: one form
  });
});
