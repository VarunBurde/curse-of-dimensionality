import * as THREE from 'three';
import { WindSash } from './WindSash';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

/**
 * A real rigged, animated 3D human for the 3D chamber (third-person, GTA-style).
 *
 * Body: Mixamo "Michelle" (Ch03). Motion: Mixamo "Xbot" idle / walk / run clips, retargeted.
 * Both share the Mixamo skeleton, but Michelle's export wraps the hips in a +90° X turn
 * (Blender axis conversion), so Xbot's hips keyframes are rotated by −90° X to match.
 * See public/assets/CREDITS.md for sources and licences.
 */

export type HumanMotion = 'idle' | 'walk' | 'run';
/** One-off moves beside the walk cycle: a nod, a head shake, a slump, a crouch, and Michelle's own samba. */
export type HumanGesture = 'agree' | 'headShake' | 'sad' | 'sneak' | 'dance';

export interface HumanAssets {
  template: THREE.Object3D;
  clips: Record<HumanMotion, THREE.AnimationClip>;
  gestures: Record<HumanGesture, THREE.AnimationClip>;
}

let assetsPromise: Promise<HumanAssets> | null = null;

const HIPS = 'mixamorigHips';
/** Michelle's bind hips height ÷ Xbot's (both in the rigs' centimetre units). */
const HIPS_HEIGHT_RATIO = 102.674 / 103.991;
const SAMPLE_FPS = 30;

/**
 * World-space retarget of an Xbot clip onto Michelle.
 *
 * The two rigs share bone names but not bone orientations: Xbot's bones all rest at identity in
 * a world-aligned T-pose, while Michelle's (a Blender export) point each bone along its own Y
 * axis. So local rotations can't be copied. Instead, for every sampled frame:
 *   source world rotation S(b,t)  (Xbot's rest world rotations are all identity)
 *   target world rotation T(b,t) = S(b,t) · Trest(b)   (Trest = Michelle's T-pose world rotation)
 *   target local rotation        = T(parent,t)⁻¹ · T(b,t)
 * Hips translation is mapped into Michelle's rotated armature frame: (x, y, z) → (x, z, −y).
 */
function retargetXbotClip(
  clip: THREE.AnimationClip,
  sourceRoot: THREE.Object3D,
  targetRoot: THREE.Object3D,
  targetRestWorld: Map<string, THREE.Quaternion>
): THREE.AnimationClip {
  const sourceBones = new Map<string, THREE.Object3D>();
  sourceRoot.traverse((o) => {
    if ((o as THREE.Bone).isBone) sourceBones.set(o.name, o);
  });
  const targetBones: THREE.Bone[] = [];
  targetRoot.traverse((o) => {
    if ((o as THREE.Bone).isBone && sourceBones.has(o.name)) targetBones.push(o as THREE.Bone);
  });

  const mixer = new THREE.AnimationMixer(sourceRoot);
  const action = mixer.clipAction(clip);
  action.play();

  const frames = Math.max(2, Math.round(clip.duration * SAMPLE_FPS) + 1);
  const times: number[] = [];
  const quatValues = new Map<string, number[]>(targetBones.map((b) => [b.name, []]));
  const hipsPositions: number[] = [];
  const parentWorld = new THREE.Quaternion();
  const sourceWorld = new THREE.Quaternion();
  const worldNow = new Map<string, THREE.Quaternion>();

  for (let f = 0; f < frames; f++) {
    const t = (clip.duration * f) / (frames - 1);
    times.push(t);
    mixer.setTime(t);
    sourceRoot.updateMatrixWorld(true);

    worldNow.clear();
    for (const bone of targetBones) {
      sourceBones.get(bone.name)!.getWorldQuaternion(sourceWorld);
      worldNow.set(bone.name, sourceWorld.clone().multiply(targetRestWorld.get(bone.name)!));
    }
    for (const bone of targetBones) {
      const parent = bone.parent!;
      if (worldNow.has(parent.name)) parentWorld.copy(worldNow.get(parent.name)!);
      else parent.getWorldQuaternion(parentWorld); // the armature node: never animated
      const local = parentWorld.invert().multiply(worldNow.get(bone.name)!);
      quatValues.get(bone.name)!.push(local.x, local.y, local.z, local.w);
    }

    const hips = sourceBones.get(HIPS)!;
    hipsPositions.push(
      hips.position.x * HIPS_HEIGHT_RATIO,
      hips.position.z * HIPS_HEIGHT_RATIO,
      -hips.position.y * HIPS_HEIGHT_RATIO
    );
  }
  mixer.stopAllAction();
  mixer.uncacheRoot(sourceRoot);

  const tracks: THREE.KeyframeTrack[] = targetBones.map(
    (b) => new THREE.QuaternionKeyframeTrack(`${b.name}.quaternion`, times, quatValues.get(b.name)!)
  );
  tracks.push(new THREE.VectorKeyframeTrack(`${HIPS}.position`, times, hipsPositions));
  return new THREE.AnimationClip(clip.name, clip.duration, tracks);
}

/** Loads (once) and retargets the human assets. Safe to call repeatedly. */
export function loadHumanAssets(): Promise<HumanAssets> {
  if (!assetsPromise) {
    assetsPromise = (async () => {
      const base = import.meta.env.BASE_URL;
      const loader = new GLTFLoader();
      const [body, motion] = await Promise.all([
        loader.loadAsync(`${base}assets/characters/michelle.glb`),
        loader.loadAsync(`${base}assets/characters/xbot.glb`),
      ]);

      body.scene.traverse((o) => {
        const mesh = o as THREE.SkinnedMesh;
        if (mesh.isSkinnedMesh) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;
          const mat = mesh.material as THREE.MeshStandardMaterial;
          // The export marks skin and cloth as half-metal and feeds a gloss map in as roughness:
          // both make people look like plastic. Use a plain dielectric instead.
          mat.metalness = 0;
          mat.metalnessMap = null;
          mat.roughnessMap = null;
          mat.roughness = 0.66;
          mat.envMapIntensity = 0.9;
          mat.needsUpdate = true;
        }
      });

      // Michelle's own T-pose, as world rotations: the reference the Xbot motion is applied to
      const tposeClip = body.animations.find((c) => c.name === 'TPose');
      if (!tposeClip) throw new Error('Missing TPose clip in michelle.glb');
      const poseMixer = new THREE.AnimationMixer(body.scene);
      poseMixer.clipAction(tposeClip).play();
      poseMixer.setTime(0);
      body.scene.updateMatrixWorld(true);
      const restWorld = new Map<string, THREE.Quaternion>();
      body.scene.traverse((o) => {
        if ((o as THREE.Bone).isBone) restWorld.set(o.name, o.getWorldQuaternion(new THREE.Quaternion()));
      });
      poseMixer.stopAllAction();

      const find = (name: string) => {
        const clip = motion.animations.find((c) => c.name === name);
        if (!clip) throw new Error(`Missing animation clip "${name}" in xbot.glb`);
        return retargetXbotClip(clip, motion.scene, body.scene, restWorld);
      };
      const samba = body.animations.find((c) => c.name === 'SambaDance');
      if (!samba) throw new Error('Missing SambaDance clip in michelle.glb');
      return {
        template: body.scene,
        clips: { idle: find('idle'), walk: find('walk'), run: find('run') },
        // the samba is Michelle's own, so it needs no retarget
        gestures: { agree: find('agree'), headShake: find('headShake'), sad: find('sad_pose'), sneak: find('sneak_pose'), dance: samba },
      };
    })();
  }
  return assetsPromise;
}

export class HumanCharacter {
  readonly group = new THREE.Group();
  private mixer: THREE.AnimationMixer;
  private sash?: WindSash;
  private actions: Record<HumanMotion, THREE.AnimationAction>;
  private current: HumanMotion = 'idle';
  private head: THREE.Object3D | null = null;
  private readonly headWorld = new THREE.Vector3();

  constructor(assets: HumanAssets, height = 2.05) {
    const body = SkeletonUtils.clone(assets.template);
    // Michelle stands ~1.68 m; the chamber was built around a ~2 m tall human
    const scale = height / 1.68;
    body.scale.setScalar(scale);
    this.group.add(body);
    body.traverse((o) => {
      if (o.name === 'mixamorigHead') this.head = o;
    });

    const neck = body.getObjectByName('mixamorigNeck');
    if (neck) this.sash = new WindSash(this.group, neck, height);
    this.mixer = new THREE.AnimationMixer(body);
    this.actions = {
      idle: this.mixer.clipAction(assets.clips.idle),
      walk: this.mixer.clipAction(assets.clips.walk),
      run: this.mixer.clipAction(assets.clips.run),
    };
    for (const action of Object.values(this.actions)) {
      action.enabled = true;
      action.setEffectiveWeight(0);
      action.play();
    }
    this.actions.idle.setEffectiveWeight(1);
  }

  /** @param speed ground speed in world units per second (the run cycle fits ~6 u/s at this scale). */
  update(dt: number, speed: number): void {
    const next: HumanMotion = speed > 4.2 ? 'run' : speed > 0.35 ? 'walk' : 'idle';
    if (next !== this.current) {
      const from = this.actions[this.current];
      const to = this.actions[next];
      to.reset();
      to.setEffectiveWeight(1);
      to.crossFadeFrom(from, 0.22, true);
      to.play();
      this.current = next;
    }
    // Match foot speed to ground speed so feet don't skate
    if (this.current === 'run') this.actions.run.timeScale = THREE.MathUtils.clamp(speed / 6.0, 0.7, 1.3);
    if (this.current === 'walk') this.actions.walk.timeScale = THREE.MathUtils.clamp(speed / 2.4, 0.7, 1.4);
    this.mixer.update(dt);
    this.sash?.update(dt, speed);
  }

  /** World-space position between the eyes (falls back to an estimate before the first frame). */
  getHeadPosition(target = new THREE.Vector3()): THREE.Vector3 {
    if (this.head) {
      this.head.getWorldPosition(this.headWorld);
      return target.copy(this.headWorld).add(new THREE.Vector3(0, 0.09, 0));
    }
    return target.set(this.group.position.x, this.group.position.y + 1.92, this.group.position.z);
  }

  dispose(): void {
    this.sash?.dispose();
    this.mixer.stopAllAction();
  }
}
