import { describe, expect, it } from 'vitest';
import { LEVELS, levelOf, nextPart, partsOf, storyInto } from '../src/core/Campaign';
import { ProgressStore, type StorageLike } from '../src/core/ProgressStore';
import { SaveSlots } from '../src/core/SaveSlots';

const memory = (room = Infinity): StorageLike & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      if (v.length > room) throw new Error('full');
      data.set(k, v);
    },
    removeItem: (k) => void data.delete(k),
  };
};

describe('campaign levels', () => {
  it('numbers every part of every chapter once, and gives each a way in', () => {
    expect(LEVELS.map((l) => l.n)).toEqual(Array.from({ length: 47 }, (_, i) => i + 1));
    expect(levelOf(1, 'chamber').n).toBe(4);
    for (const l of LEVELS) expect(storyInto(l.stage, l.part).length, `${l.stage} ${l.part}`).toBeGreaterThan(40);
  });
  it('walks each chapter to its end', () => {
    for (let d = 0; d < 12; d++) {
      const seen = [partsOf(d)[0]];
      for (let p = nextPart(d, seen[0]); p; p = nextPart(d, p)) seen.push(p);
      expect(seen).toEqual(partsOf(d));
    }
  });
});

describe('campaign checkpoint', () => {
  it('keeps the puzzle, then the part, and only for the furthest world', () => {
    const p = new ProgressStore(memory(), 12);
    p.recordReached(2);
    p.recordLock(2, 3, 'human');
    p.recordLock(2, 1, 'human'); // a replayed puzzle
    p.recordLock(5, 4, 'human'); // another world, from chapter select
    expect(p.checkpoint()).toMatchObject({ stage: 2, part: 'chamber', lock: 3, form: 'human' });
    p.recordPart(2, 'climb');
    p.recordPart(2, 'road');
    p.recordLock(2, 5, 'human');
    p.addTime(90);
    expect(p.checkpoint()).toMatchObject({ stage: 2, part: 'climb', lock: 0, seconds: 90 });
    p.recordReached(3);
    expect(p.checkpoint()).toMatchObject({ stage: 3, part: 'chamber', lock: 0, seconds: 90 });
  });
  it('reads a save from before checkpoints, and a damaged one', () => {
    const m = memory();
    m.data.set('curse-of-dimensionality.progress.v2', '{"furthestStage":4}');
    expect(new ProgressStore(m, 12).checkpoint()).toMatchObject({ stage: 4, part: 'chamber', lock: 0, seconds: 0 });
    m.data.set('curse-of-dimensionality.progress.v2', '{"furthestStage":0,"part":"expedition","lock":"x","seconds":-4}');
    expect(new ProgressStore(m, 12).checkpoint()).toMatchObject({ stage: 0, part: 'chamber', lock: 0, seconds: 0 });
  });
});

describe('save slots', () => {
  it('takes the game already on this device as slot 1 and keeps games apart', () => {
    const m = memory(), slots = new SaveSlots(m), p = new ProgressStore(m, 12);
    m.data.set('curse-of-dimensionality.settings.v1', 'mine');
    p.recordReached(6);
    expect(slots.games().map(Boolean)).toEqual([true, false, false]);
    expect(slots.use(1)).toBe(true);
    expect(p.getFurthestStage()).toBe(0);
    p.recordReached(2);
    expect(slots.use(0)).toBe(true);
    expect(p.getFurthestStage()).toBe(6);
    expect(new ProgressStore(slots.view(1), 12).getFurthestStage()).toBe(2);
    expect(m.data.get('curse-of-dimensionality.settings.v1')).toBe('mine');
  });
  it('starts over only in the slot asked for', () => {
    const m = memory(), slots = new SaveSlots(m), p = new ProgressStore(m, 12);
    p.recordReached(6);
    slots.use(1);
    p.recordReached(2);
    slots.use(1, true);
    expect(slots.games().map(Boolean)).toEqual([true, false, false]);
    slots.use(0);
    expect(p.getFurthestStage()).toBe(6);
  });
  it('leaves the game alone when the browser has no room', () => {
    const m = memory(120), slots = new SaveSlots(m), p = new ProgressStore(m, 12);
    p.recordReached(6);
    expect(slots.use(1)).toBe(false);
    expect(p.getFurthestStage()).toBe(6);
  });
});
