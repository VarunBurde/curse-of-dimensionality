import { REBINDABLE, canBind, cleanBindings, keyName, type Bindings } from '../core/Bindings';

/**
 * Settings (⚙), remembered in the browser.
 *  - Comfort & reading: bigger text, calm visuals, read aloud, music on/off.
 *  - Graphics: quality (auto resolution, always full, or light) and a colour-blind filter.
 *  - Sound: overall and music volume.
 *  - Camera: turn speed and inverted vertical look.
 *  - Controls: rebind any main action to another key.
 */

const KEY = 'curse-of-dimensionality.settings.v1';

export type Quality = 'auto' | 'high' | 'low';
export type ColourMode = 'none' | 'protan' | 'deutan' | 'tritan';

export interface Prefs {
  largeText: boolean;
  calm: boolean;
  readAloud: boolean;
  voices: boolean;
  music: boolean;
  quality: Quality;
  colour: ColourMode;
  volume: number;
  musicVolume: number;
  lookSpeed: number;
  invertY: boolean;
  keys: Bindings;
}

const DEFAULTS: Prefs = {
  largeText: false, calm: false, readAloud: false, voices: true, music: true,
  quality: 'auto', colour: 'none', volume: 1, musicVolume: 1, lookSpeed: 1, invertY: false, keys: {},
};

const QUALITIES: Quality[] = ['auto', 'high', 'low'];
const COLOURS: ColourMode[] = ['none', 'protan', 'deutan', 'tritan'];
const pick = <T>(v: unknown, from: readonly T[], or: T): T => (from.includes(v as T) ? (v as T) : or);
const num = (v: unknown, lo: number, hi: number, or: number) => (typeof v === 'number' && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or);
const bool = (v: unknown, or: boolean) => (typeof v === 'boolean' ? v : or);

export function loadPrefs(): Prefs {
  try {
    const raw = window.localStorage.getItem(KEY);
    const v = (raw ? JSON.parse(raw) : {}) as Record<string, unknown>;
    return {
      largeText: bool(v.largeText, DEFAULTS.largeText),
      calm: bool(v.calm, DEFAULTS.calm),
      readAloud: bool(v.readAloud, DEFAULTS.readAloud),
      voices: bool(v.voices, DEFAULTS.voices),
      music: bool(v.music, DEFAULTS.music),
      quality: pick(v.quality, QUALITIES, DEFAULTS.quality),
      colour: pick(v.colour, COLOURS, DEFAULTS.colour),
      volume: num(v.volume, 0, 1, DEFAULTS.volume),
      musicVolume: num(v.musicVolume, 0, 1, DEFAULTS.musicVolume),
      lookSpeed: num(v.lookSpeed, 0.4, 2.5, DEFAULTS.lookSpeed),
      invertY: bool(v.invertY, DEFAULTS.invertY),
      keys: cleanBindings(v.keys),
    };
  } catch {
    return { ...DEFAULTS, keys: {} };
  }
}

type Row =
  | { kind: 'toggle'; key: 'largeText' | 'calm' | 'readAloud' | 'voices' | 'music' | 'invertY'; title: string; what: string }
  | { kind: 'choice'; key: 'quality' | 'colour'; title: string; options: Record<string, string> }
  | { kind: 'slider'; key: 'volume' | 'musicVolume' | 'lookSpeed'; title: string; min: number; max: number; step: number; show: (v: number) => string };

const SECTIONS: { title: string; rows: Row[] }[] = [
  {
    title: 'Comfort and reading',
    rows: [
      { kind: 'toggle', key: 'largeText', title: 'Bigger text', what: 'Make every panel’s words larger and easier to read.' },
      { kind: 'toggle', key: 'calm', title: 'Calm visuals', what: 'Much less flashing, warping and colour fringing on screen.' },
      { kind: 'toggle', key: 'readAloud', title: 'Read aloud', what: 'Nārada’s words are spoken by your device’s voice.' },
    ],
  },
  {
    title: 'Graphics',
    rows: [
      { kind: 'choice', key: 'quality', title: 'Quality', options: { auto: 'Auto · sharpness adapts to hold a smooth frame rate', high: 'High · always full sharpness', low: 'Light · for older or hot devices' } },
      { kind: 'choice', key: 'colour', title: 'Colour filter', options: { none: 'Off', protan: 'Protanopia · red-weak', deutan: 'Deuteranopia · green-weak', tritan: 'Tritanopia · blue-weak' } },
    ],
  },
  {
    title: 'Sound',
    rows: [
      { kind: 'slider', key: 'volume', title: 'Volume', min: 0, max: 1, step: 0.05, show: (v) => `${Math.round(v * 100)}%` },
      { kind: 'toggle', key: 'voices', title: 'Voices', what: 'In the open world everyone speaks, each with a voice of their own from your device.' },
      { kind: 'toggle', key: 'music', title: 'Music', what: 'The tanpura and veena music. Turn it off to keep only the sounds.' },
      { kind: 'slider', key: 'musicVolume', title: 'Music volume', min: 0, max: 1, step: 0.05, show: (v) => `${Math.round(v * 100)}%` },
    ],
  },
  {
    title: 'Camera',
    rows: [
      { kind: 'slider', key: 'lookSpeed', title: 'Look speed', min: 0.4, max: 2.5, step: 0.1, show: (v) => `${v.toFixed(1)}×` },
      { kind: 'toggle', key: 'invertY', title: 'Invert vertical look', what: 'Push up to look down, as in a flight game.' },
    ],
  },
];

export class Settings {
  readonly prefs: Prefs = loadPrefs();
  private root: HTMLElement;
  /** Called once, the next time the panel closes. */
  onClose?: () => void;
  /** The control waiting for its new key, if any. */
  private listening: string | null = null;

  constructor(private onChange: (prefs: Prefs) => void) {
    this.root = document.createElement('div');
    this.root.id = 'settings-modal';
    this.root.className = 'overlay hidden';
    this.root.innerHTML = `
      <div class="settings-card">
        <div class="book-head">
          <h2 class="book-title">Settings</h2>
          <button class="hud-btn settings-close"><kbd>Esc</kbd> Close</button>
        </div>
        <div class="settings-rows"></div>
      </div>`;
    document.getElementById('app')!.appendChild(this.root);
    this.root.querySelector('.settings-close')!.addEventListener('click', () => this.close());
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) this.close();
    });
    // While a control waits for its key, that key goes to the binding, not the game or the menu.
    window.addEventListener('keydown', this.capture, true);
    this.render();
    this.apply();
  }

  isOpen(): boolean {
    return !this.root.classList.contains('hidden');
  }

  open(): void {
    this.render();
    this.root.classList.remove('hidden');
  }

  close(): void {
    this.listening = null;
    this.root.classList.add('hidden');
    const then = this.onClose;
    this.onClose = undefined;
    then?.();
  }

  set<K extends keyof Prefs>(key: K, value: Prefs[K], redraw = true): void {
    this.prefs[key] = value;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(this.prefs));
    } catch {
      // not kept
    }
    this.apply();
    if (redraw) this.render();
  }

  private capture = (e: KeyboardEvent): void => {
    if (!this.listening || !this.isOpen()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const code = this.listening;
    this.listening = null;
    if (e.code !== 'Escape' && canBind(e.code)) {
      const keys = { ...this.prefs.keys };
      // A key does one job: take it off any other control first.
      for (const [c, k] of Object.entries(keys)) if (k === e.code) delete keys[c];
      if (e.code === code) delete keys[code];
      else keys[code] = e.code;
      this.set('keys', keys);
    } else this.render();
  };

  private apply(): void {
    document.body.classList.toggle('large-text', this.prefs.largeText);
    document.body.classList.toggle('calm', this.prefs.calm);
    this.onChange(this.prefs);
  }

  private render(): void {
    const rows = this.root.querySelector('.settings-rows')!,
      held = rows.contains(document.activeElement) ? (document.activeElement as HTMLElement).closest<HTMLElement>('[data-key]')?.dataset.key : undefined;
    const parts: HTMLElement[] = [];
    for (const section of SECTIONS) {
      parts.push(heading(section.title));
      for (const r of section.rows) parts.push(this.row(r));
    }
    parts.push(heading('Controls'));
    for (const r of REBINDABLE) parts.push(this.keyRow(r.code, r.world, r.label));
    const reset = document.createElement('button');
    reset.className = 'hud-btn settings-reset';
    reset.textContent = 'Reset controls';
    reset.disabled = !Object.keys(this.prefs.keys).length;
    reset.addEventListener('click', () => this.set('keys', {}));
    parts.push(reset);
    rows.replaceChildren(...parts);
    // drawn anew: whoever was on a control still is
    if (held) rows.querySelector<HTMLElement>(`button[data-key="${held}"]`)?.focus({ preventScroll: true });
  }

  private row(r: Row): HTMLElement {
    if (r.kind === 'toggle') {
      const b = document.createElement('button');
      b.className = `settings-row${this.prefs[r.key] ? ' on' : ''}`;
      b.dataset.key = r.key;
      b.setAttribute('aria-pressed', String(this.prefs[r.key]));
      b.innerHTML = `<span class="settings-switch"><span></span></span><span><b>${r.title}</b><small>${r.what}</small></span>`;
      b.addEventListener('click', () => this.set(r.key, !this.prefs[r.key]));
      return b;
    }
    if (r.kind === 'choice') {
      const values = Object.keys(r.options),
        now = this.prefs[r.key];
      const b = document.createElement('button');
      b.className = 'settings-row settings-choice';
      b.dataset.key = r.key;
      b.innerHTML = `<span class="settings-value">‹ ${values.indexOf(now) + 1}/${values.length} ›</span><span><b>${r.title}</b><small>${r.options[now]}</small></span>`;
      b.addEventListener('click', () => {
        const next = values[(values.indexOf(now) + 1) % values.length];
        this.set(r.key, next as never);
      });
      return b;
    }
    const label = document.createElement('label');
    label.className = 'settings-row settings-slider';
    label.innerHTML = `<span class="settings-value"></span><span><b>${r.title}</b><input type="range" min="${r.min}" max="${r.max}" step="${r.step}"></span>`;
    const input = label.querySelector('input')!,
      value = label.querySelector<HTMLElement>('.settings-value')!;
    input.value = String(this.prefs[r.key]);
    input.setAttribute('aria-label', r.title);
    input.setAttribute('aria-valuetext', r.show(this.prefs[r.key]));
    value.textContent = r.show(this.prefs[r.key]);
    input.addEventListener('input', () => {
      const v = Number(input.value);
      value.textContent = r.show(v);
      input.setAttribute('aria-valuetext', r.show(v));
      this.set(r.key, v, false); // no redraw mid-drag
    });
    return label;
  }

  private keyRow(code: string, world: string, elsewhere: string): HTMLElement {
    const b = document.createElement('button');
    const bound = this.prefs.keys[code];
    b.dataset.key = code;
    b.className = `settings-row settings-key${bound ? ' on' : ''}`;
    b.innerHTML = `<kbd>${this.listening === code ? '…' : keyName(bound ?? code)}</kbd><span><b>${world}</b><small>${
      this.listening === code ? 'Press a key (Esc to cancel)' : (world === elsewhere ? '' : `In the Journey: ${elsewhere.toLowerCase()}. `) + (bound ? `Default ${keyName(code)}` : '')
    }</small></span>`;
    b.addEventListener('click', () => {
      this.listening = code;
      this.render();
    });
    return b;
  }
}

function heading(text: string): HTMLElement {
  const h = document.createElement('div');
  h.className = 'settings-heading';
  h.textContent = text;
  return h;
}
