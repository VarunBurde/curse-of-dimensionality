import { describe, expect, it } from 'vitest';
import { Explorer, still, type Friend, type Wish } from '../src/core/world/Explorer';
import { Fight } from '../src/core/world/Fight';
import { GIFTS, GROVE, Gifts, REACHES, STRONGER, TOWN_GIFT } from '../src/core/world/Gifts';
import { BEATS, COUNTRY_OF_CLIMB, JourneyRun, MISSIONS, PER_TOWN, REVEAL, arrival, countryOf, fromOld, ofBlood, wageOf } from '../src/core/world/Journey';
import { ASCENT_SITES, SEA, TOWNS, ground } from '../src/core/world/Land';
import { MARKS, POWERS, Realm } from '../src/core/world/Realm';
import { outside } from '../src/core/world/Solid';
import { FOLK, QUESTS } from '../src/core/world/Towns';
import { DEEDS } from '../src/core/world/Deeds';
import { WONDERS } from '../src/core/world/Countries';
import { WYRMS } from '../src/core/world/Wyrms';

const DT = 1 / 60;
class One {
  me: Explorer;
  fight: Fight;
  gifts: Gifts;
  run: JourneyRun;
  constructor(readonly r = new Realm(), slot = 0) {
    this.me = new Explorer(r, slot);
    this.fight = new Fight(r, this.me);
    this.gifts = new Gifts(r, this.me, this.fight);
    this.run = new JourneyRun(r, this.me);
  }
  at(p: { x: number; z: number; y?: number }): this {
    this.me.put(p.x, p.y ?? ground(p.x, p.z), p.z);
    return this;
  }
  go(secs: number, w: Partial<Wish> = {}, f: { dodge?: boolean } = {}): this {
    for (let t = 0; t < secs; t += DT) {
      this.r.update(DT);
      this.fight.update(DT, { x: 0, z: 0, strike: false, dodge: !!f.dodge && t === 0 });
      this.gifts.update(DT);
      this.me.update(DT, { ...still(), ...w });
      this.run.update();
    }
    return this;
  }
}
const misty = (): Realm => Object.assign(new Realm(), { misty: true });
const to = (r: Realm, beat: number): Realm => {
  while (r.beat < beat) r.nextBeat();
  return r;
};
const look = { x: 0, y: 0, z: 1 };
const friend = (me: Explorer, slot = 1, off = 60): Friend => ({ mode: 'walk', layer: 0, small: false, flip: false, slot, get x() { return me.x + off; }, get y() { return ground(me.x + off, me.z); }, get z() { return me.z; } });
const open = { x: 60, z: 20 };

describe('the missions', () => {
  it('are six to each of eight towns, main and side by turns, with no part left out', () => {
    expect(MISSIONS.length).toBe(48);
    TOWNS.forEach((_, t) => {
      const six = MISSIONS.filter((m) => m.town === t);
      expect(six.map((m) => [m.side, m.nth])).toEqual([[false, 1], [true, 1], [false, 2], [true, 2], [false, 3], [true, 3]]);
    });
    MISSIONS.forEach((m, i) => {
      expect(m.to, m.name).toBeGreaterThan(m.from);
      expect(m.from).toBe(i ? MISSIONS[i - 1].to : 0);
    });
    expect(MISSIONS[47].to).toBe(BEATS.length);
    expect(new Set(MISSIONS.map((m) => m.name)).size).toBe(48);
  });
  it('never send anyone under the mist, into the sea, a wall, or a climb that is asleep', () => {
    BEATS.forEach((b, i) => {
      const r = to(misty(), i);
      for (let d = 0; d < 12; d++) if (b.act === 'light' && d !== b.which && COUNTRY_OF_CLIMB[d] < b.chapter) r.light(d);
      if (b.act === 'light') expect(r.open(b.which!), b.goal).toBe(true);
      const all = [...b.spots, ...(b.who === undefined ? [] : [FOLK[b.who]]), ...(b.act === 'wyrm' ? [WYRMS[b.which!]] : [])];
      for (const p of all) {
        expect(r.hidden(p.x, p.z), `${b.goal} ${p.x},${p.z}`).toBe(false);
        if ('y' in p && p.y === SEA) expect(ground(p.x, p.z)).toBeLessThan(SEA - 0.8);
        else expect(ground(p.x, p.z), `${b.goal} ${p.x},${p.z}`).toBeGreaterThan(0.2);
      }
      if (['race', 'carry', 'hold', 'pick', 'order'].includes(b.act)) for (const p of b.spots) for (const s of r.near(p.x, p.z)) if (p.y < s.y1 - 0.3 && p.y + 1.7 > s.y0) expect(outside(s, p.x, p.z, { nx: 0, nz: 0 }), `${b.goal} ${p.x},${p.z}`).toBeGreaterThan(0.3);
    });
  });
  it('have riddles with one answer, and it is the one the game takes', () => {
    const picks = BEATS.filter((b) => b.act === 'pick');
    expect(picks.length).toBe(4);
    // the wells: water in w; one of three tells the truth
    const wells = [0, 1, 2].filter((w) => [w === 1, w !== 1, w !== 2].filter(Boolean).length === 1);
    expect(wells).toEqual([picks[0].which]);
    // the trees, oldest first: only the youngest lies
    const orders = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].filter((o) => {
      const older = (a: number, b: number) => o.indexOf(a) < o.indexOf(b),
        says = [older(1, 0), older(1, 2), o[0] === 2];
      return says.every((true_, i) => true_ === (i !== o[2]));
    });
    expect(orders.map((o) => o[0])).toEqual([picks[2].which]);
    // the doors: only the note on his own is true
    const doors = [0, 1, 2].filter((d) => [d === 1, d === 0, d !== 0].every((true_, i) => true_ === (i === d)));
    expect(doors).toEqual([picks[3].which]);
  });
  it('a race can be run alone, begins again when the clock runs out, and is taken in turns by friends', () => {
    const p = new One();
    to(p.r, BEATS.findIndex((b) => b.act === 'race'));
    const at = p.r.beat,
      { spots, secs } = BEATS[at];
    p.at(spots[0]).go(0.1);
    expect([p.run.next, p.run.left > 13]).toEqual([1, true]);
    p.at({ x: spots[0].x, z: spots[0].z + 14 });
    p.go(secs![0] + 0.2);
    expect([p.run.slip, p.run.next]).toEqual(['late', 0]);
    for (const s of spots) p.at(s).go(0.1);
    expect(p.r.beat).toBe(at + 1);
    const q = new One();
    to(q.r, at);
    q.me.friends.push(friend(q.me));
    q.at(spots[0]).go(0.1).at(spots[1]).go(0.1);
    expect([q.r.hasBit(1), q.run.turns]).toEqual([false, true]);
    q.r.giveBit(1, 1);
    q.at(spots[2]).go(0.1);
    expect(q.r.hasBit(2)).toBe(true);
  });
  it('every race can be run by someone on foot who does not stop', () => {
    for (const b of BEATS.filter((o) => o.act === 'race')) b.spots.slice(1).forEach((s, i) => {
      const d = Math.hypot(s.x - b.spots[i].x, s.z - b.spots[i].z) - 8;
      expect(d / b.secs![0], `${b.goal} ${i}`).toBeLessThan(5.2);
    });
  });
  it('what is carried is spent in time, one thing to a load, and friends each carry a share', () => {
    const p = new One();
    to(p.r, BEATS.findIndex((b) => b.act === 'carry'));
    const at = p.r.beat,
      { spots, secs } = BEATS[at];
    p.at(spots[1]).go(0.1);
    expect([p.r.hasBit(1), p.run.next]).toEqual([false, 0]);
    p.at(spots[0]).go(0.1).at({ x: spots[0].x + 9, z: spots[0].z }).go(secs![0] + 0.2);
    expect([p.run.slip, p.run.laden]).toEqual(['spent', 0]);
    p.at(spots[0]).go(0.1).at(spots[1]).go(0.1).at(spots[2]).go(0.1);
    expect([p.r.hasBit(1), p.r.hasBit(2)]).toEqual([true, false]);
    for (const i of [2, 3]) p.at(spots[0]).go(0.1).at(spots[i]).go(0.1);
    expect(p.r.beat).toBe(at + 1);
    const q = new One();
    to(q.r, at);
    q.me.friends.push(friend(q.me));
    for (const i of [1, 2, 3]) q.at(spots[0]).go(0.1).at(spots[i]).go(0.1);
    expect([q.r.hasBit(1), q.r.hasBit(2), q.r.hasBit(3), q.run.full]).toEqual([true, true, false, true]);
  });
  it('friends each read other signs of a riddle, and between them all of them', () => {
    const r = to(new Realm(), BEATS.findIndex((b) => b.act === 'pick')),
      b = BEATS[r.beat];
    for (const n of [1, 2, 3]) {
      const read = Array.from({ length: n }, (_, slot) => {
        const o = new One(r, slot);
        for (let k = 0; k < n; k++) if (k !== slot) o.me.friends.push(friend(o.me, k));
        return b.spots.map((s) => o.at(s).run.sign === b.tells![b.spots.indexOf(s)]);
      });
      b.spots.forEach((_, i) => expect(read.filter((own) => own[i]).length, `${n} players, sign ${i}`).toBe(1));
    }
  });
  it.each([2, 3])('every race, load and riddle can be finished by %s in one world, and only together', (n) => {
    BEATS.forEach((b, at) => {
      if (!['race', 'carry', 'pick'].includes(b.act)) return;
      const r = to(new Realm(), at),
        all = Array.from({ length: n }, (_, slot) => new One(r, slot));
      for (const o of all) for (const q of all) if (q !== o) o.me.friends.push({ mode: 'walk', layer: 0, small: false, flip: false, slot: q.me.slot, get x() { return q.me.x; }, get y() { return q.me.y; }, get z() { return q.me.z; } });
      const did = new Set<number>();
      for (let turn = 0; turn < 60 && r.beat === at; turn++) {
        const o = all[turn % n],
          bits = r.marks.join();
        if (b.act === 'pick') {
          o.at(b.spots[b.which!]).go(0.1);
          if (o.run.act() === 'yes') did.add(turn % n);
          continue;
        }
        if (b.act === 'carry') o.at(b.spots[0]).go(0.05);
        const next = o.run.next;
        if (next < 0 || o.run.turns || (b.act === 'carry' && !o.run.laden)) continue;
        o.at(b.spots[next]).go(0.05);
        if (r.marks.join() !== bits) did.add(turn % n);
      }
      expect(r.beat, b.goal).toBe(at + 1);
      if (b.act !== 'pick') expect(did.size, b.goal).toBe(Math.min(n, b.spots.length - (b.act === 'carry' ? 1 : 0)));
    });
  });
  it('speak to two as twins and to three as triplets, with nothing left unfilled', () => {
    const kin = BEATS.filter((b) => b.kin);
    expect(new Set(kin.map((b) => b.chapter)).size).toBe(8);
    for (const b of kin) for (const n of [2, 3]) expect(ofBlood(b.kin!, n), b.kin).not.toMatch(/[{}]/);
    expect(ofBlood(BEATS[0].kin!, 2)).toContain('twins, so you can look two');
    expect(ofBlood(BEATS[0].kin!, 3)).toContain('triplets, so you can look three');
  });
});

describe('the mist', () => {
  it('holds every country but the first, and gives up one for each town finished', () => {
    const r = misty();
    for (let t = 0; t < 8; t++) {
      to(r, MISSIONS[t * PER_TOWN].from);
      expect(TOWNS.map((_, k) => r.lost(k)), `${t}`).toEqual(TOWNS.map((_, k) => k > t));
      if (t < 7) {
        to(r, MISSIONS[t * PER_TOWN + 5].to - 1);
        expect(r.lost(t + 1)).toBe(true);
      }
    }
    expect(to(r, BEATS.length).lost(7)).toBe(false);
  });
  it('turns back whoever walks, rides, flies or folds into it, and lets them walk along it', () => {
    for (const how of ['walk', 'bike', 'fly'] as const) {
      const p = new One(misty()).at({ x: 82, z: -30 });
      if (how !== 'walk') p.me.callBike();
      if (how === 'fly') (p.me.fly = true), (p.me.y += 30);
      let out = false;
      for (let i = 0; i < 600; i++) {
        p.go(DT, { x: 1, sprint: true, aim: { x: 1, y: 0, z: 0 } });
        out ||= p.r.hidden(p.me.x, p.me.z);
      }
      expect([out, p.me.did.includes('mist')], how).toEqual([false, true]);
    }
    const p = new One(misty()).at({ x: 82, z: -30 }).go(0.1);
    p.me.put(arrival(4).x, arrival(4).y, arrival(4).z);
    p.go(0.1);
    expect(countryOf(p.me.x, p.me.z)).toBe(0);
    const spot = new One(misty()).at({ x: 100, z: -30 }).gifts.foldSpot({ x: 1, y: 0, z: 0 });
    if (spot) expect(countryOf(spot.x, spot.z)).toBe(0);
  });
  it('leaves five climbs in the first country, and with each town enough for the next; no mission waits for more', () => {
    const r = misty(),
      all = () => {
        for (let d = 0; d < 12; d++) for (let k = 0; k < 12; k++) if (!r.lit(k) && r.open(k)) r.light(k);
        return r.lights;
      },
      after = TOWNS.map((_, t) => (to(r, MISSIONS[t * PER_TOWN].from), all()));
    expect(after[0]).toBe(5);
    expect(after.every((n, t) => !t || n >= after[t - 1])).toBe(true);
    expect([after[1] > 5, after[7]]).toEqual([true, 12]);
    expect(BEATS.filter((b) => b.act === 'light').map((b) => b.which)).toEqual([0]);
    // each climb lies wholly in one country
    ASCENT_SITES.forEach((s, d) => {
      for (let a = 0; a < 6.28; a += 0.3) expect(countryOf(s.x + Math.cos(a) * (s.r + 6), s.z + Math.sin(a) * (s.r + 6)), `${d}`).toBe(COUNTRY_OF_CLIMB[d]);
    });
    const q = misty();
    q.lent = 2;
    expect([q.lost(2), q.gone(2)]).toEqual([false, true]);
  });
  it('hides errands that lead into it until they can be done', () => {
    const r = misty(),
      pots = QUESTS.findIndex((q) => q.who === 2);
    expect(r.questOf(2)).toBe(-1);
    to(r, MISSIONS[PER_TOWN].from);
    expect(r.questOf(2)).toBe(pots);
  });
  it('keeps a quest asleep while any piece of it is out of reach, and none for ever', () => {
    const r = misty();
    for (let t = 0; t < 8; t++) {
      to(r, MISSIONS[t * PER_TOWN].from);
      DEEDS.forEach((d, i) => r.begins(i) && [d, ...d.spots].forEach((p) => expect(r.hidden(p.x, p.z), d.name).toBe(false)));
    }
    to(r, BEATS.length);
    expect(DEEDS.every((_, i) => r.open(DEEDS[i].dim) === r.begins(i))).toBe(true);
    // the first country has weapons and powers to win from the first day
    const first = misty();
    for (let d = 0; d < 12; d++) if (first.open(d)) first.light(d);
    expect(DEEDS.filter((_, i) => first.begins(i)).length).toBeGreaterThan(9);
  });
  it('takes nothing back from a save made before it came', () => {
    const plain = new Realm();
    plain.visit(1);
    plain.visit(5);
    plain.light(0);
    const cut = (was: number) => {
      const v = plain.save().slice(0, -1);
      v[v.length - WYRMS.length - WONDERS.length - 1] = was;
      return v;
    };
    const load = (was: number) => {
      const r = misty();
      r.load(cut(was));
      return r;
    };
    // the first chapter is the same; whoever had not begun in Setupura plays the two new towns
    expect([0, 1, 2, 3, 4, 5].map((b) => load(b).beat)).toEqual([0, 1, 2, ...Array(3).fill(MISSIONS[PER_TOWN].from)]);
    for (let b = 6; b < 25; b++) expect(BEATS[load(b).beat].was, `${b}`).toBe(b);
    expect([load(25).beat, fromOld(0)]).toEqual([BEATS.length, 0]);
    // towns walked into stay open
    expect([1, 2, 5].map((t) => load(0).lost(t))).toEqual([false, true, false]);
    const again = misty();
    again.load(load(13).save());
    expect([again.beat, again.lit(0)]).toEqual([load(13).beat, true]);
  });
  it('a town seen in a friend’s world is not given away at home', () => {
    const mine = misty(),
      host = to(misty(), MISSIONS[3 * PER_TOWN].from),
      base = host.save();
    host.visit(3);
    host.shine(0);
    const home = misty();
    home.load(host.gained(mine.save(), base));
    expect([home.beat, home.visited(3), home.lost(3), home.shines(0)]).toEqual([0, false, true, true]);
  });
});

describe('the towns’ powers', () => {
  it('come with the third main mission, and grow with each side one', () => {
    const r = new Realm(),
      p = new One(r);
    expect([GIFTS.length, REACHES.length, p.gifts.rest.length, STRONGER.length]).toEqual([POWERS, POWERS, POWERS, 8]);
    TOWNS.forEach((_, t) => {
      const m = t * PER_TOWN;
      to(r, MISSIONS[m + 4].from);
      expect(p.gifts.has(TOWN_GIFT + t)).toBe(false);
      to(r, MISSIONS[m + 4].to);
      expect([p.gifts.has(TOWN_GIFT + t), p.gifts.strength(TOWN_GIFT + t)]).toEqual([true, 2]);
      to(r, MISSIONS[m + 5].to);
      expect(p.gifts.strength(TOWN_GIFT + t)).toBe(3);
    });
    expect(r.marks.length).toBe(MARKS);
  });
  /** One doubt in the open, on the point of striking. */
  const faced = (have = true) => {
    const p = new One(have ? to(new Realm(), MISSIONS[4].to) : new Realm()),
      f = p.r.camps.foes.find((o) => o.camp === 0 && o.kind === 0)!;
    Object.assign(f, { x: open.x, z: open.z, face: 0, state: 'strike', t: 0, blow: 7, at: 0 });
    p.at({ x: open.x, z: open.z + 1.5 });
    p.me.face = Math.PI;
    return { p, f };
  };
  const behind = (p: One, f: { x: number; z: number; face: number }) => (p.me.x - f.x) * Math.sin(f.face) + (p.me.z - f.z) * Math.cos(f.face);
  it('a dodge at the last moment leaves a coat, and puts you behind whoever struck, facing them', () => {
    const { p, f } = faced();
    p.go(DT, {}, { dodge: true });
    expect(p.fight.did).toContain('swap');
    expect([p.fight.hp, p.gifts.coat?.z.toFixed(1)]).toEqual([p.fight.most, (open.z + 1.5).toFixed(1)]);
    expect(behind(p, f)).toBeLessThan(-0.8);
    expect((f.x - p.me.x) * Math.sin(p.me.face) + (f.z - p.me.z) * Math.cos(p.me.face)).toBeGreaterThan(0.8);
    expect([p.r.opened(f.id), p.fight.roll, p.gifts.rest[24] > 7]).toEqual([true, 0, true]);
    // spent: the next good dodge is an ordinary one
    p.at({ x: open.x, z: open.z + 1.5 });
    p.go(0.9);
    Object.assign(f, { x: open.x, z: open.z, face: 0, state: 'strike', t: 0, blow: 8 });
    p.at({ x: open.x, z: open.z + 1.5 });
    p.fight.did.length = 0;
    p.go(DT, {}, { dodge: true });
    expect([p.fight.did.includes('perfect'), p.fight.did.includes('swap')]).toEqual([true, false]);
  });
  it('without the power a perfect dodge is what it always was', () => {
    const { p, f } = faced(false);
    p.go(DT, {}, { dodge: true });
    expect([p.fight.did.includes('perfect'), p.fight.did.includes('swap'), behind(p, f) > 0]).toEqual([true, false, true]);
  });
  it('used beforehand, it takes the next blow with no dodge at all, once', () => {
    const { p, f } = faced();
    f.state = 'camp';
    p.gifts.take(24);
    expect(p.gifts.use(look)).toBe(true);
    Object.assign(f, { state: 'strike', t: 0 });
    p.go(DT * 2);
    expect([p.fight.did.includes('swap'), p.fight.hp === p.fight.most, p.fight.primed, behind(p, f) < 0]).toEqual([true, true, 0, true]);
  });
  it('the storm wears doubts down, the star lands where you look, the tide runs before you', () => {
    const at = (town: number, z: number) => {
      const p = new One(to(new Realm(), MISSIONS[town * PER_TOWN + 5].to)),
        f = p.r.camps.foes.find((o) => o.camp === 0 && o.kind === 0)!;
      Object.assign(f, { x: open.x, z: open.z + z });
      p.at(open);
      p.me.face = 0;
      p.gifts.take(TOWN_GIFT + town);
      return { p, hp: () => p.r.camps.hp(f), full: p.r.camps.hp(f), f };
    };
    const storm = at(1, 4);
    expect(storm.p.gifts.use(look)).toBe(true);
    storm.p.go(3);
    expect(storm.hp()).toBeLessThan(storm.full - 2);
    const tide = at(3, 10);
    expect(tide.p.gifts.use(look)).toBe(true);
    expect(tide.hp()).toBe(0);
    const gone = at(3, -5);
    gone.p.gifts.use(look);
    expect(gone.hp()).toBe(gone.full);
    const star = at(5, 0);
    expect(star.p.gifts.use(look)).toBe(true);
    Object.assign(star.f, { x: star.p.gifts.star.x, z: star.p.gifts.star.z });
    star.p.go(0.5);
    expect(star.hp()).toBe(star.full);
    star.p.go(0.8);
    expect([star.hp(), star.p.gifts.landed]).toEqual([0, true]);
  });
  it('the fire burns whoever strikes you, the grove mends friends too, the wind is climbed, remembrance gives all back', () => {
    const p = new One(to(new Realm(), BEATS.length)),
      f = p.r.camps.foes.find((o) => o.camp === 0 && o.kind === 0)!,
      full = p.r.camps.hp(f);
    Object.assign(f, { x: open.x, z: open.z, face: 0, state: 'camp', blow: 7 });
    p.at({ x: open.x, z: open.z + 1.5 });
    p.fight.hp = p.fight.most;
    p.gifts.take(26);
    p.gifts.use(look);
    Object.assign(f, { state: 'strike', t: 0 });
    p.go(DT * 2);
    expect([p.fight.hp, p.r.camps.hp(f)]).toEqual([p.fight.most - 1, Math.max(0, full - 7)]);
    const mate = new One(p.r, 1);
    p.at({ x: -20, z: 30 });
    mate.at({ x: -20 + GROVE - 1, z: 30 });
    mate.fight.hp = 3;
    p.gifts.take(28);
    p.me.grounded = true;
    expect(p.gifts.use(look)).toBe(true);
    mate.gifts.heard(0, 28, p.me.x, p.me.z);
    mate.go(4.5);
    expect(mate.fight.hp).toBe(5);
    p.gifts.take(30);
    let steps = 0;
    for (let i = 0; i < 12; i++) {
      if (p.gifts.use(look)) steps++;
      p.go(0.32);
    }
    expect(steps).toBe(5);
    expect(p.gifts.rest[30]).toBeGreaterThan(5);
    p.gifts.take(31);
    expect(p.gifts.use(look)).toBe(true);
    expect(p.gifts.rest.filter(Boolean).length).toBe(1);
  });
  it('come back sooner side by side', () => {
    const p = new One(),
      q = new One();
    q.me.friends.push(friend(q.me, 1, 5));
    for (const o of [p, q]) (o.gifts.rest[0] = 8), o.go(2);
    expect([p.gifts.kin, q.gifts.kin]).toEqual([false, true]);
    expect(p.gifts.rest[0] - q.gifts.rest[0]).toBeCloseTo(0.5, 1);
  });
});

describe('coins for the first two missions', () => {
  it('come once each, when the last part is over', () => {
    const bits = BEATS.map((_, i) => wageOf(i + 1));
    expect(bits.filter(Boolean)).toEqual([1, 2]);
    expect([bits[MISSIONS[0].to - 1], bits[MISSIONS[1].to - 1]]).toEqual([1, 2]);
    expect([wageOf(0), wageOf(BEATS.length + 1)]).toEqual([0, 0]);
  });
});
