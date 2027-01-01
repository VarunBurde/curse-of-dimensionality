import * as THREE from 'three';
import { beside } from '../core/world/Globe';
import { ground } from '../core/world/Land';
import { GUISES } from '../core/world/Hide';
import { Kit, cityWall } from './CityArt';

/** What there is to draw of a game of hide and seek: what each player is (−1: themselves), and the things that are only things. */
export interface HideGame {
  round: number;
  guises: readonly number[];
  things: readonly { x: number; z: number; look: number; face: number; gone: boolean }[];
}
type Body = { x: number; y: number; z: number; face: number; speed: number };

/** The jars, baskets, pots, crates and lamps; players among them look exactly the same. */
export class HideArt {
  private wall = cityWall();
  private glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  private models: THREE.Group[] = [];
  private things: THREE.Object3D[] = [];
  private players: THREE.Object3D[][] = [[], [], []];
  private round = -1;
  constructor(private scene: THREE.Scene) {}

  draw(t: number, game: HideGame | null, figures: readonly (Body | null)[], me: { x: number; z: number }, calm: boolean): void {
    if (!game && this.round < 0) return;
    if (game && !this.models.length) this.build();
    if ((game?.round ?? -1) !== this.round) {
      this.round = game?.round ?? -1;
      this.scene.remove(...this.things);
      this.things = (game?.things ?? []).map((d) => this.put(d.look));
    }
    game?.things.forEach((d, i) => {
      const o = this.things[i];
      o.visible = !d.gone;
      o.position.set(beside(d.x, me.x), ground(d.x, d.z), beside(d.z, me.z));
      o.rotation.y = d.face;
    });
    for (let i = 0; i < 3; i++) {
      const look = game?.guises[i] ?? -1,
        f = figures[i];
      this.players[i].forEach((o) => (o.visible = false));
      if (look < 0 || !f) continue;
      const o = (this.players[i][look] ??= this.put(look)),
        // (it waddles when it walks, and is as still as the others when it stands)
        step = calm || f.speed < 0.3 ? 0 : Math.min(1, f.speed / 6);
      o.visible = true;
      o.position.set(f.x, f.y + step * 0.12 * Math.abs(Math.sin(t * 11)), f.z);
      if (step) o.rotation.set(0, f.face, step * 0.16 * Math.sin(t * 11));
      else o.rotation.set(0, o.rotation.y, 0);
    }
  }
  private put(look: number): THREE.Object3D {
    const o = this.models[look].clone();
    this.scene.add(o);
    return o;
  }
  private build(): void {
    const k = new Kit(),
      make: ((k: Kit) => void)[] = [
        () => k.add('dome', 0xb9603a, 0, 0.62, 0, 0.8, 0.72, 0.8).add('drum', 0xa04f30, 0, 0.27, 0, 0.74, 0.54, 0.74).add('drum', 0xb9603a, 0, 1.02, 0, 0.38, 0.2, 0.38),
        () => {
          k.add('drum', 0xa87c50, 0, 0.3, 0, 1, 0.6, 1).add('hoop', 0x7a5636, 0, 0.6, 0, 1.03, 1.03, 1.03, 0, Math.PI / 2);
          for (let q = 0; q < 6; q++) k.add('dome', q % 2 ? 0xf0a83a : 0xd8482f, q ? Math.cos(q * 1.257) * 0.26 : 0, q ? 0.66 : 0.8, q ? Math.sin(q * 1.257) * 0.26 : 0, 0.3, 0.15, 0.3);
        },
        () => {
          k.add('taper', 0xb0583a, 0, 0.3, 0, 0.72, 0.6, 0.72, 0, Math.PI).add('bush', 0x5f9a48, 0, 0.9, 0, 1.05, 0.95, 1.05).add('bush', 0x3f7034, 0, 0.8, 0, 0.8, 0.7, 0.8, 2);
          for (let q = 0; q < 6; q++) k.add('dome', q % 2 ? 0xe04f7a : 0xf4ead2, Math.cos(q * 1.05) * 0.34, 1.14, Math.sin(q * 1.05) * 0.34, 0.17, 0.14, 0.17);
        },
        () => k.add('box', 0x9a7044, 0, 0.4, 0, 0.85, 0.8, 0.8, 0.1).add('box', 0xa87c50, 0.05, 1.07, 0, 0.62, 0.55, 0.62, 0.5),
        () => k.add('drum', 0x3a3230, 0, 1.1, 0, 0.13, 2.2, 0.13).add('drum', 0x3a3230, 0, 0.06, 0, 0.45, 0.12, 0.45).lantern(0, 2.38, 0, 0.26),
      ];
    this.models = GUISES.map((_, i) => (k.move(0, 0, 0), make[i](k), k.build(this.wall, this.glow)));
    k.dispose();
  }
  dispose(): void {
    this.scene.remove(...this.things, ...this.players.flat().filter(Boolean));
    for (const m of this.models) m.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
    this.wall.dispose();
    this.glow.dispose();
  }
}
