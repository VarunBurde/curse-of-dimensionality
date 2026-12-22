import { describe, expect, it } from 'vitest';
import { Sadhana, punyaEarned } from '../src/core/Sadhana';
import { Expedition, MAX_HP } from '../src/core/expedition/Expedition';
import { AMRTA_MAX, Climb } from '../src/core/story/Climb';

const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

describe('sādhana', () => {
  it('buys a level only with puṇya to spare, and keeps it', () => {
    const store = memory();
    const s = new Sadhana(store);
    expect(s.buy('hearts', 3)).toBe(false);
    expect(s.buy('hearts', 4)).toBe(true);
    expect(s.buy('hearts', 4)).toBe(false); // the 4 is spent
    expect(new Sadhana(store).levels.hearts).toBe(1);
    expect(new Sadhana(store).edge.hp).toBe(MAX_HP + 2);
  });
  it('stops at the top level and cleans a tampered save', () => {
    const store = memory();
    store.setItem('cod.sadhana.v1', JSON.stringify({ hearts: 99, breath: -4, amrta: 'x' }));
    const s = new Sadhana(store);
    expect(s.levels).toEqual({ hearts: 3, breath: 0, amrta: 0 });
    expect(s.next('hearts')).toBeNull();
  });
  it('earns puṇya from every part of the journey, enough for every upgrade with some to spare', () => {
    const all = punyaEarned({ chambers: 12, legs: 36, climbs: 12, expeditions: 11 });
    expect(all).toBeGreaterThan(new Sadhana(null).spent() + 26 + 15 + 18);
  });
  it('raises the caps the modes play with', () => {
    const ex = new Expedition(3, 0, 1, MAX_HP + 4);
    expect(ex.heroes[0]!.hp).toBe(MAX_HP + 4);
    expect(new Climb(0, AMRTA_MAX + 2).amrtaMax).toBe(AMRTA_MAX + 2);
  });
});
