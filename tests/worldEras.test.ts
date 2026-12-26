import { describe, expect, it } from 'vitest';
import { Eras, LIGHT, PLANTED, TASTED } from '../src/core/world/Eras';
import { Explorer, still } from '../src/core/world/Explorer';
import { ground } from '../src/core/world/Land';
import { Realm } from '../src/core/world/Realm';

const DT = 1 / 60;
const store = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

describe('the speed of light', () => {
  it('is 225 km/h, and touched once until you fall well back from it', () => {
    const e = new Eras(new Realm());
    expect(LIGHT * 3.6).toBeCloseTo(225);
    expect(e.touches(LIGHT - 0.1)).toBe(false);
    expect(e.touches(LIGHT + 0.1)).toBe(true);
    expect(e.touches(LIGHT + 5)).toBe(false);
    e.touches(LIGHT * 0.7);
    expect(e.touches(LIGHT + 1)).toBe(false);
    e.touches(LIGHT * 0.4);
    expect(e.touches(LIGHT + 1)).toBe(true);
  });
  it('can be reached by motorbike from the village, on the first day, with the mist still over the land', () => {
    const reach = (fly: boolean): number => {
      const r = new Realm();
      r.misty = true;
      const m = new Explorer(r),
        e = new Eras(r);
      m.put(3, ground(3, 12), 12);
      m.callBike();
      expect(m.mode).toBe('ride');
      if (fly) (m.y += 60), (m.grounded = false), (m.fly = true);
      for (let t = 0; t < 45; t += DT) {
        // round and round, above the open country or on it
        const a = Math.atan2(m.x, m.z) + 1.571 + Math.max(-1.2, Math.min(1.2, (Math.hypot(m.x, m.z) - 80) / 30));
        r.update(DT);
        m.update(DT, { ...still(), x: Math.sin(a), z: Math.cos(a), sprint: true, aim: { x: Math.sin(a), y: -0.25, z: Math.cos(a) } });
        if (e.touches(m.mode === 'ride' ? m.speed : 0)) return t;
      }
      return Infinity;
    };
    expect(reach(true)).toBeLessThan(30);
    expect(reach(false)).toBeLessThan(45);
  });
});

describe('what is planted in the past', () => {
  it('has a level, dry, open place outside every town', () => {
    const r = new Realm(),
      e = new Eras(r);
    expect(e.plots.length).toBe(8);
    for (const p of e.plots) {
      expect(p.y).toBeGreaterThan(0);
      expect(r.built(p.x, p.z).some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 3)).toBe(false);
      expect(r.ascentAt(p.x, p.z)).toBeNull();
    }
  });
  it('is planted only in the past, grows with the years, and gives its fruit once, in the future', () => {
    const e = new Eras(new Realm()),
      p = e.plots[0],
      here = () => e.reach(p.x, p.y, p.z);
    expect([here(), e.act(0)]).toEqual([-1, false]);
    e.era = 1;
    expect([here(), e.act(0), e.height(0)]).toEqual([-1, false, 0]);
    e.era = -1;
    expect(here()).toBe(0);
    expect(e.act(0)).toBe(true);
    expect(e.act(0)).toBe(false);
    expect(e.height(0, -1)).toBeLessThan(e.height(0, 0));
    expect(e.height(0, 0)).toBeLessThan(e.height(0, 1));
    e.era = 1;
    expect(here()).toBe(0);
    expect(e.act(0)).toBe(true);
    expect([here(), e.act(0), e.tasted]).toEqual([-1, false, 1]);
    e.tell();
    expect(e.told).toEqual([{ kind: 'tasted', i: 0, mine: true }]);
  });
  it('is never asked for under the mist', () => {
    const r = new Realm();
    r.misty = true;
    const e = new Eras(r);
    e.era = -1;
    for (let i = 0; i < 8; i++) {
      const n = e.nearest(0, 0);
      if (n < 0) break;
      expect(r.hidden(e.plots[n].x, e.plots[n].z)).toBe(false);
      e.act(n);
    }
    expect(e.planted).toBeGreaterThan(0);
    expect(e.planted).toBeLessThan(8);
  });
  it('is shared with friends in any order, kept, and never believed when it makes no sense', () => {
    const a = new Eras(new Realm()),
      b = new Eras(new Realm()),
      s = store();
    a.era = b.era = -1;
    a.act(1);
    b.hear(a.marks);
    b.tell();
    expect(b.told).toEqual([]); // (it stood there when they met)
    b.act(2);
    a.hear(b.marks);
    a.era = 1;
    a.act(2);
    b.hear(a.marks);
    b.tell();
    expect(b.told.map((t) => [t.kind, t.i, t.mine])).toEqual([['tasted', 2, true]]);
    expect(b.marks).toEqual(a.marks);
    for (const bad of [null, [1], Array(8).fill(NaN), Array(8).fill(9), Array(8).fill('2')]) a.hear(bad);
    expect(a.marks).toEqual([0, PLANTED, TASTED, 0, 0, 0, 0, 0]);
    a.save(s);
    const c = new Eras(new Realm());
    c.load(s);
    c.tell();
    expect([c.marks, c.told, c.era]).toEqual([a.marks, [], 0]);
  });
});
