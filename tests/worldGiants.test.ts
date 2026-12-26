import { describe, expect, it } from 'vitest';
import { Explorer, type Wish } from '../src/core/world/Explorer';
import { FABLED } from '../src/core/world/Fabled';
import { Fight } from '../src/core/world/Fight';
import { FAVOUR, GIANTS } from '../src/core/world/Giants';
import { ground } from '../src/core/world/Land';
import { Realm } from '../src/core/world/Realm';
import { BIKE, GIANT, RIDES, giantRidden, wyrmRidden } from '../src/core/world/Towns';
import { CAMPS } from '../src/core/world/Sites';

const STILL: Wish = { x: 0, z: 0, aim: { x: 0, y: 0, z: 1 }, jump: false, lift: false, sprint: false, sink: false, letGo: false, ride: false } as Wish;
/** Beside the first camp, on a giant's back, with its doubts set down where they are wanted: [ahead, aside]. */
function ride(kind: string, spots: [number, number][], slot = 0) {
  const r = new Realm(),
    me = new Explorer(r, slot),
    fight = new Fight(r, me),
    k = GIANTS.findIndex((g) => g.kind === kind),
    c = CAMPS[0];
  me.put(c.x, ground(c.x, c.z), c.z);
  me.face = 0;
  me.callGiant(k);
  const foes = r.camps.foes.filter((f) => f.camp === 0).slice(0, spots.length);
  for (const f of r.camps.foes) if (f.camp === 0 && !foes.includes(f)) [f.x, f.z] = [c.x + 300, c.z];
  foes.forEach((f, i) => Object.assign(f, { x: c.x + spots[i][1], z: c.z + spots[i][0], face: Math.PI, state: 'rest', at: -1 }));
  const lost = (i: number) => r.camps.foes[foes[i].id].most - r.camps.hp(foes[i]);
  const full = foes.map((f) => r.camps.hp(f));
  const hurt = (i: number) => full[i] - r.camps.hp(foes[i]);
  void lost;
  const step = (strike = false, dt = 1 / 60) => fight.update(dt, { x: 0, z: 0, strike, dodge: false });
  return { r, me, fight, foes, hurt, step, g: GIANTS[k] };
}

describe('the giants', () => {
  it('there is one for each creature of the old tales, in the same order, and each has a power no other has', () => {
    expect(GIANTS.map((g) => g.kind)).toEqual(FABLED.map((f) => f.kind));
    for (const k of ['word', 'does'] as const) expect(new Set(GIANTS.map((g) => g.power[k])).size).toBe(GIANTS.length);
    GIANTS.forEach((g, i) => {
      expect(!!g.wing, g.kind).toBe(!!FABLED[i].wing);
      expect(g.seat, `${g.kind} is a giant`).toBeGreaterThanOrEqual(3);
    });
  });
  it('one of each for each player, none mistaken for a wyrm', () => {
    expect(RIDES.length).toBe(GIANT + GIANTS.length * 3);
    for (let i = BIKE; i < RIDES.length; i++) expect(wyrmRidden(i) >= 0 && giantRidden(i) >= 0).toBe(false);
    expect([giantRidden(GIANT - 1), giantRidden(GIANT), giantRidden(RIDES.length - 1), giantRidden(-1)]).toEqual([-1, 0, GIANTS.length - 1, -1]);
  });
  it('one swaps for the next where you stand, and the same one again sets you down', () => {
    const { me } = ride('griffin', []),
      { x, z } = me;
    GIANTS.forEach((g, i) => {
      if (g.kind === 'griffin') return;
      me.callGiant(i);
      expect(me.giant).toBe(g);
      expect(me.beast).toBe(g);
      expect(Math.hypot(me.x - x, me.z - z)).toBeLessThan(0.01);
    });
    me.callGiant(GIANTS.length - 1);
    expect(me.mode).not.toBe('ride');
    expect(me.steeds[GIANT].x).toBe(9999);
  });
  it('a friend sitting behind stays on when the driver swaps, and not when the driver gets off or takes the motorbike', () => {
    for (const [next, stays] of [[GIANT + 3, true], [-1, false], [BIKE, false]] as const) {
      const me = new Explorer(new Realm(), 1),
        host = { x: 0, y: 5, z: 0, face: 0, steed: GIANT };
      me.sitBehind(host);
      host.steed = next;
      me.checkSeat(true);
      expect(!!me.pillion, `${next}`).toBe(stays);
    }
  });
  it('only some fly', () => {
    for (const kind of ['simurgh', 'sleipnir']) {
      const { me, r } = ride(kind, []);
      me.y += 30;
      me.grounded = false;
      me.update(1 / 60, STILL);
      me.update(1 / 60, { ...STILL, jump: true });
      me.update(1 / 60, STILL);
      me.update(1 / 60, { ...STILL, jump: true });
      expect(me.fly, kind).toBe(kind === 'simurgh');
      void r;
    }
  });
  it('the griffin takes one, the foxfire finds each, the feather goes through a line', () => {
    const a = ride('griffin', [[6, 0], [9, 0]]);
    a.step(true);
    expect(a.fight.did).toContain('power');
    expect(a.hurt(0)).toBeGreaterThan(0);
    expect(a.hurt(1)).toBe(0);
    const b = ride('kitsune', [[6, 0], [-9, 4]]);
    b.step(true);
    expect(b.hurt(0) > 0 && b.hurt(1) > 0).toBe(true);
    const c = ride('firebird', [[30, 0], [6, 8]]);
    c.step(true);
    expect(c.hurt(0)).toBeGreaterThan(0);
    expect(c.hurt(1)).toBe(0);
  });
  it('the sphinx, the web and the hand on the tail hold and move them', () => {
    const a = ride('sphinx', [[8, 0]]);
    a.step(true);
    expect(a.hurt(0)).toBe(0);
    expect(a.r.camps.open(a.foes[0])).toBe(true);
    const b = ride('ahuizotl', [[4, 0], [20, 0]]);
    b.step(true);
    expect(b.hurt(0)).toBe(0);
    expect(b.hurt(1)).toBeGreaterThan(0);
  });
  it('the qilin harms nobody and turns three blows; the third bark is the one to fear', () => {
    const a = ride('qilin', [[4, 0]]);
    a.step(true);
    expect(a.hurt(0)).toBe(0);
    expect(a.fight.shield).toBe(FAVOUR.blows);
    const b = ride('cusith', [[15, 0]]);
    for (let n = 0; n < 3; n++) {
      expect(b.hurt(0)).toBe(0);
      b.step(true);
      for (let i = 0; i < 80; i++) b.step();
    }
    expect(b.hurt(0)).toBeGreaterThan(0);
  });
  it('a power rests before it comes again', () => {
    const { fight, step } = ride('sphinx', []);
    step(true);
    step(true);
    for (let i = 0; i < 200; i++) step(true);
    expect(fight.did.filter((d) => d === 'power').length).toBe(1);
    for (let i = 0; i < 200; i++) step(true);
    expect(fight.did.filter((d) => d === 'power').length).toBe(2);
  });
  it('some do good to a friend beside them too', () => {
    const { fight } = ride('griffin', []),
      by = (kind: string) => fight.favour(GIANTS.find((g) => g.kind === kind)!);
    fight.hp = 1;
    by('simurgh');
    expect(fight.hp).toBe(1 + FAVOUR.hearts);
    by('sarimanok');
    expect(fight.twice).toBe(FAVOUR.fortune);
    by('phoenix');
    expect(fight.phoenix).toBe(FAVOUR.risen);
    by('lamassu');
    expect(fight['safe']).toBe(FAVOUR.gate);
    by('pegasus');
    expect(fight['me'].brisk).toBeGreaterThanOrEqual(FAVOUR.tireless);
  });
  it('under the phoenix, whoever would fall rises, once', () => {
    const { fight } = ride('phoenix', []),
      hit = (n: number) => (fight as unknown as { wounded(much: number, way: number): boolean }).wounded(n, 0);
    fight.favour(GIANTS.find((g) => g.kind === 'phoenix')!);
    hit(99);
    expect(fight.down).toBe(0);
    expect(fight.hp).toBe(fight.most);
    hit(99);
    expect(fight.down).toBeGreaterThan(0);
  });
});
