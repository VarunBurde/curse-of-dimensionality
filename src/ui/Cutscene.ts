/** "Nārada: Look up." → who speaks (or '') and the words. */
export function spoken(line: string): [who: string, words: string] {
  const cut = line.indexOf(': ');
  return cut > 0 && cut <= 24 ? [line.slice(0, cut), line.slice(cut + 2)] : ['', line];
}

/** Campaign narration and Tārā's replies. Companion lines remain captioned. */
export function recordedScene(line: string): [string, string] | null {
  const part = spoken(line);
  return part[0] === 'Nārada' || part[0] === 'Tārā' ? part : null;
}

export interface SceneReader {
  readonly speaking: boolean;
  readScene(line: string, following?: string): void;
  stopSpeaking(): void;
}

/** How long a line stays up: about 17 characters a second, and never a blink. */
export const readingTime = (line: string): number => Math.max(3, 1.6 + spoken(line)[1].length / 17);

/**
 * A story scene over the living world: black bars, one spoken line at a time, and only then the
 * card with its title and buttons. It moves on by itself, so friends watching along (who have no
 * say in it) never get stuck. The slate it plays on hides its card while it has `talking`.
 */
export class Cutscene {
  private box = document.createElement('div');
  private who = document.createElement('b');
  private words = document.createElement('p');
  private lines: string[] = [];
  private left = 0;
  private then?: () => void;

  constructor(private slate: HTMLElement, private reader: SceneReader) {
    this.box.className = 'cutscene';
    const line = document.createElement('div'),
      skip = document.createElement('button');
    line.setAttribute('aria-live', 'polite');
    line.append(this.who, this.words);
    skip.className = 'text-action';
    skip.innerHTML = '<kbd>Space</kbd> Next &nbsp; <kbd>Enter</kbd> Skip';
    skip.onclick = (e) => {
      e.stopPropagation();
      this.end();
    };
    this.box.append(line, skip);
    slate.append(this.box);
    slate.addEventListener('click', () => this.next());
  }

  get talking(): boolean {
    return this.slate.classList.contains('talking');
  }

  play(lines: string[], then?: () => void): void {
    this.lines = [...lines];
    this.then = then;
    this.slate.classList.add('talking');
    this.next();
  }

  /** The next line, or the end of the scene. */
  next(): void {
    if (!this.talking) return;
    const line = this.lines.shift();
    if (line === undefined) return this.end();
    [this.who.textContent, this.words.textContent] = spoken(line);
    this.reader.readScene(line);
    this.left = readingTime(line);
    this.words.parentElement!.classList.remove('on');
    void this.box.offsetWidth; // restart the fade
    this.words.parentElement!.classList.add('on');
  }

  end(): void {
    if (!this.talking) return;
    this.stop();
    this.then?.();
  }

  /** Leave without finishing: the card was closed or replaced. */
  stop(): void {
    this.reader.stopSpeaking();
    this.slate.classList.remove('talking');
  }

  /** True while the scene has the keys. */
  update(dt: number, keys: Set<string>): boolean {
    if (!this.talking) return false;
    this.left -= dt;
    if (keys.has('Enter') || keys.has('NumpadEnter')) this.end();
    else if (keys.has('Space') || (this.left <= 0 && !this.reader.speaking)) this.next();
    return true;
  }
}

/** What a level came to: a rank (when it has one) and its figures, counted out one after another. */
export function results(rank: string, word: string, rows: [label: string, value: string][]): HTMLElement {
  const box = document.createElement('div');
  box.className = 'results';
  if (rank) {
    const seal = document.createElement('div'),
      letter = document.createElement('b'),
      name = document.createElement('small');
    letter.textContent = rank;
    name.textContent = word;
    seal.append(letter, name);
    box.append(seal);
  }
  const list = document.createElement('dl');
  rows.forEach(([label, value], i) => {
    const row = document.createElement('div'),
      dt = document.createElement('dt'),
      dd = document.createElement('dd');
    row.style.animationDelay = 0.25 + i * 0.18 + 's';
    dt.textContent = label;
    dd.textContent = value;
    row.append(dt, dd);
    list.append(row);
  });
  box.append(list);
  return box;
}
