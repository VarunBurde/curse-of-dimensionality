import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Bacterium1D } from '../src/entities/DimensionalBeings';
import { dressFriend, dressTraveller } from '../src/entities/Traveller';
import { TravellerPose } from '../src/entities/TravellerPose';
import { Legs } from '../src/entities/Footwork';
import { GroundContact, Stride } from '../src/entities/Stride';
import { drawBow, forge } from '../src/entities/Smithy';
import { BladeTrail } from '../src/entities/Swordplay';
import { ARMS } from '../src/core/world/Arms';
import { buildWarrior } from '../src/entities/Warrior';
import { DOUBT } from '../src/entities/DoubtArmour';
import type { HumanAssets } from '../src/entities/HumanCharacter';
import { GESTURES, GESTURE_FOR } from '../src/entities/Gestures';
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
  const chest = joint('Spine2', joint('Spine1', joint('Spine', hips, 0, 0.03), 0, 0.1), 0, 0.1);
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

  it('gives the triplets the same facial animation with independent expressions and distinct outfits', () => {
    const siblings = [0, 1, 2].map(slot => {
      const { costume } = rig();
      dressFriend(costume, slot);
      return costume;
    });
    expect(new Set(siblings.map(s => s.geometry)).size).toBe(3);
    for (const s of siblings) expect(s.morphTargetInfluences).toEqual([0, 0]);
    siblings[1].morphTargetInfluences![1] = 1;
    expect(siblings.map(s => s.morphTargetInfluences![1])).toEqual([0, 1, 0]);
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

  it('tightens the expression during a strike and relaxes afterwards, independently of blinking', () => {
    const { group, model, costume } = rig();
    const pose = new TravellerPose(group, model, costume);
    pose.attacking = true;
    for (let i = 0; i < 20; i++) {
      pose.restore();
      pose.update(1 / 60, 0, 0, false);
    }
    expect(costume.morphTargetInfluences![0]).toBe(0);
    expect(costume.morphTargetInfluences![1]).toBeGreaterThan(0.95);
    pose.attacking = false;
    for (let i = 0; i < 80; i++) {
      pose.restore();
      pose.update(1 / 60, 0, 0, false);
    }
    expect(costume.morphTargetInfluences![1]).toBeLessThan(0.01);
    pose.dispose();
  });

  it('uses every power with the whole body, and is itself again afterwards', () => {
    for (const [kind, keys] of Object.entries(GESTURES)) {
      for (const k of keys) expect(k, `gesture ${kind}`).toHaveLength(15);
      expect(keys.at(-1)![0]).toBeLessThanOrEqual(GESTURE_FOR);
      const { group, model, costume } = rig(), pose = new TravellerPose(group, model, costume);
      const arm = model.getObjectByName('mixamorigRightArm')!, fore = model.getObjectByName('mixamorigRightForeArm')!, rest = arm.quaternion.clone(), bent = fore.quaternion.clone();
      let most = 0;
      for (let i = 0; i < 150; i++) {
        pose.restore();
        [pose.deed, pose.since] = i < 45 ? [+kind, i / 60] : [-1, 0];
        pose.update(1 / 60, 0, 0, false);
        most = Math.max(most, arm.quaternion.angleTo(rest) + fore.quaternion.angleTo(bent));
        // a strike has the palms down when the drum sounds
        if (kind === '0' && i === 12) expect(model.position.y).toBeLessThan(-0.25);
      }
      expect(most, `gesture ${kind}`).toBeGreaterThan(0.4);
      pose.restore();
      expect(arm.quaternion.angleTo(rest)).toBeLessThan(0.001);
      expect(Math.abs(model.position.y)).toBeLessThan(0.01);
      pose.dispose();
    }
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

describe('arms and footwork', () => {
  it('plants a sole on a moving slope, then releases and restores the animated bones', () => {
    const { group, model } = rig();
    const contact = new GroundContact(model, 1.72), stride = new Stride();
    const upper = model.getObjectByName('mixamorigLeftUpLeg')!, rest = upper.quaternion.clone();
    model.position.y = -0.1;
    const floor = { nx: -0.2, ny: 1, nz: 0, dx: 0, dz: 0 };
    stride.phase = 0.36;
    stride.travel = 1;
    contact.apply(group, stride, floor);
    const first = contact.position(1, new THREE.Vector3());
    expect(first.y).toBeCloseTo(0.117 + first.x * 0.2, 4);
    contact.restore();
    group.position.z += 0.08;
    floor.dz = 0.02;
    contact.apply(group, stride, floor);
    const next = contact.position(1, new THREE.Vector3());
    expect(next.z - first.z).toBeCloseTo(floor.dz, 4);
    contact.restore();
    contact.apply(group, stride, null);
    expect(upper.quaternion.angleTo(rest)).toBeLessThan(0.0001);
  });

  it('forges every weapon whole, thin where the fist goes, and in few pieces', () => {
    ARMS.forEach(({ name, family }, i) => {
      const g = forge(i);
      if (family === 4) drawBow(g, 0.5, true);
      g.updateMatrixWorld(true);
      let meshes = 0;
      g.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        meshes++;
        for (const k of ['position', 'normal']) expect(o.geometry.attributes[k].array.every(Number.isFinite), `${name} ${k}`).toBe(true);
      });
      expect(meshes, name).toBeLessThan(9);
      const size = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
      expect(size.length(), name).toBeGreaterThan(0.5);
      expect(size.length(), name).toBeLessThan(2.8);
    });
  });

  it('puts the feet where a blow wants them, and gives the bones back', () => {
    const { group, model } = rig(),
      legs = new Legs(group, model),
      foot = model.getObjectByName('mixamorigRightFoot')!,
      hips = model.getObjectByName('mixamorigHips')!,
      was = foot.getWorldPosition(new THREE.Vector3()),
      at = new THREE.Vector3();
    for (let i = 0; i < 90; i++) {
      legs.restore();
      legs.ease(1, 1, 1 / 60);
      legs.toward([0.4, 0.2, 0.1, 0.12, -0.1, -0.12, 0.4], 12, 1 / 60);
      group.updateMatrixWorld(true);
      legs.apply(group.quaternion);
    }
    foot.getWorldPosition(at);
    expect(at.distanceTo(new THREE.Vector3(-0.12, was.y, 0.4))).toBeLessThan(0.02);
    legs.restore();
    group.updateMatrixWorld(true);
    expect(foot.getWorldPosition(at).distanceTo(was)).toBeLessThan(1e-4);
    expect(hips.position.y).toBe(1);
  });

  it('leaves light along the blade’s own way, and lets it die', () => {
    const scene = new THREE.Group(),
      blade = new THREE.Group();
    scene.add(blade);
    const trail = new BladeTrail(blade, blade, 0xffffff, [0.4, 1]);
    for (let i = 0; i < 6; i++) {
      blade.rotation.y = i * 0.3;
      trail.update(1 / 60, true);
    }
    const { position, age } = trail.mesh.geometry.attributes;
    expect(trail.mesh.visible).toBe(true);
    // every tip is about as far out as the blade is long: a curve, not corners cut across it
    for (let i = 1; i < position.count; i += 2) expect(Math.hypot(position.getX(i), position.getZ(i))).toBeCloseTo(1, 1);
    expect(age.getX(0)).toBe(0);
    for (let i = 0; i < 20; i++) trail.update(1 / 60, false);
    expect(trail.mesh.visible).toBe(false);
  });

  it('dresses every kind of forgetter on bones the fighter really has', () => {
    const { model } = rig();
    for (let kind = 0; kind < 8; kind++) {
      if (kind === 4) continue; // (a champion wears one of the others)
      for (const [bone, g] of DOUBT.suit(kind, 0x6e1f22)) {
        expect(model.getObjectByName('mixamorig' + bone), bone).toBeTruthy();
        expect([...g.attributes.position.array].every(Number.isFinite), `${kind} ${bone}`).toBe(true);
        expect(g.attributes.color.itemSize).toBe(4);
      }
    }
  });

  it('throws an enemy the way it was struck, and lays it down on that side', () => {
    const clips = ['idle', 'walk', 'run'].map((n) => new THREE.AnimationClip(n, 1, []));
    // struck from in front, from behind and from its left
    for (const [push, x, z] of [[Math.PI, 0, -1], [0, 0, 1], [-Math.PI / 2, -1, 0]]) {
      const foe = buildWarrior({ fighter: { scene: rig().model, clips } } as unknown as HumanAssets, 1, 0x884422),
        head = foe.group.getObjectByName('mixamorigHead')!,
        at = new THREE.Vector3(),
        pose = (t: number, hit: number, down: number) => {
          foe.update({ charge: 0, hit, t, speed: 0, seed: 0, down, push });
          foe.group.updateMatrixWorld(true);
          return head.getWorldPosition(at);
        };
      for (let i = 0; i < 30; i++) pose(i / 60, 0, 0);
      for (let i = 0; i < 5; i++) pose(0.5 + i / 60, 0.16 - i / 60, 0);
      expect(at.x * x + at.z * z).toBeGreaterThan(0.05);
      for (let i = 0; i < 60; i++) pose(0.6 + i / 60, 0, 0.01 + i / 60);
      expect(at.x * x + at.z * z).toBeGreaterThan(0.8);
      expect(at.y).toBeLessThan(0.7);
      foe.dispose();
    }
  });
});
