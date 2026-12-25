import { describe, expect, it } from 'vitest';
import { padGlyph } from '../src/core/PadInput';
import { Explorer, HOVER, still, type Did, type Wish } from '../src/core/world/Explorer';
import { Fight } from '../src/core/world/Fight';
import { Gifts } from '../src/core/world/Gifts';
import { ASCENT_SITES, SEA, ground } from '../src/core/world/Land';
import { Realm } from '../src/core/world/Realm';

const DT = 1 / 60;
function start(x = 3, z = 12) {
  const realm = new Realm(),
    e = new Explorer(realm),
    did: Did[] = [];
  e.put(x, ground(x, z), z);
  const go = (secs: number, w: Partial<Wish> = {}) => {
    for (let t = 0; t < secs; t += DT) {
      realm.update(DT);
      e.update(DT, { ...still(), ...w });
      did.push(...e.did.splice(0));
    }
  };
  return { realm, e, did, go };
}

describe('the scarf is a flying carpet', () => {
  it('floats just over the ground, and hangs still when left alone', () => {
    const { e, go } = start();
    e.callCarpet();
    go(3);
    expect(e.mode).toBe('carpet');
    expect(e.y - ground(e.x, e.z)).toBeCloseTo(HOVER, 1);
    go(2, { lift: true });
    go(2);
    const high = e.y;
    expect(high).toBeGreaterThan(ground(e.x, e.z) + 10);
    go(5);
    expect(e.y).toBeCloseTo(high, 1);
  });
  it('goes where you look, costs no breath, and never lands by itself', () => {
    const { e, go } = start();
    e.callCarpet();
    go(1, { lift: true });
    const { x, y } = e;
    go(2, { x: 1, aim: { x: 0.8, y: 0.6, z: 0 } });
    expect(e.x).toBeGreaterThan(x + 8);
    expect(e.y).toBeGreaterThan(y + 5);
    expect(e.stamina).toBe(e.most);
    go(12, { sink: true });
    expect(e.mode).toBe('carpet');
  });
  it('is folded low with C, or anywhere with F or by calling it again', () => {
    const { e, go } = start();
    e.callCarpet();
    go(1);
    go(DT / 2, { letGo: true });
    go(1);
    expect(e.mode).toBe('walk');
    e.callCarpet();
    go(2, { lift: true });
    go(DT / 2, { letGo: true });
    expect(e.mode, 'too high to step off').toBe('carpet');
    go(DT / 2, { ride: true });
    expect(e.mode).toBe('air');
    e.callCarpet();
    e.callCarpet();
    expect(e.mode).toBe('air');
  });
  it('is turned back from an ascent whose light is out, and welcome once it burns', () => {
    const c = ASCENT_SITES[3],
      { realm, e, did, go } = start(c.x, c.z);
    e.callCarpet();
    expect(e.mode).not.toBe('carpet');
    expect(e.did).toContain('barred');
    e.put(c.x - c.r - 40, ground(c.x - c.r - 40, c.z), c.z);
    e.callCarpet();
    expect(e.mode).toBe('carpet');
    go(1, { lift: true });
    go(8, { x: 1, aim: { x: 1, y: 0, z: 0 } });
    expect(Math.hypot(e.x - c.x, e.z - c.z)).toBeGreaterThan(c.r);
    expect(did).toContain('barred');
    realm.light(3);
    e.furl();
    e.put(c.x, ground(c.x, c.z), c.z);
    e.callCarpet();
    expect(e.mode).toBe('carpet');
  });
  it('comes up out of the water', () => {
    const { e, go } = start(-500, -270);
    e.y = SEA - 0.95;
    e.mode = 'swim';
    e.grounded = false;
    e.callCarpet();
    go(2);
    expect(e.mode).toBe('carpet');
    expect(e.y).toBeGreaterThan(SEA + 0.3);
  });
  it('takes the place of the motorbike, and gives it back', () => {
    const { e, go } = start();
    e.callBike();
    go(0.2);
    e.callCarpet();
    expect([e.mode, e.steed]).toEqual(['carpet', -1]);
    e.callBike();
    expect(e.mode).toBe('ride');
  });
  it('leaves no hand free for a gift that moves you, but does for the drum', () => {
    const { realm, e } = start();
    for (let d = 0; d < 4; d++) realm.light(d);
    const gifts = new Gifts(realm, e, new Fight(realm, e));
    e.callCarpet();
    gifts.take(3);
    expect(gifts.use({ x: 0, y: 0, z: 1 })).toBe(false);
    gifts.take(0);
    expect(gifts.use({ x: 0, y: 0, z: 1 })).toBe(true);
  });
  it('has a button on the pad', () => {
    expect(padGlyph('KeyK', 'open')).toBe('LB+R3');
  });
});
