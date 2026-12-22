import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { growTree } from '../src/render/Flora';
import { courtWall, desertHouse, desertPalace, marketStall, monastery, mudHut, nagaraTemple, peak, shrine, snowHouse } from '../src/render/Buildings';
import { beast } from '../src/render/Fauna';

const verts = (g: THREE.BufferGeometry) => g.getAttribute('position').count;

describe('Detailed trees and buildings', () => {
  it('grow the same tree from the same seed, and a lighter crown at low density', () => {
    const a = growTree('broad', 3, 4),
      b = growTree('broad', 3, 4),
      light = growTree('broad', 3, 4, 0x4a7a2e, 0x4a3426, 0.12);
    expect(verts(a.leaves)).toBe(verts(b.leaves));
    expect(verts(a.bark)).toBe(verts(light.bark)); // same limbs: only the crown thins
    expect(verts(light.leaves)).toBeLessThan(verts(a.leaves) / 4);
    expect(a.tips.length).toBeGreaterThan(5);
  });

  it('grow every kind, standing on the ground and about as tall as asked', () => {
    for (const kind of ['broad', 'mango', 'pine', 'palm'] as const) {
      const t = growTree(kind, 1, 5);
      t.bark.computeBoundingBox();
      expect(t.bark.boundingBox!.min.y, kind).toBeLessThan(0.1);
      expect(t.height, kind).toBeGreaterThan(3);
      expect(t.height, kind).toBeLessThan(12);
      expect(t.leaves.getAttribute('color').count, kind).toBe(verts(t.leaves));
    }
  });

  it('build a hut and the temple without a browser', () => {
    const hut = new THREE.Box3().setFromObject(mudHut(1));
    expect(hut.max.y).toBeGreaterThan(5);
    const temple = new THREE.Box3().setFromObject(nagaraTemple());
    expect(temple.max.y).toBeGreaterThan(11);
    expect(temple.max.x - temple.min.x).toBeCloseTo(13.4, 0);
  });

  it('build every city, shrine and animal standing on the ground, at a sensible size', () => {
    const box = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o);
    const cases: [string, THREE.Object3D, number, number][] = [
      ['desert house', desertHouse(1, true), 3.5, 7],
      ['palace', desertPalace(), 11, 18],
      ['snow house', snowHouse(2), 4.5, 8],
      ['monastery', monastery(), 10, 14],
      ['stall', marketStall(0xf2c14e, 0), 2, 3],
      ['wall', courtWall(10), 2.4, 3],
      ...(['jain', 'taoist', 'sufi', 'christian'] as const).map((t): [string, THREE.Object3D, number, number] => [t, shrine(t, 0xffffff), 3, 6.5]),
      ...(['cow', 'goat', 'snowgoat', 'dog', 'camel', 'yak', 'deer', 'bird'] as const).map((k): [string, THREE.Object3D, number, number] => [k, beast(k), 0.3, 3]),
    ];
    for (const [name, o, lo, hi] of cases) {
      const b = box(o);
      expect(b.min.y, name).toBeGreaterThan(-0.15);
      expect(b.min.y, name).toBeLessThan(0.15);
      expect(b.max.y, name).toBeGreaterThan(lo);
      expect(b.max.y, name).toBeLessThan(hi);
    }
    const m = peak(10, 24, 1);
    m.geometry.computeBoundingBox();
    expect(m.geometry.boundingBox!.max.y).toBeCloseTo(12, 0);
  });
});
