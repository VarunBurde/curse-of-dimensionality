/**
 * Two machines that learn, small enough to see all of. Nothing here is acted: the floor of the island is painted by a real
 * neural network, trained by gradient descent on the lamps the player has set down, and the guesser really has only your past.
 */
export const NEURONS = 5;

/** Two numbers in, up to five neurons (tanh), one guess out (0 blue … 1 gold). */
export class Net {
  /** For each neuron: what it makes of x, of z, and its own leaning. Then what the guess makes of each neuron, and its leaning. */
  readonly w = new Float64Array(NEURONS * 4 + 1);
  readonly awake: boolean[] = [true, false, false, false, false];
  private g = new Float64Array(this.w.length);
  private m = new Float64Array(this.w.length);
  private v = new Float64Array(this.w.length);
  private h = new Float64Array(NEURONS);
  private t = 0;
  constructor() {
    this.forget();
  }
  /** Begin again from the same first guesses, so that friends see the same floor. */
  forget(): void {
    for (let j = 0; j < NEURONS; j++) {
      const a = j * 2.4 + 0.5;
      this.w[j * 4] = 1.2 * Math.cos(a);
      this.w[j * 4 + 1] = 1.2 * Math.sin(a);
      this.w[j * 4 + 2] = 0.4 * Math.sin(j * 3.1 + 1);
      this.w[j * 4 + 3] = j % 2 ? -0.5 : 0.5;
    }
    this.w[NEURONS * 4] = 0;
    this.m.fill(0);
    this.v.fill(0);
    this.t = 0;
  }
  /** How strongly one neuron answers, −1…1. */
  answers(j: number, x: number, z: number): number {
    return this.awake[j] ? Math.tanh(this.w[j * 4] * x + this.w[j * 4 + 1] * z + this.w[j * 4 + 2]) : 0;
  }
  guess(x: number, z: number): number {
    let s = this.w[NEURONS * 4];
    for (let j = 0; j < NEURONS; j++) s += this.w[j * 4 + 3] * (this.h[j] = this.answers(j, x, z));
    return 1 / (1 + Math.exp(-s));
  }
  /** One step downhill (Adam), on every example at once. `data`: x, z, and 0 or 1, one after another. Returns how wrong it was. */
  learn(data: readonly number[]): number {
    const { w, g, h } = this,
      n = data.length / 3;
    if (!n) return 0;
    g.fill(0);
    let loss = 0;
    for (let i = 0; i < data.length; i += 3) {
      const x = data[i],
        z = data[i + 1],
        want = data[i + 2],
        p = this.guess(x, z),
        e = (p - want) / n;
      loss -= Math.log(Math.max(1e-9, want ? p : 1 - p)) / n;
      for (let j = 0; j < NEURONS; j++) {
        if (!this.awake[j]) continue;
        const back = e * w[j * 4 + 3] * (1 - h[j] * h[j]);
        g[j * 4] += back * x;
        g[j * 4 + 1] += back * z;
        g[j * 4 + 2] += back;
        g[j * 4 + 3] += e * h[j];
      }
      g[NEURONS * 4] += e;
    }
    this.t++;
    const a = 1 - 0.9 ** this.t,
      b = 1 - 0.999 ** this.t;
    for (let i = 0; i < w.length; i++) {
      // (a little forgetting keeps every weight, and so every wire in the picture, within bounds)
      const d = g[i] + 4e-4 * w[i];
      this.m[i] = 0.9 * this.m[i] + 0.1 * d;
      this.v[i] = 0.999 * this.v[i] + 0.001 * d * d;
      w[i] -= (0.03 * (this.m[i] / a)) / (Math.sqrt(this.v[i] / b) + 1e-8);
    }
    return loss;
  }
}

/** How many choices back it looks. */
const BACK = 3;
/**
 * Left or right? After Claude Shannon's mind-reading machine (1953): what did you do the last time things stood as they do now?
 * It sees nothing but your earlier choices. Somebody who really tosses a coin it can only guess half the time.
 */
export class Guesser {
  readonly past: number[] = [];
  hits = 0;
  private seen = new Map<string, number>();
  private key(n: number): string {
    return this.past.slice(this.past.length - n).join('') + '/' + n;
  }
  /** 0 left, 1 right: made before you choose. */
  get next(): number {
    for (let n = Math.min(BACK, this.past.length); n >= 0; n--) {
      const lean = this.seen.get(this.key(n)) ?? 0;
      if (lean) return +(lean > 0);
    }
    return 1;
  }
  /** What it had guessed. */
  choose(side: number): number {
    const said = this.next;
    this.hits += +(said === side);
    for (let n = 0; n <= Math.min(BACK, this.past.length); n++) this.seen.set(this.key(n), (this.seen.get(this.key(n)) ?? 0) + (side ? 1 : -1));
    this.past.push(side);
    return said;
  }
  forget(): void {
    this.past.length = this.hits = 0;
    this.seen.clear();
  }
}
