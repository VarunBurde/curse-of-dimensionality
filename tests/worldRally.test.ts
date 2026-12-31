import { describe, expect, it } from 'vitest';
import { Explorer, still, type Wish } from '../src/core/world/Explorer';
import { Realm } from '../src/core/world/Realm';
import { Weather } from '../src/core/world/Weather';
import { ground, TOWNS } from '../src/core/world/Land';
import { BIKE, FOLK } from '../src/core/world/Towns';
import { padGlyph } from '../src/core/PadInput';
import { roadNear } from '../src/core/world/Roads';
import { Sidestep } from '../src/core/world/Street';
import { CHAIN, rallyGear } from '../src/core/world/Rally';
import { streaks } from '../src/world/Slipstream';

function car() {
  const m = new Explorer(new Realm());
  m.callCar();
  expect(m.driving).toBe(true);
  return m;
}
function step(m: Explorer, seconds: number, input: Partial<Wish>, hz = 60) {
  const w = { ...still(), ...input };
  for (let n = 0; n < Math.round(seconds * hz); n++) m.update(1 / hz, w);
}

describe('monsoon front', () => {
  it('starts clear, wets the road after the rain starts, then dries slowly', () => {
    const w = new Weather();
    w.sample(1, 0, 0, 0);
    expect(w.cloud).toBe(0);
    w.sample(80, 0, 0, 0);
    expect(w.rain).toBeGreaterThan(w.wet);
    w.sample(103, 0, 0, 0);
    expect(w.wet).toBe(1);
    w.sample(145, 0, 0, 0);
    expect(w.rain).toBe(0);
    expect(w.wet).toBeGreaterThan(.4);
    w.sample(198, 0, 0, 0);
    expect(w.wet).toBe(0);
  });

  it('puts snowfall over Himgiri and dust over Marupur, with thunder after the flash', () => {
    const w = new Weather();
    w.sample(103, TOWNS[2].x, 2, TOWNS[2].z);
    expect(w.snow).toBeGreaterThan(.7);
    expect(w.rain).toBe(0);
    w.sample(103, TOWNS[1].x, 2, TOWNS[1].z);
    expect(w.dust).toBeGreaterThan(.9);
    expect(w.wet).toBe(0);
    w.sample(106.28, 0, 0, 0);
    expect(w.flash).toBeGreaterThan(.75);
    expect(w.thunder).toBe(0);
    w.sample(107.9, 0, 0, 0);
    expect(w.thunder).toBeGreaterThan(.75);
    expect(w.flash).toBe(0);
  });

  it('agrees on bends and junctions in both directions', () => {
    expect(roadNear(34, 0)).toBeCloseTo(0);
    expect(roadNear(0, -22)).toBeCloseTo(0);
    expect(roadNear(0, 9)).toBeLessThan(1);
    expect(roadNear(27, 27)).toBeGreaterThan(3);
  });
});

describe('Kite rally car', () => {
  it('cannot be called from the pad any more, and brakes through neutral before reversing', () => {
    expect(padGlyph('KeyU', 'open')).toBe('');
    const m = car();
    step(m, .9, { throttle: 1 });
    expect(m.vz).toBeLessThan(-8);
    const z = m.z;
    step(m, .16, { throttle: -1 });
    expect(m.z).toBeLessThan(z);
    expect(m.rally.brake).toBe(true);
    step(m, 1, { throttle: -1 });
    expect(m.vz).toBeGreaterThan(3);
    expect(rallyGear(m.speed, m.rally.reverse)).toBe(-1);
  });

  it('is stable across frame rates and turns independently of the camera', () => {
    const a = car(), b = car();
    for (const [m, hz] of [[a, 30], [b, 120]] as const) {
      step(m, 1, { throttle: 1 }, hz);
      step(m, .4, { x: 1, throttle: 1, steer: -1 }, hz);
      expect(m.x).toBeGreaterThan(3.4);
      expect(m.face).toBeLessThan(Math.PI);
    }
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(.25);
  });

  it('gets a boost from a sliding turn, never from holding a button in a straight line', () => {
    const turn = car(), straight = car();
    for (const m of [turn, straight]) {
      step(m, 1.1, { throttle: 1, sprint: true });
      step(m, .72, { throttle: 1, steer: m === turn ? -1 : 0, lift: true });
      step(m, .06, { throttle: 1 });
      expect(m.fly).toBe(false);
      expect(m.hold).toBeNull();
    }
    expect(turn.rally.chain).toBeGreaterThan(10);
    expect(turn.rush).toBeGreaterThan(.5);
    expect(straight.rally.chain).toBe(0);
    expect(straight.rush).toBe(0);
  });

  it('needs more room to stop on a wet surface', () => {
    const wet = car(), dry = car();
    wet.realm.clock = 103;
    for (const m of [dry, wet]) {
      m.vz = -17;
      step(m, .5, { throttle: -1 });
    }
    expect(wet.z).toBeLessThan(dry.z - .5);
    expect(wet.rally.grip).toBeLessThan(dry.rally.grip);
  });

  it('hits a pillar with the bumper, drops a live chain and can reverse out', () => {
    const m = car();
    m.x = 0;
    m.vz = -31;
    step(m, .75, { throttle: 1, sprint: true });
    expect(m.did).toContain('crash');
    expect(m.z).toBeGreaterThan(-3.5);
    expect(m.rally.message).toBe('Wipeout');
    expect(m.rally.chain).toBe(0);
    const z = m.z;
    step(m, .8, { throttle: -1 });
    expect(m.z).toBeGreaterThan(z + 1);
  });

  it('links new skills, banks once after a clean finish and retains the best across trips', () => {
    const m = car();
    const r = m.rally;
    m.vz = -32;
    r.score(.2, m);
    m.skid = .35;
    m.vz = -16;
    r.score(.3, m);
    expect(r.multiplier).toBe(2);
    m.skid = m.vz = 0;
    step(m, 3.2, {});
    expect(r.best).toBeGreaterThan(0);
    const best = r.best;
    expect(r.chain).toBe(0);
    m.dismount();
    m.callCar();
    expect(r.best).toBe(best);
    expect(r.multiplier).toBe(1);
  });

  it('counts a chain after its time, however long the speed is held, but never in mid-air', () => {
    const m = car(), r = m.rally;
    m.vz = -40;
    const hold = (s: number) => { for (let t = 0; t < s; t += .1) r.score(.1, m); };
    hold(CHAIN - 1);
    expect(r.best).toBe(0);
    m.grounded = false;
    hold(3);
    expect(r.best).toBe(0);
    const before = r.chain;
    m.grounded = true;
    r.score(.1, m);
    expect(r.best).toBeGreaterThan(before + 1000);
    expect(r.chain).toBe(0);
    hold(1);
    expect([r.chain, r.message]).toEqual([0, 'New best']);
    hold(3);
    expect(r.chain).toBeGreaterThan(0);
  });

  it('cannot spawn inside a tree, fly, or leave a phantom bike behind', () => {
    const m = car();
    m.dismount();
    expect(m.steeds[BIKE].x).toBeGreaterThan(9000);
    m.put(0, ground(0, -6), -6);
    m.callCar();
    expect(m.driving).toBe(false);
    m.put(3, ground(3, 12), 12);
    m.callCar();
    step(m, .1, { jump: true, lift: true });
    expect(m.grounded).toBe(true);
    m.callBike();
    expect(m.driving).toBe(false);
    expect(m.steed).toBe(BIKE);
    m.callBike();
    expect(m.mode).toBe('walk');
  });

  it('lets a passenger share a seat and leave without steering or summoning another machine', () => {
    const m = car(), p = new Explorer(m.realm, 1);
    p.sitBehind({ ...m, car: true });
    p.update(1 / 60, still());
    expect(Math.abs(p.x - m.x)).toBeCloseTo(.44);
    expect(p.driving).toBe(false);
    p.update(1 / 60, { ...still(), ride: true });
    expect(p.pillion).toBeNull();
    expect(m.driving).toBe(true);
  });

  it('lets Tārā move away from the lane and return to her story mark', () => {
    const m = car(), s = new Sidestep(), p = FOLK[0];
    m.vz = -12;
    s.avoid(m.realm, p.x, p.z, m, false, false);
    s.update(.4);
    expect(Math.abs(p.x + s.x - m.x)).toBeGreaterThan(1.4);
    s.update(2.5);
    expect(s.x).toBeCloseTo(0);
    expect(s.z).toBeCloseTo(0);
  });
});

describe('the motorbike, felt', () => {
  it('comes down from a flight with the speed it had then, not that of an older fall', () => {
    const m = new Explorer(new Realm());
    m.callBike();
    m.y += 6;
    m.grounded = false;
    m.fly = true;
    m.landingSpeed = 0;
    for (let n = 0; n < 240 && !m.grounded; n++) m.update(1 / 60, { ...still(), sink: true });
    expect(m.grounded).toBe(true);
    expect(m.did).toContain('land');
    expect(m.landingSpeed).toBeGreaterThan(5);
  });
  it('sees the air faintly from an ordinary fast ride, never at a walk or a sprint', () => {
    expect([streaks(9.6, 0), streaks(21, 0)]).toEqual([0, 0]);
    expect(streaks(30, 0)).toBeGreaterThan(0.01);
    expect(streaks(90, 0)).toBeCloseTo(0.08);
    expect(streaks(222, 0)).toBeCloseTo(0.6);
  });
});
