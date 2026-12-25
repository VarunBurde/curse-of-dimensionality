import { describe, expect, it } from 'vitest';
import type { SharedField } from '../src/core/types';
import type { Foe, Target } from '../src/core/world/Camps';
import { Explorer, still } from '../src/core/world/Explorer';
import { ground } from '../src/core/world/Land';
import { HERDS, Quarry, SORTS, TAKE } from '../src/core/world/Quarry';
import { Realm } from '../src/core/world/Realm';
import { ALLY } from '../src/core/world/Towns';
import { WITH_FRIENDS, WYRMS } from '../src/core/world/Wyrms';
import { SharedWorld } from '../src/net/SharedWorld';

const DT = 1 / 20;
const lairOf = (r: Realm, i = 0): Foe => r.camps.foes.filter((f) => f.kind === 8)[i];

/** One friend's copy of the world, and the fields WorldRun shares of it. */
class Friend {
  realm = new Realm();
  net = new SharedWorld();
  x = 0;
  z = 0;
  down = false;
  told: string[] = [];
  constructor(readonly slot: number, at: { x: number; z: number }) {
    [this.x, this.z] = [at.x, at.z];
    const r = this.realm,
      host = (key: string, get: () => number[], hear: (v: number[]) => void): SharedField => ({ key, kind: 'host', get, set: (v) => void (slot && hear(v as number[])) });
    this.net.bind(1, [
      { key: 'marks', kind: 'max', get: () => r.marks.slice(), set: (v) => r.merge(v as number[]) },
      host('foes', () => r.camps.report(), (v) => r.camps.hear(v)),
      host('game', () => r.quarry.report(), (v) => r.quarry.hear(v)),
      ...[0, 1, 2].map((i): SharedField => ({ key: 'blows' + i, kind: 'any', get: () => r.quarry.blows(i), set: (v) => r.quarry.struck(i, v as number[]) })),
    ]);
  }
  get target(): Target {
    return { slot: this.slot, x: this.x, y: ground(this.x, this.z), z: this.z, down: this.down };
  }
}
/** A room with a slow, careless post: every patch 150 to 300 ms late, some never, and all of it from the host every 3 s. */
class Room {
  now = 0;
  loss = 0.15;
  private post: { at: number; run: () => void }[] = [];
  private seed = 7;
  private snap = 0;
  constructor(public all: Friend[]) {}
  private rnd = (): number => (this.seed = (this.seed * 16807) % 2147483647) / 2147483647;
  private send(to: Friend, patch: string, ver: Record<string, number>, fromHost: boolean, late = 0): void {
    if (this.rnd() < this.loss) return;
    this.post.push({ at: this.now + late + 150 + 150 * this.rnd(), run: () => this.all.includes(to) && to.net.applyRemote(JSON.parse(patch), fromHost, !to.slot, this.now, ver) });
  }
  run(secs: number, each?: () => void): this {
    for (let t = 0; t < secs; t += DT) {
      this.now += DT * 1000;
      const due = this.post.filter((p) => p.at <= this.now);
      this.post = this.post.filter((p) => p.at > this.now);
      for (const p of due) p.run();
      each?.();
      const who = this.all.map((f) => f.target);
      for (const f of this.all) {
        f.realm.update(DT);
        f.realm.camps.update(DT, who, !f.slot);
        f.realm.quarry.update(DT, who.map((w) => ({ ...w, speed: 0 })), !f.slot);
        f.told.push(...f.realm.told.splice(0).map((o) => o.kind));
      }
      const full = this.now - this.snap > 3000;
      if (full) this.snap = this.now;
      for (const f of this.all) {
        const p = f.net.collectLocal(!f.slot, this.now),
          all = full && !f.slot ? f.net.snapshot() : null;
        for (const q of [p, all]) if (q) for (const to of this.all) if (to !== f) this.send(to, JSON.stringify(q), f.net.versionsOf(q), !f.slot, f.slot && to.slot ? 200 : 0);
      }
    }
    return this;
  }
}
const three = (at: { x: number; z: number }): [Friend, Friend, Friend, Room] => {
  const [a, b, c] = [0, 1, 2].map((i) => new Friend(i, { x: at.x + 6 * Math.cos(i * 2.1), z: at.z + 6 * Math.sin(i * 2.1) }));
  return [a, b, c, new Room([a, b, c])];
};

describe('three friends and one wyrm, over a slow and careless line', () => {
  it('two last blows at once beat it once, and everyone hears its word once', () => {
    const [a, b, c, room] = three(WYRMS[0]);
    c.x += 300;
    room.run(2);
    for (const f of [a, b]) f.realm.wound(lairOf(f.realm).id, f.slot, 999);
    room.run(8);
    for (const f of [a, b, c]) expect([f.realm.ally(0), f.told.filter((k) => k === 'ally').length, lairOf(f.realm).down > 0], `friend ${f.slot}`).toEqual([true, 1, true]);
  });
  it('a guest’s last blow reaches the host even if its message was lost', () => {
    const [a, b, , room] = three(WYRMS[0]);
    room.run(2);
    room.loss = 1;
    b.realm.wound(lairOf(b.realm).id, 1, 999);
    room.run(1);
    room.loss = 0;
    room.run(5);
    expect([a.realm.ally(0), b.realm.ally(0)]).toEqual([true, true]);
  });
  it('goes for whoever is on their feet and in reach, and everyone is told whom', () => {
    const [a, b, c, room] = three(WYRMS[0]);
    room.loss = 0;
    const f = lairOf(a.realm),
      stand = (who: Friend, d: number) => ([who.x, who.z] = [f.x + d, f.z]);
    room.run(5, () => (stand(a, 90), stand(b, 3), stand(c, 90)));
    expect([a, b, c].map((o) => lairOf(o.realm).at)).toEqual([1, 1, 1]);
    b.down = true;
    room.run(5, () => (stand(a, 90), stand(b, 3), stand(c, 5)));
    expect([a, b, c].map((o) => lairOf(o.realm).at)).toEqual([2, 2, 2]);
  });
  it('one who comes late finds it as hurt as it is, and whoever carries on finishes it', () => {
    const [a, b, , room] = three(WYRMS[0]);
    room.all = [a, b];
    room.run(1);
    a.realm.wound(lairOf(a.realm).id, 0, 40);
    b.realm.wound(lairOf(b.realm).id, 1, 30);
    room.run(4);
    const c = new Friend(2, a);
    room.all.push(c);
    room.run(7);
    // (the harder hitter's harm in full, the other's in part)
    const left = [a, b, c].map((o) => o.realm.camps.hp(lairOf(o.realm)));
    expect(left).toEqual([WYRMS[0].hp - 40 - 30 * WITH_FRIENDS, left[0], left[0]]);
    // the host goes: the next one is the first now, with everybody's blows still in it
    b.realm.wound(lairOf(b.realm).id, 0, 999);
    b.realm.camps.update(DT, [{ ...b.target, slot: 0 }], true);
    b.realm.update(DT);
    expect(b.realm.ally(0)).toBe(true);
  });
  it('whoever is left to it alone strikes in full, and nobody who comes or goes gives it strength back', () => {
    const [a, b, , room] = three(WYRMS[1]),
      id = lairOf(a.realm, 1).id;
    room.all = [a, b];
    room.run(2);
    b.realm.wound(id, 1, 60);
    let low = 1e9;
    const watch = () => {
      const hp = a.realm.camps.hp(a.realm.camps.foes[id]);
      expect(hp).toBeLessThanOrEqual(low);
      low = hp;
    };
    room.run(3, watch);
    room.all = [a];
    room.run(1, watch);
    const was = low;
    a.realm.wound(id, 0, 10);
    room.run(0.5, watch);
    expect(was - low).toBe(10);
    room.all.push(b);
    room.run(12, watch);
    expect(b.realm.camps.hp(b.realm.camps.foes[id])).toBe(low);
  });
  it('left alone it sleeps off everybody’s blows, and the next to come strikes in full', () => {
    const r = new Realm(),
      f = lairOf(r, 0);
    r.wound(f.id, 0, 60);
    r.wound(f.id, 1, 20);
    for (let t = 0; t < 12; t += DT) r.camps.update(DT, [], true);
    expect(r.camps.hp(f)).toBe(WYRMS[0].hp);
    r.wound(f.id, 1, 10);
    expect(r.camps.hp(f)).toBe(WYRMS[0].hp - 10);
  });
  it('a blow with no such number is not believed', () => {
    const r = new Realm(),
      f = lairOf(r);
    for (const blow of [-1, 1.5, 1e300, NaN]) {
      r.camps.hear([f.id, f.x, f.z, 0, 2, 0.1, blow, 0]);
      expect(() => (r.camps.lands(f, f.x, 0, f.z), r.camps.update(DT, [], true)), String(blow)).not.toThrow();
      expect(['cut', 'sweep', 'slam', 'wave', 'leap', 'arrow'], String(blow)).toContain(r.camps.shape(f));
    }
    r.camps.hear([f.id, 1e30, f.z, 0, 2, 0.1, 1, 0]);
    expect(Math.abs(f.x)).toBeLessThan(1e4);
  });
});

describe('a part for each friend against a wyrm', () => {
  /** Whom it looks at, blow by blow, with friends standing this far from it. */
  const eyes = (blows: number, ...far: number[]): number[] => {
    const r = new Realm(),
      f = lairOf(r),
      out: number[] = [];
    let last = f.blow;
    for (let t = 0; t < 200 && out.length < blows; t += 1 / 30) {
      r.camps.update(1 / 30, far.map((d, slot) => ({ slot, x: f.hx + d * Math.cos(slot * 2), y: ground(f.x, f.z), z: f.hz + d * Math.sin(slot * 2), down: false })), true);
      if (f.blow > last && f.state === 'strike') out.push(f.at);
      last = f.blow;
    }
    return out;
  };
  it('it looks at one friend for a round of its blows, then at the next, however they stand', () => {
    for (const far of [[3, 3, 3], [2, 5, 9]]) {
      const at = eyes(18, ...far);
      expect(new Set(at), String(far)).toEqual(new Set([0, 1, 2]));
      let turns = 0;
      at.forEach((s, i) => (turns += +(i > 0 && s !== at[i - 1])));
      expect(turns, String(far)).toBeLessThanOrEqual(4);
    }
    expect(new Set(eyes(12, 3))).toEqual(new Set([0]));
  });
});

describe('friends hunting together', () => {
  const boar = HERDS.findIndex((h) => h.sort === 1),
    beast = (q: Quarry) => q.beasts.find((b) => b.herd === boar)!;
  it('one boar, three hunters, one share each', () => {
    const [a, b, c, room] = three(HERDS[boar]);
    room.run(1);
    for (const f of [a, b, c]) f.realm.quarry.strike(beast(f.realm.quarry), f.slot, 3);
    room.run(8);
    for (const f of [a, b, c]) {
      const q = f.realm.quarry,
        d = beast(q);
      expect(d.mood, `friend ${f.slot}`).toBe('dead');
      expect(q.lying(d.x, ground(d.x, d.z), d.z)).toBe(d);
      q.take(d);
      expect(q.lying(d.x, ground(d.x, d.z), d.z)).toBe(null);
    }
    room.run(4);
    for (const f of [a, b, c]) expect(f.realm.quarry.mine(beast(f.realm.quarry))).toBe(false);
  });
  it('one who comes back, or comes late, can still finish what is hurt', () => {
    const [a, b, , room] = three(HERDS[boar]);
    room.all = [a, b];
    room.run(1);
    b.realm.quarry.strike(beast(b.realm.quarry), 1, 5);
    room.run(3);
    room.all = [a];
    room.run(1);
    const back = new Friend(1, b);
    room.all.push(back);
    room.run(7);
    const q = back.realm.quarry;
    expect(beast(q).hp).toBe(SORTS[1].hp - 5);
    q.strike(beast(q), 1, 1);
    expect(beast(q).hp).toBe(SORTS[1].hp - 6);
    q.strike(beast(q), 1, 9);
    room.run(6);
    expect(beast(a.realm.quarry).mood).toBe('dead');
  });
  it('hurt never heals because one friend’s part in it has not been heard of yet', () => {
    const q = new Quarry(() => []),
      b = beast(q);
    q.hear([b.id, 0, b.x, b.z, 0, 1, 0, 2]);
    q.strike(b, 1, 1);
    expect(b.hp).toBeLessThanOrEqual(2);
  });
  it('what lay there before you came has been shared out already: nobody rejoins for a second helping', () => {
    const [a, b, , room] = three(HERDS[boar]);
    room.all = [a, b];
    room.loss = 0;
    room.run(5);
    a.realm.quarry.strike(beast(a.realm.quarry), 0, 99);
    room.run(3);
    expect(b.realm.quarry.mine(beast(b.realm.quarry))).toBe(true);
    const back = new Friend(1, b);
    room.all = [a, back];
    room.run(5);
    const d = beast(back.realm.quarry);
    expect([d.mood, back.realm.quarry.lying(d.x, ground(d.x, d.z), d.z)]).toEqual(['dead', null]);
    expect(TAKE).toBeGreaterThan(0);
  });
  it('a herd that has stopped to graze stands still for everyone', () => {
    const at = HERDS.find((h) => h.sort === 0)!,
      [a, b, , room] = three(at);
    room.all = [a, b];
    room.loss = 0;
    [a.x, b.x] = [at.x + 40, at.x + 42];
    let worst = 0;
    room.run(30, () => {
      if (room.now < 5000) return;
      a.realm.quarry.beasts.forEach((o, i) => o.herd === HERDS.indexOf(at) && (worst = Math.max(worst, Math.hypot(o.x - b.realm.quarry.beasts[i].x, o.z - b.realm.quarry.beasts[i].z))));
    });
    expect(worst).toBeLessThan(1.2);
  });
  it('nonsense about the game changes nothing and stops nothing', () => {
    const q = new Quarry(() => []),
      b = beast(q),
      x = b.x;
    for (const v of [[b.id, 0.5, x, b.z, 0, 0, 0, 8], [b.id, 1e300, x, b.z, 0, 0, 0, 8], [b.id, 0, 1e30, b.z, 0, 0, 0, 8], [b.id, -1, x, b.z, 0, 0, 0, 8], [b.id, 0, x, b.z, 0, 77, 0, 8], [1e9, 0, x, b.z, 0, 0, 0, 8], [1]]) q.hear(v);
    expect([b.life, b.x, b.mood]).toEqual([0, x, 'graze']);
    q.struck(1, [b.id, 1, 5]);
    q.struck(7, [b.id, 0, 5]);
    q.struck(1, [b.id, 0, -5]);
    expect(b.hp).toBe(SORTS[1].hp);
  });
});

it('a friend’s wyrm is gone when they get down: nobody finds it standing there unseen', () => {
  const r = new Realm(),
    e = new Explorer(r, 1),
    n = WYRMS.length - 1;
  r.befriend(n);
  e.put(0, ground(0, 60), 60);
  e.left(ALLY + n * 3, { x: 1, z: 60, face: 0 });
  e.left(0, { x: 1, z: 60, face: 2 });
  expect([e.steedNear(), e.steeds[0].face]).toEqual([0, 2]);
  e.steeds[0].x = 500;
  expect(e.steedNear()).toBe(-1);
  e.update(1 / 60, { ...still(), ride: true });
  expect(e.mode).not.toBe('ride');
});
