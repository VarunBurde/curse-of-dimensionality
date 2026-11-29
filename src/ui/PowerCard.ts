import { POWERS } from '../core/Powers';
import { PowerId } from '../core/types';
import { emblemSvg } from './emblems';

/** "NEW POWER" card (pauses the game like the creature card) and the HUD power chips. */
export class PowerCard {
  private el = document.getElementById('power-card')!;
  private bar = document.getElementById('power-bar')!;
  private queue: PowerId[] = [];
  private lastBar = '';

  constructor(onOk: () => void) {
    document.getElementById('btn-pc-ok')!.addEventListener('click', onOk);
  }

  show(id: PowerId): void {
    if (this.isOpen()) {
      this.queue.push(id);
      return;
    }
    const p = POWERS[id];
    document.getElementById('pc-emblem')!.innerHTML = emblemSvg(p.emblem, 92, p.title);
    document.getElementById('pc-title')!.textContent = p.title;
    document.getElementById('pc-giver')!.textContent = p.giver;
    document.getElementById('pc-what')!.textContent = p.what;
    document.getElementById('pc-key')!.textContent = p.key;
    document.getElementById('pc-why')!.textContent = p.why;
    this.el.classList.remove('hidden');
  }

  isOpen(): boolean {
    return !this.el.classList.contains('hidden');
  }

  close(): void {
    this.el.classList.add('hidden');
    const next = this.queue.shift();
    if (next) this.show(next);
  }

  /** Chips for the powers that work in this stage; `active` lights one up (e.g. while tiny). */
  setBar(ids: PowerId[], active: PowerId[] = []): void {
    const key = ids.join(',') + '|' + active.join(',');
    if (key === this.lastBar) return;
    this.lastBar = key;
    this.bar.classList.toggle('hidden', ids.length === 0);
    this.bar.innerHTML = ids
      .map((id) => {
        const p = POWERS[id];
        return `<div class="power-chip${active.includes(id) ? ' active' : ''}"><kbd>${p.key}</kbd>${p.chip}</div>`;
      })
      .join('');
  }
}
