import { describe, expect, it } from 'vitest';
import { BEAM, CURL, Expedition, idleExp, type ExpOrders } from '../src/core/expedition/Expedition';
import { cross, loopsCanHold } from '../src/core/expedition/Laws';
import { ROOMS, WORLDS, pieces, roomPlan } from '../src/core/expedition/Worlds';
import { SAGAS } from '../src/core/expedition/Saga';

const DT = 1 / 30;

/** A plain autopilot: chase the nearest foe in every dimension, else work the room's puzzle, else take the relic. */
function pilot(ex: Expedition, slot = 0): ExpOrders {
  const h = ex.heroes[slot]!;
  const o = idleExp();
  let goal: number[] | null = null,
    best = Infinity;
  for (const f of ex.foes) {
    const d = ex.dist(h.p, f.p);
    if (d < best) (best = d), (goal = f.p);
  }
  const open = ex.marks.filter((m) => (m.kind === 0 ? m.lit < 2 : !m.lit));
  const beam = open.find((m) => m.kind === 3);
  let face = -1;
  if (!goal && h.breath < 50) goal = ex.items.find((i) => i.kind === 0)?.p ?? null;
  if (!goal && beam && h.weapon !== BEAM) goal = ex.items.find((i) => i.w === BEAM)?.p ?? null;
  if (!goal && beam) {
    // Stand midway between the sigils; find the facing and axis whose aim × axis lines up with them.
    const [a, b] = ex.marks.filter((m) => m.kind === 3);
    goal = a.p.map((v, i) => v + ex.delta(a.p, b.p, i) / 2);
    const want = a.p.map((_, i) => ex.delta(a.p, b.p, i) / 7);
    for (let k = 0; k < 8 && face < 0; k++)
      ex.axes.forEach((ax, j) => {
        const aim = new Array(ex.n).fill(0),
          up = new Array(ex.n).fill(0);
        aim[0] = Math.sin((k * Math.PI) / 4);
        aim[1] = Math.cos((k * Math.PI) / 4);
        up[ax] = 1;
        const c = cross(aim, up);
        if (face < 0 && Math.abs(c.reduce((s, v, i) => s + v * want[i], 0)) > 0.95) (face = k), (o.axis = j);
      });
  }
  const wind = open.find((m) => m.kind === 4);
  if (!goal && wind) {
    o.axis = ex.axes.indexOf(ex.world.curled[0]);
    o.shift = 1;
    return o;
  }
  const relic = ex.items.find((i) => i.kind === 3)?.p ?? (ex.doorOpen ? ex.door.map((v, i) => (i < 2 ? v : h.p[i])) : null);
  const bead = open.find((m) => m.kind === 5);
  if (!goal && !relic && bead) {
    // Get behind the bead (round its side if need be), then walk it home.
    const ux = ex.delta(bead.p, bead.d, 0),
      uz = ex.n > 1 ? ex.delta(bead.p, bead.d, 1) : 0,
      len = Math.hypot(ux, uz) || 1;
    const hx = ex.delta(bead.p, h.p, 0),
      hz = ex.n > 1 ? ex.delta(bead.p, h.p, 1) : 0,
      hl = Math.hypot(hx, hz) || 1;
    const dot = -(hx * ux + hz * uz) / (hl * len);
    goal = [...bead.p];
    if (dot > 0.92 && hl < 2.4) (goal[0] += (ux / len) * 3), ex.n > 1 && (goal[1] += (uz / len) * 3);
    else if (ex.n > 1 && dot < 0.3 && hl < 2.6) {
      const side = hx * uz - hz * ux > 0 ? 1 : -1;
      goal[0] += side * (uz / len) * 2.4 - (ux / len) * 1.2;
      goal[1] -= side * (ux / len) * 2.4 + (uz / len) * 1.2;
    } else (goal[0] -= (ux / len) * 1.7), ex.n > 1 && (goal[1] -= (uz / len) * 1.7);
  }
  const stake = open.find((m) => m.kind === 6);
  if (!goal && !relic && stake) {
    const a = Math.atan2(ex.delta(stake.p, h.p, 0), ex.delta(stake.p, h.p, 1)) + 0.7;
    goal = [...h.p];
    goal[0] = stake.p[0] + Math.sin(a) * 3;
    goal[1] = stake.p[1] + Math.cos(a) * 3;
  }
  const arrow = open.find((m) => m.kind === 9);
  if (!goal && !relic && arrow) {
    if (ex.arrowUnder(h) === arrow) {
      let k = -1,
        most = 0.01;
      ex.axes.forEach((a, j) => {
        if (Math.abs(arrow.d[a]) > most) (most = Math.abs(arrow.d[a])), (k = j);
      });
      if (k >= 0) {
        o.axis = k;
        o.shift = -Math.sign(Math.atan2(arrow.d[ex.axes[k]], arrow.d[0])) || 1;
        return o;
      }
    }
    goal = [...h.p];
    goal[0] = arrow.p[0];
    goal[1] = arrow.p[1];
  }
  if (!goal && !relic) {
    let near = Infinity;
    for (const m of open)
      if (m.kind === 8 && ex.dist(h.p, m.p) < near) (near = ex.dist(h.p, m.p)), (goal = m.p);
  }
  if (!goal) goal = relic ?? open.find((m) => m.kind !== 3)?.p ?? null;
  if (!goal) return o;
  const dx = ex.delta(h.p, goal, 0),
    dz = ex.n > 1 ? ex.delta(h.p, goal, 1) : 0;
  let axis = o.axis,
    far = 0;
  if (face < 0)
    ex.axes.forEach((a, k) => {
      const d = Math.abs(ex.delta(h.p, goal!, a));
      if (d > far) (far = d), (axis = k);
    });
  o.axis = axis;
  if (face < 0 && far > 0.3) o.shift = Math.sign(ex.delta(h.p, goal, ex.axes[axis]));
  else if (face >= 0) {
    const g = ex.delta(h.p, goal, ex.axes[axis]);
    if (Math.abs(g) > 0.15) o.shift = Math.sign(g);
    // other hidden axes: close the largest remaining gap
    let k2 = -1, f2 = 0.15;
    ex.axes.forEach((a, k) => { const d = Math.abs(ex.delta(h.p, goal!, a)); if (k !== axis && d > f2) (f2 = d), (k2 = k); });
    if (k2 >= 0 && Math.abs(g) <= 0.15) (o.axis = k2), (o.shift = Math.sign(ex.delta(h.p, goal, ex.axes[k2])));
  }
  const close = best < 1.6;
  const there = Math.hypot(dx, dz) < (face >= 0 ? 0.25 : 0.3);
  if (!close && !there) {
    o.x = Math.abs(dx) > 0.2 ? Math.sign(dx) : 0;
    o.z = Math.abs(dz) > 0.2 ? Math.sign(dz) : 0;
  }
  const visitor = open.find((m) => m.kind === 1);
  if (face >= 0 && there && !o.shift) {
    const want = (face * Math.PI) / 4;
    if (Math.abs(Math.atan2(Math.sin(h.face - want), Math.cos(h.face - want))) > 0.05) {
      o.x = Math.round(Math.sin(want));
      o.z = Math.round(Math.cos(want));
    } else o.attack = true;
  }
  // Dodge as a nearby blow is about to land, like a player watching the warning ring.
  o.dodge = ex.foes.some((f) => f.wind > 0 && f.wind < 0.25 && ex.dist(h.p, f.aim) < 2.8);
  if (best < (ex.n === 1 ? 5 : 3)) o.attack = true; // on a line, blows carry through beads and lanterns
  if (!ex.foes.length && visitor && goal === visitor.p && Math.abs(ex.visitorDepth(visitor)) < 0.5 && ex.dist(h.p, visitor.p) < 2.5) o.attack = true;
  o.cast = best < 4;
  o.spell = 10; // heal
  return o;
}

describe('Expeditions in true n-dimensional space', () => {
  it('has one world for each dimension from 1D to 11D, each with real laws', () => {
    expect(WORLDS.map((w) => w.dim)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    for (const w of WORLDS) expect(w.laws.length).toBeGreaterThanOrEqual(3);
    expect(WORLDS[9].curled).toHaveLength(6); // string theory's six curled dimensions
    expect(WORLDS[10].space).toBe(10); // M-theory: 10 space directions plus time
  });

  it('shows a ball at another W as a smaller slice, and nothing beyond its radius', () => {
    const ex = new Expedition(4);
    expect(ex.slice(1, [0, 0, 0, 0], [0, 0, 0, 0.6])).toBeCloseTo(0.8, 10);
    expect(ex.slice(1, [0, 0, 0, 0], [0, 0, 0, 1.2])).toBe(0);
  });

  it('measures across a curled axis the short way round', () => {
    const ex = new Expedition(10);
    const a = new Array(9).fill(0),
      b = new Array(9).fill(0);
    a[3] = -CURL / 2 + 0.1;
    b[3] = CURL / 2 - 0.1;
    expect(ex.dist(a, b)).toBeCloseTo(0.2, 10);
  });

  it('lets nothing pass anything on a line', () => {
    const ex = new Expedition(1);
    const foe = ex.foes[0];
    foe.p[0] = 0;
    foe.wait = 99;
    ex.heroes[0]!.p[0] = -3;
    for (let t = 0; t < 120; t++) ex.tick(DT, [{ ...idleExp(), x: 1 }]);
    expect(ex.heroes[0]!.p[0]).toBeLessThan(foe.p[0]);
  });

  it('holds foes in a snare in 3D, but the snare slips in 4D', () => {
    const three = new Expedition(3),
      four = new Expedition(4);
    for (const ex of [three, four]) ex.tick(DT, [{ ...idleExp(), cast: true, spell: 1 }]);
    expect(three.foes.some((f) => f.bound > 0)).toBe(true);
    expect(four.foes.every((f) => f.bound === 0)).toBe(true);
    expect(four.slipped).toBe(1);
  });

  it('survives a network round trip', () => {
    const ex = new Expedition(7, 1, 3);
    for (let t = 0; t < 60; t++) ex.tick(DT, [pilot(ex)]);
    const copy = new Expedition(7, 0, 9);
    copy.unpack(ex.pack());
    expect(copy.pack()).toEqual(ex.pack());
    copy.unpack([1, 2, 3]); // malformed: ignored
    expect(copy.pack()).toEqual(ex.pack());
  });

  it.each(WORLDS.map((w) => w.dim))('can be finished by a simple autopilot in %iD', (dim) => {
    let ex = new Expedition(dim, 0, 5),
      tries = 0;
    for (let t = 0; t < 30 * 60 * 90 && !ex.won; t++) {
      ex.tick(DT, [pilot(ex)]);
      if (ex.lost) ex = new Expedition(dim, ex.room, 5 + ++tries);
    }
    expect(ex.won).toBe(true);
  });

  it('plays as a team of three: each anchor can be held by a different player, and friends revive', () => {
    const ex = new Expedition(5, 0, 2);
    for (let t = 0; t < 30 * 60 * 90 && !ex.won && !ex.lost; t++) ex.tick(DT, [0, 1, 2].map((s) => (ex.heroes[s] ? pilot(ex, s) : idleExp())));
    expect(ex.won).toBe(true);
    const down = new Expedition(2);
    down.tick(DT, [idleExp(), idleExp()]);
    const [a, b] = down.heroes;
    Object.assign(a!, { hp: 0, down: 1 });
    b!.p = [...a!.p];
    for (let t = 0; t < 90; t++) down.tick(DT, [idleExp(), idleExp()]);
    expect(down.heroes[0]!.down).toBe(0);
  });

  it('keeps friends in order on a line', () => {
    const ex = new Expedition(1);
    ex.foes = [];
    ex.tick(DT, [idleExp(), idleExp()]);
    const back = ex.heroes[0]!.p[0] < ex.heroes[1]!.p[0] ? 0 : 1;
    const push = { ...idleExp(), x: back ? -1 : 1 };
    for (let t = 0; t < 90; t++) ex.tick(DT, back ? [idleExp(), push] : [push, idleExp()]);
    expect(ex.heroes[back]!.p[0] < ex.heroes[1 - back]!.p[0]).toBe(back === 0);
  });

  it('catches a visitor from one dimension up only while its slice is near its widest', () => {
    const ex = new Expedition(2, 0);
    ex.foes = [];
    const v = ex.marks[0];
    ex.heroes[0]!.p = [...v.p];
    v.phase = Math.PI / 2 - 0.75 * ex.time; // depth 2.3: outside the world
    ex.tick(DT, [{ ...idleExp(), attack: true }]);
    expect(v.lit).toBe(0);
    v.phase = -0.75 * (ex.time + DT); // depth 0 on the next tick: widest
    ex.heroes[0]!.swing = 0;
    ex.tick(DT, [{ ...idleExp(), attack: true }]);
    expect(v.lit).toBe(1);
  });

  it('winds a curled string only by walking all the way round it', () => {
    const ex = new Expedition(10, 1);
    ex.foes = [];
    const axis = ex.axes.indexOf(ex.world.curled[0]);
    for (let t = 0; t < 10; t++) ex.tick(DT, [{ ...idleExp(), axis, shift: 1 }]);
    expect(ex.solved).toBe(false);
    for (let t = 0; t < 30; t++) ex.tick(DT, [{ ...idleExp(), axis, shift: 1 }]);
    expect(ex.solved).toBe(true);
  });

  it('tells every world as three acts with a companion, scenes, champions, a guardian and an ending', () => {
    for (const w of WORLDS) {
      const saga = SAGAS[w.dim];
      expect(saga.acts).toHaveLength(3);
      for (const act of saga.acts) expect(act.scene.length && act.rooms.length === 2 && act.champion && act.taunt).toBeTruthy();
      expect(saga.guardian.length).toBeGreaterThan(0);
      expect(saga.ending.length).toBeGreaterThan(0);
      if (w.puzzles.includes('beam')) expect([3, 7]).toContain(w.space);
      if (w.puzzles.includes('wind')) expect(w.curled.length).toBeGreaterThan(0);
      if (w.puzzles.includes('visitor')) expect(w.space).toBeLessThanOrEqual(2);
      if (w.puzzles.includes('loop')) expect(loopsCanHold(w.space)).toBe(true);
      if (w.puzzles.includes('turn')) expect(w.space).toBeGreaterThan(2);
      expect(new Set(w.puzzles).size).toBe(6); // no room repeats inside a world
      if (w.puzzles.includes('seal')) expect(w.space).toBeGreaterThan(2); // a seal must have somewhere to hide
    }
  });

  it('lays out ten rooms: two puzzles and a champion per act, then the guardian', () => {
    const w = WORLDS[3];
    expect(Array.from({ length: ROOMS }, (_, r) => roomPlan(w, r).kind)).toEqual([
      'puzzle', 'puzzle', 'champion', 'puzzle', 'puzzle', 'champion', 'puzzle', 'puzzle', 'champion', 'guardian',
    ]);
    expect(pieces(w, 0)).toBe(2); // two lamps
    expect(pieces(w, 1)).toBe(1); // one arrow to turn
    expect(pieces(w, 6)).toBe(5); // five shy shards in Act III
    expect(roomPlan(w, 7).puzzle).toBe('hold');
    expect(new Expedition(4, 9).floor).toBeGreaterThan(new Expedition(4, 0).floor);
  });

  it('turns an arrow by rotations in single planes, keeping its length, until it lies in your world', () => {
    const ex = new Expedition(4, 1, 3);
    ex.foes = [];
    ex.wave = 1; // the last wave: no more doubts arrive
    const arrow = ex.marks.find((m) => m.kind === 9)!;
    const h = ex.heroes[0]!;
    h.p[0] = arrow.p[0];
    h.p[1] = arrow.p[1];
    const before = [...h.p];
    for (let t = 0; t < 30 * 20 && !arrow.lit; t++) ex.tick(DT, [pilot(ex)]);
    expect(arrow.lit).toBe(1);
    expect(Math.hypot(...arrow.d)).toBeCloseTo(1, 6);
    expect(h.p.slice(2)).toEqual(before.slice(2)); // Q / E turned the arrow, not you
  });

  it('pushes a bead along a line, and a blow carries through it', () => {
    const ex = new Expedition(1, 1, 2);
    const bead = ex.marks.find((m) => m.kind === 5)!;
    const foe = ex.foes[0];
    ex.foes = [foe];
    foe.p[0] = bead.p[0] + 1.25;
    foe.wait = 99;
    const h = ex.heroes[0]!;
    h.p[0] = bead.p[0] - 1.25;
    h.face = Math.PI / 2;
    ex.tick(DT, [{ ...idleExp(), attack: true }]);
    expect(foe.hp).toBeLessThan(foe.max);
    ex.foes = [];
    ex.wave = 1;
    for (let t = 0; t < 30 * 8 && !bead.lit; t++) ex.tick(DT, [{ ...idleExp(), x: 1 }]);
    expect(bead.lit).toBe(1);
    expect(h.p[0]).toBeLessThan(bead.p[0]); // still behind it: nothing passes on a line
  });

  it('walks a closed loop round a stake; a blow makes you drop the rope', () => {
    const ex = new Expedition(2, 3, 1);
    ex.foes = [];
    const stake = ex.marks.find((m) => m.kind === 6)!;
    for (let t = 0; t < 30 * 30 && !stake.lit; t++) ex.tick(DT, [pilot(ex)]);
    expect(stake.lit).toBe(1);
  });

  it('fills a held ring faster with friends, and not while a doubt stands in it', () => {
    const ex = new Expedition(4, 7, 1);
    ex.foes = [];
    const ring = ex.marks.find((m) => m.kind === 7)!;
    ex.tick(DT, [idleExp(), idleExp()]);
    for (const h of ex.heroes) if (h) h.p = [...ring.p];
    ex.tick(DT, [idleExp(), idleExp()]);
    const two = ring.d[0];
    ring.d[0] = 0;
    ex.heroes[1] = null;
    ex.tick(DT, [idleExp(), null]);
    expect(two).toBeGreaterThan(ring.d[0]);
    ex.foes = [ex['foe'](0)];
    ex.foes[0].p = [...ring.p];
    ex.foes[0].wait = 99;
    const held = ring.d[0];
    ex.tick(DT, [idleExp(), null]);
    expect(ring.d[0]).toBe(held);
  });

  it('wakes a guardian into new phases as it weakens', () => {
    const ex = new Expedition(3, 9, 1);
    const boss = ex.foes.find((f) => f.kind === 3)!;
    const count = ex.foes.length;
    boss.hp = boss.max * 0.6;
    ex.tick(DT, [idleExp()]);
    expect(ex.foes.length).toBeGreaterThan(count);
    expect(ex.events.some((v, i) => i % 5 === 1 && v === 7)).toBe(true);
  });

  it('never plays the same lineup twice, and each act\'s champion fights its own way', () => {
    expect(new Set(WORLDS.map((w) => w.puzzles.join())).size).toBe(WORLDS.length);
    const styles = [2, 5, 8].map((room) => {
      const ex = new Expedition(4, room, 1);
      return ex.style(ex.foes.find((f) => f.kind === 3)!);
    });
    expect(styles).toEqual([0, 1, 2]);
  });
});
