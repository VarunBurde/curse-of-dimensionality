import * as THREE from 'three';
import { beside } from '../core/world/Globe';
import { TOWNS, ground } from '../core/world/Land';
import { WAYMARKS } from '../core/world/Waymarks';
import type { Kit } from './CityArt';

const MANY = WAYMARKS.length,
  ALL = 2 ** MANY - 1,
  /** Little lamps on the string from each lantern over the village to the next, once every place is found. */
  BEADS = 9,
  POINTS = MANY * 2 + MANY * BEADS,
  /** How high one hangs over its place, seconds until it is up there, and how far off it is still drawn. */
  HIGH = 185,
  RISE = 11,
  FAR = 2300,
  /** The ring over the village. */
  RING = 60,
  OVER = 47,
  HUES = [0xffb648, 0xff7a3c, 0xffd884, 0xf0644e, 0xff9a2e],
  HOME = TOWNS[0];
/** Where each hangs in the ring: they are as near as can be to the side their place lies on. */
const SEAT: number[] = [];
WAYMARKS.map((w, i) => ({ i, a: Math.atan2(w.z - HOME.z, w.x - HOME.x) }))
  .sort((p, q) => p.a - q.a)
  .forEach(({ i }, n) => (SEAT[i] = n));

/** A round paper lantern, a metre wide, its middle at 0: pale at the crown, and bright where the flame is. */
export function paperLantern(k: Kit, material: THREE.Material): THREE.BufferGeometry {
  k.move(0, 0, 0).add('dome', 0xffffff, 0, 0.2, 0, 1, 0.4, 1).add('dome', 0xffffff, 0, -0.2, 0, 1, 0.4, 1, 0, Math.PI);
  for (const [y, w] of [[0.24, 0.82], [0.1, 0.99], [-0.1, 0.99], [-0.24, 0.82]]) k.add('drum', 0xd6a060, 0, y, 0, w, 0.018, w);
  k.add('drum', 0x8a4a26, 0, 0.41, 0, 0.36, 0.07, 0.36).add('drum', 0x8a4a26, 0, -0.41, 0, 0.36, 0.07, 0.36).add('drum', 0xc23a22, 0, -0.56, 0, 0.03, 0.26, 0.03).add('drum', 0xc23a22, 0, -0.75, 0, 0.09, 0.18, 0.09);
  const g = (k.build(material, material).children[0] as THREE.Mesh).geometry,
    { position: p, color: c } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const lit = 1 - 0.42 * Math.min(1, Math.abs(p.getY(i) + 0.1) / 0.5);
    c.setXYZ(i, c.getX(i) * (0.6 + 0.4 * lit), c.getY(i) * lit, c.getZ(i) * lit * lit);
  }
  return g;
}

/**
 * A lantern on a long line over every place that has been found, to be seen from far off by day and further by night; and
 * for each of them a smaller one over the village. When none is missing, those are strung together, and the ring goes round.
 */
export class Lanterns {
  readonly group = new THREE.Group();
  /** The places found, one bit each. */
  found = 0;
  /** In another time none of them has been hung yet, or none is left. */
  away = false;
  calm = false;
  private up = new Float32Array(MANY);
  private fresh = true;
  private then = 0;
  private paper = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  private bodies: THREE.InstancedMesh;
  private lines: THREE.InstancedMesh;
  private at = new Float32Array(POINTS * 3);
  private size = new Float32Array(POINTS);
  private halos: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private o = new THREE.Object3D();
  private hue = new THREE.Color();
  private tops: { x: number; y: number; z: number }[];
  /** `tops`: what the line of each is tied to, from the middle of its place. */
  constructor(k: Kit, tops: { x: number; y: number; z: number }[]) {
    this.tops = tops;
    this.bodies = new THREE.InstancedMesh(paperLantern(k, this.paper), this.paper, MANY * 2);
    this.bodies.setColorAt(0, this.hue.set(0xffffff));
    this.lines = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 5).translate(0, -0.5, 0), new THREE.MeshBasicMaterial({ color: 0x6a4c34 }), MANY);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.at, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('halo', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.halos = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uHigh: { value: 900 }, uNight: { value: 0 } },
        vertexShader: `
attribute float halo;
uniform float uHigh;
varying float vFade;
void main() {
	vec4 seen = modelViewMatrix * vec4( position, 1.0 );
	float far = max( 1.0, - seen.z );
	seen.xyz *= max( 0.5, 1.0 - 5.0 / far ); // in front of its own paper
	vFade = 1.0 - smoothstep( 1500.0, ${FAR.toFixed(1)}, far );
	gl_PointSize = halo <= 0.0 ? 0.0 : max( uHigh * 0.011 * step( 5.0, halo ), halo * uHigh * projectionMatrix[ 1 ][ 1 ] * 0.5 / far );
	gl_Position = halo <= 0.0 ? vec4( 0.0, 0.0, 2.0, 1.0 ) : projectionMatrix * seen;
}`,
        fragmentShader: `
uniform float uNight;
varying float vFade;
void main() {
	float d = 1.0 - min( 1.0, length( gl_PointCoord - 0.5 ) * 2.0 );
	float a = ( 0.55 * d * d * d + 0.9 * smoothstep( 0.72, 1.0, d ) ) * vFade * mix( 0.22, 1.0, uNight );
	if ( a < 0.004 ) discard;
	gl_FragColor = vec4( mix( vec3( 1.0, 0.5, 0.18 ), vec3( 1.0, 0.86, 0.6 ), d ), a );
}`,
      })
    );
    for (const m of [this.bodies, this.lines, this.halos]) (m.frustumCulled = false), this.group.add(m);
  }
  /** `night` 0–1. */
  update(x: number, z: number, t: number, night: number): void {
    const dt = Math.min(0.1, Math.max(0, t - this.then)),
      { o, size, bodies, lines, found } = this,
      still = this.calm;
    this.then = t;
    this.group.visible = found > 0 && !this.away;
    // (those already up when the world opens did not go up just now)
    for (let i = 0; i < MANY; i++) this.up[i] = found & (1 << i) ? (this.fresh || still ? 1 : Math.min(1, this.up[i] + dt / RISE)) : 0;
    this.fresh = false;
    if (!this.group.visible) return;
    const all = found === ALL,
      sway = still ? 0 : t;
    let n = 0,
      l = 0;
    size.fill(0);
    const hang = (p: number, px: number, py: number, pz: number, wide: number, i: number) => {
      o.position.set(px, py, pz);
      o.rotation.set(0.05 * Math.sin(sway * 0.6 + i), sway * 0.12 + i, 0.05 * Math.cos(sway * 0.5 + i * 2));
      o.scale.setScalar(wide);
      o.updateMatrix();
      bodies.setMatrixAt(n, o.matrix);
      bodies.setColorAt(n++, this.hue.setHex(HUES[i % HUES.length]));
      this.point(p, px, py, pz, wide * 3.4);
    };
    for (let i = 0; i < MANY; i++) {
      if (!this.up[i]) continue;
      const w = WAYMARKS[i],
        e = THREE.MathUtils.smootherstep(this.up[i], 0, 1),
        px = beside(w.x, x),
        pz = beside(w.z, z),
        top = this.tops[i],
        low = ground(w.x, w.z) + top.y;
      if (Math.hypot(px - x, pz - z) < FAR) {
        const y = low + 5 + (Math.max(HIGH, top.y + 52) - top.y - 5) * e,
          dx = 2.5 * Math.sin(sway * 0.23 + i) * e,
          dz = 2.5 * Math.cos(sway * 0.19 + i * 2) * e;
        hang(i, px + top.x + dx, y, pz + top.z + dz, 4 + 4.5 * e, i);
        // its line, from the lantern down to what it is tied to
        o.position.set(px + top.x + dx, y - 4, pz + top.z + dz);
        o.scale.set(0.16, Math.max(0.1, y - 4 - low), 0.16);
        o.rotation.set(-Math.atan2(dz, y - low), 0, Math.atan2(dx, y - low));
        o.updateMatrix();
        lines.setMatrixAt(l++, o.matrix);
      }
      // …and its twin over the village
      const s = this.seat(i, sway, all),
        far = beside(HOME.x, x);
      if (Math.hypot(far - x, beside(HOME.z, z) - z) < FAR) {
        const g = ground(HOME.x, HOME.z);
        hang(MANY + i, 4 + (s.x - 4) * e, g + 2 + (s.y - 2) * e, 6 + (s.z - 6) * e, 1.2 + 2 * e, i);
      }
    }
    if (all) this.string(sway);
    bodies.count = n;
    lines.count = l;
    bodies.instanceMatrix.needsUpdate = lines.instanceMatrix.needsUpdate = true;
    bodies.instanceColor!.needsUpdate = true;
    const { position, halo } = this.halos.geometry.attributes;
    position.needsUpdate = halo.needsUpdate = true;
    this.paper.color.setScalar(1 + 0.55 * night);
    const u = this.halos.material.uniforms;
    u.uNight.value = night;
    u.uHigh.value = innerHeight * Math.min(2, devicePixelRatio || 1);
  }
  private point(p: number, x: number, y: number, z: number, wide: number): void {
    this.at[p * 3] = x;
    this.at[p * 3 + 1] = y;
    this.at[p * 3 + 2] = z;
    this.size[p] = wide;
  }
  private sat = { x: 0, y: 0, z: 0 };
  /** Where one hangs over the village. (The answer is reused.) */
  private seat(i: number, t: number, all: boolean): { x: number; y: number; z: number } {
    const a = (SEAT[i] / MANY) * Math.PI * 2 - Math.PI + (all ? t * 0.018 : 0),
      s = this.sat;
    s.x = HOME.x + Math.cos(a) * RING;
    s.y = OVER + 1.4 * Math.sin(t * 0.4 + i * 1.3);
    s.z = HOME.z + Math.sin(a) * RING;
    return s;
  }
  /** The string that ties them together, sagging from each to the next. */
  private string(t: number): void {
    const g = ground(HOME.x, HOME.z);
    for (let i = 0; i < MANY; i++) {
      const j = SEAT.indexOf((SEAT[i] + 1) % MANY),
        { x, y, z } = this.seat(i, t, true),
        q = this.seat(j, t, true),
        k = Math.min(this.up[i], this.up[j]);
      if (k < 1) continue;
      for (let b = 0; b < BEADS; b++) {
        const u = (b + 1) / (BEADS + 1);
        this.point(MANY * 2 + i * BEADS + b, x + (q.x - x) * u, g + y + (q.y - y) * u - 5 * 4 * u * (1 - u) * 0.8, z + (q.z - z) * u, 1.5);
      }
    }
  }
  dispose(): void {
    for (const m of [this.bodies, this.lines]) m.geometry.dispose(), m.dispose();
    (this.lines.material as THREE.Material).dispose();
    this.halos.geometry.dispose();
    this.halos.material.dispose();
    this.paper.dispose();
  }
}
