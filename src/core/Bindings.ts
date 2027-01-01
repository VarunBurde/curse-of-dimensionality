/**
 * Key rebinding. The game listens for fixed key codes (Space, KeyE, …); a binding says which
 * physical key stands in for one of them. The default key keeps working too, unless another
 * control has been moved onto it.
 */
export const REBINDABLE: { code: string; label: string; world: string }[] = [
  { code: 'KeyW', label: 'Move forward', world: 'Move forward' },
  { code: 'KeyA', label: 'Move left', world: 'Move left' },
  { code: 'KeyS', label: 'Move back', world: 'Move back' },
  { code: 'KeyD', label: 'Move right', world: 'Move right' },
  { code: 'Space', label: 'Leap · strike', world: 'Jump · fly' },
  { code: 'ShiftLeft', label: 'Dodge · let go', world: 'Sprint' },
  { code: 'KeyR', label: 'Recall · next', world: 'Strike (or click)' },
  { code: 'KeyC', label: 'Turn · next', world: 'Roll · slide · come down' },
  { code: 'KeyE', label: 'Power · interact', world: 'Power · talk' },
  { code: 'KeyQ', label: 'Turn back time · power', world: 'Call the axe back · last resting place' },
  { code: 'KeyF', label: 'Shadow strike', world: 'Ride · get down' },
  { code: 'KeyB', label: 'Story Book', world: 'Call the motorbike' },
  { code: 'KeyG', label: 'Guard', world: 'Play your instrument' },
  { code: 'KeyZ', label: 'Turn back · grow small', world: 'Previous power' },
  { code: 'KeyX', label: 'Grow large', world: 'Next power' },
  { code: 'KeyT', label: 'Rewind · tune', world: 'Satchel' },
  { code: 'KeyH', label: 'Hint · show the way', world: 'Food · horn' },
  { code: 'KeyY', label: 'Call to friends', world: 'Call to friends' },
  { code: 'KeyV', label: 'Not used in chapters', world: 'Motorbike rides to your goal' },
  { code: 'KeyJ', label: 'Not used in chapters', world: 'Ride a giant or a wyrm that is your friend, or swap to the next' },
  { code: 'KeyK', label: 'Not used in chapters', world: 'Scarf becomes a flying carpet' },
  { code: 'KeyO', label: 'Not used in chapters', world: 'Sūrya form' },
  { code: 'KeyU', label: 'Not used in chapters', world: 'Take a photo · save a clip' },
  { code: 'KeyN', label: 'Sound on · off', world: 'Send your rally time or score to a friend' },
  { code: 'KeyM', label: 'Chapters', world: 'On the motorbike: make a race, drop a gate. On foot: hide a treasure' },
  { code: 'KeyL', label: 'Letters', world: 'Call a creature that is your friend' },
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

/** Put `code` on `key`. A control that had that key takes the old one in exchange, so none is ever left without. */
export function rebind(bindings: Bindings, code: string, key: string): Bindings {
  const at = (c: string) => bindings[c] ?? c,
    other = REBINDABLE.find((r) => r.code !== code && at(r.code) === key)?.code;
  return cleanBindings({ ...bindings, ...(other && { [other]: at(code) }), [code]: key });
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
