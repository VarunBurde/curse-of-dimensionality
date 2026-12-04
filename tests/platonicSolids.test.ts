import { describe, expect, it } from 'vitest';
import { fold } from '../src/chambers/temple/PlatonicSolids';

describe('3D · only five perfect solids', () => {
  it('faces under 360° at a corner fold into exactly the five Platonic solids', () => {
    const solids = new Set<number>();
    let flat = 0;
    for (const sides of [3, 4, 5, 6]) {
      for (const count of [3, 4, 5, 6]) {
        const r = fold(sides, count);
        if (r.kind === 'solid') solids.add(r.id);
        if (r.kind === 'flat') flat++;
      }
    }
    expect(solids.size).toBe(5);
    // exactly 360°: six triangles, four squares, three hexagons (the regular tilings of the plane)
    expect(flat).toBe(3);
  });
});
