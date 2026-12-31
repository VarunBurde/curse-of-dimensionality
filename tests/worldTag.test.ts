import { describe, expect, it } from 'vitest';
import { ANSWER, CIRCLE, FLEET, GRACE, NEAR, PLAY, READY, RESTED, SECOND_WIND, SHOWN, START, Tag, reach, type Runner } from '../src/core/world/Tag';
import { Explorer, still } from '../src/core/world/Explorer';
import { HALF, apart, gap, wrap } from '../src/core/world/Globe';
import { ground } from '../src/core/world/Land';
import { HIGHWAY_HALF, HIGHWAYS, highwayNear } from '../src/core/world/Outland';
import { MOST } from '../src/core/world/Ramps';
import { Realm } from '../src/core/world/Realm';
import { LEAD, STARTS, standAt } from '../src/core/world/StartLine';
import { SharedWorld } from '../src/net/SharedWorld';
import type { SharedField } from '../src/core/types';

/** A room of players joined by the real network layer; slot 0 is the host. */
function room(n = 2) {
  const at: (Runner | null)[] = [0, 1, 2].map((i) => (i < n ? { x: i * 10, y: 0, z: 0, era: 0 } : null)),
    tags = Array.from({ length: n }, () => new Tag()),
    join = (t: Tag, me: number) => {
      const w = new SharedWorld(),
        fields: SharedField[] = [
          { key: 's', kind: 'host', get: () => t.state, set: (v) => t.hear(v) },
          ...[0, 1, 2].map((i): SharedField => ({ key: 'r' + i, kind: 'any', get: () => t.rows[i], set: (v) => t.hearRow(i, v, i === me) })),
          { key: 'e', kind: 'host', get: () => t.tally, set: (v) => t.hearTally(v) },
          { key: 'l', kind: 'host', get: () => t.losses, set: (v) => t.hearLosses(v) },
        ];
      w.bind(1, fields);
      return w;
    },
    nets = tags.map(join);
  let now = 1;
  /** Slot i is somebody's fresh page: all they know is what the host sends. */
  const rejoin = (i: number) => {
    nets[i] = join((tags[i] = new Tag()), i);
    const all = nets[0].snapshot();
    nets[i].applyRemote(JSON.parse(JSON.stringify(all)), true, false, now * 1000, nets[0].versionsOf(all));
  };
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
  const start = (by = 0, road = false) => {
    tags[by].challenge(by, road);
    run(0.5);
    tags.forEach((t, i) => t.asks(i) && t.answer(i, true));
    run(0.5);
  };
  return { at, tags, run, start, rejoin, kinds: (i: number) => tags[i].told.map((t) => t.kind) };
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
  it('is called off when one of two leaves before the go, and goes on when one of three does', () => {
    const a = room();
    a.start();
    a.tags[1].quit(1);
    a.run(0.5);
    for (const t of a.tags) expect([t.phase, t.told.at(-1), t.losses]).toEqual([0, { kind: 'off' }, [0, 0, 0]]);
    const b = room(3);
    b.start();
    expect([0, 1, 2].map((i) => b.tags[2].plays(i))).toEqual([true, true, true]);
    b.at[0] = null; // (it is gone)
    b.run(0.5);
    expect([b.tags[2].phase, b.tags[2].it, b.tags[2].plays(0)]).toEqual([2, 1, false]);
  });
  it('ends with a result when one of two leaves after the go: it loses by leaving, and nobody does when a runner leaves', () => {
    for (const [leaver, loser, losses] of [[0, 0, [1, 0, 0]], [1, -1, [0, 0, 0]]] as const)
      for (const how of ['quits', 'is gone']) {
        const { at, tags, run, start } = room();
        start();
        run(START + 19.5);
        if (how === 'quits') tags[leaver].quit(leaver);
        else at[leaver] = null;
        run(0.5);
        for (const t of tags) {
          expect([t.phase, t.settled, t.it, t.leavers, t.loser, t.losses, t.told.at(-1)]).toEqual([3, true, 0, 1 << leaver, loser, losses, { kind: 'over', it: 0 }]);
          expect([t.has(0), t.has(1)]).toEqual([true, true]);
          expect(t.heldFor(0, 0)).toBeCloseTo(20, 0);
        }
        run(SHOWN + 1);
        for (const t of tags) expect([t.phase, t.leavers, t.losses]).toEqual([0, 0, losses]);
      }
  });
  it('hears the first challenge of whoever comes back, or of a new friend in their place', () => {
    const { tags, run, start, rejoin } = room();
    for (let k = 0; k < 3; k++) {
      tags[1].challenge(1);
      run(0.5);
      tags[0].answer(0, false);
      run(0.5);
    }
    rejoin(1);
    run(1);
    expect(tags[0].phase).toBe(0); // (coming back is no challenge)
    start(1);
    expect(tags.map((t) => t.phase)).toEqual([2, 2]);
  });
  it('counts who has lost over the rounds, the same for whoever comes later, and from nothing for a new friend', () => {
    const { tags, run, start, rejoin } = room();
    for (let k = 0; k < 3; k++) {
      start();
      run(START + PLAY + SHOWN + 1);
    }
    expect(tags.map((t) => t.losses)).toEqual([[2, 1, 0], [2, 1, 0]]);
    tags[0].meet(1, 'Ann');
    rejoin(1);
    tags[0].meet(1, 'Ann');
    expect(tags[1].losses).toEqual([2, 1, 0]);
    tags[0].meet(1, 'Ben');
    run(0.5);
    expect(tags.map((t) => t.losses)).toEqual([[2, 0, 0], [2, 0, 0]]);
    tags[1].hearLosses([1, -1, 0]);
    expect(tags[1].losses).toEqual([2, 0, 0]);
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
    for (const bad of [null, [], Array(7).fill(NaN), [1, 7, 0, 0, 3, 0, 0], [1, 2, 5, 0, 3, 0, 0], [1, 2, -1, 0, 3, 0, 0], [1, 3, 0, 0, 3, 0, -8], [1, 3, 0, 0, 3, 0, -0.5]]) t.hear(bad);
    expect(t.state).toBe(was);
    t.hearRow(1, [1, -2, 0, 0]);
    expect(t.rows[1]).toEqual([0, 0, 0, 0]);
  });
  it('counts a close call once a runner beside the circle is clear of it, on every screen, and not twice in a row', () => {
    const { at, tags, run, start, kinds } = room();
    start();
    at[1]!.x = 30;
    run(START + 0.5);
    const pass = () => ((at[1]!.x = CIRCLE + 1), run(0.4), (at[1]!.x = 20), run(0.7));
    at[1]!.x = CIRCLE + 1;
    run(0.4);
    expect(tags.map((t) => t.closes(1))).toEqual([0, 0]); // (not clear of it yet)
    at[1]!.x = 20;
    run(0.2);
    expect(tags[0].closes(1)).toBe(0); // (one late word looks like a leap away)
    run(0.5);
    for (const t of tags) expect([t.closes(1), t.wind(1, t.state[11 + 1] - 1), t.wind(0, 0)]).toEqual([1, 1, 0]);
    expect(kinds(1).at(-1)).toBe('close');
    expect(tags[1].told.at(-1)).toEqual({ kind: 'close', who: 1 });
    pass();
    expect(tags[0].closes(1)).toBe(1);
    run(RESTED);
    pass();
    expect(tags.map((t) => t.closes(1))).toEqual([2, 2]);
    expect(SECOND_WIND).toBeLessThan(RESTED / 2);
  });
  it('gives nothing for being near without having been clear, for the map, or for another time', () => {
    const { at, tags, run, start } = room();
    start();
    at[1]!.x = CIRCLE + 1;
    run(START + 1); // it stood there from the start
    at[1]!.x = 20;
    run(1);
    expect(tags[0].closes(1)).toBe(0);
    at[1]!.x = CIRCLE + 1;
    run(0.3);
    at[1]!.x = 900; // by the map
    run(0.5);
    expect(tags[0].closes(1)).toBe(0);
    at[1]!.x = CIRCLE + 1;
    run(0.3);
    at[1]!.era = 1;
    run(0.3);
    Object.assign(at[1]!, { era: 0, x: 25 });
    run(1);
    expect(tags[0].closes(1)).toBe(0);
  });
  it('sees a close call between two words at 799 km/h, over the seam', () => {
    const { at, tags, run, start } = room();
    start();
    at[0] = { x: HALF - 60, y: 0, z: 0, era: 0, pace: MOST };
    at[1] = { x: 60 - HALF, y: 0, z: reach(MOST) + 4, era: 0, pace: MOST };
    run(START + 0.5);
    // they rush at each other and are past before the next word
    for (let k = 0; k < 12; k++) {
      at[0]!.x = wrap(at[0]!.x + 12);
      at[1]!.x = wrap(at[1]!.x - 12);
      run(0.1);
    }
    expect([tags[0].it, tags[1].closes(1)]).toEqual([0, 1]);
  });
  it('lets all three take their turn at being it first, whoever asks', () => {
    const { at, tags, run, start } = room(3),
      first: number[] = [];
    at[1]!.x = 12;
    at[2]!.x = 24;
    for (let k = 0; k < 3; k++) {
      start();
      first.push(tags[2].it);
      run(START + PLAY + SHOWN + 1);
    }
    expect([...first].sort()).toEqual([0, 1, 2]);
    expect(first[0]).toBe(0);
  });
  it('is over for whoever was it when they leave before the go, and nobody is charged for it', () => {
    const { at, tags, run, start } = room(3);
    start();
    at[0] = null;
    run(1);
    expect([tags[1].it, tags[2].it, tags[1].opening(tags[1].state[5] - PLAY - 1)]).toEqual([1, 1, true]);
    run(START + PLAY + 1);
    for (const t of tags.slice(1)) expect([t.phase, Math.round(t.heldFor(1, 0)), t.catches]).toEqual([3, PLAY, [0, 0, 0]]);
  });
  it('shows the same result on every screen, with one true line', () => {
    const { at, tags, run, start } = room();
    start();
    at[1]!.x = 100;
    at[1]!.pace = FLEET;
    run(START + 100);
    at[1]!.x = at[0]!.x + 1;
    run(0.3);
    at[0]!.x = 500;
    run(PLAY - 99);
    for (const t of tags) {
      expect([t.phase, t.settled, t.tops[1]]).toEqual([3, true, 700]);
      expect(t.highlight!.kind).toBe('run');
      expect(t.highlight!.who).toBe(0);
      expect(t.highlight!.much).toBeCloseTo(PLAY - 100, -1);
    }
    expect(tags[0].runs).toEqual(tags[1].runs);
  });
  it('goes to the open road from anywhere, with everybody ready at once', () => {
    const { at, tags, run, start } = room(3);
    at[2]!.x = 900;
    start(1, true);
    for (const t of tags) expect([t.road, t.phase, t.it, t.plays(2), t.place >= 0 && t.place < STARTS.length]).toEqual([true, 2, 1, true, true]);
    const was = tags[0].place;
    run(READY + PLAY + SHOWN + 1);
    expect(tags[2].road).toBe(false);
    start(1, true);
    expect(tags[2].place).not.toBe(was);
  });
  it('catches nobody in one saddle, and gives whoever gets down the time to get away', () => {
    const { at, tags, run, start } = room();
    start();
    run(START - 1);
    Object.assign(at[0]!, { aboard: 8 });
    Object.assign(at[1]!, { x: 0.5, aboard: 8 });
    run(30);
    expect(tags.map((t) => [t.it, t.closes(1), t.catches])).toEqual([[0, 0, [0, 0, 0]], [0, 0, [0, 0, 0]]]);
    // whoever is it gets down: enough, whatever the other does
    at[0]!.aboard = -1;
    run(GRACE - 0.3);
    expect(tags[0].it).toBe(0);
    run(0.6);
    expect(tags.map((t) => t.it)).toEqual([1, 1]);
    // and so when it is the runner who does, who is well away by then: no close call for having sat there
    at[1]!.aboard = at[0]!.aboard = 9;
    run(GRACE + 5);
    at[0]!.aboard = -1;
    run(0.2);
    at[0]!.x = 20;
    run(GRACE + 1);
    expect([tags[1].it, tags[1].closes(0), tags[1].closes(1)]).toEqual([1, 0, 0]);
  });
  it('still catches a third from a shared saddle, and whoever rides close beside on their own', () => {
    const { at, tags, run, start } = room(3);
    at[2]!.x = 25;
    start();
    run(START - 1);
    at[0]!.aboard = 8;
    Object.assign(at[1]!, { x: 0, aboard: 8 });
    Object.assign(at[2]!, { x: 60, aboard: 10 });
    run(5);
    expect(tags[2].it).toBe(0);
    at[2]!.x = 1;
    run(0.3);
    expect([tags[2].it, tags[2].catches]).toEqual([2, [1, 0, 0]]);
    run(GRACE + 0.2);
    expect(tags[2].it).not.toBe(2); // (and it may catch either of those two)
  });
  it('lets nobody of three stay safe behind whoever is it, once either of them gets down', () => {
    for (const down of [0, 1]) {
      const { at, tags, run, start } = room(3);
      at[2]!.x = 25;
      start();
      run(START - 1);
      at[0]!.aboard = 8;
      Object.assign(at[1]!, { x: 0, aboard: 8 });
      at[2]!.x = 600;
      run(20);
      expect(tags[0].it).toBe(0);
      at[down]!.aboard = -1;
      run(GRACE - 0.3);
      expect(tags[0].it).toBe(0);
      run(0.6);
      expect(tags.map((t) => t.it)).toEqual([1, 1, 1]);
    }
  });
  it('understands a friend with an older game', () => {
    const t = new Tag();
    t.hear([3, 2, 1, 0, 3, 400, 90]);
    expect([t.phase, t.it, t.road, t.closes(1), t.wind(0, 10)]).toEqual([2, 1, false, 0, 0]);
    t.hear([4, 1, 1, 0, 3, 400, 0, 9999, 0, 0, 0, 0, 0, 0]);
    expect(t.state[0]).toBe(3);
  });
});

describe('the start on the open road', () => {
  it('stands everybody on tarmac, facing along it, the runners ahead and side by side', () => {
    expect(STARTS.length).toBeGreaterThan(20);
    STARTS.forEach((_, place) => {
      const it = standAt(place, 0, 2),
        [a, b] = [1, 2].map((rank) => standAt(place, rank, 2));
      for (const p of [it, a, b]) {
        expect(highwayNear(p.x, p.z)).toBeLessThan(HIGHWAY_HALF - 1.5);
        expect(p.x >= -HALF && p.x < HALF && p.z >= -HALF && p.z < HALF).toBe(true);
        // a hundred metres on, the way they look, it is still the road
        expect(highwayNear(p.x + Math.sin(p.face) * 100, p.z + Math.cos(p.face) * 100)).toBeLessThan(HIGHWAY_HALF + 9);
      }
      expect(apart(a.x, a.z, b.x, b.z)).toBeCloseTo(9, 0);
      expect(Math.abs(apart(it.x, it.z, a.x, a.z) - LEAD)).toBeLessThan(6);
      expect(gap(it.x, a.x) * Math.sin(it.face) + gap(it.z, a.z) * Math.cos(it.face)).toBeGreaterThan(LEAD * 0.9);
    });
  });
  it('makes a chase of the first minute: felt early, and lost by a runner who only rides on', () => {
    for (const place of [0, STARTS.length >> 1, STARTS.length - 1]) {
      const road = HIGHWAYS.find((h) => h === STARTS[place].road)!,
        line = road.points.slice(0, -1),
        step = STARTS[place].way,
        riders = [0, 1].map((rank) => {
          const p = standAt(place, rank, 1),
            m = new Explorer(new Realm());
          m.put(p.x, ground(p.x, p.z), p.z);
          m.face = p.face;
          m.callBike();
          let i = 0;
          line.forEach((q, k) => apart(p.x, p.z, ...q) < apart(p.x, p.z, ...line[i]) && (i = k));
          return { m, i: i + step * 3 };
        });
      riders[1].m.fleet = FLEET;
      const n = line.length,
        at = (k: number) => line[((k % n) + n) % n];
      let caught = 0,
        felt = 0;
      for (let t = 0; t < 90 && !caught; t += 1 / 60) {
        for (const r of riders) {
          while (apart(r.m.x, r.m.z, ...at(r.i)) < 60) r.i += step;
          const dx = gap(r.m.x, at(r.i)[0]),
            dz = gap(r.m.z, at(r.i)[1]),
            l = Math.hypot(dx, dz);
          r.m.update(1 / 60, { ...still(), x: dx / l, z: dz / l, sprint: true });
        }
        const [a, b] = riders.map((r) => r.m),
          far = apart(a.x, a.z, b.x, b.z);
        if (!felt && far < 38 + 0.9 * a.speed) felt = t;
        if (far < reach(a.speed)) caught = t;
      }
      expect(felt).toBeGreaterThan(8);
      expect(felt).toBeLessThan(35);
      expect(caught).toBeGreaterThan(30);
      expect(caught).toBeLessThan(60);
    }
  });
});
