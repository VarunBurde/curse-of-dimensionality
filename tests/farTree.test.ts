import { describe, expect, it } from 'vitest';
import { Box3, type BufferGeometry } from 'three';
import { farTree, growTree } from '../src/render/Flora';
import { growBamboo } from '../src/world/CountryArt';

const box = (g: BufferGeometry): Box3 => (g.computeBoundingBox(), g.boundingBox!);

describe('a tree seen from far away', () => {
  for (const kind of ['broad', 'mango', 'pine', 'palm'] as const)
    it(`${kind}: fewer triangles, the same size, no broken corners`, () => {
      const near = growTree(kind, 3, 6.5, 0x4f7f34, 0x4a3426, 0.22, 1.7),
        far = farTree(near);
      for (const part of ['bark', 'leaves'] as const) {
        const [n, f] = [near[part], far[part]];
        expect(f.index!.count).toBeLessThan(n.index!.count * 0.7);
        expect(Math.max(...Array.from(f.index!.array))).toBeLessThan(f.attributes.position.count);
        expect(Array.from(f.attributes.position.array).every(Number.isFinite)).toBe(true);
        expect(box(f).max.distanceTo(box(n).max)).toBeLessThan(1);
        expect(box(f).min.distanceTo(box(n).min)).toBeLessThan(1);
      }
    });
  it('bamboo stays as it is', () => {
    const b = growBamboo(7, 0x7fa040);
    expect(farTree(b)).toBe(b);
  });
});
