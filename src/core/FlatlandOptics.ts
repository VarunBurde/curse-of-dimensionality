/**
 * What a 2D creature actually sees.
 *
 * A being living in a plane has a retina that is a single LINE: every ray it casts across the
 * plane returns one color, so its whole picture of the world is a 1D strip of colors. It judges
 * distance only by how much fog dims each color (the classic Flatland depth cue).
 *
 * This module ray-marches such an eye against shapes described in plane coordinates (x, y),
 * which in the 3D scene map to world (x, z) on the y = 0 sheet. It is pure and DOM-free so it
 * can be tested directly.
 */

export type RGB = readonly [number, number, number];

/** Opaque matter: stops the ray (walls). */
export interface FlatSolid {
  kind: 'solid';
  color: RGB;
  inside(x: number, y: number): boolean;
  /** Outward normal near (x, y); used to shade faces so corners are readable. */
  normal?(x: number, y: number): [number, number];
}

/** Translucent matter the creature can enter (slices of visitors, markings, the chasm's void). */
export interface FlatHaze {
  kind: 'haze';
  color: RGB;
  /** Extinction per unit length; higher reads as more solid. */
  density: number;
  inside(x: number, y: number): boolean;
}

export type FlatShape = FlatSolid | FlatHaze;

export interface EyeOptions {
  fov: number;
  rays: number;
  maxDist?: number;
  step?: number;
  /** Fog extinction per unit length: the creature's only depth cue. */
  fog?: number;
  /** Color returned when a ray reaches the horizon without hitting anything. */
  horizon?: RGB;
  /** Rays start this far from the eye so the creature never sees its own body. */
  nearClip?: number;
}

export interface EyeResult {
  /** rgb per ray, left edge of the field of view first. */
  colors: Float32Array;
  /** Distance to the first opaque hit (or maxDist) per ray. */
  depths: Float32Array;
  /** Distance at which the ray first meets something it can see (half its light used up), or maxDist. */
  reach: Float32Array;
  /** World-space direction angle of each ray (plane coords). */
  angles: Float32Array;
}

export function createEyeResult(rays: number): EyeResult {
  return {
    colors: new Float32Array(rays * 3),
    depths: new Float32Array(rays),
    reach: new Float32Array(rays),
    angles: new Float32Array(rays),
  };
}

/**
 * Casts `opts.rays` rays fanning across `opts.fov` around `heading` (radians, plane coords:
 * 0 = +x, π/2 = +y). Ray 0 is the creature's far LEFT (heading − fov/2).
 */
export function castFlatlandEye(
  eyeX: number,
  eyeY: number,
  heading: number,
  shapes: ReadonlyArray<FlatShape>,
  opts: EyeOptions,
  out: EyeResult = createEyeResult(opts.rays)
): EyeResult {
  const rays = opts.rays;
  const maxDist = opts.maxDist ?? 16;
  const step = opts.step ?? 0.06;
  const fog = opts.fog ?? 0.09;
  const horizon = opts.horizon ?? [0.012, 0.014, 0.03];
  const nearClip = opts.nearClip ?? 0.12;
  const fogKeep = Math.exp(-fog * step);

  for (let i = 0; i < rays; i++) {
    const angle = heading - opts.fov / 2 + (opts.fov * (i + 0.5)) / rays;
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);

    let transmit = 1;
    let r = 0;
    let g = 0;
    let b = 0;
    let depth = maxDist;
    let reach = maxDist;
    let hitSolid = false;

    for (let t = nearClip; t < maxDist && transmit > 0.015; t += step) {
      const px = eyeX + dx * t;
      const py = eyeY + dy * t;

      for (let s = 0; s < shapes.length; s++) {
        const shape = shapes[s];
        if (!shape.inside(px, py)) continue;

        if (shape.kind === 'solid') {
          let shade = 1;
          if (shape.normal) {
            const [nx, ny] = shape.normal(px, py);
            shade = 0.5 + 0.5 * Math.abs(nx * dx + ny * dy);
          }
          r += transmit * shape.color[0] * shade;
          g += transmit * shape.color[1] * shade;
          b += transmit * shape.color[2] * shade;
          transmit = 0;
          depth = t;
          if (reach === maxDist) reach = t;
          hitSolid = true;
          break;
        }

        const absorbed = 1 - Math.exp(-shape.density * step);
        r += transmit * absorbed * shape.color[0];
        g += transmit * absorbed * shape.color[1];
        b += transmit * absorbed * shape.color[2];
        transmit *= 1 - absorbed;
        if (reach === maxDist && transmit < 0.5) reach = t;
      }

      if (hitSolid) break;
      transmit *= fogKeep;
    }

    if (!hitSolid) {
      r += transmit * horizon[0];
      g += transmit * horizon[1];
      b += transmit * horizon[2];
    }

    out.colors[i * 3] = r;
    out.colors[i * 3 + 1] = g;
    out.colors[i * 3 + 2] = b;
    out.depths[i] = depth;
    out.reach[i] = reach;
    out.angles[i] = angle;
  }
  return out;
}

/** Axis-aligned rectangle as an opaque wall. */
export function flatBox(cx: number, cy: number, halfX: number, halfY: number, color: RGB): FlatSolid {
  return {
    kind: 'solid',
    color,
    inside: (x, y) => Math.abs(x - cx) <= halfX && Math.abs(y - cy) <= halfY,
    normal: (x, y) => {
      const ux = (x - cx) / halfX;
      const uy = (y - cy) / halfY;
      return Math.abs(ux) > Math.abs(uy) ? [Math.sign(ux), 0] : [0, Math.sign(uy)];
    },
  };
}

/** Disk of translucent matter (an enterable region). */
export function flatDisk(cx: number, cy: number, radius: number, color: RGB, density: number): FlatHaze {
  const r2 = radius * radius;
  return {
    kind: 'haze',
    color,
    density,
    inside: (x, y) => (x - cx) * (x - cx) + (y - cy) * (y - cy) <= r2,
  };
}

/** Hex/rgb helper: 0xRRGGBB → [r, g, b] in 0..1, optionally scaled for emissive brightness. */
export function rgbFromHex(hex: number, gain = 1): RGB {
  return [((hex >> 16) & 255) / 255 * gain, ((hex >> 8) & 255) / 255 * gain, (hex & 255) / 255 * gain];
}
