/** One turn is one press, whether it comes from a thumb, mouse or keyboard.
 * Each position contains everything needed to undo a move, including time. */
export type Action = 'L' | 'R' | 'U' | 'D' | 'P';
export type Position = readonly number[];
export type Controls = Partial<Record<Action, string>>;
export const directions: Controls = { L: 'Left', U: 'Up', D: 'Down', R: 'Right' };
export const turns = { L: 'Turn left', R: 'Turn right' };
export const mod = (a: number, n: number) => ((a % n) + n) % n;
export const range = (length: number) => Array.from({ length }, (_, i) => i);

export interface Puzzle {
  start: Position;
  controls: Controls;
  goal: string;
  move(pos: Position, key: Action): Position | null;
  won(pos: Position): boolean;
  status(pos: Position): string;
}

export function step(cell: number, key: Action, width: number, height: number): number {
  switch (key) {
    case 'L':
      return cell % width ? cell - 1 : -1;
    case 'R':
      return cell % width < width - 1 ? cell + 1 : -1;
    case 'U':
      return cell >= width ? cell - width : -1;
    case 'D':
      return cell < (height - 1) * width ? cell + width : -1;
    case 'P':
      return cell;
  }
}

export class Grid {
  readonly width: number;
  readonly height: number;
  readonly cells: string;
  constructor(rows: string[]) {
    this.width = rows[0].length;
    this.height = rows.length;
    this.cells = rows.join('');
  }
  at(symbol: string): number {
    return this.cells.indexOf(symbol);
  }
  walk(cell: number, key: Action): number {
    const next = step(cell, key, this.width, this.height);
    return next < 0 || this.cells[next] === '#' ? cell : next;
  }
}

export class Play {
  private history: Position[];
  constructor(readonly puzzle: Puzzle) {
    this.history = [puzzle.start];
  }
  get state(): Position {
    return this.history[this.history.length - 1];
  }
  get moves(): number {
    return this.history.length - 1;
  }
  get solved(): boolean {
    return this.puzzle.won(this.state);
  }
  act(key: Action): boolean {
    if (this.solved || !this.puzzle.controls[key]) return false;
    const next = this.puzzle.move(this.state, key);
    if (!next || (next.every((n, i) => this.state[i] === n) && next.length === this.state.length)) return false;
    this.history.push(next);
    return true;
  }
  undo(): void {
    if (this.moves) this.history.pop();
  }
  reset(): void {
    this.history.length = 1;
  }
}

/** Search only on a hint request. A clue must work from the player's actual
 * position. Some moves (folding a page or burning a bridge) can strand them. */
export function route(puzzle: Puzzle, from = puzzle.start, limit = 80000): Action[] | null {
  const seen = new Set([from.join(',')]);
  const queue = [{ pos: from, path: '' }];
  const keys = Object.keys(puzzle.controls) as Action[];
  for (let i = 0; i < queue.length && i < limit; i++) {
    const { pos, path } = queue[i];
    if (puzzle.won(pos)) return path.split('') as Action[];
    for (const key of keys) {
      const next = puzzle.move(pos, key);
      if (!next) continue;
      const code = next.join(',');
      if (seen.has(code)) continue;
      seen.add(code);
      queue.push({ pos: next, path: path + key });
    }
  }
  return null;
}
