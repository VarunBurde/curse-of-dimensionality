import './style.css';
import * as THREE from 'three';
import { ChamberContext, ChamberController, SenseView, STAGE_CATALOG, StereoView } from './core/types';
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
import { CelestialWatcher, WatcherVariant } from './entities/CelestialWatcher';
import { CoopSession, StageCommand, normaliseRoomCode } from './net/CoopSession';
import { CoopCompanions } from './net/CoopCompanions';
import { CoopLobby } from './ui/CoopLobby';

/** Which divine Watcher looms over each stage (one dimension up). */
const SKY_WATCHERS: WatcherVariant[] = ['narada', 'ananta', 'trivikrama', 'hanuman', 'krishna', 'brahma', 'shiva', 'mahavishnu'];
const SHOW_PAINTED_SKY_GODS = false;
/** Where each cosmic form stands, as seen from the stage's opening camera: [ndcX, ndcY, distance, screen height]. */
const SKY_PLACEMENT: [number, number, number, number][] = [
  [0.5, 0.08, 60, 1.0],
  [0.52, 0.05, 60, 0.95],
  // Flatland: standing just beyond the far edge of the desk, head and arms above it
  [0.42, 0.42, 36, 0.95],
  [0.45, 0.25, 75, 0.95],
  [0.52, 0.12, 70, 0.95],
  [0.52, 0.12, 70, 0.95],
  [0.52, 0.1, 70, 0.95],
  [0.52, 0.12, 70, 0.95],
];

import { Chamber0D_Singularity } from './chambers/Chamber0D_Singularity';
import { Chamber1D_Thread } from './chambers/Chamber1D_Thread';
import { Chamber2D_Flatland } from './chambers/Chamber2D_Flatland';
import { Chamber3D_Monolith } from './chambers/Chamber3D_Monolith';
import { Chamber4D_Tesseract } from './chambers/Chamber4D_Tesseract';
import { Chamber5D6D_WorldlineLoom } from './chambers/Chamber5D6D_WorldlineLoom';
import { Chamber7D9D_LawFold } from './chambers/Chamber7D9D_LawFold';
import { Chamber10D11D_Ouroboros } from './chambers/Chamber10D11D_Ouroboros';

function createChamber(stageIndex: number): ChamberController {
  switch (stageIndex) {
    case 0:
      return new Chamber0D_Singularity();
    case 1:
      return new Chamber1D_Thread();
    case 2:
      return new Chamber2D_Flatland();
    case 3:
      return new Chamber3D_Monolith();
    case 4:
      return new Chamber4D_Tesseract();
    case 5:
      return new Chamber5D6D_WorldlineLoom();
    case 6:
      return new Chamber7D9D_LawFold();
    case 7:
    default:
      return new Chamber10D11D_Ouroboros();
  }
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
  /** Set when the creature card closes so that frame's input never reaches the puzzle. */
  private swallowInputFrame = false;
  /** The giant Watcher looming in the corner of the sky. */
  private skyWatcher: CelestialWatcher | null = null;
  // ---- Co-op (up to 3 players, peer to peer) ----
  private coop: CoopSession | null = null;
  private companions: CoopCompanions;
  private lobby: CoopLobby;
  private lastRosterRender = 0;
  /** Guest: the stage whose breakout we've asked the host to apply for the whole team. */
  private pendingAdvance = -1;
  private pendingAdvanceAt = 0;
  /** Guest: when we first noticed being on a different stage from the host. */
  private outOfSyncSince = 0;
  private cartesianBtnEl: HTMLElement | null;
  private povBtnEl: HTMLElement | null;
  private lastPovLabel = '';
  /** The player's own Cartesian on/off choice for stages without a Two-Eyes view. */
  private cartesianPreferred = false;

  private activeChamber: ChamberController | null = null;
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
    this.cartesian = new CartesianObserver();
    this.cartesianBtnEl = document.getElementById('btn-cartesian');
    this.cartesianBtnEl?.addEventListener('click', () => this.toggleCartesian());
    this.povBtnEl = document.getElementById('btn-pov');
    this.povBtnEl?.addEventListener('click', () => this.cycle3DPerspective());

    this.hud = new GameHUD({
      onBeginRun: () => this.startNewRun(0),
      onContinueRun: () => this.startNewRun(this.progress.getFurthestStage()),
      onSelectStage: (idx) => this.jumpToStage(idx),
      onTriggerHint: () => this.fireGhostHint(),
      onResetLock: () => this.activeChamber?.resetCurrentLock(),
      onToggleAudio: () => this.audio.toggleMute(),
      getStoriesSeen: () => this.progress.getStoriesSeen(),
    });

    this.hud.setContinueTarget(STAGE_CATALOG[this.progress.getFurthestStage()]);

    this.companions = new CoopCompanions(this.scene);
    this.lobby = new CoopLobby({
      onHost: (name) => this.hostRoom(name),
      onJoin: (code, name) => this.joinRoom(code, name),
      onBegin: () => {
        this.lobby.close();
        this.startNewRun(this.director.isRunActive() ? this.director.getCurrentStageIndex() : 0);
      },
      onLeave: () => this.leaveRoom(),
    });
    const invited = new URLSearchParams(window.location.search).get('room');
    if (invited) this.lobby.open(normaliseRoomCode(invited));

    // Mount Chamber 0D live behind the title overlay as an animated OLED plasma backdrop!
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
  }

  private leaveRoom(): void {
    if (!this.coop) return;
    this.coop.leave();
    this.coop = null;
    document.body.classList.remove('coop-guest');
    this.companions.clear();
    this.lobby.showStart();
    this.renderRoster();
  }

  private wireCoop(session: CoopSession): void {
    document.body.classList.toggle('coop-guest', !session.isHost);
    session.onPlayersChanged = () => {
      this.renderRoster();
      if (!session.isHost) {
        const host = session.friends.find((p) => p.isHost);
        this.lobby.setStatus(host ? `Connected to ${host.name}'s room. Waiting for them to start…` : 'Connecting…');
      } else {
        this.lobby.setStatus(`${session.friends.length + 1} / 3 players here. Start whenever you're ready.`);
      }
    };
    session.onStageCommand = (cmd) => this.applyStageCommand(cmd);
    session.onAdvanceRequest = (stage) => {
      if (this.director.getCurrentStageIndex() === stage && this.director.isRunActive()) this.completeStage();
      session.broadcastStage({ type: 'advance', stage });
    };
    session.onRoomFull = () => {
      this.lobby.setStatus('That room is full (3 players). Ask your friends to make another one.');
      this.leaveRoom();
    };
    session.onHostLeft = () => {
      this.hud.showHintBanner('The host left the room. You can keep playing on your own.', 6);
      this.leaveRoom();
    };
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
    const players = this.coop ? [...this.coop.players.values()] : [];
    this.lobby.renderPlayers(players, this.coop?.roomCode ?? null);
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
    this.audio.unlock();
    this.director.startNewRun(startIdx);
    this.hud.showGameplayHUD();
    this.mountStage(startIdx);
    this.showCreatureCard(startIdx);
    this.transitionWarp = 0.85;
  }

  private jumpToStage(stageIndex: number, fromNetwork = false): void {
    if (this.guestMustWait(fromNetwork)) return;
    if (this.coop?.isHost && !fromNetwork) this.coop.broadcastStage({ type: 'jump', stage: stageIndex });
    this.audio.unlock();
    this.director.jumpToStage(stageIndex);
    this.hud.showGameplayHUD();
    this.mountStage(stageIndex);
    this.showCreatureCard(stageIndex);
    this.transitionWarp = 0.75;
  }

  /** Who you become and who watches: shown before every stage; the run timer waits for it. */
  private showCreatureCard(stageIndex: number, previousBreakoutLine?: string): void {
    this.creatureCard.show(STAGE_CATALOG[stageIndex], previousBreakoutLine);
    this.progress.recordStorySeen(stageIndex);
  }

  private beginStageFromCard(): void {
    if (!this.creatureCard.isOpen()) return;
    this.creatureCard.close();
    this.swallowInputFrame = true;
  }

  private mountStage(stageIndex: number): void {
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
        this.director.setLockIndex(Math.min(2, lockIdx + 1));
        this.hud.setLockProgress(chamber.meta, Math.min(2, lockIdx + 1));
        // Nārada comments on locks I and II; his breakout line opens the next stage's card
        if (lockIdx < 2) {
          const line = getStageStory(chamber.meta.index).narada.locks[lockIdx];
          this.hud.showHintBanner(`NĀRADA · “${line}”`, 6.5);
        }
      },
      notifyCenterToast: (msg, dur = 2.0) => this.hud.showToast(msg, dur),
      notifyHintText: (msg, dur = 4.2) => this.hud.showHintBanner(msg, dur),
    };

    chamber.enter(ctx);
    this.activeChamber = chamber;
    this.companions.setStage(stageIndex);
    this.pendingAdvance = -1;

    // The Watcher's vast cosmic form stands far behind this world, so the world stays in front.
    // (Off for now: the painted forms are being replaced by real 3D statues.)
    if (this.skyWatcher) {
      this.scene.remove(this.skyWatcher.mesh);
      this.skyWatcher.dispose();
      this.skyWatcher = null;
    }
    if (SHOW_PAINTED_SKY_GODS) this.skyWatcher = new CelestialWatcher(SKY_WATCHERS[stageIndex] ?? 'narada');
    if (this.skyWatcher) {
    const [nx, ny, dist, size] = SKY_PLACEMENT[stageIndex] ?? SKY_PLACEMENT[0];
    this.skyWatcher.placeInView(this.camera, nx, ny, dist, size);
    this.skyWatcher.setGlow(chamber.realisticOutput ? 1 : 0.5); // neon worlds bloom anything bright
    this.scene.add(this.skyWatcher.mesh);
    }
    // Two-Eyes stages already show the missing axis as a full Watcher view
    this.cartesian.setVisible(chamber.getSenseView ? false : this.cartesianPreferred);
    this.post.setRealisticOutput(Boolean(chamber.realisticOutput));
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
    if (!this.activeChamber?.getSenseView) this.cartesianPreferred = shown;
    this.syncCartesianButton();
  }

  private syncCartesianButton(): void {
    if (this.cartesianBtnEl) {
      this.cartesianBtnEl.innerHTML = `<span class="keycap">V</span> CARTESIAN ${this.cartesian.isVisible() ? 'ON' : 'OFF'}`;
    }
  }

  /**
   * 3D creatures have two eyes: draw each eye's own view straight into its window in the
   * senses panel (scissored viewports on the main canvas, so no extra GPU readbacks).
   */
  /** Finish the current stage: next stage (with its creature card), or the ending after 11D. */
  private completeStage(): void {
    const outcome = this.director.completeCurrentStage();
    if (outcome.finishedOuroboros) {
      // The loop is closed: a fresh run starts from 0D again.
      this.progress.clear();
      this.hud.setContinueTarget(null);
      this.mountStage(0);
      this.hud.showCompletionScreen(this.director.getTotalRunSeconds(), this.director.getSplits());
    } else {
      const breakoutLine = getStageStory(outcome.nextStage.index - 1).narada.locks[2];
      this.progress.recordReached(outcome.nextStage.index);
      this.mountStage(outcome.nextStage.index);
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

    // The creature card is dismissed here (not in a DOM handler) so the same key press can be
    // swallowed instead of also counting as a puzzle input.
    if (this.creatureCard.isOpen()) {
      const jp = snapshot.justPressed;
      if (jp.has('Space') || jp.has('Enter') || jp.has('NumpadEnter') || jp.has('Escape')) {
        this.beginStageFromCard();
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
      if (snapshot.justPressed.has('KeyH')) this.fireGhostHint();
      if (snapshot.justPressed.has('KeyV')) this.toggleCartesian();
      if (snapshot.justPressed.has('KeyR')) this.activeChamber?.resetCurrentLock();
      if (snapshot.justPressed.has('KeyN')) {
        const muted = this.audio.toggleMute();
        this.hud.setAudioMuted(muted);
      }
    }

    let strain = 0.08;
    let warp = this.transitionWarp;

    if (this.activeChamber) {
      // Allow backdrop animation on title screen, but only process gameplay input & timer when playing
      const playing = !this.hud.isModalOpen();
      const effectiveInput = playing
        ? snapshot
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
          this.fireGhostHint();
        }
      }

      const result = this.activeChamber.update(dt, this.elapsed, effectiveInput);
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
          this.elapsed,
          this.activeChamber
        );

        if (result.completed) {
          // In co-op, whoever breaks out lifts the whole team, always through the host, so
          // nobody ever ends up alone in a different dimension
          const completedStage = this.director.getCurrentStageIndex();
          if (this.coop && !this.coop.isHost) {
            if (this.pendingAdvance !== completedStage || now - this.pendingAdvanceAt > 2000) {
              this.pendingAdvance = completedStage;
              this.pendingAdvanceAt = now;
              this.coop.requestAdvance(completedStage);
              this.hud.showToast('BREAKTHROUGH! LIFTING THE WHOLE TEAM…', 2);
            }
          } else {
            this.completeStage();
            if (this.coop?.isHost) this.coop.broadcastStage({ type: 'advance', stage: completedStage });
          }
        }
      }
    }

    // Co-op: share where you are; show your friends; let them help with team puzzles
    if (this.coop && this.activeChamber) {
      const coopChamber: ChamberController = this.activeChamber;
      const focus = coopChamber.getFocusPoint?.() ?? null;
      const stage = this.director.getCurrentStageIndex();
      this.coop.publishPresence(stage, this.director.isRunActive(), focus ? [focus.x, focus.y, focus.z] : null, coopChamber.getW?.() ?? null);
      this.keepGuestInSync(now);
      const sameStage = this.coop.friends.filter((f) => f.stage === stage && f.pos);
      this.companions.update(dt, this.elapsed, sameStage);
      coopChamber.setCoopFriends?.(sameStage.map((f) => ({ x: f.pos![0], z: f.pos![2], w: f.w ?? 0 })));
      if (now - this.lastRosterRender > 1000) {
        this.lastRosterRender = now;
        this.renderRoster();
      }
    }

    this.post.render(this.elapsed, strain, warp);
    if (this.senseView?.kind === 'stereo' && !this.hud.isModalOpen()) this.renderStereoEyes(this.senseView);
    this.input.endFrame();
  };
}

new CurseOfDimensionalityApp();
