import type { EarthThing } from '../../EarthThing';
import type { P } from '../../SiddhiEvent';
import { BASE_RULE, type MoveBody, type Rule } from '../Rule';

// Per-thing state is built in `enter`; per-frame methods only read or mutate it.

// ---- 4D: every thing sits at a W slice; you see/touch only your own slice ----
export interface Rule4D extends Rule { wOf(t: EarthThing): -1 | 0 | 1; heroW(body: MoveBody): -1 | 0 | 1 }
const w4 = new Map<EarthThing, -1 | 0 | 1>();
let blinkT = 0;
export const rule4D: Rule4D = {
  ...BASE_RULE, dim: 4, name: 'Hyperspace', blurb: 'Things live on other slices. Only your own slice answers.',
  arriveToast: 'A fourth direction opens.',
  enter(things) { w4.clear(); blinkT = 0; things.forEach((t, i) => w4.set(t, ((i % 3) - 1) as -1 | 0 | 1)); },
  wOf: (t) => w4.get(t) ?? 0,
  heroW: (b) => (b.size === 'tiny' ? -1 : b.size === 'giant' ? 1 : 0),
  reachable(t, b) { return b.farsight || blinkT > 0 || this.wOf(t) === this.heroW(b); },
  onSiddhi(id) { if (id === 'blink') blinkT = 1.5; },
  update(dt) { if (blinkT > 0) blinkT = Math.max(0, blinkT - dt); },
};

// ---- 5D: time trails; rewind and time-fold reach everything ----
export interface Rule5D extends Rule { trail(t: EarthThing): readonly P[] }
export const TRAIL_N = 8;
const TRAIL_DT = 0.25;
interface Trail { pool: P[]; view: P[] }
const trails = new Map<EarthThing, Trail>();
let trailAcc = 0;
export const rule5D: Rule5D = {
  ...BASE_RULE, dim: 5, name: 'Time', blurb: 'Every thing drags its past behind it. Rewind reaches all.',
  arriveToast: 'Time becomes a place you can see.',
  enter(things) {
    trails.clear(); trailAcc = 0;
    for (const t of things) trails.set(t, { pool: Array.from({ length: TRAIL_N }, () => ({ x: t.pos.x, z: t.pos.z })), view: [] });
  },
  reach: (id, base) => (id === 'rewind' || id === 'timefold' ? Infinity : base),
  trail: (t) => trails.get(t)?.view ?? [],
  update(dt, ctx) {
    trailAcc += dt;
    if (trailAcc < TRAIL_DT) return;
    trailAcc -= TRAIL_DT;
    for (const t of ctx.things) {
      const tr = trails.get(t);
      if (!tr) continue;
      if (tr.view.length < TRAIL_N) tr.view.push(tr.pool[tr.view.length]);
      else for (let i = 0; i < TRAIL_N - 1; i++) { tr.view[i].x = tr.view[i + 1].x; tr.view[i].z = tr.view[i + 1].z; }
      const last = tr.view[tr.view.length - 1];
      last.x = t.pos.x; last.z = t.pos.z;
    }
  },
};

// ---- 6D: superposition; only collapsed things are solid / reachable ----
export interface Rule6D extends Rule {
  collapsed(t: EarthThing): boolean;
  versionOffset(t: EarthThing, v: 0 | 1 | 2): P;
  chosen(t: EarthThing): 0 | 1 | 2;
}
const SIX_REACH = 7;
const ZERO: P = { x: 0, z: 0 };
interface Six { idx: number; collapsed: boolean; chosen: 0 | 1 | 2; n: number; off: P[] }
const six = new Map<EarthThing, Six>();
const hash = (n: number): number => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
function collapseNearest(things: readonly EarthThing[], hero: P, want: boolean): EarthThing | null {
  let best: EarthThing | null = null, bd = want ? SIX_REACH * SIX_REACH : Infinity;
  for (const t of things) {
    const s = six.get(t);
    if (!s || s.collapsed === want) continue;
    const o = s.off[s.chosen]; // where look6 draws it once collapsed
    const dx = t.pos.x + o.x - hero.x, dz = t.pos.z + o.z - hero.z, d = dx * dx + dz * dz;
    if (d < bd || (best === null && d <= bd)) { best = t; bd = d; }
  }
  return best;
}
export const rule6D: Rule6D = {
  ...BASE_RULE, dim: 6, name: 'Superposition', blurb: 'Every thing is many things at once, until you look.',
  arriveToast: 'Everything is every possibility.',
  enter(things) {
    six.clear();
    things.forEach((t, i) => {
      const off: P[] = [0, 1, 2].map((v) => {
        const a = hash(i * 3 + v) * Math.PI * 2, m = 0.4 + 0.4 * hash(i * 7 + v + 0.5);
        return { x: Math.cos(a) * m, z: Math.sin(a) * m };
      });
      six.set(t, { idx: i, collapsed: false, chosen: Math.floor(hash(i) * 3) as 0 | 1 | 2, n: 0, off });
    });
  },
  collapsed: (t) => six.get(t)?.collapsed ?? false,
  versionOffset: (t, v) => six.get(t)?.off[v] ?? ZERO,
  chosen: (t) => six.get(t)?.chosen ?? 0,
  reachable: (t) => six.get(t)?.collapsed ?? false,
  allowed(x, z, _b, ctx) {
    for (const t of ctx.things) {
      const s = six.get(t);
      if (t.following || !s?.collapsed) continue;
      const o = s.off[s.chosen]; // collide where look6 draws it
      const dx = x - t.pos.x - o.x, dz = z - t.pos.z - o.z, r = t.radius + 0.4;
      if (dx * dx + dz * dz < r * r) return false;
    }
    return true;
  },
  onSiddhi(id, ctx) {
    if (id === 'echo' || id === 'farsight') {
      const t = collapseNearest(ctx.things, ctx.hero, true);
      const s = t && six.get(t);
      if (!t || !s) return;
      s.collapsed = true; s.n++;
      s.chosen = Math.floor(hash(s.idx * 13 + s.n) * 3) as 0 | 1 | 2;
      t.play({ anim: 'look' });
    } else if (id === 'twin') {
      const t = collapseNearest(ctx.things, ctx.hero, false);
      const s = t && six.get(t);
      if (s) s.collapsed = false;
    }
  },
};

// ---- 10D: things only come alive when you are still ----
export interface Rule10D extends Rule { breath(now: number): number }
export const rule10D: Rule10D = {
  ...BASE_RULE, dim: 10, name: 'Breath', blurb: 'Stillness wakes the world. Move fast and it freezes.',
  arriveToast: 'The world holds its breath.',
  thingsLive: (b) => b.sitting || b.speed < 4, // a Tiny walk (3.6) counts as slow
  reach: (id, base) => (id === 'samadhi' || id === 'petalwind' ? Infinity : base),
  breath: (now) => 0.5 - 0.5 * Math.cos((now * Math.PI * 2) / 6),
};

/** Drop every lens's per-thing state, so a finished visit keeps no things alive. */
export function resetDimState(): void { w4.clear(); trails.clear(); six.clear(); blinkT = 0; trailAcc = 0; }
