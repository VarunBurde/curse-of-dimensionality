import { afterEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { ACTS, actOf, CHAPTERS } from '../src/core/Chapters';
import { KEEPSAKES, KeepsakeStore, StarSculpture } from '../src/core/Keepsakes';
import { type ChamberContext, STAGE_CATALOG } from '../src/core/types';
import { Chamber0D_Singularity } from '../src/chambers/Chamber0D_Singularity';
import { meadow, peaks } from '../src/render/Landscape';

describe('Letters from home', () => {
  it('gives every chapter a unique letter and a playable sculpture', () => {
    expect(CHAPTERS).toHaveLength(STAGE_CATALOG.length);
    expect(new Set(KEEPSAKES.map(k => k.letter)).size).toBe(CHAPTERS.length);
    for (const { index } of STAGE_CATALOG) {
      expect(ACTS[actOf(index)]).toBeTruthy();
      const m = new StarSculpture(index);
      expect(m.solved).toBe(false);
      expect(m.target.length).toBeGreaterThan(6);
      expect(m.image.every(p => Number.isFinite(p.length()))).toBe(true);
      if (index < 3) {
        m.turn(0, 1, 1);
        expect([m.pitch, m.roll]).toEqual([0, 0]);
      }
      // Follow the same hints as a player, using discrete key taps.
      for (let i = 0; i < 90 && !m.solved; i++) {
        const hint = m.hint();
        const step = .064;
        m.turn(hint.includes('←') ? -step : hint.includes('→') ? step : 0,
          hint.includes('↑') ? -step : hint.includes('↓') ? step : 0,
          hint.includes('Q') ? -step : hint.includes('E') ? step : 0);
      }
      expect(m.solved, KEEPSAKES[index].name).toBe(true);
      m.turn(-m.yaw, -m.pitch, -m.roll);
      expect(m.error).toBeCloseTo(0);
    }
  });

  it('persists letters independently of chapter progress and works without storage', () => {
    let data = 'oops';
    const storage = { getItem: () => data, setItem: (_key: string, value: string) => { data = value; }, removeItem: vi.fn() };
    const saved = new KeepsakeStore(storage);
    expect(saved.count).toBe(0);
    saved.collect(11);
    saved.collect(11);
    saved.collect(8);
    saved.collect(-1);
    expect(new KeepsakeStore(storage).count).toBe(2);
    expect(new KeepsakeStore(storage).has(11)).toBe(true);
    const temp = new KeepsakeStore(null);
    KEEPSAKES.forEach((_, i) => temp.collect(i));
    expect(temp.count).toBe(12);
  });
});

describe('The distant bell', () => {
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

  it('rings the distant bells by pushing in time, and advances once', () => {
    vi.stubGlobal('window', {innerWidth: 800, innerHeight: 400});
    vi.spyOn(THREE.TextureLoader.prototype, 'load').mockReturnValue(new THREE.Texture());
    const solved = vi.fn();
    const ctx = {
      camera: new THREE.PerspectiveCamera(55, 2), scene: new THREE.Scene(),
      audio: {playPulse: vi.fn(), setDimensionAmbience: vi.fn(), playLockChime: vi.fn(), playTwoTones: vi.fn(), playErrorThud: vi.fn(), setTensionModulation: vi.fn()},
      notifyCenterToast: vi.fn(), notifyLockSolved: solved,
    } as unknown as ChamberContext;
    const chamber = new Chamber0D_Singularity();
    chamber.enter(ctx);
    const fields = chamber.sharedFields();
    const swing = fields.find(f => f.key === 'bellSwing')!, round = fields.find(f => f.key === 'bellRound')!;
    const step = (key?: string) => chamber.update(1/60, 0, {keys: new Set(), justPressed: new Set(key ? [key] : []),
      mouseDown: false, mouseJustClicked: false, mouseNDC: new THREE.Vector2(), mouseDelta: new THREE.Vector2(), wheelDelta: 0});
    for (let i = 0; i < 600; i++) step('KeyD'); // hammering one way rings nothing
    expect(round.get()).toBe(0);
    let last = step();
    for (let i = 0; i < 4000 && last.lockIndex === 0; i++) {
      const [r, ...x] = swing.get() as number[], want = r === 2 ? 1 : 0, at = x[want * 2], v = x[want * 2 + 1];
      last = step(Math.abs(at) < 0.12 ? (v > 0 ? 'KeyD' : 'KeyA') : undefined);
    }
    expect(solved).toHaveBeenCalledExactlyOnceWith(0);
    expect(round.get()).toBe(3);
    expect(last.lockIndex).toBe(1);
    chamber.dispose();
    expect(ctx.scene.children).toHaveLength(0);
  });
});

it('supplies finite, nonzero normals for lit ground and distant peaks', () => {
  for (const mesh of [meadow(4, 4), peaks(5, 60, 0x6688aa)]) {
    const {normal, position} = mesh.geometry.attributes;
    expect(normal.count).toBe(position.count);
    const n = new THREE.Vector3();
    let shortest = Infinity;
    for (let i = 0; i < normal.count; i++) shortest = Math.min(shortest, n.fromBufferAttribute(normal, i).length());
    expect(shortest).toBeGreaterThan(.98);
  }
});
