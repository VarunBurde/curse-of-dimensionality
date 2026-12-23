import type { Voice } from '../core/world/People';
import { speakable } from '../ui/NarrationBar';

/** Names under which the common systems keep their better English voices. (Many others are jokes, or robots.) */
const KNOWN = {
  f: ['Veena', 'Isha', 'Heera', 'Neerja', 'Samantha', 'Karen', 'Moira', 'Tessa', 'Fiona', 'Serena', 'Kate', 'Sonia', 'Aria', 'Jenny', 'Hazel', 'Zira', 'Female'],
  m: ['Rishi', 'Ravi', 'Prabhat', 'Daniel', 'Oliver', 'Arthur', 'Aaron', 'Gordon', 'Thomas', 'Alex', 'Ryan', 'Guy', 'George', 'David', 'Mark', ' Male'],
};
const hash = (s: string): number => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Which of this device's voices somebody speaks with: always the same one, and only voices that need no network. */
export function choose<T extends { name: string; lang: string; localService: boolean }>(all: T[], who: string, sex: 'f' | 'm'): T | null {
  const english = all.filter((v) => v.localService && v.lang.startsWith('en')),
    fit = KNOWN[sex].flatMap((n) => english.filter((v) => v.name.includes(n)).slice(0, 1));
  // (Nārada takes the first there is, which sounds of the place)
  return fit.length ? fit[who === 'Nārada' ? 0 : hash(who) % fit.length] : (english[0] ?? null);
}

/** Everyone in the open world speaks, with the voices the device already has. */
export class Voices {
  on = true;
  volume = 1;
  /** Seconds this line may still take at most; 0 when silent. */
  left = 0;
  private now?: SpeechSynthesisUtterance;

  say(who: string, words: string, how: Voice): void {
    this.hush();
    const synth = typeof window === 'undefined' ? undefined : window.speechSynthesis;
    if (!this.on || !this.volume || !synth) return;
    const text = speakable(words),
      voice = choose(synth.getVoices(), who, how.sex);
    if (!voice || !text) return;
    const u = new SpeechSynthesisUtterance(text);
    u.voice = voice;
    u.pitch = how.pitch;
    u.rate = how.rate;
    u.volume = this.volume;
    // (some systems never say that they have finished)
    this.left = 3 + text.length / 9;
    u.onend = u.onerror = () => {
      if (this.now === u) this.left = 0;
    };
    this.now = u;
    synth.speak(u);
  }
  update(dt: number): void {
    this.left = Math.max(0, this.left - dt);
  }
  hush(): void {
    if (!this.now) return;
    this.now = undefined;
    this.left = 0;
    window.speechSynthesis?.cancel();
  }
}
