import { describe, expect, it } from 'vitest';
import { Explorer, still } from '../src/core/world/Explorer';
import { Realm } from '../src/core/world/Realm';
import { STONE_H } from '../src/core/world/Ascents';
import { SharedWorld } from '../src/net/SharedWorld';
import type { SharedField } from '../src/core/types';

const field = (r: Realm): SharedField => ({ key: 'm', kind: 'max', get: () => r.marks.slice(), set: (v) => r.merge(v as number[]) });

describe('friends in one world', () => {
  it('a drum one friend strikes raises the stones for both, through the real network layer', () => {
    const a = new Realm(), b = new Realm(), na = new SharedWorld(), nb = new SharedWorld();
    na.bind(1, [field(a)]);
    nb.bind(1, [field(b)]);
    let now = 0;
    const pass = (secs: number) => {
      for (let t = 0; t < secs; t += 0.05) {
        now += 50;
        a.update(0.05);
        b.update(0.05);
        const pa = na.collectLocal(true, now), pb = nb.collectLocal(false, now);
        if (pa) nb.applyRemote(pa, true, false, now);
        if (pb) na.applyRemote(pb, false, true, now);
      }
    };
    pass(1);
    a.strike(0);
    pass(1);
    expect(b.ascents[0].solids[4].off).toBe(false);
    b.turnBud(2);
    b.light(0);
    a.beginQuest(1);
    pass(0.5);
    expect([a.budSide(2), b.budSide(2), a.lit(0), b.questStage(1)]).toEqual([1, 1, true, 1]);
    // the friend who did not take the errand can finish it
    b.find(1, 0);
    a.find(1, 1);
    pass(0.5);
    b.find(1, 2);
    pass(0.5);
    expect([a.questStage(1), b.questStage(1)]).toEqual([2, 2]);
    expect(a.marks).toEqual(b.marks);
  });
  it('one can stand on the stones another sets down', () => {
    const r = new Realm(), e = new Explorer(r, 1), s = r.ascents[8], z = s.gate.z;
    r.setStone(0, s.x, 1.2, z);
    e.put(s.x, 1.2 + STONE_H + 0.5, z);
    e.grounded = false;
    for (let i = 0; i < 60; i++) e.update(1 / 60, still());
    expect(e.on).toBe(r.stones[0][0]);
  });
  it('two cannot ride one beast', () => {
    const r = new Realm(), e = new Explorer(r, 1);
    e.put(e.steeds[0].x + 1, 0, e.steeds[0].z);
    e.y = 0;
    e.taken = (i) => i === 0;
    for (let i = 0; i < 30; i++) e.update(1 / 60, { ...still(), ride: i === 20 });
    expect(e.mode).not.toBe('ride');
    e.taken = () => false;
    e.update(1 / 60, { ...still(), ride: true });
    expect(e.mode).toBe('ride');
  });
});
