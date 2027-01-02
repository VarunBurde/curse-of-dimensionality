import { describe, expect, it } from 'vitest';
import { CAMPAIGN_KEYS } from '../src/core/SaveSlots';
import { AFTER, ERAS_KEY, Eras, LIGHT, PLANTED, TASTED } from '../src/core/world/Eras';
import { Explorer, still } from '../src/core/world/Explorer';
import { ground } from '../src/core/world/Land';
import { REVEAL } from '../src/core/world/Missions';
import { MOST, RAMP, THROW } from '../src/core/world/Ramps';
import { Realm } from '../src/core/world/Realm';

const DT = 1 / 60;
const store = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

describe('the speed of light', () => {
  it('is 800 km/h, and touched once until you fall well back from it', () => {
    const e = new Eras(new Realm());
    expect(LIGHT * 3.6).toBeCloseTo(800);
    expect(e.touches(LIGHT - 0.1)).toBe(false);
    expect(e.touches(LIGHT + 0.1)).toBe(true);
    expect(e.touches(LIGHT + 5)).toBe(false);
    e.touches(LIGHT * 0.7);
    expect(e.touches(LIGHT + 1)).toBe(false);
    e.touches(LIGHT * 0.4);
    expect(e.touches(LIGHT + 1)).toBe(true);
  });
  it('is passed by riding up a ramp, which throws the motorbike off faster than 800 km/h', () => {
    const r = new Realm();
    while (r.beat < REVEAL) r.nextBeat(); // (until then the lost city's lies under the story's own mist)
    for (const p of r.ramps) {
      const m = new Explorer(r),
        e = new Eras(r),
        // (not even straight at it)
        x = p.x - p.dx * 12 + p.dz * 4,
        z = p.z - p.dz * 12 - p.dx * 4;
      m.put(x, ground(x, z), z);
      m.face = Math.atan2(p.dx, p.dz);
      m.callBike();
      let at = -1,
        early = false;
      for (let t = 0; t < 6 && at < 0; t += DT) {
        r.update(DT);
        m.update(DT, { ...still(), x: p.dx, z: p.dz, aim: { x: p.dx, y: 0, z: p.dz } });
        if (m.ramping && m.did.includes('thrownOff')) early = true;
        if (!m.ramping && e.touches(m.speed)) at = t;
      }
      expect(at, `ramp ${p.town}`).toBeGreaterThan(0);
      expect(early).toBe(false);
      expect(m.speed).toBeCloseTo(THROW);
      expect(THROW).toBeGreaterThan(LIGHT);
      expect([m.fly, m.grounded]).toEqual([true, false]);
      expect(m.y).toBeGreaterThan(p.y + 6);
      m.ease(AFTER);
      expect(m.speed).toBeLessThan(LIGHT / 2); // (slow enough to touch it again)
    }
  });
  it('throws you into open air: nothing stops you beyond the lip, not even the mist of the first day', () => {
    for (const misty of [true, false]) {
      const r = new Realm();
      while (!misty && r.beat < REVEAL) r.nextBeat();
      r.misty = misty;
      for (const p of misty ? r.ramps.slice(0, 1) : r.ramps) {
        const m = new Explorer(r),
          e = new Eras(r),
          wish = () => ({ ...still(), x: p.dx, z: p.dz, aim: { x: p.dx, y: 0, z: p.dz } });
        m.put(p.x - p.dx * 12, ground(p.x - p.dx * 12, p.z - p.dz * 12), p.z - p.dz * 12);
        m.face = Math.atan2(p.dx, p.dz);
        m.callBike();
        for (let t = 0; t < 6; t += DT) {
          m.update(DT, wish());
          if (!m.ramping && e.touches(m.speed)) break;
        }
        for (let t = 0; t < 3; t += DT) m.update(DT * 0.03, wish()); // (while you choose)
        m.ease(AFTER);
        for (let t = 0; t < 2.5; t += DT) {
          m.update(DT, wish());
          expect(m.speed, `ramp ${p.town}, ${t.toFixed(1)} s on, misty ${misty}`).toBeGreaterThan(18);
        }
      }
    }
  });
  it('has a ramp outside every town, the first of them open on the first day, which can be walked up too', () => {
    const r = new Realm();
    r.misty = true;
    expect(r.ramps.map((p) => p.town)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    const p = r.ramps[0];
    for (let s = -14; s <= RAMP.long; s += 5) expect(r.hidden(p.x + p.dx * s, p.z + p.dz * s)).toBe(false);
    const m = new Explorer(r);
    m.put(p.x - p.dx * 3, ground(p.x - p.dx * 3, p.z - p.dz * 3), p.z - p.dz * 3);
    for (let t = 0; t < 3.6; t += DT) m.update(DT, { ...still(), x: p.dx, z: p.dz });
    expect(m.ramping).toBe(false);
    expect(m.y).toBeGreaterThan(p.y + 5);
  });
  it('is out of reach anywhere else: the motorbike stops at 799 km/h, on the ground, in the air and in a dive', () => {
    for (const [fly, down] of [[false, 0], [true, 0], [true, -120]] as const) {
      const m = new Explorer(new Realm()),
        e = new Eras(m.realm);
      m.put(3, ground(3, 12), 12);
      m.callBike();
      if (fly) (m.y += 90), (m.grounded = false), (m.fly = true);
      m.vz = 400;
      m.vy = down;
      for (let t = 0; t < 1; t += DT) {
        m.update(DT, { ...still(), z: 1, sprint: true, aim: { x: 0, y: 0, z: 1 } });
        expect(Math.hypot(m.speed, m.vy) * 3.6).toBeLessThan(799.01);
        expect(e.touches(m.speed)).toBe(false);
      }
    }
  });
  it('is passed just as well by whoever meets the ramp at full speed, on a slow machine', () => {
    for (const dt of [1 / 60, 1 / 20]) for (let off = 0; off < 1; off += 0.13) {
      const r = new Realm(),
        p = r.ramps[0],
        m = new Explorer(r),
        back = 12 + off * MOST * dt;
      m.put(p.x - p.dx * back, ground(p.x - p.dx * back, p.z), p.z);
      m.face = Math.atan2(p.dx, p.dz);
      m.callBike();
      m.vx = p.dx * MOST;
      let thrown = false;
      for (let t = 0; t < 1.5 && !thrown; t += dt) {
        m.update(dt, { ...still(), x: p.dx, z: p.dz, sprint: true, aim: { x: p.dx, y: 0, z: p.dz } });
        thrown = m.speed > LIGHT;
      }
      expect(thrown, `${dt} ${off}`).toBe(true);
    }
  });
  it('is not reached by the engine alone from the village', () => {
    const r = new Realm(),
      m = new Explorer(r);
    r.misty = true;
    m.put(3, ground(3, 12), 12);
    m.callBike();
    (m.y += 60), (m.grounded = false), (m.fly = true);
    for (let t = 0; t < 30; t += DT) {
      const a = Math.atan2(m.x, m.z) + 1.571 + Math.max(-1.2, Math.min(1.2, (Math.hypot(m.x, m.z) - 80) / 30));
      m.update(DT, { ...still(), x: Math.sin(a), z: Math.cos(a), sprint: true, aim: { x: Math.sin(a), y: -0.25, z: Math.cos(a) } });
      expect(m.speed).toBeLessThan(LIGHT);
    }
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
  it('belongs to one save slot, like the rest of the open world', () => {
    expect(CAMPAIGN_KEYS).toContain(ERAS_KEY);
  });
});
