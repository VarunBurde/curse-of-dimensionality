import { CAMPS } from '../core/world/Sites';
import { HOME, countryAt } from '../core/world/Countries';
import { ASCENT_SITES, SEA, TOWNS, ground, terrainAt } from '../core/world/Land';
import * as THREE from 'three';
import type { Batch } from '../roads/Archipelago';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { beast } from '../render/Fauna';

const open = (x: number, z: number): boolean =>
  terrainAt(x, z) === 'village' && ground(x, z) > SEA + 1.4 && !TOWNS.some((t) => Math.hypot(x - t.x, z - t.z) < t.r + 8) && !ASCENT_SITES.some((t) => Math.hypot(x - t.x, z - t.z) < t.r + 6) && !CAMPS.some((t) => Math.hypot(x - t.x, z - t.z) < 34);

const FLOCK = 9;
/** One colour over a whole shape, ready to be joined with others. */
const dyed = (g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry => {
  const flat = g.index ? g.toNonIndexed() : g,
    c = new THREE.Color(hex);
  flat.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: flat.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3));
  flat.deleteAttribute('uv');
  if (!flat.attributes.normal) flat.computeVertexNormals();
  return flat;
};
const flat = (...points: number[]): THREE.BufferGeometry => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
/** A bird facing +x: a slim body with a beak and a fanned tail, and one swept wing (the other is its mirror). */
const birdBody = (): THREE.BufferGeometry =>
  mergeGeometries([
    dyed(new THREE.SphereGeometry(1, 10, 7).scale(0.25, 0.075, 0.075), 0xffffff),
    dyed(new THREE.SphereGeometry(1, 8, 6).scale(0.075, 0.06, 0.055).translate(0.25, 0.035, 0), 0xffffff),
    dyed(new THREE.ConeGeometry(0.02, 0.12, 5).rotateZ(-Math.PI / 2).translate(0.37, 0.03, 0), 0xe0a040),
    dyed(flat(-0.18, 0.01, 0, -0.44, 0, -0.1, -0.44, 0, 0.1), 0xc8c8c8),
  ])!;
const birdWing = (): THREE.BufferGeometry =>
  mergeGeometries([
    dyed(flat(0.13, 0, 0, -0.12, 0, 0, 0.17, 0.05, 0.34, -0.12, 0, 0, -0.1, 0.05, 0.36, 0.17, 0.05, 0.34), 0xffffff),
    dyed(flat(0.17, 0.05, 0.34, -0.1, 0.05, 0.36, -0.14, 0, 0.82), 0x8a8a8a),
  ])!;

/**
 * What lives in the open: herds that run from you, birds that go up as you come near, moths by day, fireflies by
 * night, and whatever the trees let fall. shortcut: every player's screen has its own, share them if they ever matter to play.
 */
export class Wild {
  private herd = Array.from({ length: 5 }, (_, i) => ({ g: beast('deer', [0x9a6a42, 0xa87a50, 0x8a5c3a][i % 3]), x: 0, z: 0, face: i * 1.3, run: 0, pause: i }));
  private there = false;
  private look = 0;
  private flocks = Array.from({ length: 2 }, () => ({ x: 1e9, z: 0, y: 0, a: 0, up: 0 }));

  /** Flat shading, so the mirrored wing is lit from the same side as the other. */
  private feathers = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide, flatShading: true });
  private bodies = new THREE.InstancedMesh(birdBody(), this.feathers, FLOCK * 2);
  private wings = new THREE.InstancedMesh(birdWing(), this.feathers, FLOCK * 4);
  private o = new THREE.Object3D();

  constructor(scene: THREE.Scene) {
    this.o.rotation.order = 'YXZ';
    for (const m of [this.bodies, this.wings]) {
      m.frustumCulled = false; // (they are never where they were)
      m.castShadow = true;
      const c = new THREE.Color();
      for (let i = 0; i < m.count; i++) m.setColorAt(i, c.setHex(i < m.count / 2 ? 0xd9d4c6 : 0x5c4c40));
      scene.add(m);
    }
    this.herd.forEach((d, i) => {
      d.g.scale.setScalar(i ? 1.1 + (i % 2) * 0.2 : 1.45);
      d.g.visible = false;
      scene.add(d.g);
    });
  }

  draw(b: Batch, dt: number, t: number, me: { x: number; y: number; z: number }, night: number): void {
    this.graze(dt, t, me);
    this.bodies.visible = this.wings.visible = night < 0.6;
    if (night < 0.6) this.fly(dt, t, me);
    const { land, much } = countryAt(me.x, me.z),
      wild = terrainAt(me.x, me.z) === 'village' && !TOWNS.some((s) => Math.hypot(me.x - s.x, me.z - s.z) < s.r);
    // The bits in the air hang in a box that comes along with you: each wraps round as you walk.
    const S = 34,
      petals = land?.drift && much > 0.35 ? 70 : 0;
    for (let i = 0; i < petals; i++) {
      const x = me.x + ((((i * 7.31 + t * 0.9 - me.x) % S) + S) % S) - S / 2,
        z = me.z + ((((i * 11.17 + t * 0.5 - me.z) % S) + S) % S) - S / 2,
        y = ground(x, z) + 9 - ((i * 1.93 + t * (0.8 + (i % 5) * 0.12)) % 9);
      b.add('dash', land!.drift!, x + Math.sin(t * 1.4 + i) * 0.4, y, z, 0.11, 0.012, 0.075, t * 1.3 + i, t * 2 + i, i);
    }
    if (!wild) return;
    const colours = (land ?? HOME).petals,
      glow = night > 0.5;
    for (let i = 0; i < (glow ? 46 : 12); i++) {
      const w = S * (glow ? 1 : 0.7),
        x = me.x + ((((i * 9.7 + Math.sin(t * 0.3 + i) * 2 - me.x) % w) + w) % w) - w / 2,
        z = me.z + ((((i * 13.3 + Math.cos(t * 0.27 + i * 2) * 2 - me.z) % w) + w) % w) - w / 2,
        y = ground(x, z) + 0.5 + 0.5 * Math.sin(t * 0.9 + i * 1.7) + (i % 3) * 0.35;
      if (y < SEA + 0.8) continue;
      if (glow) b.add('ember', 0xdcff7a, x, y, z, 0.05 * Math.max(0, Math.sin(t * 1.6 + i * 2.1)));
      else {
        const flap = 0.9 * Math.sin(t * 13 + i * 2),
          ry = t * 0.6 + i;
        for (const s of [-1, 1]) b.add('dash', colours[i % colours.length], x + Math.cos(ry) * s * 0.045, y + Math.abs(flap) * 0.03, z - Math.sin(ry) * s * 0.045, 0.1, 0.008, 0.09, ry, s * flap);
      }
    }
  }

  private graze(dt: number, t: number, me: { x: number; z: number }): void {
    const far = Math.hypot(this.herd[0].x - me.x, this.herd[0].z - me.z);
    if (!this.there || far > 170) {
      // try now and then to put them somewhere ahead, out in the open
      if (this.there) for (const d of this.herd) d.g.visible = false;
      this.there = false;
      if ((this.look -= dt) > 0) return;
      this.look = 1.5;
      const a = Math.random() * 6.283,
        x = me.x + Math.cos(a) * 85,
        z = me.z + Math.sin(a) * 85;
      if (!open(x, z)) return;
      this.herd.forEach((d, i) => ((d.x = x + Math.cos(i * 2.4) * 2.2 * Math.sqrt(i)), (d.z = z + Math.sin(i * 2.4) * 2.2 * Math.sqrt(i)), (d.run = 0), (d.g.visible = true)));
      this.there = true;
    }
    for (const [i, d] of this.herd.entries()) {
      const dx = d.x - me.x,
        dz = d.z - me.z,
        near = Math.hypot(dx, dz);
      if (near < 15) for (const o of this.herd) o.run = Math.max(o.run, 2.4);
      d.run -= dt;
      let speed = 0;
      if (d.run > 0) {
        const to = Math.atan2(dx, dz) + 0.25 * Math.sin(i * 3 + t) - d.face;
        d.face += Math.atan2(Math.sin(to), Math.cos(to)) * Math.min(1, dt * 6);
        speed = 12;
      } else if ((d.pause -= dt) < 0) {
        speed = 0.8;
        if (d.pause < -3) (d.pause = 2 + ((i * 1.7 + t) % 5)), (d.face += Math.sin(t * 3 + i) * 1.4);
      }
      const x = d.x + Math.sin(d.face) * speed * dt,
        z = d.z + Math.cos(d.face) * speed * dt;
      if (open(x, z)) (d.x = x), (d.z = z);
      else d.face += dt * 5;
      d.g.position.set(d.x, ground(d.x, d.z) + (speed > 5 ? 0.45 * Math.abs(Math.sin(t * 9 + i)) : 0), d.z);
      d.g.rotation.set(0, d.face - Math.PI / 2, speed > 5 ? 0.16 * Math.sin(t * 9 + i) : 0);
    }
  }

  /** Bird `i` of all: where it is, the way it faces, how far its wings are raised and how wide they are held. */
  private bird(i: number, x: number, y: number, z: number, ry: number, raise: number, wide: number): void {
    const o = this.o;
    o.position.set(x, y, z);
    o.rotation.set(0, ry, 0);
    o.scale.setScalar(1);
    o.updateMatrix();
    this.bodies.setMatrixAt(i, o.matrix);
    for (const s of [-1, 1]) {
      o.rotation.x = -s * raise;
      o.scale.z = s * wide;
      o.updateMatrix();
      this.wings.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), o.matrix);
    }
  }

  private fly(dt: number, t: number, me: { x: number; z: number }): void {
    this.bodies.instanceMatrix.needsUpdate = this.wings.instanceMatrix.needsUpdate = true;
    this.flocks.forEach((f, n) => {
      if (Math.hypot(f.x - me.x, f.z - me.z) > 190) {
        const a = Math.random() * 6.283;
        f.x = me.x + Math.cos(a) * 60;
        f.z = me.z + Math.sin(a) * 60;
        f.a = a + 2;
        f.up = n ? 1 : 0; // the first sits in the grass until you come
      }
      const sits = !n && !f.up;
      if (sits && Math.hypot(f.x - me.x, f.z - me.z) > 16 && open(f.x, f.z)) {
        for (let i = 0; i < FLOCK; i++) {
          const x = f.x + Math.cos(i * 2.4) * Math.sqrt(i) * 0.9,
            z = f.z + Math.sin(i * 2.4) * Math.sqrt(i) * 0.9;
          // (feeding, wings folded against the body)
          this.bird(i, x, ground(x, z) + 0.07 + 0.03 * Math.max(0, Math.sin(t * 5 + i * 2)), z, i, -0.35, 0.13);
        }
        return;
      }
      f.up += dt;
      f.a += dt * 0.12 * Math.sin(t * 0.2 + n * 3);
      const v = n ? 9 : 11,
        base = n ? 30 : Math.min(26, 1 + f.up * 5);
      f.x += Math.cos(f.a) * v * dt;
      f.z += Math.sin(f.a) * v * dt;
      const ry = -f.a,
        fx = Math.cos(f.a),
        fz = Math.sin(f.a);
      for (let i = 0; i < FLOCK; i++) {
        // a loose arrowhead
        const back = Math.ceil(i / 2) * 1.5,
          side = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 1.25,
          x = f.x - fx * back - fz * side,
          z = f.z - fz * back + fx * side,
          y = Math.max(ground(x, z), SEA) + base + 0.5 * Math.sin(t * 1.3 + i),
          // a run of wingbeats, then a glide on spread wings
          beat = Math.min(1, Math.max(0, 0.6 + 1.6 * Math.sin(t * 0.7 + n * 2 + i * 0.35)));
        this.bird(n * FLOCK + i, x, y, z, ry, 0.14 + 0.62 * beat * Math.sin(t * (n ? 6 : 9) + i * 0.9), 1);
      }
    });
  }

  dispose(): void {
    for (const m of [this.bodies, this.wings]) (m.geometry.dispose(), m.dispose());
    this.feathers.dispose();
    for (const { g } of this.herd) g.traverse((o) => o instanceof THREE.Mesh && (o.geometry.dispose(), (o.material as THREE.Material).dispose()));
  }
}
