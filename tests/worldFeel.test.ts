import { describe, expect, it } from 'vitest';
import { CAMPS, CAMP_R, TENTS, type Foe } from '../src/core/world/Camps';
import { Explorer, still } from '../src/core/world/Explorer';
import { STREAK_GAP, Streak, sway } from '../src/core/world/Feel';
import { Fight } from '../src/core/world/Fight';
import { ground } from '../src/core/world/Land';
import { Realm } from '../src/core/world/Realm';
import { outside } from '../src/core/world/Solid';

const DT = 1 / 60;
/** One foe struck by the player in this slot, who stands `off` metres to its west; how far it has gone 0.4 s later. */
function strike(pick: (f: Foe) => boolean, { off = 2, host = true, open = false, slot = 1, x = 0, z = 0 } = {}) {
  const r = new Realm(),
    f = r.camps.foes.find(pick)!;
  for (const o of r.camps.foes) if (o !== f && o.camp === f.camp) (o.x = o.hx = 900), (o.z = o.hz = 900);
  f.x += x;
  f.z += z;
  const was = { x: f.x, z: f.z },
    who = [
      { slot: 0, x: f.x, y: ground(f.x, f.z), z: f.z + 1, down: false },
      { slot, x: f.x - off, y: ground(f.x, f.z), z: f.z, down: false },
    ];
  f.at = slot; // (already in the fight: one shot from out of sight may run farther)
  if (open) r.unguard(f.id);
  r.wound(f.id, slot, 1);
  for (let t = 0; t < 0.4; t += DT) r.camps.update(DT, who, host);
  return { r, f, dx: f.x - was.x, dz: f.z - was.z };
}

describe('a blow moves whoever it staggers', () => {
  it('about half a metre, away from the one who struck, though a friend stands nearer', () => {
    const { dx, dz } = strike((f) => f.kind === 0);
    expect(dx).toBeGreaterThan(0.4);
    expect(dx).toBeLessThan(0.6);
    expect(Math.abs(dz)).toBeLessThan(0.05);
  });
  it('is only the host’s to say, and only from close by', () => {
    expect(strike((f) => f.kind === 0, { host: false }).dx).toBe(0);
    expect(Math.abs(strike((f) => f.kind === 0, { off: 12 }).dx)).toBeLessThan(0.05);
  });
  it.each([2, 4, 5, 8])('never moves the heavy ones (rank %i), open or not', (kind) => {
    for (const open of [false, true]) {
      const { r, f } = strike((o) => o.kind === kind, { open });
      expect(r.harm(f.id)).toBe(1);
      expect(r.camps['kicks'].size).toBe(0);
    }
  });
  it('never through a tent, and never off the camp', () => {
    const tent = TENTS.find((t) => t.camp === 0)!.solid,
      a = strike((f) => f.camp === 0 && f.kind === 0, { x: tent.x - 2.6 - FOE0().x, z: tent.z - FOE0().z });
    expect(outside(tent, a.f.x, a.f.z, { nx: 0, nz: 0 })).toBeGreaterThan(0.55);
    const b = strike((f) => f.camp === 0 && f.kind === 0, { x: CAMPS[0].x + CAMP_R - 0.1 - FOE0().x, z: CAMPS[0].z - FOE0().z });
    expect(Math.hypot(b.f.x - CAMPS[0].x, b.f.z - CAMPS[0].z)).toBeLessThanOrEqual(CAMP_R + 1e-6);
  });
});
const FOE0 = () => new Realm().camps.foes.find((f) => f.camp === 0 && f.kind === 0)!;

/** Runs at the nearest and strikes without a pause; never dodges. */
function mash(camp: number, a = 0, every = 6): boolean {
  const r = new Realm(), me = new Explorer(r, 0), fight = new Fight(r, me), c = r.camps;
  const x0 = CAMPS[camp].x + 14 * Math.cos(a), z0 = CAMPS[camp].z + 14 * Math.sin(a);
  me.put(x0, ground(x0, z0), z0);
  for (let i = 0; i < 90 * 60 && !c.cleared(camp) && !fight.down; i++) {
    r.update(DT);
    let prey: Foe | null = null, near = Infinity;
    for (const f of c.foes) {
      const d = Math.hypot(f.x - me.x, f.z - me.z);
      if (f.camp === camp && !f.down && d < near) (near = d), (prey = f);
    }
    const go = prey && near > 1.8 ? 1 / near : 0,
      x = prey ? (prey.x - me.x) * go : 0,
      z = prey ? (prey.z - me.z) * go : 0;
    fight.update(DT, { x, z, strike: i % every === 0, dodge: false });
    me.update(DT, { ...still(), x, z });
    fight.did.length = 0;
    c.update(DT, [{ slot: 0, x: me.x, y: me.y, z: me.z, down: fight.down > 0 }], true);
  }
  return c.cleared(camp);
}
// (from 64 starts each: the first camp falls in all, the north shore's in 62, and in 63 without the push; no other ever)
it('hammering one button wins only the two camps it won before blows pushed', () => {
  expect(CAMPS.flatMap((_, i) => (mash(i) ? [i] : []))).toEqual([0, 3]);
});

describe('who felled it', () => {
  it('is known to the one whose blow it was, and not claimed for a friend’s', () => {
    const r = new Realm(), [a, b] = r.camps.foes;
    r.wound(a.id, 0, 99);
    const other = new Realm();
    other.wound(b.id, 1, 99);
    r.merge(other.marks.slice());
    r.camps.update(DT, [], true);
    expect(r.camps.told.map((t) => t.id)).toEqual([a.id, b.id]);
    expect([a.mine, b.mine]).toEqual([true, false]);
  });
});

describe('a run of blows', () => {
  it('climbs a little with each, holds at eight steps, and starts again after a pause', () => {
    const s = new Streak(), got = Array.from({ length: 12 }, (_, i) => s.next(10 + i * 0.5));
    expect(got[0]).toBe(1);
    expect(got[1]).toBeCloseTo(1.07);
    expect(got[8]).toBeCloseTo(1.56);
    expect(got[11]).toBeCloseTo(1.56);
    expect(s.next(15.5 + STREAK_GAP + 0.01)).toBe(1);
    // several struck by one sweep are one step
    expect(s.next(15.5 + STREAK_GAP + 0.01)).toBe(1);
  });
});

describe('the shaken eye', () => {
  it('is still at rest, small and capped at its worst, and never jumps between frames', () => {
    expect(sway(0, 3, 0)).toBe(0);
    let most = 0, step = 0;
    for (let t = 0; t < 20; t += DT) for (const axis of [0, 1, 2]) {
      most = Math.max(most, Math.abs(sway(9, t, axis)));
      step = Math.max(step, Math.abs(sway(1, t + 1 / 240, axis) - sway(1, t, axis)));
      expect(Math.abs(sway(0.4, t, axis))).toBeLessThanOrEqual(Math.abs(sway(1, t, axis)) * 0.16 + 1e-9);
    }
    expect(most).toBeGreaterThan(0.02);
    expect(most).toBeLessThan(0.045);
    expect(step).toBeLessThan(0.012);
  });
});
