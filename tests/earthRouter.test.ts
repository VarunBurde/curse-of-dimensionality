import { describe, it, expect } from 'vitest';
import { ALL_SIDDHIS, isPassive, type Reaction, type SiddhiEvent } from '../src/earth/SiddhiEvent';
import { EarthThing, type ThingKind } from '../src/earth/EarthThing';
import { EarthRouter } from '../src/earth/EarthRouter';

class T extends EarthThing {
  constructor(x: number, z = 0, kind: ThingKind = 'villager') { super(kind, { x, z }, 0.5); }
  react(_e: SiddhiEvent): Reaction | null { return { anim: 'hop' }; }
}

describe('siddhis', () => {
  it('has 77 unique ids', () => {
    expect(ALL_SIDDHIS.length).toBe(77);
    expect(new Set(ALL_SIDDHIS).size).toBe(77);
  });
  it('isPassive', () => {
    expect(isPassive('anurmi')).toBe(true);
    expect(isPassive('pulse')).toBe(false);
    expect(isPassive('odor')).toBe(true);
    expect(isPassive('prakamya')).toBe(false);
  });
});

describe('EarthRouter', () => {
  it('respects reach', () => {
    const near = new T(6), far = new T(9);
    const out = new EarthRouter([near, far]).fire({ siddhi: 'pulse', at: { x: 0, z: 0 } });
    expect(out.map((o) => o.thing)).toEqual([near]);
  });
  it('delivers nearest first', () => {
    const a = new T(5), b = new T(2), c = new T(3);
    const out = new EarthRouter([a, b, c]).fire({ siddhi: 'pulse', at: { x: 0, z: 0 } });
    expect(out.map((o) => o.thing)).toEqual([b, c, a]);
  });
  it('cools down passive events per thing and id', () => {
    const t = new T(1);
    const r = new EarthRouter([t]);
    const e: SiddhiEvent = { siddhi: 'anurmi', at: { x: 0, z: 0 }, passive: true };
    expect(r.fire(e, 7, 0).length).toBe(1);
    expect(r.fire(e, 7, 10).length).toBe(0);
    t.update(5);
    expect(r.fire(e, 7, 21).length).toBe(1);
  });
  it('lets a thing answer at most one passive id per gap', () => {
    const t = new T(1);
    const r = new EarthRouter([t]);
    const n = ['anurmi', 'odor', 'dhruva', 'ward'].map((siddhi) => r.fire({ siddhi, at: { x: 0, z: 0 }, passive: true } as SiddhiEvent, 7, 0).length);
    expect(n.reduce((a, b) => a + b, 0)).toBe(1);
    t.update(5);
    expect(r.fire({ siddhi: 'odor', at: { x: 0, z: 0 }, passive: true }, 7, 7).length).toBe(1);
  });
  it('a passive event never replaces a playing keyed anim', () => {
    const t = new T(1);
    const r = new EarthRouter([t]);
    r.fire({ siddhi: 'pulse', at: { x: 0, z: 0 } }, 7, 0);
    t.line = 'keyed';
    expect(r.fire({ siddhi: 'anurmi', at: { x: 0, z: 0 }, passive: true }, 7, 100).length).toBe(0);
    expect(t.line).toBe('keyed');
  });
  it('only cools down after a real reaction', () => {
    class Stateful extends EarthThing {
      ready = false;
      constructor() { super('pot', { x: 1, z: 0 }, 0.5); }
      react(): Reaction | null { return this.ready ? { anim: 'mend' } : null; }
    }
    const t = new Stateful();
    const r = new EarthRouter([t]);
    const e: SiddhiEvent = { siddhi: 'anurmi', at: { x: 0, z: 0 }, passive: true };
    expect(r.fire(e, 7, 0).length).toBe(0);
    t.ready = true;
    expect(r.fire(e, 7, 1).length).toBe(1);
    expect(r.fire(e, 7, 2).length).toBe(0);
  });
  it('does not cool down keyed ids', () => {
    const r = new EarthRouter([new T(1)]);
    const e: SiddhiEvent = { siddhi: 'pulse', at: { x: 0, z: 0 } };
    expect(r.fire(e, 7, 0).length + r.fire(e, 7, 0.1).length).toBe(2);
  });
  it('play then update clears anim', () => {
    const t = new T(0);
    t.play({ anim: 'hop', line: 'hi' });
    expect(t.anim).toBe('hop');
    expect(t.line).toBe('hi');
    t.update(1.7);
    expect(t.anim).toBeNull();
  });
});
