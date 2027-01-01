import { expect, it } from 'vitest';
import { KEEP, Reel } from '../src/world/Reel';

it('always has the last seconds, never more than twice as many, and two recordings at the most', async () => {
  let live = 0,
    made = 0;
  const reel = new Reel(() => {
    const id = String(made++);
    live++;
    return { stop: async () => (live--, new Blob([id])), drop: () => void live-- };
  });
  expect(reel.cut(0)).toBeNull();
  for (let t = 0; t < 100; t += 1 / 30) {
    reel.roll(t);
    expect(live).toBeLessThanOrEqual(2);
  }
  const got = reel.cut(100)!;
  expect(got.secs).toBeGreaterThanOrEqual(KEEP);
  expect(got.secs).toBeLessThanOrEqual(2 * KEEP + 0.1);
  await got.blob;
  expect(live).toBe(0);
  reel.roll(101); // (it films on afterwards)
  expect(reel.cut(103)!.secs).toBe(2);
});

it('films one clip from when it was asked to', () => {
  let made = 0;
  const reel = new Reel(() => (made++, { stop: async () => new Blob(), drop: () => {} }));
  expect(reel.held(5)).toBe(-1);
  for (let t = 5; t <= 40; t++) reel.roll(t, true);
  expect(made).toBe(1);
  expect(reel.held(40)).toBe(35);
  expect(reel.cut(40)!.secs).toBe(35);
  expect(reel.held(41)).toBe(-1);
});
