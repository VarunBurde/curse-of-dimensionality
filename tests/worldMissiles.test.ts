import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BOW, CHAKRA, fly, loose } from '../src/core/world/Arms';
import { SwordBody } from '../src/entities/Swordplay';
import { Missiles } from '../src/world/Missiles';
import { WAYS } from '../src/entities/Armoury';

describe('the wheel in the air', () => {
  for (const fps of [20, 30, 60, 144])
    for (const run of [0, 8, 14])
      it(`goes as far as it did, comes round without a jolt and is caught (${fps} fps, thrower at ${run} m/s)`, () => {
        const s = loose(CHAKRA, 2, 0, 1.3, 0.5, 0, 0, 1),
          home = { x: 0, y: 0, z: 0 };
        let far = 0,
          jolt = 0;
        while (s.t < 2.9) {
          const [x, z, back] = [s.vx, s.vz, s.back];
          home.x += run / fps;
          if (!fly(s, 1 / fps, home)) break;
          if (!back) far = Math.max(far, s.z);
          if (back) jolt = Math.max(jolt, Math.hypot(s.vx - x, s.vz - z) * fps);
        }
        expect(far).toBeGreaterThan(9.5);
        expect(far).toBeLessThan(11.6);
        expect(s.t).toBeLessThan(run > 10 ? 1.95 : 1.7); // (it has to catch up with whoever runs from it)
        expect(jolt).toBeLessThan(420); // (turned about in one frame at 60 it was 2,600)
      });
});
describe('what is drawn of it', () => {
  it('one for each in the air, put by when it lands, and used again', () => {
    const scene = new THREE.Scene(),
      all = new Missiles(scene),
      batch = { add: () => {} } as never,
      who = { x: 0, y: 0, z: 0, face: 0 },
      ended: number[] = [],
      seen = () => scene.children.filter((o) => o.type === 'Group' && o.visible).length;
    for (let i = 0; i < 5; i++) {
      const shots = [loose(CHAKRA, 2, 0, 1, 0, 0, 0, 1), loose(BOW, 1, 0, 1, 0, 0, 0, 1)];
      for (const s of shots) all.draw(batch, s, who, null, 1 / 60, false);
      all.rest(1 / 60, (s) => ended.push(s.family));
      expect(seen()).toBe(2);
      all.rest(1 / 60, (s) => ended.push(s.family));
      expect(seen()).toBe(0);
    }
    expect(ended.length).toBe(10);
    expect(scene.children.filter((o) => o.type === 'Group').length).toBe(2);
    all.dispose();
    expect(scene.children.filter((o) => o.type === 'Group').length).toBe(0);
  });
});
describe('a heavy weapon', () => {
  it('goes back to the shoulder over the top and never through the head', () => {
    for (const family of [2, 3]) for (const blow of WAYS[family].blows) {
      const model = new THREE.Group();
      for (const n of ['RightArm', 'RightForeArm', 'RightHand', 'LeftArm', 'LeftForeArm', 'LeftHand', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']) model.add(Object.assign(new THREE.Object3D(), { name: 'mixamorig' + n }));
      const body = new SwordBody(new THREE.Group(), model, new THREE.Object3D(), { ...WAYS[family].hold, loose: true }),
        now = (body as unknown as { now: Float32Array }).now;
      body.cut(blow, 1);
      for (let i = 0; i < 90; i++) {
        body.settle(WAYS[family].rest, 8, 1 / 60);
        const l = Math.hypot(now[12], now[13], now[14]);
        // level and pointing back over the shoulder is where the head is
        if (now[14] / l < 0) expect(now[13] / l).toBeGreaterThan(0.5);
      }
      expect(now[14]).toBeLessThan(-0.6);
    }
  });
});
