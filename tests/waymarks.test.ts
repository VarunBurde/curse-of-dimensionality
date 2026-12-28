import { describe, expect, it } from 'vitest';
import { Explorer, still } from '../src/core/world/Explorer';
import { HALF, SPAN, apart, wrap } from '../src/core/world/Globe';
import { SEA, WORLD_R, ground } from '../src/core/world/Land';
import { FLAT, highwayNear } from '../src/core/world/Outland';
import { Realm } from '../src/core/world/Realm';
import { outside, type Solid } from '../src/core/world/Solid';
import { JUMPS, KICK, WAYMARKS, gatherWaymarks, kick, waymarkNear, waymarkSolids } from '../src/core/world/Waymarks';

const all = WAYMARKS.flatMap((_, i) => waymarkSolids(i)),
  n = { nx: 0, nz: 0 },
  lie = (x: number, z: number) => ground(wrap(x), wrap(z)),
  /** The highest ground under a solid's edges and middle, and the lowest. */
  under = (s: Solid) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => lie(s.x + a * s.hx, s.z + b * s.hz));

describe('the places of the outland', () => {
  it('are many, each of its own name and kind, all of them out there', () => {
    expect(WAYMARKS.length).toBeGreaterThanOrEqual(12);
    expect(new Set(WAYMARKS.map((w) => w.name)).size).toBe(WAYMARKS.length);
    expect(new Set(WAYMARKS.map((w) => w.kind)).size).toBe(WAYMARKS.length);
    for (const w of WAYMARKS) {
      expect(Math.hypot(w.x, w.z) - w.r, w.name).toBeGreaterThan(WORLD_R + 140);
      expect(wrap(w.x) === w.x && wrap(w.z) === w.z, w.name).toBe(true);
    }
    expect(WAYMARKS.filter((w) => HALF - Math.max(Math.abs(w.x), Math.abs(w.z)) < 200).length).toBeGreaterThanOrEqual(3);
  });
  it('are spread out: none in another, and some in every quarter', () => {
    for (const a of WAYMARKS) for (const b of WAYMARKS) if (a !== b) expect(apart(a.x, a.z, b.x, b.z) - a.r - b.r, `${a.name}, ${b.name}`).toBeGreaterThan(60);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) expect(WAYMARKS.filter((w) => w.x * sx > 0 && w.z * sz > 0).length).toBeGreaterThanOrEqual(2);
  });
  for (const [i, w] of WAYMARKS.entries())
    it(`${w.name}: off the lanes, on the ground, dry, and by a highway`, () => {
      let road = Infinity;
      for (const s of waymarkSolids(i)) {
        const near = Math.min(...[-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => highwayNear(wrap(s.x + a * s.hx), wrap(s.z + b * s.hz))))),
          low = Math.min(...under(s));
        road = Math.min(road, near);
        // (over a lane only higher than anything that rides)
        if (near < FLAT) expect(s.y0 - Math.max(...under(s)), `${near.toFixed(1)} m from the middle`).toBeGreaterThan(8);
        // nothing hangs over the earth by a hand's breadth: it goes down into it, or is held up well over a rider's head
        const hung = s.y0 - low;
        if (hung > 0 && hung < 3) expect(waymarkSolids(i).some((o) => o !== s && o.y0 < s.y0 && o.y1 >= s.y0 - 0.1 && Math.abs(o.x - s.x) < o.hx + s.hx && Math.abs(o.z - s.z) < o.hz + s.hz), `${hung.toFixed(1)} up at ${(s.x - w.x).toFixed(0)}, ${(s.z - w.z).toFixed(0)}`).toBe(true);
        if (w.kind !== 'lakeleap') expect(low, 'dry').toBeGreaterThan(SEA + 0.3);
        expect(s.y1, 'not buried').toBeGreaterThan(low - 4);
      }
      expect(road).toBeLessThan(200);
      // some straight way in from a lane is dry, and nowhere steep
      const open = Array.from({ length: 72 }, (_, k) => (k * Math.PI) / 36).some((a) => {
        for (let d = w.r * 0.8; d < w.r + 420; d += 4) {
          const x = w.x + Math.cos(a) * d,
            z = w.z + Math.sin(a) * d;
          if (lie(x, z) < SEA + 0.3 || Math.abs(lie(x + Math.cos(a) * 4, z + Math.sin(a) * 4) - lie(x, z)) > 1.6) return false;
          if (highwayNear(wrap(x), wrap(z)) < 9) return true;
        }
        return false;
      });
      expect(open).toBe(true);
    });
  it('answers for all of them right across the seam, from either side', () => {
    const out: Solid[] = [],
      back: Solid[] = [];
    let crossed = 0;
    for (const [i] of WAYMARKS.entries())
      for (const s of waymarkSolids(i)) {
        // beside this solid, wherever that is, it is found; and as near as it looks
        const x = wrap(s.x + s.hx + 0.2),
          z = wrap(s.z);
        gatherWaymarks(x, z, ((out.length = 0), out));
        const it = out.find((o) => o.y1 === s.y1 && Math.abs(wrap(o.x - s.x)) < 1e-6 && Math.abs(wrap(o.z - s.z)) < 1e-6)!;
        expect(it).toBeDefined();
        expect(outside(it, x, z, n)).toBeLessThan(0.21);
        if (Math.abs(x - s.x) > HALF || Math.abs(z - s.z) > HALF) crossed++;
      }
    expect(crossed).toBeGreaterThan(20);
    // a step over the edge changes nothing but the numbers
    for (const w of WAYMARKS) {
      if (Math.abs(w.z) + w.r > HALF) for (let x = w.x - w.r; x < w.x + w.r; x += 7) {
        gatherWaymarks(wrap(x), HALF - 1e-7, ((out.length = 0), out));
        gatherWaymarks(wrap(x), -HALF, ((back.length = 0), back));
        expect(back.map((s) => [s.y1, Math.round(wrap(s.z + HALF) * 1e3)])).toEqual(out.map((s) => [s.y1, Math.round(wrap(s.z - HALF) * 1e3)]));
      }
      expect(waymarkNear(wrap(w.x + SPAN), w.z)).toBe(w);
    }
    expect(waymarkNear(0, 0, 100)).toBeNull();
  });
  it('adds nothing in the homeland', () => {
    const out: Solid[] = [];
    for (let x = -640; x <= 640; x += 80) for (let z = -640; z <= 640; z += 80) if (Math.hypot(x, z) <= WORLD_R) gatherWaymarks(x, z, out);
    expect(out.length).toBe(0);
  });
  it('knows what is where quickly', () => {
    const out: Solid[] = [],
      t = performance.now();
    for (let k = 0; k < 64 * 60; k++) gatherWaymarks(WAYMARKS[k % WAYMARKS.length].x, WAYMARKS[k % WAYMARKS.length].z, ((out.length = 0), out));
    expect(performance.now() - t).toBeLessThan(400);
  });
});

describe('the jumps', () => {
  it('stand at their waymarks, each with boards low enough for a wheel', () => {
    expect(JUMPS.length).toBeGreaterThanOrEqual(5);
    for (const j of JUMPS) {
      const row = waymarkSolids(j.mark)
        .filter((s) => { const along = (s.x - j.x) * j.dx + (s.z - j.z) * j.dz; return along > 0 && along < j.long && Math.abs((s.x - j.x) * j.dz - (s.z - j.z) * j.dx) < (j.dx ? s.hz : s.hx) && s.y1 <= j.y + j.high + 0.01; })
        .sort((a, b) => a.y1 - b.y1);
      let y = j.y;
      expect(row.length).toBeGreaterThan(10);
      for (const s of row) expect(s.y1 - y).toBeLessThanOrEqual(0.3), (y = Math.max(y, s.y1));
      expect(y).toBeCloseTo(j.y + j.high, 1);
    }
  });
  for (const j of JUMPS)
    it(`${WAYMARKS[j.mark].name}: a clear run-up to ${j.x.toFixed(0)}, ${j.z.toFixed(0)}, a lip that throws, and nothing where it comes down`, () => {
      const at = (s: number, w: number) => [wrap(j.x + j.dx * s + j.dz * w), wrap(j.z + j.dz * s + j.dx * w)] as const,
        out: Solid[] = [],
        blocked = (s: number, w: number, y: number) => {
          const [x, z] = at(s, w);
          gatherWaymarks(x, z, ((out.length = 0), out));
          return out.some((o) => o.y1 > y + 0.55 && o.y0 < y + 2 && outside(o, x, z, n) < 0.6);
        },
        inside = WAYMARKS[j.mark].kind === 'stepwell' ? -78 : -90;
      for (let s = inside; s < 0; s += 3) for (const w of [-j.wide * 0.7, 0, j.wide * 0.7]) {
        const [x, z] = at(s, w);
        expect(blocked(s, w, ground(x, z)), `${s} before`).toBe(false);
        if (s > -40) expect(Math.abs(ground(x, z) - j.y), `${s} before`).toBeLessThan(1.5 + -s * 0.15);
      }
      const [x, z] = at(j.long - 0.2, 0);
      gatherWaymarks(x, z, ((out.length = 0), out));
      const lip = out.filter((s) => outside(s, x, z, n) < 0).sort((a, b) => b.y1 - a.y1)[0];
      expect(kick(lip, -j.dx * 60, -j.dz * 60)).toBe(0);
      expect(kick(lip, j.dx * 200, j.dz * 200)).toBe(KICK);
      // flown at 300 and at 700 km/h
      for (const v of [300 / 3.6, 700 / 3.6]) {
        const up = kick(lip, j.dx * v, j.dz * v);
        expect(up).toBeGreaterThan(8);
        let t = 0.02;
        for (; t < 5; t += 0.02) {
          const s = j.long + v * t,
            y = j.y + j.high + up * t - 11 * t * t,
            [px, pz] = at(s, 0);
          if (y < Math.max(SEA, ground(px, pz))) break;
          expect(blocked(s, 0, y), `${(v * 3.6).toFixed(0)} km/h, ${(s - j.long).toFixed(0)} m on`).toBe(false);
        }
        const [px, pz] = at(j.long + v * t + 2, 0);
        expect(t * v).toBeGreaterThan(60);
        // (it comes down on dry land, not on the far bank's water)
        if (v > 90 || WAYMARKS[j.mark].kind !== 'lakeleap') expect(ground(px, pz)).toBeGreaterThan(SEA);
      }
    });
});

describe('ridden', () => {
  const r = new Realm(),
    DT = 1 / 60,
    ride = (x: number, z: number, dx: number, dz: number, kmh: number) => {
      const m = new Explorer(r);
      m.put(wrap(x), lie(x, z), wrap(z));
      m.face = Math.atan2(dx, dz);
      m.callBike();
      m.vx = (dx * kmh) / 3.6;
      m.vz = (dz * kmh) / 3.6;
      return { m, go: () => m.update(DT, { ...still(), x: dx, z: dz, aim: { x: dx, y: 0, z: dz }, sprint: true }) };
    };
  for (const [n, j] of JUMPS.entries())
    it(`jump ${n}, ${WAYMARKS[j.mark].name}, takes a motorbike up its boards and throws it well clear`, () => {
      for (const kmh of [320, 650]) {
        const { m, go } = ride(j.x - j.dx * 20, j.z - j.dz * 20, j.dx, j.dz, kmh);
        let flown = 0,
          top = -Infinity;
        for (let t = 0; t < 6; t += DT) {
          const { x, z } = m;
          go();
          if (!m.grounded && m.y > j.y + j.high - 1) (flown += apart(x, z, m.x, m.z)), (top = Math.max(top, m.y));
          else if (flown > 20) break;
        }
        expect(top, `${kmh} km/h`).toBeGreaterThan(j.y + j.high + 2);
        expect(flown).toBeGreaterThan(kmh / 5);
        expect(m.speed * 3.6).toBeGreaterThan(kmh * 0.8);
      }
    });
  it('the gates stand clear of the lanes: straight through all nine at 700 km/h, on the left, the right and the middle', () => {
    const w = WAYMARKS.find((o) => o.kind === 'arches')!;
    for (const side of [-7, 0, 7]) {
      const { m, go } = ride(w.x - w.r - 10, w.z + side, 1, 0, 700);
      for (let t = 0; t < 2.2; t += DT) go(), expect(m.did).not.toContain('thud');
      expect(wrap(m.x - w.x)).toBeGreaterThan(w.r);
      expect(m.speed * 3.6).toBeGreaterThan(690);
    }
  });
  it('the aqueduct can be ridden from end to end, over every break', () => {
    const i = WAYMARKS.findIndex((o) => o.kind === 'aqueduct'),
      w = WAYMARKS[i],
      from = Math.min(...waymarkSolids(i).map((s) => s.x - s.hx)),
      { m, go } = ride(from - 12, w.z, 1, 0, 330);
    let low = Infinity;
    for (let t = 0; t < 9 && gapTo(m.x, w.x) > -160; t += DT) if ((go(), gapTo(m.x, w.x) < 160)) low = Math.min(low, m.y - lie(m.x, m.z));
    expect(low).toBeGreaterThan(6);
    expect(Math.abs(m.z - w.z)).toBeLessThan(3);
  });
});
/** How far it still is, along x. */
const gapTo = (x: number, to: number) => wrap(to - x);
