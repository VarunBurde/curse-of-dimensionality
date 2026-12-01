import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { AudioHooks, InputState } from '../src/core/types';
import { SiddhiKit } from '../src/siddhi/SiddhiKit';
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
const audio = new Proxy({}, { get: () => () => undefined }) as AudioHooks;

function makeKit(overrides: Partial<SiddhiWorld> = {}) {
  const { world, calls } = fakeWorld(overrides);
  const kit = new SiddhiKit(new THREE.Group(), audio, () => undefined, world);
  return { kit, calls };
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
