import * as THREE from 'three';

/**
 * The Tesseract: a cube of blue fire that is really a four-dimensional cube (a hypercube) turning
 * through W. Its 16 corners are rotated in 4D every frame and projected into 3D, so you see the
 * famous "cube inside a cube" whose inner and outer cubes keep swapping places. A glowing core
 * burns at its heart. As the team charges it, it spins faster and brighter; when it opens, it
 * unfolds and a portal of swirling light appears beneath it.
 */

export interface TesseractView {
  group: THREE.Group;
  /** charge 0..1 (how full the pylons are), open 0..1 (the portal opening). */
  update(dt: number, t: number, charge: number, open: number): void;
}

const VERTS: number[][] = [];
for (let i = 0; i < 16; i++) VERTS.push([i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1, i & 8 ? 1 : -1]);
/** Two corners share an edge when they differ in exactly one coordinate: 32 edges. */
const EDGES: [number, number][] = [];
for (let a = 0; a < 16; a++) for (let b = a + 1; b < 16; b++) if (((a ^ b) & ((a ^ b) - 1)) === 0) EDGES.push([a, b]);

export function buildTesseract(): TesseractView {
  const group = new THREE.Group();

  const positions = new Float32Array(EDGES.length * 2 * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const edges = new THREE.LineSegments(geo, edgeMat);
  edges.frustumCulled = false;
  group.add(edges);
  // A second, wider pass of the same lines for a soft glow
  const glowMat = edgeMat.clone();
  glowMat.opacity = 0.35;
  glowMat.color.setHex(0x2f8cff);
  const glow = new THREE.LineSegments(geo, glowMat);
  glow.scale.setScalar(1.04);
  glow.frustumCulled = false;
  group.add(glow);

  // Corner sparks
  const cornerPos = new Float32Array(16 * 3);
  const cornerGeo = new THREE.BufferGeometry();
  cornerGeo.setAttribute('position', new THREE.BufferAttribute(cornerPos, 3));
  const corners = new THREE.Points(
    cornerGeo,
    new THREE.PointsMaterial({ color: 0xd8f4ff, size: 0.28, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  corners.frustumCulled = false;
  group.add(corners);

  // The core: a glassy blue cube with a white-hot heart
  const shell = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.1, 1.1),
    new THREE.MeshBasicMaterial({ color: 0x3fa9ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  const heart = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 20, 14),
    new THREE.MeshBasicMaterial({ color: 0xe6f7ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  group.add(shell, heart);
  const light = new THREE.PointLight(0x4fb8ff, 30, 26, 1.4);
  group.add(light);

  // The portal: rings of light that open on the floor beneath the cube
  const portal = new THREE.Group();
  portal.position.y = -3.15;
  const rings: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const r = new THREE.Mesh(
      new THREE.RingGeometry(0.6 + i * 0.45, 0.82 + i * 0.45, 48, 1, i * 0.7, Math.PI * 1.6),
      new THREE.MeshBasicMaterial({ color: i % 2 ? 0x7fd8ff : 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    );
    r.rotation.x = -Math.PI / 2;
    portal.add(r);
    rings.push(r);
  }
  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(1.7, 1.7, 7, 32, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x4fb8ff, transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
  );
  column.position.y = 3.5;
  portal.add(column);
  group.add(portal);

  let spin = 0;
  const p = [0, 0, 0, 0];
  return {
    group,
    update(dt, t, charge, open) {
      spin += dt * (0.35 + charge * 1.4 + open * 2.5);
      const a = spin; // XW
      const b = spin * 0.7; // YW
      const c = t * 0.25; // ordinary turning in XZ
      const ca = Math.cos(a), sa = Math.sin(a);
      const cb = Math.cos(b), sb = Math.sin(b);
      const cc = Math.cos(c), sc = Math.sin(c);
      const size = 1.25 + open * 1.4;
      const project = (v: number[], out: number[]) => {
        let x = v[0], y = v[1], z = v[2], w = v[3];
        // rotate in the XW plane, then the YW plane (the turns only a 4D cube can make)
        const x1 = x * ca - w * sa;
        const w1 = x * sa + w * ca;
        x = x1;
        w = w1;
        const y1 = y * cb - w * sb;
        const w2 = y * sb + w * cb;
        y = y1;
        w = w2;
        const x2 = x * cc - z * sc;
        const z2 = x * sc + z * cc;
        // perspective from W into 3D: the far cube (w = −1) looks smaller
        const k = size / (2.6 - w);
        out[0] = x2 * k * 2;
        out[1] = y * k * 2;
        out[2] = z2 * k * 2;
      };
      for (let v = 0; v < 16; v++) {
        project(VERTS[v], p);
        cornerPos[v * 3] = p[0];
        cornerPos[v * 3 + 1] = p[1];
        cornerPos[v * 3 + 2] = p[2];
      }
      for (let e = 0; e < EDGES.length; e++) {
        const i = EDGES[e][0] * 3;
        const j = EDGES[e][1] * 3;
        const o = e * 6;
        positions[o] = cornerPos[i];
        positions[o + 1] = cornerPos[i + 1];
        positions[o + 2] = cornerPos[i + 2];
        positions[o + 3] = cornerPos[j];
        positions[o + 4] = cornerPos[j + 1];
        positions[o + 5] = cornerPos[j + 2];
      }
      geo.attributes.position.needsUpdate = true;
      cornerGeo.attributes.position.needsUpdate = true;

      const pulse = 0.5 + Math.sin(t * (3 + charge * 6)) * 0.5;
      edgeMat.opacity = 0.6 + charge * 0.35 + pulse * 0.05;
      glowMat.opacity = 0.2 + charge * 0.4 + pulse * 0.1;
      shell.rotation.set(t * 0.6, t * 0.8, 0);
      shell.scale.setScalar(1 + charge * 0.25 + pulse * 0.06 - open * 0.6);
      (shell.material as THREE.MeshBasicMaterial).opacity = 0.25 + charge * 0.3;
      heart.scale.setScalar(0.7 + charge * 0.6 + pulse * 0.15 + open * 1.2);
      (heart.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.95 - open * 0.5);
      light.intensity = 18 + charge * 40 + open * 60;
      group.position.y = 3.2 + Math.sin(t * 1.3) * 0.12 + open * 0.8;
      portal.position.y = -3.15 - open * 0.8 - Math.sin(t * 1.3) * 0.12;

      for (let i = 0; i < rings.length; i++) {
        const r = rings[i];
        r.rotation.z = t * (1.5 + i * 0.6) * (i % 2 ? -1 : 1);
        r.scale.setScalar(0.2 + open * 0.8);
        (r.material as THREE.MeshBasicMaterial).opacity = open * (0.7 + 0.3 * Math.sin(t * 4 + i));
      }
      (column.material as THREE.MeshBasicMaterial).opacity = open * (0.18 + 0.06 * Math.sin(t * 5));
    },
  };
}
