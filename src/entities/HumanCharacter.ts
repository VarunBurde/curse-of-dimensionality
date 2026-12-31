import * as THREE from 'three';
import { TravellerPose } from './TravellerPose';
import { dressFriend, dressTraveller, dyedWardrobe } from './Traveller';
import { PLAYER_COLORS } from '../net/CoopSession';
import { WindSash } from './WindSash';
import { GroundContact, Stride, type Footing } from './Stride';
import { Band } from './Band';
import { BARE, CALLING, CAUGHT, HEAVE, LIFT, WAYS, WHEELED } from './Armoury';
import { drawBow, forge, lightOf } from './Smithy';
import { ARMS, AXE, FAMILIES, FISTS } from '../core/world/Arms';
import { SunForm } from './SunForm';
import { BladeTrail, CHOP, CHOP_FEET, CUTS, disposeMeshes, forgeSword, GUARD, REST, SlashArc, SwordBody } from './Swordplay';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

/**
 * Ajita and the human-scale story cast share a rig with the residents of Earth.
 *
 * Rig and hands: Mixamo "Michelle" (Ch03). Motion: Mixamo "Xbot" idle / walk / run clips, retargeted.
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
  /** The bare motion rig, worn by armoured foes. */
  fighter: { scene: THREE.Object3D; clips: THREE.AnimationClip[] };
}

let assetsPromise: Promise<HumanAssets> | null = null;
/** Milliseconds before a download that failed is tried again. */
export const RETRY = 5000;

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

/** Loads (once) and retargets the human assets. Safe to call repeatedly: a failure is forgotten after a pause. */
export function loadHumanAssets(): Promise<HumanAssets> {
  if (!assetsPromise) {
    assetsPromise = (async () => {
      const base = import.meta.env.BASE_URL;
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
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
        fighter: { scene: motion.scene, clips: motion.animations },
        clips: { idle: find('idle'), walk: find('walk'), run: find('run') },
        // the samba is Michelle's own, so it needs no retarget
        gestures: {
          agree: find('agree'),
          headShake: find('headShake'),
          sad: find('sad_pose'),
          sneak: find('sneak_pose'),
          dance: samba,
        },
      };
    })();
    assetsPromise.catch((e) => {
      console.warn('The characters did not load; they can be asked for again shortly.', e);
      setTimeout(() => (assetsPromise = null), RETRY);
    });
  }
  return assetsPromise;
}

/** Fetches them ahead of time, from the title; not over a connection that is to be spared. */
export function preloadHumanAssets(): void {
  if (!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData) void loadHumanAssets();
}

const ALONG = new THREE.Vector3(0, 0, 1);

export class HumanCharacter {
  readonly group = new THREE.Group();
  private mixer: THREE.AnimationMixer;
  private sash?: WindSash;
  private pose?: TravellerPose;
  private actions: Record<HumanMotion, THREE.AnimationAction>;
  private readonly stride = new Stride();
  private readonly contact?: GroundContact;
  floor: Footing | null = null;
  private head: THREE.Object3D | null = null;
  private readonly headWorld = new THREE.Vector3();
  private model: THREE.Object3D;
  private costume?: THREE.SkinnedMesh;
  private sword?: { body: SwordBody; blade: THREE.Group; arc: SlashArc; last: number; total: number; count: number; kind: number; swing: number; guard: boolean };
  /** In the open world: any of the arms, made when first taken up. */
  private wield?: { arm: number; family: number; body: SwordBody; trail?: BladeTrail; glow?: THREE.MeshBasicMaterial; light: THREE.Color; swing: number; blow: number; drawn: boolean; raised: boolean; ready: boolean; bare: boolean; full: number; winds: boolean; calls: boolean; caught: number; fists: boolean; away: number; home: boolean };
  private racks = new Map<number, NonNullable<HumanCharacter['wield']>>();
  private spine: THREE.Object3D | null = null;
  private band?: Band;
  private tune: { kind: number; beat: number; struck: boolean } | null = null;
  private bars: THREE.Object3D[] | null = null;
  private sun?: SunForm;
  private hatted = false;
  private readonly away = new THREE.Vector3();
  private readonly aim = new THREE.Vector3();

  constructor(assets: HumanAssets, private readonly height = 2.05) {
    const body = SkeletonUtils.clone(assets.template);
    const costume = dressTraveller(body);
    // Michelle stands ~1.68 m; the chamber was built around a ~2 m tall human
    const scale = height / 1.68;
    body.scale.setScalar(scale);
    this.group.add(body);
    this.model = body;
    this.costume = costume;
    if (costume) {
      this.pose = new TravellerPose(this.group, body, costume);
      this.contact = new GroundContact(body, height);
    }
    body.traverse((o) => {
      if (o.name === 'mixamorigHead') this.head = o;
      if (o.name === 'mixamorigSpine2') this.spine = o;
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

  /** Put a sword in the right hand, and the poses to use it. */
  arm(): void {
    const blade = forgeSword();
    this.sword = { body: new SwordBody(this.group, this.model, blade), blade, arc: new SlashArc(this.group, 0xffd98a), last: 0, total: 1, count: 0, kind: 0, swing: 0, guard: false };
  }
  /** This frame's fight, read by the next update. `swing` counts down to 0 after each blow. */
  duel(swing: number, guard: boolean, finisher: boolean, steel: boolean): void {
    const s = this.sword;
    if (!s) return;
    if (swing > s.last + 0.01) {
      s.total = swing;
      s.kind = finisher ? 2 : s.count++ % 2;
    }
    s.last = s.swing = swing;
    s.guard = guard;
    s.blade.visible = steel;
  }

  /** Where the thing in the hand is, in the world; null while there is none. */
  grip(at: THREE.Vector3): THREE.Vector3 | null {
    return this.wield?.drawn ? this.wield.body.weapon.getWorldPosition(at) : null;
  }
  /** Take up one of the open world's arms. `away`: the wheel is out (1), or nearly home (2). `drawn`: in hand, else on the back. `swing` is what is left of blow 1–3. */
  carry(arm: number, drawn: boolean, blow: number, swing: number, raised: boolean, hidden = false, ready = false, bare = false, winds = false, calls = false, away = 0): void {
    if (this.wield?.arm !== arm) {
      this.wield?.body.restore();
      if (this.wield) {
        this.wield.body.weapon.visible = false;
        this.wield.trail?.clear();
      }
      let w = this.racks.get(arm);
      if (!w) {
        const { family, dim } = ARMS[arm];
        const item = forge(arm),
          light = WAYS[family].light;
        w = { arm, family, body: new SwordBody(this.group, this.model, item, WAYS[family].hold), trail: light ? new BladeTrail(this.group, item, lightOf(dim), light) : undefined, glow: (item.getObjectByName('glow') as THREE.Mesh | undefined)?.material as THREE.MeshBasicMaterial | undefined, light: new THREE.Color(lightOf(dim)), swing: 0, blow: 1, drawn: false, raised: false, ready: false, bare: false, full: 1, winds: false, calls: false, caught: 0, fists: false, away: 0, home: false };
        this.racks.set(arm, w);
      }
      this.wield = w;
    }
    const w = this.wield!;
    if (swing > w.swing + 0.02) {
      w.full = Math.max(swing, (bare ? FISTS : FAMILIES[w.family]).swing[Math.max(0, blow - 1)]);
      w.fists = bare; // (an axe that leaves in the middle of a blow does not make it a punch)
      w.body.brace();
      w.home = false;
    }
    if (w.away && !away) (w.home = true), (w.caught = 0.24);
    w.away = w.family === 5 ? away : 0;
    w.swing = swing;
    w.blow = blow || w.blow;
    w.drawn = drawn;
    w.raised = raised;
    w.ready = ready && !swing && !bare && !w.away && (!!FAMILIES[w.family].flies || w.family === AXE);
    if (w.calls && !bare && w.family === AXE) w.caught = 0.3;
    w.calls = calls && bare;
    w.winds = winds && !swing && !bare && !w.away;
    w.bare = bare;
    w.body.weapon.visible = !hidden && !bare;
  }
  /** Remaining drop in metres, zero through the landing, null outside a plunge. */
  plunge: number | null = null;
  parrying = false;

  /** `speed`: how fast the feet are going; −1 when they are not on the ground to be stood on. */
  private wieldNow(dt: number, speed: number): void {
    const w = this.wield!,
      fists = w.swing > 0 ? w.fists : w.bare,
      way = fists ? BARE : WAYS[w.family],
      item = w.body.weapon;
    if (!w.drawn) {
      w.trail?.clear();
      w.body.legs?.ease(0, 0, 1);
      w.glow?.color.copy(w.light);
      if (w.family === 4) drawBow(item, 0, false);
      if (!this.spine) return;
      this.group.worldToLocal(this.spine.getWorldPosition(this.away));
      item.position.set(this.away.x + way.back.at[0], this.away.y + way.back.at[1], this.away.z + way.back.at[2]);
      item.quaternion.setFromUnitVectors(ALONG, this.aim.set(...way.back.to).normalize());
      if (w.family === 4) item.rotateZ(Math.PI);
      return;
    }
    const i = Math.max(0, Math.min(2, w.blow - 1)),
      keys = way.blows[i],
      steps = way.steps[i],
      body = w.body,
      hit = (fists ? FISTS : FAMILIES[w.family]).bite / w.full,
      // the wind-up, the blow itself, and how long it is held before the body gathers itself again
      start = hit * 0.5,
      round = this.plunge === null && w.family === AXE && !fists && i === 2, // (so much weight takes its time going round)
      end = hit * (round ? 1.9 : 1.4),
      late = Math.max(end + 0.06, 0.66),
      u = w.swing > 0 ? 1 - w.swing / w.full : 0,
      busy = this.parrying || this.plunge !== null || w.swing > 0 || w.ready || w.winds || w.calls || w.away > 0 || w.caught > 0,
      whirl = this.plunge === null && !!way.whirls && i === 2;
    let draw = 0,
      cutting = false,
      flash = 0;
    body.spin = 0;
    // Standing still the feet are where the blow puts them; at a walk they go on walking under it.
    const still = speed < 0 ? 0 : 1 - THREE.MathUtils.smoothstep(speed, busy ? 0.8 : 0.1, busy ? 3 : 0.9);
    body.legs?.ease(speed < 0 ? 0.35 * +busy : busy ? 0.55 + 0.45 * still : still, still, dt);
    w.caught -= dt;
    if (this.plunge !== null) {
      // Time the blade to the ground even if the fall began far above it.
      if (this.plunge > 1.6) body.toward(CHOP[0], 22, dt, CHOP_FEET[0]);
      else if (this.plunge > 0) {
        const arc = 1 - THREE.MathUtils.smoothstep(this.plunge, 0, 1.6);
        body.cut(CHOP, arc, dt, CHOP_FEET);
        cutting = true;
        flash = arc;
      } else if (w.swing > 0.18) {
        body.toward(CHOP[2], 34, dt, CHOP_FEET[1]);
        flash = (w.swing - 0.18) / 0.18;
      } else body.toward(way.rest, 11, dt, way.stand);
    } else if (this.parrying) {
      body.toward(GUARD, 36, dt, way.stand);
      flash = 1;
    } else if (w.raised) body.toward(LIFT, 9, dt, way.stand);
    else if (!busy) body.settle(way.rest, 9, dt, way.stand);
    else if (!w.swing && w.calls) body.toward(CALLING, 15, dt, way.stand);
    else if (!w.swing && w.caught > 0 && w.family !== 5) body.toward(CAUGHT, 26, dt, HEAVE);
    else if (w.family === 5 && (w.away || w.home) && (!w.swing || u > 0.55)) {
      // the hand that threw it follows it out, opens for it, and gives as it arrives
      if (w.caught > 0) body.toward(WHEELED, 20, dt, HEAVE);
      else if (w.away) body.toward(w.away > 1 ? CALLING : way.rest, w.away > 1 ? 13 : 5, dt, way.stand);
      else body.toward(way.rest, 8, dt, way.stand);
    } else if (w.family === 4) {
      // nocked, drawn to the cheek, let go (aiming holds the moment before)
      if (w.ready || w.winds) {
        body.toward(keys[1], 12, dt, steps[1]);
        draw = 0.9;
      } else if (u < hit) {
        const v = u / hit;
        body.toward(v < 0.45 ? keys[0] : keys[1], 16, dt, v < 0.45 ? steps[0] : steps[1]);
        draw = THREE.MathUtils.smoothstep(v, 0.25, 0.85);
      } else body.toward(u < 0.8 ? keys[2] : way.rest, u < 0.8 ? 26 : 8, dt, u < 0.8 ? steps[2] : way.stand);
    } else if (w.ready || (w.winds && w.family >= AXE)) body.toward(way.blows[0][0], 12, dt, way.steps[0][0]);
    else if (w.winds) body.toward(way.blows[2][0], 8, dt, way.steps[2][0]); // (gathering for the great blow: as far back as it goes)
    else if (u < start) {
      const v = u / start;
      body.gather(keys, v * (2 - v), dt, steps);
    } else if (u < end) {
      const v = (u - start) / (end - start);
      // slow to start, fastest as it lands, and a little too far
      // (what is heavy is slower to start, and does not slow down until it is through)
      body.cut(keys, (w.family === 2 || w.family === AXE) && !fists ? v * v * (2.4 - 1.4 * v) * 1.1 : v * v * (3 - 2 * v) * 1.07, dt, steps);
      cutting = true;
      flash = Math.sin(v * Math.PI);
    } else if (u < late) body.toward(keys[2], 7, dt, steps[2], true);
    else body.settle(way.rest, 8, dt, way.stand);
    if (whirl && w.swing > 0) body.spin = Math.PI * 2 * (round ? THREE.MathUtils.smoothstep(u, start * 0.5, end) : THREE.MathUtils.smoothstep(u, start * 0.4, hit * 1.12));
    if (w.family === 4) {
      body.draw = draw;
      const since = w.swing > 0 ? (u - hit) * w.full : -1;
      drawBow(item, draw, draw > 0, since > 0 ? 0.055 * Math.cos(since * 105) * Math.exp(-since * 13) : 0);
    }
    if (w.family === 5) {
      // never one in the hand and the same one in the air; thrown again before it is back, another gathers there
      const next = w.swing > 0 && u <= hit;
      item.visible &&= next || (!w.away && (!w.swing || w.home));
      item.scale.setScalar(next && w.away ? THREE.MathUtils.smoothstep(u, 0, hit * 0.7) + 0.001 : 1);
    }
    this.model.rotation.y = body.spin;
    this.model.updateWorldMatrix(true, true);
    body.apply();
    w.trail?.update(dt, cutting || body.spin > 0.1 && body.spin < 6.2, !!way.thrusts && !whirl);
    w.glow?.color.copy(w.light).multiplyScalar(1 + 2.2 * flash);
  }
  /** Play an instrument (0–3), or null to stop. */
  perform(kind: number | null, beat = 0, struck = false): void {
    if (kind === null) {
      if (this.tune) this.band?.hide();
      this.tune = null;
    } else this.tune = { kind, beat, struck };
  }
  /** Both hands on these, or null to let go. */
  steer(bars: THREE.Object3D[] | null): void {
    if (this.pose) this.pose.tucked = !!bars;
    this.bars = bars;
  }

  /** Sword away: the arms go back to walking, climbing and hanging. */
  sheathed = false;

  set lotus(on: boolean) {
    if (this.pose) this.pose.lotus = on;
  }
  set rolling(on: boolean) {
    if (this.pose) this.pose.rolling = on;
  }
  wall(height: number, mantle: number): void {
    if (!this.pose) return;
    this.pose.ledge = height;
    this.pose.mantle = mantle;
  }
  impact(x: number, z: number, strength: number): void {
    this.pose?.impact(x, z, strength);
  }
  /** The use of a hill's power, by its dimension (−1: none), `since` seconds in. */
  gesture(deed: number, since: number): void {
    if (this.pose) [this.pose.deed, this.pose.since] = [deed, since];
  }
  set swimming(on: boolean) {
    if (this.pose) this.pose.swimming = on;
  }
  /** The scarf spread out under them, to fly on. */
  set carpet(on: boolean) {
    if (this.sash) this.sash.spread = on;
  }
  set seated(on: boolean) {
    if (this.pose) this.pose.seated = on;
  }
  /** A boot hit the ground on this frame. */
  footfall(out: THREE.Vector3): boolean {
    if (!this.floor || !this.contact || !this.stride.step) return false;
    this.contact.position(this.stride.step, out);
    return true;
  }

  /** Continuously blend by gait and preserve phase through interrupted starts/stops. */
  update(dt: number, speed: number, cast = 0, airborne = false, hanging = false, climbing = false): void {
    const { idle, walk, run } = this.actions;
    const stride = this.stride;
    stride.advance(dt, speed, airborne);
    idle.setEffectiveWeight(1 - stride.travel);
    walk.setEffectiveWeight(stride.travel * (1 - stride.run));
    run.setEffectiveWeight(stride.travel * stride.run);
    walk.timeScale = run.timeScale = 0;
    walk.time = stride.phase * walk.getClip().duration;
    run.time = stride.phase * run.getClip().duration;
    const s = this.sword;
    this.band?.restore();
    this.wield?.body.restore();
    s?.body.restore();
    this.contact?.restore();
    this.pose?.restore();
    this.model.rotation.y = 0;
    this.mixer.update(dt);
    if (this.pose) this.pose.attacking = this.parrying || this.plunge !== null || !!(s?.swing || s?.guard || this.wield?.swing || this.wield?.ready || this.wield?.winds);
    const turn = this.pose?.update(dt, speed, cast, airborne, hanging, climbing) ?? 0;
    this.contact?.apply(this.group, stride, this.floor);
    if (s && !this.sheathed) {
      const u = s.swing > 0 ? 1 - s.swing / s.total : 0;
      if (s.swing > 0 && u < 0.72) s.body.cut(CUTS[s.kind], 1 - (1 - Math.min(1, u * 2.4)) ** 2);
      else s.body.toward(s.guard ? GUARD : REST, s.guard ? 32 : 9, dt);
      s.body.apply();
      s.arc.show(u, s.kind, 2.5, 1.2);
    }
    const feet = airborne || hanging || climbing || this.pose?.seated ? -1 : speed;
    if (this.wield && !this.tune) this.wieldNow(dt, feet);
    if (this.tune || this.bars) this.band ??= new Band(this.group, this.model);
    if (this.tune) {
      if (this.wield) {
        this.wield.drawn = false;
        this.wieldNow(dt, feet);
      }
      this.time += dt;
      this.band!.play(this.tune.kind, this.tune.beat, this.tune.struck, this.time);
    } else if (this.bars) this.band!.steer(this.bars[0].getWorldPosition(this.away), this.bars[1].getWorldPosition(this.aim));
    this.sash?.update(dt, speed, turn);
  }

  /** In the open world the players are twins or triplets: one face, each with their own hair, hat and dyes. */
  become(slot: number): void {
    this.hatted = slot === 1;
    this.setAccent(PLAYER_COLORS[slot]);
    if (this.costume) dressFriend(this.costume, slot);
  }
  setAccent(colour: string): void {
    this.sash?.setAccent(colour);
    // Each co-op player's colour also dyes the costume, so friends are told apart by more than a sash.
    const look = PLAYER_COLORS.indexOf(colour.toLowerCase());
    const g = this.costume && look >= 0 ? dyedWardrobe(look) : undefined;
    if (g && this.costume) this.costume.geometry = g;
  }

  /** World-space position between the eyes (falls back to an estimate before the first frame). */
  getHeadPosition(target = new THREE.Vector3()): THREE.Vector3 {
    if (this.head) {
      this.head.getWorldPosition(this.headWorld);
      target.copy(this.headWorld);
      target.y += 0.09;
      return target;
    }
    return target.set(this.group.position.x, this.group.position.y + 1.92, this.group.position.z);
  }

  private time = 0;
  /** Sūrya form, or not: made when first taken. */
  radiant(on: boolean, dt: number, calm: boolean, flying = false): void {
    if (on && this.costume) this.sun ??= new SunForm(this.group, this.costume, this.height, this.hatted);
    this.sun?.update(on, dt, calm, flying);
  }

  dispose(): void {
    this.sun?.dispose();
    this.band?.dispose();
    for (const w of this.racks.values()) {
      w.trail?.dispose();
      disposeMeshes(w.body.weapon);
    }
    this.sword?.arc.dispose();
    if (this.sword) disposeMeshes(this.sword.blade);
    this.pose?.dispose();
    this.sash?.dispose();
    this.group.removeFromParent();
    this.mixer.stopAllAction();
  }
}
