import { EmblemId } from '../core/characters';

/**
 * Line-art emblems for creatures and Watchers. Deities are shown only through their
 * traditional symbols (veena, hoods, footprints, gada, flute and feather, lotus, river and
 * crescent, conch and discus), never as drawn faces or figures.
 *
 * All drawn in a 64×64 box with `currentColor` strokes so CSS sets the colour.
 */

const f = (n: number) => n.toFixed(2);

function polar(cx: number, cy: number, r: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
}

function rays(cx: number, cy: number, r0: number, r1: number, count: number, startDeg = 0): string {
  let out = '';
  for (let i = 0; i < count; i++) {
    const deg = startDeg + (360 / count) * i;
    const [x0, y0] = polar(cx, cy, r0, deg);
    const [x1, y1] = polar(cx, cy, r1, deg);
    out += `<line x1="${f(x0)}" y1="${f(y0)}" x2="${f(x1)}" y2="${f(y1)}"/>`;
  }
  return out;
}

/** A petal from a base point, pointing at `deg`, of the given length and half-width. */
function petal(bx: number, by: number, deg: number, len: number, w: number): string {
  const [tx, ty] = polar(bx, by, len, deg);
  const [l1x, l1y] = polar(bx, by, len * 0.55, deg - (w / len) * 57);
  const [r1x, r1y] = polar(bx, by, len * 0.55, deg + (w / len) * 57);
  return `<path d="M${f(bx)} ${f(by)} Q${f(l1x)} ${f(l1y)} ${f(tx)} ${f(ty)} Q${f(r1x)} ${f(r1y)} ${f(bx)} ${f(by)} Z"/>`;
}

function foot(cx: number, cy: number, rot: number): string {
  return `<g transform="translate(${cx} ${cy}) rotate(${rot})">
    <path d="M0 -9 C5 -9 6 -2 5 4 C4 10 -4 10 -5 4 C-6 -2 -5 -9 0 -9 Z"/>
    <circle cx="-3.6" cy="-12.4" r="1.3"/><circle cx="-0.8" cy="-13.4" r="1.3"/>
    <circle cx="2" cy="-13" r="1.2"/><circle cx="4.4" cy="-11.6" r="1.1"/>
  </g>`;
}

const EMBLEMS: Record<EmblemId, () => string> = {
  // ───────── creatures ─────────
  spark: () =>
    `<circle cx="32" cy="32" r="3.4" fill="currentColor"/>
     <circle cx="32" cy="32" r="9" opacity="0.5"/>
     <circle cx="32" cy="32" r="16" opacity="0.22"/>
     ${rays(32, 32, 20, 27, 8, 22.5)}`,

  bacterium: () =>
    `<rect x="22" y="25" width="30" height="13" rx="6.5"/>
     <circle cx="45" cy="31.5" r="1.6" fill="currentColor"/>
     <path d="M22 31.5 C19 27, 16 36, 13 31.5 S8 27, 5 31.5"/>
     ${[27, 32, 37, 42].map((x) => `<line x1="${x}" y1="25" x2="${x - 1.5}" y2="21.5"/><line x1="${x}" y1="38" x2="${x - 1.5}" y2="41.5"/>`).join('')}
     <line x1="14" y1="52" x2="50" y2="52" opacity="0.6"/>
     <path d="M18 49 L14 52 L18 55 M46 49 L50 52 L46 55"/>`,

  flatworm: () =>
    `<path d="M8 36 C14 31, 20 39, 27 34 S40 30, 47 33"/>
     <path d="M47 33 C50 27, 57 28, 58 33 C57 38, 50 39, 47 33 Z"/>
     <circle cx="53" cy="31.2" r="0.9" fill="currentColor"/><circle cx="53" cy="34.8" r="0.9" fill="currentColor"/>
     <line x1="4" y1="46" x2="60" y2="46" opacity="0.5"/>
     <line x1="10" y1="52" x2="54" y2="52" opacity="0.25"/>`,

  human: () =>
    `<circle cx="32" cy="13" r="5"/>
     <line x1="32" y1="18" x2="32" y2="38"/>
     <path d="M20 31 L32 23 L44 31"/>
     <path d="M24 55 L32 38 L40 55"/>
     <ellipse cx="32" cy="58" rx="16" ry="2.5" opacity="0.35"/>`,

  hyperbeing: () =>
    `<rect x="10" y="10" width="34" height="34"/>
     <rect x="22" y="22" width="32" height="32" opacity="0.7"/>
     <line x1="10" y1="10" x2="22" y2="22"/><line x1="44" y1="10" x2="54" y2="22"/>
     <line x1="10" y1="44" x2="22" y2="54"/><line x1="44" y1="44" x2="54" y2="54"/>`,

  timeweave: () =>
    `<path d="M32 58 L32 42 M32 42 L18 26 M32 42 L46 26 M18 26 L11 11 M18 26 L25 12 M46 26 L39 12 M46 26 L53 11"/>
     <circle cx="32" cy="58" r="2.2" fill="currentColor"/>
     ${[[11, 11], [25, 12], [39, 12], [53, 11]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.8"/>`).join('')}`,

  lawgrid: () =>
    `${[16, 26, 36, 46].map((y) => `<path d="M6 ${y} Q32 ${y + 14} 58 ${y}" opacity="${y === 36 ? 1 : 0.55}"/>`).join('')}
     ${[16, 32, 48].map((x) => `<path d="M${x} 8 Q${32 + (x - 32) * 0.6} 36 ${x} 58" opacity="0.45"/>`).join('')}
     <circle cx="32" cy="43" r="2.4" fill="currentColor"/>`,

  lamp: () =>
    `<path d="M12 40 Q32 56 52 40 L46 40 Q32 47 18 40 Z"/>
     <path d="M52 40 L58 37"/>
     <path d="M32 16 C27 24 28 31 32 35 C36 31 37 24 32 16 Z"/>
     <path d="M32 24 C30.5 27 31 30 32 32 C33 30 33.5 27 32 24 Z" fill="currentColor" opacity="0.6"/>
     <circle cx="32" cy="28" r="13" opacity="0.18"/>`,

  // ───────── watchers (symbols only) ─────────
  veena: () =>
    `<line x1="12" y1="50" x2="54" y2="14"/>
     <line x1="13.5" y1="52" x2="55.5" y2="16" opacity="0.6"/>
     <circle cx="14" cy="48" r="8"/>
     <circle cx="49" cy="19" r="5"/>
     ${[0.35, 0.45, 0.55, 0.65, 0.75].map((t) => {
       const x = 12 + (54 - 12) * t;
       const y = 50 + (14 - 50) * t;
       return `<line x1="${f(x - 2)}" y1="${f(y - 2.3)}" x2="${f(x + 2)}" y2="${f(y + 2.3)}" opacity="0.7"/>`;
     }).join('')}
     <path d="M54 14 L58 9" />`,

  hoods: () =>
    `${[-56, -28, 0, 28, 56].map((deg) => {
       const [x, y] = polar(32, 40, 15, deg - 90);
       return `<ellipse cx="${f(x)}" cy="${f(y)}" rx="5.2" ry="8.2" transform="rotate(${deg} ${f(x)} ${f(y)})"/>`;
     }).join('')}
     <ellipse cx="32" cy="50" rx="22" ry="6"/>
     <ellipse cx="32" cy="50" rx="14" ry="3.6" opacity="0.65"/>
     <ellipse cx="32" cy="50" rx="6" ry="1.6" opacity="0.4"/>`,

  footprints: () =>
    `${foot(16, 48, -12)}
     ${foot(48, 26, 18)}
     <path d="M18 34 Q30 2 46 12" stroke-dasharray="2.5 3" opacity="0.8"/>
     <path d="M46 47 Q52 40 58 47 Z" opacity="0.7"/><line x1="52" y1="47" x2="52" y2="56" opacity="0.7"/>
     <circle cx="51" cy="35" r="1.2" fill="currentColor" opacity="0.8"/>`,

  gada: () =>
    `<circle cx="40" cy="22" r="11"/>
     <path d="M29.5 19 Q40 24 50.5 19" opacity="0.7"/>
     <path d="M30 26 Q40 31 50 26" opacity="0.7"/>
     <path d="M40 11 L40 6 M37.5 8 L42.5 8"/>
     <line x1="33" y1="30" x2="15" y2="56"/>
     <line x1="35.5" y1="31.5" x2="17.5" y2="57.5" opacity="0.5"/>
     <path d="M18 50 L22 53 M20.5 46.5 L24.5 49.5"/>`,

  flute: () =>
    `<line x1="6" y1="52" x2="46" y2="20"/>
     <line x1="8" y1="55" x2="48" y2="23"/>
     ${[0.3, 0.42, 0.54, 0.66].map((t) => `<circle cx="${f(7 + 40 * t)}" cy="${f(53.5 - 32 * t)}" r="0.9" fill="currentColor"/>`).join('')}
     <path d="M44 22 Q50 14 56 6" opacity="0.8"/>
     <path d="M52 10 C44 6 44 20 50 22 C58 24 60 12 52 10 Z"/>
     <ellipse cx="51.5" cy="15.5" rx="3" ry="3.8"/>
     <circle cx="51.5" cy="15.5" r="1.3" fill="currentColor"/>`,

  lotus: () =>
    `${petal(32, 46, -90, 30, 9)}
     ${petal(32, 46, -125, 26, 8)}${petal(32, 46, -55, 26, 8)}
     ${petal(32, 46, -160, 20, 6)}${petal(32, 46, -20, 20, 6)}
     <path d="M8 52 Q20 48 32 52 T56 52" opacity="0.55"/>
     <path d="M12 58 Q22 55 32 58 T52 58" opacity="0.3"/>`,

  river: () =>
    `<path d="M26 6 A10 10 0 1 0 40 18 A8 8 0 1 1 26 6 Z"/>
     <path d="M30 22 C22 28 40 32 32 38 S22 46 30 52 S42 56 36 60"/>
     <path d="M36 22 C28 28 46 32 38 38 S28 46 36 52" opacity="0.55"/>
     <path d="M24 24 C16 30 34 34 26 40 S16 48 24 54" opacity="0.35"/>`,

  hourglass: () =>
    `<path d="M18 8 H46 M18 56 H46"/>
     <path d="M21 8 C21 24 31 26 32 32 C33 26 43 24 43 8"/>
     <path d="M21 56 C21 40 31 38 32 32 C33 38 43 40 43 56"/>
     <path d="M26 52 Q32 44 38 52 Z" fill="currentColor" opacity="0.5"/>
     <path d="M32 33 V44" stroke-dasharray="1.5 2.5"/>`,

  atom: () =>
    `<circle cx="32" cy="32" r="4" fill="currentColor"/>
     <ellipse cx="32" cy="32" rx="25" ry="9"/>
     <ellipse cx="32" cy="32" rx="25" ry="9" transform="rotate(60 32 32)"/>
     <ellipse cx="32" cy="32" rx="25" ry="9" transform="rotate(-60 32 32)"/>`,

  damaru: () =>
    `<path d="M16 12 H48 L34 32 L48 52 H16 L30 32 Z"/>
     <path d="M30 32 H34"/>
     <path d="M34 32 C42 30 48 36 52 34" opacity="0.8"/><circle cx="53" cy="34" r="2.2" fill="currentColor"/>
     <path d="M30 32 C22 34 16 28 12 30" opacity="0.8"/><circle cx="11" cy="30" r="2.2" fill="currentColor"/>
     ${rays(32, 32, 26, 30, 12, 15)}`,

  bubbles: () =>
    `<circle cx="24" cy="34" r="14"/>
     <circle cx="44" cy="20" r="9"/>
     <circle cx="46" cy="46" r="6"/>
     <circle cx="14" cy="12" r="4"/>
     <path d="M16 28 A9 9 0 0 1 22 23" opacity="0.6"/>
     <path d="M40 15 A5 5 0 0 1 44 13" opacity="0.6"/>`,

  conch: () =>
    `<circle cx="43" cy="21" r="12"/>
     <circle cx="43" cy="21" r="4"/>
     ${rays(43, 21, 4, 12, 8)}
     <path d="M10 50 C8 38 18 30 28 34 C35 37 33 46 27 47 C22 48 20 44 23 41"/>
     <path d="M10 50 C16 56 28 56 34 50" opacity="0.7"/>
     <path d="M34 50 L40 54" opacity="0.7"/>`,
};

export function emblemSvg(id: EmblemId, size = 56, title?: string): string {
  const label = title ? `<title>${title}</title>` : '';
  return `<svg class="emblem" viewBox="0 0 64 64" width="${size}" height="${size}" fill="none" stroke="currentColor"
    stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" role="img" aria-hidden="${title ? 'false' : 'true'}">${label}${EMBLEMS[id]()}</svg>`;
}
