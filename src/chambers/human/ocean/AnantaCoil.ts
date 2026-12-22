import * as THREE from 'three';
import { glowMat, mat, textSprite } from '../WorldKit';
import { radiance } from './Cosmic';

/**
 * 11D · LOCK IV: Ananta's coil. A long glowing coil (Ananta, shown only as coils, never a face)
 * rises from the Causal Ocean and winds around the island of light. Its back is a walkway, and
 * along it stand eleven memory lamps, one for each world you climbed (0D … 10D), each with a
 * little picture of that world. Lighting them all walks you back through the whole ladder.
 *
 * Positions are world positions; the group sits at the island's centre so it can shrink into the
 * point in the finale.
 */

export interface MemoryLamp {
  dim: number;
  /** Point on the walkway beside the lamp (where you stand to light it). */
  stand: THREE.Vector3;
  /** The lamp itself (beside the walkway, over the water). */
  pos: THREE.Vector3;
  group: THREE.Group;
  flame: THREE.Mesh;
  glow: THREE.Sprite;
  symbol: THREE.Group;
  lit: boolean;
}

export const MEMORY_LINES = [
  '0D · A spark with no size, feeling a song. That was you, at the very start.',
  '1D · A little worm on a line, finding its way by echoes.',
  '2D · A flatworm on a page who could never look up, until a foot from above lifted it.',
  '3D · A person with two eyes, looking down on Flatland for the first time.',
  '4D · A fourth direction, W: you saw inside boxes and untied a knot without cutting it.',
  '5D · A second hidden direction, V: you walked into a room with no door, and rang a bell across time.',
  '6D · Every choice grew a branch, and you stepped from one to another.',
  '7D · You folded the map of possible worlds and walked on ice from another world.',
  '8D · You made stones out of light, and seeded a universe with just the right amount.',
  '9D · You turned the laws of nature like dials, and Gaṅgā fell gently.',
  '10D · You shrank down to the tiny curled dimensions hidden inside every point.',
];

export const MEMORY_NAMES = ['A POINT', 'A LINE', 'A PLANE', 'SPACE', 'W', 'V', 'BRANCHES', 'THE FOLD', 'BEGINNINGS', 'LAWS', 'CURLED'];

export class AnantaCoil {
  readonly group = new THREE.Group();
  readonly lamps: MemoryLamp[] = [];
  /** Walkway floor discs: [x, z, radius, y]. */
  readonly discs: [number, number, number, number][] = [];
  private body: THREE.Mesh;
  private bodyGeo: THREE.TubeGeometry;
  private curve: THREE.CatmullRomCurve3;
  private walkY: (s: number) => number;

  constructor(private centre: THREE.Vector3, deckY: number) {
    // Heights below are absolute; the group sits at the island's centre only in x and z
    this.group.position.set(centre.x, 0, centre.z);
    // Around the north side of the island: from its west edge to its east edge
    const ctrl: [number, number][] = [
      [-6.4, 0],
      [-10, 3.4],
      [-14.2, 1.4],
      [-16, -3.6],
      [-12.4, -7.6],
      [-6.2, -8.6],
      [0, -8.6],
      [6.2, -8.6],
      [12.4, -7.6],
      [16, -3.6],
      [14.2, 1.4],
      [10, 3.4],
      [6.4, 0],
    ];
    this.walkY = (s: number) => deckY + 0.3 + 0.5 * Math.sin(Math.PI * s) * (0.55 + 0.45 * Math.sin(6 * Math.PI * s));
    const pts2 = new THREE.CatmullRomCurve3(ctrl.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    // Sample once with even spacing so heights can follow the walk
    const n = 80;
    const centreLine: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      const p = pts2.getPointAt(s);
      centreLine.push(new THREE.Vector3(p.x, this.walkY(s) - 0.95, p.z));
    }
    this.curve = new THREE.CatmullRomCurve3(centreLine);
    this.bodyGeo = new THREE.TubeGeometry(this.curve, 260, 1.1, 14, false);
    this.body = new THREE.Mesh(
      this.bodyGeo,
      new THREE.MeshStandardMaterial({ map: scaleTexture(), color: 0x2dd4bf, emissive: 0x0f766e, emissiveIntensity: 0.55, roughness: 0.45, metalness: 0.15 })
    );
    this.body.castShadow = true;
    this.body.receiveShadow = true;
    this.group.add(this.body);
    // A softly glowing line along its back, the path you walk
    const back = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(centreLine.map((p) => new THREE.Vector3(p.x, p.y + 1.12, p.z))),
      260,
      0.07,
      6,
      false
    );
    this.group.add(new THREE.Mesh(back, glowMat(0xa7f3d0, 0.8)));
    // The tail's tip curls up out of the water at the start
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.6, 12), mat(0x2dd4bf, { emissive: 0x0f766e, emissiveIntensity: 0.55 }));
    const t0 = centreLine[0];
    tail.position.set(t0.x - 0.8, t0.y - 0.2, t0.z + 0.6);
    tail.rotation.set(0.5, 0, 1.2);
    this.group.add(tail);

    // Walkway discs (world coordinates)
    const steps = 70;
    for (let i = 0; i <= steps; i++) {
      const s = i / steps;
      const p = pts2.getPointAt(s);
      this.discs.push([centre.x + p.x, centre.z + p.z, 1.15, this.walkY(s) + 0.15]);
    }

    // Eleven memory lamps, beside the walkway on its outer side
    for (let d = 0; d < 11; d++) {
      const s = (d + 0.6) / 11.4;
      const p = pts2.getPointAt(s);
      const tan = pts2.getTangentAt(s);
      let side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      if (side.dot(new THREE.Vector3(p.x, 0, p.z)) < 0) side = side.multiplyScalar(-1); // away from the island
      const y = this.walkY(s) + 0.15;
      const local = new THREE.Vector3(p.x + side.x * 2.1, y, p.z + side.z * 2.1);
      const g = new THREE.Group();
      g.position.copy(local);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 1.5, 8), mat(0x9a7b4f));
      post.position.y = -0.2;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.16, 0.22, 14), mat(0xb45309, { roughness: 0.6 }));
      bowl.position.y = 0.62;
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.42, 10), new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.5 }));
      flame.position.y = 0.92;
      const glow = radiance(0xffd27a, 2.4, 0);
      glow.position.y = 0.95;
      const symbol = memorySymbol(d);
      symbol.position.y = 1.75;
      const label = textSprite(`${d}D · ${MEMORY_NAMES[d]}`, '#a7f3d0', 2.3);
      label.position.y = 2.8;
      label.name = 'lamp-label';
      g.add(post, bowl, flame, glow, symbol, label);
      this.group.add(g);
      this.lamps.push({
        dim: d,
        stand: new THREE.Vector3(centre.x + p.x, y, centre.z + p.z),
        pos: new THREE.Vector3(centre.x + local.x, y, centre.z + local.z),
        group: g,
        flame,
        glow,
        symbol,
        lit: false,
      });
    }
  }

  /** The lamp names are only needed while you light them; afterwards they'd just crowd the view. */
  setLabelsVisible(on: boolean): void {
    for (const l of this.lamps) {
      const lab = l.group.getObjectByName('lamp-label');
      if (lab) lab.visible = on;
    }
  }

  /** 0 hidden … 1 fully risen out of the water. */
  setRise(k: number): void {
    this.group.visible = k > 0.001;
    this.group.position.y = (1 - k) * -4;
    const count = Math.floor(this.bodyGeo.index!.count * Math.min(1, k * 1.05));
    this.bodyGeo.setDrawRange(0, count);
  }

  update(t: number): void {
    this.lamps.forEach((l, i) => {
      const fm = l.flame.material as THREE.MeshBasicMaterial;
      fm.color.setHex(l.lit ? 0xffd27a : 0x64748b);
      fm.opacity = l.lit ? 1 : 0.45;
      l.flame.scale.set(1, l.lit ? 1 + Math.sin(t * 9 + i) * 0.15 : 0.7, 1);
      (l.glow.material as THREE.SpriteMaterial).opacity = l.lit ? 0.6 + Math.sin(t * 3 + i) * 0.12 : 0;
      l.symbol.rotation.y = t * 0.6 + i;
      l.symbol.traverse((o) => {
        const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
        if (m && 'opacity' in m && m.transparent) m.opacity = l.lit ? 1 : 0.35;
      });
    });
    (this.body.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.45 + Math.sin(t * 0.8) * 0.12;
  }
}

/** A tiny picture of each world, floating above its lamp. */
function memorySymbol(d: number): THREE.Group {
  const g = new THREE.Group();
  const m = (c: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.35 });
  const lm = (c: number) => new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: 0.35 });
  switch (d) {
    case 0: {
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 8), m(0xffffff)));
      break;
    }
    case 1: {
      const line = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.03, 0.03), m(0x67f5d8));
      const worm = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.22, 4, 8), m(0x34d399));
      worm.rotation.z = Math.PI / 2;
      g.add(line, worm);
      break;
    }
    case 2: {
      const page = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.02, 24), m(0xfde68a));
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), m(0x1e293b));
      eye.position.set(0.12, 0.03, 0);
      page.rotation.x = 0.5;
      g.add(page, eye);
      break;
    }
    case 3: {
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.3, 4, 8), m(0x6ee7b7));
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), m(0x6ee7b7));
      head.position.y = 0.3;
      g.add(body, head);
      break;
    }
    case 4: {
      const outer = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.6, 0.6, 0.6)), lm(0x22d3ee));
      const inner = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.3, 0.3, 0.3)), lm(0xf472b6));
      g.add(outer, inner);
      break;
    }
    case 5: {
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.3, 12), m(0xfbbf24));
      top.position.y = 0.16;
      top.rotation.x = Math.PI;
      const bot = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.3, 12), m(0xfbbf24));
      bot.position.y = -0.16;
      g.add(top, bot);
      break;
    }
    case 6: {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6), m(0xf59e0b));
      trunk.position.y = -0.2;
      g.add(trunk);
      for (const a of [-0.6, 0, 0.6]) {
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.4, 6), m(0xf59e0b));
        b.position.set(Math.sin(a) * 0.18, 0.15, 0);
        b.rotation.z = -a;
        g.add(b);
      }
      break;
    }
    case 7: {
      const a = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.5), new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
      a.position.x = -0.2;
      a.rotation.y = 0.5;
      const b = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.5), new THREE.MeshBasicMaterial({ color: 0xf472b6, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
      b.position.x = 0.2;
      b.rotation.y = -0.5;
      g.add(a, b);
      break;
    }
    case 8: {
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), m(0xfb7185)));
      for (let i = 0; i < 3; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.012, 6, 32), m(0xfda4af));
        ring.rotation.set(Math.PI / 2, (i * Math.PI) / 3, 0);
        ring.rotateX((i * Math.PI) / 3);
        g.add(ring);
      }
      break;
    }
    case 9: {
      const dial = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 6, 24, Math.PI), m(0x60a5fa));
      const needle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.02), m(0xfde68a));
      needle.position.y = 0.12;
      needle.rotation.z = -0.5;
      g.add(dial, needle);
      break;
    }
    default: {
      for (let i = 0; i < 6; i++) {
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), m(0xf0abfc));
        p.scale.set(0.5, 1.3, 0.25);
        const a = (i / 6) * Math.PI * 2;
        p.position.set(Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16);
        p.lookAt(0, 0, 0);
        p.rotateX(-0.6);
        g.add(p);
      }
      break;
    }
  }
  g.scale.setScalar(1.4);
  return g;
}

function scaleTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#5eead4';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(15,118,110,0.7)';
  g.lineWidth = 3;
  for (let y = 0; y < 140; y += 16) {
    for (let x = (y / 16) % 2 ? 8 : 0; x < 140; x += 16) {
      g.beginPath();
      g.arc(x, y, 9, 0, Math.PI);
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(30, 2);
  return tex;
}
