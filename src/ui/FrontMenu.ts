/** Wait for a few smooth frames in a row (at most 2.5 s), then run `then`. */
function settle(then: () => void): void {
  const start = performance.now();
  let last = start,
    calm = 0;
  const frame = (now: number) => {
    calm = now - last < 50 ? calm + 1 : 0;
    last = now;
    if (calm >= 4 || now - start > 2500) then();
    else requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** Title buttons that build a world (the rest only open a panel). */
const BUILDS = new Set(['btn-dare', 'btn-continue', 'btn-story', 'btn-world', 'btn-begin', 'btn-earth', 'btn-temple', 'btn-duel', 'btn-expedition']);

/** Ambient sparks live in front of the landscape. Static artwork never gets stretched by motion. */
export class FrontMenu {
  private nav = document.querySelector<HTMLElement>('.front-nav')!;
  private canvas = document.getElementById('embers') as HTMLCanvasElement;
  private ctx = this.canvas.getContext('2d')!;
  private points = Array.from({ length: 112 }, () => ({
    x: Math.random(), y: Math.random(), depth: Math.random() ** 2, phase: Math.random() * 6.28,
  }));
  private last = -1;
  /** True while a held-back click is sent on to its button. */
  private passing = false;
  /** UI sound: a tick as the choice moves (`false`), a confirm on pressing (`true`). */
  onSound?: (press: boolean) => void;

  constructor() {
    this.nav.querySelectorAll('button').forEach((button) => {
      button.addEventListener('pointerenter', () => this.select(button));
      button.addEventListener('focus', () => this.select(button));
      button.addEventListener('click', () => !this.passing && this.onSound?.(true));
      const sub = button.dataset.sub;
      if (sub) button.addEventListener('click', () => this.open(sub));
      if (button.classList.contains('front-back')) button.addEventListener('click', () => this.open(null));
    });
    this.reset();
    // Every way out of the title (Continue, any mode) opens on a fade from black, not a hard cut.
    const title = document.getElementById('title-screen')!,
      curtain = document.body.appendChild(document.createElement('div'));
    curtain.id = 'curtain';
    curtain.setAttribute('role', 'status');
    let hidden = title.classList.contains('hidden');
    new MutationObserver(() => {
      const now = title.classList.contains('hidden');
      if (now && !hidden) {
        const reveal = () => {
          curtain.textContent = '';
          curtain.classList.remove('on', 'cover');
          void curtain.offsetWidth;
          curtain.classList.add('on');
        };
        // Behind black already: hold it until the new world draws smoothly (models, shaders), then fade in.
        if (curtain.classList.contains('cover')) settle(reveal);
        else reveal();
      }
      hidden = now;
    }).observe(title, { attributes: true, attributeFilter: ['class'] });
    // Fade out, then load, then fade in: a button that builds a world first goes to black, so the
    // build's stall happens behind it instead of freezing the menu.
    this.nav.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLButtonElement>('button');
      if (this.passing || !b || !BUILDS.has(b.id) || this.nav.closest('.hidden')) return;
      e.stopImmediatePropagation();
      if (curtain.classList.contains('cover')) return; // already on its way
      this.onSound?.(true);
      curtain.classList.remove('on');
      curtain.classList.add('cover');
      // The open world takes the longest: say so on the button, then on the black.
      const word = b.id === 'btn-world' ? b.querySelector('small') : null,
        was = word?.textContent ?? '';
      if (word) word.textContent = curtain.textContent = 'Opening…';
      b.disabled = true;
      const go = () => {
        // One more frame so the black is on screen before the build blocks the page.
        requestAnimationFrame(() => requestAnimationFrame(() => {
          b.disabled = false; // (a disabled button takes no click)
          this.passing = true;
          b.click();
          this.passing = false;
          if (word) word.textContent = was;
          // If nothing took the title away (a refusal, an error), lift the black again.
          setTimeout(() => {
            if (title.classList.contains('hidden')) return;
            curtain.textContent = '';
            curtain.classList.remove('cover');
          }, 1500);
        }));
      };
      if (getComputedStyle(curtain).animationName === 'none') go();
      else curtain.addEventListener('animationend', go, { once: true });
    }, true);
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
