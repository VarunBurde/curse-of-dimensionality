import { describe, expect, it } from 'vitest';
import { STORY, TRACK, leading, type Asked } from '../src/core/world/Lead';
import { forKeys } from '../src/core/world/Words';
import { DEEDS, Deer } from '../src/core/world/Deeds';

const none: Asked = { choice: -1, near: false, story: true, track: false, hurry: -1, errands: [] };
describe('what the line at the top is about', () => {
  it('a running clock, then what was picked, then what is at hand, then the newest thing asked', () => {
    const errands = [{ q: 2, ready: false, begun: 5 }, { q: 4, ready: false, begun: 9 }];
    expect(leading(none)).toBe(-1);
    expect(leading({ ...none, errands })).toBe(4);
    expect(leading({ ...none, errands: [{ ...errands[0], ready: true }, errands[1]] })).toBe(2);
    expect(leading({ ...none, errands, track: true })).toBe(TRACK);
    expect(leading({ ...none, errands, track: true, near: true })).toBe(STORY);
    expect(leading({ ...none, errands, near: true, choice: 2 })).toBe(2);
    expect(leading({ ...none, errands, choice: 2, hurry: 4 })).toBe(4);
    // what was picked is over: as if nothing had been
    expect(leading({ ...none, errands, choice: 7 })).toBe(4);
  });
});
it('keys in a sentence are the ones the player has', () => {
  const name = (c: string) => ({ KeyE: 'U', Space: 'A' })[c] ?? c.replace('Key', '');
  expect(forKeys('Press E, then Space. An Eel stays.', name)).toBe('Press U, then A. An Eel stays.');
});
it('the deer grazes when left alone, and what the host sends moves only a sane one', () => {
  const q = DEEDS.find((d) => d.kind === 'chase')!,
    d = new Deer(q),
    at = { x: d.x, z: d.z };
  for (let i = 0; i < 20; i++) d.step(0.05, []);
  expect(Math.hypot(d.x - at.x, d.z - at.z)).toBeLessThan(2.5);
  const was = d.report();
  d.hear([NaN, 1, 1, 1]);
  d.hear([99, 1, 1, 1]);
  expect(d.report()).toEqual(was);
  d.hear([1.5, -1, 3, 1]);
  expect(d.report()).toEqual([1.5, -1, 3, 1]);
});
