import { describe, expect, it } from 'vitest';
import {
  calabiYauPoint,
  determinant3D,
  evaluate3DTorusOnPlane,
  foldedGeodesicDistance,
  generateTesseract4D,
  intersectEdge4DAtW,
  isTorusBridgeConnected,
  rotate4D,
  rotateChiralBasisXW,
  slice2DWithLine,
  slice3DSphereWithPlane,
  sliceTesseractAtW,
  Vec3,
} from '../src/core/mathND';

describe('Higher-Dimensional Cross-Section & Geometry Engine (mathND)', () => {
  it('slices a 2D Hollow Ring with the 1D line y=0 into 0 -> 1 -> 2 walls with an interior safe gap', () => {
    // Far above line: no intersection
    const miss = slice2DWithLine(0, 4.0, 3.0, 1.8);
    expect(miss.solids).toHaveLength(0);
    expect(miss.hollowGap).toBeNull();

    // Grazing outer rim (1.8 <= |y| < 3.0): 1 solid wall segment
    const rim = slice2DWithLine(0, 2.2, 3.0, 1.8);
    expect(rim.solids).toHaveLength(1);
    expect(rim.hollowGap).toBeNull();

    // Center crossing (|y| < 1.8): splits into TWO solid walls with a hollow safe pocket!
    const center = slice2DWithLine(0, 0.0, 3.0, 1.8);
    expect(center.solids).toHaveLength(2);
    expect(center.solids[0].min).toBeCloseTo(-3.0, 5);
    expect(center.solids[0].max).toBeCloseTo(-1.8, 5);
    expect(center.solids[1].min).toBeCloseTo(1.8, 5);
    expect(center.solids[1].max).toBeCloseTo(3.0, 5);
    expect(center.hollowGap).not.toBeNull();
    expect(center.hollowGap!.min).toBeCloseTo(-1.8, 5);
    expect(center.hollowGap!.max).toBeCloseTo(1.8, 5);
  });

  it('computes exact 2D circle radius for a 3D Sphere dropping through Flatland (z=0)', () => {
    expect(slice3DSphereWithPlane(3.0, 2.6)).toBe(0);
    expect(slice3DSphereWithPlane(0.0, 2.6)).toBeCloseTo(2.6, 5);
    expect(slice3DSphereWithPlane(1.3, 2.6)).toBeCloseTo(Math.sqrt(2.6 * 2.6 - 1.3 * 1.3), 5);
  });

  it('transitions a 3D Vertical Torus Z=0 slice from 2 disjoint islands into a unified bridge', () => {
    const R = 2.55;
    const r = 1.12;
    const tilt = Math.PI * 0.5;

    // At cz = 0, center x=0 is inside the torus hole -> NOT connected across the chasm!
    expect(evaluate3DTorusOnPlane(0, 0, 0, 0, 0, R, r, tilt).inside).toBe(false);
    expect(isTorusBridgeConnected(0, 0, 0, R, r, tilt, 2.45)).toBe(false);

    // Across cz in [1.55, 2.65], the vertical torus rim generously bridges the entire chasm [-2.45, +2.45]!
    expect(evaluate3DTorusOnPlane(0, 0, 0, 0, 2.1, R, r, tilt).inside).toBe(true);
    expect(isTorusBridgeConnected(0, 0, 2.1, R, r, tilt, 2.45)).toBe(true);
    expect(isTorusBridgeConnected(0, 0, 1.7, R, r, tilt, 2.45)).toBe(true);
  });

  it('flips a 3D Left-Handed basis into Right-Handed via 4D XW rotation (impossible in 3D)', () => {
    const leftBasis: [Vec3, Vec3, Vec3] = [
      { x: -1, y: 0, z: 0 },
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0, z: 1 },
    ];

    // Pure 3D rotations strictly preserve chirality det = -1
    const rot3D = leftBasis.map((b) => {
      const r = rotate4D({ ...b, w: 0 }, 'XY', 1.23);
      return { x: r.x, y: r.y, z: r.z };
    }) as [Vec3, Vec3, Vec3];
    expect(determinant3D(rot3D[0], rot3D[1], rot3D[2])).toBeCloseTo(-1, 5);

    // 4D XW rotation: 0 -> det=-1, pi/2 -> flattened 2D slice (det=0), pi -> Right-Handed (det=+1)!
    expect(rotateChiralBasisXW(leftBasis, 0).det).toBeCloseTo(-1, 5);
    expect(rotateChiralBasisXW(leftBasis, Math.PI * 0.5).det).toBeCloseTo(0, 5);
    expect(rotateChiralBasisXW(leftBasis, Math.PI).det).toBeCloseTo(1, 5);
  });

  it('generates an exact 16-vertex, 32-edge 4D Tesseract and computes 3D hyperplane slices at w=w0', () => {
    const tess = generateTesseract4D(1);
    expect(tess.vertices).toHaveLength(16);
    expect(tess.edges).toHaveLength(32);

    // Slice unrotated unit tesseract at w = 0 -> intersects all 8 edges spanning w = -1 to w = +1!
    const midHits = sliceTesseractAtW(tess.vertices, tess.edges, 0);
    expect(midHits).toHaveLength(8);

    // Slice rotated tesseract at w = 0 -> non-empty 3D cross-section polyhedron vertices
    const rotated = tess.vertices.map((v) => rotate4D(rotate4D(v, 'XW', 0.6), 'ZW', 0.4));
    const rotHits = sliceTesseractAtW(rotated, tess.edges, 0);
    expect(rotHits.length).toBeGreaterThanOrEqual(8);

    // Single edge sanity check
    const hit = intersectEdge4DAtW({ x: 0, y: 0, z: 0, w: -2 }, { x: 4, y: 2, z: 0, w: 2 }, 0);
    expect(hit).toEqual({ x: 2, y: 1, z: 0 });
  });

  it('collapses geodesic distance to zero under a 9D manifold crease of pi radians', () => {
    expect(foldedGeodesicDistance(12, 0)).toBeCloseTo(12, 5);
    expect(foldedGeodesicDistance(12, Math.PI * 0.5)).toBeCloseTo(12 * Math.SQRT1_2, 4);
    expect(foldedGeodesicDistance(12, Math.PI)).toBeCloseTo(0, 5);
  });

  it('produces finite 3D projection coordinates for the 10D quintic Calabi-Yau manifold', () => {
    const pt = calabiYauPoint(0.4, 0.25, 5, 1, 2);
    expect(Number.isFinite(pt.x)).toBe(true);
    expect(Number.isFinite(pt.y)).toBe(true);
    expect(Number.isFinite(pt.z)).toBe(true);
  });
});
