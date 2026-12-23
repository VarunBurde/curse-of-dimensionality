import * as THREE from 'three';
import type { Look } from '../core/world/People';
import type { Joint, Point, Ring, Skin, Tailor } from './Traveller';

/** What townsfolk wear, in the tailor's centimetres: +Z is the front, the left arm lies along +X. */
const tau = Math.PI * 2,
  gold = 0xd8a040,
  sole = 0x4a3022;
export const blend = (a: string, b: string, t: number): Joint => [a, b, THREE.MathUtils.clamp(t, 0, 1)];
export const shade = (c: number, k: number): number => new THREE.Color(c).multiplyScalar(k).getHex();
/** Plant dyes, not paint: every colour gives a little of itself up. */
export const dye = (hex: number): number => {
  const c = new THREE.Color(hex),
    grey = c.r * 0.3 + c.g * 0.6 + c.b * 0.1;
  return c.lerp(new THREE.Color(grey * 1.1, grey, grey * 0.86), 0.34).getHex();
};
/** Kinds of cloth, as the shader below knows them. 0 is skin, hair and brass. */
const PLAIN = 1,
  PRINTS = { plain: PLAIN, stripes: 2, dots: 3, checks: 4, zigzag: 5 } as const;

const torso: Skin = (_, y) => (y < 113 ? blend('Hips', 'Spine1', (y - 104) / 9) : blend('Spine1', 'Spine2', (y - 113) / 9)),
  /** A skirt goes with both legs, more with the nearer one, so that it stretches evenly between them. */
  fallAt = (x: number, y: number): Joint => {
    const left = THREE.MathUtils.smoothstep(x, -6, 6),
      thigh = THREE.MathUtils.clamp((99 - y) / 32, 0, 1),
      shin = THREE.MathUtils.clamp((62 - y) / 26, 0, 1);
    return y > 62 ? { Hips: 1 - thigh, RightUpLeg: thigh * (1 - left), LeftUpLeg: thigh * left } : { RightUpLeg: (1 - shin) * (1 - left), LeftUpLeg: (1 - shin) * left, RightLeg: shin * (1 - left), LeftLeg: shin * left };
  },
  fall: Skin = fallAt;

/** The body's outline under the clothes, cut to a girth: the rings of the bodice, from the hips up. */
const bodice = (g: number): Ring[] => {
  const belly = 1 + (g - 1) * 1.7;
  return [[91, 14.4 * g, 11.6 * belly], [99, 14.2 * g, 11.4 * belly], [107, 13.4 * g, 10.8 * belly], [113, 13.4 * g, 10.2 * belly], [120, 15.2 * Math.sqrt(g), 10.8], [126, 16.2, 10.3], [129, 14, 8.9], [131.8, 6, 5.8]];
};
/** A point on that outline: `out` cm off it, at this height and angle (0 is the front, a quarter turn the left side). */
function round(rows: Ring[], y: number, a: number, out: number): Point {
  let i = 0;
  while (i < rows.length - 2 && rows[i + 1][0] < y) i++;
  const [y0, w0, d0] = rows[i],
    [y1, w1, d1] = rows[i + 1],
    t = THREE.MathUtils.clamp((y - y0) / (y1 - y0), 0, 1);
  return [Math.sin(a) * (w0 + (w1 - w0) * t + out), y, Math.cos(a) * (d0 + (d1 - d0) * t + out)];
}

/** Cloth over the left shoulder: up across the chest from the right hip, and down the back to `low`. `wide`: half its width. */
function drape(b: Tailor, rows: Ring[], wide: number, from: number, low: number, hue: number, trim: number, kind: number, print: number): void {
  const n = 8,
    path: [number, number][] = [[-0.95, from], [-0.5, from + 7], [0, from + 14], [0.45, 123]], // [angle, height]
    across = (k: number) => (k / n) * 2 - 1,
    grid: Point[][] = path.map(([a, y], i) =>
      Array.from({ length: n + 1 }, (_, k) => round(rows, Math.min(127.5, y - across(k) * wide * 0.72), a + across(k) * wide * 0.03, 1.5 + i * 0.25 + 0.35 * Math.cos(k * 2.6)))
    ),
    over = (y: number, z: number, sag: number): Point[] => Array.from({ length: n + 1 }, (_, k) => [9.6 + across(k) * Math.min(4.6, wide * 0.6), y - Math.abs(across(k)) * sag + 0.3 * Math.cos(k * 2.6), z]);
  grid.push(over(131.5, 9.2, 0.8), over(135.4, 4, 1.4), over(136, -2, 1.4), over(131, -9.8, 0.8));
  for (let y = 120; y > low; y -= 10) grid.push(Array.from({ length: n + 1 }, (_, k) => [8.4 + across(k) * wide * 0.85, y, -12.8 - (120 - y) * 0.1 + 0.7 * Math.cos(k * 2.6)]));
  b.cloth(kind, print).sheet(grid, hue, (x, y) => (y > 98 ? torsoAt(x, y) : fallAt(x, y)));
  // the borders, and a broad end
  b.cloth(PLAIN);
  for (const k of [0, n]) b.cord(grid.map((r) => [r[k][0], r[k][1], r[k][2] + Math.sign(r[k][2]) * 0.25]), 0.55, trim, (x, y) => (y > 98 ? torsoAt(x, y) : fallAt(x, y)));
  b.sheet(grid.slice(-2).map((r) => r.map(([x, y, z]): Point => [x, y, z - 0.35])), trim, (x, y) => (y > 98 ? torsoAt(x, y) : fallAt(x, y)));
}
const torsoAt = (x: number, y: number): Joint => (torso as (x: number, y: number, z: number) => Joint)(x, y, 0);

function arm(b: Tailor, p: Look, side: number, main: number, lining: number, hem: number, kind: number): void {
  const prefix = side > 0 ? 'Left' : 'Right',
    lower = prefix + 'ForeArm',
    joint: Skin = (x) => (Math.abs(x) < 19 ? blend('Spine2', prefix + 'Arm', (Math.abs(x) - 6) / 12) : blend(prefix + 'Arm', lower, (Math.abs(x) - 30) / 8)),
    ring = (x: number, r: number, hue: number, wide = 1) => b.form([[x - wide, r - 0.6, r - 0.6], [x - wide * 0.8, r, r], [x + wide * 0.8, r, r], [x + wide, r - 0.6, r - 0.6]], hue, joint, side);
  b.cloth(0);
  b.form([[9, 4, 6], [14, 5.5, 6], [20, 5, 5.2], [25, 4.6, 4.8], [32, 3.9, 4], [40, 4, 4], [50, 2.95, 2.8], [55.5, 2.55, 2.35]], p.skin, joint, side);
  const cap: Ring[] = [[7, 4, 7], [11, 6.4, 7.6], [15, 7, 7.7], [20, 6.6, 6.9]],
    [cuff, sleeve]: [number, Ring[]] = {
      sari: [23, [[23, 6.2, 6.4]]] as [number, Ring[]],
      dhoti: [27, [[27, 6.6, 6.9]]] as [number, Ring[]],
      kurta: [50, [[27, 6, 6.2], [34, 5.5, 5.6], [42, 5.3, 5.4], [50, 4.6, 4.7]]] as [number, Ring[]],
      robe: [52, [[27, 6.4, 6.6], [34, 6.4, 6.6], [42, 6.8, 7], [52, 7.8, 8]]] as [number, Ring[]],
      chuba: [52, [[27, 6.9, 7.1], [34, 6.5, 6.6], [42, 6.2, 6.3], [52, 5.9, 6]]] as [number, Ring[]],
    }[p.wear];
  b.cloth(kind, lining).form([...cap, ...sleeve], main, joint, side);
  b.cloth(PLAIN);
  const last = sleeve[sleeve.length - 1][1];
  if (p.wear === 'chuba') b.form([[45, last + 0.6, last + 0.8], [46, last + 1.3, last + 1.5], [52, last + 1.2, last + 1.4], [53, last - 1, last - 1]], 0xe8dcc4, joint, side); // turned-back fleece
  else ring(cuff - 0.6, last + 0.3, hem, 1.3);
  b.cloth(0);
  if (p.wear === 'sari') for (let i = 0; i < 4; i++) ring(46.5 + i * 1.5, 3.7 - i * 0.12, i % 2 ? hem : gold, 0.5);
}

function leg(b: Tailor, p: Look, side: number, main: number): void {
  const prefix = side > 0 ? 'Left' : 'Right',
    shin = prefix + 'Leg',
    limb: Skin = (_, y) => (y > 85 ? blend(prefix + 'UpLeg', 'Hips', (y - 86) / 15) : blend(shin, prefix + 'UpLeg', (y - 51) / 13)),
    foot: Skin = (_x, y, z) => (y > 12 ? shin : blend(prefix + 'Foot', prefix + 'ToeBase', (z - 10) / 6)),
    ring = (y: number, w: number, d: number, z = 0): Ring => [y, w, d, side * (10.5 - 3.5 * THREE.MathUtils.clamp((y - 20) / 70, 0, 1)), z];
  b.cloth(0);
  if (p.wear === 'chuba') {
    // felt boots, tied under the knee
    b.form([ring(0.3, 5.6, 12.4, 5), ring(3, 6, 12.8, 5)], sole, foot);
    b.cloth(PLAIN).form([ring(2.6, 5.9, 12.6, 5), ring(6, 5.9, 12, 4.8), ring(9, 5.4, 8, 2), ring(14, 5.3, 5.9), ring(26, 6.4, 6.6, -0.6), ring(38, 7.2, 7.4, -1), ring(41, 6.4, 6.6, -1)], shade(main, 0.55), foot);
    b.form([ring(35, 7.3, 7.5, -1), ring(37.5, 7.5, 7.7, -1)], dye(p.coat[2]), shin);
  } else {
    b.form([ring(0.2, 5.1, 12, 5), ring(2.3, 5.2, 12.1, 5)], sole, foot);
    // (under a long skirt the leg stops at the shin, or a stride would push it through the cloth)
    b.form([ring(2.2, 4.7, 11.2, 5), ring(4.4, 4.7, 10.4, 4.6), ring(6.6, 4.4, 8, 3), ring(9.6, 3.9, 5.2, 0.6), ring(15, 3.5, 3.9), ring(23, 4.4, 4.9, -0.7), ...(p.wear === 'sari' || p.wear === 'robe' ? [] : [ring(32, 5.1, 5.5, -1), ring(43, 4.8, 5), ring(52, 5.5, 5.9), ring(66, 7, 7.6)])], p.skin, foot2(limb, foot));
    const x = side * 10.5;
    b.cord([[x - 4.8, 2.6, 9], [x - 2.6, 5.6, 10.4], [x, 6.3, 10.8], [x + 2.6, 5.6, 10.4], [x + 4.8, 2.6, 9]], 0.75, shade(sole, 1.5), foot);
  }
  if (p.wear !== 'kurta' && p.wear !== 'chuba') return;
  const low = p.wear === 'kurta' ? 11 : 38;
  b.cloth(PLAIN).form([ring(low, 5.4, 5.8), ring(low + 3, 6.2, 6.6), ring(46, 7.2, 7.8), ring(60, 8, 8.8), ring(74, 8.6, 9.8), ring(94, 6, 7.4)], p.wear === 'kurta' ? shade(dye(p.coat[1]), 0.8) : shade(main, 0.6), limb, 0, 0.03);
}
/** Ankle and below go with the foot, the rest with the leg. */
const foot2 = (limb: Skin, foot: Skin): Skin => (x, y, z) => ((y < 14 ? foot : limb) as (x: number, y: number, z: number) => Joint)(x, y, z);

/** Dress somebody from the shoulders down. */
export function clothe(b: Tailor, p: Look): void {
  const [main, lining, hem] = p.coat.map(dye),
    g = p.girth,
    belly = 1 + (g - 1) * 1.7,
    rows = bodice(g),
    kind = PRINTS[p.print],
    front = (y: number, a: number, out: number): Point => round(rows, y, a, out);
  for (const side of [-1, 1]) (arm(b, p, side, p.wear === 'dhoti' ? lining : main, p.wear === 'dhoti' ? hem : lining, hem, p.wear === 'dhoti' || p.wear === 'sari' ? PLAIN : kind), leg(b, p, side, main));

  // ── the body ──
  const shirt = p.wear === 'dhoti' ? lining : p.wear === 'sari' ? shade(hem, 1.15) : main;
  b.cloth(p.wear === 'dhoti' || p.wear === 'sari' ? PLAIN : kind, lining).form(rows, shirt, torso);
  // ── what hangs from the waist ──
  const skirt: Ring[] = {
    sari: [[6, 19.5, 15.5], [30, 18.4, 14.4], [60, 18 * g, 14 * g], [82, 17 * g, 13 * g], [101, 14.5 * g, 11.7 * belly]],
    robe: [[9, 21, 17], [34, 20, 15.6], [60, 19 * g, 14.4 * g], [82, 17.4 * g, 13 * g], [101, 14.4 * g, 11.6 * belly]],
    chuba: [[33, 21.5, 16.5], [60, 19.8 * g, 15 * g], [82, 18 * g, 13.6 * g], [101, 14.8 * g, 12 * belly]],
    kurta: [[56, 20.4, 15.4], [80, 18.4 * g, 13.6 * g], [101, 14.4 * g, 11.6 * belly]],
    dhoti: [[42, 17.6, 12.4], [52, 19, 14], [74, 18.4 * g, 13.8 * g], [101, 14.6 * g, 11.8 * belly]],
  }[p.wear] as Ring[];
  b.cloth(kind, p.wear === 'sari' ? hem : lining).form(skirt, main, fall, 0, p.wear === 'dhoti' ? 0.075 : p.wear === 'sari' ? 0.03 : 0.04);
  const [low, w0, d0] = skirt[0],
    [up, w1, d1] = skirt[1],
    deep = p.wear === 'sari' ? 7 : p.wear === 'robe' ? 4.5 : 3,
    t = deep / (up - low);
  b.cloth(PLAIN).form([[low - 0.2, w0 * 1.022, d0 * 1.022], [low + deep, (w0 + (w1 - w0) * t) * 1.018, (d0 + (d1 - d0) * t) * 1.018]], hem, fall, 0, p.wear === 'dhoti' ? 0.075 : p.wear === 'sari' ? 0.03 : 0.04);

  if (p.wear === 'sari' || p.wear === 'dhoti') {
    // pleats gathered at the front and tucked in at the waist
    const n = 14,
      top = 102;
    b.cloth(kind, p.wear === 'sari' ? hem : lining).sheet(
      [0, 0.15, 0.3, 0.5, 0.75, 1].map((u) => {
        const y = top + (low + deep - 0.4 - top) * u,
          wide = 0.2 + 0.14 * u; // (how far round the front, to each side)
        return Array.from({ length: n + 1 }, (_, k) => round(skirt, y, ((k / n) * 2 - 1) * wide, 1.3 + (k % 2 ? 0.9 : 0) * (0.5 + u)));
      }),
      shade(main, 1.18),
      fall
    );
  }
  switch (p.wear) {
    case 'sari':
      drape(b, rows, 9, 103, 62, main, hem, kind, hem);
      b.cloth(0).cord(Array.from({ length: 9 }, (_, i): Point => [Math.cos((i / 8) * Math.PI) * 5.8, 131 - Math.sin((i / 8) * Math.PI) * 5.6, 5.4 + Math.sin((i / 8) * Math.PI) * 5.6]), 0.6, gold, torso);
      b.oval([0, 124.6, 11.6], [1.2, 1.5, 0.8], shade(hem, 1.3), torso);
      break;
    case 'dhoti':
      // a checked cloth thrown over one shoulder
      drape(b, rows, 4.6, 106, 92, hem, lining, PRINTS.checks, lining);
      break;
    case 'kurta': {
      b.cloth(PLAIN).cord([front(130, 0, 0.6), front(124, 0, 0.7), front(116, 0, 0.7), front(110, 0, 0.6)], 1.1, lining, torso);
      b.cloth(0);
      for (const y of [126, 121, 116]) b.oval(front(y, 0, 1.7), [0.65, 0.65, 0.5], gold, torso);
      if (!p.beard) break;
      // a waistcoat, open at the front
      const vest = [97, 104, 110, 116, 122, 126, 129].map((y) => Array.from({ length: 19 }, (_, k) => front(y, 0.42 + (y > 120 ? (y - 120) * 0.02 : 0) + (k / 18) * (tau - 0.84 - (y > 120 ? (y - 120) * 0.04 : 0)), y < 112 ? 2.6 : 1.5)));
      b.cloth(PLAIN).sheet(vest, hem, torso);
      for (const k of [0, 18]) b.cord(vest.map((r) => r[k]), 0.6, lining, torso);
      break;
    }
    case 'robe':
      b.cloth(PLAIN).cord([[-3, 131, 6.4], front(124, 0.12, 0.8), front(114, 0.3, 0.8), front(105, 0.5, 0.8)], 1.1, lining, torso);
      b.cord([[4, 131, 6.4], front(125, 0.16, 0.8), front(119, 0.18, 0.9)], 1.1, lining, torso);
      if (p.style !== 'shawl') drape(b, rows, 5, 104, 74, lining, hem, PLAIN, hem);
      break;
    case 'chuba': {
      // crossed over the chest, fleece at the edge, and a striped apron
      b.cloth(PLAIN).cord([[5.6, 132, 4.8], front(126, 0.2, 1), front(117, -0.25, 1.2), front(106, -0.75, 1.1)], 2, 0xe8dcc4, torso);
      b.cord([[-5.6, 132, 4.8], front(126, -0.2, 0.8), front(121, 0, 0.8)], 2, 0xe8dcc4, torso);
      const s2 = skirt.slice().sort((x, y) => x[0] - y[0]);
      b.cloth(PRINTS.stripes, lining).sheet([101, 88, 74, 60, 46].map((y) => Array.from({ length: 11 }, (_, k) => round(s2, y, (k / 10 - 0.5) * 1.5, 1.7))), hem, fall);
    }
  }
  // the sash, and its loose end
  if (p.wear !== 'sari') {
    const hue = p.wear === 'chuba' ? shade(hem, 0.7) : lining;
    b.cloth(PLAIN).form([[100, 15.2 * g, 12.3 * belly], [103.5, 15 * g, 12.2 * belly], [107, 14.2 * g, 11.6 * belly]], hue, 'Hips', 0, 0.02);
    if (p.wear !== 'dhoti') b.sheet([103, 95, 86].map((y, i) => [0, 1, 2].map((k): Point => [-7 * g + (k - 1) * (1.6 + i * 0.4), y, (12.6 + i * 1.3) * belly + 0.6])), hue, 'Hips');
  } else b.cloth(PLAIN).form([[99.5, 15.1 * g, 12.2 * belly], [103, 14.7 * g, 11.9 * belly]], shade(main, 1.12), 'Hips', 0, 0.02);
  b.cloth(0).form([[128, 5.4, 4.6], [133, 4.8, 4.8]], p.skin, blend('Spine2', 'Neck', 0.5));
  if (p.wear === 'kurta' || p.wear === 'robe') b.cloth(PLAIN).form([[129.6, 8.6, 7.2], [131.6, 6.8, 6.4], [134, 5.6, 5.5]], lining, blend('Spine2', 'Neck', 0.4));
}

/** Cloth is woven, printed and falls in folds: all of it drawn on, from where each point sits in the bind pose. */
export const spun = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
spun.onBeforeCompile = (sh) => {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 print; varying vec4 vPrint; varying vec3 vCloth;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPrint=print; vCloth=position*100.;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vPrint; varying vec3 vCloth;').replace(
    '#include <color_fragment>',
    `#include <color_fragment>
    if(vPrint.w>.5){
      bool sleeve=abs(vCloth.x)>19.&&vCloth.y>112.;
      float turn=(sleeve?atan(vCloth.y-127.1,vCloth.z):atan(vCloth.x,vCloth.z))/6.28318, along=sleeve?abs(vCloth.x):vCloth.y;
      vec2 q=vec2(turn*(sleeve?8.:20.),along/5.); float kind=floor(vPrint.w+.5), soft=length(fwidth(vCloth))/5., ink=0., mean=.25;
      if(kind==2.){ float s=abs(fract(q.y*.8)-.5); ink=max(1.-smoothstep(.1,.1+soft,s),(1.-smoothstep(.03,.03+soft,abs(s-.24)))*.7); }
      else if(kind==3.){ q.x+=.5*mod(floor(q.y),2.); vec2 c=fract(q)-.5; float d=length(c); ink=1.-smoothstep(.17,.17+soft,abs(d-.09)*1.9); mean=.14; }
      else if(kind==4.){ vec2 s=abs(fract(q)-.5); ink=.5*(1.-smoothstep(.13,.13+soft,s.x))+.5*(1.-smoothstep(.13,.13+soft,s.y)); }
      else if(kind==5.){ float z=abs(fract(q.y*.6+abs(fract(q.x*.5)-.5)*.8)-.5); ink=1.-smoothstep(.09,.09+soft,z); }
      if(kind>1.) diffuseColor.rgb=mix(diffuseColor.rgb,vPrint.rgb,.85*mix(ink,mean,smoothstep(.35,.9,soft)));
      // folds fall from the waist and the shoulder; threads show only close by
      diffuseColor.rgb*=.9+.13*sin(turn*88.+1.8*sin(along*.09+turn*9.))*(sleeve?.5:1.);
      diffuseColor.rgb*=1.+.07*sin(along*11.)*sin((sleeve?vCloth.z:vCloth.x+vCloth.z)*11.)*(1.-smoothstep(.02,.07,soft));
    }`
  );
};
