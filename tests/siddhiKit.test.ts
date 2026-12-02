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

// the kit's glow sprites paint a canvas texture; node has no DOM, so give it a blank one
(globalThis as { document?: unknown }).document ??= {
  createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop: () => undefined }), fillRect: () => undefined }) }),
};
const makeTwin = () => ({ root: new THREE.Group(), body: new THREE.Group() });
const noKeys: PowerKeys = { pressed: () => false, boonPressed: () => false, hit: () => false };

function makeKit(overrides: Partial<SiddhiWorld> = {}) {
  const { world, calls } = fakeWorld(overrides);
  const toasts: string[] = [];
  const audioCalls: string[] = [];
  const spy = new Proxy({}, { get: (_t, n: string) => () => void audioCalls.push(n) }) as AudioHooks;
  const kit = new SiddhiKit(new THREE.Group(), spy, (m) => toasts.push(m), world, makeTwin);
  return { kit, calls, toasts, audioCalls };
}

/** Power keys where exactly these abilities / boons / codes fire this frame. */
function press(...ids: string[]): PowerKeys {
  return { pressed: (id) => ids.includes(id), boonPressed: (id) => ids.includes(id), hit: (c) => ids.includes(c) };
}

function walk(kit: SiddhiKit, input: InputState, seconds = 1, steps = 60): void {
  for (let i = 0; i < steps; i++) kit.update(seconds / steps, input);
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

  it('fold cycles untagged stops too', () => {
    const stops = [at(10, 0), at(20, 0), at(30, 0)].map((pos, i) => ({ pos, label: 'ABC'[i] }));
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
    kit.body.facing.set(1, 0);
    kit.body.trail.push(at(0.5, 0.5));
    kit.usePowers(0.016, press('blink'));
    kit.usePowers(0.016, press('parakaya'));
    expect(kit.body.trail.length).toBe(1);
  });

  it('flight never lands on water', () => {
    const { kit } = makeKit({ isWater: () => true });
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

describe('SiddhiKit: sight, time and states', () => {
  const at = (x: number, y: number) => new THREE.Vector2(x, y);
  it('samadhi heals one heart per 1.5 s of sitting; walking stands you up', () => {
    const { kit, calls } = makeKit({ hurt: () => true });
    kit.usePowers(0.016, press('samadhi'));
    expect(kit.body.sitting).toBe(true);
    for (let i = 0; i < 31; i++) kit.usePowers(0.1, noKeys);
    expect(calls.heal?.length).toBe(2);
    kit.update(0.016, keysDown('KeyD'));
    expect(kit.body.sitting).toBe(false);
  });

  it('echo reaches 10, then rings for 1.1 s before it can fire again', () => {
    const { kit, calls } = makeKit();
    kit.usePowers(0.016, press('echo'));
    expect(calls.echo).toEqual([[kit.body.pos, 10]]);
    expect(kit.body.echoT).toBe(0);
    kit.animate(0.5, 0);
    kit.usePowers(0.016, press('echo'));
    expect(calls.echo.length).toBe(1);
    kit.animate(0.7, 0);
    expect(kit.body.echoT).toBe(-1);
    kit.usePowers(0.016, press('echo'));
    expect(calls.echo.length).toBe(2);
  });

  it('mauna toasts the stilled count, with a 10 s cooldown', () => {
    let n = 2;
    const { kit, toasts, calls } = makeKit({ mauna: () => n });
    kit.usePowers(0.016, press('mauna'));
    n = 0;
    kit.usePowers(9, press('mauna'));
    expect(calls.mauna.length).toBe(1);
    kit.usePowers(1.1, press('mauna'));
    expect(toasts).toEqual(['…………  (the doubts hang still)', '…………']);
  });

  it('recall points the way, or toasts when nothing is left', () => {
    const spot = at(3, 4);
    let found: THREE.Vector2 | null = spot;
    const { kit, calls, toasts } = makeKit({ recallTarget: () => found });
    kit.usePowers(0.016, press('recall'));
    expect(calls.pointTo).toEqual([[spot]]);
    found = null;
    kit.usePowers(0.016, press('recall'));
    expect(toasts).toEqual(['You remember everything there is to find here.']);
  });

  it('ward lasts 4 s, cooldown 9 s', () => {
    const { kit } = makeKit();
    kit.usePowers(0.016, press('ward'));
    expect(kit.body.wardT).toBe(4);
    kit.usePowers(4.1, noKeys);
    expect(kit.body.wardT).toBe(0);
    kit.usePowers(4, press('ward'));
    expect(kit.body.wardT).toBe(0);
    kit.usePowers(1, press('ward'));
    expect(kit.body.wardT).toBe(4);
  });

  it('farsight, timefold and kamarupa toggle', () => {
    const { kit, toasts } = makeKit();
    kit.usePowers(0.016, press('farsight', 'timefold', 'kamarupa'));
    expect([kit.body.farsight, kit.body.dusk, kit.body.bushForm]).toEqual([true, true, true]);
    expect(toasts).toEqual(['You are a bush. (L to be Ajita again)', 'DUSK · the bridge of light appears']);
    kit.usePowers(0.016, press('farsight', 'timefold', 'kamarupa'));
    expect([kit.body.farsight, kit.body.dusk, kit.body.bushForm]).toEqual([false, false, false]);
    expect(toasts[2]).toBe('DAWN');
  });

  it('videha and dream last 8 s each', () => {
    const { kit } = makeKit();
    kit.usePowers(0.016, press('videha', 'dream'));
    expect([kit.body.videhaT, kit.body.dreamT]).toEqual([8, 8]);
    kit.usePowers(8.1, noKeys);
    expect([kit.body.videhaT, kit.body.dreamT]).toEqual([0, 0]);
  });

  it('ausadhi heals after 30 s hurt, baraka after 4 s blessed, rizq drops petals after 12 s', () => {
    const { kit, calls } = makeKit({ hurt: () => true, blessedAt: () => true });
    kit.boons = new Set(['ausadhi', 'baraka', 'rizq']);
    for (let i = 0; i < 41; i++) kit.usePowers(0.1, noKeys); // 4.1 s: baraka
    expect(calls.heal?.length).toBe(1);
    expect(calls.dropPetal).toBeUndefined();
    for (let i = 0; i < 80; i++) kit.usePowers(0.1, noKeys); // 12.1 s: rizq
    expect(calls.dropPetal.length).toBe(2);
    for (let i = 0; i < 180; i++) kit.usePowers(0.1, noKeys); // 30.1 s: ausadhi joins
    expect(calls.heal.length).toBe(8); // baraka every 4 s, and ausadhi once
  });
});

describe('SiddhiKit: sound, fire and foes', () => {
  const frame = (kit: SiddhiKit, ...ids: string[]) => kit.usePowers(0.1, press(...ids));
  /** Let `seconds` pass (in 0.05 s frames, nothing pressed), then press `id` once. */
  const waitThenPress = (kit: SiddhiKit, seconds: number, id: string) => {
    for (let i = 0; i < Math.round(seconds / 0.05); i++) kit.usePowers(0.05, press());
    kit.usePowers(0.05, press(id));
  };

  it('pulse reach is 3.4, 5.8 with hastibala; cooldown 0.7 s', () => {
    const { kit, calls } = makeKit();
    frame(kit, 'pulse');
    expect(calls.pulse[0][1]).toBe(3.4);
    expect(kit.body.pulseT).toBe(0);
    waitThenPress(kit, 0.5, 'pulse');
    expect(calls.pulse.length).toBe(1);
    waitThenPress(kit, 0.2, 'pulse'); // 0.8 s after the first
    expect(calls.pulse.length).toBe(2);
    const wide = makeKit();
    wide.kit.boons = new Set(['hastibala']);
    frame(wide.kit, 'pulse');
    expect(wide.calls.pulse[0][1]).toBe(5.8);
  });

  it('the pulse ring fades out after 0.4 s', () => {
    const { kit } = makeKit();
    frame(kit, 'pulse');
    for (let i = 0; i < 4; i++) kit.animate(0.1, 0);
    expect(kit.body.pulseT).toBe(-1);
  });

  it('the pulse ring ends with animate alone (island paused)', () => {
    const { kit } = makeKit();
    frame(kit, 'pulse');
    kit.animate(0.5, 0);
    expect(kit.body.pulseT).toBe(-1);
  });

  it('tummo melts through the world and shows the warm ring', () => {
    const { kit, calls } = makeKit();
    frame(kit, 'tummo');
    expect(calls.tummo.length).toBe(1);
    expect(kit.body.pulseT).toBe(0);
  });

  it('fire ray cooldown 3 s; a miss toasts', () => {
    const { kit, calls, toasts } = makeKit();
    frame(kit, 'tejolesya');
    expect(toasts).toEqual(['The ray of fire finds nothing ahead.']);
    expect(calls.fireRay[0][2]).toBe(14);
    waitThenPress(kit, 2.8, 'tejolesya');
    expect(calls.fireRay.length).toBe(1);
    waitThenPress(kit, 0.3, 'tejolesya'); // 3.2 s after the first
    expect(calls.fireRay.length).toBe(2);
  });

  it('a fire ray that hits flashes where it landed', () => {
    const root = new THREE.Group();
    const { world } = fakeWorld({ fireRay: () => new THREE.Vector2(4, 5) });
    const kit = new SiddhiKit(root, new Proxy({}, { get: () => () => undefined }) as AudioHooks, () => undefined, world, makeTwin);
    kit.usePowers(0.1, press('tejolesya'));
    kit.animate(0.1, 0);
    const flash = root.children.find((o) => (o as THREE.Sprite).isSprite && o.position.x === 4) as THREE.Sprite;
    expect(flash.position.z).toBe(5);
    expect(flash.material.opacity).toBeGreaterThan(0);
  });

  it('prakamya drops three petals, cooldown 30 s', () => {
    const { kit, calls } = makeKit();
    frame(kit, 'prakamya');
    expect(calls.dropPetal.length).toBe(3);
    waitThenPress(kit, 29, 'prakamya');
    expect(calls.dropPetal.length).toBe(3);
    waitThenPress(kit, 1.5, 'prakamya'); // 30.6 s after the first
    expect(calls.dropPetal.length).toBe(6);
  });

  it('vasita with no foe near toasts, and costs no cooldown', () => {
    const { kit, toasts, audioCalls } = makeKit();
    frame(kit, 'vasita');
    frame(kit, 'vasita');
    expect(toasts).toEqual(['No doubt close enough to ask.', 'No doubt close enough to ask.']);
    expect(audioCalls).not.toContain('playPulse');
  });

  it('vasita befriends within 8, toasts and sounds, then cools down 20 s', () => {
    const { kit, calls, toasts, audioCalls } = makeKit({ befriendNearest: () => true });
    frame(kit, 'vasita');
    expect(calls.befriendNearest[0][1]).toBe(8);
    expect(toasts).toEqual(['The doubt turns gold. It’s on your side now!']);
    expect(audioCalls).toContain('playPulse');
    waitThenPress(kit, 19.5, 'vasita');
    expect(calls.befriendNearest.length).toBe(1);
    waitThenPress(kit, 1, 'vasita'); // 20.6 s after the first
    expect(calls.befriendNearest.length).toBe(2);
  });
});
