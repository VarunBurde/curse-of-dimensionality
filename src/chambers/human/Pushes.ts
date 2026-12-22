import type { InputState, SharedField } from '../../core/types';
import type { TeamInfo } from '../../core/TeamParts';

const axis = (k: Set<string>, minus: string[], plus: string[]) => (plus.some((c) => k.has(c)) ? 1 : 0) - (minus.some((c) => k.has(c)) ? 1 : 0);

/** What each player is pushing right now, shared, so one thing can be moved by several hands: [right, toward you, turn]. */
export class Pushes {
  readonly by = [0, 1, 2].map(() => [0, 0, 0]);

  read(input: InputState, team: TeamInfo): void {
    const k = input.keys, mine = this.by[team.rank];
    if (!mine) return;
    mine[0] = axis(k, ['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);
    mine[1] = axis(k, ['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']);
    mine[2] = axis(k, ['KeyQ'], ['KeyE']);
  }
  /** What the owner of part `part` is pushing along `along`. */
  from(part: number, along: 0 | 1 | 2, team: TeamInfo): number {
    return this.by[part % Math.max(1, team.size)][along];
  }
  clear(): void {
    for (const b of this.by) b.fill(0);
  }
  fields(rank: () => number): SharedField[] {
    return this.by.map((b, i) => ({
      key: `push${i}`,
      kind: 'any' as const,
      get: () => b.slice(),
      set: (v) => {
        if (i !== rank()) (v as number[]).forEach((x, k) => (b[k] = Math.max(-1, Math.min(1, Number(x) || 0))));
      },
    }));
  }
}
/** Does this player keep the score for things everyone moves? */
export const keepsTime = (team: TeamInfo): boolean => team.size <= 1 || !!team.host;
