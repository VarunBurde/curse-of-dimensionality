import type { Look } from './Look';
import { look3 } from './low';
import type { MoveBody } from '../Rule';
import { rule4D, rule6D, rule10D } from '..';

/** 4D to 11D. The rules' read-only state is read directly (it outlives a blend out of a dimension). */

/** The body the controller keeps in sync; the 4D look reads it for Far Sight and Blink. */
export const lensBody: MoveBody = { size: 'normal', hopT: -1, dashT: -1, flyT: -1, diveT: -1, sitting: false, farsight: false, speed: 0 };

const pose3 = look3.poseThing;
const still = look3.poseStatic;

export const look4: Look = {
  dim: 4, camera: 'follow',
  poseThing(t, i, h, r, n, o) {
    pose3(t, i, h, r, n, o);
    const near = rule4D.reachable(t, lensBody);
    o.scale = near ? 1 : 0.6;
    o.opacity = near ? 1 : 0.25;
  },
  poseStatic: still,
};

/** 5D: the trail sprites are drawn by EarthArt; the things stand as in 3D. */
export const look5: Look = { dim: 5, camera: 'follow', poseThing: pose3, poseStatic: still };

/** 6D: the thing is its chosen (or first) version; EarthArt draws the other two as ghosts. */
export const look6: Look = {
  dim: 6, camera: 'follow',
  poseThing(t, _i, _h, _r, _n, o) {
    const c = rule6D.collapsed(t);
    const off = rule6D.versionOffset(t, c ? rule6D.chosen(t) : 0);
    o.x = t.pos.x + off.x; o.y = 0; o.z = t.pos.z + off.z;
    o.scale = 1; o.opacity = c ? 1 : 0.45; o.visible = true;
  },
  poseStatic: still,
};

export const look7: Look = {
  dim: 7, camera: 'follow',
  poseThing(t, i, h, r, n, o) { pose3(t, i, h, r, n, o); o.y = 0.55 + 0.25 * Math.sin(n * 1.5 + i * 1.3); },
  poseStatic: still,
};

export const look8: Look = {
  dim: 8, camera: 'follow', poseThing: pose3,
  poseStatic(_h, _r, n, o) { o.sx = 1 + 0.02 * Math.sin(n * 2.1); o.sy = 1; o.sz = 1 + 0.02 * Math.sin(n * 1.7 + 1); o.ox = 0; o.oz = 0; o.opacity = 1; },
};

/** 9D: plain pose; the glassy river and blue lamps are EarthArt state toggles. */
export const look9: Look = { dim: 9, camera: 'follow', poseThing: pose3, poseStatic: still };

export const look10: Look = {
  dim: 10, camera: 'follow',
  // pivots on the hero, so what is drawn near him stays where it collides
  poseThing(t, i, h, r, n, o) { const s = 1 + 0.06 * rule10D.breath(n); pose3(t, i, h, r, n, o); o.x = h.x + (o.x - h.x) * s; o.z = h.z + (o.z - h.z) * s; o.scale = s; },
  poseStatic(h, _r, n, o) { const s = 1 + 0.06 * rule10D.breath(n); o.sx = s; o.sy = s; o.sz = s; o.ox = h.x; o.oz = h.z; o.opacity = 1; },
  tint(n, out) { out.setHSL((n * 0.04) % 1, 0.4, 0.72); return true; },
};

/** 11D: things are glow points (an EarthArt toggle) over a barely visible village. */
export const look11: Look = {
  dim: 11, camera: 'follow', poseThing: pose3,
  poseStatic(_h, _r, _n, o) { o.sx = 1; o.sy = 1; o.sz = 1; o.ox = 0; o.oz = 0; o.opacity = 0.15; },
  tint(_n, out) { out.setHex(0x04050f); return true; },
};
