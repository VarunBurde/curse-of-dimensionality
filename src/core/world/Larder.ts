import type { Explorer } from './Explorer';
import type { Fight } from './Fight';
import { FOLK, STEEDS, townSolids } from './Towns';
import { SEA, TOWNS, ground } from './Land';
import { box, outside, type Solid } from './Solid';

/** Everything that goes in a larder. The order is what is saved: add at the end. */
export interface Good {
  name: string;
  shelf: 'raw' | 'meal' | 'potion';
  /** What it does, in the fewest words. */
  does: string;
  about: string;
  /** Coins, where it is sold, and what a stall gives for it. */
  buy?: number;
  sell: number;
  most: number;
  hearts?: number;
  /** Seconds of each good it does you. */
  swift?: number;
  roused?: number;
  fed?: number;
  twice?: number;
  shell?: [blows: number, seconds: number];
  /** Works by itself, when you fall. */
  saves?: boolean;
}
const raw = (name: string, about: string, sell: number, buy?: number): Good => ({ name, shelf: 'raw', does: 'For cooking', about, sell, buy, most: 30 });
export const GOODS: Good[] = [
  raw('Venison', 'Lean and dark. Good over a fire, better with rice.', 6),
  raw('Boar', 'It did not part with this willingly.', 7),
  raw('Hare', 'Mostly speed. What is left makes a stew.', 4),
  raw('Junglefowl', 'The grandmother of every hen there is.', 4),
  { ...raw('Hide', 'No use in a pot. A stall will pay well for it.', 9), does: 'For selling' },
  raw('Rice', 'From the wet fields below the village.', 1, 3),
  raw('Greens', 'Mustard leaf and fenugreek, picked this morning.', 1, 3),
  raw('Spice', 'Pepper, cumin, long red chillies. Do not rub your eyes.', 2, 5),
  { name: 'Roast', shelf: 'meal', does: '3 hearts', about: 'Meat, fire, and patience.', sell: 8, most: 9, hearts: 3 },
  { name: 'Khichdi', shelf: 'meal', does: '2 hearts, and a minute of tireless legs', about: 'Rice and greens, cooked soft. What you eat when you want someone to be kind to you.', buy: 13, sell: 6, most: 9, hearts: 2, swift: 60 },
  { name: 'Hare stew', shelf: 'meal', does: '4 hearts, and two minutes of tireless legs', about: 'Some of the hare’s hurry stays in it.', sell: 13, most: 9, hearts: 4, swift: 120 },
  { name: 'Fowl curry', shelf: 'meal', does: '4 hearts, and a minute of harder blows', about: 'Hot enough to make you brave.', buy: 24, sell: 14, most: 9, hearts: 4, roused: 60 },
  { name: 'Venison biryani', shelf: 'meal', does: 'All hearts, and two more for five minutes', about: 'Sealed with dough and left alone. Nobody has ever managed to leave it alone.', sell: 24, most: 9, hearts: 99, fed: 300 },
  { name: 'Boar in embers', shelf: 'meal', does: '5 hearts, and two blows turned aside', about: 'Wrapped in leaves, buried in coals. You feel about as hard to knock over as it was.', sell: 24, most: 9, hearts: 5, shell: [2, 180] },
  { name: 'Red draught', shelf: 'potion', does: '5 hearts at once', about: 'Pomegranate, and something she will not name.', buy: 14, sell: 5, most: 5, hearts: 5 },
  { name: 'Wind tonic', shelf: 'potion', does: 'All breath, and three minutes of tireless legs', about: 'Corked quickly. It keeps trying to leave.', buy: 16, sell: 6, most: 5, swift: 180 },
  { name: 'Thunder draught', shelf: 'potion', does: 'Every blow lands doubled for 20 seconds', about: 'Hums if you hold it to your ear. Do not hold it to your ear.', buy: 28, sell: 10, most: 5, twice: 20 },
  { name: 'Tortoise tonic', shelf: 'potion', does: 'Three blows turned aside', about: 'Slow to pour. Slower to wear off.', buy: 22, sell: 8, most: 5, shell: [3, 90] },
  { name: 'Sanjīvanī drop', shelf: 'potion', does: 'Stands you up again when you fall, by itself', about: 'From the herb a mountain was once carried for. One drop.', buy: 60, sell: 20, most: 2, saves: true },
  { name: 'Burnt crust', shelf: 'meal', does: '1 heart', about: 'You turned away for one moment.', sell: 0, most: 9, hearts: 1 },
];
const at = (name: string): number => GOODS.findIndex((g) => g.name === name);
export const BURNT = at('Burnt crust'),
  DROP = at('Sanjīvanī drop'),
  HIDE = at('Hide');
/** Any one of these will do for a roast. */
export const MEATS = [0, 1, 2, 3];

export interface Dish {
  makes: number;
  needs: number[];
  /** Any one meat, besides. */
  meat?: boolean;
  /** Seconds over the fire until it is just right. */
  long: number;
}
export const DISHES: Dish[] = [
  { makes: at('Roast'), needs: [], meat: true, long: 2.2 },
  { makes: at('Khichdi'), needs: [at('Rice'), at('Greens')], long: 2.4 },
  { makes: at('Hare stew'), needs: [at('Hare'), at('Greens')], long: 2.7 },
  { makes: at('Fowl curry'), needs: [at('Junglefowl'), at('Spice')], long: 2.7 },
  { makes: at('Venison biryani'), needs: [at('Venison'), at('Rice'), at('Spice')], long: 3.4 },
  { makes: at('Boar in embers'), needs: [at('Boar'), at('Greens'), at('Spice')], long: 3.4 },
];
/** How long it is just right for, and how long after that until it is charcoal. */
export const GOLDEN = 0.42,
  LATE = 1;
export type Done = 'raw' | 'plain' | 'golden' | 'burnt';
/** What it is like if it comes off the fire now. */
export const doneness = (d: Dish, t: number): Done => (t < d.long * 0.55 ? 'raw' : t < d.long ? 'plain' : t <= d.long + GOLDEN ? 'golden' : t < d.long + GOLDEN + LATE ? 'plain' : 'burnt');

/** Coins for sending a doubt home, by its kind; everyone near it gets them. */
export const BOUNTY = (kind: number): number => (kind === 4 ? 30 : kind >= 5 ? 5 : 3);
const RICH = 9999;

/** One traveller's own food and coins. Nothing in it is shared: everyone near a kill or a victory has a share of their own. */
export class Larder {
  coins = 12;
  readonly has: number[] = GOODS.map(() => 0);

  save(): number[] {
    return [this.coins, ...this.has];
  }
  load(v: unknown): void {
    if (!Array.isArray(v)) return;
    const whole = (n: unknown, most: number) => (Number.isInteger(n) ? Math.max(0, Math.min(most, n as number)) : 0);
    this.coins = whole(v[0], RICH);
    GOODS.forEach((g, i) => (this.has[i] = whole(v[i + 1], g.most)));
  }
  earn(n: number): void {
    this.coins = Math.min(RICH, this.coins + n);
  }
  /** How many went in. */
  add(i: number, n = 1): number {
    const more = Math.min(n, GOODS[i].most - this.has[i]);
    this.has[i] += more;
    return more;
  }

  // ── at a stall ─────────────────────────────────────────────────────────
  /** Why not, or null if it can be bought. */
  cannot(i: number): 'coins' | 'full' | null {
    return this.has[i] >= GOODS[i].most ? 'full' : this.coins < (GOODS[i].buy ?? Infinity) ? 'coins' : null;
  }
  buy(i: number): boolean {
    if (this.cannot(i)) return false;
    this.coins -= GOODS[i].buy!;
    this.has[i]++;
    return true;
  }
  sell(i: number): boolean {
    if (!this.has[i] || !GOODS[i].sell) return false;
    this.has[i]--;
    this.earn(GOODS[i].sell);
    return true;
  }

  // ── over a fire ────────────────────────────────────────────────────────
  /** The meat a roast would use: whatever there is most of. */
  private meat(): number {
    return MEATS.reduce((a, b) => (this.has[b] > this.has[a] ? b : a));
  }
  /** What is still wanting for it. */
  wants(d: Dish): number[] {
    const out = d.needs.filter((i) => !this.has[i]);
    if (d.meat && !this.has[this.meat()]) out.push(-1);
    return out;
  }
  /** Everything into the pot. */
  begin(d: Dish): boolean {
    if (this.wants(d).length || this.has[d.makes] >= GOODS[d.makes].most) return false;
    for (const i of d.needs) this.has[i]--;
    if (d.meat) this.has[this.meat()]--;
    return true;
  }
  /** Off the fire: two helpings if it is just right, charcoal if it was forgotten. */
  finish(d: Dish, t: number): { done: Done; made: number; many: number } {
    const done = doneness(d, t),
      made = done === 'burnt' ? BURNT : d.makes;
    return { done, made, many: this.add(made, done === 'golden' ? 2 : 1) };
  }

  // ── inside you ─────────────────────────────────────────────────────────
  /** Eaten or drunk. False when there is none, or it would do nothing now. */
  use(i: number, fight: Fight, me: Explorer): boolean {
    const g = GOODS[i];
    if (!this.has[i] || g.shelf === 'raw' || g.saves || fight.down) return false;
    if (g.hearts && !g.swift && !g.roused && !g.fed && !g.shell && fight.hp >= fight.most) return false;
    this.has[i]--;
    if (g.fed) fight.fed = g.fed;
    if (g.hearts) fight.hp = Math.min(fight.most, fight.hp + g.hearts);
    if (g.roused) fight.roused = Math.max(fight.roused, g.roused);
    if (g.twice) fight.twice = Math.max(fight.twice, g.twice);
    if (g.shell) [fight.shield, fight.shieldT] = [Math.max(fight.shield, g.shell[0]), Math.max(fight.shieldT, g.shell[1])];
    if (g.swift) {
      me.brisk = Math.max(me.brisk, g.swift);
      me.stamina = me.most;
      me.tired = false;
    }
    return true;
  }
  /** The drop that stands you up. */
  rescue(): boolean {
    if (!this.has[DROP]) return false;
    this.has[DROP]--;
    return true;
  }
}

// ── the stalls ───────────────────────────────────────────────────────────
export interface Stall {
  town: number;
  keeper: string;
  dye: number;
  x: number;
  z: number;
  /** The way the counter faces: the keeper stands behind it, and the fire burns beside it. */
  face: number;
  stock: number[];
  says: string;
  solid: Solid;
}
const PANTRY = [5, 6, 7],
  KEEPERS: [name: string, dye: number, stock: string[], says: string][] = [
    ['Annapūrṇā', 6, ['Khichdi', 'Red draught', 'Wind tonic'], 'Sit. No, first pay. Then sit.'],
    ['Yusuf of the peppers', 4, ['Fowl curry', 'Red draught', 'Thunder draught'], 'If you do not cry, I give you your money back.'],
    ['Drolma', 7, ['Khichdi', 'Red draught', 'Tortoise tonic'], 'Drink it before it freezes. Or after. It keeps.'],
    ['Lakṣmaṇa the ladler', 5, ['Khichdi', 'Fowl curry', 'Red draught', 'Wind tonic'], 'Everything is fresh. The ducks can tell you.'],
    ['Vaidya Mālinī', 3, ['Red draught', 'Tortoise tonic', 'Sanjīvanī drop'], 'I know every leaf by its name. They know mine.'],
    ['Rukmiṇī', 2, ['Fowl curry', 'Red draught', 'Thunder draught', 'Sanjīvanī drop'], 'I count coins as she counts stars. Mine do not go behind a cloud.'],
    ['Norbu', 4, ['Khichdi', 'Red draught', 'Wind tonic'], 'The wind tonic is only wind. But it is very good wind.'],
  ];
const spot = (t: (typeof TOWNS)[number], solids: Solid[]): { x: number; z: number } => {
  const n = { nx: 0, nz: 0 };
  for (let r = 17; r < t.r - 3; r += 1.5)
    for (let k = 0; k < 24; k++) {
      const a = (t === TOWNS[6] ? 3.8 : 0.7) + k * (Math.PI / 12), // (in the city of mills an old man walks the other way)
        x = t.x + Math.cos(a) * r,
        z = t.z + Math.sin(a) * r,
        y = ground(x, z);
      if (y < SEA + 0.6 || [-3, 3].some((o) => Math.abs(ground(x + o, z) - y) > 0.5 || Math.abs(ground(x, z + o) - y) > 0.5)) continue;
      if (solids.some((s) => outside(s, x, z, n) < 4.4) || [...FOLK, ...STEEDS].some((f) => Math.hypot(f.x - x, f.z - z) < 6)) continue;
      return { x, z };
    }
  return { x: t.x, z: t.z };
};
/** One in every city but the lost one. */
export const STALLS: Stall[] = (() => {
  const solids = townSolids();
  return KEEPERS.map(([keeper, dye, stock, says], town) => {
    const t = TOWNS[town],
      { x, z } = spot(t, solids),
      // (square to the world, so that what it stops you with is a plain box; the counter looks toward the middle)
      face = Math.round(Math.atan2(t.x - x, t.z - z) / (Math.PI / 2)) * (Math.PI / 2),
      wide = Math.abs(Math.cos(face)) > 0.5;
    return { town, keeper, dye, x, z, face, says, stock: [...PANTRY, ...stock.map(at)], solid: box(-1, 'wood', x + Math.sin(face) * 0.55, ground(x, z) + 1, z + Math.cos(face) * 0.55, wide ? 1.35 : 0.4, wide ? 0.4 : 1.35, 1.4) };
  });
})();
/** Its cooking fire, a step to the side. */
export const hearth = (s: Stall): { x: number; z: number } => ({ x: s.x + Math.cos(s.face) * 2.9 + Math.sin(s.face) * 0.9, z: s.z - Math.sin(s.face) * 2.9 + Math.cos(s.face) * 0.9 });
export const HEARTHS = STALLS.map(hearth);
/** Near enough to buy: in front of the counter, or anywhere about it. */
export const stallAt = (x: number, z: number): number => STALLS.findIndex((s) => Math.hypot(s.x + Math.sin(s.face) * 1.3 - x, s.z + Math.cos(s.face) * 1.3 - z) < 2.5);
