import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RETRY, loadHumanAssets } from '../src/entities/HumanCharacter';
import { beast } from '../src/render/Fauna';
import { lawn, tuft } from '../src/world/WorldArt';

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
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
});
