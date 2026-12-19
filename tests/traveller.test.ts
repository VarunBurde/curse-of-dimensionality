import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Bacterium1D } from '../src/entities/DimensionalBeings';
import { dressTraveller } from '../src/entities/Traveller';
import { TravellerPose } from '../src/entities/TravellerPose';
import { WindSash } from '../src/entities/WindSash';
import { GlassShadow } from '../src/chambers/temple/GlassShadow';

// A small bind pose with the same joints as the traveller. No DOM or asset fetch required.
function rig() {
  const group = new THREE.Group(),
    model = new THREE.Group();
  group.add(model);
  const bones: THREE.Bone[] = [];
  const joint = (name: string, parent: THREE.Object3D, x = 0, y = 0) => {
    const bone = new THREE.Bone();
    bone.name = 'mixamorig' + name;
    bone.position.set(x, y, 0);
    parent.add(bone);
    bones.push(bone);
    return bone;
  };
  const hips = joint('Hips', model, 0, 1);
  const chest = joint('Spine2', joint('Spine1', hips, 0, 0.13), 0, 0.1);
  joint('Head', joint('Neck', chest, 0, 0.09), 0, 0.05);
  for (const side of ['Left', 'Right']) {
    const s = side === 'Left' ? 1 : -1;
    const arm = joint(side + 'Arm', chest, s * 0.1, 0.05);
    joint(side + 'Hand', joint(side + 'ForeArm', arm, s * 0.24), s * 0.22);
    const leg = joint(side + 'Leg', joint(side + 'UpLeg', hips, s * 0.07, -0.06), 0, -0.36);
    joint(side + 'ToeBase', joint(side + 'Foot', leg, 0, -0.46));
  }
  const mesh = new THREE.SkinnedMesh(new THREE.BoxGeometry(0.1, 0.1, 0.1));
  mesh.name = 'Ch03';
  model.add(mesh);
  mesh.bind(new THREE.Skeleton(bones));
  const costume = dressTraveller(model)!;
  return { group, model, costume };
}

describe('Ajita and the lower forms', () => {
  it('weights every costume vertex to existing bones, with independent blinks', () => {
    const a = rig(),
      b = rig();
    const { skinWeight, skinIndex, position, normal } = a.costume.geometry.attributes;
    let error = 0;
    for (let i = 0; i < position.count; i++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        if (skinIndex.getComponent(i, k) >= a.costume.skeleton.bones.length) throw new Error('Unknown joint');
        sum += skinWeight.getComponent(i, k);
      }
      error = Math.max(error, Math.abs(sum - 1));
    }
    expect(position.count).toBeGreaterThan(1000);
    expect(normal.array.every(Number.isFinite)).toBe(true);
    expect(error).toBeLessThan(1e-6);
    expect(a.costume.geometry).toBe(b.costume.geometry);
    a.costume.morphTargetInfluences![0] = 1;
    expect(b.costume.morphTargetInfluences![0]).toBe(0);
  });

  it('restores the mixer pose and keeps the wrist light out of the projected shadow', () => {
    const { group, model, costume } = rig();
    const pose = new TravellerPose(group, model, costume);
    const shadow = new GlassShadow();
    shadow.follow(group);
    const arm = model.getObjectByName('mixamorigRightArm')!;
    const rest = arm.quaternion.clone();
    for (let i = 0; i < 45; i++) {
      pose.restore();
      pose.update(1 / 60, 4, -1, false);
    }
    expect(arm.quaternion.angleTo(rest)).toBeGreaterThan(0.2);
    expect(group.getObjectByName('Wrist light')!.visible).toBe(true);
    expect(shadow.group.children).toHaveLength(1);
    pose.restore();
    expect(arm.quaternion.angleTo(rest)).toBeLessThan(0.001);
    for (let i = 0; i < 120; i++) {
      pose.restore();
      pose.update(1 / 60, 0, 0, i < 24);
    }
    expect(group.getObjectByName('Wrist light')!.visible).toBe(false);
    expect(Math.abs(model.position.y)).toBeLessThan(0.01);
    shadow.dispose();
    pose.dispose();
  });

  it('keeps cloth attached through abrupt direction changes and frame-rate changes', () => {
    const parent = new THREE.Group(),
      neck = new THREE.Group();
    parent.add(neck);
    const sash = new WindSash(parent, neck, 1.85);
    for (let i = 0; i < 120; i++) {
      parent.rotation.y = i * 0.06;
      neck.position.set(0.05 * Math.sin(i * 0.08), 1.4, 0.02);
      sash.update(i % 2 ? 0.05 : 1 / 144, 7, i % 30 < 15 ? -0.16 : 0.16);
    }
    expect(sash.group.position.distanceTo(neck.position)).toBeLessThan(1e-5);
    const mesh = sash.group.children[0] as THREE.Mesh;
    const { position, normal } = mesh.geometry.attributes;
    expect(position.array.every(Number.isFinite)).toBe(true);
    expect(normal.array.every(Number.isFinite)).toBe(true);
    expect(Math.max(...position.array.map(Math.abs))).toBeLessThan(1.4);
    sash.dispose();
    expect(parent.children).toEqual([neck]);
  });

  it('turns on the thread without moving the projection point or flipping the body scale', () => {
    const worm = new Bacterium1D();
    worm.group.position.set(5, 2, 0);
    for (let i = 0; i < 60; i++) {
      worm.update(1 / 60, i / 60, i < 10 ? 3 : -3, 0.15);
      expect(worm.group.children[0].scale.x).toBeGreaterThan(0);
    }
    expect(worm.group.position.toArray()).toEqual([5, 2, 0]);
    expect(Math.abs(worm.group.children[0].rotation.y)).toBeCloseTo(Math.PI, 2);
  });
});
