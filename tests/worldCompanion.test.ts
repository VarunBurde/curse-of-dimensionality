import { describe, expect, it } from 'vitest';
import { padGlyph } from '../src/core/PadInput';
import { Companion, Company, EVERY, EVERYONE, GUARDS, HELP, MENDS, type Owner } from '../src/core/world/Companion';
import { FABLED, type FabledKind } from '../src/core/world/Fabled';
import { ASCENT_SITES, ground } from '../src/core/world/Land';
import { Realm } from '../src/core/world/Realm';

const kind = (k: FabledKind) => FABLED.findIndex((f) => f.kind === k),
  // open ground, by one of their own homes
  home = FABLED[kind('qilin')],
  at = (x = home.x, z = home.z): Owner => ({ x, z, y: ground(x, z), face: 0, speed: 0, odd: false }),
  run = (c: Companion, o: Owner, s: number, each?: () => void) => {
    let n = 0;
    for (let t = 0; t < s; t += 1 / 60) {
      if (c.update(1 / 60, o)) n++;
      each?.();
    }
    return n;
  };

describe('a creature called to your side', () => {
  it('stands beside you, keeps up on foot and on a motorbike, and is back at once after a journey', () => {
    for (let k = 0; k < FABLED.length; k++) {
      const c = new Companion(k, new Realm()),
        o = at();
      run(c, o, 1);
      expect([c.waits, Math.hypot(c.x - o.x, c.z - o.z) < 8.5]).toEqual([false, true]);
      for (const speed of [6, 40]) {
        o.speed = speed;
        run(c, o, 2.5, () => {
          o.z += speed / 60;
          o.y = ground(o.x, o.z);
          expect(Math.hypot(c.x - o.x, c.z - o.z), `${FABLED[k].kind} at ${speed}`).toBeLessThan(30);
        });
      }
      Object.assign(o, at(), { speed: 0 });
      run(c, o, 4);
      expect(Math.hypot(c.x - o.x, c.z - o.z)).toBeLessThan(8.5);
      expect([c.x, c.z, c.y, c.up, c.face, c.speed].every(Number.isFinite)).toBe(true);
    }
  });
  it('does not fidget when you only turn round', () => {
    const c = new Companion(kind('qilin'), new Realm()),
      o = at();
    run(c, o, 2);
    const { x, z } = c;
    o.face = 1.2;
    run(c, o, 2);
    expect(Math.hypot(c.x - x, c.z - z)).toBeLessThan(0.05);
  });
  it('waits while you climb an ascent, or are where nothing can follow, and comes back', () => {
    const c = new Companion(kind('griffin'), new Realm()),
      o = at();
    run(c, o, 0.2);
    run(c, at(ASCENT_SITES[3].x, ASCENT_SITES[3].z), 0.1);
    expect(c.waits).toBe(true);
    run(c, o, 0.1);
    expect(c.waits).toBe(false);
    run(c, { ...o, odd: true }, 0.1);
    expect(c.waits).toBe(true);
  });
  it('a guardian strikes only at what is already after somebody, in its own time, and it counts for whoever called it', () => {
    const r = new Realm(),
      f = r.camps.foes.find((q) => q.kind === 2 || q.kind === 0)!,
      c = new Companion(kind('sphinx'), r),
      o = at();
    [f.x, f.z] = [o.x + 5, o.z];
    expect(run(c, o, 4), 'it begins no fight').toBe(0);
    [f.at, f.state] = [0, 'chase'];
    const blows = run(c, o, EVERY * 3);
    expect(blows).toBeGreaterThanOrEqual(2);
    expect(blows).toBeLessThanOrEqual(3);
    const was = r.camps.hp(f);
    r.unguard(f.id);
    expect(c.strike(f, 1)).toBe(true);
    expect(was - r.camps.hp(f)).toBe(2);
    f.x = o.x + GUARDS + 6;
    expect(run(c, o, 4)).toBe(0);
  });
  it('a snare leaves it open; a healer and a swift one leave it alone', () => {
    const r = new Realm(),
      f = r.camps.foes[0],
      o = at();
    Object.assign(f, { x: o.x + 3, z: o.z, at: 0, state: 'chase' });
    const c = new Companion(kind('anansi'), r);
    run(c, o, 1);
    c.strike(f, 0);
    expect(r.camps.open(f)).toBe(true);
    for (const k of ['qilin', 'pegasus'] as const) expect(run(new Companion(kind(k), r), o, 5), k).toBe(0);
  });
  it('a healer gives a heart back only when one is missing, and not again at once', () => {
    const c = new Companion(kind('phoenix'), new Realm()),
      o = at();
    let hearts = 0;
    run(c, o, MENDS + 3, () => (hearts += +c.mends(1 / 60, false)));
    expect(hearts).toBe(0);
    run(c, o, MENDS * 2 + 1, () => (hearts += +c.mends(1 / 60, true)));
    expect(hearts).toBe(3); // (one was ready)
  });
  it('all of them come at once: nobody left behind, nobody in anybody’s way, and the road before you clear', () => {
    const c = new Company(new Realm()),
      o = at();
    c.call(EVERYONE);
    expect(new Set(c.pals.map((p) => p.kind)).size).toBe(FABLED.length);
    const go = (s: number, speed: number) => {
      o.speed = speed;
      for (let t = 0; t < s; t += 1 / 60) {
        o.z += speed / 60;
        o.y = ground(o.x, o.z);
        for (const p of c.pals) p.update(1 / 60, o);
        c.apart();
      }
    };
    go(3, 0);
    go(4, 7);
    go(3, 0);
    for (const p of c.pals) {
      expect([p.waits, Math.hypot(p.x - o.x, p.z - o.z) < 34]).toEqual([false, true]);
      expect(Math.abs(p.x - o.x), 'none on the road').toBeGreaterThan(1.2);
      for (const q of c.pals) if (q !== p) expect(Math.hypot(p.x - q.x, p.z - q.z), `${FABLED[p.kind].kind} and ${FABLED[q.kind].kind}`).toBeGreaterThan(3.2);
    }
    // one sent home: the rest are the same ones, closed up
    const [first, ...rest] = c.pals;
    c.call(EVERYONE ^ (1 << first.kind));
    expect(c.pals).toEqual(rest);
    c.call(0);
    expect(c.pals.length).toBe(0);
  });
  it('every creature helps in some way, and there is a button for it on the pad', () => {
    for (const f of FABLED) expect(HELP[f.kind], f.kind).toBeTruthy();
    expect(padGlyph('KeyL', 'open')).toBe('LB+View');
  });
});
