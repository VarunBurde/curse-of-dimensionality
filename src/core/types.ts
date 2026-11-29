import * as THREE from 'three';
import type { TeamInfo } from './TeamParts';

export interface StageMetadata {
  index: number;
  id: string;
  dimTag: string;
  title: string;
  axesLabel: string;
  accentHex: string;
  parSeconds: number;
  casualMinutes: number;
  shortDesc: string;
  poeticScript: string;
  /** One title per lock; the last lock is always the breakout into the next dimension. */
  lockTitles: string[];
  controlsHint: string;
}

export interface InputState {
  keys: Set<string>;
  justPressed: Set<string>;
  mouseNDC: THREE.Vector2;
  mouseDown: boolean;
  mouseJustClicked: boolean;
  mouseDelta: THREE.Vector2;
  wheelDelta: number;
}

export interface ChamberUpdateResult {
  lockIndex: number; // 0 .. lockTitles.length − 1 (the last is the breakout)
  completed?: boolean;
  metricText?: string;
  centerPrompt?: string;
  scriptOverride?: string;
  controlsOverride?: string;
  strainLevel?: number; // 0..1 drives chromatic aberration & tension audio
  warpPulse?: number; // 0..1 drives radial space-fold shader
  /** Powers in use right now (lights up their HUD chip, e.g. while you're tiny). */
  activePowers?: PowerId[];
}

export interface ChamberContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** For chambers that need GPU helpers (e.g. prefiltering an HDR environment). */
  renderer: THREE.WebGLRenderer;
  audio: AudioHooks;
  notifyLockSolved: (lockIndex: number) => void;
  notifyCenterToast: (msg: string, duration?: number) => void;
  notifyHintText: (msg: string, duration?: number) => void;
  /** Superpowers the Watchers give (they stay with you for the rest of the journey). */
  hasPower: (id: PowerId) => boolean;
  grantPower: (id: PowerId) => void;
}

/**
 * Superpowers, each a gift from a Watcher one dimension up:
 *  - hop   : Trivikrama's Hop: lift out of the paper for a moment and land past any line (2D)
 *  - size  : Hanumān's aṇimā / mahimā: become tiny or giant (3D)
 *  - blink : the W-Blink: step along W and back, appearing anywhere, even inside a sealed box (3D, 4D)
 */
export type PowerId = 'hop' | 'size' | 'blink';

export interface AudioHooks {
  playPulse: (freq?: number, gain?: number, type?: OscillatorType) => void;
  playLockChime: (lockNum: number) => void;
  playBreakoutRiser: (dimIndex: number) => void;
  playErrorThud: () => void;
  setDimensionAmbience: (dimIndex: number) => void;
  setTensionModulation: (amount: number, wOffset?: number) => void;
}

/**
 * "Two Eyes": what the creature living in this dimension actually senses, shown in a panel
 * under the main view (which is the view from one dimension up). Senses grow with dimension:
 * 1D → sonar (echoes ahead/behind), 2D → one eye (a single line of colour), 3D → two eyes
 * (two pictures whose differences give depth).
 */
interface SenseViewBase {
  /** e.g. "WHAT THE FLATWORM SEES". */
  title: string;
  /** One line explaining how this sense works. */
  caption: string;
  /** Label for the main (higher-dimensional) view above the panel. */
  watcherLabel: string;
}

/** One eye in a flat world: a single line of colours. */
export interface EyeStripView extends SenseViewBase {
  kind: 'strip';
  /** rgb per retina sample, left edge of the field of view first. */
  colors: Float32Array;
  count: number;
}

export interface SonarEcho {
  /** Distance along the line to the surface that reflected the ping. */
  distance: number;
  /** 0..1 how strongly it echoes. */
  strength: number;
  /** CSS colour the panel uses to tint this echo. */
  color: string;
}

/** A creature on a line: it pings and listens for echoes ahead and behind. */
export interface SonarView extends SenseViewBase {
  kind: 'sonar';
  ahead: SonarEcho[];
  behind: SonarEcho[];
  /** Furthest distance the sonar can hear. */
  range: number;
  /** Seconds since the last ping (drives the travelling-wave animation). */
  pingAge: number;
  /** Seconds between pings. */
  pingInterval: number;
}

/** Two eyes in a 3D world: two slightly different pictures. */
export interface StereoView extends SenseViewBase {
  kind: 'stereo';
  scene: THREE.Scene;
  leftEye: THREE.PerspectiveCamera;
  rightEye: THREE.PerspectiveCamera;
  /** Objects to hide while rendering the eyes (e.g. the inside of your own head). */
  hideWhileRendering: THREE.Object3D[];
}

export type SenseView = EyeStripView | SonarView | StereoView;

/**
 * Co-op: one piece of a stage's world that every player shares.
 *  - 'any'  : things players move (donut height, gravity dial, a carried crystal): last change wins
 *  - 'max'  : team progress (charge bars, keys found, plates held): it only ever goes forward
 *  - 'host' : things that move by themselves (a sweeping bead): the host's copy is the truth
 *  - 'lock' : the lock the team is on; moving forward runs the stage's own lock transition
 */
export type SharedValue = number | boolean | number[] | boolean[];
export interface SharedField {
  key: string;
  kind: 'any' | 'max' | 'host' | 'lock';
  get(): SharedValue;
  set(value: SharedValue): void;
}

export interface ChamberController {
  readonly meta: StageMetadata;
  enter(ctx: ChamberContext): void;
  update(dt: number, elapsed: number, input: InputState): ChamberUpdateResult;
  resetCurrentLock(): void;
  triggerGhostHint(): string;
  /** Chambers that support the Two-Eyes view return what the creature currently senses. */
  getSenseView?(): SenseView | null;
  /** Where the creature is (Watcher's gaze, and what co-op friends see of you). */
  getFocusPoint?(): THREE.Vector3;
  /** 4D: your position along W (shared with co-op friends). */
  getW?(): number;
  /** Co-op: the parts of this stage's world that all players share and can change. */
  sharedFields?(): SharedField[];
  /** Co-op: how many players share this world (some team powers only exist with 2+). */
  setTeamSize?(players: number): void;
  /** Co-op: your place in the team (rank 0 = first) and everyone's colour, for puzzles with parts. */
  setTeam?(team: TeamInfo): void;
  /** Co-op: the puzzle you're on gives every player their own part, so nobody's keys are blocked. */
  freeTeamPlay?(): boolean;
  /** Co-op: "YOUR PART: …" for the puzzle you're on (null: show the stage's usual job). */
  teamPart?(): string | null;
  /** Co-op: friends standing in this world, for puzzles that need several players. */
  setCoopFriends?(friends: { x: number; y: number; z: number; w: number; color?: string }[]): void;
  /** Powers that do something in this stage (shown as key chips in the HUD). */
  usablePowers?(): PowerId[];
  /** Realistic chambers (PBR humans, HDR light) get filmic tone mapping + sRGB output. */
  readonly realisticOutput?: boolean;
  dispose(): void;
}

export const STAGE_CATALOG: StageMetadata[] = [
  {
    index: 0,
    id: '0d-singularity',
    dimTag: '0D',
    title: 'BINDU · THE SPARK',
    axesLabel: '• NO SPATIAL AXES · ONLY VIBRATION',
    accentHex: '#FFFFFF',
    parSeconds: 45,
    casualMinutes: 4,
    shortDesc: 'Feel Nārada’s veena string through a point with no size, find the cold and warm tides, and be stretched into a line.',
    poeticScript:
      'Before distance, there is only sound. A string you cannot see is singing through you—hold both of its notes, and become its length.',
    lockTitles: [
      'LOCK I · THE VEENA’S STANDING WAVE',
      'LOCK II · COLD AND WARM TIDES',
      'BREAKOUT · TWO NOTES MAKE A LINE (0D → 1D)',
    ],
    controlsHint: '<strong>SPACE</strong> Harmonic Pulse · <strong>A</strong> Cold Phase (−X) · <strong>D</strong> Warm Phase (+X) · <strong>A+D</strong> Tear 0D → 1D',
  },
  {
    index: 1,
    id: '1d-thread',
    dimTag: '1D',
    title: 'THE THREAD OF ANANTA',
    axesLabel: 'X · LENGTH · BACTERIUM-WORM WITH SONAR',
    accentHex: '#67F5D8',
    parSeconds: 90,
    casualMinutes: 7,
    shortDesc: 'Swim a single line that is secretly part of Ananta’s endless body, and read His passing coils as walls that grow, split and vanish.',
    poeticScript:
      'On a living thread, every barrier seems eternal. Yet walls bloom from nothing, split hollow, and vanish—the line you swim on is Someone breathing.',
    lockTitles: [
      'LOCK I · 2D DISK CROSS-SECTION',
      'LOCK II · INSIDE THE 2D HOLLOW RING',
      'BREAKOUT · EULER BUCKLING (1D → 2D)',
    ],
    controlsHint: '<strong>A / D</strong> Swim on X-Thread · <strong>SPACE</strong> Buckle Impulse · <strong>H</strong> Reveal Unseen 2D Ghost',
  },
  {
    index: 2,
    id: '2d-flatland',
    dimTag: '2D',
    title: 'FLATLAND · THREE STRIDES',
    axesLabel: 'X · Y · PLANARIAN FLATWORM',
    accentHex: '#F5C451',
    parSeconds: 480,
    casualMinutes: 28,
    shortDesc: 'A storybook of ten paper pages: guess 3D visitors from their slices, fit shadows, bounce sunlight, earn Trivikrama’s Hop, build a bridge of boxes, and flip a key through the third dimension.',
    poeticScript:
      'Four lines make an eternal prison to a flat worm. When a circle swells from nothing, do not flee—it is a footstep, and it can lift you.',
    lockTitles: [
      'PAGE 1 · WHO’S VISITING FROM 3D?',
      'PAGE 2 · THE DONUT BRIDGE',
      'PAGE 3 · SHADOW DOORS',
      'PAGE 4 · MIRRORS OF THE SUN',
      'PAGE 5 · ONE STRIDE OVER THE SEALED VAULT',
      'PAGE 6 · DROPS OF GANGĀ (HOP!)',
      'PAGE 7 · PAPER BOXES',
      'PAGE 8 · THE BACKWARDS KEY',
      'PAGE 9 · THREE STRIDES AT ONCE',
      'BREAKOUT · LIFTED BY THE FOOT FROM ABOVE (2D → 3D)',
    ],
    controlsHint: '<strong>WASD</strong> Slither · <strong>Q / E</strong> Move the 3D thing above the page · <strong>SPACE</strong> Pick up / Use · <strong>F</strong> Hop (once you have it) · <strong>H</strong> Hint',
  },
  {
    index: 3,
    id: '3d-monolith',
    dimTag: '3D',
    title: 'THE MONOLITH',
    axesLabel: 'X · Y · Z · HUMAN · WATCHED FROM W',
    accentHex: '#10B981',
    parSeconds: 365,
    casualMinutes: 25,
    shortDesc: 'Explore Hanumān’s temple: lift the flatworm’s ring, turn one block into three shapes, go tiny and giant, find the hidden lotus, play the temple bells, flip a crystal through W, W-Blink into sealed boxes, and bounce Sūrya’s light to the lotus lamp.',
    poeticScript:
      'You tower like a god above a flat worm’s cage—yet six walls hold you. One who grows and shrinks at will is watching. Turn your hand through W, and leap after Him.',
    lockTitles: [
      'LOCK I · HUMAN OVER FLATLAND (+Z LIFT)',
      'LOCK II · ONE BLOCK, THREE HOLES',
      'LOCK III · RĀMA’S RING (TINY & GIANT)',
      'LOCK IV · THE HIDDEN PICTURE',
      'LOCK V · TEMPLE BELLS',
      'LOCK VI · LEFT BECOMES RIGHT THROUGH W',
      'LOCK VII · THE SEALED BOXES (W-BLINK)',
      'LOCK VIII · SŪRYA’S MIRRORS',
      'BREAKOUT · HANUMĀN’S LEAP (3D → 4D)',
    ],
    controlsHint: '<strong>WASD</strong> Walk · <strong>Drag / ← →</strong> Look · <strong>C</strong> Camera · <strong>SPACE</strong> Pick up / Place · <strong>Q / E</strong> Turn · <strong>Z / X</strong> Tiny / Giant · <strong>F</strong> W-Blink',
  },
  {
    index: 4,
    id: '4d-tesseract',
    dimTag: '4D',
    title: 'THE TESSERACT',
    axesLabel: 'X · Y · Z · W · CYAN↔MAGENTA',
    accentHex: '#00F0FF',
    parSeconds: 165,
    casualMinutes: 10,
    shortDesc: 'Carry a core through shifting W-slices, seal it in all eight cells, and learn from Kṛṣṇa how to be in three places at once.',
    poeticScript:
      'Even across four directions, you are still one self in one moment. He was found in every palace at once. Step across the fifth axis, and be more than one.',
    lockTitles: [
      'LOCK I · CONTINUOUS W-SLICE TRAVERSAL',
      'LOCK II · 8-CELL HYPERSPACE CONTAINMENT',
      'BREAKOUT · MANY PLACES AT ONCE (4D → 5D)',
    ],
    controlsHint: '<strong>WASD</strong> Move · <strong>Q / E</strong> Slide W-Axis (−2..+2) · <strong>SPACE</strong> Carry / Seal / Fork 5D Self',
  },
  {
    index: 5,
    id: '5d6d-worldline',
    dimTag: '5D–6D',
    title: 'BRAHMĀ’S LOOM',
    axesLabel: 'X..W · V (BRANCHES) · U (PHASE SPACE)',
    accentHex: '#FFB800',
    parSeconds: 120,
    casualMinutes: 8,
    shortDesc: 'Braid your timelines, fold time the way Brahmā’s world does, and weave in a thread from another universe’s dawn.',
    poeticScript:
      'Every branch of a single tree inherits the flaw of its seed. In Brahmā’s world a song lasts an age—fold bough to bough, then catch a thread from another dawn.',
    lockTitles: [
      'LOCK I · 5D TIMELINE BRAIDING',
      'LOCK II · 6D PHASE-SPACE SHORTCUT',
      'BREAKOUT · A THREAD FROM ANOTHER DAWN (6D → 7D)',
    ],
    controlsHint: '<strong>A / D</strong> Advance Time · <strong>W / S</strong> Switch / Aim Branch · <strong>Q / E</strong> 6D Phase Fold · <strong>SPACE</strong> Fork / Leap',
  },
  {
    index: 6,
    id: '7d9d-lawfold',
    dimTag: '7D–9D',
    title: 'TRIPATHAGĀ · THE LAW-FOLD',
    axesLabel: 'G (GRAVITY) · κ (CURVATURE) · 9D FOLD',
    accentHex: '#3B82F6',
    parSeconds: 120,
    casualMinutes: 7,
    shortDesc: 'Soften Gaṅgā’s fall by tuning gravity, bend her path through Śiva’s coils, and fold three worlds so one river touches all.',
    poeticScript:
      'A river falls from beyond the universe. Lighten her fall, let His coils bend her path—then fold the worlds until one river flows through all three.',
    lockTitles: [
      'LOCK I · LIGHTEN THE FALL (7D GRAVITY)',
      'LOCK II · ŚIVA’S COILS (8D CURVATURE)',
      'BREAKOUT · ONE RIVER, THREE WORLDS (9D → 10D)',
    ],
    controlsHint: '<strong>WASD</strong> Navigate · <strong>Q / E</strong> Gravity Constant G · <strong>Z / C</strong> Space Curvature κ · <strong>HOLD SPACE</strong> 9D Crease',
  },
  {
    index: 7,
    id: '10d11d-ouroboros',
    dimTag: '10D–11D',
    title: 'THE BREATH',
    axesLabel: '10D LOTUS (CALABI-YAU) · 11D CAUSAL OCEAN → 0D',
    accentHex: '#FF7AF5',
    parSeconds: 75,
    casualMinutes: 5,
    shortDesc: 'Open the lotus of hidden dimensions, send your light down to every spark still climbing, and find the Greatest inside the smallest.',
    poeticScript:
      'Look down through eleven veils: every world is a bubble on His breath, resting on the endless coil you once swam. Now return—the Greatest is waiting inside the smallest point.',
    lockTitles: [
      'LOCK I · THE LOTUS OF HIDDEN DIMENSIONS (10D)',
      'LOCK II · SEND YOUR LIGHT DOWN (11D)',
      'FINALE · SMALLER THAN THE SMALLEST (11D → 0D)',
    ],
    controlsHint: '<strong>A / D</strong> Select Mode / Portal · <strong>Q / E</strong> Tune Harmonic · <strong>SPACE</strong> Send Your Light / Return',
  },
];
