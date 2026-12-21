import { describe, expect, it } from 'vitest';
import { BOONS, EDGE, INDRA, MOVE, YAMA, flair, rankOf, sharpen, show, sting, timing } from '../src/core/roads/Style';
import { idleOrders, MAX_HP, SHRINES, Temple, type Orders } from '../src/core/roads/Temple';
import { Expedition, idleExp } from '../src/core/expedition/Expedition';

const DT = 0.01;
const step = (t: Temple, o: Partial<Orders> = {}) => t.tick(DT, [{ ...idleOrders(), ...o }]);
const run = (t: Temple, seconds: number, o: Partial<Orders> = {}) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) step(t, o);
};
const types = (t: { events: number[] }) => t.events.filter((_, i) => i % 5 === 1);
/** Foes of the given kinds, close in front of the hero and slow to act. */
function against(...kinds: number[]): Temple {
  const t = new Temple(0),
    p = t.fighters[0]!;
  t.enemies.length = kinds.length;
  kinds.forEach((kind, i) => Object.assign(t.enemies[i], { kind, x: p.x + i * 1.8, z: p.z + 1.3, wait: 9, health: 60, max: 60 }));
  return t;
}

describe('Style', () => {
  it('rewards variety over repetition, and a hit costs it', () => {
    const same = flair(),
      varied = flair();
    for (let i = 0; i < 6; i++) {
      show(same, MOVE.cut, 60);
      show(varied, [MOVE.cut, MOVE.rise, MOVE.air, MOVE.slam, MOVE.pull, MOVE.hurl][i], 60);
    }
    expect(varied.style).toBeGreaterThan(same.style * 2);
    expect(rankOf(varied)).toBe(3);
    sting(varied, true);
    expect(rankOf(varied)).toBe(1);
    expect(varied.best).toBe(3);
  });

  it('sharpens a cut tapped in rhythm, but not one mashed or held', () => {
    const f = flair();
    timing(f, true, EDGE / 2);
    expect(sharpen(f)).toBe(true);
    timing(f, true, EDGE / 2); // still held: not a new tap
    expect(sharpen(f)).toBe(false);
    timing(f, false, 0.3);
    timing(f, true, 0.3); // too early
    timing(f, false, 0.2);
    timing(f, true, EDGE / 2);
    expect(sharpen(f)).toBe(false);
  });
});

describe('Temple: air, reach, rewind and gifts', () => {
  it('launches foes and hero, keeps them up with cuts, and slams on the fourth', () => {
    const t = against(0, 0),
      p = t.fighters[0]!;
    step(t, { rise: true });
    run(t, 0.42);
    expect(t.enemies.every((e) => e.y > 1)).toBe(true);
    expect(p.y).toBeGreaterThan(1);
    run(t, 1.4, { attack: true, hold: true });
    expect(types(t)).toContain(18);
    run(t, 0.4);
    expect(p.y).toBe(0);
    expect(t.enemies.every((e) => e.y === 0)).toBe(true);
    expect(rankOf(p)).toBeGreaterThan(0);
  });

  it('cannot lift the king or a lancer in its charge, and blows pass beneath a leaping hero', () => {
    const t = against(2, 3);
    Object.assign(t.enemies[1], { wind: 1, aimX: 9, aimZ: 9 });
    step(t, { rise: true });
    expect(t.enemies.map((e) => e.vy)).toEqual([0, 0]);
    const u = against(0);
    const p = u.fighters[0]!;
    Object.assign(p, { y: 2, vy: 2 });
    Object.assign(u.enemies[0], { wind: 0.02, aimX: p.x, aimZ: p.z });
    run(u, 0.05);
    expect(p.health).toBe(MAX_HP);
  });

  it('pulls a far foe in, throws a near one, and flies to the king', () => {
    const far = against(0);
    far.enemies[0].z = far.fighters[0]!.z - 6;
    step(far, { reach: true });
    const gap = (t: Temple) => Math.hypot(t.enemies[0].x - t.fighters[0]!.x, t.enemies[0].z - t.fighters[0]!.z);
    expect(gap(far)).toBeLessThan(2);
    const near = against(0);
    step(near, { reach: true });
    expect(gap(near)).toBeGreaterThan(4);
    expect(near.enemies[0].health).toBe(57);
    const king = against(2);
    Object.assign(king.enemies[0], { z: -4 });
    step(king, { reach: true });
    expect(king.enemies[0].z).toBeCloseTo(-4, 0);
    expect(king.fighters[0]!.z).toBeLessThan(0);
  });

  it('wins a lost heart back by striking soon, and not later', () => {
    for (const late of [false, true]) {
      const t = against(0),
        p = t.fighters[0]!;
      Object.assign(t.enemies[0], { wind: 0.02, aimX: p.x, aimZ: p.z });
      run(t, 0.05);
      expect(p.health).toBe(MAX_HP - 1);
      t.enemies[0].wait = 9;
      if (late) run(t, 3.1);
      step(t, { attack: true });
      expect(p.health).toBe(late ? MAX_HP - 1 : MAX_HP);
    }
  });

  it('turns back three seconds once, and saves you from defeat once', () => {
    const t = against(0),
      p = t.fighters[0]!;
    run(t, 2);
    p.health = 1;
    t.enemies[0].health = 5;
    step(t, { rewind: true });
    expect(t.turning).toBe(1);
    run(t, 1);
    expect(t.turning).toBe(0);
    expect(t.fighters[0]!.health).toBe(MAX_HP);
    expect(t.enemies[0].health).toBe(60);
    run(t, 2);
    t.fighters[0]!.health = 0;
    step(t);
    expect(t.lost).toBe(true); // the only rewind is spent
    const u = against(0);
    run(u, 2);
    u.fighters[0]!.health = 0;
    step(u);
    expect(u.lost).toBe(false);
    run(u, 1);
    expect(u.fighters[0]!.health).toBe(MAX_HP);
  });

  it('waits at the shrines until every hero has taken a gift of their own', () => {
    const t = new Temple(0);
    t.drafts = true;
    t.tick(DT, [idleOrders(), idleOrders(), null]);
    for (const e of t.enemies) e.health = 0;
    t.tick(DT, [idleOrders(), idleOrders(), null]);
    expect(t.draft).toBeGreaterThan(0);
    expect(new Set(t.offers).size).toBe(3);
    const [a, b] = t.fighters;
    Object.assign(a!, SHRINES[0]);
    Object.assign(b!, SHRINES[2]);
    const press = { ...idleOrders(), hold: true };
    t.tick(DT, [press, idleOrders(), null]);
    expect(a!.boons).toBe(1 << t.offers[0]);
    expect(t.draft).toBeGreaterThan(0);
    const guest = new Temple(0);
    guest.unpack(t.pack());
    expect(guest.pack()).toEqual(t.pack());
    expect(guest.offers).toEqual(t.offers);
    t.tick(DT, [idleOrders(), press, null]);
    expect(b!.boons).toBe(1 << t.offers[2]);
    expect(t.draft).toBe(0);
    for (let i = 0; i < 110; i++) t.tick(DT, [idleOrders(), idleOrders(), null]);
    expect(t.enemies.length).toBeGreaterThan(0);
  });

  it('gifts change the fight', () => {
    expect(BOONS.length).toBeLessThan(31);
    const t = against(0, 0),
      p = t.fighters[0]!;
    p.boons = 1 << YAMA;
    const by = t.enemies[1];
    by.x = p.x + 3.2;
    t.enemies[0].broken = 1;
    step(t, { attack: true });
    expect(by.health).toBeLessThanOrEqual(56);
    const slam = (boons: number) => {
      const u = against(0);
      Object.assign(u.fighters[0]!, { boons, y: 2, aloft: 3 });
      Object.assign(u.enemies[0], { y: 2 });
      step(u, { attack: true });
      return u.enemies[0].health;
    };
    expect(slam(0) - slam(1 << INDRA)).toBe(2);
  });
});

describe('Expedition style', () => {
  it('earns style and wins hearts back there too', () => {
    const ex = new Expedition(3, 0, 1);
    ex.tick(DT, [idleExp()]);
    const h = ex.heroes[0]!;
    ex.foes.length = 1;
    Object.assign(ex.foes[0], { p: h.p.map((v, i) => (i === 1 ? v + 1.2 : v)), kind: 0, hp: 30, max: 30, wait: 9 });
    Object.assign(h, { hp: 5, mend: 2 });
    ex.tick(DT, [{ ...idleExp(), attack: true }]);
    expect(h.hp).toBe(6);
    expect(h.style).toBeGreaterThan(0);
  });
});
