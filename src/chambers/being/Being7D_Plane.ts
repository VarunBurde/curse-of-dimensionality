import * as THREE from 'three';
import { ChamberUpdateResult, InputState, PowerId, SharedField } from '../../core/types';
import { BeingStage } from './BeingStage';
import { glowMat, smooth, textSprite } from '../human/WorldKit';

/**
 * 7D as a BEING · THE FOLDED PLANE. Every world that could have grown from our one beginning lies
 * on one silver sheet, and you glide above it (WASD). Going world by world is slow: a 7D being
 * simply folds the sheet so two far-apart worlds touch.
 *
 *  I    Origin touches infinity (the old law-fold crease): the shrine sits at the far edge,
 *       endlessly far by walking. Stand in the glowing ring and hold SPACE: the far half of the
 *       plane folds over the hinge until the shrine lands right beside you.
 *  II   Three seeds, three worlds: the plane is a map of worlds (rain × cold). Move the white
 *       frame (Q / E drier / wetter, Z / C warmer / colder), press SPACE: that world folds onto
 *       yours (the disc in the middle). The seed that grows there appears on your disc.
 *  III  Fold in half, then half again: hold Z (right half onto left), then C (front half onto
 *       back). The four corner lamps meet and light up.
 *  BREAKOUT  Past the plane's far edge glows a star from a different beginning: hold SPACE there.
 */

const HX = 7; // the plane: x from −HX to +HX
const HZ = 4.5; // z from −HZ (far) to +HZ (near)
const Y_LR = 0.02; // tiny lifts so folded layers never flicker on top of each other
const Y_TB = 0.08;
const SPEED = 4.4;
const BOB = 0.85;
const TEX_PX = 80; // texture pixels per plane unit

// Lock I · the crease
const RING_AT = new THREE.Vector3(-5.8, 0, 0.4);
const RING_R = 0.95;
const SHRINE_AT = new THREE.Vector3(5.8, 0, -1.4); // on the far half; it lands at (−5.8, −1.4)
const FOLD_RATE = 1.35;
const UNFOLD_RATE = 0.45;
const ENDLESS_FROM = -2.6;
const ENDLESS_WALL = -0.9;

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

// Lock III · four corner lamps
const LAMP_INSET = 0.55;
const QFOLD_RATE = 0.62;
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
  private px = RING_AT.x;
  private pz = RING_AT.z;
  private here = new THREE.Vector3();

  // Lock I
  private foldA = 0;
  private myFold = false;
  // Lock II
  private rain = START_WORLD[0];
  private cold = START_WORLD[1];
  private aimRain = START_WORLD[0];
  private aimCold = START_WORLD[1];
  private seeds = [false, false, false];
  private flipT = -1;
  private flipFrom: [number, number] = [0, 0];
  // Lock III
  private q1 = 0;
  private q2 = 0;
  private litT = -1;
  // What the sheet shows right now (eases toward the puzzle's folds)
  private visLR = 0;
  private visTB = 0;
  private powerFlash = 0;

  private sheetMat!: THREE.MeshBasicMaterial;
  private backMat!: THREE.MeshBasicMaterial;
  private silverTex!: THREE.CanvasTexture;
  private endlessTex!: THREE.CanvasTexture;
  private worldTex!: THREE.CanvasTexture;
  private lrFar = new THREE.Group();
  private lrNear = new THREE.Group();
  private tbPivot = new THREE.Group();
  private hingeLR!: THREE.Mesh;
  private hingeTB!: THREE.Mesh;

  private lock1Group = new THREE.Group();
  private ring!: THREE.Mesh;
  private shrine!: THREE.Group;
  private shrineLabel!: THREE.Sprite;
  private farLabel!: THREE.Sprite;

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

  private lock3Group = new THREE.Group();
  private lamps: { g: THREE.Group; flame: THREE.Mesh; halo: THREE.Mesh; corner: THREE.Vector3; spread: THREE.Vector3 }[] = [];
  private burst!: THREE.Mesh;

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
    this.buildLock1();
    this.buildLock2();
    this.buildLock3();
    this.buildEnd();
  }

  private buildSheet(): void {
    this.silverTex = canvasTex((c, cw, ch) => {
      silverBase(c, cw, ch);
      gridLines(c, 0, cw, ch);
      border(c, cw, ch);
    });
    // Lock I: the far half gets endlessly far (its lines bunch up toward an edge you never reach)
    this.endlessTex = canvasTex((c, cw, ch) => {
      silverBase(c, cw, ch);
      const half = cw / 2;
      const haze = c.createLinearGradient(half, 0, cw, 0);
      haze.addColorStop(0, 'rgba(255,255,255,0)');
      haze.addColorStop(1, 'rgba(200,215,255,0.25)');
      c.fillStyle = haze;
      c.fillRect(half, 0, half, ch);
      gridLines(c, 0, half, ch);
      c.strokeStyle = 'rgba(220,232,255,0.85)';
      c.lineWidth = 3;
      for (let k = 1; k <= 9; k++) {
        const x = half + half * (1 - Math.pow(0.5, k));
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x, ch);
        c.stroke();
      }
      for (let y = 0; y <= ch + 0.5; y += TEX_PX) {
        c.beginPath();
        c.moveTo(half, y);
        c.lineTo(cw, y);
        c.stroke();
      }
      border(c, cw, ch);
    });
    this.worldTex = canvasTex((c, cw, ch) => this.drawWorldMap(c, cw, ch));

    this.sheetMat = new THREE.MeshBasicMaterial({ map: this.endlessTex, side: THREE.FrontSide });
    this.backMat = new THREE.MeshBasicMaterial({ map: this.silverTex, color: 0xc7b8ff, side: THREE.BackSide });
    const quad = (x0: number, x1: number, z0: number, z1: number) => {
      const g = new THREE.Group();
      const geo = quadGeo(x0, x1, z0, z1);
      g.add(new THREE.Mesh(geo, this.sheetMat), new THREE.Mesh(geo, this.backMat));
      return g;
    };
    // TL stays put; the right half (TR, BR) folds over x = 0; the near half (BL, BR) over z = 0
    const r = this.root;
    r.add(quad(-HX, 0, -HZ, 0));
    this.lrFar.position.set(0, Y_LR, 0);
    const tr = quad(0, HX, -HZ, 0);
    tr.position.y = -Y_LR;
    this.lrFar.add(tr);
    r.add(this.lrFar);
    this.tbPivot.position.set(0, Y_TB, 0);
    const bl = quad(-HX, 0, 0, HZ);
    bl.position.y = -Y_TB;
    this.tbPivot.add(bl);
    this.lrNear.position.set(0, Y_LR - Y_TB, 0);
    const br = quad(0, HX, 0, HZ);
    br.position.y = -Y_LR;
    this.lrNear.add(br);
    this.tbPivot.add(this.lrNear);
    r.add(this.tbPivot);

    this.hingeLR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 2 * HZ + 0.2), glowMat(0x7df9ff));
    this.hingeLR.position.set(0, 0.06, 0);
    this.hingeTB = new THREE.Mesh(new THREE.BoxGeometry(HX + 0.1, 0.1, 0.14), glowMat(0x7df9ff));
    this.hingeTB.position.set(-HX / 2, 0.1, 0);
    r.add(this.hingeLR, this.hingeTB);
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

  private buildLock1(): void {
    const g = this.lock1Group;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(RING_R - 0.16, RING_R, 44).rotateX(-Math.PI / 2), glowMat(0xffd166));
    this.ring.position.set(RING_AT.x, 0.07, RING_AT.z);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(RING_R - 0.16, 44).rotateX(-Math.PI / 2), glowMat(0xffd166, 0.22));
    glow.position.set(RING_AT.x, 0.065, RING_AT.z);
    this.shrine = new THREE.Group();
    const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(0.42, 0.12, 64, 10), new THREE.MeshBasicMaterial({ color: 0xff7af5, wireframe: true }));
    knot.position.y = 0.25;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.22, 20), glowMat(0xf5c451));
    base.position.y = -0.55;
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), glowMat(0xffc8f5));
    core.position.y = 0.25;
    this.shrine.add(knot, base, core);
    this.shrineLabel = textSprite('THE SHRINE', '#f9a8d4', 2.6, 'at the far edge');
    this.farLabel = textSprite('ENDLESSLY FAR →', '#e0e7ff', 3.0, 'you could walk forever and never get there');
    this.farLabel.position.set(3.4, 0.45, 2.7);
    g.add(this.ring, glow, this.shrine, this.shrineLabel, this.farLabel);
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

  private buildLock3(): void {
    const g = this.lock3Group;
    const corners: [number, number][] = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    for (const [sx, sz] of corners) {
      const lamp = new THREE.Group();
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.14, 0.16, 16), glowMat(0xd97706));
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.36, 12), glowMat(0x94a3b8));
      flame.position.y = 0.24;
      const halo = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), glowMat(0xfde047, 0.3));
      halo.position.y = 0.22;
      halo.visible = false;
      lamp.add(bowl, flame, halo);
      lamp.scale.setScalar(1.6);
      g.add(lamp);
      this.lamps.push({
        g: lamp,
        flame,
        halo,
        corner: new THREE.Vector3(sx * (HX - LAMP_INSET), 0, sz * (HZ - LAMP_INSET)),
        spread: new THREE.Vector3(sx * 0.45, 0, sz * 0.45),
      });
    }
    this.burst = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.78, 40).rotateX(-Math.PI / 2), glowMat(0xfde047, 0.8));
    this.burst.visible = false;
    g.add(this.burst);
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

  // ───────────── folding ─────────────

  /** Where a point of the flat sheet (x, z) is now that the sheet is folded. */
  private foldPoint(x: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    let px = x;
    let py = 0;
    let pz = z;
    if (x > 0) {
      // the right half turns over the hinge at x = 0
      const c = Math.cos(this.visLR);
      const s = Math.sin(this.visLR);
      const rx = px;
      const ry = py - Y_LR;
      px = rx * c - ry * s;
      py = Y_LR + rx * s + ry * c;
    }
    if (z > 0) {
      // the near half turns over the hinge at z = 0
      const c = Math.cos(this.visTB);
      const s = Math.sin(this.visTB);
      const ry = py - Y_TB;
      const rz = pz;
      py = Y_TB + ry * c + rz * s;
      pz = -ry * s + rz * c;
    }
    return out.set(px, py, pz);
  }

  private shrinePos(out: THREE.Vector3): THREE.Vector3 {
    this.foldPoint(SHRINE_AT.x, SHRINE_AT.z, out);
    out.y += 0.95;
    return out;
  }

  private folded(): boolean {
    return this.foldA >= Math.PI - 0.03;
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    if (lock === 0) {
      this.ctx.grantPower('fold');
      this.foldA = 0;
      this.px = RING_AT.x;
      this.pz = RING_AT.z;
      this.sheetMat.map = this.endlessTex;
      this.camPos.set(-3.1, 12.4, 10.6);
      this.camLook.set(-3.1, 0, 0.3);
    } else if (lock === 1) {
      this.rain = this.aimRain = START_WORLD[0];
      this.cold = this.aimCold = START_WORLD[1];
      // Co-op: the seeds are shared (and only go forward), so R keeps them for the team
      if (this.teamSize <= 1) this.seeds = [false, false, false];
      this.flipT = -1;
      this.px = -1.9;
      this.pz = 0.2;
      this.sheetMat.map = this.worldTex;
      this.camPos.set(-3.1, 13.6, 8.6);
      this.camLook.set(-3.1, 0, 0.5);
    } else if (lock === 2) {
      this.q1 = 0;
      this.q2 = 0;
      this.litT = -1;
      this.px = -3.4;
      this.pz = 2.2;
      this.sheetMat.map = this.silverTex;
      this.camPos.set(-3.1, 12.4, 10.6);
      this.camLook.set(-3.1, 0, 0.3);
    } else {
      this.q1 = 0;
      this.q2 = 0;
      this.px = 0;
      this.pz = 2.0;
      this.sheetMat.map = this.silverTex;
      this.camPos.set(-3.1, 12.0, 10.8);
      this.camLook.set(-3.1, 0, -0.2);
    }
  }

  protected resetLockState(): void {
    if (this.lockIndex === 0) {
      this.foldA = 0;
      this.myFold = false;
      this.px = RING_AT.x;
      this.pz = RING_AT.z;
    } else if (this.lockIndex === 1) {
      this.rain = this.aimRain = START_WORLD[0];
      this.cold = this.aimCold = START_WORLD[1];
      this.seeds = [false, false, false];
      this.flipT = -1;
      this.px = -1.9;
      this.pz = 0.2;
    } else if (this.lockIndex === 2) {
      this.q1 = 0;
      this.q2 = 0;
      this.litT = -1;
    } else {
      this.px = 0;
      this.pz = 2.0;
    }
  }

  protected focus(): THREE.Vector3 {
    return this.here.set(this.px, BOB + Math.sin(this.elapsed * 2.5) * 0.08, this.pz);
  }

  usablePowers(): PowerId[] {
    return ['fold'];
  }

  protected hints(): string[] {
    return [
      'You start in the glowing ring: stay in it and hold SPACE. The far half of the plane folds over until the shrine lands right beside you. Then walk onto it (W).',
      'Each seed grows in one world: its coloured dot on the map. Move the white frame onto that world with Q / E (drier / wetter) and Z / C (warmer / colder), press SPACE to fold it onto your disc, then walk onto the seed.',
      'Hold Z until the right half has folded onto the left. Then hold C until the front half has folded onto the back. All four lamps meet and light up.',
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
    let pushingFar = false;

    if (lock === 0) {
      const isFolded = this.folded();
      // Before the fold, the far half is endlessly far: you slow to a crawl and never get there
      if (!isFolded && mx > 0 && this.px > ENDLESS_FROM) {
        speed *= Math.max(0.04, Math.min(1, (ENDLESS_WALL - this.px) / (ENDLESS_WALL - ENDLESS_FROM)));
        pushingFar = true;
      }
      nx = this.px + (mx / len) * speed * dt;
      nz = this.pz + (mz / len) * speed * dt;
      nx = Math.max(-HX + 0.25, Math.min(isFolded ? -0.4 : ENDLESS_WALL, nx));
      nz = Math.max(-HZ + 0.2, Math.min(HZ - 0.2, nz));
      const inRing = Math.hypot(this.px - RING_AT.x, this.pz - RING_AT.z) < RING_R;
      const holding = this.held(input, 'Space');
      if (!isFolded) {
        if (inRing && holding) {
          this.foldA = Math.min(Math.PI, this.foldA + FOLD_RATE * dt);
          this.myFold = true;
          this.powerFlash = 0.2;
          if (this.folded()) {
            this.foldA = Math.PI;
            this.ctx.audio.playPulse(784, 0.24, 'triangle');
            this.ctx.notifyCenterToast('THE FAR EDGE IS RIGHT BESIDE YOU!', 2);
          }
        } else if (this.myFold && this.foldA > 0) {
          this.foldA = Math.max(0, this.foldA - UNFOLD_RATE * dt);
          if (this.foldA === 0) this.myFold = false;
        }
      }
      const s = this.shrinePos(tmpA);
      const dist = Math.hypot(this.px - s.x, this.pz - s.z);
      if (this.folded() && dist < 0.85) solveNow = 0;
      const deg = Math.round((this.foldA * 180) / Math.PI);
      metric = `FOLD: ${deg}° OF 180°\nTHE SHRINE: ${this.folded() ? `${dist.toFixed(1)} STEPS AWAY` : 'ENDLESSLY FAR, IF YOU WALK'}`;
      if (this.folded()) {
        const dx = s.x - this.px;
        const dz = s.z - this.pz;
        const key = Math.abs(dz) > Math.abs(dx) ? (dz < 0 ? 'W' : 'S') : dx < 0 ? 'A' : 'D';
        prompt = `THE SHRINE LANDED RIGHT BESIDE YOU · WALK ONTO IT (${key})`;
      } else if (pushingFar) {
        prompt = 'IT’S ENDLESSLY FAR · FOLD THE PLANE INSTEAD';
      } else if (inRing) {
        prompt = holding ? 'FOLDING THE PLANE… KEEP HOLDING SPACE' : 'HOLD SPACE · FOLD THE FAR HALF OF THE PLANE OVER TO YOU';
      } else {
        prompt = 'GO BACK INTO THE GLOWING RING (WASD), THEN HOLD SPACE';
      }
      this.visLR = Math.PI * smooth(this.foldA / Math.PI);
      this.visTB += (0 - this.visTB) * Math.min(1, dt * 6);
    } else {
      nx = Math.max(-HX + 0.25, Math.min(HX - 0.25, this.px + (mx / len) * speed * dt));
      nz = Math.max(-HZ + 0.2, Math.min(HZ - 0.2, this.pz + (mz / len) * speed * dt));
    }

    if (lock === 1) {
      const r = this.tickWorlds(dt, input);
      prompt = r.prompt;
      metric = r.metric;
      if (this.seeds.every(Boolean)) solveNow = 1;
      this.visLR += (0 - this.visLR) * Math.min(1, dt * 6);
      this.visTB += (0 - this.visTB) * Math.min(1, dt * 6);
    } else if (lock === 2) {
      const zHeld = this.held(input, 'KeyZ');
      const cHeld = this.held(input, 'KeyC');
      if (zHeld && this.q1 < 1) {
        this.q1 = Math.min(1, this.q1 + QFOLD_RATE * dt);
        this.powerFlash = 0.2;
      }
      if (cHeld) {
        if (this.q1 >= 0.97) {
          if (this.q2 < 1) {
            this.q2 = Math.min(1, this.q2 + QFOLD_RATE * dt);
            this.powerFlash = 0.2;
          }
        } else if (this.pressed(input, 'KeyC')) {
          this.ctx.audio.playErrorThud();
          this.ctx.notifyCenterToast('FIRST FOLD IT IN HALF THE OTHER WAY · HOLD Z', 1.8);
        }
      }
      if (this.q1 >= 0.97) this.q1 = Math.max(this.q1, 1);
      if (this.q2 >= 0.97) this.q2 = Math.max(this.q2, 1);
      const met = this.q1 >= 0.97 && this.q2 >= 0.97;
      if (met && this.litT < 0) {
        this.litT = 0;
        this.ctx.audio.playPulse(880, 0.26, 'triangle');
        this.ctx.notifyCenterToast('ALL FOUR LAMPS MEET · THEY LIGHT UP!', 1.8);
      }
      if (this.litT >= 0) {
        this.litT += dt;
        if (this.litT > 1.1) solveNow = 2;
      }
      this.visLR = Math.PI * smooth(this.q1);
      this.visTB = Math.PI * smooth(this.q2);
      const together = this.lampsTogether();
      metric = `FOLD 1 (Z): ${Math.round(this.q1 * 100)}% · FOLD 2 (C): ${Math.round(this.q2 * 100)}%\nLAMPS TOGETHER: ${together} OF 4`;
      prompt = met
        ? 'ALL FOUR CORNERS MEET · THE LAMPS LIGHT UP!'
        : this.q1 < 0.97
          ? zHeld
            ? 'FOLDING… KEEP HOLDING Z'
            : 'HOLD Z · FOLD THE PLANE IN HALF (THE RIGHT HALF OVER THE LEFT)'
          : cHeld
            ? 'FOLDING… KEEP HOLDING C'
            : 'NOW HOLD C · FOLD IT IN HALF AGAIN (THE FRONT HALF OVER THE BACK)';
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
      this.visLR += (0 - this.visLR) * Math.min(1, dt * 5);
      this.visTB += (0 - this.visTB) * Math.min(1, dt * 5);
    }

    this.px = nx;
    this.pz = nz;
    if (solveNow >= 0) this.solve(solveNow);

    this.updateScene(t);
    return {
      metricText: metric,
      centerPrompt: prompt,
      warpPulse: warp,
      strainLevel: 0.12 + (this.visLR / Math.PI) * 0.3 + warp * 0.5,
      activePowers: this.powerFlash > 0 ? ['fold'] : [],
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

  private lampsTogether(): number {
    let best = 0;
    for (const a of this.lamps) {
      let n = 0;
      for (const b of this.lamps) if (Math.hypot(a.g.position.x - b.g.position.x, a.g.position.z - b.g.position.z) < 1.5) n++;
      best = Math.max(best, n);
    }
    return best;
  }

  private updateScene(time: number): void {
    const lock = this.lockIndex;
    this.focus();
    this.lrFar.rotation.z = this.visLR;
    this.lrNear.rotation.z = this.visLR;
    this.tbPivot.rotation.x = -this.visTB;
    const hingePulse = 0.75 + Math.sin(time * 4) * 0.25;
    this.hingeLR.visible = (lock === 0 && !this.folded()) || (lock === 2 && this.q1 < 0.97);
    this.hingeLR.scale.set(hingePulse, 1, 1);
    this.hingeTB.visible = lock === 2 && this.q1 >= 0.97 && this.q2 < 0.97;
    this.hingeTB.scale.set(1, 1, hingePulse);
    this.lock1Group.visible = lock === 0;
    this.lock2Group.visible = lock === 1;
    this.lock3Group.visible = lock === 2;
    this.endGroup.visible = lock === 3;
    for (const o of this.seedOrbit) o.visible = false;

    if (lock === 0) {
      const s = this.shrinePos(tmpA);
      this.shrine.position.copy(s);
      this.shrine.rotation.y = time * 1.4;
      this.shrineLabel.position.set(s.x, s.y + 1.3, s.z);
      this.farLabel.visible = this.foldA < 0.15;
      const inRing = Math.hypot(this.px - RING_AT.x, this.pz - RING_AT.z) < RING_R;
      this.ring.scale.setScalar(inRing ? 1 + Math.sin(time * 5) * 0.04 : 1);
    } else if (lock === 1) {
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
    } else if (lock === 2) {
      const met = this.litT >= 0;
      const k = smooth(Math.min(this.q1, this.q2));
      for (const l of this.lamps) {
        this.foldPoint(l.corner.x, l.corner.z, tmpA);
        l.g.position.set(tmpA.x + l.spread.x * k, tmpA.y + 0.26, tmpA.z + l.spread.z * k);
        (l.flame.material as THREE.MeshBasicMaterial).color.set(met ? 0xfde047 : 0xcbd5e1);
        l.flame.scale.setScalar(met ? 1.5 + Math.sin(time * 9) * 0.1 : 0.75);
        l.halo.visible = met;
      }
      this.burst.visible = met;
      if (met) {
        this.foldPoint(-(HX - LAMP_INSET), -(HZ - LAMP_INSET), tmpA);
        this.burst.position.set(tmpA.x, tmpA.y + 0.2, tmpA.z);
        this.burst.scale.setScalar(1 + this.litT * 2.2);
        (this.burst.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.85 - this.litT * 0.7);
      }
    } else {
      this.beyondStar.rotation.y = time * 1.3;
      this.beyondStar.rotation.x = time * 0.7;
      this.beyondHalo.scale.setScalar(1 + Math.sin(time * 2.2) * 0.08 + this.holdT * 0.25);
    }
  }

  protected stageShared(): SharedField[] {
    return [
      { key: 'foldA', kind: 'any', get: () => Math.round(this.foldA * 1000) / 1000, set: (v) => (this.foldA = Number(v)) },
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
      { key: 'q1', kind: 'any', get: () => Math.round(this.q1 * 1000) / 1000, set: (v) => (this.q1 = Number(v)) },
      { key: 'q2', kind: 'any', get: () => Math.round(this.q2 * 1000) / 1000, set: (v) => (this.q2 = Number(v)) },
    ];
  }
}
