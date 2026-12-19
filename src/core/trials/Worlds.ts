import { Action, directions, Grid, mod, Position, Puzzle, range, step } from './Trial';

/** 6D. Every spark takes the same colour branch. At a mirrored fork,
 * jade and gold go in opposite directions to the neighbouring fork. */
export class Wishes implements Puzzle {
  readonly dim = 6;
  controls = { L: 'Jade', R: 'Gold', P: 'Split' };
  goal =
    'Grow light from the roots to every blossom. All sparks follow the same colour. Split sends each spark both ways.';
  start = [0, 0];
  depth: number;
  flowers: Position;
  splits: number;
  constructor(level: number) {
    this.depth = level + 3;
    this.splits = level === 0 ? 1 : 2;
    let p: Position = this.start;
    for (const k of ['PLR', 'RPLP', 'LPRPL'][level]) p = this.move(p, k as Action)!;
    this.flowers = p.slice(1);
  }
  child(depth: number, node: number, right: boolean) {
    return 2 * node + (Number(right) ^ ((node + depth * 3 + (node >> 1)) & 1));
  }
  move([depth, ...nodes]: Position, key: Action) {
    if (depth >= this.depth || (key === 'P' && nodes.length >= 2 ** this.splits)) return null;
    const next = [depth + 1];
    for (const n of nodes) {
      if (key === 'P') next.push(n * 2, n * 2 + 1);
      else next.push(this.child(depth, n, key === 'R'));
    }
    return next;
  }
  won([depth, ...nodes]: Position) {
    return depth === this.depth && nodes.length === this.flowers.length && nodes.every((n, i) => n === this.flowers[i]);
  }
  status([depth, ...nodes]: Position) {
    if (depth === this.depth && !this.won([depth, ...nodes])) return 'Missed a blossom · Undo a fork';
    return `Fork ${Math.min(depth + 1, this.depth)} / ${this.depth}   ·   ${this.splits - Math.log2(nodes.length)} splits left`;
  }
}

/** 7D. Fold the strip along one edge onto the next. Meeting pairs vanish.
 * The width is stored in slot 0. Empty squares are still part of the paper. */
export class Origami implements Puzzle {
  readonly dim = 7;
  controls = { L: 'Left edge', U: 'Top edge', D: 'Bottom edge', R: 'Right edge' };
  goal = 'Fold one outer row or column inward at a time. Twin marks vanish on contact. Different marks cannot overlap.';
  start: Position;
  constructor(level: number) {
    const rows = [
      ['1..2', '....', '.1.2'],
      ['.....', '1.13.', '....2', '.3.2.'],
      ['.....4', '3.....', '.1..4.', '3.....', '.2.21.'],
    ][level];
    this.start = [
      rows[0].length,
      ...rows
        .join('')
        .split('')
        .map((v) => Number(v) || 0),
    ];
  }
  move([width, ...paper]: Position, key: Action) {
    const height = paper.length / width;
    const w = width - Number(key === 'L' || key === 'R');
    const h = height - Number(key === 'U' || key === 'D');
    if (!w || !h) return null;
    const next = Array<number>(w * h + 1).fill(0);
    next[0] = w;
    for (let i = 0; i < paper.length; i++) {
      if (!paper[i]) continue;
      const x = Math.min(w - 1, Math.max(0, (i % width) - Number(key === 'L')));
      const y = Math.min(h - 1, Math.max(0, Math.floor(i / width) - Number(key === 'U')));
      const j = 1 + y * w + x;
      if (next[j] && next[j] !== paper[i]) return null;
      next[j] = next[j] ? 0 : paper[i];
    }
    return next;
  }
  won(p: Position) {
    return !p.slice(1).some(Boolean);
  }
  status(p: Position) {
    return `${p.slice(1).filter(Boolean).length / 2} pairs on the paper`;
  }
}

/** 8D. A closed system. One tilt compacts every row toward the chosen edge,
 * fusing equal neighbours once. Nothing new appears between moves. */
export class Forge implements Puzzle {
  readonly dim = 8;
  controls = { L: 'Pull left', U: 'Pull up', D: 'Pull down', R: 'Pull right' };
  goal =
    'Pull all the matter to one side. Equal stars fuse once per pull. Fill the marked nests with the exact masses shown.';
  start: Position;
  nests: number[][];
  size: number;
  constructor(level: number) {
    const rows = [
      ['1.1', '...', '.2.'],
      ['.1..', '2..1', '.1.2', '..1.'],
      ['1.2.', '.1.4', '2.1.', '4..1'],
    ][level];
    this.size = rows.length;
    this.start = rows
      .join('')
      .split('')
      .map((v) => Number(v) || 0);
    this.nests = [
      [[0, 4]],
      [
        [0, 4],
        [4, 4],
      ],
      [
        [4, 8],
        [8, 4],
        [12, 4],
      ],
    ][level];
  }
  // A map from each original star to its landing cell is only needed
  // for a visible pull. The hint search skips it.
  move(p: Position, key: Action, landings?: number[]) {
    const n = this.size,
      next = Array<number>(p.length).fill(0);
    for (let i = 0; i < n; i++) {
      const indices = range(n).map((k) => {
        const j = key === 'R' || key === 'D' ? n - 1 - k : k;
        return key === 'L' || key === 'R' ? i * n + j : i + j * n;
      });
      const row = indices.filter((j) => p[j]);
      let at = 0;
      for (let k = 0; k < row.length; k++) {
        const same = p[row[k]] === p[row[k + 1]];
        const to = indices[at++];
        next[to] = p[row[k]] * (same ? 2 : 1);
        if (landings) {
          landings[row[k]] = to;
          if (same) landings[row[k + 1]] = to;
        }
        if (same) k++;
      }
    }
    return next;
  }
  won(p: Position) {
    return this.nests.every(([i, n]) => p[i] === n);
  }
  status(p: Position) {
    return `${this.nests.filter(([i, n]) => p[i] === n).length} / ${this.nests.length} nests   ·   ${p.reduce((a, b) => a + b)} units of matter`;
  }
}

export class Rain implements Puzzle {
  readonly dim = 9;
  controls = { L: 'Fall left', U: 'Fall up', D: 'Fall down', R: 'Fall right' };
  goal =
    'Tilt gravity to sweep up the stars. You fall until stone stops you. Come to rest at the bell with every star.';
  grid: Grid;
  lights: number[];
  start: Position;
  constructor(level: number) {
    this.grid = new Grid(
      [
        ['##....', 'A.*.#*', '#..#..', 'B.....', '......'],
        ['.#..*..', '..*#.#.', 'A#....B', '....#..', '..#..*.'],
        ['*...#...', '.*.....#', '#..#...B', '##.#...*', '.....*..', '#.....A#'],
      ][level]
    );
    this.lights = range(this.grid.cells.length).filter((i) => this.grid.cells[i] === '*');
    this.start = [this.grid.at('A'), 0];
  }
  move([at, lit]: Position, key: Action) {
    while (this.grid.walk(at, key) !== at) {
      at = this.grid.walk(at, key);
      const i = this.lights.indexOf(at);
      if (i >= 0) lit |= 1 << i;
    }
    return [at, lit];
  }
  won([at, lit]: Position) {
    return at === this.grid.at('B') && lit === (1 << this.lights.length) - 1;
  }
  status([, lit]: Position) {
    return `${this.lights.filter((_, i) => lit & (1 << i)).length} / ${this.lights.length} stars caught`;
  }
}

/** 10D. A turn winds one circle and unwinds the adjacent one.
 * The sum of all offsets modulo the circumference never changes. */
export class Spindle implements Puzzle {
  readonly dim = 10;
  controls = { L: 'Unwind', U: 'Outer ring', D: 'Inner ring', R: 'Wind' };
  goal =
    'Bring every pearl to the gold spoke at the top. Turning a ring turns the next outer ring backwards. The outermost links to the centre.';
  start: Position;
  ticks: number;
  constructor(level: number) {
    this.ticks = [6, 8, 8][level];
    this.start = [
      [1, 1, 2, 3],
      [1, 1, 4, 5, 6],
      [1, 1, 3, 2, 6, 4],
    ][level];
  }
  neighbour(p: Position) {
    return (p[0] % (p.length - 1)) + 1;
  }
  move(p: Position, key: Action) {
    const next = [...p];
    if (key === 'U' || key === 'D') next[0] = mod(p[0] - 1 + (key === 'U' ? 1 : -1), p.length - 1) + 1;
    else {
      const sign = key === 'L' ? -1 : 1;
      const neighbour = this.neighbour(p);
      next[p[0]] = mod(p[p[0]] + sign, this.ticks);
      next[neighbour] = mod(p[neighbour] - sign, this.ticks);
    }
    return next;
  }
  won(p: Position) {
    return !p.slice(1).some(Boolean);
  }
  status(p: Position) {
    return `Turning ring ${p[0]}   ·   Counterturning ${this.neighbour(p)}`;
  }
}

/** 11D. Two depth layers share a single page, a wire and the same spark.
 * A barred square on the page blocks BOTH volume layers at that location. */
export class Return implements Puzzle {
  readonly dim = 11;
  controls = { ...directions, P: 'Change depth' };
  goal =
    'Gather the lights and reach the bell. Switch sheets to bypass walls. Both sheets share one shadow, so red seals block both.';
  grids: Grid[];
  seals: number[];
  start: Position;
  lights: number[];
  end: number;
  constructor(level: number) {
    const [near, far] = [
      [
        ['A.#..', '..#.*', '..#..', '.B#..'],
        ['..*..', '#..#.', '..#..', '.....'],
      ],
      [
        ['..#.*#', '.A....', '*....#', '.#.*#.'],
        ['..#.#.', '..##..', '.*#...', '.#.#.B'],
      ],
      [
        ['A.#..*.', '..#.#.#', '.#...#.', '*..#..B'],
        ['..*.#..', '#.#...*', '..#.##.', '.*#....'],
      ],
    ][level];
    this.grids = [new Grid(near), new Grid(far)];
    this.seals = [
      [6, 13],
      [6, 16],
      [8, 17, 25],
    ][level];
    const cells = this.grids[0].cells + this.grids[1].cells;
    this.start = [cells.indexOf('A'), 0];
    this.lights = range(cells.length).filter((i) => cells[i] === '*');
    this.end = cells.indexOf('B');
  }
  get area() {
    return this.grids[0].cells.length;
  }
  move([cell, lit]: Position, key: Action) {
    const layer = Math.floor(cell / this.area),
      grid = this.grids[layer];
    const to = step(cell % this.area, key, grid.width, grid.height);
    const z = key === 'P' ? 1 - layer : layer;
    if (to < 0 || this.seals.includes(to) || this.grids[z].cells[to] === '#') return null;
    const dest = to + z * this.area;
    const i = this.lights.indexOf(dest);
    return [dest, i < 0 ? lit : lit | (1 << i)];
  }
  won([at, lit]: Position) {
    return at === this.end && lit === (1 << this.lights.length) - 1;
  }
  status([at, lit]: Position) {
    return `${at < this.area ? 'Near' : 'Far'} sheet   ·   ${this.lights.filter((_, i) => lit & (1 << i)).length} / ${this.lights.length} lights`;
  }
}
