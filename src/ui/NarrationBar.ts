import type { Voices } from '../audio/Voices';
import { recordedScene, type SceneReader } from './Cutscene';
import { emblemSvg } from './emblems';

export interface NarrationEntry {
  stage: number;
  dimTag: string;
  text: string;
}

/**
 * Nārada's running narration: lines appear one after another in a small panel under the goal
 * card while you keep playing (nothing is blocked). Every line is kept, by stage, so the Story
 * Book can show "the story so far" at any time.
 */
const LOG_KEY = 'curse-of-dimensionality.story-log.v1';
const VOICE_KEY = 'curse-of-dimensionality.read-aloud.v1';

const LOG_MAX = 400;

function loadLog(): NarrationEntry[] {
  try {
    const raw = window.localStorage.getItem(LOG_KEY);
    const v = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(v)
      ? v.filter((e): e is NarrationEntry => !!e && typeof e.text === 'string' && typeof e.dimTag === 'string' && typeof e.stage === 'number')
      : [];
  } catch {
    return [];
  }
}

export class NarrationBar implements SceneReader {
  private root: HTMLElement;
  private textEl: HTMLElement;
  private countEl: HTMLElement;
  private queue: string[] = [];
  private current = '';
  private shown = 0;
  private timer = 0;
  /** Kept in the browser, so "the story so far" survives closing the tab (until a new journey). */
  private readonly log: NarrationEntry[] = loadLog();
  private saveTimer = 0;
  private stage = 0;
  private dimTag = '0D';
  private held = false;
  private voiceBtn: HTMLElement;
  private voiceOn = false;
  private following?: string;
  /** The game's own mute (N / AUDIO button) also silences the voice. */
  muted = () => false;
  /** Read-aloud was switched on/off from the panel's own button (Settings keeps the choice). */
  onVoiceChange: (on: boolean) => void = () => {};

  constructor(parent: HTMLElement, private voice: Voices) {
    this.root = document.createElement('div');
    this.root.className = 'narration hidden';
    this.root.innerHTML = `
      <div class="narration-head"><span class="narration-emblem">${emblemSvg('veena', 22)}</span>
        <span class="narration-name">NĀRADA</span><span class="narration-count"></span>
        <button class="narration-voice" type="button" title="Read Nārada's words aloud">
          <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <path d="M2 7h3l5-4v14l-5-4H2z"/><path class="sound-waves" d="M13 7q3 3 0 6M16 4q5 6 0 12"/>
          </svg> Read aloud
        </button>
        <span class="narration-book"><span class="keycap">B</span> STORY BOOK</span></div>
      <div class="narration-text"></div>`;
    this.textEl = this.root.querySelector('.narration-text')!;
    this.countEl = this.root.querySelector('.narration-count')!;
    this.root.addEventListener('click', () => this.skip());
    this.voiceBtn = this.root.querySelector('.narration-voice')!;
    try {
      this.voiceOn = window.localStorage.getItem(VOICE_KEY) === '1';
    } catch {
      this.voiceOn = false;
    }
    this.paintVoice();
    this.voiceBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setVoice(!this.voiceOn);
      this.onVoiceChange(this.voiceOn);
    });
    parent.appendChild(this.root);
  }

  setStage(stage: number, dimTag: string): void {
    this.stopSpeaking();
    this.stage = stage;
    this.dimTag = dimTag;
    this.queue = [];
    this.current = '';
    this.timer = 0;
    this.root.classList.add('hidden');
  }

  /** While a card, the book or a dialogue is open, lines wait (so nobody misses them). */
  setHeld(on: boolean): void {
    if (on === this.held) return;
    this.held = on;
    if (!on && !this.current && this.queue.length) this.next();
  }

  /** Queue lines (each also goes into the story log). */
  say(lines: string[]): void {
    for (const raw of lines) {
      const text = raw.trim();
      if (!text) continue;
      this.queue.push(text);
      this.record(text);
    }
    if (!this.current && !this.held) this.next();
  }

  /** Lines that must come before anything already waiting. */
  prepend(lines: string[]): void {
    const clean = lines.map((l) => l.trim()).filter(Boolean);
    for (const text of clean) this.record(text);
    this.queue.unshift(...clean);
    if (!this.current && !this.held) this.next();
  }

  /** Something new just happened: drop the lines still waiting (they stay in the log) and say these now. */
  interrupt(lines: string[]): void {
    this.stopSpeaking();
    this.queue = [];
    this.current = '';
    this.say(lines);
  }

  /** Log a line without showing it (e.g. what was said on a card). */
  remember(text: string): void {
    this.record(text);
  }

  getLog(): readonly NarrationEntry[] {
    return this.log;
  }

  /** A brand-new journey: the story starts again. */
  clearLog(): void {
    this.log.length = 0;
    this.save();
  }

  /** Whether what is said now belongs in the story: the scene behind the title does not. */
  keeps = (): boolean => true;
  private record(text: string): void {
    if (!this.keeps()) return;
    // Don't write the same line twice in a row (e.g. a card shown again)
    const last = this.log[this.log.length - 1];
    if (last && last.text === text && last.stage === this.stage) return;
    this.log.push({ stage: this.stage, dimTag: this.dimTag, text });
    if (this.log.length > LOG_MAX) this.log.splice(0, this.log.length - LOG_MAX);
    window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => this.save(), 400);
  }

  private save(): void {
    try {
      window.localStorage.setItem(LOG_KEY, JSON.stringify(this.log));
    } catch {
      // storage unavailable: the story just isn't kept
    }
  }

  clear(): void {
    this.stopSpeaking();
    this.queue = [];
    this.current = '';
    this.root.classList.add('hidden');
  }

  /**
   * Drop the lines still waiting AND take them out of the story log: they were for a world that is
   * no longer there (e.g. the stage was rebuilt in the other form while its card was open).
   */
  discardQueued(): void {
    for (const text of this.queue) {
      for (let i = this.log.length - 1; i >= 0; i--) {
        if (this.log[i].text === text) {
          this.log.splice(i, 1);
          break;
        }
      }
    }
    this.save();
    this.clear();
  }

  update(dt: number): void {
    this.voice.update(dt);
    if (this.following && !this.speaking) this.readScene(this.following);
    if (!this.current || this.held) return;
    if (this.shown < this.current.length) {
      const before = Math.floor(this.shown);
      this.shown = Math.min(this.current.length, this.shown + dt * 52);
      const now = Math.floor(this.shown);
      if (now !== before) {
        this.textEl.textContent = this.current.slice(0, now);
      }
      return;
    }
    this.timer -= dt;
    if (this.timer <= 0 && !this.voice.left) this.next();
  }

  /** Read aloud on or off (from Settings, or the panel's button). */
  setVoice(on: boolean): void {
    if (on === this.voiceOn) {
      this.paintVoice();
      return;
    }
    this.voiceOn = on;
    try {
      window.localStorage.setItem(VOICE_KEY, on ? '1' : '0');
    } catch {
      // not kept
    }
    this.paintVoice();
    if (on && this.current) this.speak(this.current);
    else this.stopSpeaking();
  }

  private paintVoice(): void {
    this.voiceBtn.setAttribute('aria-pressed', String(this.voiceOn));
    this.voiceBtn.classList.toggle('on', this.voiceOn);
  }

  private speak(text: string): void {
    if (!this.muted()) void this.voice.say('Nārada', text);
  }

  get speaking(): boolean {
    return this.voice.left > 0;
  }

  /** A card or cutscene owns its text and timing, but shares Read Aloud. */
  readScene(line: string, following?: string): void {
    this.stopSpeaking();
    if (!this.voiceOn || this.muted()) return;
    const part = recordedScene(line);
    if (!part) return;
    this.following = following;
    void this.voice.say(...part);
  }

  stopSpeaking(): void {
    this.following = undefined;
    this.voice.hush();
  }

  private skip(): void {
    if (this.shown < this.current.length) {
      this.shown = this.current.length;
      this.textEl.textContent = this.current;
    } else this.next();
  }

  private next(): void {
    this.stopSpeaking();
    const line = this.queue.shift();
    if (!line) {
      this.current = '';
      this.root.classList.add('narration-out');
      window.setTimeout(() => {
        if (!this.current) this.root.classList.add('hidden');
      }, 400);
      return;
    }
    this.current = line;
    this.shown = 0;
    // Time to read it: about 17 characters a second, at least 3.5 seconds
    this.timer = Math.max(3.5, line.length / 17 + 1.2);
    if (this.voiceOn) this.speak(line);
    this.textEl.textContent = '';
    this.countEl.textContent = this.queue.length > 0 ? `+${this.queue.length}` : '';
    this.root.classList.remove('hidden', 'narration-out');
    this.root.classList.remove('narration-new');
    void this.root.offsetWidth;
    this.root.classList.add('narration-new');
  }
}
