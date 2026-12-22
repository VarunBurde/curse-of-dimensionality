import { describe, expect, it } from 'vitest';
import * as S from '../src/core/SixDirections';

describe('6D · two homes, one step', () => {
  it('every room can be done, each harder than the last', () => {
    const n = S.HOME_ROUNDS.map((r) => S.fewestSteps(r));
    expect(n.every(Number.isFinite)).toBe(true);
    expect(n).toEqual([...n].sort((a, b) => a - b));
    expect(n[2]).toBeLessThanOrEqual(12);
  });
  it('tied together, no walls means the gap could never change', () => {
    const bare = { ...S.HOME_ROUNDS[2], rooms: [Array(7).fill('.......'), Array(7).fill('.......')] as [string[], string[]] };
    // (the rooms' own edges are walls too: away from them a joined step keeps the gap)
    const p = S.stepPair(bare, [3, 3, 2, 4], 1, 0, 'both');
    expect([p[2] - p[0], p[3] - p[1]]).toEqual([-1, 1]);
  });
  it('a wall stops only the one in front of it', () => {
    const r = { ...S.HOME_ROUNDS[0], rooms: [['....#..', ...Array(6).fill('.......')], Array(7).fill('.......')] as [string[], string[]] };
    expect(S.stepPair(r, [3, 0, 3, 0], 1, 0, 'both')).toEqual([3, 0, 4, 0]);
  });
});

/** A person: looks every quarter of a second, a third of a second behind, and only has on/off keys. */
function pilot(round: number, wait = (_: S.Glide, _t: number) => true): number {
  const raft: S.Glide = { x: -4.5, z: 4.2, vx: 0, vz: 0 }, boat: S.Glide = { x: 0, z: 0, vx: 0, vz: 0 }, seen: S.Glide[] = [];
  let px = 0, pz = 0;
  for (let i = 0; i < 60 * 60; i++) {
    const t = i / 60;
    S.ferryAt(S.FERRY_ROUNDS[round], t, boat);
    S.glideStep(raft, px, pz, 1 / 60);
    seen.push({ x: boat.x - raft.x, z: boat.z - raft.z, vx: boat.vx - raft.vx, vz: boat.vz - raft.vz });
    if (i % 15 === 0 && i > 20) {
      const s = seen[i - 20], key = (e: number) => (Math.abs(e) < 0.35 ? 0 : Math.sign(e));
      px = key(s.x * 0.7 + s.vx * 1.6);
      pz = key(s.z * 0.7 + s.vz * 1.6);
    }
    if (S.together(raft, boat) && wait(boat, t)) return t;
  }
  return Infinity;
}
describe('6D · the ferry', () => {
  it('a slow hand can board every one', () => S.FERRY_ROUNDS.forEach((_, i) => expect(pilot(i), `ferry ${i}`).toBeLessThan(45)));
  it('the right place at the wrong speed is not aboard', () => expect(S.together({ x: 0, z: 0, vx: 2, vz: 0 }, { x: 0, z: 0, vx: 0, vz: 0 })).toBe(false));
  it('the last one never comes to rest', () => {
    const b: S.Glide = { x: 0, z: 0, vx: 0, vz: 0 };
    for (let t = 0; t < 12; t += 0.1) expect(Math.hypot(S.ferryAt(S.FERRY_ROUNDS[2], t, b).vx, b.vz)).toBeGreaterThan(S.NEAR_SPEED);
  });
  it('its speed really is how its place changes', () => {
    const a = S.ferryAt(S.FERRY_ROUNDS[2], 2, { x: 0, z: 0, vx: 0, vz: 0 }), b = S.ferryAt(S.FERRY_ROUNDS[2], 2.001, { x: 0, z: 0, vx: 0, vz: 0 });
    expect((b.x - a.x) / 0.001).toBeCloseTo(a.vx, 2);
    expect((b.z - a.z) / 0.001).toBeCloseTo(a.vz, 2);
  });
});

describe('6D · fifteen turns', () => {
  it('six directions make fifteen planes', () => expect(S.PLANES).toHaveLength(15));
  it('one, two, then three turns', () => expect(S.KEY_ROUNDS.map((k) => S.fewestTurns(k))).toEqual([1, 2, 3]));
  it('four quarter turns are none at all', () => {
    let k: S.Key6 = [4, -2, 5];
    for (let i = 0; i < 4; i++) k = S.turnKey(k, 3, 1);
    expect(k).toEqual([4, -2, 5]);
  });
});

function ladderPath(round: S.LadderRound): boolean {
  const seen = new Set<string>(), key = (l: S.Ladder) => [Math.round(l.x * 5), Math.round(l.z * 5), ((Math.round(l.a * 10) % 63) + 63) % 63].join();
  let edge = [{ ...round.start }];
  while (edge.length) {
    const next: S.Ladder[] = [];
    for (const l of edge) {
      if (S.ladderOut(round, l)) return true;
      for (const [x, z, a] of [[0.2, 0, 0], [-0.2, 0, 0], [0, 0.2, 0], [0, -0.2, 0], [0, 0, 0.1], [0, 0, -0.1]]) {
        const q = { x: l.x + x, z: l.z + z, a: l.a + a }, k = key(q);
        if (!seen.has(k) && S.ladderFree(round, q.x, q.z, q.a)) seen.add(k), next.push(q);
      }
    }
    edge = next;
  }
  return false;
}
describe('6D · the ladder', () => {
  it('both corners have a way through', () => S.LADDER_ROUNDS.forEach((r) => expect(ladderPath(r)).toBe(true)));
  it('lantern first cannot be done without the bay', () => expect(ladderPath({ ...S.LADDER_ROUNDS[1], open: S.LADDER_ROUNDS[0].open })).toBe(false));
  it('is shorter than the longest that fits (2√2 lane widths), but not by so much that it is easy', () => {
    expect(S.LADDER).toBeLessThan(2 * Math.SQRT2 * 2);
    expect(S.LADDER).toBeGreaterThan(4);
  });
  it('hands on the keys get it round', () => {
    const r = S.LADDER_ROUNDS[0], l = { ...r.start };
    for (let i = 0; i < 60 * 20 && !S.ladderOut(r, l); i++) S.ladderStep(r, l, 2.4 / 60, -2.4 / 60, l.x > -2.2 ? -1.15 / 60 : 0);
    expect(S.ladderOut(r, l)).toBe(true);
  });
});

describe('6D · the butterfly', () => {
  const lands = [0, 1, 2, 3].map((b) => S.flight(b >> 1, b & 1));
  it('one of four comes down on your side, and it is not the one you get for doing nothing', () => {
    expect(lands.filter((l) => l === 'grass')).toHaveLength(1);
    expect(lands[0]).not.toBe('grass');
    expect(new Set(lands).size).toBe(4);
  });
  it('the flights look the same at first, and nothing alike at the end', () => {
    const p = S.nudged(0, 0), q = S.nudged(1, 0), gap = () => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    for (let i = 0; i < 400; i++) S.lorenzStep(p, S.KITE_STEP), S.lorenzStep(q, S.KITE_STEP);
    expect(gap()).toBeLessThan(0.5);
    let most = 0;
    for (let i = 400; i < S.KITE_STEPS; i++) S.lorenzStep(p, S.KITE_STEP), S.lorenzStep(q, S.KITE_STEP), (most = Math.max(most, gap()));
    expect(most).toBeGreaterThan(10);
  });
});

describe('6D · as a being', () => {
  it('every map has a way through, and the straight way is shut', () => {
    for (const r of S.MAP_ROUNDS) {
      expect(S.mapJoined(r)).toBe(true);
      expect(S.mapJoined(r, (a, b) => b === 0 || a === S.MAP_W - 1)).toBe(false);
    }
  });
  it('co-op: the third player starts on free ground', () => S.MAP_ROUNDS.forEach((r) => expect(S.mapFree(r, 7, 7)).toBe(true)));
  it('some speeds bring all three faces round, most never do', () => {
    for (const p of S.SPIN_ROUNDS) {
      let good = 0;
      for (let a = 1; a <= S.SPIN_MAX; a++) for (let b = 1; b <= S.SPIN_MAX; b++) for (let c = 1; c <= S.SPIN_MAX; c++) if (S.facingBeat(p, [a, b, c]) > 0) good++;
      expect(good).toBeGreaterThan(0);
      expect(good).toBeLessThan(8);
      expect(S.facingBeat(p, [1, 1, 1])).toBe(-1);
      expect(S.facingBeat(p, [1, 2, 3])).toBeGreaterThan(0);
    }
  });
  it('on a line two can never pass, on a page and in space they can', () => {
    const line = [2, 0, 0], page = [2, 0, 0], space = [2, 0, 0];
    for (let i = 0; i < 400; i++) S.moveArrow(line, [-0.1, 0.1, 0.1], 1);
    expect(line[0]).toBeGreaterThanOrEqual(S.APART);
    for (let i = 0; i < 20; i++) S.moveArrow(page, [0, 0.1, 0], 2), S.moveArrow(space, [0, 0, 0.1], 3);
    for (let i = 0; i < 50; i++) S.moveArrow(page, [-0.1, 0, 0], 2), S.moveArrow(space, [-0.1, 0, 0], 3);
    expect(page[0]).toBeLessThan(-1);
    expect(space[0]).toBeLessThan(-1);
    expect(Math.hypot(...page)).toBeGreaterThanOrEqual(S.APART);
  });
});
