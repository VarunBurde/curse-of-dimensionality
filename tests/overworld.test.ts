import { describe, expect, it } from 'vitest';
import {
  ABILITIES,
  GATE_BARRIERS,
  GATE_COUNT,
  MAX_HEARTS,
  PETALS_PER_HEART,
  abilitiesFor,
  collectPetals,
  gateState,
  newArcadeState,
  ringBlock,
  takeHit,
  treeBlooms,
} from '../src/overworld/OverworldRules';
import { GATE_LINES, RETURN_LINES, WAY_LINES, BODY_FRAMING } from '../src/overworld/GuideScript';
import { STAGE_CATALOG } from '../src/core/types';

describe('the island: one gate per stage, each opened by the power before it', () => {
  it('has a gate, barrier and script lines for every stage', () => {
    expect(GATE_COUNT).toBe(STAGE_CATALOG.length);
    for (const list of [GATE_LINES, RETURN_LINES, WAY_LINES, BODY_FRAMING]) expect(list).toHaveLength(GATE_COUNT);
  });

  it('every barrier needs a power you already have by the time that gate is next', () => {
    GATE_BARRIERS.forEach((b, gate) => {
      const have = abilitiesFor(gate);
      if (b.needs) expect(have.has(b.needs)).toBe(true);
      // ...and not one gate earlier: the power really is the key to that gate
      if (b.needs && gate > 0) expect(abilitiesFor(gate - 1).has(b.needs)).toBe(false);
    });
  });

  it('grants powers in order and gates open one at a time', () => {
    expect(abilitiesFor(0).size).toBe(0);
    expect(abilitiesFor(GATE_COUNT).size).toBe(ABILITIES.length);
    expect(gateState(0, 0)).toBe('open');
    expect(gateState(1, 0)).toBe('sealed');
    expect(gateState(0, 3)).toBe('cleared');
    expect(treeBlooms(GATE_COUNT - 1)).toBe(false);
    expect(treeBlooms(GATE_COUNT)).toBe(true);
  });
});

describe('arcade rules', () => {
  it('hearts drop with grace time, and fainting refills them', () => {
    const s = newArcadeState();
    expect(takeHit(s).landed).toBe(true);
    expect(takeHit(s).landed).toBe(false); // still in grace
    s.grace = 0;
    takeHit(s);
    s.grace = 0;
    const last = takeHit(s);
    expect(last.fainted).toBe(true);
    expect(s.hearts).toBe(MAX_HEARTS);
  });

  it('petals heal a heart every dozen', () => {
    const s = newArcadeState();
    s.hearts = 1;
    expect(collectPetals(s, PETALS_PER_HEART - 1).healed).toBe(false);
    expect(collectPetals(s, 1).healed).toBe(true);
    expect(s.hearts).toBe(2);
  });

  it('ring walls keep you on your side unless you are in the gap', () => {
    // coming from outside, stepping into the wall band → pushed back outside
    expect(ringBlock(4, 3.3, 0, 3.2, 0.3, 0.4)).toBeCloseTo(3.9);
    // from inside → stays inside
    expect(ringBlock(2, 3.0, 0, 3.2, 0.3, 0.4)).toBeCloseTo(2.5);
    // far from the wall: no correction
    expect(ringBlock(5, 4.8, 0, 3.2, 0.3, 0.4)).toBeNull();
    // in the gap: free to pass
    expect(ringBlock(4, 3.3, 0.05, 3.2, 0.3, 0.2, [0, 0.09])).toBeNull();
  });
});
