import type { Look } from './Look';
import { THREAD_Z } from '../rules/stateless';

/** 0D to 3D: the village flattens toward a point, a thread and a page. */

export const look3: Look = {
  dim: 3, camera: 'follow',
  poseThing(t, _i, _h, _r, _n, o) { o.x = t.pos.x; o.y = 0; o.z = t.pos.z; o.scale = 1; o.opacity = 1; o.visible = true; },
  poseStatic(_h, _r, _n, o) { o.sx = 1; o.sy = 1; o.sz = 1; o.ox = 0; o.oz = 0; o.opacity = 1; },
};

export const look0: Look = {
  dim: 0, camera: 'point',
  poseThing(_t, _i, h, _r, _n, o) { o.x = h.x; o.y = 0.6; o.z = h.z; o.scale = 0.05; o.opacity = 1; o.visible = true; },
  poseStatic(h, _r, _n, o) { o.sx = 0.02; o.sy = 0.02; o.sz = 0.02; o.ox = h.x; o.oz = h.z; o.opacity = 1; },
  tint(_n, out) { out.setHex(0x0b0d22); return true; },
};

export const look1: Look = {
  dim: 1, camera: 'side',
  poseThing(t, _i, _h, _r, _n, o) { o.x = t.pos.x; o.y = 0; o.z = THREAD_Z; o.scale = 1; o.opacity = 1; o.visible = true; },
  poseStatic(_h, _r, _n, o) { o.sx = 1; o.sy = 1; o.sz = 0.02; o.ox = 0; o.oz = THREAD_Z; o.opacity = 1; },
};

export const look2: Look = {
  dim: 2, camera: 'top',
  poseThing(t, _i, _h, _r, _n, o) { o.x = t.pos.x; o.y = 0; o.z = t.pos.z; o.scale = 0.8; o.opacity = 1; o.visible = true; },
  poseStatic(_h, _r, _n, o) { o.sx = 1; o.sy = 0.02; o.sz = 1; o.ox = 0; o.oz = 0; o.opacity = 1; },
};
