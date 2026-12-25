import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ASCENT_SITES, MOUNTAIN, SEA, TOWNS, WORLD_R, coast, ground, steep, terrainAt, within } from '../core/world/Land';
import { MURAL } from '../core/world/Ascents';
import { FOLK, HOUSES, type House } from '../core/world/Towns';
import { SQUARES, WORKS } from '../core/world/Cities';
import { DEEDS } from '../core/world/Deeds';
import { WYRMS } from '../core/world/Wyrms';
import { COUNTRIES, HOME, WONDERS, countryAt } from '../core/world/Countries';
import { drawShores, drawWonder, growBamboo } from './CountryArt';
import { DRAWN, FINE as SMALL, Kit, cityWall, dress, raise } from './CityArt';
import { desertHouse, desertPalace, marketStall, monastery, mudHut, nagaraTemple, snowHouse, stonePillar } from '../render/Buildings';
import { farTree, floraMaterials, growTree, seeThrough, type TreeKind } from '../render/Flora';
import { randomStream } from '../core/roads/Crossing';

/** The roads between places, drawn on the ground. */
const ROADS: [number, number, number, number][] = [
  [0, 10, 0, -22], [-28, 4, 34, 0], [34, 0, 150, -12], [150, -12, 216, -14], [0, -22, 40, -66], [0, 10, 12, 108],
  [-28, 4, -76, 46], [34, 0, 98, 84], [0, -22, -56, -84], [-56, -84, -150, -165], [0, -22, 4, -134], [150, -12, 134, -92], [-28, 4, -150, -16], [216, -14, 242, 76],
  // to the outer cities
  [34, 0, 78, 48], [78, 48, 150, 135], [150, 135, 118, 290], [118, 290, 90, 392], [90, 392, 90, 424],
  [-76, 46, -118, 92], [-118, 92, -205, 105], [-205, 105, -310, 130], [-310, 130, -400, 178],
  [150, -12, 262, -60], [262, -60, 345, -165], [345, -165, 392, -196],
  [-165, -185, -240, -260], [-240, -260, -318, -330],
  [150, 135, 215, 180], [215, 180, 264, 224],
  [264, 224, 370, 310],
];
/** The last road leads to a place nobody remembers: it is not drawn on the ground, only broken off. */
const LOST = ROADS.length - 1;
function roadNear(x: number, z: number): number {
  let best = 1e9;
  for (let i = 0; i < LOST; i++) {
    const [x0, z0, x1, z1] = ROADS[i],
      dx = x1 - x0,
      dz = z1 - z0;
    if (x < Math.min(x0, x1) - 12 || x > Math.max(x0, x1) + 12 || z < Math.min(z0, z1) - 12 || z > Math.max(z0, z1) + 12) continue;
    const
      t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz)));
    // a road wanders a little
    const wob = Math.sin((x + z) * 0.09) * 1.6;
    best = Math.min(best, Math.abs(Math.hypot(x - x0 - dx * t, z - z0 - dz * t) + wob * Math.min(1, Math.min(t, 1 - t) * 8)));
  }
  return best;
}
/** Beyond this, water is the open sea. */
const SHORE_R = 540;
const GRASS = new THREE.Color(0x6b7f45),
  MEADOW = new THREE.Color(0x9a9a58),
  SAND = new THREE.Color(0xd9b272),
  // (as pale as it can be without the noon sun making it glow over everyone who stands on it)
  SNOW = new THREE.Color(0xb3bcc8),
  ROCK = new THREE.Color(0x7d746a),
  DIRT = new THREE.Color(0xa88458),
  BEACH = new THREE.Color(0xd8c596);
/** What each of the newer towns does to the ground round it, and its paving. */
const LANDS: Record<string, [THREE.Color, THREE.Color]> = Object.fromEntries(
  ([['lagoon', 0x7a9a5a, 0xb8a68c], ['forest', 0x567a3c, 0x7d6a48], ['high', 0x8a8a78, 0xc8ac94], ['wind', 0xa08a50, 0xa89a86], ['ash', 0x85827c, 0x8f8b86]] as const).map(([k, a, b]) => [k, [new THREE.Color(a), new THREE.Color(b)]])
);

const EARTH = COUNTRIES.map((c) => new THREE.Color(c.earth)),
  BLADES = [...COUNTRIES, HOME].map((c) => c.grass.map((h) => new THREE.Color(h))),
  PETALS = [...COUNTRIES, HOME].map((c) => c.petals.map((h) => new THREE.Color(h)));

function tint(x: number, z: number, y: number, ny: number, c: THREE.Color): void {
  const desert = within({ ...TOWNS[1], r: 62 }, x, z, 40),
    snow = Math.max(within({ ...TOWNS[2], r: 70 }, x, z, 40), Math.min(1, Math.max(0, (y - 24) / 14)));
  c.copy(GRASS).lerp(MEADOW, 0.5 + 0.2 * Math.sin(x * 0.043 + 1.7 * Math.sin(z * 0.021)) + 0.2 * Math.sin(z * 0.037 - 1.3 * Math.sin(x * 0.029 + 2)) + 0.1 * Math.sin(x * 0.13 + z * 0.11));
  const { land: country, much } = countryAt(x, z);
  if (country) c.lerp(EARTH[COUNTRIES.indexOf(country)], much * (0.72 + 0.2 * Math.sin(x * 0.09 + z * 0.07)));
  c.lerp(SAND, desert).lerp(SNOW, snow);
  for (const t of TOWNS) {
    const land = LANDS[t.terrain];
    if (land) c.lerp(land[0], 0.8 * within(t, x, z, 70)).lerp(land[1], (t.terrain === 'forest' ? 0.4 : 0.85) * within({ ...t, r: t.r - 5 }, x, z, 6));
  }
  // (a broad beach by the open sea, a strip of it by a lake)
  c.lerp(BEACH, 1 - Math.min(1, Math.max(0, (y - SEA - 0.4) / (x * x + z * z > SHORE_R * SHORE_R ? 3.4 : 1.2))));
  c.lerp(ROCK, Math.min(1, Math.max(0, (0.86 - ny) / 0.16)));
  const road = roadNear(x, z);
  if (road < 3 && ny > 0.8) c.lerp(DIRT, (1 - snow * 0.6) * Math.min(1, (3 - road) / 1.4));
}

/** Paved ground: town, how far out from its middle, and how it is laid (1 in straight courses, 2 in rings, 3 worn and broken). */
const PAVING = [[1, 33, 2], [2, 31, 3], [3, 50, 1], [5, 45, 2], [6, 38, 1], [7, 40, 3]];
const PAVED = PAVING.map(([t, r, how]) => `lay(vec3(${TOWNS[t].x.toFixed(1)},${TOWNS[t].z.toFixed(1)},${r.toFixed(1)}),${how}.,laid,stone,crack);`).join('');
export function pavedAt(x: number, z: number): boolean {
  for (const [t, r] of PAVING) if ((x - TOWNS[t].x) ** 2 + (z - TOWNS[t].z) ** 2 < r * r) return true;
  return false;
}
/** World-space speckle and a warm-cool drift, so the ground never looks like flat paint. */
function earthSkin(m: THREE.MeshStandardMaterial, time: { value: number }): void {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = time;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt=(modelMatrix*vec4(position,1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vAt; uniform float uT;
        float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
        float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y); }
        // one town's paving: how much of it is here, this stone's own shade, and the gaps between stones
        void lay(vec3 town,float how,inout float laid,inout float stone,inout float crack){
          vec2 p=vAt.xz-town.xy; float d=length(p); if(d>town.z) return;
          float far=fwidth(d)+.0001, across=p.x, along=p.y;
          if(how==2.){ along=d; float n=max(6.,floor(floor(d/.9)*.9*6.2832/1.5)); across=(atan(p.y,p.x)/6.2832+.5)*n*1.5; }
          float row=floor(along/.9); across=across/1.5+(how==2.?0.:h2(vec2(row,3.))); vec2 id=vec2(floor(across),row);
          vec2 e=(.5-abs(fract(vec2(across,along/.9))-.5))*vec2(1.5,.9);
          float gap=min(e.x,e.y)+.03*(n2(vAt.xz*5.)-.5), wide=how==3.?.045:.016;
          crack=(1.-smoothstep(wide,wide+.02+far,gap))*(1.-smoothstep(.12,.5,far)); stone=h2(id+town.xy);
          laid=1.-smoothstep(town.z-5.,town.z,d+3.*n2(vAt.xz*.5)); if(how==3.) laid*=step(.22,h2(id+7.));
        }`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        { vec3 w=abs(normalize(cross(dFdx(vAt),dFdy(vAt)))); // on a cliff the pattern runs across the face, not down it
          float wall=smoothstep(.45,.75,1.-w.y); vec2 q=mix(vAt.xz,vec2(w.x>w.z?vAt.z:vAt.x,vAt.y*2.2),step(.5,wall)); float near=1.-smoothstep(20.,90.,length(cameraPosition-vAt));
          float g=n2(q*.11)*.5+n2(q*.6)*.3+n2(q*3.7)*.2*near+.1*(1.-near);
          diffuseColor.rgb*=.72+.56*g; float bed=n2(vec2(vAt.y*.55+n2(vAt.xz*.12)*3.,1.)); diffuseColor.rgb*=1.-wall*.5*smoothstep(.45,.75,bed); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.34,.29),wall*.25); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.08,1.,.86),n2(q*.03));
          float laid=0.,stone=.5,crack=0.; ${PAVED} laid*=(1.-wall)*smoothstep(-.6,-.1,vAt.y);
          diffuseColor.rgb*=mix(1.,(.84+.3*stone)*(1.-.5*crack),laid); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.07,.98,.88),laid*step(.7,stone));
          // the last of each wave runs up the sand, leaves a line of foam and wets it dark
          float out_=length(vAt.xz); if(out_>540. && vAt.y<.9){ float a=atan(vAt.z,vAt.x)*40.; float run=-1.2+.42+.34*sin(uT*.55+a*.35+n2(vAt.xz*.12)*3.); float up=vAt.y-run+.12*n2(vAt.xz*.9);
            diffuseColor.rgb*=mix(1.,.72,1.-smoothstep(.0,.55,up)); float foam=smoothstep(.16,.02,abs(up))*(.35+.65*n2(vAt.xz*2.6+uT*.2)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.66,.7,.71),foam*.85*smoothstep(540.,552.,out_)); } }`
      );
  };
}

/** `hem`: the outermost row is folded down, so that no gap shows beside a coarser or finer neighbour. */
function sheet(x0: number, z0: number, size: number, cells: number, drop: (x: number, z: number) => number, hem = false): THREE.BufferGeometry {
  if (hem) (size *= 1 + 2 / cells), (cells += 2);
  const edge = size / 2 - size / cells,
    g = new THREE.PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2).translate(x0, 0, z0),
    p = g.attributes.position as THREE.BufferAttribute,
    col = new Float32Array(p.count * 3),
    c = new THREE.Color(),
    nor = g.attributes.normal as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      z = p.getZ(i),
      low = 0;
    if (hem && Math.max(Math.abs(x - x0), Math.abs(z - z0)) > edge + 1e-3) {
      x = x0 + Math.max(-edge, Math.min(edge, x - x0));
      z = z0 + Math.max(-edge, Math.min(edge, z - z0));
      low = 5;
    }
    const y = ground(x, z),
      n = steep(x, z);
    p.setXYZ(i, x, y - drop(x, z) - low, z);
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
    by = new Map<string, { m: THREE.Material; g: THREE.BufferGeometry[]; name: string }>(),
    keep: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.InstancedMesh || o instanceof THREE.Sprite) return void keep.push(o);
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()).applyMatrix4(o.matrixWorld);
    if (o.matrixWorld.determinant() < 0) return void keep.push(o);
    const name = o.name === SMALL ? SMALL : '',
      key = name + (o.material as THREE.Material).uuid + Object.keys(g.attributes).sort().join();
    const e = by.get(key) ?? { m: o.material as THREE.Material, g: [], name };
    e.g.push(g);
    by.set(key, e);
  });
  for (const { m, g, name } of by.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(g) ?? g[0], m);
    mesh.name = name;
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
    default: {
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

/** `mats().dark` and `mats().snow` in render/Buildings. */
const PANE = 0x1c140e,
  DRIFT = 0xf4f8ff;
/** A trunk's middle (x, z) and half its thickness at each step of the way up, as far as an axe is thrown. */
const STEP = 0.25;
function bendOf(bark: THREE.BufferGeometry): number[] {
  const p = bark.getAttribute('position'),
    out: number[] = [];
  let cx = 0,
    cz = 0;
  for (let k = 0; k < 14; k++) {
    let n = 0,
      x = 0,
      z = 0,
      r = 0;
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - (k + 0.5) * STEP) < 0.4 && Math.hypot(p.getX(i) - cx, p.getZ(i) - cz) < 0.6) (n++, (x += p.getX(i)), (z += p.getZ(i)), (r += Math.hypot(p.getX(i) - cx, p.getZ(i) - cz)));
    if (n) [cx, cz] = [x / n, z / n];
    out.push(cx, cz, Math.max(0.16, Math.min(0.45, n ? r / n : 0)));
  }
  return out;
}
/** Where grass stands. */
const GREEN = ['village', 'wind', 'high'];
/** The land is drawn in squares: coarse ones from the start, a fine one in its place once you come near. */
const TILES = 8,
  TILE = (WORLD_R * 2 + 40) / TILES;
/** Places with banks and ledges too small for the common ground: these have a finer sheet of their own. */
const FINE = [
  { x: MOUNTAIN.x, z: MOUNTAIN.z, r: MOUNTAIN.r, cells: 210 },
  { x: TOWNS[3].x, z: TOWNS[3].z, r: TOWNS[3].r + 8, cells: 120 },
];
/** The common ground dips out of the way of the fine sheets. (The mountain's is round: its corners are common ground too.) */
const dip = (x: number, z: number): number =>
  Math.hypot(x - FINE[0].x, z - FINE[0].z) < FINE[0].r - 5 || Math.max(Math.abs(x - FINE[1].x), Math.abs(z - FINE[1].z)) < FINE[1].r - 5 ? 9 : 0;

/** Grass is sown in squares this wide, this many of them out from the traveller. */
const CELL = 0.92,
  LAWN = 36,
  BUDS = 9600;
/** What grows right before the lens lies down, or one blade would fill the picture. */
const CLEAR = 'transformed*=smoothstep(1.4,3.2,distance(o+vec3(0.,.3,0.),cameraPosition));';
/** One tuft: its place, its two lots (0-1), whose colours it wears, and whether flowers stand in it. */
export interface Tuft {
  x: number;
  y: number;
  z: number;
  h: number;
  h2: number;
  tall: number;
  /** Into BLADES and PETALS. */
  at: number;
  blooms: number;
}
/** What grows in a cell of the lawn: always the same. Null where nothing does. */
export function tuft(gx: number, gz: number): Tuft | null {
  const h = Math.abs(Math.sin(gx * 127.1 + gz * 311.7) * 43758.5453) % 1,
    h2 = (h * 57.31) % 1,
    x = (gx + h - 0.5) * CELL,
    z = (gz + h2 - 0.5) * CELL,
    y = ground(x, z);
  if (y < SEA + (x * x + z * z > SHORE_R * SHORE_R ? 2.6 : 0.6) || y > 26 || !GREEN.includes(terrainAt(x, z)) || TOWNS.some((s) => LANDS[s.terrain] && Math.hypot(x - s.x, z - s.z) < s.r - 2) || roadNear(x, z) < 2.4 || steep(x, z).ny < 0.8) return null;
  const { land, much } = countryAt(x, z),
    // (at a border the two grow among each other)
    own = land && much > h2 ? land : HOME,
    // flowers come in drifts
    h3 = (h2 * 91.7) % 1,
    drift = h3 < own.bloom * (0.55 + 0.9 * Math.sin(x * 0.13 + 2 * Math.sin(z * 0.05)) * Math.sin(z * 0.11 + 1));
  return { x, y, z, h, h2, tall: own.tall, at: own === HOME ? COUNTRIES.length : COUNTRIES.indexOf(land!), blooms: !drift ? 0 : own.bloom > 0.3 ? 3 : 1 };
}
/** `tuft`, remembered for the cells round the traveller: a new one takes the place of the one a lawn's width behind it. */
export function lawn(): typeof tuft {
  const wide = LAWN * 2 + 1,
    kept: { gx: number; gz: number; is: Tuft | null }[] = [],
    wrap = (g: number) => ((g % wide) + wide) % wide;
  return (gx, gz) => {
    const i = wrap(gx) * wide + wrap(gz);
    let k = kept[i];
    if (k?.gx !== gx || k.gz !== gz) k = kept[i] = { gx, gz, is: tuft(gx, gz) };
    return k.is;
  };
}

/** Everything that never moves: the ground, sea, towns, woods and the painted wall. */
export class WorldArt {
  readonly group = new THREE.Group();
  readonly focus = { value: new THREE.Vector3() };
  readonly brush = { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] };
  private owned: { dispose(): void }[] = [];
  private grass: THREE.InstancedMesh;
  private blooms: THREE.InstancedMesh;
  private grassAt = new THREE.Vector2(1e9, 0);
  private sown = lawn();
  /** Every stand of trees, as drawn near and far. */
  private stands: { mesh: THREE.InstancedMesh; near: THREE.BufferGeometry; far: THREE.BufferGeometry }[] = [];
  /** Where every wild tree rises, its kind, size and turn; and how each kind's trunk bends on its way up. */
  private trunks: { x: number; y: number; z: number; kind: number; big: number; sin: number; cos: number }[] = [];
  private bends: number[][] = [];
  /** Is a wild trunk here? Walked through, like the bushes; but an axe stays in it. */
  trunk(x: number, y: number, z: number): boolean {
    for (const t of this.trunks) {
      const dx = (x - t.x) / t.big,
        dz = (z - t.z) / t.big,
        i = Math.floor((y - t.y) / t.big / STEP) * 3,
        c = this.bends[t.kind];
      if (Math.abs(dx) > 1.6 || Math.abs(dz) > 1.6 || i < 0 || i >= c.length) continue;
      if (Math.hypot(dx * t.cos - dz * t.sin - c[i], dx * t.sin + dz * t.cos - c[i + 1]) < c[i + 2]) return true;
    }
    return false;
  }
  /** Small leaves that fill out the crowns of the trees close by; far ones make do with a few large leaves. */
  private fill: { mesh: THREE.InstancedMesh; at: THREE.Matrix4[] }[] = [];
  private water: { value: number } = { value: 0 };
  /** What the water mirrors just now. */
  private sky = { value: new THREE.Color() };
  private night = { value: 0 };
  private surf!: THREE.MeshStandardMaterial;
  /** Panes and doorways of the older towns: dark by day, lit from inside at night. */
  private hearth = new THREE.MeshBasicMaterial();
  private snow = new THREE.MeshStandardMaterial({ color: 0xaab4c4, roughness: 0.96 });
  private dummy = new THREE.Object3D();
  private shade = new THREE.Color();
  private earth: THREE.MeshStandardMaterial;
  private tiles: { x: number; z: number; far: THREE.Mesh; near?: THREE.Mesh }[] = [];
  private wall = cityWall();
  private glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  private ash = new THREE.MeshStandardMaterial({ color: 0x9a9690, roughness: 1 });
  /** Each town's buildings, and the lost city's true colours while it sleeps. */
  private cities: THREE.Object3D[] = [];
  private colours = new Map<THREE.Mesh, THREE.Material>();

  constructor(at: { x: number; z: number }) {
    const earth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
    earthSkin(earth, this.water);
    this.earth = earth;
    for (const f of FINE) this.land(sheet(f.x, f.z, f.r * 2, f.cells, () => -0.02)).castShadow = true;
    for (let i = 0; i < TILES; i++)
      for (let k = 0; k < TILES; k++) {
        const x = (i + 0.5 - TILES / 2) * TILE,
          z = (k + 0.5 - TILES / 2) * TILE;
        this.tiles.push({ x, z, far: this.land(sheet(x, z, TILE, 13, dip, true)) });
      }
    while (this.refine(at.x, at.z));
    this.owned.push(earth, this.wall, this.glow, this.ash, this.hearth, this.snow);
    this.sea();
    this.towns();
    this.woods();
    this.mural();
    this.grass = this.tufts();
    this.blooms = this.flowers();
    this.wonders();
  }

  private land(g: THREE.BufferGeometry): THREE.Mesh {
    const m = new THREE.Mesh(g, this.earth);
    m.receiveShadow = true;
    this.group.add(m);
    this.owned.push(g);
    return m;
  }
  /** Draws the nearest square that still lacks its fine sheet. False once all those near have one. */
  private refine(x: number, z: number): boolean {
    let best: (typeof this.tiles)[number] | undefined,
      least = 170;
    for (const t of this.tiles) {
      const d = Math.max(Math.abs(t.x - x), Math.abs(t.z - z)) - TILE / 2;
      if (t.near) t.near.visible = !(t.far.visible = d > 230);
      else if (d < least) (least = d), (best = t);
    }
    if (!best) return false;
    best.near = this.land(sheet(best.x, best.z, TILE, 52, dip, true));
    best.far.visible = false;
    return true;
  }

  private sea(): void {
    const m = (this.surf = new THREE.MeshStandardMaterial({ color: 0x1d6a80, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.86 }));
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uT = this.water;
      sh.uniforms.uSky = this.sky;
      sh.uniforms.uNight = this.night;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt=(modelMatrix*vec4(position,1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform float uT,uNight; uniform vec3 uSky;').replace(
        '#include <opaque_fragment>',
        `{ // the hour lies on the water: the glow of the far sky at a low angle, and at night the lamps of the city of bridges, drawn out long
          vec3 v=normalize(vViewPosition); float f=pow(1.-clamp(dot(normal,v),0.,1.),3.); outgoingLight=mix(outgoingLight,uSky,.72*f);
          vec2 c=vAt.xz-vec2(${TOWNS[3].x.toFixed(1)},${TOWNS[3].z.toFixed(1)}); float near=uNight*(1.-smoothstep(40.,72.,length(c)));
          if(near>.0){ vec2 g=fract(c/9.)-.5; vec3 w=mat3(viewMatrix)*vec3(0.,1.,0.); float wob=dot(normal-w,vec3(1.,1.,0.))*7.;
            float lamp=exp(-dot(g,g)*26.)+.5*exp(-pow(g.x+wob*.16,2.)*160.)*exp(-g.y*g.y*7.); outgoingLight+=vec3(1.,.62,.26)*lamp*near*(.35+.65*smoothstep(-.1,.5,wob)); } }
        #include <opaque_fragment>`
      ).replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        { vec2 p=vAt.xz; float k=1./(1.+length(cameraPosition-vAt)*.03);
          vec2 w=vec2(cos(p.x*.9+uT*1.3+sin(p.y*.7))+.6*cos(p.x*2.3-p.y*1.1+uT*1.9),cos(p.y*1.1-uT*1.1+sin(p.x*.6))+.6*cos(p.y*2.7+p.x*1.3-uT*2.2))*.09*k;
          normal=normalize(normal+mat3(viewMatrix)*vec3(w.x,0.,w.y)); }`
      );
    };
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(2200, 64).rotateX(-Math.PI / 2), m);
    mesh.position.y = SEA;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.owned.push(m, mesh.geometry);
  }

  private towns(): void {
    const kit = new Kit();
    for (let t = 0; t < TOWNS.length; t++) {
      const crowd = new THREE.Group();
      HOUSES.forEach((b, i) => {
        if (b.town !== t) return;
        if (DRAWN.includes(b.kind)) return raise(kit, b, i);
        const m = model(b, i),
          holder = new THREE.Group();
        m.traverse((o) => {
          if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshStandardMaterial)) return;
          const hue = o.material.color.getHex();
          if (hue === PANE) o.material = this.hearth;
          // (the snow of the closer lands is lit by a softer sun: here at noon it would only glow)
          else if (hue === DRIFT) o.material = this.snow;
        });
        const fit = new THREE.Box3().setFromObject(m),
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
      dress(kit, t);
      crowd.add(kit.build(this.wall, this.glow));
      const city = fuse(crowd);
      this.group.add(city);
      this.cities.push(city);
      city.traverse((o) => {
        if (o instanceof THREE.Mesh) this.owned.push(o.geometry);
        if (o instanceof THREE.InstancedMesh) this.owned.push(o);
      });
      if (t === 7) city.traverse((o) => o instanceof THREE.Mesh && this.colours.set(o, o.material as THREE.Material));
    }
    kit.dispose();
  }
  /** The lost city: grey as ash until it is remembered. `night` (0–1) lights the windows everywhere. */
  dawn(woken: boolean, night: number, horizon: THREE.Color, top: THREE.Color): void {
    this.night.value = night;
    this.sky.value.copy(horizon).lerp(top, 0.25);
    this.surf.color.setHex(0x1d6a80).lerp(top, 0.35).multiplyScalar(1 - 0.72 * night);
    this.hearth.color.setRGB(0.012 + 1.25 * night, 0.007 + 0.62 * night, 0.004 + 0.2 * night);
    for (const [mesh, own] of this.colours) mesh.material = woken ? own : this.ash;
    // by day only dark glass
    this.glow.color.setRGB(0.1 + 1.9 * night, 0.2 + 1.8 * night, 0.7 + 1.3 * night);
  }

  private woods(): void {
    const { bark, leaves } = floraMaterials();
    seeThrough(bark, this.focus, 'world-bark');
    seeThrough(leaves, this.focus, 'world-leaf');
    this.owned.push(bark, leaves);
    const rand = randomStream(4242),
      kinds: [TreeKind, number, number, number][] = [['broad', 3, 6.5, 0x4f7f34], ['broad', 9, 8, 0x6d8a35], ['pine', 5, 7, 0x33573d], ['palm', 4, 5.5, 0x5d8a3a]],
      parts: { bark: THREE.BufferGeometry; leaves: THREE.BufferGeometry }[] = kinds.map(([k, seed, h, leaf]) => growTree(k, seed, h, leaf, 0x4a3426, 0.22, 1.7)),
      // each country's own tree comes after the four common ones
      own = COUNTRIES.map(({ tree }, i) => tree && parts.push(tree[0] === 'bamboo' ? growBamboo(tree[1], tree[2]) : growTree(tree[0], 20 + i, tree[1], tree[2], 0x4a3426, 0.26, 1.7)) - 1),
      extra = COUNTRIES.flatMap((c, i) => Array<number>(Math.round(Math.max(0, c.wood - 1) * 260)).fill(i)),
      cells = new Map<string, { kind: number; at: THREE.Matrix4[] }>(),
      o = this.dummy;
    for (let i = 0; i < 4600 + extra.length; i++) {
      const from = i < 4600 ? null : COUNTRIES[extra[i - 4600]],
        a = rand() * Math.PI * 2,
        r = Math.sqrt(rand()) * (from ? from.r + 25 : WORLD_R - 40),
        x = (from?.x ?? 0) + Math.cos(a) * r,
        z = (from?.z ?? 0) + Math.sin(a) * r,
        pick = rand(),
        turn = rand() * 6.3,
        big = 0.75 + rand() * 0.6;
      // woods in clumps, with clearings between
      if (Math.sin(x * 0.041 + 2) * Math.cos(z * 0.037) + 0.35 * Math.sin(x * 0.11 + z * 0.09) < (from ? -0.35 : 0.18)) continue;
      const { land: country, much } = countryAt(x, z);
      if (country && much > 0.4 && country.wood < 1 && rand() > country.wood) continue;
      const y = ground(x, z);
      if (y < 0 || steep(x, z).ny < 0.85 || roadNear(x, z) < 5) continue;
      if (TOWNS.some((t) => Math.hypot(x - t.x, z - t.z) < t.r) || ASCENT_SITES.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + 3) || FOLK.some((f) => Math.hypot(x - f.x, z - f.z) < 5) || WONDERS.some((w) => Math.hypot(x - w.x, z - w.z) < 26) || DEEDS.some((d) => Math.hypot(x - d.x, z - d.z) < 9) || WYRMS.some((w) => Math.hypot(x - w.x, z - w.z) < 24)) continue; // (no trunk between you and a wyrm)
      const land = terrainAt(x, z);
      if (land === 'desert' && pick > 0.35) continue;
      if (land === 'ash' || (land === 'high' && pick > 0.3)) continue;
      const kind = land === 'village' && country?.tree && much > 0.3 + 0.4 * pick ? own[COUNTRIES.indexOf(country)]! : land === 'desert' ? 3 : land === 'snow' || land === 'high' || land === 'wind' ? 2 : pick < 0.45 ? 0 : 1,
        key = `${Math.floor(x / 120)}:${Math.floor(z / 120)}:${kind}`,
        cell = cells.get(key) ?? { kind, at: [] };
      o.position.set(x, y - 0.1, z);
      o.rotation.set(0, turn, 0);
      o.scale.setScalar(big);
      o.updateMatrix();
      cell.at.push(o.matrix.clone());
      this.trunks.push({ x, y: y - 0.1, z, kind, big, sin: Math.sin(turn), cos: Math.cos(turn) });
      cells.set(key, cell);
    }
    // the city in the trees: nine crowns, each over its own trunk
    cells.set('great', {
      kind: 0,
      at: [...WORKS.filter((w) => w.look === 'wood'), ...WONDERS.slice(-1).map((w) => ({ x: w.x, y1: ground(w.x, w.z) + 11, z: w.z }))].flatMap((w, i) => [0, 1].map((n) => {
        o.position.set(w.x, w.y1 - 13.5 + n * 2, w.z);
        o.rotation.set(0, i * 1.7 + n * 2.4, 0);
        o.scale.set(3.1, 2.6, 3.1);
        o.updateMatrix();
        return o.matrix.clone();
      })),
    });
    // the banyan in the village square
    o.position.set(SQUARES[0].x, ground(SQUARES[0].x, SQUARES[0].z) - 0.4, SQUARES[0].z);
    o.rotation.set(0, 0.8, 0);
    o.scale.set(1.35, 1.3, 1.35);
    o.updateMatrix();
    cells.set('square', { kind: 0, at: [o.matrix.clone()] });
    this.bends = parts.map((p) => bendOf(p.bark));
    const far = parts.map(farTree);
    for (const [key, { kind, at }] of cells)
      for (const [geo, mat] of [[parts[kind].bark, bark], [parts[kind].leaves, leaves]] as const) {
        if ((key === 'great' || key === 'square') && mat === bark) continue; // (their trunks are built with the towns)
        const m = new THREE.InstancedMesh(geo, mat, at.length);
        at.forEach((t, i) => m.setMatrixAt(i, t));
        m.computeBoundingSphere();
        m.castShadow = m.receiveShadow = true;
        this.stands.push({ mesh: m, near: geo, far: mat === bark ? far[kind].bark : far[kind].leaves });
        this.group.add(m);
        this.owned.push(m);
      }
    for (const p of [...parts, ...far]) this.owned.push(p.bark, p.leaves);
    COUNTRIES.forEach(({ tree }, i) => tree && tree[0] !== 'bamboo' && (kinds[own[i]!] = [tree[0], 20 + i, tree[1], tree[2]]));
    kinds.forEach(([k, seed, h, leaf], kind) => {
      const at = [...cells.values()].flatMap((c) => (c.kind === kind ? c.at : []));
      if (k === 'palm' || !at.length) return; // (a palm's fronds are all there already)
      const full = growTree(k, seed, h, leaf, 0x4a3426, k === 'mango' ? 0.7 : 1, 0.95),
        mesh = new THREE.InstancedMesh(full.leaves, leaves, at.length);
      full.bark.dispose();
      mesh.count = 0;
      mesh.frustumCulled = false; // (its trees change as you walk)
      mesh.castShadow = mesh.receiveShadow = true;
      this.group.add(mesh);
      this.owned.push(full.leaves, mesh);
      this.fill.push({ mesh, at });
    });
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

  /** Press plants away from nearby feet. Position each bend in world space,
   * then project it onto the randomly turned axes of the tuft. */
  private bend(mat: THREE.MeshStandardMaterial, flower: boolean): void {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uT = this.water;
      sh.uniforms.uBrush = this.brush;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT; uniform vec4 uBrush[3];').replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        { vec3 o=instanceMatrix[3].xyz;
          ${flower ? '' : 'transformed.x+=position.y*(.22*sin(uT*1.8+o.x*.35+o.z*.2)+.08*sin(uT*4.1+o.x));'}
          for (int i=0; i<3; i++) {
            vec3 d=o-uBrush[i].xyz;
            float r=uBrush[i].w;
            if(r>0. && dot(d,d) < (r+1.)*(r+1.)) {
              d.xz+=mat2(instanceMatrix[0].xz,instanceMatrix[2].xz)*position.xz;
              float force=1.-smoothstep(.04,r,length(d));
              vec2 away=d.xz/max(.15,length(d.xz));
              vec3 push=vec3(away.x,-.76,away.y)*force*${flower ? '.38' : 'position.y'};
              transformed+=vec3(dot(push,instanceMatrix[0].xyz),dot(push,instanceMatrix[1].xyz),dot(push,instanceMatrix[2].xyz))/max(.16,dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz));
            }
          }
          ${CLEAR}
        }`
      );
    };
    mat.customProgramCacheKey = () => flower ? 'petals' : 'blades';
  }

  private tufts(): THREE.InstancedMesh {
    const blade = new THREE.BufferGeometry(),
      v: number[] = [],
      rgb: number[] = [];
    for (let i = 0; i < 13; i++) {
      // a narrow blade that bends over, dark at the root and light at the tip
      const a = i * 2.4,
        r = 0.13 * Math.sqrt(i),
        tall = 0.24 + 0.13 * Math.abs(Math.sin(i * 2.7)),
        lean = 0.07 + 0.1 * Math.abs(Math.sin(i * 1.9)),
        at = (side: number, up: number): number[] => [
          Math.cos(a) * r + Math.cos(a * 1.7) * lean * up * up + Math.sin(a * 1.7) * side * 0.017,
          tall * up,
          Math.sin(a) * r + Math.sin(a * 1.7) * lean * up * up - Math.cos(a * 1.7) * side * 0.017,
        ],
        tri = (...p: [number, number][]) => p.forEach(([side, up]) => (v.push(...at(side, up)), rgb.push(...Array<number>(3).fill(0.5 + 0.75 * up))));
      tri([-1, 0], [1, 0], [0.8, 0.55]);
      tri([-1, 0], [0.8, 0.55], [-0.8, 0.55]);
      tri([-0.8, 0.55], [0.8, 0.55], [0, 1]);
    }
    blade.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    blade.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    blade.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
    const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9, vertexColors: true });
    this.bend(mat, false);
    const m = new THREE.InstancedMesh(blade, mat, 5200);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(5200 * 3), 3);
    m.frustumCulled = false;
    m.receiveShadow = true;
    this.group.add(m);
    this.owned.push(blade, mat, m);
    return m;
  }

  /** Five petals and a heart, on nothing: the grass is the stem. */
  private flowers(): THREE.InstancedMesh {
    const v: number[] = [],
      rgb: number[] = [],
      tri = (p: number[], c: number) => (v.push(...p), rgb.push(...Array<number>(9).fill(c)));
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566,
        at = (b: number, r: number, y: number) => [Math.cos(a + b) * r, y, Math.sin(a + b) * r];
      // a rounded petal of three, dark at the heart
      tri([...at(-0.6, 0.085, 0.03), ...at(-0.32, 0.125, 0.05), ...at(0.6, 0.085, 0.03)], 1);
      tri([...at(-0.32, 0.125, 0.05), ...at(0.32, 0.125, 0.05), ...at(0.6, 0.085, 0.03)], 1);
      tri([0, 0, 0, ...at(-0.6, 0.085, 0.03), ...at(0.6, 0.085, 0.03)], 0.55);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => +(i % 3 === 1)), 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
    const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7, vertexColors: true }),
      m = new THREE.InstancedMesh(g, mat, BUDS);
    this.bend(mat, true);
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(BUDS * 3), 3);
    m.frustumCulled = false;
    this.group.add(m);
    this.owned.push(g, mat, m);
    return m;
  }
  private wonders(): void {
    const kit = new Kit();
    for (const w of WONDERS) {
      drawWonder(kit, w);
      const g = kit.build(this.wall, this.glow);
      this.group.add(g);
      g.traverse((o) => o instanceof THREE.Mesh && this.owned.push(o.geometry));
    }
    drawShores(kit);
    const shore = kit.build(this.wall, this.glow);
    this.group.add(shore);
    shore.traverse((o) => o instanceof THREE.Mesh && this.owned.push(o.geometry));
    // the back of the painter's wall: rough rock, shored up with timber
    kit.move(MURAL.x, 0, MURAL.z - 3.2, Math.PI);
    for (let i = 0; i < 34; i++) {
      const w = 5 + ((i * 37) % 5);
      kit.add('taper', [0x8f8474, 0x7d7366, 0x9a8d78][i % 3], -20.5 + ((i * 83) % 42), 2 + ((i * 53) % 20), -0.35, w, w * 1.1, 1.3, 0, 0, i * 1.3);
    }
    for (let i = 0; i < 8; i++) kit.add('drum', 0x7a5636, -21 + i * 6, 12, 0.5, 0.28, 24, 0.28);
    for (let j = 0; j < 4; j++) {
      kit.add('box', 0x9a7044, 0, 5 + j * 6, 0.62, 44, 0.24, 0.3);
      for (let i = 0; i < 7; i++) kit.add('box', 0x6d4a2c, -18 + i * 6, 2 + j * 6, 0.55, 0.18, 7.6, 0.18, 0, 0, (i + j) % 2 ? 0.86 : -0.86);
    }
    const back = kit.build(this.wall, this.glow);
    this.group.add(back);
    back.traverse((o) => o instanceof THREE.Mesh && this.owned.push(o.geometry));
    kit.dispose();
  }

  /** Grass stands only round the traveller: the same tuft at the same spot every time you pass. */
  update(t: number, x: number, z: number): void {
    this.water.value = t;
    this.refine(x, z);
    if (Math.hypot(x - this.grassAt.x, z - this.grassAt.y) < 5) return;
    this.grassAt.set(x, z);
    // what is a long way off is drawn simply
    for (const { mesh, near, far } of this.stands) {
      const { center, radius } = mesh.boundingSphere!;
      mesh.geometry = Math.hypot(center.x - x, center.z - z) - radius > 220 ? far : near;
    }
    this.cities.forEach((c, i) => {
      for (const o of c.children) if (o.name === SMALL) o.visible = Math.hypot(TOWNS[i].x - x, TOWNS[i].z - z) < TOWNS[i].r + 150;
    });
    for (const { mesh, at } of this.fill) {
      mesh.count = 0;
      for (const m of at) if (Math.hypot(m.elements[12] - x, m.elements[14] - z) < 60 * Math.max(1, m.elements[5] / 1.35)) mesh.setMatrixAt(mesh.count++, m);
      mesh.instanceMatrix.needsUpdate = true;
    }
    const n = LAWN,
      o = this.dummy,
      cx = Math.round(x / CELL),
      cz = Math.round(z / CELL);
    let count = 0,
      buds = 0;
    for (let i = -n; i <= n; i++)
      for (let k = -n; k <= n; k++) {
        if (i * i + k * k > n * n || count >= 5200) continue;
        const is = this.sown(cx + i, cz + k);
        if (!is) continue;
        const { h, h2, tall } = is,
          // shrink to nothing at the edge, so none pops in
          edge = Math.min(1, (1 - Math.hypot(i, k) / n) * 4),
          size = (0.7 + h2 * 0.9) * edge,
          [low, high] = BLADES[is.at];
        o.position.set(is.x, is.y - 0.02, is.z);
        o.rotation.set(0, h * 6.3, 0);
        o.scale.set(size, size * tall, size);
        o.updateMatrix();
        this.grass.setMatrixAt(count, o.matrix);
        this.grass.setColorAt(count++, this.shade.copy(low).lerp(high, h).multiplyScalar(0.75 + 0.5 * h2));
        for (let f = 0; f < is.blooms * 2 && buds < BUDS; f++) {
          o.position.set(is.x + 0.2 + 0.4 * Math.sin(f * 2.1), is.y + 0.3 * size * Math.min(1.4, tall) + 0.04, is.z + 0.15 + 0.4 * Math.sin(f * 4.3));
          o.rotation.set(0.5 * (h - 0.5), h * 6.3, 0.5 * (h2 - 0.5));
          o.scale.setScalar(edge * (0.5 + 0.35 * h));
          o.updateMatrix();
          this.blooms.setMatrixAt(buds, o.matrix);
          this.blooms.setColorAt(buds++, PETALS[is.at][(Math.floor(h * 99) + f) % PETALS[is.at].length]);
        }
      }
    this.blooms.count = buds;
    this.blooms.instanceMatrix.needsUpdate = true;
    this.blooms.instanceColor!.needsUpdate = true;
    this.grass.count = count;
    this.grass.instanceMatrix.needsUpdate = true;
    this.grass.instanceColor!.needsUpdate = true;
  }

  dispose(): void {
    for (const o of this.owned) o.dispose();
    this.group.removeFromParent();
  }
}
/** A small painted map of the whole land, for the HUD. It fills in a few rows each time `more` is called. */
export function paintMap(size: number): { canvas: HTMLCanvasElement; more: () => boolean } {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!,
    img = g.createImageData(size, 8),
    col = new THREE.Color(),
    shoal = new THREE.Color(0x2f8296);
  let j0 = 0;
  /** False once it is all there. */
  const more = (): boolean => {
    if (j0 >= size) return false;
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < size; i++) {
        const x = ((i + 0.5) / size - 0.5) * mapSpan,
          z = ((j0 + j + 0.5) / size - 0.5) * mapSpan,
          at = (j * size + i) * 4,
          y = Math.hypot(x, z) > coast(x, z) + 30 ? -12 : ground(x, z);
        if (y < SEA) col.setRGB(0.05, 0.2, 0.3).lerp(shoal, Math.max(0, 1 + (y - SEA) / 5));
        else {
          const n = steep(x, z);
          tint(x, z, y, n.ny, col);
          col.multiplyScalar(0.75 + 0.5 * Math.max(-0.5, n.nx * -0.6 + n.nz * -0.6));
        }
        col.convertLinearToSRGB();
        img.data[at] = col.r * 255;
        img.data[at + 1] = col.g * 255;
        img.data[at + 2] = col.b * 255;
        img.data[at + 3] = 255;
      }
    g.putImageData(img, 0, j0);
    j0 += 8;
    return true;
  };
  return { canvas, more };
}
export const mapSpan = WORLD_R * 2 + 20;
