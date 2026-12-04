import * as THREE from 'three';
import { InputState, SharedField } from '../../core/types';
import { isMyPart, myPartsLabel, partColourHex, TeamInfo } from '../../core/TeamParts';
import { floatingLabel, floorRing, TempleHost, TempleStep, TempleTrial } from './TempleTrial';

/**
 * "Only Five Perfect Solids" (south-east court). Build a solid out of identical regular faces,
 * the same number meeting at every corner. Round a corner, the faces' angles must add up to LESS
 * than a full turn (360°) so they can fold up into the third direction. Exactly 360° and they lie
 * flat (a tiling of the plane, like the 2D trial); more and they can't close at all.
 *
 * Triangles (60°): 3, 4 or 5 at a corner (180°, 240°, 300°) → tetrahedron, octahedron, icosahedron.
 * Squares (90°): only 3 (270°) → cube. Pentagons (108°): only 3 (324°) → dodecahedron.
 * Hexagons (120°): 3 make exactly 360°: flat. That is all: Euclid proves it at the end of the
 * Elements (Book XIII). In 4D there turn out to be six, and from 5D up only three.
 *
 * Five altars. At an altar, Q / E choose the face, SPACE how many meet at each corner. Raise all five
 * different solids. Co-op: each altar belongs to one player.
 */

export const SOLIDS_COURT = new THREE.Vector3(16.5, 0, 15.2);
const ALTARS = 5;
const FACES = [3, 4, 5, 6];
const FACE_NAMES = ['TRIANGLES', 'SQUARES', 'PENTAGONS', 'HEXAGONS'];
const COUNTS = [3, 4, 5, 6];
const angle = (sides: number) => 180 - 360 / sides;

type Result = { kind: 'solid'; id: number; name: string } | { kind: 'flat' } | { kind: 'open' };

/** What `count` faces with `sides` sides at every corner make. */
export function fold(sides: number, count: number): Result {
  const sum = angle(sides) * count;
  if (sum > 360 + 1e-9) return { kind: 'open' };
  if (Math.abs(sum - 360) < 1e-9) return { kind: 'flat' };
  const table: Record<string, [number, string]> = {
    '3,3': [0, 'TETRAHEDRON (4 faces)'],
    '3,4': [1, 'OCTAHEDRON (8 faces)'],
    '3,5': [2, 'ICOSAHEDRON (20 faces)'],
    '4,3': [3, 'CUBE (6 faces)'],
    '5,3': [4, 'DODECAHEDRON (12 faces)'],
  };
  const [id, name] = table[`${sides},${count}`];
  return { kind: 'solid', id, name };
}

function altarPos(i: number): THREE.Vector3 {
  const a = -Math.PI / 2 + (i / ALTARS) * Math.PI * 2;
  return new THREE.Vector3(SOLIDS_COURT.x + Math.cos(a) * 4.2, 0, SOLIDS_COURT.z + Math.sin(a) * 4.2);
}

export class PlatonicSolids implements TempleTrial {
  readonly group = new THREE.Group();
  /** Per altar: index into FACES and into COUNTS. */
  // (every altar starts flat or unclosed: nothing is given away)
  private face = [3, 3, 3, 3, 3];
  private count = [0, 1, 2, 3, 0];
  private solved = false;
  private teamKey = '';
  private shapes: THREE.Mesh[] = [];
  private rings: THREE.Mesh[] = [];
  private labels = Array.from({ length: ALTARS }, () => floatingLabel(3.4, 0.85));
  private geos = [
    new THREE.TetrahedronGeometry(0.75),
    new THREE.OctahedronGeometry(0.75),
    new THREE.IcosahedronGeometry(0.75),
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.DodecahedronGeometry(0.75),
  ];
  private flatGeo = new THREE.CircleGeometry(1.0, 6);
  private openGeo = new THREE.TorusKnotGeometry(0.4, 0.12, 48, 6, 2, 3);
  private solidMat = new THREE.MeshStandardMaterial({ color: 0xf5c451, metalness: 0.5, roughness: 0.3, flatShading: true });
  private flatMat = new THREE.MeshStandardMaterial({ color: 0x7cc8ff, side: THREE.DoubleSide, flatShading: true });
  private openMat = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.7, flatShading: true });

  constructor() {
    const stone = new THREE.MeshStandardMaterial({ color: 0xe8e1d4, roughness: 0.6 });
    for (let i = 0; i < ALTARS; i++) {
      const p = altarPos(i);
      const altar = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 1.0, 5), stone);
      altar.position.set(p.x, 0.5, p.z);
      const shape = new THREE.Mesh(this.geos[0], this.solidMat);
      shape.position.set(p.x, 1.85, p.z);
      const ring = floorRing(1.3, 1.5, 0xffffff, 0.5);
      ring.position.set(p.x, 0.03, p.z);
      const label = this.labels[i].sprite;
      label.position.set(p.x, 3.2, p.z);
      this.shapes.push(shape);
      this.rings.push(ring);
      this.group.add(altar, shape, ring, label);
    }
  }

  private result(i: number): Result {
    return fold(FACES[this.face[i]], COUNTS[this.count[i]]);
  }

  private built(): Set<number> {
    const ids = new Set<number>();
    for (let i = 0; i < ALTARS; i++) {
      const r = this.result(i);
      if (r.kind === 'solid') ids.add(r.id);
    }
    return ids;
  }

  isSolid(x: number, z: number): boolean {
    for (let i = 0; i < ALTARS; i++) {
      const p = altarPos(i);
      if (Math.hypot(x - p.x, z - p.z) < 0.9) return true;
    }
    return false;
  }

  update(_dt: number, _elapsed: number, input: InputState, host: TempleHost): TempleStep {
    let at = -1;
    for (let i = 0; i < ALTARS; i++) {
      const p = altarPos(i);
      if (Math.hypot(host.player.x - p.x, host.player.z - p.z) < 1.9 * Math.max(1, host.sizeScale)) at = i;
    }
    if (at >= 0 && !this.solved && isMyPart(at % 3, host.team)) {
      const jp = input.justPressed;
      if (jp.has('KeyE')) this.face[at] = (this.face[at] + 1) % FACES.length;
      if (jp.has('KeyQ')) this.face[at] = (this.face[at] + FACES.length - 1) % FACES.length;
      if (jp.has('Space')) this.count[at] = (this.count[at] + 1) % COUNTS.length;
      if (jp.has('KeyQ') || jp.has('KeyE') || jp.has('Space')) {
        const r = this.result(at);
        host.ctx.audio.playPulse(r.kind === 'solid' ? 660 : r.kind === 'flat' ? 440 : 180, 0.1, r.kind === 'open' ? 'triangle' : 'sine');
      }
    }
    if (!this.solved && this.built().size === 5) {
      this.solved = true;
      return { metricText: '', centerPrompt: '', solved: true };
    }
    const n = this.built().size;
    let centerPrompt = 'FIVE ALTARS · RAISE FIVE DIFFERENT PERFECT SOLIDS';
    if (at >= 0) {
      const f = FACES[this.face[at]];
      const c = COUNTS[this.count[at]];
      const r = this.result(at);
      const sum = angle(f) * c;
      const what = r.kind === 'solid' ? `A ${r.name}!` : r.kind === 'flat' ? 'EXACTLY 360°: IT LIES FLAT' : 'MORE THAN 360°: IT CAN’T CLOSE';
      centerPrompt = !isMyPart(at % 3, host.team)
        ? 'THAT ALTAR IS A FRIEND’S PART'
        : `${c} ${FACE_NAMES[this.face[at]]} AT A CORNER = ${sum}° · ${what} · Q / E FACE · SPACE HOW MANY`;
    }
    return { metricText: `PERFECT SOLIDS RAISED: ${n} / 5 (different ones)`, centerPrompt, reaching: at >= 0 };
  }

  animate(_dt: number, elapsed: number, host: TempleHost): void {
    const key = `${host.team.size}:${host.team.rank}:${host.team.colours.join()}`;
    if (key !== this.teamKey) {
      this.teamKey = key;
      this.rings.forEach((r, i) => (r.material as THREE.MeshBasicMaterial).color.setHex(host.team.size > 1 ? partColourHex(i % 3, host.team) : 0xffffff));
    }
    const ids: number[] = [];
    for (let i = 0; i < ALTARS; i++) {
      const r = this.result(i);
      const m = this.shapes[i];
      const dup = r.kind === 'solid' && ids.includes(r.id);
      if (r.kind === 'solid') ids.push(r.id);
      m.geometry = r.kind === 'solid' ? this.geos[r.id] : r.kind === 'flat' ? this.flatGeo : this.openGeo;
      m.material = r.kind === 'solid' ? this.solidMat : r.kind === 'flat' ? this.flatMat : this.openMat;
      m.rotation.set(r.kind === 'flat' ? -Math.PI / 2 : elapsed * 0.4, elapsed * 0.7 + i, 0);
      m.position.y = r.kind === 'flat' ? 1.05 : 1.85 + Math.sin(elapsed * 1.5 + i) * 0.08;
      m.scale.setScalar(dup ? 0.6 : 1);
      const f = FACES[this.face[i]];
      const c = COUNTS[this.count[i]];
      this.labels[i].draw(
        r.kind === 'solid' ? r.name.split(' ')[0] : r.kind === 'flat' ? 'FLAT' : 'CAN’T CLOSE',
        `${c} × ${angle(f)}° = ${angle(f) * c}°${dup ? ' · ALREADY MADE' : ''}`,
        r.kind === 'solid' ? (dup ? '#94a3b8' : '#f5c451') : r.kind === 'flat' ? '#7cc8ff' : '#ff6b6b'
      );
    }
    this.solidMat.emissive.setHex(this.solved ? 0x6b4a00 : 0x000000);
  }

  objective(host: TempleHost): THREE.Vector3 | null {
    if (host.player.x < 9.3) return new THREE.Vector3(9.2, 0, 16.5);
    return null;
  }

  blinkSnaps(_host?: TempleHost): THREE.Vector3[] {
    return [];
  }

  hint(_host?: TempleHost): string {
    return 'INTUITION: Add up the angles where the faces meet at one corner. Under 360° the faces fold up into a solid; exactly 360° they lie flat; over 360° they can’t close. Triangles can meet in 3, 4 or 5; squares and pentagons only in 3. That makes five.';
  }

  reset(): void {
    this.solved = false;
  }

  markSolved(): void {
    this.solved = true;
    this.face = [0, 0, 0, 1, 2];
    this.count = [0, 1, 2, 0, 0];
  }

  teamPart(team: TeamInfo): string {
    return `Shape ${myPartsLabel(3, team, 'altar')} (Q / E the face, SPACE how many at a corner). Five different solids between you.`;
  }

  sharedFields(): SharedField[] {
    // one field per altar (each altar is only ever changed by its own player)
    const perAltar: SharedField[] = [];
    for (let i = 0; i < ALTARS; i++) {
      perAltar.push(
        { key: `solidFace${i}`, kind: 'any', get: () => this.face[i], set: (v) => typeof v === 'number' && (this.face[i] = v) },
        { key: `solidCount${i}`, kind: 'any', get: () => this.count[i], set: (v) => typeof v === 'number' && (this.count[i] = v) }
      );
    }
    return [
      ...perAltar,
      { key: 'solidsSolved', kind: 'max', get: () => this.solved, set: (v) => (this.solved = this.solved || (v as boolean)) },
    ];
  }
}
