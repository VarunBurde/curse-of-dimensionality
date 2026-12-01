import { describe, expect, it } from 'vitest';
import { ProgressStore, StorageLike } from '../src/core/ProgressStore';

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('ProgressStore', () => {
  it('starts at 0D with no saved progress', () => {
    expect(new ProgressStore(memoryStorage(), 8).getFurthestStage()).toBe(0);
  });

  it('only ever moves the furthest stage forward', () => {
    const store = new ProgressStore(memoryStorage(), 8);
    store.recordReached(3);
    store.recordReached(1);
    expect(store.getFurthestStage()).toBe(3);
    store.recordReached(5);
    expect(store.getFurthestStage()).toBe(5);
  });

  it('clamps and survives corrupt or hostile storage', () => {
    const storage = memoryStorage();
    const store = new ProgressStore(storage, 8);
    storage.data.set('curse-of-dimensionality.progress.v2', '{"furthestStage":99}');
    expect(store.getFurthestStage()).toBe(7);
    storage.data.set('curse-of-dimensionality.progress.v2', 'not json');
    expect(store.getFurthestStage()).toBe(0);

    const throwing: StorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    const guarded = new ProgressStore(throwing, 8);
    expect(() => guarded.recordReached(2)).not.toThrow();
    expect(guarded.getFurthestStage()).toBe(0);
    expect(new ProgressStore(null, 8).getFurthestStage()).toBe(0);
  });

  it('clear() resets to 0D after the Ouroboros closes', () => {
    const store = new ProgressStore(memoryStorage(), 8);
    store.recordReached(6);
    store.clear();
    expect(store.getFurthestStage()).toBe(0);
  });

  it('remembers which Watcher stories were met, even after the loop resets progress', () => {
    const store = new ProgressStore(memoryStorage(), 8);
    expect(store.getStoriesSeen().size).toBe(0);
    store.recordStorySeen(0);
    store.recordStorySeen(3);
    store.recordStorySeen(3);
    store.clear();
    expect([...store.getStoriesSeen()]).toEqual([0, 3]);
    expect(store.getStoriesSeen().has(1)).toBe(false); // skipped via Dimension Select: not met
  });
});

describe('ProgressStore · moving from the 8-stage save', () => {
  it('keeps the stories met in 0D–4D (same worlds) and drops the rest (renumbered)', () => {
    const data = new Map<string, string>([['curse-of-dimensionality.stories.v1', '{"seen":[0,1,2,3,4,5,6,7]}']]);
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
    const store = new ProgressStore(storage, 12);
    expect([...store.getStoriesSeen()].sort()).toEqual([0, 1, 2, 3, 4]);
    store.recordStorySeen(9);
    expect(store.getStoriesSeen().has(9)).toBe(true);
  });
});
