import * as THREE from 'three';
import { DOORS, SMALL, TURNS_MAX, energy, sameSong, type Song } from '../../../core/TenDirections';
import { disposeTree, glowMat, glyph, mat, textSprite } from '../WorldKit';

const PTS = 220, GREEN = 0x7cf5c8, BIG_R = 1.75;
const STAND_X = [-4.3, 0, 4.3];
const NAMES = ['TRAVEL', 'WINDING', 'SIZE'], SUBS = ['how fast it runs round', 'times it wraps round', 'of your little circle'];

/** A circle with a closed string on it: `n` waves running round, `w` times wound. */
class StringOnCircle {
  readonly group = new THREE.Group();
  private ring: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>;
  private line: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private size = 1;
  constructor(colour: number) {
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 8, 96), glowMat(0x94a3b8, 0.8));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PTS * 3), 3));
    this.line = new THREE.Points(geo, new THREE.PointsMaterial({ color: colour, size: 0.13, transparent: true, depthWrite: false }));
    this.line.frustumCulled = false;
    this.group.add(this.ring, this.line);
  }
  update(dt: number, t: number, s: Song, radius: number, won: boolean): void {
    this.size += (radius - this.size) * Math.min(1, dt * 6);
    this.ring.scale.setScalar(this.size);
    this.ring.material.color.setHex(won ? GREEN : 0x94a3b8);
    const pos = this.line.geometry.attributes.position as THREE.BufferAttribute, turns = Math.max(s.w, 0.22), run = t * s.n * 0.9;
    for (let i = 0; i < PTS; i++) {
      const u = i / (PTS - 1), a = u * turns * Math.PI * 2 + run, off = s.w ? (u - 0.5) * 0.16 * s.w : 0, wave = s.n ? Math.sin((s.w ? a - run * 2 : u * Math.PI * 2) * (s.w ? s.n * 3 : s.n) + t * 6) * 0.1 : 0, r = this.size + off + wave + (s.w ? 0 : Math.sin(u * Math.PI * 2) * 0.09);
      pos.setXYZ(i, Math.cos(a) * r, Math.sin(a) * r, 0.05 + (s.w ? off * 0.8 : Math.cos(u * Math.PI * 2) * 0.09));
    }
    pos.needsUpdate = true;
  }
}

/** 10D III · your circle is far too small, and its string can still sing the big circle's song. */
export class CircleSong {
  readonly group = new THREE.Group();
  readonly stands = STAND_X.map(() => new THREE.Vector3());
  round = 0;
  /** What the three stands say: travel, winding, and which of the small circles. */
  set = [1, 0, 1];
  /** Seconds the two songs have been the same. */
  sameT = 0;
  readonly mine: Song = { r: 0.5, n: 1, w: 0 };
  private big = new StringOnCircle(0xfde68a);
  private small = new StringOnCircle(0x67e8f9);
  private dials: THREE.Sprite[] = [];
  private maps: THREE.Texture[];
  private rings: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>[] = [];

  constructor(at: THREE.Vector3) {
    this.group.position.copy(at);
    this.big.group.position.set(-3.3, 5.0, 3.2);
    this.small.group.position.set(3.3, 5.0, 3.2);
    const door = textSprite('THE DOOR’S CIRCLE', '#fde68a', 3.2, 'big', true), yours = textSprite('YOUR CIRCLE', '#67e8f9', 3.2, 'far too small', true);
    door.position.set(-3.3, 7.5, 3.2);
    yours.position.set(3.3, 7.5, 3.2);
    this.group.add(this.big.group, this.small.group, door, yours);
    this.maps = ['0', '1', '2', '3', '½', '⅓', '¼'].map((s) => (glyph(s, '#ffffff').material as THREE.SpriteMaterial).map!);
    STAND_X.forEach((x, i) => {
      this.stands[i].set(at.x + x, at.y, at.z + 7.9);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 0.9, 16), mat(0x7c6bb5)), dial = glyph('0', '#ffffff', 0.95), ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.8, 36), glowMat(0xffffff, 0.8)), name = textSprite(NAMES[i], '#e9d5ff', 1.9, SUBS[i]);
      post.position.set(x, 0.45, 6.7);
      dial.position.set(x, 1.5, 6.7);
      name.position.set(x, 2.45, 6.7);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(x, 0.03, 7.9);
      this.dials.push(dial);
      this.rings.push(ring);
      this.group.add(post, dial, ring, name);
    });
  }

  get done(): boolean {
    return this.round >= DOORS.length;
  }
  get door(): Song {
    return DOORS[Math.min(this.round, DOORS.length - 1)];
  }
  get same(): boolean {
    return sameSong(this.door, this.mine);
  }
  /** How near the two songs are, 0 to 1 (for the light and the sound). */
  get closeness(): number {
    return Math.exp(-Math.abs(energy(this.door) - energy(this.mine)));
  }
  turn(i: number, by: number): boolean {
    const to = this.set[i] + by;
    if (to < 0 || to > (i === 2 ? SMALL.length - 1 : TURNS_MAX)) return false;
    this.set[i] = to;
    return true;
  }
  goTo(round: number): void {
    this.round = round;
    this.sameT = 0;
  }

  /** `true` once the songs have been the same long enough to hear it. */
  update(dt: number, t: number, colour: (i: number) => number): boolean {
    this.mine.n = this.set[0];
    this.mine.w = this.set[1];
    this.mine.r = 1 / SMALL[this.set[2]];
    const won = this.same || this.done;
    this.sameT = this.same ? this.sameT + dt : 0;
    this.big.update(dt, t, this.door, BIG_R * (0.7 + this.door.r * 0.075), won);
    this.small.update(dt, t, this.mine, 0.25 + this.mine.r * 0.75, won);
    this.dials.forEach((d, i) => ((d.material as THREE.SpriteMaterial).map = this.maps[i === 2 ? 4 + this.set[2] : this.set[i]]));
    this.rings.forEach((r, i) => r.material.color.setHex(won ? GREEN : colour(i)));
    return this.sameT > 1.3 && !this.done;
  }

  /** The side panel: both songs as bars, travel and winding, and what they come to. */
  draw(c: CanvasRenderingContext2D, w: number, h: number): void {
    const bar = (y: number, name: string, v: number, col: string) => {
      c.fillStyle = '#cbd5e1';
      c.fillText(name, 8, y + 9);
      c.fillStyle = 'rgba(148,163,184,0.2)';
      c.fillRect(66, y, w - 78, 11);
      c.fillStyle = col;
      c.fillRect(66, y, Math.min(1, v / 5) * (w - 78), 11);
    };
    [this.door, this.mine].forEach((s, k) => {
      const y = 8 + k * (h / 2), col = k ? '#67e8f9' : '#fde68a';
      c.fillStyle = col;
      c.fillText(k ? 'YOURS' : 'THE DOOR’S SONG', 8, y + 8);
      bar(y + 15, 'TRAVEL', s.n / s.r, col);
      bar(y + 31, 'WINDING', s.w * s.r, col);
      bar(y + 47, 'TOGETHER', energy(s), this.same ? '#7cf5c8' : '#f8fafc');
    });
  }

  dispose(): void {
    for (const m of this.maps) m.dispose();
    disposeTree(this.group);
  }
}
