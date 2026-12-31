import { describe, expect, it } from 'vitest';
import { ground } from '../src/core/world/Land';
import { countryOf } from '../src/core/world/Journey';
import { Realm } from '../src/core/world/Realm';
import { OPEN, ahead, dareLink, readDare } from '../src/core/world/Dare';

describe('a rally time sent as a link', () => {
  it('comes back as it was sent, without the room or anything else of the page', () => {
    const link = dareLink('https://a.example/game/?room=SEED-1234&touch=1#x', { seconds: 21.337, score: 0, by: 'Zoë B' });
    expect(link).not.toContain('room');
    expect(link.startsWith('https://a.example/game/?dare=21.34')).toBe(true);
    expect(readDare(new URL(link).search)).toEqual({ seconds: 21.34, score: 0, by: 'Zoë B' });
    expect(readDare(new URL(dareLink('https://a.example/', { seconds: 30, score: 0, by: '' })).search)).toEqual({ seconds: 30, score: 0, by: '' });
  });
  it('carries a score instead of a time', () => {
    const d = { seconds: 0, score: 2310, by: 'Ann' };
    expect(readDare(new URL(dareLink('https://a.example/?dare=21.34', d)).search)).toEqual(d);
  });
  it('is raced for a score on open ground, in the first land', () => {
    const { x, z } = OPEN;
    expect(countryOf(x, z)).toBe(0);
    const realm = new Realm();
    for (let a = -60; a <= 60; a += 10) for (let b = -60; b <= 60; b += 10) for (const s of realm.near(x + a, z + b, 10)) {
      const g = ground(s.x, s.z);
      if (s.y1 > g + 0.4 && s.y0 < g + 2) expect(Math.hypot(s.x - x, s.z - z) - Math.max(s.hx, s.hz)).toBeGreaterThan(60);
    }
  });
  it('takes no nonsense from a link', () => {
    for (const s of ['', '?dare=', '?dare=abc', '?dare=1.00', '?dare=99.99', '?dare=-20.00', '?dare=2e1', '?dare=Infinity', '?trick=0', '?trick=-5', '?trick=1e5', '?trick=1.5', '?trick=1234567']) expect(readDare(s)).toBeNull();
    expect(readDare('?dare=20.00&by=%3Cimg%20src%3Dx%3E' + 'a'.repeat(40))!.by).toMatch(/^[^<>=]{1,16}$/);
  });
  it('is won by a hundredth, and level when both read the same', () => {
    const d = { seconds: 21.34, score: 0, by: 'Ann' };
    expect(ahead(d, 21.331)).toBe(0.01);
    expect(ahead(d, 21.342)).toBe(0);
    expect(ahead(d, 22)).toBe(-0.66);
  });
});
