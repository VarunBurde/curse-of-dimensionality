import { HERO_START, SOLIDS, WALLS, inBounds, isWater } from '../../EarthMap';
import { BASE_RULE, type Rule } from '../Rule';

export const THREAD_Z = HERO_START.z;

const anchor = { x: 0, z: 0 };

export const rule0D: Rule = {
  ...BASE_RULE, dim: 0, name: 'Point', blurb: 'One bright point. Nothing moves, everything answers.',
  arriveToast: 'The village folds into a point.',
  filterMove: (m) => { m.x = 0; m.z = 0; },
  reach: () => Infinity, // Earth's normal firing already reaches everything; nothing extra needed
  // pinned to where he stood on arriving: no dash, hop, blink or fold moves him; only the dial does
  enter: (_t, h) => { anchor.x = h.x; anchor.z = h.z; },
  snapHero: (h) => { h.x = anchor.x; h.z = anchor.z; },
  allowed: (x, z) => Math.abs(x - anchor.x) <= 0.01 && Math.abs(z - anchor.z) <= 0.01,
};

export const rule1D: Rule = {
  ...BASE_RULE, dim: 1, name: 'Line', blurb: 'One thread. Hop to pass what blocks you.',
  arriveToast: 'The village is a single thread.',
  filterMove: (m) => { m.z = 0; },
  snapHero: (h) => { h.z = THREAD_Z; },
  allowed(x, _z, body, ctx) {
    if (body.hopT >= 0 || body.dashT >= 0) return true; // Thread Dash shoots along the line past what blocks
    for (const o of SOLIDS) if ((x - o.x) ** 2 + (THREAD_Z - o.z) ** 2 < o.r * o.r) return false; // the thread cannot pass through a post
    for (const t of ctx.things) {
      if (!t.following && Math.abs(t.pos.x - x) < t.radius + 0.4) return false;
    }
    return true;
  },
};

function nearWall(x: number, z: number, w: { x0: number; z0: number; x1: number; z1: number }): boolean {
  const dx = w.x1 - w.x0, dz = w.z1 - w.z0;
  const l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((x - w.x0) * dx + (z - w.z0) * dz) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = x - (w.x0 + t * dx), ez = z - (w.z0 + t * dz);
  return ex * ex + ez * ez < 0.4 * 0.4;
}

export const rule2D: Rule = {
  ...BASE_RULE, dim: 2, name: 'Plane', blurb: 'A flat page. Every solid is a line; hop across.',
  arriveToast: 'The village lies flat as a page.',
  allowed(x, z, body) {
    if (body.hopT >= 0) return true;
    for (const s of SOLIDS) {
      const dx = x - s.x, dz = z - s.z;
      if (dx * dx + dz * dz < s.r * s.r) return false;
    }
    for (const w of WALLS) if (nearWall(x, z, w)) return false;
    return true;
  },
};

export const rule3D: Rule = { ...BASE_RULE, dim: 3, name: 'Space', blurb: 'Earth as it is.', arriveToast: 'Earth, as it is.' };

export const rule7D: Rule = {
  ...BASE_RULE, dim: 7, name: 'Light gravity', blurb: 'Hops and leaps carry three times as far.',
  arriveToast: 'Gravity lightens.', hopScale: 3, flyScale: 2,
};

export const rule8D: Rule = {
  ...BASE_RULE, dim: 8, name: 'Soft matter', blurb: 'Solids can be walked through, slowly.',
  arriveToast: 'Matter goes soft.', relax: 'solids-slow',
  // Earth Dive and Tummo melt matter: stone around you turns to flowers (the things' Divine Touch bloom)
  onSiddhi(id, ctx) { if (id === 'dive' || id === 'tummo') ctx.fire('touch', ctx.hero, 7); },
};

const PULL = 3, PULL_REACH = 7;

export const rule9D: Rule = {
  ...BASE_RULE, dim: 9, name: 'Flipped laws', blurb: 'The river is solid. Pulse pulls instead of scattering.',
  arriveToast: 'The laws flip.', relax: 'water',
  onSiddhi(id, ctx) {
    if (id !== 'pulse') return;
    const h = ctx.hero;
    for (const t of ctx.things) {
      const dx = h.x - t.pos.x, dz = h.z - t.pos.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d > PULL_REACH || d === 0) continue;
      const k = Math.max(0, Math.min(PULL, d - t.radius - 0.6)) / d; // never onto the hero
      const nx = t.pos.x + dx * k, nz = t.pos.z + dz * k;
      if (inBounds(nx, nz) && !isWater(nx, nz)) { t.pos.x = nx; t.pos.z = nz; }
    }
  },
};

export const rule11D: Rule = {
  ...BASE_RULE, dim: 11, name: 'Light', blurb: 'No collision. Sit anywhere and SPACE is the Rainbow Body.',
  arriveToast: 'Everything becomes light.', relax: 'all', rainbowAnywhere: true,
};
