import { describe, expect, it } from 'vitest';
import { FOES } from '../src/core/world/Camps';
import { Circuit, COURSE, MADE_LIMIT, RallyBoard } from '../src/core/world/Circuit';
import { dareLink, readDare } from '../src/core/world/Dare';
import { HALF, apart } from '../src/core/world/Globe';
import { ground } from '../src/core/world/Land';
import { Realm } from '../src/core/world/Realm';
import { FOLK } from '../src/core/world/Towns';
import { BACK, GOAT, MOHAN, MOHANS, MOST, RaceMaker, fits, gatesOf, likely, marksOf, raceCode, readRace } from '../src/core/world/Race';

const car = (x: number, z: number, face = 0) => ({ x, z, y: ground(x, z), face, vx: 0, vz: 0, grounded: true, driving: true });
/** Drives north from here at 15 m/s, dropping a gate every two seconds. */
function make(x = -190, z = 60, gates = 4) {
  const k = new RaceMaker(), m = car(x, z), dt = 1 / 60;
  expect(k.begin(m)).toBe('');
  m.vz = 15;
  for (let i = 1; i <= (gates - 1) * 120; i++) {
    m.z += 15 * dt;
    m.y = ground(m.x, m.z);
    k.update(dt, m);
    if (i % 120 === 0) expect(k.drop(m)).toBe('');
  }
  return { k, marks: marksOf(k.gates) };
}

describe('a race that a player makes', () => {
  it('takes as long for who drives it the same way as for who made it', () => {
    const { k, marks } = make(), run = new Circuit(null, gatesOf(marks)!, MADE_LIMIT), m = car(-190, run.course[0].z - BACK), dt = 1 / 60;
    run.toggle();
    for (let i = 0; run.active && i < 3000; i++) (m.z += 15 * dt), (m.y = ground(m.x, m.z)), run.update(dt, m);
    expect(run.result).toBe('Finished · New best');
    expect(Math.abs(run.elapsed - k.elapsed)).toBeLessThan(0.05);
  });
  it('comes through a link as it was made', () => {
    const { marks } = make(), d = { seconds: 6.1, score: 0, by: 'Ann', race: marks };
    expect(readRace(raceCode(marks))).toEqual(marks);
    expect(readDare(new URL(dareLink('https://a.example/?room=X', d)).search)).toEqual(d);
    for (const [i, g] of gatesOf(marks)!.entries()) expect(apart(g.x, g.z, -190, 60 + BACK + (i ? i * 30 - BACK : 0))).toBeLessThan(0.1);
  });
  it('takes no nonsense from a link, and never turns it into the Kite Rally', () => {
    const { marks } = make(), code = raceCode(marks);
    for (const s of ['', code.slice(1), code.slice(0, 8), code.toUpperCase() + '!', 'zzzzzzzz'.repeat(3), code.repeat(6)]) expect(readDare(`?race=${s}&dare=21.00`)).toBeNull();
    for (const t of ['0.50', '1.00', '999.99', '-5.00', 'abc']) expect(readDare(`?race=${code}&dare=${t}`)).toBeNull();
    expect(likely(marks, 6)).toBe(true);
  });
  it('puts gates only where somebody new can drive, and a car can pass', () => {
    const k = new RaceMaker(), up = { ...car(-190, 60), y: ground(-190, 60) + 5 };
    expect(k.begin(up)).toContain('firm ground');
    expect(k.begin(car(-190, 60))).toBe('');
    expect(k.drop(car(-190, 65))).toContain('Too close');
    expect(k.update(0.1, { ...car(-190, 60), driving: false })).toBe(false);
    expect([k.on, k.gates.length]).toEqual([false, 0]);
    expect(COURSE.every((p) => fits(p.x, p.z))).toBe(true);
    expect(make(-190, 20, MOST - 15).k.full).toBe(false);
  });
  it('runs on over the seam of the world', () => {
    const at = (z: number) => ({ x: 0, z, y: 0, face: 0 }), run = new Circuit(null, [at(HALF - 20), at(-HALF + 20)], MADE_LIMIT), m = { x: 0, y: 0, z: HALF - 22, driving: true };
    run.toggle();
    for (let i = 0; run.active && i < 60; i++) (m.z = m.z + 1 >= HALF ? m.z + 1 - 2 * HALF : m.z + 1), run.update(0.1, m);
    expect(run.elapsed).toBeCloseTo(4, 1);
    expect(Math.abs(run.line.at(-1)!.z - run.line[0].z)).toBeCloseTo(40);
  });
  it('is followed by a passenger, gate by gate', () => {
    const { marks } = make(), gates = gatesOf(marks)!, a = new RallyBoard(), b = new RallyBoard(), run = new Circuit(null, gates, MADE_LIMIT);
    a.reset(7), b.reset(7), b.on(0, gates);
    run.next = 3;
    run.elapsed = 4;
    a.report(0, run);
    b.fields(() => 1)[0].set(a.fields(() => 0)[0].get());
    expect(b.status(0)).toBe('Race · 2/3');
    b.fields(() => 1)[0].set([7, 9, 6000, 0]);
    expect(b.follow(0, 0)!.target).toEqual(gates[3]);
  });
  it('of Mohan’s begins and ends by him, and can be driven by somebody who has only just begun', () => {
    const gates = gatesOf(MOHANS)!, { x, z } = FOLK[MOHAN];
    expect(FOLK[MOHAN].name).toContain('Mohan');
    expect(readRace(raceCode(MOHANS))).toEqual(MOHANS);
    expect(likely(MOHANS, GOAT)).toBe(true);
    for (const g of [gates[0], gates.at(-1)!]) expect(apart(g.x, g.z, x, z)).toBeLessThan(40);
    const r = new Realm();
    r.update(1e-4);
    // (straight from gate to gate: open ground, no house, no climb, and nobody wakes who would spoil it)
    gates.slice(1).forEach((b, i) => {
      const a = gates[i];
      for (let u = 0; u <= 1; u += 0.05) {
        const px = a.x + (b.x - a.x) * u, pz = a.z + (b.z - a.z) * u, g = ground(px, pz);
        expect(fits(px, pz)).toBe(true);
        expect(r.ascentAt(px, pz)).toBeNull();
        for (const f of FOES) expect(apart(f.x, f.z, px, pz)).toBeGreaterThan(f.kind === 8 ? 28 : 20);
        expect(r.near(px, pz).filter((s) => s.y1 > g + 0.5 && Math.abs(s.x - px) < s.hx + 2.5 && Math.abs(s.z - pz) < s.hz + 2.5)).toEqual([]);
      }
    });
  });
});
