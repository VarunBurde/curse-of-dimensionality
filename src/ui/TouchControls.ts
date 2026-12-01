/**
 * Play with your fingers (phones and tablets): a joystick on the left walks (WASD), buttons on
 * the right press the stage's own keys, and dragging on the world turns the camera.
 *
 * The buttons are made from the controls strip each stage already shows (e.g.
 * "<strong>Q</strong> Rewind · <strong>E</strong> Fast-forward"), so every stage, and every
 * puzzle that changes its controls, gets the right buttons without extra work.
 */

export interface TouchButton {
  /** KeyboardEvent.code, e.g. "KeyQ" or "Space". */
  code: string;
  /** What's printed on the button: the key. */
  key: string;
  /** A short word saying what it does. */
  label: string;
}

const MOVE_KEYS = new Set(['W', 'A', 'S', 'D']);
const STICK_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);

/**
 * Turn a stage's controls strip into buttons. Movement keys (WASD) are left to the joystick,
 * except where they are the stage's actions themselves (0D: A and D are the two tides).
 */
export function parseControls(html: string, keepMoveKeys = false): TouchButton[] {
  const out: TouchButton[] = [];
  const seen = new Set<string>();
  const re = /<strong>([^<]+)<\/strong>\s*([^·<]*)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const keysText = m[1].toUpperCase();
    const label = m[2].trim().replace(/\s+/g, ' ');
    if (/WASD|DRAG|←|→|↑|↓|HOLD/.test(keysText) && !/SPACE/.test(keysText)) continue;
    const tokens = keysText
      .replace(/HOLD\s+/g, '')
      .split(/[\/+,·]|\s+/)
      .map((t) => t.trim())
      .filter(Boolean);
    const keys = tokens.filter((t) => /^[A-Z]$/.test(t) || t === 'SPACE');
    keys.forEach((k, i) => {
      if (MOVE_KEYS.has(k) && !keepMoveKeys) return;
      const code = k === 'SPACE' ? 'Space' : `Key${k}`;
      if (seen.has(code)) return;
      seen.add(code);
      // "Q / E Gravity down / up" → Q "Gravity down", E "up"
      const parts = label.split(/\s*\/\s*/);
      let word = label;
      if (keys.length > 1 && parts.length === keys.length) {
        word = i === 0 ? parts[0] : `${parts[0].split(' ').slice(0, -1).join(' ')} ${parts[i]}`.trim();
      } else if (keys.length > 1) {
        word = `${label}${i === 0 ? ' ◀' : ' ▶'}`;
      }
      out.push({ code, key: k === 'SPACE' ? 'SPACE' : k, label: shorten(word) });
    });
  }
  return out.slice(0, 7);
}

function shorten(s: string): string {
  const t = s.replace(/\(.*?\)/g, '').trim();
  return t.length > 18 ? `${t.slice(0, 17)}…` : t;
}

export function isTouchDevice(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get('touch') === '1') return true;
    return window.matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0;
  } catch {
    return false;
  }
}

export class TouchControls {
  private root: HTMLElement;
  private stick: HTMLElement;
  private knob: HTMLElement;
  private buttonsEl: HTMLElement;
  private stickId: number | null = null;
  private stickCentre = { x: 0, y: 0 };
  private held = new Set<string>();
  private lastHtml = '';
  private stage = 0;

  constructor(
    private press: (code: string) => void,
    private release: (code: string) => void,
    private controlsEl: HTMLElement
  ) {
    document.body.classList.add('touch');
    this.root = document.createElement('div');
    this.root.className = 'touch-controls hidden';
    this.root.innerHTML = `
      <div class="touch-stick"><div class="touch-knob"></div></div>
      <div class="touch-buttons"></div>`;
    document.getElementById('app')!.appendChild(this.root);
    this.stick = this.root.querySelector('.touch-stick')!;
    this.knob = this.root.querySelector('.touch-knob')!;
    this.buttonsEl = this.root.querySelector('.touch-buttons')!;

    this.stick.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.stickId = e.pointerId;
      try {
        this.stick.setPointerCapture(e.pointerId);
      } catch {
        // not a live pointer (e.g. a synthetic event): fine without capture
      }
      const r = this.stick.getBoundingClientRect();
      this.stickCentre = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      this.moveStick(e.clientX, e.clientY);
    });
    this.stick.addEventListener('pointermove', (e) => {
      if (e.pointerId === this.stickId) this.moveStick(e.clientX, e.clientY);
    });
    const end = (e: PointerEvent) => {
      if (e.pointerId !== this.stickId) return;
      this.stickId = null;
      this.knob.style.transform = 'translate(-50%, -50%)';
      for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) this.set(k, false);
    };
    this.stick.addEventListener('pointerup', end);
    this.stick.addEventListener('pointercancel', end);
    // The game forgets held keys when the window loses focus: forget them here too, so the next
    // nudge of the stick (or tap of a button) presses them again
    window.addEventListener('blur', () => {
      this.held.clear();
      this.root.querySelectorAll('.touch-btn.down').forEach((b) => b.classList.remove('down'));
    });

    // Rebuild the buttons whenever the stage (or a puzzle) changes its controls strip
    new MutationObserver(() => this.sync()).observe(controlsEl, { childList: true, subtree: true, characterData: true });
  }

  setStage(stage: number): void {
    this.stage = stage;
    this.lastHtml = '';
    this.sync();
  }

  /** Shown only while you're playing (not on the title, cards or the book). */
  setVisible(on: boolean): void {
    this.root.classList.toggle('hidden', !on);
    if (!on) this.releaseAll();
  }

  getButtons(): TouchButton[] {
    return parseControls(this.controlsEl.innerHTML, this.stage <= 1);
  }

  private sync(): void {
    const html = this.controlsEl.innerHTML;
    if (html === this.lastHtml) return;
    this.lastHtml = html;
    // Let go of the old buttons' keys, but not the joystick's: you keep walking while a puzzle
    // changes its controls
    for (const c of [...this.held]) if (!STICK_KEYS.has(c)) this.set(c, false);
    const buttons = this.getButtons();
    this.buttonsEl.replaceChildren(
      ...buttons.map((b) => {
        const el = document.createElement('button');
        el.className = `touch-btn${b.code === 'Space' ? ' touch-btn-big' : ''}`;
        el.dataset.code = b.code;
        el.innerHTML = `<span class="touch-key">${b.key}</span><span class="touch-label">${b.label}</span>`;
        el.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          try {
            el.setPointerCapture(e.pointerId);
          } catch {
            // not a live pointer: fine without capture
          }
          el.classList.add('down');
          this.set(b.code, true);
        });
        const up = () => {
          el.classList.remove('down');
          this.set(b.code, false);
        };
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
        el.addEventListener('contextmenu', (e) => e.preventDefault());
        return el;
      })
    );
  }

  private moveStick(x: number, y: number): void {
    const max = 46;
    let dx = x - this.stickCentre.x;
    let dy = y - this.stickCentre.y;
    const len = Math.hypot(dx, dy);
    if (len > max) {
      dx = (dx / len) * max;
      dy = (dy / len) * max;
    }
    this.knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    const t = 0.35 * max;
    this.set('KeyW', dy < -t);
    this.set('KeyS', dy > t);
    this.set('KeyA', dx < -t);
    this.set('KeyD', dx > t);
  }

  private set(code: string, on: boolean): void {
    if (on && !this.held.has(code)) {
      this.held.add(code);
      this.press(code);
    } else if (!on && this.held.has(code)) {
      this.held.delete(code);
      this.release(code);
    }
  }

  private releaseAll(): void {
    for (const c of [...this.held]) this.set(c, false);
  }
}
