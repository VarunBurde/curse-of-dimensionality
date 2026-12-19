import './trials.css';
import { createTrial, TRIAL_CHAPTERS, TRIAL_COUNT, Trial } from '../../core/trials/Library';
import { Action, Play, Position, route } from '../../core/trials/Trial';
import { TrialProgress } from '../../core/trials/TrialProgress';
import { getBrowserStorage } from '../../core/ProgressStore';
import type { AudioEngine } from '../../audio/AudioEngine';
import { drawBoard } from './Board';
import { night } from './Paint';

const arrows = { L: '←', R: '→', U: '↑', D: '↓', P: 'Space' };
const bindings: Record<string, Action> = {
  ArrowLeft: 'L',
  ArrowRight: 'R',
  ArrowUp: 'U',
  ArrowDown: 'D',
  Space: 'P',
  KeyA: 'L',
  KeyD: 'R',
  KeyW: 'U',
  KeyS: 'D',
};
const notes = [264, 330, 396, 495, 440, 396, 330, 297, 352, 440, 495, 528];
const roman = ['I', 'II', 'III'];
const lights = (lit: boolean) => (lit ? '◆' : '◇');

/** A trial suspends the room where it was opened. The title atlas also
 * runs the same stages directly, without loading a chamber or changing saves. */
export class ShadowTrials {
  readonly progress = new TrialProgress(getBrowserStorage());
  private root = document.createElement('dialog');
  private backdrop: HTMLCanvasElement;
  private board: HTMLCanvasElement;
  private play!: Play;
  private puzzle!: Trial;
  private prev!: Position;
  private action?: Action;
  private dim = -1;
  private level = 0;
  private inStage = false;
  private team = false;
  private time = 0;
  private animation = 1;
  private dirty = true;
  private width = 0;
  private height = 0;
  private lastPaint = -1;
  private lastRevision = -1;
  private landings: number[] = [];
  private winTime = 1;
  private musicTime = -1;
  private note = 0;
  private attempts = new Map<number, Play>();
  private reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  constructor(
    private audio: AudioEngine,
    private onClose: () => void
  ) {
    this.root.className = 'trials';
    this.root.setAttribute('aria-label', 'Shadow Trials');
    this.root.innerHTML = `
      <canvas class="tr-night" aria-hidden="true"></canvas>
      <div class="tr-shell" tabindex="-1">
        <div class="tr-nav">
          <button data-do="back" class="tr-back"></button>
          <span class="tr-emblem">✦ &nbsp; SHADOW TRIALS &nbsp; ✦</span>
          <div class="tr-tools">
            <button data-do="sound" aria-label="Toggle trial sound"></button>
            <button data-do="close" title="Close (Esc)" aria-label="Exit trials">✕</button>
          </div>
        </div>
        <section class="tr-map">
          <div class="tr-heading">
            <h1>The lost song</h1>
            <p>Gather three lights in each dimension to restore the twelve notes of Tārā’s bell.</p>
            <div class="tr-total"></div>
          </div>
          <div class="tr-atlas"></div>
        </section>
        <section class="tr-game">
          <div class="tr-heading">
            <div class="tr-kicker"></div>
            <h1 class="tr-name"></h1>
            <p class="tr-goal"></p>
          </div>
          <canvas class="tr-board" role="img"></canvas>
          <div class="tr-foot">
            <div class="tr-feedback" role="status"></div>
            <div class="tr-controls"></div>
            <div class="tr-bottom">
              <div class="tr-levels"></div>
              <div class="tr-count"></div>
              <div class="tr-actions">
                <button data-do="undo" title="Undo move (Backspace)">↶ Undo</button>
                <button data-do="reset" title="Restart trial (R)">Reset</button>
                <button data-do="hint" title="Ask Nārada for a hint (H)">✦ Hint</button>
              </div>
            </div>
          </div>
        </section>
      </div>`;
    document.body.append(this.root);
    this.backdrop = this.find('.tr-night');
    this.board = this.find('.tr-board');
    this.root.addEventListener('cancel', (e) => {
      e.preventDefault();
      this.close();
    });
    this.root.addEventListener('keydown', (e) => this.key(e));
    this.root.addEventListener('click', (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>('button');
      if (!button) return;
      const data = button.dataset;
      if (data.dim !== undefined) this.start(Number(data.dim));
      else if (data.level !== undefined) this.start(this.dim, Number(data.level));
      else if (data.move) this.move(data.move as Action);
      else if (data.do) this.command(data.do);
      if (this.isOpen() && e.detail > 0) this.focus();
    });
    this.updateLabels();
  }

  private find<T extends HTMLElement = HTMLElement>(selector: string): T {
    return this.root.querySelector<T>(selector)!;
  }
  private focus() {
    this.find('.tr-shell').focus({ preventScroll: true });
  }
  isOpen() {
    return this.root.open;
  }
  private updateLabels() {
    const el = document.getElementById('title-trial-count');
    if (el) el.textContent = this.progress.count ? `${this.progress.count} / ${TRIAL_COUNT}` : `${TRIAL_COUNT} NEW`;
    this.find('[data-do="sound"]').textContent = this.audio.isMuted() ? 'Sound off' : 'Sound on';
  }
  private show(inStage: boolean) {
    this.inStage = inStage;
    this.find('.tr-emblem').textContent = inStage ? '✦  Tārā’s bell  ·  Optional  ✦' : '✦  Shadow trials  ✦';
    this.audio.unlock();
    this.root.showModal();
    this.width = 0;
    this.focus();
    this.updateLabels();
  }
  openAtlas() {
    this.team = false;
    this.show(false);
    this.map();
  }
  enter(dim: number, rank = 0, team = false) {
    this.team = team;
    this.show(true);
    const pending = [0, 1, 2].filter((i) => !this.progress.lit(dim, i));
    this.start(dim, pending.length ? pending[rank % pending.length] : 0);
  }
  close() {
    if (!this.isOpen()) return;
    this.root.close();
    this.musicTime = -1;
    this.onClose();
  }

  private map() {
    this.dim = -1;
    this.root.classList.add('tr-overview');
    this.find('.tr-back').textContent = '← Title';
    this.find('.tr-total').innerHTML =
      this.progress.count === TRIAL_COUNT
        ? '<button data-do="song">♫ Play Tārā’s whole song</button>'
        : `✦ &nbsp; ${this.progress.count} / ${TRIAL_COUNT} lights`;
    this.find('.tr-atlas').innerHTML = TRIAL_CHAPTERS.map(
      (ch, d) => `
      <button class="tr-island" data-dim="${d}" style="--h:${ch.hue}">
        <canvas aria-hidden="true"></canvas>
        <span class="tr-legend"><b>${d}D</b><strong>${ch.name}</strong>
          <span aria-label="${ch.stages.filter((_, i) => this.progress.record(d, i)).length} of 3 complete">${ch.stages.map((_, i) => lights(!!this.progress.record(d, i))).join(' ')}</span>
        </span>
      </button>`
    ).join('');
    this.width = 0;
    this.find('.tr-map').scrollTop = 0;
    this.focus();
  }
  private start(dim: number, level = this.progress.next(dim)) {
    if (level < 0) level = 0;
    this.dim = dim;
    this.level = level;
    this.root.classList.remove('tr-overview');
    this.musicTime = -1;
    const chapter = TRIAL_CHAPTERS[dim];
    this.root.style.setProperty('--h', String(chapter.hue));
    const id = dim * 3 + level;
    const previous = this.attempts.get(id);
    this.play = previous && !previous.solved ? previous : new Play(createTrial(dim, level));
    this.attempts.set(id, this.play);
    this.puzzle = this.play.puzzle as Trial;
    this.find('.tr-back').textContent = this.inStage ? `← Return to ${dim}D` : '← All trials';
    this.find('.tr-kicker').textContent =
      `${dim}D  ·  ${chapter.name}  ·  ${roman[level]} / III${this.team ? '  ·  Share the three trials' : ''}`;
    this.find('.tr-name').textContent = chapter.stages[level];
    this.find('.tr-goal').textContent = this.puzzle.goal;
    this.board.setAttribute('aria-label', this.puzzle.goal);
    this.width = 0;
    this.lastRevision = -1;
    this.paintSwitches();
    this.buildControls();
    this.sync();
    this.focus();
    this.audio.playPulse(notes[dim], 0.1, 'sine');
  }
  private paintSwitches() {
    const { dim, level } = this;
    if (this.lastRevision === this.progress.revision) return;
    this.lastRevision = this.progress.revision;
    const code = [0, 1, 2].map((i) => lights(this.progress.lit(dim, i))).join('');
    this.find('.tr-levels').innerHTML = TRIAL_CHAPTERS[dim].stages
      .map(
        (title, i) =>
          `<button data-level="${i}" aria-label="Trial ${i + 1} · ${title}${this.progress.lit(dim, i) ? ' · Complete' : ''}" title="${title}" aria-pressed="${i === level}">${code[i]} ${roman[i]}</button>`
      )
      .join('');
    if (this.play.solved) {
      this.buildControls();
      this.status();
    }
  }
  private buildControls() {
    const { dim, play } = this;
    this.root.classList.toggle('tr-solved', play.solved);
    const next = this.progress.next(dim);
    const label =
      next >= 0
        ? 'Next trial'
        : this.inStage
          ? `Return to ${dim}D`
          : this.progress.count === TRIAL_COUNT
            ? 'Hear the song'
            : 'Next dimension';
    const song =
      this.inStage && this.progress.count === TRIAL_COUNT ? '<button data-do="song">♫ Hear Tārā’s song</button>' : '';
    this.find('.tr-controls').innerHTML = play.solved
      ? `<button data-do="reset">Replay</button>${song}<button class="tr-next" data-do="next">${label} →</button>`
      : Object.entries(this.puzzle.controls)
          .map(
            ([k, label]) =>
              `<button data-move="${k}"><kbd>${dim === 4 ? label : arrows[k as Action]}</kbd>${dim === 4 ? 'Step ' + label : label}</button>`
          )
          .join('');
    this.find('.tr-goal').textContent = play.solved ? TRIAL_CHAPTERS[dim].lesson : this.puzzle.goal;
  }
  private sync(message = '') {
    this.prev = this.play.state;
    this.animation = 1;
    this.musicTime = -1;
    this.winTime = 1;
    this.action = undefined;
    this.dirty = true;
    this.status(message);
  }
  private status(message = '') {
    const best = this.progress.record(this.dim, this.level);
    this.find('.tr-count').textContent =
      `${this.play.moves} ${this.play.moves === 1 ? 'move' : 'moves'}${best ? '   ·   Best ' + best : ''}`;
    this.find<HTMLButtonElement>('[data-do="undo"]').disabled = !this.play.moves;
    this.find('.tr-feedback').textContent =
      message ||
      (this.play.solved
        ? (this.progress.next(this.dim) < 0 ? '✦   A note restored   ✦' : '✦   Light gathered   ✦') +
          '   ·   ' +
          this.progress.count +
          ' / ' +
          TRIAL_COUNT +
          ' lights'
        : this.puzzle.status(this.play.state));
  }
  private move(key: Action) {
    if (this.play.solved || !this.play.puzzle.controls[key]) return;
    const previous = this.play.state;
    if (!this.play.act(key)) {
      this.audio.playPulse(122, 0.06, 'triangle');
      this.status(
        this.dim === 7 ? 'That fold is blocked. Try another edge.' : 'No path that way. Try another move or undo.'
      );
      return;
    }
    this.prev = previous;
    this.action = key;
    if (this.puzzle.dim === 8) this.puzzle.move(previous, key, this.landings);
    this.animation = 0;
    this.dirty = true;
    if (this.play.solved) {
      this.progress.complete(this.dim, this.level, this.play.moves);
      this.winTime = 0;
      this.updateLabels();
      this.paintSwitches();
      this.focus();
      this.audio.playLockChime(this.level);
      this.audio.playPulse(notes[this.dim], 0.16);
    } else {
      this.audio.playPulse(notes[this.dim] * { L: 1, R: 1.25, D: 0.75, U: 1.5, P: 2 }[key], 0.085, 'sine');
    }
    this.status();
  }
  private next() {
    const pending = this.progress.next(this.dim);
    if (pending >= 0) {
      this.start(this.dim, pending);
      return;
    }
    if (this.inStage) {
      this.close();
      return;
    }
    for (let i = 1; i <= TRIAL_CHAPTERS.length; i++) {
      const d = (this.dim + i) % TRIAL_CHAPTERS.length;
      if (this.progress.next(d) >= 0) {
        this.start(d);
        return;
      }
    }
    this.map();
    this.command('song');
  }
  private command(cmd: string) {
    switch (cmd) {
      case 'back':
        if (this.inStage || this.dim < 0) this.close();
        else this.map();
        break;
      case 'close':
        this.close();
        break;
      case 'sound':
        this.audio.toggleMute();
        this.updateLabels();
        break;
      case 'song':
        this.musicTime = 0;
        this.note = 0;
        break;
      case 'next':
        this.next();
        break;
      case 'reset':
        this.play.reset();
        this.buildControls();
        this.sync();
        break;
      case 'undo':
        this.play.undo();
        this.buildControls();
        this.sync();
        break;
      case 'hint': {
        const path = route(this.puzzle, this.play.state);
        this.status(
          path?.length
            ? `Nārada suggests “${this.play.puzzle.controls[path[0]]}”. ${path.length === 1 ? 'One move' : path.length + ' moves'} to the light.`
            : 'This path is closed. Undo a move or reset this trial.'
        );
        break;
      }
    }
  }
  private key(e: KeyboardEvent) {
    e.stopPropagation();
    if (e.code === 'Tab' || e.metaKey || e.ctrlKey || e.altKey) return;
    if ((e.code === 'Enter' || e.code === 'Space') && e.target instanceof HTMLButtonElement) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      this.close();
      return;
    }
    if (this.dim < 0) return;
    e.preventDefault();
    if (e.repeat) return;
    const axis: Record<string, Action> = { KeyX: 'L', KeyY: 'R', KeyZ: 'U', KeyW: 'D' };
    const move = (this.dim === 4 ? axis[e.code] : undefined) ?? bindings[e.code];
    if (e.code === 'KeyR') this.command('reset');
    else if (e.code === 'Backspace' || (e.code === 'KeyZ' && this.dim !== 4)) this.command('undo');
    else if (this.play.solved) {
      if (e.code === 'Space' || e.code === 'Enter') this.next();
    } else if (e.code === 'KeyH') this.command('hint');
    else if (move) {
      this.focus();
      this.move(move);
    }
  }

  update(dt: number, calm: boolean) {
    const still = calm || this.reduced.matches;
    const resize = this.root.clientWidth !== this.width || this.root.clientHeight !== this.height;
    if (resize) {
      this.width = this.root.clientWidth;
      this.height = this.root.clientHeight;
      night(this.backdrop, this.dim < 0 ? 222 : TRIAL_CHAPTERS[this.dim].hue);
      this.dirty = true;
    }
    if (this.musicTime >= 0) {
      this.musicTime += dt;
      if (this.musicTime >= this.note * 0.32) {
        if (this.dim < 0)
          this.root.querySelectorAll('.tr-island').forEach((e, i) => e.classList.toggle('singing', i === this.note));
        if (this.note === notes.length) this.musicTime = -1;
        else this.audio.playPulse(notes[this.note++], 0.18, 'triangle');
      }
    }
    if (this.dim < 0) {
      if (resize)
        this.root.querySelectorAll<HTMLCanvasElement>('.tr-island canvas').forEach((canvas, dim) => {
          const q = createTrial(dim, 0);
          drawBoard(canvas, { puzzle: q, pos: q.start, prev: q.start, progress: 1, time: 0, mini: true });
        });
      return;
    }
    if (this.inStage) this.paintSwitches();
    this.time += dt;
    if (!resize && !this.dirty && (still || this.time - this.lastPaint < 1 / 35)) return;
    this.lastPaint = this.time;
    this.animation = still ? 1 : Math.min(1, this.animation + dt * 4.8);
    this.winTime = still ? 1 : Math.min(1, this.winTime + dt);
    this.dirty = this.animation < 1;
    const f = this.animation;
    drawBoard(this.board, {
      puzzle: this.puzzle,
      pos: this.play.state,
      prev: this.prev,
      key: this.action,
      progress: f * f * (3 - 2 * f),
      time: still ? 0 : this.time,
      landings: this.landings,
      winTime: this.winTime,
    });
  }
}
