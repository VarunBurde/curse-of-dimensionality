/**
 * Play with your fingers (phones and tablets): a joystick on the left walks (WASD), buttons on
 * the right press the stage's own keys, and dragging on the world turns the camera.
 *
 * The buttons are made from the controls strip each stage already shows (e.g.
 * "<strong>Q</strong> Rewind · <strong>E</strong> Fast-forward"), so every stage, and every
 * puzzle that changes its controls, gets the right buttons without extra work.
 */

/** Buttons wired on pointerdown also need click-only keyboard and switch
 * activation. Android WebView can send a touch click with detail zero. */
export function clickOnly(event: { detail: number; pointerType?: string }): boolean {
  return event.detail === 0 && !event.pointerType;
}

export interface TouchButton {
  /** KeyboardEvent.code, e.g. "KeyQ" or "Space". */
  code: string;
  /** What's printed on the button: the key. */
  key: string;
  /** A short word saying what it does. */
  label: string;
  /** The left one of a pair. */
  first?: boolean;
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
    let label = m[2].trim().replace(/\s+/g, ' ');
    // "Less / more, unfold / fold": a thumb button has room for the first
    const first = label.split(',')[0];
    if (first !== label && first.includes('/')) label = first;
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
        // "Halve / double the coupling" → "Halve the coupling", "double the coupling"
        const rest = parts[1].split(' ').slice(1).join(' ');
        word = i === 0 ? (keys.length === 2 && !parts[0].includes(' ') ? `${parts[0]} ${rest}`.trim() : parts[0]) : `${parts[0].split(' ').slice(0, -1).join(' ')} ${parts[i]}`.trim();
      } else if (keys.length > 1) {
        word = `${label}${i === 0 ? ' ◀' : ' ▶'}`;
      }
      out.push({ code, key: k === 'SPACE' ? 'SPACE' : k, label: shorten(word, k === 'SPACE' ? 30 : 20), ...(keys.length > 1 && i % 2 === 0 && { first: true }) });
    });
  }
  return out.slice(0, 7);
}

/** Cut at a word, and never the arrow: it is all that tells a pair apart. */
function shorten(s: string, max: number): string {
  const [, t, arrow] = /^(.*?)( [◀▶])?$/.exec(s.replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').trim())!;
  return (t.length > max ? `${t.slice(0, max).replace(/[ ,/]+\S*$/, '')}…` : t) + (arrow ?? '');
}

export function isTouchDevice(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get('touch') === '1') return true;
    return window.matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0;
  } catch {
    return false;
  }
}

/**
 * A thumb on `stick` (with a .touch-knob inside) holds the WASD keys down, two at once on the diagonals.
 * With `sprints`, pushed right to the rim it also holds Shift. Returns how to let go of it from outside.
 */
export function joystick(stick: HTMLElement, set: (code: string, on: boolean) => void, sprints = false): () => void {
  const knob = stick.querySelector<HTMLElement>('.touch-knob')!,
    down = new Set<string>(),
    hold = (code: string, on: boolean) => {
      if (on === down.has(code)) return;
      if (on) down.add(code);
      else down.delete(code);
      set(code, on);
    };
  let id: number | null = null,
    cx = 0,
    cy = 0;
  const move = (x: number, y: number) => {
    const max = 46,
      far = Math.hypot(x - cx, y - cy),
      k = far > max ? max / far : 1,
      dx = (x - cx) * k,
      dy = (y - cy) * k,
      t = 0.35 * max;
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    hold('KeyW', dy < -t);
    hold('KeyS', dy > t);
    hold('KeyA', dx < -t);
    hold('KeyD', dx > t);
    if (sprints) hold('ShiftLeft', far > max * 1.15);
  };
  const letGo = () => {
    id = null;
    knob.style.transform = 'translate(-50%, -50%)';
    for (const c of [...down]) hold(c, false);
  };
  stick.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    id = e.pointerId;
    try {
      stick.setPointerCapture(e.pointerId);
    } catch {
      // not a live pointer (e.g. a synthetic event): fine without capture
    }
    const r = stick.getBoundingClientRect();
    cx = r.left + r.width / 2;
    cy = r.top + r.height / 2;
    move(e.clientX, e.clientY);
  });
  stick.addEventListener('pointermove', (e) => e.pointerId === id && move(e.clientX, e.clientY));
  for (const over of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) stick.addEventListener(over, (e) => e.pointerId === id && letGo());
  window.addEventListener('blur', letGo);
  return letGo;
}

/** Which of the two columns each button stands in: a pair side by side, left first, and one alone at the right, by the thumb. */
export function columns(buttons: TouchButton[]): string[] {
  let right = false;
  return buttons.map((b, i) => {
    if (b.code === 'Space') return (right = false), '1 / 3';
    const next = buttons[i + 1],
      alone = !b.first && !right && (!next || next.first || next.code === 'Space'),
      at = alone || (right && !b.first) ? '2' : '1';
    right = at === '1';
    return at;
  });
}

export class TouchControls {
  private root: HTMLElement;
  private stick: HTMLElement;
  private letGo: () => void;
  private buttonsEl: HTMLElement;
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
    this.buttonsEl = this.root.querySelector('.touch-buttons')!;

    this.letGo = joystick(this.stick, (code, on) => this.set(code, on));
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
    const buttons = this.getButtons(),
      at = columns(buttons);
    this.buttonsEl.replaceChildren(
      ...buttons.map((b, i) => {
        const el = document.createElement('button');
        el.className = `touch-btn${b.code === 'Space' ? ' touch-btn-big' : ''}`;
        el.dataset.code = b.code;
        el.style.gridColumn = at[i];
        // (the arrow stands by the key, so that the word keeps its two lines)
        const [, word, way] = /^(.*?)(?: ([◀▶]))?$/.exec(b.label)!;
        el.innerHTML = `<span class="touch-key">${way === '◀' ? '◀ ' : ''}${b.key}${way === '▶' ? ' ▶' : ''}</span><span class="touch-label">${word}</span>`;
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
    this.letGo();
    for (const c of [...this.held]) this.set(c, false);
  }
}
