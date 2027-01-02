import { rumble } from '../core/PadInput';
import { Camera } from './Reel';

const el = (id: string) => document.getElementById(id)!;
/** The poses, in the order of their keys, as gestures (see Gestures); −1 is to stand easy. */
export const POSES = [-1, 12, 13, 14];
/** Seconds after which filming that was asked for ends by itself. */
const LONGEST = 30;
const TITLE = 'Ajita · Curse of Dimensionality';

/** Photo mode: the picture without the game's signs on it, how you stand in it, and the picture once taken. */
export class Lens {
  on = false;
  pose = 0;
  /** A picture is wanted of the frame now being drawn. */
  private wanted = false;
  private shot: Blob | null = null;
  private url = '';

  /** The last seconds before the photo was asked for, on a computer. A phone films only when asked, to spare its battery. */
  private readonly camera: Camera;
  /** What somebody wants a picture of, shown under it; and what they say to the one just taken. */
  wish: () => string = () => '';
  judge: () => string = () => '';
  private clip: Blob | null = null;
  private filming = 0;
  /** A phone was asked to film, and what it filmed once that has ended by itself. */
  private asked = false;
  private ended: ReturnType<Camera['cut']> = null;
  private always = true;

  constructor(private readonly click: () => void, sound: () => MediaStream | null) {
    this.camera = new Camera(sound);
    el('lens-clip').onclick = () => this.keep();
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
    el('lens-ask').textContent = this.wish();
    el('world').classList.add('posing');
    el('world-lens').classList.remove('hidden');
    void this.develop();
  }
  close(): void {
    this.on = this.wanted = false;
    this.forget();
    this.drop();
    el('world').classList.remove('posing');
    el('world-lens').classList.add('hidden');
  }
  /** The world closes: nothing is filmed any more. */
  end(): void {
    this.close();
    this.stop();
    this.ended = null;
  }
  keys(jp: Set<string>): void {
    if (jp.has('KeyU') || jp.has('Backspace') || jp.has('KeyC')) return this.close();
    for (let i = 0; i < POSES.length; i++) if (jp.has('Digit' + (i + 1))) this.stand(i);
    if (jp.has('Space')) this.take();
    else if (jp.has('KeyV')) this.keep();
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
  drawn(canvas: HTMLCanvasElement, always: boolean): void {
    this.always = always;
    if (always && !this.on) this.camera.drawn(canvas);
    else if (this.asked && !this.on) this.film(canvas);
    if (!this.wanted) return;
    this.wanted = false;
    const word = this.judge();
    if (word) el('lens-ask').textContent = word;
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
      this.say(`Picture taken. ${word}`);
      // (a captured mouse could not reach the buttons)
      if (document.pointerLockElement) document.exitPointerLock();
    }, 'image/jpeg', 0.92);
  }
  private film(canvas: HTMLCanvasElement): void {
    this.camera.drawn(canvas, true);
    const held = this.camera.held;
    if (held < 0) return void this.stop(); // (the browser said it could film, and could not)
    if (held >= LONGEST) this.ended = this.stop();
    const word = this.ended ? 'Your clip is ready' : `Filming ${Math.floor(held)} s · Stop`;
    if (el('world-film-word').textContent !== word) el('world-film-word').textContent = word;
    el('world-film').classList.remove('hidden');
  }
  private stop(): ReturnType<Camera['cut']> {
    this.asked = false;
    el('world-film').classList.add('hidden');
    return this.camera.cut();
  }
  /** The filming ends as photo mode opens, so what is kept is what was just played. */
  private async develop(): Promise<void> {
    this.forget();
    const id = this.filming,
      got = this.ended ?? this.stop();
    this.ended = null;
    el('world-film').classList.add('hidden');
    if (!this.always && this.camera.able) this.offer('Film what I do next');
    if (!got || got.secs < 3) return;
    const blob = await got.blob;
    if (id !== this.filming || !blob.size) return;
    this.clip = blob;
    this.offer(this.always ? `Save the last ${Math.round(got.secs)} seconds` : this.sends ? `Share the clip, ${Math.round(got.secs)} s` : `Save the clip, ${Math.round(got.secs)} s`);
  }
  private offer(word: string): void {
    el('lens-clip-word').textContent = word;
    el('lens-clip').classList.remove('hidden');
  }
  /** On a phone a clip goes straight to the share sheet, which can save it too. */
  private get sends(): boolean {
    return !this.always && !!this.clip && !!navigator.canShare?.({ files: [this.movie(this.clip)] });
  }
  private movie(b: Blob): File {
    return new File([b], `curse-of-dimensionality.${b.type === 'video/mp4' ? 'mp4' : 'webm'}`, { type: b.type });
  }
  private forget(): void {
    this.filming++;
    this.clip = null;
    el('lens-clip').classList.add('hidden');
  }
  private keep(): void {
    if (!this.clip) {
      if (this.always || !this.camera.able) return;
      this.asked = true;
      return this.close();
    }
    const movie = this.movie(this.clip);
    if (this.sends) return void this.send(movie, () => this.offer('Share again'), () => this.download(movie));
    this.download(movie);
  }
  private download(movie: File): void {
    const href = URL.createObjectURL(movie);
    Object.assign(document.createElement('a'), { href, download: movie.name }).click();
    setTimeout(() => URL.revokeObjectURL(href), 60000);
    el('lens-clip-word').textContent = 'Clip saved';
    this.say('Clip saved.');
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
    if (this.shot) await this.send(this.file(this.shot));
  }
  private async send(file: File, sent?: () => void, failed = () => this.say('Could not share it. Save it instead.')): Promise<void> {
    try {
      await navigator.share({ files: [file], title: TITLE });
      sent?.();
    } catch (e) {
      // (closing the share sheet is no failure)
      if ((e as Error).name !== 'AbortError') failed();
    }
  }
  private say(text: string): void {
    el('lens-said').textContent = text;
  }
}
