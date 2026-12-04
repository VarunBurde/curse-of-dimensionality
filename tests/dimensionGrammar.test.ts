import { describe, expect, it } from 'vitest';
import { DIMENSION_RULES } from '../src/core/DimensionGrammar';
import { TESSERACT_WORDS, TRIAL_CATALOG } from '../src/core/TrialCatalog';
import { STAGE_CATALOG } from '../src/core/types';
import { stageMeta } from '../src/core/StageMeta';
import { hasBeingForm, hasHumanForm } from '../src/core/Form';
import { planFor } from '../src/core/CoopTrials';
import { fold } from '../src/chambers/temple/PlatonicSolids';

/** "LOCK II · THE SLOW STAR (…)" → "THE SLOW STAR" */
const core = (title: string) =>
  title
    .replace(/^.*?·\s*/, '')
    .replace(/\(.*?\)/g, '')
    .replace(/[^A-Z0-9 ]/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();

describe('every dimension has one rule its trials share, grounded in real science', () => {
  it('a rule, an intro and sources for every dimension', () => {
    expect(DIMENSION_RULES.length).toBe(STAGE_CATALOG.length);
    DIMENSION_RULES.forEach((r, i) => {
      expect(r.dimTag).toBe(STAGE_CATALOG[i].dimTag);
      expect(r.rule.length).toBeGreaterThan(10);
      expect(r.intro.length).toBeGreaterThan(20);
      expect(r.sources.length).toBeGreaterThan(0);
      for (const s of r.sources) for (const f of [s.cite, s.title, s.ref]) expect(f.length).toBeGreaterThan(2);
    });
  });

  it('every trial is a different kind of puzzle, with the real science it plays with', () => {
    const all = [...TRIAL_CATALOG.flat(), TESSERACT_WORDS];
    const patterns = all.map((w) => w.pattern);
    expect(new Set(patterns).size, 'two trials share a pattern').toBe(patterns.length);
    for (const w of all) expect(w.science.length, `${w.id} science`).toBeGreaterThan(30);
  });

  it('no trial repeats one of its own world’s puzzles', () => {
    for (let s = 0; s < STAGE_CATALOG.length; s++) {
      const own = new Set<string>();
      for (const form of ['human', 'being'] as const) {
        if ((form === 'human' && !hasHumanForm(s)) || (form === 'being' && !hasBeingForm(s))) continue;
        for (const t of stageMeta(s, form).lockTitles) own.add(core(t));
      }
      for (const w of TRIAL_CATALOG[s] ?? []) expect(own.has(core(w.name)), `${s}D · ${w.name} repeats a world puzzle`).toBe(false);
    }
  });

  it('the first trial of a world says its rule, and every trial says its science', () => {
    for (let s = 0; s < STAGE_CATALOG.length; s++) {
      const plan = planFor(s, 4);
      if (!plan || plan.trials.length === 0) continue;
      expect(plan.trials[0].intro).toContain(DIMENSION_RULES[s].intro);
      for (const t of plan.trials) expect(t.intro).toContain('Real science:');
    }
  });
});


describe('3D · only five perfect solids', () => {
  it('faces under 360° at a corner fold into exactly the five Platonic solids', () => {
    const solids = new Set<number>();
    let flat = 0;
    for (const sides of [3, 4, 5, 6]) {
      for (const count of [3, 4, 5, 6]) {
        const r = fold(sides, count);
        if (r.kind === 'solid') solids.add(r.id);
        if (r.kind === 'flat') flat++;
      }
    }
    expect(solids.size).toBe(5);
    // exactly 360°: six triangles, four squares, three hexagons (the regular tilings of the plane)
    expect(flat).toBe(3);
  });
});
