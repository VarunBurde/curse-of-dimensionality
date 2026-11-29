/**
 * The overworld's rules, kept free of Three.js so they can be tested.
 *
 * Ajita walks a small island around the Nāga tree. Each of the eight shrine gates opens one
 * dimension (one stage of the game). Clearing a shrine gives him an ability in the overworld,
 * and that ability is exactly what gets him past the barrier around the next shrine:
 * the old Zelda-style "the item from this dungeon opens the way to the next one".
 */

export type AbilityId =
  | 'pulse' // 0D · Nāda: a ring of sound that dissolves Māra's doubts and opens sound-seals
  | 'echo' // 1D · sonar: reveals the hidden stepping-stones
  | 'hop' // 2D · Trivikrama's Hop: over low hedges
  | 'size' // 3D · Hanumān's tiny / giant: through cracks, shove boulders
  | 'blink' // 3D · the W-Blink: step through a wall
  | 'twin' // 4D · Kṛṣṇa's expansion: leave a second self standing somewhere
  | 'timefold' // 5D–6D · Brahmā's time: switch dawn ↔ dusk (the dusk bridge)
  | 'lightness'; // 7D–9D · laghimā: walk on water

export type BarrierKind = 'none' | 'sound' | 'pond' | 'hedge' | 'stone' | 'twin' | 'dusk' | 'river';

export interface AbilityInfo {
  id: AbilityId;
  name: string;
  /** Key label shown in the HUD ('' for a power that is always on). */
  key: string;
  /** Key code(s) as InputManager reports them. */
  codes: string[];
  /** One line, kid language. */
  what: string;
  /** Which stage (shrine) gives it. */
  fromStage: number;
}

export const ABILITIES: AbilityInfo[] = [
  { id: 'pulse', name: 'NĀDA PULSE', key: 'SPACE', codes: ['Space'], what: 'Send out a ring of sound. Shadows melt, and sound-seals open.', fromStage: 0 },
  { id: 'echo', name: 'ECHO', key: 'Q', codes: ['KeyQ'], what: 'Ping like the little worm. Hidden things answer back and show themselves.', fromStage: 1 },
  { id: 'hop', name: 'TRIVIKRAMA’S HOP', key: 'F', codes: ['KeyF'], what: 'Hop up and over a low hedge.', fromStage: 2 },
  { id: 'size', name: 'TINY · GIANT', key: 'Z / X', codes: ['KeyZ', 'KeyX'], what: 'Go tiny to squeeze through cracks, or giant to shove boulders.', fromStage: 3 },
  { id: 'blink', name: 'W-BLINK', key: 'E', codes: ['KeyE'], what: 'Step along W and come back a few steps ahead, even through a wall.', fromStage: 3 },
  { id: 'twin', name: 'SECOND SELF', key: 'C', codes: ['KeyC'], what: 'Leave another you standing right here. Press again to move them.', fromStage: 4 },
  { id: 'timefold', name: 'FOLD TIME', key: 'T', codes: ['KeyT'], what: 'Switch between dawn and dusk. Some bridges only exist at dusk.', fromStage: 5 },
  { id: 'lightness', name: 'LIGHTNESS', key: '', codes: [], what: 'You are light as Gaṅgā’s spray: walk right across water.', fromStage: 6 },
];

/** What blocks the way to each gate, and which ability gets you past it. */
export const GATE_BARRIERS: { kind: BarrierKind; needs: AbilityId | null }[] = [
  { kind: 'none', needs: null },
  { kind: 'sound', needs: 'pulse' },
  { kind: 'pond', needs: 'echo' },
  { kind: 'hedge', needs: 'hop' },
  { kind: 'stone', needs: 'size' }, // tiny through the crack (or W-Blink through the wall)
  { kind: 'twin', needs: 'twin' },
  { kind: 'dusk', needs: 'timefold' },
  { kind: 'river', needs: 'lightness' },
];

export const GATE_COUNT = GATE_BARRIERS.length;

/** Abilities Ajita has after clearing `cleared` shrines (shrines are cleared in order). */
export function abilitiesFor(cleared: number): Set<AbilityId> {
  return new Set(ABILITIES.filter((a) => a.fromStage < cleared).map((a) => a.id));
}

export function abilityInfo(id: AbilityId): AbilityInfo {
  return ABILITIES.find((a) => a.id === id)!;
}

/** Abilities that a shrine gives when it is cleared for the first time. */
export function abilitiesGrantedBy(stage: number): AbilityInfo[] {
  return ABILITIES.filter((a) => a.fromStage === stage);
}

export type GateState = 'cleared' | 'open' | 'sealed';

/**
 * cleared: walked already (you may walk it again)
 * open   : the next shrine of the journey
 * sealed : further along; its barrier needs a power you don't have yet
 */
export function gateState(gate: number, cleared: number): GateState {
  if (gate < cleared) return 'cleared';
  if (gate === cleared) return 'open';
  return 'sealed';
}

/** All eight shrines walked: the Nāga tree blooms and Ajita can sit beneath it. */
export function treeBlooms(cleared: number): boolean {
  return cleared >= GATE_COUNT;
}

// ───────────── Arcade rules ─────────────

export const MAX_HEARTS = 3;
/** Every this-many petals heals one heart. */
export const PETALS_PER_HEART = 12;
/** Seconds of safety after being touched by a doubt. */
export const HURT_GRACE = 1.3;

export interface ArcadeState {
  hearts: number;
  petals: number;
  /** Petals counted towards the next heal. */
  petalsToHeal: number;
  grace: number;
}

export function newArcadeState(): ArcadeState {
  return { hearts: MAX_HEARTS, petals: 0, petalsToHeal: 0, grace: 0 };
}

/** Returns true if the hit landed (no grace left). At 0 hearts Ajita sits and breathes, back at the tree. */
export function takeHit(s: ArcadeState): { landed: boolean; fainted: boolean } {
  if (s.grace > 0) return { landed: false, fainted: false };
  s.hearts = Math.max(0, s.hearts - 1);
  s.grace = HURT_GRACE;
  if (s.hearts === 0) {
    s.hearts = MAX_HEARTS;
    return { landed: true, fainted: true };
  }
  return { landed: true, fainted: false };
}

export function collectPetals(s: ArcadeState, n: number): { healed: boolean } {
  s.petals += n;
  s.petalsToHeal += n;
  let healed = false;
  while (s.petalsToHeal >= PETALS_PER_HEART) {
    s.petalsToHeal -= PETALS_PER_HEART;
    if (s.hearts < MAX_HEARTS) {
      s.hearts += 1;
      healed = true;
    }
  }
  return { healed };
}

/**
 * Pushes a moving circle out of a ring wall (centre, radius R, half-thickness t) so it stays on
 * the side it came from. `gap` (optional) is an angular opening [centre angle, half-width]
 * that the circle may pass through. Returns the corrected distance from the centre, or null
 * if no correction is needed.
 */
export function ringBlock(
  prevDist: number,
  nextDist: number,
  nextAngle: number,
  R: number,
  t: number,
  bodyR: number,
  gap?: [number, number]
): number | null {
  if (gap) {
    let d = nextAngle - gap[0];
    d = Math.atan2(Math.sin(d), Math.cos(d));
    if (Math.abs(d) < gap[1]) return null;
  }
  const inner = R - t - bodyR;
  const outer = R + t + bodyR;
  if (nextDist <= inner || nextDist >= outer) return null;
  return prevDist < R ? inner : outer;
}
