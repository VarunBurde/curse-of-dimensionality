import type { StorageLike } from '../core/ProgressStore';

const KEY = 'cod.learnedKeys.v1';
/** Presses before a control counts as learned. */
const LEARN_AFTER = 3;

/**
 * On-screen control hints step back once you know them: after a few presses of a key (keyboard, pad
 * or click) every hint for it dims, everywhere and on later visits. CSS keeps touch controls lit.
 */
export class LearnedHints {
  private counts = new Map<string, number>();
  private learned: Set<string>;

  constructor(private store: StorageLike = localStorage) {
    let saved: unknown = [];
    try {
      saved = JSON.parse(store.getItem(KEY) ?? '[]');
    } catch {
      /* a broken save just means nothing learned yet */
    }
    this.learned = new Set(Array.isArray(saved) ? saved.filter((k) => typeof k === 'string') : []);
    for (const code of this.learned) this.mark(code);
    // Keys pressed on a menu or story card, or to hurry a conversation on, are not play (Space there is not yet a leap).
    const playing = (e: KeyboardEvent) =>
      !e.repeat && !(e.target instanceof HTMLInputElement) && !document.querySelector('.overlay:not(.hidden),dialog[open],#world:is(.filming,.replying)');
    window.addEventListener('keydown', (e) => playing(e) && this.press(e.code), true);
    window.addEventListener('pointerdown', (e) => {
      const code = (e.target as Element | null)?.closest?.<HTMLElement>('[data-press]')?.dataset.press;
      if (code) this.press(code);
    }, true);
  }

  press(code: string): void {
    if (this.learned.has(code)) return;
    const n = (this.counts.get(code) ?? 0) + 1;
    this.counts.set(code, n);
    if (n < LEARN_AFTER) return;
    this.learned.add(code);
    this.mark(code);
    try {
      this.store.setItem(KEY, JSON.stringify([...this.learned]));
    } catch {
      /* storage full or blocked: the hint still dims for this visit */
    }
  }

  private mark(code: string): void {
    for (const b of document.querySelectorAll(`[data-press="${CSS.escape(code)}"]`)) b.classList.add('learned');
  }
}
