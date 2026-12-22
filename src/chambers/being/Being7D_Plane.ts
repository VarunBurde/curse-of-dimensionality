import * as THREE from 'three';
import { ChamberUpdateResult, InputState, PowerId, SharedField } from '../../core/types';
import { FANO, LINES, SKIES, SKY_ROUNDS, lineOf, reply, sides, skyAt } from '../../core/SevenDirections';
import { isMyPart, partColourHex, partOwner } from '../../core/TeamParts';
import { keepsTime } from '../human/Pushes';
import { BeingStage } from './BeingStage';
import { glowMat, glyph, smooth, textSprite } from '../human/WorldKit';

/**
 * 7D as a BEING · SEVEN POINTS. The seven directions and their seven lines are one figure, and you live in it.
 *
 *  I    Seven points, no draw: take points in turn with Saṃśaya; three on a line win. It can never be drawn, and
 *       whoever starts can always win. You start.
 *  II   Three seeds, three worlds: the plane is a map of worlds (rain × cold). Move the white frame (Q / E drier /
 *       wetter, Z / C warmer / colder), press SPACE: that world folds onto yours (a gift of the story).
 *  III  Twenty-eight skies: the ways to be a smooth seven-dimensional sphere add up like hours on a clock of 28
 *       (Kervaire and Milnor, 1963). Glue in the right twists and come back to the ordinary one.
 *  BREAKOUT  Past the plane's far edge glows a star from a different beginning: hold SPACE there.
 */

const HX = 7; // the plane: x from −HX to +HX
const HZ = 4.5; // z from −HZ (far) to +HZ (near)
const SPEED = 4.4;
const BOB = 0.85;
const TEX_PX = 80; // texture pixels per plane unit

// Lock I · the seven points, laid flat under you
const BOARD = 4.3;
const pointAt = (p: number): [number, number] => [FANO[p][0] * BOARD, 0.5 - FANO[p][1] * BOARD];
const REACH = 1.15;

// Lock II · the map of worlds
const STEPS = 4;
const TILE_W = (2 * HX) / STEPS;
const TILE_D = (2 * HZ) / STEPS;
const DISC_R = 0.95;
const START_WORLD: [number, number] = [1, 1];
const RAIN_WORDS = ['DRY', 'A LITTLE RAIN', 'RAINY', 'VERY RAINY'];
const COLD_WORDS = ['WARM', 'COOL', 'COLD', 'ICY'];
// Tile colours stay just under the bloom threshold (the scene's glow would wash bright tiles out
// to white); the bright drops, snowflakes and suns drawn on them glow instead.
const WET_COLORS = [0xc27838, 0x948a33, 0x4d945c, 0x4073e6];
const ICY_MIX = [0, 0.42, 0.72, 0.93];
const ICY = new THREE.Color(0x7a8ca8);
interface Seed {
  name: string;
  rain: number;
  cold: number;
  color: number;
  css: string;
  dot: string;
  where: string;
}
const SEEDS: Seed[] = [
  { name: 'LOTUS', rain: 3, cold: 0, color: 0xff5fb8, css: '#f9a8d4', dot: 'PINK', where: 'IT RAINS A LOT' },
  { name: 'FROST', rain: 0, cold: 3, color: 0x22d3ee, css: '#67e8f9', dot: 'CYAN', where: 'IT IS ICY' },
  { name: 'SUN', rain: 0, cold: 0, color: 0xffe14d, css: '#fde047', dot: 'YELLOW', where: 'IT IS WARM AND DRY' },
];
const FLIP_TIME = 0.9;

// Lock III · the ring of skies, and the twists inside it
const RING = 4.1;
const skyPos = (k: number): [number, number] => [Math.sin((k / SKIES) * Math.PI * 2) * RING, 0.2 - Math.cos((k / SKIES) * Math.PI * 2) * RING];
const twistPos = (i: number, n: number): [number, number] => [(i - (n - 1) / 2) * 1.05, 0.2 + (i % 2 ? 0.75 : -0.55)];
const GREEN = 0x7cf5c8, GOLD = 0xf5c451, DOUBT = 0xa855f7, GREY = 0x64748b;
const matrix = new THREE.Matrix4();
// Breakout
const BEYOND = new THREE.Vector3(0.8, 1.1, -HZ - 1.25);

const tmpA = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const tmpC = new THREE.Color();

const tileX = (rain: number) => -HX + TILE_W * (rain + 0.5);
const tileZ = (cold: number) => HZ - TILE_D * (cold + 0.5);
function worldColor(rain: number, cold: number, out: THREE.Color): THREE.Color {
  return out.set(WET_COLORS[rain]).lerp(ICY, ICY_MIX[cold]);
}

/** A flat quad of the plane, with UVs that match the whole sheet's texture. */
function quadGeo(x0: number, x1: number, z0: number, z1: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 1, 1);
  g.rotateX(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const pos = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + HX) / (2 * HX), 1 - (pos.getZ(i) + HZ) / (2 * HZ));
  return g;
}

/** A rectangular outline made of four glowing bars. */
function frame(w: number, d: number, thick: number, color: number): THREE.Group {
  const g = new THREE.Group();
  const m = glowMat(color);
  const a = new THREE.Mesh(new THREE.BoxGeometry(w + thick, 0.05, thick), m);
  const b = a.clone();
  a.position.z = -d / 2;
  b.position.z = d / 2;
  const c = new THREE.Mesh(new THREE.BoxGeometry(thick, 0.05, d + thick), m);
  const e = c.clone();
  c.position.x = -w / 2;
  e.position.x = w / 2;
  g.add(a, b, c, e);
  return g;
}

/** Four corner brackets (a cursor that marks a tile without glowing over it). */
function brackets(w: number, d: number, len: number, thick: number, color: number): THREE.Group {
  const g = new THREE.Group();
  const m = glowMat(color);
  const along = new THREE.BoxGeometry(len, 0.05, thick);
  const across = new THREE.BoxGeometry(thick, 0.05, len);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const a = new THREE.Mesh(along, m);
      a.position.set(sx * (w / 2 - len / 2), 0, sz * (d / 2));
      const b = new THREE.Mesh(across, m);
      b.position.set(sx * (w / 2), 0, sz * (d / 2 - len / 2));
      g.add(a, b);
    }
  }
  return g;
}

function canvasTex(draw: (c: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2 * HX * TEX_PX;
  canvas.height = 2 * HZ * TEX_PX;
  const c = canvas.getContext('2d')!;
  draw(c, canvas.width, canvas.height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function silverBase(c: CanvasRenderingContext2D, w: number, h: number): void {
  const g = c.createLinearGradient(0, 0, w, h);
  // Dark silver (kept under the bloom threshold); the grid lines and the edge glow silver
  g.addColorStop(0, '#4f5a72');
  g.addColorStop(0.5, '#66728c');
  g.addColorStop(1, '#4a5570');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}

function gridLines(c: CanvasRenderingContext2D, x0: number, x1: number, h: number): void {
  c.strokeStyle = 'rgba(220,232,255,0.85)';
  c.lineWidth = 3;
  for (let x = x0; x <= x1 + 0.5; x += TEX_PX) {
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x, h);
    c.stroke();
  }
  for (let y = 0; y <= h + 0.5; y += TEX_PX) {
    c.beginPath();
    c.moveTo(x0, y);
    c.lineTo(x1, y);
    c.stroke();
  }
}

function border(c: CanvasRenderingContext2D, w: number, h: number): void {
  c.strokeStyle = '#eef3ff';
  c.lineWidth = 10;
  c.strokeRect(5, 5, w - 10, h - 10);
}

export class Being7D_Plane extends BeingStage {
  private px = 0;
  private pz = 4.6;
  private here = new THREE.Vector3();

  // Lock I
  private game = 0;
  /** The points taken, in order: yours are the 1st, 3rd, 5th… */
  private moves: number[] = [];
  private waitT = 0;
  private boardGroup = new THREE.Group();
  private orbs: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  private mine: THREE.BufferGeometry[] = [];
  private lineMats: THREE.MeshBasicMaterial[] = [];
  private doubt!: THREE.Mesh;
  // Lock II
  private rain = START_WORLD[0];
  private cold = START_WORLD[1];
  private aimRain = START_WORLD[0];
  private aimCold = START_WORLD[1];
  private seeds = [false, false, false];
  private flipT = -1;
  private flipFrom: [number, number] = [0, 0];
  // Lock III
  private skyRound = 0;
  private glued: boolean[] = [];
  /** Where the marker is on its way round, in skies (it walks bead by bead, never jumps). */
  private marker = SKY_ROUNDS[0].from;
  private wonT = 0;
  private skyGroup = new THREE.Group();
  private beads!: THREE.InstancedMesh;
  private hand!: THREE.Mesh;
  private twistOrbs: { g: THREE.Group; name: THREE.Sprite; ring: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial> }[] = [];
  private digits: THREE.Texture[] = [];
  private powerFlash = 0;

  private sheet!: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private silverTex!: THREE.CanvasTexture;
  private worldTex!: THREE.CanvasTexture;

  private lock2Group = new THREE.Group();
  private disc!: THREE.Mesh;
  private discLabel!: THREE.Sprite;
  private aimFrame!: THREE.Group;
  private youFrame!: THREE.Group;
  private flipTile!: THREE.Mesh;
  private seedDots: THREE.Mesh[] = [];
  private seedDotLabels: THREE.Sprite[] = [];
  private seedOnDisc: THREE.Group[] = [];
  private seedDiscLabels: THREE.Sprite[] = [];
  private seedOrbit: THREE.Mesh[] = [];
  private axisLabels: THREE.Sprite[] = [];

  private endGroup = new THREE.Group();
  private beyondStar!: THREE.Mesh;
  private beyondHalo!: THREE.Mesh;

  constructor() {
    super(7);
  }

  // ───────────── the scene ─────────────

  protected build(): void {
    this.camPos.set(-3.1, 12.4, 10.6);
    this.camLook.set(-3.1, 0, 0.3);
    this.buildSheet();
    this.buildBoard();
    this.buildLock2();
    this.buildSkies();
    this.buildEnd();
  }

  private buildSheet(): void {
    this.silverTex = canvasTex((c, cw, ch) => {
      silverBase(c, cw, ch);
      gridLines(c, 0, cw, ch);
      border(c, cw, ch);
    });
    this.worldTex = canvasTex((c, cw, ch) => this.drawWorldMap(c, cw, ch));

    this.sheet = new THREE.Mesh(quadGeo(-HX, HX, -HZ, HZ), new THREE.MeshBasicMaterial({ map: this.silverTex }));
    this.root.add(this.sheet);
  }

  private drawWorldMap(c: CanvasRenderingContext2D, cw: number, ch: number): void {
    const tw = cw / STEPS;
    const th = ch / STEPS;
    for (let rain = 0; rain < STEPS; rain++) {
      for (let cold = 0; cold < STEPS; cold++) {
        const x = rain * tw;
        const y = (STEPS - 1 - cold) * th;
        c.fillStyle = '#' + worldColor(rain, cold, tmpC).getHexString();
        c.fillRect(x, y, tw, th);
        c.strokeStyle = 'rgba(15,23,42,0.85)';
        c.lineWidth = 6;
        c.strokeRect(x + 3, y + 3, tw - 6, th - 6);
        // Tiles next to the middle push their pictures outward (the home disc sits in the middle)
        const ox = rain === 1 ? -22 : rain === 2 ? 22 : 0;
        const oy = cold === 1 ? 16 : cold === 2 ? -16 : 0;
        const cx = x + tw / 2 + ox;
        const iy = y + th * 0.34 + oy;
        const icons: ('drop' | 'flake' | 'sun')[] = [];
        if (cold === 0) icons.push('sun');
        for (let i = 0; i < rain; i++) icons.push('drop');
        for (let i = 0; i < cold; i++) icons.push('flake');
        const gap = 44;
        icons.forEach((kind, i) => {
          const ix = cx + (i - (icons.length - 1) / 2) * gap;
          if (kind === 'drop') this.drawDrop(c, ix, iy, 17);
          else if (kind === 'flake') this.drawFlake(c, ix, iy, 17);
          else this.drawSun(c, ix, iy, 16);
        });
        c.font = 'bold 26px "Space Grotesk", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 6;
        c.strokeStyle = 'rgba(2,6,23,0.9)';
        c.fillStyle = '#f1f5f9';
        for (const [word, ty] of [
          [RAIN_WORDS[rain], y + th * 0.64 + oy],
          [COLD_WORDS[cold], y + th * 0.82 + oy],
        ] as [string, number][]) {
          c.strokeText(word, cx, ty, tw - 30);
          c.fillText(word, cx, ty, tw - 30);
        }
      }
    }
    border(c, cw, ch);
  }

  private drawDrop(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
    c.beginPath();
    c.moveTo(x, y - s * 1.2);
    c.bezierCurveTo(x + s * 0.2, y - s * 0.6, x + s, y, x + s * 0.7, y + s * 0.6);
    c.arc(x, y + s * 0.35, s * 0.75, 0.35, Math.PI - 0.35);
    c.bezierCurveTo(x - s, y, x - s * 0.2, y - s * 0.6, x, y - s * 1.2);
    c.fillStyle = '#1d4ed8';
    c.fill();
    c.strokeStyle = '#e0f2fe';
    c.lineWidth = 3;
    c.stroke();
  }

  private drawFlake(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
    for (const [col, lw] of [
      ['#0e7490', 8],
      ['#ffffff', 4],
    ] as [string, number][]) {
      c.strokeStyle = col;
      c.lineWidth = lw;
      c.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        c.beginPath();
        c.moveTo(x - Math.cos(a) * s, y - Math.sin(a) * s);
        c.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
        c.stroke();
      }
    }
  }

  private drawSun(c: CanvasRenderingContext2D, x: number, y: number, s: number): void {
    c.strokeStyle = '#b45309';
    c.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      c.beginPath();
      c.moveTo(x + Math.cos(a) * s * 0.95, y + Math.sin(a) * s * 0.95);
      c.lineTo(x + Math.cos(a) * s * 1.45, y + Math.sin(a) * s * 1.45);
      c.stroke();
    }
    c.beginPath();
    c.arc(x, y, s * 0.75, 0, Math.PI * 2);
    c.fillStyle = '#facc15';
    c.fill();
    c.stroke();
  }

  private buildBoard(): void {
    const g = this.boardGroup, [cx, cz] = pointAt(7), round = Math.hypot(pointAt(4)[0] - cx, pointAt(4)[1] - cz);
    for (const line of LINES) {
      const m = glowMat(GREY, 0.7);
      this.lineMats.push(m);
      if (line.every((p) => p === 3 || p === 4 || p === 6)) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(round, 0.045, 8, 80).rotateX(Math.PI / 2), m);
        ring.position.set(cx, 0, cz);
        g.add(ring);
        continue;
      }
      // (the two points of the line that lie furthest apart are its ends)
      const at = line.map(pointAt), [a, b] = [[0, 1], [0, 2], [1, 2]].map(([i, j]) => [at[i], at[j]]).sort((p, q) => Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]) - Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]))[0];
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, Math.hypot(a[0] - b[0], a[1] - b[1])), m);
      bar.position.set((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2);
      bar.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
      g.add(bar);
    }
    this.mine = [new THREE.SphereGeometry(0.46, 22, 16), new THREE.OctahedronGeometry(0.56), new THREE.TorusGeometry(0.4, 0.07, 10, 32).rotateX(Math.PI / 2)];
    for (let p = 1; p <= 7; p++) {
      const o = new THREE.Mesh(this.mine[2], glowMat(0xe2e8f0)), [x, z] = pointAt(p);
      o.position.set(x, 0.1, z);
      this.orbs.push(o);
      g.add(o);
    }
    this.doubt = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), new THREE.MeshBasicMaterial({ color: DOUBT, wireframe: true }));
    this.doubt.position.set(5.4, 1.4, -2.6);
    const name = textSprite('SAṂŚAYA', '#d8b4fe', 2.2, 'the doubt');
    name.position.set(5.4, 0.2, -1.5);
    g.add(this.doubt, name);
    this.root.add(g);
  }

  private buildSkies(): void {
    const g = this.skyGroup;
    this.beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 14, 10), glowMat(0xffffff), SKIES);
    for (let k = 0; k < SKIES; k++) {
      const [x, z] = skyPos(k);
      this.beads.setMatrixAt(k, matrix.makeTranslation(x, 0, z));
      this.beads.setColorAt(k, tmpC.setHex(GREY));
    }
    this.beads.frustumCulled = false;
    const [hx, hz] = skyPos(0), home = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.06, 8, 30).rotateX(Math.PI / 2), glowMat(GREEN)), label = textSprite('THE ORDINARY SKY', '#a7f3d0', 2.8);
    home.position.set(hx, 0, hz);
    label.position.set(hx, 0.2, hz - 0.8);
    this.hand = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), glowMat(GOLD));
    g.add(this.beads, home, label, this.hand);
    for (let n = 0; n < SKIES; n++) this.digits.push((glyph(`+${n}`, '#fde68a').material as THREE.SpriteMaterial).map!);
    for (let i = 0; i < Math.max(...SKY_ROUNDS.map((r) => r.twists.length)); i++) {
      const t = new THREE.Group(), name = glyph('+0', '#fde68a', 0.95), ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.06, 8, 30).rotateX(Math.PI / 2), glowMat(GREY));
      name.position.y = 0.2;
      t.add(name, ring);
      this.twistOrbs.push({ g: t, name, ring });
      g.add(t);
    }
    this.root.add(g);
  }

  private buildLock2(): void {
    const g = this.lock2Group;
    this.disc = new THREE.Mesh(new THREE.CylinderGeometry(DISC_R, DISC_R, 0.14, 44), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    this.disc.position.set(0, 0.09, 0);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(DISC_R, 0.06, 8, 48).rotateX(Math.PI / 2), glowMat(0xf5c451));
    rim.position.set(0, 0.17, 0);
    this.discLabel = textSprite('YOUR WORLD', '#fcd34d', 2.2);
    this.discLabel.position.set(0, 0.45, DISC_R + 0.45);
    this.aimFrame = brackets(TILE_W - 0.12, TILE_D - 0.12, 0.6, 0.1, 0xffffff);
    this.youFrame = frame(TILE_W - 0.4, TILE_D - 0.4, 0.05, 0xf5c451);
    this.flipTile = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
    this.flipTile.visible = false;
    g.add(this.disc, rim, this.discLabel, this.aimFrame, this.youFrame, this.flipTile);
    SEEDS.forEach((s) => {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), glowMat(s.color));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 8, 24).rotateX(Math.PI / 2), glowMat(0x0f172a));
      ring.position.y = -0.18;
      dot.add(ring);
      const far = s.cold === STEPS - 1;
      dot.position.set(tileX(s.rain) + (s.rain === 0 ? -1.3 : 1.3), 0.4, tileZ(s.cold) + (far ? -0.3 : 0.3));
      const dl = textSprite(`${s.name} SEED`, s.css, 2.4, `grows where ${s.where.toLowerCase()}`);
      dl.position.set(tileX(s.rain), 0.3, far ? -HZ - 0.7 : HZ + 0.75);
      this.seedDots.push(dot);
      this.seedDotLabels.push(dl);
      const onDisc = new THREE.Group();
      const seed = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), glowMat(s.color));
      seed.scale.set(1, 1.3, 1);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.04, 8, 28).rotateX(Math.PI / 2), glowMat(s.color, 0.8));
      halo.position.y = -0.25;
      onDisc.add(seed, halo);
      onDisc.visible = false;
      const sl = textSprite(`${s.name} SEED`, s.css, 2.3, 'walk onto it');
      sl.position.set(0, 1.45, 0);
      this.seedOnDisc.push(onDisc);
      this.seedDiscLabels.push(sl);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), glowMat(s.color));
      orb.visible = false;
      this.seedOrbit.push(orb);
      g.add(dot, dl, onDisc, sl);
      this.root.add(orb);
    });
    const drier = textSprite('← DRIER (Q)  ·  WETTER (E) →', '#e2e8f0', 3.4);
    drier.position.set(0, 0.2, HZ + 0.8);
    const colder = textSprite('↑ COLDER (C)', '#e0f2fe', 2.3);
    colder.position.set(HX + 1.45, 0.2, -HZ + 1.1);
    const warmer = textSprite('↓ WARMER (Z)', '#fde68a', 2.3);
    warmer.position.set(HX + 1.45, 0.2, HZ - 1.1);
    this.axisLabels.push(drier, colder, warmer);
    g.add(drier, colder, warmer);
    this.root.add(g);
  }

  private buildEnd(): void {
    const g = this.endGroup;
    this.beyondStar = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 0), glowMat(0x38bdf8));
    this.beyondHalo = new THREE.Mesh(new THREE.SphereGeometry(0.95, 18, 12), glowMat(0x7dd3fc, 0.22));
    this.beyondStar.position.copy(BEYOND);
    this.beyondHalo.position.copy(BEYOND);
    const label = textSprite('A DIFFERENT BEGINNING', '#7dd3fc', 3.0, 'a star from another Big Bang');
    label.position.set(BEYOND.x, BEYOND.y + 1.35, BEYOND.z);
    g.add(this.beyondStar, this.beyondHalo, label);
    this.root.add(g);
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    this.waitT = 0;
    this.camPos.set(-1.9, 10.4, 9);
    this.camLook.set(-1.9, 0, 0.5);
    if (lock === 0) {
      this.ctx.grantPower('fold');
      this.startGame(0);
    } else if (lock === 1) {
      this.startSeeds();
      this.camPos.set(-3.1, 13.6, 8.6);
      this.camLook.set(-3.1, 0, 0.5);
    } else if (lock === 2) this.startSky(0);
    else {
      this.px = 0;
      this.pz = 2.0;
      this.camPos.set(-3.1, 12.0, 10.8);
      this.camLook.set(-3.1, 0, -0.2);
    }
    this.sheet.visible = lock === 1 || lock === 3;
    this.sheet.material.map = lock === 1 ? this.worldTex : this.silverTex;
  }
  private startSeeds(): void {
    this.rain = this.aimRain = START_WORLD[0];
    this.cold = this.aimCold = START_WORLD[1];
    // Co-op: the seeds are shared (and only go forward), so R keeps them for the team
    if (this.teamSize <= 1) this.seeds = [false, false, false];
    this.flipT = -1;
    this.px = -1.9;
    this.pz = 0.2;
  }
  private startGame(game: number): void {
    this.game = game;
    this.moves = [];
    this.waitT = 0;
    this.px = -0.8;
    this.pz = 4.6;
  }
  private startSky(round: number): void {
    this.skyRound = round;
    this.glued = SKY_ROUNDS[round].twists.map(() => false);
    this.marker = SKY_ROUNDS[round].from;
    this.wonT = 0;
    this.px = 0;
    this.pz = 2.6;
  }

  protected resetLockState(): void {
    if (this.lockIndex === 0) this.startGame(this.game);
    else if (this.lockIndex === 1) this.startSeeds();
    else if (this.lockIndex === 2) this.startSky(this.skyRound);
    else {
      this.px = 0;
      this.pz = 2.0;
    }
  }

  protected focus(): THREE.Vector3 {
    return this.here.set(this.px, BOB + Math.sin(this.elapsed * 2.5) * 0.08, this.pz);
  }

  teamPart(): string | null {
    if (this.lockIndex === 0) return 'You choose in turn, one point each. Talk before you take: he hears nothing.';
    if (this.lockIndex === 2) return 'The twists ringed in your colour are yours. No one of you can come home alone.';
    return super.teamPart();
  }
  usablePowers(): PowerId[] {
    return ['fold'];
  }

  protected hints(): string[] {
    return [
      'Every point lies on three lines, so think in threats: take a point that makes two lines nearly full at once. Your doubt can stop only one of them. If two of your points share a line, look at its third.',
      'Each seed grows in one world: its coloured dot on the map. Move the white frame onto that world with Q / E (drier / wetter) and Z / C (warmer / colder), press SPACE to fold it onto your disc, then walk onto the seed.',
      'Add up what is missing: from the sky you are in to 28 (or to 56, once more round). Then find twists that make exactly that. Try the biggest first, and unglue one if you go past.',
      'Walk up (W) to the far edge of the plane, next to the blue star, and hold SPACE.',
    ];
  }

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const lock = this.lockIndex;
    this.powerFlash = Math.max(0, this.powerFlash - dt);
    const mx = this.axis(input, ['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);
    const mz = this.axis(input, ['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']);
    let speed = SPEED;
    const len = Math.hypot(mx, mz) || 1;
    let nx = this.px;
    let nz = this.pz;
    this.focusGlow = mx !== 0 || mz !== 0 ? 0.75 : 0.5;
    let prompt: string | undefined;
    let metric = '';
    let warp = 0;
    let solveNow = -1;

    nx = Math.max(-HX + 0.25, Math.min(HX - 0.25, this.px + (mx / len) * speed * dt));
    nz = Math.max(-HZ + 0.2, Math.min(HZ + (lock === 0 ? 0.6 : -0.2), this.pz + (mz / len) * speed * dt));

    if (lock === 0) {
      const r = this.tickGame(dt, t, input);
      prompt = r.prompt;
      metric = r.metric;
    } else     if (lock === 1) {
      const r = this.tickWorlds(dt, input);
      prompt = r.prompt;
      metric = r.metric;
      if (this.seeds.every(Boolean)) solveNow = 1;
    } else if (lock === 2) {
      const r = this.tickSkies(dt, t, input);
      prompt = r.prompt;
      metric = r.metric;
    } else if (lock === 3) {
      const near = Math.hypot(this.px - BEYOND.x, this.pz - BEYOND.z) < 1.9;
      const k = this.holdToSolve(dt, input, near, 2.5, 3);
      warp = k * 0.9;
      metric = 'EVERY WORLD ON THIS PLANE BEGAN THE SAME WAY\nTHE BLUE STAR BEGAN DIFFERENTLY';
      const way = this.pz > -HZ + 0.6 ? 'W' : BEYOND.x > this.px ? 'D' : 'A';
      prompt = near
        ? k > 0
          ? 'STEPPING BEYOND THIS BEGINNING… KEEP HOLDING SPACE'
          : 'HOLD SPACE · STEP BEYOND THIS BEGINNING'
        : `WALK TO THE BLUE STAR PAST THE FAR EDGE (${way})`;
    }

    this.px = nx;
    this.pz = nz;
    if (solveNow >= 0) this.solve(solveNow);

    this.updateScene(t);
    return {
      metricText: metric,
      centerPrompt: prompt,
      warpPulse: warp,
      strainLevel: 0.12 + warp * 0.5,
      activePowers: this.powerFlash > 0 ? ['fold'] : [],
    };
  }

  /** Lock I: your point, his point, until somebody holds a line. */
  private tickGame(dt: number, t: number, input: InputState): { prompt: string; metric: string } {
    const won = lineOf(this.moves), size = Math.max(1, this.team.size), turn = Math.floor(this.moves.length / 2) % size, yours = !won && this.moves.length % 2 === 0;
    let at = 0;
    for (let p = 1; p <= 7; p++) if (!this.moves.includes(p) && Math.hypot(this.px - pointAt(p)[0], this.pz - pointAt(p)[1]) < REACH) at = p;
    if (yours && this.pressed(input, 'Space')) {
      if (turn !== this.team.rank || !at) this.ctx.audio.playErrorThud();
      else {
        this.moves.push(at);
        this.waitT = 0;
        this.ctx.audio.playPulse(392 + at * 40, 0.2, 'triangle');
        if (lineOf(this.moves)) this.ctx.audio.playLockChime(this.game);
      }
    }
    if (!yours) this.waitT += dt;
    if (!won && !yours && this.waitT > 0.75 && keepsTime(this.team)) {
      this.moves.push(reply(this.moves, this.game === 0 ? 1 : 0));
      this.waitT = 0;
    }
    if (won && this.waitT > (won.who ? 1.6 : 1.9) && keepsTime(this.team)) {
      if (won.who) this.startGame(this.game);
      else if (this.game) this.solve(0);
      else this.startGame(1);
    }
    // What changed since last frame, whoever did it
    if (this.moves.length !== this.heardMoves) {
      if (this.moves.length > this.heardMoves && this.moves.length % 2 === 0) {
        this.ctx.audio.playPulse(147, 0.2, 'sawtooth');
        if (lineOf(this.moves)) this.ctx.audio.playErrorThud();
      }
      this.heardMoves = this.moves.length;
    }
    const [a, b] = sides(this.moves), last = this.moves[this.moves.length - 1];
    this.orbs.forEach((o, i) => {
      const p = i + 1, who = a.includes(p) ? 0 : b.includes(p) ? 1 : 2, ends = won?.line.includes(p);
      o.geometry = this.mine[who];
      o.material.color.setHex(who === 0 ? (size === 1 ? GOLD : partColourHex(Math.floor(this.moves.indexOf(p) / 2), this.team)) : who === 1 ? DOUBT : p === at && yours ? 0xffffff : 0x94a3b8);
      o.scale.setScalar(ends ? 1.35 + Math.sin(t * 9) * 0.12 : p === at && yours ? 1.2 : 1);
      if (who === 1) o.rotation.y = t;
    });
    LINES.forEach((l, i) => {
      const mineOn = l.filter((p) => a.includes(p)).length, his = l.filter((p) => b.includes(p)).length, full = won && l === won.line;
      this.lineMats[i].color.setHex(full ? (won.who ? 0xf43f5e : GREEN) : mineOn && his ? 0x334155 : mineOn ? GOLD : his ? DOUBT : GREY);
      this.lineMats[i].opacity = full ? 1 : mineOn && his ? 0.35 : Math.max(mineOn, his) === 2 ? 0.85 + Math.sin(t * 7) * 0.15 : 0.7;
    });
    const [dx, dz] = last && this.moves.length % 2 === 0 && this.moves.length ? pointAt(last) : [5.4, -2.6];
    this.doubt.position.lerp(tmpA.set(dx, 1.4 + Math.sin(t * 2) * 0.15, dz), Math.min(1, dt * 3));
    this.doubt.rotation.y = t * 1.6;
    return {
      metric: `GAME ${this.game + 1} / 2 · POINTS LEFT ${7 - this.moves.length}`,
      prompt: won ? (won.who ? 'HE HOLDS A LINE · AGAIN' : 'YOU HOLD A LINE') : !yours ? 'HE IS CHOOSING…' : turn !== this.team.rank ? 'YOUR FRIEND CHOOSES THIS ONE' : at ? 'SPACE · TAKE THIS POINT' : 'WASD · GLIDE TO A POINT',
    };
  }
  private heardMoves = 0;

  /** Lock III: glue twists into the sky until the count comes round to the ordinary one. */
  private tickSkies(dt: number, t: number, input: InputState): { prompt: string; metric: string } {
    const R = SKY_ROUNDS[this.skyRound], n = R.twists.length, sky = skyAt(R, this.glued), sum = R.from + R.twists.reduce((s, k, i) => s + (this.glued[i] ? k : 0), 0);
    const arrived = Math.abs(this.marker - sum) < 0.02;
    let at = -1;
    for (let i = 0; i < n; i++) if (Math.hypot(this.px - twistPos(i, n)[0], this.pz - twistPos(i, n)[1]) < 0.55) at = i;
    if (this.pressed(input, 'Space') && at >= 0 && !this.wonT) {
      if (!isMyPart(at, this.team)) {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast('THIS TWIST IS YOUR FRIEND’S', 1.2);
      } else {
        this.glued[at] = !this.glued[at];
        this.ctx.audio.playClang();
      }
    }
    // The marker walks round, one sky at a time, and every sky has its own note
    const was = Math.round(this.marker), step = Math.min(Math.abs(sum - this.marker), dt * 22) * Math.sign(sum - this.marker);
    this.marker += step;
    if (Math.round(this.marker) !== was) this.ctx.audio.playPulse(220 * Math.pow(2, (((Math.round(this.marker) % SKIES) + SKIES) % SKIES) / 14), 0.05, 'sine');
    if (arrived && sky === 0) {
      if (!this.wonT) this.ctx.audio.playLockChime(this.skyRound);
      this.wonT += dt;
      if (this.wonT > 1.4 && keepsTime(this.team)) {
        if (this.skyRound + 1 < SKY_ROUNDS.length) this.startSky(this.skyRound + 1);
        else this.solve(2);
      }
    } else this.wonT = 0;
    const [hx, hz] = skyPos(this.marker);
    this.hand.position.set(hx, 0.5, hz);
    this.hand.rotation.y = t * 2;
    const lit = Math.round(((this.marker % SKIES) + SKIES) % SKIES) % SKIES;
    for (let k = 0; k < SKIES; k++) this.beads.setColorAt(k, tmpC.setHex(this.wonT ? GREEN : k === lit ? GOLD : k === 0 ? GREEN : 0xa3b3cc));
    this.beads.instanceColor!.needsUpdate = true;
    this.twistOrbs.forEach((o, i) => {
      o.g.visible = i < n;
      if (i >= n) return;
      const [x, z] = twistPos(i, n), on = this.glued[i];
      o.g.position.set(x, on ? 0.5 : 0, z);
      o.g.scale.setScalar(i === at ? 1.15 : 1);
      (o.name.material as THREE.SpriteMaterial).map = this.digits[R.twists[i]];
      o.ring.material.color.setHex(on ? GREEN : partColourHex(partOwner(i, this.team), this.team));
      o.ring.scale.setScalar(on ? 1.15 + Math.sin(t * 5) * 0.05 : 1);
    });
    return {
      metric: `SKY ${sky} OF ${SKIES} · ROUND ${this.skyRound + 1} / ${SKY_ROUNDS.length}\nGLUED ${R.twists.filter((_, i) => this.glued[i]).map((k) => `+${k}`).join(' ') || '·'}`,
      prompt: this.wonT ? 'THE ORDINARY SKY' : at >= 0 ? `SPACE · ${this.glued[at] ? 'UNGLUE' : 'GLUE IN'} +${R.twists[at]}` : 'WASD · GLIDE TO A TWIST',
    };
  }

  /** Lock II: pick a world with the white frame, fold it onto your disc, collect its seed. */
  private tickWorlds(dt: number, input: InputState): { prompt: string; metric: string } {
    if (this.flipT >= 0) {
      this.flipT += dt / FLIP_TIME;
      if (this.flipT >= 1) {
        this.flipT = -1;
        this.rain = this.aimRain;
        this.cold = this.aimCold;
        this.ctx.audio.playPulse(659.25, 0.22, 'triangle');
        this.ctx.notifyCenterToast(`FOLDED! YOU ARE IN THE ${RAIN_WORDS[this.rain]} · ${COLD_WORDS[this.cold]} WORLD NOW`, 1.8);
      }
    } else {
      if (this.pressed(input, 'KeyQ')) this.aimRain = Math.max(0, this.aimRain - 1);
      if (this.pressed(input, 'KeyE')) this.aimRain = Math.min(STEPS - 1, this.aimRain + 1);
      if (this.pressed(input, 'KeyZ')) this.aimCold = Math.max(0, this.aimCold - 1);
      if (this.pressed(input, 'KeyC')) this.aimCold = Math.min(STEPS - 1, this.aimCold + 1);
      if (this.pressed(input, 'Space')) {
        if (this.aimRain === this.rain && this.aimCold === this.cold) {
          this.ctx.audio.playErrorThud();
          this.ctx.notifyCenterToast('YOU ARE ALREADY IN THAT WORLD · MOVE THE WHITE FRAME (Q / E, Z / C)', 2);
        } else {
          this.flipT = 0;
          this.flipFrom = [this.aimRain, this.aimCold];
          this.powerFlash = FLIP_TIME;
          this.ctx.audio.playPulse(440, 0.2, 'sine');
        }
      }
    }
    // A seed grows on your disc when you are in its world: walk onto it
    SEEDS.forEach((s, i) => {
      if (!this.seeds[i] && this.flipT < 0 && this.rain === s.rain && this.cold === s.cold && Math.hypot(this.px, this.pz) < 0.75) {
        this.seeds[i] = true;
        this.ctx.audio.playPulse(784, 0.24, 'triangle');
        this.ctx.notifyCenterToast(`THE ${s.name} SEED! (${this.seeds.filter(Boolean).length} OF 3)`, 1.8);
      }
    });
    const here = SEEDS.findIndex((s, i) => !this.seeds[i] && this.rain === s.rain && this.cold === s.cold);
    const next = SEEDS.findIndex((_s, i) => !this.seeds[i]);
    const got = SEEDS.filter((_s, i) => this.seeds[i]).map((s) => s.name);
    const metric = `YOU ARE IN: ${RAIN_WORDS[this.rain]} · ${COLD_WORDS[this.cold]}\nWHITE FRAME ON: ${RAIN_WORDS[this.aimRain]} · ${COLD_WORDS[this.aimCold]}\nSEEDS: ${got.length} OF 3${got.length ? ` (${got.join(', ')})` : ''}`;
    let prompt: string;
    if (this.flipT >= 0) prompt = 'FOLDING THAT WORLD ONTO YOURS…';
    else if (here >= 0) prompt = `THE ${SEEDS[here].name} SEED IS ON YOUR DISC · WALK ONTO IT (WASD)`;
    else if (next < 0) prompt = 'ALL THREE SEEDS!';
    else {
      const s = SEEDS[next];
      if (this.aimRain === s.rain && this.aimCold === s.cold) prompt = `SPACE · FOLD THAT WORLD (WHERE ${s.where}) ONTO YOURS`;
      else {
        const keys: string[] = [];
        if (s.rain < this.aimRain) keys.push('Q DRIER');
        if (s.rain > this.aimRain) keys.push('E WETTER');
        if (s.cold < this.aimCold) keys.push('Z WARMER');
        if (s.cold > this.aimCold) keys.push('C COLDER');
        prompt = `NEXT: THE ${s.name} SEED · MOVE THE WHITE FRAME TO THE ${s.dot} DOT (${keys.join(', ')})`;
      }
    }
    return { prompt, metric };
  }

  private updateScene(time: number): void {
    const lock = this.lockIndex;
    this.focus();
    this.boardGroup.visible = lock === 0;
    this.skyGroup.visible = lock === 2;
    this.lock2Group.visible = lock === 1;
    this.endGroup.visible = lock === 3;
    for (const o of this.seedOrbit) o.visible = false;

    if (lock === 1) {
      worldColor(this.rain, this.cold, tmpC);
      (this.disc.material as THREE.MeshBasicMaterial).color.copy(tmpC);
      const pulse = 1 + Math.sin(time * 5) * 0.03;
      this.aimFrame.position.set(tileX(this.aimRain), 0.08, tileZ(this.aimCold));
      this.aimFrame.scale.set(pulse, 1, pulse);
      this.youFrame.position.set(tileX(this.rain), 0.07, tileZ(this.cold));
      // The chosen world's tile lifts, turns over and lands on your disc
      this.flipTile.visible = this.flipT >= 0;
      if (this.flipT >= 0) {
        const u = smooth(Math.min(1, this.flipT));
        const [fr, fc] = this.flipFrom;
        const fx = tileX(fr);
        const fz = tileZ(fc);
        this.flipTile.position.set(fx + (0 - fx) * u, 0.2 + Math.sin(Math.PI * u) * 2.6, fz + (0 - fz) * u);
        tmpA.set(-fz, 0, fx).normalize();
        tmpQ.setFromAxisAngle(tmpA, Math.PI * u);
        this.flipTile.quaternion.copy(tmpQ);
        const sx = TILE_W + (DISC_R * 2 - TILE_W) * u;
        const sz = TILE_D + (DISC_R * 2 - TILE_D) * u;
        this.flipTile.scale.set(sx, 1, sz);
        (this.flipTile.material as THREE.MeshBasicMaterial).color.copy(worldColor(fr, fc, tmpC));
      }
      SEEDS.forEach((s, i) => {
        const dot = this.seedDots[i];
        dot.scale.setScalar(this.seeds[i] ? 0.55 : 1 + Math.sin(time * 3 + i) * 0.08);
        this.seedDotLabels[i].visible = !this.seeds[i];
        const show = !this.seeds[i] && this.flipT < 0 && this.rain === s.rain && this.cold === s.cold;
        const g = this.seedOnDisc[i];
        g.visible = show;
        g.position.set(0, 0.62 + Math.sin(time * 2.6) * 0.08, 0);
        g.rotation.y = time * 1.5;
        this.seedDiscLabels[i].visible = show;
        const orb = this.seedOrbit[i];
        orb.visible = this.seeds[i];
        const a = time * 2 + (i * Math.PI * 2) / 3;
        orb.position.set(this.here.x + Math.cos(a) * 0.55, this.here.y + 0.1, this.here.z + Math.sin(a) * 0.55);
      });
    } else if (lock === 3) {
      this.beyondStar.rotation.y = time * 1.3;
      this.beyondStar.rotation.x = time * 0.7;
      this.beyondHalo.scale.setScalar(1 + Math.sin(time * 2.2) * 0.08 + this.holdT * 0.25);
    }
  }

  protected stageShared(): SharedField[] {
    return [
      {
        key: 'game',
        kind: 'any',
        get: () => [this.game, ...this.moves],
        set: (v) => {
          const [game, ...moves] = (v as number[]).map(Number);
          if (game > this.game) this.startGame(game);
          if (game === this.game) this.moves = moves;
          this.waitT = 0;
        },
      },
      {
        key: 'sky',
        kind: 'any',
        get: () => [this.skyRound, ...this.glued.map(Number)],
        set: (v) => {
          const [round, ...on] = (v as number[]).map(Number);
          if (this.lockIndex === 2 && round > this.skyRound) this.startSky(round);
          if (round === this.skyRound && on.length === this.glued.length) this.glued = on.map(Boolean);
        },
      },
      {
        key: 'world',
        kind: 'any',
        get: () => [this.rain, this.cold],
        set: (v) => {
          const a = v as number[];
          this.rain = Math.max(0, Math.min(STEPS - 1, Number(a[0])));
          this.cold = Math.max(0, Math.min(STEPS - 1, Number(a[1])));
        },
      },
      {
        key: 'seeds',
        kind: 'max',
        get: () => this.seeds.slice(),
        set: (v) => {
          const a = v as boolean[];
          this.seeds = this.seeds.map((s, i) => s || Boolean(a[i]));
        },
      },
    ];
  }
}
