import { describe, expect, it } from 'vitest';
import { HALF, SPAN, apart, wrap } from '../src/core/world/Globe';
import { ALOFT, FLOCKS, HERDS, LANES, Roaming, THERMAL, flight, kite, offRoad, pasture, place, startles, type Rider } from '../src/core/world/Herds';
import { SEA, ground } from '../src/core/world/Land';
import { HIGHWAYS, HIGHWAY_HALF, OUTLANDS, RING_R, highwayNear } from '../src/core/world/Outland';
import { gateAt, lampsOf, passing } from '../src/core/world/Roadside';
import { waymarkNear } from '../src/core/world/Waymarks';

const none: Rider[] = [];
const DT = 1 / 60;

describe('herds', () => {
  it('there are plenty, of every kind, each where it belongs', () => {
    expect(HERDS.length).toBeGreaterThan(90);
    expect(new Set(HERDS.map((h) => h.kind)).size).toBe(8);
    for (const h of HERDS) {
      expect(Math.abs(h.x)).toBeLessThanOrEqual(HALF);
      expect(Math.hypot(h.x, h.z)).toBeGreaterThan(RING_R);
      expect(waymarkNear(h.x, h.z, 40)).toBeNull();
      if (!h.over) expect(ground(h.x, h.z)).toBeGreaterThan(SEA);
      if (h.kind === 'camel') expect(passing(h.x, h.z, 90)).toBe(0);
    }
    // (many of them can be seen from a road)
    expect(HERDS.filter((h) => highwayNear(h.x, h.z) < 110).length).toBeGreaterThan(50);
    expect(HERDS.filter((h) => h.over).length).toBeGreaterThan(8);
  });

  it('two friends find the same herd in the same place, whenever each of them came', () => {
    const h = HERDS.find((h) => h.over)!;
    // one has watched for two minutes, the other arrives only now
    const a = new Roaming(h, 1000);
    for (let t = 1000; t < 1120; t += DT) a.step(DT, t, none);
    const b = new Roaming(h, 1120);
    for (let i = 0; i < h.n; i++) expect(Math.hypot(a.x[i] - b.x[i], a.z[i] - b.z[i])).toBeLessThan(7);
  });

  it('joins a clock that has jumped', () => {
    const h = HERDS[20],
      a = new Roaming(h, 10),
      at = { x: 0, z: 0 };
    a.step(DT, 5000, none);
    place(h, 0, 5000, at);
    expect(Math.hypot(a.x[0] - at.x, a.z[0] - at.z)).toBeLessThan(1);
  });

  it('parts round a rider who comes straight through, and comes back', () => {
    for (const h of HERDS.filter((h) => !h.over && h.kind !== 'elephant').slice(0, 24)) {
      const r = new Roaming(h, 50),
        v = 60,
        q: Rider = { x: 0, z: 0, vx: 0, vz: v };
      let least = Infinity,
        t = 50;
      for (let s = -300; s < 300; s += v * DT, t += DT) {
        pasture(h, t, q);
        q.x = wrap(q.x + h.x);
        q.z = wrap(h.z + s);
        r.step(DT, t, [q]);
        for (let i = 0; i < h.n; i++) least = Math.min(least, Math.hypot(r.x[i] - wrap(q.x - h.x), r.z[i] - wrap(q.z - h.z)));
      }
      expect(least, h.kind).toBeGreaterThan(2.5);
      for (let k = 0; k < 60 * 40; k++, t += DT) r.step(DT, t, none);
      const at = { x: 0, z: 0 };
      for (let i = 0; i < h.n; i++) expect(Math.hypot(place(h, i, t, at).x - r.x[i], at.z - r.z[i])).toBeLessThan(12);
    }
  });

  it('none is on the lanes when a rider passes at 799 km/h, whatever the hour', () => {
    const v = 222;
    let crossing = 0;
    for (const h of HERDS.filter((h) => h.road)) {
      const g = offRoad(h.x + (h.over ? 5 * h.over.x : 0), h.z + (h.over ? 5 * h.over.z : 0), { x: 0, z: 0 }),
        d = h.over ? 0 : highwayNear(h.x, h.z);
      for (let k = 0; k < 6; k++) {
        const t0 = 100 + k * 41,
          r = new Roaming(h, t0),
          q: Rider = { x: 0, z: 0, vx: -g.z * v, vz: g.x * v };
        for (let i = 0; i < h.n; i++) if (highwayNear(h.x + r.x[i], h.z + r.z[i]) < HIGHWAY_HALF) crossing++;
        let t = t0;
        for (let s = -800; s < 60; s += v * DT, t += DT) {
          q.x = wrap(h.x - g.x * d - g.z * s);
          q.z = wrap(h.z - g.z * d + g.x * s);
          r.step(DT, t, [q]);
          for (let i = 0; i < h.n; i++) {
            const far = Math.hypot(r.x[i] - wrap(q.x - h.x), r.z[i] - wrap(q.z - h.z));
            if (far < 25) expect(highwayNear(h.x + r.x[i], h.z + r.z[i]), `${h.kind} ${h.seed}`).toBeGreaterThan(HIGHWAY_HALF);
          }
        }
      }
    }
    // (and there were some on it, to begin with)
    expect(crossing).toBeGreaterThan(5);
    expect(LANES).toBeGreaterThan(HIGHWAY_HALF);
  });
});

describe('birds', () => {
  it('go up before a fast rider is there, stay for one who stands, and come down where they sat', () => {
    const f = FLOCKS.find((f) => f.kind === 'parakeet')!,
      out = { x: 0, y: 0, z: 0, face: 0, up: 0 },
      from = { ...flight(f, 3, 0, 1, out) };
    expect(startles(f, [{ x: f.x, z: f.z - 300, vx: 0, vz: 200 }])).not.toBeNull();
    expect(startles(f, [{ x: f.x, z: f.z - 300, vx: 0, vz: 0 }])).toBeNull();
    expect(flight(f, 3, 5, 1, out).y).toBeGreaterThan(from.y + 3);
    const home = flight(f, 3, ALOFT.parakeet, 1, out);
    expect(Math.hypot(home.x - from.x, home.y - from.y, home.z - from.z)).toBeLessThan(0.01);
    expect(FLOCKS.some((f) => f.kind === 'crane')).toBe(true);
  });
  it('the kites turn the way they face', () => {
    const a = { x: 0, y: 0, z: 0, face: 0 },
      b = { ...a };
    let seen = 0;
    for (let c = 0; c < (SPAN / THERMAL) ** 2; c++) {
      if (!kite(c, 0, 100, a)) continue;
      kite(c, 0, 100.05, b);
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      expect(((b.x - a.x) * Math.sin(a.face) + (b.z - a.z) * Math.cos(a.face)) / l).toBeGreaterThan(0.8);
      seen++;
    }
    expect(seen).toBeGreaterThan(60);
  });
});

describe('roadside', () => {
  it('lamps stand beside every highway and round every waymark, never on the tarmac', () => {
    const all = lampsOf();
    for (const l of all) if (l.sort !== 'beacon') expect(highwayNear(l.x, l.z)).toBeGreaterThan(HIGHWAY_HALF + 2);
    for (const h of HIGHWAYS) {
      // (from anywhere on a road there is a lamp ahead)
      let gaps = 0;
      for (const p of h.points) if (!all.some((l) => apart(l.x, l.z, p[0], p[1]) < 110)) gaps++;
      expect(gaps / h.points.length, h.name).toBeLessThan(0.12);
    }
    expect(all.filter((l) => l.sort === 'beacon').length).toBe(15);
  });
  it('some gates span the loops, none at a crossing', () => {
    let n = 0;
    HIGHWAYS.slice(0, 6).forEach((h, no) => {
      for (let k = 0; k < 200; k++) {
        const v = wrap(k * 24),
          p = h.points.reduce((a, b) => (Math.abs(wrap(b[h.kind === 'x' ? 0 : 1] - v)) < Math.abs(wrap(a[h.kind === 'x' ? 0 : 1] - v)) ? b : a));
        if (gateAt(no, k, p[0], p[1])) n++;
      }
    });
    expect(n).toBeGreaterThan(10);
    expect(OUTLANDS.length).toBe(9);
  });
});
