import { describe, expect, it } from 'vitest';
import { Explorer, reaches, still, type Friend } from '../src/core/world/Explorer';
import { ground } from '../src/core/world/Land';
import { Realm } from '../src/core/world/Realm';
import { HOUSES } from '../src/core/world/Towns';
import { GESTURES, REACH, SAYS, WAVE, gestureAt } from '../src/entities/Gestures';

const DT = 1 / 60,
  h = HOUSES[1],
  foot = h.z + h.hz + 1;
/** Someone against the wall of a house, `up` metres off the ground, with this much breath, and a friend on the roof's edge. */
function wall(breath: number, friend: Partial<Friend> | null) {
  const e = new Explorer(new Realm());
  e.put(h.x, ground(h.x, foot), foot);
  for (let i = 0; i < 90 && e.mode !== 'climb'; i++) e.update(DT, { ...still(), z: -1 });
  expect(e.mode).toBe('climb');
  e.stamina = breath;
  if (friend) e.friends = [{ x: h.x, y: h.h + ground(h.x, h.z), z: h.z + h.hz - 0.5, mode: 'walk', layer: 0, small: false, flip: false, slot: 1, still: true, ...friend }];
  return e;
}
const climb = (e: Explorer, secs: number, z = -1): boolean => {
  for (let t = 0; t < secs; t += DT) {
    e.update(DT, { ...still(), z });
    if (e.grounded && e.y > h.h) return true;
  }
  return false;
};

describe('a friend above gives you a hand', () => {
  it('pulls up someone who has no breath left, without a key', () => {
    const top = h.h + ground(h.x, h.z);
    const alone = wall(0.05, null);
    expect(climb(alone, 1.5)).toBe(false);
    const e = wall(0.05, { y: Math.min(top, ground(h.x, foot) + 3.5) });
    e.update(DT, still());
    expect(e.hand?.slot).toBe(1);
    const y = e.y;
    for (let i = 0; i < 12; i++) e.update(DT, still());
    expect(e.y).toBeGreaterThan(y + 0.5);
    expect(e.stamina).toBeGreaterThan(0);
  });
  it('lets go of whoever climbs down or lets go', () => {
    const near = { y: ground(h.x, foot) + 3.5 };
    const down = wall(8, near);
    down.update(DT, { ...still(), z: 1 });
    expect(down.hand).toBe(null);
    const off = wall(8, near);
    off.update(DT, { ...still(), letGo: true });
    expect(off.mode).toBe('air');
  });
  it('is not given by somebody running past, down, on another sheet, or out of reach', () => {
    for (const no of [{ still: false }, { down: true }, { layer: 1 }, { mode: 'air' as const, still: false }, { x: h.x + 4 }]) {
      const e = wall(8, { y: ground(h.x, foot) + 3.5, ...no });
      e.update(DT, still());
      expect(e.hand).toBe(null);
    }
    expect(reaches({ x: 0, y: 9, z: 0 }, { x: 0, y: 2, z: 0 })).toBe(false);
  });
});
describe('what the body says', () => {
  it('has a gesture for every quick message, and holds or repeats it without a jump', () => {
    for (const kind of [...Object.values(SAYS), REACH, 14]) {
      expect(GESTURES[kind], `gesture ${kind}`).toBeDefined();
      const a: number[] = [], b: number[] = [];
      for (let t = 0.3; t < 4; t += 0.01) {
        expect(gestureAt(kind, t, a)).toBe(true);
        gestureAt(kind, t + 0.01, b);
        expect(Math.max(...a.map((v, i) => Math.abs(v - b[i])))).toBeLessThan(0.25);
      }
    }
  });
  it('still ends the use of a power', () => expect(gestureAt(WAVE - 1, 0.8, [])).toBe(false));
});
