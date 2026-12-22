import { describe, expect, it } from 'vitest';
import { cornerBallRadius, shellFraction } from '../src/core/expedition/Laws';
import {
  AIM_MAX, DIALS, FALL_ROUNDS, FLAMES, LAMPS, LIGHT_ROUNDS, NET, PEEL_ROUNDS, PEG, REACH_ROUNDS, SEEDS, UNKNOWN,
  drops, hide, heard, lampPossible, lampsLeft, landing, learned, seedDepth, tooFast, trace,
} from '../src/core/NineDirections';

describe('9D · the curse', () => {
  it('hides one lamp in 19,683', () => {
    expect(LAMPS).toBe(19683);
    expect(lampsLeft(Array(DIALS).fill(UNKNOWN))).toBe(LAMPS);
  });
  it('is always found one direction at a time, within the flames', () => {
    for (let run = 0; run < 300; run++) {
      const at = Array(DIALS).fill(0), right = hide(at), possible = Array(DIALS).fill(UNKNOWN);
      expect(right.filter((r, i) => r !== at[i]).length).toBeGreaterThanOrEqual(6);
      let turns = 0;
      const turn = (d: number, to: number) => {
        possible[d] = learned(possible[d], at[d], to, heard(at[d], to, right[d]));
        at[d] = to;
        turns++;
        expect(possible[d] & (1 << right[d])).toBeTruthy();
      };
      for (let d = 0; d < DIALS; d++) {
        turn(d, 1);
        if (!(possible[d] & 2)) turn(d, possible[d] & 1 ? 0 : 2);
      }
      expect(at).toEqual(right);
      expect(turns).toBeLessThanOrEqual(FLAMES);
      expect(lampsLeft(possible)).toBe(1);
    }
  });
  it('puts out two lamps in three each time a dial is settled', () => {
    const possible = Array(DIALS).fill(UNKNOWN);
    possible[4] = 2;
    let lit = 0;
    for (let i = 0; i < LAMPS; i++) if (lampPossible(i, possible)) lit++;
    expect(lit).toBe(LAMPS / 3);
  });
});

describe('9D · falling water', () => {
  it('has exactly one gentle way down each round', () => {
    FALL_ROUNDS.forEach(({ height, limits }, r) => {
      const pegs = Array.from({ length: height / PEG - 1 }, (_, i) => (i + 1) * PEG), good: number[][] = [];
      if (limits.length === 2) for (const a of pegs) tooFast(r, [a]) < 0 && good.push([a]);
      else for (const a of pegs) for (const b of pegs) b < a && tooFast(r, [a, b]) < 0 && good.push([a, b]);
      expect(good.length).toBe(1);
      expect(drops(height, good[0]).reduce((s, h) => s + h)).toBe(height);
    });
  });
  it('needs a quarter of the height for half the speed', () => expect(landing(1)).toBeCloseTo(landing(4) / 2, 12));
});

describe('9D · bent light', () => {
  it('bends by 4GM/c²b when it passes far away', () => {
    const aim = 22, { path, end } = trace(0, aim), [a, b] = path.slice(-2);
    const turned = (aim * Math.PI) / 180 - Math.atan2(b[1] - a[1], a[0] - b[0]);
    expect(end).toBe('past');
    // (its own pull brings the light a little nearer than the straight line would pass)
    const nearest = Math.min(...path.map(([x, y]) => Math.hypot(x, y)));
    expect(Math.abs((turned * nearest) / LIGHT_ROUNDS[0].dark[0].bend - 1)).toBeLessThan(0.03);
  });
  it('reaches the lamp over and under, never straight on, with room for a hand', () => {
    LIGHT_ROUNDS.forEach((_, r) => {
      for (const side of [1, -1]) {
        const hits: number[] = [];
        for (let a = 0; a <= AIM_MAX; a += 0.05) if (trace(r, side * a).end === 'lamp') hits.push(a);
        expect(hits.length * 0.05).toBeGreaterThan(0.6);
      }
      expect(trace(r, 0).end).toBe('dark');
    });
  });
});

describe('9D · peel and corners', () => {
  it('catches enough only at the skin', () => {
    PEEL_ROUNDS.forEach(({ n, need }) => {
      const caught = (c: number) => Array.from({ length: SEEDS }, (_, i) => seedDepth(n, i)).filter((d) => Math.abs(d - c) <= NET / 2).length;
      expect(caught(1 - NET / 2)).toBeGreaterThanOrEqual(need);
      expect(caught(0.5)).toBeLessThan(need);
    });
    expect(shellFraction(9, NET)).toBeCloseTo(0.925, 3);
  });
  it('touches the walls in nine directions', () => REACH_ROUNDS.forEach(({ reach, n }) => expect(cornerBallRadius(n)).toBeCloseTo(reach, 12)));
});
