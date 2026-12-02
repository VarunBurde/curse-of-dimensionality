import type { Anim, P, Reaction, SiddhiEvent } from './SiddhiEvent';

export type ThingKind =
  | 'tara' | 'child' | 'villager' | 'potter' | 'priest' | 'fisherman'
  | 'cow' | 'goat' | 'dog' | 'bird'
  | 'pot' | 'bell' | 'lamp' | 'boat' | 'ice' | 'boulder' | 'well' | 'kite' | 'flower' | 'tree';

const ANIM_SECONDS = 1.6;

export abstract class EarthThing {
  anim: Anim | null = null;
  animT = 0;
  line: string | null = null;
  following = false;
  /** Set by the world each frame: people may stroll about (only in the dimensions where walking is ordinary). */
  wanders = false;
  /** Where it was put on the map; strolls stay near it. */
  readonly home: P;

  constructor(readonly kind: ThingKind, public pos: P, readonly radius: number) {
    this.home = { x: pos.x, z: pos.z };
  }

  abstract react(e: SiddhiEvent): Reaction | null;

  play(r: Reaction): void {
    this.anim = r.anim;
    this.animT = 0;
    this.line = r.line ?? null;
  }

  update(dt: number): void {
    if (!this.anim) return;
    this.animT += dt;
    if (this.animT > ANIM_SECONDS) this.anim = null;
  }
}
