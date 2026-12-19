import { describe, expect, it } from 'vitest';
import { SharedWorld, mergeForward } from '../src/net/SharedWorld';
import { SharedField, SharedValue } from '../src/core/types';

function world(kinds: Record<string, SharedField['kind']>) {
  const state: Record<string, SharedValue> = {};
  const fields: SharedField[] = Object.entries(kinds).map(([key, kind]) => {
    state[key] = typeof kind === 'string' && key.startsWith('b') ? false : 0;
    return { key, kind, get: () => state[key], set: (v) => (state[key] = v) };
  });
  const w = new SharedWorld();
  w.bind(2, fields);
  return { w, state };
}

describe('SharedWorld (one world for every player)', () => {
  it('sends what you changed, and applies what friends changed', () => {
    const a = world({ torusZ: 'any' });
    const b = world({ torusZ: 'any' });
    a.state.torusZ = 1.25; // player A raises the donut
    const patch = a.w.collectLocal(false, 1000)!;
    expect(patch).toEqual({ torusZ: 1.25 });
    b.w.applyRemote(patch, false, false, 1000);
    expect(b.state.torusZ).toBe(1.25); // player B sees the same donut
    expect(b.w.collectLocal(false, 1100)).toBeNull(); // and doesn't echo it back
  });

  it('team progress only moves forward', () => {
    const a = world({ charge: 'max', bKey: 'max', lockIndex: 'lock' });
    a.state.charge = 0.8;
    a.state.lockIndex = 2;
    a.w.applyRemote({ charge: 0.3, bKey: true, lockIndex: 1 }, false, false, 0);
    expect(a.state).toEqual({ charge: 0.8, bKey: true, lockIndex: 2 });
    expect(mergeForward([1, 0, 0] as SharedValue, [0, 0, 1] as SharedValue)).toEqual([1, 0, 1]);
  });

  it('drops a queued dial position when a newer value wins before the next send', () => {
    const a = world({ dial: 'any' });
    a.state.dial = 1;
    a.w.collectLocal(false, 1000);
    a.state.dial = 2;
    expect(a.w.collectLocal(false, 1010)).toBeNull();
    a.w.applyRemote({ dial: 3 }, true, false, 1020, { dial: 4 });
    expect(a.state.dial).toBe(3);
    expect(a.w.collectLocal(false, 1100)).toBeNull();
  });

  it('keeps a local light when a host snapshot lands between the click and the next frame', () => {
    const a = world({ bLight: 'max' });
    a.state.bLight = true;
    a.w.applyRemote({ bLight: false }, true, false, 1000);
    expect(a.w.collectLocal(false, 1010)).toEqual({ bLight: true });
    expect(a.w.collectLocal(false, 1100)).toBeNull();
  });

  it('sends both players’ contributions if an array grows during rate limiting', () => {
    const a = world({ flags: 'max' });
    a.state.flags = [true, false, false];
    a.w.collectLocal(false, 1000);
    a.state.flags = [true, true, false];
    expect(a.w.collectLocal(false, 1010)).toBeNull();
    a.w.applyRemote({ flags: [true, false, true] }, false, false, 1020);
    expect(a.w.collectLocal(false, 1100)).toEqual({ flags: [true, true, true] });
  });

  it("only the host's copy of self-moving things counts", () => {
    const guest = world({ sweeperX: 'host' });
    guest.w.applyRemote({ sweeperX: 4 }, false, false, 0); // from another guest: ignored
    expect(guest.state.sweeperX).toBe(0);
    guest.w.applyRemote({ sweeperX: 4 }, true, false, 0); // from the host: applied
    expect(guest.state.sweeperX).toBe(4);
    guest.state.sweeperX = 5;
    expect(guest.w.collectLocal(false, 1000)).toBeNull(); // guests never send host-owned fields
  });

  it("doesn't fight you while you're turning the same dial", () => {
    const a = world({ gravity: 'any' });
    a.state.gravity = -0.5;
    a.w.collectLocal(false, 1000);
    a.w.applyRemote({ gravity: 0.9 }, false, false, 1100); // a friend's older value arrives
    expect(a.state.gravity).toBe(-0.5);
    a.w.applyRemote({ gravity: 0.9 }, false, false, 2000); // later, theirs wins
    expect(a.state.gravity).toBe(0.9);
  });

  it('a newer change always wins, however slow the link', () => {
    const host = world({ dial: 'any' });
    const guest = world({ dial: 'any' });
    // The host's snapshot is taken before the guest's change reaches it…
    const stale = host.w.snapshot();
    const staleVer = host.w.versionsOf(stale);
    guest.state.dial = 0.7;
    const patch = guest.w.collectLocal(false, 1000)!;
    // …and arrives at the guest seconds later: ignored, the guest's newer value stays
    guest.w.applyRemote(stale, true, false, 5000, staleVer);
    expect(guest.state.dial).toBe(0.7);
    host.w.applyRemote(patch, false, true, 5000, guest.w.versionsOf(patch));
    expect(host.state.dial).toBe(0.7);
    // The host turns it afterwards: newer, so the guest takes it
    host.state.dial = -0.2;
    const p2 = host.w.collectLocal(true, 6000)!;
    guest.w.applyRemote(p2, true, false, 6100, host.w.versionsOf(p2));
    expect(guest.state.dial).toBe(-0.2);
  });

  it('when two players change it at once, the host settles it', () => {
    const host = world({ dial: 'any' });
    const a = world({ dial: 'any' });
    const b = world({ dial: 'any' });
    a.state.dial = 1;
    b.state.dial = 2;
    const pa = a.w.collectLocal(false, 1000)!;
    const pb = b.w.collectLocal(false, 1000)!;
    host.w.applyRemote(pa, false, true, 1100, a.w.versionsOf(pa));
    host.w.applyRemote(pb, false, true, 1100, b.w.versionsOf(pb)); // same version: first one kept
    a.w.applyRemote(pb, false, false, 1100, b.w.versionsOf(pb));
    b.w.applyRemote(pa, false, false, 1100, a.w.versionsOf(pa));
    const snap = host.w.snapshot();
    for (const g of [a, b]) g.w.applyRemote(snap, true, false, 4000, host.w.versionsOf(snap));
    expect([host.state.dial, a.state.dial, b.state.dial]).toEqual([1, 1, 1]);
  });
});
