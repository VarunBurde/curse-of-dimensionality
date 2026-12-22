import { describe, expect, it } from 'vitest';
import { CIRCLE_SPEED, ESCAPE, fall, reach, RING_SIZE, RINGS, ringX, ringZ, START, STONE, throwLamp } from '../src/core/ThreeDirections';

const STEP = 1 / 480;
function fly(v: number, seconds = 12) {
  const b = { x: 0, z: 0, vx: 0, vz: 0 }, close = RINGS.map(() => Infinity);
  throwLamp(v, b);
  let far = 0, near = 99, home = false, turn = 0, was = 0;
  for (let t = 0; t < seconds && !home; t += STEP) {
    fall(b, STEP);
    const r = Math.hypot(b.x, b.z);
    far = Math.max(far, r);
    near = Math.min(near, r);
    RINGS.forEach((_, i) => (close[i] = Math.min(close[i], Math.hypot(b.x - ringX(i), b.z - ringZ(i)))));
    const a = Math.atan2(b.x, b.z);
    turn += Math.atan2(Math.sin(a - was), Math.cos(a - was));
    was = a;
    if (turn >= 2 * Math.PI) home = Math.hypot(b.x, b.z - START) < 0.1;
    if (r > 60) break;
  }
  return { far, near, home, close };
}

describe('3D rules: the lamp that keeps falling', () => {
  it('below √2 it always comes back to the hand; above, never', () => {
    for (const v of [0.7, 0.8, 1, 1.1, 1.2]) expect(fly(v).home).toBe(true);
    expect(fly(ESCAPE * 1.02, 60).home).toBe(false);
    expect(reach(ESCAPE, Math.PI)).toBe(Infinity);
  });
  it('the flown path is the ellipse the formula says', () => {
    expect(fly(1.15).far).toBeCloseTo(reach(1.15, Math.PI), 1);
    expect(fly(0.8).near).toBeCloseTo(reach(0.8, Math.PI), 1);
  });
  it('too slow and it falls into the stone', () => expect(fly(0.5).near).toBeLessThan(STONE));
  it('each ring has its own speeds, with room for a human hand, and no speed does two', () => {
    const wins = RINGS.map(() => [] as number[]);
    for (let v = 0.4; v <= 1.6; v += 0.01) {
      const f = fly(v, 9);
      if (f.home) f.close.forEach((c, i) => c < RING_SIZE && wins[i].push(Math.round(v * 100)));
    }
    for (const w of wins) expect(w.length).toBeGreaterThanOrEqual(5);
    const all = wins.flat();
    expect(new Set(all).size).toBe(all.length);
  });
  it('the circle keeps its distance', () => {
    const f = fly(1);
    expect(f.far - f.near).toBeLessThan(0.01);
    expect(CIRCLE_SPEED).toBeGreaterThan(4);
  });
});
