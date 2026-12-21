/**
 * Key rebinding. The game listens for fixed key codes (Space, KeyE, …); a binding says which
 * physical key stands in for one of them. The default key keeps working too, unless another
 * control has been moved onto it.
 */
export const REBINDABLE: { code: string; label: string }[] = [
  { code: 'KeyW', label: 'Move forward' },
  { code: 'KeyA', label: 'Move left' },
  { code: 'KeyS', label: 'Move back' },
  { code: 'KeyD', label: 'Move right' },
  { code: 'Space', label: 'Leap · strike' },
  { code: 'ShiftLeft', label: 'Dodge · let go' },
  { code: 'KeyE', label: 'Power · interact' },
  { code: 'KeyQ', label: 'Turn back time · power' },
  { code: 'KeyF', label: 'Shadow strike' },
  { code: 'KeyG', label: 'Guard' },
  { code: 'KeyR', label: 'Recall · next' },
  { code: 'KeyT', label: 'Rewind · tune' },
  { code: 'KeyH', label: 'Hint · show the way' },
];

/** Keys that can never be bound: menus and the browser need them. */
const RESERVED = new Set(['Escape', 'Tab', 'Enter', 'NumpadEnter', 'MetaLeft', 'MetaRight']);

export type Bindings = Record<string, string>;

/** Only real rebinds of known controls onto usable keys survive (anything else in a save is dropped). */
export function cleanBindings(raw: unknown): Bindings {
  const out: Bindings = {};
  if (!raw || typeof raw !== 'object') return out;
  const known = new Set(REBINDABLE.map((r) => r.code));
  for (const [code, key] of Object.entries(raw as Record<string, unknown>)) {
    if (known.has(code) && typeof key === 'string' && key && key !== code && !RESERVED.has(key)) out[code] = key;
  }
  return out;
}

export function canBind(key: string): boolean {
  return !!key && !RESERVED.has(key);
}

/** Physical key → the game key it presses. Last binding wins if two controls share a key. */
export function keyTable(bindings: Bindings): Map<string, string> {
  const table = new Map<string, string>();
  for (const [code, key] of Object.entries(bindings)) table.set(key, code);
  return table;
}

/** What a key code looks like on a keycap. */
export function keyName(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'Num ' + code.slice(6);
  const named: Record<string, string> = {
    ShiftLeft: 'Shift', ShiftRight: 'R-Shift', ControlLeft: 'Ctrl', ControlRight: 'R-Ctrl', AltLeft: 'Alt', AltRight: 'R-Alt',
    ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Backspace: '⌫', Space: 'Space',
  };
  return named[code] ?? code;
}
