import { asDialog } from './Dialog';
import { UPGRADES, type Sadhana } from '../core/Sadhana';

/** Spend puṇya on sādhana: one row per practice, its teacher, its level and the next cost. */
export class SadhanaPanel {
  private root = document.createElement('div');

  constructor(
    private sadhana: Sadhana,
    private earned: () => number,
    private onBuy: () => void
  ) {
    this.root.id = 'sadhana-modal';
    this.root.className = 'overlay hidden';
    asDialog(this.root, 'Sādhana practice');
    this.root.innerHTML = `
      <div class="settings-card">
        <div class="book-head">
          <h2 class="book-title">Sādhana practice</h2>
          <button class="hud-btn sadhana-close"><kbd>Esc</kbd> Close</button>
        </div>
        <p class="sadhana-punya"></p>
        <div class="settings-rows"></div>
      </div>`;
    document.getElementById('app')!.appendChild(this.root);
    this.root.querySelector('.sadhana-close')!.addEventListener('click', () => this.close());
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
    this.root.querySelector<HTMLButtonElement>('.settings-row:not([disabled])')?.focus();
  }

  close(): void {
    this.root.classList.add('hidden');
  }

  private render(): void {
    const earned = this.earned(),
      left = earned - this.sadhana.spent();
    this.root.querySelector('.sadhana-punya')!.textContent =
      `Puṇya ${left} of ${earned} earned. Every chamber, road, climb and guardian you finish earns more. Solo games only: in co-op everyone plays even.`;
    this.root.querySelector('.settings-rows')!.replaceChildren(
      ...UPGRADES.map((u) => {
        const level = this.sadhana.levels[u.id],
          cost = this.sadhana.next(u.id),
          b = document.createElement('button');
        b.className = 'settings-row' + (level ? ' on' : '');
        b.disabled = cost === null || cost > left;
        const value = document.createElement('span'),
          text = document.createElement('span');
        value.className = 'settings-value';
        value.textContent = cost === null ? 'MASTERED' : `${cost} puṇya`;
        text.innerHTML = '<b></b><small></small>';
        text.children[0].textContent = `${u.name} · ${'●'.repeat(level)}${'○'.repeat(u.costs.length - level)}`;
        text.children[1].textContent = `${u.what} Learned from ${u.teacher}.`;
        b.append(value, text);
        b.addEventListener('click', () => {
          if (this.sadhana.buy(u.id, this.earned())) {
            this.onBuy();
            this.render();
            this.root.querySelector<HTMLButtonElement>('.settings-row:not([disabled])')?.focus();
          }
        });
        return b;
      })
    );
  }
}
