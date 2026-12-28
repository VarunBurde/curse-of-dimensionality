import { describe, expect, it } from 'vitest';
import { ANSWER, CIRCLE, GRACE, NEAR, PLAY, SHOWN, START, Tag, reach, type Runner } from '../src/core/world/Tag';
import { HALF } from '../src/core/world/Globe';
import { SharedWorld } from '../src/net/SharedWorld';
import type { SharedField } from '../src/core/types';

/** A room of players joined by the real network layer; slot 0 is the host. */
function room(n = 2) {
  const at: (Runner | null)[] = [0, 1, 2].map((i) => (i < n ? { x: i * 10, y: 0, z: 0, era: 0 } : null)),
    tags = Array.from({ length: n }, () => new Tag()),
    nets = tags.map((t, me) => {
      const w = new SharedWorld(),
        fields: SharedField[] = [
          { key: 's', kind: 'host', get: () => t.state, set: (v) => t.hear(v) },
          ...[0, 1, 2].map((i): SharedField => ({ key: 'r' + i, kind: 'any', get: () => t.rows[i], set: (v) => i !== me && t.hearRow(i, v) })),
        ];
      w.bind(1, fields);
      return w;
    });
  let now = 1;
  const run = (secs: number) => {
    for (let k = 0; k < secs * 10; k++) {
      now += 0.1;
      tags.forEach((t, i) => t.update(now, !i, at));
      nets.forEach((w, i) => {
        const p = w.collectLocal(!i, now * 1000);
        if (p) nets.forEach((o, j) => j !== i && o.applyRemote(p, !i, !j, now * 1000, w.versionsOf(p)));
      });
    }
  };
  const start = (by = 0) => {
    tags[by].challenge(by);
    run(0.5);
    tags.forEach((t, i) => t.asks(i) && t.answer(i, true));
    run(0.5);
  };
  return { at, tags, run, start, kinds: (i: number) => tags[i].told.map((t) => t.kind) };
}

describe('tag', () => {
  it('begins when a friend says yes, whoever of them asked, with the asker it', () => {
    for (const by of [0, 1]) {
      const { tags, start } = room();
      start(by);
      for (const t of tags) expect([t.phase, t.it, t.plays(0), t.plays(1), t.plays(2)]).toEqual([2, by, true, true, false]);
    }
  });
  it('does not begin on a no, without an answer, or with nobody near', () => {
    const a = room();
    a.tags[0].challenge(0);
    a.run(0.5);
    expect([a.tags[1].asks(1), a.tags[0].asks(0)]).toEqual([true, false]);
    a.tags[1].answer(1, false);
    a.run(0.5);
    expect([a.tags[0].phase, a.kinds(0), a.kinds(1)]).toEqual([0, ['asked', 'nobody'], ['asked', 'nobody']]);
    a.tags[1].challenge(1);
    a.run(ANSWER + 1);
    expect(a.tags[1].phase).toBe(0);
    a.at[1]!.x = NEAR + 5;
    a.tags[0].challenge(0);
    a.run(1);
    expect(a.tags[0].phase).toBe(0);
  });
  it('catches whoever comes inside the circle, who is then it, and cannot catch straight back', () => {
    const { at, tags, run, start, kinds } = room();
    start();
    at[1]!.x = CIRCLE - 0.5;
    run(START - 2);
    expect(tags[0].it).toBe(0); // (it counts first)
    run(2);
    expect(tags.map((t) => t.it)).toEqual([1, 1]);
    run(GRACE - 1);
    expect(tags[0].it).toBe(1);
    at[0]!.x = 20;
    run(4);
    expect(tags[0].it).toBe(1);
    at[1]!.x = 20 - CIRCLE - 0.3;
    run(1);
    expect(tags[0].it).toBe(1);
    at[1]!.x += 0.5;
    run(0.4);
    expect(tags.map((t) => t.it)).toEqual([0, 0]);
    expect(kinds(1)).toEqual(['asked', 'begun', 'caught', 'caught']);
  });
  it('does not reach up on to a roof', () => {
    const { at, tags, run, start } = room();
    start();
    Object.assign(at[1]!, { x: 1, y: 4 });
    run(START + 3);
    expect(tags[0].it).toBe(0);
  });
  it('is played over the whole world: far away, at any speed, on wings and in other times', () => {
    const { at, tags, run, start } = room();
    start();
    Object.assign(at[1]!, { x: 400, z: -300 });
    run(START + 2);
    expect([tags[0].phase, tags[0].it]).toEqual([2, 0]);
    // it rides past at 220 m a second, twenty-two metres between one word and the next
    at[0] = { x: 389, y: 0, z: -298, era: 0 };
    run(0.1);
    expect(tags[0].it).toBe(0);
    at[0]!.x = 411;
    run(0.1);
    expect(tags[0].it).toBe(1);
    // …and back, but too high up; then in another time
    run(GRACE + 0.5);
    Object.assign(at[1]!, { x: 411, y: 9 });
    run(0.5);
    expect(tags[0].it).toBe(1);
    Object.assign(at[1]!, { y: 0, era: -1 });
    run(0.5);
    expect(tags[0].it).toBe(1);
    at[0]!.era = -1;
    run(0.2);
    expect(tags[0].it).toBe(0);
  });
  it('does not catch those whom a traveller only passes over on the map', () => {
    const { at, tags, run, start } = room();
    start();
    at[1]!.x = 100;
    run(START + 2);
    at[0]!.x = 200;
    run(0.3);
    expect(tags[0].it).toBe(0);
  });
  it('ends with the time, against whoever is it, and the next game begins with the other', () => {
    const { tags, run, start } = room();
    start();
    run(START + PLAY);
    for (const t of tags) expect([t.phase, t.told.at(-1)]).toEqual([3, { kind: 'over', it: 0 }]);
    run(SHOWN + 1);
    expect(tags[1].phase).toBe(0);
    start();
    expect([tags[1].phase, tags[1].it]).toEqual([2, 1]);
  });
  it('is called off when one of two leaves, and goes on when one of three does', () => {
    const a = room();
    a.start();
    a.tags[1].quit(1);
    a.run(0.5);
    expect([a.tags[0].phase, a.kinds(0).at(-1)]).toEqual([0, 'off']);
    const b = room(3);
    b.start();
    expect([0, 1, 2].map((i) => b.tags[2].plays(i))).toEqual([true, true, true]);
    b.at[0] = null; // (it is gone)
    b.run(0.5);
    expect([b.tags[2].phase, b.tags[2].it, b.tags[2].plays(0)]).toEqual([2, 1, false]);
  });
  it('keeps the same score on every screen: how long each was it, and whom they caught', () => {
    const { at, tags, run, start } = room();
    start();
    run(START + 20);
    at[1]!.x = 1;
    run(0.5);
    at[1]!.x = 60;
    run(PLAY - 18);
    for (const t of tags) {
      expect([t.phase, t.it, t.catches]).toEqual([3, 1, [1, 0, 0]]);
      expect(t.heldFor(0, 0)).toBeCloseTo(20, 0);
      expect(t.heldFor(0, 0) + t.heldFor(1, 0)).toBeCloseTo(PLAY, 0);
    }
    expect(tags[0].heldFor(1, 0)).toBeCloseTo(tags[1].heldFor(1, 0), 5);
  });
  it('credits nobody with a catch when whoever is it goes home', () => {
    const { at, tags, run, start } = room(3);
    start();
    run(START + 1);
    at[0] = null;
    run(0.5);
    expect([tags[2].told.at(-1), tags[2].catches]).toEqual([{ kind: 'caught', it: 1, by: -1 }, [0, 0, 0]]);
  });
  it('is played over the seam of the world, and reaches further at speed', () => {
    const { at, tags, run, start } = room();
    start();
    Object.assign(at[0]!, { x: HALF - 1 });
    Object.assign(at[1]!, { x: 30 - HALF });
    run(START + 1);
    expect(tags[0].it).toBe(0);
    at[1]!.x = 1 - HALF;
    run(0.2);
    expect(tags.map((t) => t.it)).toEqual([1, 1]);
    at[0]!.x = HALF - 10;
    run(GRACE + 0.5);
    expect(tags[0].it).toBe(1);
    at[1]!.pace = 200;
    run(0.2);
    expect(tags[0].it).toBe(0);
    expect([reach(), reach(8), reach(999)]).toEqual([CIRCLE, CIRCLE, 12]);
  });
  it('believes nothing that makes no sense', () => {
    const t = new Tag(),
      was = t.state;
    for (const bad of [null, [], Array(7).fill(NaN), [1, 7, 0, 0, 3, 0, 0], [1, 2, 5, 0, 3, 0, 0], [1, 2, -1, 0, 3, 0, 0]]) t.hear(bad);
    expect(t.state).toBe(was);
    t.hearRow(1, [1, -2, 0, 0]);
    expect(t.rows[1]).toEqual([0, 0, 0, 0]);
  });
});
