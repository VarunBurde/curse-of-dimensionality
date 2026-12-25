import { describe, expect, it } from 'vitest';
import { padGlyph } from '../src/core/PadInput';
import { Explorer, still, type Friend, type Wish } from '../src/core/world/Explorer';
import { Fight } from '../src/core/world/Fight';
import { ASCENT_SITES, ground } from '../src/core/world/Land';
import { Realm } from '../src/core/world/Realm';
import { FLASH, LEAST, SUN, Surya } from '../src/core/world/Surya';

const DT = 1 / 60;
function start(lights = 12) {
  const r = new Realm(),
    me = new Explorer(r),
    fight = new Fight(r, me),
    sun = new Surya(r, me, fight);
  for (let d = 0; d < lights; d++) r.light(d);
  me.put(3, ground(3, 12), 12);
  const go = (secs: number, w: Partial<Wish> = {}, f: { strike?: boolean; held?: boolean } = {}) => {
    for (let t = 0; t < secs; t += DT) {
      r.update(DT);
      sun.update(DT);
      fight.update(DT, { x: w.x ?? 0, z: w.z ?? 0, strike: !!f.strike, held: f.held, dodge: false });
      me.update(DT, { ...still(), ...w });
      fight.afterMove();
      me.did.length = 0;
    }
  };
  return { r, me, fight, sun, go };
}
/** A doubt from a camp, alone with me and awake to nothing. */
const before = (k: ReturnType<typeof start>) => {
  const f = k.r.camps.foes.find((o) => o.kind === 0 && !o.down)!;
  k.me.put(f.x, ground(f.x, f.z + 6), f.z + 6);
  k.me.face = Math.PI;
  return f;
};

describe('Sūrya form', () => {
  it('waits for all twelve lights', () => {
    const { me, sun } = start(11);
    expect(sun.turn()).toBe('dark');
    expect([sun.on, me.blaze]).toEqual([false, false]);
  });
  it('is faster, leaps higher, and never runs out of breath', () => {
    const plain = start(),
      lit = start();
    expect(lit.sun.turn()).toBe('');
    for (const k of [plain, lit]) k.go(1, { x: 1, sprint: true });
    expect(lit.me.speed).toBeGreaterThan(plain.me.speed * 1.6);
    const top = (k: typeof plain) => {
      k.go(0.6);
      const y = k.me.y;
      let most = 0;
      k.go(DT / 2, { jump: true });
      for (let i = 0; i < 90; i++) k.go(DT / 2), (most = Math.max(most, k.me.y - y));
      return most;
    };
    expect(top(lit)).toBeGreaterThan(top(plain) * 1.8);
    lit.me.spend(99);
    expect(lit.me.tired).toBe(false);
  });
  it('flies from a second press of jump, and lands by coming down', () => {
    const { me, sun, go } = start();
    sun.turn();
    go(DT / 2, { jump: true });
    go(0.4);
    go(DT / 2, { jump: true });
    expect(me.mode).toBe('carpet');
    const y = me.y;
    go(1.5, { lift: true, x: 1, sprint: true });
    expect(me.y).toBeGreaterThan(y + 12);
    expect(me.speed).toBeGreaterThan(24);
    go(5, { sink: true });
    expect(me.mode).toBe('walk');
  });
  it('burns out, is caught by the scarf in the air, and fills again', () => {
    const { me, sun, go } = start();
    sun.turn();
    go(DT / 2, { jump: true });
    go(0.4);
    go(DT / 2, { jump: true });
    go(SUN + 0.5, { lift: true });
    expect([sun.on, me.blaze, me.mode]).toEqual([false, false, 'carpet']);
    expect(sun.turn()).toBe('spent');
    go(LEAST + 1);
    expect(sun.turn()).toBe('');
  });
  it('lasts twice as long beside a friend who burns too', () => {
    const { me, sun, go } = start();
    sun.turn();
    me.friends.push({ x: me.x + 3, y: me.y, z: me.z, mode: 'walk', layer: 0, small: false, flip: false, blaze: true } as Friend);
    go(10);
    expect(sun.left).toBeCloseTo(SUN - 5, 0);
  });
  it('begins with a flash that hurts and throws back whoever is near', () => {
    const k = start(),
      f = before(k),
      hp = k.r.camps.hp(f);
    expect(6).toBeLessThan(FLASH);
    k.sun.turn();
    expect(k.r.camps.hp(f)).toBe(hp - 3);
  });
  it('throws light from the air, and a beam when strike is held until it rings', () => {
    const k = start(),
      f = before(k);
    k.sun.turn();
    k.me.callCarpet();
    k.go(0.2, { lift: true });
    const hp = k.r.camps.hp(f);
    k.go(DT / 2, {}, { strike: true });
    expect(k.fight.shots.some((s) => s.light && !s.full)).toBe(true);
    k.go(0.5);
    expect(k.r.camps.hp(f)).toBeLessThan(hp);
    k.go(0.8, {}, { held: true });
    k.go(DT / 2);
    expect(k.fight.shots.some((s) => s.light && s.full)).toBe(true);
  });
  it('gives nothing on a climb, and cannot begin there', () => {
    const { me, sun, go } = start();
    sun.turn();
    const s = ASCENT_SITES[0];
    me.put(s.x, ground(s.x, s.z), s.z);
    go(DT / 2);
    expect([sun.on, me.blaze]).toEqual([true, false]);
    sun.end();
    expect(sun.turn()).toBe('hill');
  });
  it('has a button on the pad', () => expect(padGlyph('KeyO', 'open')).toBe('LB+Menu'));
});
