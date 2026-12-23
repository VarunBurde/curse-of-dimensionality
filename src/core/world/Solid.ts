/** Something to stand on, bump into or climb: an upright box, or a round pillar when `r` is set. */
export interface Solid {
  x: number;
  z: number;
  y0: number;
  y1: number;
  hx: number;
  hz: number;
  r: number;
  look: Look;
  /** The dimension of the ascent it belongs to, or −1 in the towns. */
  a: number;
  /** Too smooth to climb. */
  slick?: boolean;
  /** Not there just now. */
  off?: boolean;
  /** Only on this sheet of the world (4D). */
  layer?: number;
  /** Painted: only for those who are flat (2D). */
  paint?: boolean;
  /** With friends here, it holds only as they allow (see `Explorer.held`). */
  shared?: boolean;
  /** How far it moved this step. */
  dx?: number;
  dy?: number;
  dz?: number;
}
export type Look = 'stone' | 'dark' | 'gold' | 'scale' | 'paint' | 'ink' | 'glass' | 'wood' | 'leaf' | 'petal' | 'water' | 'light' | 'plank' | 'house';

export const box = (a: number, look: Look, x: number, y1: number, z: number, hx: number, hz: number, deep = 0.7, more: Partial<Solid> = {}): Solid => ({ a, look, x, z, y0: y1 - deep, y1, hx, hz, r: 0, ...more });
export const drum = (a: number, look: Look, x: number, y1: number, z: number, r: number, deep = 0.7, more: Partial<Solid> = {}): Solid => ({ a, look, x, z, y0: y1 - deep, y1, hx: r, hz: r, r, ...more });

/** How far a point stands outside a solid's sides (negative inside), and which way is out. */
export function outside(s: Solid, x: number, z: number, out: { nx: number; nz: number }): number {
  const dx = x - s.x,
    dz = z - s.z;
  if (s.r) {
    const d = Math.hypot(dx, dz) || 1e-6;
    out.nx = dx / d;
    out.nz = dz / d;
    return d - s.r;
  }
  const px = Math.abs(dx) - s.hx,
    pz = Math.abs(dz) - s.hz;
  if (px > 0 && pz > 0) {
    const d = Math.hypot(px, pz);
    out.nx = (px / d) * Math.sign(dx);
    out.nz = (pz / d) * Math.sign(dz);
    return d;
  }
  if (px > pz) {
    out.nx = Math.sign(dx) || 1;
    out.nz = 0;
    return px;
  }
  out.nx = 0;
  out.nz = Math.sign(dz) || 1;
  return pz;
}
