import * as THREE from 'three';
import { ParametricGeometry } from 'three/examples/jsm/geometries/ParametricGeometry.js';

/**
 * Everyday toys that visit the paper world from the 3rd dimension. A child knows exactly what
 * a donut, a rainbow arch and a beach ball look like, which makes it easy to see why the flat
 * creature only ever meets their slices: two circles, two footprints, a circle that grows and
 * shrinks.
 */

export interface ToyVisitor {
  group: THREE.Group;
  /** 0..1 extra glow (used by the [H] intuition pulse). */
  setGlow(amount: number): void;
}

function glowable(materials: THREE.MeshStandardMaterial[], glowColor: number): (a: number) => void {
  const c = new THREE.Color(glowColor);
  return (a) =>
    materials.forEach((m) => {
      m.emissive.copy(c);
      m.emissiveIntensity = a * 0.6;
    });
}

/** A frosted donut standing on its edge like a wheel (ring in the XY plane). */
export function createDonut(majorRadius: number, minorRadius: number): ToyVisitor {
  const group = new THREE.Group();
  const dough = new THREE.MeshStandardMaterial({ color: 0xd99a55, roughness: 0.75, metalness: 0 });
  const icing = new THREE.MeshPhysicalMaterial({
    color: 0xff7eb6,
    roughness: 0.32,
    clearcoat: 0.6,
    clearcoatRoughness: 0.25,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(majorRadius, minorRadius, 40, 120), dough);
  ring.castShadow = true;
  ring.receiveShadow = true;

  // Icing covers the face toward the viewer (+z): a torus with only part of its tube
  const icingGeo = new ParametricGeometry(
    (s, t, target) => {
      const u = s * Math.PI * 2;
      const v = 0.12 * Math.PI + t * 0.76 * Math.PI; // tube angle: the +z half
      const r = minorRadius * 1.05;
      target.set((majorRadius + r * Math.cos(v)) * Math.cos(u), (majorRadius + r * Math.cos(v)) * Math.sin(u), r * Math.sin(v));
    },
    160,
    18
  );
  const icingMesh = new THREE.Mesh(icingGeo, icing);
  icingMesh.castShadow = true;

  // Sprinkles
  const sprinkle = new THREE.CapsuleGeometry(0.035, 0.16, 4, 8);
  const count = 140;
  const sprinkles = new THREE.InstancedMesh(sprinkle, new THREE.MeshStandardMaterial({ roughness: 0.4 }), count);
  const palette = [0xfde047, 0x60a5fa, 0xffffff, 0x34d399, 0xf97316, 0xa78bfa].map((h) => new THREE.Color(h));
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (let i = 0; i < count; i++) {
    const u = Math.random() * Math.PI * 2;
    const v = 0.2 * Math.PI + Math.random() * 0.6 * Math.PI;
    const r = minorRadius * 1.09;
    const p = new THREE.Vector3((majorRadius + r * Math.cos(v)) * Math.cos(u), (majorRadius + r * Math.cos(v)) * Math.sin(u), r * Math.sin(v));
    q.setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 3, Math.random() * 3));
    m.compose(p, q, new THREE.Vector3(1, 1, 1));
    sprinkles.setMatrixAt(i, m);
    sprinkles.setColorAt(i, palette[i % palette.length]);
  }
  group.add(ring, icingMesh, sprinkles);
  return { group, setGlow: glowable([dough, icing], 0xffd166) };
}

/** A painted wooden rainbow arch (the classic stacking toy): its two feet touch the paper. */
export function createRainbowArch(radius: number, width: number): ToyVisitor {
  const group = new THREE.Group();
  const colors = [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x3b82f6, 0x8b5cf6];
  const bands = colors.length;
  const tube = width / bands / 2;
  const mats: THREE.MeshStandardMaterial[] = [];
  colors.forEach((color, i) => {
    const r = radius - width / 2 + tube + i * tube * 2;
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0 });
    mats.push(mat);
    const band = new THREE.Mesh(new THREE.TorusGeometry(r, tube * 1.02, 16, 80, Math.PI), mat);
    band.scale.z = 2.2; // chunky like a wooden toy
    band.castShadow = true;
    group.add(band);
  });
  return { group, setGlow: glowable(mats, 0xffffff) };
}

function beachBallTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 512;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  const stripes = ['#ef4444', '#ffffff', '#3b82f6', '#ffffff', '#facc15', '#ffffff'];
  stripes.forEach((col, i) => {
    c.fillStyle = col;
    c.fillRect((W / stripes.length) * i, 0, W / stripes.length + 1, H);
  });
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, W, H * 0.07);
  c.fillRect(0, H * 0.93, W, H * 0.07);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** A glossy striped beach ball. */
export function createBeachBall(radius: number): ToyVisitor {
  const group = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    map: beachBallTexture(),
    roughness: 0.25,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 40), mat);
  ball.castShadow = true;
  ball.receiveShadow = true;
  group.add(ball);
  return { group, setGlow: glowable([mat], 0xfff3c4) };
}

/** Graph paper: warm cream with pale blue squares and a red margin line. */
export function graphPaperTexture(): THREE.CanvasTexture {
  const S = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = Math.round(S * 0.75);
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#f7f1e3';
  c.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < 9000; i++) {
    c.fillStyle = `rgba(120,100,70,${Math.random() * 0.035})`;
    c.fillRect(Math.random() * canvas.width, Math.random() * canvas.height, 2, 2);
  }
  const step = canvas.width / 20; // one square per world unit on a 20-unit sheet
  for (let x = 0; x <= canvas.width; x += step / 4) {
    const major = Math.abs((x / step) % 1) < 1e-6;
    c.strokeStyle = major ? 'rgba(60,120,200,0.55)' : 'rgba(60,120,200,0.22)';
    c.lineWidth = major ? 6 : 2.5;
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, canvas.height);
    c.stroke();
  }
  for (let y = 0; y <= canvas.height; y += step / 4) {
    const major = Math.abs((y / step) % 1) < 1e-6;
    c.strokeStyle = major ? 'rgba(60,120,200,0.55)' : 'rgba(60,120,200,0.22)';
    c.lineWidth = major ? 6 : 2.5;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(canvas.width, y);
    c.stroke();
  }
  c.strokeStyle = 'rgba(220,60,60,0.55)';
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(step * 1.2, 0);
  c.lineTo(step * 1.2, canvas.height);
  c.stroke();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
