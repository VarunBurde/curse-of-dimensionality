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
  | 'lightness' // 7D–9D · laghimā: walk on water
  | 'ward' // 0D · Om Ward: a bubble of stillness doubts can't touch
  | 'dash' // 1D · Thread Dash: shoot forward along one straight line
  | 'fold' // 2D · Page Fold: fold the island like paper, step to a walked gate
  | 'farsight' // 4D · Far Sight: see the island from above, like a flatworm seen from 3D
  | 'rewind' // 5D–6D · Rewind: step back to where you were a few seconds ago
  | 'leap' // 7D–9D · Long Leap: gravity turned down, every hop carries far
  | 'seeall' // 10D–11D · Seeing All: every hidden thing shows on the map
  | 'petalwind' // 10D–11D · Petal Wind: petals drift to you
  | 'mauna' // 0D · Mauna: silence that stills every doubt around you
  | 'tummo' // 1D · Tummo: inner fire that melts ice
  | 'kamarupa' // 2D · Kāma-rūpa: take another shape (a bush) and be passed by
  | 'anurmi' // 3D · Anūrmimattva: never hungry, never tired: you walk faster
  | 'bilocate' // 4D · Bilocation: swap places with your second self
  | 'recall' // 5D–6D · Past-life recall: Patra flies to something you haven't found yet
  | 'dive' // 7D–9D · Diving into earth: pass under walls, rocks and trees
  | 'rainbow' // 10D–11D · Rainbow Body: at the end, the body dissolves into light
  | 'touch' // 12D · Divine Touch: a doubt you touch turns into a lotus petal
  | 'samadhi'; // 12D · Samādhi: sit and breathe, and every heart comes back

export type BarrierKind = 'none' | 'sound' | 'pond' | 'hedge' | 'stone' | 'twin' | 'dusk' | 'river';

export interface AbilityInfo {
  id: AbilityId;
  name: string;
  /** The siddhi it is drawn from, and where that siddhi is listed. */
  siddhi: string;
  /** Key label shown in the HUD ('' for a power that is always on). */
  key: string;
  /** Key code(s) as InputManager reports them. */
  codes: string[];
  /** One line, kid language. */
  what: string;
  /** Which stage (shrine) gives it. */
  fromStage: number;
}

/**
 * Two powers for every dimension, each one a siddhi from the old lists: the eight great siddhis
 * and the ten lesser and five minor ones of the Bhāgavata Purāṇa (11.15), and the vibhūtis of
 * Patañjali's Yoga Sūtra, book 3. Order: by dimension, so the HUD shows one column per world.
 */
export const ABILITIES: AbilityInfo[] = [
  { id: 'pulse', name: 'NĀDA PULSE', siddhi: 'Ājñā-apratihatā gati · a command nothing can block (Bhāgavata 11.15)', key: 'SPACE', codes: ['Space'], what: 'Send out a ring of sound. Shadows melt, and sound-seals open.', fromStage: 0 },
  { id: 'ward', name: 'OM WARD', siddhi: 'Aparājaya · never conquered, the root of your name, Ajita (Bhāgavata 11.15)', key: 'B', codes: ['KeyB'], what: 'Hum OM and hold still inside it. For a few seconds no doubt can touch you, and they flee.', fromStage: 0 },
  { id: 'mauna', name: 'MAUNA', siddhi: 'Mauna · teaching in silence, as Ramaṇa Maharṣi did', key: 'U', codes: ['KeyU'], what: 'Go perfectly silent. Every doubt near you forgets what it was doing and hangs still.', fromStage: 0 },
  { id: 'echo', name: 'ECHO', siddhi: 'Dūra-śravaṇa · hearing from afar (Bhāgavata 11.15)', key: 'Q', codes: ['KeyQ'], what: 'Ping like the little worm. Hidden things answer back and show themselves.', fromStage: 1 },
  { id: 'dash', name: 'THREAD DASH', siddhi: 'Manojava · moving as fast as thought (Bhāgavata 11.15)', key: 'SHIFT', codes: ['ShiftLeft', 'ShiftRight'], what: 'On a line there is only “ahead”. Shoot forward along it, fast.', fromStage: 1 },
  { id: 'tummo', name: 'TUMMO', siddhi: 'Tummo · the inner fire of Milarepa (Six Yogas of Nāropa)', key: 'J', codes: ['KeyJ'], what: 'Light the fire below your navel. Ice near you melts away.', fromStage: 1 },
  { id: 'hop', name: 'TRIVIKRAMA’S HOP', siddhi: 'Ākāśa-gamana · stepping into the sky (Yoga Sūtra 3)', key: 'F', codes: ['KeyF'], what: 'Hop up and over a low hedge.', fromStage: 2 },
  { id: 'fold', name: 'PAGE FOLD', siddhi: 'Prāpti · reaching any place at once (one of the eight great siddhis)', key: 'P', codes: ['KeyP'], what: 'Fold the island like a page so two places touch: step to the next gate you have walked (or the tree).', fromStage: 2 },
  { id: 'kamarupa', name: 'KĀMA-RŪPA', siddhi: 'Kāma-rūpa · taking any form you wish (Bhāgavata 11.15)', key: 'L', codes: ['KeyL'], what: 'Become a little bush. Doubts drift right past you. Press again to be yourself.', fromStage: 2 },
  { id: 'size', name: 'TINY · GIANT', siddhi: 'Aṇimā & Mahimā · as small as an atom, as large as a mountain (great siddhis)', key: 'Z / X', codes: ['KeyZ', 'KeyX'], what: 'Go tiny to squeeze through cracks, or giant to shove boulders.', fromStage: 3 },
  { id: 'blink', name: 'W-BLINK', siddhi: 'Antardhāna · vanishing from sight (Yoga Sūtra 3)', key: 'E', codes: ['KeyE'], what: 'Step along W and come back a few steps ahead, even through a wall.', fromStage: 3 },
  { id: 'anurmi', name: 'ANŪRMIMATTVA', siddhi: 'Anūrmimattva · free of hunger, thirst and tiredness (Bhāgavata 11.15)', key: '', codes: [], what: 'You never tire now, like Giri Bala who never ate. You walk a third faster, always.', fromStage: 3 },
  { id: 'twin', name: 'SECOND SELF', siddhi: 'Kāya-vyūha · many bodies at once (Yoga Sūtra 3–4)', key: 'C', codes: ['KeyC'], what: 'Leave another you standing right here. Press again to move them.', fromStage: 4 },
  { id: 'farsight', name: 'FAR SIGHT', siddhi: 'Dūra-darśana · seeing from afar (Bhāgavata 11.15)', key: 'O', codes: ['KeyO'], what: 'Look at the island from a direction above it, the way you once looked down on Flatland.', fromStage: 4 },
  { id: 'bilocate', name: 'BILOCATION', siddhi: 'Being in two places at once, as told of Pranabananda and Neem Karoli Baba', key: 'Y', codes: ['KeyY'], what: 'Swap places with your second self, however far away they stand.', fromStage: 4 },
  { id: 'timefold', name: 'FOLD TIME', siddhi: 'Yathā-saṅkalpa-saṃsiddhi · what you resolve comes true (Bhāgavata 11.15)', key: 'T', codes: ['KeyT'], what: 'Switch between dawn and dusk. Some bridges only exist at dusk.', fromStage: 5 },
  { id: 'rewind', name: 'REWIND', siddhi: 'Trikāla-jñatva · knowing past, present and future (Bhāgavata 11.15; Yoga Sūtra 3)', key: 'R', codes: ['KeyR'], what: 'Time is just another direction. Step back to where you stood a few seconds ago.', fromStage: 5 },
  { id: 'recall', name: 'PAST-LIFE RECALL', siddhi: 'Pubbe-nivāsānussati · remembering former lives (the Buddha’s abhiññā)', key: 'I', codes: ['KeyI'], what: 'Remember something you once knew. Patra flies to the nearest thing you haven’t found yet.', fromStage: 5 },
  { id: 'lightness', name: 'LIGHTNESS', siddhi: 'Laghimā · becoming weightless (one of the eight great siddhis)', key: '', codes: [], what: 'You are light as Gaṅgā’s spray: walk right across water.', fromStage: 6 },
  { id: 'leap', name: 'LONG LEAP', siddhi: 'Udāna-jaya · mastering the upward breath to rise (Yoga Sūtra 3)', key: '', codes: [], what: 'Gravity is just a dial, and you turned it down. Every hop carries you twice as far.', fromStage: 6 },
  { id: 'dive', name: 'EARTH DIVE', siddhi: 'Diving into the earth as into water (the iddhi of the abhiññā)', key: 'K', codes: ['KeyK'], what: 'Sink into the ground for a breath and come up past walls, rocks and trees.', fromStage: 6 },
  { id: 'seeall', name: 'SEEING ALL', siddhi: 'Sūkṣma-vyavahita-viprakṛṣṭa-jñāna · knowing the subtle, the hidden and the far (Yoga Sūtra 3)', key: '', codes: [], what: 'Nothing on the island is hidden from you now. Every casket and memory shows on the map.', fromStage: 7 },
  { id: 'petalwind', name: 'PETAL WIND', siddhi: 'Īśitā · lordship over the elements (one of the eight great siddhis)', key: '', codes: [], what: 'The breath of the worlds carries every nearby petal to your hands.', fromStage: 7 },
  { id: 'rainbow', name: 'RAINBOW BODY', siddhi: 'Jalü · the rainbow body of the Tibetan yogis', key: '', codes: [], what: 'Your body is ready to become light. You’ll see, beneath the tree.', fromStage: 7 },
  { id: 'touch', name: 'DIVINE TOUCH', siddhi: 'The touch that gives samādhi, as told of Neem Karoli Baba', key: '', codes: [], what: 'A doubt that touches you doesn’t hurt you any more. It turns into a lotus petal.', fromStage: 8 },
  { id: 'samadhi', name: 'SAMĀDHI', siddhi: 'Samādhi · the stillness every siddhi was only a step towards (Yoga Sūtra 3)', key: '0', codes: ['Digit0', 'Numpad0'], what: 'Press 0 to sit and breathe, back to the point you started from. While you sit, a heart comes back every breath. Walk to stand up.', fromStage: 8 },
];

/** The secret twelfth gate (12D, F-theory's extra direction). It appears once the tree flowers. */
export const TWELFTH = 8;

/** Hop length in seconds (Long Leap doubles it). */
export function hopSeconds(abilities: Set<AbilityId>): number {
  return abilities.has('leap') ? 1.1 : 0.55;
}

/**
 * Page Fold: the places you can fold to, in order (the tree first, then every walked gate),
 * and which one comes after `from` (-1 = the tree). Returns null if nothing is walked yet.
 */
export function nextFold(from: number, cleared: number): number | null {
  if (cleared <= 0) return null;
  const stops = [-1, ...Array.from({ length: Math.min(cleared, GATE_COUNT) }, (_, i) => i)];
  const at = stops.indexOf(from);
  return stops[(at + 1) % stops.length];
}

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

/**
 * The twelve stages behind the eight gates: the higher worlds share a gate, as they once shared a
 * shrine. Walking a gate plays its stages in order, then brings you back to the island.
 */
export const GATE_STAGES: number[][] = [[0], [1], [2], [3], [4], [5, 6], [7, 8, 9], [10, 11]];

/** Label and title shown on each gate. */
export const GATE_NAMES: { dimTag: string; title: string }[] = [
  { dimTag: '0D', title: 'BINDU · THE SPARK' },
  { dimTag: '1D', title: 'THE THREAD OF ANANTA' },
  { dimTag: '2D', title: 'FLATLAND · THREE STRIDES' },
  { dimTag: '3D', title: 'THE MONOLITH' },
  { dimTag: '4D', title: 'THE TESSERACT' },
  { dimTag: '5D–6D', title: 'BRAHMĀ’S LOOM' },
  { dimTag: '7D–9D', title: 'TRIPATHAGĀ · THE LAW-FOLD' },
  { dimTag: '10D–11D', title: 'THE BREATH' },
];

/** The gate whose world holds this stage. */
export function gateOfStage(stage: number): number {
  const g = GATE_STAGES.findIndex((stages) => stages.includes(stage));
  return g < 0 ? GATE_COUNT - 1 : g;
}

/** Is this the last stage behind its gate (finishing it walks you back to the island)? */
export function endsGate(stage: number): boolean {
  const stages = GATE_STAGES[gateOfStage(stage)];
  return stages[stages.length - 1] === stage;
}

/** Abilities Ajita has after clearing `cleared` shrines (12D's only after the secret gate) (shrines are cleared in order). */
export function abilitiesFor(cleared: number, walkedTwelfth = false): Set<AbilityId> {
  // 12D's powers need the twelfth gate walked AND this run's tree in flower (a new run starts small again)
  return new Set(ABILITIES.filter((a) => (a.fromStage === TWELFTH ? walkedTwelfth && cleared >= GATE_COUNT : a.fromStage < cleared)).map((a) => a.id));
}

/** The dimension label for a power's column. */
export function dimLabel(stage: number, tags: string[]): string {
  return stage === TWELFTH ? '12D' : tags[stage];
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

export function collectPetals(s: ArcadeState, n: number, perHeart = PETALS_PER_HEART): { healed: boolean } {
  s.petals += n;
  s.petalsToHeal += n;
  let healed = false;
  while (s.petalsToHeal >= perHeart) {
    s.petalsToHeal -= perHeart;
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
