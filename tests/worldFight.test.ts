import { describe, expect, it } from 'vitest';
import { CAMPS, CAMP_R, FOES, STAMINA_OF, TENTS, type Foe, type Target } from '../src/core/world/Camps';
import { ARMS, BOW } from '../src/core/world/Arms';
import { Explorer, still, type Wish } from '../src/core/world/Explorer';
import { Fight, type Fought } from '../src/core/world/Fight';
import { ASCENT_SITES, TOWNS, ground, steep } from '../src/core/world/Land';
import { Realm } from '../src/core/world/Realm';
import { CHAMPIONS, DEEDS } from '../src/core/world/Deeds';
import { SharedWorld } from '../src/net/SharedWorld';
import type { SharedField } from '../src/core/types';

const DT = 1 / 60;
class Player {
  me: Explorer;
  fight: Fight;
  log: Fought[] = [];
  constructor(readonly realm: Realm, slot = 0) {
    this.me = new Explorer(realm, slot);
    this.fight = new Fight(realm, this.me);
  }
  at(x: number, z: number): this {
    this.me.put(x, ground(x, z), z);
    return this;
  }
  get target(): Target {
    return { slot: this.me.slot, x: this.me.x, y: this.me.y, z: this.me.z, down: this.fight.down > 0 };
  }
  move(w: Partial<Wish> = {}, strike = false, dodge = false): void {
    this.fight.update(DT, { x: w.x ?? 0, z: w.z ?? 0, strike, dodge });
    this.me.update(DT, { ...still(), ...w });
    this.log.push(...this.fight.did.splice(0));
  }
}
const toward = (p: Player, f: { x: number; z: number }, k = 1) => {
  const d = Math.hypot(f.x - p.me.x, f.z - p.me.z) || 1;
  return { x: (k * (f.x - p.me.x)) / d, z: (k * (f.z - p.me.z)) / d };
};
/** Fights as a person would who watches for the glint: strikes when near, rolls through each blow. */
function play(p: Player, camp: number, secs: number): boolean {
  const c = p.realm.camps;
  for (let t = 0; t < secs && !c.cleared(camp); t += DT) {
    p.realm.update(DT);
    const foes = c.foes.filter((f) => f.camp === camp && !f.down).sort((a, b) => Math.hypot(a.x - p.me.x, a.z - p.me.z) - Math.hypot(b.x - p.me.x, b.z - p.me.z)),
      threat = foes.find((f) => c.lands(f, p.me.x, p.me.y, p.me.z, 0.8) && c.charge(f) > 0.88),
      prey = foes.find((f) => c.open(f)) ?? foes.find((f) => !c.guarded(f, p.me.x, p.me.z)) ?? foes[0];
    if (threat && !p.fight.roll) p.move(toward(p, threat), false, true);
    else if (prey) p.move(toward(p, prey, Math.hypot(prey.x - p.me.x, prey.z - p.me.z) > 1.8 ? 1 : 0), Math.hypot(prey.x - p.me.x, prey.z - p.me.z) < 3.2 && !c.guarded(prey, p.me.x, p.me.z));
    else p.move();
    c.update(DT, [p.target], true);
  }
  return c.cleared(camp);
}

describe('camps in the land', () => {
  it('stand on dry, gentle ground, clear of every town and ascent', () => {
    CAMPS.forEach((c) => {
      for (const s of ASCENT_SITES) expect(Math.hypot(s.x - c.x, s.z - c.z), c.name).toBeGreaterThan(s.r + 14 + CAMP_R - 4);
      for (const s of TOWNS) expect(Math.hypot(s.x - c.x, s.z - c.z), c.name).toBeGreaterThan(s.r + 12);
      for (let i = 0; i < 16; i++) {
        const x = c.x + Math.cos(i) * (i * 1.5), z = c.z + Math.sin(i) * (i * 1.5);
        expect(ground(x, z), c.name).toBeGreaterThan(-0.9);
        expect(steep(x, z).ny).toBeGreaterThan(0.8);
      }
    });
    expect(FOES.length).toBeLessThan(75);
  });
  it.each(CAMPS.map((_, i) => i))('camp %s can be won alone by someone who watches and dodges', (i) => {
    const p = new Player(new Realm()).at(CAMPS[i].x + 14, CAMPS[i].z);
    expect(play(p, i, 150)).toBe(true);
    expect(p.fight.most).toBe(5);
    // the first camp teaches; from then on a captain has to be outplayed
    if (CAMPS[i].who.includes(2)) expect(p.log).toContain('perfect');
  });
  it.each(CHAMPIONS.map((c, i) => [i, c.dim, c.name] as const))('champion %i (%iD, %s) falls to a careful player with the first sword, and flattens an idle one', (i) => {
    const c = CHAMPIONS[i],
      idle = new Player(new Realm()).at(c.x, c.z - 2);
    idle.realm.beginDeed(c.deed);
    let first = 0;
    for (let t = 0; t < 20 && !idle.fight.down; t += DT) {
      idle.realm.update(DT);
      idle.move();
      idle.realm.camps.update(DT, [idle.target], true);
      if (!first && idle.log.includes('hurt')) first = t;
    }
    expect(first).toBeGreaterThan(2.5);
    expect(idle.fight.down).toBeGreaterThan(0);
    const p = new Player(new Realm()).at(c.x, c.z - 4);
    p.realm.beginDeed(c.deed);
    expect(play(p, CAMPS.length + i, 150)).toBe(true);
  });
  it('hurts whoever just stands there, one attacker at a time', () => {
    const r = new Realm(), p = new Player(r).at(CAMPS[0].x + 6, CAMPS[0].z);
    let crowd = 0;
    for (let t = 0; t < 25 && !p.fight.down; t += DT) {
      r.update(DT);
      p.move();
      r.camps.update(DT, [p.target], true);
      crowd = Math.max(crowd, r.camps.foes.filter((f) => f.state === 'wind' || f.state === 'strike').length);
    }
    expect(p.log).toContain('down');
    expect(crowd).toBe(1);
    // alone, you wake with every heart somewhere near, but out of their sight
    const fell = { x: p.me.x, z: p.me.z };
    for (let t = 0; t < 3; t += DT) p.move();
    const far = Math.hypot(p.me.x - fell.x, p.me.z - fell.z);
    expect([p.fight.hp, p.fight.down, far > 30, far <= Math.hypot(fell.x - 3, fell.z - 12)]).toEqual([4, 0, true, true]);
  });
  it('a champion beaten in the middle of a blow does not keep every other doubt waiting for its turn', () => {
    const r = new Realm(), c = CHAMPIONS[0], p = new Player(r).at(c.x, c.z + 3), step = () => (r.update(DT), p.move(), r.camps.update(DT, [p.target], true)),
      foe = r.camps.foes.find((f) => f.camp === CAMPS.length)!;
    r.beginDeed(c.deed);
    for (let i = 0; i < 1200 && foe.state !== 'wind'; i++) (step(), (p.fight.hp = 4));
    expect(foe.state).toBe('wind');
    r.wound(foe.id, 0, 99);
    r.winDeed(); // in the same moment
    step();
    p.at(CAMPS[0].x + 6, CAMPS[0].z);
    let hurt = false;
    for (let i = 0; i < 1500 && !hurt; i++) (step(), (hurt = p.fight.hp < 4));
    expect(hurt).toBe(true);
  });
  describe('each kind asks for something else', () => {
    /** Someone standing 6 m before the first of a kind, facing it, until its blow is over. */
    const duel = (kind: number, near: number, act: (p: Player, f: Foe) => void) => {
      const r = new Realm(), f = r.camps.foes.find((q) => q.kind === kind && q.camp < CAMPS.length)!;
      for (const o of r.camps.foes) if (o.camp === f.camp && o !== f) r.wound(o.id, 1, 99);
      const p = new Player(r).at(f.x + near, f.z);
      for (let i = 0; i < 900 && f.state !== 'after' && !f.down; i++) {
        r.update(DT);
        act(p, f);
        r.camps.update(DT, [p.target], true);
      }
      expect(f.state === 'after' || f.down > 0).toBe(true);
      return { p, f, r };
    };
    const stand = (p: Player) => p.move();
    it.each([[1, 9, 1], [5, 3, 2], [6, 5, 1]])('kind %i hurts whoever stands still, by %3$i', (kind, near, much) => {
      expect(4 - duel(kind, near, stand).p.fight.hp).toBe(much);
    });
    it('a sword’s second blow is a wide one and leads into a third; walk off, and it does not come', () => {
      const run = (leave: boolean) => {
        const r = new Realm(), c = r.camps, f = c.foes.find((q) => q.kind === 0 && q.camp < CAMPS.length)!;
        for (const o of c.foes) if (o.camp === f.camp && o !== f) r.wound(o.id, 1, 99);
        const who: Target = { slot: 0, x: f.x + 2, y: ground(f.x + 2, f.z), z: f.z, down: false },
          blows: { shape: string; at: number; aside: boolean }[] = [];
        let was = '';
        for (let i = 0; i < 1500 && blows.length < 4; i++) {
          r.update(DT);
          c.update(DT, [who], true);
          // someone two metres off, squarely to one side of it
          if (f.state === 'strike' && was !== 'strike') blows.push({ shape: c.shape(f), at: i * DT, aside: c.lands(f, f.x + Math.cos(f.face + 0.1) * 2, ground(f.x, f.z), f.z - Math.sin(f.face + 0.1) * 2) || c.lands(f, f.x + Math.cos(f.face - 0.1) * 2, ground(f.x, f.z), f.z - Math.sin(f.face - 0.1) * 2) });
          if (leave && blows.length === 2) who.x = f.x + 7;
          was = f.state;
        }
        return blows;
      };
      const [one, two, three, four] = run(false);
      expect([one, two, three, four].map((b) => b.shape)).toEqual(['cut', 'sweep', 'sweep', 'cut']);
      expect([one, two, three, four].map((b) => b.aside)).toEqual([false, true, true, false]);
      // time enough to see each of them coming
      expect(three.at - two.at).toBeGreaterThan(0.9);
      expect(three.at - two.at).toBeLessThan(four.at - three.at);
      // out of reach, the pair is broken off, and begins again with a straight one
      const alone = run(true);
      expect(alone[2]?.shape ?? 'cut').toBe('cut');
    });
    it('an arrow is stepped aside from, or sent back by a swing', () => {
      const aside = duel(1, 9, (p, f) => p.move(f.state === 'strike' ? { z: 1 } : {}));
      expect(aside.p.fight.hp).toBe(4);
      const back = duel(1, 9, (p, f) => ((p.me.face = Math.atan2(f.x - p.me.x, f.z - p.me.z)), p.move({}, f.state === 'strike')));
      expect(back.p.fight.hp).toBe(4);
      expect(back.p.log).toContain('returned');
      expect(back.r.camps.hp(back.f)).toBe(0);
    });
    it('a hammer’s ring is jumped', () => {
      const { p } = duel(5, 3, (q, f) => q.move({ jump: f.state === 'wind' && f.t > 1.2 }));
      expect(p.fight.hp).toBe(4);
    });
    it('a bell guards the others from every side until its ringer is struck', () => {
      const r = new Realm(), c = r.camps, bell = c.foes.find((f) => f.kind === 7)!, mate = c.foes.find((f) => f.camp === bell.camp && f.kind === 0)!;
      expect(c.guarded(mate, mate.x - Math.sin(mate.face) * 2, mate.z - Math.cos(mate.face) * 2)).toBe(true);
      expect(c.guarded(bell, bell.x + 1, bell.z)).toBe(false);
      r.wound(bell.id, 0, 99);
      c.update(DT, [], true);
      expect(c.guarded(mate, mate.x + 1, mate.z)).toBe(false);
    });
    it('every camp has its own company, and nobody is stronger than whoever an old save remembers there', () => {
      expect(new Set(CAMPS.map((c) => [...c.who].sort().join())).size).toBe(CAMPS.length);
      const old = [[0, 0, 3], [0, 3, 2], [0, 0, 3, 2], [0, 3, 3, 2], [0, 0, 3, 3, 2], [0, 0, 3, 2, 2], [0, 3, 0, 2], [0, 0, 3, 3, 2], [0, 3, 2, 2], [0, 0, 3, 2, 2]] as const;
      CAMPS.forEach((c, i) => (expect(c.who.length).toBe(old[i].length), c.who.forEach((k, j) => expect(STAMINA_OF[k]).toBeLessThanOrEqual(STAMINA_OF[old[i][j]]))));
    });
  });
  it('running costs breath only while someone is after you', () => {
    const r = new Realm(), p = new Player(r).at(60, 5);
    p.me.chased = false;
    for (let i = 0; i < 240; i++) p.me.update(DT, { ...still(), x: 1, sprint: true });
    expect(p.me.stamina).toBe(p.me.most);
    p.at(60, 5).me.chased = true;
    for (let i = 0; i < 240; i++) p.me.update(DT, { ...still(), x: 1, sprint: true });
    expect(p.me.stamina).toBeLessThan(p.me.most - 3);
  });
  it('keeps everyone out of the tents', () => {
    const r = new Realm(), t = TENTS[0].solid, p = new Player(r).at(t.x + 5, t.z);
    let me = 9, them = 9;
    for (let i = 0; i < 600; i++) {
      r.update(DT);
      p.fight.hp = 4;
      p.move(toward(p, t));
      r.camps.update(DT, [p.target], true);
      if (!p.fight.down) me = Math.min(me, Math.hypot(p.me.x - t.x, p.me.z - t.z));
      for (const f of r.camps.foes) for (const q of TENTS) them = Math.min(them, Math.hypot(f.x - q.solid.x, f.z - q.solid.z));
    }
    expect(me).toBeGreaterThan(t.r);
    expect(them).toBeGreaterThan(t.r);
  });
  it('lets go of whoever leaves, and walks home', () => {
    const r = new Realm(), p = new Player(r).at(CAMPS[0].x + 8, CAMPS[0].z);
    for (let i = 0; i < 60; i++) (r.update(DT), r.camps.update(DT, [p.target], true));
    expect(r.camps.foes[0].at).toBe(0);
    p.at(0, 12);
    for (let i = 0; i < 900; i++) (r.update(DT), r.camps.update(DT, [p.target], true));
    expect(r.camps.foes.slice(0, 3).map((f) => f.state)).toEqual(['camp', 'camp', 'camp']);
  });
});

describe('fighting together', () => {
  const captain = (r: Realm) => r.camps.foes.find((f) => f.kind === 2)!;
  it('a captain is open from behind to one friend while it faces the other', () => {
    const r = new Realm(), f = captain(r), a = new Player(r, 0), b = new Player(r, 1);
    f.face = 0;
    a.at(f.x, f.z + 1.6).me.face = Math.PI;
    b.at(f.x, f.z - 1.6).me.face = 0;
    for (let i = 0; i < 20; i++) (a.move({}, i === 0), b.move({}, i === 0));
    expect(a.log).toContain('clang');
    expect(b.log).toContain('hit');
    expect(r.camps.hp(f)).toBe(STAMINA_OF[2] - 1);
  });
  it('a friend standing by lifts you up; nobody near, you wait', () => {
    const r = new Realm(), a = new Player(r).at(95, 40);
    const near = { x: 95, y: a.me.y, z: 41, mode: 'walk' as const, layer: 0, small: false, flip: false };
    a.fight.hp = 0;
    a.fight.down = 0.01;
    a.me.friends = [{ ...near, x: 0, z: 0 }];
    for (let i = 0; i < 300; i++) a.move({ x: 1 });
    expect(a.fight.down).toBeGreaterThan(4);
    expect(a.me.x).toBeCloseTo(95, 0);
    a.me.friends = [near];
    for (let i = 0; i < 100; i++) a.move();
    expect([a.fight.down, a.fight.hp]).toEqual([0, 2]);
  });
  it('blows from two players at the same moment both count, and the guest sees the host’s doubts move', () => {
    const ra = new Realm(), rb = new Realm(), na = new SharedWorld(), nb = new SharedWorld();
    const fields = (r: Realm, host: boolean): SharedField[] => [
      { key: 'm', kind: 'max', get: () => r.marks.slice(), set: (v) => r.merge(v as number[]) },
      { key: 'f', kind: 'host', get: () => r.camps.report(), set: (v) => { if (!host) r.camps.hear(v as number[]); } },
    ];
    na.bind(1, fields(ra, true));
    nb.bind(1, fields(rb, false));
    const who = [{ slot: 0, x: 200, y: 0, z: 0, down: false }, { slot: 1, x: CAMPS[0].x + 9, y: ground(CAMPS[0].x + 9, CAMPS[0].z), z: CAMPS[0].z, down: false }];
    let now = 0;
    const pass = (secs: number) => {
      for (let t = 0; t < secs; t += 0.05) {
        now += 50;
        for (const r of [ra, rb]) r.update(0.05);
        ra.camps.update(0.05, who, true);
        rb.camps.update(0.05, who, false);
        const pa = na.collectLocal(true, now), pb = nb.collectLocal(false, now);
        if (pa) nb.applyRemote(pa, true, false, now);
        if (pb) na.applyRemote(pb, false, true, now);
      }
    };
    pass(1.5);
    // the host is far away, and still the guest is hunted
    expect(rb.camps.foes[0].at).toBe(1);
    expect(Math.hypot(ra.camps.foes[0].x - rb.camps.foes[0].x, ra.camps.foes[0].z - rb.camps.foes[0].z)).toBeLessThan(1);
    ra.wound(0, 0, 1);
    rb.wound(0, 1, 1);
    pass(0.5);
    expect([ra.camps.hp(ra.camps.foes[0]), rb.camps.hp(rb.camps.foes[0])]).toEqual([STAMINA_OF[0] - 2, STAMINA_OF[0] - 2]);
    for (const i of [0, 1, 2]) rb.wound(i, 1, 9);
    pass(0.5);
    expect(ra.camps.cleared(0)).toBe(true);
    expect(ra.camps.told.filter((t) => t.kind === 'camp').length).toBe(1);
  });
  it('a save keeps the camps you sent home, quietly', () => {
    const r = new Realm(), c = new Realm();
    for (const f of r.camps.foes) if (f.camp === 1) r.wound(f.id, 2, 20);
    r.wound(0, 0, 1);
    c.load(r.save());
    c.camps.update(DT, [], true);
    expect([c.camps.won, c.camps.cleared(1), c.camps.hp(c.camps.foes[0]), c.camps.told.length]).toEqual([1, true, STAMINA_OF[0], 0]);
    // and one from before there were camps still loads
    const old = new Realm();
    old.load(r.save().slice(0, 12 + 6 + 21)); // from before there were camps
    expect(old.camps.won).toBe(0);
  });
});

describe('jumping feels as pressed', () => {
  const high = (cut: boolean) => {
    const e = new Explorer(new Realm());
    e.put(0, ground(0, 14), 14);
    const from = e.y;
    let top = 0;
    e.update(DT, { ...still(), jump: true });
    for (let i = 0; i < 80; i++) (e.update(DT, { ...still(), cut }), (top = Math.max(top, e.y - from)));
    return top;
  };
  it('a tap is a hop, a hold is a leap', () => {
    expect(high(true)).toBeLessThan(high(false) * 0.72);
    expect(high(true)).toBeGreaterThan(0.6);
  });
  it('a press just before landing still jumps, and does not open the cloth', () => {
    const e = new Explorer(new Realm());
    e.put(0, ground(0, 14), 14);
    e.update(DT, { ...still(), jump: true });
    while (!(e.vy < 0 && e.y - ground(e.x, e.z) < 0.5)) e.update(DT, still());
    e.did.length = 0;
    e.update(DT, { ...still(), jump: true });
    for (let i = 0; i < 12; i++) e.update(DT, still());
    expect(e.did).toContain('jump');
    expect(e.did).not.toContain('glide');
  });
});

describe('holding the aim', () => {
  const from = (p: Player) => ({ x: p.me.x, y: p.me.y + 1.6, z: p.me.z }),
    setup = () => {
      const p = new Player(new Realm()), foes = p.realm.camps.foes.filter((f) => f.camp === 0), a = foes[0];
      p.at(a.x + 8, a.z);
      return { p, foes, a, look: { x: -1, y: 0, z: 0 } };
    };
  it('a blade keeps to the one looked at, though another comes nearer, and faces it while stepping aside', () => {
    const { p, foes, a, look } = setup(), b = foes[1];
    const hold = (strike = false) => {
      p.fight.update(DT, { x: 0, z: 1, strike, dodge: false, aim: look, eye: from(p) });
      p.me.update(DT, { ...still(), z: 1 });
    };
    hold();
    const first = p.fight.locked!;
    expect(first.camp).toBe(a.camp);
    const other = first === b ? a : b;
    [other.x, other.z] = [p.me.x + 1.5, p.me.z + 1];
    for (let i = 0; i < 40; i++) hold(i === 20);
    expect(p.fight.locked).toBe(first);
    expect(Math.abs(Math.sin((p.me.face - Math.atan2(first.x - p.me.x, first.z - p.me.z)) / 2))).toBeLessThan(0.1);
    p.fight.update(DT, { x: 0, z: 0, strike: false, dodge: false, aim: look, eye: null });
    expect(p.fight.locked).toBeNull();
    expect(p.me.gaze).toBeNull();
  });
  it('a bow shoots where the view points: at whom it is on, or past everyone', () => {
    const { p, a } = setup();
    p.fight.take(ARMS.findIndex((w) => w.family === BOW));
    const shoot = (dx: number, dy: number, dz: number) => {
      p.fight.shots.length = 0;
      for (let i = 0; i < 120 && !p.fight.shots.length; i++) p.fight.update(DT, { x: 0, z: 0, strike: true, dodge: false, aim: { x: dx, y: dy, z: dz }, eye: from(p) });
      for (let i = 0; i < 60; i++) p.fight.update(DT / 60, { x: 0, z: 0, strike: false, dodge: false });
      return p.fight.shots[0];
    };
    const e = from(p), hit = shoot(a.x - e.x, ground(a.x, a.z) + 1.2 - e.y, a.z - e.z);
    expect(Math.atan2(hit.vx, hit.vz)).toBeCloseTo(Math.atan2(a.x - p.me.x, a.z - p.me.z), 1);
    p.at(a.x + 8, a.z);
    const up = shoot(0.6, 0.8, 0);
    expect(up.vy).toBeGreaterThan(25);
    expect(up.vx).toBeGreaterThan(15);
  });
  it('the wheel goes round the weapons carried', () => {
    const { p } = setup(), f = p.fight;
    f.belt = [0, 5, 9];
    f.arm = 9;
    expect([f.after(1), f.after(-1)]).toEqual([0, 1]);
  });
});

describe('a hard landing', () => {
  const drop = (w: Partial<Wish>, from = 14) => {
    const p = new Player(new Realm()).at(60, 60);
    for (let i = 0; i < 40; i++) p.move(w);
    p.me.put(p.me.x, ground(p.me.x, p.me.z) + from, p.me.z);
    for (let i = 0; i < 300 && !p.me.did.includes('thud') && !p.me.did.includes('land'); i++) (p.me.did.length = 0), p.move(w);
    return p;
  };
  it('goes over into a roll at a run, which takes you onward and ends on your feet', () => {
    const p = drop({ x: 1 });
    expect(p.me.did).toContain('thud');
    expect(p.fight.tuck()).toBe(true);
    const x = p.me.x;
    for (let i = 0; i < 60; i++) p.move();
    expect(p.me.x - x).toBeGreaterThan(2);
    expect([p.fight.roll, p.me.grounded, p.me.mode]).toEqual([0, true, 'walk']);
  });
  it('stays a plain landing when you stand still or are lying down', () => {
    expect(drop({}).fight.tuck()).toBe(false);
    const p = drop({ x: 1 });
    p.fight.down = 1;
    expect(p.fight.tuck()).toBe(false);
  });
});
