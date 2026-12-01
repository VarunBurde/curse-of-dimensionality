import { describe, expect, it } from 'vitest';
import {
  ABILITIES,
  GATE_BARRIERS,
  GATE_COUNT,
  GATE_NAMES,
  GATE_STAGES,
  endsGate,
  gateOfStage,
  MAX_HEARTS,
  PETALS_PER_HEART,
  abilitiesFor,
  collectPetals,
  TWELFTH,
  hopSeconds,
  nextFold,
  gateState,
  newArcadeState,
  ringBlock,
  takeHit,
  treeBlooms,
} from '../src/overworld/OverworldRules';
import { GATE_LINES, RETURN_LINES, WAY_LINES, BODY_FRAMING, MEMORY_STONES, SAINT_STONES } from '../src/overworld/GuideScript';
import { STAGE_CATALOG } from '../src/core/types';

describe('the island: one gate per stage, each opened by the power before it', () => {
  it('has a gate, barrier and script lines for every gate', () => {
    for (const list of [GATE_LINES, RETURN_LINES, WAY_LINES, BODY_FRAMING, MEMORY_STONES, GATE_NAMES, GATE_STAGES]) expect(list).toHaveLength(GATE_COUNT);
  });

  it('the eight gates hold all twelve stages, in order, each once', () => {
    expect(GATE_STAGES.flat()).toEqual(STAGE_CATALOG.map((m) => m.index));
    expect(gateOfStage(6)).toBe(5);
    expect(gateOfStage(11)).toBe(7);
    expect(STAGE_CATALOG.filter((m) => endsGate(m.index)).map((m) => m.index)).toEqual([0, 1, 2, 3, 4, 6, 9, 11]);
  });

  it('every dimension gives at least two powers, each drawn from a named siddhi, with no key clashes', () => {
    for (let stage = 0; stage < GATE_COUNT; stage++) {
      expect(ABILITIES.filter((a) => a.fromStage === stage).length).toBeGreaterThanOrEqual(3);
    }
    expect(ABILITIES.filter((a) => a.fromStage === TWELFTH).length).toBeGreaterThanOrEqual(2);
    // every saint stone wakes with a real power
    for (const st of SAINT_STONES) expect(ABILITIES.some((a) => a.id === st.power)).toBe(true);
    for (const a of ABILITIES) expect(a.siddhi.length).toBeGreaterThan(0);
    const codes = ABILITIES.flatMap((a) => a.codes);
    expect(new Set(codes).size).toBe(codes.length);
    // keys the rest of the game already uses on every screen
    for (const taken of ['KeyG', 'KeyM', 'KeyH', 'KeyV', 'KeyN', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Tab', 'Enter']) expect(codes).not.toContain(taken);
  });

  it('Page Fold cycles the tree and every walked gate, and Long Leap doubles a hop', () => {
    expect(nextFold(-1, 0)).toBeNull();
    expect(nextFold(-1, 3)).toBe(0);
    expect(nextFold(0, 3)).toBe(1);
    expect(nextFold(2, 3)).toBe(-1);
    expect(nextFold(-1, GATE_COUNT)).toBe(0);
    expect(hopSeconds(abilitiesFor(0))).toBeCloseTo(0.55);
    expect(hopSeconds(abilitiesFor(GATE_COUNT))).toBeCloseTo(1.1);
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
    expect(abilitiesFor(GATE_COUNT).size).toBe(ABILITIES.length - 2);
    expect(abilitiesFor(GATE_COUNT, true).size).toBe(ABILITIES.length);
    // the 12D powers come only from the secret gate, never from clearing stages
    expect(abilitiesFor(GATE_COUNT).has('touch')).toBe(false);
    // ...and a new run starts small again, even if the gate was walked in an earlier run
    expect(abilitiesFor(0, true).has('touch')).toBe(false);
    expect(abilitiesFor(0, true).size).toBe(0);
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
