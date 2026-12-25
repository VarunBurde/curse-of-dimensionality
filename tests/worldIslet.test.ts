import { describe, expect, it } from 'vitest';
import { BOWLS, FLOOR, HOST, ISLET, Islet, ISLET_MARKS, LANDING, onIslet, PIECES, PILLARS, PLATES, ROUNDS, SIDE, START, TILE, WIPE } from '../src/core/world/Islet';
import { Guesser, Net } from '../src/core/world/Learner';
import { Explorer, still } from '../src/core/world/Explorer';
import { ASCENT_SITES, ground } from '../src/core/world/Land';
import { Realm } from '../src/core/world/Realm';

const DT = 1 / 60;
const XOR = [-0.6, -0.6, 1, 0.6, 0.6, 1, -0.6, 0.6, 0, 0.6, -0.6, 0];
const right = (n: Net, data: number[]): number => {
  let k = 0;
  for (let i = 0; i < data.length; i += 3) k += +((data[i + 2] ? n.guess(data[i], data[i + 1]) : 1 - n.guess(data[i], data[i + 1])) > 0.8);
  return k;
};
const run = (l: Islet, secs: number) => {
  for (let t = 0; t < secs; t += DT) l.update(DT, true, 0, 14, true);
};
const tile = (a: number, b: number) => b * SIDE + a;

describe('the network', () => {
  it('has the slope it says it has', () => {
    // the first step of Adam goes 0.03 against the sign of each slope: compare with the slope measured by hand
    const n = new Net();
    n.awake.fill(true);
    const w0 = [...n.w],
      loss = () => {
        let s = 0;
        for (let i = 0; i < XOR.length; i += 3) s -= Math.log(XOR[i + 2] ? n.guess(XOR[i], XOR[i + 1]) : 1 - n.guess(XOR[i], XOR[i + 1])) / 4;
        return s;
      },
      slopes = w0.map((v, i) => {
        n.w[i] = v + 1e-5;
        const up = loss();
        n.w[i] = v - 1e-5;
        const down = loss();
        n.w[i] = v;
        return (up - down) / 2e-5 + 4e-4 * v;
      });
    n.learn(XOR);
    slopes.forEach((s, i) => Math.abs(s) > 1e-6 && expect(Math.sign(w0[i] - n.w[i]), `weight ${i}`).toBe(Math.sign(s)));
  });
  it('cannot part crossed lamps with one neuron, however long it tries, and can with three or more', () => {
    const one = new Net();
    for (let i = 0; i < 20000; i++) one.learn(XOR);
    expect(right(one, XOR)).toBeLessThan(4);
    for (const more of [[1, 2], [2, 4], [3, 4], [1, 3], [1, 4], [2, 3], [1, 2, 3], [1, 2, 3, 4]]) {
      const n = new Net();
      for (const j of more) n.awake[j] = true;
      for (let i = 0; i < 3000; i++) n.learn(XOR);
      expect(right(n, XOR), `neurons 0,${more}`).toBe(4);
    }
  });
});

describe('the guesser', () => {
  it('finds a habit, and is no better than a coin against a coin', () => {
    const g = new Guesser();
    for (let i = 0; i < 40; i++) g.choose(i % 2);
    expect(g.hits).toBeGreaterThan(33);
    g.forget();
    let seed = 7;
    for (let i = 0; i < 4000; i++) g.choose((seed = (seed * 48271) % 2147483647) > 1073741823 ? 1 : 0);
    expect(g.hits / 4000).toBeGreaterThan(0.45);
    expect(g.hits / 4000).toBeLessThan(0.55);
  });
});

describe('the island', () => {
  it('hangs clear of every climb, and has firm ground under all that stands on it', () => {
    for (const s of ASCENT_SITES) expect(Math.hypot(s.x - ISLET.x, s.z - ISLET.z)).toBeGreaterThan(s.r + ISLET.r + 14);
    const firm = (p: { x: number; z: number }) => PIECES.some(([x, z, r]) => Math.hypot(p.x - x, p.z - z) < r - 0.4);
    for (const p of [...PILLARS, ...BOWLS, ...PLATES, WIPE, HOST, START, LANDING]) expect(firm(p), JSON.stringify(p)).toBe(true);
    for (const a of [-1, 1]) for (const b of [-1, 1]) expect(firm({ x: FLOOR.x + (a * SIDE * TILE) / 2, z: FLOOR.z + (b * SIDE * TILE) / 2 })).toBe(true);
  });
  it('can be stood on, walked over, and reached on the scarf from the very start', () => {
    const r = new Realm(),
      e = new Explorer(r);
    r.misty = true;
    e.put(ISLET.x, ground(ISLET.x, ISLET.z + 34), ISLET.z + 34);
    e.callCarpet();
    const go = (secs: number, w = {}) => {
      for (let t = 0; t < secs; t += DT) r.update(DT), e.update(DT, { ...still(), ...w });
    };
    for (let t = 0; t < 30 && e.y < ISLET.y + 3; t += DT) go(DT / 2, { lift: true });
    for (let t = 0; t < 10 && e.z > ISLET.z + LANDING.z; t += DT) go(DT / 2, { z: -1 });
    go(1);
    go(2, { sink: true });
    go(DT / 2, { letGo: true });
    go(1);
    expect(e.mode).toBe('walk');
    expect(e.y).toBeCloseTo(ISLET.y, 2);
    go(1.5, { z: -1 });
    expect(onIslet(e.x, e.y, e.z)).toBe(true);
    expect(e.y).toBeCloseTo(ISLET.y, 2);
  });
  it('is not in the way of anything on the ground below', () => {
    const r = new Realm();
    expect(r.near(ISLET.x, ISLET.z).some((s) => s.y0 > 60)).toBe(true);
    expect(r.built(ISLET.x, ISLET.z).some((s) => s.y0 > 60)).toBe(false);
  });
  it('teaches one line, then more than one, then guesses you', () => {
    const l = new Islet();
    run(l, 2);
    expect(l.lesson).toBe(0);
    for (const [a, b] of [[1, 1], [1, 5]]) l.use({ kind: 'tile', i: tile(a, b) });
    for (const [a, b] of [[6, 2], [6, 6]]) l.use({ kind: 'tile', i: tile(a, b) }), l.use({ kind: 'tile', i: tile(a, b) });
    run(l, 12);
    expect(l.lesson).toBe(1);
    expect([l.lamp(tile(1, 5)), l.lamp(tile(1, 1)), l.lamp(tile(6, 1))]).toEqual([0, 1, 2]);
    run(l, 15);
    expect(l.lesson, 'one neuron is not enough').toBe(1);
    l.use({ kind: 'pillar', i: 2 });
    l.use({ kind: 'pillar', i: 4 });
    run(l, 15);
    expect(l.lesson).toBe(2);
    for (let i = 0; i < ROUNDS; i++) {
      const p = PLATES[i % 2];
      l.update(DT, true, START.x, START.z, true);
      l.update(DT, true, p.x, p.z, true);
      l.update(DT, true, p.x, p.z, true); // (standing on it is not choosing again)
    }
    expect(l.guesser.past.length).toBe(ROUNDS);
    expect(l.lesson).toBe(3);
  });
  it('comes to the same for two friends, whoever does what and whenever they hear of it', () => {
    const a = new Islet(),
      b = new Islet();
    a.use({ kind: 'tile', i: 3 });
    b.use({ kind: 'tile', i: 9 });
    a.merge(b.marks), b.merge(a.marks);
    expect(a.marks).toEqual(b.marks);
    a.use({ kind: 'wipe', i: 0 }), b.use({ kind: 'wipe', i: 0 });
    a.merge(b.marks), b.merge(a.marks);
    expect(a.marks).toEqual(b.marks);
    expect([a.lamp(3), a.lamp(9)]).toEqual([0, 0]);
    a.merge(Array(ISLET_MARKS).fill(NaN)), a.merge([1, 2]), a.merge(Array(ISLET_MARKS).fill(2));
    expect(a.lesson, 'nonsense from outside teaches nothing').toBe(0);
  });
  it('is kept; and from a friend’s world only what was learnt comes home', () => {
    const m = new Map<string, string>(),
      store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) },
      l = new Islet();
    l.use({ kind: 'tile', i: 5 });
    l.finish();
    l.save(store, true);
    const home = new Islet();
    home.load(store);
    expect([home.lesson, home.lamp(5), home.neurons]).toEqual([3, 0, 1]);
    l.save(store);
    home.load(store);
    expect([home.lamp(5), home.neurons]).toEqual([1, 5]);
    m.set('cod.islet', '{oops');
    expect(() => new Islet().load(store)).not.toThrow();
  });
});
