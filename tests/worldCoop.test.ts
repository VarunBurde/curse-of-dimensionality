import { describe, expect, it } from 'vitest';
import { Explorer, still, type Wish } from '../src/core/world/Explorer';
import { Realm } from '../src/core/world/Realm';
import { BIKE } from '../src/core/world/Towns';
import { BLUE, LINGER, MURAL, STONE_H, plates, rung } from '../src/core/world/Ascents';
import { CAMPS } from '../src/core/world/Camps';
import { CHAMPIONS } from '../src/core/world/Deeds';
import { MOUNTAIN, ground } from '../src/core/world/Land';
import { SharedWorld } from '../src/net/SharedWorld';
import type { SharedField } from '../src/core/types';

const field = (r: Realm): SharedField => ({ key: 'm', kind: 'max', get: () => r.marks.slice(), set: (v) => r.merge(v as number[]) });

describe('friends in one world', () => {
  it('resolves simultaneous passengers and safely releases one on a disconnect or ride change', () => {
    const r = new Realm(), first = new Explorer(r, 1), second = new Explorer(r, 2);
    const driver = { x: 3, y: 1.2, z: 12, face: Math.PI, steed: BIKE, car: true };
    for (const [m, other] of [[first, second], [second, first]]) {
      m.sitBehind(driver);
      m.friends.push({ ...driver, slot: other.slot, mode: 'ride', seat: BIKE, layer: 0, small: false, flip: false });
      expect(m.seatFree(BIKE)).toBe(false);
      m.checkSeat(true);
    }
    expect(first.pillion).toBe(driver);
    expect(second.pillion).toBeNull();
    first.vx = 130;
    first.vz = -74;
    first.checkSeat(false);
    expect([first.mode, first.vx, first.vz]).toEqual(['air', 0, 0]);
    for (let i = 0; i < 60; i++) first.update(1 / 60, still());
    expect(first.mode).toBe('walk');
    first.sitBehind(driver);
    driver.car = false;
    first.checkSeat(true);
    expect(first.pillion).toBeNull();
  });

  it('moves the guest’s car with them when they continue solo', () => {
    const guest = new Explorer(new Realm(), 2);
    guest.callCar();
    expect(guest.steed).toBe(BIKE + 2);
    guest.takeSlot(0);
    expect(guest.driving).toBe(true);
    expect(guest.steed).toBe(BIKE);
    const rider = new Explorer(new Realm(), 2);
    rider.callBike();
    expect([rider.mode, rider.steed]).toEqual(['ride', BIKE + 2]);
    rider.takeSlot(0);
    expect([rider.mode, rider.steed]).toEqual(['ride', BIKE]);
  });

  it('a drum one friend strikes raises the stones for both, through the real network layer', () => {
    const a = new Realm(), b = new Realm(), na = new SharedWorld(), nb = new SharedWorld();
    na.bind(1, [field(a)]);
    nb.bind(1, [field(b)]);
    let now = 0;
    const pass = (secs: number) => {
      for (let t = 0; t < secs; t += 0.05) {
        now += 50;
        a.update(0.05);
        b.update(0.05);
        const pa = na.collectLocal(true, now), pb = nb.collectLocal(false, now);
        if (pa) nb.applyRemote(pa, true, false, now);
        if (pb) na.applyRemote(pb, false, true, now);
      }
    };
    pass(1);
    a.strike(0);
    pass(1);
    expect(b.ascents[0].solids[4].off).toBe(false);
    b.turnBud(2);
    b.light(0);
    a.beginQuest(1);
    pass(0.5);
    expect([a.budSide(2), b.budSide(2), a.lit(0), b.questStage(1)]).toEqual([1, 1, true, 1]);
    // the friend who did not take the errand can finish it
    b.find(1, 0);
    a.find(1, 1);
    pass(0.5);
    b.find(1, 2);
    pass(0.5);
    expect([a.questStage(1), b.questStage(1)]).toEqual([2, 2]);
    expect(a.marks).toEqual(b.marks);
  });
  it('the drums are struck in turn, and nobody is ever shut out', () => {
    const r = new Realm();
    r.update(1);
    expect(r.turnTo(0)).toBe(true);
    r.strike(0, 0);
    r.update(1);
    expect([r.turnTo(0), r.turnTo(1), r.turnTo(2)]).toEqual([false, true, true]);
    r.strike(1, 1);
    expect([r.turnTo(0), r.turnTo(1)]).toEqual([true, false]);
  });
  it('a champion nobody beat has all its strength back when the quest is begun again', () => {
    const r = new Realm(),
      f = r.camps.foes.find((o) => o.camp === CAMPS.length)!,
      full = r.camps.hp(f);
    r.beginDeed(CHAMPIONS[0].deed);
    r.wound(f.id, 0, 5);
    expect(r.camps.hp(f)).toBe(full - 5);
    r.mend();
    expect(r.camps.hp(f)).toBe(full);
    r.wound(f.id, 1, full);
    r.mend(); // (beaten is beaten)
    expect(r.camps.hp(f)).toBe(0);
  });
  it('a guest keeps what they had and gains only what was won while they were there', () => {
    const mine = new Realm(), host = new Realm();
    for (const d of [0, 1, 2]) mine.light(d);
    for (let i = 0; i < 4; i++) mine.nextBeat();
    for (const d of [0, 3, 4]) host.light(d);
    for (let i = 0; i < 2; i++) host.nextBeat();
    const base = host.save();
    host.light(5);
    host.takeSeed(1);
    for (let i = 0; i < 4; i++) host.nextBeat();
    const after = new Realm();
    after.load(host.gained(mine.save(), base));
    expect([0, 1, 2, 3, 4, 5].map((d) => after.lit(d))).toEqual([true, true, true, false, false, true]);
    expect([after.seed(1), after.beat]).toEqual([true, 6]);
    // a story the guest had not come to yet is left for them to play
    const early = new Realm();
    early.load(host.gained(undefined, base));
    expect([early.beat, early.lit(0), early.lit(5)]).toEqual([0, false, true]);
  });
  it('does not believe marks that cannot be', () => {
    const r = new Realm(), wild = r.marks.map(() => 1e8), more = r.marks.map(() => 1e12);
    r.merge(more);
    expect(r.marks.every((m) => !m)).toBe(true);
    r.merge(wild);
    expect([r.beat, r.lights, r.seeds, r.answer]).toEqual([0, 0, 0, 0]);
  });
  it('one can stand on the stones another sets down', () => {
    const r = new Realm(), e = new Explorer(r, 1), s = r.ascents[8], z = s.gate.z;
    r.setStone(0, s.x, 1.2, z);
    e.put(s.x, 1.2 + STONE_H + 0.5, z);
    e.grounded = false;
    for (let i = 0; i < 60; i++) e.update(1 / 60, still());
    expect(e.on).toBe(r.stones[0][0]);
  });
  it('8D: a plate is held down by anyone’s stone, for everyone', () => {
    const r = new Realm(), step = r.ascents[8].solids[r.ascents[8].rests.length], p = plates[0];
    r.update(1 / 60);
    expect(step.off).toBe(true);
    r.setStone(1, p.x, p.y, p.z);
    r.update(1 / 60);
    expect(step.off).toBe(false);
  });
  it('two cannot ride one beast', () => {
    const r = new Realm(), e = new Explorer(r, 1);
    e.put(e.steeds[0].x + 1, 0, e.steeds[0].z);
    e.y = 0;
    e.taken = (i) => i === 0;
    for (let i = 0; i < 30; i++) e.update(1 / 60, { ...still(), ride: i === 20 });
    expect(e.mode).not.toBe('ride');
    e.taken = () => false;
    e.update(1 / 60, { ...still(), ride: true });
    expect(e.mode).toBe('ride');
  });
});

/** Two bodies in one world, each seeing the other as the network would show them. */
function pair(dim: number) {
  const r = new Realm(), a = new Explorer(r, 0), b = new Explorer(r, 1), s = r.ascents[dim];
  for (let d = 0; d < 12; d++) if (d !== dim) r.light(d);
  a.friends = [b];
  b.friends = [a];
  const tick = (wa: Partial<Wish> = {}, wb: Partial<Wish> = {}, secs = 1 / 60) => {
    for (let t = 0; t < secs - 1e-6; t += 1 / 60) {
      r.update(1 / 60);
      a.update(1 / 60, { ...still(), ...wa });
      b.update(1 / 60, { ...still(), ...wb });
    }
  };
  const on = (e: Explorer, i: number) => {
    const p = s.solids[i];
    e.put(p.x, p.y1, p.z);
    e.on = p;
  };
  const leave = () => ((a.friends = []), (b.friends = []));
  return { r, a, b, s, tick, on, leave };
}
describe('each friend has a part in the climb, and alone it can still be climbed', () => {
  it('1D: a hum calms the serpent for the other, never for yourself', () => {
    const { r, a, b, on, tick } = pair(1);
    on(a, 40);
    on(b, 40);
    tick();
    expect(a.shiverEvery).toBe(3.5);
    tick({ power: true });
    expect([r.calmFor(0), r.calmFor(1)]).toEqual([false, true]);
    tick({}, {}, 3.6);
    expect(a.did).toContain('thrown');
    expect(b.did).not.toContain('thrown');
  });
  it('2D: a shelf holds while a friend is in the picture, or already on the roof', () => {
    const { a, b, s, tick, leave } = pair(2), shelf = s.solids.find((x) => x.shared)!;
    a.put(shelf.x, shelf.y1, shelf.z);
    b.put(shelf.x - 8, 1.2, MURAL.z + 1);
    tick();
    expect(a.solid(shelf)).toBe(false);
    b.mode = 'flat';
    expect(a.solid(shelf)).toBe(true);
    b.put(MURAL.x, MURAL.h, MURAL.z - 1);
    expect(a.solid(shelf)).toBe(true);
    b.put(shelf.x - 8, 1.2, MURAL.z + 1);
    leave();
    tick();
    expect(a.solid(shelf)).toBe(true);
  });
  it('3D: a friend above holds your rope; the one who leads tires sooner', () => {
    const { a, b, tick } = pair(3), x = MOUNTAIN.x, spent = (top: boolean) => {
      a.put(x, 0, MOUNTAIN.z + MOUNTAIN.r);
      a.y = ground(a.x, a.z);
      a.stamina = 8;
      for (let i = 0; i < 1200 && a.mode !== 'climb'; i++) tick({ z: -1 });
      expect(a.mode).toBe('climb');
      const place = () => (b.put(x, a.y + (top ? 9 : -3), a.z - 2), (b.mode = 'walk'));
      const from = a.stamina;
      for (let i = 0; i < 30 && a.mode === 'climb'; i++) (place(), a.update(1 / 60, { ...still(), z: -1 }));
      return from - a.stamina;
    };
    expect(spent(true)).toBe(0);
    expect(spent(false)).toBeGreaterThan(0.2);
  });
  it('4D: a flight lets go of two on one sheet, and carries two on different ones', () => {
    const { a, b, s, on, tick } = pair(4), flight = s.solids.findIndex((x) => x.shared);
    on(a, flight);
    on(b, flight);
    a.layer = b.layer = s.solids[flight].layer!;
    tick();
    expect(a.solid(s.solids[flight])).toBe(false);
    b.y += 5; // well above, on the same sheet: too far off to weigh on this one
    expect(a.solid(s.solids[flight])).toBe(true);
    b.y -= 5;
    b.layer = (a.layer + 1) % 3;
    expect(a.solid(s.solids[flight])).toBe(true);
  });
  it('5D: a blue floor lets go of whoever held the wheel last, and of nobody alone', () => {
    const { r, a, b, s, tick, on, leave } = pair(5), blue = s.solids[BLUE[0]]; // (from the world's first second: nothing to wait for yet)
    on(a, 0);
    on(b, 0);
    tick();
    expect([a.solid(s.solids[5]), a.held(blue), b.held(blue)]).toEqual([true, true, true]);
    tick({ power: true });
    expect([a.held(blue), b.held(blue)]).toEqual([false, true]);
    tick({}, {}, 7.2);
    tick({}, { power: true });
    expect([a.held(blue), b.held(blue), r.stilled]).toEqual([true, false, true]);
    leave();
    tick();
    expect(b.held(blue)).toBe(true);
  });
  it('6D: each turns the bud the other is at, and the old branch lingers a moment', () => {
    const { r, a, b, s, tick, on, leave } = pair(6), old = s.solids[rung(2, 0, 0)];
    on(a, 3); // bud 2
    b.put(s.gate.x, ground(s.gate.x, s.gate.z), s.gate.z);
    tick({ power: true });
    expect([r.budSide(2), a.did.includes('no')]).toEqual([0, true]); // nobody at a bud but myself
    tick({}, { power: true });
    expect([r.budSide(2), old.off]).toEqual([1, false]);
    tick({}, {}, LINGER + 0.1);
    expect(old.off).toBe(true);
    leave();
    tick();
    tick({ power: true });
    tick();
    expect([r.budSide(2), s.solids[rung(2, 1, 0)].off]).toEqual([0, true]); // alone: at once, and by myself
  });
  it('7D: a fold needs the other to stand and hold the paper', () => {
    const { a, b, s, on, tick } = pair(7), to = s.solids[1];
    const aim = () => { const d = Math.hypot(to.x - a.x, to.y1 - a.y, to.z - a.z); return { x: (to.x - a.x) / d, y: (to.y1 - a.y) / d, z: (to.z - a.z) / d }; };
    on(a, 0);
    b.put(s.gate.x, 1.2, s.gate.z);
    tick({ power: true, aim: aim() });
    expect(a.on).toBe(s.solids[0]);
    on(b, 0);
    tick({ power: true, aim: aim() });
    expect(a.on).toBe(to);
    // and the one left behind is held for in turn
    const d = Math.hypot(to.x - b.x, to.y1 - b.y, to.z - b.z);
    tick({}, { power: true, aim: { x: (to.x - b.x) / d, y: (to.y1 - b.y) / d, z: (to.z - b.z) / d } });
    expect(b.on).toBe(to);
  });
  it('9D: one falls up while the other stays down, in turns', () => {
    const { a, b, s, tick } = pair(9);
    a.put(s.solids[0].x, 1.2, s.solids[0].z);
    b.put(s.solids[0].x + 2, 1.2, s.solids[0].z);
    tick({ power: true });
    tick({}, { power: true });
    expect([a.flip, b.flip]).toEqual([true, false]);
    tick({ power: true });
    tick({}, { power: true });
    expect([a.flip, b.flip]).toEqual([false, true]);
  });
  it('10D: the breath lifts the small only beside someone great', () => {
    const { a, b, s, tick, leave } = pair(10), u = s.winds[0];
    a.put(u.x, u.y0, u.z);
    a.small = true;
    b.put(u.x + 14, u.y0, u.z);
    tick({}, {}, 1);
    expect(a.y).toBeLessThan(u.y0 + 1);
    b.put(u.x + 4, u.y0, u.z);
    tick({}, {}, 1);
    expect(a.y).toBeGreaterThan(u.y0 + 2);
    a.put(u.x, u.y0, u.z);
    leave();
    tick({}, {}, 1);
    expect(a.y).toBeGreaterThan(u.y0 + 2);
  });
  it('11D: the pillars go on once everyone has rested on the still one', () => {
    const { r, a, b, s, on, tick, leave } = pair(11);
    on(a, 8);
    on(b, 7);
    tick();
    expect([a.solid(s.solids[8]), a.solid(s.solids[9])]).toEqual([true, false]);
    on(b, 8);
    tick();
    expect(r.breaths).toBe(1);
    expect([a.solid(s.solids[9]), a.solid(s.solids[17])]).toEqual([true, false]);
    leave();
    tick();
    expect(a.solid(s.solids[17])).toBe(true);
  });
  it('a friend elsewhere in the land changes nothing here', () => {
    const { a, b, s, tick } = pair(4);
    b.put(0, 1.2, 0);
    a.put(s.gate.x, 1.2, s.gate.z);
    tick();
    expect(a.mates.length).toBe(0);
  });
  it('a save keeps no hum and no breath', () => {
    const r = new Realm(), c = new Realm();
    r.hum(1);
    r.breathe(2);
    r.light(3);
    c.load(r.save());
    expect([c.breaths, c.calmFor(0), c.lit(3)]).toEqual([0, false, true]);
  });
});
