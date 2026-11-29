import { describe, expect, it } from 'vitest';
import { computeSonar, echoReturnTime, LineObject } from '../src/core/Senses';

const wall = (min: number, max: number, color = 'gold'): LineObject => ({ min, max, strength: 1, color });

describe('computeSonar (a creature on a line pings and listens)', () => {
  it('hears the nearest solid thing ahead and behind, measured from its own nose and tail', () => {
    const { ahead, behind } = computeSonar(0, 0.5, [wall(3, 4, 'a'), wall(-6, -5, 'b')], 16);
    expect(ahead).toHaveLength(1);
    expect(ahead[0].distance).toBeCloseTo(2.5);
    expect(ahead[0].color).toBe('a');
    expect(behind[0].distance).toBeCloseTo(4.5);
  });

  it('cannot hear past a solid object: in 1D nothing can get around it', () => {
    const { ahead } = computeSonar(0, 0.5, [wall(6, 7, 'far'), wall(2, 3, 'near')], 16);
    expect(ahead.map((e) => e.color)).toEqual(['near']);
  });

  it('soft things echo faintly and let the ping continue', () => {
    const beacon: LineObject = { min: 2, max: 3, strength: 0.4, color: 'beacon', soft: true };
    const { ahead } = computeSonar(0, 0.5, [beacon, wall(8, 9, 'wall')], 16);
    expect(ahead.map((e) => e.color)).toEqual(['beacon', 'wall']);
  });

  it('nearer echoes are stronger and come back sooner; beyond range is silence', () => {
    const near = computeSonar(0, 0, [wall(2, 3)], 16).ahead[0];
    const far = computeSonar(0, 0, [wall(12, 13)], 16).ahead[0];
    expect(near.strength).toBeGreaterThan(far.strength);
    expect(echoReturnTime(near.distance)).toBeLessThan(echoReturnTime(far.distance));
    expect(computeSonar(0, 0, [wall(20, 21)], 16).ahead).toHaveLength(0);
  });
});
