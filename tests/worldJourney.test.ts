import { describe, expect, it } from 'vitest';
import { BAND, CAMPS, CAMP_R } from '../src/core/world/Camps';
import { DECK, HOUSES, PLANTER, PLANTERS } from '../src/core/world/Cities';
import { Explorer, still, type Friend, type Wish } from '../src/core/world/Explorer';
import { converse, denies } from '../src/core/world/Film';
import { Fight } from '../src/core/world/Fight';
import { BANDS, BEATS, CHAPTERS, JourneyRun, MISSIONS, MIST, REVEAL, RINGS, WOKEN, arrival, concerns, driftAt, quarryAt } from '../src/core/world/Journey';
import { CAUSEWAYS } from '../src/core/world/Outland';
import { ASCENT_SITES, SEA, TOWNS, WORLD_R, coast, ground, steep } from '../src/core/world/Land';
import { Realm, folkNear } from '../src/core/world/Realm';
import { FOLK, SEEDS, STEEDS } from '../src/core/world/Towns';

const DT = 1 / 60;
class One {
  me: Explorer;
  fight: Fight;
  run: JourneyRun;
  constructor(readonly r = new Realm(), slot = 0) {
    this.me = new Explorer(r, slot);
    this.fight = new Fight(r, this.me);
    this.run = new JourneyRun(r, this.me);
  }
  at(p: { x: number; z: number; y?: number }): this {
    this.me.put(p.x, p.y ?? ground(p.x, p.z), p.z);
    return this;
  }
  go(secs: number, w: Partial<Wish> | (() => Partial<Wish>) = {}): this {
    for (let t = 0; t < secs; t += DT) {
      this.r.update(DT);
      this.me.update(DT, { ...still(), ...(typeof w === 'function' ? w() : w) });
      this.run.update();
    }
    return this;
  }
}
/** On to the part of this kind (in this town, where more than one has it). */
const until = (r: Realm, act: string, town = -1) => {
  while (BEATS[r.beat].act !== act || (town >= 0 && BEATS[r.beat].chapter !== town)) r.nextBeat();
};
/** A friend who keeps 60 m off, wherever `me` goes. */
const nearby = (me: Explorer, slot?: number): Friend => ({ ...friend(0, 0), slot, get x() { return me.x + 60; }, get z() { return me.z; } });
const friend = (x: number, z: number): Friend => ({ x, y: ground(x, z), z, mode: 'walk', layer: 0, small: false, flip: false });

describe('the wider land', () => {
  it('has houses that face the middle of their town, and planters that are in nobody’s way', () => {
    for (const b of HOUSES.filter((h) => ['sky', 'wind'].includes(h.kind))) {
      const t = TOWNS[b.town],
        a = (b.turn * Math.PI) / 2;
      expect(Math.sin(a) * (t.x - b.x) + Math.cos(a) * (t.z - b.z), `${b.kind} ${b.x},${b.z}`).toBeGreaterThan(0);
    }
    expect(PLANTERS.length).toBeGreaterThan(10);
    for (const p of PLANTERS) {
      expect(ground(p.x, p.z)).toBeGreaterThan(0);
      for (const o of [...FOLK, ...SEEDS, ...STEEDS]) expect(Math.hypot(o.x - p.x, o.z - p.z), `${p.x},${p.z}`).toBeGreaterThan(PLANTER + 1);
    }
  });
  it('has eight towns, dry, level, apart, and clear of every ascent', () => {
    expect(TOWNS.length).toBe(8);
    TOWNS.forEach((a, i) => {
      expect(Math.hypot(a.x, a.z) + a.r + 26, a.name).toBeLessThan(coast(a.x, a.z));
      TOWNS.forEach((b, k) => k > i && expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(150));
      if (i > 2) for (const s of ASCENT_SITES) expect(Math.hypot(a.x - s.x, a.z - s.z)).toBeGreaterThan(a.r + s.r + 60);
    });
    for (const h of HOUSES) for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) expect(ground(h.x + sx * h.hx, h.z + sz * h.hz), `${h.kind} ${h.x},${h.z}`).toBeGreaterThan(0);
    // no two buildings share a wall
    HOUSES.forEach((a, i) => HOUSES.forEach((b, k) => k > i && expect(Math.abs(a.x - b.x) > a.hx + b.hx || Math.abs(a.z - b.z) > a.hz + b.hz, `${a.kind} ${b.kind} ${a.x},${a.z} ${b.x},${b.z}`).toBe(true)));
    // (deep sea all the way round, but for the causeways, which are dry)
    const off = (a: number, c: number) => Math.abs(Math.atan2(Math.sin(a - c), Math.cos(a - c))) * WORLD_R;
    for (let a = 0; a < 6.28; a += 0.1) if (CAUSEWAYS.every((c) => off(a, c) > 36)) expect(ground(Math.cos(a) * WORLD_R, Math.sin(a) * WORLD_R)).toBeLessThan(-2);
    for (const c of CAUSEWAYS) expect(ground(Math.cos(c) * WORLD_R, Math.sin(c) * WORLD_R)).toBeGreaterThan(SEA);
  });
  it('has streets between its houses: no step of the way in is a cliff', () => {
    for (const t of TOWNS.slice(3)) {
      const l = Math.hypot(t.x, t.z);
      for (let d = 0; d < 110; d += 1) if (t.terrain !== 'lagoon') expect(steep(t.x - (t.x / l) * d, t.z - (t.z / l) * d).ny, t.name).toBeGreaterThan(0.8);
    }
    const c = TOWNS[3];
    for (let d = 18; d < 105; d++) expect(ground(c.x, c.z - d), `north road ${d}`).toBeGreaterThan(SEA + 0.3);
    for (const x of [15, -15]) expect(ground(c.x + x, c.z + 5)).toBeLessThan(SEA - 1);
  });
  it('lets you cross a bridge, and climb out of a canal', () => {
    const c = TOWNS[3],
      p = new One().at({ x: c.x + 9, z: c.z });
    p.go(2.2, { x: 1 });
    expect(p.me.x).toBeGreaterThan(c.x + 19);
    expect(p.me.y).toBeGreaterThan(0.5);
    p.at({ x: c.x + 15, z: c.z + 8, y: SEA - 0.9 }).go(0.5);
    expect(p.me.mode).toBe('swim');
    p.go(4, { x: -1 });
    expect([p.me.mode, p.me.y > 0.5]).toEqual(['walk', true]);
  });
  it('has a way up to the decks in the trees by jumping alone', () => {
    const r = new Realm(),
      steps = r.towns.filter((s) => s.look === 'plank' && s.r === 1.1).slice(0, 8),
      deck = r.towns.find((s) => s.look === 'plank' && s.r === 4.4)!,
      p = new One(r).at({ x: steps[0].x, z: steps[0].z + 0.01, y: steps[0].y1 });
    p.go(0.3);
    for (const s of [...steps.slice(1), deck]) {
      let t = 0;
      while (p.me.on !== s && t < 5) {
        const l = Math.hypot(s.x - p.me.x, s.z - p.me.z);
        p.go(DT, { x: (s.x - p.me.x) / l, z: (s.z - p.me.z) / l, jump: p.me.grounded && l > 1.2 });
        t += DT;
      }
      expect(p.me.on, `${s.y1}`).toBe(s);
    }
    expect(p.me.y - ground(deck.x, deck.z)).toBeCloseTo(DECK, 0);
  });
  it('sets travellers down on open ground in every town', () => {
    TOWNS.forEach((t, i) => {
      const p = new One();
      while (i === 7 && p.r.beat < REVEAL) p.r.nextBeat();
      p.at(arrival(i)).go(0.3);
      expect([p.me.mode, Math.abs(p.me.y - ground(p.me.x, p.me.z)) < 0.05, Math.hypot(p.me.x - t.x, p.me.z - t.z - 8) < 0.05], t.name).toEqual(['walk', true, true]);
    });
  });
  it('still has room for its camps', () => {
    for (const c of CAMPS) for (const t of TOWNS) expect(Math.hypot(c.x - t.x, c.z - t.z), c.name).toBeGreaterThan(t.r + CAMP_R);
  });
});

describe('how the story is filmed', () => {
  it('films two people without ever crossing over or standing in a wall', () => {
    const a = { x: 0, y: 5, z: 0, tall: 1.25 },
      b = { x: 2, y: 5, z: 1, tall: 1.7 };
    const side = (s: { x: number; z: number }) => Math.sign(s.x * b.z - s.z * b.x);
    const shots = [0, 1, 2, 3].map((n) => converse(a, b, n, () => true)!);
    expect(new Set(shots.map((s) => side(s.from))).size).toBe(1);
    expect(shots[1].from).not.toEqual(shots[2].from);
    expect(shots[1].from).toEqual(shots[3].from);
    // a wall on that side: the other one, and with walls all round none at all
    const wall = converse(a, b, 1, (from) => side(from) !== side(shots[1].from))!;
    expect(side(wall.from)).toBe(-side(shots[1].from));
    expect(converse(a, b, 1, () => false)).toBe(null);
    expect([denies('It is not there.'), denies('I don’t know.'), denies('Notes of a song.')]).toEqual([true, true, false]);
  });
});

describe('the long story', () => {
  it('has eight chapters, in order, each in a place that can be stood in', () => {
    expect(CHAPTERS.length).toBe(8);
    BEATS.forEach((b, i) => {
      if (i) expect(b.chapter - BEATS[i - 1].chapter, b.goal).toBeGreaterThanOrEqual(0);
      expect(b.say.length + (b.open?.length ?? 0)).toBeLessThanOrEqual(5);
      if (b.act === 'talk') expect(FOLK[b.who!], b.goal).toBeTruthy();
      if (b.tells) expect(b.tells.length).toBe(b.spots.length);
      expect(b.spots.length).toBeLessThanOrEqual(8);
      // nobody is sent into a wall
      const r = new Realm();
      for (const p of b.act === 'pursue' ? [] : b.spots) for (const s of r.near(p.x, p.z)) if (p.y < s.y1 - 0.5 && p.y > s.y0 - 1.5) {
        const inside = s.r ? Math.hypot(p.x - s.x, p.z - s.z) < s.r + 0.3 : Math.abs(p.x - s.x) < s.hx + 0.3 && Math.abs(p.z - s.z) < s.hz + 0.3;
        expect(inside, `${b.goal} ${p.x},${p.z}`).toBe(false);
      }
    });
    // no two missions running ask for the same thing, talking and walking aside
    MISSIONS.slice(1).forEach((m, i) => {
      const acts = (n: { from: number; to: number }) => BEATS.slice(n.from, n.to).filter((b) => !['talk', 'reach', 'gather'].includes(b.act)).map((b) => b.act);
      for (const act of acts(m)) expect(acts(MISSIONS[i]), `${MISSIONS[i].name}, ${m.name}`).not.toContain(act);
    });
  });
  it('can be played from the first word to the last, alone', () => {
    const p = new One(),
      { r } = p,
      seen: string[] = [];
    for (let guard = 0; r.beat < BEATS.length && guard < 900; guard++) {
      const i = r.beat,
        b = BEATS[i];
      if (b.act === 'talk') {
        const f = FOLK[b.who!];
        expect(folkNear(f.x + 1, ground(f.x, f.z), f.z, r.woken), `${f.name} is there`).toBe(b.who);
        r.nextBeat();
      } else if (b.act === 'fight') {
        const band = r.camps.foes.filter((f) => BANDS[f.camp - BAND]?.beat === i);
        expect(band.length).toBeGreaterThan(0);
        r.camps.update(DT, [], true);
        expect(band.every((f) => !f.down)).toBe(true);
        for (const f of band) r.wound(f.id, 0, 99);
        r.camps.update(DT, [], true);
        p.go(0.05);
      } else if (b.act === 'light') {
        r.light(b.which!);
        p.go(0.05);
      } else if (b.act === 'wyrm') {
        r.befriend(b.which!);
        p.go(0.05);
      } else if (b.act === 'pick') {
        const wrong = (b.which! + 1) % b.spots.length;
        p.at(b.spots[wrong]);
        expect([p.run.sign, p.run.act(), r.beat]).toEqual([b.tells![wrong], 'no', i]);
        p.at(b.spots[b.which!]);
        expect(p.run.act()).toBe('no'); // (guessing round and round is no quicker than thinking)
        p.go(4.1);
        expect(p.run.act()).toBe('yes');
      } else if (b.act === 'pursue') {
        const q = p.run.quarry(0.2);
        p.at(q).go(0.4);
      } else if (b.act === 'align') {
        RINGS.to.forEach((to, k) => {
          while ((RINGS.from[k] + r.ring(k)) % 8 !== to && r.beat === i) {
            p.at(b.spots[k]);
            expect(p.run.act()).toBe('yes');
          }
        });
        p.go(0.05);
      } else if (b.act === 'choose') {
        p.at(b.spots[1]);
        expect(p.run.act()).toBe('yes');
        expect(r.answer).toBe(2);
      } else if (b.act === 'walk') {
        p.at(p.run.elder()!).go(0.05);
        while (r.beat === i && p.run.elder()!.going) p.go(0.5);
      } else {
        const n = b.act === 'order' ? b.spots.findIndex((_, k) => !r.hasBit(k)) : p.run.next;
        p.at(p.run.place(Math.max(0, n)));
        if (b.act === 'order') p.run.act();
        p.go(0.05);
      }
      if (r.beat !== i) seen.push(b.act);
    }
    expect(r.beat).toBe(BEATS.length);
    expect(new Set(seen).size).toBe(18);
    expect(p.fight.most).toBe(12);
    const again = new Realm();
    again.load(r.save());
    expect([again.beat, again.answer, again.woken]).toEqual([BEATS.length, 2, true]);
  });
  it('keeps the lost city shut until its name is known', () => {
    const p = new One().at({ x: MIST.x - MIST.r - 4, z: MIST.z });
    p.go(4, { x: 1 });
    expect(Math.hypot(p.me.x - MIST.x, p.me.z - MIST.z)).toBeGreaterThanOrEqual(MIST.r);
    expect(p.me.did).toContain('mist');
    // nor from above
    p.me.callBike();
    p.me.fly = true;
    p.me.put(MIST.x, 60, MIST.z);
    p.go(DT * 2);
    expect(Math.hypot(p.me.x - MIST.x, p.me.z - MIST.z)).toBeGreaterThanOrEqual(MIST.r);
    while (p.r.beat < REVEAL) p.r.nextBeat();
    const q = new One(p.r).at({ x: MIST.x - MIST.r - 4, z: MIST.z }).go(3, { x: 1 });
    expect(Math.hypot(q.me.x - MIST.x, q.me.z - MIST.z)).toBeLessThan(MIST.r);
    const gate = FOLK.findIndex((f) => f.late);
    expect([folkNear(FOLK[gate].x, ground(FOLK[gate].x, FOLK[gate].z), FOLK[gate].z, p.r.woken), WOKEN > REVEAL]).toEqual([-1, true]);
  });
  it('the birds must be woken in order, and a wrong one starts the song again', () => {
    const p = new One();
    until(p.r, 'order', 4);
    const s = BEATS[p.r.beat].spots,
      wake = (i: number) => p.at(s[i]).run.act();
    expect([wake(0), wake(1), wake(3), p.r.hasBit(0), wake(0), wake(1), wake(2), wake(3)]).toEqual(['yes', 'yes', 'no', false, 'yes', 'yes', 'yes', 'yes']);
  });
  it('still tells what was found last, though finding it ends the part', () => {
    const p = new One(),
      i = BEATS.findIndex((b) => b.act === 'listen' && b.chapter === 4),
      { spots } = BEATS[i];
    while (p.r.beat < i) p.r.nextBeat();
    for (let d = 0; d < 8; d++) p.r.light(d);
    p.go(0.1);
    p.r.told.length = 0;
    for (const s of [spots[2], spots[0], spots[1]]) p.at(s).go(0.1);
    expect(p.r.told.filter((t) => t.kind === 'bit' || t.kind === 'beat')).toEqual([{ kind: 'bit', n: 2 }, { kind: 'bit', n: 0 }, { kind: 'beat', beat: i + 1, last: 1 }]);
  });
  it('asks for a different number of turns of each ring', () => {
    expect(new Set([0, ...RINGS.to.map((to, i) => (to - RINGS.from[i] + 8) % 8)]).size).toBe(4);
  });
  it('one runner can keep both wheels turning alone; friends must stand at both', () => {
    const p = new One();
    until(p.r, 'hold', 3);
    const [a, b] = BEATS[p.r.beat].spots,
      i = p.r.beat;
    // by the bridges, on foot
    expect(p.run.going).toBeNull();
    p.at(a).go(0.1);
    expect(p.run.going).toEqual({ n: 1, secs: 11 });
    p.go(9, () => ({ x: Math.sign(b.x - p.me.x), sprint: true }));
    expect(p.r.beat).toBe(i + 1);
    const q = new One();
    until(q.r, 'hold', 3);
    q.me.friends.push(nearby(q.me));
    q.at(a).go(0.1).at({ x: a.x, z: a.z - 12 }).go(3).at(b).go(0.1);
    expect(q.r.beat).toBe(i);
    q.r.touchBit(0);
    q.go(0.05);
    expect(q.r.beat).toBe(i + 1);
  });
  it('friends take turns with the feather, and it leads over solid footing up to the decks', () => {
    const p = new One(),
      i = BEATS.findIndex((b) => b.look === 'feather'),
      { spots } = BEATS[i];
    for (let d = 0; d < 8; d++) p.r.light(d);
    while (p.r.beat < i) p.r.nextBeat();
    for (const s of [...spots, ...BEATS.find((b) => b.look === 'book')!.spots]) {
      const q = new One().at(s).go(0.4);
      expect([q.me.grounded, Math.abs(q.me.y - s.y) < 0.6], `${s.x},${s.y},${s.z}`).toEqual([true, true]);
    }
    p.me.friends.push(nearby(p.me, 1));
    p.at(spots[0]).go(0.05).at(spots[1]).go(0.05);
    expect([p.r.hasBit(0), p.r.hasBit(1), p.run.turns]).toEqual([true, false, true]);
    p.r.giveBit(1, 1);
    p.at(spots[2]).go(0.05);
    expect(p.r.hasBit(2)).toBe(true);
  });
  it('the hidden bird is found by ear alone, and friends each hear a different one', () => {
    const p = new One();
    until(p.r, 'listen', 4);
    const { spots } = BEATS[p.r.beat];
    p.at({ x: 0, z: 0 });
    expect([p.run.mark, p.run.heard]).toEqual([TOWNS[4], null]);
    p.at(arrival(4));
    expect(p.run.mark).toBe(null);
    // walking toward what grows louder does find each
    const near = p.run.heard!.far;
    p.at({ x: spots[0].x + 6, z: spots[0].z });
    expect(p.run.heard!.far).toBeLessThan(near);
    p.at({ x: spots[2].x, z: spots[2].z });
    expect(p.run.heard).toMatchObject({ above: true });
    for (const slots of [[0, 1], [0, 2], [1, 2], [0, 1, 2]]) {
      const heard = slots.map((slot) => {
        const o = new One(p.r, slot).at(arrival(4));
        for (const s of slots) if (s !== slot) o.me.friends.push(nearby(o.me, s));
        return o.run.heard?.far;
      });
      expect(new Set(heard).size, `${slots}`).toBe(slots.length);
      expect(heard).not.toContain(undefined);
    }
  });
  it('the words blow over open ground, slower than one who runs, and friends must share them', () => {
    const p = new One();
    for (let d = 0; d < 8; d++) p.r.light(d);
    until(p.r, 'catch');
    const n = BEATS[p.r.beat].spots.length;
    for (let i = 0; i < n; i++) for (let t = 0; t < 120; t += 0.2) {
      const a = driftAt(i, t),
        b = driftAt(i, t + 0.05);
      expect(Math.hypot(b.x - a.x, b.z - a.z) * 20).toBeLessThan(7.2);
      expect(ground(a.x, a.z), `${i} ${t}`).toBeGreaterThan(SEA + 0.5);
      for (const s of p.r.near(a.x, a.z)) if (a.y > s.y0 && a.y < s.y1) expect(s.r ? Math.hypot(a.x - s.x, a.z - s.z) > s.r : Math.abs(a.x - s.x) > s.hx || Math.abs(a.z - s.z) > s.hz, `${i} ${t}`).toBe(true);
    }
    p.me.friends.push(nearby(p.me, 1));
    for (let i = 0; i < 3; i++) p.at(p.run.place(i)).go(0.05);
    expect([p.r.hasBit(0), p.r.hasBit(1), p.r.hasBit(2), p.run.full]).toEqual([true, true, false, true]);
    // the friend goes home: nothing is stuck
    p.me.friends.length = 0;
    expect(p.run.full).toBe(false);
  });
  it('the old man walks only when someone is with him, through no walls, and everyone sees him in one place', () => {
    const p = new One(),
      { r } = p;
    until(r, 'walk');
    const at = r.beat,
      where = () => p.run.elder()!,
      start = where();
    p.at({ x: start.x + 20, z: start.z }).go(3);
    expect([where().x, where().going]).toEqual([start.x, false]);
    p.at(start);
    for (let t = 0; r.beat === at && t < 120; t += 0.25) {
      p.go(0.25);
      if (r.beat !== at) break;
      const e = where();
      for (const s of r.near(e.x, e.z)) if (s.y1 > e.y + 0.4 && s.y0 < e.y + 1.7) expect(s.r ? Math.hypot(e.x - s.x, e.z - s.z) > s.r + 0.3 : Math.abs(e.x - s.x) > s.hx + 0.3 || Math.abs(e.z - s.z) > s.hz + 0.3, `${e.x},${e.z}`).toBe(true);
      for (const f of FOLK) if (f !== FOLK[BEATS[at].who!]) expect(Math.hypot(f.x - e.x, f.z - e.z), f.name).toBeGreaterThan(1.2);
      const late = new Realm();
      late.merge(r.marks);
      late.clock = r.clock;
      expect(new JourneyRun(late, new Explorer(late, 1)).elder()).toEqual(e);
      if (!e.going) p.at(e);
    }
    expect(r.beat).toBe(at + 1);
  });
  it('with a friend, one walks beside the old man and the other goes ahead with the lamp', () => {
    const p = new One();
    until(p.r, 'walk');
    const e = p.run.elder()!,
      [first] = BEATS[p.r.beat].spots,
      f = { ...friend(e.x, e.z), slot: 1 };
    p.me.friends.push(f);
    p.at(e).go(0.1);
    expect(p.r.hasBit(0)).toBe(false);
    [f.x, f.y, f.z] = [first.x, first.y, first.z];
    p.go(0.1);
    expect([p.r.hasBit(0), p.run.elder()!.going]).toEqual([true, true]);
  });
  it('one runner can wake all four houses; they fall asleep again if left', () => {
    const p = new One();
    while (BEATS[p.r.beat].look !== 'doors' || BEATS[p.r.beat].act !== 'hold') p.r.nextBeat();
    const at = p.r.beat,
      { spots } = BEATS[at];
    p.at(spots[0]).go(0.1).at({ x: TOWNS[7].x, z: TOWNS[7].z + 8 }).go(17);
    expect(p.run.turning(0)).toBe(false);
    p.at(spots[0]).go(0.1);
    // on foot, round the square rather than through the huts
    const c = TOWNS[7];
    for (const s of [{ x: c.x - 18, z: c.z - 8 }, { x: c.x - 18, z: c.z + 12 }, spots[1], { x: c.x - 4, z: c.z + 20 }, spots[2], spots[3]])
      for (let t = 0; t < 8 && Math.hypot(s.x - p.me.x, s.z - p.me.z) > 1.5 && p.r.beat === at; t += DT) {
        const l = Math.hypot(s.x - p.me.x, s.z - p.me.z);
        p.go(DT, { x: (s.x - p.me.x) / l, z: (s.z - p.me.z) / l, sprint: true });
      }
    expect(p.r.beat).toBe(at + 1);
  });
  it('friends take turns with the birds, and share whatever either finds', () => {
    const a = new One(),
      b = new One(new Realm(), 1);
    for (const p of [a, b]) p.me.friends.push(nearby(p.me));
    until(a.r, 'order', 4);
    b.r.merge(a.r.marks);
    const s = BEATS[a.r.beat].spots;
    expect(a.at(s[0]).run.act()).toBe('yes');
    expect(a.at(s[1]).run.act()).toBe('turns');
    b.r.merge(a.r.marks);
    expect(b.at(s[1]).run.act()).toBe('yes');
    a.r.merge(b.r.marks);
    expect(a.at(s[2]).run.act()).toBe('yes');
    b.r.merge(a.r.marks);
    expect(b.at(s[3]).run.act()).toBe('yes');
    b.go(0.05);
    a.r.merge(b.r.marks);
    a.r.update(DT);
    expect(a.r.told).toContainEqual({ kind: 'beat', beat: b.r.beat, last: 3 });
  });
  it('alone the picture on the sighting stone stays a while; with friends only the one on it sees it', () => {
    const p = new One();
    until(p.r, 'align');
    const s = BEATS[p.r.beat].spots;
    p.at(s[3]).go(0.1).at(s[0]).go(1);
    expect(p.run.sight).toBe(true);
    p.me.friends.push(nearby(p.me));
    expect(p.run.sight).toBe(false);
    p.at(s[3]);
    expect(p.run.sight).toBe(true);
  });
  it('the rider in the coat outruns a stag and not a motorbike that sprints, and stays on land', () => {
    let slow = 99,
      fast = 0;
    for (let t = 0; t < 60; t += 0.25) {
      const a = quarryAt(t),
        b = quarryAt(t + 0.1),
        v = Math.hypot(b.x - a.x, b.z - a.z) * 10;
      slow = Math.min(slow, v);
      fast = Math.max(fast, v);
      expect(ground(a.x, a.z)).toBeGreaterThan(SEA);
    }
    expect(slow).toBeGreaterThan(18);
    expect(fast).toBeLessThan(29);
  });
  it('takes three catches, and it leaps ahead after each; friends see it in the same place', () => {
    const p = new One(),
      { r } = p;
    until(r, 'pursue');
    r.update(DT);
    const on = r.beat,
      gap = () => Math.hypot(p.run.quarry().x - p.me.x, p.run.quarry().z - p.me.z),
      catchUp = () => (p.at(p.run.quarry()), p.run.update(), r.update(DT));
    catchUp();
    catchUp(); // (still holding on: that is one catch, not two)
    expect([r.hasBit(0), r.hasBit(1)]).toEqual([true, false]);
    const one = new Realm(),
      other = new JourneyRun(one, new Explorer(one, 1));
    one.merge(r.marks);
    one.clock = r.clock;
    expect(other.quarry()).toEqual(p.run.quarry());
    const before = p.run.quarry();
    p.at(before).go(3.2);
    expect(gap()).toBeGreaterThan(60);
    catchUp();
    p.go(3.2);
    expect(r.beat).toBe(on);
    catchUp();
    expect(r.beat).toBe(on + 1);
  });
  it('an old save still reads, whatever has been built since', () => {
    const r = new Realm();
    for (const d of [0, 3, 11]) r.light(d);
    r.beginDeed(7);
    r.winDeed();
    r.takeSeed(20);
    const old = r.save().slice(0, 12 + 6 + 21 + 6 + 48),
      n = new Realm();
    n.load(old);
    expect([n.lights, n.deedDone(7), n.deeds, n.seed(20), n.seeds, n.beat, n.camps.won]).toEqual([3, true, 1, true, 1, 0, 0]);
  });
});

describe('people with wishes of their own', () => {
  const beat = (goal: string) => BEATS.find((b) => b.goal.startsWith(goal))!,
    [mohan, kumbha, meera] = [1, 2, 6];
  it('do not call out while your mission is about them', () => {
    expect(concerns(beat('Ask Meera about people'), meera)).toBe(true);
    expect(concerns(beat('Step round behind Meera'), meera)).toBe(true);
    expect(concerns(beat('Ask Meera about people'), kumbha)).toBe(false);
    expect(concerns(beat('Drive the grey coats out of the east'), meera)).toBe(false);
    for (const who of [mohan, kumbha, meera]) expect(concerns(beat('Ask in the village'), who)).toBe(true);
    expect(concerns(null, meera)).toBe(false);
  });
});
