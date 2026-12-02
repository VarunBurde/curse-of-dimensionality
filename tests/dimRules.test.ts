import { EARTH_R } from '../src/earth/EarthMap';
import { describe, expect, it, vi } from 'vitest';
import { RULES, ruleFor, BASE_RULE, type MoveBody, type RuleCtx } from '../src/earth/dims';
import { SOLIDS, HERO_START } from '../src/earth/EarthMap';
import { EarthThing } from '../src/earth/EarthThing';
import { ALL_SIDDHIS } from '../src/earth/SiddhiEvent';

class T extends EarthThing { react() { return null; } }
const body = (o: Partial<MoveBody> = {}): MoveBody => ({ size: 'normal', hopT: -1, dashT: -1, flyT: -1, diveT: -1, sitting: false, farsight: false, speed: 1, ...o });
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
  it('0D pins the hero to where he stood on entering', () => {
    const r = ruleFor(0);
    r.enter([], { x: 1, z: 2 });
    expect(r.allowed(1, 2, body(), ctx())).toBe(true);
    expect(r.allowed(1.005, 2, body(), ctx())).toBe(true);
    expect(r.allowed(1.5, 2, body({ hopT: 0.1 }), ctx())).toBe(false);
    const h = { x: 9, z: 9 }; r.snapHero!(h); expect(h).toEqual({ x: 1, z: 2 });
    r.enter([], { x: 4, z: 4 });
    expect(r.allowed(1, 2, body(), ctx())).toBe(false);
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
    expect(r.allowed(5.2, 0, body({ dashT: 0.1 }), c)).toBe(true); // Thread Dash shoots past it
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
  it('8D relax solids-slow; Dive and Tummo fire Divine Touch around the hero', () => {
    const r = ruleFor(8);
    expect(r.relax).toBe('solids-slow');
    const c = ctx([], { x: 2, z: 3 });
    r.onSiddhi('dive', c, body()); r.onSiddhi('tummo', c, body());
    expect(c.fire).toHaveBeenCalledTimes(2);
    expect(c.fire).toHaveBeenCalledWith('touch', { x: 2, z: 3 }, 7);
    r.onSiddhi('pulse', c, body());
    expect(c.fire).toHaveBeenCalledTimes(2);
  });
  it('9D relax water, and pulse pulls a thing 3 closer', () => {
    const r = ruleFor(9);
    expect(r.relax).toBe('water');
    const t = new T('pot', { x: 6, z: 0 }, 0.5);
    r.onSiddhi('pulse', ctx([t], { x: 0, z: 0 }), body());
    expect(t.pos).toEqual({ x: 3, z: 0 });
    const far = new T('pot', { x: 20, z: 0 }, 0.5);
    r.onSiddhi('pulse', ctx([far]), body());
    expect(far.pos.x).toBe(20);
    const near = new T('pot', { x: 2, z: 0 }, 0.5);
    r.onSiddhi('pulse', ctx([near]), body());
    expect(near.pos.x).toBeCloseTo(1.1, 5); // stops a body's width short of the hero
    const touching = new T('pot', { x: 1, z: 0 }, 0.5);
    r.onSiddhi('pulse', ctx([touching]), body());
    expect(touching.pos.x).toBe(1);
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

import { rule4D, rule5D, rule6D, rule10D } from '../src/earth/dims';
import { WALLS } from '../src/earth/EarthMap';

describe('gap tests', () => {
  it('2D wall segment blocks within 0.4, free beyond', () => {
    const w = WALLS[0], mx = (w.x0 + w.x1) / 2, mz = (w.z0 + w.z1) / 2;
    const r = ruleFor(2);
    expect(r.allowed(mx, mz, body(), ctx())).toBe(false);
    const dx = w.x1 - w.x0, dz = w.z1 - w.z0, l = Math.hypot(dx, dz);
    expect(r.allowed(mx - (dz / l) * 0.3, mz + (dx / l) * 0.3, body(), ctx())).toBe(false);
    expect(r.allowed(mx - (dz / l) * 0.6, mz + (dx / l) * 0.6, body(), ctx())).toBe(true);
  });
  it('9D pull stops at water and bounds', () => {
    const r = ruleFor(9);
    const wet = new T('pot', { x: 0, z: 45 }, 0.5);
    r.onSiddhi('pulse', ctx([wet], { x: 0, z: 42 }), body());
    expect(wet.pos).toEqual({ x: 0, z: 45 });
    const out = new T('pot', { x: EARTH_R + 5, z: 0 }, 0.5);
    r.onSiddhi('pulse', ctx([out], { x: EARTH_R + 2, z: 0 }), body());
    expect(out.pos.x).toBe(EARTH_R + 5);
  });
  it('1D thing at another z still blocks', () => {
    expect(ruleFor(1).allowed(5.2, 0, body(), ctx([new T('pot', { x: 5, z: 12 }, 0.5)]))).toBe(false);
  });
});

describe('stateful lenses', () => {
  const things = () => [0, 1, 2, 3, 4, 5].map((i) => new T('pot', { x: 3 + i, z: 0 }, 0.5));
  it('4D: Tiny reaches w -1 only; Blink 1.5 s; Far Sight all', () => {
    const ts = things(); rule4D.enter(ts, { x: 0, z: 0 });
    const tiny = body({ size: 'tiny' });
    expect(ts.map((t) => rule4D.reachable(t, tiny))).toEqual([true, false, false, true, false, false]);
    expect(rule4D.reachable(ts[1], body({ farsight: true }))).toBe(true);
    rule4D.onSiddhi('blink', ctx(ts), tiny);
    expect(rule4D.reachable(ts[1], tiny)).toBe(true);
    rule4D.update(1.6, ctx(ts), tiny);
    expect(rule4D.reachable(ts[1], tiny)).toBe(false);
  });
  it('5D: rewind reach infinite; trail fills to 8 after 2 s', () => {
    expect(rule5D.reach('rewind', 5)).toBe(Infinity);
    const ts = things(); rule5D.enter(ts, { x: 0, z: 0 });
    const c = ctx(ts);
    for (let i = 0; i < 130; i++) rule5D.update(1 / 60, c, body());
    expect(rule5D.trail(ts[0]).length).toBe(8);
  });
  it('6D: collapse, twin, blocking', () => {
    const ts = things(); rule6D.enter(ts, { x: 0, z: 0 });
    const c = ctx(ts, { x: 3.2, z: 0 });
    expect(ts.some((t) => rule6D.reachable(t, body()))).toBe(false);
    expect(rule6D.allowed(3, 0, body(), c)).toBe(true);
    rule6D.onSiddhi('echo', c, body());
    expect(rule6D.collapsed(ts[0])).toBe(true);
    expect(ts[0].anim).toBe('look');
    expect(ts.filter((t) => rule6D.collapsed(t)).length).toBe(1);
    const o = rule6D.versionOffset(ts[0], rule6D.chosen(ts[0]));
    expect(rule6D.allowed(3 + o.x, o.z, body(), c)).toBe(false); // blocks where it is drawn
    const away = 0.5 + 0.4 + 0.05; // just outside, on the side away from the drawn spot
    const ol = Math.hypot(o.x, o.z);
    expect(rule6D.allowed(3 + o.x - (o.x / ol) * away, o.z - (o.z / ol) * away, body(), c)).toBe(true);
    rule6D.onSiddhi('twin', c, body());
    expect(rule6D.collapsed(ts[0])).toBe(false);
  });
  it('10D: dead while fast, live while sitting', () => {
    expect(rule10D.thingsLive(body({ speed: 5 }))).toBe(false);
    expect(rule10D.thingsLive(body({ speed: 5, sitting: true }))).toBe(true);
    expect(rule10D.thingsLive(body({ speed: 0 }))).toBe(true);
    expect(rule10D.thingsLive(body({ speed: 3.6 }))).toBe(true); // walking Tiny is walking slowly
    expect(rule10D.reach('samadhi', 1)).toBe(Infinity);
    expect(rule10D.breath(0)).toBeCloseTo(0); expect(rule10D.breath(3)).toBeCloseTo(1);
  });
  it('every dim differs from 3D in at least one answer', () => {
    const ts = things(); const c = ctx(ts, { x: 3, z: 0 });
    const probe = (r: typeof RULES[number]) => { r.enter(ts, { x: 0, z: 0 }); const m = { x: 1, z: 1 }; r.filterMove(m);
      return JSON.stringify([m, r.relax, r.reach('rewind', 5), r.reach('samadhi', 5), r.hopScale, r.flyScale, r.rainbowAnywhere,
        r.thingsLive(body({ speed: 5 })), r.allowed(3, 0, body(), c), r.allowed(SOLIDS[0].x, SOLIDS[0].z, body(), c), r.reachable(ts[1], body({ size: 'tiny' }))]); };
    const base = probe(ruleFor(3));
    for (const r of RULES) if (r.dim !== 3) expect(probe(r), `dim ${r.dim}`).not.toBe(base);
  });
  it('every dim but 3D gives at least one siddhi an extra effect', () => {
    const bodies = [body(), body({ size: 'tiny' }), body({ size: 'giant' })];
    const effects = (r: typeof RULES[number]): string[] => {
      const out: string[] = [];
      for (const id of ALL_SIDDHIS) {
        const ts = things(); r.enter(ts, { x: 0, z: 0 });
        const seen = () => JSON.stringify([ts.map((t) => [t.pos, t.anim]), ts.map((t) => bodies.map((b) => r.reachable(t, b)))]);
        const before = seen(), c = ctx(ts, { x: 3, z: 0 });
        r.onSiddhi(id, c, body());
        if (seen() !== before || vi.mocked(c.fire).mock.calls.length || vi.mocked(c.toast).mock.calls.length) out.push(`${id}:onSiddhi`);
        if (r.reach(id, 7) !== 7) out.push(`${id}:reach`);
      }
      const ts = things(); r.enter(ts, { x: 0, z: 0 }); const c = ctx(ts, { x: 3, z: 0 });
      if (ts.some((t) => bodies.some((b) => !r.reachable(t, b)))) out.push('reachable'); // 4D size/blink/farsight, 6D echo/farsight
      // movement siddhis the rule answers outside onSiddhi
      for (const [x, z] of [[3, 0], [SOLIDS[0].x, SOLIDS[0].z]]) {
        if (!r.allowed(x, z, body(), c) && r.allowed(x, z, body({ hopT: 0.1 }), c)) out.push('hop:allowed');
        if (!r.allowed(x, z, body(), c) && r.allowed(x, z, body({ dashT: 0.1 }), c)) out.push('dash:allowed');
      }
      if (r.hopScale !== 1) out.push('hop:hopScale');
      if (r.flyScale !== 1) out.push('flight:flyScale');
      if (r.rainbowAnywhere) out.push('rainbow:anywhere');
      return out;
    };
    expect(effects(ruleFor(3))).toEqual([]);
    for (const r of RULES) if (r.dim !== 3) expect(effects(r), `dim ${r.dim}`).not.toEqual([]);
  });
  it('1D blocks at a solid on the thread unless hopping', () => {
    const r = ruleFor(1);
    expect(r.allowed(30, 5, body(), ctx())).toBe(false); // market post at (30, 6)
    expect(r.allowed(30, 5, body({ hopT: 0.1 }), ctx())).toBe(true);
    expect(r.allowed(20, 5, body(), ctx())).toBe(true);
  });
});
