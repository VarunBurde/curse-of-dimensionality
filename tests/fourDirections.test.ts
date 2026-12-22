import { describe, expect, it } from 'vitest';
import { BOUNCES, CORE_SPEED, Core, EAR_ROUNDS, Ear, QUIET, SANDAL_START, WALL_W, canShut, coreStep, evenSpin, sandalFit, sandalFrame, spinPoint, tail } from '../src/core/FourDirections';
import type { Vec4 } from '../src/core/mathND';
import { STAGE_CATALOG } from '../src/core/types';
import { HUMAN_FORMS } from '../src/core/HumanForms';
import { LOCK_INTROS } from '../src/core/LockStory';
import { goalFor } from '../src/core/Goals';
import { getStageStory } from '../src/core/characters';

/** Clap at (0, −5), at the round's own W, whenever `when` says so. Returns the rounds passed. */
function play(when: (ear: Ear, now: number, sinceLast: number) => boolean, opts: { n?: number; seconds?: number; w?: number; team?: number; by?: (k: number) => number } = {}): number {
  const ear = new Ear(opts.n);
  let last = -9, k = 0;
  for (let now = 0; now < (opts.seconds ?? 90) && !ear.done; now += 1 / 60) {
    ear.drumBeat(now);
    if (when(ear, now, now - last)) {
      ear.clap(0, -5, opts.w ?? ear.place.w, now, opts.by?.(k++) ?? 0);
      last = now;
    }
    ear.step(now, opts.team);
  }
  return ear.round;
}
const patient = (ear: Ear, now: number, since: number) => since > 1.2 && ear.noise(now) < QUIET;

describe('4D · the clap', () => {
  it('leaves a tail in even dimensions only', () => {
    expect(tail(1, 3, 4)).toBeGreaterThan(0);
    expect(tail(1, 3, 2)).toBeGreaterThan(tail(1, 3, 4));
    expect(tail(1, 3, 3)).toBe(0);
    expect(tail(1, 3, 5)).toBe(0);
  });
  it('fades with time, and lingers more the further off you listen', () => {
    expect(tail(2, 3)).toBeLessThan(tail(1, 3));
    expect(tail(1.5, 7)).toBeGreaterThan(tail(1.5, 1));
  });
  it('follows (t² − r²)^(−3/2) behind the front', () => {
    const r = 3, g = (s: number) => ((s + r / 6) ** 2 - (r / 6) ** 2) ** -1.5;
    expect(tail(2, r) / tail(1, r)).toBeCloseTo(g(2) / g(1), 6);
  });
  it('patient claps open every round, drum and all', () => expect(play(patient)).toBe(EAR_ROUNDS.length));
  it('leaves room for a slow hand: half a second late every time, near or far', () => {
    for (const z of [-5, -3, -1.5]) for (const lag of [0.3, 0.5]) {
      const ear = new Ear();
      let ready = 0, now = 0;
      for (; now < 60 && !ear.done; now += 1 / 60) {
        ear.drumBeat(now);
        ready = ear.coming(now) || ear.noise(now) > QUIET ? 0 : ready + 1 / 60;
        if (ready > lag) {
          ear.clap(1.2, z, ear.place.w, now, 0);
          ready = 0;
        }
        ear.step(now);
      }
      expect(ear.done, `z ${z}, ${lag}s late`).toBe(true);
    }
  });
  it('a steady beat at an easy pace also works without the drum', () => expect(play((_e, _n, s) => s > 2, { seconds: 30 })).toBeGreaterThanOrEqual(2));
  it('mashing never does', () => {
    for (const gap of [0.1, 0.3, 0.6, 0.9]) expect(play((_e, _n, s) => s >= gap), `every ${gap}s`).toBe(0);
  });
  it('the same mashing would work in three or five directions', () => {
    for (const n of [3, 5]) expect(play((_e, _n, s) => s >= 0.6, { n, seconds: 10 })).toBeGreaterThan(0);
  });
  it('the second round needs W: from W = 0 it is too faint', () => expect(play(patient, { w: 0 })).toBe(1));
  it('a team must take turns', () => {
    expect(play(patient, { team: 2 })).toBe(0);
    expect(play(patient, { team: 2, by: (k) => k % 2 })).toBe(EAR_ROUNDS.length);
    expect(play(patient, { team: 3, by: (k) => k % 3 })).toBe(EAR_ROUNDS.length);
  });
});

describe('4D · eight walls', () => {
  it('a shut wall holds at any frame rate', () => {
    for (const dt of [1 / 240, 1 / 60, 0.1, 5]) {
      const c: Core = { w: 0, v: CORE_SPEED };
      for (let i = 0; i < 500; i++) {
        expect(coreStep(c, dt, true, true)).not.toBe('out');
        expect(Math.abs(c.w)).toBeLessThanOrEqual(WALL_W);
      }
    }
  });
  it('one player can catch both walls, sliding at 1.45', () => {
    const c: Core = { w: 0, v: CORE_SPEED }, shut = { '-1': false, '1': false };
    let me = 0, bounces = 0, t = 0;
    for (; t < 30 && bounces < BOUNCES; t += 1 / 60) {
      const side = c.v > 0 ? 1 : -1, goal = side * WALL_W;
      me += Math.sign(goal - me) * Math.min(Math.abs(goal - me), 1.45 / 60);
      if (canShut(c, me, side)) shut[side] = true;
      const e = coreStep(c, 1 / 60, shut[-1], shut[1]);
      if (e === 'bounce' && shut[-1] && shut[1]) bounces++;
    }
    expect(bounces).toBe(BOUNCES);
    expect(t).toBeLessThan(15);
  });
  it('a wall cannot be shut early, or from far along W', () => {
    expect(canShut({ w: 0, v: 1 }, 1.5, 1)).toBe(false);
    expect(canShut({ w: 1.2, v: 1 }, 0, 1)).toBe(false);
    expect(canShut({ w: 1.2, v: -1 }, 1.5, 1)).toBe(false);
    expect(canShut({ w: 1.2, v: 1 }, 1.5, 1)).toBe(true);
  });
});

describe('4D · the double spin', () => {
  /** How far a point's path strays from a circle round the middle: speed is constant and it closes after one turn. */
  const strays = (a: number, b: number) => {
    const p: Vec4 = { x: 1, y: 1, z: -1, w: 1 }, q: Vec4 = { x: 0, y: 0, z: 0, w: 0 }, half: Vec4 = { ...q };
    let worst = 0;
    for (let t = 0; t < 6; t += 0.1) {
      spinPoint(p, a * t, b * t, q);
      spinPoint(p, a * t + Math.PI * Math.sign(a), b * t + (Math.PI * b) / Math.abs(a), half);
      worst = Math.max(worst, Math.hypot(q.x + half.x, q.y + half.y, q.z + half.z, q.w + half.w)); // opposite ends of a circle
    }
    return worst;
  };
  it('one speed, either way round: every corner goes in a circle', () => {
    expect(strays(1, 1)).toBeLessThan(1e-9);
    expect(strays(1, -1)).toBeLessThan(1e-9);
    expect(strays(1, 0.7)).toBeGreaterThan(0.5);
  });
  it('is accepted exactly then', () => {
    expect(evenSpin(1, 1) && evenSpin(-1, 1)).toBe(true);
    expect(evenSpin(1, 0.7) || evenSpin(0.1, 0.1) || evenSpin(0, 0)).toBe(false);
  });
});

describe('4D · the sandal', () => {
  it('fits one way only, and that way goes half round through W', () => {
    const fits: number[][] = [], flipped: number[][] = [];
    for (let f = 0; f < 4; f++) for (let o = 0; o < 4; o++) for (let w = 0; w < 4; w++) {
      const r = sandalFit(f, o, w);
      if (r === 'fits') fits.push([f, o, w]);
      if (r === 'upside-down') flipped.push([f, o, w]);
    }
    expect(fits).toEqual([[0, 0, 2]]);
    expect(flipped).toEqual([[0, 2, 0]]);
    expect(sandalFit(...SANDAL_START)).toBe('no');
  });
  it('is flat as paper a quarter of the way', () => {
    const m: number[] = [];
    sandalFrame(0, 0, Math.PI / 2, m);
    expect(Math.hypot(m[0], m[1], m[2])).toBeCloseTo(0);
  });
});

describe('4D · the words', () => {
  it('never call time the next direction', () => {
    const text = JSON.stringify([STAGE_CATALOG[4], HUMAN_FORMS[4], LOCK_INTROS[4], [0, 1, 2, 3, 4, 5].map((i) => goalFor(4, i)), getStageStory(4)]);
    expect(text).not.toMatch(/time (is|as) (the|a) (next|5th|fifth)|step into time|moments at once/i);
  });
});
