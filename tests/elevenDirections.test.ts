import { describe, expect, it } from 'vitest';
import { BEATS, crosses, GUESTS, kick, mangoIs, ORCHARDS, ROAD, roadWidth, sheetGap, slack, STRETCHES, swingStep, type Swing } from '../src/core/ElevenDirections';
import { ECHOES, LIAR_LAMPS, NEED, sweep } from '../src/core/ElevenEchoes';
import { liar } from '../src/core/SevenDirections';

describe('11D rules', () => {
  it('eight times the coupling gives four times the width, and each stretch wants its own setting', () => {
    expect(roadWidth(3) / roadWidth(0)).toBeCloseTo(4);
    const ways = (i: number, speed = 4.6) => [0, 1, 2, 3, 4].filter((n) => crosses(STRETCHES[i], n, ROAD[i][0] - ROAD[i][1], speed));
    expect(ways(0)).toEqual([1, 2]); // hair-thin, or jammed under the arch
    expect(ways(1)).toEqual([3, 4]); // it shrinks: start wide
    expect(ways(2)).toEqual([1]); // it grows: start thin
    expect(ways(1, 7.2).length && ways(2, 7.2).length).toBeTruthy();
    expect(crosses(STRETCHES[2], 1, 10.5, 4.6, 2.5)).toBe(false); // dawdle, and it jams
  });
  it('sheets touch if pushed in time, and never by hammering', () => {
    const play = (inTime: boolean) => {
      const s: Swing[] = [[0.3, 0], [0.3, 0]];
      let wait = [0, 0];
      for (let t = 0; t < 45; t += 1 / 60) {
        s.forEach((x, i) => {
          swingStep(x, i, 1 / 60);
          wait[i] -= 1 / 60;
          if (wait[i] <= 0 && (!inTime || (x[1] > 0 && Math.abs(x[0]) < 0.25))) {
            kick(x);
            wait[i] = inTime ? 1 : BEATS[i] / 2;
          }
        });
        if (sheetGap(s[0], s[1]) <= 0) return t;
      }
      return Infinity;
    };
    expect(play(true)).toBeLessThan(35);
    expect(play(false)).toBe(Infinity);
  });
  it('every lamp has an answer, and not every answer is right', () => {
    expect(ECHOES).toHaveLength(11);
    expect(NEED).toBe(3);
    expect(liar(LIAR_LAMPS)).toBe(6);
    for (const e of ECHOES) {
      const tries = e.kind === 'dial' ? Array.from({ length: e.max! + 1 }, (_, v) => v) : Array.from({ length: 200 }, (_, i) => sweep((i / 200) * e.period!, e.period!));
      const good = tries.filter((v) => e.right(v)).length / tries.length;
      expect(good, e.ask).toBeGreaterThan(0.05);
      expect(good, e.ask).toBeLessThan(0.62);
      if (e.kind === 'dial') expect(e.right(e.start!), e.ask).toBe(false);
    }
  });
  it('one bubble in three has a ripe mango: first the shallowest, then the middle, then the deepest', () => {
    const good = ORCHARDS.map((o) => [0, 1, 2].filter((i) => mangoIs(o, i) === 'ripe'));
    expect(good).toEqual([[2], [0], [2]]);
    expect(mangoIs(ORCHARDS[1], 1)).toBe('rotten');
  });
  it('one shell holds each guest: 7 round a 2-sheet, 4 round a 5-sheet, always adding to 9', () => {
    const shells = GUESTS.map((g) => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((k) => slack(g, k) === 0));
    expect(shells).toEqual([[1], [2], [1], [7], [4]]);
  });
});
