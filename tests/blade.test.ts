import { describe, expect, it } from 'vitest';
import { BROKEN, meet, PARRY, POSTURE, raise, steady, steel, sway } from '../src/core/roads/Blade';
import { idleOrders, MAX_HP, Temple, type Orders } from '../src/core/roads/Temple';
import { Expedition, idleExp } from '../src/core/expedition/Expedition';
import { padControls, padGlyph } from '../src/core/PadInput';

const blade = () => ({ flash: 0, ...steel() });
const run = (t: Temple, seconds: number, o: Partial<Orders> = {}) => {
  for (let i = 0; i < Math.round(seconds * 100); i++) t.tick(0.01, [{ ...idleOrders(), ...o }]);
};
/** One foe of a kind, a step in front of the hero, `wind` seconds from landing its blow. */
function facing(kind: number, wind: number, attack = 0): Temple {
  const t = new Temple(0);
  t.enemies.length = 1;
  const p = t.fighters[0]!;
  Object.assign(t.enemies[0], { kind, wind, attack, x: p.x, z: p.z + 1.2, aimX: p.x, aimZ: p.z, health: 40, max: 40 });
  return t;
}
const types = (t: { events: number[] }) => t.events.filter((_, i) => i % 5 === 1);

describe('Guard, deflect and posture', () => {
  it('deflects only just after the guard goes up, and mashing it shrinks the window', () => {
    const b = blade();
    raise(b, true, 0.01);
    expect(meet({ ...b }, 34, false)).toBe('deflect');
    for (let t = 0; t < PARRY; t += 0.01) raise(b, true, 0.01);
    raise(b, true, 0.01);
    expect(meet({ ...b }, 34, false)).toBe('block');
    raise(b, false, 0.01);
    raise(b, true, 0.01);
    expect(b.parry).toBeLessThan(PARRY);
  });

  it('breaks a guard that only ever blocks, and nothing guards a perilous blow', () => {
    const b = blade();
    b.guard = 1;
    const seen = [];
    for (let i = 0; i < 3; i++) seen.push(meet(b, POSTURE / 2.5, false));
    expect(seen).toEqual(['block', 'block', 'break']);
    expect(b.stun).toBeGreaterThan(0);
    const c = blade();
    raise(c, true, 0.01);
    expect(meet(c, 34, true)).toBe('hit');
  });

  it('breaks a foe’s posture once, and hurt foes recover it more slowly', () => {
    const f = { posture: 0, broken: 0, wind: 1 };
    expect(sway(f, 40, 55)).toBe(false);
    expect(sway(f, 40, 55)).toBe(true);
    expect(f).toEqual({ posture: 0, broken: BROKEN, wind: 0 });
    expect(sway(f, 99, 55)).toBe(false);
    const fresh = { posture: 50, broken: 0, wind: 0 },
      hurt = { ...fresh };
    steady(fresh, 1, 1);
    steady(hurt, 1, 0.1);
    expect(hurt.posture).toBeGreaterThan(fresh.posture);
  });
});

describe('Temple swordplay', () => {
  it('a timed guard deflects, an early one blocks, and neither costs health', () => {
    const timed = facing(0, 0.1);
    run(timed, 0.15, { guard: true });
    expect(types(timed)).toContain(9);
    expect(timed.enemies[0].posture).toBeGreaterThan(30);
    const early = facing(0, 0.6);
    run(early, 0.65, { guard: true });
    expect(types(early)).toContain(10);
    expect(early.fighters[0]!.posture).toBeGreaterThan(20);
    for (const t of [timed, early]) expect(t.fighters[0]!.health).toBe(MAX_HP);
  });

  it('a lance goes through the guard but not past a late dodge, which arms a riposte', () => {
    const guard = facing(3, 0.1);
    run(guard, 0.15, { guard: true });
    expect(guard.fighters[0]!.health).toBe(MAX_HP - 1);
    const dodge = facing(3, 0.1);
    // Dodging along the lance's own line stays inside it, so only the timing can save you.
    run(dodge, 0.15, { dodge: true });
    expect(dodge.fighters[0]!.health).toBe(MAX_HP);
    expect(dodge.fighters[0]!.focus).toBeGreaterThan(0);
  });

  it('a broken guard dies to one strike; the king loses a third of his life', () => {
    for (const kind of [0, 2]) {
      const t = facing(kind, 0),
        e = t.enemies[0];
      Object.assign(e, { broken: 1, max: 90, health: 90 });
      t.tick(0.01, [{ ...idleOrders(), attack: true }]);
      expect(types(t)).toContain(14);
      expect(e.health).toBe(kind ? 60 : 0);
    }
  });

  it('turns an arrow back on the foes', () => {
    const t = facing(0, 0);
    Object.assign(t.enemies[0], { z: 8, x: 0, bound: 9 });
    t.shots.push({ x: 0, z: 2.7, dx: 0, dz: -6, life: 3, friendly: 0 });
    run(t, 0.05, { guard: true });
    expect(t.shots[0].friendly).toBe(1);
    run(t, 1);
    expect(t.enemies[0].health).toBe(38);
  });

  it('standoff: wait for the lunge and the foe falls; flinch or freeze and you pay', () => {
    const start = () => {
      const t = new Temple(0);
      t.challenge();
      run(t, 0.1, { hold: true }); // the tap that started the battle
      run(t, 0.1);
      expect(t.standoff).toBe(1);
      expect(t.fighters[0]!.health).toBe(MAX_HP);
      for (let i = 0; i < 60 && t.standoff === 1; i++) run(t, 0.01, { hold: true });
      expect(t.standoff).toBe(2);
      return t;
    };
    const flinch = start();
    flinch.tick(0.01, [idleOrders()]);
    expect(flinch.fighters[0]!.health).toBe(MAX_HP - 3);
    expect(flinch.standoff).toBe(0);
    const freeze = start();
    run(freeze, 5, { hold: true });
    expect(freeze.standoff).toBe(0);
    expect(freeze.fighters[0]!.health).toBeLessThan(MAX_HP);
    const win = start();
    for (let i = 0; i < 500 && win.standoff !== 3; i++) win.tick(0.01, [{ ...idleOrders(), hold: true }]);
    win.tick(0.01, [idleOrders()]);
    win.tick(0.01, [idleOrders()]);
    expect(win.fighters[0]!.health).toBe(MAX_HP);
    win.tick(0.01, [idleOrders()]);
    expect(win.kills).toBe(2);
    const ignored = new Temple(0);
    ignored.challenge();
    run(ignored, 5.1);
    expect(ignored.standoff).toBe(0);
    expect(ignored.fighters[0]!.health).toBe(MAX_HP);
  });

  it('standoff in co-op: each hero draws against a foe of their own', () => {
    const t = new Temple(1);
    t.challenge();
    const held = { ...idleOrders(), hold: true };
    t.tick(0.01, [held, idleOrders(), null]);
    expect(t.standoff).toBe(1); // waits for the friend too
    for (let i = 0; i < 500 && t.standoff !== 3; i++) t.tick(0.01, [held, held, null]);
    const guest = new Temple(1);
    guest.unpack(t.pack());
    expect(guest.standoff).toBe(3);
    for (let i = 0; i < 80; i++) t.tick(0.01, [idleOrders(), held, null]); // the host draws, the friend freezes
    expect(t.kills).toBeGreaterThan(0);
    expect(t.fighters[0]!.health).toBe(MAX_HP);
    expect(t.fighters[1]!.health).toBe(MAX_HP - 3);
  });
});

describe('Expedition swordplay', () => {
  it('deflects a brute in the hero’s own space and finishes it with one blow', () => {
    const ex = new Expedition(3, 0, 1);
    ex.tick(0.01, [idleExp()]);
    const h = ex.heroes[0]!;
    ex.foes.length = 1;
    const f = ex.foes[0];
    Object.assign(f, { p: h.p.map((v, i) => (i === 1 ? v + 1.2 : v)), aim: [...h.p], kind: 0, wind: 0.1, hp: 30, max: 30 });
    for (let i = 0; i < 40 && !types(ex).includes(9); i++) ex.tick(0.01, [{ ...idleExp(), guard: true }]);
    expect(types(ex)).toContain(9);
    expect(h.hp).toBe(10);
    f.broken = 1;
    h.face = 0;
    ex.tick(0.01, [{ ...idleExp(), attack: true }]);
    expect(types(ex)).toContain(14);
    const guest = new Expedition(3, 0, 1);
    guest.unpack(ex.pack());
    expect(guest.pack()).toEqual(ex.pack());
  });
});

describe('Controllers', () => {
  const pad = (down: number[], axes = [0, 0, 0, 0]) => ({
    buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i), value: +down.includes(i) })),
    axes,
  });
  it('the D-pad draws weapons in the open world, and walks the answers while somebody waits for one', () => {
    expect([12, 13, 14, 15].map((d) => [...padControls(pad([d]), 'open').values()][0])).toEqual(['Digit1', 'Digit2', 'Digit3', 'Digit4']);
    expect([12, 13, 14, 15].map((d) => [...padControls(pad([d]), 'open', true).values()][0])).toEqual(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  });
  it('strikes and guards from the shoulders in a sword fight, and selects in menus', () => {
    expect([...padControls(pad([4, 5]), 'temple').values()]).toEqual(['KeyG', 'Space']);
    // the D-pad draws weapons in the open world, and walks elsewhere
    expect([...padControls(pad([12, 15]), 'open').values()]).toEqual(['Digit1', 'Digit4']);
    // held, LB gives the buttons a second meaning; all the way out, the stick runs
    expect([...padControls(pad([4, 0]), 'open').values()]).toEqual(['KeyV']);
    expect([...padControls(pad([4]), 'open').values()]).toEqual([]);
    expect([12, 13, 14].map((d) => [...padControls(pad([4, d]), 'open').values()][0])).toEqual(['KeyU', 'KeyN', 'Digit3']);
    expect([...padControls(pad([4, 13]), 'open', true).values()]).toEqual(['ArrowDown']);
    expect(padGlyph('KeyN', 'open')).toBe('LB+D-pad down');
    expect([...padControls(pad([], [0, -1]), 'open').values()]).toEqual(['KeyW', 'ShiftLeft']);
    expect([padGlyph('KeyY', 'open'), padGlyph('MouseRight', 'open')]).toEqual(['LB+Y', 'LT']);
    expect([...padControls(pad([12]), 'world').values()]).toEqual(['ArrowUp']);
    expect([...padControls(pad([0]), 'menu').values()]).toEqual(['Enter']);
    expect(padGlyph('ShiftLeft', 'temple')).toBe('B');
    expect(padGlyph('KeyZ', 'temple')).toBe('');
  });
  it('walks in eight directions and ignores a drifting stick', () => {
    expect(padControls(pad([], [0.2, 0.2]), 'world').size).toBe(0);
    expect([...padControls(pad([], [1, 0.1]), 'world').values()]).toEqual(['KeyD']);
    expect([...padControls(pad([], [0.7, -0.7]), 'world').values()]).toEqual(['KeyW', 'KeyD']);
    expect([...padControls(pad([], [0, 1]), 'menu').values()]).toEqual(['ArrowDown']);
  });
});
