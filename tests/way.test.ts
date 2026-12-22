import { describe, expect, it } from 'vitest';
import { Climb, idle } from '../src/core/story/Climb';
import { AHEAD, LANE } from '../src/core/story/Course';
import { ClimbBot } from './climbBot';

/** Metres from the rail: across the leg the traveller is on. */
const across = (c: Climb): number => {
  const l = c.course.legs[c.me.leg],
    [fx, fz] = AHEAD[l.dir];
  return Math.abs((c.me.z - l.z) * fx - (c.me.x - l.x) * fz);
};

describe('2.5D climbing', () => {
  it('is played on a line: every world is climbed without ever leaving the rail', () => {
    for (let dim = 0; dim < 12; dim++) {
      const c = new Climb(dim),
        bot = new ClimbBot(c);
      let worst = 0;
      while (c.time < 200 && !c.home) {
        c.update(1 / 60, bot.orders());
        c.events.length = 0;
        const twin = c.course.mirrors.some((m) => m.leg === c.me.leg);
        worst = Math.max(worst, twin ? Math.max(0, across(c) - LANE) : across(c));
      }
      expect(c.home, `${dim}D`).toBe(true);
      expect(worst, `${dim}D`).toBeLessThan(1e-6);
      expect(c.me.leg, `${dim}D`).toBe(c.course.legs.length - 1);
      expect(c.sparks / c.course.sparks.length, `${dim}D sparks`).toBeGreaterThan(0.6);
    }
  });
  it('gives a push into the picture nothing to push against', () => {
    const c = new Climb(0);
    for (let i = 0; i < 120; i++) c.update(1 / 60, { ...idle(), x: 1 });
    expect(c.me.grounded).toBe(true);
    expect(Math.hypot(c.me.x, c.me.z)).toBeLessThan(1e-6);
  });
  it('swaps lanes with the Aśvin twin', () => {
    const c = new Climb(6),
      m = c.course.mirrors[0],
      l = c.course.legs[m.leg],
      [fx, fz] = AHEAD[l.dir],
      y = c.course.route.find((n) => n.act === 'power')!.y;
    // On the overlap, where both lanes have floor.
    const f = m.from + 0.4 + 5.2 + 2.2;
    Object.assign(c.me, { leg: m.leg, y, x: l.x + fx * f + fz * LANE, z: l.z + fz * f - fx * LANE });
    c.update(1 / 60, idle());
    const before = { ...c.me };
    c.update(1 / 60, { ...idle(), power: true });
    expect(Math.hypot(c.me.x - before.x, c.me.z - before.z)).toBeCloseTo(2 * LANE, 3);
  });
});
