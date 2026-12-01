import { describe, expect, it } from 'vitest';
import { EPILOGUE, PROLOGUE, STAGE_STORIES, getStageStory } from '../src/core/characters';
import { STAGE_CATALOG } from '../src/core/types';

const nonEmpty = (s: string) => s.trim().length > 0;

describe('Story layer: every stage has a creature, a Watcher and Nārada', () => {
  it('covers all 12 stages in order', () => {
    expect(STAGE_STORIES).toHaveLength(STAGE_CATALOG.length);
    STAGE_STORIES.forEach((story, i) => expect(story.stageIndex).toBe(i));
  });

  it('describes what each creature can and cannot do', () => {
    for (const { creature } of STAGE_STORIES) {
      expect(nonEmpty(creature.name)).toBe(true);
      expect(creature.can.length).toBeGreaterThanOrEqual(2);
      expect(creature.cannot.length).toBeGreaterThanOrEqual(2);
      expect([...creature.can, ...creature.cannot, creature.senses].every(nonEmpty)).toBe(true);
    }
  });

  it('gives every Watcher a story, a gift and a sourced quote in Devanagari + translation', () => {
    for (const { watcher } of STAGE_STORIES) {
      expect(watcher.story.length).toBeGreaterThanOrEqual(2);
      expect(watcher.story.every(nonEmpty)).toBe(true);
      expect(nonEmpty(watcher.gift)).toBe(true);
      expect(watcher.quote.original).toMatch(/[ऀ-ॿ]/); // Devanagari script
      expect(nonEmpty(watcher.quote.transliteration)).toBe(true);
      expect(nonEmpty(watcher.quote.translation)).toBe(true);
      expect(nonEmpty(watcher.quote.source)).toBe(true);
      expect(watcher.sources.length).toBeGreaterThan(0);
    }
  });

  it('has Nārada introduce every stage and speak on every lock', () => {
    STAGE_STORIES.forEach(({ narada }, i) => {
      expect(nonEmpty(narada.intro)).toBe(true);
      expect(narada.locks).toHaveLength(STAGE_CATALOG[i].lockTitles.length);
      expect(narada.locks.every(nonEmpty)).toBe(true);
    });
  });

  it('includes the cast the story is built around', () => {
    const names = STAGE_STORIES.map((s) => s.watcher.name).join(' | ');
    for (const who of ['NĀRADA', 'ANANTA', 'TRIVIKRAMA', 'HANUMĀN', 'KṚṢṆA', 'BRAHMĀ', 'GAṄGĀ', 'ŚIVA', 'VIṢṆU']) {
      expect(names).toContain(who);
    }
  });

  it('frames the beginning and the return', () => {
    expect(nonEmpty(PROLOGUE)).toBe(true);
    expect(EPILOGUE.lines.join(' ')).toContain('Kaṭha Upaniṣad 1.2.20');
    expect(getStageStory(99).stageIndex).toBe(STAGE_STORIES.length - 1);
  });
});
