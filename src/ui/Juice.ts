/**
 * Screen-space game feel: a soft fade between worlds, a "stage clear" banner with a burst of
 * light, and a card for each siddhi gained. Pure DOM + CSS animations (nothing per frame),
 * and all of it toned down by Settings → calm visuals / the OS "reduce motion" setting (CSS).
 */
export class Juice {
  private curtain = this.make('juice-curtain');
  private flash = this.make('juice-flash');
  private banner = this.make('juice-banner');
  private siddhi = this.make('juice-siddhi');
  private bannerTimer = 0;
  private siddhiTimer = 0;

  private make(cls: string): HTMLDivElement {
    const el = document.createElement('div');
    el.className = cls;
    el.setAttribute('aria-hidden', 'true');
    document.getElementById('app')!.appendChild(el);
    return el;
  }

  /** Restart a CSS animation class on an element (works even mid-animation). */
  private replay(el: HTMLElement, cls: string): void {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  /** The world just changed: fade in from a dark wash tinted with the new world's colour. */
  dip(tint = '#05060c'): void {
    this.curtain.style.setProperty('--tint', tint);
    this.replay(this.curtain, 'on');
  }

  /** A puzzle solved: a ring of light from the middle and a banner that says how far along you are. */
  stageClear(done: number, total: number, solved: string, next: string | null, accent: string): void {
    this.flash.style.setProperty('--accent', accent);
    this.replay(this.flash, 'on');
    const pips = Array.from({ length: total }, (_, i) => `<i class="${i < done ? 'got' : ''}${i === done - 1 ? ' now' : ''}"></i>`).join('');
    this.banner.style.setProperty('--accent', accent);
    this.banner.innerHTML = `
      <div class="jb-kicker">STAGE ${done} OF ${total} · CLEAR</div>
      <div class="jb-title"></div>
      <div class="jb-pips">${pips}</div>
      ${next ? `<div class="jb-next">NEXT · <span></span></div>` : ''}`;
    // Titles come from game data: set as text, never as HTML
    (this.banner.querySelector('.jb-title') as HTMLElement).textContent = solved;
    const nextEl = this.banner.querySelector('.jb-next span');
    if (nextEl && next) nextEl.textContent = next;
    this.replay(this.banner, 'on');
    window.clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => this.banner.classList.remove('on'), 3200);
  }

  /** A siddhi (a power earned by finishing a stage) slides in on the right. */
  siddhiGained(name: string, gloss: string, extra: number): void {
    this.siddhi.innerHTML = `<div class="js-glyph">✦</div><div><div class="js-kicker">SIDDHI GAINED${extra > 0 ? ` · +${extra} MORE` : ''}</div><div class="js-name"></div><div class="js-gloss"></div></div>`;
    (this.siddhi.querySelector('.js-name') as HTMLElement).textContent = name;
    (this.siddhi.querySelector('.js-gloss') as HTMLElement).textContent = gloss;
    this.replay(this.siddhi, 'on');
    window.clearTimeout(this.siddhiTimer);
    this.siddhiTimer = window.setTimeout(() => this.siddhi.classList.remove('on'), 4600);
  }

  /** Leaving a stage mid-celebration: clear anything still on screen. */
  clear(): void {
    for (const el of [this.banner, this.flash, this.siddhi]) el.classList.remove('on');
  }
}
