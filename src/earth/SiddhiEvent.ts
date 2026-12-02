import { ABILITIES, type AbilityId } from '../overworld/OverworldRules';
import { BOONS, type BoonId } from '../overworld/Villagers';

export type SiddhiId = AbilityId | BoonId;
export interface P { x: number; z: number }
export interface SiddhiEvent { siddhi: SiddhiId; at: P; dir?: P; passive?: boolean }
export type Anim = 'hop' | 'spin' | 'sit' | 'run' | 'follow' | 'look' | 'glow' | 'ring' | 'melt' | 'bloom' | 'light' | 'scatter' | 'float' | 'mend';
export interface Reaction {
  anim: Anim;
  line?: string;
  sound?: 'chime' | 'bell' | 'laugh' | 'moo' | 'bark' | 'chirp' | 'splash' | 'hiss';
}

export const ALL_SIDDHIS: SiddhiId[] = [...ABILITIES.map((a) => a.id), ...BOONS.map((b) => b.id)];

const KEYLESS = new Set<string>([...ABILITIES, ...BOONS].filter((s) => s.codes.length === 0).map((s) => s.id));

/** True for siddhis with no key code. Callers decide which passive ids to tick (e.g. 'rainbow' is fired by SPACE under the mango tree, not the ticker). */
export function isPassive(id: SiddhiId): boolean {
  return KEYLESS.has(id);
}
