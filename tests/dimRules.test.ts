import { describe, expect, it, vi } from 'vitest';
import { RULES, ruleFor, BASE_RULE, type MoveBody, type RuleCtx } from '../src/earth/dims';
import { SOLIDS, HERO_START } from '../src/earth/EarthMap';
import { EarthThing } from '../src/earth/EarthThing';

class T extends EarthThing { react() { return null; } }
const body = (o: Partial<MoveBody> = {}): MoveBody => ({ size: 'normal', hopT: -1, flyT: -1, diveT: -1, sitting: false, farsight: false, speed: 1, ...o });
const ctx = (things: EarthThing[] = [], hero = { x: 0, z: 0 }): RuleCtx => ({ things, hero, now: 0, toast: vi.fn(), fire: vi.fn() });

describe('dim rules', () => {
  it('RULES has 12 entries, dims 0..11, unique names', () => {
    expect(RULES.map((r) => r.dim)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(new Set(RULES.map((r) => r.name)).size).toBe(12);
    expect(ruleFor(7).dim).toBe(7);
  });
  it('0D zeroes movement and has infinite reach, onSiddhi adds nothing', () => {
    const r = ruleFor(0), m = { x: 1, z: 2 };
    r.filterMove(m);
    expect(m).toEqual({ x: 0, z: 0 });
    expect(r.reach('pulse', 5)).toBe(Infinity);
    const c = ctx([new T('pot', { x: 1, z: 1 }, 0.5)]);
    r.onSiddhi('pulse', c, body()); r.onSiddhi('samadhi', c, body());
    expect(c.fire).not.toHaveBeenCalled();
  });
  it('1D keeps only x and blocks at a thing unless hopping', () => {
    const r = ruleFor(1), m = { x: 1, z: 2 };
    r.filterMove(m);
    expect(m).toEqual({ x: 1, z: 0 });
    const h = { x: 3, z: 9 }; r.snapHero!(h); expect(h.z).toBe(HERO_START.z);
    const t = new T('pot', { x: 5, z: 0 }, 0.5);
    const c = ctx([t]);
    expect(r.allowed(5.2, 0, body(), c)).toBe(false);
    expect(r.allowed(5.2, 0, body({ hopT: 0.1 }), c)).toBe(true);
    expect(r.allowed(8, 0, body(), c)).toBe(true);
    t.following = true;
    expect(r.allowed(5.2, 0, body(), c)).toBe(true);
  });
  it('2D blocks a tiny, diving hero in a solid but lets a hopping one through', () => {
    const r = ruleFor(2), s = SOLIDS[0];
    const tiny = body({ size: 'tiny', diveT: 1 });
    expect(r.allowed(s.x, s.z, tiny, ctx())).toBe(false);
    expect(r.allowed(s.x, s.z, { ...tiny, hopT: 0.2 }, ctx())).toBe(true);
  });
  it('7D hopScale 3, flyScale 2', () => {
    expect([ruleFor(7).hopScale, ruleFor(7).flyScale]).toEqual([3, 2]);
  });
  it('8D relax solids-slow', () => { expect(ruleFor(8).relax).toBe('solids-slow'); });
  it('9D relax water, and pulse pulls a thing 3 closer', () => {
    const r = ruleFor(9);
    expect(r.relax).toBe('water');
    const t = new T('pot', { x: 6, z: 0 }, 0.5);
    r.onSiddhi('pulse', ctx([t], { x: 0, z: 0 }), body());
    expect(t.pos).toEqual({ x: 3, z: 0 });
    const far = new T('pot', { x: 20, z: 0 }, 0.5);
    r.onSiddhi('pulse', ctx([far]), body());
    expect(far.pos.x).toBe(20);
  });
  it('11D relax all, rainbow anywhere', () => {
    expect(ruleFor(11).relax).toBe('all'); expect(ruleFor(11).rainbowAnywhere).toBe(true);
  });
  it('3D equals BASE_RULE behaviour', () => {
    const r = ruleFor(3);
    expect(r.relax).toBe(BASE_RULE.relax);
    expect(r.allowed(0, 0, body(), ctx())).toBe(true);
    expect(r.reach('pulse', 5)).toBe(5);
    expect([r.hopScale, r.flyScale, r.rainbowAnywhere]).toEqual([1, 1, false]);
  });
});
