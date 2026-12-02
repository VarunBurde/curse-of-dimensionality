import type { EarthThing } from '../EarthThing';
import type { P, SiddhiId } from '../SiddhiEvent';

export type Dim = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;
export interface MoveBody { size: 'normal' | 'tiny' | 'giant'; hopT: number; dashT: number; flyT: number; diveT: number; sitting: boolean; farsight: boolean; speed: number }
export interface RuleCtx { things: readonly EarthThing[]; hero: P; now: number; toast(msg: string): void; fire(id: SiddhiId, at: P, reach: number): void }
export type Relax = 'none' | 'water' | 'solids-slow' | 'all';

export interface Rule {
  readonly dim: Dim; readonly name: string; readonly blurb: string; readonly arriveToast: string;
  enter(things: readonly EarthThing[], hero: P): void;
  filterMove(move: { x: number; z: number }): void;
  relax: Relax;
  allowed(x: number, z: number, body: MoveBody, ctx: RuleCtx): boolean;
  reach(id: SiddhiId, base: number): number;
  reachable(thing: EarthThing, body: MoveBody): boolean;
  hopScale: number; flyScale: number;
  thingsLive(body: MoveBody): boolean;
  rainbowAnywhere: boolean;
  onSiddhi(id: SiddhiId, ctx: RuleCtx, body: MoveBody): void;
  update(dt: number, ctx: RuleCtx, body: MoveBody): void;
  snapHero?(hero: P): void;
}

const noop = (): void => {};

/** The 3D behaviour; spread it into a rule and override what differs. */
export const BASE_RULE: Omit<Rule, 'dim' | 'name' | 'blurb' | 'arriveToast'> = {
  enter: noop,
  filterMove: noop,
  relax: 'none',
  allowed: () => true,
  reach: (_id, base) => base,
  reachable: () => true,
  hopScale: 1,
  flyScale: 1,
  thingsLive: () => true,
  rainbowAnywhere: false,
  onSiddhi: noop,
  update: noop,
};
