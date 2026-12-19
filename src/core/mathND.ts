/**
 * Pure higher-dimensional geometry & cross-section math for Curse of Dimensionality (0D -> 11D).
 * Zero Three.js runtime dependencies so every geometric truth is deterministic and unit-testable.
 */

export interface Vec2 {
  x: number;
  y: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Vec4 {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface Interval1D {
  min: number;
  max: number;
}

export interface Slice2DResult {
  /** Solid 1D intervals intersecting the line y = 0 */
  solids: Interval1D[];
  /** Interior hollow safe pocket between two ring walls, if the hollow core crosses y = 0 */
  hollowGap: Interval1D | null;
}

/**
 * Computes exact 1D intervals produced when a 2D Disk (innerRadius = 0) or
 * 2D Hollow Ring / Annulus (innerRadius > 0) centered at (cx, cy) intersects the 1D line y = 0.
 */
export function slice2DWithLine(
  cx: number,
  cy: number,
  outerRadius: number,
  innerRadius = 0
): Slice2DResult {
  const absY = Math.abs(cy);
  if (absY >= outerRadius) {
    return { solids: [], hollowGap: null };
  }

  const dxOuter = Math.sqrt(Math.max(0, outerRadius * outerRadius - absY * absY));
  if (innerRadius <= 0 || absY >= innerRadius) {
    return {
      solids: [{ min: cx - dxOuter, max: cx + dxOuter }],
      hollowGap: null,
    };
  }

  const dxInner = Math.sqrt(Math.max(0, innerRadius * innerRadius - absY * absY));
  return {
    solids: [
      { min: cx - dxOuter, max: cx - dxInner },
      { min: cx + dxInner, max: cx + dxOuter },
    ],
    hollowGap: { min: cx - dxInner, max: cx + dxInner },
  };
}

/**
 * Exact 2D circle radius produced when a 3D sphere of radius R centered at z = cz intersects z = 0.
 */
export function slice3DSphereWithPlane(cz: number, radius: number): number {
  const absZ = Math.abs(cz);
  if (absZ >= radius) return 0;
  return Math.sqrt(Math.max(0, radius * radius - absZ * absZ));
}

export interface TorusSliceSample {
  /** Signed distance-like value <= 0 means point (x, y, 0) lies INSIDE the 3D tilted torus */
  inside: boolean;
  fieldValue: number;
}

/**
 * Evaluates whether point (x, y) on the 2D plane z = 0 lies inside a 3D Torus
 * with majorRadius R, minorRadius r, centered at (cx, cy, cz), tilted by `tiltX` radians around the X-axis.
 * When tiltX = pi/2 (standing upright like a vertical wheel passing through the 2D floor):
 *  - Near cz = 0, the torus cuts z = 0 as TWO separated circles around x = cx ± R.
 *  - Near |cz| ~ R, the bottom/top rim grazes z = 0 and fuses into a single continuous bridge!
 */
export function evaluate3DTorusOnPlane(
  x: number,
  y: number,
  cx: number,
  cy: number,
  cz: number,
  majorRadius: number,
  minorRadius: number,
  tiltX: number
): TorusSliceSample {
  // Translate point (x, y, 0) into torus-centered coordinates
  const px = x - cx;
  const py = y - cy;
  const pz = 0 - cz;

  // Inverse rotate by -tiltX around X-axis into torus local frame (torus lies in local XY plane)
  const cosT = Math.cos(-tiltX);
  const sinT = Math.sin(-tiltX);
  const lx = px;
  const ly = py * cosT - pz * sinT;
  const lz = py * sinT + pz * cosT;

  // Standard implicit torus SDF: (sqrt(lx^2 + ly^2) - R)^2 + lz^2 - r^2 <= 0
  const radial = Math.sqrt(lx * lx + ly * ly) - majorRadius;
  const fieldValue = Math.sqrt(radial * radial + lz * lz) - minorRadius;
  return {
    inside: fieldValue <= 0,
    fieldValue,
  };
}

/**
 * Checks whether a continuous horizontal bridge exists along y = cy from x = cx - halfSpan to cx + halfSpan
 * inside the Z = 0 cross-section of a vertical/tilted 3D torus.
 */
export function isTorusBridgeConnected(
  cx: number,
  cy: number,
  cz: number,
  majorRadius: number,
  minorRadius: number,
  tiltX: number,
  halfSpan: number,
  samples = 33
): boolean {
  for (let i = 0; i < samples; i++) {
    const t = i / (samples - 1);
    const x = cx - halfSpan + t * (2 * halfSpan);
    if (!evaluate3DTorusOnPlane(x, cy, cx, cy, cz, majorRadius, minorRadius, tiltX).inside) {
      return false;
    }
  }
  return true;
}

export type Plane4D = 'XY' | 'XZ' | 'YZ' | 'XW' | 'YW' | 'ZW';

/**
 * Exact orthogonal 4D rotation in any of the 6 coordinate planes of R^4.
 */
export function rotate4D(v: Vec4, plane: Plane4D, angle: number): Vec4 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  let { x, y, z, w } = v;

  switch (plane) {
    case 'XY':
      return { x: x * c - y * s, y: x * s + y * c, z, w };
    case 'XZ':
      return { x: x * c - z * s, y, z: x * s + z * c, w };
    case 'YZ':
      return { x, y: y * c - z * s, z: y * s + z * c, w };
    case 'XW':
      return { x: x * c - w * s, y, z, w: x * s + w * c };
    case 'YW':
      return { x, y: y * c - w * s, z, w: y * s + w * c };
    case 'ZW':
      return { x, y, z: z * c - w * s, w: z * s + w * c };
  }
}

/**
 * Perspective projection from 4D (XYZW) into 3D (XYZ) for wireframe hyper-shadows.
 */
export function perspectiveScale4D(w: number, cameraW = 3.4): number {
  return cameraW / Math.max(0.35, cameraW - w);
}

export function project4DTo3D(v: Vec4, cameraW = 3.4): Vec3 {
  const scale = perspectiveScale4D(v.w, cameraW);
  return {
    x: v.x * scale,
    y: v.y * scale,
    z: v.z * scale,
  };
}

/**
 * Exact intersection of a 4D line segment [a, b] with the 3D hyperplane w = wSlice.
 */
export function intersectEdge4DAtW(a: Vec4, b: Vec4, wSlice: number): Vec3 | null {
  const dwA = a.w - wSlice;
  const dwB = b.w - wSlice;
  const eps = 1e-6;
  if ((dwA < -eps && dwB < -eps) || (dwA > eps && dwB > eps)) {
    return null;
  }
  const denom = a.w - b.w;
  if (Math.abs(denom) < eps) {
    return { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5, z: (a.z + b.z) * 0.5 };
  }
  const t = (a.w - wSlice) / denom;
  if (t < -eps || t > 1 + eps) return null;
  const tc = Math.min(1, Math.max(0, t));
  return {
    x: a.x + tc * (b.x - a.x),
    y: a.y + tc * (b.y - a.y),
    z: a.z + tc * (b.z - a.z),
  };
}

export interface TesseractData4D {
  vertices: Vec4[];
  edges: [number, number][];
}

/**
 * Generates the canonical 16 vertices and 32 edges of a 4D Tesseract (8-cell) of half-extent `size`.
 */
export function generateTesseract4D(size = 1): TesseractData4D {
  const vertices: Vec4[] = [];
  for (let i = 0; i < 16; i++) {
    vertices.push({
      x: i & 1 ? size : -size,
      y: i & 2 ? size : -size,
      z: i & 4 ? size : -size,
      w: i & 8 ? size : -size,
    });
  }
  const edges: [number, number][] = [];
  for (let i = 0; i < 16; i++) {
    for (let bit = 0; bit < 4; bit++) {
      const j = i ^ (1 << bit);
      if (i < j) edges.push([i, j]);
    }
  }
  return { vertices, edges };
}

/**
 * Computes the 3D cross-section points of a rotated 4D Tesseract intersected with hyperplane w = wSlice.
 */
export function sliceTesseractAtW(
  vertices: Vec4[],
  edges: [number, number][],
  wSlice: number
): Vec3[] {
  const hits: Vec3[] = [];
  for (const [i, j] of edges) {
    const p = intersectEdge4DAtW(vertices[i], vertices[j], wSlice);
    if (p) hits.push(p);
  }
  return hits;
}

/**
 * Computes the signed determinant of three 3D basis vectors [e1, e2, e3].
 * Positive (+1) = Right-Handed chirality; Negative (-1) = Left-Handed chirality; ~0 = flattened into a 2D slice!
 */
export function determinant3D(e1: Vec3, e2: Vec3, e3: Vec3): number {
  return (
    e1.x * (e2.y * e3.z - e2.z * e3.y) -
    e1.y * (e2.x * e3.z - e2.z * e3.x) +
    e1.z * (e2.x * e3.y - e2.y * e3.x)
  );
}

/**
 * Rotates a 3D chiral basis through the 4D XW hyperplane by `xwAngle` and projects back to 3D XYZ.
 * At xwAngle = 0: det = initialSign (-1 for Left-Handed).
 * At xwAngle = pi/2: the X-axis points purely along W -> 3D projection collapses flat (det = 0).
 * At xwAngle = pi: X flips to -X -> det = +1 (Right-Handed!), impossible via any 3D SO(3) rotation.
 */
export function rotateChiralBasisXW(
  basis: [Vec3, Vec3, Vec3],
  xwAngle: number
): { projected: [Vec3, Vec3, Vec3]; det: number } {
  const projected = basis.map((b) => {
    const r = rotate4D({ x: b.x, y: b.y, z: b.z, w: 0 }, 'XW', xwAngle);
    return { x: r.x, y: r.y, z: r.z };
  }) as [Vec3, Vec3, Vec3];
  return {
    projected,
    det: determinant3D(projected[0], projected[1], projected[2]),
  };
}

/**
 * Computes effective geodesic distance across an 8D Law-Plane folded through the 9th Dimension.
 * When foldAngle = 0, full rawDistance separates Origin and Infinity.
 * When foldAngle = pi, opposite ends of the sheet touch cleanly through 9D -> distance -> 0.
 */
export function foldedGeodesicDistance(rawDistance: number, foldAngle: number): number {
  const clamped = Math.max(0, Math.min(Math.PI, foldAngle));
  // Folding a sheet of length L cleanly brings endpoints together as L * cos(foldAngle / 2)
  return rawDistance * Math.cos(clamped * 0.5);
}

/**
 * Parametric 3D projection of a 2D slice of a quintic Calabi-Yau manifold (z1^n + z2^n = 1)
 * used for the 10D-11D M-Theory harmonic manifold visualization.
 */
export function calabiYauPoint(
  u: number,
  v: number,
  n = 5,
  k1 = 0,
  k2 = 0,
  alpha = 0.65
): Vec3 {
  // Complex z1 = exp(2*pi*i*k1/n) * (cos(u + i*v))^(2/n)
  // Using real-valued smooth trigonometric approximation of the Hanson Calabi-Yau cross-section
  const cu = Math.cos(u);
  const su = Math.sin(u);
  const chv = Math.cosh(v);
  const shv = Math.sinh(v);

  // cos(u + i*v) = cos(u)cosh(v) - i*sin(u)sinh(v)
  const r1 = Math.hypot(cu * chv, -su * shv);
  const t1 = Math.atan2(-su * shv, cu * chv);
  const powR1 = Math.pow(Math.max(1e-5, r1), 2 / n);
  const ang1 = (2 * t1 + 2 * Math.PI * k1) / n;

  // sin(u + i*v) = sin(u)cosh(v) + i*cos(u)sinh(v)
  const r2 = Math.hypot(su * chv, cu * shv);
  const t2 = Math.atan2(cu * shv, su * chv);
  const powR2 = Math.pow(Math.max(1e-5, r2), 2 / n);
  const ang2 = (2 * t2 + 2 * Math.PI * k2) / n;

  const z1Re = powR1 * Math.cos(ang1);
  const z1Im = powR1 * Math.sin(ang1);
  const z2Re = powR2 * Math.cos(ang2);
  const z2Im = powR2 * Math.sin(ang2);

  return {
    x: z1Re,
    y: z2Re,
    z: z1Im * Math.cos(alpha) + z2Im * Math.sin(alpha),
  };
}
