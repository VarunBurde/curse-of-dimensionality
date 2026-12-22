import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CHAPTERS } from '../src/core/Chapters';
import { STREAM } from '../src/core/FiveDirections';
import { Moons } from '../src/chambers/human/five/Moons';
import { Stones } from '../src/chambers/human/five/Stones';

describe('5D puzzles', () => {
  it('sliding on the bank never pulls you onto a stone', () => {
    const at = { w: 0, v: 0 }, stones = new Stones([], at), out = new THREE.Vector2();
    let heldInStream = 0;
    for (at.w = -1; at.w <= 1; at.w += 0.1)
      for (at.v = -1; at.v <= 1; at.v += 0.1) {
        stones.update();
        for (let x = -3; x <= 3; x += 0.05) {
          for (const z of [STREAM[0] - 0.05, STREAM[0], STREAM[1], STREAM[1] + 0.05]) expect(stones.keepOn(x, z, out)).toBe(false);
          if (stones.keepOn(x, (STREAM[0] + STREAM[1]) / 2, out)) heldInStream++;
        }
      }
    expect(heldInStream).toBeGreaterThan(0);
  });

  it('a moon taken over from a friend who left still opens, wherever they left it', () => {
    for (let deg = 0; deg < 360; deg += 5) {
      const moons = new Moons(0), a = (deg * Math.PI) / 180;
      moons.run(1, 0.016, 0);
      // The friend's moon: only its place is shared, never its speed
      Object.assign(moons.orbits[0], { x: Math.cos(a), y: Math.sin(a) });
      for (let t = 0; t < 14 && !moons.open(0); t += 0.05) moons.run(0, 0.05, 0);
      expect(moons.open(0), `left at ${deg} degrees`).toBe(true);
    }
  });

  it('the chapter preview does not promise the old time puzzles', () => {
    const c = CHAPTERS.find((q) => q.name === 'The Night You Left')!;
    expect(`${c.key} ${c.preview}`).not.toMatch(/time|rewind|minute ago/i);
  });
});
