import { describe, expect, it } from 'vitest';
import { PUZZLES } from '../src/chambers/coop/puzzles';
import { TESSERACT_WORDS, TRIAL_CATALOG } from '../src/core/TrialCatalog';
import { play } from './helpers/playPuzzle';

describe('team-trial puzzles', () => {
  const all = TRIAL_CATALOG.flatMap((list, stage) => list.map((w, i) => ({ id: w.id, stage, i })));

  it('every puzzle is unique and has its mechanics', () => {
    const ids = [...all.map((x) => x.id), TESSERACT_WORDS.id];
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(66);
    for (const id of ids) expect(PUZZLES[id], id).toBeTypeOf('function');
    expect(Object.keys(PUZZLES).sort()).toEqual(ids.slice().sort());
  });

  // Standing still for half a minute must never finish a puzzle (no trial solves itself)
  for (const { id, stage, i } of all) {
    it(`${stage}D · ${id} does not solve itself`, () => {
      expect(play(id, stage, i, 1, 30, undefined, true), id).toBe(-1);
    });
  }

  for (const { id, stage, i } of [...all, { id: 'tesseract', stage: 4, i: 6 }]) {
    for (const size of [1, 2, 3]) {
      it(`${stage}D · ${id} can be finished by ${size} player${size > 1 ? 's' : ''}`, () => {
        const seconds = play(id, stage, i, size);
        expect(seconds, `${id} with ${size}`).toBeGreaterThan(0);
      });
    }
  }
});
