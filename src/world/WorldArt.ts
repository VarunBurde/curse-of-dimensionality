import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ASCENT_SITES, MOUNTAIN, SEA, TOWNS, WORLD_R, ground, steep, terrainAt, within } from '../core/world/Land';
import { MURAL } from '../core/world/Ascents';
import { FOLK, HOUSES, type House } from '../core/world/Towns';
import { desertHouse, desertPalace, marketStall, monastery, mudHut, nagaraTemple, snowHouse, stonePillar } from '../render/Buildings';
import { floraMaterials, growTree, seeThrough, type TreeKind } from '../render/Flora';
import { randomStream } from '../core/roads/Crossing';

/** The roads between places, drawn on the ground. */
const ROADS: [number, number, number, number][] = [
  [0, 10, 0, -22], [-28, 4, 34, 0], [34, 0, 150, -12], [150, -12, 216, -14], [0, -22, 40, -66], [0, 10, 12, 108],
  [-28, 4, -76, 46], [34, 0, 98, 84], [0, -22, -56, -84], [-56, -84, -150, -165], [0, -22, 4, -134], [150, -12, 134, -92], [-28, 4, -150, -16], [216, -14, 242, 76],
];
function roadNear(x: number, z: number): number {
  let best = 1e9;
  for (const [x0, z0, x1, z1] of ROADS) {
    const dx = x1 - x0,
      dz = z1 - z0,
      t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
    // a road wanders a little
    const wob = Math.sin((x + z) * 0.09) * 1.6;
    best = Math.min(best, Math.abs(Math.hypot(x - x0 - dx * t, z - z0 - dz * t) + wob * Math.min(1, Math.min(t, 1 - t) * 8)));
  }
  return best;
}
const GRASS = new THREE.Color(0x6b7f45),
  MEADOW = new THREE.Color(0x9a9a58),
  SAND = new THREE.Color(0xd9b272),
  SNOW = new THREE.Color(0xe6eef5),
  ROCK = new THREE.Color(0x7d746a),
  DIRT = new THREE.Color(0xa88458),
  BEACH = new THREE.Color(0xd8c596);

function tint(x: number, z: number, y: number, ny: number, c: THREE.Color): void {
  const desert = within({ ...TOWNS[1], r: 62 }, x, z, 40),
    snow = Math.max(within({ ...TOWNS[2], r: 70 }, x, z, 40), Math.min(1, Math.max(0, (y - 24) / 14)));
  c.copy(GRASS).lerp(MEADOW, 0.5 + 0.2 * Math.sin(x * 0.043 + 1.7 * Math.sin(z * 0.021)) + 0.2 * Math.sin(z * 0.037 - 1.3 * Math.sin(x * 0.029 + 2)) + 0.1 * Math.sin(x * 0.13 + z * 0.11));
  c.lerp(SAND, desert).lerp(SNOW, snow);
  c.lerp(BEACH, 1 - Math.min(1, Math.max(0, (y - SEA - 0.4) / 1.2)));
  c.lerp(ROCK, Math.min(1, Math.max(0, (0.86 - ny) / 0.16)));
  const road = roadNear(x, z);
  if (road < 3 && ny > 0.8) c.lerp(DIRT, (1 - snow * 0.6) * Math.min(1, (3 - road) / 1.4));
}

/** World-space speckle and a warm-cool drift, so the ground never looks like flat paint. */
function earthSkin(m: THREE.MeshStandardMaterial): void {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt=(modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vAt;
        float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
        float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        { vec2 q=vAt.xz+vAt.y*vec2(.7,.4); float near=1.-smoothstep(20.,90.,length(cameraPosition-vAt));
          float g=n2(q*.11)*.5+n2(q*.6)*.3+n2(q*3.7)*.2*near+.1*(1.-near);
          diffuseColor.rgb*=.72+.56*g; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.08,1.,.86),n2(q*.03)); }`
      );
  };
}

function sheet(x0: number, z0: number, size: number, cells: number, drop: (x: number, z: number) => number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2).translate(x0, 0, z0),
    p = g.attributes.position as THREE.BufferAttribute,
    col = new Float32Array(p.count * 3),
    c = new THREE.Color(),
    nor = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      y = ground(x, z),
      n = steep(x, z);
    p.setY(i, y - drop(x, z));
    nor.setXYZ(i, n.nx, n.ny, n.nz);
    tint(x, z, y, n.ny, c);
    c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** One mesh for every material in a crowd of models: a town costs a few draws, not hundreds. */
function fuse(root: THREE.Object3D): THREE.Object3D {
  root.updateMatrixWorld(true);
  const out = new THREE.Group(),
    by = new Map<string, { m: THREE.Material; g: THREE.BufferGeometry[] }>(),
    keep: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.InstancedMesh || o instanceof THREE.Sprite) return void keep.push(o);
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
    if (o.matrixWorld.determinant() < 0) return void keep.push(o);
    const key = (o.material as THREE.Material).uuid + Object.keys(g.attributes).sort().join();
    const e = by.get(key) ?? { m: o.material as THREE.Material, g: [] };
    e.g.push(g);
    by.set(key, e);
  });
  for (const { m, g } of by.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(g) ?? g[0], m);
    g.forEach((x) => x !== mesh.geometry && x.dispose());
    mesh.castShadow = mesh.receiveShadow = true;
    out.add(mesh);
  }
  for (const o of keep) {
    const at = o.matrixWorld.clone();
    o.removeFromParent();
    at.decompose(o.position, o.quaternion, o.scale);
    out.add(o);
  }
  return out;
}

function model(b: House, i: number): THREE.Object3D {
  switch (b.kind) {
    case 'hut': return mudHut(i + 1);
    case 'stall': return marketStall([0xc8452f, 0x2f7f8c, 0xd99a2b][i % 3], i);
    case 'temple': return nagaraTemple();
    case 'desert': return desertHouse(i, false);
    case 'dome': return desertHouse(i, true);
    case 'palace': return desertPalace();
    case 'snow': return snowHouse(i);
    case 'monastery': return monastery();
    case 'tower': {
      const g = new THREE.Group(),
        wood = new THREE.MeshStandardMaterial({ color: 0x7a5230, roughness: 0.9 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const p = stonePillar(17, 0.5);
        p.position.set(sx * 1.9, 0, sz * 1.9);
        g.add(p);
      }
      for (let k = 0; k < 17; k++) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.34, 4.1), wood);
        plank.position.y = 0.6 + k * 0.98;
        g.add(plank);
      }
      return g;
    }
  }
}

/** Everything that never moves: the ground, sea, towns, woods and the painted wall. */
export class WorldArt {
  readonly group = new THREE.Group();
  readonly focus = { value: new THREE.Vector3() };
  private owned: { dispose(): void }[] = [];
  private grass: THREE.InstancedMesh;
  private grassAt = new THREE.Vector2(1e9, 0);
  private water: { value: number } = { value: 0 };
  private dummy = new THREE.Object3D();
  private shade = new THREE.Color();

  constructor() {
    const earth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
    earthSkin(earth);
    // The mountain is climbed by hand, so its ground is drawn finely; the coarse sheet dips out of its way.
    const inside = (x: number, z: number) => (Math.hypot(x - MOUNTAIN.x, z - MOUNTAIN.z) < MOUNTAIN.r - 5 ? 9 : 0);
    for (const g of [sheet(0, 0, WORLD_R * 2 + 60, 230, inside), sheet(MOUNTAIN.x, MOUNTAIN.z, MOUNTAIN.r * 2, 210, () => -0.02)]) {
      const m = new THREE.Mesh(g, earth);
      m.receiveShadow = true;
      m.castShadow = g.attributes.position.count < 50000;
      this.group.add(m);
      this.owned.push(g);
    }
    this.owned.push(earth);
    this.sea();
    this.towns();
    this.woods();
    this.mural();
    this.grass = this.tufts();
  }

  private sea(): void {
    const m = new THREE.MeshStandardMaterial({ color: 0x1d6a80, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.86 });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uT = this.water;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt=(modelMatrix*vec4(position,1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform float uT;').replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        { vec2 p=vAt.xz; float k=1./(1.+length(cameraPosition-vAt)*.03);
          vec2 w=vec2(cos(p.x*.9+uT*1.3+sin(p.y*.7))+.6*cos(p.x*2.3-p.y*1.1+uT*1.9),cos(p.y*1.1-uT*1.1+sin(p.x*.6))+.6*cos(p.y*2.7+p.x*1.3-uT*2.2))*.09*k;
          normal=normalize(normal+mat3(viewMatrix)*vec3(w.x,0.,w.y)); }`
      );
    };
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(1400, 64).rotateX(-Math.PI / 2), m);
    mesh.position.y = SEA;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.owned.push(m, mesh.geometry);
  }

  private towns(): void {
    for (let t = 0; t < TOWNS.length; t++) {
      const crowd = new THREE.Group();
      HOUSES.forEach((b, i) => {
        if (Math.hypot(b.x - TOWNS[t].x, b.z - TOWNS[t].z) > TOWNS[t].r) return;
        const m = model(b, i),
          holder = new THREE.Group(),
          fit = new THREE.Box3().setFromObject(m),
          size = fit.getSize(new THREE.Vector3()),
          mid = fit.getCenter(new THREE.Vector3());
        // What is seen is what is climbed: the model fills its own solid.
        m.position.set(-mid.x, -Math.max(0, fit.min.y), -mid.z);
        holder.add(m);
        holder.scale.set((b.hx * 2) / size.x, b.h / fit.max.y, (b.hz * 2) / size.z);
        holder.rotation.y = (b.turn * Math.PI) / 2;
        holder.position.set(b.x, ground(b.x, b.z), b.z);
        crowd.add(holder);
      });
      this.group.add(fuse(crowd));
    }
  }

  private woods(): void {
    const { bark, leaves } = floraMaterials();
    seeThrough(bark, this.focus, 'world-bark');
    seeThrough(leaves, this.focus, 'world-leaf');
    this.owned.push(bark, leaves);
    const rand = randomStream(4242),
      kinds: [TreeKind, number, number, number][] = [['broad', 3, 6.5, 0x4f7f34], ['broad', 9, 8, 0x6d8a35], ['pine', 5, 7, 0x33573d], ['palm', 4, 5.5, 0x5d8a3a]],
      parts = kinds.map(([k, seed, h, leaf]) => growTree(k, seed, h, leaf, 0x4a3426, 0.22, 1.7)),
      cells = new Map<string, { kind: number; at: THREE.Matrix4[] }>(),
      o = this.dummy;
    for (let i = 0; i < 1500; i++) {
      const a = rand() * Math.PI * 2,
        r = Math.sqrt(rand()) * (WORLD_R - 22),
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        pick = rand(),
        turn = rand() * 6.3,
        big = 0.75 + rand() * 0.6;
      // woods in clumps, with clearings between
      if (Math.sin(x * 0.041 + 2) * Math.cos(z * 0.037) + 0.35 * Math.sin(x * 0.11 + z * 0.09) < 0.18) continue;
      const y = ground(x, z);
      if (y < 0 || steep(x, z).ny < 0.85 || roadNear(x, z) < 5) continue;
      if (TOWNS.some((t) => Math.hypot(x - t.x, z - t.z) < t.r) || ASCENT_SITES.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + 3) || FOLK.some((f) => Math.hypot(x - f.x, z - f.z) < 5)) continue;
      const land = terrainAt(x, z);
      if (land === 'desert' && pick > 0.35) continue;
      const kind = land === 'desert' ? 3 : land === 'snow' ? 2 : pick < 0.45 ? 0 : 1,
        key = `${Math.floor(x / 120)}:${Math.floor(z / 120)}:${kind}`,
        cell = cells.get(key) ?? { kind, at: [] };
      o.position.set(x, y - 0.1, z);
      o.rotation.set(0, turn, 0);
      o.scale.setScalar(big);
      o.updateMatrix();
      cell.at.push(o.matrix.clone());
      cells.set(key, cell);
    }
    for (const { kind, at } of cells.values())
      for (const [geo, mat] of [[parts[kind].bark, bark], [parts[kind].leaves, leaves]] as const) {
        const m = new THREE.InstancedMesh(geo, mat, at.length);
        at.forEach((t, i) => m.setMatrixAt(i, t));
        m.computeBoundingSphere();
        m.castShadow = m.receiveShadow = true;
        this.group.add(m);
        this.owned.push(m);
      }
    for (const p of parts) this.owned.push(p.bark, p.leaves);
  }

  /** The painter's wall: dusk, hills, a procession and one bird that may have moved. */
  private mural(): void {
    const c = document.createElement('canvas');
    c.width = 2048;
    c.height = 1112;
    const g = c.getContext('2d')!,
      sky = g.createLinearGradient(0, 0, 0, c.height);
    for (const [at, hue] of [[0, '#27315f'], [0.35, '#7d4a78'], [0.62, '#d9824f'], [0.8, '#f0c274'], [1, '#b0713f']] as const) sky.addColorStop(at, hue);
    g.fillStyle = sky;
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#f7e2a8';
    g.beginPath();
    g.arc(1380, 560, 120, 0, 7);
    g.fill();
    for (const [base, hue, k] of [[720, '#8e4b52', 0.004], [840, '#5d3b56', 0.007], [960, '#33304c', 0.011]] as const) {
      g.fillStyle = hue;
      g.beginPath();
      g.moveTo(0, c.height);
      for (let x = 0; x <= c.width; x += 8) g.lineTo(x, base - 90 * Math.sin(x * k + base) - 40 * Math.sin(x * k * 2.7));
      g.lineTo(c.width, c.height);
      g.fill();
    }
    g.strokeStyle = '#f3d9a0';
    g.lineWidth = 5;
    for (let i = 0; i < 26; i++) {
      const x = 90 + ((i * 383) % 1880),
        y = 90 + ((i * 197) % 420);
      g.beginPath();
      g.arc(x - 16, y, 17, Math.PI * 1.1, Math.PI * 1.95);
      g.arc(x + 16, y, 17, Math.PI * 1.05, Math.PI * 1.9);
      g.stroke();
    }
    // a border of lotus dots
    g.strokeStyle = '#caa04a';
    g.lineWidth = 14;
    g.strokeRect(14, 14, c.width - 28, c.height - 28);
    g.fillStyle = '#f0cf7a';
    for (let x = 40; x < c.width; x += 46) for (const y of [40, c.height - 40]) (g.beginPath(), g.arc(x, y, 7, 0, 7), g.fill());
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(MURAL.w * 2, MURAL.h - 1), new THREE.MeshStandardMaterial({ map, roughness: 0.95 }));
    m.position.set(MURAL.x, 1 + (MURAL.h - 1) / 2, MURAL.z + 0.03);
    m.receiveShadow = true;
    this.group.add(m);
    this.owned.push(map, m.geometry, m.material);
  }

  private tufts(): THREE.InstancedMesh {
    const blade = new THREE.BufferGeometry(),
      v: number[] = [];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.3,
        x = Math.cos(a) * 0.12,
        z = Math.sin(a) * 0.12,
        dx = Math.cos(a + 1.5) * 0.035,
        dz = Math.sin(a + 1.5) * 0.035;
      v.push(x - dx, 0, z - dz, x + dx, 0, z + dz, x * 2.4, 0.3 + 0.1 * Math.sin(i * 2), z * 2.4);
    }
    blade.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    blade.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9 });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uT = this.water;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        { vec3 o=instanceMatrix[3].xyz; transformed.x+=position.y*(.22*sin(uT*1.8+o.x*.35+o.z*.2)+.08*sin(uT*4.1+o.x)); }`
      );
    };
    const m = new THREE.InstancedMesh(blade, mat, 5200);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(5200 * 3), 3);
    m.frustumCulled = false;
    m.receiveShadow = true;
    this.group.add(m);
    this.owned.push(blade, mat, m);
    return m;
  }

  /** Grass stands only round the traveller: the same tuft at the same spot every time you pass. */
  update(t: number, x: number, z: number): void {
    this.water.value = t;
    if (Math.hypot(x - this.grassAt.x, z - this.grassAt.y) < 5) return;
    this.grassAt.set(x, z);
    const cell = 0.92,
      n = 36,
      o = this.dummy,
      cx = Math.round(x / cell),
      cz = Math.round(z / cell);
    let count = 0;
    for (let i = -n; i <= n; i++)
      for (let k = -n; k <= n; k++) {
        if (i * i + k * k > n * n || count >= 5200) continue;
        const gx = cx + i,
          gz = cz + k,
          h = Math.abs(Math.sin(gx * 127.1 + gz * 311.7) * 43758.5453) % 1,
          h2 = (h * 57.31) % 1,
          px = (gx + h - 0.5) * cell,
          pz = (gz + h2 - 0.5) * cell,
          y = ground(px, pz);
        if (y < SEA + 0.6 || y > 26 || terrainAt(px, pz) !== 'village' || roadNear(px, pz) < 2.4 || steep(px, pz).ny < 0.8) continue;
        o.position.set(px, y - 0.02, pz);
        o.rotation.set(0, h * 6.3, 0);
        // shrink to nothing at the edge, so none pops in
        o.scale.setScalar((0.7 + h2 * 0.9) * Math.min(1, (1 - Math.hypot(i, k) / n) * 4));
        o.updateMatrix();
        this.grass.setMatrixAt(count, o.matrix);
        this.grass.setColorAt(count++, this.shade.copy(GRASS).lerp(MEADOW, h).multiplyScalar(0.75 + 0.5 * h2));
      }
    this.grass.count = count;
    this.grass.instanceMatrix.needsUpdate = true;
    this.grass.instanceColor!.needsUpdate = true;
  }

  dispose(): void {
    for (const o of this.owned) o.dispose();
    this.group.removeFromParent();
  }
}
/** A small painted map of the whole land, for the HUD. */
export function paintMap(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!,
    img = g.createImageData(size, size),
    col = new THREE.Color(),
    span = WORLD_R * 2 + 20;
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = ((i + 0.5) / size - 0.5) * span,
        z = ((j + 0.5) / size - 0.5) * span,
        y = ground(x, z),
        n = steep(x, z),
        at = (j * size + i) * 4;
      if (y < SEA) col.setRGB(0.05, 0.2, 0.3).lerp(new THREE.Color(0x2f8296), Math.max(0, 1 + (y - SEA) / 5));
      else {
        tint(x, z, y, n.ny, col);
        col.multiplyScalar(0.75 + 0.5 * Math.max(-0.5, n.nx * -0.6 + n.nz * -0.6));
      }
      col.convertLinearToSRGB();
      img.data[at] = col.r * 255;
      img.data[at + 1] = col.g * 255;
      img.data[at + 2] = col.b * 255;
      img.data[at + 3] = Math.hypot(x, z) < WORLD_R + 8 ? 255 : 0;
    }
  g.putImageData(img, 0, 0);
  return c;
}
export const mapSpan = WORLD_R * 2 + 20;
