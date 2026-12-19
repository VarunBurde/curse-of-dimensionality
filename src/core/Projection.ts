/** Slopes measure horizontal travel per unit of height lost. Aim the ends
 * of the light's travel through Ajita's centre at the ring and socket. */
const floor = -1.55;
const centreHeight = 1.05;
const starZ = 5.5;
const midZ = 2.5;
const socketX = 3.2;

export const FLATLAND = {
  floor, centreHeight, starZ, midZ, socketX,
  ringY: -1.42,
  initialSlope: -0.56,
  depthSlope: (midZ - starZ) / (centreHeight - floor),
  maxSlope: socketX / (centreHeight - floor),
  halfWidth: 5.5,
  halfDepth: 3.5,
  reach: 0.86,
};

export function tiltLight(slope: number): number {
  return Math.max(-FLATLAND.maxSlope, Math.min(FLATLAND.maxSlope, slope));
}

/** Same parallel projection and clipping as the glass floor's vertex shader. */
export function castOnPage(x: number, y: number, z: number, slope: number, out = { x: 0, z: 0, onPage: false }) {
  const drop = y - floor;
  out.x = x + drop * tiltLight(slope);
  out.z = z + drop * FLATLAND.depthSlope;
  out.onPage = Math.abs(out.x) <= FLATLAND.halfWidth && Math.abs(out.z - midZ) <= FLATLAND.halfDepth;
  return out;
}
