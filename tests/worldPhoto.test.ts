import { describe, expect, it } from 'vitest';
import { ground } from '../src/core/world/Land';
import { KUMBHA, clear, inFrame } from '../src/core/world/Photo';
import { Realm } from '../src/core/world/Realm';
import { FOLK, HOUSES } from '../src/core/world/Towns';

describe('a picture for Kumbha', () => {
  const r = new Realm();
  r.update(1e-4);
  const near = (x: number, z: number) => r.near(x, z),
    at = (x: number, z: number) => ({ x, y: ground(x, z) + 1, z });

  it('is asked for by Kumbha', () => expect(FOLK[KUMBHA].name).toContain('Kumbha'));

  it('shows what is in the frame, and not what is behind the camera or on the edge', () => {
    expect(inFrame({ x: 0.5, y: -0.3, z: 0.98 })).toBe(true);
    expect(inFrame({ x: 0.97, y: 0, z: 0.98 })).toBe(false);
    expect(inFrame({ x: 0, y: 0, z: 1.02 })).toBe(false);
  });

  it('does not show what a house hides', () => {
    const h = HOUSES[0];
    expect(clear(near, at(h.x - 9, h.z), at(h.x + 9, h.z))).toBe(false);
    expect(clear(near, at(-50, -40), at(-44, -40))).toBe(true);
  });
});
