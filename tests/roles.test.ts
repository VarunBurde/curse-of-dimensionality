import { describe, expect, it } from 'vitest';
import { blockedKeys, jobInfo, jobsFor } from '../src/core/Roles';
import { STAGE_CATALOG } from '../src/core/types';

describe('Co-op jobs: everyone has a different power', () => {
  it('3 players each get a different job, rotating every stage', () => {
    for (let stage = 0; stage < STAGE_CATALOG.length; stage++) {
      const all = [0, 1, 2].map((slot) => jobsFor(stage, slot, 3)[0]);
      expect(new Set(all).size).toBe(3);
    }
    expect(jobsFor(0, 0, 3)).not.toEqual(jobsFor(1, 0, 3));
  });

  it('2 players split all three powers between them', () => {
    for (let stage = 0; stage < STAGE_CATALOG.length; stage++) {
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

  it('in 4D everyone shuts a wall of their own, and has a turn of the double spin', () => {
    for (const job of [0, 1, 2]) {
      expect(blockedKeys(4, [job], 3, 1).has('Space')).toBe(false);
      for (const key of ['KeyQ', 'KeyE', 'KeyZ', 'KeyC', 'Space']) expect(blockedKeys(4, [job], 3, 5).has(key), `${job} ${key}`).toBe(false);
    }
  });

  it('solo players keep every power', () => {
    expect(jobsFor(3, 0, 1)).toEqual([0, 1, 2]);
    expect(blockedKeys(3, [0, 1, 2], 1, 0).size).toBe(0);
  });
});

import { isMyPart, myPartsLabel, partColour } from '../src/core/TeamParts';

describe('Co-op parts: everyone gets their own share of a team puzzle', () => {
  const team = (rank: number, size: number) => ({ rank, size, colours: ['#f5c451', '#22d3ee', '#f472b6'].slice(0, size) });
  it('splits parts between players, and gives every part to a solo player', () => {
    expect([0, 1, 2].filter((i) => isMyPart(i, team(0, 3)))).toEqual([0]);
    expect([0, 1, 2].filter((i) => isMyPart(i, team(1, 2)))).toEqual([1]);
    expect([0, 1, 2].filter((i) => isMyPart(i, team(0, 1)))).toEqual([0, 1, 2]);
  });
  it('draws each part in its owner colour and names your parts', () => {
    expect(partColour(1, team(0, 2))).toBe('#22d3ee');
    expect(myPartsLabel(3, team(0, 2), 'mirror')).toBe('the 2 GOLD mirrors');
    expect(myPartsLabel(3, team(1, 2), 'mirror')).toBe('the CYAN mirror');
    expect(myPartsLabel(3, team(0, 1), 'mirror')).toBe('all the mirrors');
  });

  it('in the human-scale worlds (5D+) nobody\'s keys are blocked: every human has every power', () => {
    for (let stage = 5; stage < STAGE_CATALOG.length; stage++) {
      for (let slot = 0; slot < 3; slot++) {
        expect(blockedKeys(stage, jobsFor(stage, slot, 3), 3, 0).size).toBe(0);
      }
      for (let j = 0; j < 3; j++) expect(jobInfo(stage, j).title.length).toBeGreaterThan(2);
    }
  });
});
