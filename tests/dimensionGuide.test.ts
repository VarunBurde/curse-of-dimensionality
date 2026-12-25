import { describe, expect, it } from 'vitest';
import { DIMENSIONS, dimensionInfo } from '../src/core/DimensionGuide';
import { STAGE_CATALOG } from '../src/core/types';
import { POWERS } from '../src/core/Powers';
import { STAGE_STORIES } from '../src/core/characters';

const nonEmpty = (s: string) => s.trim().length > 0;

describe('Every dimension is explained: what it adds, everyday examples, the real science', () => {
  it('has one explanation per stage', () => {
    expect(DIMENSIONS).toHaveLength(STAGE_CATALOG.length);
    for (const d of DIMENSIONS) {
      expect(nonEmpty(d.name) && nonEmpty(d.adds) && nonEmpty(d.what) && nonEmpty(d.science)).toBe(true);
      expect(d.examples.length).toBeGreaterThanOrEqual(2);
      expect(nonEmpty(d.tryIt)).toBe(true);
    }
    expect(dimensionInfo(99)).toBe(DIMENSIONS[DIMENSIONS.length - 1]);
  });

  it('says, from 4D up, what having that power would mean for a human', () => {
    DIMENSIONS.forEach((d, i) => {
      if (i >= 4) expect(nonEmpty(d.asHuman ?? '')).toBe(true);
    });
  });

  it('gives every human-scale world (5D and up) a power of its own, explained with a "why"', () => {
    for (let stage = 5; stage < STAGE_CATALOG.length; stage++) {
      const powers = Object.values(POWERS).filter((p) => p.stage === stage);
      expect(powers.length).toBeGreaterThan(0);
      for (const p of powers) expect(nonEmpty(p.what) && nonEmpty(p.why)).toBe(true);
    }
  });

  it('keeps the human as the hero from 3D up (the gods only watch and give gifts)', () => {
    for (let stage = 5; stage < STAGE_STORIES.length; stage++) {
      expect(STAGE_STORIES[stage].creature.name).toContain('AJITA');
    }
  });
});

import { LOCK_INTROS } from '../src/core/LockStory';
describe('The first five worlds explain each puzzle as it begins', () => {
  it('has one line (or a deliberate null) per lock for 0D–4D', () => {
    for (let stage = 0; stage <= 4; stage++) {
      expect(LOCK_INTROS[stage]).toHaveLength(STAGE_CATALOG[stage].lockTitles.length);
    }
  });
});

import { recordedScene } from '../src/ui/Cutscene';
describe('Read aloud', () => {
  it('keeps the original speaker and diacritics for the recording lookup', () => {
    const line = 'Nārāyaṇa, Nārāyaṇa! Brahmā (from 6D) smiles.';
    expect(recordedScene('Nārada: ' + line)).toEqual(['Nārada', line]);
    expect(recordedScene('Tārā: Come home.')).toEqual(['Tārā', 'Come home.']);
    expect(recordedScene('Sūtra: Look up.')).toBeNull();
  });
});
