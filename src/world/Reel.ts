/** One recording under way. */
export interface Take {
  stop(): Promise<Blob>;
  drop(): void;
}
/** Seconds that are always kept, once so many have been played. */
export const KEEP = 15;

/**
 * The last seconds of play, ready before anybody asks for them. A recording cannot lose its beginning, so two run, one
 * begun `KEEP` seconds after the other: the older always holds between one and two times `KEEP`.
 */
export class Reel {
  private takes: { from: number; take: Take }[] = [];
  constructor(private readonly begin: () => Take | null) {}
  /** Seconds the longest one holds so far; −1 while nothing is filmed. */
  held(now: number): number {
    return this.takes.length ? now - this.takes[0].from : -1;
  }
  /** `once`: a single recording from here on, for as long as it is wanted. */
  roll(now: number, once = false): void {
    const last = this.takes[this.takes.length - 1];
    if (last && (once || now - last.from < KEEP)) return;
    if (this.takes.length > 1) this.takes.shift()!.take.drop();
    const take = this.begin();
    if (take) this.takes.push({ from: now, take });
  }
  /** Ends it here: the longest one, and how many seconds it holds. */
  cut(now: number): { secs: number; blob: Promise<Blob> } | null {
    const [old, young] = this.takes.splice(0);
    young?.take.drop();
    return old ? { secs: now - old.from, blob: old.take.stop() } : null;
  }
}

/** What friends' phones and the video apps open comes first. */
const TYPES = ['video/mp4;codecs=avc1.4d401f,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'];
const W = 1280,
  H = 720,
  FRAME = 1 / 30;

/** Films the game's picture, without the signs on it, at a steady size whatever the screen's is. Nothing leaves the computer. */
export class Camera {
  private readonly canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  private readonly pen = this.canvas.getContext('2d', { alpha: false });
  private readonly type = typeof MediaRecorder === 'undefined' ? undefined : TYPES.find((t) => MediaRecorder.isTypeSupported(t));
  private stream: MediaStream | null = null;
  private last = 0;
  private readonly reel = new Reel(() => this.begin());
  constructor(private readonly sound: () => MediaStream | null) {}

  /** Just after a frame is drawn: a WebGL canvas is empty again once the browser has shown it. */
  drawn(from: HTMLCanvasElement, once = false): void {
    const now = performance.now() / 1000;
    if (!this.type || !this.pen || now - this.last < FRAME * 0.9) return;
    this.last = now;
    const k = Math.min(from.width / W, from.height / H);
    this.pen.drawImage(from, (from.width - W * k) / 2, (from.height - H * k) / 2, W * k, H * k, 0, 0, W, H);
    this.reel.roll(now, once);
  }
  /** Whether this browser can film at all. */
  get able(): boolean {
    return !!this.type && !!this.pen;
  }
  get held(): number {
    return this.reel.held(performance.now() / 1000);
  }
  cut(): { secs: number; blob: Promise<Blob> } | null {
    const got = this.reel.cut(performance.now() / 1000);
    this.stream?.getVideoTracks().forEach((t) => t.stop());
    this.stream = null;
    return got;
  }
  private begin(): Take | null {
    try {
      this.stream ??= new MediaStream([...this.canvas.captureStream(30).getVideoTracks(), ...(this.sound()?.getAudioTracks() ?? [])]);
      const rec = new MediaRecorder(this.stream, { mimeType: this.type, videoBitsPerSecond: 6e6 }),
        parts: Blob[] = [];
      let live = true;
      const over = new Promise<Blob>((done) => (rec.onstop = () => done(new Blob(live ? parts : [], { type: this.type!.split(';')[0] }))));
      rec.ondataavailable = (e) => live && parts.push(e.data);
      const end = () => rec.state !== 'inactive' && rec.stop();
      rec.start();
      return {
        stop: () => (end(), over),
        drop: () => {
          live = false;
          parts.length = 0;
          end();
        },
      };
    } catch {
      return null; // (this browser will not film: play goes on)
    }
  }
}
