import * as THREE from 'three';
import { AudioHooks, ChamberUpdateResult, InputState, PowerId, SharedField } from '../../core/types';
import { BeingStage } from './BeingStage';
import { clamp01, glowMat, lerp, smooth, textSprite } from '../human/WorldKit';
import { Shells } from './eleven/Shells';
import { GUESTS } from '../../core/ElevenDirections';
import { partName, partOwner } from '../../core/TeamParts';
import { keepsTime } from '../human/Pushes';
import { bubbleMaterial, miniGalaxy, radiance } from '../human/ocean/Cosmic';
import { Bacterium1D, Flatworm2D } from '../../entities/DimensionalBeings';
import { playTaraRhythm, setLoopRevealed, TARA_RHYTHM, taraAt, TaraMoment } from '../../core/TaraStory';
import { drawTaraScene } from '../../ui/TaraArt';

/**
 * 11D as a BEING · THE BREATH. The top of the ladder: whole universes float like bubbles and
 * sheets, rising and sinking with a great slow breath (Mahā-Viṣṇu is shown only as that breath of
 * light, never as a figure).
 *
 *  I    What can hold what: a loop holds a dot on a page, a shell holds a dot in a room. In M-theory's
 *       ten directions a 7-sphere holds a sheet (M2) and a 4-sphere holds a 5-sheet (M5): guest and
 *       shell always add up to nine. Offer a shell (A / D) and close it (SPACE).
 *  II   Send your light down: four windows into 0D, 1D, 2D and 3D, each with a little spark still
 *       climbing. Choose a window (A / D) and send it your light (SPACE). All four. The 3D window
 *       shows Tārā, old now, on her porch: your light rings her bell in your rhythm. The 0D window
 *       shows a spark hearing a song for the first time: the SAME rhythm. It was you, all along.
 *  III  The eleventh dimension grows: the thin string to the far shore is a membrane wrapped round
 *       the 11th dimension. Turn the string coupling up (E) and that hidden circle grows until the
 *       string is a tube you can glide along (D); too strong and it swells into the other universes
 *       (Witten 1995: strongly coupled string theory grows an 11th dimension and becomes M-theory).
 *       (The bubble-universes still rise and sink round it with the breath.)
 *  FINALE  Hold SPACE: everything (bubbles, sheets, windows, stars) folds back into one bright
 *       point, smaller than the smallest. You are home.
 */

const P = new THREE.Vector3(2.2, 0.2, 0); // the middle of everything (where it all folds home)
const BASE_POS = new THREE.Vector3(-2.4, 1.5, 16);
const BASE_LOOK = new THREE.Vector3(-2.4, 0.3, 0);
const FINALE_POS = new THREE.Vector3(-2.2, 1.3, 13.5);
const HOME_POS = new THREE.Vector3(0.6, 0.8, 9.5);

// Lock I: the sheets (branes)
const SHEET_C = new THREE.Vector3(2.2, -0.4, -1);
const SHEET_W = 10;
const SHEET_H = 5;
const SHEET_TILT = -1.05; // leaning back, so you see both sheets from the front
const GAP0 = 5.6;

// Lock II: the windows
const WIN_Y = -1.4;
const WIN_X = [-2.8, 0.4, 3.6, 6.8];
const HOVER_Y = 2.1;
const WINDOWS: { tag: string; sub: string; color: number; css: string; name: string }[] = [
  { tag: '0D', sub: 'a single point', color: 0xffffff, css: '#ffffff', name: '0D, THE SINGLE POINT' },
  { tag: '1D', sub: 'a line', color: 0x7dd3fc, css: '#7dd3fc', name: '1D, THE LINE' },
  { tag: '2D', sub: 'a flat world', color: 0xfcd34d, css: '#fcd34d', name: '2D, THE FLAT WORLD' },
  { tag: '3D', sub: 'your sister, at home', color: 0x6ee7b7, css: '#6ee7b7', name: '3D, TĀRĀ’S PORCH' },
];
// The 3D window is Tārā's picture, bigger than the others
const TARA_W = 3.9;
const TARA_H = 2.6;
/** Seconds after your rhythm reaches 0D when the little spark claps it back. */
const SONG_ANSWER = 2.1;
/** The 0D rings keep softly pulsing the rhythm this often (while the windows are open). */
const SONG_PERIOD = 6.5;
/** A closer look (seconds, from SPACE) when you send your light to 0D or to Tārā. */
const CLOSE_LOOK = [5.6, 0, 0, 5.2];
const TARA_FALLBACK: TaraMoment = { age: 52, scene: 'porch', night: true, line: 'Tārā is sitting on the porch at dusk, listening.' };

// Lock III: the bubbles
const SHORE_A = -5.4;
const SHORE_B = 9.4;
const N_BUB = 6;
const BUB_R = 0.82;
const AMP = 1.5;
const BREATH = 7; // seconds per breath
const LEVEL = 0.6; // "level" when the heights differ by less than this
const PHASES = [0.0, 1.3, 2.5, 3.9, 5.1, 6.4];
const BUB_COLORS = [0x9ad7ff, 0xf9a8d4, 0xa7f3d0, 0xfde68a, 0xc4b5fd, 0xfbcfe8];
const HOP_S = 0.42;
/** Lock III: the 11th dimension's radius grows with the string coupling (Witten 1995). */
const tubeRadius = (g: number) => 0.04 + 1.1 * g;
const TUBE_MIN = 0.42;
const TUBE_MAX = 0.8;

// The finale: where each part waits while everything folds home
// (each part's middle, then where that middle goes and how small it gets: three bands round you)
const WIN_C = new THREE.Vector3(2.0, -1.4, 0);
const BUB_C = new THREE.Vector3(2.0, -0.8, 0);
const FIN_SHEETS = new THREE.Vector3(2.2, 0.5, -4.5);
const FIN_PORTALS = new THREE.Vector3(2.2, -2.3, 0.6);
const FIN_BUBBLES = new THREE.Vector3(2.2, 2.5, -1.2);
const FINALE_S = 3;

interface Win {
  group: THREE.Group;
  ring: THREE.Mesh;
  glow: THREE.Sprite;
  beam: THREE.Mesh;
  orb: THREE.Mesh;
  sentLabel: THREE.Sprite;
  label: THREE.Sprite;
  anim: number;
  /** Its light has landed (and the window has answered). */
  heard: boolean;
}

interface Bub {
  group: THREE.Group;
  mat: THREE.ShaderMaterial;
  ring: THREE.Mesh;
  x: number;
}

/** A flat window frame (w × h inside, t thick). */
function rectFrame(w: number, h: number, t: number): THREE.ShapeGeometry {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 - t, -h / 2 - t);
  s.lineTo(w / 2 + t, -h / 2 - t);
  s.lineTo(w / 2 + t, h / 2 + t);
  s.lineTo(-w / 2 - t, h / 2 + t);
  s.closePath();
  const hole = new THREE.Path();
  hole.moveTo(-w / 2, -h / 2);
  hole.lineTo(-w / 2, h / 2);
  hole.lineTo(w / 2, h / 2);
  hole.lineTo(w / 2, -h / 2);
  hole.closePath();
  s.holes.push(hole);
  return new THREE.ShapeGeometry(s);
}

/** Tārā on her porch, painted on a canvas: redrawn ~10×/s while something in it moves. */
class TaraPicture {
  static readonly W = 240;
  static readonly H = 160;
  readonly tex: THREE.CanvasTexture;
  /** When your light reached her (seconds), or −1. */
  private heardAt = -1;
  private c: CanvasRenderingContext2D;
  private drawnAt = -99;
  private dirty = true;

  constructor() {
    const cv = document.createElement('canvas');
    cv.width = TaraPicture.W * 2;
    cv.height = TaraPicture.H * 2;
    this.c = cv.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    this.draw(0);
  }

  /** Her age depends on the 9D choice, so ask every time. */
  moment(): TaraMoment {
    return taraAt(11) ?? TARA_FALLBACK;
  }

  /** Your light reached her at `t` (−1: not yet). */
  hear(t: number): void {
    this.heardAt = t;
    this.dirty = true;
  }

  /** Paint it again next frame (her age may have changed). */
  refresh(): void {
    this.dirty = true;
  }

  /** `live`: keep it moving (stars, her sparkle); otherwise the last picture stays. */
  update(t: number, live: boolean): void {
    const since = this.heardAt >= 0 ? t - this.heardAt : -1;
    const ringing = since >= 0 && since < 2.4;
    if (!this.dirty && !live && !ringing) return;
    if (!this.dirty && t - this.drawnAt < (ringing ? 1 / 30 : 0.1)) return;
    this.draw(t);
  }

  private draw(t: number): void {
    const { W, H } = TaraPicture;
    const c = this.c;
    c.setTransform(2, 0, 0, 2, 0, 0);
    const since = this.heardAt >= 0 ? t - this.heardAt : -1;
    // The bell rings on each beat of the rhythm
    const ringing = since >= 0 && TARA_RHYTHM.some((b) => since >= b && since < b + 0.2);
    const m = this.moment();
    drawTaraScene(c, W, H, m, { t, mood: since >= 0 ? 'happy' : undefined, ringing });
    if (since >= 0) {
      // Your light, reaching down to her porch
      const k = since < 2.4 ? 1 : 0.5;
      const g = c.createRadialGradient(W * 0.44, -10, 4, W * 0.44, -10, H * 1.05);
      g.addColorStop(0, `rgba(255, 236, 170, ${0.6 * k})`);
      g.addColorStop(1, 'rgba(255, 236, 170, 0)');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    }
    // Her name tag, top left
    const tag = `TĀRĀ, ${m.age}`;
    c.font = 'bold 11px "Space Grotesk", sans-serif';
    const tw = c.measureText(tag).width;
    c.fillStyle = 'rgba(6, 10, 20, 0.8)';
    c.beginPath();
    c.roundRect(5, 5, tw + 14, 19, 6);
    c.fill();
    c.strokeStyle = '#6ee7b7';
    c.lineWidth = 1;
    c.stroke();
    c.fillStyle = '#6ee7b7';
    c.textBaseline = 'middle';
    c.fillText(tag, 12, 15);
    this.drawnAt = t;
    this.dirty = false;
    this.tex.needsUpdate = true;
  }
}

/**
 * The 0D window: a tiny spark in the dark. When your light arrives, gold rings fall in on the beats
 * of Tārā's rhythm… and the spark claps it back (white rings, the very notes you tapped at 0D).
 */
class SparkSong {
  readonly group = new THREE.Group();
  private heardAt = -1;
  private gold: THREE.Mesh[] = [];
  private white: THREE.Mesh[] = [];
  private answered = 4;

  constructor(private core: THREE.Object3D, private radius: number) {
    this.group.add(core);
    const geo = new THREE.RingGeometry(0.86, 1, 48);
    for (let k = 0; k < 8; k++) {
      const m = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({ color: k < 4 ? 0xfde68a : 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
      );
      m.position.z = 0.02 + k * 0.002;
      m.visible = false;
      (k < 4 ? this.gold : this.white).push(m);
      this.group.add(m);
    }
  }

  /** Your light arrives. `answer`: the spark claps back out loud (quiet when it happened before you joined). */
  hear(t: number, answer: boolean): void {
    this.heardAt = t;
    this.answered = answer ? 0 : 4;
  }

  reset(): void {
    this.heardAt = -1;
    this.answered = 4;
  }

  update(t: number, live: boolean, audio: AudioHooks): void {
    const since = this.heardAt >= 0 ? t - this.heardAt : -1;
    let flash = 0;
    for (const m of this.gold) m.visible = false;
    for (const m of this.white) m.visible = false;
    if (since >= 0) {
      const cycle = Math.floor(since / SONG_PERIOD);
      const local = since - cycle * SONG_PERIOD;
      const strength = cycle === 0 ? 1 : live ? 0.4 : 0;
      TARA_RHYTHM.forEach((b, k) => {
        // Your beat falls in from the edge…
        const ag = (local - b) / 0.7;
        if (strength > 0 && ag >= 0 && ag < 1) {
          const m = this.gold[k];
          m.visible = true;
          m.scale.setScalar(this.radius * (1 - 0.82 * smooth(ag)));
          (m.material as THREE.MeshBasicMaterial).opacity = strength * 0.95 * (1 - ag * 0.6);
        }
        // …and the spark claps it back
        const aw = (local - SONG_ANSWER - b) / 0.9;
        if (strength > 0 && aw >= 0 && aw < 1) {
          const m = this.white[k];
          m.visible = true;
          m.scale.setScalar(this.radius * (0.12 + 0.88 * aw));
          (m.material as THREE.MeshBasicMaterial).opacity = strength * (1 - aw);
          if (aw < 0.3) flash = Math.max(flash, strength * (1 - aw / 0.3));
        }
      });
      // The spark's answer: the same notes you tapped at 0D, long ago
      while (this.answered < 4 && since >= SONG_ANSWER + TARA_RHYTHM[this.answered]) {
        if (since - (SONG_ANSWER + TARA_RHYTHM[this.answered]) < 0.4) audio.playPulse(392 + this.answered * 66, 0.22, 'triangle');
        this.answered++;
      }
    }
    const lit = since >= 0 ? 1.3 : 1;
    this.core.scale.setScalar(lit + Math.sin(t * 3) * 0.2 + flash * 0.8);
  }
}

/** A soft grid painted on a sheet-universe. */
function gridTexture(css: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(255,255,255,0.10)';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = css;
  g.globalAlpha = 0.85;
  g.lineWidth = 3;
  for (let i = 0; i <= 8; i++) {
    const p = (i / 8) * 256;
    g.beginPath();
    g.moveTo(p, 0);
    g.lineTo(p, 256);
    g.stroke();
    g.beginPath();
    g.moveTo(0, p);
    g.lineTo(256, p);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Being11D_Breath extends BeingStage {
  // Lock I
  private shells = new Shells(new THREE.Vector3(2, 1.4, 0));
  /** Closings so far, by anyone (shared). */
  private closings = 0;
  private seenClosings = 0;
  /** The sheets still float in the finale. */
  private gap = GAP0;
  // Lock II
  private sent = [false, false, false, false];
  private winSel = 0;
  /** After the last light lands, wait until its song has been heard before the lock is solved. */
  private listenUntil = 0;
  /** When a window's story line was last said (two landing together: the second waits its turn). */
  private storyAt = -1;
  private closeWin = -1;
  private closeUntil = 0;
  private toldTara = false;
  private camWantPos = new THREE.Vector3();
  private camWantLook = new THREE.Vector3();
  // Lock III
  private on = -1; // (the bubbles no longer carry you: they float by)
  private walkX = SHORE_A;
  private coupling = 0.1;
  private tube!: THREE.Mesh;
  private thinString!: THREE.Line;
  private hopFrom = -1;
  private hopT = 1;
  private lastLevelAt = -99;
  private toastCd = 0;
  // Finale
  private finK = 0;
  private finIn = 0;
  private ampK = 1;

  private beingAt = new THREE.Vector3(-4, 0.5, 0.6);
  private tmpV = new THREE.Vector3();
  private tmpA = new THREE.Vector3();
  private tmpB = new THREE.Vector3();
  private n11 = new THREE.Vector3();

  private cosmos = new THREE.Group();
  private sheetsGroup = new THREE.Group();
  private portalsGroup = new THREE.Group();
  private bubblesGroup = new THREE.Group();
  private sheets: { mesh: THREE.Mesh; edge: THREE.LineLoop; base: Float32Array }[] = [];
  private arrow!: THREE.Line;
  private arrowTips: THREE.Mesh[] = [];
  private arrowLabel!: THREE.Sprite;
  private flash!: THREE.Sprite;
  private newborn!: THREE.Group;
  private newbornMat!: THREE.ShaderMaterial;
  private wins: Win[] = [];
  private bacterium!: Bacterium1D;
  private flatworm!: Flatworm2D;
  private tara!: TaraPicture;
  private song!: SparkSong;
  private bubs: Bub[] = [];
  private levelLine!: THREE.Line;
  private breathGlow!: THREE.Sprite;
  private shoreGoal!: THREE.Mesh;
  private homePoint!: THREE.Sprite;
  private homeCore!: THREE.Mesh;
  private stars: THREE.Object3D | null = null;
  private shoreLabels: THREE.Sprite[] = [];
  private sheetLabel!: THREE.Sprite;
  private winHead!: THREE.Sprite;
  private breathLabel!: THREE.Sprite;

  constructor() {
    super(11);
  }

  // ───────────── build ─────────────

  protected build(): void {
    this.camPos.copy(BASE_POS);
    this.camLook.copy(BASE_LOOK);
    // The 11th dimension: the direction the sheets are apart in (their normal)
    this.n11.set(0, 0, 1).applyAxisAngle(new THREE.Vector3(1, 0, 0), SHEET_TILT);
    this.stars = this.root.children.find((o) => o instanceof THREE.Points) ?? null;
    this.cosmos.position.copy(P);
    for (const g of [this.sheetsGroup, this.portalsGroup, this.bubblesGroup]) {
      g.position.set(-P.x, -P.y, -P.z);
      this.cosmos.add(g);
    }
    this.root.add(this.cosmos);
    this.buildSheets();
    this.root.add(this.shells.group);
    this.buildWindows();
    this.buildBubbles();
    this.buildHome();
  }

  private buildSheets(): void {
    const g = this.sheetsGroup;
    const specs: [string, number][] = [
      ['#e9d5ff', 0xa855f7],
      ['#a5f3fc', 0x06b6d4],
    ];
    for (const [css, color] of specs) {
      const geo = new THREE.PlaneGeometry(SHEET_W, SHEET_H, 30, 15);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({ map: gridTexture(css), color, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false })
      );
      mesh.rotation.x = SHEET_TILT;
      const hw = SHEET_W / 2;
      const hh = SHEET_H / 2;
      const edge = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-hw, -hh, 0), new THREE.Vector3(hw, -hh, 0), new THREE.Vector3(hw, hh, 0), new THREE.Vector3(-hw, hh, 0)]),
        new THREE.LineBasicMaterial({ color: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.4) })
      );
      mesh.add(edge);
      g.add(mesh);
      this.sheets.push({ mesh, edge, base: (geo.attributes.position.array as Float32Array).slice() });
    }
    const top = textSprite('A SHEET-UNIVERSE', '#e9d5ff', 3.1, 'a whole universe, thin as paper');
    top.position.set(SHEET_C.x - 3.4, SHEET_C.y + 4.5, SHEET_C.z);
    this.sheetLabel = top;
    g.add(top);
    // The 11th dimension: an arrow between the sheets
    this.arrow = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xfde68a }));
    g.add(this.arrow);
    for (let i = 0; i < 2; i++) {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.38, 12), glowMat(0xfde68a));
      g.add(tip);
      this.arrowTips.push(tip);
    }
    this.arrowLabel = textSprite('THE 11TH DIMENSION', '#fde68a', 3.1, 'the gap between them');
    g.add(this.arrowLabel);
    // The flash, and the new universe that blooms where they touched
    this.flash = radiance(0xffffff, 2, 0);
    this.flash.position.copy(SHEET_C);
    this.newborn = new THREE.Group();
    this.newbornMat = bubbleMaterial(0xfff1c2, 1.4);
    this.newborn.add(new THREE.Mesh(new THREE.SphereGeometry(1.4, 32, 22), this.newbornMat));
    this.newborn.add(miniGalaxy(1.05, 160, 0xfff1c2));
    this.newborn.position.copy(SHEET_C);
    this.newborn.visible = false;
    g.add(this.flash, this.newborn);
  }

  private buildWindows(): void {
    const g = this.portalsGroup;
    this.tara = new TaraPicture();
    WINDOWS.forEach((spec, i) => {
      const tara = i === 3;
      const w = new THREE.Group();
      w.position.set(WIN_X[i], WIN_Y, 0);
      w.rotation.x = -0.3; // looking up at you
      let ring: THREE.Mesh;
      let glow: THREE.Sprite;
      if (tara) {
        // Your light's glow sits behind her picture, so it never hides her
        ring = new THREE.Mesh(rectFrame(TARA_W, TARA_H, 0.09), glowMat(spec.color));
        const pic = new THREE.Mesh(new THREE.PlaneGeometry(TARA_W, TARA_H), new THREE.MeshBasicMaterial({ map: this.tara.tex, color: 0xd4d4d4, toneMapped: false }));
        pic.position.z = -0.01;
        glow = radiance(0xfde68a, 5.6, 0);
        glow.position.z = -0.3;
        w.add(pic, ring, glow);
      } else {
        const disc = new THREE.Mesh(new THREE.CircleGeometry(1.12, 40), glowMat(0x0b1224, 0.9));
        disc.position.z = -0.05;
        ring = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.07, 10, 48), glowMat(spec.color));
        glow = radiance(0xfde68a, 2.4, 0);
        glow.position.z = 0.1;
        w.add(disc, ring, glow);
      }
      // The little spark still climbing in that world
      if (i === 0) {
        const spark = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), glowMat(0xffffff));
        this.song = new SparkSong(spark, 1.05);
        w.add(this.song.group, radiance(0xffffff, 0.9, 0.5));
      } else if (i === 1) {
        const ln = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.95, 0, 0.02), new THREE.Vector3(0.95, 0, 0.02)]),
          new THREE.LineBasicMaterial({ color: 0xe8f9ff, transparent: true, opacity: 0.8 })
        );
        this.bacterium = new Bacterium1D(0.62);
        w.add(ln, this.bacterium.group);
      } else if (i === 2) {
        const flat = new THREE.Mesh(new THREE.CircleGeometry(0.9, 32), glowMat(0x1e293b, 0.9));
        flat.position.z = 0.01;
        const tilt = new THREE.Group();
        tilt.rotation.x = Math.PI / 2;
        this.flatworm = new Flatworm2D(0.55, 0, 0);
        tilt.add(this.flatworm.group);
        w.add(flat, tilt);
      }
      const label = tara ? textSprite(this.taraTag(), spec.css, 2.6, spec.sub) : textSprite(spec.tag, spec.css, 2.4, spec.sub);
      label.position.set(0, tara ? -(TARA_H / 2 + 0.62) : -2.05, 0.2);
      const sentLabel = textSprite('✓ LIGHT SENT', '#6ee7b7', 2.4);
      sentLabel.position.set(0, tara ? TARA_H / 2 + 0.45 : 1.65, 0.2);
      sentLabel.visible = false;
      w.add(label, sentLabel);
      g.add(w);
      // Your light: a beam from above, and a little orb that travels down it (to the top of Tārā's picture)
      const beamGeo = new THREE.CylinderGeometry(0.07, 0.11, 1, 10, 1, true);
      beamGeo.translate(0, 0.5, 0);
      const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color: 0xfde68a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      const beamY = WIN_Y + (tara ? TARA_H / 2 - 0.05 : 0.2);
      beam.position.set(WIN_X[i], beamY, 0.2);
      beam.scale.y = HOVER_Y - beamY - 0.6;
      beam.visible = false;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), glowMat(0xfff7d6));
      orb.visible = false;
      g.add(beam, orb);
      this.wins.push({ group: w, ring, glow, beam, orb, sentLabel, label, anim: 0, heard: false });
    });
    const head = textSprite('FOUR WORLDS BELOW YOU', '#e9d5ff', 3.4, 'little sparks are still climbing there');
    head.position.set(2.0, -4.5, 0.4);
    this.winHead = head;
    g.add(head);
  }

  private buildBubbles(): void {
    const g = this.bubblesGroup;
    // The shores
    for (const [x, name, sub, color] of [
      [SHORE_A, 'NEAR SHORE', 'you start here', 0x38bdf8],
      [SHORE_B, 'FAR SHORE', 'get here!', 0x34d399],
    ] as [number, string, string, number][]) {
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 1.3), glowMat(color, 0.95));
      top.position.set(x, -0.06, 0);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.3, 1.4, 6), glowMat(0x1e293b, 0.9));
      body.position.set(x, -0.82, 0);
      const l = textSprite(name, x === SHORE_A ? '#7dd3fc' : '#6ee7b7', 2.7, sub);
      l.position.set(x, -2.3, 0);
      this.shoreLabels.push(l);
      g.add(top, body, l);
    }
    this.shoreGoal = this.goalStar();
    this.root.remove(this.shoreGoal);
    this.shoreGoal.position.set(SHORE_B, 1.1, 0);
    g.add(this.shoreGoal);
    for (let i = 0; i < N_BUB; i++) {
      const x = SHORE_A + ((i + 1) * (SHORE_B - SHORE_A)) / (N_BUB + 1);
      const b = new THREE.Group();
      const m = bubbleMaterial(BUB_COLORS[i], 1.1);
      b.add(new THREE.Mesh(new THREE.SphereGeometry(BUB_R, 28, 20), m));
      const gal = miniGalaxy(BUB_R * 0.62, 70, 0xfff1c2);
      gal.rotation.x = 0.5;
      b.add(gal);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(BUB_R + 0.1, 0.06, 8, 48), glowMat(0x34d399));
      b.add(ring);
      g.add(b);
      this.bubs.push({ group: b, mat: m, ring, x });
    }
    this.levelLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineDashedMaterial({ color: 0xffffff, dashSize: 0.18, gapSize: 0.12, transparent: true, opacity: 0.8 })
    );
    this.levelLine.computeLineDistances();
    g.add(this.levelLine);
    // The string between the shores, and the membrane it really is (a tube round the 11th dimension)
    const tubeGeo = new THREE.CylinderGeometry(1, 1, SHORE_B - SHORE_A, 40, 1, true);
    tubeGeo.rotateZ(Math.PI / 2);
    this.tube = new THREE.Mesh(tubeGeo, new THREE.MeshBasicMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }));
    this.tube.position.set((SHORE_A + SHORE_B) / 2, 0, 0.9);
    this.thinString = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(SHORE_A, 0, 0.9), new THREE.Vector3(SHORE_B, 0, 0.9)]),
      new THREE.LineBasicMaterial({ color: 0xfef3c7 })
    );
    g.add(this.tube, this.thinString);
    this.breathGlow = radiance(0x93c5fd, 24, 0.12);
    this.breathGlow.position.set(P.x, 0.5, -10);
    g.add(this.breathGlow);
    const bl = textSprite('THE GREAT BREATH', '#bae6fd', 3.0, 'universes rise… and sink');
    bl.position.set(8.2, 3.6, -1);
    this.breathLabel = bl;
    g.add(bl);
  }

  private buildHome(): void {
    // Colourful dust between the universes (it folds home too)
    const n = 420;
    const pts = new Float32Array(n * 3);
    const cols = new Float32Array(n * 3);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const r = 6 + Math.random() * 10;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      pts.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.7, r * Math.sin(ph) * Math.sin(th) - 4], i * 3);
      c.setHSL(Math.random(), 0.7, 0.7);
      cols.set([c.r, c.g, c.b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const dust = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.07, vertexColors: true, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
    dust.frustumCulled = false;
    this.cosmos.add(dust);
    // The point you came from, and go home to
    this.homePoint = radiance(0xffffff, 1, 0);
    this.homePoint.position.copy(P);
    this.homeCore = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 10), glowMat(0xffffff));
    this.homeCore.position.copy(P);
    this.homeCore.visible = false;
    this.root.add(this.homePoint, this.homeCore);
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    if (lock === 0) {
      this.shells.goTo(this.shells.round);
    } else if (lock === 1) {
      this.winSel = 0;
      this.refreshTara();
    } else if (lock === 2) {
      this.on = -1;
      this.hopFrom = -1;
      this.hopT = 1;
      this.walkX = SHORE_A;
      this.coupling = 0.1;
    } else if (lock === 3) {
      this.finIn = 0;
    }
  }

  protected resetLockState(): void {
    const lock = this.lockIndex;
    if (lock === 0) {
      if (keepsTime(this.team)) this.shells.goTo(this.shells.round);
    } else if (lock === 1) {
      // Co-op: the lit windows are shared (and only go forward), so R keeps them for the team
      if (this.teamSize > 1) return;
      this.sent = [false, false, false, false];
      this.wins.forEach((w) => {
        w.anim = 0;
        w.heard = false;
      });
      this.winSel = 0;
      this.tara.hear(-1);
      this.song.reset();
      this.listenUntil = 0;
      this.closeUntil = 0;
    } else if (lock === 2) {
      this.on = -1;
      this.hopFrom = -1;
      this.hopT = 1;
      this.walkX = SHORE_A;
      this.coupling = 0.1;
    }
  }

  protected focus(): THREE.Vector3 {
    return this.beingAt.clone();
  }

  usablePowers(): PowerId[] {
    return [];
  }

  protected hints(): string[] {
    return [
      'Look at the row of bars: one for each direction of the space. Yellow ones belong to the guest, blue ones to the shell. Use A / D until every bar is filled and none is crossed: a dark bar is a way out, a crossed one is a crash. Then press SPACE.',
      'Press A or D to choose a window (0D, 1D, 2D or 3D) and press SPACE to send your light down into it. Do all four windows. Watch and listen at the 3D window (Tārā’s) and at the 0D one.',
      'The thin string is a membrane wrapped round the 11th dimension, which is too small to see while the coupling is weak. Hold E to turn the coupling up until the string swells into a green tube (not red: too wide), then hold D to glide across to the far shore.',
      'Hold SPACE and keep holding it: everything folds back into one point, and you are home.',
    ];
  }

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const lock = this.lockIndex;
    this.toastCd = Math.max(0, this.toastCd - dt);
    this.focusGlow = 0.5;
    this.sheetsGroup.visible = lock === 3;
    this.shells.group.visible = lock === 0;
    this.portalsGroup.visible = lock === 1 || lock === 3;
    this.bubblesGroup.visible = lock === 2 || lock === 3;

    let r: Partial<ChamberUpdateResult>;
    if (lock === 0) r = this.tickShells(dt, t, input);
    else if (lock === 1) r = this.tickWindows(dt, t, input);
    else if (lock === 2) r = this.tickBubbles(dt, t, input);
    else r = this.tickFinale(dt, t, input);

    // Things that live on in the finale keep moving
    if (lock !== 0 && this.sheetsGroup.visible) this.drawSheets(t);
    if (lock !== 1 && this.portalsGroup.visible) this.drawWindows(dt, t);
    if (lock !== 2 && this.bubblesGroup.visible) this.drawBubbles(t);
    if (lock !== 3) {
      this.camWantPos.copy(BASE_POS);
      this.camWantLook.copy(BASE_LOOK);
      // A closer look at the window your light is flying into (Tārā's porch, or the little spark);
      // and a lean towards Tārā's window whenever it is the one you have chosen
      const close = lock === 1 && this.closeWin >= 0 && t < this.closeUntil;
      const i = close ? this.closeWin : lock === 1 && this.winSel === 3 ? 3 : -1;
      if (i >= 0) {
        // (straight in front of it, so the picture stays square to your view)
        this.camWantLook.set(WIN_X[i], WIN_Y + (i === 3 ? 0.25 : 0.45), 0);
        this.camWantPos.set(WIN_X[i], BASE_POS.y, BASE_POS.z).sub(this.camWantLook).setLength(close ? (i === 3 ? 8.4 : 7.6) : 12.5).add(this.camWantLook);
      }
      const k = Math.min(1, dt * (lock === 1 ? 2.6 : 2));
      this.camPos.lerp(this.camWantPos, k);
      this.camLook.lerp(this.camWantLook, k);
    }
    return r;
  }

  // Lock I · what can hold what
  private tickShells(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const q = this.shells, solo = this.team.size <= 1, mine = solo || this.team.rank === partOwner(q.round, this.team);
    if (q.done) {
      this.solve(0);
      return {};
    }
    const by = (this.pressed(input, 'KeyD') || this.pressed(input, 'ArrowRight') ? 1 : 0) - (this.pressed(input, 'KeyA') || this.pressed(input, 'ArrowLeft') ? 1 : 0);
    if (q.shut < 0 && by) {
      if (!mine) {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast(`THIS GUEST IS ${partName(q.round, this.team)} TO FIT · YOU CLOSE IT`, 1.5);
      } else {
        q.offer(q.shell + by);
        this.ctx.audio.playPulse(196 * 2 ** (q.shell / 6), 0.12, 'triangle');
      }
    }
    if (q.shut < 0 && this.pressed(input, 'Space')) {
      // One fits the shell, another closes it
      if (!solo && mine) {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast('ANOTHER PLAYER CLOSES IT', 1.4);
      } else this.closings++;
    }
    if (this.closings > this.seenClosings) {
      this.seenClosings = this.closings;
      q.shut = 0;
      if (q.slack === 0) this.ctx.audio.playTwoTones(392, 587, 1.2, 0.2);
      else {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast(q.slack > 0 ? 'IT SLIPS OUT THROUGH A FREE DIRECTION' : 'THEY CRASH: BOTH FILL THE SAME DIRECTION', 1.6);
      }
    }
    if (q.update(dt, t)) {
      if (q.slack !== 0) q.shut = -1;
      else if (keepsTime(this.team)) this.nextGuest(q.round + 1);
    }
    this.tmpV.set(-3.4, 1.2, 0.8);
    this.beingAt.lerp(this.tmpV, Math.min(1, dt * 4));
    return {
      metricText: `GUEST ${Math.min(q.round + 1, GUESTS.length)} / ${GUESTS.length}`,
      centerPrompt: q.shut >= 0 ? undefined : solo ? 'A / D · CHOOSE A SHELL · SPACE · CLOSE IT' : mine ? 'A / D · CHOOSE THE SHELL · A FRIEND CLOSES IT' : 'SPACE · CLOSE IT WHEN EVERY BAR IS FILLED ONCE',
      warpPulse: q.shut >= 0 && q.slack === 0 ? 0.2 : 0,
    };
  }
  private nextGuest(round: number): void {
    if (round <= this.shells.round) return;
    this.shells.goTo(round);
    this.ctx.audio.playLockChime(1);
    // What the last two have in common
    if (round === GUESTS.length) this.ctx.notifyCenterToast('2 WITH 7 · 5 WITH 4 · ALWAYS NINE', 2.6);
  }

  clearSky(): boolean {
    return this.lockIndex === 0;
  }

  teamPart(): string | null {
    if (this.lockIndex !== 0) return super.teamPart();
    return this.team.rank === partOwner(this.shells.round, this.team) ? 'This guest is yours: choose the shell that holds it (A / D).' : 'You close the shell (SPACE), once every direction is filled exactly once.';
  }

  private drawSheets(t: number): void {
    const half = this.gap / 2;
    this.sheets.forEach((s, i) => {
      const sign = i === 0 ? 1 : -1;
      s.mesh.position.copy(SHEET_C).addScaledVector(this.n11, sign * (half + 0.02));
      const a = s.mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      const amp = 0.05 + Math.min(0.1, this.gap * 0.03);
      for (let k = 0; k < a.count; k++) {
        const x = s.base[k * 3];
        const y = s.base[k * 3 + 1];
        a.setZ(k, Math.sin(x * 0.7 + t * 1.1 + i) * amp + Math.cos(y * 1.2 + t * 0.9) * amp * 0.6);
      }
      a.needsUpdate = true;
    });
    // The arrow between them, at the sheets' right edge
    this.tmpA.copy(SHEET_C).add(this.tmpV.set(SHEET_W / 2 + 0.6, 0, 0)).addScaledVector(this.n11, half);
    this.tmpB.copy(SHEET_C).add(this.tmpV.set(SHEET_W / 2 + 0.6, 0, 0)).addScaledVector(this.n11, -half);
    this.setLine(this.arrow, [this.tmpA, this.tmpB]);
    this.arrow.visible = this.gap > 0.4;
    this.arrowTips[0].position.copy(this.tmpA);
    this.arrowTips[0].quaternion.setFromUnitVectors(this.tmpV.set(0, 1, 0), this.n11);
    this.arrowTips[1].position.copy(this.tmpB);
    this.arrowTips[1].quaternion.setFromUnitVectors(this.tmpV.set(0, -1, 0), this.n11);
    for (const tip of this.arrowTips) tip.visible = this.gap > 0.4;
    this.arrowLabel.position.set(SHEET_C.x + SHEET_W / 2 + 0.7, SHEET_C.y + Math.max(1.0, half * this.n11.y + 0.9), SHEET_C.z + 0.6);
    this.arrowLabel.visible = this.sheetLabel.visible = false;
    this.newbornMat.uniforms.uTime.value = t;
    this.newborn.rotation.y = t * 0.3;
  }

  // Lock II · send your light down
  private tickWindows(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    let moved = 0;
    if (this.pressed(input, 'KeyD') || this.pressed(input, 'ArrowRight')) moved = 1;
    if (this.pressed(input, 'KeyA') || this.pressed(input, 'ArrowLeft')) moved = -1;
    if (moved !== 0) {
      const next = Math.max(0, Math.min(3, this.winSel + moved));
      if (next !== this.winSel) {
        this.winSel = next;
        this.closeUntil = 0; // (choosing another window ends a closer look)
        this.ctx.audio.playPulse(380 + next * 70, 0.14);
        if (next === 3 && !this.sent[3] && !this.toldTara) {
          this.toldTara = true;
          this.ctx.narrateNow([`Look closely at the 3D window: a porch at dusk, a mango tree… That is Tārā, ${this.tara.moment().age} years old now, listening.`]);
        }
      }
    }
    const spec = WINDOWS[this.winSel];
    if (this.pressed(input, 'Space')) {
      const i = this.winSel;
      if (!this.sent[i]) {
        this.sent[i] = true;
        if (i === 0 || i === 3) {
          // (Softly: the song itself is the sound when it lands.) Lean in for a closer look.
          this.ctx.audio.playPulse(660 + i * 110, 0.16, 'sine');
          this.closeWin = i;
          this.closeUntil = t + CLOSE_LOOK[i];
          this.ctx.notifyCenterToast(i === 3 ? 'YOUR LIGHT FLIES DOWN TO TĀRĀ’S PORCH…' : 'YOUR LIGHT FLIES DOWN TO THE LITTLE SPARK… LISTEN!', 1.8);
        } else {
          this.ctx.audio.playLockChime(Math.min(2, i));
          this.ctx.notifyCenterToast(`YOUR LIGHT REACHES THE SPARK IN ${spec.tag}!`, 1.8);
        }
      } else if (this.toastCd <= 0) {
        this.toastCd = 1.5;
        this.ctx.notifyCenterToast('THIS ONE HAS YOUR LIGHT ALREADY · A / D TO CHOOSE ANOTHER', 1.8);
      }
    }
    this.drawWindows(dt, t);
    const n = this.sent.filter(Boolean).length;
    // When the last light lands, let its song be heard first: then Nārada understands what it was
    const listening = n === 4 && t < this.listenUntil;
    if (n === 4 && this.wins.every((w) => w.anim >= 1) && !listening) {
      setLoopRevealed();
      this.solve(1);
    }

    this.tmpV.set(WIN_X[this.winSel], HOVER_Y, 0.6);
    this.beingAt.lerp(this.tmpV, Math.min(1, dt * 6));
    const metric = `SPARKS THAT HAVE YOUR LIGHT: ${n} / 4\nCHOSEN WINDOW: ${spec.name}${this.sent[this.winSel] ? ' · light sent ✓' : ''}`;
    const prompt =
      n === 4
        ? listening
          ? 'EVERY SPARK HAS YOUR LIGHT! · LISTEN…'
          : 'EVERY SPARK HAS YOUR LIGHT!'
        : this.sent[this.winSel]
          ? 'LIGHT SENT ✓ · A / D · CHOOSE A WINDOW WITHOUT YOUR LIGHT'
          : `SPACE · SEND YOUR LIGHT DOWN INTO ${spec.tag}`;
    return { metricText: metric, centerPrompt: prompt };
  }

  private drawWindows(dt: number, t: number): void {
    const lock = this.lockIndex;
    this.wins.forEach((w, i) => {
      const sel = lock === 1 && i === this.winSel;
      // (Tārā's frame hugs her picture, so it only swells a little)
      w.ring.scale.setScalar(sel ? (i === 3 ? 1.03 + Math.sin(t * 4) * 0.01 : 1.12 + Math.sin(t * 4) * 0.03) : 1);
      (w.ring.material as THREE.MeshBasicMaterial).color.setHex(this.sent[i] ? 0x10b981 : sel ? 0xfde68a : WINDOWS[i].color);
      if (this.sent[i]) w.anim = Math.min(1, w.anim + dt / 0.9);
      if (this.sent[i] && w.anim >= 1 && !w.heard) this.lightArrived(i);
      const k = w.anim;
      w.beam.visible = this.sent[i] && lock === 1;
      (w.beam.material as THREE.MeshBasicMaterial).opacity = this.sent[i] ? (k < 1 ? 0.75 : 0.22) : 0;
      w.orb.visible = this.sent[i] && k < 1;
      w.orb.position.set(WIN_X[i], lerp(HOVER_Y - 0.3, WIN_Y, smooth(k)), 0.3);
      (w.glow.material as THREE.SpriteMaterial).opacity = this.sent[i] ? (i === 0 ? 0.22 : 0.45) * smooth(k) : 0; // (0D: soft, so its rings show)
      w.sentLabel.visible = this.sent[i] && k >= 1 && lock === 1;
    });
    this.winHead.visible = lock === 1;
    // The little sparks, still climbing (and Tārā, listening)
    this.song.update(t, lock === 1, this.ctx.audio);
    this.tara.update(t, lock === 1);
    this.bacterium.group.position.x = Math.sin(t * 1.4) * 0.45;
    this.bacterium.update(dt, t, Math.cos(t * 1.4) * 1.4, 0);
    this.flatworm.update(dt, t, Math.cos(t * 1.6) * 0.42, Math.sin(t * 1.6) * 0.42, 0.04, 0);
  }

  private taraTag(): string {
    return `3D · TĀRĀ, ${this.tara.moment().age}`;
  }

  /** Tārā's age (it depends on the 9D choice) is read again when the windows open. */
  private refreshTara(): void {
    this.tara.refresh();
    const w = this.wins[3];
    if (!w) return;
    const old = w.label;
    const label = textSprite(this.taraTag(), WINDOWS[3].css, 2.6, WINDOWS[3].sub);
    label.position.copy(old.position);
    w.group.remove(old);
    old.material.map?.dispose();
    old.material.dispose();
    w.group.add(label);
    w.label = label;
  }

  /** A window's story line, said right away (it answers what you just did). */
  private sayStory(line: string): void {
    if (this.storyAt === this.elapsed) this.ctx.narrate([line]);
    else this.ctx.narrateNow([line]);
    this.storyAt = this.elapsed;
  }

  /** Your light lands in window i. Tārā's bell rings in your rhythm; the spark at 0D hears the same song. */
  private lightArrived(i: number): void {
    const w = this.wins[i];
    w.heard = true;
    const t = this.elapsed;
    // (A friend's light from before you joined: show it, but no sound and no story)
    const now = this.lockIndex === 1;
    if (i === 3) {
      this.tara.hear(now ? t : t - 60);
      if (!now) return;
      playTaraRhythm(this.ctx.audio);
      // (Long enough to hear the bell and read her line, if this was the last window)
      this.listenUntil = Math.max(this.listenUntil, t + 4.6);
      this.sayStory(`Far below, Tārā, ${this.tara.moment().age}, sits on her porch at dusk. Your light rings her little bell: clap · clap-clap · pause · clap… and she smiles.`);
    } else if (i === 0) {
      this.song.hear(now ? t : t - 60, now);
      if (!now) return;
      playTaraRhythm(this.ctx.audio);
      // (…and to hear the spark answer, and wonder, before Nārada understands)
      this.listenUntil = Math.max(this.listenUntil, t + SONG_ANSWER + 3.6);
      setLoopRevealed();
      this.sayStory('Far below, a tiny spark hears a song for the very first time… clap · clap-clap · pause · clap. And it claps back! Where have you heard that before?');
    }
  }

  // Lock III · ride the breath
  private height(i: number, t: number): number {
    if (i < 0 || i >= N_BUB) return 0; // the shores stay still
    return AMP * this.ampK * Math.sin((2 * Math.PI * t) / BREATH + PHASES[i]);
  }

  private standX(i: number): number {
    return i < 0 ? SHORE_A : i >= N_BUB ? SHORE_B : this.bubs[i].x;
  }

  private standPos(i: number, t: number, out: THREE.Vector3): THREE.Vector3 {
    return out.set(this.standX(i), this.height(i, t) + 0.42, 0.25);
  }

  /**
   * Lock III · the eleventh dimension grows (Witten 1995). The thin string between the shores is
   * really a membrane wrapped round the 11th dimension, a circle too small to see while the string
   * coupling is weak. Turn the coupling up (E) and the circle grows (its radius ∝ coupling): the
   * string swells into a tube you can glide along (hold D). Too strong, and the tube swells into
   * the floating universes and you are pushed back.
   */
  private tickBubbles(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const turn = this.axis(input, ['KeyQ'], ['KeyE']);
    if (turn !== 0) {
      this.coupling = clamp01(this.coupling + turn * 0.35 * dt);
      this.focusGlow = 0.8;
    }
    const r = tubeRadius(this.coupling);
    const ok = r >= TUBE_MIN && r <= TUBE_MAX;
    const go = this.axis(input, ['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);
    const onTube = this.walkX > SHORE_A + 0.4 && this.walkX < SHORE_B - 0.4;
    if (go !== 0 && (ok || !onTube)) this.walkX = Math.max(SHORE_A, Math.min(SHORE_B, this.walkX + go * 2.6 * dt));
    if (!ok && onTube) {
      // the tube can't hold you: back to the near shore
      this.walkX = SHORE_A;
      this.ctx.audio.playErrorThud();
      if (this.toastCd <= 0) {
        this.toastCd = 1.4;
        this.ctx.notifyCenterToast(r < TUBE_MIN ? 'TOO THIN: THE 11TH DIMENSION SHRANK BACK' : 'TOO WIDE: IT SWELLED INTO THE OTHER UNIVERSES', 1.8);
      }
    }
    if (this.walkX >= SHORE_B - 0.05) this.solve(2);

    this.drawBubbles(t);
    this.drawTube(t, r, ok);
    this.tmpB.set(this.walkX, Math.max(0, r) + 0.42, 0.9);
    this.beingAt.lerp(this.tmpB, Math.min(1, dt * 10));

    const metric = `STRING COUPLING ${this.coupling.toFixed(2)} · THE 11TH DIMENSION IS ${(r * 2).toFixed(2)} ACROSS\n${r < TUBE_MIN ? 'TOO SMALL TO SEE: IT LOOKS LIKE A STRING' : r > TUBE_MAX ? 'SO WIDE IT TOUCHES THE OTHER UNIVERSES' : 'A MEMBRANE WRAPPED ROUND IT: A TUBE YOU CAN CROSS'}`;
    let prompt: string;
    if (this.walkX >= SHORE_B - 0.05) prompt = 'YOU REACHED THE FAR SHORE!';
    else if (r < TUBE_MIN) prompt = 'ONLY A THIN STRING · HOLD E: TURN THE COUPLING UP AND WATCH THE 11TH DIMENSION GROW';
    else if (r > TUBE_MAX) prompt = 'TOO WIDE · HOLD Q TO TURN THE COUPLING DOWN';
    else prompt = 'A MEMBRANE, WRAPPED ROUND THE 11TH DIMENSION! · HOLD D TO GLIDE ACROSS';
    return { metricText: metric, centerPrompt: prompt };
  }

  private drawTube(t: number, r: number, ok: boolean): void {
    this.tube.scale.set(1, Math.max(0.01, r), Math.max(0.01, r));
    this.tube.visible = r > 0.08;
    const m = this.tube.material as THREE.MeshBasicMaterial;
    m.color.setHex(ok ? 0x34d399 : r > TUBE_MAX ? 0xf87171 : 0x93c5fd);
    m.opacity = 0.25 + 0.15 * Math.sin(t * 2);
    this.thinString.visible = true;
  }

  private drawBubbles(t: number): void {
    const lock = this.lockIndex;
    this.bubs.forEach((b, i) => {
      b.group.position.set(b.x, this.height(i, t) - BUB_R, 0);
      b.group.rotation.y = t * 0.15 + i;
      b.mat.uniforms.uTime.value = t;
      b.ring.visible = false;
      b.ring.rotation.set(0, -b.group.rotation.y, 0);
    });
    this.levelLine.visible = false;
    this.tube.visible = this.tube.visible && lock === 2;
    this.thinString.visible = lock === 2;
    this.shoreGoal.visible = lock === 2;
    this.shoreGoal.rotation.y = t * 2;
    const breathe = 0.5 + 0.5 * Math.sin((2 * Math.PI * t) / BREATH);
    (this.breathGlow.material as THREE.SpriteMaterial).opacity = 0.08 + breathe * 0.1;
    this.breathGlow.scale.setScalar(22 + breathe * 4);
    this.breathLabel.visible = lock === 2;
  }

  /** Finale: move one part (its middle `c`) to `target`, shrunk to `s` (g: 0 → 1 on the way). */
  private placeBand(grp: THREE.Group, c: THREE.Vector3, target: THREE.Vector3, s: number, g: number): void {
    // cosmos sits at P, so a point p of the group lands at (group offset) + scale · p
    this.tmpA.copy(target).addScaledVector(c, -s).multiplyScalar(g);
    grp.position.set(-P.x + this.tmpA.x, -P.y + this.tmpA.y, -P.z + this.tmpA.z);
    grp.scale.setScalar(lerp(1, s, g));
  }

  // Finale · smaller than the smallest
  private tickFinale(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    // Everything gathers round you first…
    this.finIn = Math.min(1, this.finIn + dt / 1.6);
    const g = smooth(this.finIn);
    this.placeBand(this.sheetsGroup, SHEET_C, FIN_SHEETS, 0.6, g);
    this.placeBand(this.portalsGroup, WIN_C, FIN_PORTALS, 0.72, g);
    this.placeBand(this.bubblesGroup, BUB_C, FIN_BUBBLES, 0.7, g);
    this.ampK = lerp(1, 0.4, g);
    for (const l of this.shoreLabels) l.visible = false;
    this.gap = lerp(this.gap, 2.4, Math.min(1, dt));
    // …then, while you hold SPACE, it all folds back into one point
    const k = this.holdToSolve(dt, input, this.finIn >= 1, FINALE_S, 3);
    this.finK = k;
    const c = smooth(k);
    this.cosmos.scale.setScalar(Math.max(0.002, 1 - c));
    this.cosmos.rotation.y = c * c * 2.4;
    if (this.stars) {
      this.stars.scale.setScalar(Math.max(0.002, 1 - c));
      this.stars.position.copy(P).multiplyScalar(c);
    }
    this.homeCore.visible = k > 0.02;
    this.homePoint.scale.setScalar(0.6 + c * 2.2);
    (this.homePoint.material as THREE.SpriteMaterial).opacity = Math.min(1, 0.15 + c * 0.9);
    this.being.group.scale.setScalar(0.26 * (1 - c * 0.75));
    this.ctx.audio.setTensionModulation(0.3 + c * 0.5);
    this.focusGlow = 0.6 + c * 0.4;

    this.tmpV.copy(P).add(this.tmpA.set(0, 0, 1.4 * (1 - c)));
    this.beingAt.lerp(this.tmpV, Math.min(1, dt * 3));
    // The camera drifts in gently towards the point you are going home to
    this.tmpV.copy(BASE_LOOK).lerp(P, c * 0.7);
    this.camLook.lerp(this.tmpV, Math.min(1, dt * 2));
    this.tmpV.copy(FINALE_POS).lerp(HOME_POS, c);
    this.camPos.lerp(this.tmpV, Math.min(1, dt * 1.5));

    const dims = Math.max(0, Math.round(11 * (1 - c)));
    const metric = `GOING HOME: ${Math.round(k * 100)}%\nDIMENSIONS LEFT: ${dims}D${dims === 0 ? ' · one single point' : ''}`;
    const prompt =
      this.finIn < 1
        ? 'EVERYTHING YOU HAVE SEEN GATHERS AROUND YOU…'
        : k > 0.01
          ? k > 0.85
            ? 'SMALLER THAN THE SMALLEST… GREATER THAN THE GREATEST'
            : 'KEEP HOLDING SPACE · EVERYTHING FOLDS INTO ONE POINT…'
          : 'HOLD SPACE · GO HOME, BACK TO THE POINT WHERE YOU BEGAN';
    return { metricText: metric, centerPrompt: prompt, warpPulse: c * 0.22, strainLevel: 0.08 + c * 0.12 };
  }

  protected stageShared(): SharedField[] {
    return [
      { key: 'guest', kind: 'max', get: () => this.shells.round, set: (v) => this.nextGuest(Number(v)) },
      {
        key: 'shell',
        kind: 'any',
        get: () => [this.shells.round, this.shells.shell],
        set: (v) => {
          const [round, k] = (v as number[]).map(Number);
          if (round === this.shells.round && k !== this.shells.shell) this.shells.offer(k);
        },
      },
      { key: 'closings', kind: 'max', get: () => this.closings, set: (v) => (this.closings = Math.max(this.closings, Number(v))) },
      { key: 'coupling', kind: 'any', get: () => Math.round(this.coupling * 400) / 400, set: (v) => (this.coupling = clamp01(Number(v))) },
      {
        key: 'sent',
        kind: 'max',
        get: () => [...this.sent],
        set: (v) => (v as boolean[]).forEach((b, i) => i < 4 && (this.sent[i] = this.sent[i] || Boolean(b))),
      },
    ];
  }
}
