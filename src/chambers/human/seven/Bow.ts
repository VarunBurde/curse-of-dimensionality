import * as THREE from 'three';
import { BOW_STONES, SUN_HEIGHT, bowDistance, bowHeight } from '../../../core/SevenDirections';
import { partColourHex, type TeamInfo } from '../../../core/TeamParts';
import { glowMat, rock } from '../WorldKit';

const SUN = SUN_HEIGHT[2], COLOURS = [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x3b82f6, 0x6366f1, 0xa855f7];

/**
 * 7D V · your own rainbow. It stands 42° round the point straight away from the Sun, so it goes where you go. In one
 * place, and only there, its two feet rest on your two stones. (Drawn as if your eye were at your feet, which leaves
 * out the metre and a half between them and nothing else.)
 */
export class Bow {
  readonly group = new THREE.Group();
  /** Where each player must stand, and how high the middle of the first bow is. */
  readonly places: THREE.Vector3[];
  readonly top: number;
  /** Fixed in place: every player's bow rested on its stones at once. */
  set = false;
  private bow = new THREE.Group();
  private paints: THREE.MeshBasicMaterial[] = [];
  private stones: THREE.Group[] = [];
  private shown = 0;

  constructor(private readonly x: number, private readonly z: number) {
    this.places = BOW_STONES.map((w) => new THREE.Vector3(x, 0, z + bowDistance(SUN, w)));
    this.top = bowHeight(0, SUN) * bowDistance(SUN, BOW_STONES[0]);
    COLOURS.forEach((c, k) => {
      // Red outside, violet inside, as light bends in a drop; the band is a little wider than the sky's
      const angle = ((43.4 - k * 0.62) * Math.PI) / 180, wide = Math.tan(Math.acos(Math.cos(angle) / Math.cos((SUN * Math.PI) / 180)));
      const pts = Array.from({ length: 41 }, (_, i) => {
        const u = wide * Math.sin(((i / 40) * 2 - 1) * (Math.PI / 2));
        return new THREE.Vector3(u, bowHeight(u, SUN, angle), -1);
      });
      const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
      this.paints.push(m);
      this.bow.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.0085, 5, false), m));
    });
    this.group.add(this.bow);
    BOW_STONES.forEach((w, i) => {
      const pair = new THREE.Group();
      for (const s of [-1, 1]) {
        const r = rock(0.55, 0xb9ae98), ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.07, 8, 32).rotateX(Math.PI / 2), glowMat(0xffffff));
        r.position.set(x + (s * w) / 2, 0.2, z);
        ring.position.set(x + (s * w) / 2, 0.1, z);
        pair.add(r, ring);
      }
      this.stones.push(pair);
      this.group.add(pair);
      pair.visible = i === 0;
    });
  }
  /** The walk over the bow, once it stands: its height at world x. */
  heightAt(x: number): number {
    const d = bowDistance(SUN, BOW_STONES[0]);
    return bowHeight((x - this.x) / d, SUN) * d;
  }
  /** Is this where that player's bow rests on its stones? */
  inPlace(rank: number, at: THREE.Vector3): boolean {
    const p = this.places[rank];
    return Math.abs(at.x - p.x) < 0.6 && Math.abs(at.z - p.z) < 0.6;
  }

  update(dt: number, t: number, at: THREE.Vector3, visible: boolean, team: TeamInfo): void {
    this.shown += ((visible || this.set ? 1 : 0) - this.shown) * Math.min(1, dt * 2.5);
    const eye = this.set ? this.places[0] : at, far = eye.z - this.z;
    this.bow.visible = this.shown > 0.02 && far > 1.2;
    this.bow.position.set(eye.x, 0, eye.z);
    this.bow.scale.setScalar(Math.max(0.01, far));
    this.paints.forEach((m, i) => (m.opacity = this.shown * ((this.set ? 0.85 : 0.6) + Math.sin(t * 2 + i * 0.6) * 0.07)));
    this.stones.forEach((s, i) => {
      s.visible = i < Math.max(1, team.size);
      const mine = i === team.rank, ring = (s.children[1] as THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>).material;
      ring.color.setHex(partColourHex(i, team));
      ((s.children[3] as THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>).material).color.copy(ring.color);
      s.scale.y = mine ? 1.15 : 1;
    });
  }
}
