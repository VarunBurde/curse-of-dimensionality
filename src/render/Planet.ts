import { CURVE } from '../core/world/Globe';
import * as THREE from 'three';

/**
 * The open world is drawn as a globe: everything falls away from the eye by d²/2R, d being how far off it is over the
 * ground. Only the picture is bent. Heights, walls and shots stay flat, and so does the sun's own (orthographic) view, so
 * shadows are looked up where they were cast.
 *
 * It is off for every other scene: `from(camera)` turns it on for what is drawn next, `from(null)` turns it off again.
 */
/** How round it looks, in metres: softer than the way round really is, so that one still sees ahead at 700 km/h. */
export const PLANET_R = CURVE;
const HALF_CURVE = 1 / (2 * PLANET_R);

/** Shared by every material there is. (three copies a material's uniforms, but keeps a typed array as the one it was given.) */
const now = new Float32Array(2);
export const planet = {
  R: PLANET_R,
  on: { value: now },
  eye: new THREE.Vector3(),
  from(cam: THREE.Camera | null): void {
    now[0] = cam ? HALF_CURVE : 0;
    if (cam) this.eye.copy(cam.position);
  },
};

/** Where a point of the flat world is drawn, seen from `cam`. Changes `v`. */
export function bend(v: THREE.Vector3, cam: { position: { x: number; z: number } }): THREE.Vector3 {
  const dx = v.x - cam.position.x,
    dz = v.z - cam.position.z;
  v.y -= (dx * dx + dz * dz) * HALF_CURVE;
  return v;
}
/** How far below level the horizon lies for an eye this high over the sea: the slope, down over along. */
export const dipAt = (high: number): number => Math.sqrt((2 * Math.max(0, high)) / PLANET_R);
/** …and how far off it is, in metres. */
export const horizonAt = (high: number): number => Math.sqrt(2 * Math.max(0, high) * PLANET_R);

// ── the shaders ──────────────────────────────────────────────────────────
// `planetFall` takes a point as the eye sees it, and says how much further down (in the same axes) it belongs.
const FALL = /* glsl */ `
#ifndef PLANET
	#define PLANET
	uniform vec2 uPlanet;
	vec3 planetFall( const in vec3 at ) {
		if ( uPlanet.x <= 0.0 || projectionMatrix[ 2 ][ 3 ] >= 0.0 ) return vec3( 0.0 );
		vec3 up = viewMatrix[ 1 ].xyz;
		float high = dot( up, at );
		return up * ( - uPlanet.x * max( 0.0, dot( at, at ) - high * high ) );
	}
#endif
`;
const chunks = THREE.ShaderChunk as Record<string, string>;
// (between them these two are in every one of three's own shaders that uses project_vertex)
for (const k of ['logdepthbuf_pars_vertex', 'clipping_planes_pars_vertex']) chunks[k] = FALL + chunks[k];
chunks.project_vertex = chunks.project_vertex.replace(
  'gl_Position = projectionMatrix * mvPosition;',
  `#ifdef PLANET
	#define PLANET_BENT
	mvPosition.xyz += planetFall( mvPosition.xyz );
#endif
gl_Position = projectionMatrix * mvPosition;`
);
for (const [name, s] of Object.entries(THREE.ShaderLib)) {
  if (name === 'sprite')
    s.vertexShader = s.vertexShader.replace('vec4 mvPosition = modelViewMatrix[ 3 ];', 'vec4 mvPosition = modelViewMatrix[ 3 ];\n\t#define PLANET_BENT\n\tmvPosition.xyz += planetFall( mvPosition.xyz );');
  if (/project_vertex|PLANET_BENT/.test(s.vertexShader)) s.uniforms.uPlanet = planet.on;
}

/** Shaders written by hand put each corner on the glass themselves: theirs is taken back from the glass, and let fall. */
export function bendShader(vertex: string): string {
  if (!/projectionMatrix/.test(vertex) || /project_vertex|planetFall/.test(vertex) || !/void\s+main\s*\(/.test(vertex)) return vertex;
  return (
    FALL +
    vertex.replace(/void\s+main\s*\(/, 'void flatMain(') +
    `
void main() {
	flatMain();
	if ( uPlanet.x > 0.0 && projectionMatrix[ 2 ][ 3 ] < 0.0 ) {
		float z = - gl_Position.w;
		vec3 at = vec3( ( gl_Position.xy - projectionMatrix[ 2 ].xy * z ) / vec2( projectionMatrix[ 0 ][ 0 ], projectionMatrix[ 1 ][ 1 ] ), z );
		gl_Position += projectionMatrix * vec4( planetFall( at ), 0.0 );
	}
}`
  );
}
// (a material with an onBeforeCompile of its own is left as it is: the sky, which is no part of the ground)
THREE.ShaderMaterial.prototype.onBeforeCompile = function (this: THREE.ShaderMaterial, sh) {
  if ((this as THREE.Material as { isRawShaderMaterial?: boolean }).isRawShaderMaterial) return;
  const bent = bendShader(sh.vertexShader);
  if (bent === sh.vertexShader) return;
  sh.vertexShader = bent;
  sh.uniforms.uPlanet = planet.on;
};

// ── what is in the picture ───────────────────────────────────────────────
// Things are left out by where they stand in the flat world; the eye's own view asks where they are drawn instead.
type Seen = THREE.Frustum & { level?: boolean };
const seen = new THREE.Sphere(),
  plain = THREE.Frustum.prototype.intersectsSphere,
  aim = THREE.Frustum.prototype.setFromProjectionMatrix;
THREE.Frustum.prototype.setFromProjectionMatrix = function (this: Seen, m, system) {
  const e = m.elements;
  this.level = !e[3] && !e[7] && !e[11]; // (a view without perspective: a light's)
  return aim.call(this, m, system);
};
THREE.Frustum.prototype.intersectsSphere = function (this: Seen, s) {
  if (!now[0] || this.level !== false) return plain.call(this, s);
  const { center: c, radius: r } = s,
    d = Math.hypot(c.x - planet.eye.x, c.z - planet.eye.z),
    least = Math.max(0, d - r) ** 2 * HALF_CURVE,
    most = (d + r) ** 2 * HALF_CURVE;
  seen.center.set(c.x, c.y - (least + most) / 2, c.z);
  seen.radius = r + (most - least) / 2;
  return plain.call(this, seen);
};
