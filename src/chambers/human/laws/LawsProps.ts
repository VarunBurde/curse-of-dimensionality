import * as THREE from 'three';
import { mat } from '../WorldKit';
import { softDot } from './softDot';

/**
 * Props for 9D (the laws of Gaṅgā's fall): a snowy cliff block, Śiva's coils (shown only as a
 * spiral of dark stone and mist, never as a figure), and Gaṅgā herself: a stream of water
 * whose fall follows the laws you set (how strong gravity is, how much space bends).
 */

/** Snow in full sun: any whiter and the whole plain blooms out. */
export const SNOW = 0xa9b6c9;

/** A cliff block whose top surface is at `top` and which reaches far down. */
export function cliff(x0: number, x1: number, z0: number, z1: number, top: number, color = 0x8b94a3, snow = SNOW): THREE.Group {
  const g = new THREE.Group();
  const depth = 40;
  const body = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, depth, z1 - z0), mat(color));
  body.position.set((x0 + x1) / 2, top - depth / 2, (z0 + z1) / 2);
  body.receiveShadow = true;
  body.castShadow = true;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 + 0.05, 0.3, z1 - z0 + 0.05), mat(snow));
  cap.position.set((x0 + x1) / 2, top - 0.14, (z0 + z1) / 2);
  cap.receiveShadow = true;
  g.add(body, cap);
  return g;
}

/** Śiva's matted hair, shown only as a great spiral of dark coils wrapped in mist. */
export function coils(radius = 3.4, height = 14, turns = 3.2): THREE.Group {
  const g = new THREE.Group();
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= 160; i++) {
    const u = i / 160;
    const a = u * turns * Math.PI * 2;
    const r = radius * (0.7 + 0.3 * Math.sin(u * Math.PI));
    pts.push(new THREE.Vector3(Math.cos(a) * r, height / 2 - u * height, Math.sin(a) * r));
  }
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, 0.55, 8, false), mat(0x334155));
  tube.castShadow = true;
  g.add(tube);
  // Mist wrapped around the coils
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const c = canvas.getContext('2d')!;
  const grd = c.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,0.85)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = grd;
  c.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.45, depthWrite: false }));
    const a = Math.random() * Math.PI * 2;
    s.position.set(Math.cos(a) * radius * 1.2, height / 2 - Math.random() * height, Math.sin(a) * radius * 1.2);
    s.scale.setScalar(3 + Math.random() * 3);
    g.add(s);
  }
  // A crescent moon resting at the top (a symbol of Śiva)
  const moon = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.22, 8, 24, Math.PI * 1.1), mat(0xf8fafc, { emissive: 0xe2e8f0, emissiveIntensity: 0.6 }));
  moon.position.set(0, height / 2 + 1.4, 0);
  moon.rotation.z = Math.PI * 1.45;
  g.add(moon);
  return g;
}

export interface FallLaws {
  /** Gravity, 1 = normal. */
  g: number;
  /** How much space is bent, 0..1. */
  k: number;
}

/**
 * Gaṅgā: particles falling from the sky through the coils to the ground. Their path follows the
 * current laws: strong gravity → a fast, hard fall; very weak → she floats up as mist; a little
 * bend → she misses the coils; the right bend → she spirals gently through them.
 */
export class RiverFall {
  readonly points: THREE.Points;
  private phase: Float32Array;
  private jitter: Float32Array;
  private readonly n: number;
  constructor(
    private top: number,
    private bottom: number,
    private coilTop: number,
    private coilBottom: number,
    private coilRadius: number,
    n = 900
  ) {
    this.n = n;
    this.phase = new Float32Array(n);
    this.jitter = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      this.phase[i] = Math.random();
      this.jitter[i * 2] = Math.random() * 2 - 1;
      this.jitter[i * 2 + 1] = Math.random() * 2 - 1;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    this.points = new THREE.Points(
      g,
      new THREE.PointsMaterial({ color: 0xc8eeff, size: 0.9, map: softDot(), transparent: true, opacity: 0.9, depthWrite: false })
    );
    this.points.frustumCulled = false;
    this.veil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 1.1, top - bottom, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide })
    );
    this.veil.position.y = (top + bottom) / 2;
    this.points.add(this.veil);
  }

  /** A pale column of falling water (hidden while she spirals or drifts). */
  private veil: THREE.Mesh;

  /** Where a drop is at phase u (0 = sky, 1 = ground) for these laws (local coordinates). */
  pathAt(u: number, laws: FallLaws, jx = 0, jz = 0): THREE.Vector3 {
    const y = this.top + (this.bottom - this.top) * u;
    let x = jx * 0.5;
    let z = jz * 0.5;
    if (y < this.coilTop && y > this.coilBottom) {
      const v = (this.coilTop - y) / (this.coilTop - this.coilBottom);
      const turns = 0.5 + laws.k * 4;
      const r = this.coilRadius * Math.min(1, laws.k * 1.6) * Math.sin(Math.PI * v);
      const a = v * turns * Math.PI * 2;
      x += Math.cos(a) * r;
      z += Math.sin(a) * r;
    }
    // Weak gravity: the water hangs and drifts sideways as mist
    if (laws.g < 0.3) {
      const drift = (0.3 - laws.g) / 0.15;
      x += drift * u * 6 * (0.6 + jx * 0.4);
      z += drift * u * 2 * jz;
    }
    return new THREE.Vector3(x, y, z);
  }

  update(dt: number, laws: FallLaws): void {
    // Fall speed: hard and fast under strong gravity, slow under weak; the coils slow her too
    const speed = (0.05 + 0.16 * laws.g) * (1 - Math.min(0.5, laws.k * 0.5));
    const pos = this.points.geometry.attributes.position.array as Float32Array;
    for (let i = 0; i < this.n; i++) {
      this.phase[i] = (this.phase[i] + dt * speed * (0.85 + 0.3 * Math.abs(this.jitter[i * 2]))) % 1;
      // Strong gravity makes the bottom splash wide
      const p = this.pathAt(this.phase[i], laws, this.jitter[i * 2], this.jitter[i * 2 + 1]);
      if (this.phase[i] > 0.94 && laws.g > 0.6) {
        const s = (this.phase[i] - 0.94) / 0.06;
        p.x += this.jitter[i * 2] * s * (laws.g - 0.4) * 6;
        p.z += this.jitter[i * 2 + 1] * s * (laws.g - 0.4) * 6;
        p.y += Math.sin(s * Math.PI) * (laws.g - 0.4) * 3;
      }
      pos[i * 3] = p.x;
      pos[i * 3 + 1] = p.y;
      pos[i * 3 + 2] = p.z;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    (this.veil.material as THREE.MeshBasicMaterial).opacity = laws.g < 0.3 ? 0.05 : 0.22 * (1 - Math.min(1, laws.k));
    const m = this.points.material as THREE.PointsMaterial;
    m.opacity = laws.g < 0.3 ? 0.5 : 0.9;
    m.size = laws.g < 0.3 ? 1.5 : 0.9;
  }
}
