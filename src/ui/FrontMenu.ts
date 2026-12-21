/** Ambient sparks live in front of the landscape. Static artwork never gets stretched by motion. */
export class FrontMenu {
  private nav = document.querySelector<HTMLElement>('.front-nav')!;
  private canvas = document.getElementById('embers') as HTMLCanvasElement;
  private ctx = this.canvas.getContext('2d')!;
  private points = Array.from({ length: 112 }, () => ({
    x: Math.random(), y: Math.random(), depth: Math.random() ** 2, phase: Math.random() * 6.28,
  }));
  private last = -1;
  /** UI sound: a tick as the choice moves (`false`), a confirm on pressing (`true`). */
  onSound?: (press: boolean) => void;

  constructor() {
    this.nav.querySelectorAll('button').forEach((button) => {
      button.addEventListener('pointerenter', () => this.select(button));
      button.addEventListener('focus', () => this.select(button));
      button.addEventListener('click', () => this.onSound?.(true));
      const sub = button.dataset.sub;
      if (sub) button.addEventListener('click', () => this.open(sub));
      if (button.classList.contains('front-back')) button.addEventListener('click', () => this.open(null));
    });
    this.reset();
    // Every way out of the title (Continue, any mode) opens on a fade from black, not a hard cut.
    const title = document.getElementById('title-screen')!,
      curtain = document.body.appendChild(document.createElement('div'));
    curtain.id = 'curtain';
    let hidden = title.classList.contains('hidden');
    new MutationObserver(() => {
      const now = title.classList.contains('hidden');
      if (now && !hidden) {
        curtain.classList.remove('on');
        void curtain.offsetWidth;
        curtain.classList.add('on');
      }
      hidden = now;
    }).observe(title, { attributes: true, attributeFilter: ['class'] });
  }

  reset(): void {
    this.open(null, false);
  }

  /** Show one group (`journey`, `battle`) or the top list, choosing the group's opener on the way back. */
  private open(sub: string | null, focus = true): void {
    const from = this.nav.dataset.sub;
    if (sub) this.nav.dataset.sub = sub;
    else delete this.nav.dataset.sub;
    const list = this.shown();
    const pick = (!sub && from && list.find((b) => b.dataset.sub === from)) || list[0];
    if (!pick) return;
    this.select(pick, true);
    if (focus) pick.focus({ preventScroll: true });
  }

  /** Buttons on screen now: not hidden by the game, and in the open level. */
  private shown(): HTMLButtonElement[] {
    return [...this.nav.querySelectorAll<HTMLButtonElement>('button:not(.hidden)')].filter((b) => getComputedStyle(b).display !== 'none');
  }

  private select(button: Element, quiet = false): void {
    if (button.classList.contains('chosen')) return;
    this.nav.querySelector('.chosen')?.classList.remove('chosen');
    button.classList.add('chosen');
    if (!quiet) this.onSound?.(false);
  }

  keys(keys: Set<string>): void {
    if (this.nav.dataset.sub && (keys.has('Escape') || keys.has('Backspace'))) {
      this.open(null);
      keys.clear();
      return;
    }
    const dir = Number(keys.has('ArrowDown') || keys.has('KeyS')) - Number(keys.has('ArrowUp') || keys.has('KeyW')),
      press = keys.has('Enter') || keys.has('NumpadEnter') || keys.has('Space');
    if (!dir && !press) return;
    const list = this.shown();
    let i = Math.max(0, list.findIndex((b) => b.classList.contains('chosen')));
    if (dir) {
      i = (i + dir + list.length) % list.length;
      list[i].focus({ preventScroll: true });
      this.select(list[i]);
    }
    // A slow frame can carry a move and a press together: press what the move reached.
    if (press) list[i].click();
    keys.clear();
  }

  draw(t: number, still: boolean): void {
    const w = window.innerWidth, h = window.innerHeight, c = this.ctx;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.last = -1;
    }
    if (this.last >= 0 && (still || t - this.last < 1 / 36)) return;
    this.last = t;
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#ffdb86';
    c.shadowColor = '#ff7b21';
    c.shadowBlur = 6;
    for (const p of this.points) {
      const y = 1 - (p.y + t * (0.012 + p.depth * 0.035)) % 1;
      const x = (p.x + 0.035 * Math.sin(t * 0.4 + p.phase) + 2 - t * 0.006 % 1) % 1;
      const r = 0.52 + 1.35 * p.depth;
      c.globalAlpha = (0.48 + 0.45 * Math.sin(p.phase + t * 1.3)) * Math.min(1, y * 1.8);
      c.beginPath();
      c.ellipse(w * x, h * y, r * 0.68, r * 1.4, 0.62, 0, 2 * Math.PI);
      c.fill();
    }
  }
}
