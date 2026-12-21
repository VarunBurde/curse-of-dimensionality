import { describe, expect, it } from 'vitest';
import { ROADS } from '../src/core/roads/Atlas';
import { Crossing } from '../src/core/roads/Crossing';
import { RoadJournal } from '../src/core/roads/RoadJournal';
import { idleOrders, MAX_HP, Temple, WAVE_COUNT } from '../src/core/roads/Temple';

describe('The Bell Roads', () => {
  it('gives each dimension a power, three stages and a distinct spell', () => {
    expect(ROADS).toHaveLength(12);
    expect(new Set(ROADS.flatMap((r) => r.names)).size).toBe(36);
    expect(new Set(ROADS.map((r) => r.spell)).size).toBe(12);
    expect(new Set(ROADS.map((r) => r.power)).size).toBe(12);
  });

  for (let dim = 0; dim < 12; dim++) {
    if (dim === 3) continue;
    it(`walks all three ${dim}D routes using the same movement and hints as the player`, () => {
      const maps = new Set<string>();
      let moves = 0,
        powers = 0;
      for (let leg = 0; leg < 3; leg++) {
        let m = new Crossing(dim, leg);
        maps.add(JSON.stringify(m.floor));
        let stops = 0;
        for (; stops < 10 && !m.complete; stops++) {
          const path = m.route();
          expect(path.length).toBeGreaterThan(0);
          moves += path.length;
          for (const a of path) {
            if (a >= 4) powers++;
            expect(m.move(a)).toBe(true);
          }
          const restored = new Crossing(dim, leg, m.state);
          expect(restored.state).toEqual(m.state);
          m = restored;
        }
        expect(stops).toBe([5, 7, 6][leg]);
        expect(m.complete).toBe(true);
        expect(m.state.lit).toBe(m.full);
        expect(m.state.cargo).toBe(-1);
      }
      expect(maps.size).toBe(3);
      expect(moves).toBeGreaterThan(100);
      expect(powers).toBeGreaterThan(0);
    });
  }

  it('combines different lights in a room, and cancels a duplicate passenger', () => {
    const m = new Crossing(7, 1);
    for (const d of m.route()) m.move(d);
    expect(m.state.cargo).toBeGreaterThanOrEqual(0);
    const flag = 1 << m.state.cargo;
    m.share(flag);
    expect(m.state.cargo).toBe(-1);
    const another = flag === 1 ? 2 : 1;
    m.share(another);
    m.share(0);
    m.undo(true);
    expect(m.state.lit).toBe(flag | another);
    expect(m.state.at).toBe(m.start);
  });

  it('keeps road saves independent and unlocks powers across reloads', () => {
    let value = 'bad data';
    const storage = {
      getItem: () => value,
      setItem: (_k: string, v: string) => {
        value = v;
      },
      removeItem: () => {},
    };
    const j = new RoadJournal(storage);
    const m = new Crossing(1, 0);
    const first = { dim: 1, leg: 0, campaign: true, wave: 0, walk: { ...m.state } };
    j.write(first);
    j.write({ dim: 3, leg: 1, campaign: false, wave: 2 });
    const loaded = new RoadJournal(storage);
    expect(loaded.read(1, 0)).toEqual(first);
    expect(loaded.latest?.wave).toBe(2);
    expect(loaded.spells()).toEqual([3]);
    loaded.finish(1, 0);
    expect(new RoadJournal(storage).spells()).toEqual([1, 3]);
    expect(new RoadJournal(storage).read(1, 0)).toBeUndefined();
    expect(new RoadJournal(null).spells()).toEqual([3]);
  });
});

describe('Road rewards', () => {
  it('keeps the first light as a valid waypoint on later maps, including across reloads', () => {
    let value = '';
    const storage = {
      getItem: () => value,
      setItem: (_k: string, v: string) => {
        value = v;
      },
      removeItem: () => {},
    };
    for (let dim = 0; dim < 12; dim++) {
      if (dim === 3) continue;
      const road = new Crossing(dim, 0);
      for (const a of road.route()) road.move(a);
      const tile = road.state.at;
      expect(road.state.first).toBeGreaterThanOrEqual(0);
      const j = new RoadJournal(storage);
      j.write({ dim, leg: 0, campaign: true, wave: 0, walk: road.state });
      j.finish(dim, 0, road.state.first);
      const restored = new RoadJournal(storage);
      expect(restored.latest?.leg).toBe(1);
      expect(road.anchor).toBe(road.lights[road.state.first]);
      if (dim !== 6) expect(tile).toBe(road.anchor);
      for (const leg of [1, 2]) {
        const next = new Crossing(dim, leg, undefined, restored.anchor(dim));
        expect(next.warp()).toBe(true);
        expect(next.state.at).toBe(next.anchor);
        expect(next.solid(next.anchor)).toBe(true);
        expect(next.route().length).toBeGreaterThan(0);
        next.undo();
        expect(next.state.at).toBe(next.start);
      }
      restored.write({ dim, leg: 2, campaign: true, wave: 0 });
      restored.finish(dim, 2);
      expect(new RoadJournal(storage).latest?.finished).toBe(true);
      restored.forgetLatest();
      expect(new RoadJournal(storage).latest).toBeUndefined();
    }
  });

  it('keeps guest spell rewards separate from their saved solo position', () => {
    const j = new RoadJournal(null);
    j.write({ dim: 1, leg: 0, campaign: true, wave: 0, walk: new Crossing(1, 0).state });
    j.finish(1, 0, 2, true);
    expect(j.latest?.leg).toBe(0);
    expect(j.spells()).toEqual([1, 3]);
    expect(j.read(1, 0)?.walk?.lit).toBe(0);
  });

  it('casts each dimension’s spell and respects the shared recharge', () => {
    for (let spell = 0; spell < 12; spell++) {
      const t = new Temple(1),
        p = t.fighters[0]!;
      p.health = 3;
      t.lamp = 5;
      t.enemies[0].z = 1;
      t.shots.push({ x: 6, z: 0, dx: 0, dz: 1, friendly: 0, life: 2 });
      const order = { ...idleOrders(), cast: true, spell };
      t.tick(0.01, [order]);
      expect(p.spell).toBe(spell);
      expect(p.cooldown).toBe(10);
      if (spell === 0) expect(t.enemies[0].z).toBeLessThan(0);
      if (spell === 1) expect(t.enemies.every((e) => e.bound > 0)).toBe(true);
      if (spell === 2) expect(t.enemies.every((e) => e.health < e.max)).toBe(true);
      if (spell === 3) expect(t.enemies.length).toBeLessThan(4);
      if (spell === 4) expect(p.flash).toBeGreaterThan(4);
      if (spell === 5) {
        expect(p.health).toBe(6);
        expect(t.shots).toHaveLength(0);
      }
      if (spell === 6) expect(p.decoy).toBeGreaterThan(5);
      if (spell === 7) expect(t.enemies.every((e) => Math.hypot(e.x, e.z) < 2)).toBe(true);
      if (spell === 8) expect(p.ward).toBe(4);
      if (spell === 9) expect(t.slow).toBeGreaterThan(0);
      if (spell === 10) {
        expect(p.health).toBe(MAX_HP);
        expect(t.lamp).toBe(9);
      }
      if (spell === 11) expect(t.enemies).toHaveLength(0);
      t.tick(0.01, [{ ...order, spell: (spell + 1) % 12 }]);
      expect(p.spell).toBe(spell);
    }
  });
});

describe('Temple combat', () => {
  it('hits at the reflection and respects recovery time', () => {
    const t = new Temple(0);
    const hero = t.fighters[0]!,
      e = t.enemies[0];
    hero.z = 7;
    const hit = { ...idleOrders(), attack: true };
    t.tick(0.016, [hit]);
    expect(e.health).toBe(e.max - 1);
    t.tick(0.016, [hit]);
    expect(e.health).toBe(e.max - 1);
  });

  it('telegraphs a guard attack and allows a dodge', () => {
    for (const dodge of [false, true]) {
      const t = new Temple(0),
        p = t.fighters[0]!,
        e = t.enemies[0];
      e.x = p.x;
      e.z = p.z + 1;
      e.wait = 0;
      t.tick(0.01, [idleOrders()]);
      expect(e.wind).toBeGreaterThan(0.5);
      expect(p.health).toBe(MAX_HP);
      for (let i = 0; i < 80; i++) t.tick(0.01, [{ ...idleOrders(), dodge: dodge && i === 60 }]);
      expect(p.health).toBe(dodge ? MAX_HP : MAX_HP - 1);
    }
  });

  it('distinguishes lamp defeat from hero defeat and restarts at this wave', () => {
    const t = new Temple(1, 3);
    const p = t.fighters[0]!;
    p.z = 8;
    t.lamp = 1;
    const guard = t.enemies.find((e) => e.kind === 0)!;
    guard.wind = 0.01;
    guard.aimX = guard.aimZ = 0;
    t.tick(0.016, [idleOrders()]);
    expect(t.lost).toBe(true);
    expect(p.health).toBe(MAX_HP);
    const retry = new Temple(1, t.wave);
    expect(retry.wave).toBe(3);
    expect(retry.lost).toBe(false);
    expect(retry.lamp).toBeGreaterThan(1);
  });

  it('shares attacks, health and shots with late joiners', () => {
    const t = new Temple(2, 3);
    const actions = [idleOrders(), { ...idleOrders(), x: 1, attack: true }, idleOrders()];
    for (let i = 0; i < 175; i++) t.tick(0.016, actions);
    expect(t.shots.length).toBeGreaterThan(0);
    const guest = new Temple(2);
    guest.unpack(t.pack());
    expect(guest.pack()).toEqual(t.pack());
    expect(guest.fighters[1]!.x).toBeGreaterThan(1);
    expect(guest.enemies.some((e) => e.kind === 2)).toBe(true);
    guest.unpack([1, 2, 3]);
    expect(guest.pack()).toEqual(t.pack());
  });

  it('wins every battle with movement, attacks, dodging and only the starting spell', () => {
    for (let leg = 0; leg < 3; leg++) {
      const t = new Temple(leg);
      for (let i = 0; i < 60 * 120 && !t.lost && !t.won; i++) {
        const o = idleOrders(),
          p = t.fighters[0]!;
        o.attack = true;
        let nearest = Infinity;
        for (const e of t.enemies) {
          const dx = e.x - p.x,
            dz = e.z - p.z;
          const distance = Math.hypot(dx, dz);
          if (distance < nearest) {
            nearest = distance;
            o.x = distance > 1.5 && Math.abs(dx) > 0.48 ? Math.sign(dx) : 0;
            o.z = distance > 1.5 && Math.abs(dz) > 0.48 ? Math.sign(dz) : 0;
          }
          if (distance < 4.7 && e.health >= 4) o.cast = true;
          if (e.wind > 0 && e.wind < 0.27 && distance < 3.1) o.dodge = true;
        }
        t.tick(1 / 60, [o]);
      }
      expect(t.won, ROADS[3].names[leg]).toBe(true);
      expect(t.kills).toBeGreaterThan(15);
    }
  });

  it('ends each battle after its final rally and pauses after defeat', () => {
    for (let leg = 0; leg < 3; leg++) {
      const t = new Temple(leg);
      for (let wave = 0; wave < WAVE_COUNT[leg]; wave++) {
        expect(t.wave).toBe(wave);
        expect(t.enemies.length).toBeGreaterThan(0);
        for (const enemy of t.enemies) enemy.health = 0;
        for (let i = 0; i < 160; i++) t.tick(1 / 60, [idleOrders()]);
      }
      expect(t.won).toBe(true);
      expect(t.lost).toBe(false);
      const lost = new Temple(leg);
      for (let i = 0; i < 1800; i++) lost.tick(1 / 60, [idleOrders()]);
      expect(lost.lost).toBe(true);
      const snapshot = lost.pack();
      lost.tick(1 / 60, [idleOrders()]);
      expect(lost.pack()).toEqual(snapshot);
    }
  });
});
