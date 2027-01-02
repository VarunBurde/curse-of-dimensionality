import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ASCENT_SITES, MOUNTAIN, SEA, TOWNS, WORLD_R, ground, steep, terrainAt, within } from '../core/world/Land';
import { MURAL } from '../core/world/Ascents';
import { FOLK, HOUSES, type House } from '../core/world/Towns';
import { SQUARES, WORKS } from '../core/world/Cities';
import { DEEDS } from '../core/world/Deeds';
import { WYRMS } from '../core/world/Wyrms';
import { COUNTRIES, HOME, WONDERS, countryAt } from '../core/world/Countries';
import { RINGS } from '../core/world/Rings';
import { drawShores, drawWonder, growBamboo } from './CountryArt';
import { drawIslet } from './IsletArt';
import { DRAWN, FINE as SMALL, Kit, cityWall, dress, raise } from './CityArt';
import { desertHouse, desertPalace, marketStall, monastery, mudHut, nagaraTemple, snowHouse, stonePillar } from '../render/Buildings';
import { farTree, floraMaterials, growTree, seeThrough, type TreeKind } from '../render/Flora';
import { randomStream } from '../core/roads/Crossing';
import { GroundWeather } from './GroundWeather';
import type { Weather } from '../core/world/Weather';
import { inWay } from '../core/world/Ramps';
import { roadNear } from '../core/world/Roads';
import { HIGHWAY_HALF, LANDING, OUTLANDS, PLAINS, highwayNear } from '../core/world/Outland';
import { SPAN, beside, wrap as short } from '../core/world/Globe';
import { OutlandArt, PlantBatch, Ways } from './OutlandArt';
import { WaymarkArt } from './WaymarkArt';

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

/** Every country there is, those of the outland after the homeland's: the order of BLADES and PETALS. */
const ALL: readonly unknown[] = [...COUNTRIES, HOME, ...OUTLANDS, PLAINS],
  EARTH = COUNTRIES.map((c) => new THREE.Color(c.earth)),
  // (the palest are kept from glowing under the noon sun, like the homeland's snow)
  OUTER = [...OUTLANDS, PLAINS].map((c) => { const k = new THREE.Color(c.earth); return k.multiplyScalar(Math.min(1, 0.52 / Math.max(k.r, k.g, k.b))); }),
  BLADES = [...COUNTRIES, HOME, ...OUTLANDS, PLAINS].map((c) => c.grass.map((h) => new THREE.Color(h))),
  PETALS = [...COUNTRIES, HOME, ...OUTLANDS, PLAINS].map((c) => c.petals.map((h) => new THREE.Color(h))),
  // (their cliffs are of the same stuff as their sand)
  RED = new Set<unknown>(OUTLANDS.filter((c) => c.terrain === 'desert')),
  TARMAC = new THREE.Color(0x8f8476),
  MOSS = new THREE.Color(0x5f7a3e);
/** Once round the world, in radians a metre: every drift of colour out there is a whole multiple of it. */
const TURN = (2 * Math.PI) / SPAN;
/** The ground past the homeland: the plains, each country fading into them, sand by the water, rock where it is steep. */
function outTint(x: number, z: number, y: number, ny: number, c: THREE.Color, roads: boolean): void {
  const u = x * TURN,
    v = z * TURN,
    // broad drifts of drier and greener ground, and smaller ones in them
    broad = Math.sin(19 * u + 1.7 * Math.sin(11 * v)) * Math.sin(17 * v - 1.3 * Math.sin(13 * u + 2)),
    small = Math.sin(97 * u + 2 * Math.sin(41 * v)) * Math.sin(89 * v + 1);
  c.copy(OUTER[OUTER.length - 1]).lerp(MEADOW, 0.35 + 0.3 * broad).lerp(MOSS, Math.max(0, 0.32 - 0.4 * broad + 0.16 * small));
  const { land, much } = countryAt(x, z);
  if (land) c.lerp(OUTER[OUTLANDS.indexOf(land as (typeof OUTLANDS)[number])], much * (0.86 + 0.1 * small)).multiplyScalar(1 + much * (0.09 * broad + 0.05 * small));
  c.lerp(BEACH, 1 - Math.min(1, Math.max(0, (y - SEA - 0.5) / (x * x + z * z < 800 * 800 ? 4.2 : 1.8))));
  c.lerp(ROCK, (land && RED.has(land) ? 0.35 : 1) * Math.min(1, Math.max(0, (0.9 - ny) / 0.2)));
  // (drawn as ground, it has its highways from the shader; a map has them from here)
  if (roads) {
    const d = highwayNear(x, z);
    if (d < HIGHWAY_HALF + 4) c.lerp(TARMAC, Math.min(1, (HIGHWAY_HALF + 4 - d) / 5));
  }
}

function tint(x: number, z: number, y: number, ny: number, c: THREE.Color, roads = true): void {
  if (x * x + z * z > WORLD_R * WORLD_R) return outTint(x, z, y, ny, c, roads);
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
  const road = roads || x * x + z * z < LANDING * LANDING ? roadNear(x, z) : 9;
  if (road < 3 && ny > 0.8) c.lerp(DIRT, (1 - snow * 0.6) * Math.min(1, (3 - road) / 1.4));
}

/** Paved ground: town, how far out from its middle, and how it is laid (1 in straight courses, 2 in rings, 3 worn and broken). */
const PAVING = [[1, 33, 2], [2, 31, 3], [3, 50, 1], [5, 45, 2], [6, 38, 1], [7, 40, 3]];
const PAVED = PAVING.map(([t, r, how]) => `lay(vec3(${TOWNS[t].x.toFixed(1)},${TOWNS[t].z.toFixed(1)},${r.toFixed(1)}),${how}.,laid,stone,crack);`).join('');
export function pavedAt(x: number, z: number): boolean {
  for (const [t, r] of PAVING) if ((x - TOWNS[t].x) ** 2 + (z - TOWNS[t].z) ** 2 < r * r) return true;
  return false;
}
const LAY = /* glsl */ `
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
}
`;

/** `hem`: the outermost row is folded down, so that no gap shows beside a coarser or finer neighbour. It is laid a few points at a time. */
function* weave(x0: number, z0: number, size: number, cells: number, drop: (x: number, z: number) => number, hem = false): Generator<void, THREE.BufferGeometry> {
  const ways = new Ways();
  ways.pick(x0, z0, size * 0.71);
  if (hem) (size *= 1 + 2 / cells), (cells += 2);
  const edge = size / 2 - size / cells,
    g = new THREE.PlaneGeometry(size, size, cells, cells).rotateX(-Math.PI / 2).translate(x0, 0, z0),
    p = g.attributes.position as THREE.BufferAttribute,
    col = new Float32Array(p.count * 3),
    way = new Float32Array(p.count * 3),
    c = new THREE.Color(),
    nor = g.attributes.normal as THREE.BufferAttribute,
    n = { nx: 0, ny: 1, nz: 0 };
  for (let i = 0; i < p.count; i++) {
    if (i % 32 === 31) yield;
    let x = p.getX(i),
      z = p.getZ(i),
      low = 0;
    if (hem && Math.max(Math.abs(x - x0), Math.abs(z - z0)) > edge + 1e-3) {
      x = x0 + Math.max(-edge, Math.min(edge, x - x0));
      z = z0 + Math.max(-edge, Math.min(edge, z - z0));
      low = 5;
    }
    const y = ground(x, z);
    steep(x, z, n);
    p.setXYZ(i, x, y - drop(x, z) - low, z);
    nor.setXYZ(i, n.nx, n.ny, n.nz);
    tint(x, z, y, n.ny, c, false);
    c.toArray(col, i * 3);
    ways.put(x, z, way, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('way', new THREE.BufferAttribute(way, 3));
  return g;
}
/** The same, all at once. */
function sheet(...how: Parameters<typeof weave>): THREE.BufferGeometry {
  const loom = weave(...how);
  for (;;) {
    const row = loom.next();
    if (row.done) return row.value;
  }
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
const GREEN = ['village', 'wind', 'high'],
  BARE = ['desert', 'ash', 'snow'];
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
/** (cells round the world, 0.92 m each) */
const ACRE = 5217,
  CELL = SPAN / ACRE,
  LAWN = 36,
  BUDS = 9600;
// The lawn moves by whole cells. Its circular rows and capacity never change.
const ROWS = Array.from({ length: 2 * LAWN + 1 }, (_, i) => Math.floor(Math.sqrt(LAWN * LAWN - (i - LAWN) ** 2)));
const TUFTS = ROWS.reduce((n, half) => n + 2 * half + 1, 0);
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
/** What grows in a cell of the lawn: always the same, also when it is counted from further round the world. Null where nothing does. */
export function tuft(gx: number, gz: number): Tuft | null {
  const ax = gx - ACRE * Math.round(gx / ACRE),
    az = gz - ACRE * Math.round(gz / ACRE),
    h = Math.abs(Math.sin(ax * 127.1 + az * 311.7) * 43758.5453) % 1,
    h2 = (h * 57.31) % 1,
    x = (ax + h - 0.5) * CELL,
    z = (az + h2 - 0.5) * CELL,
    r2 = x * x + z * z,
    out = r2 > WORLD_R * WORLD_R;
  if (out && highwayNear(x, z) < HIGHWAY_HALF + 1.2) return null;
  const y = ground(x, z);
  if (y < SEA + (r2 > SHORE_R * SHORE_R && r2 < 760 * 760 ? 2.6 : 0.6) || y > (out ? 70 : 26)) return null;
  if (!out && (!GREEN.includes(terrainAt(x, z)) || TOWNS.some((s) => LANDS[s.terrain] && Math.hypot(x - s.x, z - s.z) < s.r - 2) || roadNear(x, z) < 2.4 || steep(x, z).ny < 0.8)) return null;
  const { land, much } = countryAt(x, z);
  // (thin on sand, salt, ash and snow)
  if (out && ((land && BARE.includes((land as (typeof OUTLANDS)[number]).terrain) && h2 * 0.93 < much) || Math.abs(ground(x + 0.7, z) - y) + Math.abs(ground(x, z + 0.7) - y) > 0.6)) return null;
  // (at a border the two grow among each other)
  const own = land && much > h2 ? land : out ? PLAINS : HOME,
    // flowers come in drifts
    h3 = (h2 * 91.7) % 1,
    drift = h3 < own.bloom * (0.55 + 0.9 * Math.sin(x * 0.13 + 2 * Math.sin(z * 0.05)) * Math.sin(z * 0.11 + 1));
  return { x: x + (gx - ax) * CELL, y, z: z + (gz - az) * CELL, h, h2, tall: own.tall, at: ALL.indexOf(own), blooms: !drift ? 0 : own.bloom > 0.3 ? 3 : 1 };
}
/** `tuft`, remembered for the cells round the traveller: a new one takes the place of the one a lawn's width behind it.
 * Undefined: not known yet, and past `till` (performance.now) it is not looked up. */
export function lawn(): (gx: number, gz: number, till?: number) => Tuft | null | undefined {
  const wide = LAWN * 2 + 1,
    kept: { gx: number; gz: number; is: Tuft | null }[] = [],
    wrap = (g: number) => ((g % wide) + wide) % wide;
  return (gx, gz, till) => {
    const i = wrap(gx) * wide + wrap(gz);
    let k = kept[i];
    if (till !== undefined && (k?.gx !== gx || k.gz !== gz) && performance.now() > till) return undefined;
    if (k?.gx !== gx || k.gz !== gz) k = kept[i] = { gx, gz, is: tuft(gx, gz) };
    return k.is;
  };
}

/** Everything that never moves: the ground, sea, towns, woods and the painted wall. */
export class WorldArt {
  readonly group = new THREE.Group();
  readonly lanterns: THREE.Vector3[] = [];
  readonly focus = { value: new THREE.Vector3() };
  readonly brush = { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] };
  private owned: { dispose(): void }[] = [];
  private grass: PlantBatch;
  private blooms: PlantBatch;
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
  private fill: { mesh: PlantBatch; at: THREE.Matrix4[] }[] = [];
  private surface = new GroundWeather(this.brush);
  private surf!: THREE.MeshStandardMaterial;
  private water!: THREE.Mesh;
  /** Panes and doorways of the older towns: dark by day, lit from inside at night. */
  private hearth = new THREE.MeshBasicMaterial();
  private snow = new THREE.MeshStandardMaterial({ color: 0xaab4c4, roughness: 0.96 });
  private dummy = new THREE.Object3D();
  private shade = new THREE.Color();
  private earth: THREE.MeshStandardMaterial;
  private tiles: { x: number; z: number; far: THREE.Mesh; near?: THREE.Mesh }[] = [];
  /** The fine sheet being laid, and for which square. */
  private loom: { tile: { far: THREE.Mesh; near?: THREE.Mesh }; rows: ReturnType<typeof weave> } | null = null;
  /** Everything past the homeland. */
  readonly out: OutlandArt;
  /** How far the grass is up: none is sown by whoever goes too fast to see it. */
  private grown = { value: 1 };
  private unsown = false;
  /** Fine ground was being laid in the last frame drawn. */
  laying = false;
  private at = new THREE.Vector2(1e9, 0);
  private then = 0;
  private wall = cityWall();
  private glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  readonly marks = new WaymarkArt(this.glow);
  private ash = new THREE.MeshStandardMaterial({ color: 0x9a9690, roughness: 1 });
  private moss = new THREE.MeshStandardMaterial({ color: 0x6d8a5a, roughness: 1 });
  /** Each town's buildings, and all their true colours: the lost city sleeps in ash, and in the future moss has every one. */
  private cities: THREE.Object3D[] = [];
  private colours = new Map<THREE.Mesh, { town: number; own: THREE.Material }>();

  constructor(at: { x: number; z: number }) {
    const earth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
    this.surface.earth(earth, LAY, PAVED);
    this.group.add(this.marks.group);
    this.earth = earth;
    for (const f of FINE) this.land(sheet(f.x, f.z, f.r * 2, f.cells, () => -0.02)).castShadow = true;
    for (let i = 0; i < TILES; i++)
      for (let k = 0; k < TILES; k++) {
        const x = (i + 0.5 - TILES / 2) * TILE,
          z = (k + 0.5 - TILES / 2) * TILE;
        this.tiles.push({ x, z, far: this.land(sheet(x, z, TILE, 13, dip, true)) });
      }
    // (the squares further off have their coarse sheets, and get the fine ones over the first frames, in `update`)
    while (this.refine(at.x, at.z, Infinity, 60));
    this.owned.push(this.surface, earth, this.wall, this.glow, this.ash, this.moss, this.hearth, this.snow);
    this.sea();
    this.towns();
    const { bark, leaves } = this.woods();
    this.out = new OutlandArt(earth, (x, z, y, ny, c) => tint(x, z, y, ny, c, false), bark, leaves);
    this.group.add(this.out.group);
    this.owned.push(this.out);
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
  /** Draws the nearest square that still lacks its fine sheet, for as long as there is time. False once all those near have one. */
  private refine(x: number, z: number, till: number, least = 170): boolean {
    let best: (typeof this.tiles)[number] | undefined;
    for (const t of this.tiles) {
      const d = Math.max(Math.abs(t.x - x), Math.abs(t.z - z)) - TILE / 2;
      if (t.near) t.near.visible = !(t.far.visible = d > 230);
      else if (d < least) (least = d), (best = t);
    }
    if (!this.loom) {
      if (!best) return false;
      this.loom = { tile: best, rows: weave(best.x, best.z, TILE, 52, dip, true) };
    }
    do {
      const row = this.loom.rows.next();
      if (!row.done) continue;
      this.loom.tile.near = this.land(row.value);
      this.loom.tile.far.visible = false;
      this.loom = null;
      break;
    } while (performance.now() < till);
    return true;
  }

  private sea(): void {
    const m = (this.surf = new THREE.MeshStandardMaterial({ color: 0x1d6a80, roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.86 }));
    this.surface.sea(m);
    // One round sheet of water goes along with the traveller: sea, lakes and all. It is made in rings, as the world bends.
    const spokes = 128,
      p = [0, 0, 0],
      index: number[] = [];
    let r = 0;
    for (let ring = 0; r < 2700; ring++) {
      r += Math.max(8, Math.min(50, r * 0.06));
      const b = 1 + ring * spokes,
        c = b - spokes;
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2,
          j = (i + 1) % spokes;
        p.push(Math.cos(a) * r, 0, -Math.sin(a) * r);
        if (!ring) index.push(0, b + i, b + j);
        else index.push(c + i, b + i, b + j, c + i, b + j, c + j);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => +(i % 3 === 1)), 3));
    g.setIndex(index);
    const mesh = (this.water = new THREE.Mesh(g, m));
    mesh.position.y = SEA;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    this.owned.push(m, g);
  }

  private towns(): void {
    const kit = new Kit(this.lanterns);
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
      city.traverse((o) => o instanceof THREE.Mesh && this.colours.set(o, { town: t, own: o.material as THREE.Material }));
    }
    kit.dispose();
  }
  weather(w: Weather, dir: THREE.Vector3): void {
    this.surface.weather(w, dir);
    // The lanterns also light up under a storm front.
    const lit = Math.max(this.surface.night.value, .54 * w.cloud);
    this.hearth.color.setRGB(.012 + 1.25 * lit, .007 + .62 * lit, .004 + .2 * lit);
    this.glow.color.setRGB(.1 + 1.9 * lit, .2 + 1.8 * lit, .7 + 1.3 * lit);
  }

  /** The lost city stays grey as ash until it is remembered; in the past nobody has forgotten it yet. */
  dawn(era: number, woken: boolean, night: number, horizon: THREE.Color, top: THREE.Color): void {
    this.surface.night.value = night;
    this.surface.sky.value.copy(horizon).lerp(top, 0.25);
    this.surf.color.setHex(0x1d6a80).lerp(top, 0.35).multiplyScalar(1 - 0.72 * night);
    for (const [mesh, { town, own }] of this.colours) mesh.material = era > 0 ? this.moss : town === 7 && !era && !woken ? this.ash : own;
  }

  private woods(): { bark: THREE.Material; leaves: THREE.Material } {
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
      if (y < 0 || steep(x, z).ny < 0.85 || roadNear(x, z) < 5 || inWay(x, z, 3)) continue;
      if (RINGS.some((q) => Math.hypot(x - q.x, z - q.z) < 7) || TOWNS.some((t) => Math.hypot(x - t.x, z - t.z) < t.r) || ASCENT_SITES.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + 3) || FOLK.some((f) => Math.hypot(x - f.x, z - f.z) < 5) || WONDERS.some((w) => Math.hypot(x - w.x, z - w.z) < 26) || DEEDS.some((d) => Math.hypot(x - d.x, z - d.z) < 9) || WYRMS.some((w) => Math.hypot(x - w.x, z - w.z) < 24)) continue; // (no trunk between you and a wyrm)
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
        mesh = new PlantBatch(full.leaves, leaves, at.length);
      full.bark.dispose();
      mesh.count = 0;
      mesh.castShadow = mesh.receiveShadow = true;
      this.group.add(mesh);
      this.owned.push(full.leaves, mesh);
      this.fill.push({ mesh, at });
    });
    return { bark, leaves };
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
      sh.uniforms.uT = this.surface.time;
      sh.uniforms.uBrush = this.brush;
      sh.uniforms.uWeather = this.surface.storm;
      sh.uniforms.uGrown = this.grown;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT, uGrown; uniform vec4 uBrush[3], uWeather;').replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        { // where it stands, and where it was sown: over the seam the wind goes on by that
          vec3 s=instanceMatrix[3].xyz, o=(modelMatrix*vec4(s,1.)).xyz;
          ${flower ? '' : 'transformed.x+=position.y*(.22*sin(uT*1.8+s.x*.35+s.z*.2)+.08*sin(uT*4.1+s.x));'}
          // Gusts cross a whole patch in world space, despite the tufts' random yaw.
          float gust=uWeather.w*(.67+.33*sin(s.x*.41+s.z*.32-uT*2.2));
          vec2 wind=vec2(.59,.18)*gust*${flower ? '.31' : 'position.y'};
          transformed.xz+=vec2(dot(wind,instanceMatrix[0].xz),dot(wind,instanceMatrix[2].xz))/max(.16,length(instanceMatrix[0].xz));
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
          transformed*=uGrown;
        }`
      );
    };
    mat.customProgramCacheKey = () => flower ? 'petals' : 'blades';
  }

  private tufts(): PlantBatch {
    const blade = new THREE.BufferGeometry(),
      v: number[] = [],
      index: number[] = [],
      rgb: number[] = [];
    for (let i = 0; i < 21; i++) {
      // A few long bending blades and shorter, single-triangle shoots in their shade.
      const a = i * 2.4,
        short = i >= 12,
        r = 0.12 * Math.sqrt((i * 7) % 19),
        tall = (short ? .09 : .21) + .145 * Math.abs(Math.sin(i * 2.7)),
        lean = (short ? .021 : .06) + .1 * Math.abs(Math.sin(i * 1.9)),
        width = .012 + .006 * Math.sin(i * 2.9) ** 2,
        at = (side: number, up: number): number => {
          const light = .31 + (short ? .67 : .99) * up;
          v.push(
            Math.cos(a) * r + Math.cos(a * 1.7) * lean * up * up + Math.sin(a * 1.7) * side * width,
            tall * up,
            Math.sin(a) * r + Math.sin(a * 1.7) * lean * up * up - Math.cos(a * 1.7) * side * width,
          );
          rgb.push(light * (.8 + .37 * up), light, light * (.91 - .16 * up));
          return v.length / 3 - 1;
        };
      // Share the fold between triangles so the wind and brush shader only bends it once.
      const left = at(-1, 0), right = at(1, 0);
      if (short) index.push(left, right, at(0, 1));
      else {
        const midL = at(-.63, .53), midR = at(.63, .53);
        index.push(left, right, midR, left, midR, midL, midL, midR, at(0, 1));
      }
    }
    blade.setIndex(index);
    blade.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    blade.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    blade.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
    const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9, vertexColors: true });
    this.bend(mat, false);
    const m = new PlantBatch(blade, mat, TUFTS, true);
    m.receiveShadow = true;
    this.group.add(m);
    this.owned.push(blade, mat, m);
    return m;
  }

  /** Five petals and a heart, on nothing: the grass is the stem. */
  private flowers(): PlantBatch {
    const v: number[] = [0, 0, 0],
      rgb: number[] = [.55, .55, .55],
      index: number[] = [];
    for (let i = 0; i < 5; i++) {
      const a = i * 1.2566,
        at = (b: number, r: number, y: number, c = 1): number => {
          v.push(Math.cos(a + b) * r, y, Math.sin(a + b) * r);
          rgb.push(c, c, c);
          return v.length / 3 - 1;
        },
        left = at(-.6, .085, .03), right = at(.6, .085, .03),
        tipL = at(-.32, .125, .05), tipR = at(.32, .125, .05);
      // Keep a hard colour seam where the petal meets the darker heart.
      index.push(left, tipL, right, tipL, tipR, right, 0, at(-.6, .085, .03, .55), at(.6, .085, .03, .55));
    }
    const g = new THREE.BufferGeometry();
    g.setIndex(index);
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => +(i % 3 === 1)), 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
    const mat = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7, vertexColors: true }),
      m = new PlantBatch(g, mat, BUDS, true);
    this.bend(mat, true);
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
    drawIslet(kit);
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
    const dt = Math.min(0.1, Math.max(0, t - this.then)),
      went = Math.hypot(short(x - this.at.x), short(z - this.at.y)),
      wild = x * x + z * z > 700 * 700,
      // (as fast as this through open country, the grass goes by in a blur)
      fast = wild && went < 60 && went > 55 * dt && dt > 0,
      fog = (this.group.parent as THREE.Scene | null)?.fog;
    this.then = t;
    this.at.set(x, z);
    this.surface.update(t, x, z);
    this.water.position.set(x, SEA, z);
    this.marks.update(x, z, t);
    this.laying = this.refine(x, z, performance.now() + (wild ? 1.5 : 3));
    this.out.update(x, z, dt, fog instanceof THREE.Fog ? fog.far : 950);
    this.grown.value = Math.max(0, Math.min(1, this.grown.value + (fast ? -3 : 2) * dt));
    // Over the seam the lawn stays as it was sown, and is only drawn a world's width to the side.
    let gx = beside(x, this.grassAt.x),
      gz = beside(z, this.grassAt.y);
    if (Math.abs(gx) > SPAN * 8 || Math.abs(gz) > SPAN * 8) (gx = x), (gz = z), (this.unsown = true);
    this.grass.position.set(x - gx, 0, z - gz);
    this.blooms.position.copy(this.grass.position);
    this.grass.visible = this.grass.count > 0 && this.grown.value > 0;
    this.blooms.visible = this.blooms.count > 0 && this.grown.value > 0;
    if (fast && this.grown.value <= 0) return void (this.unsown = true);
    if (!this.unsown && Math.hypot(gx - this.grassAt.x, gz - this.grassAt.y) < 5) return;
    this.unsown = false;
    this.grassAt.set(gx, gz);
    // (out there it is sown over a few frames, by whoever has just come to a halt)
    const till = wild ? performance.now() + 1.6 : undefined;
    // what is a long way off is drawn simply
    for (const { mesh, near, far } of this.stands) {
      const { center, radius } = mesh.boundingSphere!;
      mesh.geometry = Math.hypot(center.x - x, center.z - z) - radius > 220 ? far : near;
    }
    this.cities.forEach((c, i) => {
      for (const o of c.children) if (o.name === SMALL) o.visible = Math.hypot(TOWNS[i].x - x, TOWNS[i].z - z) < TOWNS[i].r + 150;
    });
    for (const { mesh, at } of this.fill) {
      let live = 0;
      for (const m of at) if (Math.hypot(m.elements[12] - x, m.elements[14] - z) < 60 * Math.max(1, m.elements[5] / 1.35)) mesh.setMatrixAt(live++, m);
      mesh.commit(live);
    }
    const n = LAWN,
      o = this.dummy,
      cx = Math.round(gx / CELL),
      cz = Math.round(gz / CELL);
    let count = 0,
      buds = 0;
    for (let i = -n; i <= n; i++)
      for (let k = -ROWS[i + n]; k <= ROWS[i + n]; k++) {
        const is = this.sown(cx + i, cz + k, till);
        if (is === undefined) this.unsown = true;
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
    this.blooms.commit(buds);
    this.grass.commit(count);
  }

  dispose(): void {
    for (const o of this.owned) o.dispose();
    this.marks.dispose();
    this.group.removeFromParent();
  }
}
/** What the map's paper holds: so many pixels each way for `span` metres round the middle of the homeland. */
export interface MapSheet { canvas: HTMLCanvasElement; span: number; done: boolean; more: (till: number) => boolean }
/**
 * A painted map of the homeland, or, `span` = SPAN, of the whole world: that one meets itself at its edges, to be laid side by
 * side without end. It fills in row by row, as many as there is time for before `till` (performance.now) and one at least,
 * beginning with those just north of `z`.
 */
export function paintMap(size: number, span = mapSpan, z = 0): MapSheet {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!,
    ROWS = 16,
    img = g.createImageData(size, ROWS),
    col = new THREE.Color(),
    shoal = new THREE.Color(0x2f8296),
    step = span / size,
    // (the homeland's small sheet looks for its walls between its own pixels: rock is drawn by how steep it is)
    apiece = step > 1 && step < 2.5,
    at = (i: number) => ((i + 0.5) / size - 0.5) * span,
    // the ground of three rows, with a column more on each side: the others read their slopes off these
    line = (j: number, into: Float32Array = new Float32Array(size + 2)): Float32Array => {
      for (let i = -1; i <= size; i++) into[i + 1] = ground(at(i), at(j));
      return into;
    };
  const first = Math.max(0, Math.min(size - 1, Math.floor((z / span + 0.44) * size)));
  let painted = 0,
    up: Float32Array | null = null,
    mid: Float32Array,
    low: Float32Array;
  const row = (j: number, k: number): void => {
    if (!up) (up = line(j - 1)), (mid = line(j)), (low = line(j + 1));
    else [up, mid, low] = [mid, low, line(j + 1, up)];
    const z = at(j);
    for (let i = 0; i < size; i++) {
      const x = at(i),
        to = (k * size + i) * 4,
        y = mid[i + 1];
      if (y < SEA) col.setRGB(0.05, 0.2, 0.3).lerp(shoal, Math.max(0, 1 + (y - SEA) / 5));
      else {
        let nx, ny, nz;
        if (apiece) ({ nx, ny, nz } = steep(x, z));
        else {
          const dx = (mid[i + 2] - mid[i]) / (2 * step),
            dz = (low[i + 1] - up[i + 1]) / (2 * step);
          ny = 1 / Math.hypot(dx, 1, dz);
          nx = -dx * ny;
          nz = -dz * ny;
        }
        tint(x, z, y, ny, col);
        col.multiplyScalar(0.75 + 0.5 * Math.max(-0.5, nx * -0.6 + nz * -0.6));
      }
      col.convertLinearToSRGB();
      img.data[to] = col.r * 255;
      img.data[to + 1] = col.g * 255;
      img.data[to + 2] = col.b * 255;
      img.data[to + 3] = 255;
    }
  };
  const sheet: MapSheet = {
    canvas,
    span,
    done: false,
    /** False once it is all there. */
    more: (till) => {
      if (sheet.done) return false;
      let k = 0;
      const j0 = (first + painted) % size;
      if (!j0) up = null; // (round from the bottom row to the top)
      do row(j0 + k, k);
      while (++k < ROWS && j0 + k < size && painted + k < size && performance.now() < till);
      g.putImageData(img, 0, j0, 0, 0, size, k);
      painted += k;
      sheet.done = painted >= size;
      return true;
    },
  };
  return sheet;
}
export const mapSpan = WORLD_R * 2 + 20;
