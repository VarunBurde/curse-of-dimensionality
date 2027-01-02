/**
 * Game controllers. A pad plays by pressing the keyboard's keys, so every stage, menu and
 * arena that works from the keyboard works from a pad with no code of its own.
 */

export type PadPlace = 'menu' | 'world' | 'road' | 'expedition' | 'temple' | 'duel' | 'story' | 'open';

// Standard mapping: A B X Y, LB RB, LT RT, Back Start, L3 R3.
const WORLD = ['Space', 'KeyC', 'KeyF', 'KeyT', 'KeyQ', 'KeyE', 'KeyZ', 'KeyX', 'KeyH', 'Escape', 'KeyV', 'KeyG'];
const BUTTONS: Record<PadPlace, string[]> = {
  menu: ['Enter', 'Escape', 'KeyF', 'Backspace', 'KeyQ', 'KeyE', '', '', 'KeyH', 'Escape', '', ''],
  world: WORLD,
  road: ['Space', 'Backspace', '', 'KeyE', 'KeyQ', 'KeyE', 'KeyR', 'KeyV', 'KeyH', 'Escape', '', ''],
  expedition: ['Space', 'ShiftLeft', 'KeyF', 'KeyT', 'KeyQ', 'KeyE', 'KeyR', 'KeyG', 'KeyC', 'Escape', '', ''],
  story: ['Space', 'ShiftLeft', 'KeyE', 'KeyE', 'KeyQ', 'KeyE', 'KeyQ', 'Space', 'KeyH', 'Escape', '', ''],
  open: ['Space', 'KeyC', 'KeyE', 'KeyF', 'KeyB', 'KeyT', 'MouseRight', 'KeyR', 'Tab', 'Escape', 'KeyH', 'KeyX'],
  // Sword fights: the shoulders strike and guard, as in the samurai games.
  temple: ['Space', 'ShiftLeft', 'KeyF', 'KeyQ', 'KeyG', 'Space', 'KeyE', 'KeyR', 'KeyH', 'Escape', 'KeyT', ''],
  duel: ['Space', 'ShiftLeft', 'KeyF', 'KeyT', 'KeyQ', 'KeyE', 'KeyR', 'KeyG', 'KeyZ', 'Escape', 'KeyV', 'KeyX'],
};
/** Out in the open world LB alone calls the motorbike; held, it gives the other buttons a second meaning. */
const LB = 4,
  WITH_LB = ['KeyV', 'KeyQ', 'KeyZ', 'KeyY', '', 'KeyG', 'KeyJ', 'KeyH', 'KeyL', 'KeyO', 'Backspace', 'KeyK'],
  /** And the D-pad, up and down: a photo, and a time or score sent to a friend; left: a race of your own. (Right stays with the weapons.) */
  LB_DPAD = ['KeyU', 'KeyN', 'KeyM'];
export const PAD_GLYPHS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'L3', 'R3'];
const ARROWS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'];
const WALK = ['KeyW', 'KeyS', 'KeyA', 'KeyD'];
const DPAD = 12;
const DEADZONE = 0.35;

/** What to print on the button that presses `code` here, or '' if no button does. */
export function padGlyph(code: string, place: PadPlace): string {
  if (place === 'open') {
    if (code === 'ShiftLeft') return 'Full stick';
    if (LB_DPAD.includes(code)) return 'LB+D-pad ' + ['up', 'down', 'left'][LB_DPAD.indexOf(code)];
    if (WITH_LB.includes(code)) return 'LB+' + PAD_GLYPHS[WITH_LB.indexOf(code)];
  }
  return PAD_GLYPHS[BUTTONS[place].indexOf(code)] ?? '';
}

interface PadState {
  buttons: readonly { pressed: boolean; value: number }[];
  axes: readonly number[];
}

/** Everything held on the pad now, each control named with the key it presses in this place. */
export function padControls(pad: PadState, place: PadPlace, asked = false): Map<string, string> {
  const held = new Map<string, string>();
  const second = place === 'open' && pad.buttons[LB]?.pressed;
  BUTTONS[place].forEach((first, i) => {
    const b = pad.buttons[i],
      code = i === LB && place === 'open' ? '' : second ? WITH_LB[i] || first : first;
    if (code && b && (b.pressed || b.value > 0.5)) held.set('b' + i, code);
  });
  ARROWS.forEach((code, i) => {
    // out in the open world the D-pad draws the four weapons carried
    if (pad.buttons[DPAD + i]?.pressed) held.set('d' + i, place === 'open' ? (asked ? ARROWS[i] : (second && LB_DPAD[i]) || 'Digit' + (i + 1)) : code);
  });
  const [x = 0, y = 0] = pad.axes,
    size = Math.hypot(x, y);
  if (size > DEADZONE) {
    // Eight even directions: an axis counts once it holds over sin(22.5°) of the push.
    const lean = size * 0.383;
    const keys = place === 'menu' ? ARROWS : WALK;
    [y < -lean, y > lean, x < -lean, x > lean].forEach((on, i) => {
      if (on) held.set('s' + i, keys[i]);
    });
    // (pushed all the way, as on a phone, the stick runs)
    if (place === 'open' && size > 0.95) held.set('run', 'ShiftLeft');
  }
  return held;
}

const KEY_NAMES: Record<string, string> = { Space: ' ', ShiftLeft: 'Shift' };
const openMenu = (): Element | null =>
  document.querySelector('dialog[open]') ?? [...document.querySelectorAll('.overlay:not(.hidden)')].pop() ??
  document.querySelector('#duel:not(.hidden) :is(#duel-start, #duel-end):not(.hidden)');
/** Screens that already move their own selection with the arrow keys. */
const OWN_ARROWS = '#title-screen, #pause-menu, #chapter-modal, dialog:not(#hunt-dialog)';

let active: Gamepad | null = null;

let shaking = 0;
let shakenTill = 0;

/** Shake the pad in the player's hands (0–1). Does nothing while they play on the keyboard. */
export function rumble(strength: number, ms = 120): void {
  if (!active || document.body.classList.contains('calm')) return;
  // (a pad plays one at a time: a tremor must not cut a crash short)
  const now = performance.now();
  if (now < shakenTill && strength < shaking) return;
  shaking = strength;
  shakenTill = now + ms;
  void active.vibrationActuator
    ?.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strength), weakMagnitude: Math.min(1, strength * 0.6) })
    .catch(() => {});
}

export class PadInput {
  /** Held controls and the key each one pressed. A control keeps its key until it is let go, so
   * the A that closes a menu can never also strike in the world behind it. */
  private held = new Map<string, string>();
  private place: PadPlace = 'world';
  private lb = false;
  private alone = false;

  constructor(
    private look: (dx: number, dy: number) => void,
    private onFirstUse: () => void
  ) {
    // Back to the keyboard: show its keys again.
    window.addEventListener('keydown', (e) => {
      if (e.isTrusted) this.use(null);
    });
  }

  private use(pad: Gamepad | null): void {
    const first = pad && !active;
    active = pad;
    document.body.classList.toggle('pad', !!pad);
    if (first) this.onFirstUse();
  }

  /** Call once per frame, before the keyboard snapshot is read. */
  poll(dt: number, where: Exclude<PadPlace, 'menu'>): void {
    const pads = navigator.getGamepads?.() ?? [];
    let pad: Gamepad | null = null;
    for (const p of pads) if (p?.connected && p.mapping === 'standard') pad ??= p;
    if (!pad) {
      if (active) this.use(null);
      for (const [control, code] of this.held) this.send('keyup', code, control);
      this.held.clear();
      return;
    }
    const menu = openMenu(),
      place = menu ? 'menu' : where,
      // (somebody waits for an answer: the D-pad goes up and down the answers, and not to the weapons)
      now = padControls(pad, place, place === 'open' && !!document.querySelector('#world.replying')),
      // (held on into a box that it opened, it is still that same press, and no key of the box's own)
      lb = pad.buttons[LB].pressed && (place === 'open' || this.lb);
    // LB on its own acts as it is let go, once it is plain that nothing else was meant
    if (lb) this.alone = (this.alone || !this.lb) && !WITH_LB.some((code, i) => code && pad!.buttons[i].pressed) && !LB_DPAD.some((_, i) => pad!.buttons[DPAD + i]?.pressed);
    else if (this.lb && this.alone && place === 'open') now.set('b' + LB, 'KeyB');
    this.lb = lb;
    if (lb) now.delete('b' + LB);
    const lx = pad.axes[2] ?? 0,
      ly = pad.axes[3] ?? 0,
      turning = Math.hypot(lx, ly) > 0.18;
    if (now.size || turning) this.use(pad);
    else if (active) active = pad; // browsers hand out a fresh snapshot each frame
    if (active && place !== this.place) this.label(place);
    for (const [control, code] of this.held) {
      if (now.has(control)) continue;
      this.held.delete(control);
      this.send('keyup', code, control);
    }
    for (const [control, code] of now) {
      if (this.held.has(control)) continue;
      this.held.set(control, code);
      if (!menu || !this.menuPress(menu, code)) this.send('keydown', code, control);
    }
    if (turning && (place === 'world' || place === 'story' || place === 'open')) this.look(lx * Math.abs(lx) * 620 * dt, ly * Math.abs(ly) * 480 * dt);
  }

  /** The things a browser does itself for a real key: click the focused button, move the focus. */
  private menuPress(menu: Element, code: string): boolean {
    const at = document.activeElement;
    if (code === 'Enter' && at instanceof HTMLButtonElement && menu.contains(at)) {
      at.click();
      return true;
    }
    const step = code === 'ArrowDown' || code === 'ArrowRight' ? 1 : code === 'ArrowUp' || code === 'ArrowLeft' ? -1 : 0;
    // Chapter select turns its own pages sideways, but up and down are free to walk its buttons.
    const free = menu.id === 'chapter-modal' && (code === 'ArrowUp' || code === 'ArrowDown');
    if (!step || (menu.matches(OWN_ARROWS) && !free)) return false;
    const stops = [...menu.querySelectorAll<HTMLElement>('button:not(:disabled), input')].filter((e) => e.offsetParent);
    if (!stops.length) return false;
    const i = stops.indexOf(at as HTMLElement);
    stops[i < 0 ? 0 : (i + step + stops.length) % stops.length].focus();
    return true;
  }

  private send(type: 'keydown' | 'keyup', code: string, control: string): void {
    // Another control may still be holding the same key (stick and D-pad in a menu).
    if (type === 'keyup') for (const [c, k] of this.held) if (c !== control && k === code) return;
    const target = document.activeElement ?? document.body;
    target.dispatchEvent(
      new KeyboardEvent(type, { code, key: KEY_NAMES[code] ?? code.replace(/^Key/, '').toLowerCase().replace(/^(arrow|enter|escape|backspace)/, () => code), bubbles: true, cancelable: true })
    );
  }

  /** Print the pad's own buttons on the on-screen controls (CSS shows them under body.pad). */
  private label(place: PadPlace): void {
    this.place = place;
    if (place === 'menu') return;
    for (const key of document.querySelectorAll<HTMLElement>('[data-press] kbd, kbd[data-key]')) {
      const glyph = padGlyph(key.dataset.key ?? key.closest<HTMLElement>('[data-press]')!.dataset.press!, place);
      if (glyph) key.dataset.pad = glyph;
      else delete key.dataset.pad;
    }
  }
}
