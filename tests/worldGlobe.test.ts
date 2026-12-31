import { describe, expect, it } from 'vitest';
import { Explorer, MODES, still, type Mode, type Wish } from '../src/core/world/Explorer';
import { Fight } from '../src/core/world/Fight';
import { Gifts } from '../src/core/world/Gifts';
import { HALF, SPAN, apart, beside, gap, wrap } from '../src/core/world/Globe';
import { laneAhead, openLane } from '../src/core/world/Lane';
import { ASCENT_SITES, SEA, TOWNS, WORLD_R, ground } from '../src/core/world/Land';
import { HIGHWAYS, STRAIGHTS, highwayNear } from '../src/core/world/Outland';
import { MOST, THROW, RAMP } from '../src/core/world/Ramps';
import { Realm } from '../src/core/world/Realm';
import { BIKE } from '../src/core/world/Towns';
import { WAYMARKS, waymarkSolids } from '../src/core/world/Waymarks';
import { Weather } from '../src/core/world/Weather';
import { SharedWorld } from '../src/net/SharedWorld';
import { WorldRun } from '../src/world/WorldRun';
import type { SharedField } from '../src/core/types';

const DT = 1 / 60;
const wish = (w: Partial<Wish>): Wish => ({ ...still(), ...w });
/** Steps, and checks that only the numbers jump: never the place, by more than the pace allows. */
function step(m: Explorer, w: Partial<Wish>, dt = DT): number {
  const { x, z } = m,
    was = Math.hypot(m.speed, m.vy);
  m.update(dt, wish(w));
  expect(m.x >= -HALF && m.x < HALF && m.z >= -HALF && m.z < HALF, `${m.x}, ${m.z}`).toBe(true);
  const dx = m.x - x - m.shifted.x,
    dz = m.z - z - m.shifted.z;
  expect(Math.hypot(dx, dz)).toBeLessThan(Math.max(was, m.speed, Math.hypot(m.speed, m.vy)) * dt + 1.2);
  if (m.shifted.x || m.shifted.z) for (const v of [m.shifted.x, m.shifted.z]) expect([0, SPAN]).toContain(Math.abs(v));
  return Math.hypot(dx, dz);
}

describe('a world that goes all the way round', () => {
  for (const kind of ['x', 'z'] as const)
    it(`is ridden round along ${kind} at 700 km/h, wheels on the ground, and comes back to where it began`, () => {
      const road = HIGHWAYS.find((h) => h.kind === kind)!,
        [p, q] = road.points,
        m = new Explorer(new Realm());
      m.put(wrap(p[0]), ground(...p), wrap(p[1]));
      m.callBike();
      m.fleet = 700 / 3.6;
      m.face = Math.atan2(q[0] - p[0], q[1] - p[1]);
      let i = 1,
        over = 0,
        way = 0,
        fast = 0,
        air = 0,
        off = 0;
      const secs = 180;
      for (let t = 0; t < secs; t += DT) {
        // steer for a point of the road some way ahead
        const n = road.points.length - 1,
          at = (k: number) => road.points[k % n];
        while (apart(m.x, m.z, ...at(i)) < 60) i++;
        const dx = gap(m.x, at(i)[0]),
          dz = gap(m.z, at(i)[1]),
          l = Math.hypot(dx, dz),
          was = m.speed;
        way += step(m, { x: dx / l, z: dz / l, sprint: true });
        if (m.shifted.x || m.shifted.z) over++, expect(Math.abs(m.speed - was)).toBeLessThan(2);
        if (t > 40) {
          fast = Math.max(fast, 700 / 3.6 - m.speed);
          air += +!m.grounded;
          off = Math.max(off, highwayNear(m.x, m.z));
        }
      }
      expect(m.speed * 3.6).toBeCloseTo(700, 0);
      expect(way).toBeGreaterThan(5 * SPAN);
      expect(over).toBeGreaterThanOrEqual(5);
      expect(fast).toBeLessThan(15);
      expect(off).toBeLessThan(13);
      expect(air * DT).toBeLessThan(8);
    });

  it('is crossed by every way of going', () => {
    const ways: Record<string, (m: Explorer) => void> = {
      foot: () => {},
      car: (m) => m.callCar(),
      bike: (m) => m.callBike(),
      carpet: (m) => m.callCarpet(),
      glide: (m) => ((m.y += 40), (m.mode = 'glide'), (m.grounded = false)),
      fly: (m) => (m.callBike(), (m.y += 60), (m.fly = true), (m.grounded = false)),
      giant: (m) => m.callGiant(0),
      wyrm: (m) => (m.realm.befriend(0), m.callAlly(0)),
    };
    for (const [name, start] of Object.entries(ways)) for (const [ax, az] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const s = STRAIGHTS.find((r) => (ax ? r.kind === 'x' : r.kind === 'z'))!,
        m = new Explorer(new Realm());
      m.put(ax ? ax * (HALF - 9) : s.at, 0, az ? az * (HALF - 9) : s.at);
      m.y = ground(m.x, m.z);
      m.face = Math.atan2(ax, az);
      start(m);
      const mode = m.mode;
      expect(mode === 'walk', name).toBe(name === 'foot');
      let over = 0;
      for (let i = 0; i < 240 && !over; i++) step(m, { x: ax, z: az, sprint: true, throttle: 1, aim: { x: ax, y: 0, z: az } }), (over += +!!(m.shifted.x || m.shifted.z));
      expect([name, over, m.mode, m.speed > 5]).toEqual([name, 1, mode, true]);
      step(m, { x: ax, z: az, sprint: true, throttle: 1, aim: { x: ax, y: 0, z: az } });
      expect(m.shifted).toEqual({ x: 0, z: 0 });
    }
  });
  it('is swum across', () => {
    const m = new Explorer(new Realm());
    m.put(HALF - 1, SEA - 0.95, 0);
    m.mode = 'swim';
    m.grounded = false;
    m.vx = 4;
    let over = 0;
    for (let i = 0; i < 120 && !over; i++) step(m, { x: 1 }), (over += +!!m.shifted.x);
    expect(over).toBe(1);
  });
  it('has no edge where the old one was', () => {
    const m = new Explorer(new Realm()),
      a = (15 * Math.PI) / 180;
    m.put(Math.cos(a) * 590, ground(Math.cos(a) * 590, Math.sin(a) * 590), Math.sin(a) * 590);
    m.callBike();
    m.face = Math.atan2(Math.cos(a), Math.sin(a));
    let wet = 0;
    for (let i = 0; i < 60 * 12; i++) step(m, { x: Math.cos(a), z: Math.sin(a), sprint: true }), (wet += +(ground(m.x, m.z) < SEA));
    expect(Math.hypot(m.x, m.z)).toBeGreaterThan(900);
    expect(wet).toBe(0);
  });
  it('is found by a motorbike that rides by itself, the short way', () => {
    const m = new Explorer(new Realm()),
      s = STRAIGHTS.find((r) => r.kind === 'x')!;
    m.put(HALF - 200, ground(HALF - 200, s.at), s.at);
    m.callBike();
    m.rideTo({ x: -HALF + 250, z: s.at });
    for (let i = 0; i < 60 * 60 && m.auto; i++) step(m, {});
    expect(m.did).toContain('there');
    expect(apart(m.x, m.z, -HALF + 250, s.at)).toBeLessThan(12);
  });
  it('remembers a beast left on the far side at the place next to me', () => {
    const m = new Explorer(new Realm()),
      s = STRAIGHTS.find((r) => r.kind === 'x')!;
    m.put(HALF - 1, ground(HALF - 1, s.at), s.at);
    m.left(0, { x: HALF - 2, z: s.at, face: 0 });
    for (let i = 0; i < 60 && m.x > 0; i++) step(m, { x: 1 });
    expect(m.x).toBeLessThan(0);
    expect(m.steedNear()).toBe(0);
  });
  it('has the same weather, and the same ground, on both sides of the seam', () => {
    const a = new Weather(),
      b = new Weather();
    for (let t = 0; t < 240; t += 7) for (const v of [-900, 0, 1300]) {
      a.sample(t, HALF - 0.01, 4, v);
      b.sample(t, -HALF, 4, v);
      expect(Math.abs(a.cloud - b.cloud) + Math.abs(a.rain - b.rain)).toBeLessThan(0.01);
      expect(Math.abs(ground(HALF - 0.01, v) - ground(-HALF, v))).toBeLessThan(0.05);
    }
  });
  it('snows on the white fells, blows dust over the red dunes, and rains between them', () => {
    const w = new Weather(),
      most = (x: number, z: number) => {
        const m = { rain: 0, snow: 0, dust: 0 };
        for (let t = 0; t < 240; t += 3) {
          w.sample(t, x, 5, z);
          for (const k of ['rain', 'snow', 'dust'] as const) m[k] = Math.max(m[k], w[k]);
        }
        return Object.entries(m).filter(([, v]) => v > 0.5).map(([k]) => k);
      };
    expect(most(-1780, -1700)).toEqual(['snow']);
    expect(most(1720, -420)).toEqual(['dust']);
    expect(most(0, 1310)).toEqual(['rain']);
  });
  it('is never under the mist out there, whatever the story has come to', () => {
    const r = new Realm();
    r.misty = true;
    for (let i = 0; i < 4000; i++) {
      const a = i * 2.4,
        d = WORLD_R + 1 + (i / 4000) * 2700;
      expect(r.hidden(Math.cos(a) * d, Math.sin(a) * d)).toBe(false);
    }
    expect(r.hidden(0, -350)).toBe(true);
  });
});

describe('what stands in the outland', () => {
  it('is found from both sides of the seam, and what is held stays the same thing', () => {
    const r = new Realm();
    let near = 0;
    WAYMARKS.forEach((w, i) => {
      for (const s of waymarkSolids(i)) {
        if (Math.abs(Math.abs(s.x) - HALF) > 40 && Math.abs(Math.abs(s.z) - HALF) > 40) continue;
        near++;
        for (const ox of [-SPAN, 0, SPAN]) for (const oz of [-SPAN, 0, SPAN]) {
          const x = s.x + ox,
            z = s.z + oz;
          expect(r.near(x, z).some((o) => Math.abs(o.x - x) < 1e-6 && Math.abs(o.z - z) < 1e-6 && o.y1 === s.y1)).toBe(true);
        }
      }
    });
    expect(near).toBeGreaterThan(0);
  });
  it('carries whoever stands on it, or hangs on it, over the seam', () => {
    const r = new Realm();
    let stood = 0,
      hung = 0;
    WAYMARKS.forEach((_, i) => {
      for (const s of waymarkSolids(i)) for (const ax of ['x', 'z'] as const) {
        const side = Math.sign(s[ax]),
          az = ax === 'x' ? 'z' : 'x',
          wide = ax === 'x' ? s.hx : s.hz,
          at = { [ax]: side * (HALF - 0.05), [az]: s[az] } as { x: number; z: number };
        if (Math.abs(Math.abs(s[ax]) - HALF) > wide - 0.2) continue;
        const m = new Explorer(r),
          top = Math.max(...r.near(at.x, at.z).filter((o) => Math.abs(o.x - at.x) < o.hx && Math.abs(o.z - at.z) < o.hz).map((o) => o.y1));
        m.put(at.x, top, at.z);
        m.update(DT, still());
        if (m.on) {
          stood++;
          for (let k = 0; k < 20 && !m.shifted[ax]; k++) step(m, { [ax]: side });
          expect([m.grounded, m.on !== null, Math.sign(m[ax]), Math.abs(m.y - top) < 0.6]).toEqual([true, true, -side, true]);
        }
        if (s.r || s.slick || s.y1 - s.y0 < 4) continue;
        const h = new Explorer(r),
          out = (az === 'x' ? s.hx : s.hz) + 0.34;
        h.put(at.x, s.y0 + 1.5, at.z);
        h[az] += out;
        h.mode = 'climb';
        h.grounded = false;
        h.hold = r.near(h.x, h.z).find((o) => o.y1 === s.y1 && o[ax] === s[ax]) ?? null;
        if (!h.hold) continue;
        for (let k = 0; k < 20 && !h.shifted[ax] && h.mode === 'climb'; k++) step(h, { [ax]: side });
        if (h.mode !== 'climb') continue; // (something else is in the way there)
        hung++;
        expect(Math.sign(h[ax])).toBe(-side);
        for (let k = 0; k < 5; k++) step(h, {});
        expect([h.mode, h.hold !== null]).toEqual(['climb', true]);
      }
    });
    expect(stood).toBeGreaterThan(0);
    expect(hung).toBeGreaterThan(0);
  });
});

describe('how fast my own motorbike may go', () => {
  const run = (m: Explorer, secs: number): void => {
    for (let t = 0; t < secs; t += DT) step(m, { x: 1, sprint: true });
  };
  it('is held to its fleet, eases down when that falls, and is let go again', () => {
    const m = new Explorer(new Realm()),
      s = STRAIGHTS.find((r) => r.name === 'The Far Road')!;
    m.put(wrap(s.from), ground(s.from, s.at), s.at);
    m.callBike();
    m.face = Math.PI / 2;
    m.vx = MOST;
    m.fleet = 700 / 3.6;
    step(m, { x: 1, sprint: true });
    expect(m.speed).toBeGreaterThan(MOST - 1);
    run(m, 2);
    expect(m.speed * 3.6).toBeCloseTo(700, 0);
    m.fleet = MOST;
    run(m, 1);
    expect(m.speed * 3.6).toBeGreaterThan(715);
  });
  it('is not lost on a row of rising boards met just after a crest', () => {
    const s = STRAIGHTS.find((r) => r.kind === 'x')!,
      r = new Realm(),
      m = new Explorer(r),
      y = ground(0, s.at),
      near = r.near.bind(r),
      boards = Array.from({ length: 20 }, (_, i) => ({ look: 'house', a: -1, x: 1010 + i * 2, z: s.at, y0: y - 1, y1: y + 0.25 * (i + 1), hx: 1, hz: 6, r: 0 }));
    m.put(1000, ground(1000, s.at), s.at);
    const y0 = m.y;
    for (const b of boards) (b.y0 = y0 - 1), (b.y1 += y0 - y);
    r.near = ((...a: Parameters<Realm['near']>) => [...near(...a), ...boards]) as Realm['near'];
    // (wherever along the boards the wheels come down to them)
    for (let from = 1000; from < 1012; from += 0.5) {
      m.put(from, y0 + Math.max(0.05, (from - 1009) * 0.125 + 0.25), s.at);
      m.callBike();
      m.face = Math.PI / 2;
      m.vx = 320 / 3.6;
      m.vz = 0;
      m.vy = 1.6;
      m.grounded = false;
      let least = Infinity;
      for (let i = 0; i < 30; i++) step(m, { x: 1, sprint: true }), (least = Math.min(least, m.speed));
      expect(least * 3.6, `from ${from}`).toBeGreaterThan(300);
      expect(m.x).toBeGreaterThan(1040);
    }
  });
  /** A straight piece of road with something built on it, `at` metres on: how wide it is and how high each board of it stands. */
  const built = (at: number, tops: number[], wide = 6) => {
    const s = STRAIGHTS.find((r) => r.kind === 'x')!,
      r = new Realm(),
      m = new Explorer(r),
      y0 = ground(1000, s.at),
      near = r.near.bind(r),
      boards = tops.map((top, i) => ({ look: 'house', a: -1, x: 1000 + at + i * 2, z: s.at, y0: y0 - 1, y1: y0 + top, hx: 1, hz: wide, r: 0 }));
    r.near = ((...a: Parameters<Realm['near']>) => [...near(...a), ...boards]) as Realm['near'];
    const go = (from: number, y: number, kmh: number, vy: number, air = true) => {
      m.put(1000 + from, y0 + y, s.at);
      m.callBike();
      m.face = Math.PI / 2;
      m.vx = kmh / 3.6;
      m.vz = 0;
      m.vy = vy;
      m.grounded = !air;
    };
    return { m, go, y0 };
  };
  it('is not lost on the foot of rising boards, however fast it is still going up off a crest', () => {
    const { m, go } = built(10, Array.from({ length: 24 }, (_, i) => 0.28 * (i + 1)));
    for (const kmh of [320, 560, 799]) for (const up of [4.5, 7, 11]) for (const from of [4, 7, 8.5, 9.5]) for (const dt of [1 / 30, 1 / 60, 1 / 144]) {
      go(from, 0.05, kmh, up);
      let least = Infinity;
      for (let t = 0; t < 0.4; t += dt) step(m, { x: 1, sprint: true }, dt), (least = Math.min(least, m.speed));
      expect(least * 3.6, `${kmh} km/h, ${up} up, from ${from}`).toBeGreaterThan(kmh * 0.93);
    }
  });
  it('keeps the whole of its jump over a kerb, and gets no further into a wall than its face', () => {
    const top = (tops: number[]): number => {
      const { m, go, y0 } = built(4, tops);
      go(0, 0, 600, 0, false);
      step(m, { x: 1, sprint: true, jump: true });
      let most = 0;
      for (let i = 0; i < 90; i++) step(m, { x: 1, sprint: true }), (most = Math.max(most, m.y - y0));
      return most;
    };
    expect(top([0.3])).toBeGreaterThan(top([]) - 0.02);
    for (const kmh of [300, 799]) for (const up of [0, 5, 11]) {
      const { m, go } = built(20, [4, 4]);
      go(0, 0.02, kmh, up);
      for (let i = 0; i < 12; i++) step(m, { x: 1, sprint: true }), expect(m.x < 1019 || m.y > ground(1000, m.z) + 3).toBe(true);
    }
  });
  it('is kept in a long fall, and by a landing a little turned from the way it flew', () => {
    for (const kmh of [300, 550, 799]) for (const turned of [0, 0.25, 0.5]) {
      const { m, go } = built(0, []);
      go(0, 30, kmh, 0);
      m.fleet = kmh / 3.6;
      const [x, z] = [Math.cos(turned), Math.sin(turned)];
      let least = Infinity;
      for (let i = 0; i < 240; i++) step(m, { x, z, sprint: true }), (least = Math.min(least, m.speed));
      expect(m.did).toContain('thud');
      expect(least * 3.6, `${kmh}, turned ${turned}`).toBeGreaterThan(kmh * 0.97);
      expect(m.speed).toBeLessThanOrEqual(MOST + 1e-6);
      expect(Math.abs(Math.atan2(m.vx, m.vz) - m.face)).toBeLessThan(0.05);
    }
  });
  it('follows a highway with keys alone, the eye coming round behind it, and hardly slows', () => {
    const ang = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
    for (const kmh of [450, 700]) {
      const road = HIGHWAYS.find((h) => h.name === 'The South Road')!,
        n = road.points.length - 1,
        at = (k: number) => road.points[k % n],
        m = new Explorer(new Realm());
      m.put(wrap(at(0)[0]), ground(...at(0)), wrap(at(0)[1]));
      m.callBike();
      m.fleet = kmh / 3.6;
      m.face = Math.atan2(at(1)[0] - at(0)[0], at(1)[1] - at(0)[1]);
      m.vx = Math.sin(m.face) * m.fleet;
      m.vz = Math.cos(m.face) * m.fleet;
      let eye = m.face,
        i = 1,
        off = 0,
        least = Infinity;
      for (let t = 0; t < 40; t += DT) {
        while (apart(m.x, m.z, ...at(i)) < 20 + m.speed * 0.9) i++;
        const e = ang(Math.atan2(gap(m.x, at(i)[0]), gap(m.z, at(i)[1])) - m.face),
          key = Math.abs(e) > 0.05 ? Math.sign(e) : 0,
          to = (eye += ang(m.face - eye) * (1 - Math.exp(-2 * DT))) + (key * Math.PI) / 4;
        step(m, { x: Math.sin(to), z: Math.cos(to), sprint: true, throttle: 1, steer: key });
        off = Math.max(off, highwayNear(m.x, m.z));
        least = Math.min(least, m.speed);
      }
      expect(off).toBeLessThan(16);
      expect(least * 3.6).toBeGreaterThan(kmh * 0.85);
    }
  });
  it('is nothing to a ramp', () => {
    const m = new Explorer(new Realm()),
      p = m.realm.ramps[1];
    m.fleet = 700 / 3.6;
    m.put(p.x - p.dx * 12, ground(p.x - p.dx * 12, p.z - p.dz * 12), p.z - p.dz * 12);
    m.callBike();
    m.face = Math.atan2(p.dx, p.dz);
    m.vx = p.dx * 25;
    m.vz = p.dz * 25;
    let most = 0;
    for (let i = 0; i < 180; i++) m.update(DT, wish({ x: p.dx, z: p.dz, sprint: true })), (most = Math.max(most, m.speed));
    expect(RAMP.long).toBeGreaterThan(0);
    expect(most).toBeCloseTo(THROW, 5);
  });
});

describe('the lane that is always open', () => {
  const misty = (): Realm => Object.assign(new Realm(), { misty: true });
  it('leads out of the village to the outland, over dry ground, through no other town and no ascent', () => {
    const r = misty();
    for (let s = 0; s < 690; s += 2) {
      const p = laneAhead(0, 0, s);
      expect(r.hidden(p.x, p.z), `${p.x}, ${p.z}`).toBe(false);
      expect(ground(p.x, p.z)).toBeGreaterThan(SEA + 0.3);
      for (const t of TOWNS.slice(1)) expect(Math.hypot(p.x - t.x, p.z - t.z)).toBeGreaterThan(t.r + 3);
      for (const t of ASCENT_SITES) expect(Math.hypot(p.x - t.x, p.z - t.z)).toBeGreaterThan(t.r + 14);
    }
  });
  it('is ridden out and home again by whoever has only just begun', () => {
    const m = new Explorer(misty()),
      a = (15 * Math.PI) / 180,
      out = { x: Math.cos(a) * 860, z: Math.sin(a) * 860 };
    m.callBike();
    for (const to of [out, { x: 20, z: 6 }]) {
      m.rideTo(to);
      for (let i = 0; i < 60 * 180 && m.auto; i++) {
        step(m, { sprint: true });
        expect(m.realm.hidden(m.x, m.z)).toBe(false);
      }
      expect(apart(m.x, m.z, to.x, to.z)).toBeLessThan(45);
    }
  });
  it('is slid along at its sides, and does not stop anybody', () => {
    const m = new Explorer(misty()),
      p = laneAhead(0, 0, 420),
      q = laneAhead(0, 0, 440),
      l = Math.hypot(q.x - p.x, q.z - p.z),
      [dx, dz] = [(q.x - p.x) / l, (q.z - p.z) / l],
      // a third of a turn off its line
      [wx, wz] = [dx * 0.87 - dz * 0.5, dz * 0.87 + dx * 0.5];
    m.put(p.x, ground(p.x, p.z), p.z);
    m.callBike();
    m.face = Math.atan2(wx, wz);
    m.vx = wx * 40;
    m.vz = wz * 40;
    let least = 99;
    for (let i = 0; i < 150; i++) {
      step(m, { x: wx, z: wz, sprint: true });
      least = Math.min(least, m.speed);
      expect(openLane(m.x, m.z) || Math.hypot(m.x, m.z) > WORLD_R).toBe(true);
    }
    expect(least).toBeGreaterThan(20);
  });
});

/** The open world itself, without a screen: only what brings friends' messages into it. */
function player(slot: number, x: number, z: number) {
  const r = new Realm(),
    me = new Explorer(r, slot),
    fight = new Fight(r, me),
    run = Object.create(WorldRun.prototype),
    net = new SharedWorld();
  me.put(x, ground(x, z), z);
  Object.assign(run, {
    realm: r, me, fight, gifts: new Gifts(r, me, fight), serial: 7, hooks: { slot: () => slot, here: () => true, name: () => 'A', quiet: () => 0 },
    figures: [null, null, null], others: [null, null, null], stood: [null, null, null], messages: [[], [], []], heard: [[], [], []], lying: [0, 0, 0], absent: [0, 0, 0],
    known: new Set(), company: [], signs: [[], [], []], pinged: [0, 0, 0], beams: [], pointed: { x, z }, pings: 0, aside: 0, fire: null, playing: false, eras: { era: 0 }, surya: { on: false }, raised: 0, horn: 0,
    view: { wilds: { fires: [] }, wave() {}, shift() {} }, seen: new Set(), tell() {}, soon() {}, ping(i: number) { run.pinged[i] = 12; },
  });
  const mine = (key: string, list: string): SharedField[] => [0, 1, 2].map((i): SharedField => ({ key: key + i, kind: 'any', get: () => run[list][i], set: (v) => { if (i !== slot) run[list][i] = v; } }));
  net.bind(1, [...mine('world', 'messages'), ...mine('sign', 'signs')]);
  return { me, run, net, r };
}
type P = ReturnType<typeof player>;
let now = 0;
function frame(all: P[], how: Partial<Wish>[], dt = DT): void {
  now += dt * 1000;
  all.forEach((p, i) => {
    p.run.meet(dt);
    p.me.update(dt, wish(how[i]));
    if (p.me.shifted.x || p.me.shifted.z) p.run.overSeam(p.me.shifted.x, p.me.shifted.z);
    p.run.report();
  });
  all.forEach((p, i) => {
    const out = p.net.collectLocal(!i, now);
    if (out) all.forEach((q, k) => k !== i && q.net.applyRemote(JSON.parse(JSON.stringify(out)), !i, !k, now, p.net.versionsOf(out)));
  });
}
describe('two friends with the seam between them', () => {
  const s = STRAIGHTS.find((r) => r.kind === 'x')!;
  it('see each other the short way, and what they point at and throw too', () => {
    const a = player(0, HALF - 20, s.at),
      b = player(1, -HALF + 15, s.at + 3);
    a.run.pointed = { x: HALF - 1, z: s.at };
    a.run.pings = 1;
    for (const p of [a, b]) p.r.light(8);
    a.r.setStone(0, HALF - 3, 5, s.at);
    for (let i = 0; i < 40; i++) frame([a, b], [{}, {}]);
    const f = a.run.figures[1],
      g = b.run.figures[0];
    expect(f.x - a.me.x).toBeCloseTo(35, 0);
    expect(g.x - b.me.x).toBeCloseTo(-35, 0);
    expect(a.me.friends[0].x - a.me.x).toBeCloseTo(35, 0);
    expect(b.run.stood[0].x - b.me.x).toBeCloseTo(-35, 0);
    b.run.pinged[0] = 5;
    expect(b.run.beacons(DT)[0].x - b.me.x).toBeCloseTo(-16, 0);
    const stone = b.r.near(b.me.x, b.me.z).find((o) => o.look === 'stone')!;
    expect(stone.x - b.me.x).toBeCloseTo(-18, 0);
    expect(MODES[f.mode]).toBe('walk' satisfies Mode);
  });
  it('never see one another jump as one after the other crosses it at speed', () => {
    const a = player(0, HALF - 300, s.at),
      b = player(1, HALF - 330, s.at + 5);
    for (const p of [a, b]) p.me.callBike(), (p.me.face = Math.PI / 2), (p.me.vx = 190);
    let over = 0,
      last = NaN,
      most = 0;
    for (let i = 0; i < 60 * 6; i++) {
      frame([a, b], [{ x: 1, sprint: true }, { x: 1, sprint: true }]);
      over += +!!a.me.shifted.x + +!!b.me.shifted.x;
      const f = b.run.figures[0];
      if (!f || i < 60) continue;
      const d = f.x - b.me.x;
      if (last === last) most = Math.max(most, Math.abs(d - last));
      last = d;
      expect(Math.abs(d)).toBeLessThan(80);
    }
    expect(over).toBe(2);
    expect(most).toBeLessThan(18); // (what lies between two messages, never a world)
  });
  it('stay seated, one behind the other, as they cross together', () => {
    const a = player(0, HALF - 250, s.at),
      b = player(1, HALF - 252, s.at);
    a.me.callBike();
    a.me.face = Math.PI / 2;
    for (let i = 0; i < 20; i++) frame([a, b], [{}, {}]);
    b.me.sitBehind(b.run.figures[0]);
    let over = 0;
    for (let i = 0; i < 60 * 14; i++) {
      frame([a, b], [{ x: 1, sprint: true }, {}]);
      b.me.checkSeat(true);
      over += +!!b.me.shifted.x;
      expect([b.me.mode, b.me.pillion === b.run.figures[0]]).toEqual(['ride', true]);
      const f = b.run.figures[0];
      expect(Math.hypot(gap(b.me.x, f.x), gap(b.me.z, f.z))).toBeLessThan(0.6);
      expect(b.me.speed).toBeLessThan(400);
    }
    // (and on the driver's own page they sit on the seat, not where they said they were a moment ago)
    const back = a.run.figures[1],
      seat = a.run.others[1];
    for (const p of [back, seat]) expect(Math.hypot(gap(a.me.x, p.x), gap(a.me.z, p.z))).toBeCloseTo(0.5, 3);
    expect(over).toBe(1);
    expect(a.me.x).toBeLessThan(0);
    expect(apart(a.me.x, a.me.z, b.me.x, b.me.z)).toBeLessThan(40);
    expect(b.me.friends[0].x).toBeCloseTo(beside(b.me.friends[0].x, b.me.x), 6);
  });
});
