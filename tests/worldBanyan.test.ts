import { describe, expect, it } from 'vitest';
import { BANYAN, BEST_RUN, BanyanRun, BanyanTimes, medal } from '../src/core/world/BanyanRun';
import { SharedWorld } from '../src/net/SharedWorld';
import { Explorer, still } from '../src/core/world/Explorer';
import { Realm } from '../src/core/world/Realm';
import { ground } from '../src/core/world/Land';
import type { StorageLike } from '../src/core/ProgressStore';

const memory = (): StorageLike => {
  const saved = new Map<string, string>();
  return { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v), removeItem: k => saved.delete(k) };
};
function run(hz: number, store: StorageLike | null, jump = true, walking = false) {
  const me = new Explorer(new Realm()), run = new BanyanRun(store);
  const dt = 1 / hz, cleared: number[] = [];
  me.put(-8, ground(-8, 14), 14);
  for (let i = 0; i < 25 * hz && !run.result; i++) {
    const p = run.target, x = p.x - me.x, z = p.z - me.z, d = Math.hypot(x, z) || 1;
    const vault = p.step === 'vault' || !run.next;
    const w = { ...still(), sprint: !walking || !run.next, x: vault ? 0 : x / d, z: vault ? -1 : z / d,
      jump: jump && p.step === 'jump' && me.grounded && d < 4 };
    me.update(dt, w);
    const n = run.update(dt, me, w.sprint, true);
    if (n >= 0) cleared.push(n);
  }
  return { run, me, cleared };
}

describe('Banyan Run', () => {
  it.each([20, 30, 60, 120])('can win gold by steering, sprinting and jumping at %i Hz', hz => {
    const { run: lap, cleared, me } = run(hz, null);
    expect(cleared).toEqual(BANYAN.map((_, i) => i));
    expect(me.did.filter(e => e === 'top')).toHaveLength(2);
    expect(me.did.filter(e => e === 'jump')).toHaveLength(3);
    expect(lap.result).toBe('Gold · New best');
    expect(lap.bestTime).toBeGreaterThan(6);
    expect(lap.next).toBe(0);
  });
  it('cannot walk underneath a raised ring', () => {
    const { run: lap, cleared } = run(60, null, false);
    expect(cleared).toEqual([0, 1, 2, 3]);
    expect(lap.bestTime).toBeUndefined();
  });
  it('keeps a faster run and plays it back after a reload', () => {
    const store = memory(), best = run(60, store).run;
    const again = new BanyanRun(store), pos = { x: 0, y: 0, z: 0 };
    expect(again.bestTime).toBe(best.bestTime);
    expect(again.ghost(0.05, pos)).toBe(true);
    expect(pos.x).toBeCloseTo(-8);
    expect(pos.z).toBeLessThan(10);
    expect(again.ghost(best.elapsed + 0.01, pos)).toBe(false);
    const slow = run(60, store, true, true).run;
    expect(slow.delta).toBeGreaterThan(0);
    expect(slow.result).not.toContain('New best');
    expect(new BanyanRun(store).bestTime).toBe(best.elapsed);
  });
  it('handles an unavailable store and damaged samples', () => {
    const store = memory();
    store.setItem(BEST_RUN, '{"trail": [null], "splits": [0, 2]}');
    expect(new BanyanRun(store).best).toBeNull();
    store.setItem = () => { throw new Error('full'); };
    expect(run(60, store).run.bestTime).toBeDefined();
  });
  it('does not start during a walk, and abandons rides or fast travel', () => {
    const m = new Explorer(new Realm()), lap = new BanyanRun(null);
    const start = (sprint: boolean) => {
      m.put(-8, ground(-8, 10.1), 10.1);
      lap.update(1 / 30, m, sprint, true);
      m.z = 9.9;
      m.vz = -7;
      lap.update(1 / 30, m, sprint, true);
    };
    start(false);
    expect(lap.next).toBe(0);
    start(true);
    expect(lap.next).toBe(1);
    m.mode = 'carpet';
    lap.update(1 / 30, m, true, true);
    expect(lap.next).toBe(0);
    start(true);
    m.put(-8, 3, 4);
    lap.update(1 / 30, m, true, true);
    expect(lap.next).toBe(0);
  });
  it('awards silver and bronze to slower finishers', () => {
    expect([10.5, 10.51, 14, 14.01].map(medal)).toEqual(['Gold', 'Silver', 'Silver', 'Bronze']);
  });

  it('compares three runners without sending paths, saved times or repeated frames', () => {
    const peers = [0, 1, 2].map(i => {
      const table = new BanyanTimes(), net = new SharedWorld();
      table.reset(123);
      net.bind(1, table.fields(() => i));
      return { table, net };
    });
    const store = memory();
    const winner = run(60, store).run, guest = new BanyanRun(store);
    guest.next = 6;
    const send = (slot: number, lap: BanyanRun) => {
      const { table, net } = peers[slot];
      table.report(slot, lap);
      const patch = net.collectLocal(slot === 0, 200)!;
      expect(patch).toEqual({ ['worldLap' + slot]: [123, lap.next, lap.fastest] });
      for (const [i, peer] of peers.entries()) if (i !== slot)
        peer.net.applyRemote(patch, slot === 0, i === 0, 200, net.versionsOf(patch));
      table.report(slot, lap);
      expect(net.collectLocal(slot === 0, 280)).toBeNull();
    };
    send(0, winner);
    send(1, guest);
    send(2, new BanyanRun(null));
    for (const { table } of peers) {
      expect(table.status(0)).toBe(`Banyan best · ${winner.elapsed.toFixed(2)} s`);
      expect(table.status(1)).toBe('Banyan Run · 5/10');
      expect(table.status(2)).toBe('');
    }
  });

  it('ignores scores for another world, invalid values and attempts to replace our time', () => {
    const table = new BanyanTimes(), fields = table.fields(() => 0);
    table.reset(42);
    fields[0].set([42, 1, 0]);
    expect(table.status(0)).toBe('');
    for (const v of [[0, 1, 0], [42, 11, 0], [42, 1, Infinity], [42, 0, -1], [42, 3.4, 0]]) {
      fields[1].set(v);
      expect(table.status(1)).toBe('');
    }
  });
});

describe('timed sprint jumps', () => {
  it.each([30, 60, 120])('chains up to three and resets on slowing down at %i Hz', hz => {
    const me = new Explorer(new Realm()), dt = 1 / hz;
    me.put(-14, ground(-14, 18), 18);
    const step = (jump = false, sprint = true) => me.update(dt, { ...still(), z: -1, jump, sprint });
    for (let i = 0; i < hz / 2; i++) step();
    for (let n = 0; n < 5; n++) {
      step(true);
      expect(me.bounds).toBe(Math.min(n, 3));
      expect(me.vy).toBeLessThan(8.7);
      for (let i = 0; i < hz && !me.grounded; i++) step();
    }
    expect(me.speed).toBeGreaterThan(11);
    step(false, false);
    expect(me.bounds).toBe(0);
  });
  it('springs off a vault when jump was pressed before the boots came down', () => {
    const m = new Explorer(new Realm());
    m.put(-8, ground(-8, 10), 10);
    for (let i = 0; i < 120 && !m.did.includes('jump'); i++) m.update(1 / 60, { ...still(), z: -1, sprint: true, jump: m.mantle > 0.7 });
    expect(m.bounds).toBe(1);
    expect(m.speed).toBeGreaterThan(10);
  });
});
