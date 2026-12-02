import { describe, expect, it } from 'vitest';
import { ProgressStore, StorageLike } from '../src/core/ProgressStore';
import { isEarthUnlocked, unlockEarth } from '../src/earth/EarthUnlock';

function memory(): StorageLike {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
}

describe('EarthUnlock', () => {
  it('locked by default', () => expect(isEarthUnlocked(memory())).toBe(false));
  it('unlock persists', () => {
    const s = memory();
    unlockEarth(s);
    expect(isEarthUnlocked(s)).toBe(true);
  });
  it('survives progress.clear()', () => {
    const s = memory();
    unlockEarth(s);
    new ProgressStore(s, 12).clear();
    expect(isEarthUnlocked(s)).toBe(true);
  });
  it('null storage is safe', () => {
    expect(() => unlockEarth(null)).not.toThrow();
    expect(isEarthUnlocked(null)).toBe(false);
  });
  it('throwing storage is safe', () => {
    const bad: StorageLike = {
      getItem: () => { throw new Error('x'); },
      setItem: () => { throw new Error('x'); },
      removeItem: () => { throw new Error('x'); },
    };
    expect(() => unlockEarth(bad)).not.toThrow();
    expect(isEarthUnlocked(bad)).toBe(false);
  });
});
