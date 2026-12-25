import { describe, expect, it } from 'vitest';
import { ARMS, BOW } from '../src/core/world/Arms';
import { BEAMS } from '../src/core/world/Cities';
import { Explorer, still, type Wish } from '../src/core/world/Explorer';
import { Fight } from '../src/core/world/Fight';
import { Gifts, TOWN_GIFT } from '../src/core/world/Gifts';
import { MISSIONS } from '../src/core/world/Journey';
import { ground } from '../src/core/world/Land';
import { Realm } from '../src/core/world/Realm';
import { box } from '../src/core/world/Solid';
import { Stride } from '../src/entities/Stride';

const dt = 1 / 60;

describe('foot contact', () => {
  it('keeps the same sequence of steps at different frame rates, including across a change of pace', () => {
    const run = (hz: number) => {
      const stride = new Stride(), contacts: number[] = [];
      for (const speed of [1.5, 5.2, 9.6, 1.5]) {
        for (let i = 0; i < hz * 2; i++) {
          stride.advance(1 / hz, speed, false);
          if (stride.step) contacts.push(stride.step);
        }
      }
      return contacts;
    };
    const steps = run(60);
    expect(steps.length).toBeGreaterThan(20);
    expect(steps.every((s, i) => s === (i % 2 ? -1 : 1))).toBe(true);
    expect(run(30)).toEqual(steps);
    expect(run(120)).toEqual(steps);
  });

  it('never triggers footsteps in the air or while stationary', () => {
    const stride = new Stride();
    for (let i = 0; i < 180; i++) {
      stride.advance(dt, i < 120 ? 8 : 0, i < 120);
      expect(stride.step).toBe(0);
    }
  });
});

function ledge(height = 1) {
  const realm = new Realm(), me = new Explorer(realm);
  const wall = box(-1, 'stone', 9, ground(9, 10) + height, 10, 1.4, 1.4, height + 0.2);
  realm.towns.push(wall);
  me.put(9, ground(9, 15), 15);
  const move = (w: Partial<Wish> = {}) => me.update(dt, { ...still(), z: -1, sprint: true, ...w });
  const approach = (sprint = true) => {
    for (let i = 0; !me.mantle && i < 180; i++) move({ sprint });
  };
  return { realm, me, wall, move, approach };
}

describe('a handhold on a ledge', () => {
  it.each([30, 60, 120])('clears both village beams in one sprint at %i fps', (hz) => {
    const me = new Explorer(new Realm());
    const x = BEAMS[0].x, z = BEAMS[0].z + 6;
    me.put(x, ground(x, z), z);
    for (let i = 0; i < hz * 3; i++) me.update(1 / hz, { ...still(), z: -1, sprint: true });
    expect(me.did.filter(d => d === 'top')).toHaveLength(2);
    expect(me.z).toBeLessThan(BEAMS[1].z - 2);
    expect(me.speed).toBeGreaterThan(7);
  });

  it('vaults a low obstacle in stride, gaining height before crossing it', () => {
    const { me, wall, move, approach } = ledge();
    approach();
    expect(me.hold).toBe(wall);
    expect(me.y).toBeLessThan(wall.y1 - 0.5);
    const z = me.z;
    let frames = 0;
    while (me.mantle && frames++ < 30) {
      const before = me.y;
      move();
      expect(me.y - before).toBeLessThan(0.23);
    }
    expect(frames).toBeGreaterThan(10);
    expect(me.z).toBeLessThan(z - 0.5);
    expect(me.on).toBe(wall);
    expect(me.y).toBe(wall.y1);
    expect(me.speed).toBeGreaterThan(5);
    expect(me.did).toEqual(['grab', 'top']);
  });

  it('climbs a tall wall, follows a moving lip and buffers the next jump', () => {
    const { me, wall, move, approach } = ledge(3);
    approach(false);
    expect(me.mantle).toBeGreaterThan(0);
    const x = me.x;
    wall.x += 0.07;
    wall.dx = 0.07;
    move();
    wall.dx = 0;
    expect(me.x).toBeCloseTo(x + 0.07);
    for (let i = 0; i < 24 && me.mantle < 0.75; i++) move();
    move({ jump: true });
    for (let i = 0; i < 12 && !me.did.includes('jump'); i++) move();
    expect(me.did).toEqual(['grab', 'top', 'jump']);
    expect(me.vy).toBeGreaterThan(0);
  });

  it.each(['drop', 'vanish', 'remove', 'ceiling'])('releases safely if interrupted by %s', (cause) => {
    const { realm, me, wall, move, approach } = ledge();
    approach();
    expect(me.mantle).toBeGreaterThan(0);
    if (cause === 'vanish') wall.off = true;
    if (cause === 'remove') realm.towns.splice(realm.towns.indexOf(wall), 1);
    if (cause === 'ceiling') realm.towns.push(box(-1, 'stone', wall.x, wall.y1 + 1.5, wall.z, 1.4, 1.4));
    move({ letGo: cause === 'drop' });
    expect(me.mode).toBe('air');
    expect(me.hold).toBeNull();
    expect(me.mantle).toBe(0);
    expect(me.z).toBeGreaterThan(wall.z + wall.hz);
    expect(me.did).not.toContain('top');
  });

  it('cannot vault a slick wall', () => {
    const { wall, me, approach } = ledge();
    wall.slick = true;
    approach();
    expect(me.grounded).toBe(true);
    expect(me.did).not.toContain('grab');
    expect(me.z).toBeGreaterThan(wall.z + wall.hz);
  });
});

function falling(height: number) {
  const realm = new Realm(), me = new Explorer(realm), fight = new Fight(realm, me);
  const foe = realm.camps.foes.find(f => f.kind === 0)!;
  const x = foe.x + 1.2, z = foe.z;
  me.put(x, ground(x, z) + height, z);
  me.mode = 'air';
  me.grounded = false;
  me.vy = -1;
  const move = (strike = false, jump = false) => {
    me.did.length = 0;
    fight.update(dt, { x: 0, z: 0, strike, dodge: false });
    me.update(dt, { ...still(), jump });
    fight.afterMove();
  };
  move();
  const land = () => {
    for (let i = 0; !me.grounded && i < 150; i++) move();
    expect(me.grounded).toBe(true);
  };
  return { realm, me, fight, foe, move, land };
}

describe('plunging with a melee weapon', () => {
  it('spends stamina on commitment and hits once on the exact landing frame', () => {
    const { realm, me, fight, foe, move, land } = falling(1.6);
    const breath = me.stamina;
    move(true);
    expect(me.stamina).toBeCloseTo(breath - 1);
    expect(fight.diving).toBe(true);
    expect(realm.harm(foe.id)).toBe(0);
    land();
    expect(me.did).toContain('land');
    expect(fight.diving).toBe(false);
    expect(fight.biting).toBe(true);
    expect(realm.harm(foe.id)).toBe(2);
    expect(fight.shock).toBeGreaterThan(2.7);
    for (let i = 0; i < 30; i++) move();
    expect(fight.did.filter(d => d === 'plunge')).toHaveLength(1);
    expect(realm.harm(foe.id)).toBe(2);
    expect(fight.shock).toBe(0);
  });

  it('scales the radius and damage with impact speed, and caps both', () => {
    const { realm, fight, foe, move, land } = falling(21);
    move(true);
    land();
    expect(fight.shock).toBeCloseTo(4.35);
    expect(realm.harm(foe.id)).toBe(4);
    expect(fight.tuck()).toBe(false);
  });

  it('leaves the front of a shield protected', () => {
    const { realm, me, fight, move, land } = falling(2);
    const guard = realm.camps.foes.find(f => f.kind === 2)!;
    guard.x = me.x;
    guard.z = me.z - 1;
    guard.face = 0;
    move(true);
    land();
    expect(realm.harm(guard.id)).toBe(0);
    expect(fight.did).toContain('clang');
  });

  it('pushes lighter foes away over several frames, only on the host', () => {
    const push = (host: boolean, hz: number) => {
      const { realm, me, foe, move, land } = falling(1.6);
      const at = foe.x;
      move(true);
      land();
      const target = { slot: 0, x: me.x, y: me.y, z: me.z, down: false };
      for (let i = 0; i < hz * 0.2; i++) {
        realm.camps.update(1 / hz, [target], host);
        if (i === 0) expect(at - foe.x).toBeLessThan(0.6);
      }
      return at - foe.x;
    };
    expect(push(false, 60)).toBe(0);
    expect(push(true, 60)).toBeGreaterThan(1);
    expect(push(true, 30)).toBeCloseTo(push(true, 120), 3);
  });

  it('cancels the falling strike when the village power swaps the traveller behind an attacker', () => {
    const { realm, me, fight, foe, move } = falling(1.3);
    while (realm.beat < MISSIONS[4].to) realm.nextBeat();
    const gifts = new Gifts(realm, me, fight);
    gifts.take(TOWN_GIFT);
    expect(gifts.use({ x: -1, y: 0, z: 0 })).toBe(true);
    move(true);
    expect(fight.diving).toBe(true);
    Object.assign(foe, { face: Math.PI / 2, state: 'strike', t: 0, blow: 1, at: 0 });
    move();
    expect(fight.did).toContain('swap');
    expect(fight.diving).toBe(false);
    expect(fight.shock).toBe(0);
    expect(fight.did).not.toContain('plunge');
    expect(realm.harm(foe.id)).toBe(0);
  });

  it('cancels a plunge that turns into a wall grab', () => {
    const { realm, me, fight, move } = falling(4);
    const wall = box(-1, 'stone', me.x, me.y + 2, me.z - 1.34, 1, 1, 7);
    realm.towns.push(wall);
    move(true);
    me.update(dt, { ...still(), z: -1 });
    fight.afterMove();
    expect(me.hold).toBe(wall);
    expect(fight.diving).toBe(false);
    expect(fight.did).not.toContain('plunge');
  });

  it('separates a direct hit without duplicating a friend’s damage', () => {
    const { realm, foe } = falling(2);
    const { x, z } = foe, y = ground(x, z);
    realm.camps.shockwave(x, y, z, 3);
    realm.camps.update(dt, [{ slot: 1, x, y, z, down: false }], true);
    expect(Math.hypot(foe.x - x, foe.z - z)).toBeGreaterThan(0.2);
    expect(realm.harm(foe.id)).toBe(0);
  });

  it('cancels when wings open and never stores a hit for later', () => {
    const { me, fight, move, land } = falling(6);
    move(true);
    move(false, true);
    expect(me.mode).toBe('glide');
    expect(fight.diving).toBe(false);
    move(false, true);
    land();
    expect(fight.did).not.toContain('plunge');
  });

  it('keeps normal aerial attacks while rising, exhausted or holding a bow', () => {
    const { fight, me, move } = falling(4);
    expect(fight.canDive).toBe(true);
    me.vy = 1;
    expect(fight.canDive).toBe(false);
    me.vy = -1;
    me.stamina = 0.5;
    expect(fight.canDive).toBe(false);
    me.stamina = 5;
    fight.take(ARMS.findIndex(a => a.family === BOW));
    move(true);
    expect(fight.diving).toBe(false);
    expect(fight.swing).toBeGreaterThan(0);
  });
});
