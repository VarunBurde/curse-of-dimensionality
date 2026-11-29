import { describe, expect, it } from 'vitest';
import { blockedKeys, jobsFor } from '../src/core/Roles';

describe('Co-op jobs: everyone has a different power', () => {
  it('3 players each get a different job, rotating every stage', () => {
    for (let stage = 0; stage < 8; stage++) {
      const all = [0, 1, 2].map((slot) => jobsFor(stage, slot, 3)[0]);
      expect(new Set(all).size).toBe(3);
    }
    expect(jobsFor(0, 0, 3)).not.toEqual(jobsFor(1, 0, 3));
  });

  it('2 players split all three powers between them', () => {
    for (let stage = 0; stage < 8; stage++) {
      const a = jobsFor(stage, 0, 2);
      const b = jobsFor(stage, 1, 2);
      expect([...a, ...b].sort()).toEqual([0, 1, 2]);
    }
  });

  it("you can't use another player's power, but the breakout SPACE is everyone's", () => {
    const handIn2D = blockedKeys(2, [0], 3, 0);
    expect(handIn2D.has('KeyQ')).toBe(false); // the hand turns the donut
    expect(handIn2D.has('Space')).toBe(true); // only the key grabber pulls the key
    expect(handIn2D.has('KeyH')).toBe(true); // only the seer
    expect(handIn2D.has('KeyW')).toBe(false); // everyone walks
    expect(blockedKeys(2, [0], 3, 2).has('Space')).toBe(false); // breakout: personal
    expect(blockedKeys(0, [1], 3, 2).has('KeyA')).toBe(false); // 0D tear: everyone holds A+D
  });

  it('solo players keep every power', () => {
    expect(jobsFor(3, 0, 1)).toEqual([0, 1, 2]);
    expect(blockedKeys(3, [0, 1, 2], 1, 0).size).toBe(0);
  });
});
