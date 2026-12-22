import { chapterHeading, LEVELS, levelOf, partsOf, storyInto, type Level } from '../core/Campaign';
import { ProgressStore } from '../core/ProgressStore';
import { SLOTS, type SaveSlots } from '../core/SaveSlots';
import { isEarthUnlocked } from '../earth/EarthUnlock';

interface Hooks {
  /** Carry on with the game being played. */
  onContinue: () => void;
  /** Change to another slot, or start over in one. */
  onSlot: (slot: number, fresh: boolean) => void;
  /** Replay a finished level. */
  onLevel: (level: Level) => void;
}

/** "3 h 05 min" */
export function playTime(seconds: number): string {
  const min = Math.floor(seconds / 60);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, '0')} min`;
}

/** The campaign on one page: three save slots, then every level of the game being played. */
export class CampaignPanel {
  private root = document.createElement('div');

  constructor(
    private slots: SaveSlots,
    private hooks: Hooks
  ) {
    this.root.id = 'campaign-modal';
    this.root.className = 'overlay hidden';
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'campaign-title');
    this.root.innerHTML = `
      <div class="settings-card campaign-card">
        <div class="book-head">
          <div><div class="dimension-badge">CAMPAIGN</div><h2 class="book-title" id="campaign-title">SAVES &amp; LEVELS</h2></div>
          <button class="hud-btn campaign-close">ESC · CLOSE</button>
        </div>
        <div class="slot-row"></div>
        <div class="settings-rows"></div>
      </div>`;
    document.getElementById('app')!.appendChild(this.root);
    this.root.querySelector('.campaign-close')!.addEventListener('click', () => this.close());
    this.root.addEventListener('click', (e) => e.target === this.root && this.close());
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.code !== 'Escape' || !this.isOpen()) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        this.close();
      },
      true
    );
  }

  isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  open(): void {
    this.render();
    this.root.classList.remove('hidden');
    this.root.querySelector<HTMLButtonElement>('.slot.on button')?.focus();
    this.root.querySelector('.level.now')?.scrollIntoView({ block: 'center' });
  }

  close(): void {
    this.root.classList.add('hidden');
  }

  private render(): void {
    const games = this.slots.games(),
      active = this.slots.active;
    this.root.querySelector('.slot-row')!.replaceChildren(...games.map((g, i) => this.slot(i, !!g, i === active)));
    const { level, complete } = this.where(active);
    this.root.querySelector('.settings-rows')!.replaceChildren(
      ...LEVELS.flatMap((l) => {
        const row = this.level(l, complete || l.n < level.n, l.n === level.n);
        if (l.part !== partsOf(l.stage)[0]) return [row];
        const h = document.createElement('div');
        h.className = 'settings-heading';
        h.textContent = chapterHeading(l.stage).chapter;
        return [h, row];
      })
    );
  }

  private where(slot: number): { level: Level; lock: number; seconds: number; complete: boolean } {
    const store = this.slots.view(slot),
      at = new ProgressStore(store, 12).checkpoint();
    return { level: levelOf(at.stage, at.part), lock: at.lock, seconds: at.seconds, complete: isEarthUnlocked(store) };
  }

  private slot(i: number, used: boolean, active: boolean): HTMLElement {
    const box = document.createElement('section');
    box.className = 'slot' + (active ? ' on' : '');
    box.setAttribute('aria-label', `Save slot ${i + 1} of ${SLOTS}`);
    box.innerHTML = '<small></small><b></b><em></em><p></p>';
    const [tag, name, detail, story] = box.children;
    tag.textContent = `Slot ${i + 1}${active ? ' · playing' : ''}`;
    if (used) {
      const { level, lock, seconds, complete } = this.where(i);
      name.textContent = complete && level.n === 1 ? 'Journey complete' : chapterHeading(level.stage).chapter;
      detail.textContent = `Level ${level.n} of ${LEVELS.length}${lock ? ` · puzzle ${lock + 1}` : ''} · ${playTime(seconds)}`;
      story.textContent = storyInto(level.stage, level.part).replace(/^Nārada: /, '');
    } else name.textContent = 'Empty';
    const button = (label: string, run: () => void) => {
      const b = document.createElement('button');
      b.className = 'hud-btn';
      b.textContent = label;
      b.addEventListener('click', run);
      box.append(b);
      return b;
    };
    if (!used) button('New journey', () => this.hooks.onSlot(i, true));
    else {
      button(active ? 'Continue' : 'Load', () => (active ? this.hooks.onContinue() : this.hooks.onSlot(i, false)));
      // Starting over erases the slot, so it asks once more
      const over = button('Start over', () => {
        if (over.dataset.sure) this.hooks.onSlot(i, true);
        else {
          over.dataset.sure = '1';
          over.textContent = 'Erase this save?';
        }
      });
      over.addEventListener('blur', () => {
        delete over.dataset.sure;
        over.textContent = 'Start over';
      });
    }
    return box;
  }

  private level(l: Level, done: boolean, now: boolean): HTMLElement {
    const b = document.createElement('button');
    b.className = 'settings-row level' + (now ? ' now' : done ? ' done' : '');
    b.disabled = !done && !now;
    b.innerHTML = '<span class="settings-value"></span><span><b></b><small></small></span>';
    b.querySelector('.settings-value')!.textContent = String(l.n);
    b.querySelector('b')!.textContent = l.title;
    b.querySelector('small')!.textContent = now ? 'You are here' : done ? 'Finished · play again' : 'Not reached yet';
    b.addEventListener('click', () => (now ? this.hooks.onContinue() : this.hooks.onLevel(l)));
    return b;
  }
}
