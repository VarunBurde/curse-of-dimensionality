import { describe, expect, it } from 'vitest';
import { DEEDS, RIDDLES, truth } from '../src/core/world/Deeds';
import { DeedRun } from '../src/core/world/DeedRun';
import { Explorer, still } from '../src/core/world/Explorer';
import { Fight } from '../src/core/world/Fight';
import { choices, joined, keep, keepOwn, newId, own, shared } from '../src/core/world/Kept';
import { Realm } from '../src/core/world/Realm';
import { needs } from '../src/core/world/Team';
import { QUESTS } from '../src/core/world/Towns';
import { encodeShared } from '../src/net/SharedWorld';

/** Two players at a quest of this kind; `also` moves the friend. */
function at(kind: (typeof DEEDS)[number]['kind']) {
  const r = new Realm(), id = DEEDS.findIndex((d) => d.kind === kind), d = DEEDS[id];
  for (let i = 0; i < 12; i++) r.light(i);
  r.clock = 50;
  const make = (slot: number) => {
    const me = new Explorer(r, slot), fight = new Fight(r, me);
    return { me, fight, deed: new DeedRun(r, me, fight), tune: -1 };
  };
  const a = make(0), b = make(1);
  a.me.friends = [b.me];
  b.me.friends = [a.me];
  r.beginDeed(id);
  const stand = (p: typeof a, s: { x: number; y: number; z: number }) => p.me.put(s.x, s.y - 0.9, s.z);
  const tick = (secs = 0.1) => {
    for (let t = 0; t < secs; t += 0.05) {
      r.clock += 0.05;
      for (const p of [a, b]) {
        (p.me as { tune?: number }).tune = p.tune;
        p.deed.update(0.05, p.tune);
      }
    }
  };
  for (const p of [a, b]) p.me.put(d.x, r.floor(d.x, d.z), d.z);
  const alone = () => ((a.me.friends = []), (b.me.friends = []));
  return { r, d, id, a, b, stand, tick, alone };
}

describe('quests with a friend beside you', () => {
  it('rings are taken in turns; alone, one takes them all', () => {
    const { r, d, a, b, stand, tick, alone } = at('rings');
    stand(a, d.spots[0]);
    tick();
    stand(a, d.spots[1]);
    tick();
    expect([r.hasPiece(0), r.hasPiece(1), !!a.deed.asks]).toEqual([true, false, true]);
    stand(b, d.spots[1]);
    tick();
    expect(r.hasPiece(1)).toBe(true);
    alone();
    for (const i of [2, 3]) stand(a, d.spots[i]), tick();
    expect(r.hasPiece(3)).toBe(true);
  });
  it('a friend far off, down or in a menu holds nothing up', () => {
    for (const how of ['far', 'down', 'away'] as const) {
      const { r, d, a, b, stand, tick } = at('rings');
      a.me.friends = [{ ...b.me, mode: 'walk', layer: 0, small: false, flip: false, x: how === 'far' ? 900 : d.x, y: 0, z: d.z, slot: 1, down: how === 'down', away: how === 'away' }];
      b.me.put(900, 0, 900);
      for (const i of [0, 1]) stand(a, d.spots[i]), tick();
      expect(r.hasPiece(1), how).toBe(true);
    }
  });
  it('a singing stone listens only to two', () => {
    const { r, d, a, b, stand, tick, alone } = at('song'), s = { ...d.spots[0], y: d.spots[0].y + 0.9 };
    stand(a, s);
    stand(b, s);
    a.tune = 0;
    tick(4);
    expect([r.hasPiece(0), !!a.deed.asks]).toEqual([false, true]);
    b.tune = 0;
    tick(4);
    expect(r.hasPiece(0)).toBe(true);
    alone();
    stand(a, { ...d.spots[1], y: d.spots[1].y + 0.9 });
    tick(4);
    expect(r.hasPiece(1)).toBe(true);
  });
  it('hidden pieces are heard by one of you each, and anyone may pick them up', () => {
    const { r, d, a, b, stand, tick } = at('relics'), hears = (p: typeof a) => p.deed.next();
    const first = hears(a), second = hears(b);
    expect(first).not.toBe(second);
    stand(b, d.spots[first]);
    tick();
    expect(r.hasPiece(first)).toBe(true);
    for (let i = 0; i < d.spots.length; i++) stand(a, d.spots[i]), tick();
    expect(r.deed).toBe(-1);
  });
  it('the deer is caught only with a friend close by', () => {
    const { r, a, b, tick, id } = at('chase');
    tick();
    const on = (p: typeof a, off = 0) => p.me.put(p.deed.quarry!.x + off, r.floor(p.deed.quarry!.x, p.deed.quarry!.z), p.deed.quarry!.z);
    on(b, 40);
    on(a);
    a.deed.update(0.001, -1);
    expect([r.deedDone(id), !!a.deed.asks]).toEqual([false, true]);
    on(b, 6);
    on(a);
    a.deed.update(0.001, -1);
    expect(r.deedDone(id)).toBe(true);
  });
  it('one has a riddle’s question, the other its answers, by turns; alone, both', () => {
    const { r, d, id, a, b, stand, alone } = at('riddle'), has = (p: typeof a) => [!!p.deed.question()!.ask, p.deed.question()!.answers.length];
    expect([has(a), has(b)]).toEqual([[true, 0], [false, 3]]);
    stand(b, { ...d.spots[truth(id, 0)], y: d.spots[truth(id, 0)].y + 0.9 });
    expect(b.deed.answer()).toBe(1);
    expect([has(a), has(b)]).toEqual([[false, 3], [true, 0]]);
    alone();
    expect(has(a)).toEqual([true, 3]);
    expect(RIDDLES[d.dim][1][0]).toBe(a.deed.question()!.ask);
    expect(r.deed).toBe(id);
  });
  it('errands: in turns, or side by side, and never when alone', () => {
    const r = new Realm(), a = new Explorer(r, 0), b = new Explorer(r, 1), put = (e: Explorer, p: { x: number; y: number; z: number }) => e.put(p.x, p.y, p.z);
    r.clock = 10;
    const kite = 0, goats = 1;
    [kite, goats].forEach((q) => r.beginQuest(q));
    const [g0, g1] = QUESTS[goats].spots;
    put(a, g0);
    put(b, g0);
    expect(needs(r, a, goats, 0)).toBe('');
    a.friends = [b];
    b.friends = [a];
    r.find(goats, 0);
    r.take(0);
    put(a, g1);
    expect([!!needs(r, a, goats, 1), !!needs(r, b, goats, 1)]).toEqual([true, false]);
    const top = QUESTS[kite].spots[0];
    put(a, top);
    put(b, { x: top.x + 30, y: 0, z: top.z });
    expect(!!needs(r, a, kite, 0)).toBe(true);
    put(b, { x: top.x + 6, y: 0, z: top.z });
    expect(needs(r, a, kite, 0)).toBe('');
    a.friends = [];
    expect(needs(r, a, goats, 1)).toBe('');
    a.update(1 / 60, still());
  });
});

describe('worlds kept in the browser', () => {
  const browser = () => {
    const m = new Map<string, string>();
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  };
  const world = (...lit: number[]) => {
    const r = new Realm();
    lit.forEach((d) => r.light(d));
    return r.save();
  };
  const lights = (marks: unknown) => (marks as number[]).slice(0, 12).flatMap((m, d) => (m ? [d] : []));
  it('a world shared with friends is kept whole, and loses nothing carried on with others', () => {
    const s = browser();
    keepOwn(s, { id: 5, marks: world(0), when: 10 });
    keep(s, { id: 7, marks: world(0, 1, 2), with: ['Asha'], when: 20 });
    keep(s, { id: 7, marks: world(0, 3), with: ['Cy'], when: 30 });
    keep(s, { id: 8, marks: world(4), with: ['Bo'], when: 25 });
    expect(shared(s).map((w) => [w.id, lights(w.marks), w.with])).toEqual([[7, [0, 1, 2, 3], ['Asha', 'Cy']], [8, [4], ['Bo']]]);
    expect(lights(own(s).marks)).toEqual([0]);
  });
  it('the lobby offers my own, each shared one and a new one, and starts at the last played', () => {
    const s = browser();
    expect(choices(s)).toMatchObject({ list: [{ id: 0 }, { id: -1 }], last: 0 });
    keepOwn(s, { id: 5, marks: world(0), when: 10 });
    keep(s, { id: 7, marks: world(0, 1), with: ['Asha', 'Bo'], when: 20 });
    const { list, last } = choices(s);
    expect([list.map((w) => w.id), last]).toEqual([[0, 7, -1], 7]);
    expect(list[1].label).toContain('World with Asha and Bo · 2 of 12 lights');
  });
  it('what cannot be read is left out, and nothing breaks', () => {
    const s = browser();
    s.setItem('cod.world', '[1');
    s.setItem('cod.world.shared', JSON.stringify([null, 4, { id: 'x', marks: [] }, { id: 3 }, { id: 9, marks: world(1), with: [4, 'Bo'] }]));
    expect([own(s), shared(s).map((w) => w.id)]).toEqual([{}, [9]]);
    expect(choices(s).list[1].label).toContain('World with Bo');
    expect(lights(joined('nonsense', world(2)))).toEqual([2]);
  });
  it('a world’s name crosses the network whole', () => {
    for (let i = 0; i < 200; i++) {
      const id = newId();
      expect(JSON.parse(encodeShared([id]))).toEqual([id]);
    }
    expect(JSON.parse(encodeShared([2 ** 40]))).toEqual([2 ** 40]);
  });
});
