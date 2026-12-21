import type { StorageLike } from '../ProgressStore';
import type { CrossingSave } from './Crossing';
import { WAVE_COUNT } from './Temple';

const KEY = 'ajita.roads.v1';
export interface Bookmark {
  dim: number;
  leg: number;
  campaign: boolean;
  wave: number;
  /** Gifts chosen so far in a temple battle, one bit each. */
  boons?: number;
  walk?: CrossingSave;
  finished?: boolean;
}

export class RoadJournal {
  private saves: Partial<Record<number, Bookmark>> = {};
  private first: Partial<Record<number, number>> = {};
  private cleared = new Set<number>();
  latest?: Bookmark;
  spell = 3;

  constructor(private storage: StorageLike | null) {
    try {
      const data = JSON.parse(storage?.getItem(KEY) ?? 'null');
      if (!data) return;
      for (let i = 0; i < 12; i++) {
        const anchor = data.first?.[i];
        if (Number.isInteger(anchor) && anchor >= 0 && anchor < 4) this.first[i] = anchor;
      }
      for (const i of data.cleared ?? []) if (Number.isInteger(i) && i >= 0 && i < 36) this.cleared.add(i);
      for (const b of Object.values<Bookmark>(data.saves ?? {})) {
        if (
          b &&
          Number.isInteger(b.dim) &&
          b.dim >= 0 &&
          b.dim < 12 &&
          Number.isInteger(b.leg) &&
          b.leg >= 0 &&
          b.leg < 3 &&
          Number.isInteger(b.wave) &&
          b.wave >= 0 &&
          b.wave < WAVE_COUNT[b.leg]
        ) {
          if (!Number.isInteger(b.boons)) delete b.boons;
          this.saves[3 * b.dim + b.leg] = b;
        }
      }
      this.latest = this.saves[data.last];
      // If the tab closed on a campaign victory screen, keep the crossing
      // into the next dimension available without replaying the last fight.
      if (Number.isInteger(data.returnFrom) && this.done(data.returnFrom, 2)) {
        this.latest = { dim: data.returnFrom, leg: 2, campaign: true, wave: 0, finished: true };
      }
      if (this.spells().includes(data.spell)) this.spell = data.spell;
    } catch {
      /* Private browsing and damaged saves are safe to ignore. */
    }
  }

  spells(): number[] {
    return Array.from({ length: 12 }, (_, i) => i).filter((d) => d === 3 || [0, 1, 2].some((l) => this.done(d, l)));
  }

  done(d: number, l: number): boolean {
    return this.cleared.has(3 * d + l);
  }

  read(d: number, l: number): Bookmark | undefined {
    return this.saves[3 * d + l];
  }

  write(b: Bookmark): void {
    this.latest = { ...b, walk: b.walk && { ...b.walk } };
    this.saves[3 * b.dim + b.leg] = this.latest;
    this.flush();
  }

  anchor(dim: number): number {
    return this.first[dim] ?? -1;
  }

  finish(dim: number, leg: number, first = -1, guest = false): void {
    if (!leg && first >= 0 && first < 4) this.first[dim] = first;
    this.cleared.add(3 * dim + leg);
    if (guest) {
      this.flush();
      return;
    }
    delete this.saves[3 * dim + leg];
    if (this.latest?.dim === dim && this.latest.leg === leg) {
      const campaign = this.latest.campaign;
      this.latest = undefined;
      if (campaign && leg === 2) this.latest = { dim, leg, campaign, wave: 0, finished: true };
      if (leg < 2) {
        const i = 3 * dim + leg + 1;
        this.latest = this.saves[i] = { dim, leg: leg + 1, wave: 0, ...this.saves[i], campaign };
      }
    }
    this.flush();
  }

  forgetLatest(): void {
    this.latest = undefined;
    this.flush();
  }

  private flush(): void {
    try {
      this.storage?.setItem(
        KEY,
        JSON.stringify({
          saves: this.saves,
          first: this.first,
          cleared: [...this.cleared],
          spell: this.spell,
          returnFrom: this.latest?.finished ? this.latest.dim : undefined,
          last: this.latest ? 3 * this.latest.dim + this.latest.leg : -1,
        })
      );
    } catch {
      /* In-memory checkpoints still work. */
    }
  }
}
