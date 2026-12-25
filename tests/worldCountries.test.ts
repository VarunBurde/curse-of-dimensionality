import { describe, expect, it } from 'vitest';
import { COUNTRIES, WONDERS, countryAt, crownOf, wonderSolids } from '../src/core/world/Countries';
import { ASCENT_SITES, TOWNS, ground } from '../src/core/world/Land';
import { CAMPS, CAMP_R } from '../src/core/world/Camps';
import { DEEDS } from '../src/core/world/Deeds';
import { WYRMS } from '../src/core/world/Wyrms';
import { Realm } from '../src/core/world/Realm';

describe('the open country', () => {
  it('leaves the village green, and is itself at the heart of each country', () => {
    expect(countryAt(0, 0).land).toBeNull();
    for (const c of COUNTRIES) {
      expect(countryAt(c.x, c.z)).toEqual({ land: c, much: 1 });
      for (const t of [...TOWNS, ...ASCENT_SITES]) expect(Math.hypot(t.x - c.x, t.z - c.z), c.name).toBeGreaterThan(c.r * 0.6);
    }
  });
  it('has twelve wonders on dry land, clear of towns, ascents, camps and quests', () => {
    expect(WONDERS.length).toBe(12);
    for (const w of WONDERS) {
      expect(ground(w.x, w.z), w.name).toBeGreaterThan(0.5);
      for (const s of [...TOWNS, ...ASCENT_SITES]) expect(Math.hypot(s.x - w.x, s.z - w.z), w.name).toBeGreaterThan(s.r + 14);
      for (const c of CAMPS) expect(Math.hypot(c.x - w.x, c.z - w.z), w.name).toBeGreaterThan(CAMP_R + 12);
      for (const d of DEEDS) for (const p of [d, ...d.spots]) expect(Math.hypot(p.x - w.x, p.z - w.z), `${w.name}, ${d.name}`).toBeGreaterThan(11);
    }
  });
  it('keeps each lamp just over something to stand on, with nothing on top of it', () => {
    const solids = wonderSolids();
    for (const w of WONDERS) {
      const c = crownOf(w), under = solids.filter((s) => Math.abs(s.x - c.x) <= s.hx && Math.abs(s.z - c.z) <= s.hz).map((s) => c.y - s.y1);
      expect(Math.min(...under.map(Math.abs)), w.name).toBeLessThan(0.9);
      expect(Math.min(...under), w.name).toBeGreaterThan(-0.2);
    }
  });
  it('remembers lamps in the save, shares them, and reads saves from before there were any', () => {
    const a = new Realm(), b = new Realm(), old = new Realm();
    old.visit(3);
    const before = old.save().slice(0, -WONDERS.length - WYRMS.length - 1);
    a.shine(4);
    a.update(0.01);
    expect(a.told).toContainEqual({ kind: 'wonder', n: 4 });
    b.load(a.save());
    expect([b.shines(4), b.shines(5), b.wonders]).toEqual([true, false, 1]);
    b.merge(Object.assign([...a.marks]));
    b.load(before);
    expect([b.wonders, b.visited(3), b.beat]).toEqual([0, true, 0]);
  });
});
