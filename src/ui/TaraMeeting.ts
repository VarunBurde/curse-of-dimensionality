import type { AudioHooks } from '../core/types';
import { RHYTHM_WORDS, RhythmTaps, TARA_RHYTHM, playBellTap, playTaraRhythm, setMetTara, taraAt } from '../core/TaraStory';
import { drawTaraScene } from './TaraArt';

/**
 * 3D: meeting Tārā. Ajita has his own human body at last, and his little sister finds him. She
 * teaches him their clapping game (tap SPACE in her rhythm), ties a brass bell on his wrist, and
 * he promises to be back before the mango tree has fruit. SPACE moves on, ESC skips (the bell is
 * still given: the story needs it).
 */

/** 'cheer': a moment to enjoy getting it right (or nearly): extra taps are ignored. */
type Step = 'hello' | 'listen' | 'answer' | 'cheer' | 'bell' | 'promise';

const TEXT: Record<Step, { who: string; line: string; key: string }> = {
  hello: {
    who: 'TĀRĀ, YOUR LITTLE SISTER',
    line: '“Ajita! Wait! You’re going up there, to the other worlds, aren’t you? Then learn our clapping game first, so you never, ever forget me.”',
    key: 'SPACE · LISTEN',
  },
  listen: { who: 'TĀRĀ CLAPS', line: `Listen: ${RHYTHM_WORDS.toLowerCase()}.`, key: 'LISTEN…' },
  answer: { who: 'YOUR TURN', line: `Tap SPACE to clap it back: ${RHYTHM_WORDS.toLowerCase()}.`, key: 'TAP SPACE' },
  cheer: { who: 'TĀRĀ', line: '', key: '' },
  bell: {
    who: 'A GIFT',
    line: 'She ties a little brass bell on your wrist with a red thread. “Ring it whenever you think of me. I’ll hear it. I promise.”',
    key: 'SPACE · NEXT',
  },
  promise: {
    who: 'A PROMISE',
    line: '“Promise you’ll be back before the mango tree has fruit!” You promise. (Mango trees take about five years to fruit. How long can a climb take?)',
    key: 'SPACE · BEGIN',
  },
};

export class TaraMeeting {
  private root: HTMLElement;
  private canvas: HTMLCanvasElement;
  private whoEl: HTMLElement;
  private lineEl: HTMLElement;
  private keyEl: HTMLElement;
  private dotsEl: HTMLElement;
  private step: Step = 'hello';
  private listenStart = 0;
  private taps = new RhythmTaps();
  private tries = 0;
  private tapsThisTry = 0;
  private raf = 0;
  private onDone: () => void = () => {};
  private lastBeat = -1;

  constructor(private audio: AudioHooks) {
    this.root = document.createElement('div');
    this.root.id = 'tara-meeting';
    this.root.className = 'overlay hidden';
    this.root.innerHTML = `
      <div class="tara-card">
        <canvas class="tara-canvas" width="1280" height="720"></canvas>
        <div class="tara-who"></div>
        <p class="tara-line"></p>
        <div class="tara-dots">${TARA_RHYTHM.map(() => '<span></span>').join('')}</div>
        <div class="tara-foot"><span class="tara-key"></span><button class="hud-btn tara-skip"><kbd>Esc</kbd> Skip</button></div>
      </div>`;
    document.getElementById('app')!.appendChild(this.root);
    this.canvas = this.root.querySelector('.tara-canvas')!;
    this.whoEl = this.root.querySelector('.tara-who')!;
    this.lineEl = this.root.querySelector('.tara-line')!;
    this.keyEl = this.root.querySelector('.tara-key')!;
    this.dotsEl = this.root.querySelector('.tara-dots')!;
    this.root.querySelector('.tara-skip')!.addEventListener('click', () => this.finish());
    // Tapping the card works like SPACE (phones)
    this.root.querySelector('.tara-card')!.addEventListener('pointerdown', (e) => {
      if ((e.target as HTMLElement).closest('.tara-skip')) return;
      this.press(performance.now() / 1000);
    });
  }

  isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  open(onDone: () => void): void {
    this.onDone = onDone;
    this.step = 'hello';
    this.tries = 0;
    this.taps.clear();
    this.root.classList.remove('hidden');
    this.render();
    cancelAnimationFrame(this.raf);
    const loop = () => {
      this.draw();
      if (this.isOpen()) this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  /** Keys from the game loop while open. */
  handleKeys(justPressed: Set<string>): void {
    if (justPressed.has('Escape')) {
      this.finish();
      return;
    }
    if (justPressed.has('Space') || justPressed.has('Enter')) this.press(performance.now() / 1000);
  }

  private press(now: number): void {
    if (this.step === 'hello') {
      this.go('listen');
    } else if (this.step === 'answer') {
      playBellTap(this.audio, 1318);
      this.tapsThisTry += 1;
      this.flashDot(Math.min(TARA_RHYTHM.length - 1, this.tapsThisTry - 1), 'you');
      if (this.taps.tap(now)) {
        this.cheer('“Yes! Exactly like that!” Tārā laughs and claps it back.');
        playTaraRhythm(this.audio, 0.4);
      } else if (this.tapsThisTry >= TARA_RHYTHM.length) {
        this.tries += 1;
        this.tapsThisTry = 0;
        window.setTimeout(() => this.clearDots(), 400);
        if (this.tries >= 3) {
          this.cheer('“Almost! You’ll get it on the way. Just remember: clap · clap-clap · pause · clap.”');
        } else {
          this.lineEl.textContent = `Not quite. Listen to the gaps: ${RHYTHM_WORDS.toLowerCase()}. Try again!`;
        }
      }
    } else if (this.step === 'bell') {
      this.go('promise');
    } else if (this.step === 'promise') {
      this.finish();
    }
  }

  /** Show a line for a moment (taps ignored), then the bell. */
  private cheer(line: string): void {
    this.step = 'cheer';
    this.render();
    this.lineEl.textContent = line;
    window.setTimeout(() => {
      if (this.step === 'cheer') this.go('bell');
    }, 2600);
  }

  private go(step: Step): void {
    this.step = step;
    this.render();
    if (step === 'listen') {
      // She claps it twice, then it's your turn
      this.listenStart = performance.now() / 1000 + 0.5;
      this.lastBeat = -1;
      playTaraRhythm(this.audio, 0.5);
      playTaraRhythm(this.audio, 2.9);
      window.setTimeout(() => {
        if (this.step === 'listen') this.go('answer');
      }, 5000);
    } else if (step === 'answer') {
      this.taps.clear();
      this.tapsThisTry = 0;
      this.clearDots();
    }
  }

  private render(): void {
    const t = TEXT[this.step];
    this.whoEl.textContent = t.who;
    // (under a thumb there is no space bar: the whole card is the button)
    const thumb = (s: string) => (document.body.classList.contains('touch') ? s.replace('Tap SPACE', 'Tap her picture').replace('SPACE ·', 'TAP ·').replace('TAP SPACE', 'TAP') : s);
    this.lineEl.textContent = thumb(t.line);
    this.keyEl.textContent = thumb(t.key);
    this.dotsEl.classList.toggle('hidden', this.step !== 'listen' && this.step !== 'answer');
  }

  private clearDots(): void {
    this.dotsEl.querySelectorAll('span').forEach((d) => d.classList.remove('on', 'you'));
  }

  private flashDot(i: number, kind: 'on' | 'you'): void {
    const d = this.dotsEl.querySelectorAll('span')[i];
    d?.classList.add(kind);
  }

  private draw(): void {
    const c = this.canvas.getContext('2d')!;
    const now = performance.now() / 1000;
    const m = taraAt(3)!;
    const ringing = this.step === 'bell' || this.step === 'promise';
    drawTaraScene(c, this.canvas.width, this.canvas.height, m, { withAjita: true, t: now, ringing, mood: ringing ? 'happy' : undefined });
    if (this.step === 'listen') {
      // Light the dots in time with her claps (twice)
      const tt = now - this.listenStart;
      const rep = tt > 2.4 ? tt - 2.4 : tt;
      let beat = -1;
      TARA_RHYTHM.forEach((b, i) => {
        if (rep >= b) beat = i;
      });
      if (beat !== this.lastBeat) {
        if (beat === 0) this.clearDots();
        if (beat >= 0) this.flashDot(beat, 'on');
        this.lastBeat = beat;
      }
    }
  }

  private finish(): void {
    if (!this.isOpen()) return;
    setMetTara();
    this.root.classList.add('hidden');
    cancelAnimationFrame(this.raf);
    this.onDone();
  }
}
