import './style.css';
import * as THREE from 'three';
import { ChamberContext, ChamberController, InputState, SenseView, STAGE_CATALOG, StereoView } from './core/types';
import { StageDirector } from './core/StageDirector';
import { InputManager } from './core/InputManager';
import { ProgressStore, getBrowserStorage } from './core/ProgressStore';
import { PostPipeline } from './render/PostPipeline';
import { AudioEngine } from './audio/AudioEngine';
import { GameHUD } from './ui/GameHUD';
import { CartesianObserver } from './ui/CartesianObserver';
import { BeingEyePanel } from './ui/BeingEyePanel';
import { CreatureCard } from './ui/CreatureCard';
import { getStageStory } from './core/characters';
import { dimensionInfo } from './core/DimensionGuide';
import { CelestialWatcher, WatcherVariant } from './entities/CelestialWatcher';
import { CelestialStatue, StatueId, StatueOptions } from './entities/CelestialStatue';
import { CoopSession, PLAYER_COLORS, StageCommand, normaliseRoomCode } from './net/CoopSession';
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
import { TouchControls, isTouchDevice } from './ui/TouchControls';
import { Settings } from './ui/Settings';
import { YOU_ARE, goalFor } from './core/Goals';
import { lockIntro } from './core/LockStory';

/** The Watcher statue standing in each stage's sky (null: no suitable model, e.g. Nārada, Gaṅgā). */
const SKY_STATUES: (({ id: StatueId } & StatueOptions) | null)[] = [
  null,
  { id: 'ananta', glow: 0x8ff5d6 },
  { id: 'vishnu', glow: 0x9cc4ff },
  { id: 'hanuman', glow: 0xffb35a, breathe: true },
  { id: 'krishna', glow: 0x8fb6ff, selfLight: 1.6 }, // dark bronze: let it glow
  { id: 'brahma', glow: 0xffd27a, selfLight: 0.3 }, // bright gilt: keep it calm
  { id: 'brahma', glow: 0xffd27a, selfLight: 0.3 },
  null, // Gaṅgā: she is the river itself
  { id: 'shiva', glow: 0xffb27a },
  { id: 'shiva', glow: 0xbfe3ff },
  { id: 'vishnu', glow: 0x9cc4ff },
  { id: 'vishnu', glow: 0x9cc4ff, companion: 'ananta' },
];

/** Co-op quick messages (keys 1–4, or the buttons by the co-op bar). */
const EMOTES = ['👋 Hi!', '👉 Over here!', '🆘 Help!', '🎉 Yay!'];

/** After this long on one puzzle, Nārada offers to help you past it (G). */
const HELP_PAST_AFTER_SECONDS = 300;

/** Which divine Watcher looms over each stage (one dimension up). */
const SKY_WATCHERS: WatcherVariant[] = [
  'narada', 'ananta', 'trivikrama', 'hanuman', 'krishna', 'brahma',
  'brahma', 'shiva', 'shiva', 'shiva', 'mahavishnu', 'mahavishnu',
];
const SHOW_PAINTED_SKY_GODS = false;
/** Where each cosmic form stands, as seen from the stage's opening camera: [ndcX, ndcY, distance, screen height]. */
const SKY_PLACEMENT: [number, number, number, number][] = [
  [0.5, 0.08, 60, 1.0],
  [0.52, 0.05, 60, 0.95],
  // Flatland: towering over the far edge of the desk (orbit lower to see all of Him)
  [0.5, 0.42, 36, 0.95],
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
import { Chamber5D_Time } from './chambers/Chamber5D_Time';
import { Chamber6D_Branches } from './chambers/Chamber6D_Branches';
import { Chamber7D_Fold } from './chambers/Chamber7D_Fold';
import { Chamber8D_Matter } from './chambers/Chamber8D_Matter';
import { Chamber9D_Laws } from './chambers/Chamber9D_Laws';
import { Chamber10D_Lotus } from './chambers/Chamber10D_Lotus';
import { Chamber11D_Ocean } from './chambers/Chamber11D_Ocean';

function createChamber(stageIndex: number): ChamberController {
  const makers: (() => ChamberController)[] = [
    () => new Chamber0D_Singularity(),
    () => new Chamber1D_Thread(),
    () => new Chamber2D_Flatland(),
    () => new Chamber3D_Monolith(),
    () => new Chamber4D_Tesseract(),
    () => new Chamber5D_Time(),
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
  private audio: AudioEngine;
  private input: InputManager;
  private director: StageDirector;
  private progress: ProgressStore;
  private hud: GameHUD;
  private cartesian: CartesianObserver;
  private eyePanel = new BeingEyePanel();
  private senseView: SenseView | null = null;
  private creatureCard: CreatureCard;
  private powers = new PowerSet();
  private powerCard: PowerCard;
  /** Set when the creature card closes so that frame's input never reaches the puzzle. */
  private swallowInputFrame = false;
  /** The giant Watcher looming in the corner of the sky. */
  private skyWatcher: CelestialWatcher | null = null;
  private skyStatue: CelestialStatue | null = null;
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
  private joinTimer: number | undefined;
  private cartesianBtnEl: HTMLElement | null;
  private povBtnEl: HTMLElement | null;
  private lastPovLabel = '';
  /** The player's own Cartesian on/off choice for stages without a Two-Eyes view. */
  private cartesianPreferred = false;
  /** …and for the human-scale worlds' "view from one dimension up" (on unless turned off). */
  private higherViewPreferred = true;

  private activeChamber: ChamberController | null = null;
  /** Nārada: answers questions (G), tells story moments, and asks you to choose. */
  private guide: GuideDialog;
  /** Nārada's running narration while you play (kept for the Story Book). */
  private narration: NarrationBar;
  /** B: what this dimension means, your powers, the Watcher, the story so far. */
  private book: StoryBook;
  /** The title screen shows the first world quietly behind it. */
  private attractMode = true;
  /** The puzzle Nārada last offered to help with ("stage:lock"). */
  private helpOfferedFor = '';
  /** ⚙ Comfort and reading: bigger text, calm visuals, read aloud. */
  private settings!: Settings;
  /** Phones and tablets: a joystick, the stage's buttons, and drag-to-look. */
  private touch: TouchControls | null = null;
  private lastTime = performance.now();
  private elapsed = 0;
  private transitionWarp = 0;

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
    this.input = new InputManager(this.canvas);
    this.director = new StageDirector(240);
    this.progress = new ProgressStore(getBrowserStorage(), STAGE_CATALOG.length);
    this.creatureCard = new CreatureCard(() => this.beginStageFromCard());
    this.powerCard = new PowerCard(() => this.closePowerCard());
    this.cartesian = new CartesianObserver();
    this.cartesianBtnEl = document.getElementById('btn-cartesian');
    this.cartesianBtnEl?.addEventListener('click', () => this.toggleCartesian());
    this.povBtnEl = document.getElementById('btn-pov');
    this.povBtnEl?.addEventListener('click', () => this.cycle3DPerspective());

    this.guide = new GuideDialog(
      () => this.openGuideMenu(),
      () => this.audio.playPulse(1760 + Math.random() * 300, 0.012, 'sine')
    );
    this.narration = new NarrationBar(document.querySelector('.hud-top-left') as HTMLElement, () =>
      this.audio.playPulse(1320 + Math.random() * 200, 0.006, 'sine')
    );
    this.narration.muted = () => this.audio.isMuted();
    this.settings = new Settings((prefs) => {
      this.narration.setVoice(prefs.readAloud);
      this.post.calm = prefs.calm;
    });
    this.narration.onVoiceChange = (on) => this.settings.set('readAloud', on);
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
      this.lobby.setBeginLabel(this.director.isRunActive() ? 'PLAY THIS DIMENSION TOGETHER' : 'START THE JOURNEY');
    });
    this.hud = new GameHUD({
      onBeginRun: () => {
        // BEGIN THE JOURNEY (not CONTINUE): the story starts again
        if (!this.coop || this.coop.isHost) this.narration.clearLog();
        this.startNewRun(0);
      },
      onContinueRun: () => this.startNewRun(this.progress.getFurthestStage()),
      onSelectStage: (idx) => this.jumpToStage(idx),
      onTriggerHint: () => this.fireGhostHint(),
      onResetLock: () => this.activeChamber?.resetCurrentLock(),
      onToggleAudio: () => {
        const muted = this.audio.toggleMute();
        if (muted) this.narration.stopSpeaking();
        return muted;
      },
      getStoriesSeen: () => this.progress.getStoriesSeen(),
    });

    this.hud.setContinueTarget(STAGE_CATALOG[this.progress.getFurthestStage()]);

    this.companions = new CoopCompanions(this.scene);
    this.lobby = new CoopLobby({
      onHost: (name) => this.hostRoom(name),
      onJoin: (code, name) => this.joinRoom(code, name),
      onBegin: () => {
        this.lobby.close();
        if (this.director.isRunActive()) {
          // Mid-game: carry on right here. Friends who join are brought to this dimension with
          // everything you have already solved (they follow the host), so nothing restarts.
          const meta = STAGE_CATALOG[this.director.getCurrentStageIndex()];
          this.hud.showHintBanner(`Friends who join come straight to you, here in ${meta.dimTag}, with your progress.`, 4);
          return;
        }
        this.startNewRun(0);
      },
      onLeave: () => this.leaveRoom(),
    });
    const invited = new URLSearchParams(window.location.search).get('room');
    if (invited) this.lobby.open(normaliseRoomCode(invited));

    // The first world, quietly alive, behind the title screen
    this.mountStage(0);

    window.addEventListener('resize', this.onResize);
    this.exposeDebugAPI();
    requestAnimationFrame(this.loop);
  }

  private exposeDebugAPI(): void {
    (window as unknown as Record<string, unknown>).__CURSE_DIM__ = {
      stageCount: STAGE_CATALOG.length,
      getCurrentStage: () => this.director.getCurrentStageIndex(),
      getCurrentLock: () => this.director.getCurrentLockIndex(),
      getChamber: () => this.activeChamber,
      jumpToStage: (idx: number) => this.jumpToStage(idx),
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
    };
  }

  // ───────────── Co-op ─────────────
  private hostRoom(name: string): void {
    this.leaveRoom();
    this.coop = CoopSession.host(name);
    this.wireCoop(this.coop);
    this.lobby.showRoom(this.coop.roomCode, true);
    this.renderRoster();
  }

  private joinRoom(code: string, name: string): void {
    this.leaveRoom();
    this.coop = CoopSession.join(code, name);
    this.wireCoop(this.coop);
    this.lobby.showRoom(this.coop.roomCode, false);
    this.renderRoster();
    const session = this.coop;
    this.joinTimer = window.setTimeout(() => {
      if (this.coop === session && !session.host) {
        this.lobby.setStatus(
          `Still looking for room ${session.roomCode}… Check the code, and make sure your friend still has the room open on their screen.`
        );
      }
    }, 20000);
  }

  private leaveRoom(): void {
    window.clearTimeout(this.joinTimer);
    if (!this.coop) return;
    this.coop.leave();
    this.coop = null;
    this.teamSize = 1;
    this.blockedKeys = new Set();
    this.jobChip.classList.add('hidden');
    this.lastJobHtml = '';
    this.creatureCard.setJob(null);
    this.activeChamber?.setTeamSize?.(1);
    this.activeChamber?.setTeam?.(SOLO);
    document.body.classList.remove('coop-guest');
    document.getElementById('emote-bar')?.classList.add('hidden');
    this.companions.clear();
    this.lobby.showStart();
    this.renderRoster();
  }

  private wireCoop(session: CoopSession): void {
    document.body.classList.toggle('coop-guest', !session.isHost);
    document.getElementById('emote-bar')?.classList.remove('hidden');
    session.onPlayersChanged = () => {
      this.renderRoster();
      if (!session.isHost) {
        const host = session.friends.find((p) => p.isHost);
        const others = session.friends.map((p) => p.name).join(' and ');
        this.lobby.setStatus(
          host
            ? `Connected to ${host.name}'s room. Waiting for them to start…`
            : others
              ? `Connected to ${others}, but not to the room's host yet. If this lasts, ask the host to check the room is still open (or make a new room).`
              : 'Connecting…'
        );
      } else {
        this.lobby.setStatus(`${session.friends.length + 1} / 3 players here. Start whenever you're ready.`);
      }
    };
    session.onStageCommand = (cmd) => this.applyStageCommand(cmd);
    session.onWorldPatch = (stage, patch, fromHost, versions) => this.remotePatches.push({ stage, patch, fromHost, versions });
    session.onPeerJoined = (peerId) => {
      if (this.director.isRunActive()) this.publishSnapshot(session, peerId);
    };
    session.onAdvanceRequest = (stage) => {
      if (this.director.getCurrentStageIndex() === stage && this.director.isRunActive()) this.completeStage();
      session.broadcastStage({ type: 'advance', stage });
    };
    session.onEmote = (peerId, e) => {
      const friend = session.friends.find((f) => f.id === peerId);
      const text = EMOTES[e] ?? '👋';
      const shown = this.companions.showEmote(peerId, text, friend?.color ?? '#ffffff');
      // Off in another world (or not drawn yet): say it on the banner instead
      if (!shown || friend?.stage !== this.director.getCurrentStageIndex()) {
        this.hud.showHintBanner(`${friend?.name ?? 'A friend'}: ${text}`, 3);
      }
      this.audio.playPulse(990, 0.08, 'sine');
    };
    session.onRoomFull = () => {
      this.lobby.setStatus('That room is full (3 players). Ask your friends to make another one.');
      this.leaveRoom();
    };
    session.onConnectFailed = (message) => {
      if (this.coop !== session) return;
      this.lobby.setStatus(message);
      if (this.director.isRunActive()) this.hud.showHintBanner(message, 8);
    };
    session.onHostLeft = () => {
      this.hud.showHintBanner('The host left the room. You can keep playing on your own.', 6);
      this.leaveRoom();
    };
  }

  private lastEmoteAt = 0;

  /** A quick message for your friends (shown over your head on their screens). */
  private sendEmote(i: number): void {
    if (!this.coop) return;
    const now = performance.now();
    if (now - this.lastEmoteAt < 600) return; // no spamming
    this.lastEmoteAt = now;
    this.coop.emote(i);
    this.hud.showToast(`YOU: ${EMOTES[i]}`, 1.4);
  }

  private publishSnapshot(session: CoopSession, target?: string): void {
    const snap = this.sharedWorld.snapshot();
    session.publishWorld(this.sharedWorld.stage, snap, this.sharedWorld.versionsOf(snap), target);
  }

  private applyStageCommand(cmd: StageCommand): void {
    this.lobby.close();
    if (cmd.type === 'start') this.startNewRun(cmd.stage, true);
    else if (cmd.type === 'jump') this.jumpToStage(cmd.stage, true);
    else {
      const current = this.director.getCurrentStageIndex();
      if (current === cmd.stage && this.director.isRunActive()) this.completeStage();
      else if (current < cmd.stage && cmd.stage + 1 < STAGE_CATALOG.length) this.jumpToStage(cmd.stage + 1, true);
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
      this.hud.showHintBanner(`In a room, only ${hostName} changes the dimension, so the whole team stays together.`, 4.5);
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
    const outOfSync = !!host && host.running && (host.stage !== myStage || !this.director.isRunActive());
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

  private startNewRun(startIdx = 0, fromNetwork = false): void {
    if (this.guestMustWait(fromNetwork)) return;
    if (this.coop?.isHost && !fromNetwork) this.coop.broadcastStage({ type: 'start', stage: startIdx });
    this.attractMode = false;
    this.guide.setChipVisible(true);
    this.audio.unlock();
    this.director.startNewRun(startIdx);
    this.powers.reset();
    // A journey from 0D is a new story: the book's "story so far" starts empty (everyone in a room)
    if (startIdx === 0) this.narration.clearLog();
    this.hud.showGameplayHUD();
    this.mountStage(startIdx);
    this.showCreatureCard(startIdx);
    this.transitionWarp = 0.85;
  }

  private jumpToStage(stageIndex: number, fromNetwork = false): void {
    if (this.guestMustWait(fromNetwork)) return;
    if (this.coop?.isHost && !fromNetwork) this.coop.broadcastStage({ type: 'jump', stage: stageIndex });
    this.attractMode = false;
    this.guide.setChipVisible(true);
    this.audio.unlock();
    if (!this.director.isRunActive()) this.director.startNewRun(stageIndex);
    else this.director.jumpToStage(stageIndex);
    this.hud.showGameplayHUD();
    this.mountStage(stageIndex);
    this.showCreatureCard(stageIndex);
    this.transitionWarp = 0.75;
  }

  /** G: ask Nārada. He knows what you're doing, why it works, and who is watching. */
  private openGuideMenu(): void {
    if (this.guide.isOpen() || this.hud.isModalOpen() || this.book.isOpen()) return;
    if (!this.activeChamber || this.attractMode) return;
    const options: GuideOption[] = [];
    const stage = this.director.getCurrentStageIndex();
    const lock = this.director.getCurrentLockIndex();
    const story = getStageStory(stage);
    const info = dimensionInfo(stage);
    const meta = STAGE_CATALOG[stage];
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
        this.guide.say([this.activeChamber.triggerGhostHint().replace(/<[^>]+>/g, '')]);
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
      run: () => this.guide.say([`You are ${YOU_ARE[stage]}.`, story.creature.kidLine]),
    });
    options.push({
      label: 'Who is watching me?',
      run: () => this.guide.say([`${story.watcher.name}, from one dimension up.`, story.watcher.kidLine, `Their gift: ${story.watcher.gift}.`]),
    });
    options.push({ label: 'Open the Story Book', run: () => this.book.open() });
    options.push({ label: 'Nothing, thanks!', run: () => {} });
    this.guide.menu('Nārāyaṇa, Nārāyaṇa! What would you like to know?', options);
  }

  /** Who you become and who watches: shown before every stage; the run timer waits for it. */
  private showCreatureCard(stageIndex: number, previousBreakoutLine?: string): void {
    this.creatureCard.show(STAGE_CATALOG[stageIndex], previousBreakoutLine);
    this.progress.recordStorySeen(stageIndex);
    this.narration.remember(getStageStory(stageIndex).narada.intro);
  }

  private closePowerCard(): void {
    if (!this.powerCard.isOpen()) return;
    this.powerCard.close();
    this.swallowInputFrame = true;
  }

  private beginStageFromCard(): void {
    if (!this.creatureCard.isOpen()) return;
    this.creatureCard.close();
    this.swallowInputFrame = true;
    // The explanation keeps going while you play, a line at a time
    const stage = this.director.getCurrentStageIndex();
    const info = dimensionInfo(stage);
    const first = lockIntro(stage, 0);
    this.narration.prepend([
      `${STAGE_CATALOG[stage].dimTag} adds ${info.adds}. ${info.examples[1] ?? info.examples[0]}`,
      ...(first ? [first] : []),
      `“${STAGE_CATALOG[stage].poeticScript}”`,
    ]);
  }

  private mountStage(stageIndex: number): void {
    this.guide.close();
    this.narration.setStage(stageIndex, STAGE_CATALOG[stageIndex].dimTag);
    this.touch?.setStage(stageIndex);
    if (this.activeChamber) {
      this.activeChamber.dispose();
      this.activeChamber = null;
    }

    const chamber = createChamber(stageIndex);
    const ctx: ChamberContext = {
      scene: this.scene,
      camera: this.camera,
      renderer: this.post.renderer,
      audio: this.audio,
      notifyLockSolved: (lockIdx) => {
        const lastLock = chamber.meta.lockTitles.length - 1;
        this.director.setLockIndex(Math.min(lastLock, lockIdx + 1));
        this.hud.setLockProgress(chamber.meta, Math.min(lastLock, lockIdx + 1));
        // Nārada explains what just happened; his breakout line opens the next stage's card
        const lines = getStageStory(chamber.meta.index).narada.locks;
        if (lockIdx < lastLock && lockIdx < lines.length - 1 && lines[lockIdx]) {
          this.narration.interrupt([lines[lockIdx]]);
        }
        // …and what the next puzzle is about (the human-scale worlds tell this themselves)
        const next = lockIntro(chamber.meta.index, Math.min(lastLock, lockIdx + 1));
        if (next) this.narration.say([next]);
      },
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
        if (this.powers.grant(id)) {
          this.powerCard.show(id);
          this.audio.playBreakoutRiser(Math.max(0, stageIndex - 1));
        }
      },
    };
    this.powers.enterStage(stageIndex);

    chamber.enter(ctx);
    this.activeChamber = chamber;
    this.companions.setStage(stageIndex);
    this.myReadyStage = -1;
    this.remotePatches = [];
    this.sharedWorld.bind(stageIndex, chamber.sharedFields?.() ?? []);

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
    const statueSpec = SKY_STATUES[stageIndex];
    if (statueSpec) {
      const [sx, sy, sdist, ssize] = SKY_PLACEMENT[stageIndex] ?? SKY_PLACEMENT[0];
      this.skyStatue = new CelestialStatue(statueSpec.id, {
        ...statueSpec,
        selfLight: statueSpec.selfLight ?? (chamber.realisticOutput ? 0.12 : 0.6),
        neon: !chamber.realisticOutput,
      });
      void this.skyStatue.place(this.camera, sx, sy, sdist, ssize).catch((err) => console.warn('Statue failed to load', err));
      this.scene.add(this.skyStatue.group);
    }
    if (this.skyWatcher) {
    const [nx, ny, dist, size] = SKY_PLACEMENT[stageIndex] ?? SKY_PLACEMENT[0];
    this.skyWatcher.placeInView(this.camera, nx, ny, dist, size);
    this.skyWatcher.setGlow(chamber.realisticOutput ? 1 : 0.5); // neon worlds bloom anything bright
    this.scene.add(this.skyWatcher.mesh);
    }
    // Two-Eyes stages already show the missing axis as a full Watcher view
    // Human-scale worlds always open with their "view from one dimension up"
    this.cartesian.setVisible(chamber.getSenseView ? false : chamber.drawHigherView ? this.higherViewPreferred : this.cartesianPreferred);
    this.post.setRealisticOutput(Boolean(chamber.realisticOutput));
    // The human-scale worlds are clear daylight: no lens fringing
    this.post.cleanLens = Boolean(chamber.drawHigherView);
    this.syncCartesianButton();
    this.hud.applyStageMetadata(chamber.meta);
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

  private fireGhostHint(): void {
    if (!this.activeChamber) return;
    this.director.hintSystem.triggerManualEcho();
    const msg = this.activeChamber.triggerGhostHint();
    this.hud.showHintBanner(msg, 4.8);
    this.audio.playPulse(528, 0.16, 'sine');
  }

  private toggleCartesian(): void {
    const shown = this.cartesian.toggle();
    if (this.activeChamber?.drawHigherView) this.higherViewPreferred = shown;
    else if (!this.activeChamber?.getSenseView) this.cartesianPreferred = shown;
    this.syncCartesianButton();
  }

  private syncCartesianButton(): void {
    if (this.cartesianBtnEl) {
      this.cartesianBtnEl.innerHTML = `<span class="keycap">V</span> VIEW ${this.cartesian.isVisible() ? 'ON' : 'OFF'}`;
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
    const team = [coop.me, ...coop.friends.filter((f) => f.running && f.stage === stage)].sort(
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
      STAGE_CATALOG[stage].lockTitles.length - 1
    );

    // Puzzles with a part for every player: nobody's keys are blocked, and the chip says your part
    const teamChamber: ChamberController | null = this.activeChamber;
    teamChamber?.setTeam?.({
      rank: Math.max(0, team.findIndex((p) => p.id === 'self')),
      size: team.length,
      colours: team.map((p) => p.color),
      host: !this.coop || this.coop.isHost,
    });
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
      this.completeStage();
      coop.broadcastStage({ type: 'advance', stage });
    }
  }

  /** Finish the current stage: next stage (with its creature card), or the ending after 11D. */
  private completeStage(): void {
    const outcome = this.director.completeCurrentStage();
    if (outcome.finishedOuroboros) {
      // The loop is closed: back to the spark, and the ending
      this.progress.clear();
      this.hud.setContinueTarget(null);
      this.mountStage(0);
      this.hud.showCompletionScreen(this.director.getTotalRunSeconds(), this.director.getSplits());
    } else {
      const prevLines = getStageStory(outcome.nextStage.index - 1).narada.locks;
      const breakoutLine = prevLines[prevLines.length - 1];
      this.progress.recordReached(outcome.nextStage.index);
      this.hud.setContinueTarget(outcome.nextStage);
      this.mountStage(outcome.nextStage.index);
      this.narration.remember(breakoutLine);
      this.showCreatureCard(outcome.nextStage.index, breakoutLine);
      this.transitionWarp = 1.0;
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
    const w = window.innerWidth;
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.post.resize(w, h);
  };

  private loop = (now: number): void => {
    requestAnimationFrame(this.loop);

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;
    this.transitionWarp = Math.max(0, this.transitionWarp - dt * 1.4);

    const snapshot = this.input.getSnapshot();

    // Nārada's dialogue box (and the Story Book) take the keys while open
    this.guide.update(dt);
    this.narration.setHeld(this.hud.isModalOpen() || this.book.isOpen() || this.guide.isOpen() || this.settings.isOpen());
    if (this.settings.isOpen()) {
      if (snapshot.justPressed.has('Escape')) this.settings.close();
      snapshot.justPressed.clear();
      snapshot.keys.clear();
    }
    this.narration.update(dt);
    if (this.book.isOpen()) {
      this.book.handleKeys(snapshot.justPressed);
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

    // The creature card is dismissed here (not in a DOM handler) so the same key press can be
    // swallowed instead of also counting as a puzzle input.
    if (this.creatureCard.isOpen()) {
      const jp = snapshot.justPressed;
      if (jp.has('KeyB')) {
        // The Story Book opens over the card (the card waits underneath)
        this.book.open();
        jp.clear();
      }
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

    // Global hotkeys
    if (snapshot.justPressed.has('Escape')) {
      this.hud.closeChapterModal();
      this.lobby.close();
    }
    if (!this.hud.isModalOpen()) {
      if (snapshot.justPressed.has('KeyM')) this.hud.toggleChapterModal();
      if (snapshot.justPressed.has('Tab')) this.hud.toggleSplitsPanel();
      if (snapshot.justPressed.has('KeyH')) {
        if (this.blockedKeys.has('KeyH')) this.noteSomeoneElsesJob('KeyH', now);
        else this.fireGhostHint();
      }
      if (snapshot.justPressed.has('KeyV')) this.toggleCartesian();
      if (this.coop && this.activeChamber && !this.attractMode) {
        for (let i = 0; i < EMOTES.length; i++) if (snapshot.justPressed.has(`Digit${i + 1}`)) this.sendEmote(i);
      }
      if (snapshot.justPressed.has('KeyB') && this.activeChamber && !this.attractMode) {
        this.book.open();
        snapshot.justPressed.clear();
      }
      if (snapshot.justPressed.has('KeyG') && this.activeChamber && !this.guide.isOpen()) {
        this.openGuideMenu();
        snapshot.justPressed.clear();
      }
      if (snapshot.justPressed.has('KeyR')) this.activeChamber?.resetCurrentLock();
      if (snapshot.justPressed.has('KeyN')) {
        const muted = this.audio.toggleMute();
        this.hud.setAudioMuted(muted);
        if (muted) this.narration.stopSpeaking();
      }
    }

    let strain = 0.08;
    let warp = this.transitionWarp;

    if (this.activeChamber) {
      // Allow backdrop animation on title screen, but only process gameplay input & timer when playing
      const playing = !this.hud.isModalOpen() && !this.guide.isOpen() && !this.book.isOpen() && !this.settings.isOpen();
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
        if (autoHintFired) {
          this.guide.attention(true);
          this.fireGhostHint();
        }
        // Five minutes on one puzzle: Nārada offers to help you past it (once per puzzle)
        const helpKey = `${this.director.getCurrentStageIndex()}:${this.director.getCurrentLockIndex()}`;
        const lastLock = STAGE_CATALOG[this.director.getCurrentStageIndex()].lockTitles.length - 1;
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

      // Co-op: merge friends' changes to the shared world before the stage updates
      if (this.coop) {
        const iAmHost = this.coop.isHost;
        for (const msg of this.remotePatches) {
          if (msg.stage === this.sharedWorld.stage) this.sharedWorld.applyRemote(msg.patch, msg.fromHost, iAmHost, now, msg.versions);
        }
        this.remotePatches = [];
      }
      const worldTime = this.worldTime();
      const result = this.activeChamber.update(dt, worldTime, effectiveInput);
      const powerChamber: ChamberController = this.activeChamber;
      this.powerCard.setBar(
        (powerChamber.usablePowers?.() ?? []).filter((p) => this.powers.has(p)),
        result.activePowers ?? []
      );
      if (this.coop && this.director.isRunActive()) {
        const patch = this.sharedWorld.collectLocal(this.coop.isHost, now);
        if (patch) this.coop.publishWorld(this.sharedWorld.stage, patch, this.sharedWorld.versionsOf(patch));
        if (this.coop.isHost && now - this.lastFullSnapshot > 3000) {
          this.lastFullSnapshot = now;
          this.publishSnapshot(this.coop);
        }
      }
      this.skyStatue?.update(this.elapsed);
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
        this.hud.setLockProgress(this.activeChamber.meta, result.lockIndex);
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

        if (result.completed) {
          if (!this.coop) {
            this.completeStage();
          } else {
            // Co-op: everyone must break out themselves; the team rises only when all have
            this.myReadyStage = this.director.getCurrentStageIndex();
          }
        }
      }
    }

    // Co-op: share where you are; show your friends; let them help with team puzzles
    if (this.coop && this.activeChamber) {
      const coopChamber: ChamberController = this.activeChamber;
      const focus = coopChamber.getFocusPoint?.() ?? null;
      const stage = this.director.getCurrentStageIndex();
      this.coop.publishPresence(
        stage,
        this.director.isRunActive(),
        this.worldTime(),
        this.myReadyStage,
        focus ? [focus.x, focus.y, focus.z] : null,
        coopChamber.getW?.() ?? null
      );
      this.keepGuestInSync(now);
      this.followHostClock(dt);
      this.updateJobs();
      coopChamber.setTeamSize?.(this.teamSize);
      this.checkTeamBreakout(now);
      const sameStage = this.coop.smoothedFriends(now).filter((f) => f.stage === stage && f.pos);
      // Some worlds draw a friend somewhere else from where they really are (e.g. shrunk into a tiny world)
      const shown = coopChamber.placeFriend
        ? sameStage.map((f) => {
            const p = coopChamber.placeFriend!(new THREE.Vector3(f.pos![0], f.pos![1], f.pos![2]), f.w ?? 0);
            return { ...f, pos: [p.x, p.y, p.z] as [number, number, number] };
          })
        : sameStage;
      this.companions.update(dt, this.elapsed, shown, (f) => coopChamber.friendIsGhost?.(f.w ?? 0) ?? false);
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
    this.post.render(this.elapsed, strain, warp);
    if (this.senseView?.kind === 'stereo' && !this.hud.isModalOpen()) this.renderStereoEyes(this.senseView);
    this.input.endFrame();
  };
}

new CurseOfDimensionalityApp();
