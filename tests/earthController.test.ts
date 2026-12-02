import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { AudioHooks, InputState } from '../src/core/types';
import { Earth, EARTH_TOASTS } from '../src/earth/Earth';
// the kit's own source text (vite ?raw import; the project has no node types for fs)
import kitSource from '../src/siddhi/SiddhiKit.ts?raw';
import { HOUSES, RIVER, SOLIDS, SPAWNS, STALLS } from '../src/earth/EarthMap';
import type { EarthThing } from '../src/earth/EarthThing';
import { ABILITIES } from '../src/overworld/OverworldRules';
import { BOONS } from '../src/overworld/Villagers';

// node has no DOM: every element is a do-nothing stand-in, every canvas call a no-op
const el = (): unknown => ({
  classList: { add: () => undefined, remove: () => undefined, toggle: () => undefined, contains: () => false },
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
type Inner = {
  kit: { abilities: Set<string>; boons: Set<string>; body: { pos: THREE.Vector2; flyT: number } };
  things: EarthThing[];
  world: { walkable: (x: number, z: number, b: unknown) => boolean; befriendNearest: (at: THREE.Vector2, within: number) => boolean; recallTarget: (at: THREE.Vector2) => THREE.Vector2 | null };
  router: { fire: (e: { siddhi: string; passive?: boolean }, reach?: number, now?: number) => unknown[] };
  art: { rainbow: boolean };
  reacted: Set<EarthThing>;
  toast: (msg: string) => void;
  toastEl: { textContent: string };
};
const inner = (e: Earth) => e as unknown as Inner;

describe('Earth controller', () => {
  it('enter then dispose leaves the scene as it was', () => {
    const { scene, earth } = make();
    const camera = (earth as unknown as { camera: THREE.PerspectiveCamera }).camera;
    const bg = new THREE.Color(0x123456);
    const fog = new THREE.Fog(0, 1, 2);
    scene.background = bg;
    scene.fog = fog;
    camera.fov = 61;
    const before = scene.children.length;
    earth.enter();
    expect(scene.children.length).toBeGreaterThan(before);
    expect(scene.background).not.toBe(bg);
    earth.update(0.016, 0.016, input());
    earth.dispose();
    expect(scene.children.length).toBe(before);
    expect(scene.background).toBe(bg);
    expect(scene.fog).toBe(fog);
    expect(camera.fov).toBe(61);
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
    kit.abilities.delete('lightness');
    kit.body.flyT = 0;
    expect(world.walkable(0, z, kit.body)).toBe(false);
    kit.body.flyT = 1;
    expect(world.walkable(0, z, kit.body)).toBe(true);
  });

  it('SPACE under the mango is the rainbow body; the passive tick never fires rainbow', () => {
    const { earth } = make();
    earth.enter();
    const e = inner(earth);
    const fired: { siddhi: string; passive?: boolean }[] = [];
    const real = e.router.fire.bind(e.router);
    e.router.fire = (ev, reach, now) => (fired.push({ ...ev }), real(ev, reach, now));
    for (let i = 0; i < 20; i++) earth.update(0.1, i * 0.1, input()); // 2 s of passive ticks
    expect(fired.some((f) => f.passive)).toBe(true);
    expect(fired.some((f) => f.siddhi === 'rainbow')).toBe(false);
    expect(e.art.rainbow).toBe(false);
    e.kit.body.pos.set(0, 2); // 2 from the mango
    earth.update(0.016, 3, input('Space'));
    expect(e.art.rainbow).toBe(true);
    expect(fired.filter((f) => f.siddhi === 'rainbow')).toEqual([{ siddhi: 'rainbow', at: expect.anything(), dir: expect.anything() }]);
    expect(fired.some((f) => f.siddhi === 'pulse')).toBe(false); // SPACE went to the tree, not the pulse
  });

  it('passive reactions do not count as tried for Recall', () => {
    const { earth } = make();
    earth.enter();
    const e = inner(earth);
    for (let i = 0; i < 20; i++) earth.update(0.1, i * 0.1, input());
    expect(e.reacted.size).toBe(0);
  });

  it('island toasts become Earth toasts', () => {
    const { earth } = make();
    earth.enter();
    const e = inner(earth);
    for (const msg of ['The doubt turns gold. It’s on your side now!', 'No doubt close enough to ask.', 'No doubt near enough to slip into.', 'OMMMM… the doubts can’t touch you for a moment.', 'You let go of your body. The doubts can’t find you.', '…………  (the doubts hang still)']) {
      e.toast(msg);
      expect(e.toastEl.textContent).not.toMatch(/doubt/i);
    }
    e.toast('You sit, and breathe. Your heart is already full.');
    expect(e.toastEl.textContent).toBe('You sit, and breathe.');
    // every key is a real kit toast, so a typo can't silently stop a mapping
    for (const [island, earthText] of EARTH_TOASTS) {
      expect(kitSource, island).toContain(island);
      e.toast(island);
      expect(e.toastEl.textContent).toBe(earthText);
    }
    e.toast('Dreaming awake… everything slows.');
    expect(e.toastEl.textContent).toBe('Dreaming awake… everything slows.');
  });

  it('a befriended animal trails the hero', () => {
    const { earth } = make();
    earth.enter();
    const { kit, things, world } = inner(earth);
    const cow = things.find((t) => t.kind === 'cow')!;
    kit.body.pos.set(cow.pos.x + 1, cow.pos.z);
    expect(world.befriendNearest(kit.body.pos, 8)).toBe(true);
    expect(cow.following).toBe(true);
    expect(cow.anim).toBe('follow');
    expect(cow.line).toBeTruthy();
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
