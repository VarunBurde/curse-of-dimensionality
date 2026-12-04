import { describe, expect, it } from 'vitest';
import { DIMENSION_RULES } from '../src/core/DimensionGrammar';
import { TESSERACT_WORDS, TRIAL_CATALOG } from '../src/core/TrialCatalog';
import { STAGE_CATALOG } from '../src/core/types';
import { stageMeta } from '../src/core/StageMeta';
import { humanForm } from '../src/core/HumanForms';
import { beingForm } from '../src/core/BeingForms';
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

/**
 * Trials that explore the same idea as a world puzzle (under a different name): a world that has
 * the puzzle must never also play the trial. Keep this up to date when adding either.
 */
const SIBLINGS: Record<string, string[]> = {
  countPulses: ['RHYTHM'],
  wKnot: ['KNOT'],
  turnHypercube: ['SHADOW OF A TESSERACT'],
  shadowPuppets: ['FIT THE DOOR', 'SHADOW DOORS'],
  footprints: ['FOOTPRINTS'],
  fallingBridge: ['BRIDGE'],
  dominoes: ['BUTTERFLY'],
  antimatter: ['ANTIMATTER'],
  // (8D being's “seed that makes stars” is about how much matter a universe starts with, not fusion)
  fusion: ['LIGHT A STAR'],
  magnets: ['MAGNET'],
  harmonics: ['VEENA'],
  donutWorld: ['DONUT'],
  calabiHoles: ['CHOOSE A UNIVERSE', 'SHAPE DECIDES'],
  sortUniverses: ['CLOCKS OF OTHER UNIVERSES'],
  remember: ['REMEMBER THE CLIMB'],
  ringLine: ['CURLS BACK'],
  phaseLock: ['OPPOSITE WAVES', 'SHAKING POOL'],
  chord: ['WOBBLE'],
};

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

  it('no world, in any form, plays a trial that repeats one of its own puzzles', () => {
    for (let s = 0; s < STAGE_CATALOG.length; s++) {
      // every way a world can be played: its main form and its other form
      const forms: [string, string[]][] = [['main', STAGE_CATALOG[s].lockTitles]];
      const h = humanForm(s);
      const b = beingForm(s);
      if (h) forms.push(['human', h.lockTitles]);
      if (b) forms.push(['being', b.lockTitles]);
      for (const [form, titles] of forms) {
        const plan = planFor(s, titles.length);
        const own = titles.map(core);
        for (const t of plan?.trials ?? []) {
          const where = `${s}D ${form} · ${t.name}`;
          expect(own.includes(core(t.name)), `${where}: same name as a world puzzle`).toBe(false);
          // the same idea under another name
          for (const word of SIBLINGS[t.id] ?? []) {
            expect(own.some((o) => o.includes(word)), `${where}: same idea as "${word}" in this world`).toBe(false);
          }
        }
      }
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
