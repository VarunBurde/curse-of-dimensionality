import * as THREE from 'three';
import { InputState, SharedField } from '../../core/types';
import { FlatShape, flatDisk, rgbFromHex } from '../../core/FlatlandOptics';
import { isMyPart, myPartsLabel, partColourHex, TeamInfo } from '../../core/TeamParts';
import { FlatHost, FlatPage, FlatStep, PAPER, Wall, buildWallMeshes, hitsWall, wallShapes } from './FlatTrial';

/**
 * Page 9 · "The Page with One Side"
 * This page is a band whose two ends are glued together with a half twist: a Möbius strip
 * (Möbius and Listing, 1858). Slither off the right edge and you come back in on the left, but
 * upside down, on what was the BACK of the paper. Go round again and you are on the front.
 * A Möbius strip has only one side: front and back are the same side, reached by going round.
 *
 * The lotuses are printed on the back of the page (you can see them faintly through the paper).
 * No flat creature can reach the back of an ordinary page, but on this one, just keep going.
 */

const BAND = 3.3;
const LOTUS: [number, number][] = [
  [-4.5, 1.6],
  [1.0, -1.9],
  [5.6, 1.0],
];

export class OneSidedPage implements FlatPage {
  readonly group = new THREE.Group();
  readonly start: [number, number] = [-7.5, 0];
  readonly free = true;
  readonly controls =
    '<strong>WASD</strong> Slither (off one edge, in at the other) · <strong>H</strong> Hint · <strong>Drag</strong> Look around';

  private walls: Wall[] = [
    { ax: PAPER.minX, az: -BAND, bx: PAPER.maxX, bz: -BAND, tall: true },
    { ax: PAPER.minX, az: BAND, bx: PAPER.maxX, bz: BAND, tall: true },
  ];
  /** You (this player) are on the back of the page. */
  private back = false;
  private lit = [false, false, false];
  private solved = false;
  private doneT = 0;
  private flips = 0;
  private lotus: THREE.Mesh[] = [];
  private backTint: THREE.Mesh;
  private arrows: THREE.Mesh[] = [];
  private lastTeamKey = '';

  constructor() {
    this.group.add(buildWallMeshes(this.walls).group);
    // the back of the paper: a dusky tint over the band while you are on it
    this.backTint = new THREE.Mesh(
      new THREE.PlaneGeometry(PAPER.maxX - PAPER.minX, BAND * 2),
      new THREE.MeshBasicMaterial({ color: 0x2a1f4a, transparent: true, opacity: 0, depthWrite: false })
    );
    this.backTint.rotation.x = -Math.PI / 2;
    this.backTint.position.y = 0.02;
    this.group.add(this.backTint);
    LOTUS.forEach(([x, z]) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.75, 8), new THREE.MeshBasicMaterial({ color: 0xff8fc8, transparent: true, opacity: 0.25, side: THREE.DoubleSide }));
      m.rotation.x = -Math.PI / 2;
      m.position.set(x, 0.03, z);
      this.lotus.push(m);
      this.group.add(m);
    });
    // the half twist, drawn at both glued edges: an arrow that points up at one end, down at the other
    for (const [x, flip] of [[PAPER.maxX - 0.25, 1], [PAPER.minX + 0.25, -1]] as const) {
      const a = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.2, 3), new THREE.MeshBasicMaterial({ color: 0xf5c451 }));
      a.rotation.x = (flip * Math.PI) / 2;
      a.position.set(x, 0.1, 0);
      this.arrows.push(a);
      this.group.add(a);
    }
  }

  reset(): void {
    this.back = false;
    this.lit = [false, false, false];
    this.solved = false;
    this.doneT = 0;
    this.flips = 0;
  }

  blocked(x: number, z: number): boolean {
    return hitsWall(x, z, this.walls);
  }

  update(dt: number, elapsed: number, _input: InputState, host: FlatHost): FlatStep {
    this.paintParts(host.team);
    const p = host.player;
    // glued with a half twist: off one edge, in at the other, upside down (z → −z), on the other side
    if (!host.hopping && (p.x >= PAPER.maxX - 0.05 || p.x <= PAPER.minX + 0.05)) {
      const right = p.x >= PAPER.maxX - 0.05;
      p.x = right ? PAPER.minX + 0.4 : PAPER.maxX - 0.4;
      p.y = -p.y;
      this.back = !this.back;
      this.flips += 1;
      host.ctx.audio.playPulse(this.back ? 330 : 440, 0.12, 'sine');
      host.ctx.notifyCenterToast(this.back ? 'YOU CAME BACK IN UPSIDE DOWN: YOU ARE ON THE BACK OF THE PAGE' : 'ROUND AGAIN: THE FRONT ONCE MORE', 2.2);
    }
    LOTUS.forEach(([x, z], i) => {
      if (!this.lit[i] && this.back && isMyPart(i, host.team) && Math.hypot(p.x - x, p.y - z) < 0.9) {
        this.lit[i] = true;
        host.ctx.audio.playPulse(523 + i * 130, 0.16, 'sine');
      }
      const m = this.lotus[i].material as THREE.MeshBasicMaterial;
      m.opacity = this.lit[i] ? 0.95 : this.back ? 0.75 : 0.22 + 0.05 * Math.sin(elapsed * 2 + i);
      this.lotus[i].scale.setScalar(this.lit[i] ? 1.1 + 0.05 * Math.sin(elapsed * 3) : 1);
    });
    (this.backTint.material as THREE.MeshBasicMaterial).opacity = this.back ? 0.35 : 0;
    this.arrows.forEach((a, i) => (a.position.y = 0.1 + 0.05 * Math.sin(elapsed * 3 + i)));

    if (!this.solved && this.lit.every(Boolean)) {
      this.solved = true;
      host.ctx.audio.playPulse(660, 0.25, 'sine');
      host.ctx.notifyCenterToast('EVERY LOTUS LIT · FRONT AND BACK WERE ONE SIDE ALL ALONG', 2.6);
    }
    if (this.solved) {
      this.doneT += dt;
      if (this.doneT > 2.2) return { metric: '', prompt: '', solved: true };
      return { metric: 'A PAGE WITH ONLY ONE SIDE', prompt: 'GO ROUND ONCE: THE BACK · GO ROUND TWICE: THE FRONT' };
    }
    return {
      metric: `YOU ARE ON THE ${this.back ? 'BACK' : 'FRONT'} · LOTUSES LIT ${this.lit.filter(Boolean).length} / 3 · TIMES ROUND ${this.flips}`,
      prompt: this.back
        ? 'ON THE BACK: THE LOTUSES ARE RIGHT HERE NOW · SLITHER ONTO YOURS'
        : 'THE LOTUSES ARE PRINTED ON THE BACK · NO WALL TO HOP… SO WALK OFF THE EDGE AND SEE WHERE YOU COME BACK',
    };
  }

  private paintParts(team: TeamInfo): void {
    const k = `${team.rank}/${team.size}/${team.colours.join()}`;
    if (k === this.lastTeamKey) return;
    this.lastTeamKey = k;
    this.lotus.forEach((m, i) => (m.material as THREE.MeshBasicMaterial).color.setHex(team.size > 1 ? partColourHex(i, team) : 0xff8fc8));
  }

  eyeShapes(): FlatShape[] {
    const shapes: FlatShape[] = wallShapes(this.walls, rgbFromHex(0x3b5aa8, 1), rgbFromHex(0xe74c3c, 1.2));
    // a printed lotus is only on your side when you are on the back
    LOTUS.forEach(([x, z], i) => shapes.push(flatDisk(x, z, 0.75, rgbFromHex(0xff8fc8, this.back || this.lit[i] ? 1.8 : 0.35), this.back ? 2 : 0.4)));
    return shapes;
  }

  hint(): string {
    return 'HINT: There is no way to the back of an ordinary page. This one is glued into a Möbius strip: slither off the right edge (or the left) and you come in at the other edge, upside down, on the back. Go round once more to get back to the front.';
  }

  teamPart(team: TeamInfo): string {
    return `Light ${myPartsLabel(3, team, 'lotus')}: each of you goes round the page to the back yourself.`;
  }

  sharedFields(): SharedField[] {
    return [
      { key: 'mobiusLit', kind: 'max', get: () => [...this.lit], set: (v) => (v as boolean[]).forEach((g, i) => (this.lit[i] = this.lit[i] || g)) },
      { key: 'mobiusSolved', kind: 'max', get: () => this.solved, set: (v) => (this.solved = this.solved || (v as boolean)) },
    ];
  }
}
