import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RETRY, loadHumanAssets, preloadHumanAssets } from '../src/entities/HumanCharacter';
import { beast } from '../src/render/Fauna';
import { WorldArt, lawn, tuft } from '../src/world/WorldArt';
import { steep } from '../src/core/world/Land';

describe('the open world’s thrift', () => {
  it('remembers the grass without ever changing it, across the origin, far off and back again', () => {
    const sown = lawn();
    let grown = 0;
    for (const [cx, cz] of [[0, 0], [6, 0], [12, -5], [300, -280], [0, 0]])
      for (let i = -36; i <= 36; i++)
        for (let k = -36; k <= 36; k++) {
          const is = sown(cx + i, cz + k);
          expect(is).toEqual(tuft(cx + i, cz + k));
          if (is) grown++;
        }
    expect(grown).toBeGreaterThan(1000);
    expect(sown(3, 4)).toBe(sown(3, 4));
  });

  it('draws an animal with one mesh for each material', () => {
    const made = beast('deer').children as THREE.Mesh[];
    expect(new Set(made.map((m) => m.material)).size).toBe(made.length);
  });

  it('asks for the characters again after a failed download, but not at once', async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const load = vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockRejectedValue(new Error('offline'));
    await expect(loadHumanAssets()).rejects.toThrow('offline');
    const asked = load.mock.calls.length;
    await expect(loadHumanAssets()).rejects.toThrow('offline');
    expect(load.mock.calls.length).toBe(asked);
    vi.advanceTimersByTime(RETRY);
    await expect(loadHumanAssets()).rejects.toThrow('offline');
    expect(load.mock.calls.length).toBe(asked * 2);
    // ahead of time, from the title: as often as one likes, and never where data is to be spared
    vi.advanceTimersByTime(RETRY);
    vi.stubGlobal('navigator', { connection: { saveData: true } });
    preloadHumanAssets();
    expect(load.mock.calls.length).toBe(asked * 2);
    vi.stubGlobal('navigator', {});
    preloadHumanAssets();
    preloadHumanAssets();
    expect(load.mock.calls.length).toBe(asked * 3);
    await expect(loadHumanAssets()).rejects.toThrow('offline');
    vi.advanceTimersByTime(RETRY);
    preloadHumanAssets();
    expect(load.mock.calls.length).toBe(asked * 4);
    await expect(loadHumanAssets()).rejects.toThrow('offline');
    vi.unstubAllGlobals();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('lays the fine ground at hand first, and keeps the coarse until there is fine to take its place', () => {
    const tile = (x: number) => ({ x, z: 0, far: { visible: true }, near: undefined as { visible: boolean } | undefined }),
      art = { tiles: [tile(165), tile(0), tile(660)], loom: null, land: () => ({ visible: true }) },
      refine = (WorldArt.prototype as unknown as { refine(this: typeof art, x: number, z: number, till: number, least?: number): boolean }).refine,
      fine = () => art.tiles.map((t) => !!t.near && !t.far.visible);
    while (refine.call(art, 0, 0, Infinity, 60));
    expect(fine()).toEqual([false, true, false]);
    expect(art.tiles[0].far.visible).toBe(true);
    let frames = 0;
    while (refine.call(art, 0, 0, 0)) {
      frames++;
      if (!art.tiles[0].near) expect(art.tiles[0].far.visible).toBe(true);
    }
    expect(frames).toBeGreaterThan(20);
    expect(fine()).toEqual([true, true, false]);
  });

  it('writes a slope where it is told to', () => {
    const out = { nx: 9, ny: 9, nz: 9 };
    expect(steep(300, 200, out)).toBe(out);
    expect(out).toEqual(steep(300, 200));
    expect(steep(300, 200)).not.toBe(steep(300, 200));
  });
});
