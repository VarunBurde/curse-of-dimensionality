import { describe, expect, it } from 'vitest';
import { AMRTA, Climb, climbRank, idle, PARS } from '../src/core/story/Climb';
import { ClimbBot } from './climbBot';
import { course } from '../src/core/story/Course';
import { TALES } from '../src/core/story/Tale';

export function play(dim: number, limit = 400) {
  const c = new Climb(dim),
    bot = new ClimbBot(c);
  const falls: string[] = [];
  let stuck = 0,
    last = 0;
  while (c.time < limit && !c.home && falls.length < 12) {
    c.update(1 / 60, bot.orders());
    for (const e of c.events)
      if (e === 'fall' || e === 'axe' || e === 'thorns' || e === 'tide') falls.push(`${e}@${bot.n}:${c.course.route[Math.max(0, bot.n - 1)]?.act}>${c.course.route[bot.n]?.act}`);
      else if (e === 'return') bot.n = c.step;
    c.events.length = 0;
    if (bot.n !== last) (last = bot.n), (stuck = c.time);
    if (c.time - stuck > 14) break;
  }
  return { c, bot, falls };
}

describe('Story mode', () => {
  for (let dim = 0; dim < 12; dim++)
    it(`can be climbed from end to end in ${dim}D`, () => {
      const { c, bot, falls } = play(dim);
      const r = c.me,
        n = c.course.route[bot.n];
      const where = `${dim}D node ${bot.n}/${c.course.route.length} ${n?.act} t=${c.time.toFixed(0)} me ${r.mode} ${r.x.toFixed(1)},${r.y.toFixed(1)},${r.z.toFixed(1)} want ${n?.x.toFixed(1)},${n?.y.toFixed(1)},${n?.z.toFixed(1)} dir ${n?.dir} falls ${falls}`;
      expect(c.home, where).toBe(true);
      expect(falls, where).toEqual([]);
    });
});

const run = (c: Climb, seconds: number, o = {}) => {
  for (let t = 0; t < seconds; t += 1 / 60) c.update(1 / 60, { ...idle(), ...o });
};

describe('The wheel of time', () => {
  it('takes back a fall for one drop of amṛta, and the world with it', () => {
    const c = new Climb(3);
    run(c, 2.4, { z: 1 });
    expect(c.me.mode).toBe('fallen');
    expect(c.falls).toBe(1);
    const clock = c.clock;
    run(c, 1.2, { rewind: true });
    run(c, 0.1);
    expect(c.me.mode).toBe('free');
    expect(c.me.grounded).toBe(true);
    expect(c.clock).toBeLessThan(clock);
    expect(c.amrta).toBe(AMRTA - 1);
  });
  it('without amṛta returns you to the last tīrtha, never to the start of the climb', () => {
    const c = new Climb(3);
    c.reach(0);
    c.amrta = 0;
    c.me.y = -40;
    run(c, 2);
    expect(c.me.mode).toBe('free');
    const t = c.course.tirthas[0];
    expect(Math.hypot(c.me.x - t.x, c.me.z - t.z)).toBeLessThan(2);
    expect(c.amrta).toBe(AMRTA);
  });
});

describe('Climbing together', () => {
  const at = (c: Climb, k: number) => c.course.gates[0].plates[k];
  const stand = (c: Climb, k: number) => Object.assign(c.me, { leg: c.legAt(at(c, k).x, at(c, k).z), x: at(c, k).x, y: at(c, k).y, z: at(c, k).z });
  it('needs one traveller on each plate at the same moment', () => {
    for (const team of [2, 3]) {
      const c = new Climb(5);
      stand(c, 0);
      c.others = Array.from({ length: team - 1 }, () => ({ x: 0, y: 0, z: 0 }));
      run(c, 1);
      expect(c.open).toBe(0);
      for (let i = 1; i < team; i++) {
        c.others[i - 1] = at(c, i);
        run(c, 0.1);
        expect(c.open, `${i + 1} of ${team}`).toBe(i + 1 === team ? 1 : 0);
      }
    }
  });
  it('shares each tīrtha, and lets one player turn back without moving the others’ clock', () => {
    const c = new Climb(5);
    c.others = [{ ...c.course.tirthas[1] }];
    run(c, 1);
    expect(c.tirtha).toBe(1);
    const clock = c.clock;
    run(c, 0.5, { rewind: true });
    expect(c.clock).toBeGreaterThan(clock);
  });
  it('waits for everyone at the end', () => {
    const c = new Climb(1);
    Object.assign(c.me, c.course.exit);
    c.others = [{ x: 0, y: 0, z: 0 }];
    expect(c.home).toBe(false);
    c.others = [c.course.exit];
    expect(c.home).toBe(true);
  });
});

describe('The courses', () => {
  it('never cross themselves', () => {
    for (let dim = 0; dim < 12; dim++) {
      const { pieces } = new Climb(dim).course;
      pieces.forEach((p, i) =>
        pieces.slice(i + 14).forEach((q) => {
          const apart = Math.abs(p.x - q.x) > p.a + q.a + 0.5 || Math.abs(p.z - q.z) > p.c + q.c + 0.5;
          expect(apart, `${dim}D ${JSON.stringify([p, q])}`).toBe(true);
        })
      );
    }
  });
  it('rank a clean, quick climb highest', () => {
    expect(climbRank(100, 100, 0)).toBe(7);
    expect(climbRank(100, 100, 2)).toBeLessThan(7);
    expect(climbRank(9999, 100, 40)).toBe(1);
  });
  it('chase the last stretch with a tide that catches whoever stands still, never a good pace', () => {
    const c = new Climb(0);
    c.reach(c.course.tirthas.length - 2);
    c.comeBack();
    c.events.length = 0;
    for (let i = 0; i < 60 * 12 && c.me.mode !== 'fallen'; i++) c.update(1 / 60, idle());
    expect(c.events).toContain('surge');
    expect(c.events).toContain('tide');
  });
  it('give Nārada a line at every tīrtha', () => {
    for (let dim = 0; dim < 12; dim++) expect(TALES[dim].tirthas.length, `${dim}D`).toBe(course(dim).tirthas.length);
  });
  it('take the par times the tables say', () => {
    for (let dim = 0; dim < 12; dim++) {
      const t = play(dim).c.time;
      expect(Math.abs(t - PARS[dim]), `${dim}D takes ${t.toFixed(0)}`).toBeLessThan(6);
    }
  });
});
