import source from '../src/world/WorldRun.ts?raw';
import { describe, expect, it } from 'vitest';
import { LONG, MEERA, MEERAS, MOST, NEAR, Seeking, huntLink, listOf, not, readHunt, readyClue, rowOf, tidy } from '../src/core/world/Hunt';
import { apart } from '../src/core/world/Globe';
import { ASCENT_SITES, ground } from '../src/core/world/Land';
import { FOLK } from '../src/core/world/Towns';

const list = [{ x: -190, z: 60, clue: 'Where the grass is “widest” & it’s windy?' }, { x: -190, z: 100, clue: 'नदी के पास 🪷' }, { x: 3, z: 20, clue: '' }];
const hunt = { list, by: 'Ann' };

describe('a treasure hunt', () => {
  it('has a clue ready for a hand without keys: short, and from somebody who is there', () => {
    for (const f of FOLK) expect(readyClue(f.x + 3, f.z).length).toBeLessThanOrEqual(LONG);
    expect(readyClue(-12, -17)).toBe('Right beside Meera');
    expect(readyClue(-12, -44)).toBe('About 30 m north of Meera');
    expect(tidy(readyClue(2000, -2000))).toBe(readyClue(2000, -2000));
    for (const f of FOLK.filter((g) => g.late)) expect(readyClue(f.x, f.z)).not.toContain(f.name.split(',')[0]);
  });
  it('comes through a link, and to friends, as it was hidden', () => {
    const link = huntLink('https://a.example/game/?room=SEED#x', hunt);
    expect(link).not.toContain('room');
    expect(readHunt(new URL(link).search)).toEqual(hunt);
    expect(listOf(rowOf(list))).toEqual(list);
    expect(rowOf(list).every(Number.isSafeInteger)).toBe(true);
  });
  it('takes no nonsense from a link or a friend', () => {
    const good = new URL(huntLink('https://a.example/', hunt)).search;
    for (const s of ['', '?hunt=', '?hunt=zzzzzz&clue=a', good.replace('&clue=', '&x='), good + '&clue=more', good.replace('hunt=', 'hunt=00')]) expect(readHunt(s)).toBeNull();
    const row = rowOf(list);
    for (const bad of [[], [0], [9, ...row.slice(1)], row.slice(0, -1), [...row, 1], [...row.slice(0, 3), 1e6, ...row.slice(4)], row.map((n) => n + 0.5)]) expect(listOf(bad)).toBeNull();
  });
  it('keeps a clue to one short line', () => {
    expect(tidy('  a\n\tb\u202e\u0000c  ')).toBe('a b c');
    expect([...tidy('🪷'.repeat(200))].length).toBe(LONG);
  });
  it('hides only where a friend who has just begun can come, on the ground, and apart', () => {
    expect(not([], -190, ground(-190, 60), 60)).toBe('');
    expect(not([], -190, ground(-190, 60) + 4, 60)).toContain('firm ground');
    expect(not(list, -190, ground(-190, 63), 63)).toContain('Too close');
    expect(not([], 456, ground(456, -222), -222)).toContain('just begun');
    expect(MOST).toBe(5);
  });
  it('is found one after the other, by whoever of us gets there first', () => {
    const s = new Seeking(hunt), at = (t: { x: number; z: number }) => s.update(0.1, t.x + NEAR / 2, ground(t.x, t.z), t.z);
    expect(at(list[1])).toBe(false);
    expect(at(list[0])).toBe(true);
    expect(s.since).toBe(0);
    expect([s.reach(1), s.reach(2), s.reach(9)]).toEqual([false, true, false]);
    expect(at(list[2])).toBe(true);
    expect(s.next).toBeUndefined();
    expect(apart(list[0].x, list[0].z, list[1].x, list[1].z)).toBe(40);
  });
  it('has a name of its own among all that friends are told', () => {
    const keys = [...source.matchAll(/^\s+key: ('\w+'(?: \+ \w+)?),/gm)].map((m) => m[1]);
    expect(keys.length).toBeGreaterThan(10);
    expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
  });
  it('of Meera’s is one that anybody could have hidden, and may be found from the start', () => {
    expect(FOLK[MEERA].name).toBe('Meera');
    expect(listOf(rowOf(MEERAS.list))).toEqual(MEERAS.list);
    for (const t of MEERAS.list) {
      expect(FOLK.some((p) => apart(p.x, p.z, t.x, t.z) < 10)).toBe(true);
      // (a climb has words of its own, which would hide the clue)
      expect(ASCENT_SITES.every((s) => apart(s.x, s.z, t.x, t.z) > s.r + 14)).toBe(true);
    }
  });
});
