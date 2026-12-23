import * as THREE from 'three';
import { expect, it } from 'vitest';
import { PEOPLE, passerby } from '../src/core/world/People';
import { clothe } from '../src/entities/Clothes';
import { Tailor } from '../src/entities/Traveller';

it('everybody in the open world is dressed: every stitch held by the body, none of it stray', () => {
  const sides = ['Left', 'Right'].flatMap((s) => ['Arm', 'ForeArm', 'Hand', 'UpLeg', 'Leg', 'Foot', 'ToeBase'].map((b) => s + b)),
    bones = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', ...sides].map((name) => Object.assign(new THREE.Bone(), { name: 'mixamorig' + name })),
    everyone = [...PEOPLE, ...Array.from({ length: 9 }, (_, i) => passerby(i))];
  expect(new Set(everyone.map((p) => p.wear)).size).toBe(5);
  for (const p of everyone) {
    const b = new Tailor(new THREE.Skeleton(bones));
    clothe(b, p);
    const { position, skinWeight, skinIndex, print } = b.finish().attributes;
    expect(print.count).toBe(position.count);
    let worst = 0,
      far = 0;
    for (let i = 0; i < position.count; i++) {
      worst = Math.max(worst, Math.abs(skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i) - 1));
      far = Math.max(far, Math.abs(position.getX(i)), Math.abs(position.getY(i) - 0.7), Math.abs(position.getZ(i) * 2));
    }
    expect(worst, p.wear).toBeLessThan(1e-5);
    expect(far, p.wear).toBeLessThan(0.75);
    expect(Array.from(skinIndex.array).every((i) => i < bones.length)).toBe(true);
  }
});
