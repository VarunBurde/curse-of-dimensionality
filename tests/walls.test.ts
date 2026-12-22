import { describe, expect, it } from 'vitest';
import { wallStops } from '../src/core/Walls';

// The terrace's west wall in 5D, and the margin a body keeps from it
const wall = [-11.1, -10.9, -22, -14] as const;

describe('walls', () => {
  it('stop you from outside', () => {
    expect(wallStops(wall, -11.5, -18, -11.35, -18)).toBe(true);
    expect(wallStops(wall, -11.6, -18, -11.5, -18)).toBe(false);
  });

  it('let you out the near side when you have dropped beside one, but never through', () => {
    // (stepping off the terrace lands you at x = -11.2, inside the margin)
    let x = -11.2;
    for (let i = 0; i < 20 && !wallStops(wall, x, -18, x - 0.05, -18); i++) x -= 0.05;
    expect(x).toBeLessThan(-11.4);
    expect(wallStops(wall, -11.2, -18, -11.1, -18)).toBe(true);
    // Not even in one long frame, out of the far side
    expect(wallStops(wall, -11.2, -18, -10.7, -18)).toBe(true);
  });
});
