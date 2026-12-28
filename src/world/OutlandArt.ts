import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HALF, SPAN, beside, wrap } from '../core/world/Globe';
import { SEA, ground } from '../core/world/Land';
import { HIGHWAYS, HIGHWAY_HALF, LANDING, LINKS, OUTLANDS, PLAINS, RING_R, highwayNear, outAt } from '../core/world/Outland';
import { gateAt, luck, passing, rowsAt } from '../core/world/Roadside';
import { waymarkNear } from '../core/world/Waymarks';
import { farTree, growTree } from '../render/Flora';

/**
 * The land past the homeland, drawn without end round whoever travels it.
 *
 * The whole world is cut into 28 × 28 squares: the eight each way in the middle are the homeland's own, just as WorldArt
 * lays them, so the two meet edge on edge. A coarse picture of all of it is made once and is always there; finer squares
 * take its place round the traveller, a few rows of points at a time, ahead of where they are going. Every square is drawn
 * at the image of it that lies nearest, so nothing happens at the seam.
 */
export const HOME_HALF = 660;
const IN = 8,
  OUT = 20,
  MANY = IN + OUT,
  IN_W = (HOME_HALF * 2) / IN,
  OUT_W = (SPAN - HOME_HALF * 2) / OUT;
/** Where square `i` of an axis begins, from the homeland's west (or north) edge right round to it again; and how wide it is. */
const from = (i: number): number => (i < IN ? -HOME_HALF + i * IN_W : HOME_HALF + (i - IN) * OUT_W);
const wide = (i: number): number => (i < IN ? IN_W : OUT_W);
const mod = (i: number, n: number): number => i - n * Math.floor(i / n);
const squareOf = (v: number): number => {
  const u = mod(v + HOME_HALF, SPAN);
  return u < HOME_HALF * 2 ? Math.min(IN - 1, Math.floor(u / IN_W)) : Math.min(MANY - 1, IN + Math.floor((u - HOME_HALF * 2) / OUT_W));
};

/** Points a side, how far out this fineness goes, and how many squares of it there may be. */
const FINE = { cells: 48, reach: 105, most: 30 },
  FAIR = { cells: 14, reach: 520, most: 104 },
  COARSE = 7;
/** Squares are kept a little longer than they are asked for, so that turning round on a border builds nothing. */
const LINGER = 70;
/** Milliseconds a frame for making squares; and for a traveller who has only just been set down here. */
const SPEND = 1.3,
  RUSH = 8;
/** The hem hangs this far down. */
const HEM = 6;

export type Tint = (x: number, z: number, y: number, ny: number, c: THREE.Color) => void;

// ── highways, as the ground's shader wants them ─────────────────────────
const LOOPS = HIGHWAYS.filter((h) => h.kind === 'x' || h.kind === 'z').map((h) => {
  const along = h.kind === 'x';
  return { along, at: Float64Array.from(h.points, (p) => p[along ? 1 : 0]), step: SPAN / (h.points.length - 1) };
});
type Loop = (typeof LOOPS)[number];
/** Where a loop's middle is, `v` along it. */
const middle = (l: Loop, v: number): number => {
  const u = (wrap(v) + HALF) / l.step,
    k = Math.min(l.at.length - 2, Math.floor(u));
  return l.at[k] + (l.at[k + 1] - l.at[k]) * (u - k);
};
/** Metres to the side of it, with a sign. */
const aside = (l: Loop, x: number, z: number): number => {
  const v = l.along ? x : z,
    k = Math.min(l.at.length - 2, Math.floor((wrap(v) + HALF) / l.step));
  return wrap((l.along ? z : x) - middle(l, v)) / Math.hypot(1, (l.at[k + 1] - l.at[k]) / l.step);
};
const NONE = 999;
/**
 * Which highways a square has, and how far to the side of each a point lies: along x or the shore, along z, and out over a
 * causeway. One of each sort at most, so that the distance runs straight all over the square and the road's edge stays
 * crisp in the largest triangles.
 */
export class Ways {
  private x: Loop | null = null;
  private z: Loop | null = null;
  private ring = false;
  private link: (typeof LINKS)[number] | null = null;
  /** `half`: from the middle of the square to its corner. */
  pick(mx: number, mz: number, half: number): void {
    const x = wrap(mx),
      z = wrap(mz),
      most = half + 24;
    this.x = this.z = this.link = null;
    let a = most,
      b = most;
    for (const l of LOOPS) {
      const d = Math.abs(aside(l, x, z));
      if (l.along && d < a) (a = d), (this.x = l);
      else if (!l.along && d < b) (b = d), (this.z = l);
    }
    this.ring = Math.abs(Math.hypot(x, z) - RING_R) < most;
    for (const l of LINKS) {
      const far = x * l.ux + z * l.uz;
      if (far > LANDING - most && far < l.end + most && Math.abs(x * l.uz - z * l.ux) < most) this.link = l;
    }
  }
  put(x: number, z: number, into: Float32Array, i: number): void {
    x = wrap(x);
    z = wrap(z);
    into[i] = this.ring ? Math.hypot(x, z) - RING_R : this.x ? aside(this.x, x, z) : NONE;
    into[i + 1] = this.z ? aside(this.z, x, z) : NONE;
    const l = this.link,
      side = l ? x * l.uz - z * l.ux : NONE;
    // (it ends in the middle of the road it comes to)
    into[i + 2] = l ? side + (side < 0 ? -4 : 4) * Math.max(0, x * l.ux + z * l.uz - l.end) : NONE;
  }
}

/** Keep the buffers at capacity, but upload only the plants in view. The renderer
 * clears updateRanges after each upload, so retain the two descriptors here. */
export class PlantBatch extends THREE.InstancedMesh {
  private readonly matrices = { start: 0, count: 0 };
  private readonly colours = { start: 0, count: 0 };

  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, capacity: number, coloured = false) {
    super(geometry, material, capacity);
    this.frustumCulled = false; // The contents move with the traveller.
    this.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (coloured) this.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(THREE.DynamicDrawUsage);
  }

  private upload(attribute: THREE.InstancedBufferAttribute, range: { start: number; count: number }): void {
    range.count = this.count * attribute.itemSize;
    // A previous update may still be waiting if we moved twice between draws.
    attribute.clearUpdateRanges();
    attribute.updateRanges.push(range);
    attribute.needsUpdate = true;
  }

  commit(count: number): void {
    this.count = count;
    this.visible = count > 0;
    if (!count) return;
    this.upload(this.instanceMatrix, this.matrices);
    if (this.instanceColor) this.upload(this.instanceColor, this.colours);
  }
}

// ── squares of ground ───────────────────────────────────────────────────
/** Which points make the triangles of a square of `cells`, its hem included, for `n` squares one after another. */
function weave(cells: number, n = 1): Uint16Array {
  const w = cells + 3,
    out = new Uint16Array((w - 1) * (w - 1) * 6 * n);
  let o = 0;
  for (let s = 0; s < n; s++)
    for (let k = 0; k < w - 1; k++)
      for (let i = 0; i < w - 1; i++) {
        const a = s * w * w + k * w + i,
          b = a + w;
        out.set([a, b, a + 1, b, b + 1, a + 1], o);
        o += 6;
      }
  return out;
}
class Cloth {
  readonly pos: Float32Array;
  readonly nor: Int16Array;
  readonly col: Uint16Array;
  readonly way: Float32Array;
  readonly g = new THREE.BufferGeometry();
  constructor(points: number) {
    const add = <A extends Float32Array | Int16Array | Uint16Array>(name: string, a: A, n: number): A => {
      this.g.setAttribute(name, new THREE.BufferAttribute(a, n, !(a instanceof Float32Array)));
      return a;
    };
    this.pos = add('position', new Float32Array(points * 3), 3);
    this.nor = add('normal', new Int16Array(points * 4), 4);
    this.col = add('color', new Uint16Array(points * 4).fill(65535), 4);
    this.way = add('way', new Float32Array(points * 3), 3);
  }
  fresh(): void {
    for (const name in this.g.attributes) (this.g.attributes[name] as THREE.BufferAttribute).needsUpdate = true;
  }
}
/** Lays one square, row by row, into a cloth from point `at` on. First the heights, with one more row all round; then all the rest. */
class Weaver {
  private high = new Float32Array((FINE.cells + 3) ** 2);
  private ways = new Ways();
  private c = new THREE.Color();
  private row = 0;
  private cloth!: Cloth;
  private at = 0;
  private cells = 0;
  private x0 = 0;
  private z0 = 0;
  private dx = 0;
  private dz = 0;
  low = 0;
  top = 0;
  constructor(private tint: Tint) {}
  begin(tile: number, cells: number, cloth: Cloth, at = 0): void {
    const i = tile % MANY,
      k = (tile / MANY) | 0;
    this.cloth = cloth;
    this.cells = cells;
    this.at = at;
    this.row = 0;
    this.x0 = from(i);
    this.z0 = from(k);
    this.dx = wide(i) / cells;
    this.dz = wide(k) / cells;
    this.low = Infinity;
    this.top = -Infinity;
    this.ways.pick(this.x0 + wide(i) / 2, this.z0 + wide(k) / 2, Math.hypot(wide(i), wide(k)) / 2);
  }
  /** One more row. True when that was the last. */
  step(): boolean {
    const { cells, high, dx, dz, x0, z0 } = this,
      w = cells + 3,
      row = this.row++;
    if (row < w) {
      for (let i = 0; i < w; i++) high[row * w + i] = ground(x0 + (i - 1) * dx, z0 + (row - 1) * dz);
      return false;
    }
    const { pos, nor, col, way } = this.cloth,
      k = row - w,
      kk = Math.max(1, Math.min(cells + 1, k)),
      z = z0 + (kk - 1) * dz;
    for (let i = 0; i < w; i++) {
      const ii = Math.max(1, Math.min(cells + 1, i)),
        x = x0 + (ii - 1) * dx,
        h = kk * w + ii,
        y = high[h],
        p = this.at + k * w + i,
        gx = (high[h - 1] - high[h + 1]) / (2 * dx),
        gz = (high[h - w] - high[h + w]) / (2 * dz),
        ny = 1 / Math.sqrt(gx * gx + gz * gz + 1);
      if (y < this.low) this.low = y;
      if (y > this.top) this.top = y;
      pos[p * 3] = x;
      pos[p * 3 + 1] = i !== ii || k !== kk ? y - HEM : y;
      pos[p * 3 + 2] = z;
      nor[p * 4] = gx * ny * 32767;
      nor[p * 4 + 1] = ny * 32767;
      nor[p * 4 + 2] = gz * ny * 32767;
      this.tint(wrap(x), wrap(z), y, ny, this.c);
      col[p * 4] = Math.min(1, this.c.r) * 65535;
      col[p * 4 + 1] = Math.min(1, this.c.g) * 65535;
      col[p * 4 + 2] = Math.min(1, this.c.b) * 65535;
      this.ways.put(x, z, way, p * 3);
    }
    return k === w - 1;
  }
}

interface Patch {
  mesh: THREE.Mesh;
  cloth: Cloth;
  /** Which square it shows, or -1; and whether it is all there. */
  tile: number;
  whole: boolean;
}
interface Block {
  x: number;
  z: number;
  /** The homeland draws itself, where it really stands. */
  home: boolean;
  mesh: THREE.Mesh;
  /** The same ground, uncut: for the far images of it. */
  uncut: THREE.BufferGeometry;
  index: THREE.BufferAttribute;
  tiles: number[];
  stale: boolean;
}

// ── what stands on it ───────────────────────────────────────────────────
const BROAD = 0,
  PINE = 1,
  PALM = 2,
  ROCK = 3,
  TUSSOCK = 4,
  POST = 5,
  BANNER = 6,
  TOWER = 7,
  GATE = 8;
/** How far off each sort is still drawn, and where trees change to their simpler selves. */
const SEEN = [430, 430, 430, 230, 120, 330, 300, 430, 430],
  CLOSE = 62,
  MIDDLE = 180;
/** Numbers kept for each plant: x, y, z, kind, size, height, sin and cos of its turn, r, g, b. */
const NUMBERS = 11,
  /** Throws of the dice along each side of a square, and room for the roadside. */
  THROWS = 12,
  PER = THROWS * THROWS + 100;
/** How far a marker stone stands from the middle of the road, and an avenue's trees. */
const VERGE = HIGHWAY_HALF + 1.6,
  AVENUE = HIGHWAY_HALF + 8,
  /** Banners and standing stones: near enough to rush past, far enough from the tarmac. */
  CLOSE_BY = HIGHWAY_HALF + 4.4;
/** How bright the bands on the marker stones shine back, 0–1: OutlandLife sets it with the dark. */
export const roadGlow = { value: 0 };
interface Bed {
  tile: number;
  n: number;
  whole: boolean;
  data: Float32Array;
}
const T = (2 * Math.PI) / SPAN;
/** For each country of the outland, the plains last: how stony it is, how many tussocks, and its stone. */
const STONY = [0.05, 0.12, 0.05, 0.06, 0.2, 0.008, 0.04, 0.16, 0.06, 0.05],
  BUSHY = [0.07, 0.05, 0.2, 0.32, 0.06, 0.03, 0.36, 0.14, 0.42, 0.3],
  STONE = [0xb8734a, 0x98a2ac, 0x7a7a6e, 0x8d8a7c, 0x4c4648, 0xc9c0ae, 0x938c7e, 0xa85f40, 0xa5906a, 0x8a8372],
  BLOSSOM = OUTLANDS.findIndex((c) => c.name === 'The flower sea'),
  COLD = OUTLANDS.findIndex((c) => c.terrain === 'snow');
const WHITE = new THREE.Color(1, 1, 1);
/** What a road is lined with where it passes each country, the plains last: the trees of its avenues and their two colours (or none),
 * its banners' two colours (or none), and, of every ten steps, how many have a standing stone; how tall, and of what colour. */
interface Lining {
  tree: [kind: number, a: number, b: number, size: number, tall: number] | null;
  cloth: [number, number] | null;
  stones: [often: number, tall: number, hue: number] | null;
}
const LINING: Lining[] = [
  { tree: [PALM, 0x7a9a48, 0x96a04c, 1, 1.35], cloth: [0xf0a020, 0xc03028], stones: null },
  { tree: [PINE, 0x5d8577, 0x7a9a8c, 0.95, 1.3], cloth: [0xc83a2e, 0xf2eee0], stones: [2, 1.5, 0x98a2ac] },
  { tree: [PINE, 0x3c6a46, 0x56804a, 1.25, 1.35], cloth: null, stones: [1.5, 1.2, 0x7a7a6e] },
  { tree: [BROAD, 0x7c9c44, 0x94ac58, 0.85, 1.3], cloth: [0xf4f0e4, 0x4a7ab0], stones: null },
  { tree: null, cloth: null, stones: [5, 2.6, 0x3e383a] },
  { tree: null, cloth: [0xe8462e, 0xf0a020], stones: [4, 0.95, 0xf0ebe0] },
  { tree: [BROAD, 0xef9fbe, 0xf6d4e2, 0.9, 1.35], cloth: [0xf2c83a, 0xd84a7a], stones: null },
  { tree: null, cloth: [0xe8a030, 0x9a3a2a], stones: [4, 2.1, 0xb06a44] },
  { tree: [BROAD, 0xd0a03a, 0xc47c2e, 0.9, 1.4], cloth: [0xe86a28, 0xf2d060], stones: null },
  { tree: [BROAD, 0x5f8a3c, 0x799638, 0.86, 1.5], cloth: null, stones: null },
];

export class OutlandArt {
  readonly group = new THREE.Group();
  private owned: { dispose(): void }[] = [];
  private blocks: Block[] = [];
  /** More images of the coarse blocks, for the far side of a wide view. */
  private echoes: THREE.Mesh[] = [];
  private pools: { patches: Patch[]; of: Int16Array; cells: number; reach: number }[] = [];
  private weaver: Weaver;
  private job: Patch | null = null;
  private beds: Bed[] = [];
  private bedOf = new Int16Array(MANY * MANY).fill(-1);
  private digging: Bed | null = null;
  private dug = 0;
  private batches: { near: PlantBatch[]; mid: PlantBatch | null; far: PlantBatch }[] = [];
  private counts = new Int32Array(27);
  private breeze = { value: 0 };
  /** Trees are only drawn as far as the haze lets them be seen: past that they would stand white against the painted hills. */
  private haze = 1e9;
  private x = 1e9;
  private z = 0;
  private planX = 1e9;
  private planZ = 0;
  private sowX = 1e9;
  private sowZ = 0;
  private vx = 0;
  private vz = 0;
  private dirty = true;
  private sownDirty = true;
  /** The longest this has taken in one frame, in ms, and how many squares and beds it has made: for the tests. */
  readonly spent = { worst: 0, last: 0, squares: 0, beds: 0, made: 0 };

  constructor(earth: THREE.Material, tint: Tint, bark: THREE.Material, leaves: THREE.Material) {
    const t0 = performance.now();
    this.weaver = new Weaver(tint);
    this.coarse(earth);
    for (const { cells, reach, most } of [FINE, FAIR]) {
      const index = new THREE.BufferAttribute(weave(cells), 1),
        patches: Patch[] = [];
      for (let n = 0; n < most; n++) {
        const cloth = new Cloth((cells + 3) ** 2);
        cloth.g.setIndex(index);
        cloth.g.boundingSphere = new THREE.Sphere();
        const mesh = this.sheet(cloth.g, earth);
        this.owned.push(cloth.g);
        patches.push({ mesh, cloth, tile: -1, whole: false });
      }
      this.pools.push({ patches, of: new Int16Array(MANY * MANY).fill(-1), cells, reach });
    }
    for (let n = 0; n < 56; n++) this.beds.push({ tile: -1, n: 0, whole: false, data: new Float32Array(PER * NUMBERS) });
    this.plants(bark, leaves);
    this.spent.made = performance.now() - t0;
  }
  private sheet(g: THREE.BufferGeometry, earth: THREE.Material): THREE.Mesh {
    const m = new THREE.Mesh(g, earth);
    m.receiveShadow = true;
    m.visible = false;
    this.group.add(m);
    return m;
  }

  /** The whole world once over, in blocks of 4 × 4 squares. */
  private coarse(earth: THREE.Material): void {
    const w = COARSE + 3,
      each = 4,
      whole = new THREE.BufferAttribute(weave(COARSE, each * each), 1);
    for (let bk = 0; bk < MANY / each; bk++)
      for (let bi = 0; bi < MANY / each; bi++) {
        const cloth = new Cloth(w * w * each * each),
          tiles: number[] = [];
        let low = Infinity,
          top = -Infinity;
        for (let k = 0; k < each; k++)
          for (let i = 0; i < each; i++) {
            const tile = (bk * each + k) * MANY + bi * each + i;
            this.weaver.begin(tile, COARSE, cloth, tiles.length * w * w);
            while (!this.weaver.step());
            tiles.push(tile);
            low = Math.min(low, this.weaver.low);
            top = Math.max(top, this.weaver.top);
          }
        const sx = wide(bi * each) * each,
          sz = wide(bk * each) * each,
          x = from(bi * each) + sx / 2,
          z = from(bk * each) + sz / 2,
          index = new THREE.BufferAttribute((whole.array as Uint16Array).slice(), 1),
          uncut = new THREE.BufferGeometry();
        for (const name in cloth.g.attributes) uncut.setAttribute(name, cloth.g.attributes[name]);
        uncut.setIndex(whole);
        cloth.g.setIndex(index);
        cloth.g.boundingSphere = uncut.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, (low + top) / 2, z), Math.hypot(sx, sz, top - low + HEM * 2) / 2);
        this.owned.push(cloth.g, uncut);
        this.blocks.push({ x, z, home: bi * each < IN && bk * each < IN, mesh: this.sheet(cloth.g, earth), uncut, index, tiles, stale: true });
      }
    for (let i = 0; i < 40; i++) this.echoes.push(this.sheet(this.blocks[0].uncut, earth));
  }

  // ── every frame ───────────────────────────────────────────────────────
  /** `far`: where the haze has swallowed everything. */
  update(x: number, z: number, dt: number, far: number): void {
    const t0 = performance.now(),
      sx = x - this.x,
      sz = z - this.z,
      dx = wrap(sx),
      dz = wrap(sz),
      set = Math.hypot(dx, dz) > 60 || this.x === 1e9,
      round = !set && (Math.abs(sx) > HALF || Math.abs(sz) > HALF);
    this.x = x;
    this.z = z;
    this.breeze.value = (this.breeze.value + dt) % 1000;
    if (Math.abs(far - this.haze) > 25) (this.haze = far), (this.sownDirty = true);
    if (set) this.vx = this.vz = 0;
    else if (dt > 0) {
      const k = Math.min(1, dt * 6);
      this.vx += (dx / dt - this.vx) * k;
      this.vz += (dz / dt - this.vz) * k;
    }
    if (set || round || Math.hypot(wrap(x - this.planX), wrap(z - this.planZ)) > 8) (this.planX = x), (this.planZ = z), (this.dirty = true);
    // (set down in open country, with only the coarse picture under one's feet: be quick)
    const here = squareOf(z) * MANY + squareOf(x),
      bare = !this.home(here) && !this.shown(0, here),
      until = t0 + (bare && set ? RUSH * 4 : bare ? RUSH : SPEND);
    if (this.job || this.dirty || bare)
      do {
        if (!this.job && !this.next()) break;
        if (this.weaver.step()) this.finish();
      } while (performance.now() < until);
    while (performance.now() < until && this.sow());
    if (this.dirty) this.place(far);
    if (round || set || this.sownDirty || Math.hypot(wrap(x - this.sowX), wrap(z - this.sowZ)) > 14) this.stand();
    this.spent.last = performance.now() - t0;
    if (!set) this.spent.worst = Math.max(this.spent.worst, this.spent.last);
  }
  private home(tile: number): boolean {
    return tile % MANY < IN && tile < IN * MANY;
  }
  /** Is this square there in this fineness? */
  private shown(level: number, tile: number): boolean {
    const p = this.pools[level].of[tile];
    return p >= 0 && this.pools[level].patches[p].whole;
  }
  /** Metres from the traveller to a square, or from where they will be shortly, whichever is less. */
  private off(tile: number): number {
    const i = tile % MANY,
      k = (tile / MANY) | 0,
      hx = wide(i) / 2,
      hz = wide(k) / 2,
      ax = wrap(from(i) + hx - this.x),
      az = wrap(from(k) + hz - this.z),
      near = Math.hypot(Math.max(0, Math.abs(ax) - hx), Math.max(0, Math.abs(az) - hz)),
      // (a little over a second ahead)
      lx = this.vx * 1.3,
      lz = this.vz * 1.3;
    if (Math.abs(lx) + Math.abs(lz) < 12) return near;
    return Math.min(near, Math.hypot(Math.max(0, Math.abs(wrap(ax - lx)) - hx), Math.max(0, Math.abs(wrap(az - lz)) - hz)) + 1);
  }
  private best = -1;
  private bestOff = 0;
  /** Finds the nearest square within `reach` that `of` has nothing for yet. */
  private wanted(of: Int16Array, reach: number): boolean {
    const i0 = squareOf(this.x),
      k0 = squareOf(this.z),
      n = Math.ceil((reach + 300) / IN_W);
    this.best = -1;
    this.bestOff = reach;
    for (let k = -n; k <= n; k++)
      for (let i = -n; i <= n; i++) {
        const tile = mod(k0 + k, MANY) * MANY + mod(i0 + i, MANY);
        if (of[tile] >= 0 || this.home(tile)) continue;
        const d = this.off(tile);
        if (d < this.bestOff) (this.bestOff = d), (this.best = tile);
      }
    return this.best >= 0;
  }
  /** One that is free, or the one furthest behind; -1 when all are still wanted. */
  private spare(all: { tile: number }[], reach: number): number {
    let free = -1,
      worst = reach + 1;
    for (let n = 0; n < all.length; n++) {
      const d = all[n].tile < 0 ? Infinity : this.off(all[n].tile);
      if (d > worst) (worst = d), (free = n);
    }
    return free;
  }
  /** Takes up the square that is wanted most: a fair one close by, then fine ones, then the rest. False when all are there. */
  private next(): boolean {
    for (let turn = 0; turn < 3; turn++) {
      const level = turn === 1 ? 0 : 1,
        pool = this.pools[level];
      if (!this.wanted(pool.of, turn ? pool.reach : 260)) continue;
      const free = this.spare(pool.patches, pool.reach);
      if (free < 0) continue;
      const p = pool.patches[free];
      this.drop(level, p);
      p.tile = this.best;
      pool.of[this.best] = free;
      this.job = p;
      this.weaver.begin(p.tile, pool.cells, p.cloth);
      return true;
    }
    return false;
  }
  private drop(level: number, p: Patch): void {
    if (p.tile < 0) return;
    this.pools[level].of[p.tile] = -1;
    this.blockOf(p.tile).stale = true;
    p.tile = -1;
    p.whole = p.mesh.visible = false;
    this.dirty = true;
  }
  private blockOf(tile: number): Block {
    return this.blocks[((tile / MANY / 4) | 0) * (MANY / 4) + (((tile % MANY) / 4) | 0)];
  }
  private finish(): void {
    const p = this.job!,
      i = p.tile % MANY,
      k = (p.tile / MANY) | 0,
      { low, top } = this.weaver,
      s = p.cloth.g.boundingSphere!;
    s.center.set(from(i) + wide(i) / 2, (low + top) / 2, from(k) + wide(k) / 2);
    s.radius = Math.hypot(wide(i), wide(k), top - low + HEM * 2) / 2;
    p.cloth.fresh();
    p.whole = true;
    this.job = null;
    this.spent.squares++;
    this.blockOf(p.tile).stale = true;
    this.dirty = true;
  }

  /** Every square to its nearest image; what has a finer one is not drawn; what is far behind is given up. */
  private place(far: number): void {
    for (let level = 0; level < 2; level++) {
      const pool = this.pools[level];
      for (const p of pool.patches) {
        if (p.tile < 0) continue;
        if (p !== this.job && this.off(p.tile) > pool.reach + LINGER) {
          this.drop(level, p);
          continue;
        }
        const i = p.tile % MANY,
          k = (p.tile / MANY) | 0,
          mx = from(i) + wide(i) / 2,
          mz = from(k) + wide(k) / 2;
        p.mesh.position.set(Math.round((beside(mx, this.x) - mx) / SPAN) * SPAN, 0, Math.round((beside(mz, this.z) - mz) / SPAN) * SPAN);
      }
    }
    for (let level = 0; level < 2; level++) for (const p of this.pools[level].patches) p.mesh.visible = p.whole && (!level || !this.shown(0, p.tile));
    let echo = 0;
    const view = far * 1.45;
    for (const b of this.blocks) {
      const bx = Math.round((beside(b.x, this.x) - b.x) / SPAN) * SPAN,
        bz = Math.round((beside(b.z, this.z) - b.z) / SPAN) * SPAN,
        r = b.uncut.boundingSphere!.radius;
      if (b.stale) this.cut(b);
      b.mesh.position.set(bx, 0, bz);
      b.mesh.visible = !b.home && b.mesh.geometry.drawRange.count > 0 && Math.hypot(b.x + bx - this.x, b.z + bz - this.z) - r < view;
      // (only a view from very high up reaches round to a second image)
      if (view > HALF - 700)
        for (let q = -1; q <= 1; q++)
          for (let p = -1; p <= 1; p++) {
            if ((!p && !q) || echo >= this.echoes.length || Math.hypot(b.x + bx + p * SPAN - this.x, b.z + bz + q * SPAN - this.z) - r > view) continue;
            const m = this.echoes[echo++];
            m.geometry = b.uncut;
            m.position.set(bx + p * SPAN, 0, bz + q * SPAN);
            m.visible = true;
          }
    }
    for (; echo < this.echoes.length; echo++) this.echoes[echo].visible = false;
    this.dirty = false;
  }
  /** Leaves the squares out of a coarse block that are drawn better by now. */
  private cut(b: Block): void {
    b.stale = false;
    const all = b.uncut.index!.array as Uint16Array,
      left = b.index.array as Uint16Array,
      each = all.length / b.tiles.length;
    let n = 0;
    for (let i = 0; i < b.tiles.length; i++) {
      if (this.shown(0, b.tiles[i]) || this.shown(1, b.tiles[i])) continue;
      for (let k = i * each; k < (i + 1) * each; k++) left[n++] = all[k];
    }
    b.mesh.geometry.setDrawRange(0, n);
    b.index.needsUpdate = true;
  }

  // ── plants, stones and posts ──────────────────────────────────────────
  private plants(bark: THREE.Material, leaves: THREE.Material): void {
    const all = (g: THREE.BufferGeometry, m: THREE.Material, most: number, casts: boolean, coloured = true): PlantBatch => {
      const b = new PlantBatch(g, m, most, coloured);
      b.castShadow = b.receiveShadow = casts;
      b.commit(0);
      this.group.add(b);
      this.owned.push(g, b);
      return b;
    };
    // (grown in pale leaf, and given their colour one by one)
    for (const [kind, seed, high] of [['broad', 9, 7], ['pine', 5, 7], ['palm', 4, 5.5]] as const) {
      const full = growTree(kind, seed, high, 0xe6e6da, 0x4a3426, kind === 'palm' ? 0.24 : 0.5, kind === 'palm' ? 1.7 : 1.3),
        less = farTree(full),
        plain = mergeGeometries([less.bark.toNonIndexed(), less.leaves.toNonIndexed()])!,
        far = blob(kind, full.height);
      less.bark.dispose();
      less.leaves.dispose();
      this.batches.push({ near: [all(full.bark, bark, 120, true, false), all(full.leaves, leaves, 120, true)], mid: all(plain, leaves, 700, false), far: all(far, leaves, 2600, false) });
    }
    const stone = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 });
    this.owned.push(stone);
    this.batches.push({ near: [], mid: null, far: all(boulder(), stone, 900, true) });
    this.batches.push({ near: [], mid: null, far: all(tussock(), leaves, 900, false) });
    const marker = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 }),
      cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
      { breeze } = this;
    // (the band is the one thing on it that is strongly coloured, and in the dark it shines back)
    marker.onBeforeCompile = (sh) => {
      sh.uniforms.uGlow = roadGlow;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uGlow*smoothstep(.25,.6,vColor.r-vColor.b)*vec3(2.6,1.,.22);');
    };
    marker.customProgramCacheKey = () => 'marker-stone';
    cloth.onBeforeCompile = (sh) => {
      sh.uniforms.uBreeze = breeze;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uBreeze; attribute float loose;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float w=uBreeze*5.2+instanceMatrix[3].x*.7+instanceMatrix[3].z*.9; transformed.z+=loose*(.26*sin(w-position.x*3.6-position.y*.8)+.12*sin(w*1.7-position.x*6.)); transformed.y+=loose*.08*sin(w*.8-position.x*2.); }');
    };
    cloth.customProgramCacheKey = () => 'road-banner';
    this.owned.push(marker, cloth);
    this.batches.push({ near: [], mid: null, far: all(post(), marker, 400, false) });
    this.batches.push({ near: [], mid: null, far: all(banner(), cloth, 160, true) });
    this.batches.push({ near: [], mid: null, far: all(tower(), stone, 24, true) });
    this.batches.push({ near: [], mid: null, far: all(gate(), stone, 8, true) });
  }

  /** One more row of throws for the bed that is wanted most. False when all are dug. */
  private sow(): boolean {
    if (!this.digging) {
      if (!this.wanted(this.bedOf, SEEN[0])) return false;
      const free = this.spare(this.beds, SEEN[0]);
      if (free < 0) return false;
      const b = (this.digging = this.beds[free]);
      if (b.tile >= 0) this.bedOf[b.tile] = -1;
      this.bedOf[(b.tile = this.best)] = free;
      b.n = 0;
      b.whole = false;
      this.dug = 0;
    }
    const b = this.digging;
    if (this.dug < THROWS) this.scatter(b, this.dug++);
    else {
      this.roadside(b);
      b.whole = true;
      this.digging = null;
      this.sownDirty = true;
      this.spent.beds++;
    }
    return true;
  }
  private hue = new THREE.Color();
  private other = new THREE.Color();
  private put(b: Bed, x: number, y: number, z: number, kind: number, size: number, tall: number, turn: number, hue: THREE.Color): void {
    if (b.n >= PER) return;
    const d = b.data,
      o = b.n++ * NUMBERS;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = z;
    d[o + 3] = kind;
    d[o + 4] = size;
    d[o + 5] = size * tall;
    d[o + 6] = Math.sin(turn);
    d[o + 7] = Math.cos(turn);
    d[o + 8] = hue.r;
    d[o + 9] = hue.g;
    d[o + 10] = hue.b;
  }
  private scatter(b: Bed, row: number): void {
    const i = b.tile % MANY,
      k = (b.tile / MANY) | 0;
    for (let c = 0; c < THROWS; c++) {
      const id = (b.tile * THROWS + row) * THROWS + c + 1,
        a1 = luck(id * 3),
        a2 = luck(id * 3 + 1),
        pick = luck(id * 3 + 2),
        turn = (pick * 977) % 6.28,
        x = from(i) + ((c + a1) / THROWS) * wide(i),
        z = from(k) + ((row + a2) / THROWS) * wide(k),
        wx = wrap(x),
        wz = wrap(z),
        { land, much } = outAt(x, z),
        own = land && much > 0.25 + 0.5 * a1 ? land : null,
        at = own ? OUTLANDS.indexOf(own as (typeof OUTLANDS)[number]) : OUTLANDS.length,
        // woods in clumps, with open ground between
        clump = Math.sin(wx * T * 31 + 2) * Math.cos(wz * T * 28) + 0.35 * Math.sin(wx * T * 84 + wz * T * 69),
        thick = own ? own.wood : PLAINS.wood;
      let kind = -1;
      if (pick < 0.62 * thick * (clump > 0.1 ? 1 : 0.22) + (thick > 0 ? 0.012 : 0)) kind = BROAD;
      else if (pick < 0.7 && pick > 0.7 - STONY[at]) kind = ROCK;
      else if (pick > 1 - BUSHY[at]) kind = TUSSOCK;
      if (kind < 0 || Math.hypot(wx, wz) < 760 || highwayNear(x, z) < HIGHWAY_HALF + 5.5 || waymarkNear(x, z, 5)) continue;
      const y = ground(x, z);
      if (y < SEA + 1.1 || Math.abs(ground(x + 1.5, z) - y) + Math.abs(ground(x, z + 1.5) - y) > (kind === ROCK ? 1.6 : 0.85)) continue;
      const h = this.hue;
      if (kind === BROAD) {
        const pine = own?.tree?.[0] === 'pine';
        // (palms by the water, wherever it is warm)
        kind = pine ? PINE : y < SEA + 4 ? PALM : BROAD;
        h.setHex(kind === PALM ? 0x6f9a42 : pine ? (at === COLD ? 0x5d8577 : 0x416f49) : at === BLOSSOM ? (a2 < 0.5 ? 0xef9fbe : 0xf3cfdc) : a2 < 0.4 ? 0x6f9440 : a2 < 0.8 ? 0x8a9c3e : 0xc08a35).multiplyScalar(0.85 + 0.3 * a1);
        this.put(b, x, y - 0.1, z, kind, (0.85 + 0.7 * a2) * (own?.tree ? own.tree[1] / 8 : 1), 0.95 + 0.2 * a1, turn, h);
      } else if (kind === ROCK) {
        h.setHex(STONE[at]).multiplyScalar(0.75 + 0.4 * a1);
        this.put(b, x, y - 0.12, z, kind, 0.35 + 1.1 * a2 * a2, 0.6 + 0.5 * a1, turn, h);
      } else {
        const { grass, tall } = own ?? PLAINS;
        h.setHex(grass[0]).lerp(this.other.setHex(grass[1]), a2).multiplyScalar(0.8 + 0.25 * a1);
        this.put(b, x, y - 0.1, z, kind, 0.7 + 0.8 * a2, 0.7 + 0.25 * tall, turn, h);
      }
    }
  }
  /** Something beside a highway, if it falls in this square: at least `clear` metres from the middle of every road. */
  private verge(b: Bed, x: number, z: number, kind: number, clear: number, size: number, tall: number, turn: number, hue: THREE.Color, down = 0.08): void {
    const i = b.tile % MANY,
      k = (b.tile / MANY) | 0;
    // (into this square's own numbers)
    x = from(i) + mod(x - from(i), SPAN);
    z = from(k) + mod(z - from(k), SPAN);
    if (x >= from(i) + wide(i) || z >= from(k) + wide(k) || highwayNear(x, z) < clear - 1) return;
    const y = ground(x, z);
    if (y < SEA + 1 || (kind !== POST && kind !== GATE && waymarkNear(x, z, 4))) return;
    this.put(b, x, y - down, z, kind, size, tall, turn, hue);
  }
  /** Marker stones along every highway, and whatever each country lines its roads with: they are what one's speed is read from. */
  private roadside(b: Bed): void {
    const i = b.tile % MANY,
      k = (b.tile / MANY) | 0,
      x0 = from(i),
      z0 = from(k),
      mx = wrap(x0 + wide(i) / 2),
      mz = wrap(z0 + wide(k) / 2),
      h = this.hue;
    LOOPS.forEach((l, no) => {
      if (Math.abs(aside(l, mx, mz)) > OUT_W * 0.5 + 40) return;
      const v0 = l.along ? x0 : z0,
        v1 = v0 + wide(l.along ? i : k),
        spot = (v: number, off: number, kind: number, clear: number, size: number, tall: number, turn: number, hue: THREE.Color, down?: number): void =>
          l.along ? this.verge(b, v, middle(l, v) + off, kind, clear, size, tall, turn, hue, down) : this.verge(b, middle(l, v) + off, v, kind, clear, size, tall, turn, hue, down);
      // every 24 m, 200 round the world
      for (let n = Math.ceil(v0 / 24); n * 24 < v1; n++) {
        const v = wrap(n * 24),
          m = middle(l, v),
          land = passing(l.along ? v : m, l.along ? m : v),
          { tree, cloth, stones } = LINING[land],
          rows = rowsAt(no, v),
          step = no * 1000 + mod(n, 200) * 2,
          // (a cloth streams out along the road, and a gate stands across it)
          way = Math.atan2(middle(l, v + 4) - middle(l, v - 4), 8),
          turn = l.along ? -way : way - Math.PI / 2;
        for (const side of [-1, 1]) {
          const a = luck((step + side) * 7 + 5),
            c = luck((step + side) * 7 + 6);
          spot(v, side * VERGE, POST, VERGE, 1, 1, 0, WHITE, 0.05);
          if (rows && tree) spot(v, side * AVENUE, tree[0], AVENUE, tree[3] * (0.93 + 0.14 * a), tree[4], a * 6.28, h.setHex(tree[1]).lerp(this.other.setHex(tree[2]), c), 0.1);
          // banners in runs of 240 m, two colours in turn
          else if (cloth && luck(no * 90 + Math.floor((v + HALF) / 240) + 400) < 0.62) spot(v + 6, side * CLOSE_BY, BANNER, CLOSE_BY, 0.95 + 0.12 * a, 1, turn + (a - 0.5) * 0.3, h.setHex(cloth[mod(n, 2)]), 0.1);
          if (stones && a * 10 < stones[0]) spot(v + 12 + 8 * (c - 0.5), side * (CLOSE_BY + 1.2 + 4 * c), ROCK, CLOSE_BY, 0.7 + 0.6 * c, stones[1] * (0.7 + 0.6 * luck((step + side) * 7 + 7)), c * 6.28, h.setHex(stones[2]).multiplyScalar(0.85 + 0.3 * a), 0.2);
        }
        // a tower to count the way by, every 480 m, now on one side and now on the other
        if (mod(n, 20) === 3) spot(v, (mod(n, 40) < 20 ? 1 : -1) * (HIGHWAY_HALF + 7), TOWER, HIGHWAY_HALF + 7, 1, 1, turn, h.setHex(0xc9b795).lerp(this.other.setHex(STONE[land]), 0.3));
        if (gateAt(no, mod(n, 200), l.along ? v : m, l.along ? m : v)) spot(v, 0, GATE, -1, 1, 1, turn, h.setHex(0xb58a5e).lerp(this.other.setHex(STONE[land]), 0.25), 0.5);
      }
    });
    if (Math.abs(Math.hypot(mx, mz) - RING_R) < 140)
      for (let n = 0; n < 230; n++) {
        const a = (n / 230) * Math.PI * 2,
          x = Math.cos(a),
          z = Math.sin(a);
        for (const r of [RING_R - VERGE, RING_R + VERGE]) this.verge(b, x * r, z * r, POST, VERGE, 1, 1, 0, WHITE, 0.05);
        // (palms along the shore, in stretches)
        if (n % 2 && luck(Math.floor(n / 23) + 2100) < 0.6) for (const s of [-1, 1]) this.verge(b, x * (RING_R + s * AVENUE), z * (RING_R + s * AVENUE), PALM, AVENUE, 0.95 + 0.2 * luck(n * 3 + s), 1.3, n, h.setHex(luck(n + 900) < 0.5 ? 0x6f9a42 : 0x86a04a), 0.1);
      }
    for (const l of LINKS) {
      const far = mx * l.ux + mz * l.uz,
        turn = Math.atan2(-l.uz, l.ux);
      if (Math.abs(mx * l.uz - mz * l.ux) > 140) continue;
      for (let r = Math.max(LANDING + 24, Math.ceil((far - 140) / 24) * 24); r < Math.min(l.end - 12, far + 140); r += 24)
        for (const s of [-1, 1]) {
          this.verge(b, l.ux * r + s * VERGE * l.uz, l.uz * r - s * VERGE * l.ux, POST, VERGE, 1, 1, 0, WHITE, 0.05);
          // (banners over the water: whoever goes out goes out in style)
          if (r < 860) this.verge(b, l.ux * (r + 8) + s * CLOSE_BY * l.uz, l.uz * (r + 8) - s * CLOSE_BY * l.ux, BANNER, CLOSE_BY, 1, 1, turn, h.setHex((r / 24) % 2 ? 0xe8842a : 0xf2e8cc), 0.1);
        }
    }
  }

  /** Stands everything in reach where it belongs, near ones in full, far ones as little more than their outline. */
  private stand(): void {
    this.sownDirty = false;
    this.sowX = this.x;
    this.sowZ = this.z;
    const n = this.counts.fill(0),
      { x, z } = this;
    for (const b of this.beds) {
      if (b.tile < 0 || !b.whole || this.off(b.tile) > SEEN[0]) continue;
      const i = b.tile % MANY,
        k = (b.tile / MANY) | 0,
        mx = from(i) + wide(i) / 2,
        mz = from(k) + wide(k) / 2,
        ox = Math.round((beside(mx, x) - mx) / SPAN) * SPAN,
        oz = Math.round((beside(mz, z) - mz) / SPAN) * SPAN,
        d = b.data;
      for (let o = 0; o < b.n * NUMBERS; o += NUMBERS) {
        const px = d[o] + ox,
          pz = d[o + 2] + oz,
          kind = d[o + 3],
          far = Math.hypot(px - x, pz - z),
          // (what the haze has all but swallowed is left out)
          seen = Math.min(SEEN[kind], this.haze * 0.8);
        if (far > seen) continue;
        // (they grow up out of the ground at the edge, so that none pops in)
        const up = Math.min(1, ((seen - far) / seen) * 6),
          on = this.batches[kind],
          lod = kind > PALM ? 2 : far < CLOSE ? 0 : far < MIDDLE ? 1 : 2,
          slot = kind * 3 + lod;
        if (lod === 0) for (const m of on.near) this.set(m, n[slot], d, o, px, pz, up);
        else this.set(lod === 1 ? on.mid! : on.far, n[slot], d, o, px, pz, up);
        n[slot]++;
      }
    }
    for (let kind = 0; kind < this.batches.length; kind++) {
      const b = this.batches[kind];
      for (const m of b.near) m.commit(Math.min(n[kind * 3], m.instanceMatrix.count));
      b.mid?.commit(Math.min(n[kind * 3 + 1], b.mid.instanceMatrix.count));
      b.far.commit(Math.min(n[kind * 3 + 2], b.far.instanceMatrix.count));
    }
  }
  private set(m: PlantBatch, i: number, d: Float32Array, o: number, x: number, z: number, up: number): void {
    if (i >= m.instanceMatrix.count) return;
    const e = m.instanceMatrix.array as Float32Array,
      p = i * 16,
      s = d[o + 4] * up,
      sin = d[o + 6] * s,
      cos = d[o + 7] * s;
    e[p] = cos;
    e[p + 1] = 0;
    e[p + 2] = -sin;
    e[p + 3] = 0;
    e[p + 4] = 0;
    e[p + 5] = d[o + 5] * up;
    e[p + 6] = 0;
    e[p + 7] = 0;
    e[p + 8] = sin;
    e[p + 9] = 0;
    e[p + 10] = cos;
    e[p + 11] = 0;
    e[p + 12] = x;
    e[p + 13] = d[o + 1];
    e[p + 14] = z;
    e[p + 15] = 1;
    const c = m.instanceColor?.array;
    if (c) (c[i * 3] = d[o + 8]), (c[i * 3 + 1] = d[o + 9]), (c[i * 3 + 2] = d[o + 10]);
  }

  dispose(): void {
    for (const o of this.owned) o.dispose();
    this.group.removeFromParent();
  }
}

/** Vertex colours by height, for the simplest shapes. */
function shade(from: THREE.BufferGeometry, hue: (y: number) => THREE.Color): THREE.BufferGeometry {
  const g = from.index ? from.toNonIndexed() : from,
    p = g.attributes.position,
    c = new Float32Array(p.count * 3);
  g.deleteAttribute('uv');
  for (let i = 0; i < p.count; i++) hue(p.getY(i)).toArray(c, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
/** A tree a long way off: a trunk and a rounded, or pointed, mass of leaf. */
function blob(kind: 'broad' | 'pine' | 'palm', high: number): THREE.BufferGeometry {
  const c = new THREE.Color(),
    leaf = (lo: number, hi: number) => (y: number) => c.setScalar(0.28 + 0.42 * Math.max(0, Math.min(1, (y - lo) / (hi - lo)))),
    parts = [shade(new THREE.CylinderGeometry(high * 0.022, high * 0.034, high * 0.6, 4, 1, true).translate(0, high * 0.3, 0), () => c.setRGB(0.09, 0.055, 0.035))];
  if (kind === 'pine') for (const [y, r] of [[0.44, 0.25], [0.78, 0.16]]) parts.push(shade(new THREE.ConeGeometry(high * r, high * 0.5, 6, 1, true).translate(0, high * y, 0), leaf(high * 0.2, high)));
  else if (kind === 'palm') parts.push(shade(new THREE.ConeGeometry(high * 0.34, high * 0.2, 7, 1, true).translate(0, high * 0.86, 0), leaf(high * 0.7, high)));
  else for (const [x, y, z, r] of [[0, 0.76, 0, 0.27], [0.2, 0.62, 0.08, 0.2], [-0.17, 0.63, -0.1, 0.2]]) parts.push(shade(new THREE.IcosahedronGeometry(high * r, 0).scale(1, 0.72, 1).translate(high * x, high * y, high * z), leaf(high * 0.42, high)));
  return mergeGeometries(parts)!;
}
/** Tall grass in a clump, bending outwards. */
function tussock(): THREE.BufferGeometry {
  const v: number[] = [],
    n: number[] = [],
    c: number[] = [];
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4,
      r = 0.05 * Math.sqrt(i),
      tall = 0.55 + 0.45 * Math.abs(Math.sin(i * 2.7)),
      lean = 0.16 + 0.34 * Math.abs(Math.sin(i * 1.9)),
      x = Math.cos(a),
      z = Math.sin(a),
      w = 0.022,
      at = (side: number, up: number): void => {
        v.push(x * (r + lean * up * up) - z * side * w, tall * up * (1 - 0.18 * up * lean), z * (r + lean * up * up) + x * side * w);
        n.push(x * 0.3, 0.9, z * 0.3);
        const k = 0.3 + 0.62 * up;
        c.push(k, k, k);
      };
    // (both ways round, as leaves are made)
    for (const s of [1, -1]) at(-s, 0), at(s, 0), at(s * 0.7, 0.55), at(-s, 0), at(s * 0.7, 0.55), at(-s * 0.7, 0.55), at(-s * 0.7, 0.55), at(s * 0.7, 0.55), at(0, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return g;
}
/** One stone, worn on top. */
function boulder(): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 1),
    p = g.attributes.position as THREE.BufferAttribute,
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      k = 1 + 0.2 * Math.sin(x * 5 + z * 3) + 0.14 * Math.sin(y * 7 - x * 4);
    p.setXYZ(i, x * k, Math.max(-0.25, y * k * 0.8), z * k * 0.86);
  }
  g.computeVertexNormals();
  return shade(g, (y) => c.setScalar(0.62 + 0.38 * Math.max(0, y)));
}
/** A marker stone: whitewashed, with a saffron band. */
function post(): THREE.BufferGeometry {
  const c = new THREE.Color(),
    part = (lo: number, hi: number, a: number, b: number, hue: number) => shade(new THREE.CylinderGeometry(b, a, hi - lo, 6, 1).translate(0, (lo + hi) / 2, 0), () => c.setHex(hue));
  return mergeGeometries([part(0, 0.72, 0.17, 0.145, 0xa89f8c), part(0.72, 0.94, 0.16, 0.155, 0xd9822b), part(0.94, 1.12, 0.14, 0.09, 0xa89f8c)])!;
}
/** A banner on a bamboo pole: a long cloth, cut to a point below, held out by a rod at the top. (Dyed one by one; `loose`, how freely it blows.) */
function banner(): THREE.BufferGeometry {
  const c = new THREE.Color(),
    pole = shade(new THREE.CylinderGeometry(0.045, 0.075, 5.9, 5).translate(0, 2.95, 0), () => c.setRGB(0.2, 0.13, 0.07)),
    rod = shade(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 4).rotateZ(Math.PI / 2).translate(0.5, 5.6, 0), () => c.setRGB(0.2, 0.13, 0.07)),
    knob = shade(new THREE.OctahedronGeometry(0.13).translate(0, 6, 0), () => c.setRGB(0.75, 0.5, 0.16)),
    cloth = new THREE.PlaneGeometry(1, 3, 3, 6),
    p = cloth.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5,
      v = (1.5 - p.getY(i)) / 3;
    p.setXYZ(i, 0.07 + u * 0.98, 5.56 - v * (3 - 0.7 * u), 0);
  }
  const sheet = shade(cloth, (y) => c.setScalar(y > 5.2 ? 0.95 : 0.82));
  sheet.computeVertexNormals();
  for (const g of [pole, rod, knob, sheet]) {
    const n = g.attributes.position,
      l = new Float32Array(n.count);
    if (g === sheet) for (let i = 0; i < l.length; i++) l[i] = Math.max(0, (5.56 - n.getY(i)) / 3) * (0.35 + 0.65 * n.getX(i));
    g.setAttribute('loose', new THREE.BufferAttribute(l, 1));
  }
  return mergeGeometries([pole, rod, knob, sheet])!;
}
/** A tower such as emperors had put up along their roads, to say how far one has come: eight-sided, tapering, with a round cap. */
function tower(): THREE.BufferGeometry {
  const c = new THREE.Color(),
    part = (lo: number, hi: number, a: number, b: number, k: number, sides = 8) => shade(new THREE.CylinderGeometry(b, a, hi - lo, sides, 1).translate(0, (lo + hi) / 2, 0), () => c.setScalar(k));
  return mergeGeometries([part(-0.6, 0.5, 1.75, 1.7, 0.7), part(0.5, 3.6, 1.35, 1.15, 0.9), part(3.6, 3.9, 1.3, 1.3, 0.68), part(3.9, 7.4, 1.08, 0.72, 0.92), part(7.4, 7.7, 0.86, 0.86, 0.68), part(7.7, 8.4, 0.72, 0.42, 0.88), part(8.4, 8.9, 0.4, 0.04, 0.8)])!;
}
/** A gate over the road (across its z): two carved posts and three beams, bowed upward, with a string of flowers between. */
function gate(): THREE.BufferGeometry {
  const c = new THREE.Color(),
    parts: THREE.BufferGeometry[] = [],
    block = (x: number, y: number, z: number, w: number, h: number, d: number, k: number, lean = 0): void => void parts.push(shade(new THREE.BoxGeometry(w, h, d).rotateX(lean).translate(x, y, z), () => c.setScalar(k)));
  for (const s of [-1, 1]) {
    const z = s * (HIGHWAY_HALF + 3.2);
    block(0, 0.6, z, 2.3, 2.2, 2.3, 0.72);
    block(0, 5.4, z, 1.5, 8.6, 1.5, 0.92);
    for (const y of [3.4, 6.2]) block(0, y, z, 1.75, 0.35, 1.75, 0.7);
    block(0, 9.8, z, 2.1, 0.5, 2.1, 0.75);
    block(0, 12.2, z, 1.1, 4.6, 1.1, 0.9);
    parts.push(shade(new THREE.SphereGeometry(0.75, 8, 5).scale(1, 0.8, 1).translate(0, 14.9, z), () => c.setScalar(0.8)), shade(new THREE.ConeGeometry(0.16, 1, 6).translate(0, 15.9, z), () => c.setRGB(0.9, 0.62, 0.2)));
  }
  // each beam in five lengths, highest in the middle, its ends curling out past the posts
  for (const [y, wide, deep] of [[10.6, 15.4, 0.95], [12.3, 14.6, 0.8], [13.9, 13.8, 0.7]])
    for (let i = -3; i <= 3; i++) {
      const at = (i / 3.5) * wide,
        up = (u: number): number => 0.75 * Math.cos((u / wide) * 1.5) - 0.4 + (Math.abs(u) > wide * 0.8 ? 0.35 : 0),
        w = wide / 3.5;
      block(0, y + up(at), at, deep, deep, w * 1.03, i % 2 ? 0.88 : 0.96, -Math.atan2(up(at + w / 2) - up(at - w / 2), w));
    }
  for (let i = -8; i <= 8; i++) {
    const z = i * 1.28;
    parts.push(shade(new THREE.OctahedronGeometry(0.3).translate(0, 9.9 - 0.9 * Math.abs(Math.sin(i * 0.785)), z), () => (i % 2 ? c.setRGB(1.05, 0.5, 0.05) : c.setRGB(1.1, 0.78, 0.12))));
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
}
