import { expect, it } from 'vitest';
import { lightAt } from '../src/core/world/Sun';

it('carries the light across the sky without a jump that anyone could see', () => {
  const a = { x: 0, y: 0, z: 0 },
    b = { x: 0, y: 0, z: 0 };
  let was = lightAt(0, a);
  for (let i = 1; i <= 2000; i++) {
    const now = lightAt(i / 2000, b);
    expect(b.y).toBeGreaterThan(0);
    expect(Math.min(was, now) * Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(0.03);
    Object.assign(a, b);
    was = now;
  }
  lightAt(0.05, a);
  lightAt(0.5, b);
  expect(a.x).toBeGreaterThan(0.3); // morning light from the east
  expect(b.x).toBeLessThan(-0.3); // evening light from the west
});
