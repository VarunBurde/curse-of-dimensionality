import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GIANTS } from '../src/core/world/Giants';
import { ground } from '../src/core/world/Land';
import { FabledModel } from '../src/entities/FabledModels';
import { FabledView } from '../src/world/FabledView';

/** How far a rider's feet hang below the seat (see WorldView). */
const LEGS = 0.42;
const DOWN = new THREE.Vector3(0, -1, 0);

describe('whoever rides a giant sits on it', () => {
  const skin = new THREE.MeshStandardMaterial();
  for (const g of GIANTS.filter((g) => g.kind !== 'boitata'))
    it(`${g.kind}: neither above its back nor inside it, in front or behind`, () => {
      const m = new FabledModel(g.kind, skin, skin);
      m.group.scale.setScalar(g.size);
      m.group.updateMatrixWorld(true);
      for (const z of [0, -0.75]) {
        const back = new THREE.Raycaster(new THREE.Vector3(0.01, 40, z), DOWN).intersectObject(m.group, true)[0]?.point.y ?? 0;
        expect(g.seat - LEGS - back, `feet over its back at ${z}`).toBeLessThan(0.35);
        expect(back - g.seat, `its back over the seat at ${z}`).toBeLessThan(0.5);
      }
      m.dispose();
    });
  it('boitata: on the crown of its head, with a friend behind on its neck, and no flame under either', () => {
    const g = GIANTS.find((g) => g.kind === 'boitata')!,
      [x, z] = [-30, -425],
      y = ground(x, z),
      shapes: { kind: string; at: number[] }[] = [],
      batch = { add: (kind: string, _c: number, ...at: number[]) => shapes.push({ kind, at }) };
    new FabledView(new THREE.Scene(), () => false).carry(batch as never, 0, GIANTS.indexOf(g), { x, y, z, face: 0, speed: 0, pitch: 0, fly: false }, 0, 1 / 60, 0, { x, z }, false);
    const top = (kind: string, dz: number) => Math.max(0, ...shapes.filter((s) => s.kind === kind).map(({ at: [cx, cy, cz, w, h = w, d = w] }) => {
      const k = 1 - ((x - cx) / w) ** 2 - ((z + dz - cz) / d) ** 2;
      return k > 0 ? cy + h * Math.sqrt(k) - y : 0;
    }));
    for (const dz of [0, -0.75]) {
      expect(Math.abs(g.seat - LEGS - top('ball', dz)), `at ${dz}`).toBeLessThan(0.55);
      expect(top('ember', dz)).toBeLessThan(g.seat);
    }
  });
});
