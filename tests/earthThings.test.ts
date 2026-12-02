import { describe, it, expect } from 'vitest';
import { ALL_SIDDHIS } from '../src/earth/SiddhiEvent';
import { SPAWNS } from '../src/earth/EarthMap';
import { makeThing } from '../src/earth/things';
import { Bird, Cow } from '../src/earth/things/animals';
import { Ice, Pot } from '../src/earth/things/objects';
import { Tara } from '../src/earth/things/people';

const at = { x: 0, z: 0 };

describe('Earth things', () => {
  it('every siddhi makes someone react', () => {
    const things = SPAWNS.map(makeThing);
    const missing = ALL_SIDDHIS.filter((id) => !things.some((t) => t.react({ siddhi: id, at: t.pos }) !== null));
    expect(missing, `no reaction for: ${missing.join(', ')}`).toEqual([]);
  });
  it('ice melts once', () => {
    const t = new Ice(at);
    expect(t.react({ siddhi: 'tummo', at })).not.toBeNull();
    expect(t.react({ siddhi: 'tummo', at })).toBeNull();
  });
  it('pot mends only after dash broke it', () => {
    const t = new Pot(at);
    expect(t.react({ siddhi: 'rewind', at })).toBeNull();
    t.react({ siddhi: 'dash', at });
    expect(t.react({ siddhi: 'rewind', at })?.anim).toBe('mend');
    expect(t.react({ siddhi: 'rewind', at })).toBeNull();
  });
  it('cow follows for 20 s after vasita', () => {
    const c = new Cow(at);
    c.react({ siddhi: 'vasita', at });
    expect(c.following).toBe(true);
    c.update(19);
    expect(c.following).toBe(true);
    c.update(2);
    expect(c.following).toBe(false);
  });
  it('Tara laughs at size', () => {
    const r = new Tara(at).react({ siddhi: 'size', at });
    expect(r?.sound).toBe('laugh');
    expect(r?.line).toContain('Tiny again');
  });
  it('every line is at most 60 characters', () => {
    const lines: string[] = [];
    for (const t of SPAWNS.map(makeThing)) for (const id of ALL_SIDDHIS) {
      const l = t.react({ siddhi: id, at: t.pos })?.line;
      if (l) lines.push(l);
    }
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.filter((l) => l.length > 60)).toEqual([]);
  });
  it('Cow and Bird answer mauna differently', () => {
    const c = new Cow(at).react({ siddhi: 'mauna', at }), b = new Bird(at).react({ siddhi: 'mauna', at });
    expect(c).not.toBeNull();
    expect(b).not.toBeNull();
    expect(c).not.toEqual(b);
  });
  it('melted Ice returns null to everything', () => {
    const t = new Ice(at);
    t.react({ siddhi: 'tummo', at });
    expect(ALL_SIDDHIS.filter((id) => t.react({ siddhi: id, at }) !== null)).toEqual([]);
  });
  it('a broken pot does not re-break on dash', () => {
    const t = new Pot(at);
    t.react({ siddhi: 'dash', at });
    expect(t.react({ siddhi: 'dash', at })).toBeNull();
  });
});
