import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import '../src/render/HeightFog';

describe('height fog', () => {
  it('patches every fog chunk (a three update that renames them would silently drop it)', () => {
    for (const k of ['fog_pars_vertex', 'fog_vertex', 'fog_pars_fragment'] as const) expect(THREE.ShaderChunk[k]).toContain('vFogRise');
    expect(THREE.ShaderChunk.fog_fragment).toContain('fogBelow');
  });
});
