import { describe, expect, it } from 'vitest';
import { BOW_STONES, BRACKET_ROUNDS, BRIDGES, LAMP_ROUNDS, LINES, SKY_ROUNDS, SUN_HEIGHT, BOW, bowDistance, bowFoot, bowHeight, brackets, cross, dropsAndSun, liar, lineOf, odd, pillarsOn, reach, reply, skyAt } from '../src/core/SevenDirections';

const ALL = [1, 2, 3, 4, 5, 6, 7];

describe('7D · the third arrow', () => {
  it('is a true cross product: any two directions lie on one line, and the other order points the other way', () => {
    for (const a of ALL)
      for (const b of ALL) {
        if (a === b) { expect(cross(a, b)).toBe(0); continue; }
        expect(LINES.filter((l) => l.includes(a) && l.includes(b))).toHaveLength(1);
        expect(cross(b, a)).toBe(-cross(a, b));
        // a × (a × b) = −b: what a cross product must do, and only 3 and 7 dimensions allow
        expect(cross(a, cross(a, b))).toBe(-b);
      }
  });
  it('the lake can be crossed, not at once from the shore, and never while a bridge points the wrong way', () => {
    const start = { bridges: Array(8).fill(0) as number[] };
    const seen = new Map([[start.bridges.join(), 0]]);
    let edge = [start.bridges], best = -1;
    while (edge.length && best < 0) {
      const next: number[][] = [];
      for (const b of edge) {
        const here = reach(b);
        if (here.has(7)) { best = seen.get(b.join())!; break; }
        const can = pillarsOn(here);
        for (const p of can) for (const q of can) {
          const r = cross(p, q);
          if (Math.abs(r) < 4) continue;
          const to = [...b];
          to[Math.abs(r)] = Math.sign(r);
          if (!seen.has(to.join())) { seen.set(to.join(), seen.get(b.join())! + 1); next.push(to); }
        }
      }
      edge = next;
    }
    expect(best).toBe(4);
    // the sixth pillar's bridge needs one you must walk out to
    expect([[1, 2], [2, 3], [1, 3]].map(([a, b]) => Math.abs(cross(a, b))).sort()).toEqual([4, 5, 7]);
    // and at least one of the bridges needs the backward order
    expect(BRIDGES[5].needs).toBe(-Math.sign(cross(2, 3)));
  });
});

describe('7D · the lamp that lies', () => {
  it('finds any single false lamp, and says so when there is none', () => {
    expect(LAMP_ROUNDS.map(liar)).toEqual([4, 3, 0, 7]);
    const fair = LAMP_ROUNDS[2];
    for (const i of ALL) expect(liar(fair.map((on, k) => (k === i - 1 ? !on : on)))).toBe(i);
  });
  it('putting the liar right quiets all three bells', () => {
    for (const r of LAMP_ROUNDS) {
      const bad = liar(r), right = r.map((on, k) => (k === bad - 1 ? !on : on));
      expect([0, 1, 2].some((b) => odd(right, b))).toBe(false);
    }
  });
});

describe('7D · order is not enough', () => {
  it('for three directions not on one line the two bracketings are always exactly opposite', () => {
    let n = 0;
    for (const a of ALL) for (const b of ALL) for (const c of ALL) {
      if (new Set([a, b, c]).size < 3 || LINES.some((l) => [a, b, c].every((x) => l.includes(x)))) continue;
      n++;
      expect(cross(cross(a, b), c)).toBe(-cross(a, cross(b, c)));
    }
    expect(n).toBe(168);
  });
  it('every stair can be raised, and none by just any brackets', () => {
    for (const row of BRACKET_ROUNDS) {
      const ways = brackets(row), up = ways.filter((w) => w.to > 0).length;
      expect(ways.every((w) => w.to !== 0)).toBe(true);
      expect(up).toBeGreaterThan(0);
      expect(up * 2).toBeLessThanOrEqual(ways.length);
    }
    // the first two want opposite brackets, so a habit from one fails the next
    expect(brackets(BRACKET_ROUNDS[0]).find((w) => w.to > 0)!.order[0]).not.toBe(brackets(BRACKET_ROUNDS[1]).find((w) => w.to > 0)!.order[0]);
  });
});

describe('7D · the rainbow', () => {
  it('there is no bow with the Sun above 42 degrees, and exactly one place where its feet rest on your stones', () => {
    expect(bowFoot(43)).toBeNull();
    expect(bowFoot(41)).not.toBeNull();
    expect(SUN_HEIGHT.slice(0, 2).every((h) => bowFoot(h) === null)).toBe(true);
    const d = BOW_STONES.map((w) => bowDistance(SUN_HEIGHT[2], w));
    expect(new Set(d.map((x) => x.toFixed(2))).size).toBe(3);
    for (const x of d) expect(x).toBeGreaterThan(4);
    // straight ahead its top is 42° − 14° up, and it comes down exactly at its feet
    expect(Math.atan(bowHeight(0, 14))).toBeCloseTo(BOW - (14 * Math.PI) / 180, 5);
    expect(bowHeight(Math.tan(bowFoot(14)!), 14)).toBeCloseTo(0, 5);
    const worlds = [0, 1, 2, 3, 4].flatMap((r) => [0, 1, 2, 3, 4].filter((c) => dropsAndSun(r, c) && bowFoot(SUN_HEIGHT[c]) !== null).map((c) => [r, c]));
    expect(worlds).toEqual([[1, 2], [2, 2], [3, 2]]);
  });
});

describe('7D · seven points, no draw', () => {
  it('no way of filling the seven points leaves nobody with a line', () => {
    for (let m = 0; m < 128; m++) {
      const mine = ALL.filter((p) => m & (1 << (p - 1)));
      if (mine.length !== 4) continue;
      const yours = ALL.filter((p) => !mine.includes(p));
      expect(LINES.some((l) => l.every((p) => mine.includes(p))) || LINES.some((l) => l.every((p) => yours.includes(p)))).toBe(true);
    }
  });
  it('whoever starts can always win, wherever they start; a careless start of mind can still lose', () => {
    for (const first of ALL) {
      const moves = [first];
      while (!lineOf(moves)) moves.push(reply(moves));
      expect(lineOf(moves)!.who).toBe(0);
    }
    // a player who only takes the lowest free point is beaten by the careful doubt
    const lazy: number[] = [];
    while (!lineOf(lazy)) lazy.push(lazy.length % 2 ? reply(lazy) : ALL.find((p) => !lazy.includes(p))!);
    expect(lineOf(lazy)!.who).toBe(1);
  });
});

describe('7D · twenty-eight skies', () => {
  it('each round has a way home, few of them, and never with a single twist', () => {
    for (const r of SKY_ROUNDS) {
      const ways = Array.from({ length: 1 << r.twists.length }, (_, m) => r.twists.map((_, i) => !!(m & (1 << i)))).filter((on) => skyAt(r, on) === 0);
      expect(ways.length).toBeGreaterThan(0);
      expect(ways.length).toBe(1);
      for (const w of ways) expect(w.filter(Boolean).length).toBeGreaterThan(1);
    }
  });
});
