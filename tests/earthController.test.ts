import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { AudioHooks, InputState } from '../src/core/types';
import { Earth, EARTH_TOASTS } from '../src/earth/Earth';
// the kit's own source text (vite ?raw import; the project has no node types for fs)
import kitSource from '../src/siddhi/SiddhiKit.ts?raw';
import { HERO_START, HOUSES, MANGO, RIVER, SOLIDS, SPAWNS, STALLS } from '../src/earth/EarthMap';
import type { EarthThing } from '../src/earth/EarthThing';
import { ABILITIES } from '../src/overworld/OverworldRules';
import { rule10D, rule4D, rule6D, ruleFor } from '../src/earth/dims';
import { BOONS } from '../src/overworld/Villagers';

// node has no DOM: every element is a do-nothing stand-in, every canvas call a no-op
const el = (): unknown => ({
  classList: { add: () => undefined, remove: () => undefined, toggle: () => undefined, contains: () => false },
  style: {},
  textContent: '',
  innerHTML: '',
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
});
const ctx = new Proxy({}, { get: (_t, n) => (n === 'measureText' ? () => ({ width: 0 }) : () => ({ addColorStop: () => undefined })) });
(globalThis as { document?: unknown }).document = {
  createElement: () => ({ getContext: () => ctx }),
  getElementById: el,
  querySelector: el,
};

const audio = new Proxy({}, { get: () => () => undefined }) as AudioHooks;

function input(...pressed: string[]): InputState {
  return held([], ...pressed);
}
function held(keys: string[], ...pressed: string[]): InputState {
  return {
    keys: new Set(keys),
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
  return { scene, camera, earth, left: () => left };
}

// test-only peeks at the controller's private state
type Inner = {
  kit: { abilities: Set<string>; boons: Set<string>; body: { pos: THREE.Vector2; facing: THREE.Vector2; flyT: number; size: string; sitting: boolean } };
  dialEl: { innerHTML: string };
  things: EarthThing[];
  world: { walkable: (x: number, z: number, b: unknown) => boolean; swapNearest: (at: THREE.Vector2, within: number) => THREE.Vector2 | null; befriendNearest: (at: THREE.Vector2, within: number) => boolean; recallTarget: (at: THREE.Vector2) => THREE.Vector2 | null };
  router: { fire: (e: { siddhi: string; passive?: boolean }, reach?: number, now?: number) => unknown[] };
  art: { rainbow: boolean };
  reacted: Set<EarthThing>;
  toast: (msg: string) => void;
  toastEl: { textContent: string };
};
const inner = (e: Earth) => e as unknown as Inner;

describe('Earth controller', () => {
  it('an early visit holds only the powers earned so far, and ignores the rest', () => {
    const scene = new THREE.Scene();
    const earth = new Earth(scene, new THREE.PerspectiveCamera(), { audio, onLeave: () => undefined, held: new Set(['pulse', 'ward', 'mauna'] as const) });
    earth.enter();
    const k = inner(earth).kit;
    expect([...k.abilities].sort()).toEqual(['mauna', 'pulse', 'ward']);
    expect(k.boons.size).toBe(0);
    const at = k.body.pos.clone();
    earth.usePick('blink'); // W-Blink is a 3D power: not yet
    earth.update(0.1, 1, input());
    earth.update(0.1, 1.1, input('KeyE'));
    expect(k.body.pos.distanceTo(at)).toBeLessThan(0.5);
    earth.dispose();
  });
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

  describe('clicking a siddhi in the HUD', () => {
    it('a keyed siddhi acts as its key on the next frame', () => {
      const { earth } = make();
      earth.enter();
      const { kit, things } = inner(earth);
      const tara = things.find((t) => t.kind === 'tara')!;
      kit.body.pos.set(tara.pos.x + 2, tara.pos.z + 1);
      earth.usePick('ward'); // B
      earth.update(0.016, 1, input());
      expect(tara.anim).not.toBeNull();
    });

    it('Tiny / Giant cycles from the slot', () => {
      const { earth } = make();
      earth.enter();
      const { kit } = inner(earth);
      earth.usePick('size');
      earth.update(0.016, 1, input());
      expect(kit.body.size).toBe('tiny');
    });

    it('an always-on boon fires at whoever is near, once', () => {
      const { earth } = make();
      earth.enter();
      const { kit, things, reacted } = inner(earth);
      const tara = things.find((t) => t.kind === 'tara')!;
      kit.body.pos.set(tara.pos.x + 2, tara.pos.z + 1);
      earth.usePick('garima');
      earth.update(0.016, 1, input());
      expect(tara.anim).not.toBeNull();
      expect(reacted.has(tara)).toBe(true); // a click is a power you aimed, so Recall skips it
    });

    it('the rainbow body away from the mango tree only says where to go', () => {
      const { earth } = make();
      earth.enter();
      const { kit, art, toastEl } = inner(earth);
      kit.body.pos.set(MANGO.x + 20, MANGO.z + 20);
      earth.usePick('rainbow');
      earth.update(0.016, 1, input());
      expect(art.rainbow).toBe(false);
      expect(toastEl.textContent).toMatch(/mango/i);
    });
  });

  describe('click to walk', () => {
    it('walks to a spot and stops there', () => {
      const { earth } = make();
      earth.enter();
      const { kit } = inner(earth);
      kit.body.pos.set(10, 20);
      earth.setWalk(16, 20, 0.4, null);
      for (let i = 0; i < 120; i++) earth.update(1 / 60, i / 60, input());
      expect(kit.body.pos.x).toBeGreaterThan(15.4);
      expect(Math.abs(kit.body.pos.y - 20)).toBeLessThan(0.3);
      expect(earth.walkTo).toBeNull();
    });

    it('walks up to a thing and turns to face it', () => {
      const { earth } = make();
      earth.enter();
      const { kit, things } = inner(earth);
      const tara = things.find((t) => t.kind === 'tara')!;
      kit.body.pos.set(tara.pos.x + 8, tara.pos.z);
      earth.setWalk(tara.pos.x, tara.pos.z, tara.radius + 1.3, tara);
      for (let i = 0; i < 180 && earth.walkTo; i++) earth.update(1 / 60, i / 60, input());
      expect(earth.walkTo).toBeNull();
      expect(Math.hypot(kit.body.pos.x - tara.pos.x, kit.body.pos.y - tara.pos.z)).toBeLessThan(tara.radius + 1.6);
      expect(kit.body.facing.x).toBeLessThan(-0.9); // looking back west at her
    });

    it('a walk key takes over', () => {
      const { earth } = make();
      earth.enter();
      earth.setWalk(30, 20, 0.4, null);
      earth.update(1 / 60, 0, held(['KeyW']));
      expect(earth.walkTo).toBeNull();
    });

    it('walking up to someone says hello: they react and answer', () => {
      const { earth } = make();
      earth.enter();
      const { kit, things } = inner(earth);
      const tara = things.find((t) => t.kind === 'tara')!;
      kit.body.pos.set(tara.pos.x + 6, tara.pos.z);
      earth.setWalk(tara.pos.x, tara.pos.z, tara.radius + 1.3, tara);
      for (let i = 0; i < 180 && earth.walkTo; i++) earth.update(1 / 60, i / 60, input());
      expect(tara.anim).not.toBeNull();
      expect(tara.line).toBeTruthy();
    });

    it('ENTER talks to whoever is beside you, and asking again gets the next answer', () => {
      const { earth } = make();
      earth.enter();
      const { kit, things } = inner(earth);
      const v = things.find((t) => t.kind === 'villager')!;
      kit.body.pos.set(v.pos.x + 1.5, v.pos.z);
      earth.update(1 / 60, 0, input('Enter'));
      const first = v.line;
      expect(first).toBeTruthy();
      for (let i = 0; i < 120; i++) earth.update(1 / 60, i / 60, input());
      earth.update(1 / 60, 3, input('Enter'));
      expect(v.line).toBeTruthy();
      expect(v.line).not.toBe(first);
    });

    it('ENTER with no one near only says how', () => {
      const { earth } = make();
      earth.enter();
      const { kit, toastEl } = inner(earth);
      kit.body.pos.set(60, 60); // open ground south of the river
      earth.update(1 / 60, 0, input('Enter'));
      expect(toastEl.textContent).toMatch(/ENTER/);
    });

    it('gives up when something solid is in the way', () => {
      const { earth } = make();
      earth.enter();
      const { kit } = inner(earth);
      const [hx, hz] = HOUSES[0];
      kit.body.pos.set(hx + 5, hz);
      earth.setWalk(hx, hz, 0.4, null); // the middle of a house
      for (let i = 0; i < 240 && earth.walkTo; i++) earth.update(1 / 60, i / 60, input());
      expect(earth.walkTo).toBeNull();
    });

    it('in 0D nothing walks', () => {
      const { earth } = make();
      earth.enter();
      const { kit } = inner(earth);
      earth.setDim(0);
      const x = kit.body.pos.x;
      earth.setWalk(x + 10, kit.body.pos.y, 0.4, null);
      for (let i = 0; i < 30; i++) earth.update(1 / 60, i / 60, input());
      expect(kit.body.pos.x).toBe(x);
    });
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

  describe('the dimension dial', () => {
    const walk = (earth: Earth, keys: string[], seconds: number, t0 = 1) => {
      for (let i = 0; i < seconds * 60; i++) earth.update(1 / 60, t0 + i / 60, held(keys));
    };

    it('starts in 3D', () => {
      const { earth } = make();
      earth.enter();
      expect(earth.dim).toBe(3);
      expect(earth.lookBlend).toBe(1);
    });

    it('one step per press', () => {
      const { earth } = make();
      earth.enter();
      earth.update(0.016, 1, held(['BracketRight'], 'BracketRight'));
      for (let i = 0; i < 10; i++) earth.update(0.016, 1 + i * 0.016, held(['BracketRight']));
      expect(earth.dim).toBe(4);
      expect(earth.lookBlend).toBeLessThan(1);
      earth.update(0.016, 2, input('BracketLeft'));
      expect(earth.dim).toBe(3);
    });

    it('clamps at 0 and 11', () => {
      const { earth } = make();
      earth.enter();
      for (let i = 0; i < 6; i++) earth.update(0.016, 1, input('BracketLeft'));
      expect(earth.dim).toBe(0);
      for (let i = 0; i < 15; i++) earth.update(0.016, 1, input('BracketRight'));
      expect(earth.dim).toBe(11);
    });

    it('0D hero does not move', () => {
      const { earth } = make();
      earth.enter();
      earth.setDim(0);
      const { kit } = inner(earth);
      const x = kit.body.pos.x, z = kit.body.pos.y;
      walk(earth, ['KeyW'], 1);
      expect(kit.body.pos.x).toBe(x);
      expect(kit.body.pos.y).toBe(z);
    });

    it('1D hero keeps thread z', () => {
      const { earth } = make();
      earth.enter();
      const { kit } = inner(earth);
      kit.body.pos.set(3, 9);
      earth.setDim(1);
      expect(kit.body.pos.y).toBe(HERO_START.z);
      walk(earth, ['KeyW', 'KeyD'], 1);
      expect(kit.body.pos.y).toBe(HERO_START.z);
    });

    it('never stuck: leaving 11D inside a solid lands somewhere walkable', () => {
      const { earth } = make();
      earth.enter();
      const { kit, world } = inner(earth);
      earth.setDim(11);
      const s = SOLIDS[0];
      kit.body.pos.set(s.x, s.z);
      earth.setDim(3);
      const p = kit.body.pos;
      expect(world.walkable(p.x, p.y, kit.body)).toBe(true);
      for (const o of SOLIDS) expect(Math.hypot(p.x - o.x, p.y - o.z)).toBeGreaterThan(o.r);
    });

    it('9D walks on the river without lightness', () => {
      const { earth } = make();
      earth.enter();
      const { kit, world } = inner(earth);
      kit.abilities.delete('lightness');
      kit.body.flyT = 0;
      const z = (RIVER.zFrom + RIVER.zTo) / 2;
      expect(world.walkable(0, z, kit.body)).toBe(false);
      earth.setDim(9);
      expect(world.walkable(0, z, kit.body)).toBe(true);
    });

    it('4D Tiny press reaches only w -1 things', () => {
      const { earth } = make();
      earth.enter();
      const e = inner(earth);
      earth.setDim(4);
      const outs: EarthThing[][] = [];
      const real = e.router.fire.bind(e.router);
      e.router.fire = (...a: Parameters<Inner['router']['fire']>) => {
        const out = real(...a) as { thing: EarthThing }[];
        outs.push(out.map((o) => o.thing));
        return out;
      };
      const tara = e.things.find((t) => t.kind === 'tara')!;
      e.kit.body.pos.set(tara.pos.x + 1, tara.pos.z);
      earth.update(0.016, 1, input('KeyZ'));
      expect(e.kit.body.size).toBe('tiny');
      const hit = outs.flat();
      expect(hit.length).toBeGreaterThan(0);
      for (const t of hit) expect(rule4D.wOf(t)).toBe(-1);
    });

    it('6D: Echo collapses the nearest thing and it reacts', () => {
      const { earth } = make();
      earth.enter();
      const e = inner(earth);
      earth.setDim(6);
      const tara = e.things.find((t) => t.kind === 'tara')!;
      e.kit.body.pos.set(tara.pos.x + 1, tara.pos.z);
      earth.update(0.016, 1, input('KeyQ'));
      const got = e.things.filter((t) => rule6D.collapsed(t));
      expect(got.length).toBe(1);
      expect(got[0].anim).not.toBeNull();
    });

    it('a second visit starts fresh: 3D, nothing pre-collapsed in 6D', () => {
      const { earth } = make();
      earth.enter();
      earth.setDim(6);
      const e = inner(earth);
      const tara = e.things.find((t) => t.kind === 'tara')!;
      e.kit.body.pos.set(tara.pos.x + 1, tara.pos.z);
      earth.update(0.016, 1, input('KeyQ'));
      expect(e.things.some((t) => rule6D.collapsed(t))).toBe(true);
      earth.dispose();
      expect(rule6D.collapsed(tara)).toBe(false); // the lens forgot the old things
      expect(rule6D.versionOffset(tara, 1)).toEqual({ x: 0, z: 0 });
      earth.enter();
      expect(earth.dim).toBe(3);
      earth.setDim(6);
      expect(inner(earth).things.some((t) => rule6D.collapsed(t))).toBe(false);
    });

    it('10D: walking fast freezes things, but a siddhi still makes them react', () => {
      const { earth } = make();
      earth.enter();
      const e = inner(earth);
      earth.setDim(10);
      const tara = e.things.find((t) => t.kind === 'tara')!;
      e.kit.body.pos.set(tara.pos.x - 2, tara.pos.z);
      walk(earth, ['KeyD'], 0.4);
      tara.anim = null;
      earth.update(1 / 60, 2, held(['KeyD'], 'KeyB'));
      expect(tara.anim).not.toBeNull();
      walk(earth, ['KeyD'], 2, 3); // longer than any reaction lasts
      expect(tara.anim).not.toBeNull(); // frozen mid-reaction
      walk(earth, [], 3, 6); // stand still: the world breathes again
      expect(tara.anim).toBeNull();
    });

    it('0D: Dash and Hop leave the hero where he was', () => {
      const { earth } = make();
      earth.enter();
      const { kit } = inner(earth);
      earth.setDim(0);
      const x = kit.body.pos.x, z = kit.body.pos.y;
      earth.update(1 / 60, 1, input('ShiftLeft'));
      walk(earth, [], 0.5, 1.1);
      earth.update(1 / 60, 2, input('KeyF'));
      walk(earth, ['KeyD'], 1, 2.1);
      expect(kit.body.pos.x).toBe(x);
      expect(kit.body.pos.y).toBe(z);
      earth.setDim(1); // the dial still turns him loose
      walk(earth, ['KeyD'], 0.5, 4);
      expect(kit.body.pos.x).not.toBe(x);
    });

    it('11D: SPACE is the pulse standing, the rainbow body sitting', () => {
      const { earth } = make();
      earth.enter();
      const e = inner(earth);
      const fired: string[] = [];
      const real = e.router.fire.bind(e.router);
      e.router.fire = (ev, reach, now, ...rest: unknown[]) => (fired.push(ev.siddhi), (real as (...a: unknown[]) => unknown[])(ev, reach, now, ...rest));
      earth.setDim(11); // the hero stands 5 from the mango
      earth.update(0.016, 1, input('Space'));
      expect(fired).toContain('pulse');
      expect(fired).not.toContain('rainbow');
      expect(e.art.rainbow).toBe(false);
      fired.length = 0;
      e.kit.body.sitting = true;
      earth.update(0.016, 2, input('Space'));
      expect(fired).toContain('rainbow');
      expect(fired).not.toContain('pulse');
      expect(e.art.rainbow).toBe(true);
      fired.length = 0; // standing under the mango is still the rainbow body, as in 3D
      e.kit.body.sitting = false;
      e.kit.body.pos.set(MANGO.x + 1, MANGO.z);
      earth.update(0.016, 3, input('Space'));
      expect(fired).toContain('rainbow');
      expect(fired).not.toContain('pulse');
    });

    it('4D as Tiny: swap ignores a nearer thing at another W', () => {
      const { earth } = make();
      earth.enter();
      const e = inner(earth);
      earth.setDim(4);
      e.kit.body.size = 'tiny';
      earth.update(0.016, 1, input()); // the rules see the tiny body
      const beings = e.things.filter((t) => ['cow', 'goat', 'dog', 'bird', 'tara', 'child', 'villager', 'potter', 'priest', 'fisherman'].includes(t.kind));
      const other = beings.find((t) => rule4D.wOf(t) !== -1)!;
      const at = new THREE.Vector2(other.pos.x + 0.3, other.pos.z);
      const was = { ...other.pos };
      expect(e.world.swapNearest(at, 1000)).not.toBeNull();
      expect(other.pos).toEqual(was);
      const swapped = e.things.find((t) => t.pos.x === at.x && t.pos.z === at.y)!;
      expect(rule4D.wOf(swapped)).toBe(-1);
    });

    it('the dial DOM shows the current dim', () => {
      const { earth } = make();
      earth.enter();
      const e = inner(earth);
      expect(e.dialEl.innerHTML).toMatch(/class="earth-dial-tick on"[^>]*>3D</);
      earth.setDim(6);
      expect(e.dialEl.innerHTML).toMatch(/class="earth-dial-tick on"[^>]*>6D</);
      expect(e.dialEl.innerHTML).toContain(rule6D.name);
      expect(e.dialEl.innerHTML).toContain(rule6D.blurb);
    });

    const pose = (earth: Earth, seconds: number) => {
      for (let i = 0; i < seconds * 60; i++) earth.update(1 / 60, 1 + i / 60, held([]));
    };
    const meshes = (earth: Earth) => [...(inner(earth) as unknown as { art: { recs: Map<EarthThing, { g: THREE.Group }> } }).art.recs.values()].map((r) => r.g);

    it('0D look puts every thing at the hero', () => {
      const { earth } = make();
      earth.enter();
      earth.setDim(0);
      pose(earth, 0.7);
      const p = inner(earth).kit.body.pos;
      for (const g of meshes(earth)) {
        expect(Math.abs(g.position.x - p.x)).toBeLessThan(0.1);
        expect(Math.abs(g.position.z - p.y)).toBeLessThan(0.1);
      }
    });

    it('1D look puts every thing on the thread', () => {
      const { earth } = make();
      earth.enter();
      earth.setDim(1);
      pose(earth, 0.7);
      for (const g of meshes(earth)) expect(g.position.z).toBeCloseTo(HERO_START.z, 5);
    });

    it('8D: a fast hero inside a solid is clamped to half walk speed', () => {
      const { earth } = make();
      earth.enter();
      earth.setDim(8);
      const { kit } = inner(earth);
      const body = kit.body as unknown as { vel: THREE.Vector2 };
      kit.body.pos.set(SOLIDS[0].x, SOLIDS[0].z);
      body.vel.set(4, 0);
      earth.update(1 / 60, 1, held(['KeyD']));
      expect(body.vel.length()).toBeCloseTo(2.8, 3); // halving 4 would give 2
    });

    it('a revert puts the hero back and zeroes his velocity', () => {
      const { earth } = make();
      earth.enter();
      earth.setDim(1);
      const { kit, things } = inner(earth);
      const body = kit.body as unknown as { pos: THREE.Vector2; vel: THREE.Vector2 };
      const t = things[0];
      for (const o of things) o.pos.x = 500;
      t.pos.x = 20;
      t.pos.z = HERO_START.z;
      const rule = ruleFor(1);
      const mb = { size: 'normal', hopT: -1, dashT: -1, flyT: -1, diveT: -1, sitting: false, farsight: false, speed: 0 } as const;
      const rc = { things, hero: { x: 0, z: 0 }, now: 0, toast: () => undefined, fire: () => undefined };
      const edge = t.pos.x - t.radius - 0.4 - 0.02; // just outside the blocked zone
      body.pos.set(edge, HERO_START.z);
      body.vel.set(5.6, 0);
      expect(rule.allowed(edge, HERO_START.z, mb, rc)).toBe(true);
      expect(rule.allowed(edge + 5.6 / 60, HERO_START.z, mb, rc)).toBe(false); // the step he would take
      earth.update(1 / 60, 1, held(['KeyD']));
      expect(body.pos.x).toBeCloseTo(edge, 5);
      expect(body.vel.length()).toBe(0);
    });

    type Art = { recs: Map<EarthThing, { g: THREE.Group; body: THREE.Group; op: number; mats: THREE.Material[]; ghosts: { g: THREE.Group }[] | null; trail: THREE.Sprite[] | null }>; waters: THREE.ShaderMaterial[] };
    const art = (earth: Earth) => (inner(earth) as unknown as { art: Art }).art;

    it('enter, 6D and 5D, then dispose leaves the scene child count unchanged', () => {
      const { scene, earth } = make();
      const before = scene.children.length;
      earth.enter();
      earth.setDim(5);
      pose(earth, 1);
      earth.setDim(6);
      pose(earth, 1);
      const a = art(earth);
      expect([...a.recs.values()].every((r) => r.ghosts?.length === 2)).toBe(true);
      expect([...a.recs.values()].some((r) => r.trail?.length === 8)).toBe(true);
      earth.dispose();
      expect(scene.children.length).toBe(before);
    });

    it('4D: a thing on another slice is small and faded; Far Sight shows it fully', () => {
      const { earth } = make();
      earth.enter();
      earth.setDim(4);
      pose(earth, 2);
      const far = inner(earth).things.find((t) => rule4D.wOf(t) !== 0)!;
      const r = art(earth).recs.get(far)!;
      expect(r.op).toBeLessThan(0.5);
      expect(r.g.scale.x).toBeCloseTo(0.6, 5);
      (inner(earth).kit.body as unknown as { farsight: boolean }).farsight = true;
      pose(earth, 0.1);
      expect(r.op).toBeCloseTo(1, 5);
    });

    it('6D: an uncollapsed thing shows three versions, a collapsed one shows one', () => {
      const { earth } = make();
      earth.enter();
      earth.setDim(6);
      const e = inner(earth);
      pose(earth, 1);
      const tara = e.things.find((t) => t.kind === 'tara')!;
      const rec = art(earth).recs.get(tara)!;
      expect(rec.ghosts!.every((g) => g.g.visible)).toBe(true);
      e.kit.body.pos.set(tara.pos.x + 1, tara.pos.z);
      earth.update(0.016, 1, input('KeyQ'));
      pose(earth, 1);
      expect(rule6D.collapsed(tara)).toBe(true);
      expect(rec.ghosts!.some((g) => g.g.visible)).toBe(false);
      expect(rec.op).toBeCloseTo(1, 5);
    });

    it('a mid-blend switch (9 to 11 to 3) still restores everything', () => {
      const { earth } = make();
      earth.enter();
      pose(earth, 1);
      const a = art(earth);
      const statics = (earth as unknown as { art: { statics: THREE.Object3D } }).art.statics;
      const snap = () => {
        const o: unknown[] = [(a.waters[1].uniforms.uDeep.value as THREE.Color).getHex()];
        statics.traverse((x) => { const m = x as THREE.Mesh; o.push([x.visible, m.material && !Array.isArray(m.material) ? [m.material.opacity, m.material.transparent] : 0]); });
        for (const r of a.recs.values()) o.push([r.g.visible, r.body.visible, r.op, r.mats.map((m) => [m.opacity, m.transparent, (m as THREE.MeshToonMaterial).emissive?.getHex()])]);
        return o;
      };
      const before = snap();
      earth.setDim(9);
      pose(earth, 0.3);
      earth.setDim(11);
      pose(earth, 0.3);
      earth.setDim(3);
      pose(earth, 2);
      expect(snap()).toEqual(before);
    });

    it('10D: the breath pivots on the hero, so a thing at the hero stays put', () => {
      const { earth } = make();
      earth.enter();
      earth.setDim(10);
      pose(earth, 1); // finish the blend
      const e = inner(earth);
      const h = e.kit.body.pos;
      const [here, far] = e.things.filter((x) => x.kind === 'tree');
      here.pos.x = h.x; here.pos.z = h.y;
      const g = art(earth).recs.get(here)!.g, gf = art(earth).recs.get(far)!.g;
      const statics = (earth as unknown as { art: { statics: THREE.Object3D } }).art.statics;
      (e as unknown as { world: { pointTo(p: THREE.Vector2): void } }).world.pointTo(new THREE.Vector2(h.x + 10, h.y));
      const mark = (earth as unknown as { mark: THREE.Sprite }).mark;
      for (let i = 0; i <= 360; i++) earth.update(1 / 60, 3 + i / 60, held([])); // ends at 9 s, a breath peak (period 6)
      const s = statics.scale.x;
      expect(s).toBeGreaterThan(1.05);
      expect(rule10D.breath(9)).toBeCloseTo(1, 5);
      expect(g.position.x).toBeCloseTo(h.x, 3);
      expect(g.position.z).toBeCloseTo(h.y, 3);
      expect(gf.position.x).toBeCloseTo(h.x + (far.pos.x - h.x) * s, 3);
      expect(gf.position.z).toBeCloseTo(h.y + (far.pos.z - h.y) * s, 3);
      expect(statics.position.x).toBeCloseTo(h.x * (1 - s), 3); // the village scales about the hero too
      expect(statics.position.z).toBeCloseTo(h.y * (1 - s), 3);
      expect(mark.position.x).toBeCloseTo(h.x + 10 * s, 3);
    });

    it('1D: the side camera sits on the +z side, so D (+x) is screen-right', () => {
      const { earth, camera } = make();
      earth.enter();
      earth.setDim(1);
      pose(earth, 2);
      expect(camera.position.z).toBeGreaterThan(inner(earth).kit.body.pos.y + 10);
    });

    /** Every thing far away, then `xs` on the thread. */
    const lineUp = (earth: Earth, xs: number[]) => {
      const { things } = inner(earth);
      for (const o of things) o.pos.x = 500;
      xs.forEach((x, i) => { things[i].pos.x = x; things[i].pos.z = HERO_START.z; });
      return things.slice(0, xs.length);
    };
    const inside = (x: number, ts: EarthThing[]) => ts.some((t) => Math.abs(t.pos.x - x) < t.radius + 0.4);

    it('1D: a hop that lands in a crowd steps out and stays blocked', () => {
      const { earth } = make();
      earth.enter();
      earth.setDim(1);
      const { kit } = inner(earth);
      kit.body.pos.set(-3, HERO_START.z);
      walk(earth, ['KeyD'], 0.3); // face +x
      const x0 = kit.body.pos.x;
      const crowd = lineUp(earth, Array.from({ length: 40 }, (_, i) => x0 + 2 + i)); // no gap, longer than any hop
      earth.update(1 / 60, 2, held(['KeyD'], 'KeyF'));
      let maxX = x0;
      for (let i = 0; i < 240; i++) { // the hop, then a second of walking into the crowd
        earth.update(1 / 60, 2 + i / 60, held(['KeyD']));
        maxX = Math.max(maxX, kit.body.pos.x);
      }
      expect(maxX).toBeGreaterThan(x0 + 3); // the hop did carry him into the crowd
      expect(inside(kit.body.pos.x, crowd)).toBe(false);
      expect(kit.body.pos.x).toBeLessThan(x0 + 2);
    });

    it('1D: Thread Dash shoots past a thing', () => {
      const { earth } = make();
      earth.enter();
      earth.setDim(1);
      const { kit } = inner(earth);
      kit.body.pos.set(-3, HERO_START.z);
      walk(earth, ['KeyD'], 0.3);
      const [t] = lineUp(earth, [kit.body.pos.x + 2]);
      walk(earth, ['KeyD'], 0.3, 2);
      expect(kit.body.pos.x).toBeLessThan(t.pos.x); // walking alone is blocked
      earth.update(1 / 60, 3, held(['KeyD'], 'ShiftLeft'));
      walk(earth, ['KeyD'], 0.5, 3.1);
      expect(kit.body.pos.x).toBeGreaterThan(t.pos.x + t.radius + 0.4);
    });

    it('8D: Earth Dive turns a nearby flower to bloom (Divine Touch); in 3D it does not', () => {
      for (const dim of [3, 8] as const) {
        const { earth } = make();
        earth.enter();
        earth.setDim(dim);
        const e = inner(earth);
        const f = e.things.find((t) => t.kind === 'flower')!;
        e.kit.body.pos.set(f.pos.x + 1.5, f.pos.z);
        f.anim = null;
        earth.update(1 / 60, 1, input('KeyK'));
        expect(f.anim, `${dim}D`).toBe(dim === 8 ? 'bloom' : null);
      }
    });

    it('0D: passive ticks keep the base reach', () => {
      const { earth } = make();
      earth.enter();
      const e = inner(earth);
      const reaches: number[] = [];
      const real = e.router.fire.bind(e.router);
      e.router.fire = (ev, reach, ...rest: unknown[]) => (ev.passive && reaches.push(reach!), (real as (...a: unknown[]) => unknown[])(ev, reach, ...rest));
      earth.setDim(0);
      pose(earth, 1.1);
      expect(reaches.length).toBeGreaterThan(0);
      expect(reaches.every((r) => r === 7)).toBe(true);
    });

    it('4D: a faded thing loses its ink outline; back in 3D it has it again', () => {
      const { earth } = make();
      earth.enter();
      earth.setDim(4);
      pose(earth, 2);
      const recs = (art(earth) as unknown as { recs: Map<EarthThing, { hulls: THREE.Object3D[]; op: number }> }).recs;
      const [, r] = [...recs].find(([t, x]) => rule4D.wOf(t) !== 0 && x.hulls.length > 0)!;
      expect(r.op).toBeLessThan(0.5);
      expect(r.hulls.every((h) => !h.visible)).toBe(true);
      earth.setDim(3);
      pose(earth, 2);
      expect(r.hulls.every((h) => h.visible)).toBe(true);
    });

    it.each([9, 11] as const)('3D to %iD and back restores the river, lamps and every thing', (dim) => {
      const { earth } = make();
      earth.enter();
      pose(earth, 1);
      const a = art(earth);
      const statics = (earth as unknown as { art: { statics: THREE.Object3D } }).art.statics;
      const snap = () => ({
        statics: (() => { const o: unknown[] = []; statics.traverse((x) => { const m = x as THREE.Mesh; o.push([x.visible, m.material && !Array.isArray(m.material) ? [m.material.opacity, m.material.transparent] : 0]); }); return o; })(),
        extras: [...a.recs.values()].map((r) => [0, r.ghosts?.map((g) => g.g.visible), r.trail?.map((x) => x.visible)]),
        river: [(a.waters[1].uniforms.uDeep.value as THREE.Color).getHex(), (a.waters[1].uniforms.uShallow.value as THREE.Color).getHex()],
        things: [...a.recs.values()].map((r) => [r.g.visible, r.body.visible, r.op, r.mats.map((m) => [m.opacity, m.transparent, (m as THREE.MeshToonMaterial).color?.getHex(), (m as THREE.MeshToonMaterial).emissive?.getHex()])]),
      });
      const before = snap();
      earth.setDim(dim);
      pose(earth, 1.5);
      expect(snap()).not.toEqual(before);
      earth.setDim(3);
      pose(earth, 1.5);
      expect(snap()).toEqual(before);
      for (const [th, r] of a.recs) if (!th.anim) expect((r as unknown as { glow: THREE.Sprite }).glow.visible).toBe(false);
    });

    it.each([3, 1] as const)('a speech line follows its thing, at the 3D height, in %iD', (dim) => {
      const { earth } = make();
      earth.enter();
      earth.setDim(dim);
      const t = inner(earth).things.find((x) => x.kind === 'bird')!; // y0 is 1.1: the line must not inherit it
      t.line = 'Tweet';
      const art = inner(earth).art as unknown as { showLine(t: EarthThing): void; lines: { sprite: THREE.Sprite; h: number; t: number }[]; recs: Map<EarthThing, { g: THREE.Group }> };
      art.showLine(t);
      pose(earth, 0.7);
      const g = art.recs.get(t)!.g;
      const l = art.lines[0];
      expect(l.sprite.position.y).toBeCloseTo(l.h + Math.min(1, l.t * 4) * 0.3 + l.t * 0.15, 5);
      expect(l.sprite.position.x).toBeCloseTo(g.position.x, 5);
      expect(l.sprite.position.z).toBeCloseTo(g.position.z, 5);
    });
  });
});
