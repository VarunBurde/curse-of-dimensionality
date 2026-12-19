import { PITCH } from './Atlas';

const SEARCH = [
  [0.12, 0.12],
  [0.85, 0.8],
  [0.35, 0.73],
  [0.67, 0.25],
];
export type Step = 0 | 1 | 2 | 3 | 4 | 5; // north, east, south, west, power, alternate
export const STEPS: Step[] = [0, 1, 2, 3, 4, 5];
export interface Walker {
  at: number;
  mode: number;
  other: number; // echo or twin
  energy: number;
}
export interface CrossingSave extends Walker {
  lit: number;
  cargo: number;
  first: number;
}

export function randomStream(seed: number): () => number {
  let state = seed;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Fixed layouts grow outwards from a spine of junctions. The gaps in the
 * spine have to admit the local power in both directions, including on the
 * return trip with a passenger. Unrelated shortcuts are left for discovery. */
export class Crossing {
  readonly width: number;
  readonly height: number;
  readonly floor: boolean[];
  readonly seal: number[]; // -1 for a plain tile
  readonly start: number;
  readonly exit: number;
  readonly lights: number[] = [];
  readonly strands = new Set<number>();
  readonly junctions = new Set<number>();
  readonly full: number;
  readonly directions: number[];
  state: CrossingSave;
  private history: Walker[] = [];

  constructor(
    readonly dim: number,
    readonly leg: number,
    saved?: CrossingSave,
    first = -1
  ) {
    if (dim === 3) throw new RangeError('The temple has its own arena');
    const rand = randomStream(3257 + dim * 487 + leg * 1111);
    const w = (this.width = 21 + leg * 4);
    const h = (this.height = 15 + leg * 2);
    this.directions = [-w, 1, w, -1];
    this.floor = Array(w * h).fill(false);
    this.seal = Array(w * h).fill(-1);
    const cells: number[] = [];
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) cells.push(y * w + x);
    const middle = 2 * Math.floor(h / 4) * w + 2 * Math.floor(w / 4);
    this.start = leg === 1 ? middle : (h - 1) * w;
    this.exit = leg === 1 ? 0 : w - 1;
    const stack = [this.start];
    this.floor[this.start] = true;
    while (stack.length) {
      const p = stack[stack.length - 1];
      const available = this.directions.map((d) => this.offset(p, 2 * d)).filter((n) => n >= 0 && !this.floor[n]);
      if (!available.length) {
        stack.pop();
        continue;
      }
      const next = available[Math.floor(rand() * available.length)];
      this.floor[(p + next) / 2] = this.floor[next] = true;
      stack.push(next);
    }
    for (const p of cells) {
      for (const d of [1, w]) {
        const n = this.offset(p, 2 * d);
        if (n < 0) continue;
        const i = p + d;
        if (rand() < (dim === 9 ? 0.42 : 0.19)) this.floor[i] = true;
        if (!this.floor[i]) continue;
        if (dim === 1 && d === w) {
          this.strands.add(p);
          this.strands.add(n);
        }
        if ((dim === 2 || dim === 8) && rand() < 0.39) this.floor[i] = false;
        if ((dim === 0 || dim === 4 || dim === 10) && rand() < 0.62)
          this.seal[i] = Math.floor(rand() * (dim === 10 ? 2 : 3));
        if ((dim === 5 || dim === 11) && rand() < 0.46) this.seal[i] = 0;
      }
    }
    // Split the sheet into independent islands. Every cut has a reflected
    // stone exactly opposite it. Each quadrant is connected internally.
    if (dim === 7 || dim === 11 || dim === 10) {
      const cutX = 2 * Math.floor(w / 4) + 1,
        cutY = 2 * Math.floor(h / 4) + 1;
      for (let y = 0; y < h; y++) this.floor[y * w + cutX] = false;
      if (dim !== 11) for (let x = 0; x < w; x++) this.floor[cutY * w + x] = false;
      for (const p of cells) {
        const x = p % w,
          y = Math.floor(p / w);
        if (x === cutX - 1 || x === cutX + 1) {
          if (y + 2 < h && (dim === 11 || y + 1 !== cutY)) this.floor[p + w] = true;
        }
        if (dim !== 11 && (y === cutY - 1 || y === cutY + 1)) {
          if (x + 2 < w && x + 1 !== cutX) this.floor[p + 1] = true;
        }
      }
    }
    for (const p of cells) {
      const exits = this.directions.filter((d) => this.floor[this.offset(p, d)]);
      if (exits.length !== 2 || exits[0] !== -exits[1]) this.junctions.add(p);
    }

    // The search spreads lights over the whole archipelago. The ferry
    // starts inland. The procession alternates banks in a precise order.
    const count = [4, 3, 5][leg];
    const anchors =
      leg === 0
        ? SEARCH
        : leg === 1
          ? [
              [0.06, 0.83],
              [0.88, 0.15],
              [0.91, 0.88],
            ]
          : [
              [0.84, 0.8],
              [0.12, 0.16],
              [0.9, 0.45],
              [0.11, 0.58],
              [0.52, 0.08],
            ];
    for (const [ax, ay] of anchors) {
      const x = ax * w + rand() * 2 - 1,
        y = ay * h + rand() * 2 - 1;
      const distance = (p: number) => Math.hypot((p % w) - x, Math.floor(p / w) - y);
      const candidates = cells.filter(
        (p) => p !== this.start && p !== this.exit && !this.lights.includes(p) && (dim !== 9 || this.junctions.has(p))
      );
      this.lights.push(candidates.sort((a, b) => distance(a) - distance(b))[0]);
    }
    this.full = (1 << count) - 1;
    this.state = { ...this.spawn(), lit: 0, cargo: -1, first };
    if (saved && this.valid(saved)) this.state = { ...saved, first: leg > 0 ? first : saved.first };
    this.land();
  }

  private offset(p: number, d: number): number {
    const to = p + d;
    return to < 0 ||
      to >= this.floor.length ||
      (Math.abs(d) <= 2 && Math.floor(p / this.width) !== Math.floor(to / this.width))
      ? -1
      : to;
  }

  private spawn(): Walker {
    return { at: this.start, mode: 0, other: this.dim === 6 ? this.exit : -1, energy: 3 };
  }

  private valid(s: CrossingSave): boolean {
    return (
      [s.at, s.other, s.lit, s.cargo, s.mode, s.energy, s.first].every(Number.isInteger) &&
      s.first >= -1 &&
      s.first < 4 &&
      (this.floor[s.at] || (this.dim === 8 && s.at >= 0 && s.at < this.floor.length)) &&
      (s.other === -1 ? this.dim !== 6 : this.floor[s.other]) &&
      s.lit >= 0 &&
      s.lit <= this.full &&
      s.cargo >= -1 &&
      s.cargo < this.lights.length &&
      s.energy >= 0 &&
      s.energy <= 3 &&
      s.mode >= 0 &&
      s.mode <= 2
    );
  }

  /** The echo's projection drops a coordinate. A bridge lit in either view becomes solid. */
  solid(p: number, s: Walker = this.state): boolean {
    if (!this.floor[p]) return false;
    if (this.seal[p] === -1 || p === s.at) return true;
    if (this.dim === 5 || this.dim === 11) {
      return (
        s.other >= 0 &&
        (p % this.width === s.other % this.width || Math.floor(p / this.width) === Math.floor(s.other / this.width))
      );
    }
    return s.mode === this.seal[p];
  }

  next(s: Walker, key: Step): Walker | null {
    const { at, mode, other, energy } = s;
    const w = this.width,
      h = this.height;
    const d = this.directions[key];
    const dim = this.dim;
    if (dim === 1 && (key >= 4 || ![1, 3].includes(key))) {
      const delta = key === 5 || key === 0 ? -w : w;
      if (!this.strands.has(at) || !this.floor[at + delta]) return null;
      return { ...s, at: at + 2 * delta };
    }
    if (key >= 4) {
      if (dim === 7 || (dim === 11 && key === 4)) {
        const to = key === 4 ? at + w - 1 - 2 * (at % w) : at + w * (h - 1 - 2 * Math.floor(at / w));
        return to !== at && this.solid(to, s) ? { ...s, at: to } : null;
      }
      if (key === 5 && dim !== 11) return null;
      if (dim === 5 || dim === 11) return other === at ? null : { ...s, other: at };
      if (dim === 6) return at === other ? null : { ...s, at: other, other: at };
      if ((dim === 4 || dim === 10) && this.seal[at] >= 0) return null;
      return { ...s, mode: (mode + 1) % (dim === 0 || dim === 4 ? 3 : 2) };
    }
    let p = this.offset(at, d);
    if (dim === 10 && mode === 0 && p < 0) p = at - d * (Math.abs(d) === 1 ? w - 1 : h - 1);
    if (dim === 2 && mode === 1) {
      const land = this.offset(at, d * 2);
      return !this.floor[p] && this.floor[land] ? { ...s, at: land, mode: 0 } : null;
    }
    if (dim === 6) {
      const twin = this.offset(other, -d);
      if (!this.floor[p] && !this.floor[twin]) return null;
      return { ...s, at: this.floor[p] ? p : at, other: this.floor[twin] ? twin : other };
    }
    if (dim === 8 && p >= 0) {
      if (this.floor[p]) return { ...s, at: p, mode: 0, energy: Math.min(3, energy + 1) };
      return mode && energy ? { ...s, at: p, energy: energy - 1 } : null;
    }
    if (!this.solid(p, s)) return null;
    if (dim === 9) {
      while ((!mode || !this.junctions.has(p)) && this.floor[this.offset(p, d)]) p += d;
      return { ...s, at: p, mode: 0 };
    }
    return { ...s, at: p, mode: dim === 0 ? (mode + 1) % 3 : mode };
  }

  get litCount(): number {
    return this.lights.filter((_, i) => this.state.lit & (1 << i)).length;
  }

  get complete(): boolean {
    return this.state.lit === this.full && this.state.at === this.exit;
  }

  get targets(): number[] {
    const s = this.state;
    if (s.lit === this.full) return [this.exit];
    if (s.cargo >= 0) return [this.start];
    const rest = this.lights.filter((_, i) => !(s.lit & (1 << i)));
    return this.leg === 2 ? rest.slice(0, 1) : rest;
  }

  private land(): void {
    const s = this.state;
    if (s.cargo >= 0) {
      if (s.at === this.start || (this.dim === 6 && s.other === this.start)) {
        s.lit |= 1 << s.cargo;
        s.cargo = -1;
      }
      return;
    }
    // In the world of choices, moonlight belongs to the other life.
    for (const p of this.targets) {
      const i = this.lights.indexOf(p);
      if (i < 0 || (this.dim === 6 && i % 2 ? s.other : s.at) !== p) continue;
      if (this.leg === 0 && s.first < 0) s.first = i;
      if (this.leg === 1) s.cargo = i;
      else s.lit |= 1 << i;
      break;
    }
  }

  move(key: Step): boolean {
    const after = this.next(this.state, key);
    if (!after || this.complete) return false;
    const before = this.state;
    this.history.push(before);
    if (this.history.length > 160) this.history.shift();
    this.state = { ...this.state, ...after };
    this.land();
    if (before.cargo !== this.state.cargo || before.lit !== this.state.lit) this.history.length = 0;
    return true;
  }

  /** Rewards survive backtracking and rescue. Only position and power rewind. */
  undo(recall = false): void {
    if (!recall && !this.history.length) return;
    const last = recall ? null : this.history.pop();
    if (!last) {
      this.history.length = 0;
      Object.assign(this.state, this.spawn(), { cargo: -1 });
    } else {
      const { at, mode, other, energy } = last;
      Object.assign(this.state, { at, mode, other, energy });
    }
    this.land();
  }

  /** The first lamp stays at the same compass point as the world grows.
   * Match a landing in the new layout, never a gap or a locked bridge. */
  get anchor(): number {
    const i = this.state.first;
    if (i < 0) return -1;
    if (this.leg === 0) return this.lights[i];
    const [u, v] = SEARCH[i];
    let best = Infinity,
      tile = -1;
    for (let y = 0; y < this.height; y += 2)
      for (let x = 0; x < this.width; x += 2) {
        const p = y * this.width + x;
        const distance = (u * this.width - x) ** 2 + (v * this.height - y) ** 2;
        if (distance < best && p !== this.exit && p !== this.start && !this.lights.includes(p)) {
          tile = p;
          best = distance;
        }
      }
    return tile;
  }

  warp(): boolean {
    const at = this.anchor;
    if (at < 0 || at === this.state.at || this.complete) return false;
    this.history.push(this.state);
    this.state = { ...this.state, at };
    this.land();
    return true;
  }

  share(lit: number, first = -1, host = false): void {
    if (
      this.leg === 0 &&
      (host || this.state.first < 0) &&
      Number.isInteger(first) &&
      first >= 0 &&
      first < 4 &&
      lit & (1 << first)
    )
      this.state.first = first;
    this.state.lit |= lit & this.full;
    if (this.state.cargo >= 0 && this.state.lit & (1 << this.state.cargo)) this.state.cargo = -1;
    this.land();
  }

  status(): string {
    const { mode, energy } = this.state;
    switch (this.dim) {
      case 0:
      case 4:
        return PITCH[mode];
      case 2:
        return mode ? 'Ready to leap' : 'Walking';
      case 6:
        return 'Gold · you   /   Blue · twin';
      case 8:
        return (mode ? 'Forging' : 'Walking') + ' · ' + energy + '/3';
      case 9:
        return mode ? 'Brake armed' : 'Free fall';
      case 10:
        return mode ? 'Tall · Rose' : 'Tiny · Jade';
      default:
        return '';
    }
  }

  /** Search the real movement graph, including power state. A hint follows
   * the current player, even after a detour, undo or a friend's delivery. */
  route(): Step[] {
    const targets = this.targets;
    const twin = this.dim === 6 && this.state.cargo < 0 && this.state.lit !== this.full;
    const match = (s: Walker) =>
      targets.some(
        (p) =>
          (twin && this.lights.indexOf(p) % 2 ? s.other : s.at) === p ||
          (this.dim === 6 && this.state.cargo >= 0 && s.other === p)
      );
    const size = this.floor.length;
    const key = (s: Walker) => s.at + size * (s.other + 1 + (size + 1) * (s.mode + 3 * s.energy));
    const queue: Walker[] = [this.state];
    const from = [-1],
      via: Step[] = [];
    const seen = new Set([key(this.state)]);
    for (let i = 0; i < queue.length; i++) {
      const s = queue[i];
      if (match(s)) {
        const path: Step[] = [];
        for (let j = i; j > 0; j = from[j]) path.push(via[j]);
        return path.reverse();
      }
      for (const action of STEPS) {
        if (this.dim === 1 && (action === 0 || action === 2)) continue;
        const n = this.next(s, action);
        if (n && !seen.has(key(n))) {
          seen.add(key(n));
          from.push(i);
          via[queue.length] = action;
          queue.push(n);
        }
      }
    }
    return [];
  }
}
