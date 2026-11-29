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
});
