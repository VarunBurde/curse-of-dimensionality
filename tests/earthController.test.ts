import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { AudioHooks, InputState } from '../src/core/types';
import { Earth } from '../src/earth/Earth';
import { HOUSES, RIVER, SOLIDS, SPAWNS, STALLS } from '../src/earth/EarthMap';
import type { EarthThing } from '../src/earth/EarthThing';
import { ABILITIES } from '../src/overworld/OverworldRules';
import { BOONS } from '../src/overworld/Villagers';

// node has no DOM: every element is a do-nothing stand-in, every canvas call a no-op
const el = (): unknown => ({
  classList: { add: () => undefined, remove: () => undefined, toggle: () => undefined },
  style: {},
  textContent: '',
  innerHTML: '',
});
const ctx = new Proxy({}, { get: (_t, n) => (n === 'measureText' ? () => ({ width: 0 }) : () => ({ addColorStop: () => undefined })) });
(globalThis as { document?: unknown }).document = {
  createElement: () => ({ getContext: () => ctx }),
  getElementById: el,
  querySelector: el,
};

const audio = new Proxy({}, { get: () => () => undefined }) as AudioHooks;

function input(...pressed: string[]): InputState {
  return {
    keys: new Set(),
    justPressed: new Set(pressed),
    mouseNDC: new THREE.Vector2(),
    mouseDown: false,
    mouseJustClicked: false,
    mouseDelta: new THREE.Vector2(),
    wheelDelta: 0,
  };
}

function make() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  let left = 0;
  const earth = new Earth(scene, camera, { audio, onLeave: () => left++ });
  return { scene, earth, left: () => left };
}

// test-only peeks at the controller's private state
type Inner = { kit: { abilities: Set<string>; boons: Set<string>; body: { pos: THREE.Vector2 } }; things: EarthThing[]; world: { walkable: (x: number, z: number, b: unknown) => boolean; befriendNearest: (at: THREE.Vector2, within: number) => boolean } };
const inner = (e: Earth) => e as unknown as Inner;

describe('Earth controller', () => {
  it('enter then dispose leaves the scene as it was', () => {
    const { scene, earth } = make();
    const before = scene.children.length;
    earth.enter();
    expect(scene.children.length).toBeGreaterThan(before);
    earth.update(0.016, 0.016, input());
    earth.dispose();
    expect(scene.children.length).toBe(before);
  });

  it('god mode: every ability and boon', () => {
    const { earth } = make();
    earth.enter();
    const { kit } = inner(earth);
    expect(kit.abilities.size).toBe(ABILITIES.length);
    expect(kit.boons.size).toBe(BOONS.length);
    expect(kit.abilities.size + kit.boons.size).toBe(77);
  });

  it('pressing B makes a nearby person react', () => {
    const { earth } = make();
    earth.enter();
    const { kit, things } = inner(earth);
    const tara = things.find((t) => t.kind === 'tara')!;
    kit.body.pos.set(tara.pos.x + 2, tara.pos.z + 1); // within 3
    earth.update(0.016, 1, input('KeyB'));
    expect(tara.anim).not.toBeNull();
  });

  it('walks on water', () => {
    const { earth } = make();
    earth.enter();
    const { kit, world } = inner(earth);
    const z = (RIVER.zFrom + RIVER.zTo) / 2;
    kit.body.pos.set(0, z);
    expect(world.walkable(0, z, kit.body)).toBe(true);
  });

  it('a befriended animal trails the hero', () => {
    const { earth } = make();
    earth.enter();
    const { kit, things, world } = inner(earth);
    const cow = things.find((t) => t.kind === 'cow')!;
    kit.body.pos.set(cow.pos.x + 1, cow.pos.z);
    expect(world.befriendNearest(kit.body.pos, 8)).toBe(true);
    expect(cow.following).toBe(true);
    kit.body.pos.set(cow.pos.x + 6, cow.pos.z);
    const before = 6;
    earth.update(0.1, 1, input());
    expect(Math.hypot(kit.body.pos.x - cow.pos.x, kit.body.pos.y - cow.pos.z)).toBeLessThan(before);
    expect(SPAWNS.find((s) => s.kind === 'cow')!.at.x).not.toBe(cow.pos.x); // the map's spawn stays put
  });

  it('Esc leaves', () => {
    const m = make();
    m.earth.enter();
    m.earth.update(0.016, 1, input('Escape'));
    expect(m.left()).toBe(1);
  });

  it('houses and stalls are solid, and no spawn stands inside one', () => {
    for (const [x, z] of [...HOUSES, ...STALLS]) {
      const solid = SOLIDS.find((s) => s.x === x && s.z === z);
      expect(solid).toBeDefined();
      for (const sp of SPAWNS) expect(Math.hypot(sp.at.x - x, sp.at.z - z)).toBeGreaterThan(solid!.r);
    }
  });
});
