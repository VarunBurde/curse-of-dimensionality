import { rumble } from '../core/PadInput';

const el = (id: string) => document.getElementById(id)!;
/** The poses, in the order of their keys, as gestures (see Gestures); −1 is to stand easy. */
export const POSES = [-1, 12, 13, 14];
const TITLE = 'Ajita · Curse of Dimensionality';

/** Photo mode: the picture without the game's signs on it, how you stand in it, and the picture once taken. */
export class Lens {
  on = false;
  pose = 0;
  /** A picture is wanted of the frame now being drawn. */
  private wanted = false;
  private shot: Blob | null = null;
  private url = '';

  constructor(private readonly click: () => void) {
    el('lens-take').onclick = () => this.take();
    el('lens-save').onclick = () => this.save();
    el('lens-share').onclick = () => void this.share();
    el('lens-close').onclick = () => this.close();
    document.querySelectorAll<HTMLButtonElement>('#lens-poses button').forEach((b, i) => (b.onclick = () => this.stand(i)));
  }
  /** The gesture held for the picture, or −1. */
  get gesture(): number {
    return this.on ? POSES[this.pose] : -1;
  }
  open(): void {
    this.on = true;
    this.drop();
    this.stand(0);
    el('world').classList.add('posing');
    el('world-lens').classList.remove('hidden');
  }
  close(): void {
    this.on = this.wanted = false;
    this.drop();
    el('world').classList.remove('posing');
    el('world-lens').classList.add('hidden');
  }
  keys(jp: Set<string>): void {
    if (jp.has('KeyU') || jp.has('Backspace') || jp.has('KeyC')) return this.close();
    for (let i = 0; i < POSES.length; i++) if (jp.has('Digit' + (i + 1))) this.stand(i);
    if (jp.has('Space')) this.take();
    else if (jp.has('KeyE') && this.shot) this.save();
  }
  private stand(i: number): void {
    this.pose = i;
    document.querySelectorAll('#lens-poses button').forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
  }
  private take(): void {
    this.wanted = true;
  }
  private drop(): void {
    this.shot = null;
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = '';
    el('lens-shot').classList.add('hidden');
  }
  /** Called when a frame has just been drawn: a WebGL canvas is empty again once the browser has shown it. */
  drawn(canvas: HTMLCanvasElement): void {
    if (!this.wanted) return;
    this.wanted = false;
    const out = document.createElement('canvas'),
      c = out.getContext('2d');
    if (!c) return this.say('This browser cannot make the picture.');
    [out.width, out.height] = [canvas.width, canvas.height];
    c.drawImage(canvas, 0, 0);
    const size = Math.max(13, Math.round(out.height * 0.022));
    c.font = `600 ${size}px "Space Grotesk", sans-serif`;
    c.textAlign = 'right';
    c.shadowColor = '#000a';
    c.shadowBlur = size * 0.5;
    c.fillStyle = '#fff6df';
    c.fillText(TITLE, out.width - size, out.height - size);
    this.click();
    rumble(0.2, 60);
    out.toBlob((b) => {
      if (!b) return this.say('This browser cannot make the picture.');
      if (!this.on) return;
      this.drop();
      this.shot = b;
      (el('lens-picture') as HTMLImageElement).src = this.url = URL.createObjectURL(b);
      el('lens-share').hidden = !navigator.canShare?.({ files: [this.file(b)] });
      el('lens-shot').classList.remove('hidden');
      this.say('Picture taken.');
      // (a captured mouse could not reach the buttons)
      if (document.pointerLockElement) document.exitPointerLock();
    }, 'image/jpeg', 0.92);
  }
  private file(b: Blob): File {
    return new File([b], 'curse-of-dimensionality.jpg', { type: 'image/jpeg' });
  }
  private save(): void {
    if (!this.shot) return;
    Object.assign(document.createElement('a'), { href: this.url, download: 'curse-of-dimensionality.jpg' }).click();
    this.say('Picture saved.');
  }
  private async share(): Promise<void> {
    if (!this.shot) return;
    try {
      await navigator.share({ files: [this.file(this.shot)], title: TITLE });
    } catch (e) {
      // (closing the share sheet is no failure)
      if ((e as Error).name !== 'AbortError') this.say('Could not share it. Save it instead.');
    }
  }
  private say(text: string): void {
    el('lens-said').textContent = text;
  }
}
