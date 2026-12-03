import { afterEach, describe, expect, it } from 'vitest';
import { STAGE_CATALOG } from '../src/core/types';
import { stageMeta, playMeta } from '../src/core/StageMeta';
import { StageForm, hasFormChoice, defaultForm, setActiveForm } from '../src/core/Form';
import {
  STAGES_PER_DIMENSION,
  combinedTitles,
  lockCount,
  lockSlot,
  planFor,
  setActiveTrialPlan,
  toCombined,
} from '../src/core/CoopTrials';
import { goalFor } from '../src/core/Goals';
import { lockIntro } from '../src/core/LockStory';
import { STAGE_SIDDHIS, STAGE_SIDDHI_COUNT, StageSiddhiStore, siddhisEarned } from '../src/core/StageSiddhis';
import type { StorageLike } from '../src/core/ProgressStore';

/** Every playable (stage, form) pair. */
function playable(): [number, StageForm][] {
  const out: [number, StageForm][] = [];
  for (const s of STAGE_CATALOG) {
    out.push([s.index, defaultForm(s.index)]);
    if (hasFormChoice(s.index)) out.push([s.index, defaultForm(s.index) === 'human' ? 'being' : 'human']);
  }
  return out;
}

afterEach(() => {
  setActiveTrialPlan(null);
  setActiveForm('human');
});

describe('co-op: ten stages in every dimension', () => {
  it('every stage, in every form, has exactly ten stages with its trials', () => {
    for (const [stage, form] of playable()) {
      const inner = stageMeta(stage, form).lockTitles;
      const plan = planFor(stage, inner.length);
      const titles = plan ? combinedTitles(plan, inner) : inner;
      expect(titles.length, `${stage} ${form}`).toBe(STAGES_PER_DIMENSION);
      if (plan) expect(lockCount(plan)).toBe(STAGES_PER_DIMENSION);
    }
  });

  it('the world keeps its own puzzles first and its breakout last (4D: the Tesseract is last)', () => {
    for (const [stage, form] of playable()) {
      const inner = stageMeta(stage, form).lockTitles;
      const plan = planFor(stage, inner.length);
      if (!plan) continue;
      const titles = combinedTitles(plan, inner);
      expect(titles.slice(0, inner.length - 1)).toEqual(inner.slice(0, -1));
      if (stage === 4) {
        expect(titles[9]).toContain('TESSERACT');
        expect(plan.trials[plan.trials.length - 1].kind).toBe('tesseract');
      } else {
        expect(titles[9]).toBe(inner[inner.length - 1]);
        expect(plan.trials.some((t) => t.kind === 'tesseract')).toBe(false);
      }
    }
  });

  it('maps world locks into the combined list and back', () => {
    for (const [stage, form] of playable()) {
      const inner = stageMeta(stage, form).lockTitles;
      const plan = planFor(stage, inner.length);
      if (!plan) continue;
      const last = inner.length - 1;
      for (let i = 0; i < last; i++) {
        expect(lockSlot(plan, toCombined(plan, i))).toEqual({ kind: 'inner', lock: i });
      }
      plan.trials.forEach((_, k) => expect(lockSlot(plan, last + k)).toEqual({ kind: 'trial', trial: k }));
      expect(toCombined(plan, last)).toBe(9);
      if (stage !== 4) expect(lockSlot(plan, 9)).toEqual({ kind: 'inner', lock: last });
    }
  });

  it('every trial has a part for each colour and words for the HUD', () => {
    const plan = planFor(5, stageMeta(5, 'human').lockTitles.length)!;
    expect(plan.trials.length).toBe(3);
    for (const t of plan.trials) {
      expect(t.goal.goal.length).toBeGreaterThan(10);
      expect(t.goal.how.length).toBeGreaterThan(10);
      expect(t.intro.length).toBeGreaterThan(10);
      expect(t.hint.length).toBeGreaterThan(10);
    }
  });

  it('2D’s ten-page storybook needs no trials', () => {
    expect(planFor(2, 10)).toBeNull();
  });

  it('playMeta, goals and Nārada follow the active plan', () => {
    setActiveForm('human');
    const stage = 6;
    const inner = stageMeta(stage).lockTitles;
    expect(playMeta(stage).lockTitles.length).toBe(inner.length);
    const plan = planFor(stage, inner.length)!;
    setActiveTrialPlan(plan);
    expect(playMeta(stage).lockTitles.length).toBe(10);
    // a trial lock: the trial's own goal and intro
    const firstTrial = inner.length - 1;
    expect(goalFor(stage, firstTrial)?.goal).toBe(plan.trials[0].goal.goal);
    expect(lockIntro(stage, firstTrial)).toBe(plan.trials[0].intro);
    // the breakout keeps the world's own goal
    setActiveTrialPlan(null);
    const breakoutGoal = goalFor(stage, inner.length - 1);
    setActiveTrialPlan(plan);
    expect(goalFor(stage, 9)).toEqual(breakoutGoal);
    // another stage is untouched
    expect(playMeta(7).lockTitles).toEqual(stageMeta(7).lockTitles);
  });
});

describe('stage siddhis', () => {
  it('ten per dimension, 120 in all, each named once', () => {
    expect(STAGE_SIDDHIS.length).toBe(12);
    for (const d of STAGE_SIDDHIS) expect(d.length).toBe(10);
    expect(STAGE_SIDDHI_COUNT).toBe(120);
    const names = STAGE_SIDDHIS.flat().map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('co-op gives one per stage; alone the ten are shared out; breaking out gives them all', () => {
    for (let k = 0; k <= 10; k++) expect(siddhisEarned(k, 10, false)).toBe(k);
    expect(siddhisEarned(0, 4, false)).toBe(0);
    expect(siddhisEarned(2, 4, false)).toBe(5);
    expect(siddhisEarned(3, 6, false)).toBe(5);
    expect(siddhisEarned(3, 4, true)).toBe(10);
    // never goes down as you go on
    for (const total of [4, 5, 6, 7, 9, 10]) {
      let prev = 0;
      for (let k = 0; k <= total; k++) {
        const n = siddhisEarned(k, total, false);
        expect(n).toBeGreaterThanOrEqual(prev);
        prev = n;
      }
    }
  });

  it('remembers the ones you hold', () => {
    const data = new Map<string, string>();
    const storage: StorageLike = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
    const a = new StageSiddhiStore(storage);
    expect(a.grantUpTo(4, 3).map((s) => s.name)).toEqual(STAGE_SIDDHIS[4].slice(0, 3).map((s) => s.name));
    expect(a.grantUpTo(4, 3)).toEqual([]);
    expect(a.grantUpTo(4, 10).length).toBe(7);
    const b = new StageSiddhiStore(storage);
    expect(b.countIn(4)).toBe(10);
    expect(b.count()).toBe(10);
    expect(b.has(5, 0)).toBe(false);
  });
});
