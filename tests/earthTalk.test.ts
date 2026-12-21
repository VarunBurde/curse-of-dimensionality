import { describe, expect, it } from 'vitest';
import { SOLIDS, SPAWNS, isWater, type Terrain } from '../src/earth/EarthMap';
import type { ThingKind } from '../src/earth/EarthThing';
import { motionFor } from '../src/earth/EarthHumans';
import { talk, talkVerb } from '../src/earth/Talk';
import { makeThing } from '../src/earth/things';
import { WANDER_R } from '../src/earth/things/people';

const KINDS: ThingKind[] = ['tara', 'child', 'villager', 'potter', 'priest', 'fisherman', 'cow', 'goat', 'dog', 'bird', 'pot', 'bell', 'lamp', 'boat', 'ice', 'boulder', 'well', 'kite', 'flower', 'tree'];
const LANDS: Terrain[] = ['village', 'desert', 'snow'];

describe('talking to, petting and using things', () => {
  it('every kind answers in every city, with a line', () => {
    for (const k of KINDS) for (const land of LANDS) for (let n = 0; n < 5; n++) {
      const r = talk(k, land, n);
      expect(r.line, `${k} in ${land}`).toBeTruthy();
      expect(r.anim).toBeTruthy();
    }
  });
  it('people take turns through their lines, and each city has its own', () => {
    const first = talk('villager', 'village', 0).line;
    expect(talk('villager', 'village', 1).line).not.toBe(first);
    expect(talk('villager', 'desert', 0).line).not.toBe(first);
    expect(talk('villager', 'snow', 0).line).not.toBe(first);
  });
  it('the great mango gives a mango; other trees only rustle', () => {
    expect(talk('tree', 'village', 0, true).line).toMatch(/mango/i);
    expect(talk('tree', 'village', 0).line).not.toMatch(/mango/i);
  });
  it('people talk, animals are petted, things are used', () => {
    expect(talkVerb('tara')).toBe('talk');
    expect(talkVerb('cow')).toBe('pet');
    expect(talkVerb('bell')).toBe('use');
  });
});

describe('the rigged people move with what they feel', () => {
  it('reactions pick a body move', () => {
    expect(motionFor('hop', 0)).toBe('dance');
    expect(motionFor('spin', 0)).toBe('headShake');
    expect(motionFor('sit', 0)).toBe('sneak');
    expect(motionFor('scatter', 0)).toBe('run');
    expect(motionFor('look', 0)).toBe('agree');
  });
  it('with nothing to react to, the pace picks idle, walk or run', () => {
    expect(motionFor(null, 0)).toBe('idle');
    expect(motionFor(null, 1.1)).toBe('walk');
    expect(motionFor(null, 5)).toBe('run');
  });
});

describe('strolling', () => {
  it('people stroll near home, never into water or anything solid, and only when allowed', () => {
    const people = SPAWNS.filter((s) => ['villager', 'child', 'tara', 'priest', 'potter', 'fisherman'].includes(s.kind)).map((s) => makeThing({ kind: s.kind, at: { ...s.at } }));
    for (const p of people) p.update(30); // not allowed yet: nobody moves
    for (const p of people) expect(p.pos).toEqual(p.home);
    let moved = 0;
    for (const p of people) {
      p.wanders = true;
      for (let i = 0; i < 1200; i++) {
        p.update(1 / 20);
        expect(Math.hypot(p.pos.x - p.home.x, p.pos.z - p.home.z)).toBeLessThanOrEqual(WANDER_R + 1e-6);
      }
      if (p.pos.x !== p.home.x || p.pos.z !== p.home.z) moved++;
      expect(isWater(p.pos.x, p.pos.z), p.kind).toBe(p.kind === 'fisherman' && isWater(p.home.x, p.home.z));
    }
    expect(moved).toBeGreaterThan(people.length / 2);
  });
  it('a stroll target is never inside a solid', () => {
    const v = makeThing({ kind: 'villager', at: { x: 54 + 3.2, z: 6 } }); // beside a house
    v.wanders = true;
    let far = 0;
    for (let i = 0; i < 4000; i++) {
      v.update(1 / 20);
      for (const o of SOLIDS) expect(Math.hypot(v.pos.x - o.x, v.pos.z - o.z)).toBeGreaterThan(o.r);
      far = Math.max(far, Math.hypot(v.pos.x - v.home.x, v.pos.z - v.home.z));
    }
    expect(far, 'still strolls, beside the house').toBeGreaterThan(0.5);
  });
});
