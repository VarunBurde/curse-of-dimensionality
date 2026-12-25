import { describe, expect, it } from 'vitest';
import { canBind, cleanBindings, keyName, keyTable, rebind } from '../src/core/Bindings';

describe('key bindings', () => {
  it('keeps only real rebinds of known controls', () => {
    expect(cleanBindings({ Space: 'KeyJ', KeyE: 'KeyE', Nope: 'KeyK', KeyQ: 'Escape', KeyF: 3 })).toEqual({ Space: 'KeyJ' });
    expect(cleanBindings('junk')).toEqual({});
    expect(cleanBindings(null)).toEqual({});
  });

  it('maps physical keys to the game keys they press', () => {
    const t = keyTable({ KeyW: 'KeyZ', KeyA: 'KeyQ', KeyQ: 'KeyU' });
    expect(t.get('KeyZ')).toBe('KeyW');
    expect(t.get('KeyQ')).toBe('KeyA'); // AZERTY: Q now moves left
    expect(t.get('KeyU')).toBe('KeyQ'); // and the power moved to U
    expect(t.has('KeyW')).toBe(false); // W still presses W
  });

  it('refuses keys menus need, and names keys for keycaps', () => {
    expect(canBind('Escape')).toBe(false);
    expect(canBind('KeyJ')).toBe(true);
    expect([keyName('KeyJ'), keyName('Digit3'), keyName('ShiftLeft'), keyName('ArrowUp')]).toEqual(['J', '3', 'Shift', '↑']);
  });

  it('a key taken from another control is exchanged, so nobody loses a way to walk', () => {
    const keys = rebind({}, 'KeyT', 'KeyW');
    expect(keys).toEqual({ KeyT: 'KeyW', KeyW: 'KeyT' });
    expect([keyTable(keys).get('KeyW'), keyTable(keys).get('KeyT')]).toEqual(['KeyT', 'KeyW']);
    expect(rebind(keys, 'KeyT', 'KeyT')).toEqual({});
    expect(rebind({}, 'KeyB', 'KeyN')).toEqual({ KeyB: 'KeyN' });
  });
});
