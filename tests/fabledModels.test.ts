import * as THREE from 'three';
import { expect, it } from 'vitest';
import { FABLED } from '../src/core/world/Fabled';
import { FabledModel } from '../src/entities/FabledModels';

// A place, colour or normal that is no number, or a normal with no length, reaches the bloom as a black block over the picture.
it('every creature is made of sound numbers, stands on the ground, and moves without breaking', () => {
  const skin = new THREE.MeshStandardMaterial(),
    shine = new THREE.MeshBasicMaterial();
  for (const { kind } of FABLED) {
    if (kind === 'boitata') continue; // (drawn out of balls and flames each frame)
    const m = new FabledModel(kind, skin, shine);
    let triangles = 0,
      bad = 0,
      flat = 0;
    m.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const g = o.geometry as THREE.BufferGeometry;
      for (const n of ['position', 'normal', 'color']) for (const v of g.attributes[n].array) bad += +!Number.isFinite(v);
      const n = g.attributes.normal;
      for (let i = 0; i < n.count; i++) flat += +(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) < 0.5);
      triangles += (g.index?.count ?? g.attributes.position.count) / 3;
    });
    expect([kind, bad, flat]).toEqual([kind, 0, 0]);
    expect(triangles, kind).toBeGreaterThan(1500);
    expect(triangles, kind).toBeLessThan(40000);
    const box = new THREE.Box3().setFromObject(m.group, true);
    expect(Math.abs(box.min.y), `${kind} on its feet`).toBeLessThan(0.09);
    for (const up of [0, 2]) for (let i = 0; i < 40; i++) m.update(0.05, i * 0.05, 1.5, up, i % 2 ? 1 : null, false);
    m.group.updateMatrixWorld(true);
    m.group.traverse((o) => expect(o.matrixWorld.elements.every(Number.isFinite)).toBe(true));
  }
});
