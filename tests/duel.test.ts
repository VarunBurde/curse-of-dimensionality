import { describe, expect, it } from 'vitest';
import { Bot, CHAKRA, Duel, DUEL_HP, READY, SUBS, WINS, WEAPONS, idleDuel, rackAt } from '../src/core/roads/Duel';

const seeded = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const still = () => [idleDuel(), idleDuel()];
function settle(d: Duel): void {
  for (let i = 0; i < 60 * READY + 70; i++) d.tick(1 / 60, still()); // countdown and spawn shield
}

describe('Duel', () => {
  it('picks up a rack weapon by walking over it, and racks restock', () => {
    const d = new Duel(seeded());
    d.ready = 0;
    const w = d.racks[0];
    Object.assign(d.fighters[0], rackAt(0));
    d.tick(1 / 60, still());
    expect(d.fighters[0].weapon).toBe(w);
    expect(d.fighters[0].uses).toBe(WEAPONS[w].uses);
    expect(d.racks[0]).toBe(0);
    Object.assign(d.fighters[0], { x: 0, z: 0 });
    for (let i = 0; i < 60 * 8; i++) d.tick(1 / 60, still());
    expect(d.racks.every((r) => r > 0)).toBe(true);
  });

  it('rewinds the target by the attacker lag for melee hits', () => {
    const run = (lag: number) => {
      const d = new Duel(seeded());
      settle(d);
      const [a, b] = d.fighters;
      Object.assign(a, { x: 0, z: 0, weapon: 1, uses: 5 });
      Object.assign(b, { x: 0, z: 1.5 });
      for (let i = 0; i < 10; i++) d.tick(1 / 60, still()); // history: b was close
      b.z = 5; // now out of reach
      d.tick(1 / 60, [{ ...idleDuel(), attack: true, lag }, idleDuel()]);
      return b.health;
    };
    expect(run(0)).toBe(DUEL_HP);
    expect(run(0.1)).toBe(DUEL_HP - WEAPONS[1].damage);
  });

  it('scores a knockout, resets the round and ends the match', () => {
    const d = new Duel(seeded());
    for (let r = 0; r < WINS; r++) {
      d.ready = 0;
      d.fighters[1].health = 0;
      d.tick(1 / 60, still());
      for (let i = 0; i < 400; i++) d.tick(1 / 60, still());
    }
    expect(d.score).toEqual([WINS, 0]);
    expect(d.winner).toBe(0);
  });

  it('round-trips through pack and rejects malformed data', () => {
    const d = new Duel(seeded());
    d.fighters[0].cd[4] = 3;
    d.shots.push({ x: 1, z: 2, dx: 3, dz: 4, life: 1, owner: 1, weapon: 5 });
    const copy = new Duel(seeded(3));
    expect(copy.unpack(d.pack())).toBe(true);
    expect(copy.pack()).toEqual(d.pack());
    expect(copy.unpack([1, 2, 3])).toBe(false);
    expect(copy.unpack([...d.pack(), 9])).toBe(false);
  });

  it('guard blocks a frontal blow, substitution escapes, the ultimate needs full chakra', () => {
    const d = new Duel(seeded());
    settle(d);
    const [a, b] = d.fighters;
    Object.assign(a, { x: 0, z: 0, weapon: 1, uses: 5 });
    Object.assign(b, { x: 0, z: 1.5, face: Math.PI }); // facing the attacker
    d.tick(1 / 60, [idleDuel(), { ...idleDuel(), guard: true }]);
    d.tick(1 / 60, [{ ...idleDuel(), attack: true }, { ...idleDuel(), guard: true }]);
    expect(b.health).toBe(DUEL_HP);
    for (let i = 0; i < 40; i++) d.tick(1 / 60, still());
    d.tick(1 / 60, [{ ...idleDuel(), attack: true }, idleDuel()]);
    expect(b.health).toBe(DUEL_HP - WEAPONS[1].damage);
    expect(b.stun).toBeGreaterThan(0);
    d.tick(1 / 60, [idleDuel(), { ...idleDuel(), dodge: true }]);
    expect(b.subs).toBeLessThan(SUBS);
    expect(b.stun).toBe(0);
    expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeCloseTo(1.7, 0);
    for (let i = 0; i < 70; i++) d.tick(1 / 60, still());
    a.chakra = CHAKRA - 1;
    d.tick(1 / 60, [{ ...idleDuel(), ult: true }, idleDuel()]);
    expect(a.ult).toBe(0);
    a.chakra = CHAKRA;
    const hp = b.health;
    d.tick(1 / 60, [{ ...idleDuel(), ult: true }, idleDuel()]);
    expect(a.ult).toBeGreaterThan(0);
    expect(b.health).toBe(hp - 6);
  });

  it('harder bots beat easier ones', () => {
    const wins = [0, 0];
    for (let m = 0; m < 6; m++) {
      const rng = seeded(11 + m);
      const d = new Duel(rng);
      const bots = [new Bot(0), new Bot(2)];
      for (let i = 0; i < 60 * 900 && d.winner < 0; i++) d.tick(1 / 60, [bots[0].decide(d, 0, 1 / 60, rng), bots[1].decide(d, 1, 1 / 60, rng)]);
      expect(d.winner).toBeGreaterThanOrEqual(0);
      wins[d.winner]++;
    }
    expect(wins[1]).toBeGreaterThan(wins[0]);
  });
});
