import { beforeEach, describe, expect, it } from 'vitest';
import {
  LONG_WAY_YEARS,
  RhythmTaps,
  SLOW_STAR_YEARS,
  TARA_RHYTHM,
  matchRhythm,
  resetTara,
  setTaraChoice,
  taraAt,
  taraChoice,
  taraHome,
  taraOnDay,
} from '../src/core/TaraStory';

beforeEach(() => resetTara());

describe('Tārā’s rhythm', () => {
  it('accepts the rhythm at her speed, slower or faster, from any start time', () => {
    expect(matchRhythm(TARA_RHYTHM)).toBe(true);
    expect(matchRhythm(TARA_RHYTHM.map((t) => 10 + t * 1.4))).toBe(true);
    expect(matchRhythm(TARA_RHYTHM.map((t) => t * 0.8))).toBe(true);
  });

  it('refuses evenly spaced taps, too few taps, and a far-off rhythm', () => {
    expect(matchRhythm([0, 0.5, 1, 1.5])).toBe(false);
    expect(matchRhythm([0, 0.5, 0.75])).toBe(false);
    expect(matchRhythm([0, 1.2, 1.3, 1.5])).toBe(false);
  });

  it('forgets old taps after a long pause', () => {
    const taps = new RhythmTaps();
    taps.tap(0);
    taps.tap(0.5);
    expect(taps.count()).toBe(2);
    taps.tap(5); // a long pause: start again
    expect(taps.count()).toBe(1);
    expect([5.5, 5.75].map((t) => taps.tap(t))).toEqual([false, false]);
    expect(taps.tap(6.5)).toBe(true);
  });
});

describe('Tārā grows up while you climb', () => {
  it('is 7 when you meet her in 3D, older on every stage, and not there below 3D', () => {
    expect(taraAt(2)).toBeNull();
    expect(taraAt(3)?.age).toBe(7);
    let last = 0;
    for (let s = 3; s <= 11; s++) {
      const m = taraAt(s)!;
      expect(m.age).toBeGreaterThan(last);
      expect(m.line).toContain(String(m.age));
      last = m.age;
    }
  });

  it('the slow star costs her many years; the long way only a few (playing 9D again: the latest way counts)', () => {
    const base = taraAt(11)!.age;
    setTaraChoice('slow');
    expect(taraChoice()).toBe('slow');
    expect(taraAt(11)!.age).toBe(base + SLOW_STAR_YEARS);
    expect(taraAt(9)!.age).toBe(38); // (the choice is made in 9D: it shows from 10D)
    setTaraChoice('long');
    expect(taraChoice()).toBe('long');
    expect(taraAt(11)!.age).toBe(base + LONG_WAY_YEARS);
    // Waited 15 years by the star, then walked: those 15 years still went by at home
    setTaraChoice('long', 15);
    expect(taraAt(10)!.age).toBe(45 + 15);
    expect(taraAt(10)!.age).toBeGreaterThan(taraAt(9)!.age);
  });

  it('coming home: she is old, the mango tree is huge, and she heard you', () => {
    setTaraChoice('slow');
    const home = taraHome();
    expect(home.moment.age).toBeGreaterThanOrEqual(90);
    expect(home.lines.join(' ')).toMatch(/I heard you every night/);
    expect(home.lines.join(' ')).toMatch(/great-granddaughter/);
  });

  it('can be shown on any day after you left', () => {
    expect(taraOnDay(0).night).toBe(true); // the night you left
    expect(taraOnDay(0).age).toBe(7);
    expect(taraOnDay(25).scene).toBe('observatory');
  });
});
