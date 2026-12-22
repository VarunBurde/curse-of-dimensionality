import * as THREE from 'three';
import { DIALS, FLAMES, LAMPS, SETTINGS, UNKNOWN, heard, hide, lampPossible, lampsLeft, learned, type Heard } from '../../../core/NineDirections';
import { isMyPart, partColourHex, type TeamInfo } from '../../../core/TeamParts';
import { glowMat, glyph, mat, smooth } from '../WorldKit';
import { softDot } from '../laws/softDot';

export const SIGNS = ['●', '▲', '■'];
const GAP = 1.9, SIDE = 27, STEP = 0.42, GOLD = 0xffc65c;
export const dialX = (d: number): number => (d - (DIALS - 1) / 2) * GAP;
/** Lamp `i` in the cloud: three dials for each way across it. */
const across = (i: number): number => (i - (SIDE - 1) / 2) * STEP;

/** 9D II · 19,683 lamps, one of them right, and a bell that only says nearer or further. */
export class Curse {
  /** The dials, along x (z = 0, on the ground). */
  readonly group = new THREE.Group();
  /** The lamps, hanging over the chasm. */
  readonly cloud = new THREE.Group();
  at: number[] = Array(DIALS).fill(0);
  possible: number[] = Array(DIALS).fill(UNKNOWN);
  right: number[] = hide(this.at);
  /** Turns used; and how often the lamp has been hidden anew. */
  used = 0;
  spins = 0;
  found = false;
  last: Heard | null = null;
  private drums: { sign: THREE.Sprite; body: THREE.Mesh; rim: THREE.MeshBasicMaterial; turn: number }[] = [];
  private maps: THREE.Texture[];
  private flames: THREE.Mesh[] = [];
  private lamps: THREE.Points;
  private shown = '';
  private here: THREE.Mesh;
  private glow: THREE.Sprite;
  private bell = new THREE.Group();
  private ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private rung = 9;
  /** How long the right lamp has been alight. */
  foundT = 0;

  constructor() {
    this.maps = SIGNS.map((s) => (glyph(s, '#fde68a').material as THREE.SpriteMaterial).map!);
    const stone = mat(0x8a93a6), wood = mat(0x6b4a2b);
    for (let d = 0; d < DIALS; d++) {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.6, 0.9, 3 * SETTINGS), stone), paint = glowMat(0xffffff), rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.05, 8, 32), paint), sign = glyph('●', '#fde68a', 0.85);
      body.position.set(dialX(d), 0.45, 0);
      body.castShadow = body.receiveShadow = true;
      rim.rotation.x = Math.PI / 2;
      rim.position.set(dialX(d), 0.93, 0);
      sign.position.set(dialX(d), 1.55, 0);
      this.drums.push({ sign, body, rim: paint, turn: 0 });
      this.group.add(body, rim, sign);
    }
    // One little flame for each turn you may take
    for (let i = 0; i < FLAMES; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), glowMat(GOLD));
      f.position.set((i - (FLAMES - 1) / 2) * 0.95, 0.12, -1.05);
      this.flames.push(f);
      this.group.add(f);
    }
    // The bell, in its own frame at the west end
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 3, 6), wood);
      post.position.set(s * 0.9, 1.5, 0);
      this.bell.add(post);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.18, 0.2), wood), body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.72, 1.1, 20), mat(0xd4af37, { metalness: 0.7, roughness: 0.3 })), swing = new THREE.Group();
    beam.position.y = 3;
    body.position.y = -0.8;
    swing.position.y = 2.95;
    swing.add(body);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 48), glowMat(GOLD, 0));
    this.ring.position.y = 2.1;
    this.bell.add(beam, swing, this.ring);
    this.bell.traverse((o) => (o.castShadow = true));
    this.bell.position.set(dialX(0) - 2.7, 0, -0.3);
    this.group.add(this.bell);

    const pos = new Float32Array(LAMPS * 3);
    for (let i = 0; i < LAMPS; i++) pos.set([across(i % SIDE), across(Math.floor(i / SIDE) % SIDE), across(Math.floor(i / SIDE / SIDE))], i * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(LAMPS * 3), 3));
    this.lamps = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.3, map: softDot(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.here = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), glowMat(0x67e8f9));
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softDot(), color: GOLD, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.glow.visible = false;
    this.cloud.add(this.lamps, this.here, this.glow);
  }

  get left(): number {
    return lampsLeft(this.possible);
  }
  get flamesLeft(): number {
    return FLAMES - this.used;
  }
  /** The lamp is hidden somewhere new, and the dials are thrown at random. */
  spin(): void {
    this.at = this.at.map(() => Math.floor(Math.random() * SETTINGS));
    this.right = hide(this.at);
    this.possible = Array(DIALS).fill(UNKNOWN);
    this.used = 0;
    this.last = null;
  }
  turn(d: number, by: 1 | -1): Heard {
    const from = this.at[d], to = (from + by + SETTINGS) % SETTINGS, answer = heard(from, to, this.right[d]);
    this.at[d] = to;
    this.possible[d] = learned(this.possible[d], from, to, answer);
    this.used++;
    this.ringBell(answer);
    return answer;
  }
  ringBell(answer: Heard): void {
    this.last = answer;
    this.rung = 0;
  }
  /** How many dials are right (this is what the bell's loudness follows). */
  get closeness(): number {
    return this.at.filter((s, d) => s === this.right[d]).length / DIALS;
  }

  update(dt: number, t: number, team: TeamInfo, near: number): void {
    this.found = this.found || this.at.every((s, d) => s === this.right[d]);
    if (this.found) this.possible = this.at.map((s) => 1 << s);
    this.drums.forEach((m, d) => {
      const known = this.possible[d] === 1 << this.at[d], want = (this.at[d] / SETTINGS) * Math.PI * 2;
      m.turn += Math.atan2(Math.sin(want - m.turn), Math.cos(want - m.turn)) * Math.min(1, dt * 12);
      m.body.rotation.y = m.turn;
      (m.sign.material as THREE.SpriteMaterial).map = this.maps[this.at[d]];
      m.sign.position.y = 1.55 + (known || this.found ? 0.22 : 0) + (d === near ? Math.sin(t * 5) * 0.05 : 0);
      m.rim.color.setHex(known || this.found ? GOLD : isMyPart(Math.floor(d / 3), team) ? partColourHex(Math.floor(d / 3), team) : 0x475569);
    });
    this.flames.forEach((f, i) => {
      const on = i < this.flamesLeft;
      (f.material as THREE.MeshBasicMaterial).color.setHex(on ? GOLD : 0x2b3444);
      f.scale.setScalar(on ? 1 + Math.sin(t * 8 + i) * 0.15 : 0.7);
    });
    // The bell swings, and its sound goes out as a ring: wide when near, small when far
    this.rung += dt;
    const k = Math.min(1, this.rung / 0.9);
    this.bell.children[3].rotation.z = Math.sin(this.rung * 9) * 0.45 * Math.max(0, 1 - this.rung / 1.4);
    this.ring.scale.setScalar(0.6 + k * (1.2 + this.closeness * 5));
    this.ring.material.opacity = (1 - k) * 0.9;
    this.ring.material.color.setHex(this.last === 'nearer' ? 0x7cf5c8 : this.last === 'further' ? 0xfb7185 : 0xcbd5e1);

    const key = this.possible.join('');
    if (key !== this.shown) {
      this.shown = key;
      const col = this.lamps.geometry.attributes.color as THREE.BufferAttribute, a = col.array as Float32Array;
      // (few lamps shine brighter than many, so the cloud never burns out the picture)
      const b = Math.min(1, 0.42 + (DIALS - Math.log(this.left) / Math.log(SETTINGS)) * 0.1);
      for (let i = 0; i < LAMPS; i++) {
        const on = lampPossible(i, this.possible);
        a[i * 3] = on ? b : 0.012;
        a[i * 3 + 1] = on ? b * 0.72 : 0.016;
        a[i * 3 + 2] = on ? b * 0.3 : 0.03;
      }
      col.needsUpdate = true;
    }
    const digit = (from: number) => this.at[from] + SETTINGS * this.at[from + 1] + SETTINGS * SETTINGS * this.at[from + 2];
    this.here.position.set(
      THREE.MathUtils.damp(this.here.position.x, across(digit(0)), 7, dt),
      THREE.MathUtils.damp(this.here.position.y, across(digit(3)), 7, dt),
      THREE.MathUtils.damp(this.here.position.z, across(digit(6)), 7, dt)
    );
    this.here.rotation.y = t * 2;
    this.glow.visible = this.found;
    if (this.found) {
      this.foundT += dt;
      this.glow.position.copy(this.here.position);
      this.glow.scale.setScalar(1 + 9 * smooth(Math.min(1, this.foundT / 0.8)) + Math.sin(t * 4) * 0.4);
    }
    this.cloud.rotation.y = this.found ? this.cloud.rotation.y : Math.sin(t * 0.15) * 0.22;
  }
}
