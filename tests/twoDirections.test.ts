import { describe, expect, it } from 'vitest';
import { across, BELLS, gapAt, hitsGate, LAMP_Z, rings, ROUNDS, SCREEN_Z, shadowAt, shadowSize, shadowTop } from '../src/core/TwoDirections';

describe('2D rules: the shadow that outruns you', () => {
  it('half way to the lamp you are twice as big, and twice as fast', () => {
    const z = (LAMP_Z + SCREEN_Z) / 2;
    expect(shadowSize(z)).toBeCloseTo(2);
    expect(shadowAt(-3, z) - shadowAt(-2, z)).toBeCloseTo(-2);
    expect(shadowSize(SCREEN_Z)).toBe(1);
  });
  it('a bell needs you near the lamp, the gate needs you near the screen', () => {
    for (const b of BELLS) expect(shadowTop(-3)).toBeLessThan(b.y);
    expect(hitsGate(-6 / shadowSize(1), 1, 3.3)).toBe(true);
    expect(hitsGate(-6 / shadowSize(-4), -4, 2.85)).toBe(false);
    expect(hitsGate(-6 / shadowSize(-5), -5, gapAt(1, 0))).toBe(true);
  });
  it('from each bell a walker gets under the gate in time, with seconds to spare', () => {
    const runs: [number, number[][]][] = [[1, [[-4.7, 0.9], [-7.2, -4.2], [-3.6, -4.2]]], [2, [[-2.05, 1], [-3.9, -4.4], [-6.6, -4.4]]]];
    for (const [round, path] of runs) {
      expect(rings(ROUNDS[round].bell, path[0][0], path[0][1])).toBe(true);
      let left = ROUNDS[round].seconds;
      for (let i = 1; i < path.length; i++) {
        const [a, b] = [path[i - 1], path[i]], far = Math.hypot(b[0] - a[0], b[1] - a[1]), steps = Math.ceil((far / 4.6) * 60);
        for (let s = 1; s <= steps; s++) {
          left -= 1 / 60;
          expect(hitsGate(a[0] + ((b[0] - a[0]) * s) / steps, a[1] + ((b[1] - a[1]) * s) / steps, gapAt(round, left))).toBe(false);
        }
      }
      expect(across(round, path[2][0], path[2][1])).toBe(true);
      expect(left).toBeGreaterThan(2);
    }
  });
});
