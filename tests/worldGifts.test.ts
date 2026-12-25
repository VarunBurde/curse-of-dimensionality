import { describe, expect, it } from 'vitest';
import { ARMS, BELT, FAMILIES, armsOf, TUNES, deedOf, hasArm, hasTune, noteAt } from '../src/core/world/Arms';
import { CAMPS, TENTS } from '../src/core/world/Camps';
import { CHAMPIONS, DEEDS, RIDDLES, Deer, truth } from '../src/core/world/Deeds';
import { DeedRun, prize } from '../src/core/world/DeedRun';
import { Explorer, still, type Wish } from '../src/core/world/Explorer';
import { Fight } from '../src/core/world/Fight';
import { GIFTS, Gifts, REACHES, TOWN_GIFT } from '../src/core/world/Gifts';
import { ASCENT_SITES, SEA, ground, TOWNS } from '../src/core/world/Land';
import { Realm } from '../src/core/world/Realm';
import { BEATS } from '../src/core/world/Journey';
import { QUESTS } from '../src/core/world/Towns';
import { BIKE, HOUSES } from '../src/core/world/Towns';

const DT = 1 / 60;
class One {
  me: Explorer;
  fight: Fight;
  gifts: Gifts;
  deed: DeedRun;
  tune = -1;
  constructor(readonly r = new Realm(), slot = 0) {
    this.me = new Explorer(r, slot);
    this.fight = new Fight(r, this.me);
    this.gifts = new Gifts(r, this.me, this.fight);
    this.deed = new DeedRun(r, this.me, this.fight);
  }
  at(x: number, z: number, y = ground(x, z)): this {
    this.me.put(x, y, z);
    return this;
  }
  run(secs: number, w: Partial<Wish> = {}, strike = false, foes = true): this {
    for (let t = 0; t < secs; t += DT) {
      this.r.update(DT);
      this.fight.update(DT, { x: w.x ?? 0, z: w.z ?? 0, strike, dodge: false, aim: w.aim });
      this.me.update(DT, { ...still(), ...w });
      this.gifts.update(DT);
      this.deed.update(DT, this.tune);
      if (foes) this.r.camps.update(DT, [{ slot: this.me.slot, x: this.me.x, y: this.me.y, z: this.me.z, down: this.fight.down > 0, hidden: this.me.mode === 'flat' || this.me.veil > 0, small: this.me.small }], true);
      for (const t of this.r.told.splice(0)) if (t.kind === 'cast') (this.r.camps.cast(t.power, this.me.x, this.me.z, REACHES[t.power]), this.gifts.heard(t.who, t.power, this.me.x, this.me.z));
    }
    return this;
  }
  give(g: number): this {
    if (g < 12) this.r.light(g);
    else if (g >= TOWN_GIFT) while (!this.gifts.has(g)) this.r.nextBeat();
    else (this.r.beginDeed((g - 12) * 4), this.r.winDeed());
    this.gifts.picked = g;
    return this;
  }
}
const ahead = { x: 1, y: -0.05, z: 0 };

describe('quests', () => {
  it('every dimension has two powers and three weapons, all of different kinds, each with its own quest', () => {
    expect(DEEDS.length).toBe(48);
    expect(ARMS.length).toBe(37);
    expect(GIFTS.length).toBe(24 + 8); // (and one from each town)
    for (let d = 0; d < 12; d++) {
      const mine = DEEDS.filter((q) => q.dim === d);
      expect(new Set(mine.map((q) => q.kind)).size, `${d}D`).toBe(4);
      expect(new Set(ARMS.filter((a) => a.dim === d).map((a) => a.family)).size, `${d}D`).toBe(3);
    }
    expect(new Set(ARMS.map((a) => a.name)).size).toBe(37);
    for (let a = 1; a < 37; a++) expect(prize(deedOf(a))).toEqual({ arm: a });
    for (const q of DEEDS) if (q.kind === 'riddle') expect(RIDDLES[q.dim]?.length, q.name).toBe(3);
  });
  it.each(DEEDS.map((q, i) => [i, q.dim, q.kind, q.name] as const))('%i: %iD %s, “%s” can be begun and won', (i, dim, kind) => {
    const p = new One(),
      q = DEEDS[i];
    for (let d = 0; d < 12; d++) p.r.light(d);
    p.at(q.x + 1, q.z).run(0.1);
    expect(p.deed.near()).toBe(i);
    p.r.beginDeed(i);
    p.run(0.05);
    expect(p.r.deed).toBe(i);
    if (kind === 'champion') {
      const f = p.r.camps.foes.find((q) => q.camp === CAMPS.length + CHAMPIONS.findIndex((c) => c.deed === i))!;
      expect(f.down).toBe(0);
      p.r.wound(f.id, 0, 99);
    } else if (kind === 'chase') {
      // running straight at her, she is off; kept at it, she tires and is caught
      let fast = 0,
        secs = 0;
      p.at(q.x, q.z);
      const d = () => p.deed.quarry!;
      for (; secs < 90 && p.r.deed === i; secs += 0.05) {
        const { x, z } = d(),
          l = Math.hypot(x - p.me.x, z - p.me.z) || 1;
        p.at(p.me.x + ((x - p.me.x) / l) * 7.2 * 0.05, p.me.z + ((z - p.me.z) / l) * 7.2 * 0.05).run(0.05);
        if (p.r.deed === i) fast = Math.max(fast, Math.hypot(d().x - x, d().z - z) / 0.05);
      }
      expect(fast).toBeGreaterThan(9);
      expect(secs).toBeGreaterThan(8);
      expect(secs).toBeLessThan(75);
    } else if (kind === 'riddle') {
      for (let n = 0; n < 3; n++) {
        const wrong = q.spots[(truth(i, n) + 1) % 3],
          right = q.spots[truth(i, n)];
        const { answers } = p.deed.question()!;
        expect(answers[truth(i, n)]).toBe(RIDDLES[dim][n][1]);
        p.at(wrong.x, wrong.z);
        expect(p.deed.answer()).toBe(0);
        p.at(right.x, right.z);
        expect(p.deed.answer()).toBe(-1);
        p.run(2.6);
        expect(p.deed.answer()).toBe(1);
      }
    } else {
      for (let n = 0; n < q.spots.length; n++) {
        // the first ring may stand close enough to the stone to be taken on starting
        if (p.r.deed < 0) break;
        const s = q.spots[kind === 'rings' ? p.deed.next() : n];
        if (kind === 'song') p.tune = 0;
        if (kind === 'targets') {
          p.fight.arm = ARMS.findIndex((a) => FAMILIES[a.family].name === 'Bow');
          p.at(s.x, s.z);
          p.fight.shots.push({ family: 4, dim: 0, x: s.x - 1, y: s.y, z: s.z, vx: 38, vy: 0, vz: 0, t: 0, back: false, hit: new Set() });
          p.run(0.1);
        } else p.at(s.x, s.z, s.y - 0.9).run(kind === 'song' ? 3.7 : 0.03, { cut: false }, false, false);
      }
    }
    p.run(0.1);
    expect(p.r.deedDone(i)).toBe(true);
    expect(p.r.deed).toBe(-1);
    // and it is kept
    const again = new Realm();
    again.load(p.r.save());
    expect([again.deedDone(i), again.deeds]).toEqual([true, 1]);
  });
  it('one that runs out of time is lost, and can be tried again', () => {
    const p = new One(),
      i = DEEDS.findIndex((q) => q.limit);
    p.r.beginDeed(i);
    p.r.givePiece(0);
    p.run(DEEDS[i].limit + 0.5);
    expect(p.r.deed).toBe(-1);
    p.r.beginDeed(i);
    expect([p.r.deed, p.r.hasPiece(0)]).toEqual([i, false]);
  });
  it('is shared: what a friend finds counts, whoever began it', () => {
    const a = new Realm(),
      b = new Realm(),
      i = DEEDS.findIndex((q) => q.kind === 'relics');
    a.beginDeed(i);
    b.merge(a.marks);
    expect(b.deed).toBe(i);
    for (let n = 0; n < 5; n++) (n % 2 ? a : b).givePiece(n);
    a.merge(b.marks);
    b.merge(a.marks);
    new One(b).at(0, 14).run(0.05);
    a.merge(b.marks);
    expect([a.deedDone(i), hasArm(a, 2)]).toEqual([true, i === 1 ? false : hasArm(a, 2)]);
  });
});

describe('arms', () => {
  it.each(FAMILIES.map((f, i) => [f.name, i] as const))('%s fells a doubt that stands before it', (_, family) => {
    const p = new One().at(CAMPS[0].x + 4, CAMPS[0].z);
    p.fight.arm = ARMS.findIndex((a) => a.family === family);
    const f = p.r.camps.foes[0];
    for (let t = 0; t < 12 && !f.down; t += DT) {
      f.x = p.me.x + (family > 3 ? 7 : 2);
      f.z = p.me.z;
      p.me.face = Math.PI / 2;
      p.run(DT, { aim: ahead }, true, false);
      p.r.camps.update(DT, [], false);
    }
    expect(f.down).toBeGreaterThan(0);
  });
  it('a chakra cuts on its way out and again on its way back; a gada’s third blow opens a guard', () => {
    const p = new One().at(95, 45),
      f = p.r.camps.foes[0];
    [f.x, f.z] = [p.me.x + 5, p.me.z];
    p.fight.arm = 3;
    p.run(0.3, { aim: ahead }, true, false);
    p.run(1.6, { aim: ahead }, false, false);
    expect(p.r.harm(f.id)).toBeGreaterThanOrEqual(2);
    expect(p.fight.shots.length).toBe(0);
    const g = new One().at(0, 14),
      c = g.r.camps.foes.find((q) => q.kind === 2)!;
    [c.x, c.z, c.face] = [2, 14, -Math.PI / 2];
    g.fight.arm = 2;
    g.run(1.8, {}, true, false);
    expect(g.r.camps.open(c)).toBe(true);
  });
  it('instruments come with favours done, and friends play from the same notes', () => {
    const r = new Realm();
    expect(TUNES.map((_, i) => hasTune(r, i))).toEqual([true, false, false, false]);
    for (const q of [0, 1, 2, 3]) (r.beginQuest(q), r.endQuest(q));
    expect(TUNES.every((_, i) => hasTune(r, i))).toBe(true);
    for (let t = 0; t < 4; t++) expect(Array.from({ length: 32 }, (_, b) => noteAt(t, b)).some((n) => n > 0)).toBe(true);
  });
});

describe('the four weapons carried', () => {
  it('fill the free places first, then take the place of the one in hand', () => {
    const f = new One().fight;
    expect([f.belt, f.arm]).toEqual([[0], 0]);
    for (const a of [1, 2, 3]) f.take(a);
    expect([f.belt, f.arm]).toEqual([[0, 1, 2, 3], 3]);
    f.take(1); // drawn, not carried twice
    expect([f.belt, f.arm]).toEqual([[0, 1, 2, 3], 1]);
    f.take(9);
    expect([f.belt, f.arm, f.belt.length]).toEqual([[0, 9, 2, 3], 9, BELT]);
  });
  it('are won by the three weapon quests of a dimension', () => {
    for (let d = 0; d < 12; d++) for (const a of armsOf(d)) expect([ARMS[a].dim, DEEDS[deedOf(a)].dim, prize(deedOf(a))]).toEqual([d, d, { arm: a }]);
  });
});

describe('lasting powers', () => {
  it.each(GIFTS.map((g, i) => [i, g.name] as const))('%i, %s, works out in the open and rests afterwards', (i) => {
    const p = new One().at(60, 5).run(3);
    expect(p.gifts.use(ahead)).toBe(false);
    p.give(i);
    if (i === 2) p.at(CAMPS[0].x, CAMPS[0].z);
    if (i === 2) {
      const h = p.r.towns[0];
      p.at(h.x + (h.r || h.hx) + 0.6, h.z);
    }
    expect(p.gifts.use(ahead)).toBe(true);
    p.run(0.05);
    expect(p.gifts.rest[i]).toBeGreaterThan(0);
    if (GIFTS[i].rest > 1) expect(p.gifts.use(ahead)).toBe(false);
  });
  it('do what they say', () => {
    const near = (g: number) => {
      const p = new One().at(CAMPS[0].x, CAMPS[0].z).run(0.6);
      p.give(g).gifts.use(ahead);
      return p.run(0.05);
    };
    expect(near(5).r.camps.foes[0].state).toBe('held');
    expect(near(1).r.camps.foes[0].state).toBe('calm');
    const fold = new One().at(60, 5).give(7);
    fold.gifts.use(ahead);
    expect(fold.me.x).toBeGreaterThan(75);
    const back = new One().at(60, 5).run(5).give(6);
    back.run(1, { x: 1 });
    back.fight.hp = 0;
    back.fight.down = 0.5;
    back.gifts.use(ahead);
    expect([back.fight.down, back.fight.hp > 0, Math.round(back.me.x)]).toEqual([0, true, 60]);
    const veil = near(14);
    veil.run(1);
    expect(veil.r.camps.foes.slice(0, 3).every((f) => f.at < 0)).toBe(true);
    const fall = new One().at(CAMPS[0].x, CAMPS[0].z).run(0.3).give(15);
    fall.gifts.use(ahead);
    fall.run(2);
    expect(fall.r.harm(0) + fall.r.harm(1) + fall.r.harm(2)).toBeGreaterThanOrEqual(4);
  });
  it('4: the astral body flies out through walls while the body sits, opens doubts to a friend, and comes back', () => {
    const p = new One().at(60, 5).give(4),
      fly = (secs: number, w: Partial<Wish>) => {
        for (let t = 0; t < secs; t += DT) p.gifts.drift(DT, { ...still(), ...w });
        return p.run(0.02, {}, false, false);
      };
    p.gifts.use(ahead);
    fly(1, { x: 1 });
    expect([Math.round(p.me.x), p.gifts.spirit!.x > 73]).toEqual([60, true]);
    fly(60, { x: 1 });
    expect(p.gifts.spirit!.x).toBeLessThan(181); // the cord holds
    const foe = p.r.camps.foes[0];
    Object.assign(p.gifts.spirit!, { x: foe.x, y: ground(foe.x, foe.z) + 1, z: foe.z });
    expect(p.r.opened(0)).toBe(false);
    fly(0.05, {});
    expect(p.r.opened(0)).toBe(true);
    p.run(15, {}, false, false);
    expect([p.gifts.spirit, p.gifts.woke]).toEqual([null, 'called']);
    p.gifts.rest[4] = 0;
    p.gifts.use(ahead);
    p.fight.hp--;
    p.fight['calm'] = 0; // (as a blow does)
    p.run(0.05, {}, false, false);
    expect([p.gifts.spirit, p.gifts.woke]).toEqual([null, 'struck']);
  });
  it('are stepped through both ways, past those not yet held', () => {
    const p = new One(),
      at = (step: 1 | -1) => (p.gifts.turn(step), p.gifts.picked);
    expect(at(1)).toBe(-1); // none held yet
    for (const d of [2, 5, 11]) p.r.light(d);
    p.gifts.picked = 2;
    expect([at(1), at(1), at(1), at(-1), at(-1)]).toEqual([5, 11, 2, 11, 5]);
    // with more than four, only the last four taken up
    for (const d of [0, 1, 3]) p.r.light(d);
    for (const g of [0, 1, 2, 3, 5]) p.gifts.take(g);
    expect([at(1), at(1), at(1), at(1)]).toEqual([1, 2, 3, 5]);
  });
  it('stay out of the ascents, where the climb lends its own', () => {
    const p = new One().give(7),
      s = ASCENT_SITES[8];
    p.at(s.x + 5, s.z);
    expect([p.gifts.ready, p.gifts.use(ahead)]).toEqual([-1, false]);
  });
  it('a guest’s power reaches the host, and moves the doubts there', () => {
    const host = new One().at(0, 14),
      guest = new Realm();
    host.r.update(1);
    guest.update(1);
    guest.cast(1, 5);
    host.r.merge(guest.marks);
    host.r.update(DT);
    expect(host.r.told).toContainEqual({ kind: 'cast', who: 1, power: 5 });
  });
});

describe('the motorbike', () => {
  const call = (p: One) => (p.me.callBike(), p);
  it('comes when called, from the ground, the air and the water, and goes fast', () => {
    const p = call(new One().at(60, 5));
    expect([p.me.mode, p.me.steed]).toEqual(['ride', BIKE]);
    p.me.face = Math.PI / 2;
    p.run(2.5, { x: 1 }, false, false);
    expect(p.me.speed).toBeGreaterThan(15);
    const wet = new One().at(10, 180, SEA - 0.95);
    wet.run(0.5, {}, false, false);
    expect(wet.me.mode).toBe('swim');
    call(wet).run(0.5, {}, false, false);
    expect([wet.me.mode, wet.me.y >= SEA - 0.01]).toEqual(['ride', true]);
    const high = call(new One().at(60, 5, 30));
    high.me.grounded = false;
    high.run(0.1, {}, false, false);
    expect(high.me.mode).toBe('ride');
  });
  it('flies where you look, up as well as along, and lands', () => {
    const p = call(new One().at(60, 5)).run(0.2, {}, false, false);
    p.run(DT, { jump: true }, false, false).run(0.3, {}, false, false).run(DT, { jump: true }, false, false);
    expect(p.me.fly).toBe(true);
    const from = p.me.y;
    p.run(2, { x: 1, aim: { x: 0.8, y: 0.6, z: 0 } }, false, false);
    expect(p.me.y - from).toBeGreaterThan(15);
    p.run(8, { sink: true }, false, false);
    expect([p.me.fly, p.me.grounded]).toEqual([false, true]);
  });
  it('stays up with the eye where it rests, a little above and behind, and comes down when you look down', () => {
    const p = call(new One().at(60, 5)).run(0.2, {}, false, false);
    p.run(DT, { jump: true }, false, false).run(0.3, {}, false, false).run(DT, { jump: true }, false, false);
    p.run(3, { x: 1, aim: { x: 0.97, y: -0.24, z: 0 } }, false, false);
    expect(p.me.fly).toBe(true);
    p.run(3, { x: 1, aim: { x: 0.8, y: -0.6, z: 0 } }, false, false);
    expect(p.me.fly).toBe(false);
  });
  it('slides in a bend, and a slide long enough earns a rush', () => {
    const go = (secs: number) => {
      const p = call(new One().at(60, 5));
      p.me.face = Math.PI / 2;
      p.run(2, { x: 1 }, false, false);
      let a = 0;
      p.me.did.length = 0;
      for (let t = 0; t < secs; t += DT) p.run(DT, { x: Math.cos((a += DT * 1.2)), z: Math.sin(a), sink: true }, false, false);
      p.run(DT, { x: Math.cos(a), z: Math.sin(a) }, false, false);
      return p;
    };
    expect([go(0.3).me.rush, go(0.3).me.did.includes('rush')]).toEqual([0, false]);
    const p = go(1.2);
    expect(p.me.did).toContain('rush');
    expect(p.me.rush).toBeGreaterThan(1);
    p.run(3, { x: 1 }, false, false);
    expect(p.me.rush).toBe(0);
  });
  it('spins round when you strike, and hits everyone near once', () => {
    const p = call(new One()),
      f = p.r.camps.foes.filter((q) => q.camp === 0 && q.kind === 0);
    f.slice(0, 2).forEach((q, i) => ((q.x = f[0].x + i * 0.5), (q.z = f[0].z)));
    p.at(f[0].x - 1.5, f[0].z);
    call(p);
    const before = f.slice(0, 2).map((q) => p.r.camps.hp(q));
    p.run(0.5, {}, true, false);
    expect(f.slice(0, 2).map((q, i) => before[i] - p.r.camps.hp(q))).toEqual([2, 2]);
  });
  it('carries a friend behind, whose hands are free', () => {
    const p = new One().at(60, 5),
      host = { x: 61, y: ground(61, 5), z: 5, face: 0, steed: BIKE + 1 };
    p.me.sitBehind(host);
    expect([p.me.mode, p.fight.able]).toEqual(['ride', true]);
    host.x = 90;
    host.y = 40;
    p.run(DT, {}, false, false);
    expect([p.me.x, p.me.y, p.me.steed]).toEqual([90, 40, -1]);
    p.run(DT, {}, true, false);
    expect(p.fight.swing).toBeGreaterThan(0);
    p.run(DT, { jump: true }, false, false);
    expect([p.me.mode, p.me.pillion]).toEqual(['air', null]);
    // and their own still comes when called from there
    p.me.sitBehind(host);
    p.me.callBike();
    expect([p.me.steed, p.me.pillion]).toEqual([BIKE, null]);
  });
  it('takes you across the land by itself, round whatever stands in the way, until you steer', () => {
    const sites = [...CAMPS, ...ASCENT_SITES.map((s) => ({ x: s.x, z: s.z + s.r + 5 }))];
    const stuck: string[] = [];
    for (let i = 0; i < 14; i++) {
      const from = sites[(i * 5) % sites.length],
        to = sites[(i * 7 + 3) % sites.length],
        p = call(new One().at(from.x, from.z));
      p.me.rideTo(to);
      for (let t = 0; t < 90 && p.me.auto; t++) p.run(1, {}, false, false);
      if (!p.me.did.includes('there')) stuck.push(`${i}: ${Math.round(Math.hypot(p.me.x - to.x, p.me.z - to.z))} m short`);
    }
    // into every city, over its bridges and round its walls: as near as makes no difference
    for (const c of TOWNS.filter((t) => t.name !== 'Smṛtipura')) { // (that one is shut in mist until the story opens it)
      const p = call(new One().at(3, 40));
      p.me.rideTo(c);
      for (let t = 0; t < 120 && p.me.auto; t++) p.run(1, {}, false, false);
      const d = Math.hypot(p.me.x - c.x, p.me.z - c.z);
      if (!p.me.did.includes('there') || d > 45) stuck.push(`${c.name}: ${Math.round(d)} m short`);
    }
    expect(stuck).toEqual([]);
    const p = call(new One().at(60, 5));
    p.me.rideTo({ x: 300, z: 5 });
    p.run(1, {}, false, false);
    expect(p.me.auto).not.toBe(null);
    p.run(DT, { z: 1 }, false, false);
    expect(p.me.auto).toBe(null);
  });
  it('lands a long jump in a rush, and a hop in none', () => {
    const land = (up: number) => {
      const p = call(new One().at(60, 5));
      p.me.face = Math.PI / 2;
      p.run(1.5, { x: 1 }, false, false);
      p.me.y += up;
      p.me.grounded = false;
      p.me.did.length = 0;
      p.run(1.6, { x: 1 }, false, false);
      return p.me.did.includes('rush');
    };
    expect([land(16), land(3)]).toEqual([true, false]);
  });
  it('hits harder the faster it goes', () => {
    const hurt = (speed: number, rush = 0) => {
      const p = call(new One().at(60, 5)),
        f = p.r.camps.foes[0];
      f.x = p.me.x + 1;
      f.z = p.me.z;
      Object.assign(p.me, { vx: speed, vz: 0, rush });
      p.fight.update(DT, { x: 0, z: 0, strike: false, dodge: false });
      return p.r.harm(f.id);
    };
    expect([hurt(8), hurt(12), hurt(21), hurt(30), hurt(30, 1)]).toEqual([0, 2, 3, 4, 6]); // (opened by the rush, twice as much: all it had)
  });
  it('has a fallen friend up in a third of the time', () => {
    const secs = (mode: 'walk' | 'ride') => {
      const p = new One().at(60, 5);
      p.me.friends.push({ x: 61, y: p.me.y, z: 5, mode, layer: 0, small: false, flip: false });
      p.fight.hp = 0;
      p.fight.down = 0.01;
      let t = 0;
      for (; t < 20 && p.fight.down; t += DT) p.run(DT, {}, false, false);
      return t;
    };
    expect(secs('walk') / secs('ride')).toBeCloseTo(3, 0);
  });
  it('rides up a wall and onto the roof', () => {
    const h = new Realm().towns.filter((s) => s.y1 - ground(s.x, s.z) > 3.2 && !HOUSES.some((o) => Math.hypot(o.x - s.x, o.z - s.z) > 1 && Math.hypot(o.x - s.x - 6, o.z - s.z) < 6))[0],
      p = call(new One().at(h.x + (h.r || h.hx) + 3, h.z));
    p.me.face = -Math.PI / 2;
    let top = -99,
      cling = false;
    for (let i = 0; i < 200; i++) {
      p.run(DT, { x: -1 }, false, false);
      cling ||= !!p.me.hold;
      top = Math.max(top, p.me.y);
    }
    expect(cling).toBe(true);
    expect(top).toBeGreaterThanOrEqual(h.y1);
  });
  it('cannot be flown onto an unlit ascent, and can onto a lit one', () => {
    const s = ASCENT_SITES[4],
      go = (lit: boolean) => {
        const p = call(new One().at(s.x + s.r + 30, s.z));
        if (lit) p.r.light(4);
        p.run(DT, { jump: true }, false, false).run(0.3, {}, false, false).run(DT, { jump: true }, false, false);
        p.run(1.5, { lift: true }, false, false);
        let least = 999;
        for (let i = 0; i < 300; i++) (p.run(DT, { x: -1, aim: { x: -1, y: 0, z: 0 } }, false, false), (least = Math.min(least, Math.hypot(p.me.x - s.x, p.me.z - s.z))));
        return least;
      };
    expect(go(false)).toBeGreaterThan(s.r + 13);
    expect(go(true)).toBeLessThan(s.r);
  });
});

describe('fair play', () => {
  it('every hanging lamp can be put out with the first sword and a jump', () => {
    for (const [id, d] of DEEDS.entries()) if (d.kind === 'targets') d.spots.forEach((s, k) => {
      const hits = [0.1, 0.25, 0.4, 0.55].some((lead) => {
        const p = new One();
        p.r.beginDeed(id);
        p.at(s.x + 1.2, s.z).run(0.2, {}, false, false);
        p.run(DT, { jump: true }, false, false).run(lead, {}, false, false).run(DT, {}, true, false).run(0.4, {}, false, false);
        return p.r.hasPiece(k);
      });
      expect(hits, `${d.name} ${k}`).toBe(true);
    });
  });
  it('a strike asked for in a roll is given as you rise', () => {
    const p = new One().at(60, 5).run(0.2, {}, false, false);
    p.fight.update(DT, { x: 1, z: 0, strike: false, dodge: true });
    p.run(0.1, {}, false, false).run(DT, {}, true, false);
    expect(p.fight.swing).toBe(0);
    p.run(0.6, {}, false, false);
    expect(p.fight.did.filter((d) => d === 'swing').length).toBe(1);
  });
  it('doubts shot from beyond their camp come after you, and walk home again', () => {
    const c = CAMPS[0],
      p = new One().at(c.x + 31, c.z),
      f = p.r.camps.foes[0];
    p.run(0.2);
    expect(f.at).toBe(-1);
    p.r.wound(f.id, 0, 1);
    p.run(3);
    expect(f.at).toBe(0);
    expect(Math.hypot(f.x - c.x, f.z - c.z)).toBeGreaterThan(14);
    p.at(c.x + 150, c.z).run(25);
    expect(Math.hypot(f.x - f.hx, f.z - f.hz)).toBeLessThan(1);
  });
  it('keeps what is half done, and nothing that does not belong', () => {
    const a = new Realm(),
      free = QUESTS.findIndex((q) => !q.limit && q.spots.length > 1),
      timed = QUESTS.findIndex((q) => q.limit);
    while (BEATS[a.beat].act !== 'gather') a.nextBeat();
    a.giveBit(1, 0);
    a.update(1);
    a.beginQuest(free);
    a.find(free, 1);
    a.beginQuest(timed);
    const b = new Realm();
    b.load(a.save());
    b.resume(JSON.parse(JSON.stringify(a.halfway())));
    expect([b.hasBit(0), b.hasBit(1), b.questStage(free), b.found(free, 0), b.found(free, 1), b.questStage(timed)]).toEqual([false, true, 1, false, true, 0]);
    b.update(1);
    expect(b.told).toEqual([]);
    for (const junk of [null, 5, { beat: 0, bits: 'x', errands: [[99], 3, [free, 7]] }]) new Realm().resume(junk);
  });
  it('a beaten camp can be called back, stronger with every light, and costs no heart', () => {
    const c = CAMPS[0],
      p = new One().at(c.x, c.z),
      mine = p.r.camps.foes.filter((f) => f.camp === 0),
      fell = () => mine.forEach((f) => p.r.wound(f.id, 0, 99));
    expect(p.r.camps.ashes(c.x, c.z)).toBe(-1);
    p.r.rally(0); // (not while it stands)
    expect(p.r.rallied(0)).toBe(0);
    fell();
    p.run(0.1);
    const was = mine.map((f) => f.most),
      hearts = p.fight.most;
    for (const d of [0, 1, 2, 3, 4]) p.r.light(d);
    expect(p.r.camps.ashes(c.x, c.z)).toBe(0);
    p.r.rally(0);
    p.run(1);
    expect(mine.map((f) => p.r.camps.hp(f))).toEqual(was.map((n) => Math.round(n * 1.5)));
    expect([p.fight.most, p.fight.hp > 0, mine.every((f) => f.state === 'camp')]).toEqual([hearts, true, true]);
    p.run(3);
    expect(mine.some((f) => f.at === 0)).toBe(true);
    const again = new Realm();
    again.load(p.r.save());
    expect([again.camps.cleared(0), again.camps.won]).toEqual([true, 1]);
    fell();
    expect(p.r.camps.cleared(0)).toBe(true);
  });
  it('no blade goes through a tent', () => {
    const { solid: t } = TENTS[0],
      p = new One().at(t.x + 2.2, t.z),
      f = p.r.camps.foes[0];
    Object.assign(f, { x: t.x - 2.2, z: t.z, face: Math.PI / 2 });
    expect(p.r.camps.hid(f, p.me.x, p.me.z)).toBe(true);
    expect(p.r.camps.lands(f, p.me.x, p.me.y, p.me.z, 9)).toBe(false);
  });
  it('wakes you in the nearest town you have been to', () => {
    const r = new Realm(),
      far = () => Math.hypot(r.haven(-300, -300).x + 300, r.haven(-300, -300).z + 300),
      was = far();
    for (let t = 1; t < 8; t++) r.visit(t);
    expect(far()).toBeLessThan(was);
  });
});
