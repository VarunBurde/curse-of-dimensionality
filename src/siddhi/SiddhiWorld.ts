import type * as THREE from 'three';
import type { AbilityId } from '../overworld/OverworldRules';
import type { BoonId } from '../overworld/Villagers';

// AudioHooks stays defined in core/types (chambers and the audio engine use it too); the kit re-exports it.
export type { AudioHooks } from '../core/types';

export type BodySize = 'normal' | 'tiny' | 'giant';

/** The hero's body: everything about where it is and what state it's in. */
export interface SiddhiBody {
  pos: THREE.Vector2;
  vel: THREE.Vector2;
  facing: THREE.Vector2;
  knock: THREE.Vector2;
  size: BodySize;
  hopT: number;
  dashT: number;
  diveT: number;
  flyT: number;
  sitting: boolean;
  bushForm: boolean;
  wardT: number;
  videhaT: number;
  dreamT: number;
  farsight: boolean;
  dusk: boolean;
  /** The echo's ring: seconds since it was sent, or -1 when it is not ringing. */
  echoT: number;
  /** The pulse's (and tummo's) ring: seconds since it was sent, or -1 when it is not showing. */
  pulseT: number;
  rainbowT: number;
  twinPos: THREE.Vector2 | null;
  /** Where the hero stood over the last few seconds, oldest first. */
  trail: THREE.Vector2[];
  walkPhase: number;
  runT: number;
  /** No walking input this frame. */
  idle: boolean;
}

export interface FoldStop {
  pos: THREE.Vector2;
  facing?: THREE.Vector2;
  label: string;
  /** Plain-fold stops need distinct tags: fold finds the current stop by its tag. */
  tag?: number;
  /** Landing here is a fresh start (size, flight, dive and the rest are cleared). */
  fresh?: boolean;
}

export interface PowerKeys {
  pressed(id: AbilityId): boolean;
  boonPressed(id: BoonId): boolean;
  hit(code: string): boolean;
}

/** What the kit asks of the world it stands in, and tells it when a power acts on things. */
export interface SiddhiWorld {
  walkable(x: number, z: number, body: SiddhiBody): boolean;
  isWater(x: number, z: number): boolean;
  /**
   * Push `next` out of solid things (walls, trunks, boulders); may shove boulders. Mutates `next`.
   * `ignoreWalls` (W-Blink) lets the hero through walls, but not trunks or boulders.
   */
  collide(prev: THREE.Vector2, next: THREE.Vector2, body: SiddhiBody, radius: number, ignoreWalls?: boolean): void;
  /** Walked into water you can't stand on (hint). `at` is a scratch vector: don't keep it. */
  waterBlocked(at: THREE.Vector2): void;
  /** Extra speed multiplier from the place you stand (e.g. a path). */
  groundSpeed(at: THREE.Vector2): number;
  pulse(at: THREE.Vector2, reach: number): void;
  echo(at: THREE.Vector2, reach: number): void;
  tummo(at: THREE.Vector2): void;
  mauna(at: THREE.Vector2, radius: number): number;
  /** Returns where the ray hit something, or null. */
  fireRay(from: THREE.Vector2, dir: THREE.Vector2, range: number): THREE.Vector2 | null;
  befriendNearest(at: THREE.Vector2, within: number): boolean;
  /** Move the nearest foe to `at`; returns where it stood, or null. */
  swapNearest(at: THREE.Vector2, within: number): THREE.Vector2 | null;
  dropPetal(x: number, z: number): void;
  foldStops(everywhere: boolean): FoldStop[];
  tayyTarget(): THREE.Vector2;
  /** Phowa: leave through the last place folded to (`tag`), or the world's default. */
  travel(tag: number | undefined): void;
  recallTarget(at: THREE.Vector2): { pos: THREE.Vector2; dist: number } | null;
  hurt(): boolean;
  heal(): void;
  grace(seconds: number): void;
  blessedAt(at: THREE.Vector2): boolean;
  /** A guide shows the way to a spot. */
  pointTo(pos: THREE.Vector2): void;
  snapCamera(): void;
}
