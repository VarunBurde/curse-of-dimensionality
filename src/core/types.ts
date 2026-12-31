import type { Ear, Rider, Scape } from './world/Soundscape';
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
  /** Nārada narrates while you keep playing (a caption at the side; kept in the Story Book). */
  narrate: (lines: string[]) => void;
  /** …the same, but right now: a reply to something you just did (drops lines still waiting). */
  narrateNow: (lines: string[]) => void;
  /** Nārada asks you to choose (the world waits until you pick). */
  ask: (prompt: string, options: ChoiceOption[]) => void;
  /** A short story moment in Nārada's dialogue box (the world waits until it's read). */
  tell: (lines: string[], onDone?: () => void) => void;
}

export interface ChoiceOption {
  label: string;
  run: () => void;
}

/** What a human-scale stage draws in the side panel: its world seen from one dimension up. */
export interface HigherView {
  /** Panel title, e.g. "THE VIEW FROM 6D". */
  title: string;
  /** Short tag, e.g. "TIME IS A ROAD". */
  tag: string;
  /** One sentence under the picture. */
  caption: string;
}

/**
 * Superpowers, each a gift from a Watcher one dimension up:
 *  - hop   : Trivikrama's Hop: lift out of the paper for a moment and land past any line (2D)
 *  - size  : Hanumān's aṇimā / mahimā: become tiny or giant (3D)
 *  - blink : the W-Blink: step along W and back, appearing anywhere, even inside a sealed box (3D, 4D)
 *  - time  : Kāla's touch: look back and forward along time (given in 5D; it is not what 5D is)
 *  - echo  : the Time Echo: a you from another moment stays behind (6D, as a being)
 *  - branch: step sideways into the world where a choice went the other way (6D)
 *  - fold  : fold every possible world so any two touch (7D)
 *  - matter: create matter from energy, and destroy it back (8D)
 *  - law   : turn the dials of nature: gravity, the bend of space (9D)
 *  - curl  : shrink to see the tiny curled-up dimensions (10D)
 *  - brane : move whole universes along the 11th dimension (11D)
 */
export type PowerId = 'hop' | 'size' | 'blink' | 'time' | 'echo' | 'branch' | 'fold' | 'matter' | 'law' | 'curl' | 'brane';

/** What the ground is made of, for footsteps. */
export type Footing = 'stone' | 'grass' | 'snow' | 'wood' | 'sand';

export interface AudioHooks {
  /** What is heard now, for a clip of the game. */
  recording(): MediaStream | null;
  playPulse: (freq?: number, gain?: number, type?: OscillatorType) => void;
  /** Two exact notes together (for hearing "beats" when they are nearly the same). */
  playTwoTones: (f1: number, f2: number, seconds?: number, gain?: number) => void;
  playLockChime: (lockNum: number) => void;
  playBreakoutRiser: (dimIndex: number) => void;
  playErrorThud: () => void;
  /** A blow landing: 0 a light tap, 1 the heaviest finisher. */
  playFoley?: (name: 'parry' | 'blade' | 'land' | 'druk' | 'crash' | 'ignition', loud?: number) => boolean;
  playImpact: (weight?: number, pitch?: number) => void;
  /** Steel on steel: a clean deflect rings, a block only clacks. */
  playClang: (clean?: boolean) => void;
  /** A blade or a body cutting the air. */
  playWhoosh: (near?: number) => void;
  /** A foot landing: 0 a soft step, 1 a jump's landing. */
  playFootstep: (footing: Footing, weight?: number) => void;
  /** One note of the flute (0), drum (1), vīṇā (2) or conch (3). */
  playInstrument: (kind: number, freq: number, gain?: number) => void;
  /** The motorbike's horn. */
  playHorn(loud?: number): void;
  /** The motorbike's voice: 0 silent, 1 flat out. Called every frame while ridden. */
  setEngine: (power: number, flying?: boolean) => void;
  /** The open world's own sound: the place, the hour, and drums in a fight. Null is silence. Called every frame there. */
  setScape: (scape: Scape | null) => void;
  /** Tag: a game begins; whoever is it may run; you are caught; you caught them; you slipped away; you won; you lost.
   * Each is whole by itself: no other sound need be played with it. */
  playTag?: (kind: 'start' | 'go' | 'caught' | 'got' | 'close' | 'win' | 'lose') => void;
  /** The others' motorbikes and cars, and the air as they go by. Called every frame in the open world: fades by itself when it is not.
   * `ear` is ourselves, `look` the way the camera looks, `all` everyone by slot, `mine` our own slot. */
  hearRiders?: (ear: Ear, look: { readonly x: number; readonly z: number }, all: readonly (Rider | null | undefined)[], mine: number) => void;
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
  /** A saved game: stand where this puzzle begins, not at the door. */
  standAtCheckpoint?(): void;
  resetCurrentLock(): void;
  triggerGhostHint(): string;
  /** Chambers that support the Two-Eyes view return what the creature currently senses. */
  getSenseView?(): SenseView | null;
  /** Where the creature is (Watcher's gaze, and what co-op friends see of you). */
  getFocusPoint?(): THREE.Vector3;
  /** 4D: your position along W (shared with co-op friends). */
  getW?(): number;
  /** 5D: your position along V (shared with co-op friends). */
  getV?(): number;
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
  /** Co-op: should a friend (reporting this W) be drawn as a faint ghost? (6D: another branch) */
  friendIsGhost?(w: number, v?: number): boolean;
  /** Co-op: where to draw a friend who is somewhere you can't see the same way (10D: tiny worlds). */
  placeFriend?(pos: THREE.Vector3, w: number): THREE.Vector3;
  /** Powers that do something in this stage (shown as key chips in the HUD). */
  usablePowers?(): PowerId[];
  /** Human-scale stages: draw this world as seen from one dimension up (the side panel). */
  drawHigherView?(c: CanvasRenderingContext2D, w: number, h: number, t: number): HigherView;
  /** The puzzle now being played is read from that panel: open it without being asked. */
  needsView?(): boolean;
  /** True while the current puzzle fills the sky itself, so the statue there steps aside. */
  clearSky?(): boolean;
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
    shortDesc: 'A point has nowhere to go, but it can feel time. Ring a bell you cannot see with small pushes, take a hum apart into pure notes, and match Nārada’s rhythm to stretch into a line.',
    poeticScript:
      'Before distance, there is only sound. A string you cannot see is singing through you—hold both of its notes, and become its length.',
    lockTitles: [
      'LOCK I · THE DISTANT BELL',
      'LOCK II · THREE NOTES IN ONE SOUND',
      'LOCK III · NĀRADA’S RHYTHM (LISTEN, THEN ANSWER)',
      'LOCK IV · TUNE TO NĀRADA’S NOTE (THE WOBBLE)',
      'LOCK V · MAKE THE SHAKING STOP (OPPOSITE WAVES)',
      'BREAKOUT · TWO NOTES MAKE A LINE (0D → 1D)',
    ],
    controlsHint: '<strong>A / D</strong> Push, or slide your note · <strong>SPACE</strong> Hush, take, tap · <strong>A+D</strong> Stretch into a line',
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
    shortDesc: 'Swim a single line that is secretly part of Ananta’s endless body, read His passing coils as walls that grow, split and vanish, send a push through a row nobody can pass, and swim through the dark by echoes.',
    poeticScript:
      'On a living thread, every barrier seems eternal. Yet walls bloom from nothing, split hollow, and vanish—the line you swim on is Someone breathing.',
    lockTitles: [
      'LOCK I · 2D DISK CROSS-SECTION',
      'LOCK II · INSIDE THE 2D HOLLOW RING',
      'LOCK III · THE PUSH THAT PASSES THROUGH',
      'LOCK IV · SWIM IN THE DARK (ECHOES ONLY)',
      'LOCK V · THE LINE THAT CURLS BACK',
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
    shortDesc: 'A storybook of ten paper pages: guess 3D visitors from their slices, fit shadows, count sides with a one-line eye, earn Trivikrama’s Hop, find the shape that holds the most, and walk onto the back of a one-sided page.',
    poeticScript:
      'Four lines make an eternal prison to a flat worm. When a circle swells from nothing, do not flee—it is a footstep, and it can lift you.',
    lockTitles: [
      'PAGE 1 · WHO’S VISITING FROM 3D?',
      'PAGE 2 · THE DONUT BRIDGE',
      'PAGE 3 · SHADOW DOORS',
      'PAGE 4 · THE FLATLANDER’S EYE',
      'PAGE 5 · ONE STRIDE OVER THE SEALED VAULT',
      'PAGE 6 · DROPS OF GANGĀ (HOP!)',
      'PAGE 7 · THE LONGEST THREAD',
      'PAGE 8 · THE BACKWARDS KEY',
      'PAGE 9 · THE PAGE WITH ONE SIDE',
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
    shortDesc: 'Explore Hanumān’s temple: steer your own shadow to lift a ring, turn one block into three shapes, throw a lamp that keeps falling and always comes home, find the hidden lotus, go tiny and giant and feel how weight outgrows strength, flip a crystal through W, W-Blink into sealed boxes, and raise the only five perfect solids.',
    poeticScript:
      'You tower like a god above a flat worm’s cage—yet six walls hold you. One who grows and shrinks at will is watching. Turn your hand through W, and leap after Him.',
    lockTitles: [
      'LOCK I · THE WORM IN YOUR SHADOW',
      'LOCK II · ONE BLOCK, THREE HOLES',
      'LOCK III · THE LAMP THAT KEEPS FALLING',
      'LOCK IV · THE HIDDEN PICTURE',
      'LOCK V · THE SQUARE–CUBE LAW',
      'LOCK VI · LEFT BECOMES RIGHT THROUGH W',
      'LOCK VII · THE SEALED BOXES (W-BLINK)',
      'LOCK VIII · ONLY FIVE PERFECT SOLIDS',
      'BREAKOUT · HANUMĀN’S LEAP (3D → 4D)',
    ],
    controlsHint: '<strong>WASD</strong> Walk · <strong>C</strong> Your own eyes · <strong>SPACE</strong> Pick up / Place · <strong>Q / E</strong> Turn · <strong>Z / X</strong> Tiny / Giant · <strong>F</strong> W-Blink',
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
    shortDesc: 'Carry a core through shifting W-slices, seal it in all eight cells, take a key from a sealed chest, untie a knot without cutting it, turn a tesseract two ways at once, and open a fifth direction.',
    poeticScript:
      'You turned two ways at once, in planes that share a single point, and every corner went round its own circle. Now each corner is two. There is a direction you have not walked yet. She is on the far side of it.',
    lockTitles: [
      'LOCK I · CONTINUOUS W-SLICE TRAVERSAL',
      'LOCK II · EIGHT WALLS',
      'LOCK III · REACH INTO THE CLOSED CHEST',
      'LOCK IV · UNTIE THE KNOT WITHOUT CUTTING',
      'LOCK V · THE SHADOW OF A TESSERACT',
      'BREAKOUT · THE DOUBLE SPIN (4D → 5D)',
    ],
    controlsHint: '<strong>WASD</strong> Move · <strong>Q / E</strong> Slide W-Axis (−2..+2) · <strong>SPACE</strong> Carry / Shut / Use · <strong>Z / C</strong> Turn through W',
  },
  {
    index: 5,
    id: '5d-time',
    dimTag: '5D',
    title: 'FIVE DIRECTIONS',
    axesLabel: 'X · Y · Z · W · V · FIVE DIRECTIONS',
    accentHex: '#FFB800',
    parSeconds: 360,
    casualMinutes: 15,
    shortDesc: 'Two hidden directions now, W and V. Step round a wall that never ends along W, cross on stones that swell, turn a rod that is longer than it looks, and keep a moon that will not stay.',
    poeticScript:
      'You learned to step round a wall. Here is a wall that goes on for ever that way. Do not push. There is one more direction, and you have been standing in it all along.',
    lockTitles: [
      'LOCK I · THE ROOM 4D COULD NOT OPEN',
      'LOCK II · THE STONES THAT SWELL',
      'LOCK III · THE ROD THAT LOOKS TOO SHORT',
      'LOCK IV · ROUND THE HIDDEN CIRCLE (AN IDEA, NOT PROVEN)',
      'LOCK V · THE MOON THAT WILL NOT STAY',
      'LOCK VI · THE BELL ACROSS TIME',
      'BREAKOUT · A SIXTH DIRECTION (5D → 6D)',
    ],
    controlsHint: '<strong>WASD</strong> Walk · <strong>Q / E</strong> W less / more · <strong>Z / C</strong> V less / more · <strong>SPACE</strong> Use',
  },
  {
    index: 6,
    id: '6d-branches',
    dimTag: '6D',
    title: 'THE OTHER PATH',
    axesLabel: 'SIX NUMBERS · TWO LIVES · 15 PLANES OF TURNING',
    accentHex: '#F59E0B',
    parSeconds: 170,
    casualMinutes: 16,
    shortDesc: 'Two people need three numbers each to say where they are. Together that is six: one point in six dimensions. Move the Ajita who left and the Ajita who stayed as one.',
    poeticScript:
      'You chose, and the other choice did not vanish. One of you took to the road, and one stayed home. Brahmā’s four faces see them both, as a single light.',
    lockTitles: [
      'LOCK I · TWO HOMES, ONE STEP',
      'LOCK II · WHERE, AND HOW FAST',
      'LOCK III · FIFTEEN TURNS',
      'LOCK IV · THE LADDER AND THE CROOKED GATE',
      'LOCK V · THE BUTTERFLY’S WING',
      'BREAKOUT · TWO LIVES, ONE LIGHT (6D → 7D)',
    ],
    controlsHint: '<strong>WASD</strong> Walk / push · <strong>Q / E</strong> Which one / turn · <strong>SPACE</strong> Use / both',
  },
  {
    index: 7,
    id: '7d-fold',
    dimTag: '7D',
    title: 'GAṄGĀ’S FOLD',
    axesLabel: 'SEVEN DIRECTIONS · THE OCTONION CROSS PRODUCT · SIDDHI OF THE FOLD',
    accentHex: '#38BDF8',
    parSeconds: 150,
    casualMinutes: 9,
    shortDesc: 'Fold to the world where the river dried, grow bridges from pairs of pillars, catch the lamp that lies, raise a stair with nothing but brackets, and stand under your own rainbow.',
    poeticScript:
      'Walking from branch to branch is slow. Fold the map, and far places touch. Gaṅgā flows through three worlds at once; follow her.',
    lockTitles: [
      'LOCK I · THE DRY RIVERBED',
      'LOCK II · THE THIRD ARROW',
      'LOCK III · THE LAMP THAT LIES',
      'LOCK IV · ORDER IS NOT ENOUGH',
      'LOCK V · THE RAINBOW BRIDGE',
      'BREAKOUT · NEW BEGINNINGS (7D → 8D)',
    ],
    controlsHint: '<strong>WASD</strong> Walk · <strong>SPACE</strong> Touch / use / fold · <strong>Q / E</strong> Less / more rain · <strong>Z / C</strong> Warmer / colder',
  },
  {
    index: 8,
    id: '8d-matter',
    dimTag: '8D',
    title: 'THE DANCE OF MAKING',
    axesLabel: 'EIGHT DIRECTIONS · E8, 240 TOUCHING BALLS · SIDDHI OF MATTER',
    accentHex: '#FB7185',
    parSeconds: 150,
    casualMinutes: 9,
    shortDesc: 'Turn light into stones and their mirror twins, seed a universe with just the right amount, light a star that lasts, make a planet where oceans can be, and find the one place where a second world fits inside the first.',
    poeticScript:
      'Every universe begins with a measure of matter. Too little, and it stays dark; too much, and it crushes itself. Śiva dances, and worlds are made and unmade.',
    lockTitles: [
      'LOCK I · STONES FROM LIGHT',
      'LOCK II · THE GOLDEN SEED (JUST RIGHT)',
      'LOCK III · LIGHT A STAR',
      'LOCK IV · NOT TOO HOT, NOT TOO COLD (MAKE A PLANET)',
      'LOCK V · THE GAP THAT FITS A SECOND WORLD',
      'BREAKOUT · INTO THE LAWS (8D → 9D)',
    ],
    controlsHint: '<strong>WASD</strong> Walk · <strong>Q / E</strong> Make, more / less · <strong>SPACE</strong> Use',
  },
  {
    index: 9,
    id: '9d-laws',
    dimTag: '9D',
    title: 'THE LAWS OF GAṄGĀ’S FALL',
    axesLabel: 'NINE DIRECTIONS · GRAVITY AS 1/r⁸ · SIDDHI OF LAWS',
    accentHex: '#3B82F6',
    parSeconds: 150,
    casualMinutes: 9,
    shortDesc: 'Find one lamp among 19,683, one direction at a time. Leap like Hanumān, break Gaṅgā’s fall into gentle drops, bend starlight round a dark star, and choose at the slow star whose years to spend.',
    poeticScript:
      'Every world has rules: how hard things fall, how space bends. Here the rules are dials. A river is falling from beyond the universe. Make her fall gently.',
    lockTitles: [
      'LOCK I · LIGHT AS A FEATHER (LOW GRAVITY)',
      'LOCK II · THE CURSE OF DIMENSIONALITY',
      'LOCK III · SOFTEN GAṄGĀ’S FALL',
      'LOCK IV · THE MAGNET LAW',
      'LOCK V · BEND THE LIGHT',
      'LOCK VI · THE SLOW STAR',
      'BREAKOUT · EVERY LAW AT ONCE (9D → 10D)',
    ],
    controlsHint: '<strong>WASD</strong> Walk · <strong>SPACE</strong> Jump / Use · <strong>Q / E</strong> Turn a dial down / up · <strong>Z / C</strong> Aim',
  },
  {
    index: 10,
    id: '10d-lotus',
    dimTag: '10D',
    title: 'THE HIDDEN LOTUS',
    axesLabel: 'TIME + 3 LARGE + 6 CURLED DIRECTIONS (SUPERSTRINGS)',
    accentHex: '#C084FC',
    parSeconds: 150,
    casualMinutes: 9,
    shortDesc: 'Shrink until a rope becomes a tube you can walk around, feel the pull that gives hidden directions away, make a tiny circle sing a big one’s song, and explore a donut world where every edge wraps.',
    poeticScript:
      'A rope looks like a line until you are as small as an ant. Inside every point hide tiny curled dimensions, folded like a lotus bud. Their shape decides what a universe can be.',
    lockTitles: [
      'LOCK I · THE ROPE IS A TUBE (CURLED DIMENSION)',
      'LOCK II · THE PULL THAT GIVES IT AWAY',
      'LOCK III · BIG OR SMALL?',
      'LOCK IV · THE DONUT WORLD (TWO CURLED DIMENSIONS)',
      'LOCK V · THE COSMIC VEENA',
      'BREAKOUT · UP THE LOTUS STEM (10D → 11D)',
    ],
    controlsHint: '<strong>WASD</strong> Walk · <strong>Z</strong> Shrink / grow · <strong>Q / E</strong> Less / more · <strong>SPACE</strong> Use',
  },
  {
    index: 11,
    id: '11d-ocean',
    dimTag: '11D',
    title: 'THE OCEAN OF UNIVERSES',
    axesLabel: 'STRING THEORY’S TEN + ONE INTERVAL BETWEEN BRANES → 0D',
    accentHex: '#FF7AF5',
    parSeconds: 120,
    casualMinutes: 8,
    shortDesc: 'Walk the causal ocean where universes rise like bubbles on Mahā-Viṣṇu’s breath, grow the hidden 11th dimension until a string becomes a road, bring two worlds together to start a big bang, send your light down, remember every world on Ananta’s coil, and go home.',
    poeticScript:
      'Look: every world you crawled through is a bubble on His breath. Two sheets touch, and a universe begins. Now return. The Greatest is waiting inside the smallest point.',
    lockTitles: [
      'LOCK I · THE ELEVENTH DIMENSION GROWS',
      'LOCK II · TWO SHEETS TOUCH (A NEW BIG BANG?)',
      'LOCK III · SEND YOUR LIGHT DOWN',
      'LOCK IV · ANANTA’S COIL (REMEMBER THE CLIMB)',
      'LOCK V · CLOCKS OF OTHER UNIVERSES',
      'FINALE · SMALLER THAN THE SMALLEST (11D → 0D)',
    ],
    controlsHint: '<strong>WASD</strong> Walk · <strong>Q / E</strong> Halve / double · push top / bottom · <strong>SPACE</strong> Use',
  },
];
