import { GIANTS } from '../src/core/world/Giants';
import { describe, expect, it } from 'vitest';
import { FOES, LASTS, RUNS, girthOf, type Foe, type Shape } from '../src/core/world/Camps';
import { AXE, ARMS, GREAT, FAMILIES, RINGS_AT } from '../src/core/world/Arms';
import { Explorer, still, type Did, type Wish } from '../src/core/world/Explorer';
import { Fight, type Fought } from '../src/core/world/Fight';
import { TOWNS, SEA, ground } from '../src/core/world/Land';
import { DISHES, GOLDEN, GOODS, HEARTHS, Larder, NEAR, Pot, STALLS, WIDER, doneness, moments, stallAt } from '../src/core/world/Larder';
import { HERDS, LIES, Quarry, SOFT, SORTS, feeding, type Hunter } from '../src/core/world/Quarry';
import { MARKS, Realm } from '../src/core/world/Realm';
import { box, outside } from '../src/core/world/Solid';
import { ALLY, BIKE, RIDES, wyrmRidden } from '../src/core/world/Towns';
import { BOLT, ECHO, LANES, MAUL, WYRMS } from '../src/core/world/Wyrms';

const DT = 1 / 60,
  axeArm = ARMS.findIndex((a) => a.family === AXE),
  good = (name: string) => GOODS.findIndex((g) => g.name === name);
type Press = { strike?: boolean; held?: boolean; call?: boolean; eye?: boolean; aim?: { x: number; y: number; z: number }; dodge?: boolean };
class Player {
  me: Explorer;
  fight: Fight;
  log: Fought[] = [];
  did: Did[] = [];
  constructor(readonly realm = new Realm(), slot = 0) {
    this.me = new Explorer(realm, slot);
    this.fight = new Fight(realm, this.me);
  }
  at(x: number, z: number, face = 0): this {
    this.me.put(x, ground(x, z), z);
    this.me.face = face;
    return this;
  }
  step(p: Press = {}, w: Partial<Wish> = {}): void {
    this.realm.update(DT);
    const aim = p.aim ?? { x: Math.sin(this.me.face), y: 0, z: Math.cos(this.me.face) };
    this.fight.update(DT, { x: w.x ?? 0, z: w.z ?? 0, strike: !!p.strike, held: p.held, call: p.call, dodge: !!p.dodge, aim, eye: p.eye ? { x: this.me.x, y: this.me.y + 1.6, z: this.me.z } : null });
    this.me.update(DT, { ...still(), ...w });
    this.log.push(...this.fight.did.splice(0));
    this.did.push(...this.me.did.splice(0));
  }
  run(secs: number, p: Press = {}, w: Partial<Wish> = {}): this {
    for (let t = 0; t < secs; t += DT) this.step(p, w);
    return this;
  }
}
/** A stretch of open, level ground with nobody on it. */
const OPEN = (() => {
  for (let x = -240; x < 260; x += 7) for (let z = -240; z < 260; z += 7) {
    const y = ground(x, z);
    if (y < SEA + 2 || TOWNS.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 40) || FOES.some((f) => Math.hypot(f.x - x, f.z - z) < 70) || HERDS.some((h) => Math.hypot(h.x - x, h.z - z) < 40)) continue;
    let flat = true;
    for (let a = 0; a < 6.2 && flat; a += 0.5) for (const r of [6, 14, 24]) flat &&= Math.abs(ground(x + Math.cos(a) * r, z + Math.sin(a) * r) - y) < 0.9;
    if (flat) return { x, z };
  }
  throw new Error('no open ground');
})();
/** Put one plain doubt here, awake to nobody. */
const foeAt = (r: Realm, x: number, z: number, kind = 0): Foe => {
  const f = r.camps.foes.find((o) => o.kind === kind)!;
  [f.x, f.z] = [x, z];
  return f;
};

describe('the axe', () => {
  const armed = () => {
    const p = new Player().at(OPEN.x, OPEN.z);
    p.fight.take(axeArm);
    return p;
  };
  it('leaves the hand when thrown, stays where it lands, and is caught when it is called', () => {
    const p = armed();
    p.step({ eye: true });
    p.step({ eye: true, strike: true });
    p.run(0.6, { eye: true });
    expect(p.log).toContain('throw');
    expect(p.fight.bare).toBe(true);
    expect(p.fight.with.name).toBe('Fists');
    p.run(3, {});
    expect(p.log).toContain('stick');
    const a = p.fight.thrown!;
    expect(a.state).toBe('stuck');
    expect(Math.hypot(a.x - p.me.x, a.z - p.me.z)).toBeGreaterThan(8);
    p.step({ call: true });
    expect(p.fight.thrown!.state).toBe('back');
    p.run(2.5);
    expect([p.fight.thrown, p.fight.bare]).toEqual([null, false]);
    expect(p.log.slice(-1)).toEqual(['catch']);
  });
  it('hurts whoever it meets going out, stays in them, and hurts them again as it is torn out', () => {
    const p = armed(),
      f = foeAt(p.realm, OPEN.x, OPEN.z + 9),
      most = p.realm.camps.hp(f);
    p.step({ eye: true });
    p.step({ eye: true, strike: true });
    p.run(0.9, { eye: true });
    const left = p.realm.camps.hp(f);
    expect(left).toBeLessThanOrEqual(most - 2);
    expect(p.fight.thrown).toMatchObject({ state: 'stuck', foe: f });
    f.x += 3; // (it goes where they go)
    p.step();
    expect(p.fight.thrown!.x).toBeCloseTo(f.x);
    p.step({ call: true });
    expect(p.realm.camps.hp(f)).toBeLessThanOrEqual(left - 2);
  });
  it('throwing and calling, over and over, is not twice as good as chopping', () => {
    const rate = (chop: boolean): number => {
      const p = new Player(),
        w = p.realm.camps.foes.filter((f) => f.kind === 8)[2],
        most = p.realm.camps.hp(w);
      p.fight.take(axeArm);
      for (let i = 0; i < 480; i++) {
        p.at(w.x + 2.4, w.z, -Math.PI / 2);
        p.step(chop ? { strike: i % 4 === 0 } : { eye: true, strike: !p.fight.thrown && i % 4 === 0, call: p.fight.thrown?.state === 'stuck' });
      }
      return most - p.realm.camps.hp(w);
    };
    const chopped = rate(true),
      thrown = rate(false);
    expect(thrown).toBeGreaterThan(chopped);
    expect(thrown).toBeLessThan(chopped * 2);
  });
  it('comes back by itself to someone who walks too far, and is at the side of someone who travels', () => {
    const p = armed();
    p.step({ eye: true });
    p.step({ eye: true, strike: true });
    p.run(3);
    const a = p.fight.thrown!;
    a.x += 75;
    p.step();
    expect(p.fight.thrown!.state).toBe('back');
    p.at(OPEN.x + 260, OPEN.z).run(0.1);
    expect(p.fight.bare).toBe(false);
  });
  /** Look from the camera's place over the shoulder at a spot, and throw. */
  const throwAt = (p: Player, spot: () => { x: number; y: number; z: number }, drift = () => {}) => {
    const look = (strike: boolean) => {
      drift();
      const { me } = p,
        t = spot(),
        e = { x: me.x - Math.cos(me.face) * 0.85 - Math.sin(me.face) * 2.6, y: me.y + 1.8, z: me.z + Math.sin(me.face) * 0.85 - Math.cos(me.face) * 2.6 },
        d = Math.hypot(t.x - e.x, t.y - e.y, t.z - e.z),
        aim = { x: (t.x - e.x) / d, y: (t.y - e.y) / d, z: (t.z - e.z) / d };
      p.realm.update(DT);
      p.fight.update(DT, { x: 0, z: 0, strike, dodge: false, aim, eye: e });
      p.me.update(DT, still());
      p.log.push(...p.fight.did.splice(0));
    };
    for (let i = 0; i < 24; i++) look(false);
    look(true);
    for (let i = 0; i < 110 && p.fight.thrown?.state !== 'stuck'; i++) look(false);
  };
  it('goes where it is aimed: near, far, and at somebody walking across', () => {
    for (const far of [3, 9, 18, 28]) for (const speed of [0, 4]) {
      const p = armed(),
        f = foeAt(p.realm, OPEN.x - speed, OPEN.z + far),
        most = p.realm.camps.hp(f);
      throwAt(p, () => ({ x: f.x, y: ground(f.x, f.z) + 1.2, z: f.z }), () => (f.x += speed * DT));
      expect(p.realm.camps.hp(f), `${far} m, ${speed} m/s`).toBeLessThan(most);
    }
  });
  it('goes where it is aimed up a hill', () => {
    let tried = 0;
    for (let i = 0; i < 4000 && tried < 6; i++) {
      const x = -280 + ((i * 37) % 560),
        z = -280 + ((i * 91) % 560),
        up = ground(x, z + 14) - ground(x, z);
      if (ground(x, z) < SEA + 2 || up < 3.5 || up > 7 || ground(x, z + 1) - ground(x, z) > 0.45 || TOWNS.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 40)) continue;
      const eye = ground(x, z) + 1.6;
      if (Array.from({ length: 13 }, (_, k) => k + 1).some((k) => ground(x, z + k) > eye + ((up - 0.4) * k) / 14 - 0.5) || new Realm().near(x, z + 7, 14).length) continue;
      tried++;
      const p = new Player().at(x, z);
      p.fight.take(axeArm);
      const f = foeAt(p.realm, x, z + 14),
        most = p.realm.camps.hp(f);
      throwAt(p, () => ({ x, y: ground(x, z + 14) + 1.2, z: z + 14 }));
      expect(p.realm.camps.hp(f), `${x}, ${z}, up ${up.toFixed(1)}`).toBeLessThan(most);
    }
    expect(tried).toBeGreaterThan(2);
  });
  it('strikes the very thing under the mark, though the hand is not where the eye is, and stays in a thin trunk', () => {
    for (const far of [4, 10, 22]) for (const step of [1 / 60, 1 / 20]) {
      const p = armed(),
        t = { x: OPEN.x + 0.3, z: OPEN.z + far };
      p.fight.trunk = (x, y, z) => Math.hypot(x - t.x, z - t.z) < 0.25 && y < ground(t.x, t.z) + 4;
      throwAt(p, () => ({ x: t.x, y: ground(t.x, t.z) + 1.5, z: t.z }));
      const a = p.fight.thrown!;
      expect(a.state).toBe('stuck');
      expect(Math.hypot(a.x - t.x, a.z - t.z), `${far} m at ${Math.round(1 / step)}`).toBeLessThan(0.45);
    }
  });
  it('trembles before it comes free, and comes over a hill, not through it', () => {
    const p = armed();
    throwAt(p, () => ({ x: OPEN.x, y: ground(OPEN.x, OPEN.z + 20) + 0.2, z: OPEN.z + 20 }));
    const a = p.fight.thrown!,
      { x, z } = a;
    p.step({ call: true });
    p.run(0.08);
    expect([a.x, a.z, a.state]).toEqual([x, z, 'back']);
    a.fy = a.y -= 6; // (as if it lay in a hollow)
    let low = 9;
    for (let i = 0; i < 200 && p.fight.thrown; i++) {
      p.step();
      if (p.fight.thrown && a.t > 0) low = Math.min(low, a.y - ground(a.x, a.z));
    }
    expect(p.fight.thrown).toBe(null);
    expect(low).toBeGreaterThan(0.45);
  });
  it('is caught whatever you are doing: running, rolling, in the air, swimming, climbing; and is just there if you fall', () => {
    const doing: [string, (p: Player) => void][] = [
      ['running', (p) => p.run(2, {}, { z: -1, sprint: true })],
      ['rolling', (p) => (p.step({ dodge: true }), p.run(2))],
      ['in the air', (p) => (p.step({}, { jump: true }), p.run(2))],
      ['swimming', (p) => { for (let i = 0; i < 120; i++) (p.me.mode = 'swim'), p.step(); }],
      ['climbing', (p) => { for (let i = 0; i < 120; i++) (p.me.mode = 'climb'), p.step(); }],
      ['fallen', (p) => ((p.fight.down = 0.1), p.step())],
    ];
    for (const [name, act] of doing) {
      const p = armed();
      p.step({ eye: true });
      p.step({ eye: true, strike: true });
      p.run(2);
      p.step({ call: true });
      act(p);
      expect(p.fight.thrown, name).toBe(null);
      expect(p.fight.bare, name).toBe(false);
    }
  });
  it('caught in the middle of a punch, the punch comes from the axe as its great third blow', () => {
    const p = armed();
    p.step({ eye: true });
    p.step({ eye: true, strike: true });
    p.run(2);
    p.step({ call: true });
    let punched = false;
    for (let i = 0; i < 200 && p.fight.thrown; i++) {
      const a = p.fight.thrown,
        soon: boolean = a.long - a.t < 0.05 && !punched;
      punched ||= soon;
      p.step({ strike: soon });
    }
    expect(punched).toBe(true);
    expect([p.fight.with.name, p.fight.combo]).toEqual(['Axe', 3]);
    expect(p.fight.swing).toBeGreaterThan(FAMILIES[AXE].swing[2] - 0.05); // (from its beginning, not halfway in)
  });
});

describe('great blows', () => {
  it('is felt when it lands, not when it is let go, and one that is broken off never lands', () => {
    const p = new Player().at(OPEN.x, OPEN.z);
    p.fight.take(ARMS.findIndex((a) => a.family === 2));
    p.step({ strike: true, held: true });
    p.run(1.5, { held: true });
    p.step();
    p.run(0.1);
    expect(p.log).not.toContain('great');
    p.run(0.3);
    expect(p.log).toContain('great');
  });
  it('every family has one, and it rings only after it has been held', () => {
    expect(GREAT.length).toBe(FAMILIES.length);
    for (const [family, g] of GREAT.entries()) {
      const p = new Player().at(OPEN.x, OPEN.z);
      p.fight.take(ARMS.findIndex((a) => a.family === family));
      p.step({ strike: true, held: true });
      p.run(0.2, { held: true });
      p.run(0.8);
      expect(p.log, g.name).not.toContain('great');
      p.step({ strike: true, held: true });
      p.run(RINGS_AT + 1.2, { held: true });
      expect(p.log.filter((d) => d === 'rings').length, g.name).toBe(1);
      p.run(0.8);
      expect(p.log.some((d) => d === (family === AXE ? 'throw' : 'great')), g.name).toBe(true);
    }
  });
  it('a sword turns on everyone round about, and a spear goes through a line', () => {
    for (const [family, spots] of [[0, [[0, 2.4], [2.4, 0], [0, -2.4]]], [1, [[0, 2.6], [0, 4.4]]]] as const) {
      const p = new Player().at(OPEN.x, OPEN.z);
      p.fight.take(ARMS.findIndex((a) => a.family === family));
      p.step({ strike: true, held: true });
      p.run(1.4, { held: true });
      const foes = p.realm.camps.foes.filter((f) => f.kind === 0).slice(0, spots.length);
      foes.forEach((f, i) => ([f.x, f.z] = [p.me.x + spots[i][0], p.me.z + spots[i][1]]));
      p.me.face = 0;
      const before = foes.map((f) => p.realm.camps.hp(f));
      p.run(0.9);
      foes.forEach((f, i) => expect(p.realm.camps.hp(f), `${family}:${i}`).toBeLessThan(before[i]));
    }
  });
});

describe('the motorbike has weight', () => {
  const rider = () => {
    const p = new Player().at(OPEN.x, OPEN.z);
    p.me.callBike();
    return p;
  };
  it('pulls hardest from a stand, rolls to a stop by itself, and brakes harder than it rolls', () => {
    const p = rider();
    p.run(0.5, {}, { z: 1 });
    const early = p.me.speed;
    p.run(0.5, {}, { z: 1 });
    expect(p.me.speed - early).toBeLessThan(early);
    const from = p.me.speed;
    p.run(0.5);
    const rolled = from - p.me.speed;
    p.run(6);
    expect(p.me.speed).toBeLessThan(0.1);
    const q = rider();
    q.run(1, {}, { z: 1 });
    const fast = q.me.speed;
    q.run(0.5, {}, { z: -1 });
    expect(fast - q.me.speed).toBeGreaterThan(rolled * 2);
  });
  it('goes on gaining speed while Shift is held, on the ground or in the air, and settles again without it', () => {
    const p = rider();
    p.realm.near = () => [];
    let last = 0;
    for (let i = 0; i < 12; i++) {
      // (kept on the same flat ground: the world itself has an edge)
      for (let t = 0; t < 1; t += DT) {
        p.step({}, { z: 1, sprint: true });
        [p.me.x, p.me.z] = [OPEN.x, OPEN.z];
      }
      expect(p.me.speed).toBeGreaterThan(last + 4);
      last = p.me.speed;
    }
    expect(last).toBeGreaterThan(100);
    for (let t = 0; t < 4; t += DT) p.step({}, { z: 1 }), ([p.me.x, p.me.z] = [OPEN.x, OPEN.z]);
    expect(p.me.speed).toBeLessThan(23);

    const q = rider();
    q.realm.near = () => [];
    q.me.y += 60;
    q.me.grounded = false;
    q.me.fly = true;
    last = 0;
    for (let i = 0; i < 12; i++) {
      for (let t = 0; t < 1; t += DT) q.step({}, { z: 1, sprint: true, aim: { x: 0, y: -0.25, z: 0.968 } }), ([q.me.x, q.me.z] = [OPEN.x, OPEN.z]);
      expect(q.me.speed).toBeGreaterThan(last + 4);
      last = q.me.speed;
    }
    expect(last).toBeGreaterThan(100);
  });
  it('does not pass through a wall, however fast', () => {
    for (const v of [60, 200, 600]) {
      const p = walled(0, 25, 8, 0.5, 30);
      p.me.vz = v;
      p.run(0.5, {}, { z: 1, sprint: true });
      expect(p.me.z, `${v}`).toBeLessThan(OPEN.z + 25);
    }
  });
  it('leans into a bend, one way and the other, and comes upright on the straight', () => {
    const lean = (x: number) => {
      const p = rider();
      p.run(1, {}, { z: 1 });
      p.run(0.25, {}, { x, z: 0.6 });
      const l = p.me.lean;
      p.run(1.5, {}, { x: Math.sin(p.me.face), z: Math.cos(p.me.face) });
      expect(Math.abs(p.me.lean)).toBeLessThan(0.12);
      return l;
    };
    const [a, b] = [lean(0.8), lean(-0.8)];
    expect(Math.abs(a)).toBeGreaterThan(0.2);
    expect(Math.sign(a)).toBe(-Math.sign(b));
  });
  it('sits down on its springs when it lands, and they settle', () => {
    const p = rider();
    p.run(0.3);
    p.step({}, { jump: true });
    let low = 0;
    for (let t = 0; t < 2.2; t += DT) p.step(), (low = Math.min(low, p.me.squat));
    expect(low).toBeLessThan(-0.03);
    p.run(1);
    expect(Math.abs(p.me.squat)).toBeLessThan(0.01);
  });
  it('gives the same ride at thirty frames a second as at a hundred and twenty', () => {
    const far = (dt: number) => {
      const p = rider(),
        z = p.me.z;
      for (let t = 0; t < 1.5 - 1e-6; t += dt) p.me.update(dt, { ...still(), z: 1 });
      return p.me.z - z;
    };
    expect(Math.abs(far(1 / 30) - far(1 / 120))).toBeLessThan(1.5);
  });
  it('bends, slides and stops in the same place at thirty, sixty and a hundred and twenty', () => {
    const end = (fps: number, wish: (t: number) => Partial<Wish>) => {
      const p = rider();
      for (let i = 0; i < 2.5 * fps; i++) p.me.update(1 / fps, { ...still(), ...wish(i / fps) });
      return p.me;
    };
    for (const wish of [
      (t: number) => (t < 1 ? { z: 1 } : { x: 1 }),
      (t: number) => (t < 1 ? { z: 1, sprint: true } : { z: -1 }),
      (t: number) => ({ x: Math.sin(t * 1.2), z: Math.cos(t * 1.2), sink: t > 1 && t < 2 })
    ]) {
      const [a, b, c] = [30, 60, 120].map((fps) => end(fps, wish));
      for (const o of [a, c]) expect(Math.hypot(o.x - b.x, o.z - b.z)).toBeLessThan(0.8);
    }
  });
  it('comes round to where it is pointed without swinging past', () => {
    for (const v of [10, 20, 30]) {
      const p = rider();
      p.me.vz = v;
      let most = 0;
      for (let t = 0; t < 1.6; t += DT) p.step({}, { x: 1, sprint: v > 21 }), (most = Math.max(most, p.me.face));
      expect(p.me.face, `${v}`).toBeCloseTo(Math.PI / 2, 1);
      expect(most, `${v}`).toBeLessThan(Math.PI / 2 + 0.02);
    }
  });
  it('pulled back, comes to a stand before it turns about', () => {
    const p = rider();
    p.run(1, {}, { z: 1 });
    let least = 99;
    for (let t = 0; t < 2 && Math.abs(p.me.face) < 0.3; t += DT) p.step({}, { z: -1 }), (least = Math.min(least, p.me.speed));
    expect(least).toBeLessThan(0.1);
    p.run(1, {}, { z: -1 });
    expect(p.me.vz).toBeLessThan(-3);
  });
  it('sits lower in a bend than on the straight', () => {
    const p = rider();
    p.run(1.5, {}, { z: 1 });
    const straight = p.me.squat;
    for (let t = 0; t < 1; t += DT) p.step({}, { x: Math.sin(p.me.face + 0.6), z: Math.cos(p.me.face + 0.6) });
    expect(straight - p.me.squat).toBeGreaterThan(0.01);
  });
  /** A wall of its own, ahead of the rider or beside them. */
  const walled = (x: number, z: number, hx: number, hz: number, y1 = 6) => {
    const p = rider(),
      y = p.me.y;
    p.realm.near = () => [box(-1, 'stone', OPEN.x + x, y + y1, OPEN.z + z, hx, hz, y1 + 3)];
    return p;
  };
  it('is turned along a wall it brushes, and loses little by it', () => {
    const p = walled(4, 30, 1, 60, 20);
    p.me.vz = 20;
    p.run(2, {}, { x: 0.29, z: 0.96 });
    expect(p.me.hold).toBe(null);
    expect(Math.abs(p.me.face)).toBeLessThan(0.06);
    expect(p.me.speed).toBeGreaterThan(19);
  });
  it('is thrown back a little by a wall it runs into with nobody steering, and carries its speed up one it means to climb', () => {
    const p = walled(0, 9, 8, 1);
    p.me.vz = 20;
    p.run(0.6);
    expect(p.did).toContain('thud');
    expect(p.me.vz).toBeLessThan(0);
    const q = walled(0, 9, 8, 1, 30);
    q.me.vz = 20;
    for (let t = 0; t < 1 && !q.me.hold; t += DT) q.step({}, { z: 1 });
    expect(q.me.hold).not.toBe(null);
    expect(q.me.vy).toBeGreaterThan(9);
  });
  it('is seen coming up a kerb, not jumping onto it', () => {
    const p = walled(0, 25, 8, 20, 0.5);
    p.me.vz = 12;
    let last = p.me.y,
      jolt = 0;
    for (let t = 0; t < 0.8; t += DT) {
      p.step({}, { z: 1 });
      jolt = Math.max(jolt, Math.abs(p.me.y + p.me.hang - last));
      last = p.me.y + p.me.hang;
    }
    expect(p.me.on).not.toBe(null);
    expect(jolt).toBeLessThan(0.2);
    expect(Math.abs(p.me.hang)).toBeLessThan(0.01);
  });
  it('keeps its wheels down over rolling country, and never bounces off the ground it has just come down on', () => {
    let air = 0,
      all = 0,
      again = 0;
    for (let k = 0; k < 8; k++) {
      const p = new Player(),
        x = Math.cos(k) * 240,
        z = Math.sin(k) * 240;
      p.at(x, z).me.callBike();
      let a = k,
        since = 9;
      for (let t = 0; t < 12 && p.me.mode === 'ride'; t += DT) {
        a += Math.sin(t * 0.8 + k) * 0.5 * DT;
        p.did.length = 0;
        const was = p.me.grounded;
        // (at the 30 it was tuned for: with speed always gaining, Shift held all the way leaves the ground more)
        p.step({}, { x: Math.sin(a), z: Math.cos(a), sprint: p.me.speed < 30 });
        since += DT;
        if (was && !p.me.grounded && since < 0.12) again++;
        if (p.did.includes('land') || p.did.includes('thud')) since = 0;
        all++;
        air += +!p.me.grounded;
      }
    }
    expect(air / all).toBeLessThan(0.12);
    expect(again).toBe(0);
  });
});

describe('game', () => {
  const near = (b: { x: number; z: number }, d: number, speed = 0): Hunter => ({ x: b.x + d, y: ground(b.x + d, b.z), z: b.z, speed });
  const run = (q: Quarry, secs: number, who: () => Hunter[], host = true) => {
    for (let t = 0; t < secs; t += DT) q.update(DT, who(), host);
  };
  it('grazes in open country, and runs from whoever comes close', () => {
    expect(new Set(HERDS.map((h) => h.sort)).size).toBe(SORTS.length);
    const q = new Realm().quarry,
      deer = q.beasts.find((b) => b.sort === 0)!,
      h = near(deer, 40);
    run(q, 1, () => [h]);
    expect(deer.mood).toBe('graze');
    const by = near(deer, 6, 6);
    run(q, 1.5, () => [by]);
    expect(deer.mood).toBe('flee');
    expect(Math.hypot(deer.x - by.x, deer.z - by.z)).toBeGreaterThan(9);
  });
  it('a struck boar warns, charges and tires; its charge takes one heart', () => {
    const p = new Player(),
      q = p.realm.quarry,
      boar = q.beasts.find((b) => b.sort === 1)!;
    p.at(boar.x + 6, boar.z);
    const seen = new Set<string>(),
      hp = p.fight.hp;
    q.strike(boar, 0, 1);
    for (let t = 0; t < 5; t += DT) (q.update(DT, [{ x: p.me.x, y: p.me.y, z: p.me.z, speed: 0 }]), p.step(), seen.add(boar.mood));
    for (const m of ['warn', 'charge', 'spent']) expect(seen).toContain(m);
    expect(p.fight.hp).toBeLessThan(hp);
  });
  it('falls to arrow, blade and thrown axe, and gives each traveller one share', () => {
    const p = new Player(),
      q = p.realm.quarry,
      hare = q.beasts.find((b) => b.sort === 2)!;
    p.at(hare.x, hare.z - 1.6);
    p.step({ strike: true });
    p.run(0.6);
    expect(p.log).toContain('game');
    expect(hare.mood).toBe('dead');
    expect(q.lying(hare.x, ground(hare.x, hare.z), hare.z)).toBe(hare);
    expect(q.take(hare).length).toBeGreaterThan(0);
    expect(q.lying(hare.x, ground(hare.x, hare.z), hare.z)).toBe(null);
  });
  /** Walks up to the nearest of a herd; `soft`, and stands still whenever a head is up. How near it got before they were off. */
  const approach = (herd: number, soft: boolean): number => {
    const r = new Realm(),
      q = r.quarry,
      m = new Explorer(r),
      all = q.beasts.filter((b) => b.herd === herd);
    m.put(HERDS[herd].x + 20, ground(HERDS[herd].x + 20, HERDS[herd].z), HERDS[herd].z);
    for (let t = 0; t < 60; t += DT) {
      const b = all.reduce((a, c) => (Math.hypot(c.x - m.x, c.z - m.z) < Math.hypot(a.x - m.x, a.z - m.z) ? c : a)),
        d = Math.hypot(b.x - m.x, b.z - m.z),
        halt = soft && all.some((o) => o.mood === 'wary');
      if (d < 4.7 || all.some((o) => o.mood === 'flee' || o.mood === 'warn')) return d;
      m.pace = soft ? 3.2 : Infinity;
      m.update(DT, { ...still(), x: halt ? 0 : (b.x - m.x) / d, z: halt ? 0 : (b.z - m.z) / d, sprint: !soft });
      q.update(DT, [{ x: m.x, y: m.y, z: m.z, speed: m.speed }]);
    }
    return 99;
  };
  it('whoever creeps, and stands when a head is up, comes within a sword’s leap; whoever charges in does not', () => {
    for (const [i, h] of HERDS.entries()) {
      expect(approach(i, true), `${SORTS[h.sort].name} ${i}, softly`).toBeLessThan(4.8);
      expect(approach(i, false), `${SORTS[h.sort].name} ${i}, running`).toBeGreaterThan(5);
    }
  });
  it('lifts its head before it runs, and goes back to the grass if nothing stirs', () => {
    const q = new Realm().quarry,
      deer = q.beasts.find((b) => b.sort === 0)!,
      h = near(deer, 5);
    [deer.face, deer.t] = [Math.PI / 2, 5]; // (looking my way, head up)
    run(q, 0.1, () => [h]);
    expect(deer.mood).toBe('wary');
    run(q, 2.2, () => [h]);
    expect(feeding(deer)).toBe(true);
    h.speed = 7;
    run(q, 0.2, () => [h]);
    expect(deer.mood).toBe('wary');
    run(q, 0.4, () => [h]);
    expect(deer.mood).toBe('flee');
  });
  it('one arrow is enough for a deer that never saw it, and the rest of the herd is off', () => {
    const p = new Player(),
      q = p.realm.quarry,
      herd = q.beasts.filter((b) => b.herd === 0),
      deer = herd[0];
    p.fight.take(ARMS.findIndex((a) => a.family === 4));
    p.fight.belt = [0, p.fight.arm];
    p.at(deer.x, deer.z - 14);
    p.step({ strike: true });
    p.run(1.2);
    const hit = herd.find((b) => b.mood === 'dead');
    expect(hit).toBeDefined();
    expect(herd.filter((b) => b !== hit).every((b) => b.mood === 'flee')).toBe(true);
  });
  it('a blade needs no crosshair: with the aim held it still finds what is before it, and the feet go softly', () => {
    const p = new Player(),
      hare = p.realm.quarry.beasts.find((b) => b.sort === 2)!;
    const up = { eye: true, aim: { x: 0, y: 0.3, z: 1 } };
    p.at(hare.x, hare.z - 5.2).run(0.5, up, { z: 1 });
    expect(p.me.speed).toBeLessThan(SOFT);
    p.step({ ...up, strike: true });
    p.run(0.6, up);
    expect(p.realm.quarry.beasts.some((b) => b.herd === hare.herd && b.mood === 'dead')).toBe(true);
  });
  it('runs round what is in its way: never into water, walls, towns or hills of light, and never stuck', () => {
    const r = new Realm(),
      q = r.quarry,
      n = { nx: 0, nz: 0 };
    const stood = q.beasts.map(() => 0);
    let longest = 0;
    for (const i of HERDS.keys()) {
      const all = q.beasts.filter((b) => b.herd === i),
        h = near(all[0], 5, 7.2);
      for (let t = 0; t < 30; t += DT) {
        const d = Math.hypot(all[0].x - h.x, all[0].z - h.z) || 1;
        h.x += ((all[0].x - h.x) / d) * 7.2 * DT;
        h.z += ((all[0].z - h.z) / d) * 7.2 * DT;
        h.y = ground(h.x, h.z);
        q.update(DT, [h]);
        for (const b of all) {
          const y = ground(b.x, b.z);
          longest = Math.max(longest, (stood[b.id] = b.mood === 'flee' && !b.speed ? stood[b.id] + DT : 0));
          expect(y).toBeGreaterThan(SEA + 0.3);
          expect(TOWNS.some((t) => Math.hypot(b.x - t.x, b.z - t.z) < t.r - 0.5)).toBe(false);
          expect(r.near(b.x, b.z).some((s) => !s.off && s.y1 > y + 0.4 && s.y0 < y + 1 && outside(s, b.x, b.z, n) < 0), `${b.id} at ${b.x}, ${b.z}`).toBe(false);
        }
      }
    }
    expect(longest).toBeLessThan(1.2);
  }, 30000);
  it('a boar’s warning can be read: whoever dodges the charge and strikes while it is spent wins with a plain sword, unhurt', () => {
    for (const reads of [true, false]) {
      const p = new Player(),
        q = p.realm.quarry,
        boar = q.beasts.find((b) => b.sort === 1)!;
      p.at(boar.x + 7, boar.z);
      const hp = p.fight.hp;
      q.strike(boar, 0, 1);
      let t = 0;
      for (; t < 40 && boar.mood !== 'dead' && !p.fight.down; t += DT) {
        const m = p.me,
          dx = boar.x - m.x,
          dz = boar.z - m.z,
          d = Math.hypot(dx, dz) || 1,
          coming = (boar.mood === 'charge' && boar.t > 0.2 && d < 6) || (boar.mood === 'warn' && boar.t > 0.8 && d < 4),
          open = boar.mood === 'spent';
        p.step({ dodge: reads && coming && !p.fight.roll, strike: open && d < 4.4 }, reads && coming ? { x: dz / d, z: -dx / d } : open && d > 2 ? { x: dx / d, z: dz / d } : {});
        q.update(DT, [{ x: m.x, y: m.y, z: m.z, speed: m.speed }]);
      }
      if (reads) expect([boar.mood, p.fight.hp]).toEqual(['dead', hp]);
      else expect(p.fight.hp).toBeLessThan(hp);
    }
  });
  it('nothing is offered of what is no longer to be seen', () => {
    const q = new Realm().quarry,
      hare = q.beasts.find((b) => b.sort === 2)!,
      h = near(hare, 1);
    q.strike(hare, 0, 9);
    run(q, 1, () => [h]);
    expect(q.lying(hare.x, h.y, hare.z)).toBe(hare);
    run(q, LIES, () => [h]);
    expect(q.lying(hare.x, h.y, hare.z)).toBe(null);
  });
  it('two travellers wound one beast: the host hears of both, and both see it fall', () => {
    const [host, friend] = [new Realm().quarry, new Realm().quarry],
      id = host.beasts.findIndex((b) => b.sort === 1),
      hp = SORTS[1].hp;
    host.strike(host.beasts[id], 0, hp - 2);
    friend.strike(friend.beasts[id], 1, 2);
    host.struck(1, friend.blows(1));
    host.struck(1, friend.blows(1)); // (said twice, counted once)
    expect(host.beasts[id].mood).toBe('dead');
    friend.struck(0, host.blows(0));
    friend.hear(host.report());
    expect(friend.beasts[id].mood).toBe('dead');
    friend.take(friend.beasts[id]);
    expect([friend.mine(friend.beasts[id]), host.mine(host.beasts[id])]).toEqual([false, true]);
  });
  it('comes to nothing on nonsense from the network', () => {
    const q = new Realm().quarry;
    q.hear([1, 2, 3]);
    q.hear([999, 0, 0, 0, 0, 0, 0, 0]);
    q.hear([0, 0, NaN, 0, 0, 0, 0, 0]);
    q.struck(1, [0, -1, 4]);
    q.struck(7, [0, 0, 4]);
    expect(q.beasts.every((b) => Number.isFinite(b.x) && q.alive(b))).toBe(true);
  });
});

describe('the larder', () => {
  it('buys and sells, and never for more than you have or can carry', () => {
    const l = new Larder(),
      rice = good('Rice'),
      drop = good('Sanjīvanī drop');
    expect(l.cannot(drop)).toBe('coins');
    expect(l.buy(drop)).toBe(false);
    expect(l.buy(rice)).toBe(true);
    expect([l.coins, l.has[rice]]).toEqual([12 - GOODS[rice].buy!, 1]);
    expect(l.sell(rice)).toBe(true);
    expect(l.sell(rice)).toBe(false);
    l.earn(5000);
    while (l.buy(drop));
    expect([l.has[drop], l.cannot(drop)]).toEqual([GOODS[drop].most, 'full']);
  });
  it('no stall sells anything for less than it gives for it, so coins cannot be spun out of nothing', () => {
    for (const s of STALLS) for (const i of s.stock) expect(GOODS[i].buy!, GOODS[i].name).toBeGreaterThan(GOODS[i].sell);
    for (const d of DISHES) {
      const cost = d.meat || d.needs.some((i) => !GOODS[i].buy) ? Infinity : d.needs.reduce((n, i) => n + GOODS[i].buy!, 0);
      // (cooked perfectly, it feeds two)
      if (cost < Infinity) expect(2 * GOODS[d.makes].sell, GOODS[d.makes].name).toBeLessThanOrEqual(cost);
    }
  });
  it('a dish taken off in time feeds two, too late is a crust', () => {
    for (const d of DISHES) {
      expect([doneness(d, 0.2), doneness(d, d.long - 0.05), doneness(d, d.long + GOLDEN / 2), doneness(d, 60)]).toEqual(['raw', 'plain', 'golden', 'burnt']);
      const l = new Larder();
      expect(l.begin(d)).toBe(false);
      d.needs.forEach((i) => l.add(i));
      if (d.meat) l.add(good('Hare'));
      expect(l.wants(d)).toEqual([]);
      expect(l.begin(d)).toBe(true);
      expect(l.has.every((n) => !n)).toBe(true);
      expect(l.finish(d, d.long + 0.1)).toMatchObject({ made: d.makes, many: 2 });
      expect(l.finish(d, 60).made).toBe(good('Burnt crust'));
    }
  });
  it('the first coins buy a meal that feeds two, and cooking beats buying and selling raw', () => {
    const l = new Larder(),
      khichdi = DISHES.find((d) => d.makes === good('Khichdi'))!;
    for (const i of khichdi.needs) expect(l.buy(i)).toBe(true);
    expect(l.begin(khichdi)).toBe(true);
    for (const d of DISHES) {
      const g = GOODS[d.makes],
        cost = d.needs.reduce((n, i) => n + (GOODS[i].buy ?? 0), 0),
        raw = d.meat ? Math.max(...[0, 1, 2, 3].map((i) => GOODS[i].sell)) : d.needs.reduce((n, i) => n + (GOODS[i].buy ? 0 : GOODS[i].sell), 0);
      if (g.buy) expect(cost, g.name).toBeLessThan(g.buy);
      if (raw) expect(2 * g.sell - cost, g.name).toBeGreaterThan(raw);
    }
  });
  it('whatever no stall sells says where it is found', () => {
    for (const d of DISHES) for (const i of d.needs) expect(GOODS[i].buy || GOODS[i].from, GOODS[i].name).toBeTruthy();
  });
  it('each thing put in at its moment widens the gold; a pot left alone still cooks', () => {
    for (const d of DISHES) {
      const at = moments(d),
        well = new Pot(d),
        idle = new Pot(d),
        rash = new Pot(d);
      for (const m of at) {
        well.step(m * d.long - well.t);
        expect(well.ripe).toBe(true);
        expect(well.press()).toBe('met');
      }
      expect(well.gold).toBeCloseTo(GOLDEN + WIDER * at.length);
      well.step(d.long + well.gold - 0.01 - well.t);
      expect([well.done, well.press()]).toEqual(['golden', 'off']);
      expect(new Larder().finish(d, well.t, well.gold).many).toBe(2);
      // nobody touched it: each thing falls in when its moment has gone, all of them before it is done
      let fell = 0;
      while (idle.t < d.long) fell += +idle.step(1 / 60);
      expect([fell, idle.gold, idle.done, idle.press()]).toEqual([at.length, GOLDEN, 'golden', 'off']);
      // hammered at once: all in, nothing gained, and it will not come off raw
      for (const _ of at) expect(rash.press()).toBe('put');
      expect([rash.gold, rash.press(), rash.next]).toEqual([GOLDEN, 'raw', 'off']);
      // no two moments run together, or into the taking off
      [...at, 1].forEach((m, i) => i && expect((m - at[i - 1]) * d.long, GOODS[d.makes].name).toBeGreaterThan(2 * NEAR));
    }
  });
  it('food mends, a feast lends two hearts for a while, and the drop stands you up', () => {
    const p = new Player().at(OPEN.x, OPEN.z),
      l = new Larder();
    l.add(good('Roast'));
    expect(l.use(good('Roast'), p.fight, p.me)).toBe(false); // (nothing to mend: it is kept)
    p.fight.hp = 1;
    expect(l.use(good('Roast'), p.fight, p.me)).toBe(true);
    expect(p.fight.hp).toBe(Math.min(p.fight.most, 4));
    const most = p.fight.most;
    l.add(good('Venison biryani'));
    l.use(good('Venison biryani'), p.fight, p.me);
    expect([p.fight.most, p.fight.hp]).toEqual([most + 2, most + 2]);
    p.fight.fed = 0.01;
    p.step();
    expect([p.fight.most, p.fight.hp]).toEqual([most, most]);
    l.add(good('Sanjīvanī drop'));
    p.fight.rescue = () => l.rescue();
    p.fight.hp = 0;
    p.fight.down = 0.001;
    p.run(1.2);
    expect([p.fight.down, p.fight.hp > 0, l.has[good('Sanjīvanī drop')]]).toEqual([0, true, 0]);
    expect(p.log).toContain('saved');
  });
  it('is kept, and a spoiled save is only an empty one', () => {
    const l = new Larder(),
      m = new Larder();
    l.earn(40);
    l.add(good('Hide'), 3);
    m.load(JSON.parse(JSON.stringify(l.save())));
    expect(m.save()).toEqual(l.save());
    m.load([-5, 'x', 1e9, null]);
    expect([m.coins, m.has.every((n, i) => n >= 0 && n <= GOODS[i].most)]).toEqual([0, true]);
  });
  it('every city but the lost one has a stall on firm ground, with room before it and a fire beside it', () => {
    const n = { nx: 0, nz: 0 },
      r = new Realm();
    expect(STALLS.length).toBe(7);
    STALLS.forEach((s, i) => {
      expect(ground(s.x, s.z), s.keeper).toBeGreaterThan(SEA);
      const x = s.x + Math.sin(s.face) * 1.9,
        z = s.z + Math.cos(s.face) * 1.9;
      expect(stallAt(x, z), s.keeper).toBe(i);
      for (const p of [{ x, z }, HEARTHS[i]]) expect(r.near(p.x, p.z).every((w) => w.y0 > ground(p.x, p.z) + 2 || outside(w, p.x, p.z, n) > 0.3), s.keeper).toBe(true);
    });
  });
});

describe('the wyrms', () => {
  const lairOf = (r: Realm, i: number) => r.camps.foes.filter((f) => f.kind === 8)[i];
  const beat = (r: Realm, i: number) => {
    const f = lairOf(r, i);
    r.wound(f.id, 0, 999);
    r.camps.update(DT, [{ slot: 0, x: f.x + 4, y: ground(f.x + 4, f.z), z: f.z, down: false }], true);
    r.update(DT);
  };
  it('three of them, each before a town it troubles until it is beaten', () => {
    const r = new Realm();
    WYRMS.forEach((w, i) => {
      expect(r.trouble(w.town), w.name).toBe(i);
      const f = lairOf(r, i);
      expect([girthOf(f) > 1, r.camps.hp(f)]).toEqual([true, w.hp]);
      beat(r, i);
      expect([r.ally(i), r.trouble(w.town)]).toEqual([true, -1]);
      expect(r.told.some((t) => t.kind === 'ally' && t.n === i)).toBe(true);
    });
  });
  it('wake to whoever comes, wind up a blow that can be seen, and land it on whoever stands there', () => {
    const r = new Realm(),
      f = lairOf(r, 0),
      p = new Player(r).at(f.x + 4.5, f.z);
    const hp = p.fight.hp;
    let most = 0;
    for (let t = 0; t < 12 && p.fight.hp === hp; t += DT) (r.camps.update(DT, [{ slot: 0, x: p.me.x, y: p.me.y, z: p.me.z, down: false }], true), p.step(), (most = Math.max(most, r.camps.charge(f))));
    expect(most).toBeGreaterThan(0.6);
    expect(p.fight.hp).toBeLessThan(hp);
  });
  it('its word is kept with the world, goes with a guest, and is known to a friend', () => {
    const r = new Realm();
    beat(r, 1);
    const kept = r.save(),
      again = new Realm();
    again.load(kept);
    expect([again.ally(0), again.ally(1)]).toEqual([false, true]);
    const home = new Realm().save();
    const mine = new Realm();
    mine.load(r.gained(home, new Realm().save()));
    expect(mine.ally(1)).toBe(true);
    const friend = new Realm();
    friend.merge(r.marks.slice());
    expect(friend.ally(1)).toBe(true);
    expect(r.marks.length).toBe(MARKS);
  });
  it('an old save, from before there were any, still opens', () => {
    const r = new Realm();
    r.light(0);
    const old = r.save().slice(0, -WYRMS.length - 1),
      again = new Realm();
    again.load(old);
    expect([again.lit(0), WYRMS.some((_, i) => again.ally(i))]).toEqual([true, false]);
  });
  it('only a friend comes when called; dragons fly, and Kāliya crosses water', () => {
    const p = new Player().at(OPEN.x, OPEN.z);
    p.me.callAlly(1);
    expect(p.me.mode).toBe('walk');
    WYRMS.forEach((w, i) => p.realm.befriend(i));
    p.me.callAlly(1);
    expect([p.me.mode, wyrmRidden(p.me.steed), p.me.wyrm?.short]).toEqual(['ride', 1, WYRMS[1].short]);
    p.run(0.3);
    p.step({}, { jump: true });
    p.run(0.2);
    p.step({}, { jump: true });
    p.run(2, {}, { lift: true, z: 1 });
    expect(p.me.fly).toBe(true);
    expect(p.me.y - ground(p.me.x, p.me.z)).toBeGreaterThan(8);
    const parked = p.me.steed;
    p.me.dismount();
    expect(Math.hypot(p.me.steeds[parked].x, p.me.steeds[parked].z)).toBeGreaterThan(5000);
    const k = new Player(p.realm).at(OPEN.x, OPEN.z);
    k.me.callAlly(0);
    k.run(0.3);
    k.step({}, { jump: true });
    k.run(0.2);
    k.step({}, { jump: true });
    k.run(1.5);
    expect([k.me.fly, k.me.grounded]).toEqual([false, true]);
    k.me.dismount();
    k.me.put(10, SEA - 0.95, 180);
    k.run(0.3);
    k.me.callAlly(0);
    k.run(1, {}, { z: 1 });
    expect([k.me.mode, k.me.y >= SEA - 0.01]).toEqual(['ride', true]);
  });
  it('strike for whoever rides them, as far as they reach and no farther', () => {
    for (const [i, w] of WYRMS.entries()) {
      const r = new Realm();
      r.befriend(i);
      const p = new Player(r).at(OPEN.x, OPEN.z);
      p.me.callAlly(i);
      p.run(0.2);
      p.me.face = 0;
      const [near, far] = r.camps.foes.filter((f) => f.kind === 0),
        m = MAUL[w.kind];
      [near.x, near.z, far.x, far.z] = [p.me.x, p.me.z + m.reach - 1, p.me.x, p.me.z + m.reach + 4];
      const [a, b] = [r.camps.hp(near), r.camps.hp(far)];
      p.step({ strike: true });
      p.run(0.5);
      expect(r.camps.hp(near), w.name).toBeLessThan(a);
      expect(r.camps.hp(far), w.name).toBe(b);
    }
  });
  it('each player has their own of each to call', () => {
    expect(RIDES.length).toBe(ALLY + (WYRMS.length + GIANTS.length) * 3);
    expect(ALLY).toBe(BIKE + 3);
    const r = new Realm();
    r.befriend(2);
    const [a, b] = [new Player(r, 0).at(OPEN.x, OPEN.z), new Player(r, 1).at(OPEN.x + 6, OPEN.z)];
    a.me.callAlly(2);
    b.me.callAlly(2);
    expect(a.me.steed).not.toBe(b.me.steed);
    expect([wyrmRidden(a.me.steed), wyrmRidden(b.me.steed)]).toEqual([2, 2]);
  });
  /** One of them, held in the middle of its nth blow, looking along +z. */
  const held = (i: number, shape: Shape, state: 'wind' | 'strike', t: number) => {
    const r = new Realm(),
      f = lairOf(r, i),
      n = WYRMS[i].blows.indexOf(shape);
    Object.assign(f, { state, t, blow: state === 'wind' ? n + 4 : n + 5, face: 0 });
    const hits = (side: number, along: number) => r.camps.lands(f, f.x + side, ground(f.x + side, f.z + along), f.z + along);
    return { r, f, hits };
  };
  it('Kāliya’s venom goes three ways, with room between, until half his hoods have bowed', () => {
    const { r, f, hits } = held(0, 'arrow', 'strike', 10 / RUNS.arrow);
    const at = (a: number) => hits(Math.sin(a) * 10, Math.cos(a) * 10);
    expect([at(0), at(LANES[1]), at(LANES[2]), at(LANES[1] / 2), at(LANES[2] / 2)]).toEqual([true, true, true, false, false]);
    r.wound(f.id, 0, 60);
    expect([r.camps.hoods(f), at(0), at(LANES[1]), at(LANES[2])]).toEqual([4, true, false, false]);
  });
  it('Azhdahā’s fire is wider the farther it goes; Druk’s lightning is quicker and thunder comes twice', () => {
    const fire = (d: number, side: number) => held(1, 'arrow', 'strike', d / RUNS.arrow).hits(side, d);
    expect([fire(3, 1.2), fire(3, 2.2), fire(14, 2.2)]).toEqual([true, false, true]);
    const bolt = held(2, 'arrow', 'strike', 0.2);
    expect(bolt.r.camps.runs(bolt.f)).toBeCloseTo(RUNS.arrow * BOLT);
    expect(bolt.r.camps.runs(bolt.f) * bolt.r.camps.lasts(bolt.f)).toBeCloseTo(RUNS.arrow * LASTS.arrow); // (no farther, only sooner)
    const t = ECHO + 0.2,
      rings = held(2, 'wave', 'strike', t);
    expect([RUNS.wave * t, RUNS.wave * 0.2, RUNS.wave * 0.45].map((d) => rings.hits(0, d))).toEqual([true, true, false]);
    expect(rings.r.camps.lasts(rings.f)).toBeGreaterThan(t);
  });
  it('a hood brought down takes his blow with it; at half strength each of them stops, once, to roar', () => {
    const { r, f } = held(0, 'slam', 'wind', 0.5),
      who = [{ slot: 0, x: f.x, y: ground(f.x, f.z + 4), z: f.z + 4, down: false }];
    r.wound(f.id, 0, 16);
    r.camps.update(DT, who, true);
    expect([f.state, r.camps.hoods(f), r.camps.told.map((t) => t.kind)]).toEqual(['reel', 6, ['hood']]);
    WYRMS.forEach((w, i) => {
      const r = new Realm(),
        f = lairOf(r, i),
        near = [{ slot: 0, x: f.x, y: ground(f.x, f.z + 4), z: f.z + 4, down: false }];
      r.wound(f.id, 0, w.hp / 2 + 1);
      for (let t = 0; t < 1.4; t += DT) r.camps.update(DT, near, true);
      expect([f.state, r.camps.angry(f)], w.name).toEqual(['reel', true]);
      for (let t = 0; t < 1; t += DT) r.camps.update(DT, near, true);
      expect(f.state, w.name).not.toBe('reel');
      r.wound(f.id, 0, 1);
      r.camps.update(DT, near, true);
      expect(r.camps.told.filter((t) => t.kind === 'roused').length, w.name).toBe(1);
    });
  });
  /** Somebody with a plain sword and four hearts, who sees this many blows in time, against each. */
  const bout = (n: number, skill: number, k: number, many = 1): { won: boolean; secs: number } => {
    let seed = k * 7919 + n * 31 + 1;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647,
      r = new Realm(),
      c = r.camps,
      w = lairOf(r, n),
      all = Array.from({ length: many }, (_, i) => new Player(r, i).at(w.x + 9 * Math.cos(i * 2.1), w.z + 9 * Math.sin(i * 2.1))),
      last = all.map(() => -1),
      will = all.map(() => 9),
      tick = r.update.bind(r);
    // (one world, one clock)
    r.update = () => undefined;
    let t = 0;
    for (; t < 200 && !r.ally(n) && all.some((p) => !p.fight.down); t += DT) {
      tick(DT);
      all.forEach((p, i) => {
        const d = Math.hypot(w.x - p.me.x, w.z - p.me.z) || 1,
          near = d < 4.2,
          go = { x: near ? 0 : (w.x - p.me.x) / d, z: near ? 0 : (w.z - p.me.z) / d };
        if (w.state === 'wind' && last[i] !== w.blow) (last[i] = w.blow), (will[i] = rnd() < skill ? 0.72 + rnd() * 0.26 : 9);
        p.step({ strike: near && (w.state !== 'wind' || c.charge(w) < 0.35) && rnd() < 0.5, dodge: !p.fight.roll && c.charge(w) > will[i] && c.lands(w, p.me.x, p.me.y, p.me.z, 0.8) }, go);
      });
      c.update(DT, all.map((p) => ({ slot: p.me.slot, x: p.me.x, y: p.me.y, z: p.me.z, down: p.fight.down > 0 })), true);
    }
    return { won: r.ally(n), secs: t };
  };
  it('can be beaten with a plain sword and four hearts, by whoever watches; not by whoever does not', () => {
    const rate = (n: number, skill: number, many = 1) => {
      const all = Array.from({ length: 10 }, (_, k) => bout(n, skill, k, many)),
        won = all.filter((b) => b.won);
      return { won: won.length, secs: won.reduce((s, b) => s + b.secs, 0) / (won.length || 1) };
    };
    WYRMS.forEach((w, n) => {
      const good = rate(n, 0.9);
      expect(good.won, w.name).toBeGreaterThanOrEqual(7);
      expect(good.secs, w.name).toBeGreaterThan(25);
      expect(good.secs, w.name).toBeLessThan(60);
      expect(rate(n, 0).won, w.name).toBeLessThanOrEqual(3);
      // (three together are quicker, but it is still a fight)
      const three = rate(n, 0.9, 3);
      expect([three.won >= 7, three.secs > good.secs * 0.65, three.secs < good.secs * 1.1], w.name).toEqual([true, true, true]);
    });
  });
});
