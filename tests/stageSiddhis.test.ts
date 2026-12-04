import { describe, expect, it } from 'vitest';
import { STAGE_SIDDHIS, STAGE_SIDDHI_COUNT, StageSiddhiStore, siddhisEarned } from '../src/core/StageSiddhis';
import type { StorageLike } from '../src/core/ProgressStore';

describe('stage siddhis', () => {
  it('ten per dimension, 120 in all, each named once', () => {
    expect(STAGE_SIDDHIS.length).toBe(12);
    for (const d of STAGE_SIDDHIS) expect(d.length).toBe(10);
    expect(STAGE_SIDDHI_COUNT).toBe(120);
    const names = STAGE_SIDDHIS.flat().map((s) => s.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('a world’s ten are shared out over its stages; breaking out gives them all', () => {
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
