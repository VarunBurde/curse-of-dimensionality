import { beforeEach, describe, expect, it } from 'vitest';
import { RINGS, ROUND, Ring, STONES, WHOLE, gapsOf, stonesOf } from '../src/core/world/Rings';
import { RING_AT, broughtHome, foundIn } from '../src/core/world/Found';
import { ASCENT_SITES, SEA, TOWNS, ground } from '../src/core/world/Land';
import { roadNear } from '../src/core/world/Roads';
import { CAMPS } from '../src/core/world/Sites';
import { BANDS, countryOf } from '../src/core/world/Journey';
import { WYRMS } from '../src/core/world/Wyrms';
import { fits } from '../src/core/world/Race';
import { Realm } from '../src/core/world/Realm';

const on = (x: number, z: number) => ({ x, y: ground(x, z), z }),
  inGap = (n: number, g: number) => on(gapsOf(n)[g].x, gapsOf(n)[g].z);
/** Seconds until it is whole, or -1 after `most`. */
const until = (r: Ring, who: { x: number; y: number; z: number }[], most = 4): number => {
  for (let t = 0; t < most; t += 0.05) if (r.step(0.05, who, 0)) return t;
  return -1;
};
beforeEach(() => STONES.forEach((s) => (s.off = false)));

describe('the stone rings', () => {
  it('stand on dry, level, open ground', () => {
    const others = new Realm().towns.filter((s) => !STONES.includes(s));
    for (const [n, r] of RINGS.entries()) {
      const high = stonesOf(n).map((s) => ground(s.x, s.z));
      expect(Math.min(...high), `${n}`).toBeGreaterThan(SEA + 1);
      expect(Math.max(...high) - Math.min(...high), `${n}`).toBeLessThan(0.8);
      expect(roadNear(r.x, r.z), `${n}`).toBeGreaterThan(ROUND + 5);
      for (const p of [...TOWNS, ...ASCENT_SITES, ...CAMPS.map((c) => ({ ...c, r: 24 }))]) expect(Math.hypot(p.x - r.x, p.z - r.z), `${n}`).toBeGreaterThan(p.r + 8);
      // (a quiet place: nothing wakes there)
      for (const w of WYRMS) expect(Math.hypot(w.x - r.x, w.z - r.z), `${n}`).toBeGreaterThan(95);
      for (const b of BANDS) expect(Math.hypot(b.x - r.x, b.z - r.z), `${n}`).toBeGreaterThan(40);
      for (const s of others) expect(Math.hypot(s.x - r.x, s.z - r.z) - Math.max(s.hx, s.hz), `${n}`).toBeGreaterThan(ROUND + 2);
    }
  });
  it('lie wholly in one country, so that the mist never stands in a gap, and three are open from the start', () => {
    for (const [n, r] of RINGS.entries()) for (let a = 0; a < 6.28; a += 0.3) {
      const x = r.x + Math.cos(a) * (ROUND + 2), z = r.z + Math.sin(a) * (ROUND + 2);
      if (n < 3) expect(fits(x, z), `${n}`).toBe(true);
      else expect(countryOf(x, z), `${n}`).toBe(countryOf(r.x, r.z));
    }
  });
  it('is whole when somebody alone stands still in the one gap, and not for who runs through or stands elsewhere', () => {
    const r = new Ring(), me = inGap(0, 0);
    expect(until(r, [on(RINGS[0].x, RINGS[0].z)])).toBe(-1);
    expect(r.gaps).toBe(1);
    for (let i = 0; i < 5; i++) expect(r.step(0.1, [me], 0)).toBe(false);
    r.step(0.1, [on(RINGS[0].x, RINGS[0].z)], 0);
    expect(r.full).toBe(0);
    expect(until(r, [me])).toBeGreaterThan(1);
    expect(until(r, [inGap(0, 1)])).toBe(-1); // (its stone is there)
    expect(until(r, [{ ...me, y: me.y + 5 }])).toBe(-1);
  });
  it('has a gap for each friend beside it, and needs them all', () => {
    const r = new Ring(), a = inGap(2, 0), b = inGap(2, 1), c = inGap(2, 2), idle = on(RINGS[2].x, RINGS[2].z);
    expect(until(r, [a, idle])).toBe(-1);
    expect(r.gaps).toBe(2);
    expect(gapsOf(2).map((s) => !!s.off)).toEqual([true, true, false]);
    expect(until(r, [b, a])).toBeGreaterThan(1);
    expect(until(new Ring(), [a, b, idle])).toBe(-1);
    expect(until(new Ring(), [c, a, b])).toBeGreaterThan(1);
    // a friend far away is not waited for
    expect(until(new Ring(), [a, on(0, 10)])).toBeGreaterThan(1);
  });
  it('is told once, reaches friends, and is kept beside the places found', () => {
    const a = new Realm(), b = new Realm();
    a.findPlaces(0b101);
    a.makeWhole(3);
    a.update(0.1);
    expect(a.told).toContainEqual({ kind: 'ring', n: 3 });
    expect(a.told.filter((t) => t.kind === 'place')).toHaveLength(2);
    b.merge(a.marks);
    expect([b.whole, b.places]).toEqual([0b1000, 0b101]);
    const c = new Realm();
    c.loadPlaces(JSON.parse(JSON.stringify(a.finds)));
    c.update(0.1);
    expect([c.whole, c.places, c.told.length]).toEqual([0b1000, 0b101, 0]);
    expect(foundIn(WHOLE << RING_AT)).toBe(WHOLE << RING_AT);
    expect(broughtHome(0b1, a.finds, 0b100)).toBe(0b1 | (0b1000 << RING_AT));
  });
});
