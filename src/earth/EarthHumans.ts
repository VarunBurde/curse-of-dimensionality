import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { HumanAssets, HumanGesture, HumanMotion } from '../entities/HumanCharacter';
import type { Anim } from './SiddhiEvent';
import type { Look } from '../core/world/People';
import { dressPerson, dressTraveller, dyedWardrobe, type Face } from '../entities/Traveller';
import { Manner } from '../entities/Manner';
import { WindSash } from '../entities/WindSash';

/**
 * Earth's people as real rigged humans, animated like the 3D stage's: the walk cycle under every stroll,
 * and a body move for every reaction (a nod, a head shake, a samba, a crouch, a run).
 */

export type RigMotion = HumanMotion | HumanGesture;

/** The move a person makes: a reaction's own, or idle / walk / run by how fast they are going. Pure. */
export function motionFor(anim: Anim | null, speed: number): RigMotion {
  switch (anim) {
    case 'hop':
    case 'bloom':
      return 'dance';
    case 'spin':
      return 'headShake';
    case 'sit':
      return 'sneak';
    case 'run':
    case 'scatter':
      return 'run';
    case 'melt':
      return 'sad';
    case 'look':
    case 'glow':
    case 'light':
    case 'ring':
    case 'mend':
      return 'agree';
    case 'follow':
      return speed > 0.3 ? 'walk' : 'agree';
    default:
      return speed > 3.2 ? 'run' : speed > 0.25 ? 'walk' : 'idle';
  }
}

export interface RigLook {
  /** Standing height in metres. */
  height: number;
  /** The traveller's costume in this dye (see Traveller DYES): 0 is Ajita's own. */
  dye: number;
  /** Somebody in particular, instead of the traveller's costume. */
  who?: Look;
  /** Ajita's wind sash, in this colour. */
  sash?: string;
  /** A hat, turban or cap built in metres about the top of the head; worn on the head bone. */
  hat?: THREE.Object3D;
}

const MICHELLE_HEIGHT = 1.68;
const FADE = 0.22;
/** The head bone sits near the base of the skull; a hat goes this far above it. */
const HAT_LIFT = 0.16;

export class RiggedPerson {
  readonly group = new THREE.Group();
  readonly materials: THREE.MeshStandardMaterial[] = [];
  private mixer: THREE.AnimationMixer;
  private actions: Record<RigMotion, THREE.AnimationAction>;
  private sash?: WindSash;
  current: RigMotion = 'idle';
  private face?: Face;
  private manner?: Manner;
  private age = 0;
  /** In the middle of a sentence. */
  speaking = false;

  constructor(assets: HumanAssets, look: RigLook, phase = 0) {
    const body = SkeletonUtils.clone(assets.template);
    body.scale.setScalar(look.height / MICHELLE_HEIGHT);
    this.group.add(body);
    let head: THREE.Object3D | null = null;
    if (look.who) this.face = dressPerson(body, look.who);
    this.age = phase;
    const costume = look.who ? undefined : dressTraveller(body);
    if (costume) costume.geometry = dyedWardrobe(look.dye) ?? costume.geometry;
    body.updateMatrixWorld(true);
    body.traverse((o) => {
      if (o.name === 'mixamorigHead') head = o;
      const mesh = o as THREE.SkinnedMesh;
      if (!mesh.isSkinnedMesh) return;
      mesh.castShadow = true;
      // The exported bind pose uses a different scale from the animated
      // character. Convert a generous full-gesture bound once, in rig space.
      // Three then culls the camera and shadow passes independently.
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, look.height * .5, 0), look.height * 1.4)
        .applyMatrix4(mesh.matrixWorld.clone().invert());
      mesh.frustumCulled = true;
      const shared = mesh.material as THREE.MeshStandardMaterial,
        mat = shared.clone(); // its own, so it can fade with its look
      mat.onBeforeCompile = shared.onBeforeCompile; // (a clone leaves its patterns behind)
      mesh.material = mat;
      this.materials.push(mat);
    });
    const neck = body.getObjectByName('mixamorigNeck');
    if (look.sash && neck) {
      this.sash = new WindSash(this.group, neck, look.height);
      this.sash.setAccent(look.sash);
    }
    if (look.hat && head) {
      // undo the bone's own scale, so the hat is built at Michelle's size and grows with the body
      this.group.updateMatrixWorld(true);
      const s = (head as THREE.Object3D).getWorldScale(new THREE.Vector3()).y / (look.height / MICHELLE_HEIGHT);
      look.hat.scale.setScalar(1 / s);
      look.hat.position.set(0, HAT_LIFT / s, 0);
      (head as THREE.Object3D).add(look.hat);
    }

    // a child's head is large for the body
    if (look.who && look.height < 1.36) body.getObjectByName('mixamorigHead')?.scale.multiplyScalar(1.2);
    if (look.who) this.manner = new Manner(this.group, body, look.who.has, look.height / MICHELLE_HEIGHT, phase, look.who.wear === 'sari' || look.who.wear === 'robe');
    this.mixer = new THREE.AnimationMixer(body);
    const all = { ...assets.clips, ...assets.gestures };
    this.actions = {} as Record<RigMotion, THREE.AnimationAction>;
    for (const k of Object.keys(all) as RigMotion[]) {
      const a = this.mixer.clipAction(all[k]);
      a.enabled = true;
      a.setEffectiveWeight(0);
      a.play();
      a.time = (phase * 0.37) % Math.max(0.01, all[k].duration); // so a crowd never moves in step
      this.actions[k] = a;
    }
    this.actions.idle.setEffectiveWeight(1);
  }

  /** How far off the traveller is, for a greeting. */
  notice(far: number): void {
    this.manner?.notice(far);
  }
  /** Cross-fade to a move (no-op when it is already playing). */
  play(m: RigMotion): void {
    if (m === this.current) return;
    const from = this.actions[this.current];
    const to = this.actions[m];
    to.reset();
    to.setEffectiveWeight(1);
    to.crossFadeFrom(from, FADE, true);
    to.play();
    this.current = m;
  }

  /** @param speed ground speed, so feet keep pace with the ground. */
  update(dt: number, speed: number, articulation?: number): void {
    if (this.current === 'walk') this.actions.walk.timeScale = THREE.MathUtils.clamp(speed / 1.6, 0.6, 1.5);
    if (this.current === 'run') this.actions.run.timeScale = THREE.MathUtils.clamp(speed / 5, 0.7, 1.4);
    this.manner?.restore();
    this.mixer.update(dt);
    this.manner?.update(dt, this.speaking, this.current === 'walk');
    if (this.face) {
      const t = (this.age += dt),
        lid = this.face.mesh.morphTargetInfluences;
      if (lid?.length) lid[0] = Math.max(0, 1 - Math.abs((t % 3.7) - 0.09) / 0.09);
      // Follow the recorded line. Keep a silent performance for subtitles.
      this.face.speak(this.speaking ? articulation ?? Math.abs(Math.sin(t * 10.5)) * (0.45 + 0.55 * Math.abs(Math.sin(t * 3.1))) * +(Math.sin(t * 1.7) > -0.85) : 0);
    }
    this.sash?.update(dt, speed);
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
    this.group.traverse((o) => o instanceof THREE.SkinnedMesh && o.skeleton.dispose());
    for (const m of this.materials) m.dispose();
    this.sash?.dispose();
  }
}
