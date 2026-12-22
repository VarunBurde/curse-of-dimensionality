/** The twelve climbs of Story mode, laid out as data. Everything is an upright box, so the
 * rules, the picture and the tests all read the same world. */

export interface Piece {
  x: number;
  y: number;
  z: number;
  /** Half sizes. */
  a: number;
  b: number;
  c: number;
  look: 'floor' | 'wall' | 'gate' | 'tile' | 'crumble' | 'mover';
  /** Exists only in this sheet of the world (4D slices, 11D branes). */
  layer?: number;
  /** Exists only on this beat of the drum (0D). */
  beat?: number;
  /** Closed until this gate opens. */
  gate?: number;
  /** Slides this far along x and z, there and back. */
  sway?: { x: number; z: number; period: number; phase: number };
  /** Too smooth to run or climb. */
  slick?: boolean;
}
export interface Hazard {
  /** An axe swings on a chain; thorns rise and sink (period 0: always out). */
  kind: 'axe' | 'thorns';
  x: number;
  y: number;
  z: number;
  /** Axe: the way it swings, times its reach. Thorns: half sizes. */
  a: number;
  c: number;
  period: number;
  phase: number;
}
export interface Spot {
  x: number;
  y: number;
  z: number;
  dir: number;
}
/** One step of the way through: where to be, and what to do there. */
export interface Node extends Spot {
  act: 'go' | 'jump' | 'run' | 'climb' | 'kick' | 'vine' | 'axe' | 'thorns' | 'ferry' | 'power' | 'plate' | 'gate' | 'air' | 'forge';
}
export interface Gate {
  plates: Spot[];
}
/** One straight stretch of the rail the climb is played on. */
export interface Leg {
  x: number;
  z: number;
  dir: number;
  len: number;
}
/** The one place with two lanes: this side of the glass and the other. */
export interface Mirror {
  leg: number;
  /** Metres along the leg where the lanes part and where they meet. */
  from: number;
  to: number;
  /** Which lane each end opens on (−1 into the picture, 1 toward you). */
  first: number;
  last: number;
  axis: 'x' | 'z';
  at: number;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}
export interface Course {
  pieces: Piece[];
  hazards: Hazard[];
  tirthas: Spot[];
  drops: Spot[];
  vines: Spot[];
  knots: Spot[];
  folds: [Spot, Spot][];
  mirrors: Mirror[];
  gates: Gate[];
  route: Node[];
  exit: Spot;
  /** 2.5D: the world has depth, the play does not. Feet stay on this line; it bends at the corners. */
  legs: Leg[];
  /** Sparks of light along the way: arcs over the leaps, lines on the flat. */
  sparks: { x: number; y: number; z: number }[];
}

/** 0 north (−z), 1 east, 2 south, 3 west. */
export const AHEAD: readonly [number, number][] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
export const BEAT = 2.6;
export const DROP = 11;
/** How far behind the lane a wall you can run on stands: within reach of a body on the line. */
const LANE_WALL = 0.68;
/** How far each lane of the twin worlds lies from the middle. */
export const LANE = 2.2;

class Builder {
  c: Course = { pieces: [], hazards: [], tirthas: [], drops: [], vines: [], knots: [], folds: [], mirrors: [], gates: [], route: [], exit: { x: 0, y: 0, z: 0, dir: 0 }, sparks: [], legs: [{ x: 0, z: 0, dir: 0, len: Infinity }] };
  private x = 0;
  private y = 0;
  private z = 0;
  private d = 0;
  private n = 0;

  constructor(readonly dim: number) {}

  /** A point `f` ahead, `r` to the right and `u` up from the edge we have built to. */
  at(f: number, r = 0, u = 0): Spot {
    const [fx, fz] = AHEAD[this.d];
    return { x: this.x + fx * f - fz * r, y: this.y + u, z: this.z + fz * f + fx * r, dir: this.d };
  }
  box(f0: number, f1: number, r0: number, r1: number, bottom: number, top: number, look: Piece['look'], more: Partial<Piece> = {}): Piece {
    const m = this.at((f0 + f1) / 2, (r0 + r1) / 2, (bottom + top) / 2),
      along = (f1 - f0) / 2,
      across = (r1 - r0) / 2,
      side = this.d % 2 === 1;
    const p: Piece = { x: m.x, y: m.y, z: m.z, a: side ? along : across, b: (top - bottom) / 2, c: side ? across : along, look, ...more };
    this.c.pieces.push(p);
    return p;
  }
  node(act: Node['act'], f: number, r = 0, u = 0): void {
    this.c.route.push({ ...this.at(f, r, u), act });
  }
  go(f: number, u = 0): void {
    const p = this.at(f, 0, u);
    this.x = p.x;
    this.y = p.y;
    this.z = p.z;
  }
  hazard(kind: Hazard['kind'], f: number, r: number, u: number, along: number, across: number, period: number, phase: number): void {
    const p = this.at(f, r, u),
      side = this.d % 2 === 1;
    this.c.hazards.push({ kind, x: p.x, y: p.y, z: p.z, a: side ? along : across, c: side ? across : along, period, phase });
  }

  // ── plain stone ────────────────────────────────────────────────────────
  floor(len = 5, w = 4.4): void {
    this.box(0, len, -w / 2, w / 2, -1.2, 0, 'floor');
    this.node('go', len - 0.9);
    this.go(len);
  }
  /** A corner: a square to turn on, then on in the new direction. */
  turn(way: 1 | -1): void {
    this.box(0, 4.8, -2.4, 2.4, -1.2, 0, 'floor');
    this.node('go', 2.4);
    this.go(2.4);
    const leg = this.c.legs[this.c.legs.length - 1];
    leg.len = Math.abs(this.x - leg.x) + Math.abs(this.z - leg.z);
    this.d = (this.d + way + 4) % 4;
    this.c.legs.push({ x: this.x, z: this.z, dir: this.d, len: Infinity });
    this.go(2.4);
  }
  /** Holy water: rest, and the place you come back to. */
  tirtha(): void {
    this.box(0, 6.4, -3, 3, -1.2, 0, 'floor');
    this.c.tirthas.push(this.at(3.2));
    this.node('go', 3.2);
    this.node('go', 5.6);
    this.go(6.4);
  }
  gap(g = 3.4, up = 0): void {
    this.node('jump', -0.4);
    this.go(g, up);
    this.node('go', 0.9);
  }
  /** An amṛta drop off the easy line. */
  drop(f: number, r: number, u: number): void {
    this.c.drops.push(this.at(f, r, u));
  }

  // ── the moves ──────────────────────────────────────────────────────────
  /** A wall behind a chasm: leap, and run along it. */
  run(len = 9.5): void {
    this.box(-1.4, len - 1.4, -1.4, -LANE_WALL, -4, 4.6, 'wall');
    this.node('run', -0.6);
    this.go(len);
    this.node('go', 1);
  }
  /** Run on one wall, spring to the next, run on. */
  weave(): void {
    this.box(-1.4, 6.6, -1.4, -LANE_WALL, -4, 6, 'wall');
    this.box(8, 14.6, -1.4, -LANE_WALL, -4, 6.6, 'wall');
    this.node('run', -0.6);
    this.node('air', 5.4);
    this.go(16);
    this.node('go', 1.2);
  }
  /** Too high to jump: run up the face and pull yourself over. */
  climb(up = 3.8): void {
    this.box(0, 4, -2.2, 2.2, -1.2, up, 'floor');
    this.node('climb', -0.8);
    this.go(0, up);
    this.node('go', 1.4);
    this.go(4);
  }
  /** Two faces, one behind the other: kick from one to the other to the top. */
  chimney(up = 6.6): void {
    this.box(-4.0, -3.2, -2.2, 2.2, 2.5, up + 2.4, 'wall');
    this.box(0, 4, -2.2, 2.2, -1.2, up, 'floor');
    this.node('kick', -0.8);
    this.go(0, up);
    this.node('go', 1.4);
    this.go(4);
  }
  /** Banyan roots hang over the drop: never the same crossing twice running. */
  vines(): void {
    const root = (f: number, u = 0): void => {
      this.c.vines.push(this.at(f, 0, 3.1 + u));
      this.node('vine', f, 0, 1 + u);
    };
    this.node('jump', -0.4);
    switch ((this.dim + this.swings++) % 4) {
      case 0: // one great swing over a wide drop: build it up, then fly
        root(2.8);
        this.go(2.8 + 6.6);
        break;
      case 1: // from root to root, the second higher
        root(2.7);
        root(8.6, 0.5);
        this.go(8.6 + 5.2, 0.5);
        break;
      case 2: // up onto a high bank
        root(2.8);
        this.go(2.8 + 4.6, 1.9);
        break;
      case 3: // out and down, a long fall to a low bank
        root(2.7, 0.3);
        this.go(2.7 + 7.4, -2.4);
        break;
    }
    this.floorHere(4);
  }
  private swings = 0;
  /** Paraśurāma's axes swing across a narrow bridge. */
  axes(n = 3, period = 2.4, w = 3): void {
    const len = 1.6 + 3.4 * n;
    this.box(0, len, -w / 2, w / 2, -1.2, 0, 'floor');
    for (let i = 0; i < n; i++) {
      this.node('axe', 0.7 + 3.4 * i);
      this.hazard('axe', 2.4 + 3.4 * i, 0, 1, 0, 2.7, period, (i * 0.37) % 1);
    }
    this.node('go', len - 0.6);
    this.go(len);
  }
  /** Thorns of the Śālmali tree rise and sink. */
  thorns(n = 2, period = 2.6): void {
    const len = 1.8 + 3.6 * n;
    this.box(0, len, -1.9, 1.9, -1.2, 0, 'floor');
    for (let i = 0; i < n; i++) {
      this.node('thorns', 1 + 3.6 * i);
      this.hazard('thorns', 2.7 + 3.6 * i, 0, 0, 0.85, 1.9, period, (i * 0.45) % 1);
    }
    this.node('go', len - 0.6);
    this.go(len);
  }
  beam(len = 7): void {
    this.box(0, len, -0.42, 0.42, -0.7, 0, 'floor');
    this.node('go', len - 0.4);
    this.go(len);
  }
  /** Old tiles: they hold one breath. */
  crumble(n = 4): void {
    for (let i = 0; i < n; i++) this.box(2.3 * i + 0.1, 2.3 * i + 2.2, -1.2, 1.2, -0.5, 0, 'crumble');
    this.go(2.3 * n);
    this.node('go', 0.8);
  }
  /** A stone that rows itself from bank to bank, along the way: from the side, that is a leap you can time. */
  ferry(period = 5): void {
    const [fx, fz] = AHEAD[this.d];
    const p = this.box(3.1, 5.9, -1.4, 1.4, -0.6, 0, 'mover');
    p.sway = { x: fx * 2.4, z: fz * 2.4, period, phase: this.n++ * 0.3 };
    this.node('ferry', -0.5);
    this.node('ferry', 4.5);
    this.go(9);
    this.node('go', 1);
  }
  /** A torana that opens only while every lotus plate is lit at once: two on high blocks, one at its foot. */
  court(): void {
    const g = this.c.gates.length,
      high = 2.7;
    this.box(0, 16, -3, 3, -1.2, 0, 'floor');
    this.box(3, 5.6, -2.2, 2.2, 0, high, 'floor');
    this.box(8.4, 11, -2.2, 2.2, 0, high, 'floor');
    this.box(15.1, 15.7, -2.4, 2.4, 0, 6.5, 'gate', { gate: g, slick: true });
    this.c.gates.push({ plates: [this.at(4.3, 0, high), this.at(9.7, 0, high), this.at(13, 0, 0)] });
    this.node('go', 1);
    this.node('climb', 2.2);
    this.node('plate', 4.3, 0, high);
    this.node('jump', 5.2, 0, high);
    this.node('plate', 9.7, 0, high);
    this.node('go', 12.4);
    this.node('gate', 14.3);
    this.node('go', 16.5);
    this.go(16);
  }

  // ── one power for each world ───────────────────────────────────────────
  power(size = 0): void {
    const n = 3 + size;
    switch (this.dim) {
      case 0: // Nāda: stones that exist only on their beat of the drum
        this.node('power', -0.5);
        for (let i = 0; i < n; i++) {
          this.box(1.8 + 4.2 * i, 4.4 + 4.2 * i, -1.3, 1.3, -0.5, 0, 'tile', { beat: i % 2 });
          this.node('jump', i ? 4.2 * i - 0.2 : -0.4);
        }
        this.node('jump', 4.2 * n - 0.2);
        this.go(4.2 * n + 1.8);
        this.node('go', 0.9);
        break;
      case 1: // Ananta: silk from knot to knot
        for (let i = 0; i < n - 1; i++) {
          this.c.knots.push(this.at(8 + 9 * i, 0, 3.4));
          this.node('power', i ? 9 * i - 1 : -0.6, 0, i ? 3 : 0);
        }
        this.go(8 + 9 * (n - 2) + 3.2);
        this.node('go', 1.6);
        break;
      case 2: // Garuḍa: a second beat of the wings in mid-air
        for (let i = 0; i < n - 1; i++) {
          this.node('jump', -0.4);
          this.node('air', 3, 0, 1);
          this.go(7.4, i ? 1 : 0);
          this.floorHere(4);
        }
        break;
      case 3: // Chāyā holds one plate while you stand on the other
        this.court();
        break;
      case 4: // Māyā: three sheets of one world
      case 11: // two sheets, breathing
        this.sheets(n + 1, this.dim === 4 ? 3 : 2);
        break;
      case 5: // Stambhana: axes too fast to pass until time holds its breath
        this.node('power', -0.8);
        this.axes(n + 1, 0.62);
        break;
      case 6: // The Aśvins: your twin stands where a mirror would put you
        this.twins(n);
        break;
      case 7: // Gaṅgā folds a far bank onto this one
        for (let i = 0; i < 2 + size; i++) {
          const a = this.at(-1.4);
          this.node('power', -1.4);
          this.go(13, i % 2 ? -2 : 4);
          const b = this.at(1.6);
          this.c.folds.push([a, b]);
          this.floorHere(6.5);
        }
        break;
      case 8: // Viśvakarman: make the stone you need
        this.node('jump', -0.4);
        for (let i = 0; i < n - 1; i++) this.node('forge', 4.4 * (i + 1), 0, 0);
        this.go(4.4 * n - 0.6);
        this.node('go', 1);
        break;
      case 9: // Laghimā: lighter than cotton
        this.node('power', -1.2);
        this.node('jump', -0.4);
        this.go(9.4, 1.4);
        this.node('power', 1.6);
        this.floorHere(6);
        if (size) {
          this.node('power', -1.2);
          this.node('jump', -0.4);
          this.go(10, 1.6);
          this.node('power', 1.6);
          this.floorHere(5);
        }
        break;
      case 10: // Aṇimā: small enough for the gap beneath the wall
        this.box(0, 12, -2.2, 2.2, -1.2, 0, 'floor');
        this.box(3, 9, -2.2, 2.2, 1.05, 6.8, 'wall', { slick: true });
        this.node('power', 1.4);
        this.node('go', 9.9);
        this.node('power', 10.6);
        this.go(12);
        break;
    }
  }
  private floorHere(len: number): void {
    this.box(0, len, -2.2, 2.2, -1.2, 0, 'floor');
    this.node('go', Math.min(1.8, len - 1));
    this.go(len);
  }
  private sheets(n: number, layers: number): void {
    for (let i = 0; i < n; i++) {
      this.box(1.9 + 4.4 * i, 4.6 + 4.4 * i, -1.4, 1.4, -0.5, 0, 'tile', { layer: (i + 1) % layers });
      this.node('jump', i ? 4.4 * i - 0.1 : -0.4);
      this.node('air', 4.4 * i + 1.4, 0, 1);
    }
    this.node('jump', 4.4 * n - 0.1);
    this.go(4.4 * n + 1.9);
    this.node('go', 0.9);
  }
  private twins(n: number): void {
    const step = 5.2;
    this.box(-0.0, 1.4, -4, 4, -1.2, 0, 'floor');
    this.box(1.4, step * n + 1.4, -0.3, 0.3, -4, 6, 'wall', { slick: true });
    const a = this.at(0),
      b = this.at(step * n + 1.6);
    const wide = 4.5,
      across = this.d % 2 === 1;
    const leg = this.c.legs[this.c.legs.length - 1],
      from = Math.abs(this.x - leg.x) + Math.abs(this.z - leg.z);
    this.c.mirrors.push({
      leg: this.c.legs.length - 1,
      from: from - 0.4,
      to: from + step * n + 3.2,
      first: -1,
      last: (n - 1) % 2 ? 1 : -1,
      axis: across ? 'z' : 'x',
      at: across ? this.z : this.x,
      x0: Math.min(a.x, b.x) - (across ? 0 : wide),
      x1: Math.max(a.x, b.x) + (across ? 0 : wide),
      z0: Math.min(a.z, b.z) - (across ? wide : 0),
      z1: Math.max(a.z, b.z) + (across ? wide : 0),
    });
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1;
      this.box(1.4 + step * i, 1.4 + step * (i + 1) + (i < n - 1 ? 1.6 : 0), Math.min(1 * s, 3.4 * s), Math.max(1 * s, 3.4 * s), -1.2, 0, 'floor');
      if (!i) this.node('go', 0.7, 2.2 * s);
      this.node('go', 1.4 + step * i + 1.6, 2.2 * s);
      if (i < n - 1) this.node('power', step * (i + 1) + 2.2, 2.2 * s);
      else this.node('go', step * n + 0.8, 2.2 * s);
    }
    this.go(step * n + 1.4);
    this.box(0, 4, -4, 4, -1.2, 0, 'floor');
    this.node('go', 2);
    this.go(4);
  }

  /** They show the line a good climb takes, before you know the way. */
  private light(): void {
    const { route, sparks, pieces } = this.c;
    const HOPS = ['jump', 'run', 'air', 'vine', 'forge'];
    for (let i = 0; i + 1 < route.length; i++) {
      const a = route[i],
        b = route[i + 1],
        far = Math.hypot(b.x - a.x, b.z - a.z);
      const hop = HOPS.includes(a.act);
      if ((!hop && a.act !== 'go') || ['plate', 'gate', 'climb', 'kick'].includes(b.act) || Math.abs(b.y - a.y) > 2 || far < 2.4 || far > 14) continue;
      const n = Math.max(2, Math.round(far / 1.7));
      for (let j = 1; j < n; j++) {
        const u = j / n,
          s = { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u + 0.9 + (hop ? Math.sin(u * Math.PI) * (a.act === 'vine' ? 1.7 : 1.1) : 0), z: a.z + (b.z - a.z) * u };
        if (!pieces.some((p) => Math.abs(s.x - p.x) < p.a + 0.2 && Math.abs(s.y - p.y) < p.b + 0.2 && Math.abs(s.z - p.z) < p.c + 0.2)) sparks.push(s);
      }
    }
  }

  end(): Course {
    this.box(0, 9, -4, 4, -1.2, 0, 'floor');
    this.node('go', 6);
    this.c.exit = this.at(6);
    this.light();
    return this.c;
  }
}

/** Each climb opens with its power on safe ground, leans on it, then mixes it with the moves.
 * f floor · g gap · r/l run right/left · w weave · c climb · k chimney · v vines · x axes ·
 * s thorns · b beam · t old tiles · o ferry · P power · Q longer power · C court · T tīrtha ·
 * > < corners · u step up · + an amṛta drop */
const PLANS: string[] = [
  'fgfP>fT+gfcfr>fPTfgfxf<fCTfvf>tfQT',
  'fgfP>frfT+Pf<cfgfsTfCf>frflfTPfvf<kfQT',
  'fPfgf>fTcfP+xf<frfTwf>fCfTPfbfkf<oTfQT',
  'fgfr>flfcT+fvfkf<sfTwfxf>fPfTofrfkf<fvftfTfPwT',
  'fPfcf>fT+rfPfxf<fCfTkfPf>fwfTvfQT',
  'fxfP>fT+ofPfcf<fsfTCfwf>fPTfkfofQfT',
  'fPfgf>fT+rfcfPf<fTxfCfTfvf>fPkfTsfwfQT',
  'fPfrf>fT+PfsfTf<cfwfCTfof>fPxfTfkfQT',
  'fPfgf>fT+cfPfxf<fvfTCfPf>fwfTfkfsfQT',
  'fPfrf>fT+Pfxfcf<fTvfCfTfPf>fwfTkfofQT',
  'fPfcf>fT+rfPfsf<fTwfCfTfPf>fxfvfTkfPbQT',
  'fPfrf>fT+wfPfkf<fCfTxfvfPf>fTofcfwfTsftfkfQT',
];

const cache: Course[] = [];
export function course(dim: number): Course {
  if (cache[dim]) return cache[dim];
  const b = new Builder(dim);
  b.box(-3, 0, -2.2, 2.2, -1.2, 0, 'floor');
  let wide = 0;
  // Then a second half: the same moves again from the first tīrtha on, turning the other way, so the
  // climb goes on rising instead of doubling back (the courses test checks it never crosses itself).
  const plan = PLANS[dim],
    mid = plan.slice(plan.indexOf('+') + 1, -1).replace(/[<>]/g, (t) => (t === '>' ? '<' : '>'));
  let before = '';
  for (const s of plan + 'f' + mid + 'T') {
    // The wall you kick from needs the straight behind it: never right on a corner.
    if (s === 'k' && (before === '<' || before === '>')) b.floor(4);
    before = s;
    switch (s) {
      case 'f': b.floor(4 + (wide++ % 3)); break;
      case 'g': b.gap(); break;
      case 'r': case 'l': b.run(); break;
      case 'w': b.weave(); break;
      case 'c': b.climb(); break;
      case 'k': b.chimney(); break;
      case 'v': b.vines(); break;
      case 'x': b.axes(2 + (dim > 3 ? 1 : 0), 2.8 - dim * 0.05); break;
      case 's': b.thorns(2 + (dim > 6 ? 1 : 0)); break;
      case 'b': b.beam(); break;
      case 't': b.crumble(); break;
      case 'o': b.ferry(); break;
      case 'P': b.power(); break;
      case 'Q': b.power(1); break;
      case 'C': b.court(); break;
      case 'T': b.tirtha(); break;
      case '>': b.turn(1); break;
      case '<': b.turn(-1); break;
      case '+': b.drop(-1.5, 0, 3); break;
    }
  }
  return (cache[dim] = b.end());
}
