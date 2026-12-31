import { afterEach, describe, expect, it, vi } from 'vitest';
import { LearnedHints } from '../src/ui/LearnedHints';

afterEach(() => vi.unstubAllGlobals());

describe('keys learned by playing', () => {
  it('do not count while a conversation is filmed or waits for an answer', () => {
    const heard: Record<string, (e: unknown) => void> = {},
      kept = new Map<string, string>();
    let world = '';
    vi.stubGlobal('HTMLInputElement', class {});
    vi.stubGlobal('CSS', { escape: (s: string) => s });
    vi.stubGlobal('window', { addEventListener: (kind: string, f: (e: unknown) => void) => (heard[kind] = f) });
    vi.stubGlobal('document', { querySelectorAll: () => [], querySelector: (q: string) => (world && q.includes('#world:is(') && q.includes(world) ? {} : null) });
    new LearnedHints({ getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
    const space = () => [1, 2, 3].forEach(() => heard.keydown({ code: 'Space', repeat: false, target: null }));
    for (world of ['.filming', '.replying']) space();
    expect(kept.size).toBe(0);
    world = '';
    space();
    expect([...kept.values()]).toEqual(['["Space"]']);
  });
});
