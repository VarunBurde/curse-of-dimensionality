import * as THREE from 'three';
import { AudioHooks, ChamberUpdateResult, HigherView, InputState, PowerId, STAGE_CATALOG, SharedField } from '../core/types';
import { lotusInlay } from '../render/Ornament';
import { HumanStage } from './human/HumanStage';
import { clamp01, glowMat, mat, smooth, starField, textSprite } from './human/WorldKit';
import { bubbleMaterial, coilArcs, cosmicWater, CosmicWater, miniGalaxy, radiance } from './human/ocean/Cosmic';
import { PaperPal } from '../entities/FriendlyCreatures';
import { Bacterium1D } from '../entities/DimensionalBeings';
import { isMyPart, partColour, PART_NAMES } from '../core/TeamParts';
import { AnantaCoil, MEMORY_LINES, MEMORY_NAMES } from './human/ocean/AnantaCoil';
import { playTaraRhythm, setLoopRevealed, TARA_RHYTHM, taraAt, TaraMoment } from '../core/TaraStory';
import { drawTaraScene } from '../ui/TaraArt';

/**
 * 11D · THE OCEAN OF UNIVERSES. You stand outside every universe, on the Causal Ocean.
 *
 *  I    The eleventh dimension grows (Witten 1995): a hair-thin string runs from the shore to the
 *       island. At the coupling stone, hold E to make the string coupling stronger: the 11th
 *       dimension, a circle too small to see, grows with it (radius ∝ coupling), and the string turns
 *       out to be a membrane wrapped round it: a tube wide enough to walk on. Too strong, and the
 *       tube jams against the arches over the ocean. (Bubble-universes rise and fall all round.)
 *  II   Two sheets touch: two sheet-shaped universes ("branes") float apart along the 11th
 *       dimension. Push them together at the control stone (E) and a new universe is born.
 *  III  Send your light down: four windows look into 0D, 1D, 2D and 3D, where little sparks are
 *       still climbing. Send each one your light (SPACE), as the Watchers once helped you. The 3D
 *       window shows Tārā, old now, on her porch at dusk: your light rings her bell in your rhythm.
 *       The 0D window shows a spark hearing a song for the first time: the SAME rhythm, and the
 *       spark claps it back. The song that woke you at the very start was your own light.
 *  IV   Ananta's coil: the endless serpent's coil rises from the ocean and winds round the island.
 *       Walk along its back and light a memory lamp for every world you climbed, 0D to 10D.
 *  V    Clocks of other universes: the same mango tree was planted in three bubble universes at the
 *       same moment, but time runs at a different speed in each (Kakudmi learned this in Brahmā's
 *       world). Look inside each, take a ripe mango from the fast one, and bring it to hungry
 *       Nārada (shown only by his floating veena).
 *  FINALE  In the pool of light at the centre, hold SPACE: everything folds back into one point,
 *       and you are home at 0D.
 *
 * Mahā-Viṣṇu is shown only as the vast breathing glow over the ocean, and Ananta as the dark coils
 * beneath it. Never a figure or a face.
 */

const DECK_Y = 0.5;
const SHORE = new THREE.Vector3(0, DECK_Y, 12);
const SHORE_R = 5.5;
const ISLAND = new THREE.Vector3(0, DECK_Y, -22.5);
const ISLAND_R = 6.2;
const OCEAN_Y = -1.6;
const BREATH = 10; // seconds per breath
const N_BUBBLES = 8;
const BUBBLE_FLOOR_R = 1.7;
const BUBBLE_R = 2.0;
const STONE = new THREE.Vector3(0, DECK_Y, -27.8);
// Lock I: the string, the coupling stone, and the 11th dimension's size (radius ∝ coupling)
const COUPLE_STONE = new THREE.Vector3(2.8, DECK_Y, 9.4);
const TUBE_Z0 = SHORE.z - SHORE_R + 0.4;
const TUBE_Z1 = ISLAND.z + ISLAND_R - 0.4;
const tubeR = (g: number) => 0.04 + 2.2 * g;
const TUBE_MIN = 0.9;
const TUBE_MAX = 1.6;
const ARCH_Z = [3, -4, -10];
const SHEETS_Z = -37;
const GAP0 = 8;
// Lock V: three bubble universes on the island's near side, and Nārada's stone between them and the centre
const MANGO_SPOTS = [new THREE.Vector3(-3.3, DECK_Y, -18.1), new THREE.Vector3(0, DECK_Y, -17.4), new THREE.Vector3(3.3, DECK_Y, -18.1)];
const NARADA_STONE = new THREE.Vector3(0, DECK_Y, -21.4);
/** Time speed inside each bubble (how fast its little clock spins, and how far its mango tree has grown). */
const TIME_SPEEDS: { name: string; clock: number; grown: number; line: string }[] = [
  { name: 'VERY SLOW', clock: 0.25, grown: 0.08, line: 'In this universe time crawls. The mango was planted at the same moment as in the others… and here it is still a seed. A whole day here is a blink somewhere else.' },
  { name: 'FAST', clock: 9, grown: 1, line: 'Here time races! Seasons fly past like pages in a book. The same mango, planted at the same moment, is already a big tree, heavy with ripe fruit.' },
  { name: 'NORMAL', clock: 1.5, grown: 0.45, line: 'Here time runs at an ordinary pace. The mango has grown into a little sapling: no fruit yet.' },
];

interface MangoBubble {
  pos: THREE.Vector3;
  group: THREE.Group;
  skin: THREE.Mesh;
  hand: THREE.Mesh;
  tree: THREE.Group;
  fruit: THREE.Mesh[];
  label: THREE.Sprite;
  looked: boolean;
}

interface Ride {
  x: number;
  z: number;
  phase: number;
  group: THREE.Group;
  skin: THREE.Mesh;
  ring: THREE.Mesh;
}

// Lock III: Tārā's window (3D) is a painted picture, raised above your head and turned to face you
const TARA_W = 3.6;
const TARA_H = 2.4;
/** Seconds after your rhythm reaches 0D when the little spark claps it back. */
const SONG_ANSWER = 2.1;
/** The 0D rings keep softly pulsing the rhythm this often (while the windows are open). */
const SONG_PERIOD = 6.5;
const TARA_FALLBACK: TaraMoment = { age: 52, scene: 'porch', night: true, line: 'Tārā is sitting on the porch at dusk, listening.' };

interface Window {
  label: string;
  line: string;
  pos: THREE.Vector3;
  group: THREE.Group;
  ring: THREE.Mesh;
  glow: THREE.Sprite;
  baseY: number;
  sent: boolean;
  /** Its light has landed (and the window has answered). */
  arrived: boolean;
  orbT: number; // −1 none; 0..1 the orb flying in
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
    // Her name tag, top left (like the other windows' signs)
    const tag = `3D · TĀRĀ, ${m.age}`;
    c.font = 'bold 11px "Space Grotesk", sans-serif';
    const tw = c.measureText(tag).width;
    c.fillStyle = 'rgba(6, 10, 20, 0.8)';
    c.beginPath();
    c.roundRect(5, 5, tw + 14, 19, 6);
    c.fill();
    c.strokeStyle = '#fde68a';
    c.lineWidth = 1;
    c.stroke();
    c.fillStyle = '#fde68a';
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
    const lit = since >= 0 ? 1.35 : 1;
    this.core.scale.setScalar(lit + Math.sin(t * 6) * 0.2 + flash * 0.8);
  }
}

export class Chamber11D_Ocean extends HumanStage {
  readonly meta = STAGE_CATALOG[11];

  private world = new THREE.Group();
  private water!: CosmicWater;
  private breath = 0;
  /** Lock I: the string coupling (0..1); the 11th dimension's size follows it. */
  private coupling = 0.05;
  private tube!: THREE.Mesh;
  private thinString!: THREE.Mesh;
  private breathGlow!: THREE.Sprite;
  private decor!: THREE.InstancedMesh;
  private decorBase: { a: number; r: number; y: number; s: number; k: number }[] = [];
  private decorMat!: THREE.ShaderMaterial;
  private rides: Ride[] = [];

  // ---- the sheets ----
  private gap = GAP0;
  private banged = false;
  private sheetLow!: THREE.Mesh;
  private sheetHigh!: THREE.Mesh;
  private sheetGeoLow!: THREE.PlaneGeometry;
  private sheetGeoHigh!: THREE.PlaneGeometry;
  private sheetBase!: Float32Array;
  private flash!: THREE.Sprite;
  private flashT = 0;
  private newborn = new THREE.Group();
  private newbornT = -1;
  private gapLabel!: THREE.Sprite;
  private stoneMesh!: THREE.Mesh;

  // ---- the windows ----
  private windows: Window[] = [];
  private orb!: THREE.Mesh;
  private orbFrom = new THREE.Vector3();
  private orbFor = -1;
  private bacterium!: Bacterium1D;
  private flatworm!: PaperPal;
  private tara!: TaraPicture;
  /** Tārā's picture and frame (they fade out when the camera comes too close). */
  private taraParts: THREE.Mesh[] = [];
  private song!: SparkSong;
  /** After the last light lands, wait until its song has been heard before the lock is solved. */
  private listenUntil = 0;
  /** When a window's story line was last said (two landing together: the second waits its turn). */
  private storyAt = -1;

  // ---- Ananta's coil: the memory lamps ----
  private coil!: AnantaCoil;
  private coilRise = 0;

  // ---- clocks of other universes (lock V) ----
  private mangoBubbles: MangoBubble[] = [];
  private mangoHeld = false;
  private mangoGiven = false;
  private carried!: THREE.Mesh;
  private naradaVeena = new THREE.Group();
  private naradaStone!: THREE.Mesh;
  private mangoGroup = new THREE.Group();

  // ---- the finale ----
  private pool = new THREE.Group();
  private collapse = 0;

  protected sky() {
    return { top: 0x07031a, horizon: 0x3a1d66, bottom: 0x04020c, fog: 0x1a0f3a, fogNear: 70, fogFar: 240, sun: 0xffe9c7, sunI: 1.3, amb: 0xd8b4fe, ambI: 0.9 };
  }

  usablePowers(): PowerId[] {
    return ['brane'];
  }

  protected startPose() {
    return { pos: new THREE.Vector3(0, DECK_Y, 14.5), yaw: 0 };
  }

  // ───────────── the world ─────────────

  protected build(): void {
    this.root.add(this.world);
    this.root.add(starField(1400, 150, 0xf5e9ff, 0.45));
    this.water = cosmicWater(500, 0x0a0420, 0xf0abfc, 0x1a0f3a, OCEAN_Y);
    this.root.add(this.water.mesh);

    // Mahā-Viṣṇu as a vast breathing glow on the horizon, Ananta's coils beneath
    this.breathGlow = radiance(0xfde7ff, 200, 0.35);
    this.breathGlow.position.set(0, 24, -175);
    this.world.add(this.breathGlow);
    const coils = coilArcs(46);
    coils.position.set(0, -8, -165);
    this.world.add(coils);

    // Countless bubble universes, rising and sinking with the breath
    const count = 170;
    this.decorMat = bubbleMaterial(0xc4b5fd, 1.0);
    this.decor = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16), this.decorMat, count);
    this.decor.frustumCulled = false;
    const col = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 26 + Math.random() * 110;
      this.decorBase.push({ a, r, y: -1 + Math.random() * 22, s: 0.6 + Math.random() * 4.2, k: 0.4 + Math.random() });
      col.setHSL(Math.random(), 0.65, 0.68);
      this.decor.setColorAt(i, col);
    }
    this.world.add(this.decor);

    // The shore and the island of light
    for (const [c, r, label] of [[SHORE, SHORE_R, 'THE SHORE OF LIGHT'], [ISLAND, ISLAND_R, 'THE ISLAND OF LIGHT']] as [THREE.Vector3, number, string][]) {
      const deck = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.92, 0.6, 48), mat(0xc9bdea, { emissive: 0x4c1d95, emissiveIntensity: 0.22, roughness: 0.45 }));
      deck.position.set(c.x, DECK_Y - 0.3, c.z);
      deck.receiveShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.08, 8, 64), glowMat(0xf0abfc, 0.9));
      rim.rotation.x = Math.PI / 2;
      rim.position.set(c.x, DECK_Y + 0.02, c.z);
      const inlay = lotusInlay(r);
      inlay.position.copy(c);
      this.world.add(deck, rim, inlay);
      this.floors.push({ disc: [c.x, c.z, r - 0.1], y: DECK_Y });
      const s = textSprite(label, '#f5d0fe', 3.2);
      s.position.set(c.x + r * 0.75, 3.4, c.z - r * 0.55);
      this.world.add(s);
    }
    const crossSign = textSprite('A STRING TO THE ISLAND', '#f5d0fe', 4.2, 'far too thin to walk… for now');
    crossSign.position.set(-3.2, 3.4, 6.5);
    this.world.add(crossSign);

    // The bubbles you can ride
    for (let i = 0; i < N_BUBBLES; i++) {
      const x = i % 2 ? 4.6 : -4.6; // (they float beside the string now)
      const z = 5.2 - i * 2.9;
      const group = new THREE.Group();
      const skin = new THREE.Mesh(new THREE.SphereGeometry(BUBBLE_R, 32, 20), bubbleMaterial(new THREE.Color().setHSL(i / N_BUBBLES, 0.7, 0.7).getHex(), 1.15));
      skin.scale.y = 0.6;
      group.add(skin);
      const gal = miniGalaxy(1.2, 80, new THREE.Color().setHSL((i / N_BUBBLES + 0.5) % 1, 0.6, 0.8).getHex());
      gal.position.y = -0.1;
      group.add(gal);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.06, 8, 40), glowMat(0x4ade80, 0.9));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = BUBBLE_R * 0.6 + 0.02;
      group.add(ring);
      group.position.set(x, 0, z);
      this.world.add(group);
      const ride: Ride = { x, z, phase: i * 0.85, group, skin, ring };
      this.rides.push(ride);
      ring.visible = false;
    }
    this.buildString();

    this.buildSheets();
    this.buildWindows();
    this.buildCoil();
    this.buildMango();
    this.buildPool();
  }

  private buildMango(): void {
    const g = this.mangoGroup;
    g.visible = false;
    this.world.add(g);
    TIME_SPEEDS.forEach((ts, i) => {
      const pos = MANGO_SPOTS[i];
      const group = new THREE.Group();
      group.position.set(pos.x, DECK_Y + 1.6, pos.z);
      const skin = new THREE.Mesh(new THREE.SphereGeometry(1.15, 32, 20), bubbleMaterial([0xbae6fd, 0xfde68a, 0xbbf7d0][i], 1.1));
      group.add(skin);
      // The same mango tree inside, grown as far as this universe's time has let it
      const tree = new THREE.Group();
      tree.position.y = -0.75;
      const k = ts.grown;
      if (k < 0.15) {
        const seed = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), mat(0x92400e));
        seed.scale.set(1, 0.7, 1.3);
        seed.position.y = 0.06;
        tree.add(seed);
      } else {
        const h = 0.35 + k * 0.9;
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.03 + k * 0.05, 0.05 + k * 0.08, h, 6), mat(0x6b4423));
        trunk.position.y = h / 2;
        tree.add(trunk);
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18 + k * 0.42, 1), mat(0x3a9440));
        crown.position.y = h + 0.1;
        tree.add(crown);
      }
      const fruit: THREE.Mesh[] = [];
      if (k >= 1) {
        for (let f = 0; f < 5; f++) {
          const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mat(0xf59e0b, { emissive: 0x9a3412, emissiveIntensity: 0.25 }));
          const a = (f / 5) * Math.PI * 2;
          m.position.set(Math.cos(a) * 0.45, 1.0 + (f % 2) * 0.18, Math.sin(a) * 0.45);
          m.scale.y = 1.3;
          fruit.push(m);
          tree.add(m);
        }
      }
      group.add(tree);
      // A little clock that runs at this universe's speed
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.36, 28), new THREE.MeshBasicMaterial({ color: 0xfefce8, side: THREE.DoubleSide }));
      face.position.set(0, 1.55, 0);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 8, 32), glowMat(0xfacc15));
      rim.position.copy(face.position);
      const hand = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.3, 0.02), new THREE.MeshBasicMaterial({ color: 0x1f2937 }));
      hand.geometry.translate(0, 0.13, 0.01);
      hand.position.copy(face.position);
      group.add(face, rim, hand);
      const label = textSprite(`UNIVERSE ${'ABC'[i]}`, '#e9d5ff', 2.0, 'SPACE · look inside');
      label.position.set(0, i === 1 ? 3.0 : 2.4, 0);
      group.add(label);
      g.add(group);
      const mb: MangoBubble = { pos, group, skin, hand, tree, fruit, label, looked: false };
      this.mangoBubbles.push(mb);
      this.walls.push({ rect: [pos.x - 0.9, pos.x + 0.9, pos.z - 0.9, pos.z + 0.9], on: () => this.lockIndex === 4 });
      this.spots.push({
        pos: new THREE.Vector3(pos.x, DECK_Y, pos.z),
        radius: 2.0,
        prompt: () => {
          if (this.lockIndex !== 4) return null;
          if (!mb.looked) return `Look inside universe ${'ABC'[i]}`;
          if (mb.fruit.length > 0 && !this.mangoHeld && !this.mangoGiven) return 'Take a ripe mango';
          return null;
        },
        use: () => this.useMangoBubble(i),
      });
    });
    // Nārada's stone: only his veena floats above it (never a figure)
    this.naradaStone = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.75, 0.8, 10), mat(0xa78bfa, { emissive: 0x6d28d9, emissiveIntensity: 0.35 }));
    this.naradaStone.position.set(NARADA_STONE.x, DECK_Y + 0.4, NARADA_STONE.z);
    g.add(this.naradaStone);
    const wood = mat(0xb7793a, { roughness: 0.45 });
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 10), wood);
    neck.rotation.z = Math.PI / 2;
    const gourdA = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 12), wood);
    gourdA.position.x = -0.95;
    const gourdB = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 10), wood);
    gourdB.position.set(0.7, -0.22, 0);
    this.naradaVeena.add(neck, gourdA, gourdB);
    for (let k = 0; k < 4; k++) {
      const str = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.9, 4), glowMat(0xfde68a));
      str.rotation.z = Math.PI / 2;
      str.position.set(0, 0.07, -0.045 + k * 0.03);
      this.naradaVeena.add(str);
    }
    this.naradaVeena.add(radiance(0xfde68a, 2.2, 0.5));
    this.naradaVeena.position.set(NARADA_STONE.x, DECK_Y + 2.0, NARADA_STONE.z);
    this.naradaVeena.rotation.z = 0.35;
    g.add(this.naradaVeena);
    const sign = textSprite('NĀRADA IS HUNGRY', '#fde68a', 3.0, 'bring him a ripe mango');
    sign.position.set(NARADA_STONE.x, 3.6, NARADA_STONE.z - 0.4);
    g.add(sign);
    this.walls.push({ rect: [NARADA_STONE.x - 0.6, NARADA_STONE.x + 0.6, NARADA_STONE.z - 0.6, NARADA_STONE.z + 0.6], on: () => this.lockIndex === 4 });
    this.spots.push({
      pos: NARADA_STONE,
      radius: 2.0,
      prompt: () => (this.lockIndex === 4 && !this.mangoGiven ? (this.mangoHeld ? 'Give Nārada the ripe mango' : 'Talk to Nārada') : null),
      use: () => this.giveMango(),
    });
    // The mango you carry floats over your head
    this.carried = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), mat(0xf59e0b, { emissive: 0x9a3412, emissiveIntensity: 0.35 }));
    this.carried.scale.y = 1.3;
    this.carried.visible = false;
    this.world.add(this.carried);
  }

  private useMangoBubble(i: number): void {
    const mb = this.mangoBubbles[i];
    const ts = TIME_SPEEDS[i];
    if (!mb.looked) {
      mb.looked = true;
      this.updateMangoLabel(i);
      this.ctx.audio.playPulse(440 + i * 110, 0.14, 'sine');
      const ripe = mb.fruit.length > 0;
      this.ctx.notifyCenterToast(
        `UNIVERSE ${'ABC'[i]} · TIME RUNS ${ts.name} · ${ripe ? 'A BIG TREE, AND THE MANGOES ARE RIPE!' : ts.grown < 0.15 ? 'THE MANGO IS STILL A SEED' : 'ONLY A SAPLING, NO FRUIT YET'}`,
        2.8
      );
      this.ctx.narrateNow([ts.line]);
      return;
    }
    if (mb.fruit.length > 0 && !this.mangoHeld && !this.mangoGiven) {
      this.mangoHeld = true;
      const f = mb.fruit[0];
      f.visible = false;
      this.ctx.audio.playPulse(784, 0.18, 'triangle');
      this.ctx.notifyCenterToast('YOU TOOK A RIPE MANGO FROM THE FAST UNIVERSE', 2);
    }
  }

  private updateMangoLabel(i: number): void {
    const mb = this.mangoBubbles[i];
    const ts = TIME_SPEEDS[i];
    mb.group.remove(mb.label);
    mb.label.material.map?.dispose();
    mb.label.material.dispose();
    const ripe = mb.fruit.length > 0;
    mb.label = textSprite(`TIME: ${ts.name}`, ripe ? '#fde68a' : '#cbd5e1', 2.0, ripe ? 'the mango is ripe!' : ts.grown < 0.15 ? 'still a seed' : 'only a sapling');
    mb.label.position.set(0, i === 1 ? 3.0 : 2.4, 0);
    mb.group.add(mb.label);
  }

  private giveMango(): void {
    if (this.mangoGiven) return;
    if (!this.mangoHeld) {
      this.ctx.narrate([
        '“Nārāyaṇa, Nārāyaṇa… and also, a mango, please? The same tree was planted in all three of those little universes at the very same moment. Surely one of them has had time to grow one?”',
      ]);
      return;
    }
    this.mangoHeld = false;
    this.mangoGiven = true;
    this.carried.visible = false;
    this.ctx.audio.playLockChime(2);
    this.ctx.notifyCenterToast('NĀRADA: “MMM! NĀRĀYAṆA!”', 2.2);
  }

  private buildCoil(): void {
    this.coil = new AnantaCoil(ISLAND, DECK_Y);
    this.coil.setRise(0);
    this.world.add(this.coil.group);
    for (const [x, z, r, y] of this.coil.discs) {
      this.floors.push({ disc: [x, z, r], y, on: () => this.lockIndex >= 3 && this.coilRise >= 1 });
    }
    this.coil.lamps.forEach((lamp, i) => {
      this.spots.push({
        pos: lamp.pos,
        radius: 2.7,
        prompt: () => (this.lockIndex === 3 && this.coilRise >= 1 && !lamp.lit ? `Light the lamp of ${i}D · ${MEMORY_NAMES[i]}` : null),
        use: () => this.lightLamp(i),
      });
    });
  }

  private lightLamp(i: number): void {
    const lamp = this.coil.lamps[i];
    if (lamp.lit) return;
    lamp.lit = true;
    this.ctx.audio.playPulse(392 + i * 44, 0.18, 'triangle');
    this.ctx.narrate([MEMORY_LINES[i]]);
    const n = this.coil.lamps.filter((l) => l.lit).length;
    this.ctx.notifyCenterToast(`✦ ${i}D REMEMBERED · ${n} / 11`, 1.6);
  }

  /** The string to the island: a membrane wrapped round the 11th dimension, sized by the coupling. */
  private buildString(): void {
    const len = TUBE_Z0 - TUBE_Z1;
    const geo = new THREE.CylinderGeometry(1, 1, len, 48, 1, true);
    geo.rotateX(Math.PI / 2);
    this.tube = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x93c5fd, emissive: 0x1e3a8a, emissiveIntensity: 0.6, transparent: true, opacity: 0.6, side: THREE.DoubleSide, roughness: 0.4 }));
    this.tube.position.set(0, DECK_Y, (TUBE_Z0 + TUBE_Z1) / 2);
    this.thinString = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 6), glowMat(0xfef3c7));
    this.thinString.rotation.x = Math.PI / 2;
    this.thinString.position.set(0, DECK_Y, (TUBE_Z0 + TUBE_Z1) / 2);
    this.world.add(this.tube, this.thinString);
    // Arches over the ocean: a tube wider than this jams against them
    for (const z of ARCH_Z) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(TUBE_MAX + 0.15, 0.12, 10, 48, Math.PI), mat(0xe9d5ff, { emissive: 0x6d28d9, emissiveIntensity: 0.4 }));
      arch.position.set(0, DECK_Y - (TUBE_MAX + 0.15), z);
      arch.scale.y = 1.3;
      this.world.add(arch);
    }
    // You walk on top of the tube, while the 11th dimension is the right size
    this.floors.push({ rect: [-0.75, 0.75, TUBE_Z1, TUBE_Z0], y: DECK_Y, on: () => this.lockIndex > 0 || this.tubeOk() });
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.65, 1.1, 8), mat(0xa78bfa, { emissive: 0x4c1d95, emissiveIntensity: 0.5 }));
    stone.position.set(COUPLE_STONE.x, DECK_Y + 0.55, COUPLE_STONE.z);
    this.world.add(stone);
    this.walls.push({ rect: [COUPLE_STONE.x - 0.5, COUPLE_STONE.x + 0.5, COUPLE_STONE.z - 0.5, COUPLE_STONE.z + 0.5] });
    const sign = textSprite('COUPLING STONE', '#ddd6fe', 2.6, 'Q weaker · E stronger');
    sign.position.set(COUPLE_STONE.x + 1.6, 2.6, COUPLE_STONE.z);
    this.world.add(sign);
  }

  private tubeOk(): boolean {
    const r = tubeR(this.coupling);
    return r >= TUBE_MIN && r <= TUBE_MAX;
  }

  private rideY(r: Ride): number {
    return DECK_Y + 1.15 * Math.sin((this.elapsed * Math.PI * 2) / BREATH + r.phase);
  }

  private buildSheets(): void {
    const make = (color: number) => {
      const geo = new THREE.PlaneGeometry(16, 10, 40, 26);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(
        geo,
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
      );
      const wire = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.35, fog: false }));
      m.add(wire);
      m.rotation.x = 0.32;
      m.position.set(0, 0, SHEETS_Z);
      this.world.add(m);
      return { m, geo };
    };
    const low = make(0x22d3ee);
    const high = make(0xf472b6);
    this.sheetLow = low.m;
    this.sheetHigh = high.m;
    this.sheetGeoLow = low.geo;
    this.sheetGeoHigh = high.geo;
    this.sheetBase = (low.geo.attributes.position.array as Float32Array).slice();
    const la = textSprite('A WHOLE UNIVERSE', '#a5f3fc', 3.2, 'shaped like a thin sheet');
    la.position.set(-9.8, 0.5, 0);
    this.sheetLow.add(la);
    const lb = textSprite('ANOTHER UNIVERSE', '#fbcfe8', 3.2, 'floating beside it');
    lb.position.set(-9.8, 0.5, 0);
    this.sheetHigh.add(lb);
    this.gapLabel = textSprite('↕ THE 11TH DIMENSION', '#fde68a', 3.6, 'the gap between them');
    this.world.add(this.gapLabel);

    this.flash = radiance(0xffffff, 1, 0);
    this.flash.position.set(0, 0, SHEETS_Z);
    this.world.add(this.flash);
    const nb = new THREE.Mesh(new THREE.SphereGeometry(1.6, 32, 20), bubbleMaterial(0xfef3c7, 1.5));
    this.newborn.add(nb, miniGalaxy(1.1, 120, 0xfff7d6));
    this.newborn.visible = false;
    this.world.add(this.newborn);

    // The control stone
    this.stoneMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 1.1, 8), mat(0x6d28d9, { emissive: 0x7c3aed, emissiveIntensity: 0.5, roughness: 0.35 }));
    this.stoneMesh.position.set(STONE.x, DECK_Y + 0.55, STONE.z);
    this.stoneMesh.castShadow = true;
    this.world.add(this.stoneMesh);
    this.walls.push({ rect: [STONE.x - 0.55, STONE.x + 0.55, STONE.z - 0.55, STONE.z + 0.55] });
    const stoneSign = textSprite('CONTROL STONE', '#ddd6fe', 2.6, 'Q apart · E together');
    stoneSign.position.set(STONE.x + 2.2, 2.4, STONE.z + 0.2);
    this.world.add(stoneSign);
  }

  private taraLabel(): string {
    return `3D · TĀRĀ, ${this.tara.moment().age}`;
  }

  private buildWindows(): void {
    this.tara = new TaraPicture();
    const specs: [string, string, number, number][] = [
      [
        '0D · THE SPARK',
        'Far below, a tiny spark hears a song for the very first time… clap · clap-clap · pause · clap. And it claps back! Where have you heard that before?',
        -4.0,
        -21.0,
      ],
      ['1D · THE WORM ON A LINE', 'The worm swims left when you go left. Walk toward it and it stays still. It can only keep one direction.', -2.4, -25.6],
      ['2D · THE FLATWORM', 'The flatworm follows your steps across its page. Do you remember being that shadow?', 2.4, -25.6],
      [this.taraLabel(), '', 4.0, -21.0], // (her line is made when your light arrives: her age can change)
    ];
    specs.forEach(([label, line, x, z], i) => {
      const tara = i === 3;
      // Tārā's picture sits above your head (so you can see it over your shoulder); the spark a bit higher too
      const baseY = DECK_Y + (tara ? 3.05 : i === 0 ? 2.15 : 1.7);
      const g = new THREE.Group();
      g.position.set(x, baseY, z);
      g.lookAt(ISLAND.x, baseY, ISLAND.z);
      let frame: THREE.Mesh;
      if (tara) {
        frame = new THREE.Mesh(rectFrame(TARA_W, TARA_H, 0.1), glowMat(0xc4b5fd, 0.95));
        const pic = new THREE.Mesh(new THREE.PlaneGeometry(TARA_W, TARA_H), new THREE.MeshBasicMaterial({ map: this.tara.tex, fog: false, toneMapped: false, transparent: true }));
        pic.position.z = -0.01;
        g.add(frame, pic);
        this.taraParts = [pic, frame];
      } else {
        frame = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.09, 12, 48), glowMat(0xc4b5fd, 0.95));
        const pane = new THREE.Mesh(new THREE.CircleGeometry(1.08, 40), new THREE.MeshBasicMaterial({ color: 0x0b1028, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false }));
        pane.position.z = -0.02; // (no depth: your light's glow must not be cut in half by it)
        g.add(frame, pane);
      }
      if (i === 0) {
        const spark = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
        this.song = new SparkSong(spark, 1.0);
        g.add(this.song.group);
      } else if (i === 1) {
        const lineMesh = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.02, 0.02), new THREE.MeshBasicMaterial({ color: 0x67f5d8 }));
        this.bacterium = new Bacterium1D(0.45);
        g.add(lineMesh, this.bacterium.group);
      } else if (i === 2) {
        const tilt = new THREE.Group();
        tilt.rotation.x = Math.PI / 2;
        this.flatworm = new PaperPal(0.38, 0, 0);
        tilt.add(this.flatworm.group);
        g.add(tilt);
      }
      // Your light's glow (behind Tārā's picture, so it never hides her)
      const glow = radiance(0xffd27a, tara ? 4.8 : 2.6, 0);
      glow.position.z = tara ? -0.15 : 0.05;
      g.add(glow);
      // (Tārā's name and age are painted on her picture: a sign above it would sit under the top bar)
      if (!tara) {
        const sign = textSprite(label, '#e9d5ff', 2.4);
        sign.position.set(0, 1.65, 0);
        g.add(sign);
      }
      g.visible = false;
      this.world.add(g);
      const w: Window = { label, line, pos: new THREE.Vector3(x, DECK_Y, z), group: g, ring: frame, glow, baseY, sent: false, arrived: false, orbT: -1 };
      this.windows.push(w);
      this.walls.push({ rect: [x - 0.5, x + 0.5, z - 0.5, z + 0.5], on: () => g.visible });
      this.spots.push({
        pos: w.pos,
        radius: 2.3,
        prompt: () => (this.lockIndex === 2 && !w.sent && this.orbFor < 0 ? `Send your light down to ${w.label}` : null),
        use: () => this.sendLight(i),
      });
    });
    this.orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshBasicMaterial({ color: 0xfff1c2 }));
    this.orb.add(radiance(0xffd27a, 1.8, 0.9));
    this.orb.visible = false;
    this.world.add(this.orb);
  }

  private buildPool(): void {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.4, 40), glowMat(0xfff7ed, 0.9));
    disc.rotation.x = -Math.PI / 2;
    disc.position.y = DECK_Y + 0.03;
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(1.2, 1.4, 30, 24, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfde7ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, fog: false })
    );
    col.position.y = 15;
    const g = radiance(0xffffff, 4, 0.7);
    g.position.y = DECK_Y + 1;
    this.pool.add(disc, col, g);
    this.pool.position.set(ISLAND.x, 0, ISLAND.z);
    this.pool.visible = false;
    this.world.add(this.pool);
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    if (lock === 0) {
      this.setCheckpoint(new THREE.Vector3(0, DECK_Y, 13), 0);
      this.tellOnce([
        'This is the Causal Ocean, outside every universe. Each bubble you see is a whole universe, with its own stars, its own worms, its own little sparks.',
        'A string runs to the island, thinner than a hair. But Edward Witten found in 1995 that when strings pull hard on each other (a strong “coupling”), an eleventh dimension, curled too small to see, grows wide. Then a string turns out to be a membrane wrapped round it. Turn the coupling up at the stone.',
      ]);
    } else if (lock === 1) {
      this.setCheckpoint(new THREE.Vector3(0, DECK_Y, -18), 0);
      this.ctx.grantPower('brane');
      this.ctx.narrate([
        'Out there float two universes shaped like thin sheets, one above the other along the 11th dimension. Scientists call such sheets “branes”.',
        'Some think our own Big Bang began when two of them touched. Nobody knows yet! Stand at the control stone and hold E to bring them together.',
      ]);
    } else if (lock === 2) {
      this.windows.forEach((w) => (w.group.visible = true));
      this.refreshTara();
      this.ctx.narrate([
        'Four windows have opened on the island. Through them you can see the lowest worlds: a spark, a worm on a line, a flatworm… and in the 3D window, a porch you know. That is Tārā, old now, listening at dusk.',
        'Take a few steps. See the little ones move with you? They’re your shadows. Walk to each window and press SPACE to send your light down.',
      ]);
    } else if (lock === 3) {
      this.setCheckpoint(new THREE.Vector3(-4.2, DECK_Y, ISLAND.z), Math.PI / 2);
      this.ctx.narrate([
        'Look: from the ocean rises a vast glowing coil, winding round the island. It is Ananta, the endless serpent, the same one whose body was your line when you were a little worm.',
        'Walk along His back from the west side of the island, and light a lamp for every world you climbed, from 0D to 10D. Remember them all.',
      ]);
    } else if (lock === 4) {
      // The coil's lamps are all lit: their names and the four windows' signs can rest now
      this.coil.setLabelsVisible(false);
      this.windows.forEach((w) => w.group.traverse((o) => {
        if ((o as THREE.Sprite).isSprite && (o as THREE.Sprite).material.map) o.visible = false;
      }));
      this.setCheckpoint(new THREE.Vector3(1.6, DECK_Y, -22.0), Math.PI);
      this.mangoGroup.visible = true;
      this.ctx.narrate([
        'Before you go home, someone is hungry. Nārada’s veena floats over the stone in the middle of the island, and he would very much like a mango.',
        'Long ago, the very same mango was planted in three little universes at the very same moment. But time does not run at the same speed everywhere: remember King Kakudmi, whose short wait in Brahmā’s world lasted ages on Earth? Look inside each bubble (SPACE).',
      ]);
    } else if (lock === 5) {
      this.mangoGroup.visible = false;
      this.pool.visible = true;
      // The last choice of the journey: stay vast, or go home small
      this.ctx.ask('“You have seen every world from above. You could stay up here among the universes forever… or go back down and be a little spark again. Which will you choose?”', [
        {
          label: 'Stay up here, among the universes',
          run: () =>
            this.ctx.tell(
              [
                '“Stay? Ha! Look closely at Mahā-Viṣṇu: the Greatest of all does not stay far away. He lives inside every universe, and inside every single spark.”',
                '“Being great is not about staying high up. Even He chooses to be small, close to the little ones. Shall we follow Him home?”',
              ],
              () => this.finaleNarration()
            ),
        },
        {
          label: 'Go home and be a spark again',
          run: () =>
            this.ctx.tell(
              [
                '“That is exactly what the Greatest does! He lives inside every universe, and inside every single spark, close to the little ones.”',
              ],
              () => this.finaleNarration()
            ),
        },
      ]);
    }
  }

  private finaleNarration(): void {
    this.ctx.narrate([
      'Every spark below has a light now. There is only one place left to go: back to the very beginning.',
      'Step into the pool of light in the middle of the island and hold SPACE. Smaller than the smallest… greater than the greatest.',
    ]);
  }

  private sendLight(i: number): void {
    const w = this.windows[i];
    if (w.sent || this.orbFor >= 0) return;
    this.orbFor = i;
    w.orbT = 0;
    this.orbFrom.set(this.pos.x, this.pos.y + 1.4, this.pos.z);
    this.orb.visible = true;
    this.ctx.audio.playPulse(660 + i * 110, 0.16, 'sine');
  }

  /** Tārā's age (and so her window's name) is read again when the windows open. */
  private refreshTara(): void {
    const w = this.windows[3];
    if (!w) return;
    w.label = this.taraLabel();
    this.tara.refresh();
  }

  private taraLine(): string {
    const age = this.tara.moment().age;
    return `Far below, Tārā, ${age}, sits on her porch at dusk. Your light rings her little bell: clap · clap-clap · pause · clap… and she smiles.`;
  }

  /** Lights that landed (yours, or a friend's) that haven't been answered yet. */
  private checkArrivals(): void {
    this.windows.forEach((w, i) => {
      if (w.sent && !w.arrived && this.orbFor !== i) this.lightArrived(i, false);
    });
  }

  /** A window's story line, said right away (it answers what you just did). */
  private sayStory(line: string): void {
    if (this.storyAt === this.elapsed) this.ctx.narrate([line]);
    else this.ctx.narrateNow([line]);
    this.storyAt = this.elapsed;
  }

  /** Your light lands in window i. Tārā's bell rings in your rhythm; the spark at 0D hears the same song. */
  private lightArrived(i: number, mine: boolean): void {
    const w = this.windows[i];
    w.arrived = true;
    const t = this.elapsed;
    // (A friend's light from before you joined: show it, but no sound and no story)
    const now = this.lockIndex === 2;
    if (i === 3) {
      this.tara.hear(now ? t : t - 60);
      if (!now) return;
      playTaraRhythm(this.ctx.audio);
      // (Long enough to hear the bell and read her line, if this was the last window)
      this.listenUntil = Math.max(this.listenUntil, t + 4.6);
      this.sayStory(this.taraLine());
    } else if (i === 0) {
      this.song.hear(now ? t : t - 60, now);
      if (!now) return;
      playTaraRhythm(this.ctx.audio);
      // (…and to hear the spark answer, and wonder, before Nārada understands)
      this.listenUntil = Math.max(this.listenUntil, t + SONG_ANSWER + 3.6);
      setLoopRevealed();
      this.sayStory(w.line);
    } else if (mine && now) {
      this.ctx.audio.playLockChime(1);
      this.ctx.narrate([w.line]);
    }
  }

  // ───────────── per frame ─────────────

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    this.breath = Math.sin((t * Math.PI * 2) / BREATH);
    this.water.update(t, this.breath * 0.5 + 0.5);
    this.animateOcean(t);
    this.drawString(t);

    let metric = '';
    let prompt: string | undefined;
    let warp = 0;
    let strain = 0;
    let controls: string | undefined;
    const active: PowerId[] = [];

    if (this.lockIndex === 0) {
      controls = '<strong>WASD</strong> Walk · <strong>Drag / ← →</strong> Turn · at the coupling stone: <strong>Q / E</strong> (hold) weaker / stronger';
      const onIsland = Math.hypot(this.pos.x - ISLAND.x, this.pos.z - ISLAND.z) < ISLAND_R - 0.6 && Math.abs(this.pos.y - DECK_Y) < 0.2;
      if (onIsland) this.solve(0);
      const atStone = this.near(COUPLE_STONE, 2.4);
      if (atStone) {
        const dir = (this.held(input, 'KeyE') ? 1 : 0) - (this.held(input, 'KeyQ') ? 1 : 0);
        if (dir !== 0) {
          this.coupling = clamp01(this.coupling + dir * 0.3 * dt);
          if (Math.random() < dt * 8) this.ctx.audio.playPulse(220 + this.coupling * 500, 0.05, 'sine');
        }
      }
      const r = tubeR(this.coupling);
      metric = `STRING COUPLING ${this.coupling.toFixed(2)} · THE 11TH DIMENSION IS ${(2 * r).toFixed(2)} ACROSS\n${r < TUBE_MIN ? 'too small to see: it looks like a string' : r > TUBE_MAX ? 'too wide: it jams against the arches' : 'a membrane wrapped round it: a tube you can walk on'}`;
      prompt = atStone
        ? r < TUBE_MIN
          ? 'HOLD E · STRONGER COUPLING · WATCH THE HIDDEN DIMENSION GROW'
          : r > TUBE_MAX
            ? 'TOO WIDE FOR THE ARCHES · HOLD Q'
            : 'THE STRING IS A TUBE NOW! WALK ACROSS ON IT'
        : this.tubeOk()
          ? 'WALK ALONG THE TUBE TO THE ISLAND'
          : 'GO TO THE COUPLING STONE ON THE SHORE';
    } else if (this.lockIndex === 1) {
      const atStone = this.near(STONE, 2.4);
      if (atStone) {
        const dir = (this.held(input, 'KeyE') ? -1 : 0) + (this.held(input, 'KeyQ') ? 1 : 0);
        if (dir !== 0) {
          this.gap = Math.max(0, Math.min(GAP0, this.gap + dir * 1.7 * dt));
          active.push('brane');
          strain = 0.25;
          if (Math.random() < dt * 6) this.ctx.audio.playPulse(200 + (GAP0 - this.gap) * 50, 0.05, 'triangle');
        }
        prompt = 'HOLD E · PUSH THE TWO UNIVERSES TOGETHER (Q PULLS THEM APART)';
      }
      metric = `THE GAP ALONG THE 11TH DIMENSION · ${this.gap.toFixed(1)} → 0`;
      if (this.gap <= 0.25 && !this.banged) this.bigBang();
    } else if (this.lockIndex === 2) {
      controls = '<strong>WASD</strong> Walk · <strong>Drag / ← →</strong> Turn · <strong>SPACE</strong> Send your light';
      this.checkArrivals();
      const n = this.windows.filter((w) => w.sent).length;
      metric = `LIGHT SENT DOWN · ${n} / 4 WORLDS\n${this.windows.map((w) => `${w.sent ? '✓' : '·'} ${w.label.split(' · ')[0]}`).join('   ')}`;
      if (n === 4 && this.orbFor < 0) {
        // Let the last song be heard first: then Nārada understands what it was
        if (t >= this.listenUntil) {
          setLoopRevealed();
          this.solve(2);
        } else prompt = 'LISTEN…';
      }
    } else if (this.lockIndex === 3) {
      if (this.coilRise < 1) {
        this.coilRise = Math.min(1, this.coilRise + dt / 3.5);
        this.coil.setRise(smooth(this.coilRise));
        warp = Math.max(warp, 0.12);
        prompt = 'ANANTA’S COIL IS RISING FROM THE OCEAN…';
      }
      controls = '<strong>WASD</strong> Walk along Ananta’s coil · <strong>Drag / ← →</strong> Turn · <strong>SPACE</strong> Light a memory lamp';
      const lit = this.coil.lamps.filter((l) => l.lit).length;
      metric = `MEMORY LAMPS LIT · ${lit} / 11\n${this.coil.lamps.map((l) => `${l.lit ? '✦' : '·'}${l.dim}D`).join(' ')}`;
      if (lit === 11) this.solve(3);
    } else if (this.lockIndex === 4) {
      controls = '<strong>WASD</strong> Walk · <strong>Drag / ← →</strong> Turn · <strong>SPACE</strong> Look / take / give';
      const looked = this.mangoBubbles.filter((m) => m.looked).length;
      metric = `CLOCKS OF OTHER UNIVERSES · LOOKED INTO ${looked} / 3\n${this.mangoBubbles
        .map((m, i) => `${'ABC'[i]}: ${m.looked ? `time ${TIME_SPEEDS[i].name.toLowerCase()}` : '?'}`)
        .join(' · ')} · mango: ${this.mangoGiven ? 'eaten!' : this.mangoHeld ? 'in your hands' : 'not yet'}`;
      if (this.mangoHeld) prompt = this.near(NARADA_STONE, 2.0) ? undefined : 'BRING THE MANGO TO NĀRADA’S STONE';
      if (this.mangoGiven) this.solve(4);
    } else if (this.lockIndex === 5) {
      controls = '<strong>WASD</strong> Walk · <strong>Drag / ← →</strong> Turn · <strong>SPACE</strong> Hold in the pool of light';
      const k = this.holdToFinish(dt, input, ISLAND, 1.8, 3.0, 5);
      this.collapse = k;
      warp = k;
      strain = k * 0.8;
      if (this.near(ISLAND, 1.8)) prompt = k > 0 ? `GOING HOME… ${Math.round((1 - k) * 11)}D` : 'HOLD SPACE IN THE POOL OF LIGHT';
      metric = `RETURNING TO THE POINT · ${Math.round(k * 100)}%`;
      if (k > 0) this.ctx.audio.setTensionModulation(0.3 + k * 0.7);
    }

    this.animateSheets(dt, t);
    this.animateWindows(dt, t);
    this.animateMango(dt, t);
    if (this.coil.group.visible) {
      this.coil.update(t);
      // In the finale the coil shrinks into the point with everything else
      this.coil.group.scale.setScalar(Math.max(0.01, 1 - smooth(this.collapse) * 0.98));
    }
    if (this.flashT > 0) {
      this.flashT = Math.max(0, this.flashT - dt);
      warp = Math.max(warp, this.flashT * 0.6);
    }
    return { metricText: metric, centerPrompt: prompt, controlsOverride: controls, warpPulse: warp, strainLevel: strain, activePowers: active };
  }

  private animateMango(_dt: number, t: number): void {
    if (!this.mangoGroup.visible) return;
    this.mangoBubbles.forEach((mb, i) => {
      const ts = TIME_SPEEDS[i];
      mb.hand.rotation.z = -t * ts.clock;
      mb.group.position.y = DECK_Y + 1.6 + Math.sin(t * 1.1 + i * 2) * 0.1;
      (mb.skin.material as THREE.ShaderMaterial).uniforms.uTime.value = t;
      // The fast universe's tree sways quickly (its wind blows at its own speed)
      mb.tree.rotation.z = Math.sin(t * ts.clock * 0.6) * 0.06;
    });
    this.naradaVeena.position.y = DECK_Y + 2.0 + Math.sin(t * 1.6) * 0.15;
    this.naradaVeena.rotation.y = t * 0.4;
    this.carried.visible = this.mangoHeld;
    if (this.mangoHeld) this.carried.position.set(this.pos.x, this.pos.y + 2.35 + Math.sin(t * 4) * 0.06, this.pos.z);
  }

  /** The string swells into a tube as the 11th dimension grows; its top stays level with the decks. */
  private drawString(t: number): void {
    const r = this.lockIndex > 0 ? Math.max(tubeR(this.coupling), (TUBE_MIN + TUBE_MAX) / 2) : tubeR(this.coupling);
    this.tube.scale.set(r, r, 1);
    this.tube.position.y = DECK_Y - r;
    this.tube.visible = r > 0.12 && this.collapse < 0.5;
    this.thinString.visible = this.collapse < 0.5;
    const ok = r >= TUBE_MIN && r <= TUBE_MAX;
    const m = this.tube.material as THREE.MeshStandardMaterial;
    m.color.setHex(ok ? 0x6ee7b7 : r > TUBE_MAX ? 0xf87171 : 0x93c5fd);
    m.opacity = 0.5 + 0.1 * Math.sin(t * 2);
  }

  private bigBang(): void {
    this.banged = true;
    this.gap = 0;
    this.flashT = 1.2;
    this.newbornT = 0;
    this.newborn.visible = true;
    this.ctx.audio.playBreakoutRiser(11);
    this.ctx.notifyCenterToast('✦ THE SHEETS TOUCH · A NEW UNIVERSE IS BORN ✦', 3);
    this.solve(1);
  }

  private animateOcean(t: number): void {
    const b = this.breath;
    (this.breathGlow.material as THREE.SpriteMaterial).opacity = 0.28 + 0.18 * (b * 0.5 + 0.5);
    this.breathGlow.scale.setScalar(200 * (0.92 + 0.08 * b));
    this.decorMat.uniforms.uTime.value = t;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const shrink = 1 - smooth(this.collapse) * 0.97;
    for (let i = 0; i < this.decorBase.length; i++) {
      const d = this.decorBase[i];
      const a = d.a + t * 0.004 * d.k;
      const r = d.r * shrink;
      const pos = new THREE.Vector3(Math.cos(a) * r + ISLAND.x * (1 - shrink), (d.y + b * 3 * d.k) * shrink, Math.sin(a) * r + ISLAND.z);
      const s = d.s * (0.92 + 0.08 * b) * shrink + 0.02;
      m.compose(pos, q, new THREE.Vector3(s, s, s));
      this.decor.setMatrixAt(i, m);
    }
    this.decor.instanceMatrix.needsUpdate = true;
    for (const r of this.rides) {
      const y = this.rideY(r);
      r.group.position.y = y - BUBBLE_R * 0.6;
      (r.skin.material as THREE.ShaderMaterial).uniforms.uTime.value = t;
      const reachable = y <= this.pos.y + 0.6 && Math.hypot(r.x - this.pos.x, r.z - this.pos.z) < 4.2;
      (r.ring.material as THREE.MeshBasicMaterial).color.setHex(reachable ? 0x4ade80 : 0x8b7fb8);
      r.group.scale.setScalar(1 - smooth(this.collapse) * 0.95);
    }
  }

  private animateSheets(dt: number, t: number): void {
    const low = this.sheetGeoLow.attributes.position.array as Float32Array;
    const high = this.sheetGeoHigh.attributes.position.array as Float32Array;
    const calm = this.banged ? 0.3 : 1;
    for (let i = 0; i < low.length; i += 3) {
      const x = this.sheetBase[i];
      const z = this.sheetBase[i + 2];
      low[i + 1] = Math.sin(x * 0.5 + t * 1.1) * 0.25 * calm + Math.cos(z * 0.7 + t * 0.8) * 0.15 * calm;
      high[i + 1] = Math.sin(x * 0.45 - t * 0.9) * 0.25 * calm + Math.cos(z * 0.6 - t * 1.2) * 0.15 * calm;
    }
    this.sheetGeoLow.attributes.position.needsUpdate = true;
    this.sheetGeoHigh.attributes.position.needsUpdate = true;
    const baseY = OCEAN_Y + 1.0;
    this.sheetLow.position.y = baseY;
    this.sheetHigh.position.y = baseY + 0.4 + this.gap * 0.55;
    this.gapLabel.position.set(8.8, baseY + 0.4 + (this.gap * 0.55) / 2, SHEETS_Z + 1);
    this.gapLabel.visible = !this.banged && this.lockIndex <= 1;
    const fade = 1 - smooth(this.collapse);
    (this.sheetLow.material as THREE.MeshBasicMaterial).opacity = (this.banged ? 0.25 : 0.42) * fade;
    (this.sheetHigh.material as THREE.MeshBasicMaterial).opacity = (this.banged ? 0.25 : 0.42) * fade;
    this.sheetLow.visible = this.sheetHigh.visible = fade > 0.02;
    // The flash and the newborn universe rising from where they touched
    const fm = this.flash.material as THREE.SpriteMaterial;
    fm.opacity = Math.min(0.8, this.flashT * 0.9);
    this.flash.scale.setScalar(4 + (1.2 - this.flashT) * 22);
    this.flash.position.y = baseY + 0.3;
    if (this.newbornT >= 0) {
      this.newbornT = Math.min(1, this.newbornT + dt / 7);
      const k = smooth(this.newbornT);
      this.newborn.position.set(Math.sin(t * 0.3) * 2 * k, baseY + 0.5 + k * 15, SHEETS_Z - k * 10);
      this.newborn.scale.setScalar((0.2 + k * 1.5) * (1 - smooth(this.collapse) * 0.95));
      this.newborn.rotation.y = t * 0.3;
    }
    const stoneM = this.stoneMesh.material as THREE.MeshStandardMaterial;
    stoneM.emissiveIntensity = this.lockIndex === 1 ? 0.5 + Math.sin(t * 4) * 0.25 : 0.25;
  }

  private animateWindows(dt: number, t: number): void {
    if (this.windows[0].group.visible) {
      this.checkArrivals();
      const live = this.lockIndex === 2;
      // The windows replay one movement with fewer directions at each step.
      const x = THREE.MathUtils.clamp((this.pos.x - ISLAND.x) / ISLAND_R, -1, 1) * 0.61;
      const z = THREE.MathUtils.clamp((this.pos.z - ISLAND.z) / ISLAND_R, -1, 1) * 0.61;
      const speed = (x - this.bacterium.group.position.x) / Math.max(dt, 0.001);
      this.flatworm.update(dt, t, x, z, 0.04);
      this.bacterium.group.position.x = x;
      this.bacterium.update(dt, t, THREE.MathUtils.clamp(speed, -2, 2), 0);
      this.song.update(t, live, this.ctx.audio);
      this.tara.update(t, live);
    }
    const cam = this.ctx.camera.position;
    this.windows.forEach((w, i) => {
      (w.ring.material as THREE.MeshBasicMaterial).color.setHex(w.sent ? 0xfacc15 : 0xc4b5fd);
      const gm = w.glow.material as THREE.SpriteMaterial;
      gm.opacity = w.sent ? (i === 0 ? 0.3 : 0.55) + Math.sin(t * 2 + i) * 0.15 : 0;
      // In the finale the windows shrink away and drift up, out of your way
      const k = smooth(this.collapse);
      w.group.scale.setScalar(Math.max(0.01, Math.pow(1 - k, 1.5)) * (w.sent ? 1 + Math.sin(t * 3 + i) * 0.02 : 1));
      w.group.position.y = w.baseY + k * 5;
      if (i === 3) {
        // Tārā's picture turns to face you, wherever you look at it from…
        const gp = w.group.position;
        w.group.rotation.set(0, Math.atan2(cam.x - gp.x, cam.z - gp.z), 0);
        // …and fades away when the camera comes right up to it (from the far side of the island)
        const fade = clamp01((cam.distanceTo(gp) - 4.2) / 2.2);
        this.taraParts.forEach((m, j) => {
          m.visible = fade > 0.01;
          (m.material as THREE.MeshBasicMaterial).opacity = fade * (j === 0 ? 1 : 0.95);
        });
        gm.opacity *= fade;
      }
    });
    // The orb of light flying from you into a window
    if (this.orbFor >= 0) {
      const w = this.windows[this.orbFor];
      w.orbT = Math.min(1, w.orbT + dt / 0.9);
      const target = w.group.position.clone();
      const k = smooth(w.orbT);
      this.orb.position.lerpVectors(this.orbFrom, target, k);
      this.orb.position.y += Math.sin(k * Math.PI) * 1.2;
      if (w.orbT >= 1) {
        const i = this.orbFor;
        w.sent = true;
        this.orb.visible = false;
        this.orbFor = -1;
        if (!w.arrived) this.lightArrived(i, true);
      }
    }
    this.pool.scale.setScalar(1 + smooth(this.collapse) * 0.6);
  }

  protected objective(): THREE.Vector3 | null {
    switch (this.lockIndex) {
      case 0:
        return this.tubeOk() || this.pos.z < TUBE_Z0 ? ISLAND.clone().setZ(ISLAND.z + 3) : COUPLE_STONE.clone().setX(COUPLE_STONE.x - 1.3);
      case 1:
        return STONE.clone().setZ(STONE.z + 1.3);
      case 2: {
        const w = this.windows.find((x) => !x.sent);
        if (!w) return null;
        // Once you're at it, the beacon goes (its column would stand between you and the window)
        if (this.near(w.pos, 2.3)) return null;
        return new THREE.Vector3(w.pos.x + (ISLAND.x - w.pos.x) * 0.4, DECK_Y, w.pos.z + (ISLAND.z - w.pos.z) * 0.4);
      }
      case 3: {
        if (this.coilRise < 1) return null;
        const next = this.coil.lamps.find((l) => !l.lit);
        return next ? next.stand.clone() : ISLAND.clone();
      }
      case 4: {
        // (Beacons on the island side of each bubble: the bubbles sit at the island's edge)
        if (this.mangoHeld || this.mangoGiven) return NARADA_STONE.clone().setZ(NARADA_STONE.z + 1.7);
        const next = this.mangoBubbles.find((m) => !m.looked);
        if (next) return next.pos.clone().setZ(next.pos.z - 1.5);
        return MANGO_SPOTS[1].clone().setZ(MANGO_SPOTS[1].z - 1.5);
      }
      default:
        return ISLAND.clone();
    }
  }

  protected hints(): string[] {
    return [
      'At the coupling stone on the shore, hold E: the string swells into a tube as the 11th dimension grows. Stop when the tube is green (wide enough to walk, small enough for the arches), then walk along it to the island. Too far? Hold Q.',
      'Walk up to the purple control stone at the far edge of the island and HOLD E until the two glowing sheets touch.',
      'Walk up to each of the four windows (the big one is Tārā’s, in 3D) and press SPACE. Your light flies in. Watch and listen at the 3D and the 0D windows.',
      'Step from the west edge of the island onto the glowing coil and walk along its back. Stop beside each lamp and press SPACE. Light all eleven, 0D to 10D.',
      'Walk up to each of the three bubbles near the shore side of the island and press SPACE to look inside. In one, time runs fast and the mango tree is already full of ripe fruit: press SPACE again there to take one, then press SPACE at Nārada’s stone with the floating veena.',
      'Stand in the white pool of light in the middle of the island and hold SPACE.',
    ];
  }

  protected resetLockState(): void {
    if (this.lockIndex === 1 && !this.banged) this.gap = GAP0;
  }

  protected stageShared(): SharedField[] {
    return [
      { key: 'gap', kind: 'any', get: () => Math.round(this.gap * 100) / 100, set: (v) => (this.gap = Number(v)) },
      { key: 'coupling', kind: 'any', get: () => Math.round(this.coupling * 400) / 400, set: (v) => (this.coupling = clamp01(Number(v))) },
      {
        key: 'bang',
        kind: 'max',
        get: () => (this.banged ? 1 : 0),
        set: (v) => {
          if (Number(v) > 0 && !this.banged) {
            this.banged = true;
            this.gap = 0;
            this.flashT = 1.2;
            this.newbornT = 0;
            this.newborn.visible = true;
          }
        },
      },
      {
        key: 'lamps',
        kind: 'max',
        get: () => this.coil.lamps.map((l) => l.lit),
        set: (v) =>
          (v as boolean[]).forEach((b, i) => {
            const l = this.coil.lamps[i];
            if (l && b && !l.lit) l.lit = true;
          }),
      },
      {
        key: 'mangoLooked',
        kind: 'max',
        get: () => this.mangoBubbles.map((m) => m.looked),
        set: (v) =>
          (v as boolean[]).forEach((b, i) => {
            const m = this.mangoBubbles[i];
            if (m && b && !m.looked) {
              m.looked = true;
              this.updateMangoLabel(i);
            }
          }),
      },
      {
        key: 'mangoGiven',
        kind: 'max',
        get: () => (this.mangoGiven ? 1 : 0),
        set: (v) => {
          if (Number(v) > 0 && !this.mangoGiven) {
            this.mangoGiven = true;
            this.mangoHeld = false;
          }
        },
      },
      {
        key: 'sent',
        kind: 'max',
        get: () => this.windows.map((w) => w.sent),
        set: (v) =>
          (v as boolean[]).forEach((b, i) => {
            const w = this.windows[i];
            if (w && b && !w.sent) w.sent = true;
          }),
      },
    ];
  }

  teamPart(): string | null {
    if (this.lockIndex === 0) return 'One of you turns the coupling at the stone; everyone crosses on the tube.';
    if (this.lockIndex === 1) return this.team.rank === 0 ? 'At the control stone, hold E to push the sheets together.' : 'Watch the sheets and tell your friend when they are close (you can hold E too).';
    if (this.lockIndex === 2) {
      const mine = this.windows.map((w, i) => (isMyPart(i, this.team) ? w.label.split(' · ')[0] : null)).filter(Boolean);
      const name = PART_NAMES[partColour(this.team.rank, this.team)] ?? '';
      return `Send light into the ${mine.join(' and ')} window${mine.length > 1 ? 's' : ''}${name ? ` (${name})` : ''}.`;
    }
    if (this.lockIndex === 3) return 'Walk Ananta’s coil together and light the memory lamps (SPACE): any of you can light any lamp.';
    if (this.lockIndex === 4) {
      const i = this.team.rank % 3;
      return `Look inside universe ${'ABC'[i]} (SPACE) and tell your friends how fast its clock runs. Whoever finds the ripe mango brings it to Nārada.`;
    }
    return 'Step into the pool of light together and hold SPACE.';
  }

  drawHigherView(c: CanvasRenderingContext2D, w: number, h: number, t: number): HigherView {
    c.font = '10px "JetBrains Mono", monospace';
    if (this.lockIndex === 0) {
      // The string seen end-on: the 11th dimension is the circle round it, sized by the coupling
      const cx = w / 2;
      const cy = 80;
      const k = 26;
      const r = tubeR(this.coupling);
      c.strokeStyle = 'rgba(167,139,250,0.5)';
      c.setLineDash([4, 4]);
      c.beginPath();
      c.arc(cx, cy, TUBE_MIN * k, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.arc(cx, cy, TUBE_MAX * k, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
      c.strokeStyle = this.tubeOk() ? '#6ee7b7' : r > TUBE_MAX ? '#f87171' : '#93c5fd';
      c.lineWidth = 3;
      c.beginPath();
      c.arc(cx, cy, Math.max(1.5, r * k), 0, Math.PI * 2);
      c.stroke();
      c.lineWidth = 1;
      c.fillStyle = '#f5d0fe';
      c.fillText('THE STRING, END-ON: ITS 11TH DIMENSION', 8, 16);
      c.fillText(`coupling ${this.coupling.toFixed(2)} → circle ${(2 * r).toFixed(2)} across`, 8, 30);
      c.fillStyle = '#94a3b8';
      c.fillText('dashed: wide enough to walk · small enough for the arches', 8, h - 10);
    } else if (this.lockIndex === 1) {
      const yLow = 120;
      const yHigh = yLow - 10 - this.gap * 10;
      c.lineWidth = 4;
      c.strokeStyle = '#22d3ee';
      c.beginPath();
      c.moveTo(30, yLow);
      c.lineTo(w - 30, yLow);
      c.stroke();
      c.strokeStyle = '#f472b6';
      c.beginPath();
      c.moveTo(30, yHigh);
      c.lineTo(w - 30, yHigh);
      c.stroke();
      c.strokeStyle = '#fde68a';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(w / 2, yHigh + 4);
      c.lineTo(w / 2, yLow - 4);
      c.stroke();
      c.fillStyle = '#fde68a';
      c.fillText(`11TH DIMENSION · GAP ${this.gap.toFixed(1)}`, w / 2 - 70, Math.min(yHigh - 8, 22));
    } else if (this.lockIndex === 2) {
      const flat = this.flatworm.group.position;
      this.windows.forEach((win, i) => {
        const cx = (i + 0.5) * w / 4;
        const cy = h / 2;
        const r = Math.min(w / 10, h / 5);
        const colour = win.sent ? '#facc15' : '#c4b5fd';
        c.strokeStyle = colour;
        c.lineWidth = 1.5;
        c.fillStyle = colour;
        c.fillText(`${i}D${win.sent ? ' ✓' : ''}`, cx - 7, cy + r + 17);
        if (i === 3) {
          c.strokeRect(cx - r, cy - r * 0.7, 2 * r, r * 1.4);
          c.fillText('TĀRĀ', cx - 12, cy + 4);
          return;
        }
        // Keep the same coordinates as the windows, even when the camera
        // faces away from them. The point loses x, the thread loses z.
        if (i === 2) c.strokeRect(cx - r, cy - r, 2 * r, 2 * r);
        if (i === 1) c.fillRect(cx - r, cy - 0.75, r * 2, 1.5);
        c.fillStyle = '#83ffdf';
        c.beginPath();
        c.arc(cx + (i ? flat.x * r : 0), cy + (i === 2 ? flat.z * r : 0), 4, 0, Math.PI * 2);
        c.fill();
      });
      c.fillStyle = '#e9d5ff';
      c.fillText('ONE STEP · THREE SHADOWS', 8, 21);
    } else if (this.lockIndex === 4) {
      // Three clocks running at different speeds, and how far the same mango has grown in each
      this.mangoBubbles.forEach((mb, i) => {
        const ts = TIME_SPEEDS[i];
        const cx = 40 + i * ((w - 80) / 2);
        const cy = 62;
        c.strokeStyle = '#facc15';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(cx, cy, 22, 0, Math.PI * 2);
        c.stroke();
        const a = -Math.PI / 2 + t * ts.clock;
        c.strokeStyle = '#f8fafc';
        c.beginPath();
        c.moveTo(cx, cy);
        c.lineTo(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17);
        c.stroke();
        const known = mb.looked;
        c.fillStyle = known ? '#e2e8f0' : '#64748b';
        c.fillText(known ? ts.name : '?', cx - (known ? ts.name.length * 3 : 3), cy + 38);
        // growth bar
        c.fillStyle = 'rgba(148,163,184,0.25)';
        c.fillRect(cx - 22, cy + 46, 44, 6);
        c.fillStyle = known ? (ts.grown >= 1 ? '#f59e0b' : '#4ade80') : '#475569';
        c.fillRect(cx - 22, cy + 46, 44 * (known ? ts.grown : 0), 6);
        c.fillStyle = '#94a3b8';
        c.fillText('ABC'[i], cx - 3, cy - 30);
      });
      c.fillStyle = '#fde68a';
      c.fillText('SAME TREE · SAME MOMENT · DIFFERENT TIME', 8, 16);
    } else if (this.lockIndex === 3) {
      // The ladder you climbed, a lamp for every rung
      const rowH = (h - 16) / 11;
      this.coil.lamps.forEach((l, i) => {
        const y = h - 10 - i * rowH;
        c.fillStyle = l.lit ? '#fde68a' : '#475569';
        c.beginPath();
        c.arc(22, y - 3, l.lit ? 4.5 : 3, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = l.lit ? '#f8fafc' : '#94a3b8';
        c.fillText(`${i}D · ${MEMORY_NAMES[i]}`, 34, y);
      });
      c.strokeStyle = 'rgba(45,212,191,0.6)';
      c.lineWidth = 2;
      c.beginPath();
      for (let i = 0; i <= 40; i++) {
        const y = 8 + (i / 40) * (h - 20);
        const x = w - 40 + Math.sin(i * 0.6 + t) * 14;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
    } else {
      const k = smooth(this.collapse);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + t * 0.2;
        const r = 60 * (1 - k) + 2;
        c.strokeStyle = `hsl(${i * 40},70%,75%)`;
        c.beginPath();
        c.arc(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r * 0.6, 8 * (1 - k) + 1, 0, Math.PI * 2);
        c.stroke();
      }
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(w / 2, h / 2, 3 + k * 4, 0, Math.PI * 2);
      c.fill();
    }
    const captions = [
      'Seen from beyond all dimensions, every universe is a bubble on one great breath.',
      'Two sheet-universes, a gap between them along the 11th dimension. When they touch: a big bang (an unproven idea).',
      'Walk across the island. The flatworm keeps two directions, the worm keeps one, and the spark stays still.',
      'Every rung of the ladder you climbed, 0D to 10D, is a lamp on one endless coil.',
      'Time does not run at the same speed in every universe. A minute in one can be a whole summer in another.',
      'Everything folds back into a single point: the place you began, where He was all along.',
    ];
    return { title: 'BEYOND ALL DIMENSIONS', tag: 'UNIVERSES ARE BUBBLES', caption: captions[Math.min(5, this.lockIndex)] };
  }
}
