import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { AudioHooks, InputState } from '../src/core/types';
import { SiddhiKit, type SiddhiFx } from '../src/siddhi/SiddhiKit';
import type { PowerKeys, SiddhiWorld } from '../src/siddhi/SiddhiWorld';

type Calls = Record<string, unknown[][]>;

/** Everything walkable (unless it's water), no water, every hook a no-op that records its calls. */
function fakeWorld(overrides: Partial<SiddhiWorld> = {}): { world: SiddhiWorld; calls: Calls } {
  const calls: Calls = {};
  const base: Partial<SiddhiWorld> = {
    walkable: (x, z) => !world.isWater(x, z),
    isWater: () => false,
    groundSpeed: () => 1,
    mauna: () => 0,
    fireRay: () => null,
    befriendNearest: () => false,
    swapNearest: () => null,
    foldStops: () => [],
    tayyTarget: () => new THREE.Vector2(),
    recallTarget: () => null,
    hurt: () => false,
    blessedAt: () => false,
  };
  const impl = { ...base, ...overrides } as Record<string, (...a: unknown[]) => unknown>;
  const world = new Proxy({} as SiddhiWorld, {
    get: (_t, name: string) => (...args: unknown[]) => {
      (calls[name] ??= []).push(args);
      return impl[name]?.(...args);
    },
  });
  return { world, calls };
}

function keysDown(...codes: string[]): InputState {
  return {
    keys: new Set(codes),
    justPressed: new Set(),
    mouseNDC: new THREE.Vector2(),
    mouseDown: false,
    mouseJustClicked: false,
    mouseDelta: new THREE.Vector2(),
    wheelDelta: 0,
  };
}

const noKeys: PowerKeys = { pressed: () => false, boonPressed: () => false, hit: () => false };

function makeKit(overrides: Partial<SiddhiWorld> = {}) {
  const { world, calls } = fakeWorld(overrides);
  const toasts: string[] = [];
  const audioCalls: string[] = [];
  const spy = new Proxy({}, { get: (_t, n: string) => () => void audioCalls.push(n) }) as AudioHooks;
  const fx: SiddhiFx = { flash: () => undefined, twin: () => undefined };
  const kit = new SiddhiKit(new THREE.Group(), spy, (m) => toasts.push(m), world, fx);
  return { kit, calls, toasts, audioCalls };
}

/** Power keys where exactly these abilities / boons / codes fire this frame. */
function press(...ids: string[]): PowerKeys {
  return { pressed: (id) => ids.includes(id), boonPressed: (id) => ids.includes(id), hit: (c) => ids.includes(c) };
}

function walk(kit: SiddhiKit, input: InputState, seconds = 1, steps = 60): void {
  for (let i = 0; i < steps; i++) kit.update(seconds / steps, input, noKeys);
}

/** Distance covered in one second once the walk has ramped up (the velocity lerp takes ~0.4 s). */
function strideX(kit: SiddhiKit): number {
  kit.body.pos.set(0, 0);
  walk(kit, keysDown('KeyD'), 0.5, 30);
  const from = kit.body.pos.x;
  walk(kit, keysDown('KeyD'));
  return kit.body.pos.x - from;
}

describe('SiddhiKit: the body and how it moves', () => {
  it('walks at 5.6 per second', () => {
    const { kit } = makeKit();
    expect(strideX(kit)).toBeCloseTo(5.6, 1);
    expect(kit.body.pos.y).toBeCloseTo(0);
  });

  it('anurmi walks a third faster', () => {
    const { kit } = makeKit();
    kit.abilities = new Set(['anurmi']);
    expect(strideX(kit)).toBeCloseTo(5.6 * 1.3, 1);
  });

  it('water blocks and hints', () => {
    const { kit, calls } = makeKit({ isWater: (x) => x > 1 });
    kit.body.pos.set(0, 0);
    walk(kit, keysDown('KeyD'));
    expect(kit.body.pos.x).toBeLessThanOrEqual(1);
    expect(kit.body.pos.x).toBeGreaterThan(0.8);
    expect(calls.waterBlocked?.length).toBeGreaterThan(0);
  });

  it('slides along water', () => {
    const { kit } = makeKit({ isWater: (x) => x > 1 });
    kit.body.pos.set(0, 0);
    walk(kit, keysDown('KeyD', 'KeyS'));
    expect(kit.body.pos.x).toBeLessThanOrEqual(1);
    expect(kit.body.pos.y).toBeGreaterThan(2);
  });

  it('reset clears body state', () => {
    const { kit } = makeKit();
    const b = kit.body;
    b.size = 'giant';
    b.bushForm = true;
    b.diveT = 0.5;
    b.sitting = true;
    b.flyT = 2;
    b.vel.set(3, 3);
    kit.reset(new THREE.Vector2(4, 5), new THREE.Vector2(0.3, 1));
    expect([b.size, b.bushForm, b.diveT, b.sitting, b.flyT]).toEqual(['normal', false, -1, false, 0]);
    expect(b.pos.toArray()).toEqual([4, 5]);
    expect(b.vel.length()).toBe(0);
    expect(b.facing.length()).toBeCloseTo(1);
  });
});

describe('SiddhiKit: movement powers', () => {
  const at = (x: number, y: number) => new THREE.Vector2(x, y);

  it('blink tries 3.6 then 3 then 2.4', () => {
    const { kit } = makeKit({ walkable: (x) => x <= 3.1 });
    kit.body.pos.set(0, 0);
    kit.body.facing.set(1, 0);
    kit.usePowers(0.016, press('blink'));
    expect(kit.body.pos.x).toBeCloseTo(3);
  });

  it('blink refuses when nothing is walkable', () => {
    const { kit, audioCalls } = makeKit({ walkable: () => false });
    kit.body.pos.set(1, 1);
    kit.usePowers(0.016, press('blink'));
    expect(kit.body.pos.toArray()).toEqual([1, 1]);
    expect(audioCalls).toContain('playErrorThud');
  });

  it('rewind lands on the oldest walkable trail point', () => {
    const { kit } = makeKit({ walkable: (x) => x !== 1 });
    kit.body.trail.push(at(1, 0), at(2, 0));
    kit.usePowers(0.016, press('rewind'));
    expect(kit.body.pos.toArray()).toEqual([2, 0]);
  });

  it('fold cycles stops in order', () => {
    const stops = [at(10, 0), at(20, 0), at(30, 0)].map((pos, i) => ({ pos, label: 'ABC'[i], tag: i - 1 }));
    const { kit } = makeKit({ foldStops: () => stops });
    const landed: number[] = [];
    for (let i = 0; i < 3; i++) {
      kit.usePowers(0.016, press('fold'));
      landed.push(kit.body.pos.x);
    }
    expect(landed).toEqual([20, 30, 10]);
  });

  it('a fresh stop clears size; other stops keep it', () => {
    const stops = [
      { pos: at(0, 0), label: 'tree', tag: -1, facing: at(0, -1), fresh: true },
      { pos: at(9, 9), label: 'gate', tag: 0, facing: at(1, 0) },
    ];
    const { kit } = makeKit({ foldStops: () => stops });
    kit.body.size = 'giant';
    kit.usePowers(0.016, press('fold'));
    expect([kit.body.size, kit.body.pos.x, kit.body.facing.x]).toEqual(['giant', 9, 1]);
    kit.usePowers(0.016, press('fold'));
    expect(kit.body.size).toBe('normal');
    expect(kit.lastFoldTag).toBe(-1);
  });

  it('bilocate swaps hero and twin', () => {
    const { kit } = makeKit();
    kit.body.twinPos = at(5, 5);
    kit.usePowers(0.016, press('bilocate'));
    expect(kit.body.pos.toArray()).toEqual([5, 5]);
    expect(kit.body.twinPos!.toArray()).toEqual([0, 0]);
  });

  it('bilocate without a twin toasts', () => {
    const { kit, toasts } = makeKit();
    kit.usePowers(0.016, press('bilocate'));
    expect(toasts).toEqual(['Leave your second self somewhere first (C).']);
  });

  it('teleports clear the trail', () => {
    const { kit } = makeKit({ foldStops: () => [{ pos: at(1, 1), label: 'a', tag: -1 }, { pos: at(2, 2), label: 'b', tag: 0 }], swapNearest: () => at(4, 4) });
    const trails: number[] = [];
    kit.body.facing.set(1, 0);
    kit.boons = new Set(['tayy', 'parakaya']);
    for (const id of ['rewind', 'fold', 'bilocate', 'tayy']) {
      kit.body.twinPos = at(7, 7);
      kit.body.trail.push(at(0.5, 0.5));
      kit.usePowers(0.016, press(id));
      trails.push(kit.body.trail.length);
      kit.usePowers(5, noKeys); // let cooldowns lapse
    }
    expect(trails).toEqual([0, 0, 0, 0]);
  });

  it('blink and parakaya leave the trail alone', () => {
    const { kit } = makeKit({ swapNearest: () => at(4, 4) });
    kit.boons = new Set(['parakaya']);
    kit.body.facing.set(1, 0);
    kit.body.trail.push(at(0.5, 0.5));
    kit.usePowers(0.016, press('blink'));
    kit.usePowers(0.016, press('parakaya'));
    expect(kit.body.trail.length).toBe(1);
  });

  it('flight never lands on water', () => {
    const { kit } = makeKit({ isWater: () => true });
    kit.boons = new Set(['flight']);
    kit.usePowers(0.016, press('flight'));
    expect(kit.body.flyT).toBe(3);
    kit.usePowers(3.1, noKeys);
    expect(kit.body.flyT).toBe(0.2);
    kit.usePowers(0.3, noKeys);
    expect(kit.body.flyT).toBe(0.2);
  });

  it('locked power does nothing', () => {
    const { kit } = makeKit();
    kit.body.facing.set(1, 0);
    kit.usePowers(0.016, noKeys);
    expect(kit.body.pos.toArray()).toEqual([0, 0]);
    expect(kit.body.hopT).toBe(-1);
  });

  it('dash and dive wait while hopping', () => {
    const { kit } = makeKit();
    kit.body.hopT = 0.1;
    kit.usePowers(0.016, press('dash', 'dive'));
    expect([kit.body.dashT, kit.body.diveT]).toEqual([-1, -1]);
  });

  it('never collides while diving or flying', () => {
    const { kit, calls } = makeKit();
    kit.body.diveT = 0.2;
    walk(kit, keysDown('KeyD'), 0.2, 10);
    kit.body.diveT = -1;
    kit.body.flyT = 5;
    walk(kit, keysDown('KeyD'), 0.2, 10);
    expect(calls.collide).toBeUndefined();
    kit.body.flyT = 0;
    walk(kit, keysDown('KeyD'), 0.1, 2);
    expect(calls.collide?.length).toBe(2);
  });
});
