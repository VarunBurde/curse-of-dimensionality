import type * as THREE from 'three';
import type { EarthThing } from '../../EarthThing';
import type { P } from '../../SiddhiEvent';
import type { Dim, Rule } from '../Rule';
import { look0, look1, look2, look3 } from './low';
import { look4, look5, look6, look7, look8, look9, look10, look11 } from './high';

/** How a dimension draws Earth: a pose for every thing and for the static village, plus which camera frames it. */
export interface ThingPose { x: number; y: number; z: number; scale: number; opacity: number; visible: boolean }
/** The village's scale per axis around a pivot (ox, oz); y pivots on the ground. */
export interface StaticPose { sx: number; sy: number; sz: number; ox: number; oz: number; opacity: number }
export type CameraMode = 'follow' | 'side' | 'top' | 'point';

export interface Look {
  readonly dim: Dim;
  readonly camera: CameraMode;
  poseThing(thing: EarthThing, idx: number, hero: P, rule: Rule, now: number, out: ThingPose): void;
  poseStatic(hero: P, rule: Rule, now: number, out: StaticPose): void;
  /** Optional sky/fog tint; return false for the plain daylight sky. */
  tint?(now: number, out: THREE.Color): boolean;
}

/** By dim. */
export const LOOKS: Look[] = [look0, look1, look2, look3, look4, look5, look6, look7, look8, look9, look10, look11];
