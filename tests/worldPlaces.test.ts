import { describe, expect, it } from 'vitest';
import { Borders, COME_BY, EVERY_PLACE, NEXT_NAME, SAME_AGAIN, broughtHome, comeBy, foundIn, howMany } from '../src/core/world/Found';
import { HALF, SPAN, apart, wrap } from '../src/core/world/Globe';
import { keep, shared } from '../src/core/world/Kept';
import { HIGHWAYS, OUTLANDS, outAt } from '../src/core/world/Outland';
import { MARKS, Realm } from '../src/core/world/Realm';
import { RINGS } from '../src/core/world/Rings';
import { WAYMARKS } from '../src/core/world/Waymarks';

const store = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const told = (r: Realm) => {
  r.told.length = 0;
  r.update(0.01);
  return r.told.flatMap((t) => (t.kind === 'place' ? [t.n] : []));
};

/** Where the places begin in the row friends share: the stone rings come after them. */
const PLACES = MARKS - RINGS.length - WAYMARKS.length;

describe('finding the places of the outland', () => {
  it('keeps them by their order, which saves count on', () => {
    expect(WAYMARKS.map((w) => w.kind).slice(0, 15)).toEqual(['aqueduct', 'stupa', 'stepwell', 'pillars', 'mills', 'rocks', 'lakeleap', 'roadleap', 'arches', 'elephants', 'wheels', 'lamps', 'sundial', 'umbrellas', 'serpent']);
    expect(WAYMARKS.length).toBeLessThan(31);
  });
  it('Nārada has a short line for each', () => {
    for (const w of WAYMARKS) expect(w.said, w.name).toMatch(/^Nārada: .{30,140}[.?]$/);
  });
  it('counts whoever comes by, at any pace, over the seam, and nobody at home', () => {
    WAYMARKS.forEach((w, i) => {
      expect(comeBy(w.x, w.z, w.x, w.z)).toBe(1 << i);
      const edge = w.r + COME_BY - 5;
      // one stride at 799 km/h, ten pictures a second, cutting across just inside the edge
      expect(comeBy(wrap(w.x - 11), wrap(w.z + edge), wrap(w.x + 11), wrap(w.z + edge)) & (1 << i)).toBeTruthy();
      expect(comeBy(w.x + SPAN, w.z, w.x + SPAN, w.z)).toBe(1 << i);
    });
    expect(comeBy(0, 0, 3, 3)).toBe(0);
    // set down far off: nothing on the way was seen
    const w = WAYMARKS[1];
    expect(comeBy(w.x - 500, w.z, w.x + 500, w.z)).toBe(0);
  });
  it('has a highway by every one of them, so that driving past is enough', () => {
    for (const w of WAYMARKS) expect(Math.min(...HIGHWAYS.flatMap((h) => h.points.map(([x, z]) => apart(x, z, w.x, w.z)))), w.name).toBeLessThan(w.r + COME_BY);
  });

  it('tells each once, to whoever finds it and to friends', () => {
    const a = new Realm(),
      b = new Realm();
    a.findPlaces(0b101);
    expect(told(a)).toEqual([0, 2]);
    a.findPlaces(0b101);
    expect(told(a)).toEqual([]);
    b.merge(a.marks);
    expect(b.places).toBe(0b101);
    expect(told(b)).toEqual([0, 2]);
    // from a friend whose world ends before these marks, and from one who sends nonsense
    b.merge(a.marks.slice(0, PLACES));
    b.merge([...a.marks.slice(0, PLACES), 1, 7, NaN, -1]);
    expect(b.places).toBe(0b101);
  });
  it('is kept, and an old save or a spoiled one has found none', () => {
    const r = new Realm();
    r.loadPlaces(EVERY_PLACE);
    expect(howMany(r.places)).toBe(15);
    expect(told(r)).toEqual([]);
    for (const v of [undefined, null, 'x', -1, 1.5, NaN, Infinity, 2 ** 40, [3], {}]) expect(foundIn(v), String(v)).toBe(0);
    // (one from a newer game, with more places than this one knows)
    expect(foundIn(2 ** 20 + 5)).toBe(5);
    // the rest of a save is as it was
    expect(r.save()).toEqual(new Realm().save());
  });
  it('brings home what was found during a visit, and not what the friend had already', () => {
    expect(broughtHome(0b0001, 0b1110, 0b0110)).toBe(0b1001);
    expect(broughtHome(undefined, 0b1110, 0b0110)).toBe(0b1000);
    expect(broughtHome('rubbish', 0, 0)).toBe(0);
  });
  it('joins two savings of a shared world', () => {
    const s = store(),
      marks = new Realm().save();
    keep(s, { id: 7, marks, when: 1 });
    expect(shared(s)[0].found).toBe(0);
    keep(s, { id: 7, marks, found: 0b0011, when: 2 });
    keep(s, { id: 7, marks, found: 0b0100, when: 3 });
    keep(s, { id: 8, marks, found: 0b1000, when: 4 });
    expect(shared(s).map((w) => w.found)).toEqual([0b1000, 0b0111]);
  });
});

describe('countries that say their name', () => {
  it('says it once you are in, and not for a corner cut', () => {
    const b = new Borders();
    expect(b.cross('A', 0.3, 0)).toBe('');
    expect(b.cross('A', 0.9, 1)).toBe('');
    expect(b.cross('', 0, 1.4)).toBe('');
    expect(b.cross('A', 0.9, 2)).toBe('');
    expect(b.cross('A', 0.9, 3)).toBe('A');
    expect(b.cross('A', 0.9, 4)).toBe('');
  });
  it('is quiet while you weave along a border', () => {
    const b = new Borders();
    let n = 0;
    for (let t = 0; t < SAME_AGAIN - 5; t += 0.1) n += +!!b.cross('A', 0.6 + 0.3 * Math.sin(t / 2), t);
    expect(n).toBe(1);
  });
  it('waits until it can be read, if you are still there', () => {
    const b = new Borders();
    for (let t = 0; t < 10; t++) expect(b.cross('A', 1, t, false)).toBe('');
    expect(b.cross('A', 1, 10)).toBe('A');
  });
  it('at 700 km/h along every highway, names come far apart and none comes twice', () => {
    for (const h of HIGHWAYS.filter((h) => h.closed)) {
      const b = new Borders(),
        heard: [string, number][] = [];
      let t = 0;
      for (let lap = 0; lap < 4; lap++)
        for (let i = 1; i < h.points.length; i++) {
          const [x, z] = h.points[i],
            [px, pz] = h.points[i - 1];
          t += apart(x, z, px, pz) / 194;
          const { land, much } = outAt(x, z),
            name = b.cross(land?.name ?? '', much, t);
          if (name) heard.push([name, t]);
        }
      expect(new Set(heard.map(([n]) => n)).size, h.name).toBe(heard.length);
      heard.forEach(([, at], i) => i && expect(at - heard[i - 1][1], h.name).toBeGreaterThanOrEqual(NEXT_NAME));
    }
  });
  it('knows them all by a name of their own', () => {
    expect(new Set(OUTLANDS.map((c) => c.name)).size).toBe(OUTLANDS.length);
    expect(HALF * 2).toBe(SPAN);
  });
});
