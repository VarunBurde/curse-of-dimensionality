import { describe, expect, it } from 'vitest';
import { ARMS, AXE, BOW, CHAKRA } from '../src/core/world/Arms';
import { Explorer, still } from '../src/core/world/Explorer';
import { COUNTER, Fight, PARRY } from '../src/core/world/Fight';
import { Realm } from '../src/core/world/Realm';

function duel(hz = 60) {
  const dt = 1 / hz, realm = new Realm(), me = new Explorer(realm), fight = new Fight(realm, me);
  const [foe, other] = realm.camps.foes;
  me.put(6, realm.floor(6, 13), 13);
  me.face = Math.PI;
  Object.assign(foe, { kind: 0, x: 6, z: 11, state: 'wind', down: 0, at: 0, face: 0, blow: 0, t: 0.55 });
  const move = (action: Partial<Parameters<Fight['update']>[1]> = {}) => {
    realm.update(dt);
    fight.update(dt, { x: 0, z: 0, strike: false, dodge: false, ...action });
    me.update(dt, still());
    fight.afterMove();
  };
  const wait = (s: number) => { for (let i = 0; i < Math.ceil(s * hz); i++) move(); };
  const hit = () => Object.assign(foe, { state: 'strike', t: 0, blow: 1 });
  return { realm, me, foe, other, fight, move, hit, wait };
}

describe('meeting a blade', () => {
  it('catches a cut, leaving the attacker open for a friend in the shared world', () => {
    const { realm, foe, fight, move, hit, wait } = duel();
    expect(realm.camps.windLeft(foe)).toBeCloseTo(0.15);
    move({ parry: true });
    wait(0.12);
    hit();
    move();
    expect(fight.did).toEqual(['parry']);
    expect(fight.guard).toBe(0);
    expect(fight.hp).toBe(4);
    expect(fight.counter).toBe(foe);
    expect(realm.harm(foe.id)).toBe(0);
    const guest = duel();
    guest.realm.merge(realm.marks);
    expect(guest.realm.camps.open(guest.foe)).toBe(true);
    expect(guest.fight.counter).toBeNull();
    guest.move({ strike: true });
    guest.wait(0.2);
    expect(guest.realm.harm(guest.foe.id)).toBe(2);
  });

  it('neither holding aim nor tapping twice extends an early parry', () => {
    const { fight, move, hit, wait, me } = duel();
    move({ parry: true });
    wait(PARRY + 0.03);
    hit();
    move({ parry: true, aim: { x: 0, y: 0, z: -1 }, eye: me });
    expect(fight.did).toEqual(['hurt']);
    expect(fight.counter).toBeNull();
  });

  it('does not turn a cut behind your back, or a wave through your feet', () => {
    for (const rear of [true, false]) {
      const { me, foe, fight, hit, move } = duel();
      hit();
      if (rear) me.face = 0;
      else Object.assign(foe, { kind: 5, t: 2 / 13 });
      move({ parry: true });
      expect(fight.hp).toBeLessThan(4);
      expect(fight.did).not.toContain('parry');
    }
  });

  it.each([BOW, CHAKRA, AXE])('keeps the ranged aim of weapon family %i', family => {
    const { fight, move, hit, me } = duel();
    fight.take(ARMS.findIndex(a => a.family === family));
    hit();
    move({ parry: true, eye: me, aim: { x: 0, y: 0, z: -1 } });
    expect(fight.aiming).toBe(true);
    expect(fight.did).toEqual(['hurt']);
  });

  it.each([20, 30, 60, 120])('returns to the right attacker after a back roll at %i Hz', hz => {
    const { realm, me, foe, other, fight, move, wait } = duel(hz);
    foe.t = 0.62;
    move({ dodge: true });
    expect(fight.did).toContain('perfect');
    foe.state = 'reel';
    wait(0.48);
    expect(me.z - foe.z).toBeGreaterThan(6);
    Object.assign(other, { x: me.x + 1.4, z: me.z + 0.5, down: 0 });
    move({ strike: true });
    wait(0.24);
    expect(fight.did).toContain('counter');
    expect(fight.did).toContain('heavy');
    expect(realm.harm(foe.id)).toBe(4);
    expect(realm.harm(other.id)).toBe(0);
    expect(me.z - foe.z).toBeCloseTo(1.5, 1);
    expect(me.speed).toBeLessThan(0.01);
    expect(fight.counter).toBeNull();
    wait(0.5);
    move({ strike: true });
    expect(fight.did.filter(e => e === 'counter')).toHaveLength(1);
  });

  it('allows a counter to come straight out of the roll', () => {
    const { fight, move, wait, foe, realm } = duel();
    foe.t = 0.67;
    move({ dodge: true, strike: true });
    wait(0.2);
    expect(fight.roll).toBe(0);
    expect(realm.harm(foe.id)).toBe(4);
  });

  it.each(['wait', 'change', 'leave', 'defeated'])('cannot bank a counter after %s', reason => {
    const { fight, move, hit, wait, me, foe } = duel();
    hit();
    move({ parry: true });
    expect(fight.counter).toBe(foe);
    if (reason === 'wait') wait(COUNTER + 0.1);
    if (reason === 'change') fight.take(1);
    if (reason === 'leave') me.put(30, 0, 30);
    if (reason === 'defeated') foe.down = 1;
    move({ strike: true });
    expect(fight.did).not.toContain('counter');
  });
});
