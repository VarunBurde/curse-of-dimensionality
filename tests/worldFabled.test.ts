import { describe, expect, it } from 'vitest';
import { FABLED, GREET, Menagerie, ROAM, stance } from '../src/core/world/Fabled';
import { SEA, WORLD_R, ground } from '../src/core/world/Land';
import { Realm } from '../src/core/world/Realm';

const at = () => ({ x: 0, z: 0, face: 0, up: 0, speed: 0 });
const nowhere = () => false;

describe('creatures of the old tales', () => {
  it('stand on dry land wherever they go, and never jump', () => {
    const r = new Realm();
    FABLED.forEach((f, i) => {
      expect(Math.hypot(f.x, f.z), f.name).toBeLessThan(WORLD_R - 45);
      let was = stance(i, 0, at());
      for (let t = 0.1; t < 300; t += 0.1) {
        const s = stance(i, t, at());
        expect(Math.hypot(s.x - f.x, s.z - f.z)).toBeLessThanOrEqual(ROAM + 0.01);
        expect(ground(s.x, s.z), f.name).toBeGreaterThan(SEA + 0.4);
        expect(Math.hypot(s.x - was.x, s.z - was.z)).toBeLessThan(0.6);
        expect(Math.abs(Math.atan2(Math.sin(s.face - was.face), Math.cos(s.face - was.face)))).toBeLessThan(0.4);
        expect(r.built(s.x, s.z).some((w) => Math.hypot(w.x - s.x, w.z - s.z) < 1.5 && w.y1 > ground(s.x, s.z) + 0.5), f.name).toBe(false);
        was = s;
      }
    });
  });
  it('are each somebody, with more than one thing to say', () => {
    expect(new Set(FABLED.map((f) => f.kind)).size).toBe(FABLED.length);
    for (const f of FABLED) {
      expect(f.says.length).toBeGreaterThan(1);
      for (const s of f.says) expect(s.startsWith(f.name + ': ')).toBe(true);
    }
  });
  it('are greeted from close by, not from a roof, and not under the mist', () => {
    const m = new Menagerie(),
      s = stance(3, 40, at()),
      y = ground(s.x, s.z);
    expect(m.near(s.x + GREET - 1, y, s.z, 40, nowhere)).toBe(3);
    expect(m.near(s.x + GREET + 1, y, s.z, 40, nowhere)).toBe(-1);
    expect(m.near(s.x, y + 60, s.z, 40, nowhere)).toBe(-1);
    expect(m.near(s.x, y, s.z, 40, () => true)).toBe(-1);
  });
  it('are met once, say the next thing each time, and are remembered', () => {
    const box = new Map<string, string>(),
      store = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) },
      m = new Menagerie(),
      [a, b, c] = [m.greet(2), m.greet(2), m.greet(2)];
    expect([a.fresh, b.fresh, a.line === b.line, a.line === c.line]).toEqual([true, false, false, true]);
    expect([a.friend, b.friend, c.friend], 'a friend once both tales are told').toEqual([false, true, false]);
    m.greet(3);
    m.last = 2;
    m.save(store);
    const again = new Menagerie();
    again.load(store);
    expect([again.count, again.met[2], again.friends[2], again.friends[3], again.ready]).toEqual([2, true, true, false, 2]);
    expect(again.greet(3).line, 'after a rest it goes on with the tale not yet told').toBe(FABLED[3].says[1]);
    box.set('cod.fabled', '["griffin"]'); // (as it was first saved)
    const old = new Menagerie();
    old.load(store);
    expect([old.count, old.ready]).toEqual([1, -1]);
    box.set('cod.fabled', '{no');
    expect(() => new Menagerie().load(store)).not.toThrow();
  });
  it('a friend’s greeting is news to me, but not what they did before I came, nor my own come back', () => {
    const host = new Menagerie(),
      guest = new Menagerie();
    host.greet(1);
    expect(guest.hear(host.greeted)).toEqual([]);
    host.greet(4);
    expect(guest.hear(host.greeted)).toEqual([4]);
    expect(guest.hear(host.greeted)).toEqual([]);
    guest.greet(5);
    expect(host.hear(guest.greeted)).toEqual([]); // (the first they hear from me)
    expect(guest.hear(host.greeted)).toEqual([]);
    expect(guest.hear([1, 2])).toEqual([]);
    expect(guest.count, 'hearing of it is not meeting it').toBe(1);
  });
});
