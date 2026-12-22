import type { AudioHooks, InputState, SharedField } from '../../core/types';
import { BELL_ROUNDS, bellStep, hang, hush, pushBell, RINGS, type Bell } from '../../core/ZeroDirections';
import { playBellTap } from '../../core/TaraStory';

const NOTES = [392, 587];

/** 0D I · bells you cannot see. A pushes one way, D the other; every bell in the dark feels it. */
export class DistantBell {
  round = 0;
  bells: Bell[] = hang(0);
  /** Pushes each way, and hushes, by everyone (shared). */
  private done = [0, 0, 0];
  private seen = [0, 0, 0];
  private wait = 0;
  /** How brightly the last push shows. */
  flash = 0;

  get want(): number {
    return BELL_ROUNDS[Math.min(this.round, BELL_ROUNDS.length - 1)].want;
  }
  goTo(round: number): void {
    this.round = round;
    if (round < BELL_ROUNDS.length) this.bells = hang(round);
  }
  /** Returns what happened: the bell that rang (0, 1), or −1. */
  update(dt: number, input: InputState, audio: AudioHooks, keeper: boolean): number {
    this.flash = Math.max(0, this.flash - dt * 2.5);
    this.wait -= dt;
    const key = (...c: string[]) => c.some((k) => input.justPressed.has(k));
    if (this.wait <= 0) {
      const which = key('KeyA', 'ArrowLeft') ? 0 : key('KeyD', 'ArrowRight') ? 1 : key('Space') ? 2 : -1;
      if (which >= 0) {
        this.done[which]++;
        this.wait = 0.25;
      }
    }
    this.done.forEach((n, k) => {
      if (n <= this.seen[k]) return;
      this.seen[k] = n;
      if (k === 2) {
        this.bells.forEach(hush);
        audio.playPulse(98, 0.12, 'sine');
        return;
      }
      const way = k ? 1 : -1, mine = this.bells[this.want];
      this.bells.forEach((b, i) => i !== this.want && pushBell(b, way));
      const good = pushBell(mine, way);
      this.flash = good ? 1 : 0.2;
      // In time, each push sounds fuller; against the swing it is dull
      if (good) audio.playTwoTones(NOTES[this.want] / 2, NOTES[this.want] * (0.75 + 0.25 * Math.min(1, Math.abs(mine.x) + Math.abs(mine.v) * 0.3)), 0.6, 0.1);
      else audio.playPulse(110, 0.1, 'triangle');
    });
    for (const [i, b] of this.bells.entries()) {
      const before = b.v;
      bellStep(b, Math.min(dt, 0.05));
      // A faint creak as it turns: this is how you hear its rhythm in the dark
      if (before * b.v < 0) audio.playPulse(NOTES[i], 0.03 + 0.07 * Math.min(1, Math.abs(b.x)), 'sine');
    }
    if (!keeper) return -1;
    const rang = this.bells.findIndex((b) => Math.abs(b.x) >= RINGS);
    if (rang >= 0) playBellTap(audio, NOTES[rang]);
    return rang;
  }
  fields(): SharedField[] {
    return [
      { key: 'bellPushes', kind: 'max', get: () => [...this.done], set: (v) => (v as number[]).forEach((n, i) => i < 3 && (this.done[i] = Math.max(this.done[i], Number(n) || 0))) },
      { key: 'bellSwing', kind: 'host', get: () => [this.round, ...this.bells.flatMap((b) => [Math.round(b.x * 100) / 100, Math.round(b.v * 100) / 100])], set: (v) => {
        const [round, ...x] = (v as number[]).map(Number);
        if (round === this.round && x.every(Number.isFinite)) this.bells.forEach((b, i) => ([b.x, b.v] = [x[i * 2] ?? b.x, x[i * 2 + 1] ?? b.v]));
      } },
    ];
  }
}
