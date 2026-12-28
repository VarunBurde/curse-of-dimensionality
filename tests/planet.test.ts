import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import '../src/render/HeightFog';
import { bend, bendShader, dipAt, horizonAt, planet } from '../src/render/Planet';

const cam = new THREE.PerspectiveCamera(56, 1.6, 0.12, 1500);

describe('the globe', () => {
  it('lets a point fall by d²/2R, from wherever the eye stands', () => {
    cam.position.set(100, 40, -50);
    const v = bend(new THREE.Vector3(100, 7, -50), cam);
    expect(v.y).toBe(7);
    bend(v.set(100 + 300, 7, -50 + 400), cam);
    expect([v.x, v.z]).toEqual([400, 350]);
    expect(v.y).toBeCloseTo(7 - 500 ** 2 / 5200, 6);
  });
  it('is the same picture after a step right round', () => {
    cam.position.set(2390, 5, 10);
    const a = bend(new THREE.Vector3(2500, 3, 90), cam).y;
    cam.position.x -= 4800;
    expect(bend(new THREE.Vector3(2500 - 4800, 3, 90), cam).y).toBeCloseTo(a, 9);
  });
  it('has its horizon where the bent sea is highest on the glass', () => {
    for (const high of [3, 60, 300]) {
      let best = -Infinity,
        at = 0;
      for (let d = 1; d < 3000; d++) {
        const slope = (-high - d * d / (2 * planet.R)) / d;
        if (slope > best) (best = slope), (at = d);
      }
      expect(-best).toBeCloseTo(dipAt(high), 3);
      expect(Math.abs(at - horizonAt(high))).toBeLessThan(1);
    }
  });
  it('patches every chunk it needs (a three update that renames them would silently drop it)', () => {
    expect(THREE.ShaderChunk.project_vertex).toContain('planetFall');
    expect(THREE.ShaderChunk.fog_vertex).toContain('PLANET_BENT');
    expect(THREE.ShaderLib.sprite.vertexShader).toContain('planetFall');
    for (const [name, s] of Object.entries(THREE.ShaderLib)) {
      if (!s.vertexShader.includes('#include <project_vertex>') || /cube|equirect/i.test(name)) continue; // (a painted sky has no ground)
      expect(s.vertexShader, name).toMatch(/logdepthbuf_pars_vertex|clipping_planes_pars_vertex/);
      expect(THREE.UniformsUtils.clone(s.uniforms).uPlanet.value, name).toBe(planet.on.value);
    }
  });
  it('wraps a hand-written shader once, and leaves the full-screen ones alone', () => {
    const s = 'void main(){ gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      bent = bendShader(s);
    expect(bent).toContain('flatMain();');
    expect(bendShader(bent)).toBe(bent);
    expect(bendShader('void main(){ gl_Position=vec4(position,1.); }')).not.toContain('planetFall');
  });
  it('leaves things out by where they are drawn, but only for the eye', () => {
    // from high up, looking down: what stands level ahead of the glass far off is drawn lower, in the picture
    const eye = new THREE.PerspectiveCamera(40, 1, 0.1, 3000),
      f = new THREE.Frustum(),
      see = (c: THREE.Camera) => (c.updateMatrixWorld(), f.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse))),
      far = new THREE.Sphere(new THREE.Vector3(0, 0, -1200), 5);
    eye.position.set(0, 100, 0);
    eye.rotation.x = -0.5;
    see(eye);
    expect(f.intersectsSphere(far)).toBe(false);
    planet.from(eye);
    expect(f.intersectsSphere(far)).toBe(true);
    const sun = new THREE.OrthographicCamera(-50, 50, 50, -50, 1, 3000);
    see(sun);
    expect(f.intersectsSphere(far)).toBe(true); // (level with it, where it stands)
    planet.from(null);
    see(eye);
    expect(f.intersectsSphere(far)).toBe(false);
  });
});
