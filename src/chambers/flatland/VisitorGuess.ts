import * as THREE from 'three';
import { InputState, SharedField } from '../../core/types';
import { flatBox, flatDisk, FlatShape, rgbFromHex } from '../../core/FlatlandOptics';
import { createBeachBall } from '../../entities/FlatlandToys';
import { canvasTexture, FlatHost, FlatPage, FlatStep, paperDecal, progressRing } from './FlatTrial';

/**
 * Page 1 · "Who's visiting from 3D?"
 * A toy from our world passes up and down through the page. The flatworm (and you) only see
 * where it cuts the paper: a ball is a circle that grows and shrinks; a block is a square that
 * pops in and out at one size; a party hat is a dot that grows into a circle and then vanishes.
 * Stand on the picture of the toy you think it is.
 */

type ToyKind = 'ball' | 'block' | 'hat';
const ROUNDS: ToyKind[] = ['ball', 'block', 'hat'];
const NAMES: Record<ToyKind, string> = { ball: 'A BEACH BALL', block: 'A TOY BLOCK', hat: 'A PARTY HAT' };
const CENTRE = new THREE.Vector2(0, -3.2);
const PADS: { kind: ToyKind; x: number; z: number }[] = [
  { kind: 'block', x: -5.2, z: 1.0 },
  { kind: 'hat', x: 0, z: 1.0 },
  { kind: 'ball', x: 5.2, z: 1.0 },
];
const R = 1.5; // ball radius, hat base radius, block half-size
const HAT_H = 3.0;
const AMP = 2.7; // how far above/below the page the toy's middle travels

function drawToyIcon(kind: ToyKind) {
  return canvasTexture((c, S) => {
    c.fillStyle = 'rgba(255,255,255,0.0)';
    c.clearRect(0, 0, S, S);
    c.beginPath();
    c.arc(S / 2, S / 2, S * 0.47, 0, Math.PI * 2);
    c.fillStyle = 'rgba(255,248,230,0.95)';
    c.fill();
    c.lineWidth = 8;
    c.strokeStyle = '#1d3f8f';
    c.stroke();
    c.lineJoin = 'round';
    c.lineWidth = 7;
    c.strokeStyle = '#1f2937';
    if (kind === 'ball') {
      const cols = ['#ef4444', '#f8fafc', '#3b82f6', '#facc15', '#22c55e', '#f8fafc'];
      for (let i = 0; i < 6; i++) {
        c.beginPath();
        c.moveTo(S / 2, S / 2);
        c.arc(S / 2, S / 2, S * 0.3, (i / 6) * Math.PI * 2, ((i + 1) / 6) * Math.PI * 2);
        c.closePath();
        c.fillStyle = cols[i];
        c.fill();
      }
      c.beginPath();
      c.arc(S / 2, S / 2, S * 0.3, 0, Math.PI * 2);
      c.stroke();
    } else if (kind === 'block') {
      const s = S * 0.36;
      const x = S / 2 - s / 2 - 10;
      const y = S / 2 - s / 2 + 10;
      c.fillStyle = '#f97316';
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 20, y - 20);
      c.lineTo(x + s + 20, y - 20);
      c.lineTo(x + s, y);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#ea580c';
      c.beginPath();
      c.moveTo(x + s, y);
      c.lineTo(x + s + 20, y - 20);
      c.lineTo(x + s + 20, y + s - 20);
      c.lineTo(x + s, y + s);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#fb923c';
      c.fillRect(x, y, s, s);
      c.strokeRect(x, y, s, s);
      c.fillStyle = '#fff';
      c.font = `bold ${Math.round(s * 0.7)}px sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('A', x + s / 2, y + s / 2 + 4);
    } else {
      c.fillStyle = '#a855f7';
      c.beginPath();
      c.moveTo(S / 2, S * 0.17);
      c.lineTo(S * 0.72, S * 0.74);
      c.lineTo(S * 0.28, S * 0.74);
      c.closePath();
      c.fill();
      c.stroke();
      c.fillStyle = '#facc15';
      for (const [px, py] of [
        [0.47, 0.45],
        [0.55, 0.6],
        [0.42, 0.64],
      ])
        c.fillRect(S * px, S * py, 14, 14);
      c.beginPath();
      c.arc(S / 2, S * 0.16, 14, 0, Math.PI * 2);
      c.fillStyle = '#facc15';
      c.fill();
      c.stroke();
    }
  });
}

/** Full 3D toys (shown only once guessed: "it was a …!"). */
function buildToy(kind: ToyKind): THREE.Object3D {
  if (kind === 'ball') return createBeachBall(R).group;
  if (kind === 'block') {
    const tex = canvasTexture((c, S) => {
      c.fillStyle = '#fb923c';
      c.fillRect(0, 0, S, S);
      c.strokeStyle = '#9a3412';
      c.lineWidth = 16;
      c.strokeRect(8, 8, S - 16, S - 16);
      c.fillStyle = '#fff';
      c.font = 'bold 170px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('A', S / 2, S / 2 + 10);
    });
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(R * 2, R * 2, R * 2),
      new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.5, clearcoat: 0.6 })
    );
    m.castShadow = true;
    return m;
  }
  const tex = canvasTexture((c, S) => {
    c.fillStyle = '#a855f7';
    c.fillRect(0, 0, S, S);
    c.fillStyle = '#facc15';
    for (let i = 0; i < 40; i++) {
      c.beginPath();
      c.arc(((i * 53) % S), ((i * 97) % S), 9, 0, Math.PI * 2);
      c.fill();
    }
  });
  const g = new THREE.Group();
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(R, HAT_H, 48, 1, true),
    new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.6, side: THREE.DoubleSide })
  );
  cone.castShadow = true;
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 14), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
  pom.position.y = HAT_H / 2;
  g.add(cone, pom);
  return g;
}

export class VisitorGuess implements FlatPage {
  readonly group = new THREE.Group();
  readonly start: [number, number] = [-7.6, -3.2];
  readonly controls =
    '<strong>WASD</strong> Slither · <strong>Stand on a picture</strong> to answer · <strong>H</strong> Hint · <strong>Drag</strong> Look around';

  private round = 0;
  private revealT = 0; // >0 while the guessed toy rises out of the page
  private wrongT = 0;
  private wrongPad = -1;
  private padHold = [0, 0, 0];
  private padLocked = [false, false, false];
  private slice = { kind: 'none' as 'none' | 'disk' | 'square', r: 0 };
  private disk: THREE.Mesh;
  private diskRim: THREE.Mesh;
  private square: THREE.Mesh;
  private squareRim: THREE.LineSegments;
  private toys: Record<ToyKind, THREE.Object3D>;
  private padRings: ReturnType<typeof progressRing>[] = [];
  private padIcons: THREE.Mesh[] = [];
  private visitorLabel: THREE.Mesh;

  constructor() {
    const gold = new THREE.MeshBasicMaterial({ color: 0xf5c451, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
    this.disk = new THREE.Mesh(new THREE.CircleGeometry(1, 64), gold);
    this.disk.rotation.x = -Math.PI / 2;
    this.diskRim = new THREE.Mesh(
      new THREE.RingGeometry(0.94, 1.04, 64),
      new THREE.MeshBasicMaterial({ color: 0xfff3c4, side: THREE.DoubleSide })
    );
    this.diskRim.rotation.x = -Math.PI / 2;
    this.square = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), gold);
    this.square.rotation.x = -Math.PI / 2;
    this.squareRim = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.PlaneGeometry(1, 1)),
      new THREE.LineBasicMaterial({ color: 0xfff3c4 })
    );
    this.squareRim.rotation.x = -Math.PI / 2;
    for (const m of [this.disk, this.diskRim, this.square, this.squareRim]) {
      m.position.set(CENTRE.x, 0.04, CENTRE.y);
      m.renderOrder = 2;
      this.group.add(m);
    }

    // A dashed "something is passing through here" circle on the paper
    const zone = paperDecal(
      canvasTexture((c, S) => {
        c.setLineDash([18, 14]);
        c.lineWidth = 6;
        c.strokeStyle = 'rgba(29,63,143,0.55)';
        c.beginPath();
        c.arc(S / 2, S / 2, S * 0.46, 0, Math.PI * 2);
        c.stroke();
      }),
      4.6,
      4.6
    );
    zone.position.set(CENTRE.x, 0.02, CENTRE.y);
    this.group.add(zone);

    this.visitorLabel = paperDecal(
      canvasTexture(
        (c, S) => {
          c.fillStyle = '#1d3f8f';
          c.font = 'bold 30px "Space Grotesk", sans-serif';
          c.textAlign = 'center';
          c.fillText('WHO IS VISITING?', S / 2, S * 0.45);
          c.font = '22px "Space Grotesk", sans-serif';
          c.fillText('stand on your answer', S / 2, S * 0.62);
        },
        256
      ),
      3.4,
      3.4
    );
    this.visitorLabel.position.set(CENTRE.x + 4.6, 0.02, CENTRE.y - 0.6);
    this.group.add(this.visitorLabel);

    PADS.forEach((pad, i) => {
      const icon = paperDecal(drawToyIcon(pad.kind), 2.3, 2.3);
      icon.position.set(pad.x, 0.03, pad.z);
      this.group.add(icon);
      this.padIcons.push(icon);
      const ring = progressRing(1.22, 0x10b981);
      ring.mesh.position.set(pad.x, 0.05, pad.z);
      this.group.add(ring.mesh);
      this.padRings.push(ring);
    });

    this.toys = { ball: buildToy('ball'), block: buildToy('block'), hat: buildToy('hat') };
    for (const t of Object.values(this.toys)) {
      t.visible = false;
      t.position.set(CENTRE.x, 0, CENTRE.y);
      this.group.add(t);
    }
  }

  reset(): void {
    this.round = 0;
    this.revealT = 0;
    this.wrongT = 0;
    this.padHold = [0, 0, 0];
    this.padLocked = [false, false, false];
    for (const t of Object.values(this.toys)) t.visible = false;
  }

  blocked(): boolean {
    return false;
  }

  private get kind(): ToyKind {
    return ROUNDS[Math.min(ROUNDS.length - 1, this.round)];
  }

  /** The toy's middle height above (+) or below (−) the page. */
  private height(elapsed: number): number {
    return Math.sin(elapsed * 0.85) * AMP;
  }

  private computeSlice(h: number): void {
    const k = this.kind;
    if (k === 'ball') {
      this.slice = Math.abs(h) < R ? { kind: 'disk', r: Math.sqrt(R * R - h * h) } : { kind: 'none', r: 0 };
    } else if (k === 'block') {
      this.slice = Math.abs(h) < R ? { kind: 'square', r: R } : { kind: 'none', r: 0 };
    } else {
      // Party hat, point up: the page is d above its flat bottom
      const d = -(h - HAT_H / 2);
      this.slice = d >= 0 && d <= HAT_H ? { kind: 'disk', r: Math.max(0.05, R * (1 - d / HAT_H)) } : { kind: 'none', r: 0 };
    }
  }

  update(dt: number, elapsed: number, _input: InputState, host: FlatHost): FlatStep {
    this.wrongT = Math.max(0, this.wrongT - dt);
    const done = this.round >= ROUNDS.length;

    if (this.revealT > 0) {
      // "It was a …!" The whole toy rises up out of the page, spinning
      this.revealT += dt;
      const toy = this.toys[ROUNDS[this.round - 1]];
      toy.visible = true;
      const p = Math.min(1, this.revealT / 1.2);
      toy.position.y = THREE.MathUtils.lerp(0, 2.6, 1 - (1 - p) * (1 - p));
      toy.rotation.y += dt * 1.6;
      this.setSliceVisible(false);
      if (this.revealT > 3.2) {
        toy.visible = false;
        this.revealT = 0;
        this.padHold = [0, 0, 0];
        if (this.round >= ROUNDS.length) return { metric: '', prompt: '', solved: true };
      }
      return {
        metric: `VISITOR ${this.round} OF ${ROUNDS.length}: ${NAMES[ROUNDS[this.round - 1]]}!`,
        prompt: `YES! IT WAS ${NAMES[ROUNDS[this.round - 1]]}!`,
      };
    }
    if (done) return { metric: '', prompt: '', solved: true };

    const h = this.height(elapsed);
    this.computeSlice(h);
    this.setSliceVisible(true);
    const glow = 0.85 + host.hintIntensity * 0.15;
    (this.disk.material as THREE.MeshBasicMaterial).opacity = glow;
    if (this.slice.kind === 'disk') {
      this.disk.scale.setScalar(this.slice.r);
      this.diskRim.scale.setScalar(this.slice.r);
    } else if (this.slice.kind === 'square') {
      this.square.scale.setScalar(this.slice.r * 2);
      this.squareRim.scale.setScalar(this.slice.r * 2);
    }
    this.disk.visible = this.diskRim.visible = this.slice.kind === 'disk';
    this.square.visible = this.squareRim.visible = this.slice.kind === 'square';

    // H: a ghost of the whole toy, so you can see what makes the slice
    const ghost = this.toys[this.kind];
    ghost.visible = host.hintIntensity > 0.05;
    ghost.position.y = h;
    ghost.rotation.y = 0;
    ghost.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (m && 'opacity' in m) {
        m.transparent = true;
        m.opacity = Math.min(0.55, host.hintIntensity);
      }
    });

    // Standing on a picture for a moment chooses it
    let prompt = 'A VISITOR FROM 3D IS PASSING THROUGH YOUR PAGE · WATCH ITS SLICE, THEN STAND ON THE TOY IT IS';
    PADS.forEach((pad, i) => {
      const on = !host.hopping && host.player.distanceTo(new THREE.Vector2(pad.x, pad.z)) < 1.15;
      if (!on) this.padLocked[i] = false;
      if (on && !this.padLocked[i]) {
        this.padHold[i] = Math.min(1, this.padHold[i] + dt / 1.1);
        prompt = 'STAY HERE TO CHOOSE THIS TOY…';
        if (this.padHold[i] >= 1) this.choose(i, host);
      } else {
        this.padHold[i] = Math.max(0, this.padHold[i] - dt * 2);
      }
      this.padRings[i].set(this.padHold[i]);
      const shake = this.wrongPad === i && this.wrongT > 0 ? Math.sin(this.wrongT * 40) * 0.12 : 0;
      this.padIcons[i].position.x = pad.x + shake;
      (this.padIcons[i].material as THREE.MeshStandardMaterial).color.setHex(
        this.wrongPad === i && this.wrongT > 0 ? 0xff8a8a : 0xffffff
      );
    });
    if (this.wrongT > 0) prompt = 'HMM, NOT THAT ONE! WATCH HOW THE SLICE GROWS AND SHRINKS';

    const shape =
      this.slice.kind === 'none'
        ? 'NOTHING (the visitor is above or below the page)'
        : this.slice.kind === 'disk'
          ? `A CIRCLE, ${(this.slice.r * 2).toFixed(1)} WIDE`
          : `A SQUARE, ${(this.slice.r * 2).toFixed(1)} WIDE`;
    return {
      metric: `VISITOR ${this.round + 1} OF ${ROUNDS.length}\nON YOUR PAGE RIGHT NOW: ${shape}`,
      prompt,
    };
  }

  private setSliceVisible(v: boolean): void {
    if (!v) {
      this.disk.visible = this.diskRim.visible = this.square.visible = this.squareRim.visible = false;
    }
  }

  private choose(i: number, host: FlatHost): void {
    this.padLocked[i] = true;
    this.padHold[i] = 0;
    if (PADS[i].kind === this.kind) {
      for (const t of Object.values(this.toys)) t.visible = false;
      this.round += 1;
      this.revealT = 0.001;
      host.ctx.audio.playPulse(659.25, 0.22, 'triangle');
      host.ctx.notifyCenterToast(`IT WAS ${NAMES[PADS[i].kind]}!`, 2.4);
    } else {
      this.wrongPad = i;
      this.wrongT = 1.2;
      host.ctx.audio.playErrorThud();
    }
  }

  eyeShapes(): FlatShape[] {
    const shapes: FlatShape[] = [];
    if (this.slice.kind === 'disk') shapes.push(flatDisk(CENTRE.x, CENTRE.y, this.slice.r, rgbFromHex(0xf5c451, 1.7), 4));
    if (this.slice.kind === 'square') shapes.push(flatBox(CENTRE.x, CENTRE.y, this.slice.r, this.slice.r, rgbFromHex(0xf59e0b, 1.4)));
    const padColours: Record<ToyKind, number> = { ball: 0x3b82f6, block: 0xf97316, hat: 0xa855f7 };
    for (const pad of PADS) shapes.push(flatDisk(pad.x, pad.z, 1.15, rgbFromHex(padColours[pad.kind], 1.1), 1.2));
    return shapes;
  }

  hint(): string {
    const k = this.kind;
    if (k === 'ball')
      return 'HINT: The slice starts as a tiny dot, grows into a big circle, then shrinks back to a dot. What round toy does that? (A ghost of it is showing now.)';
    if (k === 'block')
      return 'HINT: This slice pops in all at once as a square, stays the SAME size, then pops out. Which toy has flat sides?';
    return 'HINT: A dot that grows into a big circle… then suddenly vanishes! Which toy is pointy at one end and flat at the other?';
  }

  sharedFields(): SharedField[] {
    return [
      {
        key: 'visitRound',
        kind: 'max',
        get: () => this.round,
        set: (v) => {
          if ((v as number) > this.round) {
            this.round = v as number;
            this.revealT = 0.001;
          }
        },
      },
    ];
  }
}
