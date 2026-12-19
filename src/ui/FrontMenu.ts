/** Ambient sparks live in front of the landscape. Static artwork never gets stretched by motion. */
export class FrontMenu {
  private nav = document.querySelector('.front-nav')!;
  private canvas = document.getElementById('embers') as HTMLCanvasElement;
  private ctx = this.canvas.getContext('2d')!;
  private points = Array.from({ length: 112 }, () => ({
    x: Math.random(), y: Math.random(), depth: Math.random() ** 2, phase: Math.random() * 6.28,
  }));
  private last = -1;

  constructor() {
    this.nav.querySelectorAll('button').forEach((button) => {
      button.addEventListener('pointerenter', () => this.select(button));
      button.addEventListener('focus', () => this.select(button));
    });
    this.reset();
  }

  reset(): void {
    this.select(this.nav.querySelector('button:not(.hidden)')!);
  }

  private select(button: Element): void {
    this.nav.querySelector('.chosen')?.classList.remove('chosen');
    button.classList.add('chosen');
  }

  keys(keys: Set<string>): void {
    const dir = Number(keys.has('ArrowDown') || keys.has('KeyS')) - Number(keys.has('ArrowUp') || keys.has('KeyW'));
    if (!dir && !keys.has('Enter') && !keys.has('NumpadEnter') && !keys.has('Space')) return;
    const list = [...this.nav.querySelectorAll<HTMLButtonElement>('button:not(.hidden)')];
    const i = Math.max(0, list.findIndex((b) => b.classList.contains('chosen')));
    if (dir) list[(i + dir + list.length) % list.length].focus({ preventScroll: true });
    else list[i].click();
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
