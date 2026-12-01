/**
 * Settings (⚙): comfort and accessibility, remembered in the browser.
 *  - Bigger text: every panel's words get larger (young readers, small screens).
 *  - Calm visuals: much less flashing, warping and colour fringing (for anyone sensitive to flicker).
 *  - Read aloud: Nārada's narration spoken by the device's voice.
 *  - Music: the tanpura and veena music (sound effects stay on).
 */

const KEY = 'curse-of-dimensionality.settings.v1';

export interface Prefs {
  largeText: boolean;
  calm: boolean;
  readAloud: boolean;
  music: boolean;
}

const DEFAULTS: Prefs = { largeText: false, calm: false, readAloud: false, music: true };

export function loadPrefs(): Prefs {
  try {
    const raw = window.localStorage.getItem(KEY);
    const v = raw ? (JSON.parse(raw) as Partial<Prefs>) : {};
    return {
      largeText: typeof v.largeText === 'boolean' ? v.largeText : DEFAULTS.largeText,
      calm: typeof v.calm === 'boolean' ? v.calm : DEFAULTS.calm,
      readAloud: typeof v.readAloud === 'boolean' ? v.readAloud : DEFAULTS.readAloud,
      music: typeof v.music === 'boolean' ? v.music : DEFAULTS.music,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

const ROWS: { key: keyof Prefs; title: string; what: string }[] = [
  { key: 'largeText', title: 'BIGGER TEXT', what: 'Make every panel’s words larger and easier to read.' },
  { key: 'calm', title: 'CALM VISUALS', what: 'Much less flashing, warping and colour fringing on screen.' },
  { key: 'readAloud', title: 'READ ALOUD', what: 'Nārada’s words are spoken by your device’s voice.' },
  { key: 'music', title: 'MUSIC', what: 'The tanpura and veena music. Turn it off to keep only the sounds.' },
];

export class Settings {
  readonly prefs: Prefs = loadPrefs();
  private root: HTMLElement;

  constructor(private onChange: (prefs: Prefs) => void) {
    this.root = document.createElement('div');
    this.root.id = 'settings-modal';
    this.root.className = 'overlay hidden';
    this.root.innerHTML = `
      <div class="settings-card">
        <div class="book-head">
          <div><div class="dimension-badge">SETTINGS</div><h2 class="book-title">COMFORT &amp; READING</h2></div>
          <button class="hud-btn settings-close">ESC · CLOSE</button>
        </div>
        <div class="settings-rows"></div>
      </div>`;
    document.getElementById('app')!.appendChild(this.root);
    this.root.querySelector('.settings-close')!.addEventListener('click', () => this.close());
    this.root.addEventListener('click', (e) => {
      if (e.target === this.root) this.close();
    });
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
    this.root.classList.add('hidden');
  }

  set(key: keyof Prefs, on: boolean): void {
    this.prefs[key] = on;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(this.prefs));
    } catch {
      // not kept
    }
    this.apply();
    this.render();
  }

  private apply(): void {
    document.body.classList.toggle('large-text', this.prefs.largeText);
    document.body.classList.toggle('calm', this.prefs.calm);
    this.onChange(this.prefs);
  }

  private render(): void {
    const rows = this.root.querySelector('.settings-rows')!;
    rows.replaceChildren(
      ...ROWS.map((r) => {
        const b = document.createElement('button');
        b.className = `settings-row${this.prefs[r.key] ? ' on' : ''}`;
        b.dataset.key = r.key;
        b.innerHTML = `<span class="settings-switch"><span></span></span><span><b>${r.title}</b><small>${r.what}</small></span>`;
        b.addEventListener('click', () => this.set(r.key, !this.prefs[r.key]));
        return b;
      })
    );
  }
}
