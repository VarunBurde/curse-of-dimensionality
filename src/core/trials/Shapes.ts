import { Action, Grid, Position, Puzzle, range, turns, directions } from './Trial';

/** 0D. The spark is fixed. Its only freedom is the pattern of beats inside it. */
export class Heart implements Puzzle {
  readonly dim = 0;
  controls = { ...turns, P: 'Pulse' };
  goal = 'Match the inner lights to the gold beats outside. A pulse flips every light under an arrow.';
  start: Position;
  target: number;
  mask: number;
  count: number;
  constructor(level: number) {
    this.count = [6, 8, 10][level];
    this.start = [[3], [9], [37]][level];
    this.mask = [1, 0b101, 0b1011][level];
    this.target = [0b111000, 0b11111100, 0b1110000101][level];
  }
  move([n]: Position, key: Action) {
    const shift = key === 'L' ? this.count - 1 : 1;
    return [key === 'P' ? n ^ this.mask : ((n << shift) | (n >> (this.count - shift))) & ((1 << this.count) - 1)];
  }
  won([n]: Position) {
    return n === this.target;
  }
  status([n]: Position) {
    const wrong = (n ^ this.target).toString(2).split('1').length - 1;
    return `${this.count - wrong} / ${this.count} beats in tune`;
  }
}

/** 1D. Only the landing point matters. You can vault the spaces between pearls. */
export class Silk implements Puzzle {
  readonly dim = 1;
  controls = { L: 'Leap left', R: 'Leap right', P: 'Turn around' };
  goal = 'Gather the fireflies and land on the bell. Leap over broken pearls. Turning swaps your two stride lengths.';
  strand: string;
  strides: number[];
  lights: number[];
  start: Position;
  constructor(level: number) {
    this.strand = ['A..*..*.B', 'B.*.X.A..*.*', '.A*XB..X..*..*.'][level];
    this.strides = [
      [2, 3],
      [3, 4],
      [3, 5],
    ][level];
    this.lights = range(this.strand.length).filter((i) => this.strand[i] === '*');
    this.start = [this.strand.indexOf('A'), 0, 0];
  }
  move([x, facing, lit]: Position, key: Action) {
    if (key === 'P') return [x, 1 - facing, lit];
    const to = x + (key === 'L' ? -this.strides[facing] : this.strides[1 - facing]);
    if (!this.strand[to] || this.strand[to] === 'X') return null;
    const i = this.lights.indexOf(to);
    return [to, facing, i < 0 ? lit : lit | (1 << i)];
  }
  won([x, , lit]: Position) {
    return this.strand[x] === 'B' && lit === (1 << this.lights.length) - 1;
  }
  status([, facing, lit]: Position) {
    return this.lights.every((_, i) => lit & (1 << i))
      ? 'All caught · Reach the bell'
      : `← ${this.strides[facing]} pearls    ·    ${this.strides[1 - facing]} pearls →`;
  }
}

/** 2D. Each body collides with walls independently. The mirror rotates between stages. */
export class Twins implements Puzzle {
  readonly dim = 2;
  controls = directions;
  grid: Grid;
  start: Position;
  goal: string;
  constructor(readonly level: number) {
    this.grid = new Grid(
      [
        ['A....B', '.#....', '...#..', '..#...', '.b..a.'],
        ['.....#.', '.....#.', 'A...a..', '..#....', '###b..B'],
        ['.#....##', '...#..B.', '.....#.a', 'A..#..#.', '..#.#..b'],
      ][level]
    );
    this.start = [this.grid.at('A'), this.grid.at('B')];
    this.goal =
      'Guide gold and jade to their own rings. Jade mirrors ' +
      ['left and right', 'up and down', 'both directions'][level] +
      '. Pin one against a wall to move the other.';
  }
  move([a, b]: Position, key: Action) {
    const mirror: Record<Action, Action> = { L: 'R', R: 'L', U: 'D', D: 'U', P: 'P' };
    const flip = key === 'L' || key === 'R' ? this.level !== 1 : this.level !== 0;
    return [this.grid.walk(a, key), this.grid.walk(b, flip ? mirror[key] : key)];
  }
  won([a, b]: Position) {
    return a === this.grid.at('a') && b === this.grid.at('b');
  }
  status([a, b]: Position) {
    return [
      a === this.grid.at('a') ? 'Gold home' : 'Guide gold',
      b === this.grid.at('b') ? 'Jade home' : 'Guide jade',
    ].join('   ·   ');
  }
}

/** 3D. Voxel coordinates are centred integers. The two receivers keep
 * (x,y) and (z,y) respectively, so a quarter-turn has no rounding error. */
export class Lantern implements Puzzle {
  readonly dim = 3;
  controls = { L: 'Spin left', U: 'Tip up', D: 'Tip down', R: 'Spin right' };
  goal = 'Turn the floating sculpture. Fill both dotted outlines with its shadows at the same time.';
  start: Position;
  targets: [number, number];
  constructor(level: number) {
    this.start = [
      [0, 0, 0, 0, 1, 0, 0, -1, 0, 1, -1, 0, 0, 0, 1],
      [0, 0, 0, -1, 0, 0, -1, 1, 0, 1, 0, 0, 1, 0, 1, 1, -1, 1],
      [0, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1, -1, 0, 0, 1, -1, 0, 1, -1, -1, 1],
    ][level];
    let pose = this.start;
    for (const key of ['UR', 'RUL', 'UURR'][level]) pose = this.move(pose, key as Action);
    this.targets = this.project(pose);
  }
  move(p: Position, key: Action) {
    const result: number[] = [];
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i],
        y = p[i + 1],
        z = p[i + 2];
      if (key === 'L') result.push(-z, y, x);
      if (key === 'R') result.push(z, y, -x);
      if (key === 'U') result.push(x, z, -y);
      if (key === 'D') result.push(x, -z, y);
    }
    return result;
  }
  project(p: Position): [number, number] {
    let front = 0,
      side = 0;
    for (let i = 0; i < p.length; i += 3) {
      const centre = (1 - p[i + 1]) * 3 + 1;
      front |= 1 << (centre + p[i]);
      side |= 1 << (centre + p[i + 2]);
    }
    return [front, side];
  }
  won(p: Position) {
    return this.project(p).every((m, i) => this.targets[i] === m);
  }
  status(p: Position) {
    return `${this.project(p).filter((m, i) => m === this.targets[i]).length} / 2 walls matched`;
  }
}

/** 4D. A vertex is a bit for each of x,y,z,w. The fourth edge moves between cubes. */
export class EmberCube implements Puzzle {
  readonly dim = 4;
  controls = { L: 'X', R: 'Y', U: 'Z', D: 'W' };
  goal = 'Collect the embers and reach the bell. Each star burns out behind you. W crosses between the two cubes.';
  start = [0, 1];
  axes: Record<string, number> = { L: 1, R: 2, U: 4, D: 8 };
  lights: number[];
  end: number;
  closed: number;
  constructor(level: number) {
    this.lights = [
      [1, 13],
      [4, 9, 15],
      [10, 2, 4, 14, 9, 15],
    ][level];
    this.end = [15, 2, 6][level];
    this.closed = [0, 1 << 6, (1 << 11) | (1 << 13)][level];
  }
  move([at, trail]: Position, key: Action) {
    const to = at ^ this.axes[key];
    return (trail | this.closed) & (1 << to) ? null : [to, trail | (1 << to)];
  }
  won([at, trail]: Position) {
    return at === this.end && this.lights.every((i) => trail & (1 << i));
  }
  status([at, trail]: Position) {
    return `W ${at & 8 ? 'inner' : 'outer'}   ·   ${this.lights.filter((i) => trail & (1 << i)).length} / ${this.lights.length} embers`;
  }
}

/** 5D. A finite history is also the path of a fully playable delayed shadow. */
export class Duet implements Puzzle {
  readonly dim = 5;
  controls = { ...directions, P: 'Wait' };
  grid: Grid;
  start: Position;
  delay: number;
  pairs: number[][];
  goal: string;
  constructor(level: number) {
    this.grid = new Grid(
      [
        ['..#....', '....#..', 'A..a..b', '.##.#..', '.......'],
        ['.a..b..', '..#..#.', 'A.#....', '....#..', '..d...c'],
        ['..a..#..', '.#..b.e.', 'A..##...', '#..c.#.f', '.d...#..'],
      ][level]
    );
    this.delay = 3 + level;
    this.pairs = ['ab', 'cd', 'ef'].slice(0, level + 1).map((pair) => [this.grid.at(pair[0]), this.grid.at(pair[1])]);
    this.start = [0, ...Array(this.delay + 1).fill(this.grid.at('A'))];
    this.goal = `Visit jade first. Exactly ${this.delay} beats later, land on gold as your echo reaches jade. Each step or wait takes one beat.`;
  }
  move(p: Position, key: Action) {
    const [song, ...trail] = p;
    const at = trail[trail.length - 1];
    const to = this.grid.walk(at, key);
    if (key !== 'P' && to === at) return null;
    const [jade, gold] = this.pairs[song];
    return [song + Number(trail[1] === jade && to === gold), ...trail.slice(1), to];
  }
  won([song]: Position) {
    return song === this.pairs.length;
  }
  status([song]: Position) {
    return `${song} / ${this.pairs.length} duets   ·   ${this.delay} beats behind`;
  }
}
