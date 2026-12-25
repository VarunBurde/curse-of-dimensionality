import { describe, expect, it } from 'vitest';
import { Circuit, COURSE, FINISH, LINE, RallyBoard, gateDirection } from '../src/core/world/Circuit';
import { Explorer, still } from '../src/core/world/Explorer';
import { Realm } from '../src/core/world/Realm';
import { roadNear } from '../src/core/world/Roads';
import type { StorageLike } from '../src/core/ProgressStore';

function drive(race: Circuit, clock: number, hz: number) {
  const r = new Realm(), m = new Explorer(r), dt = 1 / hz, crossed: number[] = [];
  r.misty = true;
  r.clock = clock;
  m.callCar();
  race.toggle();
  // Only digital driving controls. Aim a little beyond the next gate,
  // then lift off for the corners. Start where the open world starts.
  const w = still();
  w.sprint = true;
  for (let i = 0; race.active && i < 35 * hz; i++) {
    const g = race.target, dx = g.x - m.x, dz = g.z - m.z;
    const lead = Math.max(0, Math.min(.8, (m.speed * .42 + 3 - Math.hypot(dx, dz)) * .1));
    const angle = Math.atan2(dx + Math.sin(g.face) * lead * 12, dz + Math.cos(g.face) * lead * 12) - m.face;
    const aim = Math.atan2(Math.sin(angle), Math.cos(angle)) - .1 * m.rally.yaw;
    const speed = 22 - Math.min(8, Math.abs(aim) * 11);
    w.steer = Math.abs(aim) < .041 ? 0 : Math.sign(aim);
    w.throttle = m.speed < speed ? 1 : m.speed > speed + 2 ? -1 : 0;
    r.clock += dt;
    m.update(dt, w);
    const gate = race.update(dt, m);
    if (gate >= 0) crossed.push(gate);
  }
  expect(m.did).not.toContain('crash');
  expect(m.did).not.toContain('mist');
  expect(crossed).toEqual(COURSE.map((_, i) => i));
  expect(race.next).toBe(-1);
  expect(race.elapsed).toBeGreaterThan(15);
  expect(race.elapsed).toBeLessThan(21);
}

describe('Kite Rally', () => {
  it('guides the passenger relative to the windscreen, including across north', () => {
    expect(gateDirection(Math.PI, 4, -10)).toBe('Bear right');
    expect(gateDirection(-Math.PI, -4, -10)).toBe('Bear left');
    expect(gateDirection(0, 0, -10)).toBe('Turn around');
    expect(gateDirection(Math.PI / 2, 20, 1)).toBe('Straight ahead');
    expect(gateDirection(Math.PI / 2, 0, 20)).toBe('Turn right');
  });

  it('lets a late passenger follow the gates and medal without inheriting a record', () => {
    const a = new RallyBoard(), b = new RallyBoard(), drive = new Circuit(null);
    a.reset(7);
    b.reset(7);
    const driver = a.fields(() => 0)[0], guest = b.fields(() => 1)[0];
    drive.next = 4;
    drive.elapsed = 5.8;
    a.report(0, drive);
    guest.set(driver.get());
    expect(b.follow(0, .1)).toMatchObject({ next: 4, elapsed: 5.6, best: 0 });
    expect(b.status(0)).toBe(`Kite · 3/${FINISH}`);
    for (const bad of [[6, 5, 6000, 0], [7, FINISH + 1, 6000, 0], [7, 5, 80001, 0], [7, 5, 6000, 2]]) guest.set(bad);
    expect(b.follow(0, 0)?.next).toBe(4);
    driver.set([7, 5, 6000, 0]);
    expect(driver.get()).toEqual([7, 4, 5500, 0]);
    drive.next = -1;
    drive.result = 'Gold · New best';
    drive.elapsed = 19.294;
    a.report(0, drive);
    guest.set(driver.get());
    expect(b.follow(0, .2)).toMatchObject({ next: -1, result: 'Gold', elapsed: 19.294, best: 0 });
    b.reset(8);
    guest.set(driver.get());
    expect(b.status(0)).toBe('');
    expect(b.follow(0, 0)?.result).toBe('');
  });

  it('has the same surface under the racing line and in the renderer', () => {
    for (const p of LINE) expect(roadNear(p.x, p.z)).toBeLessThan(.001);
  });

  it('can finish a dry and a wet lap from a fresh world, compares splits and saves the fastest', () => {
    const saved = new Map<string, string>();
    const s: StorageLike = { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v), removeItem: k => saved.delete(k) };
    const dry = new Circuit(s);
    drive(dry, 1, 30);
    expect(dry.result).toContain('Gold');
    const wet = new Circuit(s);
    expect(wet.best).toBe(dry.elapsed);
    drive(wet, 94, 60);
    expect(wet.delta).toBeCloseTo(wet.elapsed - dry.elapsed);
    expect(new Circuit(s).best).toBe(Math.min(dry.elapsed, wet.elapsed));
  });

  it('waits for the start line, counts the crossing fraction and cancels on dismount', () => {
    const r = new Circuit(null), p = COURSE[0];
    const m = { x: p.x, y: p.y, z: p.z + 1, driving: true };
    r.toggle();
    r.update(8, m);
    expect(r.elapsed).toBe(0);
    m.z -= 4;
    expect(r.update(.1, m)).toBe(0);
    expect(r.elapsed).toBeCloseTo(.075);
    m.driving = false;
    r.update(.1, m);
    expect(r.active).toBe(false);
    expect(r.result).toBe('');
  });

  it('rejects wrong-way gates, teleporting and invalid saved scores', () => {
    const r = new Circuit({ getItem: () => JSON.stringify(Array(FINISH + 1).fill(0)), setItem: () => {}, removeItem: () => {} });
    expect(r.best).toBe(0);
    const m = { ...COURSE[0], driving: true };
    r.toggle();
    m.z -= 1;
    r.update(.1, m);
    m.z += 2;
    expect(r.update(.1, m)).toBe(-1);
    expect(r.next).toBe(0);
    m.x += 30;
    r.update(.1, m);
    expect(r.result).toBe('Run ended');
    expect(r.best).toBe(0);
  });
});
