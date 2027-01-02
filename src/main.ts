import './style.css';
import './ascent.css';
import * as THREE from 'three';
import { readDare } from './core/world/Dare';
import { readHunt } from './core/world/Hunt';
import { buildUnseen, seen } from './render/Unseen';
import { asDialog } from './ui/Dialog';
import './render/HeightFog';
import { ChamberContext, ChamberController, InputState, SenseView, STAGE_CATALOG, StereoView } from './core/types';
import { StageDirector } from './core/StageDirector';
import { InputManager } from './core/InputManager';
import { ProgressStore, getBrowserStorage } from './core/ProgressStore';
import { Horizon } from './render/Landscape';
import { PostPipeline, lens } from './render/PostPipeline';
import { keyName, keyTable } from './core/Bindings';
import { AudioEngine } from './audio/AudioEngine';
import { BellRoads } from './roads/BellRoads';
import { DuelArena } from './roads/DuelArena';
import { ExpeditionRun } from './roads/ExpeditionRun';
import { StoryRun } from './roads/StoryRun';
import { TALES } from './core/story/Tale';
import { worldFor } from './core/expedition/Worlds';
import { mission } from './roads/RoadHUD';
import { ROADS } from './core/roads/Atlas';
import { ShadowTrials } from './ui/trials/ShadowTrials';
import { Letters } from './ui/Letters';
import { Incarnations } from './ui/Incarnations';
import { FrontMenu } from './ui/FrontMenu';
import { preloadHumanAssets } from './entities/HumanCharacter';
import { LearnedHints } from './ui/LearnedHints';
import { CHAPTERS } from './core/Chapters';
import { GameHUD } from './ui/GameHUD';
import { CartesianObserver } from './ui/CartesianObserver';
import { BeingEyePanel } from './ui/BeingEyePanel';
import { CreatureCard } from './ui/CreatureCard';
import { getStageStory } from './core/characters';
import { dimensionInfo } from './core/DimensionGuide';
import { CelestialWatcher, WatcherVariant } from './entities/CelestialWatcher';
import { CelestialStatue, StatueId, StatueOptions } from './entities/CelestialStatue';
import { CoopSession, PLAYER_COLORS, Rejoin, StageCommand, keepHostedRoom, normaliseRoomCode, takeHostedRoom } from './net/CoopSession';
import { blockedKeys, jobInfo, jobsFor } from './core/Roles';
import { POWERS, PowerSet } from './core/Powers';
import { SOLO } from './core/TeamParts';
import { PowerCard } from './ui/PowerCard';
import { CoopCompanions } from './net/CoopCompanions';
import { SharedPatch, SharedVersions, SharedWorld } from './net/SharedWorld';
import { CoopLobby } from './ui/CoopLobby';
import { GuideDialog, GuideOption } from './ui/GuideDialog';
import { NarrationBar } from './ui/NarrationBar';
import { StoryBook } from './ui/StoryBook';
import { PadInput, padGlyph } from './core/PadInput';
import { TouchControls, isTouchDevice } from './ui/TouchControls';
import { Settings } from './ui/Settings';
import { Juice } from './ui/Juice';
import { youAre, goalFor } from './core/Goals';
import { stageMeta } from './core/StageMeta';
import { STAGE_SIDDHI_COUNT, StageSiddhiStore, siddhisEarned } from './core/StageSiddhis';
import { StageForm, defaultForm, hasBeingForm, hasHumanForm, preferredForm, rememberForm, setActiveForm, formFor } from './core/Form';
import { lockIntro } from './core/LockStory';
import { Overworld } from './overworld/Overworld';
import { Earth } from './earth/Earth';
import { lightsLit, WorldRun } from './world/WorldRun';
import { isEarthUnlocked, unlockEarth } from './earth/EarthUnlock';
import { levelOf, nextPart, objectives, partsOf, storyInto, type Level, type Part } from './core/Campaign';
import { Objectives } from './ui/Objectives';
import { Sadhana, punyaEarned } from './core/Sadhana';
import { CampaignPanel } from './ui/CampaignPanel';
import { SaveSlots } from './core/SaveSlots';
import { SadhanaPanel } from './ui/SadhanaPanel';
import { ChapterEnd } from './ui/ChapterEnd';
import { RANKS } from './core/roads/Style';
import type { SiddhiId } from './earth/SiddhiEvent';
import { ABILITIES, GATE_COUNT, GATE_STAGES, abilitiesFor, abilitiesGrantedBy, endsGate, gateOfStage } from './overworld/OverworldRules';
import { BOONS } from './overworld/Villagers';
import { codexPages } from './overworld/Codex';
import {
  FINALE_LINES,
  GUIDE_NAME,
  PROLOGUE_LINES,
  RAINBOW_FINALE,
  RETURN_LINES,
  TWELFTH_FINALE,
  WAY_LINES,
  WELCOME_BACK,
} from './overworld/GuideScript';

/** The Watcher standing in each stage's sky, in its cosmic form (null: no suitable sculpture, e.g. Nārada). */
const SKY_STATUES: (({ id: StatueId } & StatueOptions) | null)[] = [
  null,
  { id: 'ananta', glow: 0x8ff5d6 },
  { id: 'vishnu', glow: 0x9cc4ff },
  { id: 'hanuman', glow: 0xffb35a, breathe: true },
  { id: 'krishna', glow: 0x8fb6ff, selfLight: 1.6 }, // dark bronze: let it glow
  { id: 'brahma', glow: 0xffd27a, selfLight: 0.3 }, // bright gilt: keep it calm
  { id: 'brahma', glow: 0xffd27a, selfLight: 0.3 },
  { id: 'vishnu', glow: 0x9be7ff }, // Gaṅgā flows from Viṣṇu's foot (Viṣṇupadī)
  { id: 'shiva', glow: 0xffb27a },
  { id: 'shiva', glow: 0xbfe3ff },
  { id: 'vishnu', glow: 0x9cc4ff },
  { id: 'vishnu', glow: 0x9cc4ff, companion: 'ananta' },
];

/** Co-op quick messages (keys 1–4, or the buttons by the co-op bar). */
const EMOTES = ['👋 Hi!', '👉 Over here!', '🆘 Help!', '🎉 Yay!', '✋ Wait', '👍 Yes', '👎 No', '👀 Look there', '📷 Photo! Stand with me'];

/** After this long on one puzzle, Nārada offers to help you past it (G). */
const HELP_PAST_AFTER_SECONDS = 300;

/** Which divine Watcher looms over each stage (one dimension up). */
const SKY_WATCHERS: WatcherVariant[] = [
  'narada', 'ananta', 'trivikrama', 'hanuman', 'krishna', 'brahma',
  'brahma', 'shiva', 'shiva', 'shiva', 'mahavishnu', 'mahavishnu',
];
const SHOW_PAINTED_SKY_GODS = false;
/** Where each cosmic form stands, as seen from the stage's opening camera: [ndcX, ndcY, distance, screen height]. */
/**
 * From 4D up (and for a human visiting 0D–2D) the Watcher towers behind the world: screen x, y,
 * distance, share of the view's height. Inside the camera's reach and the human worlds' sky dome
 * (radius 160); Earth hangs in front of it, at 115.
 */
const COLOSSAL_PLACEMENT: [number, number, number, number] = [0.05, 0.42, 150, 1.0];
/** Daylit human worlds: rising just in front of their ring of mountains. */
const COLOSSAL_DAY_PLACEMENT: [number, number, number, number] = [0.12, 0.7, 88, 1.0];
/** A being's world: a dimmer presence off to the right, so the puzzle in front reads clearly. */
const COLOSSAL_BEING_PLACEMENT: [number, number, number, number] = [0.6, 0.42, 150, 0.72];
/** From 4D up the sky also shows Earth (home): smaller and faster each stage. */
/** Set across the reload that follows a change of save slot. */
const AUTOPLAY = 'ajita.autoplay';
const REJOINING = 'Connection to the host lost. Trying to get back in…';
const FIRST_EARTH_STAGE = 4;
/** Human-form worlds dark enough to see Earth in (the others are daylight on Earth itself). */
const EARTH_IN_HUMAN_WORLDS = new Set([8, 10, 11]);
/** 4D … 11D: how much of the view Earth fills, and how long a day back home lasts (seconds). */
const EARTH_SIZE = [0.26, 0.22, 0.18, 0.15, 0.12, 0.1, 0.075, 0.055];
const EARTH_DAY_SECONDS = [40, 20, 10, 6, 3.5, 2, 1.2, 0.8];
/** 0D–3D (the creature worlds): where each Watcher stands in the sky. */
const SKY_PLACEMENT: [number, number, number, number][] = [
  [0.5, 0.08, 60, 1.0],
  [0.59, 0.18, 60, 0.6],
  // Flatland: towering over the far edge of the desk (orbit lower to see all of Him)
  [0.74, 0.36, 36, 0.36],
  [0.45, 0.25, 75, 0.95],
  [0.52, 0.12, 70, 0.95],
  // The human-scale worlds: far beyond the horizon, above the land
  [0.3, 0.66, 140, 0.4],
  [0.3, 0.66, 140, 0.4],
  [0.3, 0.66, 140, 0.4],
  [0.3, 0.66, 140, 0.4],
  [0.3, 0.66, 140, 0.4],
  [0.3, 0.66, 140, 0.4],
  [0.3, 0.66, 140, 0.42],
];

import { Chamber0D_Singularity } from './chambers/Chamber0D_Singularity';
import { Chamber1D_Thread } from './chambers/Chamber1D_Thread';
import { Chamber2D_Flatland } from './chambers/Chamber2D_Flatland';
import { Chamber3D_Monolith } from './chambers/Chamber3D_Monolith';
import { Chamber4D_Tesseract } from './chambers/Chamber4D_Tesseract';
import { Chamber5D_Five } from './chambers/Chamber5D_Five';
import { Chamber6D_Branches } from './chambers/Chamber6D_Branches';
import { Chamber7D_Fold } from './chambers/Chamber7D_Fold';
import { Chamber8D_Matter } from './chambers/Chamber8D_Matter';
import { Chamber9D_Laws } from './chambers/Chamber9D_Laws';
import { Chamber10D_Lotus } from './chambers/Chamber10D_Lotus';
import { Chamber11D_Ocean } from './chambers/Chamber11D_Ocean';
import { Being5D_Whole } from './chambers/being/Being5D_Whole';
import { Human0D_Bells } from './chambers/human/forms/Human0D_Bells';
import { Human1D_Tightrope } from './chambers/human/forms/Human1D_Tightrope';
import { Human2D_ShadowTheatre } from './chambers/human/forms/Human2D_ShadowTheatre';
import { Human4D_TempleOfW } from './chambers/human/forms/Human4D_TempleOfW';
import { EarthFromSpace } from './entities/EarthFromSpace';
import { KAKUDMI_LINES, metTara, resetTara, taraAt, taraHome } from './core/TaraStory';
import { TaraMeeting } from './ui/TaraMeeting';
import { Being6D_Tree } from './chambers/being/Being6D_Tree';
import { Being7D_Plane } from './chambers/being/Being7D_Plane';
import { Being8D_Graft } from './chambers/being/Being8D_Graft';
import { Being9D_LawFold } from './chambers/being/Being9D_LawFold';
import { Being10D_Lotus } from './chambers/being/Being10D_Lotus';
import { Being11D_Breath } from './chambers/being/Being11D_Breath';
import { BeingStage } from './chambers/being/BeingStage';

/** 5D–11D played as a being of that dimension (the original being chambers, one per dimension). */
const BEING_MAKERS: Record<number, () => ChamberController> = {
  5: () => new Being5D_Whole(),
  6: () => new Being6D_Tree(),
  7: () => new Being7D_Plane(),
  8: () => new Being8D_Graft(),
  9: () => new Being9D_LawFold(),
  10: () => new Being10D_Lotus(),
  11: () => new Being11D_Breath(),
};

/** 0D, 1D, 2D, 4D played as a human visiting that world (the originals are the creatures). */
const HUMAN_MAKERS: Record<number, () => ChamberController> = {
  0: () => new Human0D_Bells(),
  1: () => new Human1D_Tightrope(),
  2: () => new Human2D_ShadowTheatre(),
  4: () => new Human4D_TempleOfW(),
};

/** Can this stage be played in its other form (being from 5D, human below)? */
function formAvailable(stageIndex: number): boolean {
  return hasBeingForm(stageIndex) ? !!BEING_MAKERS[stageIndex] : hasHumanForm(stageIndex) && !!HUMAN_MAKERS[stageIndex];
}

/** Is this a being-form stage? (A plain boolean, so it doesn't narrow the chamber's type.) */
function isBeingStage(chamber: ChamberController): boolean {
  return chamber instanceof BeingStage;
}

/** The shared world's id: the same stage in its other form is a different world. */
function worldKey(stageIndex: number, form: StageForm): number {
  return form !== defaultForm(stageIndex) ? 100 + stageIndex : stageIndex;
}

function createChamber(stageIndex: number, form: StageForm = defaultForm(stageIndex)): ChamberController {
  if (form === 'being' && BEING_MAKERS[stageIndex]) return BEING_MAKERS[stageIndex]();
  if (form === 'human' && HUMAN_MAKERS[stageIndex]) return HUMAN_MAKERS[stageIndex]();
  const makers: (() => ChamberController)[] = [
    () => new Chamber0D_Singularity(),
    () => new Chamber1D_Thread(),
    () => new Chamber2D_Flatland(),
    () => new Chamber3D_Monolith(),
    () => new Chamber4D_Tesseract(),
    () => new Chamber5D_Five(),
    () => new Chamber6D_Branches(),
    () => new Chamber7D_Fold(),
    () => new Chamber8D_Matter(),
    () => new Chamber9D_Laws(),
    () => new Chamber10D_Lotus(),
    () => new Chamber11D_Ocean(),
  ];
  return makers[Math.max(0, Math.min(makers.length - 1, stageIndex))]();
}

class CurseOfDimensionalityApp {
  private canvas: HTMLCanvasElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private post: PostPipeline;
  private horizon: Horizon | null = null;
  private audio: AudioEngine;
  private input: InputManager;
  private director: StageDirector;
  private progress: ProgressStore;
  private hud: GameHUD;
  private cartesian: CartesianObserver;
  private eyePanel = new BeingEyePanel();
  private senseView: SenseView | null = null;
  private creatureCard: CreatureCard;
  /** Nārada's breakout line shown on the open card (kept when the card is redrawn for a new form). */
  private cardBreakoutLine: string | undefined;
  private powers = new PowerSet();
  private powerCard: PowerCard;
  /** Set when the creature card closes so that frame's input never reaches the puzzle. */
  private swallowInputFrame = false;
  /** The giant Watcher looming in the corner of the sky. */
  private skyWatcher: CelestialWatcher | null = null;
  private skyStatue: CelestialStatue | null = null;
  /** Where you stood when the statue was put in the sky: it keeps its distance as you walk on. */
  private statueFrom = new THREE.Vector3();
  private statueShift = new THREE.Vector3();
  private puzzleView = false;
  /** HOME, seen from space (4D up). */
  private earth: EarthFromSpace | null = null;
  // ---- Co-op (up to 3 players, peer to peer) ----
  private coop: CoopSession | null = null;
  private companions: CoopCompanions;
  private lobby: CoopLobby;
  private lastRosterRender = 0;
  // ---- Co-op jobs: one power per player, so the team depends on each other ----
  private teamSize = 1;
  private blockedKeys = new Set<string>();
  /** Player id → titles of the jobs they hold this stage. */
  private teamJobs = new Map<string, { name: string; jobs: number[] }>();
  private lastBlockedNote = 0;
  private jobChip = document.getElementById('job-chip')!;
  private lastJobHtml = '';
  /** The stage I've personally broken out of and am waiting at (co-op), or −1. */
  private myReadyStage = -1;
  private lastWaitToast = 0;
  /** The shared world of the current stage (same donut, same dials, same locks for everyone). */
  private sharedWorld = new SharedWorld();
  private remotePatches: { stage: number; patch: SharedPatch; fromHost: boolean; versions?: SharedVersions }[] = [];
  private lastFullSnapshot = 0;
  /** Guests run the world on the host's clock, so self-moving things move in step. */
  private clockOffset = 0;
  /** Guest: when we first noticed being on a different stage from the host. */
  private outOfSyncSince = 0;
  /** Do not share a guest's previous solo game with a room they just joined. */
  private awaitingHost = false;
  private joinTimer: number | undefined;
  private rejoin = new Rejoin();
  private cartesianBtnEl: HTMLElement | null;
  private povBtnEl: HTMLElement | null;
  private lastPovLabel = '';
  /** The player's own Cartesian on/off choice for stages without a Two-Eyes view. */
  private cartesianPreferred = false;
  /** …and for the human-scale worlds' "view from one dimension up" (V to toggle). */
  private higherViewPreferred = false;

  private activeChamber: ChamberController | null = null;
  private stageSiddhis = new StageSiddhiStore(getBrowserStorage());
  /** "stage:lock:completed" the siddhis were last given for (so they're only counted on a change). */
  private siddhiKey = '';
  // ---- The journey (solo): the island hub between gates, and Patra the guide ----
  private overworld: Overworld | null = null;
  /** Post-game Earth (not the EarthFromSpace backdrop in `this.earth`). */
  private earthWorld: Earth | null = null;
  /** Gates walked, in order, on this journey. */
  private cleared = 0;
  /** Solo journey: finishing a gate's last stage returns to the island instead of going straight on. */
  private journeyMode = false;
  /** Nārada: answers questions (G), tells story moments, and asks you to choose. */
  private guide: GuideDialog;
  /** Nārada's running narration while you play (kept for the Story Book). */
  private narration: NarrationBar;
  /** How loud people speak in the open world. */
  private spoken = 1;
  /** B: what this dimension means, your powers, the Watcher, the story so far. */
  private book: StoryBook;
  private letters: Letters;
  private trials: ShadowTrials;
  private roads: BellRoads;
  private duel: DuelArena;
  private expedition: ExpeditionRun;
  private story: StoryRun;
  private world: WorldRun;
  private get onRoad(): boolean {
    return this.roads.active || this.duel.active || this.expedition.active || this.story.active || this.world.active;
  }
  private trialsVisited = false;
  private front = new FrontMenu();
  private hints = new LearnedHints();
  private mission = new Objectives();
  private sadhana = new Sadhana(getBrowserStorage());
  private slots = new SaveSlots(getBrowserStorage());
  private chapterEnd = new ChapterEnd(() => this.sadhanaPanel.open());
  private campaignPanel = new CampaignPanel(this.slots, {
    onContinue: () => {
      this.campaignPanel.close();
      this.continueJourney();
    },
    onSlot: (slot, fresh) => this.useSlot(slot, fresh),
  });
  /** A saved chamber is being brought to its puzzle: no fanfares, and nothing to save. */
  private restoring = false;
  /** Seconds played and not yet added to the save. */
  private played = 0;
  private sadhanaPanel = new SadhanaPanel(this.sadhana, () => this.punya(), () => this.audio.playLockChime(3));
  private portraits = new Incarnations();
  private reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  private menu = document.getElementById('pause-menu')!;
  private menuOpen = false;
  private attractMode = true;
  /** The puzzle Nārada last offered to help with ("stage:lock"). */
  private helpOfferedFor = '';
  /** ⚙ Comfort and reading: bigger text, calm visuals, read aloud. */
  private settings!: Settings;
  private taraMeeting!: TaraMeeting;
  /** Phones and tablets: a joystick, the stage's buttons, and drag-to-look. */
  private touch: TouchControls | null = null;
  private pad = new PadInput(
    (dx, dy) => this.input.look(dx, dy),
    () => this.hud.showToast('CONTROLLER READY · A ACT · START MENU', 2.5)
  );
  private lastTime = performance.now();
  private elapsed = 0;
  private transitionWarp = 0;
  /** Fades between worlds, stage-clear banners, siddhi cards. */
  private juice = new Juice();
  /** R twice to reset a puzzle (one stray key press shouldn't wipe your progress). */
  private resetArmedUntil = 0;

  constructor() {
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x030306);

    this.camera = new THREE.PerspectiveCamera(
      55,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      200
    );
    this.camera.position.set(0, 0, 8);

    this.post = new PostPipeline(this.canvas, this.scene, this.camera);
    this.audio = new AudioEngine();
    this.front.onSound = (press) => {
      // Browsers let audio start only after the page has had a click or key press.
      if (navigator.userActivation?.hasBeenActive ?? press) this.audio.unlock();
      if (press) this.audio.playPulse(660, 0.06, 'triangle');
      else this.audio.playPulse(1320, 0.014, 'sine');
    };
    this.input = new InputManager(this.canvas);
    this.director = new StageDirector(180);
    this.progress = new ProgressStore(getBrowserStorage(), STAGE_CATALOG.length);
    this.letters = new Letters(this.audio, () => {
      this.swallowInputFrame = true;
      if (!this.hud.isMapOpen()) this.letters.refresh(this.director.getCurrentStageIndex());
    });
    this.trials = new ShadowTrials(this.audio, () => {
      this.swallowInputFrame = true;
      this.hud.setAudioMuted(this.audio.isMuted());
    });
    document.getElementById('btn-trials')!.addEventListener('click', () => this.trials.openAtlas());
    this.creatureCard = new CreatureCard(
      () => this.beginStageFromCard(),
      (form) => this.chooseForm(form),
      () => this.book.open('shadows'),
      () => this.playTrials()
    );
    this.powerCard = new PowerCard(() => this.closePowerCard());
    this.cartesian = new CartesianObserver();
    this.cartesianBtnEl = document.getElementById('btn-cartesian');
    this.cartesianBtnEl?.addEventListener('click', () => this.toggleCartesian());
    this.povBtnEl = document.getElementById('btn-pov');
    this.povBtnEl?.addEventListener('click', () => this.cycle3DPerspective());

    this.guide = new GuideDialog(
      () => this.openGuideMenu(),
      () => this.audio.playPulse(1760, 0.012, 'sine') // a soft tick as his words appear
    );
    // (Nārada's running narration types silently: it is on screen most of the time)
    this.narration = new NarrationBar(document.querySelector('.hud-bottom') as HTMLElement, this.audio.narrator);
    this.narration.muted = () => this.audio.isMuted() || !this.settings.prefs.volume;
    this.narration.keeps = () => !this.attractMode;
    this.taraMeeting = new TaraMeeting(this.audio);
    this.settings = new Settings((prefs) => {
      this.narration.setVoice(prefs.readAloud);
      this.audio.setMusicOn(prefs.music);
      this.showMusicButton(prefs.music);
      this.post.calm = prefs.calm;
      this.audio.setVolume(prefs.volume, prefs.musicVolume);
      this.spoken = prefs.voices ? prefs.volume : 0;
      if (!this.spoken) this.audio.dialogue.hush();
      this.input.lookScale = prefs.lookSpeed;
      this.input.invertY = prefs.invertY;
      this.input.remap = keyTable(prefs.keys);
      this.post.setQuality(prefs.quality);
      lens.cvd = ['none', 'protan', 'deutan', 'tritan'].indexOf(prefs.colour);
      // On-screen keycaps show the key you chose, not the default.
      for (const kbd of document.querySelectorAll<HTMLElement>('[data-press] kbd, kbd[data-key]')) {
        const code = kbd.dataset.key ?? kbd.closest<HTMLElement>('[data-press]')!.dataset.press!;
        kbd.dataset.label ??= kbd.textContent ?? '';
        kbd.textContent = prefs.keys[code] ? keyName(prefs.keys[code]) : kbd.dataset.label;
      }
    });
    this.narration.onVoiceChange = (on) => this.settings.set('readAloud', on);
    this.wireMusicButton();
    for (const id of ['btn-settings', 'btn-settings-title']) {
      document.getElementById(id)?.addEventListener('click', () => this.settings.open());
    }
    this.book = new StoryBook({
      stage: () => this.director.getCurrentStageIndex(),
      lock: () => this.director.getCurrentLockIndex(),
      powers: () => (Object.keys(POWERS) as (keyof typeof POWERS)[]).filter((id) => this.powers.has(id)),
      log: () => this.narration.getLog(),
    });
    document.getElementById('btn-book')?.addEventListener('click', () => this.book.toggle());
    if (isTouchDevice()) {
      this.touch = new TouchControls(
        (code) => this.input.press(code),
        (code) => this.input.release(code),
        document.getElementById('hud-controls')!
      );
    }
    document.querySelectorAll<HTMLButtonElement>('#emote-bar button').forEach((b) =>
      b.addEventListener('click', () => this.sendEmote(Number(b.dataset.emote)))
    );
    // Invite friends mid-game: they join straight into the dimension you're in
    document.getElementById('btn-invite')?.addEventListener('click', () => {
      this.lobby.open();
      this.lobby.setBeginLabel(this.director.isRunActive(), this.world.active);
      if (this.coop) this.updateRoomStatus(this.coop);
    });
    const enterRoad = () => {
        this.creatureCard.close();
        this.closePowerCard();
        if (this.taraMeeting.isOpen()) this.taraMeeting.handleKeys(new Set(['Escape']));
        this.myReadyStage = -1;
        this.touch?.setVisible(false);
        this.guide.close();
        this.narration.discardQueued();
        this.narration.stopSpeaking();
        this.audio.setTensionModulation(0);
        this.juice.clear();
        this.hud.setTimes(false);
        this.swallowInputFrame = true;
    };
    this.roads = new BellRoads(this.audio, this.input, {
      reader: this.narration,
      onEnter: enterRoad,
      onMenu: () => this.setMenu(true),
      onAtlas: () => this.hud.openChapterModal(),
      onFinish: () => {
        this.roads.journal.forgetLatest();
        this.afterPart('road');
      },
      slot: () => this.coop ? Math.max(0, PLAYER_COLORS.indexOf(this.coop.me.color)) : 0,
      here: (i) => this.coop?.friends.some(p => p.color === PLAYER_COLORS[i] && p.running &&
        p.stage === this.director.getCurrentStageIndex()) ?? false,
    });
    this.duel = new DuelArena(this.audio, this.input, {
      onEnter: enterRoad,
      onMenu: () => this.setMenu(true),
      slot: () => this.coop ? Math.max(0, PLAYER_COLORS.indexOf(this.coop.me.color)) : 0,
      here: (i) => this.coop?.friends.some(p => p.color === PLAYER_COLORS[i] && p.running &&
        p.stage === this.director.getCurrentStageIndex()) ?? false,
    });
    this.expedition = new ExpeditionRun(this.audio, this.input, {
      reader: this.narration,
      onEnter: () => {
        this.roads.close();
        this.duel.close();
        enterRoad();
      },
      onMenu: () => this.setMenu(true),
      onFinish: () => this.afterPart('expedition'),
      onVictory: () => this.savePartDone('expedition'),
      slot: () => this.coop ? Math.max(0, PLAYER_COLORS.indexOf(this.coop.me.color)) : 0,
      here: (i) => this.coop?.friends.some(p => p.color === PLAYER_COLORS[i] && p.running &&
        p.stage === this.director.getCurrentStageIndex()) ?? false,
      spells: () => this.roads.journal.spells(),
      edge: () => (this.coop ? null : this.sadhana.edge),
      spell: { get: () => this.roads.journal.spell, set: (v) => { this.roads.journal.spell = v; } },
    });
    this.story = new StoryRun(this.audio, this.input, {
      reader: this.narration,
      onEnter: () => {
        this.roads.close();
        this.duel.close();
        this.expedition.close();
        this.world.close();
        enterRoad();
      },
      onMenu: () => this.setMenu(true),
      onWorld: (dim) => this.playStory(dim),
      onChain: () => this.afterPart('climb'),
      onSummit: () => this.savePartDone('climb'),
      amrta: () => (this.coop ? undefined : this.sadhana.edge.amrta),
      slot: () => this.coop ? Math.max(0, PLAYER_COLORS.indexOf(this.coop.me.color)) : 0,
      here: (i) => this.coop?.friends.some(p => p.color === PLAYER_COLORS[i] && p.running &&
        p.stage === this.director.getCurrentStageIndex()) ?? false,
    });
    this.world = new WorldRun(this.audio, this.input, {
      onEnter: () => {
        this.roads.close();
        this.duel.close();
        this.expedition.close();
        this.story.close();
        enterRoad();
      },
      onMenu: () => this.setMenu(true),
      onChain: () => this.afterPart('climb'),
      onSummit: () => this.savePartDone('climb'),
      voice: () => (this.audio.isMuted() ? 0 : this.spoken),
      slot: () => this.coop ? Math.max(0, PLAYER_COLORS.indexOf(this.coop.me.color)) : 0,
      here: (i) => this.coop?.friends.some(p => p.color === PLAYER_COLORS[i] && p.running &&
        p.stage === this.director.getCurrentStageIndex()) ?? false,
      name: (i) => this.coop?.friends.find((p) => p.color === PLAYER_COLORS[i])?.name ?? 'Your friend',
      me: () => this.lobby.knownAs(),
      quiet: (i) => (performance.now() - (this.coop?.friends.find((p) => p.color === PLAYER_COLORS[i])?.lastSeen ?? 0)) / 1000,
      // (another guest's word comes by way of the host: there, and on)
      lag: (i) => (this.coop?.friends.find((p) => p.color === PLAYER_COLORS[i])?.rtt || (this.coop?.host?.rtt ?? 0) * 2) / 2000,
      call: (i) => this.sendEmote(i),
      key: (code) => (document.body.classList.contains('pad') && padGlyph(code, 'open')) || keyName(this.settings.prefs.keys[code] ?? code),
    }, this.post.renderer.domElement, this.audio.dialogue);
    this.hud = new GameHUD({
      journal: this.roads.journal,
      onRoad: (dim, leg) => this.playRoad(dim, leg),
      onLevel: (level, now) => (now ? this.continueJourney() : this.replayLevel(level)),
      levelState: (l) => {
        const at = this.currentLevel().n;
        return l.n === at ? 'now' : l.n < at || isEarthUnlocked(getBrowserStorage()) ? 'done' : 'locked';
      },
      levelRank: (l) => {
        const rank = l.part === 'climb' ? this.climbRankOf(l.stage) : '';
        return rank ? `Finished · rank ${rank}` : 'Finished · play again';
      },
      onBeginRun: () => {
        // BEGIN THE JOURNEY (not CONTINUE): the story starts again, in a save slot of its own
        if (!this.coop && this.progress.begun()) return this.campaignPanel.open();
        if (!this.coop || this.coop.isHost) this.narration.clearLog();
        this.beginJourney();
      },
      onContinueRun: () => this.continueJourney(),
      onWalkEarth: () => this.openEarth(),
      onPreviewStage: (idx) => this.letters.refresh(idx),
      onCloseMap: () => this.letters.refresh(this.director.getCurrentStageIndex()),
      onSelectStage: (idx) => {
        if (!this.coop || this.coop.isHost) this.roads.journal.forgetLatest();
        this.jumpToStage(idx);
      },
      onTriggerHint: () => this.fireGhostHint(),
      onResetLock: () => {
        this.resetLock();
        this.hud.showToast('PUZZLE RESET', 1.2);
      },
      onToggleTimes: () => this.toggleTimes(),
      onToggleAudio: () => {
        const muted = this.audio.toggleMute();
        if (muted) this.narration.stopSpeaking();
        return muted;
      },
      getStoriesSeen: () => this.progress.getStoriesSeen(),
    });

    const furthest = this.progress.getFurthestStage();
    this.refreshEarthButtons();
    document.getElementById('btn-earth-home')?.addEventListener('click', () => this.closeEarth());
    this.refreshContinue();

    this.front.reset();
    this.wireMenus();
    this.companions = new CoopCompanions(this.scene);
    this.lobby = new CoopLobby({
      onHost: (name) => this.hostRoom(name),
      onJoin: (code, name) => this.joinRoom(code, name),
      onBegin: () => {
        this.lobby.close();
        if (this.director.isRunActive() && !this.overworld) {
          // Mid-game: carry on right here. Friends who join are brought to this dimension with
          // everything you have already solved (they follow the host), so nothing restarts.
          const meta = STAGE_CATALOG[this.director.getCurrentStageIndex()];
          this.announce(`Friends who join come straight to you, here in ${this.world.active ? 'the open world' : meta.dimTag}, with your progress.`, 5);
          return;
        }
        this.startNewRun(0);
      },
      onLeave: () => {
        const all = !!this.coop?.isHost && this.coop.friends.length > 0;
        if (all && !this.leaving) {
          // (the room is the host's: it closes for everybody)
          this.leaving = true;
          this.lobby.setStatus('The room is yours: if you leave, it closes for your friends too. Press Leave room again to close it.', true);
          window.setTimeout(() => (this.leaving = false), 6000);
          return;
        }
        this.leaving = false;
        this.leaveRoom();
        this.lobby.setStatus(all ? 'You closed the room.' : 'You left the room.');
      },
    });
    const invited = new URLSearchParams(window.location.search).get('room');
    const hosted = takeHostedRoom();
    const dare = readDare(window.location.search),
      hunt = dare ? null : readHunt(window.location.search);
    if (hunt && !invited) {
      document.getElementById('dare-word')!.textContent = `Find ${hunt.by ? hunt.by + '’s' : 'your friend’s'} treasure`;
      document.getElementById('dare-what')!.textContent = `${hunt.list.length} hidden · a clue for each`;
      const b = document.getElementById('btn-dare')!;
      b.classList.remove('hidden');
      b.dispatchEvent(new Event('pointerenter'));
      b.onclick = () => {
        this.playWorld();
        this.world.lookFor(hunt);
      };
    }
    if (dare && !invited) {
      const b = document.getElementById('btn-dare')!;
      document.getElementById('dare-word')!.textContent = `Beat ${dare.by || 'your friend'}: ${dare.score ? dare.score + ' points' : dare.seconds.toFixed(2) + ' s'}`;
      document.getElementById('dare-what')!.textContent = dare.race ? `Motorbike race · ${dare.race.length / 3} gates` : dare.score ? 'Kite · drifts & jumps' : 'Kite Rally · one lap';
      b.classList.remove('hidden');
      b.dispatchEvent(new Event('pointerenter')); // (the choice the menu opens on)
      b.onclick = () => {
        this.playWorld();
        this.world.race(dare);
      };
    }
    if (invited) this.lobby.openInvite(normaliseRoomCode(invited));
    else if (hosted) {
      this.lobby.open();
      this.hostRoom(this.lobby.name(), hosted);
      this.lobby.setStatus('Your room is open again. Friends who were here are coming back.');
    }
    window.addEventListener('pagehide', () => {
      if (this.coop?.isHost) keepHostedRoom(this.coop.roomCode);
    });

    window.addEventListener('resize', this.onResize);
    this.exposeDebugAPI();
    requestAnimationFrame(this.loop);
    // A save slot was just chosen: go straight into it
    if (sessionStorage.getItem(AUTOPLAY)) {
      sessionStorage.removeItem(AUTOPLAY);
      this.continueJourney();
    }
  }

  /** The always-visible music button: the same switch as Settings → Music (sound effects stay on). */
  private wireMusicButton(): void {
    const btn = document.getElementById('btn-music');
    if (!btn) return;
    this.showMusicButton(this.settings.prefs.music);
    btn.addEventListener('click', () => {
      this.settings.set('music', !this.settings.prefs.music);
      btn.blur(); // keep SPACE etc. for the game
    });
  }

  private showMusicButton(on: boolean): void {
    const btn = document.getElementById('btn-music');
    if (!btn) return;
    btn.classList.toggle('off', !on);
    btn.setAttribute('aria-pressed', String(!on));
    btn.title = on ? 'Music on (click to mute)' : 'Music off (click to turn on)';
  }

  private exposeDebugAPI(): void {
    (window as unknown as Record<string, unknown>).__CURSE_DIM__ = {
      stageCount: STAGE_CATALOG.length,
      getCurrentStage: () => this.director.getCurrentStageIndex(),
      getCurrentLock: () => this.director.getCurrentLockIndex(),
      getChamber: () => this.activeChamber,
      getRoad: () => this.roads.active ? this.roads : null,
      getDuel: () => this.duel.active ? this.duel : null,
      getExpedition: () => this.expedition.active ? this.expedition : null,
      getWorld: () => this.world.active ? this.world : null,
      getStory: () => this.story.active ? this.story : null,
      /** Testing: the post-game Earth, when it is open. */
      getEarth: () => this.earthWorld,
      getScene: () => this.scene,
      jumpToStage: (idx: number) => this.jumpToStage(idx),
      /** Testing: carry on as if this world's bell road were just finished. */
      afterRoad: () => this.afterPart('road'),
      afterClimb: () => this.afterPart('climb'),
      checkpoint: () => this.progress.checkpoint(),
      triggerHint: () => this.fireGhostHint(),
      startNewRun: () => this.startNewRun(0),
      /** Testing: what this player's game thinks the co-op team looks like. */
      coopState: () =>
        this.coop
          ? {
              me: { name: this.coop.me.name, color: this.coop.me.color, host: this.coop.isHost },
              friends: this.coop.friends.map((f) => ({ name: f.name, color: f.color, stage: f.stage, running: f.running, ready: f.ready, hasPos: !!f.pos })),
              teamSize: this.teamSize,
              ready: this.myReadyStage,
              blocked: [...this.blockedKeys],
            }
          : null,
      stageSiddhis: () => this.stageSiddhis.count(),
      /** Testing: play the stage-clear and siddhi effects without touching progress. */
      celebrate: () => {
        const meta = stageMeta(this.director.getCurrentStageIndex());
        const c = this.director.getCurrentLockIndex();
        this.hud.popLockPip(c);
        this.juice.stageClear(c + 1, meta.lockTitles.length, meta.lockTitles[c], meta.lockTitles[c + 1] ?? null, meta.accentHex);
        this.juice.siddhiGained('Aṇimā', 'becoming as small as a point (test)', 0);
      },
      /** Testing: finish the current stage as if its breakout were solved. */
      completeStage: () => this.completeStage(),
      guideOpen: () => this.guide.isOpen(),
      /** Testing: close Nārada's box (answering the first option of a choice). */
      guidePick: (i: number) => this.guide.debugPick(i),
      bookOpen: () => this.book.isOpen(),
      /** Testing: pretend you've been on this puzzle for `s` seconds. */
      stuckFor: (s: number) => this.director.hintSystem.debugSetLockElapsed(s),
      touchButtons: () => this.touch?.getButtons() ?? null,
      companionGhosts: () => this.companions.debugGhosts(),
      companionPositions: () => this.companions.debugPositions(),
      companionBubbles: () => this.companions.debugBubbles(),
      narrationLog: () => this.narration.getLog().map((e) => `${e.dimTag}: ${e.text}`),
      powers: () => (Object.keys(POWERS) as (keyof typeof POWERS)[]).filter((id) => this.powers.has(id)),
      island_state: () => this.overworld?.debugState() ?? null,
      teleport: (x: number, z: number) => this.overworld?.debugTeleport(x, z),
      setHearts: (n: number) => this.overworld?.debugSetHearts(n),
      /** Testing: stand on the island having walked `n` gates. */
      island: (n: number) => {
        this.journeyMode = true;
        this.cleared = Math.max(0, Math.min(GATE_COUNT, n));
        if (!this.director.isRunActive()) this.director.startNewRun(0);
        this.openOverworld();
      },
    };
  }

  // ───────────── Co-op ─────────────
  private hostRoom(name: string, code?: string): void {
    this.leaveRoom();
    this.coop = CoopSession.host(name, code);
    this.setRoomInUrl(); // (a friend's invite would win over this room after a refresh)
    this.wireCoop(this.coop);
    this.refreshEarthButtons();
    this.lobby.showRoom(this.coop.roomCode, true);
    this.renderRoster();
  }

  private joinRoom(code: string, name: string): void {
    this.leaveRoom();
    this.awaitingHost = true;
    this.coop = CoopSession.join(code, name);
    this.wireCoop(this.coop);
    this.refreshEarthButtons();
    this.lobby.showRoom(this.coop.roomCode, false);
    // Refreshing a guest tab should rejoin even when they typed the code.
    this.setRoomInUrl(this.coop.roomCode);
    this.renderRoster();
    const session = this.coop;
    this.joinTimer = window.setTimeout(() => {
      if (this.coop === session && !session.host) {
        this.lobby.setStatus(
          `Still looking for room ${session.roomCode}… Check the code, and make sure your friend still has the room open on their screen.`,
          true
        );
      }
    }, 20000);
  }

  /** As in style.css, where the notice is shown. */
  private upright = window.matchMedia('(orientation: portrait) and (max-width: 600px)');
  /** The host has been asked once whether to close the room. */
  private leaving = false;
  private setRoomInUrl(code = ''): void {
    const url = new URL(window.location.href);
    if (code) url.searchParams.set('room', code);
    else url.searchParams.delete('room');
    history.replaceState(history.state, '', url);
  }

  private leaveRoom(message = '', lost = ''): void {
    window.clearTimeout(this.joinTimer);
    this.rejoin.stop();
    takeHostedRoom(); // (still kept if the browser brought this page back from its cache)
    if (!this.coop) return;
    this.coop.leave();
    this.coop = null;
    this.setRoomInUrl();
    this.awaitingHost = false;
    this.remotePatches = [];
    this.outOfSyncSince = 0;
    this.clockOffset = 0;
    this.myReadyStage = -1;
    this.teamJobs.clear();
    this.trials.progress.clearParty();
    this.teamSize = 1;
    this.blockedKeys = new Set();
    this.jobChip.classList.add('hidden');
    this.lastJobHtml = '';
    this.creatureCard.setJob(null);
    if (this.creatureCard.isOpen()) {
      const stage = this.director.getCurrentStageIndex();
      this.creatureCard.setForms(formAvailable(stage) ? stage : -1, formFor(stage), true, '');
    }
    this.activeChamber?.setTeamSize?.(1);
    this.activeChamber?.setTeam?.(SOLO);
    this.activeChamber?.setCoopFriends?.([]);
    document.body.classList.remove('coop-guest');
    document.getElementById('emote-bar')?.classList.add('hidden');
    this.companions.clear();
    this.refreshEarthButtons();
    this.lobby.showStart(message, lost);
    this.renderRoster();
  }

  private updateRoomStatus(session: CoopSession): void {
    if (this.leaving) return; // (the question stays up until it is answered)
    if (session.isHost) {
      const size = session.friends.length + 1;
      this.lobby.setStatus(`${size} / 3 players here. ${size === 3 ? 'The room is full.' : 'Share the link to invite friends.'}`);
    } else if (session.host) {
      window.clearTimeout(this.joinTimer);
      this.rejoin.stop();
      this.lobby.setStatus(session.host.running
        ? `Playing with ${session.host.name} in ${this.world.active ? 'the open world' : session.host.stage + 'D'}.`
        : `Connected to ${session.host.name}’s room. Waiting for them to start…`);
    } else {
      this.lobby.setStatus(this.rejoin.trying ? REJOINING : 'Connecting to the host…', this.rejoin.trying);
    }
  }

  private wireCoop(session: CoopSession): void {
    document.body.classList.toggle('coop-guest', !session.isHost);
    document.getElementById('emote-bar')?.classList.remove('hidden');
    let here = new Map<string, string>();
    session.onPlayersChanged = () => {
      const now = new Map(session.friends.map((f) => [f.id, f.name]));
      if (this.world.active) {
        for (const [id, name] of now) if (!here.has(id)) this.world.tell(`${name} is in the room.`);
        for (const [id, name] of here) if (!now.has(id)) this.world.tell(`${name} has left.`);
      }
      here = now;
      this.renderRoster();
      this.updateRoomStatus(session);
    };
    session.onStageCommand = (cmd) => this.applyStageCommand(cmd);
    session.onWorldPatch = (stage, patch, fromHost, versions) => {
      if (!this.awaitingHost && this.activeChamber && stage === this.sharedWorld.stage) {
        this.remotePatches.push({ stage, patch, fromHost, versions });
      }
    };
    session.onSnapshotRequest = (peerId, stage) => {
      if (this.director.isRunActive() && stage === this.sharedWorld.stage) this.publishSnapshot(session, peerId);
    };
    session.onEmote = (peerId, e) => {
      const friend = session.friends.find((f) => f.id === peerId);
      const text = EMOTES[e] ?? '👋';
      const shown = this.companions.showEmote(peerId, text, friend?.color ?? '#ffffff');
      // Off in another world (or not drawn yet): say it on the banner instead
      if (this.world.active || !shown || friend?.stage !== this.director.getCurrentStageIndex()) {
        if (this.world.active) this.world.hear(PLAYER_COLORS.indexOf(friend?.color ?? ''), text.replace(/^\S+ /, ''), e);
        else this.hud.showHintBanner(`${friend?.name ?? 'A friend'}: ${text}`, 3);
      }
      this.audio.playPulse(990, 0.08, 'sine');
    };
    session.onRoomFull = () => {
      this.leaveRoom('That room already has three players. Try again when a seat opens or create your own room.');
      this.lobby.open();
    };
    session.onConnectFailed = (message) => {
      if (this.coop !== session) return;
      this.lobby.setStatus(message, true);
      if (this.director.isRunActive()) this.announce(message, 8);
    };
    session.onHostLeft = (closed) => {
      if (closed) return this.hostGone();
      const { roomCode, myName } = session;
      this.rejoin.start(() => {
        this.joinRoom(roomCode, myName);
        this.lobby.setStatus(REJOINING, true);
      }, () => this.hostGone(roomCode));
      if (this.director.isRunActive()) this.announce(REJOINING, 8);
      else this.lobby.open();
    };
  }

  /** The room is over for this guest. `lost`: its code, if it may still be there to rejoin. */
  private hostGone(lost = ''): void {
    const why = lost ? 'The connection to the host was lost.' : 'The host closed the room.';
    this.leaveRoom(`${why} You can ${lost ? 'rejoin, ' : ''}join another room or keep playing solo.`, lost);
    if (this.director.isRunActive()) this.announce(`${why} You can keep playing here alone${lost ? ', or press + FRIENDS to rejoin' : ''}.${this.world.active ? ' This world is kept here: to go on with others, create a room.' : ''}`, 8);
    else this.lobby.open();
  }

  private lastEmoteAt = 0;
  /** News of the room, wherever it can be read just now. */
  private announce(text: string, seconds: number): void {
    if (this.world.active) this.world.tell(text, seconds);
    else this.hud.showHintBanner(text, seconds);
  }

  /** A quick message for your friends (shown over your head on their screens). */
  private sendEmote(i: number): void {
    if (!this.coop) return;
    const now = performance.now();
    if (now - this.lastEmoteAt < 600) return; // no spamming
    this.lastEmoteAt = now;
    this.coop.emote(i);
    if (this.world.active) this.world.tell(`You: ${EMOTES[i].replace(/^\S+ /, '')}`, 1.6);
    else this.hud.showToast(`YOU: ${EMOTES[i]}`, 1.4);
  }

  private publishSnapshot(session: CoopSession, target?: string): void {
    const snap = this.sharedWorld.snapshot();
    session.publishWorld(this.sharedWorld.stage, snap, this.sharedWorld.versionsOf(snap), target);
  }

  private applyStageCommand(cmd: StageCommand): void {
    this.lobby.close();
    if (cmd.type === 'start') this.startNewRun(cmd.stage, true, cmd.form);
    else if (cmd.type === 'jump') this.jumpToStage(cmd.stage, true, cmd.form);
    else if (cmd.type === 'form') {
      if (cmd.form && cmd.stage === this.director.getCurrentStageIndex()) this.chooseForm(cmd.form, true);
    } else {
      const current = this.director.getCurrentStageIndex();
      if (current === cmd.stage && this.director.isRunActive()) this.completeStage(cmd.form);
      else if (current < cmd.stage && cmd.stage + 1 < STAGE_CATALOG.length) this.jumpToStage(cmd.stage + 1, true, cmd.form);
    }
  }

  private renderRoster(): void {
    const players = this.coop ? [this.coop.me, ...this.coop.friends] : [];
    const stage = this.director.getCurrentStageIndex();
    const titles = new Map<string, string>();
    if (this.teamSize > 1) {
      for (const [id, p] of this.teamJobs) titles.set(id, p.jobs.map((j) => jobInfo(stage, j).title).join(' + '));
    }
    this.lobby.renderPlayers(players, this.coop?.roomCode ?? null, titles);
  }

  /** In a room only the host changes the dimension; everyone always shares the same stage. */
  private guestMustWait(fromNetwork: boolean): boolean {
    if (!this.coop || this.coop.isHost || fromNetwork) return false;
    const hostName = this.coop.host?.name ?? 'the host';
    if (this.director.isRunActive()) {
      this.hud.closeChapterModal();
      this.announce(`In a room, only ${hostName} changes the dimension, so the whole team stays together.`, 4.5);
    } else {
      this.lobby.open();
      this.lobby.setStatus(`${hostName} chooses where the team goes. Waiting for them…`);
    }
    return true;
  }

  /** Guests follow the host: on a different stage for over a second (late join, lost message)? Jump there. */
  private keepGuestInSync(now: number): void {
    const coop = this.coop;
    if (!coop || coop.isHost) return;
    const host = coop.host;
    const myStage = this.director.getCurrentStageIndex();
    // A new guest might already be playing the same stage alone. Mount a
    // clean copy before syncing, even when the stage and form already match.
    if (this.awaitingHost && host?.running) {
      this.lobby.close();
      this.startNewRun(host.stage, true, host.form);
      return;
    }
    const outOfSync = !!host && host.running && (host.stage !== myStage || !this.director.isRunActive());
    // Same stage, other form (the host switched, and the message was lost): follow the host
    const otherForm = !!host && host.running && host.stage === myStage && formAvailable(myStage) && !!host.form && host.form !== formFor(myStage);
    if (otherForm && !outOfSync) {
      if (this.outOfSyncSince === 0) this.outOfSyncSince = now;
      if (now - this.outOfSyncSince > 1200) {
        this.outOfSyncSince = 0;
        this.chooseForm(host!.form!, true);
      }
      return;
    }
    if (!outOfSync) {
      this.outOfSyncSince = 0;
      return;
    }
    if (this.outOfSyncSince === 0) this.outOfSyncSince = now;
    if (now - this.outOfSyncSince > 1200) {
      this.outOfSyncSince = 0;
      this.lobby.close();
      if (this.director.isRunActive()) this.jumpToStage(host!.stage, true);
      else this.startNewRun(host!.stage, true);
    }
  }

  private startNewRun(startIdx = 0, fromNetwork = false, form?: StageForm, lock = 0): void {
    if (this.guestMustWait(fromNetwork)) return;
    if (this.coop?.isHost && !fromNetwork) this.coop.broadcastStage({ type: 'start', stage: startIdx, form: this.formToMount(startIdx) });
    this.closeOverworld();
    if (this.coop) this.journeyMode = false;
    this.attractMode = false;
    this.guide.setChipVisible(true);
    this.audio.unlock();
    this.director.startNewRun(startIdx);
    this.powers.reset();
    // A journey from 0D is a new story: the book's "story so far" starts empty (everyone in a room),
    // and Tārā hasn't met you yet
    if (startIdx === 0 && !lock) {
      this.narration.clearLog();
      resetTara();
    }
    this.hud.showGameplayHUD();
    this.mountStage(startIdx, form);
    if (lock) this.restoreLock(startIdx, lock);
    else this.showCreatureCard(startIdx);
    this.worldChanged(0.85);
  }

  private jumpToStage(stageIndex: number, fromNetwork = false, form?: StageForm): void {
    if (this.guestMustWait(fromNetwork)) return;
    if (this.coop?.isHost && !fromNetwork) this.coop.broadcastStage({ type: 'jump', stage: stageIndex, form: this.formToMount(stageIndex) });
    this.closeOverworld();
    if (this.coop) this.journeyMode = false;
    this.attractMode = false;
    this.guide.setChipVisible(true);
    this.audio.unlock();
    if (!this.director.isRunActive()) this.director.startNewRun(stageIndex);
    else this.director.jumpToStage(stageIndex);
    this.hud.showGameplayHUD();
    this.mountStage(stageIndex, form);
    this.showCreatureCard(stageIndex);
    this.worldChanged(0.75);
  }

  // ───────────── The journey: the island, the gates, and Patra ─────────────

  /** Play through the story directly. The island route is available on the chapter map. */
  private beginJourney(): void {
    if (!this.coop || this.coop.isHost) this.roads.journal.forgetLatest();
    this.journeyMode = false;
    this.startNewRun(0);
  }

  private playRoad(dim: number, leg: number, campaign = false, finished = false): void {
    if (this.guestMustWait(false)) return;
    this.journeyMode = false;
    this.jumpToStage(dim);
    this.duel.close();
    this.expedition.close();
    this.story.close();
    this.world.close();
    this.roads.open(dim, leg, campaign, Date.now(), finished);
    this.sendWorldChanges(performance.now());
  }

  /** 1v1 in the temple court: the bot alone, or the first friend in the room. */
  private playDuel(): void {
    if (this.guestMustWait(false)) return;
    this.journeyMode = false;
    this.jumpToStage(3);
    this.roads.close();
    this.expedition.close();
    this.story.close();
    this.world.close();
    this.duel.open();
    this.sendWorldChanges(performance.now());
  }

  /** An n-dimensional expedition from the menu: the furthest world reached (←/→ on its card picks another). */
  private playExpedition(world?: number): void {
    if (this.guestMustWait(false)) return;
    const dim = world ?? Math.max(1, Math.min(11, this.progress.getFurthestStage()));
    this.journeyMode = false;
    this.jumpToStage(dim);
    this.roads.close();
    this.duel.close();
    this.expedition.open(dim, false);
    this.sendWorldChanges(performance.now());
  }

  /** Puṇya earned so far, worked out from every save (see core/Sadhana). */
  private punya(): number {
    const dims = Array.from({ length: 12 }, (_, d) => d);
    return punyaEarned({
      chambers: isEarthUnlocked(getBrowserStorage()) ? 12 : this.progress.getFurthestStage(),
      legs: dims.reduce((n, d) => n + [0, 1, 2].filter((l) => this.roads.journal.done(d, l)).length, 0),
      climbs: dims.filter((d) => this.climbed(d)).length,
      expeditions: dims.filter((d) => this.expedition.done(d)).length,
    });
  }

  /** The mission card as a part of a world's chapter begins (`at`), or once it is complete (null). */
  private chapterAt(stage: number, at: Part | null, resumed = false): void {
    const order = partsOf(stage),
      reached = at ? order.indexOf(at) : order.length;
    this.mission.show(stage, objectives(stage, (p) =>
      order.indexOf(p) < reached || (p !== at && (
      (p === 'road' && [0, 1, 2].every((l) => this.roads.journal.done(stage, l))) ||
      (p === 'climb' && this.climbed(stage)) ||
      (p === 'expedition' && this.expedition.done(stage))))), resumed ? 12 : 6,
      resumed && at ? storyInto(stage, at).replace(/^Nārada: /, '') : at || this.coop ? '' : `✦ ${this.punya() - this.sadhana.spent()} puṇya to spend on sādhana`);
  }

  /** A world's ascent is done, in the open world or as a story climb. */
  private climbed(stage: number): boolean {
    return this.world.cleared(stage) || this.story.cleared(stage);
  }

  /** Whether a part of a world's chapter has ever been finished. */
  private partDone(stage: number, part: Part): boolean {
    return part === 'climb' ? this.climbed(stage) : part === 'expedition' && this.expedition.done(stage);
  }

  /** The journey after one part of a chapter: the next part, or the next world. A world you are only
   * replaying skips the climb and guardian you have already beaten. */
  private afterPart(part: Part): void {
    const stage = this.director.getCurrentStageIndex();
    let next = nextPart(stage, part);
    while (next && stage < this.progress.getFurthestStage() && this.partDone(stage, next)) next = nextPart(stage, next);
    if (next) return this.openPart(stage, next);
    this.completeStage();
    if (this.coop?.isHost) this.coop.broadcastStage({ type: 'advance', stage, form: this.formToMount(stage + 1) });
    // Alone, the chapter gets its own ending over the next one's card (11D has the epilogue)
    if (!this.coop && stage + 1 < STAGE_CATALOG.length && !this.overworld) {
      this.mission.hide();
      this.chapterEnd.show(stage, this.climbRankOf(stage), this.punya() - this.sadhana.spent());
    }
  }

  /** Begin (or carry on) one part of the chapter, after its chamber. */
  private openPart(stage: number, part: Part, resumed = false): void {
    const leg = [0, 1, 2].find((i) => !this.roads.journal.done(stage, i)) ?? 0;
    this.progress.recordPart(stage, part);
    this.chapterAt(stage, part, resumed && (part !== 'road' || leg > 0)); // (a road's first card tells the story so far)
    if (!resumed) this.narration.remember(storyInto(stage, part));
    if (part !== 'road') this.roads.close();
    if (part !== 'climb') this.world.close();
    if (part === 'road') this.roads.open(stage, leg, true);
    else if (part === 'climb') {
      this.world.open(stage);
    } else this.expedition.open(stage, true);
    this.sendWorldChanges(performance.now());
  }

  /** The summit or the guardian is done: saved now, in case the game is closed on its last card. */
  private savePartDone(part: Part): void {
    const stage = this.director.getCurrentStageIndex(),
      next = nextPart(stage, part);
    if (next) this.progress.recordPart(stage, next);
    else if (stage === this.progress.getFurthestStage() && stage + 1 < STAGE_CATALOG.length) this.progress.recordReached(stage + 1);
  }

  /** The open world, where you last stood in it: your own (0), one shared with friends, or a new one (−1). */
  private playWorld(which = 0): void {
    if (this.guestMustWait(false)) return;
    this.journeyMode = false;
    buildUnseen(() => this.jumpToStage(3));
    this.world.open(-1, Date.now(), which);
    this.sendWorldChanges(performance.now());
  }

  /** Story mode: the climb of one world, or where you left off. */
  private playStory(dim?: number): void {
    if (this.guestMustWait(false)) return;
    const [at, tirtha] = this.story.saved().at;
    this.journeyMode = false;
    this.jumpToStage(dim ?? at);
    this.story.open(dim ?? at, dim === undefined ? tirtha : -1);
    this.sendWorldChanges(performance.now());
  }

  /** Pick the campaign up exactly where it was left: the puzzle, the tīrtha, the room. */
  private continueJourney(): void {
    if (this.guestMustWait(false)) return;
    const at = this.progress.checkpoint(),
      road = this.roads.journal.latest;
    this.journeyMode = false;
    // (Saves from before levels were recorded know only that a road was under way)
    if (road?.campaign && road.dim === at.stage && ((at.part === 'chamber' && !at.lock) || at.part === 'road')) {
      this.progress.recordPart(at.stage, 'road');
      this.playRoad(road.dim, road.leg, true, road.finished);
      this.chapterAt(at.stage, 'road', road.leg > 0); // (the first leg's own card tells the story so far)
    } else if (at.part === 'chamber') {
      this.startNewRun(at.stage, false, at.lock ? at.form : undefined, at.lock);
    } else {
      this.jumpToStage(at.stage);
      this.openPart(at.stage, at.part, true);
    }
  }

  /** Bring a chamber to puzzle `lock`, the way a friend who joins late is brought to it, without the fanfares. */
  private restoreLock(stage: number, lock: number): void {
    const field = this.activeChamber?.sharedFields?.().find((f) => f.kind === 'lock');
    if (!field) return;
    this.restoring = true;
    field.set(Math.min(lock, stageMeta(stage).lockTitles.length - 1));
    this.restoring = false;
    this.activeChamber?.standAtCheckpoint?.();
    this.director.setLockIndex(Number(field.get())); // (not every chamber reports a puzzle solved for it)
    this.hud.setLockProgress(stageMeta(stage), this.director.getCurrentLockIndex());
    this.guide.close();
    this.narration.discardQueued();
    const intro = lockIntro(stage, this.director.getCurrentLockIndex());
    if (intro) this.narration.say([intro]);
    this.chapterAt(stage, 'chamber', true);
  }

  /** Play a level again. It never moves the campaign's own save back. */
  private replayLevel({ stage, part }: Level): void {
    this.journeyMode = false;
    if (part === 'chamber') this.jumpToStage(stage);
    else if (part === 'road') this.playRoad(stage, 0);
    else if (part === 'climb') this.playStory(stage);
    else this.playExpedition(stage);
  }

  /** Change save slot. The page reloads so nothing of the old game stays in memory, then plays on. */
  private useSlot(slot: number, fresh: boolean): void {
    if (this.coop) return this.hud.showToast('LEAVE THE ROOM TO CHANGE SAVES', 2.5);
    this.savePlayTime();
    if (!this.slots.use(slot, fresh)) return this.hud.showToast('THIS BROWSER HAS NO ROOM FOR ANOTHER SAVE', 3);
    sessionStorage.setItem(AUTOPLAY, '1');
    window.location.reload();
  }

  private savePlayTime(): void {
    const whole = Math.floor(this.played);
    this.progress.addTime(whole);
    this.played -= whole;
  }

  /** Put the level Continue goes to on the title, or hide it when the journey has not begun. */
  private refreshContinue(): void {
    const level = this.currentLevel();
    const lit = lightsLit();
    document.querySelector('#btn-world small')!.textContent = lit ? `${lit} of 12 lights lit` : 'one land, twelve ascents';
    this.hud.setContinueTarget(level.n > 1 || this.progress.checkpoint().lock > 0 ? level : null);
  }

  /** The level the campaign has come to. */
  private currentLevel(): Level {
    const at = this.progress.checkpoint(),
      road = this.roads.journal.latest,
      onRoad = at.part === 'chamber' && !at.lock && road?.campaign && road.dim === at.stage;
    return levelOf(at.stage, onRoad ? 'road' : at.part);
  }

  /** The letter a world's climb has earned, or ''. */
  private climbRankOf(stage: number): string {
    const best = this.story.saved().best[stage];
    return best ? RANKS[best[0]] ?? '' : '';
  }

  private wireMenus(): void {
    const button = (id: string) => document.getElementById(id)!;
    button('btn-temple').onclick = () => this.playRoad(3, 0);
    button('btn-duel').onclick = () => this.playDuel();
    button('btn-story').onclick = () => this.playStory();
    button('btn-world').onclick = () => this.playWorld();
    for (const e of ['pointerenter', 'focus']) button('btn-world').addEventListener(e, preloadHumanAssets);
    // (Safari has no idle callback)
    const soon = () => ('requestIdleCallback' in window ? requestIdleCallback(preloadHumanAssets) : setTimeout(preloadHumanAssets, 1500));
    // (this script comes after src/entry.ts, and so mostly after the page's own load event)
    if (document.readyState === 'complete') soon();
    else window.addEventListener('load', soon);
    button('btn-coop-world').onclick = () => {
      if (this.world.active) return this.lobby.close(); // (friends come to you: nothing starts again)
      const b = button('btn-coop-world') as HTMLButtonElement,
        word = b.textContent;
      b.textContent = 'Opening…';
      b.disabled = true;
      // One more frame so the word is on screen before the build blocks the page.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        try {
          this.lobby.close();
          this.playWorld(this.lobby.world);
        } finally {
          b.textContent = word;
          b.disabled = false;
        }
      }));
    };
    button('btn-sadhana').onclick = () => this.sadhanaPanel.open();
    button('btn-expedition').onclick = () => this.playExpedition();
    button('btn-saves').onclick = () => this.campaignPanel.open();
    button('btn-shadows').onclick = () => this.book.open('story');
    for (const [id, label] of [['settings-modal', 'Settings'], ['coop-modal', 'Online co-op'], ['story-book', 'The Story Book'], ['pause-menu', 'Paused'], ['creature-card', 'Chapter'], ['power-card', 'New power'], ['chapter-modal', 'Chapter select']]) asDialog(button(id), label);
    button('btn-rotate-home').onclick = () => this.goHome();
    button('cc-map').onclick = () => this.hud.openChapterModal();
    button('btn-island').onclick = () => {
      if (this.coop) return;
      this.disposeEarth();
      this.hud.closeChapterModal();
      this.journeyMode = true;
      this.cleared = gateOfStage(this.progress.getFurthestStage());
      this.director.startNewRun(GATE_STAGES[this.cleared][0]);
      this.openOverworld({ prologue: this.cleared === 0, welcome: this.cleared > 0 });
    };
    for (const id of ['btn-pause', 'island-menu']) button(id).onclick = () => this.setMenu(true);
    button('pause-resume').onclick = () => this.setMenu(false);
    button('btn-letter').onclick = () => this.letters.open(this.hud.selectedChapter());
    button('hud-letter').onclick = button('pause-letter').onclick = () => {
      this.setMenu(false);
      this.letters.open(this.director.getCurrentStageIndex());
    };
    button('pause-trials').onclick = () => {
      this.setMenu(false);
      this.playTrials();
    };
    for (const item of this.menu.querySelectorAll<HTMLButtonElement>('[data-target]')) {
      item.onclick = () => {
        this.setMenu(false);
        button(item.dataset.target!).click();
        if (item.dataset.target === 'btn-settings') this.settings.onClose = () => this.setMenu(true); // back to where it was opened
      };
    }
    for (const what of ['map', 'bag'] as const) button('pause-' + what).onclick = () => {
      this.setMenu(false);
      this.world.show(what);
    };
    button('pause-hunt').onclick = () => {
      this.setMenu(false);
      this.world.huntMenu();
    };
    button('pause-home').onclick = () => this.goHome();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.savePlayTime();
      this.keepTime();
      if (document.hidden && !this.coop && (this.activeChamber || this.overworld)) this.setMenu(true);
    });
  }

  private setMenu(open: boolean): void {
    if (open && (this.unfolding || this.hud.isModalOpen() || this.guide.isOpen() || this.taraMeeting.isOpen() ||
      this.trials.isOpen() || this.letters.isOpen() || this.settings.isOpen() || this.book.isOpen())) return;
    this.menuOpen = open;
    this.menu.classList.toggle('hidden', !open);
    this.swallowInputFrame = true;
    if (!open) return;
    this.touch?.setVisible(false);
    this.narration.stopSpeaking();
    const stage = this.director.getCurrentStageIndex();
    const lock = this.director.getCurrentLockIndex();
    this.letters.refresh(stage);
    document.getElementById('pause-status')!.textContent = this.coop ? 'You are online: your team plays on.' : '';
    document.getElementById('pause-name')!.textContent = this.overworld ? 'The Island' : CHAPTERS[stage].name;
    document.getElementById('pause-goal')!.textContent = this.overworld ? 'Find the next shrine.' : goalFor(stage, lock)?.how ?? '';
    document.getElementById('pause-note')!.textContent = this.coop
      ? this.coop.isHost && this.coop.friends.length ? 'The room is yours: returning to the main menu closes it for your friends too.' : 'Returning to the main menu leaves the room.'
      : stage === this.progress.getFurthestStage() ? 'Saved. Continue brings you back to this puzzle.' : 'A replay. Your place in the campaign is safe.';
    for (const selector of ['#pause-letter', '#pause-trials', '#pause-friends', '[data-target="btn-reset-lock"]', '[data-target="btn-book"]']) {
      this.menu.querySelector(selector)!.classList.toggle('hidden', !!this.overworld);
    }
    // The open world has its own map and satchel; chapters, letters and puzzles belong to the Journey.
    this.menu.querySelector('#pause-hunt')!.textContent = this.world.active ? this.world.huntWord : '';
    for (const id of ['#pause-map', '#pause-bag', '#pause-hunt']) this.menu.querySelector(id)!.classList.toggle('hidden', !this.world.active);
    this.menu.querySelector('[data-target="btn-chapters"]')!.classList.toggle('hidden', this.world.active);
    if (this.world.active) for (const s of ['#pause-letter', '#pause-trials', '[data-target="btn-book"]']) this.menu.querySelector(s)!.classList.add('hidden');
    if (this.roads.active) {
      const r = this.roads;
      document.getElementById('pause-name')!.textContent = ROADS[stage].names[r.leg];
      document.getElementById('pause-goal')!.textContent = mission(stage, r.leg) + ' ' + ROADS[stage].rule;
      if (!this.coop) document.getElementById('pause-note')!.textContent = stage === 3
        ? 'Resume from the start of your current wave.' : 'Your position and lights are saved as you go.';
      if (this.coop?.isHost && stage === 3) document.getElementById('pause-status')!.textContent = 'Combat paused for your team';
      this.menu.querySelector('[data-target="btn-reset-lock"]')!.classList.add('hidden');
    }
    if (this.duel.active) {
      document.getElementById('pause-name')!.textContent = 'Duel 1v1';
      document.getElementById('pause-goal')!.textContent =
        'Win three rounds. Grab weapons from the rim, use all twelve siddhis with 1–9, 0, - and =.';
      if (!this.coop) document.getElementById('pause-note')!.textContent = 'Playing the shadow bot. Host an online room to duel a friend.';
      this.menu.querySelector('[data-target="btn-reset-lock"]')!.classList.add('hidden');
    }
    if (this.expedition.active) {
      const w = worldFor(this.expedition.dim);
      document.getElementById('pause-name')!.textContent = `Expedition ${w.dim}D · ${w.name}`;
      document.getElementById('pause-goal')!.textContent = 'Take three relics, then defeat ' + w.guardian + '. ' + w.laws[0];
      if (!this.coop) document.getElementById('pause-note')!.textContent = 'Progress saves at the start of each room.';
      this.menu.querySelector('[data-target="btn-reset-lock"]')!.classList.add('hidden');
    }
    if (this.world.active) {
      document.getElementById('pause-name')!.textContent = 'Open world';
      const { goal, how } = this.world.status();
      document.getElementById('pause-goal')!.textContent = [goal, how].filter(Boolean).join('\n') || 'Light the twelve ascents, in any order that opens to you.';
      if (!this.coop) document.getElementById('pause-note')!.textContent = 'Lights, errands and seeds save as you find them.';
      else if (!this.coop.isHost) document.getElementById('pause-note')!.textContent = 'What you win here is added to your own world, and this one is kept in this browser too: you can carry it on later, with anyone. Returning to the main menu leaves the room.';
      this.menu.querySelector('[data-target="btn-reset-lock"]')!.classList.add('hidden');
    }
    if (this.story.active) {
      const tale = TALES[this.story.dim];
      document.getElementById('pause-name')!.textContent = `Story mode ${this.story.dim}D · ${tale.title}`;
      document.getElementById('pause-goal')!.textContent = `Climb to the light. E · ${tale.power}: ${tale.how}`;
      if (!this.coop) document.getElementById('pause-note')!.textContent = 'Progress saves at every tīrtha.';
      this.menu.querySelector('[data-target="btn-reset-lock"]')!.classList.add('hidden');
    }
    this.portraits.open(stage, formFor(stage) === 'human', this.coop?.me.color, this.world.active);
    document.getElementById('pause-resume')!.focus();
  }

  private goHome(): void {
    this.savePlayTime();
    this.setMenu(false);
    this.leaveRoom();
    this.closeOverworld();
    this.clearStage();
    this.director.endRun();
    this.guide.setChipVisible(false);
    this.guide.close();
    this.narration.discardQueued();
    this.eyePanel.render(null);
    this.senseView = null;
    this.cartesian.setVisible(false);
    this.powerCard.setBar([], []);
    this.touch?.setVisible(false);
    this.journeyMode = false;
    this.attractMode = true;
    this.juice.clear();
    this.hud.showTitleScreen();
    this.refreshContinue();
    this.front.reset();
    this.refreshEarthButtons();
  }

  /** `returnedFrom`: the gate just walked. */
  private openOverworld(opts: { prologue?: boolean; welcome?: boolean; returnedFrom?: number; newlyCleared?: boolean } = {}): void {
    this.audio.unlock();
    this.closeOverworld();
    this.clearStage();
    this.attractMode = false;
    this.hud.showOverworldMode();
    this.creatureCard.close();
    this.closePowerCard();
    this.guide.close();
    this.narration.discardQueued();
    this.cartesian.setVisible(false);
    this.eyePanel.render(null);
    this.senseView = null;
    this.touch?.setVisible(false);
    this.powerCard.setBar([], []);
    this.hud.setControlsOverride('<strong>SPACE</strong> Enter / use');
    const ow = new Overworld(this.scene, this.camera, {
      audio: this.audio,
      onEnterGate: (gate) => this.enterGate(gate),
      onFinale: () => this.finale(),
      say: (lines) => this.guide.say(lines),
      callForAttention: () => this.guide.attention(true),
    });
    ow.enter(this.cleared, opts.returnedFrom ?? null, false);
    this.overworld = ow;
    document.getElementById('island-menu')!.classList.remove('hidden');
    this.guide.setSpeaker(GUIDE_NAME);
    this.post.setRealisticOutput(ow.realisticOutput);
    this.post.cleanLens = true;
    this.guide.setChipVisible(true);
    this.worldChanged(0.8);

    const point = () => this.overworld?.pointToObjective();
    if (opts.prologue) {
      this.guide.say(PROLOGUE_LINES, point);
    } else if (opts.returnedFrom !== undefined && opts.newlyCleared) {
      const stages = GATE_STAGES[opts.returnedFrom];
      const naradaLines = getStageStory(stages[stages.length - 1]).narada.locks;
      const farAway = `(Far away, Nārada’s veena: “${naradaLines[naradaLines.length - 1]}”)`;
      this.guide.say([farAway, ...(RETURN_LINES[opts.returnedFrom] ?? [])], point);
    } else if (opts.welcome) {
      this.guide.say([WELCOME_BACK], point);
    } else {
      point();
    }
  }

  private closeOverworld(): void {
    this.guide.setSpeaker();
    if (!this.overworld) return;
    this.post.cleanLens = false;
    this.overworld.dispose();
    this.overworld = null;
    document.getElementById('island-menu')!.classList.add('hidden');
  }

  /** Earth's powers: every siddhi once the journey is done, those earned so far after 0D, or null (not yet). */
  private earthPowers(): ReadonlySet<SiddhiId> | undefined | null {
    if (isEarthUnlocked(getBrowserStorage())) return undefined;
    const furthest = this.progress.getFurthestStage();
    return furthest >= 1 ? abilitiesFor(gateOfStage(furthest)) : null;
  }

  /** WALK ON EARTH shows from the end of 0D on, and never in a co-op room (Earth is solo). */
  private refreshEarthButtons(): void {
    document.getElementById('btn-island')!.classList.toggle('hidden', !!this.coop);
    this.hud.setEarthVisible(!this.coop && this.earthPowers() !== null);
  }

  private openEarth(): void {
    const held = this.earthPowers();
    if (this.coop || held === null) return;
    this.audio.unlock();
    this.closeOverworld();
    this.clearStage();
    this.attractMode = false;
    this.hud.showOverworldMode();
    this.creatureCard.close();
    this.closePowerCard();
    this.guide.close();
    this.guide.setChipVisible(false);
    this.narration.discardQueued();
    this.cartesian.setVisible(false);
    this.eyePanel.render(null);
    this.senseView = null;
    this.touch?.setVisible(false);
    this.powerCard.setBar([], []);
    this.hud.setControlsOverride('<strong>SPACE</strong> Use');
    const earth = new Earth(this.scene, this.camera, { audio: this.audio, renderer: this.post.renderer, held, onLeave: () => this.closeEarth() });
    earth.enter();
    this.earthWorld = earth;
    this.post.setRealisticOutput(earth.realisticOutput);
    this.post.cleanLens = true;
    document.getElementById('btn-earth-home')?.classList.remove('hidden');
    this.worldChanged(0.8);
  }

  private disposeEarth(): void {
    if (!this.earthWorld) return;
    this.earthWorld.dispose();
    this.earthWorld = null;
    document.getElementById('btn-earth-home')?.classList.add('hidden');
    this.post.cleanLens = false;
  }

  /** Esc or GO HOME returns to the interactive title. */
  private closeEarth(): void {
    if (!this.earthWorld) return;
    this.disposeEarth();
    this.touch?.setVisible(false);
    this.director.endRun(); // the finale never completes a stage, so the run would stay "active" behind the title
    this.attractMode = true;
    this.juice.clear();
    this.hud.showTitleScreen();
    this.refreshEarthButtons();
    this.worldChanged(0.8);
  }

  /** Take the current stage (and its sky statue, Watcher and Earth) out of the scene. */
  private clearStage(): void {
    this.roads.close();
    this.duel.close();
    this.expedition.close();
    this.story.close();
    this.world.close();
    this.trials.close();
    this.letters.close();
    this.trials.progress.clearParty();
    this.horizon?.dispose();
    this.horizon = null;
    if (this.activeChamber) {
      this.activeChamber.dispose();
      this.activeChamber = null;
    }
    if (this.skyStatue) {
      this.scene.remove(this.skyStatue.group);
      this.skyStatue.dispose();
      this.skyStatue = null;
    }
    if (this.skyWatcher) {
      this.scene.remove(this.skyWatcher.mesh);
      this.skyWatcher.dispose();
      this.skyWatcher = null;
    }
    if (this.earth) {
      this.scene.remove(this.earth.group);
      this.earth.dispose();
      this.earth = null;
    }
  }

  /** Walk through a gate: its first world (the higher gates hold two or three, played in a row). */
  private enterGate(gate: number): void {
    const stage = GATE_STAGES[Math.max(0, Math.min(GATE_COUNT - 1, gate))][0];
    this.closeOverworld();
    this.guide.close();
    this.journeyMode = true;
    if (!this.director.isRunActive()) this.director.startNewRun(stage);
    else this.director.jumpToStage(stage);
    this.hud.showGameplayHUD();
    this.mountStage(stage);
    this.showCreatureCard(stage);
    this.worldChanged(0.9);
    this.audio.playBreakoutRiser(stage);
  }

  /** All eight gates walked: Ajita sits beneath the flowering Nāga tree. */
  private finale(): void {
    this.audio.playBreakoutRiser(7);
    const lines = [...FINALE_LINES];
    if (Overworld.walkedTwelfth()) lines.splice(3, 0, ...TWELFTH_FINALE);
    if (this.overworld?.getAbilities().has('rainbow')) lines.push(RAINBOW_FINALE);
    this.guide.say(lines, () => {
      unlockEarth(getBrowserStorage());
      this.refreshEarthButtons();
      this.savePlayTime();
      const seconds = this.progress.checkpoint().seconds;
      this.progress.clear();
      this.refreshContinue();
      this.cleared = 0;
      this.guide.setChipVisible(false);
      this.hud.showCompletionScreen(this.director.getTotalRunSeconds(), this.director.getSplits(), undefined, taraHome(), seconds);
    });
  }

  /** G on the island: talk to Patra. */
  private openIslandMenu(ow: Overworld): void {
    const options: GuideOption[] = [];
    options.push({
      label: 'Where do I go next?',
      run: () => {
        const i = ow.objectiveIndex();
        this.guide.say([i >= GATE_COUNT ? 'The Nāga tree is flowering! Walk to it and press SPACE.' : WAY_LINES[i]]);
        ow.pointToObjective();
      },
    });
    options.push({
      label: 'What can my powers do?',
      run: () => {
        const mine = ABILITIES.filter((a) => ow.getAbilities().has(a.id));
        const boons = BOONS.filter((b) => ow.getBoons().has(b.id));
        this.guide.say(
          mine.length === 0
            ? ['No powers yet! Each shrine gate gives you one. Walk to the first gate and see.']
            : [
                'Tip: click any power at the top right to use it, or scroll (or , and .) to choose one and click anywhere.',
                ...mine.map((a) => `${a.name}${a.key ? ` (${a.key})` : ''}: ${a.what}`),
                ...boons.map((b) => `✦ ${b.name}${b.key ? ` (${b.key})` : ''}: ${b.what}`),
              ]
        );
      },
    });
    options.push({
      label: 'The Siddhi Codex: every power the old books name',
      run: () => {
        const holds = (p: string) => ow.getAbilities().has(p as never) || ow.getBoons().has(p as never);
        this.guide.say(codexPages(holds));
      },
    });
    options.push({
      label: 'Who am I?',
      run: () =>
        this.guide.say([
          PROLOGUE_LINES[1],
          this.cleared < GATE_COUNT
            ? 'And there’s something else about you, something old and wonderful. I’ll tell you when the tree flowers.'
            : 'The tree is flowering. Go and sit beneath it, and you’ll know.',
        ]),
    });
    options.push({ label: 'Tell me the story again', run: () => this.guide.say(PROLOGUE_LINES) });
    options.push({ label: 'Nothing, thanks!', run: () => {} });
    this.guide.menu('Yes, Ajita? What would you like to know?', options);
  }

  /** G: ask Nārada. He knows what you're doing, why it works, and who is watching. */
  private openGuideMenu(): void {
    if (this.guide.isOpen() || this.hud.isModalOpen() || this.book.isOpen()) return;
    if (this.overworld) {
      this.openIslandMenu(this.overworld);
      return;
    }
    if (!this.activeChamber || this.attractMode) return;
    const options: GuideOption[] = [];
    const stage = this.director.getCurrentStageIndex();
    const lock = this.director.getCurrentLockIndex();
    const story = getStageStory(stage);
    const info = dimensionInfo(stage);
    const meta = stageMeta(stage);
    options.push({
      label: 'What do I do here?',
      run: () => {
        const g = goalFor(stage, lock);
        this.guide.say(g ? [g.goal, g.how] : ['Look around and try every key. Something will answer.']);
      },
    });
    options.push({
      label: 'Give me a hint',
      run: () => {
        if (!this.activeChamber) return;
        this.director.hintSystem.triggerManualEcho();
        this.guide.say([this.ghostHint().replace(/<[^>]+>/g, '')]);
      },
    });
    // Stuck for a long time on one puzzle (not the breakout): Nārada can carry you past it
    const lastLock = meta.lockTitles.length - 1;
    const stuckFor = this.director.hintSystem.getLockElapsed();
    if (lock < lastLock && stuckFor >= HELP_PAST_AFTER_SECONDS) {
      options.push({
        label: 'Help me past this puzzle',
        run: () => {
          const field = this.activeChamber?.sharedFields?.().find((f) => f.kind === 'lock');
          if (!field) return;
          field.set(lock + 1);
          this.director.setLockIndex(lock + 1);
          this.hud.setLockProgress(meta, lock + 1);
          // Moving on may have said the lock's line and queued the next puzzle's instructions:
          // put "There!" in front of the instructions, so neither is lost
          this.narration.prepend(['There! Sometimes even the wisest need a helping hand. Ask me again whenever you are stuck.']);
          const intro = lockIntro(stage, lock + 1);
          if (intro) this.narration.say([intro]);
        },
      });
    }
    options.push({
      label: `What is ${meta.dimTag}, really?`,
      run: () =>
        this.guide.say([
          `${meta.dimTag} adds ${info.adds}.`,
          info.what,
          `For example: ${info.examples[0]}`,
          ...(info.asHuman ? [`And for a human like you: ${info.asHuman}`] : []),
          'There’s more in the Story Book (B): more examples, the real science, and everything I’ve said so far.',
        ]),
    });
    options.push({
      label: 'Who am I here?',
      run: () => this.guide.say([`You are ${youAre(stage)}.`, story.creature.kidLine]),
    });
    options.push({
      label: 'Who is watching me?',
      run: () => this.guide.say([`${story.watcher.name}, from one dimension up.`, story.watcher.kidLine, `Their gift: ${story.watcher.gift}.`]),
    });
    options.push({ label: 'Play the shadow trials', run: () => this.playTrials() });
    options.push({ label: 'Open the Story Book', run: () => this.book.open() });
    if (this.journeyMode && !this.coop) {
      options.push({ label: 'Take me back to the island', run: () => this.openOverworld() });
    }
    options.push({ label: 'Nothing, thanks!', run: () => {} });
    this.guide.menu('Nārāyaṇa, Nārāyaṇa! What would you like to know?', options);
  }

  /** Who you become and who watches: shown before every stage; the run timer waits for it. */
  private showCreatureCard(stageIndex: number, previousBreakoutLine?: string): void {
    this.cardBreakoutLine = previousBreakoutLine;
    this.creatureCard.setForms(
      formAvailable(stageIndex) ? stageIndex : -1,
      formFor(stageIndex),
      !this.coop || this.coop.isHost,
      this.coop?.host?.name ?? 'the host'
    );
    this.creatureCard.show(stageMeta(stageIndex), previousBreakoutLine);
    this.progress.recordStorySeen(stageIndex);
    this.narration.remember(CHAPTERS[stageIndex].hook);
    const intro = getStageStory(stageIndex).narada.intro;
    this.narration.remember(intro);
    // A road or the open world can mount a stage and replace its card in
    // the same turn. Only request the introduction if the card stays up.
    queueMicrotask(() => {
      if (this.creatureCard.isOpen() && this.director.getCurrentStageIndex() === stageIndex)
        this.narration.readScene('Nārada: ' + intro);
    });
  }

  private closePowerCard(): void {
    if (!this.powerCard.isOpen()) return;
    this.powerCard.close();
    this.swallowInputFrame = true;
  }

  /** On the card: play this stage as a human or as a being (the world behind is rebuilt). */
  private chooseForm(form: StageForm, fromNetwork = false): void {
    const stage = this.director.getCurrentStageIndex();
    if (!formAvailable(stage) || formFor(stage) === form) return;
    if (this.coop && !this.coop.isHost && !fromNetwork) return; // the host chooses for the team
    if (!fromNetwork) rememberForm(form, stage);
    if (this.coop?.isHost && !fromNetwork) this.coop.broadcastStage({ type: 'form', stage, form });
    // Nārada's queued lines were for the other form (and leave the story log with them)
    this.narration.discardQueued();
    this.mountStage(stage, form);
    this.director.setLockIndex(0);
    this.hud.setLockProgress(stageMeta(stage), 0);
    if (this.creatureCard.isOpen()) {
      // (Redraw the card for the new form; the story log already has this stage's intro)
      this.creatureCard.setForms(stage, formFor(stage), !this.coop || this.coop.isHost, this.coop?.host?.name ?? 'the host');
      this.creatureCard.show(stageMeta(stage), this.cardBreakoutLine);
      this.narration.readScene('Nārada: ' + getStageStory(stage).narada.intro);
    }
    else this.hud.showToast(form === 'being' ? `${STAGE_CATALOG[stage].dimTag}: PLAYING AS A BEING` : `${STAGE_CATALOG[stage].dimTag}: PLAYING AS A HUMAN`, 2);
  }

  private beginStageFromCard(): void {
    if (!this.creatureCard.isOpen()) return;
    this.narration.stopSpeaking();
    this.creatureCard.close();
    this.hud.recallGoal(); // (its time to be read starts now, not under the card)
    this.swallowInputFrame = true;
    // The explanation keeps going while you play, a line at a time
    const stage = this.director.getCurrentStageIndex();
    const info = dimensionInfo(stage);
    const first = lockIntro(stage, 0);
    // Tārā, back home (4D up), and at 4D the story of Kakudmi: time runs differently up the ladder
    const tara = stage >= 4 ? taraAt(stage) : null;
    this.narration.prepend([
      info.projection,
      ...(first ? [first] : []),
      ...(tara ? [`Meanwhile, back home: ${tara.line}`] : []),
      ...(stage === 4 ? KAKUDMI_LINES : []),
      // (The poem belongs to the stage's own form: a human visiting 2D isn't the flatworm)
      ...(formFor(stage) === defaultForm(stage) || hasBeingForm(stage) ? [`“${STAGE_CATALOG[stage].poeticScript}”`] : []),
    ]);
    if (stage === this.progress.getFurthestStage()) this.chapterAt(stage, 'chamber');
    // 3D: your little sister finds you (once a journey)
    if (stage === 3 && !metTara()) this.taraMeeting.open(() => (this.swallowInputFrame = true));
  }

  /** Which form to build a stage in: the host's (co-op guests), else the one you chose last. */
  private formToMount(stageIndex: number, wanted?: StageForm): StageForm {
    if (!formAvailable(stageIndex)) return defaultForm(stageIndex);
    if (wanted) return wanted;
    const host = this.coop && !this.coop.isHost ? this.coop.host : null;
    if (host && host.stage === stageIndex && host.form) return host.form;
    return preferredForm(stageIndex);
  }

  private mountStage(stageIndex: number, form?: StageForm): void {
    this.roads.close();
    this.duel.close();
    this.expedition.close();
    this.story.close();
    this.world.close();
    this.trials.close();
    this.letters.close();
    this.trialsVisited = false;
    if (this.menuOpen) this.setMenu(false);
    this.hud.closeChapterModal();
    this.letters.refresh(stageIndex);
    this.closeOverworld();
    this.disposeEarth(); // every way into a stage (M atlas, etc.) leaves Earth
    setActiveForm(this.formToMount(stageIndex, form));
    this.guide.close();
    this.narration.setStage(stageIndex, STAGE_CATALOG[stageIndex].dimTag);
    this.touch?.setStage(stageIndex);
    this.horizon?.dispose();
    this.horizon = null;
    if (this.activeChamber) {
      this.activeChamber.dispose();
      this.activeChamber = null;
    }

    const chamber = createChamber(stageIndex, formFor(stageIndex));
    let entering = true;
    const ctx: ChamberContext = {
      scene: this.scene,
      camera: this.camera,
      renderer: this.post.renderer,
      audio: this.audio,
      notifyLockSolved: (lockIdx) => this.onLockSolved(stageIndex, lockIdx),
      narrate: (lines) => this.narration.say(lines),
      narrateNow: (lines) => this.narration.interrupt(lines),
      ask: (prompt, options) => {
        this.narration.remember(prompt);
        this.guide.menu(
          prompt,
          options.map((o) => ({ label: o.label, run: () => { this.narration.remember(`You chose: ${o.label}`); o.run(); } })),
          true // a choice in the story must be answered (closing it could leave the puzzle waiting forever)
        );
      },
      tell: (lines, onDone) => {
        lines.forEach((l) => this.narration.remember(l));
        this.guide.say(lines, onDone);
      },
      notifyCenterToast: (msg, dur = 2.0) => this.hud.showToast(msg, dur),
      notifyHintText: (msg, dur = 4.2) => this.hud.showHintBanner(msg, dur),
      hasPower: (id) => this.powers.has(id),
      grantPower: (id) => {
        // The chapter introduction teaches starting powers. Only an
        // ability discovered during play needs a second interruption.
        if (this.powers.grant(id) && !entering) {
          this.powerCard.show(id);
          this.audio.playBreakoutRiser(Math.max(0, stageIndex - 1));
        }
      },
    };
    this.powers.enterStage(stageIndex);

    chamber.enter(ctx);
    entering = false;
    this.activeChamber = chamber;
    if (!chamber.realisticOutput && stageIndex !== 0) {
      this.horizon = new Horizon(stageIndex);
      this.horizon.add(this.scene);
    }
    this.eyePanel.render(null);
    this.senseView = null;
    this.siddhiKey = '';
    this.companions.setStage(stageIndex, formFor(stageIndex));
    this.myReadyStage = -1;
    this.remotePatches = [];
    this.bindSharedWorld(stageIndex, chamber);
    if (this.coop && !this.coop.isHost) {
      this.awaitingHost = false;
      this.coop.requestSnapshot(this.sharedWorld.stage);
    }

    // The Watcher's vast cosmic form stands far behind this world, so the world stays in front.
    // (Off for now: the painted forms are being replaced by real 3D statues.)
    if (this.skyWatcher) {
      this.scene.remove(this.skyWatcher.mesh);
      this.skyWatcher.dispose();
      this.skyWatcher = null;
    }
    if (SHOW_PAINTED_SKY_GODS) this.skyWatcher = new CelestialWatcher(SKY_WATCHERS[stageIndex] ?? 'narada');
    if (this.skyStatue) {
      this.scene.remove(this.skyStatue.group);
      this.skyStatue.dispose();
      this.skyStatue = null;
    }
    // From 4D up, behind the dark worlds: HOME, seen from space (where Tārā is), smaller and spinning
    // faster every stage you climb (the colossal cosmic Watcher stands behind it, below)
    if (this.earth) {
      this.scene.remove(this.earth.group);
      this.earth.dispose();
      this.earth = null;
    }
    const isBeing = isBeingStage(chamber);
    if (stageIndex >= FIRST_EARTH_STAGE && (isBeing || !chamber.realisticOutput || EARTH_IN_HUMAN_WORLDS.has(stageIndex))) {
      const k = stageIndex - FIRST_EARTH_STAGE;
      const tara = taraAt(stageIndex);
      const dayLength = this.settings.prefs.calm ? Math.max(12, EARTH_DAY_SECONDS[k]) : EARTH_DAY_SECONDS[k];
      this.earth = new EarthFromSpace({ dayLength, label: tara ? `HOME · TĀRĀ IS ${tara.age}` : 'HOME', neon: !chamber.realisticOutput });
      // (In a being's world it stays up in the right corner, out of the puzzle's way)
      const [ex, ey] = isBeing ? [0.8, 0.62] : stageIndex === 4 ? [0.64, 0.73] : [0.3, 0.62];
      this.earth.place(this.camera, ex, ey, 115, EARTH_SIZE[k] * (isBeing ? 0.7 : 1));
      this.scene.add(this.earth.group);
    }
    // The Watcher in its cosmic form (Viśvarūpa): a body of stars and nebulae. From 4D up it is
    // colossal, towering behind the whole world (with Earth, home, hanging in front of it)
    const statueSpec = SKY_STATUES[stageIndex];
    if (statueSpec) {
      // (A human visiting 0D–2D sees the Watcher the way the human worlds do: colossal, in the sky)
      const colossal = stageIndex >= FIRST_EARTH_STAGE || (hasHumanForm(stageIndex) && formFor(stageIndex) === 'human');
      const fog = this.scene.fog as THREE.Fog | null;
      const nightSky = !!fog && fog.color.r * 0.2126 + fog.color.g * 0.7152 + fog.color.b * 0.0722 < 0.22;
      const darkWorld = !chamber.realisticOutput || EARTH_IN_HUMAN_WORLDS.has(stageIndex) || nightSky;
      // (Glowing-line worlds, being stages and 4D's tesseract: off to the right and dimmer, so the puzzle reads)
      const lineWorld = isBeing || !chamber.realisticOutput;
      const [sx, sy, sdist, ssize] = colossal
        ? lineWorld
          ? COLOSSAL_BEING_PLACEMENT
          : darkWorld
            ? COLOSSAL_PLACEMENT
            : COLOSSAL_DAY_PLACEMENT
        : (SKY_PLACEMENT[stageIndex] ?? SKY_PLACEMENT[0]);
      this.skyStatue = new CelestialStatue(statueSpec.id, {
        ...statueSpec,
        selfLight: statueSpec.selfLight ?? (chamber.realisticOutput ? 0.12 : 0.6),
        neon: !chamber.realisticOutput,
        cosmic: true,
        daylight: darkWorld ? undefined : fog?.color ?? new THREE.Color(0xe9d3ae),
        dim: colossal && lineWorld ? 0.42 : undefined,
      });
      void this.skyStatue.place(this.camera, sx, sy, sdist, ssize).catch((err) => console.warn('Statue failed to load', err));
      this.scene.add(this.skyStatue.group);
      if (chamber.getFocusPoint) this.statueFrom.copy(chamber.getFocusPoint());
      this.statueShift.set(0, 0, 0);
    }
    if (this.skyWatcher) {
    const [nx, ny, dist, size] = SKY_PLACEMENT[stageIndex] ?? SKY_PLACEMENT[0];
    this.skyWatcher.placeInView(this.camera, nx, ny, dist, size);
    this.skyWatcher.setGlow(chamber.realisticOutput ? 1 : 0.5); // neon worlds bloom anything bright
    this.scene.add(this.skyWatcher.mesh);
    }
    // Two-Eyes stages already show the missing axis as a full Watcher view
    // V reveals the alternate view in human-scale worlds.
    // A being already sees its whole dimension from outside: no side panel for it
    const being = chamber instanceof BeingStage;
    this.puzzleView = false;
    this.cartesian.setVisible(chamber.getSenseView || being ? false : chamber.drawHigherView ? this.higherViewPreferred : this.cartesianPreferred);
    this.post.setRealisticOutput(Boolean(chamber.realisticOutput));
    // The human-scale worlds are clear daylight, and the beings' worlds are fine glowing lines: no lens fringing
    this.post.cleanLens = Boolean(chamber.drawHigherView) || being || stageIndex <= 4;
    this.syncCartesianButton();
    this.hud.applyStageMetadata(stageMeta(stageIndex));
    this.syncPovButton();
  }

  private cycle3DPerspective(): void {
    if (this.activeChamber instanceof Chamber3D_Monolith) {
      this.activeChamber.cyclePerspective();
      this.syncPovButton();
    }
  }

  private syncPovButton(): void {
    if (!this.povBtnEl) return;
    if (this.activeChamber instanceof Chamber3D_Monolith) {
      this.povBtnEl.classList.remove('hidden');
      const label = this.activeChamber.getPerspectiveLabel();
      if (label !== this.lastPovLabel) {
        this.lastPovLabel = label;
        this.povBtnEl.innerHTML = `<span class="keycap">C</span> ${label}`;
      }
    } else {
      this.povBtnEl.classList.add('hidden');
      this.lastPovLabel = '';
    }
  }

  private bindSharedWorld(stage: number, chamber: ChamberController): void {
    this.sharedWorld.bind(worldKey(stage, formFor(stage)), [
      ...(chamber.sharedFields?.() ?? []),
      ...this.trials.progress.bind(stage),
      ...this.roads.fields(stage),
      ...this.duel.fields(),
      ...this.expedition.fields(),
      ...this.story.fields(),
      ...this.world.fields(),
    ]);
  }

  private playTrials(): void {
    if (!this.activeChamber || this.trials.isOpen()) return;
    const rank = this.teamSize > 1 ? Math.max(0, [...this.teamJobs.keys()].indexOf('self')) : 0;
    this.trialsVisited = true;
    this.touch?.setVisible(false);
    this.narration.setHeld(true);
    this.trials.enter(this.director.getCurrentStageIndex(), rank, this.teamSize > 1);
  }

  private receiveWorldChanges(now: number): void {
    if (!this.coop || this.awaitingHost) return;
    for (const msg of this.remotePatches) {
      if (msg.stage === this.sharedWorld.stage) {
        this.sharedWorld.applyRemote(msg.patch, msg.fromHost, this.coop.isHost, now, msg.versions);
      }
    }
    this.remotePatches = [];
  }

  private sendWorldChanges(now: number): void {
    if (!this.coop || this.awaitingHost || !this.director.isRunActive()) return;
    const patch = this.sharedWorld.collectLocal(this.coop.isHost, now);
    if (patch) this.coop.publishWorld(this.sharedWorld.stage, patch, this.sharedWorld.versionsOf(patch));
    if (this.coop.isHost && now - this.lastFullSnapshot > 3000) {
      this.lastFullSnapshot = now;
      this.publishSnapshot(this.coop);
    }
  }

  /** A lock was solved. */
  private onLockSolved(stage: number, c: number): void {
    const meta = stageMeta(stage);
    const lastLock = meta.lockTitles.length - 1;
    const next = Math.min(lastLock, c + 1);
    this.director.setLockIndex(next);
    this.hud.setLockProgress(meta, next);
    if (this.restoring) return;
    if (c < lastLock) this.progress.recordLock(stage, next, formFor(stage));
    // A moment to enjoy it (the breakout of the last stage has its own fanfare)
    if (c < lastLock) {
      this.hud.popLockPip(c);
      this.juice.stageClear(c + 1, meta.lockTitles.length, meta.lockTitles[c], meta.lockTitles[next], meta.accentHex);
      this.transitionWarp = Math.max(this.transitionWarp, 0.22);
    }
    // Nārada explains what just happened; his breakout line opens the next stage's card
    const lines = getStageStory(stage).narada.locks;
    if (c < lastLock && c < lines.length - 1 && lines[c]) {
      this.narration.interrupt([lines[c]]);
    }
    // …and what the next puzzle is about (the human-scale worlds tell this themselves)
    const intro = lockIntro(stage, next);
    if (intro) this.narration.say([intro]);
  }

  /** A world's ten siddhis are shared out over its stages (all ten once you break out). */
  private giveStageSiddhis(stage: number, lock: number, completed: boolean): void {
    const key = `${stage}:${lock}:${completed}`;
    if (key === this.siddhiKey) return;
    this.siddhiKey = key;
    const total = stageMeta(stage).lockTitles.length;
    const fresh = this.stageSiddhis.grantUpTo(stage, siddhisEarned(lock, total, completed));
    if (fresh.length === 0) return;
    const last = fresh[fresh.length - 1];
    const msg =
      fresh.length === 1
        ? `✦ SIDDHI GAINED · ${last.name}: ${last.gloss} (${last.source})`
        : `✦ ${fresh.length} SIDDHIS GAINED · ${fresh.map((f) => f.name).join(' · ')}`;
    this.juice.siddhiGained(last.name, `${last.gloss} (${last.source})`, fresh.length - 1);
    this.narration.remember(`${msg} · ${this.stageSiddhis.count()} of ${STAGE_SIDDHI_COUNT} stage siddhis are yours.`);
    this.audio.playPulse(784, 0.1, 'sine');
  }

  private resetLock(): void {
    this.activeChamber?.resetCurrentLock();
  }

  private ghostHint(): string {
    return this.activeChamber?.triggerGhostHint() ?? '';
  }

  private fireGhostHint(): void {
    if (!this.activeChamber) return;
    this.director.hintSystem.triggerManualEcho();
    this.hud.recallGoal();
    const msg = this.ghostHint();
    this.hud.showHintBanner(msg, 4.8);
    this.audio.playPulse(528, 0.16, 'sine');
  }

  private restoreView = false;

  private toggleTimes(): void {
    const show = !this.hud.showingTimes();
    if (show) this.restoreView = this.cartesian.isVisible();
    this.cartesian.setVisible(!show && this.restoreView);
    this.hud.setTimes(show);
    this.syncCartesianButton();
  }

  private toggleCartesian(): void {
    if (this.activeChamber instanceof BeingStage) {
      this.hud.showToast('A BEING ALREADY SEES ITS WHOLE DIMENSION: NO SIDE VIEW HERE', 1.8);
      return;
    }
    this.hud.setTimes(false);
    const shown = this.cartesian.toggle();
    if (this.activeChamber?.drawHigherView) this.higherViewPreferred = shown;
    else if (!this.activeChamber?.getSenseView) this.cartesianPreferred = shown;
    this.syncCartesianButton();
  }

  private syncCartesianButton(): void {
    if (this.cartesianBtnEl) {
      const open = this.cartesian.isVisible();
      this.cartesianBtnEl.classList.toggle('hidden', this.activeChamber instanceof BeingStage);
      this.cartesianBtnEl.setAttribute('aria-expanded', String(open));
      this.cartesianBtnEl.innerHTML = `<span class="keycap">V</span> ${open ? 'Hide' : 'Show'} view`;
    }
  }

  /**
   * 3D creatures have two eyes: draw each eye's own view straight into its window in the
   * senses panel (scissored viewports on the main canvas, so no extra GPU readbacks).
   */
  /** Work out who holds which power in this stage (re-checked every frame as friends come and go). */
  private updateJobs(): void {
    const coop = this.coop;
    const stage = this.director.getCurrentStageIndex();
    this.teamJobs.clear();
    if (!coop) {
      this.teamSize = 1;
      this.blockedKeys = new Set();
      return;
    }
    const team = [coop.me, ...coop.friends.filter((f) => f.running && f.stage === stage && (f.form ?? defaultForm(f.stage)) === formFor(stage))].sort(
      (a, b) => PLAYER_COLORS.indexOf(a.color) - PLAYER_COLORS.indexOf(b.color)
    );
    this.teamSize = team.length;
    team.forEach((p, rank) => this.teamJobs.set(p.id, { name: p.name, jobs: jobsFor(stage, rank, team.length) }));
    const mine = this.teamJobs.get('self')?.jobs ?? [0, 1, 2];
    this.blockedKeys = blockedKeys(
      stage,
      mine,
      this.teamSize,
      this.director.getCurrentLockIndex(),
      stageMeta(stage).lockTitles.length - 1
    );

    // Puzzles with a part for every player: nobody's keys are blocked, and the chip says your part
    const teamInfo = {
      rank: Math.max(0, team.findIndex((p) => p.id === 'self')),
      size: team.length,
      colours: team.map((p) => p.color),
      host: !this.coop || this.coop.isHost,
    };
    const teamChamber = this.activeChamber;
    teamChamber?.setTeam?.(teamInfo);
    const free = teamChamber?.freeTeamPlay?.() ?? false;
    if (free) this.blockedKeys = new Set();
    const part = free && this.teamSize > 1 ? teamChamber?.teamPart?.() ?? null : null;

    let html: string | null = null;
    if (part) {
      html = `YOUR PART · ${part}`;
    } else if (this.teamSize > 1 && !free) {
      const jobs = mine.map((j) => jobInfo(stage, j)).filter((j) => j.keys.length > 0 || mine.length === 1);
      const shown = jobs.length > 0 ? jobs : [jobInfo(stage, mine[0])];
      html = `YOUR JOB · ${shown.map((j) => `<b>${j.title}</b> ${j.what}`).join(' · ')}`;
    }
    if (html !== this.lastJobHtml) {
      this.lastJobHtml = html ?? '';
      this.jobChip.classList.toggle('hidden', !html);
      this.jobChip.innerHTML = html ?? '';
    }
    this.creatureCard.setJob(html ? `${html.replace('YOUR JOB ·', 'YOUR JOB IN THIS WORLD ·')}` : null);
  }

  /** Your own creature always moves; other players' powers are theirs alone. */
  private filterForMyJob(snapshot: InputState, now: number): InputState {
    if (this.blockedKeys.size === 0) return snapshot;
    for (const k of snapshot.justPressed) {
      if (this.blockedKeys.has(k)) {
        this.noteSomeoneElsesJob(k, now);
        break;
      }
    }
    return {
      ...snapshot,
      keys: new Set([...snapshot.keys].filter((k) => !this.blockedKeys.has(k))),
      justPressed: new Set([...snapshot.justPressed].filter((k) => !this.blockedKeys.has(k))),
    };
  }

  private noteSomeoneElsesJob(key: string, now: number): void {
    if (now - this.lastBlockedNote < 1500) return;
    this.lastBlockedNote = now;
    const stage = this.director.getCurrentStageIndex();
    for (const [id, p] of this.teamJobs) {
      if (id === 'self') continue;
      const job = p.jobs.map((j) => jobInfo(stage, j)).find((j) => j.keys.includes(key));
      if (job) {
        this.hud.showHintBanner(`That's ${p.name}'s job here: ${job.title}. ${job.what}`, 4);
        return;
      }
    }
  }

  /** The clock the world runs on: the host's in co-op, so moving things are in step for everyone. */
  private worldTime(): number {
    return this.coop && !this.coop.isHost ? this.elapsed + this.clockOffset : this.elapsed;
  }

  private followHostClock(dt: number): void {
    const host = this.coop?.host;
    if (!host || !host.t) return;
    // The host's last report is a few frames old by now, and took half a round trip to arrive;
    // nudge gently toward where their clock is now (no visible jumps)
    const target = host.t + (performance.now() - host.lastSeen + host.rtt / 2) / 1000 - this.elapsed;
    const diff = target - this.clockOffset;
    this.clockOffset += Math.abs(diff) > 2 ? diff : diff * Math.min(1, dt * 2);
  }

  /** Co-op: the team rises to the next dimension only when every player has broken out. */
  private checkTeamBreakout(now: number): void {
    const coop = this.coop;
    if (!coop) return;
    const stage = this.director.getCurrentStageIndex();
    if (this.myReadyStage !== stage) return;
    const team = [coop.me, ...coop.friends.filter((f) => f.running)];
    const waitingFor = team.filter((p) => p.id !== 'self' && p.ready !== stage);
    if (waitingFor.length > 0) {
      if (now - this.lastWaitToast > 1500) {
        this.lastWaitToast = now;
        const names = waitingFor.map((p) => p.name).join(' and ');
        this.hud.showToast(`YOU BROKE THROUGH! WAITING FOR ${names.toUpperCase()}…`, 1.6);
      }
      return;
    }
    if (coop.isHost) {
      this.crossingAfterBreakout(stage);
    }
  }

  private crossingAfterBreakout(stage: number): void {
    this.openPart(stage, 'road');
  }

  /** Finish the current stage: next stage (with its creature card), or the ending after 11D. */
  /** `form`: how to play the next stage (a co-op guest is told the host's). */
  private completeStage(form?: StageForm): void {
    this.chapterAt(this.director.getCurrentStageIndex(), null);
    queueMicrotask(() => this.refreshEarthButtons()); // after this stage is recorded: Earth may open, or gain powers
    this.roads.close();
    this.duel.close();
    this.expedition.close();
    this.story.close();
    this.world.close();
    const finishedStage = this.director.getCurrentStageIndex();
    // Solo journey: the last world behind a gate walks you back out to the island
    if (this.journeyMode && !this.coop && endsGate(finishedStage)) {
      this.director.completeCurrentStage();
      const gate = gateOfStage(finishedStage);
      const newlyCleared = gate === this.cleared;
      if (newlyCleared) this.cleared += 1;
      const nextStage = GATE_STAGES[Math.min(this.cleared, GATE_COUNT - 1)][0];
      this.progress.recordReached(nextStage);
      this.refreshContinue();
      if (newlyCleared && abilitiesGrantedBy(gate).length > 0) this.audio.playLockChime(finishedStage);
      this.openOverworld({ returnedFrom: gate, newlyCleared });
      return;
    }
    const outcome = this.director.completeCurrentStage();
    if (outcome.finishedOuroboros) {
      // The loop is closed: back to the spark, and the ending
      unlockEarth(getBrowserStorage());
      this.refreshEarthButtons();
      this.savePlayTime();
      const seconds = this.progress.checkpoint().seconds;
      this.progress.clear();
      this.refreshContinue();
      // Nārada's last word, from the 11D you just played (human or being), before 0D is built
      const lastLines = getStageStory(STAGE_CATALOG.length - 1).narada.locks;
      this.mountStage(0);
      this.hud.showCompletionScreen(this.director.getTotalRunSeconds(), this.director.getSplits(), lastLines[lastLines.length - 1], taraHome(), seconds);
    } else {
      const prevLines = getStageStory(outcome.nextStage.index - 1).narada.locks;
      const breakoutLine = prevLines[prevLines.length - 1];
      this.progress.recordReached(outcome.nextStage.index);
      this.mountStage(outcome.nextStage.index, form);
      this.refreshContinue(); // (now in the form it is built in)
      this.narration.remember(breakoutLine);
      this.showCreatureCard(outcome.nextStage.index, breakoutLine);
      this.worldChanged(1.0);
    }
  }

  private renderStereoEyes(view: StereoView): void {
    const rects = this.eyePanel.getStereoRects();
    if (!rects) return;
    const renderer = this.post.renderer;
    const screenH = window.innerHeight;
    const hidden = view.hideWhileRendering.filter((o) => o.visible);
    hidden.forEach((o) => (o.visible = false));
    renderer.setScissorTest(true);
    for (const [rect, eye] of [
      [rects.left, view.leftEye],
      [rects.right, view.rightEye],
    ] as const) {
      if (rect.width < 4 || rect.height < 4) continue;
      const y = screenH - rect.bottom;
      eye.aspect = rect.width / rect.height;
      eye.updateProjectionMatrix();
      renderer.setViewport(rect.left, y, rect.width, rect.height);
      renderer.setScissor(rect.left, y, rect.width, rect.height);
      renderer.render(view.scene, eye);
    }
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, window.innerWidth, screenH);
    hidden.forEach((o) => (o.visible = true));
  }

  private onResize = (): void => {
    this.horizon?.resize();
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.post.resize(w, h);
  };

  /** A new world is on screen: the lens warp plus a short fade in from its own colour. */
  private worldChanged(warp: number): void {
    this.transitionWarp = warp;
    this.juice.clear();
    const stage = this.director.getCurrentStageIndex();
    const tint = this.overworld || this.earthWorld ? '#0b1a12' : STAGE_CATALOG[stage]?.accentHex ?? '#05060c';
    this.juice.dip(tint);
  }

  /** The shared world goes on without you: a friend may be in the middle of a fight, and the host moves the doubts. */
  private goOn(dt: number, now: number): void {
    if (this.activeChamber) {
      this.receiveWorldChanges(now);
      if (this.world.active) this.world.update(dt, null, this.post.renderer, this.settings.prefs.calm || this.reducedMotion.matches);
      this.sendWorldChanges(now);
    }
    const stage = this.director.getCurrentStageIndex();
    this.coop!.publishPresence(
      stage, this.director.isRunActive(), this.worldTime(), this.myReadyStage, null, null, formFor(stage)
    );
    this.keepGuestInSync(now);
  }
  /** Behind another tab no frames are drawn and timers doze, but a worker's do not: with friends in the open world, it keeps time. */
  private pulse: Worker | null = null;
  private keepTime(): void {
    this.pulse?.terminate();
    this.pulse = null;
    if (!document.hidden || !this.coop || !this.world.active) return;
    const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' }));
    this.pulse = new Worker(url);
    URL.revokeObjectURL(url);
    this.pulse.onmessage = () => {
      if (!document.hidden || !this.coop || !this.world.active) return this.keepTime();
      const now = performance.now(),
        // (a late beat makes up for itself, in steps no longer than a frame may be)
        gone = Math.min(1, (now - this.lastTime) / 1000);
      this.lastTime = now;
      if (this.awaitingHost) return this.keepGuestInSync(now);
      for (let left = gone; left > 0.001; left -= 0.05) {
        const dt = Math.min(0.05, left);
        this.elapsed += dt;
        this.goOn(dt, now);
      }
    };
  }

  private unfolding = false;
  private loop = (now: number): void => {
    requestAnimationFrame(this.loop);

    // Unfold (src/unfold) has the screen, the sound and the keys to itself
    const away = document.body.classList.contains('unfolding');
    if (away !== this.unfolding) this.audio.hush((this.unfolding = away));
    if (away) return void (this.lastTime = now);

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.post.adapt(dt);
    if (!this.attractMode && !this.menuOpen && !document.hidden) this.played += dt;
    this.pad.poll(dt, this.world.active ? 'open' : this.story.active ? 'story' : this.duel.active ? 'duel' : this.roads.arena ? 'temple' : this.expedition.active ? 'expedition' : this.onRoad ? 'road' : 'world');
    if (this.awaitingHost) this.keepGuestInSync(now);
    // Pause the chamber entirely, including its clocks and camera. In a
    // room, partners can each solve one trial or keep walking the stage.
    if (this.menuOpen) {
      const keys = this.input.getSnapshot().justPressed;
      this.portraits.update(dt, keys, this.settings.prefs.calm || this.reducedMotion.matches);
      if (keys.has('Escape')) this.setMenu(false);
      else if (!this.world.active && (keys.has('KeyM') || (keys.has('KeyB') && this.activeChamber))) {
        this.setMenu(false);
        if (keys.has('KeyM')) this.hud.openChapterModal();
        else this.book.open();
      } else if (keys.has('ArrowUp') || keys.has('ArrowDown')) {
        const options = [...this.menu.querySelectorAll<HTMLButtonElement>('nav button:not(.hidden)')];
        const i = options.findIndex((b) => b === document.activeElement);
        options[(i + (keys.has('ArrowDown') ? 1 : -1) + options.length) % options.length].focus();
      }
      if (!this.coop || !this.menuOpen) {
        this.input.endFrame();
        return;
      }
    }
    if (this.trials.isOpen() || this.letters.isOpen() || this.menuOpen) {
      if (this.coop && !this.awaitingHost) {
        this.elapsed += dt;
        if (this.activeChamber) {
          this.roads.suspend();
          this.duel.suspend();
          this.expedition.suspend();
          this.story.suspend();
        }
        this.goOn(dt, now);
      }
      if (this.letters.isOpen()) this.letters.update(dt, this.input.getSnapshot(), this.settings.prefs.calm || this.reducedMotion.matches);
      if (this.trials.isOpen()) this.trials.update(dt, this.settings.prefs.calm);
      this.input.endFrame();
      return;
    }
    if (this.chapterEnd.isOpen()) {
      const keys = this.input.getSnapshot().justPressed;
      if (!this.sadhanaPanel.isOpen() && ['Space', 'Enter', 'NumpadEnter'].some((k) => keys.has(k))) this.chapterEnd.close();
      this.input.endFrame();
      return;
    }
    // Freeze local simulation clocks as well as input while browsing.
    if (!this.coop && (this.hud.isMapOpen() || this.settings.isOpen() || this.book.isOpen() || this.lobby.isOpen())) {
      const keys = this.input.getSnapshot().justPressed;
      if (this.settings.isOpen()) {
        if (keys.has('Escape')) this.settings.close();
      } else if (this.book.isOpen()) {
        this.book.handleKeys(keys);
        this.book.updateShadow(now / 1000, dt, this.input.getSnapshot(), this.settings.prefs.calm);
        if (keys.has('KeyB') || keys.has('Escape')) this.book.close();
      } else if (this.hud.isMapOpen()) this.hud.mapKeys(keys);
      else if (keys.has('Escape')) this.lobby.close();
      this.input.endFrame();
      return;
    }
    this.elapsed += dt;
    this.transitionWarp = Math.max(0, this.transitionWarp - dt * 1.4);

    const snapshot = this.input.getSnapshot();

    // Nārada's dialogue box (and the Story Book) take the keys while open
    this.guide.update(dt);
    this.narration.setHeld(this.hud.isModalOpen() || this.book.isOpen() || this.guide.isOpen() || this.settings.isOpen() || this.taraMeeting.isOpen());
    if (this.taraMeeting.isOpen()) {
      this.taraMeeting.handleKeys(snapshot.justPressed);
      snapshot.justPressed.clear();
      snapshot.keys.clear();
    }
    if (this.settings.isOpen()) {
      if (snapshot.justPressed.has('Escape')) this.settings.close();
      snapshot.justPressed.clear();
      snapshot.keys.clear();
    }
    this.narration.update(dt);
    if (this.book.isOpen()) {
      this.book.handleKeys(snapshot.justPressed);
      this.book.updateShadow(this.elapsed, dt, snapshot, this.settings.prefs.calm);
      if (snapshot.justPressed.has('KeyB') || snapshot.justPressed.has('Escape')) this.book.close();
      snapshot.justPressed.clear();
      snapshot.keys.clear();
      this.swallowInputFrame = true;
    }
    if (this.guide.isOpen()) {
      this.guide.handleKeys(snapshot.justPressed);
      snapshot.justPressed.clear();
      snapshot.keys.clear();
    }
    if (this.guide.closedThisFrame) {
      this.guide.closedThisFrame = false;
      snapshot.justPressed.clear();
    }

    if (this.hud.isMapOpen()) {
      this.hud.mapKeys(snapshot.justPressed);
      snapshot.keys.clear();
    } else if (this.attractMode && !this.lobby.isOpen() && !this.book.isOpen() && !this.settings.isOpen() && !this.sadhanaPanel.isOpen() && !this.campaignPanel.isOpen()) {
      this.front.keys(snapshot.justPressed);
    }

    // The creature card is dismissed here (not in a DOM handler) so the same key press can be
    // swallowed instead of also counting as a puzzle input.
    if (this.creatureCard.isOpen()) {
      const jp = snapshot.justPressed;
      if (jp.has('Escape') && this.creatureCard.detailsOpen()) {
        this.creatureCard.setDetails(false);
        jp.clear();
      }
      if (jp.has('KeyM')) {
        this.hud.openChapterModal();
        jp.clear();
      }
      if (jp.has('KeyB')) {
        // The Story Book opens over the card (the card waits underneath)
        this.book.open();
        jp.clear();
      }
      // 1 / 2: play as a human / as a being (5D–11D)
      if (jp.has('Digit1')) this.chooseForm('human');
      if (jp.has('Digit2')) this.chooseForm('being');
      if (jp.has('Space') || jp.has('Enter') || jp.has('NumpadEnter') || jp.has('Escape')) {
        this.beginStageFromCard();
      }
    } else if (this.powerCard.isOpen()) {
      const jp = snapshot.justPressed;
      if (jp.has('Space') || jp.has('Enter') || jp.has('NumpadEnter') || jp.has('Escape')) {
        this.closePowerCard();
      }
    }
    if (this.swallowInputFrame) {
      this.swallowInputFrame = false;
      snapshot.justPressed.clear();
    }

    // A full-screen introduction hides the chamber. No render or
    // puzzle ticks are needed until the solo player enters.
    if (!this.coop && this.creatureCard.isOpen()) {
      this.input.endFrame();
      return;
    }

    // Global hotkeys
    if (snapshot.justPressed.has('Escape') && this.world.active && this.world.dismiss()) snapshot.justPressed.delete('Escape');
    if (snapshot.justPressed.has('Escape')) {
      if (!this.hud.isModalOpen() && (this.activeChamber || this.overworld)) {
        this.setMenu(true);
        this.input.endFrame();
        return;
      }
      if (this.earthWorld && this.hud.isModalOpen()) snapshot.justPressed.delete('Escape'); // Esc closes the modal; stay on Earth
      this.hud.closeChapterModal();
      this.lobby.close();
    }
    if (!this.hud.isModalOpen()) {
      if (snapshot.justPressed.has('KeyL') && this.activeChamber && !this.world.active) { // (in the open world it calls a creature)
        this.letters.open(this.director.getCurrentStageIndex());
        this.input.endFrame();
        return;
      }
      if (snapshot.justPressed.has('KeyM') && !this.world.active) this.hud.toggleChapterModal(); // (out there it drops the gates of a race)
      if (snapshot.justPressed.has('Tab') && !this.onRoad && this.activeChamber) this.toggleTimes();
      if (snapshot.justPressed.has('KeyH') && !this.onRoad) {
        if (this.blockedKeys.has('KeyH')) this.noteSomeoneElsesJob('KeyH', now);
        else this.fireGhostHint();
      }
      if (snapshot.justPressed.has('KeyV') && !this.onRoad) this.toggleCartesian();
      if (this.coop && this.activeChamber && !this.attractMode && !this.duel.active && !this.world.active) {
        for (let i = 0; i < 4; i++) if (snapshot.justPressed.has(`Digit${i + 1}`)) this.sendEmote(i);
      }
      if (snapshot.justPressed.has('KeyB') && this.activeChamber && !this.attractMode && !this.world.active) {
        this.book.open();
        snapshot.justPressed.clear();
      }
      if (!this.onRoad && snapshot.justPressed.has('KeyG') && (this.overworld || this.activeChamber) && !this.guide.isOpen()) {
        this.openGuideMenu();
        snapshot.justPressed.clear();
      }
      if (!this.onRoad && snapshot.justPressed.has('KeyR') && this.activeChamber) {
        // R twice: one stray key press shouldn't undo a puzzle's progress
        if (now < this.resetArmedUntil) {
          this.resetArmedUntil = 0;
          this.resetLock();
          this.hud.showToast('PUZZLE RESET', 1.2);
        } else {
          this.resetArmedUntil = now + 1800;
          this.hud.showToast('PRESS R AGAIN TO RESET THIS PUZZLE', 1.8);
        }
      }
      if (snapshot.justPressed.has('KeyN') && !(this.world.active && this.world.boasts)) { // (then it sends a time)
        const muted = this.audio.toggleMute();
        this.hud.setAudioMuted(muted);
        if (muted) this.narration.stopSpeaking();
      }
    }

    if (this.activeChamber) this.receiveWorldChanges(now);
    const road = this.world.active ? this.world : this.story.active ? this.story : this.expedition.active ? this.expedition : this.roads.active ? this.roads : this.duel.active ? this.duel : null;
    // Behind “turn your phone sideways” nothing can be seen: alone, the world waits.
    if (road && !this.coop && document.body.classList.contains('touch') && this.upright.matches) {
      this.input.endFrame();
      return;
    }
    if (road) {
      const held = this.hud.isModalOpen() || this.settings.isOpen() || this.book.isOpen() || this.lobby.isOpen();
      road.update(
        dt, held ? null : snapshot, this.post.renderer, this.settings.prefs.calm || this.reducedMotion.matches
      );
      if (this.coop && !this.awaitingHost && road.active) {
        const stage = this.director.getCurrentStageIndex();
        this.sendWorldChanges(now);
        this.coop.publishPresence(stage, true, this.worldTime(), -1, null, null, formFor(stage));
        this.teamSize = 1 + this.coop.friends.filter((f) => f.running && f.stage === stage).length;
        this.teamJobs.clear();
        if (now - this.lastRosterRender > 1000) {
          this.lastRosterRender = now;
          this.renderRoster();
          if (this.lobby.isOpen()) this.updateRoomStatus(this.coop);
        }
        this.keepGuestInSync(now);
        this.followHostClock(dt);
      }
      this.input.endFrame();
      return;
    }
    seen();

    let strain = 0.08;
    let warp = this.transitionWarp;

    if (this.overworld) {
      strain = 0; // the island is a calm, clean picture (no lens fringing)
      const frozen = this.guide.isOpen() || this.hud.isModalOpen() || this.book.isOpen() || this.settings.isOpen();
      this.overworld.setFrozen(frozen);
      this.touch?.setVisible(!frozen);
      this.overworld.update(dt, this.elapsed, snapshot);
    } else if (this.earthWorld) {
      strain = 0;
      this.touch?.setVisible(!this.hud.isModalOpen() && !this.guide.isOpen() && !this.settings.isOpen());
      if (!this.hud.isModalOpen()) this.earthWorld.update(dt, this.elapsed, snapshot);
    } else if (this.activeChamber) {
      // Keep the scene alive behind a card, but pause the timer and gameplay input.
      const playing = !this.hud.isModalOpen() && !this.guide.isOpen() && !this.book.isOpen() && !this.settings.isOpen() && !this.taraMeeting.isOpen();
      this.touch?.setVisible(playing && !this.attractMode);
      const effectiveInput = playing
        ? this.filterForMyJob(snapshot, now)
        : {
            keys: new Set<string>(),
            justPressed: new Set<string>(),
            mouseNDC: snapshot.mouseNDC,
            mouseDown: false,
            mouseJustClicked: false,
            mouseDelta: new THREE.Vector2(),
            wheelDelta: 0,
          };

      if (playing) {
        const autoHintFired = this.director.tick(dt);
        this.audio.setSolved(this.director.getCurrentLockIndex());
        // Help comes in steps: how to do it again, then Nārada's hand up, then the full hint
        const nudge = this.director.hintSystem.nudge;
        if (nudge) this.hud.recallGoal();
        if (nudge === 2) this.guide.attention(true);
        if (autoHintFired) {
          this.guide.attention(true);
          this.fireGhostHint();
        }
        // Five minutes on one puzzle: Nārada offers to help you past it (once per puzzle)
        const helpKey = `${this.director.getCurrentStageIndex()}:${this.director.getCurrentLockIndex()}`;
        const lastLock = stageMeta(this.director.getCurrentStageIndex()).lockTitles.length - 1;
        if (
          this.helpOfferedFor !== helpKey &&
          this.director.getCurrentLockIndex() < lastLock &&
          this.director.hintSystem.getLockElapsed() >= HELP_PAST_AFTER_SECONDS
        ) {
          this.helpOfferedFor = helpKey;
          this.guide.attention(true);
          this.narration.say(['Stuck? Press G (or tap ASK NĀRADA): I can help you past this puzzle.']);
        }
      }

      const worldTime = this.worldTime();
      const result = this.activeChamber.update(dt, worldTime, effectiveInput);
      const powerChamber: ChamberController = this.activeChamber;
      this.powerCard.setBar(
        (powerChamber.usablePowers?.() ?? []).filter((p) => this.powers.has(p)),
        result.activePowers ?? []
      );
      this.sendWorldChanges(now);
      this.skyStatue?.update(this.elapsed);
      if (this.skyStatue && this.activeChamber?.drawHigherView && this.activeChamber.getFocusPoint) {
        // (no higher or nearer as you climb: only along the ground, and only what has changed since last frame)
        const at = this.activeChamber.getFocusPoint().sub(this.statueFrom).setY(0);
        this.skyStatue.group.position.add(at).sub(this.statueShift);
        this.statueShift.copy(at);
      }
      if (this.skyStatue && this.activeChamber) this.skyStatue.group.visible = !this.activeChamber.clearSky?.();
      const needed = !!this.activeChamber?.needsView?.();
      if (needed !== this.puzzleView) {
        this.puzzleView = needed;
        if (this.activeChamber?.drawHigherView) {
          this.cartesian.setVisible(needed || this.higherViewPreferred);
          this.syncCartesianButton();
        }
      }
      this.earth?.update(dt);
      if (this.skyWatcher) {
        const focusChamber: ChamberController = this.activeChamber;
        const target =
          focusChamber.getFocusPoint?.() ??
          this.camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(12).add(this.camera.position);
        this.skyWatcher.update(dt, this.elapsed, this.camera, target);
      }
      if (this.activeChamber instanceof Chamber3D_Monolith) {
        this.syncPovButton();
      }
      strain = Math.max(strain, result.strainLevel ?? 0);
      warp = Math.max(warp, result.warpPulse ?? 0);

      if (playing) {
        this.director.setLockIndex(result.lockIndex);
        this.hud.setLockProgress(stageMeta(this.director.getCurrentStageIndex()), result.lockIndex);
        this.giveStageSiddhis(this.director.getCurrentStageIndex(), this.director.getCurrentLockIndex(), !!result.completed);
        this.hud.setControlsOverride(result.controlsOverride);
        this.hud.updateFrame(
          dt,
          this.director.getTotalRunSeconds(),
          this.director.getCurrentStageIndex(),
          this.director.getSplits(),
          result.metricText,
          result.centerPrompt
        );
        const chamberForEye: ChamberController = this.activeChamber;
        this.senseView = chamberForEye.getSenseView?.() ?? null;
        this.eyePanel.render(this.senseView);
        this.cartesian.render(
          this.director.getCurrentStageIndex(),
          result.lockIndex,
          worldTime, // the clock the world runs on (the host's, for a co-op guest)
          this.activeChamber
        );

        // Mention the optional trials once, without interrupting the journey.
        if (
          result.lockIndex === 1 && !result.completed && !this.trialsVisited &&
          !this.hud.isModalOpen() && !this.guide.isOpen()
        ) {
          this.trialsVisited = true;
          if (this.trials.progress.next(this.director.getCurrentStageIndex()) >= 0) {
            this.narration.say(['Three shadow trials hold a note of Tārā’s bell. Find them in the menu whenever you like.']);
          }
        }
        if (result.completed) {
          if (!this.coop || this.awaitingHost) {
            this.crossingAfterBreakout(this.director.getCurrentStageIndex());
          } else {
            // Co-op: everyone must break out themselves; the team rises only when all have
            this.myReadyStage = this.director.getCurrentStageIndex();
          }
        }
      }
    }

    // Co-op: share where you are; show your friends; let them help with team puzzles
    if (this.coop && !this.awaitingHost && this.activeChamber) {
      const coopChamber: ChamberController = this.activeChamber;
      const stage = this.director.getCurrentStageIndex();
      const focus = coopChamber.getFocusPoint?.() ?? null;
      this.coop.publishPresence(
        stage,
        this.director.isRunActive(),
        this.worldTime(),
        this.myReadyStage,
        focus ? [focus.x, focus.y, focus.z] : null,
        coopChamber.getW?.() ?? null,
        formFor(stage),
        coopChamber.getV?.() ?? null
      );
      this.keepGuestInSync(now);
      this.followHostClock(dt);
      this.updateJobs();
      coopChamber.setTeamSize?.(this.teamSize);
      this.checkTeamBreakout(now);
      const sameStage = this.coop.smoothedFriends(now).filter((f) => f.stage === stage && f.pos && (f.form ?? defaultForm(f.stage)) === formFor(stage));
      // Some worlds draw a friend somewhere else from where they really are (e.g. shrunk into a tiny world)
      const shown = coopChamber.placeFriend
        ? sameStage.map((f) => {
            const p = coopChamber.placeFriend!(new THREE.Vector3(f.pos![0], f.pos![1], f.pos![2]), f.w ?? 0);
            return { ...f, pos: [p.x, p.y, p.z] as [number, number, number] };
          })
        : sameStage;
      this.companions.update(dt, this.elapsed, shown, (f) => coopChamber.friendIsGhost?.(f.w ?? 0, f.v ?? 0) ?? false);
      coopChamber.setCoopFriends?.(
        sameStage.map((f) => ({ x: f.pos![0], y: f.pos![1], z: f.pos![2], w: f.w ?? 0, color: f.color }))
      );
      if (now - this.lastRosterRender > 1000) {
        this.lastRosterRender = now;
        this.renderRoster();
      }
    } else if (this.coop) {
      // On the title screen: still tell friends we're here, and a guest who joins a game
      // that's already going is pulled into the host's stage
      this.coop.publishPresence(this.director.getCurrentStageIndex(), false, this.worldTime(), -1, null, null);
      this.keepGuestInSync(now);
      if (now - this.lastRosterRender > 1000) {
        this.lastRosterRender = now;
        this.renderRoster();
      }
    }

    // Calm visuals: far less flashing, warping and colour fringing
    if (this.settings.prefs.calm) {
      strain *= 0.2;
      warp *= 0.25;
    }
    if (this.attractMode) {
      this.front.draw(this.elapsed, this.settings.prefs.calm || this.reducedMotion.matches);
    } else {
      this.post.render(this.elapsed, strain, warp);
    }
    if (this.senseView?.kind === 'stereo' && !this.hud.isModalOpen()) this.renderStereoEyes(this.senseView);
    this.input.endFrame();
  };
}

new CurseOfDimensionalityApp();
