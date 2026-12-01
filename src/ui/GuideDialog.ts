import { emblemSvg } from './emblems';

const GUIDE_NAME = 'NĀRADA';

export interface GuideOption {
  label: string;
  run: () => void;
}

/**
 * Nārada's dialogue box: a classic adventure-game text box along the bottom of the screen.
 * Text types itself out; SPACE / ENTER / G (or a click) finishes the line, then moves on.
 * It can also show a short menu of questions (↑ ↓ or 1–5 to pick, SPACE to ask, ESC to close).
 *
 * Input comes from the main loop's snapshot (handleKeys) so a key press used here never
 * also reaches the puzzle underneath.
 */
export class GuideDialog {
  private root = document.getElementById('guide-box')!;
  private nameEl = document.getElementById('guide-name')!;
  private textEl = document.getElementById('guide-text')!;
  private moreEl = document.getElementById('guide-more')!;
  private optionsEl = document.getElementById('guide-options')!;
  private chipEl = document.getElementById('guide-chip')!;
  private chipBadgeEl = document.getElementById('guide-chip-badge')!;

  private queue: string[] = [];
  private current = '';
  private shown = 0;
  private onDone: (() => void) | null = null;
  private options: GuideOption[] = [];
  private selected = 0;
  /** Set when the box closes so the closing key press is swallowed by the caller. */
  closedThisFrame = false;

  constructor(
    private onOpenRequest: () => void,
    private onBlip: () => void = () => {}
  ) {
    this.nameEl.textContent = GUIDE_NAME;
    // Nārada is shown only by his veena
    const portrait = this.root.querySelector('.guide-portrait');
    if (portrait) portrait.innerHTML = emblemSvg('veena', 64);
    const chipIcon = this.chipEl.querySelector('.guide-chip-leaf');
    if (chipIcon) chipIcon.outerHTML = emblemSvg('veena', 22);
    this.root.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('.guide-option')) return;
      this.advance();
    });
    this.chipEl.addEventListener('click', () => {
      if (!this.isOpen()) this.onOpenRequest();
    });
  }

  isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  /** Who is speaking: Patra on the island, Nārada in the worlds. */
  setSpeaker(name: string = GUIDE_NAME): void {
    this.nameEl.textContent = name;
  }

  /** Speak one or more lines, then run onDone. */
  say(lines: string[], onDone?: () => void): void {
    this.options = [];
    this.optionsEl.replaceChildren();
    this.queue = [...lines];
    this.onDone = onDone ?? null;
    this.root.classList.remove('hidden');
    this.attention(false);
    this.nextLine();
  }

  /** Set while a choice is being asked: ESC / G can't close it (the story needs an answer). */
  private mustChoose = false;

  /** A question menu. `mustChoose`: no closing it without picking (the world's choices). */
  menu(prompt: string, options: GuideOption[], mustChoose = false): void {
    this.mustChoose = mustChoose;
    this.queue = [];
    this.onDone = null;
    this.root.classList.remove('hidden');
    this.attention(false);
    this.current = prompt;
    this.shown = prompt.length;
    this.textEl.textContent = prompt;
    this.moreEl.classList.add('hidden');
    this.options = options;
    this.selected = 0;
    this.optionsEl.replaceChildren(
      ...options.map((o, i) => {
        const b = document.createElement('button');
        b.className = 'guide-option';
        b.innerHTML = `<span class="guide-opt-num">${i + 1}</span> ${o.label}`;
        b.addEventListener('click', () => this.choose(i));
        b.addEventListener('mouseenter', () => {
          this.selected = i;
          this.paintSelection();
        });
        return b;
      })
    );
    this.paintSelection();
  }

  close(): void {
    if (!this.isOpen()) return;
    this.root.classList.add('hidden');
    this.queue = [];
    this.options = [];
    this.optionsEl.replaceChildren();
    this.closedThisFrame = true;
    const done = this.onDone;
    this.onDone = null;
    done?.();
  }

  /** The "!" on Nārada's chip: he has something to tell you. */
  attention(on: boolean): void {
    this.chipBadgeEl.classList.toggle('hidden', !on);
    this.chipEl.classList.toggle('guide-chip-calling', on);
  }

  setChipVisible(on: boolean): void {
    this.chipEl.classList.toggle('hidden', !on);
  }

  handleKeys(justPressed: Set<string>): void {
    if (!this.isOpen()) return;
    if (this.options.length > 0) {
      if (justPressed.has('ArrowDown') || justPressed.has('KeyS')) this.moveSelection(1);
      if (justPressed.has('ArrowUp') || justPressed.has('KeyW')) this.moveSelection(-1);
      for (let i = 0; i < this.options.length && i < 9; i++) {
        if (justPressed.has(`Digit${i + 1}`)) return this.choose(i);
      }
      if (justPressed.has('Space') || justPressed.has('Enter') || justPressed.has('NumpadEnter')) return this.choose(this.selected);
      if ((justPressed.has('Escape') || justPressed.has('KeyG')) && !this.mustChoose) this.close();
      return;
    }
    if (justPressed.has('Escape')) return this.close();
    if (justPressed.has('Space') || justPressed.has('Enter') || justPressed.has('NumpadEnter') || justPressed.has('KeyG')) {
      this.advance();
    }
  }

  update(dt: number): void {
    if (!this.isOpen() || this.shown >= this.current.length) return;
    const before = Math.floor(this.shown);
    this.shown = Math.min(this.current.length, this.shown + dt * 58);
    const now = Math.floor(this.shown);
    if (now !== before) {
      this.textEl.textContent = this.current.slice(0, now);
      if (now % 4 === 0 && this.current[now - 1] !== ' ') this.onBlip();
    }
    if (this.shown >= this.current.length) this.moreEl.classList.remove('hidden');
  }

  private advance(): void {
    if (this.options.length > 0) return;
    if (this.shown < this.current.length) {
      this.shown = this.current.length;
      this.textEl.textContent = this.current;
      this.moreEl.classList.remove('hidden');
      return;
    }
    if (this.queue.length > 0) this.nextLine();
    else this.close();
  }

  private nextLine(): void {
    this.current = this.queue.shift() ?? '';
    this.shown = 0;
    this.textEl.textContent = '';
    this.moreEl.classList.add('hidden');
  }

  /** Testing: pick menu option i, or finish the lines being said. */
  debugPick(i: number): void {
    if (this.options.length > 0) this.choose(i);
    else {
      this.queue = [];
      this.close();
    }
  }

  private choose(i: number): void {
    const opt = this.options[i];
    if (!opt) return;
    this.options = [];
    this.mustChoose = false;
    this.optionsEl.replaceChildren();
    // The option usually opens a new say(); if it doesn't, close the box.
    this.root.classList.add('hidden');
    opt.run();
    if (!this.isOpen()) this.closedThisFrame = true;
  }

  private moveSelection(step: number): void {
    const n = this.options.length;
    this.selected = (this.selected + step + n) % n;
    this.paintSelection();
  }

  private paintSelection(): void {
    [...this.optionsEl.children].forEach((el, i) => el.classList.toggle('selected', i === this.selected));
  }
}
