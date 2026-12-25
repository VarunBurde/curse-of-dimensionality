import { clickOnly } from './TouchControls';
import { AudioEngine } from '../audio/AudioEngine';
import { KEEPSAKES, LAST_LETTER, KeepsakeStore, StarSculpture } from '../core/Keepsakes';
import { getBrowserStorage } from '../core/ProgressStore';
import type { InputState } from '../core/types';
import type { Vector3 } from 'three';

/** A personal, optional puzzle. In a room friends can keep playing during a letter. */
export class Letters {
  private root = document.createElement('dialog');
  private cv: HTMLCanvasElement;
  private c: CanvasRenderingContext2D;
  private model!: StarSculpture;
  private store = new KeepsakeStore(getBrowserStorage());
  private drag: { x: number; y: number; id: number } | null = null;
  private held = '';
  private revealed = false;
  private guidance = false;
  private feedback = -1;
  private time = 0;
  private dirty = false;

  constructor(private audio: AudioEngine, private onClose: () => void) {
    this.root.className = 'letters';
    this.root.setAttribute('aria-labelledby', 'letter-title');
    this.root.innerHTML = `
      <header><span class="overline" id="letter-count"></span>
        <button class="text-action" id="letter-close">Back <kbd>Esc</kbd></button></header>
      <div class="letter-scene">
        <section>
          <div id="letter-place" class="overline"></div>
          <h2 id="letter-title"></h2>
          <p id="letter-copy" aria-live="polite"></p>
          <div id="letter-guide">
            <div class="letter-meter"><i></i></div>
            <div class="letter-reading"><span id="letter-match"></span>
              <button class="text-action" id="letter-hint">Hint <kbd>H</kbd></button></div>
            <div class="letter-keys">
              <button data-key="ArrowLeft" aria-label="Turn left">←</button>
              <button data-key="ArrowRight" aria-label="Turn right">→</button>
              <button data-key="ArrowUp" aria-label="Turn up">↑</button>
              <button data-key="ArrowDown" aria-label="Turn down">↓</button>
              <button data-key="KeyQ" aria-label="Twist left">↶ Q</button>
              <button data-key="KeyE" aria-label="Twist right">↷ E</button>
            </div>
          </div>
          <div id="letter-reward">
            <p id="last-letter"></p>
            <button id="letter-return" class="gold-action">Return</button>
            <button id="letter-retry" class="text-action">Play again</button>
          </div>
        </section>
        <canvas aria-label="Turn the gold stars onto the blue outline" role="img"></canvas>
      </div>`;
    document.getElementById('app')!.appendChild(this.root);
    this.cv = this.root.querySelector('canvas')!;
    this.c = this.cv.getContext('2d')!;
    this.el('#letter-close').onclick = this.el('#letter-return').onclick = () => this.close();
    this.el('#letter-retry').onclick = () => this.start(this.model.stage, true);
    this.el('#letter-hint').onclick = () => this.hint();
    // Handle Escape in the frame loop. The native cancel event must
    // not close both the letter and the chapter selector beneath it.
    this.root.onkeydown = (e) => { if (e.key === 'Escape') e.preventDefault(); };
    this.root.oncancel = (event) => { event.preventDefault(); this.close(); };
    this.cv.onpointerdown = (e) => {
      this.drag = { x: e.clientX, y: e.clientY, id: e.pointerId };
      this.cv.setPointerCapture(e.pointerId);
    };
    this.cv.onpointermove = (e) => {
      const d = this.drag;
      if (!d || d.id !== e.pointerId || this.revealed) return;
      const speed = 3.4 / Math.max(1, this.cv.clientWidth);
      this.change((e.clientX - d.x) * speed, (e.clientY - d.y) * speed, 0);
      d.x = e.clientX;
      d.y = e.clientY;
    };
    this.cv.onlostpointercapture = (e) => { if (this.drag?.id === e.pointerId) this.drag = null; };
    for (const b of this.root.querySelectorAll<HTMLButtonElement>('[data-key]')) {
      b.onpointerdown = (e) => {
        b.setPointerCapture(e.pointerId);
        this.held = b.dataset.key!;
        this.nudge(this.held, .062);
      };
      b.onlostpointercapture = () => { this.held = ''; };
      b.onclick = (e) => { if (clickOnly(e)) this.nudge(b.dataset.key!, .073); };
    }
  }

  private el(selector: string): HTMLElement { return this.root.querySelector<HTMLElement>(selector)!; }
  isOpen(): boolean { return this.root.open; }

  refresh(stage: number): void {
    const label = this.store.has(stage) ? 'Read letter' : 'Find letter';
    document.getElementById('btn-letter')!.textContent = `${label}  ·  ${this.store.count}/${KEEPSAKES.length}`;
    document.getElementById('pause-letter')!.textContent = `${label} from home`;
    document.getElementById('hud-letter')!.classList.toggle('found', this.store.has(stage));
  }

  open(stage: number): void {
    if (this.root.open) return;
    this.audio.unlock();
    this.root.showModal();
    this.start(stage, false);
  }

  close(): void {
    if (!this.root.open) return;
    this.held = '';
    this.drag = null;
    this.root.close();
    this.refresh(this.model.stage);
    this.onClose();
  }

  private start(stage: number, replay: boolean): void {
    this.model = new StarSculpture(stage);
    this.el('#letter-title').textContent = KEEPSAKES[stage].name;
    this.el('#letter-place').textContent = `${stage}D   ·   A letter from home`;
    this.el('#letter-count').textContent = `Letters   ${this.store.count} / ${KEEPSAKES.length}`;
    this.el('#letter-copy').textContent = 'Turn the gold stars until their shadow fits the blue drawing. ' +
      (stage < 3 ? 'Drag sideways or use ← and →.' : stage < 9 ? 'Drag in any direction or use the arrows.' : 'Drag to turn. Twist with Q and E.');
    for (const b of this.root.querySelectorAll<HTMLButtonElement>('[data-key]')) {
      const key = b.dataset.key!;
      b.hidden = (stage < 9 && key.startsWith('Key')) || (stage < 3 && (key === 'ArrowUp' || key === 'ArrowDown'));
    }
    this.feedback = -1;
    this.revealed = false;
    this.guidance = false;
    this.dirty = true;
    this.root.classList.remove('opened');
    if (this.store.has(stage) && !replay) this.reveal(false);
    else this.change(0, 0, 0);
  }

  private reveal(sound: boolean): void {
    const m = this.model;
    this.store.collect(m.stage);
    this.revealed = true;
    this.held = '';
    m.turn(-m.yaw, -m.pitch, -m.roll);
    this.el('#letter-count').textContent = `Letters   ${this.store.count} / ${KEEPSAKES.length}`;
    this.el('#letter-place').textContent = `${m.stage}D   ·   From Tārā`;
    this.el('#letter-copy').textContent = '“' + KEEPSAKES[m.stage].letter + '”';
    this.el('#last-letter').textContent = this.store.count === KEEPSAKES.length ? LAST_LETTER : '';
    this.root.classList.add('opened');
    if (sound) this.audio.playLockChime(2);
    this.el('#letter-return').focus({ preventScroll: true });
  }

  private hint(): void {
    this.guidance = !this.guidance;
    this.change(0, 0, 0);
  }

  private nudge(k: string, step: number): void {
    if (this.revealed || !(k.startsWith('Arrow') || k === 'KeyQ' || k === 'KeyE')) return;
    this.change(k === 'ArrowRight' ? step : k === 'ArrowLeft' ? -step : 0,
      k === 'ArrowDown' ? step : k === 'ArrowUp' ? -step : 0,
      k === 'KeyE' ? step : k === 'KeyQ' ? -step : 0);
  }

  private change(dx: number, dy: number, roll: number): void {
    const m = this.model;
    m.turn(dx, dy, roll);
    this.dirty = true;
    if (m.solved) return this.reveal(true);
    const percent = Math.min(99, Math.round(100 * Math.exp(-0.022 * (m.error - 3.75))));
    const step = Math.floor(percent / 10);
    if (step > this.feedback && this.feedback >= 0) this.audio.playPulse(246 * Math.pow(2, step / 10), .065);
    this.feedback = step;
    this.el('.letter-meter i').style.width = percent + '%';
    this.el('#letter-match').textContent = this.guidance ? m.hint() : `${percent}% aligned`;
  }

  update(dt: number, input: InputState, calm: boolean): void {
    if (input.justPressed.has('Escape')) return this.close();
    if (!this.revealed) {
      if (input.justPressed.has('KeyH')) this.hint();
      if (this.held) this.nudge(this.held, dt * 1.3);
      for (const key of input.keys) this.nudge(key, dt * 1.3);
      for (const key of input.justPressed) if (!input.keys.has(key)) this.nudge(key, .064);
    }
    const size = Math.max(1, Math.round(this.cv.clientWidth * Math.min(devicePixelRatio, 2)));
    if (this.cv.width !== size) {
      this.cv.width = this.cv.height = size;
      this.dirty = true;
    }
    if (!calm) this.time += dt;
    if (!this.dirty && calm) return;
    this.dirty = false;
    this.paint(size);
  }

  private paint(size: number): void {
    const c = this.c, m = this.model;
    c.setTransform(size / 270, 0, 0, size / 270, size / 2, size / 2);
    c.clearRect(-135, -135, 270, 270);
    c.lineJoin = 'round';
    c.lineWidth = .38;
    c.strokeStyle = '#f5c56c8c';
    for (const r of [108, 115, 118]) {
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.stroke();
    }
    c.beginPath();
    for (let i = 0; i < 120; i++) {
      const a = Math.PI * i / 60 + this.time * 0.016;
      const x = Math.cos(a), y = Math.sin(a);
      const r = i % 10 ? 111 : 104;
      c.moveTo(x * r, y * r);
      c.lineTo(x * 114, y * 114);
    }
    c.stroke();
    this.trace(m.target, '#52e4ff45', 4);
    this.trace(m.target, '#89eeff', .88);
    // The stars' depths determine glints and line weight. The cyan pins
    // remain on the same plane throughout a rotation.
    for (const p of m.target) {
      c.fillStyle = '#b3f7ff';
      c.beginPath();
      c.arc(p.x, p.y, 1.7, 0, Math.PI * 2);
      c.fill();
    }
    this.trace(m.image, '#ffae3435', this.revealed ? 6 : 3);
    this.trace(m.image, this.revealed ? '#ffedb3' : '#ffc872', 1.1);
    c.shadowColor = '#ffac23';
    c.shadowBlur = size / 55;
    for (const p of m.image) {
      const r = 3.8 + p.z * .023 + Math.cos(this.time * 3 + p.z) * .5;
      c.fillStyle = '#fff6cd';
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, radius = i % 2 ? r * .36 : r;
        c.lineTo(p.x + Math.cos(a) * radius, p.y + Math.sin(a) * radius);
      }
      c.closePath();
      c.fill();
    }
    c.shadowBlur = 0;
  }

  private trace(nodes: Vector3[], color: string, width: number): void {
    const c = this.c;
    c.lineWidth = width;
    c.strokeStyle = color;
    c.beginPath();
    for (const [a,b] of this.model.edges) {
      c.moveTo(nodes[a].x, nodes[a].y);
      c.lineTo(nodes[b].x, nodes[b].y);
    }
    c.stroke();
  }
}
