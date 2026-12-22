import { LEVELS, type Level } from '../core/Campaign';
import { playTime } from './CampaignPanel';
import { STAGE_CATALOG, StageMetadata } from '../core/types';
import type { TaraMoment } from '../core/TaraStory';
import { drawTaraScene } from './TaraArt';
import { formFor } from '../core/Form';
import { SplitRecord, StageDirector } from '../core/StageDirector';
import { EPILOGUE, STAGE_STORIES, getStageStory } from '../core/characters';
import { emblemSvg } from './emblems';
import { youAre, goalFor } from '../core/Goals';
import { DIMENSIONS } from '../core/DimensionGuide';
import { POWERS } from '../core/Powers';
import { ROADS } from '../core/roads/Atlas';
import type { RoadJournal } from '../core/roads/RoadJournal';
import { CHAPTERS, actOf, chapterLabel } from '../core/Chapters';

export interface HUDCallbacks {
  journal: RoadJournal;
  onRoad: (dim: number, leg: number) => void;
  /** Carry on with this level (`now`), or play a finished one again. */
  onLevel: (level: Level, now: boolean) => void;
  levelState: (level: Level) => 'done' | 'now' | 'locked';
  /** "Finished", with its rank when it has one. */
  levelRank: (level: Level) => string;
  onBeginRun: () => void;
  onContinueRun: () => void;
  onWalkEarth: () => void;
  onPreviewStage: (stageIndex: number) => void;
  onCloseMap: () => void;
  onSelectStage: (stageIndex: number) => void;
  onTriggerHint: () => void;
  onResetLock: () => void;
  onToggleTimes: () => void;
  onToggleAudio: () => boolean;
  /** Stages whose Watcher story the player has met. */
  getStoriesSeen: () => Set<number>;
}

export class GameHUD {
  private titleScreen = document.getElementById('title-screen')!;
  private hudRoot = document.getElementById('hud')!;
  private chapterModal = document.getElementById('chapter-modal')!;
  private completeModal = document.getElementById('complete-modal')!;
  private splitsPanel = document.getElementById('splits-panel')!;

  private dimTagEl = document.getElementById('hud-dim-tag')!;
  private stageNameEl = document.getElementById('hud-stage-name')!;
  private axesListEl = document.getElementById('hud-axes-list')!;
  private lockTitleEl = document.getElementById('hud-lock-title')!;
  private metricEl = document.getElementById('hud-metric-bar')!;
  private timerValEl = document.getElementById('hud-timer-value')!;
  private centerPromptEl = document.getElementById('hud-center-prompt')!;
  private hintBannerEl = document.getElementById('hud-hint-banner')!;
  private hintTextEl = document.getElementById('hud-hint-text')!;
  private scriptEl = document.getElementById('hud-script')!;
  private controlsEl = document.getElementById('hud-controls')!;
  private controlsShown = '';
  private stageControls = '';

  /** A stage's current puzzle may show its own controls (null = the stage's usual ones). */
  setControlsOverride(html: string | undefined): void {
    const next = html ?? this.stageControls;
    if (next === this.controlsShown) return;
    this.controlsShown = next;
    this.controlsEl.innerHTML = next;
  }
  private audioBtnEl = document.getElementById('btn-audio')!;
  private continueBtnEl = document.getElementById('btn-continue')!;

  private creatureCardEl = document.getElementById('creature-card')!;
  private coopModalEl = document.getElementById('coop-modal')!;
  private codexGridEl = document.getElementById('codex-grid')!;

  private splitsRowsEl = document.getElementById('splits-rows')!;
  private splitsTotalEl = document.getElementById('splits-total')!;
  private chapterGridEl = document.getElementById('chapter-grid')!;
  private completeStatsEl = document.getElementById('complete-stats')!;

  private lockPipsEl = document.getElementById('lock-pips')!;
  private lockPipCount = 0;
  private lockPips: HTMLElement[] = [

  ];

  private toastTimer = 0;
  private toastMessage = '';
  private hintTimer = 0;
  /** Seconds of play left before the narration folds away. */
  private scriptTimer = 0;
  private static readonly SCRIPT_READ_SECONDS = 8;

  constructor(private callbacks: HUDCallbacks) {
    document.getElementById('btn-begin')?.addEventListener('click', () => {
      this.callbacks.onBeginRun();
    });
    this.continueBtnEl.addEventListener('click', () => {
      this.callbacks.onContinueRun();
    });
    document.getElementById('btn-earth')?.addEventListener('click', () => this.callbacks.onWalkEarth());
    document.getElementById('btn-earth-complete')?.addEventListener('click', () => {
      this.completeModal.classList.add('hidden');
      this.callbacks.onWalkEarth();
    });
    document.getElementById('btn-chapters-title')?.addEventListener('click', () => {
      this.openChapterModal();
    });
    document.getElementById('btn-chapters')?.addEventListener('click', () => {
      this.toggleChapterModal();
    });
    document.getElementById('btn-close-chapters')?.addEventListener('click', () => {
      this.closeChapterModal();
    });
    document.getElementById('btn-hint')?.addEventListener('click', () => {
      this.callbacks.onTriggerHint();
    });
    document.getElementById('btn-reset-lock')?.addEventListener('click', () => {
      this.callbacks.onResetLock();
    });
    document.getElementById('btn-audio')?.addEventListener('click', () => {
      const muted = this.callbacks.onToggleAudio();
      this.setAudioMuted(muted);
    });
    for (const id of ['hud-mini-timer', 'close-splits']) {
      document.getElementById(id)!.onclick = this.callbacks.onToggleTimes;
    }
    document.getElementById('btn-play-again')?.addEventListener('click', () => {
      this.completeModal.classList.add('hidden');
      this.callbacks.onBeginRun();
    });
    document.getElementById('btn-complete-atlas')?.addEventListener('click', () => {
      this.completeModal.classList.add('hidden');
      this.openChapterModal();
    });

    this.buildChapterAtlas();
    this.fillStoryText();
  }

  private fillStoryText(): void {
    document.getElementById('complete-badge')!.textContent = EPILOGUE.badge;
    document.getElementById('complete-title')!.textContent = EPILOGUE.title;
    const tagline = document.getElementById('complete-tagline')!;
    const finalLines = getStageStory(STAGE_STORIES.length - 1).narada.locks;
    const finalWord = finalLines[finalLines.length - 1];
    tagline.replaceChildren(
      ...[...EPILOGUE.lines, `Nārada: “${finalWord}”`].map((line) => {
        const p = document.createElement('p');
        p.textContent = line;
        return p;
      })
    );
  }

  private previewIndex = 0;
  private mapStart = 0;

  private buildChapterAtlas(): void {
    const go = document.getElementById('map-go')!;
    go.addEventListener('click', () => {
      this.closeChapterModal();
      this.callbacks.onSelectStage(this.previewIndex);
    });
    document.getElementById('btn-codex')!.addEventListener('click', () => {
      this.showCodex(this.codexGridEl.classList.contains('hidden'));
    });
    for (const stage of STAGE_CATALOG) {
      const tile = document.createElement('button');
      tile.dataset.stageIndex = String(stage.index);
      tile.innerHTML = `<span>${stage.dimTag}</span><small>${CHAPTERS[stage.index].key}</small>`;
      tile.addEventListener('click', () => this.previewChapter(stage.index));
      this.chapterGridEl.appendChild(tile);
    }
  }

  private showCodex(show: boolean): void {
    this.codexGridEl.classList.toggle('hidden', !show);
    this.chapterModal.querySelector('.map-content')!.classList.toggle('hidden', show);
    document.getElementById('btn-codex')!.textContent = show ? 'Chapters' : 'Watchers';
  }

  private previewChapter(index: number): void {
    const stage = STAGE_CATALOG[index], beat = CHAPTERS[index];
    this.previewIndex = index;
    this.callbacks.onPreviewStage(index);
    this.chapterModal.dataset.act = String(actOf(index));
    document.getElementById('map-act')!.textContent = chapterLabel(index);
    document.getElementById('map-name')!.textContent = beat.name;
    document.getElementById('map-story')!.textContent = beat.preview;
    document.getElementById('map-stats')!.textContent = `${stage.lockTitles.length} puzzles   ·   ${LEVELS.filter((l) => l.stage === index).length} levels   ·   ${index === 3 ? 'Human' : 'Two forms'}`;
    document.getElementById('map-go')!.textContent = `Enter ${stage.dimTag}`;
    const journal = this.callbacks.journal,
      list = document.getElementById('road-list')!;
    list.replaceChildren(...LEVELS.filter((l) => l.stage === index).map((l) => {
      const state = this.callbacks.levelState(l),
        button = document.createElement('button'),
        badge = document.createElement('small'),
        text = document.createElement('span'),
        note = document.createElement('em');
      button.className = state;
      button.disabled = state === 'locked';
      badge.textContent = String(l.n);
      note.textContent = state === 'now' ? 'You are here' : state === 'locked' ? 'Not reached yet' : this.callbacks.levelRank(l);
      text.append(l.title, note);
      button.append(badge, text);
      button.onclick = () => {
        this.closeChapterModal();
        this.callbacks.onLevel(l, state === 'now');
      };
      return button;
    }));
    const legs = document.createElement('div');
    legs.className = 'road-legs';
    legs.append(index === 3 ? 'Temple combat' : 'Bell roads', ...ROADS[index].names.map((name, leg) => {
      const button = document.createElement('button');
      button.textContent = ['I', 'II', 'III'][leg] + (journal.done(index, leg) ? ' ✓' : '');
      button.title = name + (journal.read(index, leg) ? ' · Resume' : '');
      button.setAttribute('aria-label', name);
      button.onclick = () => {
        this.closeChapterModal();
        this.callbacks.onRoad(index, leg);
      };
      return button;
    }));
    list.append(legs);
    const seen = this.callbacks.getStoriesSeen();
    for (const el of this.chapterGridEl.querySelectorAll('button')) {
      const i = Number(el.dataset.stageIndex);
      el.setAttribute('aria-pressed', String(i === index));
      el.classList.toggle('visited', seen.has(i));
      el.title = CHAPTERS[i].name + (seen.has(i) ? ' · Visited' : '');
    }
  }

  selectedChapter(): number { return this.previewIndex; }

  isMapOpen(): boolean {
    return !this.chapterModal.classList.contains('hidden');
  }

  mapKeys(keys: Set<string>): void {
    if (keys.has('Escape') || keys.has('KeyM')) this.closeChapterModal();
    else if (this.codexGridEl.classList.contains('hidden')) {
      const dir = Number(keys.has('ArrowRight') || keys.has('KeyD')) - Number(keys.has('ArrowLeft') || keys.has('KeyA'));
      if (dir) {
        this.previewChapter((this.previewIndex + dir + CHAPTERS.length) % CHAPTERS.length);
        document.getElementById('map-go')!.focus({ preventScroll: true });
      }
      if (keys.has('Enter') || keys.has('Space')) document.getElementById('map-go')!.click();
    }
    keys.clear();
  }

  /** Shows a CONTINUE button on the title screen for the furthest chamber reached, or hides it. */
  /** The level Continue goes to, or null when there is nothing to continue. */
  setContinueTarget(level: Level | null): void {
    this.mapStart = level?.stage ?? 0;
    this.continueBtnEl.classList.toggle('hidden', !level);
    if (level) this.continueBtnEl.innerHTML = `Continue <small>Level ${level.n} of ${LEVELS.length} · ${level.stage}D</small>`;
  }

  /** The Watchers' stories, each unlocked once its creature card has been seen. */
  private renderCodex(): void {
    const seen = this.callbacks.getStoriesSeen();
    this.codexGridEl.replaceChildren(
      ...STAGE_STORIES.map((story) => {
        const meta = STAGE_CATALOG[story.stageIndex];
        const entry = document.createElement('div');
        const open = seen.has(story.stageIndex);
        entry.className = open ? 'codex-entry' : 'codex-entry locked';
        const top = document.createElement('div');
        top.className = 'codex-top';
        top.innerHTML = emblemSvg(story.watcher.emblem, 34);
        const names = document.createElement('div');
        const name = document.createElement('div');
        name.className = 'codex-name';
        name.textContent = open ? story.watcher.name : '? ? ?';
        const dim = document.createElement('div');
        dim.className = 'codex-dim';
        dim.textContent = `${meta.dimTag} · ${open ? story.watcher.epithet : `reach ${meta.dimTag} to meet this Watcher`}`;
        names.append(name, dim);
        top.append(names);
        entry.append(top);
        if (open) {
          for (const line of story.watcher.story) {
            const p = document.createElement('p');
            p.textContent = line;
            entry.append(p);
          }
          const quote = document.createElement('p');
          quote.textContent = `“${story.watcher.quote.translation}” (${story.watcher.quote.source})`;
          const sources = document.createElement('div');
          sources.className = 'codex-sources';
          sources.textContent = `Sources: ${story.watcher.sources.join('; ')}`;
          entry.append(quote, sources);
        }
        return entry;
      })
    );
  }

  /** The island between shrines: its own HUD, none of the stage HUD. */
  showOverworldMode(): void {
    this.titleScreen.classList.add('hidden');
    this.completeModal.classList.add('hidden');
    this.chapterModal.classList.add('hidden');
    this.setTimes(false);
    this.hudRoot.classList.add('hidden');
  }

  /** WALK ON EARTH, on the title and the completion screen. */
  setEarthVisible(on: boolean): void {
    for (const id of ['btn-earth', 'btn-earth-complete']) document.getElementById(id)?.classList.toggle('hidden', !on);
  }

  /** Back to the title screen. */
  showTitleScreen(): void {
    this.completeModal.classList.add('hidden');
    this.closeChapterModal();
    this.titleScreen.classList.remove('hidden');
    this.setTimes(false);
    this.hudRoot.classList.add('hidden');
  }

  showGameplayHUD(): void {
    this.titleScreen.classList.add('hidden');
    this.completeModal.classList.add('hidden');
    this.hudRoot.classList.remove('hidden');
  }

  openChapterModal(): void {
    this.renderCodex();
    this.showCodex(false);
    this.previewChapter(this.mapStart);
    this.chapterModal.classList.remove('hidden');
    document.getElementById('map-go')!.focus({ preventScroll: true });
  }

  closeChapterModal(): void {
    if (this.isMapOpen()) this.callbacks.onCloseMap();
    this.chapterModal.classList.add('hidden');
  }

  toggleChapterModal(): void {
    if (this.chapterModal.classList.contains('hidden')) this.openChapterModal();
    else this.closeChapterModal();
  }

  isModalOpen(): boolean {
    return (
      !this.titleScreen.classList.contains('hidden') ||
      !this.chapterModal.classList.contains('hidden') ||
      !this.completeModal.classList.contains('hidden') ||
      !this.creatureCardEl.classList.contains('hidden') ||
      !document.getElementById('power-card')!.classList.contains('hidden') ||
      !this.coopModalEl.classList.contains('hidden')
    );
  }

  showingTimes(): boolean {
    return !this.splitsPanel.classList.contains('hidden');
  }

  setTimes(open: boolean): void {
    this.splitsPanel.classList.toggle('hidden', !open);
    document.getElementById('hud-mini-timer')!.setAttribute('aria-expanded', String(open));
  }

  setAudioMuted(muted: boolean): void {
    this.audioBtnEl.textContent = muted ? 'AUDIO OFF' : 'AUDIO ON';
  }

  applyStageMetadata(meta: StageMetadata): void {
    document.documentElement.style.setProperty('--accent', meta.accentHex);
    this.dimTagEl.textContent = meta.dimTag;
    this.stageNameEl.textContent = CHAPTERS[meta.index].name;
    this.hudRoot.dataset.stage = String(meta.index);
    this.hudRoot.dataset.form = formFor(meta.index);
    this.axesListEl.textContent = meta.axesLabel;
    this.scriptEl.textContent = `“${meta.poeticScript}”`;
    this.scriptEl.classList.remove('faded');
    this.scriptTimer = GameHUD.SCRIPT_READ_SECONDS;
    this.controlsEl.innerHTML = meta.controlsHint;
    this.controlsShown = meta.controlsHint;
    this.stageControls = meta.controlsHint;

    // Clear stale toasts/hints from previous dimension
    this.toastTimer = 0;
    this.hintTimer = 0;
    this.hintBannerEl.classList.add('hidden');
    this.centerPromptEl.classList.add('hidden');

    this.setTimes(false);
    this.mapStart = meta.index;
    this.setLockProgress(meta, 0);
  }

  private goalKey = '';

  /** "You are … · Your goal: … · How: …" for the lock you're on (pulses when it changes). */
  private renderGoal(stage: number, lock: number): void {
    this.hudRoot.dataset.lock = String(lock);
    const goal = goalFor(stage, lock);
    const card = document.getElementById('hud-goal')!;
    card.classList.toggle('hidden', !goal);
    if (!goal) return;
    document.getElementById('hud-goal-icon')!.innerHTML = emblemSvg(getStageStory(stage).creature.emblem, 34);
    document.getElementById('hud-goal-who')!.textContent = `YOU ARE ${youAre(stage)}`;
    document.getElementById('hud-goal-text')!.textContent = goal.goal;
    document.getElementById('hud-goal-how')!.textContent = goal.how;
    this.recallGoal();
  }

  setLockProgress(meta: StageMetadata, lockIndex: number): void {
    const key = `${meta.index}:${formFor(meta.index)}:${lockIndex}`;
    if (this.goalKey === key) return;
    this.goalKey = key;
    this.renderGoal(meta.index, lockIndex);
    if (this.lockPipCount !== meta.lockTitles.length) {
      this.lockPipCount = meta.lockTitles.length;
      this.lockPipsEl.innerHTML = '';
      this.lockPips = meta.lockTitles.map((title) => {
        const pip = document.createElement('div');
        pip.className = 'lock-pip';
        pip.title = title;
        this.lockPipsEl.appendChild(pip);
        return pip;
      });
    }
    this.lockPips.forEach((pip, i) => {
      pip.title = meta.lockTitles[i];
      pip.classList.remove('active', 'done');
      if (i < lockIndex) pip.classList.add('done');
      else if (i === lockIndex) pip.classList.add('active');
    });
    this.lockTitleEl.textContent = meta.lockTitles[Math.min(meta.lockTitles.length - 1, lockIndex)];
  }

  /** How to do it folds away after a while (see .goal-how); this brings it back. */
  recallGoal(): void {
    const card = document.getElementById('hud-goal')!;
    card.classList.remove('goal-new');
    void card.offsetWidth;
    card.classList.add('goal-new');
  }

  /** The pip of the stage just solved gives a little hop. */
  popLockPip(index: number): void {
    const pip = this.lockPips[index];
    if (!pip) return;
    pip.classList.remove('pop');
    void pip.offsetWidth;
    pip.classList.add('pop');
  }

  showToast(message: string, duration = 2.0): void {
    if (message !== this.toastMessage || this.toastTimer <= 0) this.replayIn(this.centerPromptEl);
    this.toastMessage = message;
    this.toastTimer = duration;
  }

  showHintBanner(message: string, duration = 4.2): void {
    this.hintTextEl.textContent = message;
    this.hintBannerEl.classList.remove('hidden');
    this.replayIn(this.hintBannerEl);
    this.hintTimer = duration;
  }

  /** Replay an element's entrance animation (for a new message in a box that's already showing). */
  private replayIn(el: HTMLElement): void {
    el.classList.remove('anim-in');
    void el.offsetWidth;
    el.classList.add('anim-in');
  }

  updateFrame(
    dt: number,
    totalSeconds: number,
    stageIndex: number,
    splits: ReadonlyArray<SplitRecord>,
    metricText?: string,
    centerPrompt?: string
  ): void {
    this.timerValEl.textContent = StageDirector.formatTime(totalSeconds);

    if (this.scriptTimer > 0) {
      this.scriptTimer = Math.max(0, this.scriptTimer - dt);
      if (this.scriptTimer <= 0) this.scriptEl.classList.add('faded');
    }
    this.metricEl.textContent = metricText ?? '';

    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      this.centerPromptEl.textContent = this.toastMessage;
      this.centerPromptEl.classList.remove('hidden');
    } else if (centerPrompt && centerPrompt.trim().length > 0) {
      this.centerPromptEl.textContent = centerPrompt;
      this.centerPromptEl.classList.remove('hidden');
    } else {
      this.centerPromptEl.classList.add('hidden');
    }

    if (this.hintTimer > 0) {
      this.hintTimer = Math.max(0, this.hintTimer - dt);
      if (this.hintTimer <= 0) {
        this.hintBannerEl.classList.add('hidden');
      }
    }

    // Update Speedrun Splits table if visible
    if (!this.splitsPanel.classList.contains('hidden')) {
      this.renderSplits(splits, stageIndex, totalSeconds);
    }
  }

  private renderSplits(
    splits: ReadonlyArray<SplitRecord>,
    currentIndex: number,
    totalSeconds: number
  ): void {
    this.splitsRowsEl.innerHTML = splits
      .map((s) => {
        const cls =
          s.completedSeconds !== null
            ? 'split-row done'
            : s.stageIndex === currentIndex
              ? 'split-row current'
              : 'split-row';
        const val =
          s.completedSeconds !== null
            ? StageDirector.formatTime(s.completedSeconds)
            : `par ${StageDirector.formatTime(s.parSeconds)}`;
        return `<div class="${cls}"><span>${s.dimTag} · ${CHAPTERS[s.stageIndex].key}</span><span>${val}</span></div>`;
      })
      .join('');
    this.splitsTotalEl.textContent = StageDirector.formatTime(totalSeconds);
  }

  /** The whole ladder, one line per dimension, with the power you gained there. */
  private renderLearned(): void {
    const el = document.getElementById('complete-learned');
    if (!el) return;
    el.replaceChildren(
      ...STAGE_CATALOG.map((m, i) => {
        const li = document.createElement('li');
        li.style.setProperty('--rung', m.accentHex);
        const powers = Object.values(POWERS)
          .filter((p) => p.stage === i)
          .map((p) => p.chip)
          .join(' · ');
        const dim = document.createElement('b');
        dim.textContent = m.dimTag;
        const text = document.createElement('span');
        text.textContent = `${DIMENSIONS[i].name.toLowerCase()}: adds ${DIMENSIONS[i].adds}`;
        li.append(dim, text);
        if (powers) {
          const pw = document.createElement('em');
          pw.textContent = powers;
          li.append(pw);
        }
        return li;
      })
    );
  }

  /** `finalWord`: Nārada's last line from the 11D just played (human or being form). */
  showCompletionScreen(
    totalSeconds: number,
    splits: ReadonlyArray<SplitRecord>,
    finalWord?: string,
    home?: { moment: TaraMoment; lines: string[] },
    playSeconds = 0
  ): void {
    this.renderLearned();
    // Coming home: Tārā, old now, under the great mango tree
    const homeEl = document.getElementById('complete-home');
    homeEl?.classList.toggle('hidden', !home);
    if (home && homeEl) {
      const cv = document.getElementById('complete-home-canvas') as HTMLCanvasElement;
      drawTaraScene(cv.getContext('2d')!, cv.width, cv.height, home.moment, { withAjita: true, t: 2, mood: 'happy', ringing: true });
      const lines = document.getElementById('complete-home-lines')!;
      lines.replaceChildren(
        ...home.lines.map((l) => {
          const p = document.createElement('p');
          p.textContent = l;
          return p;
        })
      );
    }
    if (finalWord) {
      const last = document.querySelector('#complete-tagline p:last-child');
      if (last) last.textContent = `Nārada: “${finalWord}”`;
    }
    const totalPar = splits.reduce((acc, s) => acc + s.parSeconds, 0);
    const beatPar = totalSeconds <= totalPar;

    this.completeStatsEl.innerHTML = `
      <div>THE WHOLE JOURNEY</div><div><strong>${playTime(playSeconds)}</strong></div>
      <div>TOTAL RUN TIME</div><div><strong>${StageDirector.formatTime(totalSeconds)}</strong></div>
      <div>OPTIMAL SPEEDRUN PAR</div><div>${StageDirector.formatTime(totalPar)} (${beatPar ? 'PAR BEATEN!' : 'DISCOVERY PACE'})</div>
      ${splits
        .map(
          (s) =>
            `<div>${s.dimTag} · ${s.title}</div><div>${
              s.completedSeconds !== null ? StageDirector.formatTime(s.completedSeconds) : '—'
            }</div>`
        )
        .join('')}
    `;
    this.completeModal.classList.remove('hidden');
  }
}
