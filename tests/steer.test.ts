import { describe, expect, it } from 'vitest';
import { steer } from '../src/core/Steer';

const run = (v: { x: number; y: number }, tx: number, tz: number, seconds: number, fps: number) => {
  for (let i = 0; i < seconds * fps; i++) steer(v, tx, tz, 36 / fps);
  return v;
};

describe('steer', () => {
  it('gathers speed, then holds it exactly', () => {
    const v = { x: 0, y: 0 };
    steer(v, 4.6, 0, 36 / 60);
    expect(v.x).toBeCloseTo(0.6);
    expect(run(v, 4.6, 0, 0.5, 60)).toEqual({ x: 4.6, y: 0 });
  });
  it('comes to a dead stop, never past it', () => {
    expect(run({ x: 7.2, y: -3 }, 0, 0, 0.5, 60)).toEqual({ x: 0, y: 0 });
  });
  it('takes the same time at 30 and 120 frames a second', () => {
    expect(run({ x: 0, y: 0 }, 7.2, 0, 0.1, 30).x).toBeCloseTo(run({ x: 0, y: 0 }, 7.2, 0, 0.1, 120).x);
  });
});
