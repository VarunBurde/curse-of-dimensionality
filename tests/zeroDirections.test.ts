import { describe, expect, it } from 'vitest';
import { BELL_ROUNDS, bellStep, hang, HUMS, hum, noteAt, pushBell, RINGS, twoWaves } from '../src/core/ZeroDirections';

/** Push as `when` says; returns the bell that rings first, or −1. */
function play(round: number, when: (x: number, v: number, t: number) => -1 | 0 | 1): number {
  const bells = hang(round), want = BELL_ROUNDS[round].want;
  let last = -9;
  for (let t = 0; t < 40; t += 1 / 60) {
    bells.forEach((b) => bellStep(b, 1 / 60));
    const way = when(bells[want].x, bells[want].v, t);
    if (way && t - last > 0.3) {
      bells.forEach((b) => pushBell(b, way));
      last = t;
    }
    const rang = bells.findIndex((b) => Math.abs(b.x) >= RINGS);
    if (rang >= 0) return rang;
  }
  return -1;
}
describe('0D rules', () => {
  it('pushes in time ring the right bell, and only that one', () => {
    for (const r of [0, 1, 2]) expect(play(r, (x, v) => (Math.abs(x) < 0.12 ? (v > 0 ? 1 : -1) : 0)), `round ${r}`).toBe(BELL_ROUNDS[r].want);
  });
  it('pushing against the swing, or at any old time, does not', () => {
    expect(play(0, (_, v) => (v > 0 ? -1 : 1))).toBe(-1);
    expect(play(0, (_x, _v, t) => (Math.floor(t / 0.45) % 2 ? 1 : -1))).toBe(-1);
  });
  it('the hum falls silent when every note in it is found', () => {
    HUMS.forEach((h, r) => {
      h.notes.forEach((n, i) => expect(noteAt(r, [], n)).toBe(i));
      expect(noteAt(r, h.notes.map(() => true), h.notes[0])).toBe(-1);
      expect(Math.abs(hum(r, h.notes.map(() => true), 0.37))).toBe(0);
      expect(Math.abs(hum(r, [], 0.37))).toBeGreaterThan(0.01);
    });
  });
  it('two waves cancel at the lotus, not everywhere', () => {
    const still = (a: number, b: number) => Math.max(...[0, 1, 2, 3, 4, 5].map((wt) => Math.abs(twoWaves(a, b, 4.2, wt, Math.PI))));
    expect(still(2.4, 2.4)).toBeLessThan(1e-9);
    expect(still(2.4, 2.4 + Math.PI / 4.2)).toBeGreaterThan(0.9);
  });
});
