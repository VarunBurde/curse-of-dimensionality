import { describe, expect, it } from 'vitest';
import { ahead, dareLink, readDare } from '../src/core/world/Dare';

describe('a rally time sent as a link', () => {
  it('comes back as it was sent, without the room or anything else of the page', () => {
    const link = dareLink('https://a.example/game/?room=SEED-1234&touch=1#x', 21.337, 'Zoë B');
    expect(link).not.toContain('room');
    expect(link.startsWith('https://a.example/game/?dare=21.34')).toBe(true);
    expect(readDare(new URL(link).search)).toEqual({ seconds: 21.34, by: 'Zoë B' });
    expect(readDare(new URL(dareLink('https://a.example/', 30, '')).search)).toEqual({ seconds: 30, by: '' });
  });
  it('takes no nonsense from a link', () => {
    for (const s of ['', '?dare=', '?dare=abc', '?dare=1.00', '?dare=99.99', '?dare=-20.00', '?dare=2e1', '?dare=Infinity']) expect(readDare(s)).toBeNull();
    expect(readDare('?dare=20.00&by=%3Cimg%20src%3Dx%3E' + 'a'.repeat(40))!.by).toMatch(/^[^<>=]{1,16}$/);
  });
  it('is won by a hundredth, and level when both read the same', () => {
    const d = { seconds: 21.34, by: 'Ann' };
    expect(ahead(d, 21.331)).toBe(0.01);
    expect(ahead(d, 21.342)).toBe(0);
    expect(ahead(d, 22)).toBe(-0.66);
  });
});
