import { STAGE_CATALOG, StageMetadata } from '../core/types';
import type { TaraMoment } from '../core/TaraStory';
import { drawTaraScene } from './TaraArt';
import { formFor } from '../core/Form';
import { SplitRecord, StageDirector } from '../core/StageDirector';
import { EPILOGUE, PROLOGUE, STAGE_STORIES, getStageStory } from '../core/characters';
import { emblemSvg } from './emblems';
import { youAre, goalFor } from '../core/Goals';
import { DIMENSIONS } from '../core/DimensionGuide';
import { POWERS } from '../core/Powers';
import { TRIAL_COUNT } from '../core/trials/Library';
import { STAGE_SIDDHI_COUNT } from '../core/StageSiddhis';

export interface HUDCallbacks {
  onBeginRun: () => void;
  onContinueRun: () => void;
  onWalkEarth: () => void;
  onSelectStage: (stageIndex: number) => void;
  onTriggerHint: () => void;
  onResetLock: () => void;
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
    document.getElementById('hud-mini-timer')?.addEventListener('click', () => {
      this.toggleSplitsPanel();
    });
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
    document.getElementById('title-tagline')!.textContent = PROLOGUE;
    // The ladder of twelve dimensions, so the whole journey is clear before it starts
    const ladder = document.getElementById('title-ladder');
    if (ladder) {
      ladder.replaceChildren(
        ...STAGE_CATALOG.map((m, i) => {
          const chip = document.createElement('button');
          chip.className = 'ladder-chip';
          chip.style.setProperty('--rung', m.accentHex);
          chip.style.setProperty('--i', String(i));
          chip.title = `${m.dimTag} · ${DIMENSIONS[i].name}: adds ${DIMENSIONS[i].adds}`;
          chip.innerHTML = `<span class="ladder-dim">${m.dimTag}</span><span class="ladder-name">${DIMENSIONS[i].name.toLowerCase()}</span>`;
          chip.addEventListener('click', () => this.callbacks.onSelectStage(i));
          return chip;
        })
      );
    }
    // The numbers on the title screen come from the game itself, so they never go stale
    const metaEl = document.getElementById('title-meta-counts');
    if (metaEl) {
      metaEl.textContent = `${STAGE_CATALOG.length} Dimensions · ${STAGE_CATALOG.reduce((n, m) => n + m.lockTitles.length, 0)} Puzzles · ${TRIAL_COUNT} Shadow Trials · ${STAGE_SIDDHI_COUNT} Siddhis · 1 Island · 12 Villagers · a secret 12D`;
    }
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

  private buildChapterAtlas(): void {
    this.chapterGridEl.innerHTML = '';
    for (const stage of STAGE_CATALOG) {
      const tile = document.createElement('button');
      tile.className = 'chapter-tile';
      tile.dataset.stageIndex = String(stage.index);
      tile.style.setProperty('--tile-accent', stage.accentHex);

      const parStr = StageDirector.formatTime(stage.parSeconds);
      tile.innerHTML = `
        <div class="tile-dim">${stage.dimTag}</div>
        <div class="tile-name">${stage.title}</div>
        <div class="tile-desc">${stage.shortDesc}</div>
        <div class="tile-par">SPEEDRUN PAR ${parStr} · ~${stage.casualMinutes}m CASUAL</div>
      `;
      tile.addEventListener('click', () => {
        this.closeChapterModal();
        this.callbacks.onSelectStage(stage.index);
      });
      this.chapterGridEl.appendChild(tile);
    }
  }

  /** Shows a CONTINUE button on the title screen for the furthest chamber reached, or hides it. */
  setContinueTarget(meta: StageMetadata | null): void {
    if (!meta || meta.index === 0) {
      this.continueBtnEl.classList.add('hidden');
      return;
    }
    this.continueBtnEl.textContent = `CONTINUE · ${meta.dimTag} ${meta.title}`;
    this.continueBtnEl.classList.remove('hidden');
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
    this.splitsPanel.classList.add('hidden');
    this.hudRoot.classList.add('hidden');
  }

  /** WALK ON EARTH, on the title and the completion screen. */
  setEarthVisible(on: boolean): void {
    for (const id of ['btn-earth', 'btn-earth-complete']) document.getElementById(id)?.classList.toggle('hidden', !on);
  }

  /** Back to the title screen. */
  showTitleScreen(): void {
    this.titleScreen.classList.remove('hidden');
    this.splitsPanel.classList.add('hidden');
    this.hudRoot.classList.add('hidden');
  }

  showGameplayHUD(): void {
    this.titleScreen.classList.add('hidden');
    this.completeModal.classList.add('hidden');
    this.hudRoot.classList.remove('hidden');
  }

  openChapterModal(): void {
    this.renderCodex();
    this.chapterModal.classList.remove('hidden');
  }

  closeChapterModal(): void {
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

  toggleSplitsPanel(): void {
    this.splitsPanel.classList.toggle('hidden');
  }

  setAudioMuted(muted: boolean): void {
    this.audioBtnEl.textContent = muted ? 'AUDIO OFF' : 'AUDIO ON';
  }

  applyStageMetadata(meta: StageMetadata): void {
    document.documentElement.style.setProperty('--accent', meta.accentHex);
    this.dimTagEl.textContent = meta.dimTag;
    this.stageNameEl.textContent = meta.title;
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

    // Highlight active stage in chapter atlas
    this.chapterGridEl.querySelectorAll('.chapter-tile').forEach((el) => {
      const idx = Number((el as HTMLElement).dataset.stageIndex);
      el.classList.toggle('active', idx === meta.index);
    });

    this.setLockProgress(meta, 0);
  }

  private goalKey = '';

  /** "You are … · Your goal: … · How: …" for the lock you're on (pulses when it changes). */
  private renderGoal(stage: number, lock: number): void {
    const key = `${stage}:${formFor(stage)}:${lock}`; // (5D–11D: the being's goals differ)
    if (key === this.goalKey) return;
    this.goalKey = key;
    const goal = goalFor(stage, lock);
    const card = document.getElementById('hud-goal')!;
    card.classList.toggle('hidden', !goal);
    if (!goal) return;
    document.getElementById('hud-goal-icon')!.innerHTML = emblemSvg(getStageStory(stage).creature.emblem, 34);
    document.getElementById('hud-goal-who')!.textContent = `YOU ARE ${youAre(stage)}`;
    document.getElementById('hud-goal-text')!.textContent = goal.goal;
    document.getElementById('hud-goal-how')!.textContent = `HOW: ${goal.how}`;
    card.classList.remove('goal-new');
    void card.offsetWidth; // restart the animation
    card.classList.add('goal-new');
  }

  setLockProgress(meta: StageMetadata, lockIndex: number): void {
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
        return `<div class="${cls}"><span>${s.dimTag} · ${s.title}</span><span>${val}</span></div>`;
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
    home?: { moment: TaraMoment; lines: string[] }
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
