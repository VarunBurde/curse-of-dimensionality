import { describe, expect, it } from 'vitest';
import { castFlatlandEye, flatBox, flatDisk } from '../src/core/FlatlandOptics';

const opts = { fov: Math.PI / 2, rays: 9, maxDist: 12, step: 0.02, fog: 0 };

describe('castFlatlandEye (a 2D creature sees a 1D line)', () => {
  it('a wall straight ahead fills the middle of the retina at the right distance', () => {
    const wall = flatBox(5, 0, 0.25, 0.6, [1, 0, 0]);
    const eye = castFlatlandEye(0, 0, 0, [wall], opts);
    const mid = Math.floor(opts.rays / 2);
    expect(eye.colors[mid * 3]).toBeGreaterThan(0.5);
    expect(eye.depths[mid]).toBeCloseTo(4.75, 1);
    expect(eye.reach[mid]).toBeCloseTo(4.75, 1);
    // The edge rays (±45°) pass far above/below a short wall and see nothing
    expect(eye.colors[0]).toBeLessThan(0.1);
    expect(eye.depths[0]).toBe(12);
  });

  it('ray 0 is the far left: for an east-facing creature that is −y', () => {
    const northWall = flatBox(3, -3, 0.5, 0.5, [0, 1, 0]);
    const eye = castFlatlandEye(0, 0, 0, [northWall], opts);
    expect(eye.colors[1]).toBeGreaterThan(0.3); // green seen on the left
    expect(eye.colors[(opts.rays - 1) * 3 + 1]).toBeLessThan(0.05); // nothing on the right
  });

  it('a translucent slice tints the ray but lets the wall behind show through', () => {
    const slice = flatDisk(2, 0, 0.3, [0, 0, 1], 1.0);
    const wall = flatBox(6, 0, 0.25, 2, [1, 1, 1]);
    const eye = castFlatlandEye(0, 0, 0, [slice, wall], opts);
    const mid = Math.floor(opts.rays / 2);
    expect(eye.colors[mid * 3 + 2]).toBeGreaterThan(eye.colors[mid * 3]); // bluer than red
    expect(eye.colors[mid * 3]).toBeGreaterThan(0.3); // wall still visible
    expect(eye.depths[mid]).toBeCloseTo(5.75, 1);
  });

  it('fog makes far things dimmer — the only depth cue a flat creature has', () => {
    const near = castFlatlandEye(0, 0, 0, [flatBox(2, 0, 0.2, 3, [1, 1, 1])], { ...opts, fog: 0.15 });
    const far = castFlatlandEye(0, 0, 0, [flatBox(9, 0, 0.2, 9, [1, 1, 1])], { ...opts, fog: 0.15 });
    const mid = Math.floor(opts.rays / 2);
    expect(near.colors[mid * 3]).toBeGreaterThan(far.colors[mid * 3] * 2);
  });
});
