import { describe, expect, it } from 'vitest';
import { clickOnly, parseControls } from '../src/ui/TouchControls';
import { STAGE_CATALOG } from '../src/core/types';

describe('Touch buttons come from each stage’s own controls strip', () => {
  it('makes the 5D buttons: W both ways, V both ways, use', () => {
    const codes = parseControls(STAGE_CATALOG[5].controlsHint).map((b) => b.code);
    expect(codes).toEqual(['KeyQ', 'KeyE', 'KeyZ', 'KeyC', 'Space']);
  });

  it('leaves walking to the joystick, but keeps A / D where they are the actions (0D tides)', () => {
    expect(parseControls(STAGE_CATALOG[5].controlsHint).some((b) => ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(b.code))).toBe(false);
    const zero = parseControls(STAGE_CATALOG[0].controlsHint, true).map((b) => b.code);
    expect(zero).toContain('KeyA');
    expect(zero).toContain('KeyD');
    expect(zero).toContain('Space');
  });

  it('gives every stage at least one button, and never more than seven', () => {
    STAGE_CATALOG.forEach((m, i) => {
      const b = parseControls(m.controlsHint, i <= 1);
      expect(b.length).toBeGreaterThan(0);
      expect(b.length).toBeLessThanOrEqual(7);
      for (const x of b) expect(x.code).toMatch(/^(Key[A-Z]|Space)$/);
    });
  });

  it('splits shared labels like "Q / E Gravity down / up"', () => {
    const b = parseControls('<strong>Q / E</strong> Gravity down / up');
    expect(b.map((x) => x.label)).toEqual(['Gravity down', 'Gravity up']);
  });
});

import { loadPrefs } from '../src/ui/Settings';
describe('Settings', () => {
  it('starts with everything off when nothing is saved (or storage is unavailable)', () => {
    expect(loadPrefs()).toEqual({
      largeText: false, calm: false, readAloud: false, voices: true, music: true,
      quality: 'auto', colour: 'none', volume: 1, musicVolume: 1, lookSpeed: 1, invertY: false, keys: {},
    });
  });
  it('cleans a save it cannot trust: out-of-range numbers, unknown choices, bad bindings', () => {
    const saved = { volume: 7, lookSpeed: -3, quality: 'ultra', colour: 'deutan', invertY: 'yes', keys: { Space: 'KeyJ', KeyE: 'Escape', Nope: 'KeyK' } };
    const g = globalThis as { window?: unknown };
    const before = g.window;
    g.window = { localStorage: { getItem: () => JSON.stringify(saved) } };
    try {
      const p = loadPrefs();
      expect([p.volume, p.lookSpeed, p.quality, p.colour, p.invertY]).toEqual([1, 0.4, 'auto', 'deutan', false]);
      expect(p.keys).toEqual({ Space: 'KeyJ' });
    } finally {
      g.window = before;
    }
  });
});

it('counts Android WebView taps once and preserves click-only activation', () => {
  expect(clickOnly({ detail: 0, pointerType: 'touch' })).toBe(false);
  expect(clickOnly({ detail: 1 })).toBe(false);
  expect(clickOnly({ detail: 0, pointerType: '' })).toBe(true);
  expect(clickOnly({ detail: 0 })).toBe(true);
});
