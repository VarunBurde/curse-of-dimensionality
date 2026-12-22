import * as THREE from 'three';
import { ChamberUpdateResult, HigherView, InputState, SharedField } from '../../../core/types';
import { stageMeta } from '../../../core/StageMeta';
import { humanForm } from '../../../core/HumanForms';
import { HumanStage } from '../HumanStage';
import { clamp01, glowMat, mat, rock, smooth, starField, textSprite } from '../WorldKit';

/**
 * 1D as a HUMAN · THE TIGHTROPE OF ANANTA. A long glowing rope over misty void (Ananta's coils
 * drift in the mist below). You walk ONLY along the rope: W forward, S back. There is no sideways.
 * Anything that crosses the rope you only meet where it touches it: its slice.
 *
 *  I    The rolling hoop: two big hoops roll across the rope, again and again. On the rope each
 *       one is a wall that appears, grows, shrinks and vanishes. Cross when it's gone.
 *  II   What passed through?: a square, a circle and a triangle cross the rope one by one; you only
 *       see how wide their slice is. Walk to the matching sign and press SPACE.
 *  III  Echoes in the dark: a tunnel with doors that open and shut. Clap (SPACE): a quick echo means a
 *       shut door close ahead, a slow echo means the way is open.
 *  BREAKOUT  In the middle of the last span, hold A and D: both ends push in and the rope bows
 *       sideways, into a direction that wasn't there (1D → 2D).
 *
 * Everything that moves by itself (hoops, shapes, doors) runs on the shared world clock, so co-op
 * friends see the same hoop and the same doors.
 */

type Shape = 'circle' | 'square' | 'triangle';

/** The rope runs along −z (forward). You start at Z_START. */
const Z_START = 2;
const Z_END = -101.6;
const WALK = 4.0;
const RUN = 6.0;
const BODY = 0.3;

// Lock I: the hoops (each rolls across the rope at its z, from x = −SPAN to +SPAN, then again)
const HOOPS = [
  { z: -9, r: 2.6, v: 2.6, off: 0 },
  { z: -18, r: 3.0, v: 2.3, off: 4.6 },
];
const HOOP_SPAN = 11;
const HOOP_Y = 1.0;
const MARK_I = -26;

// Lock II: three signs on the rope, and the shapes crossing just ahead of them
const SIGNS: { kind: Shape; z: number; color: string; side: number }[] = [
  { kind: 'circle', z: -31, color: '#f9a8d4', side: 1 },
  { kind: 'square', z: -34.5, color: '#7dd3fc', side: -1 },
  { kind: 'triangle', z: -38, color: '#86efac', side: 1 },
];
const SIGN_REACH = 1.0;
const STOP_II = -39.8;
const CROSS_Z = -44;
const ORDER: Shape[] = ['square', 'circle', 'triangle'];
const SHAPE_V = 2.0;
const SHAPE_SPAN = 9;
const SHAPE_PAUSE = 2.8;

// Lock III: the dark tunnel and its doors (shut for `shut` seconds of every `period`)
const TUNNEL_A = -48;
const TUNNEL_B = -80;
const TUNNEL_R = 5.6;
const DOORS = [
  { z: -55, period: 7.0, shut: 2.6, off: 0 },
  { z: -62.5, period: 7.6, shut: 2.8, off: 2.5 },
  { z: -70, period: 6.6, shut: 2.4, off: 4.4 },
];
const DOOR_HALF = 0.2;
/** Metres a second the clap travels (slowed down, so you can see and hear the echo). */
const SOUND = 36;
const QUICK = 6;

// Breakout: the last span, between two anchor posts
const SPAN_A = -84;
const SPAN_B = -102;
const MID = -93;
const MID_REACH = 1.3;
const BUCKLE_SECONDS = 2.5;
const BOW = 3.4;

const ROPE_GOLD = 0xffd27a;

interface Echo {
  t0: number;
  z: number;
  dist: number;
  door: number;
  hit: boolean;
  heard: boolean;
  ring: THREE.Mesh;
}

export class Human1D_Tightrope extends HumanStage {
  readonly meta = stageMeta(1, 'human');

  // ---- moving along the rope ----
  private fwd = 0;
  private runHeld = false;
  private aHeld = false;
  private dHeld = false;
  private bounceV = 0;
  private lastBump = -9;
  private blockedAhead = false;

  // ---- I: hoops ----
  private hoops: { g: THREE.Group; rim: THREE.MeshBasicMaterial; skin: THREE.MeshBasicMaterial; wall: THREE.Mesh; core: THREE.Mesh }[] = [];

  // ---- II: shapes ----
  private shapeRound = 0;
  private shapeStart = 0;
  private revealKind: Shape | null = null;
  private revealUntil = 0;
  private ghosts = {} as Record<Shape, THREE.Group>;
  private slice!: THREE.Mesh;
  private revealLabels = {} as Record<Shape, THREE.Sprite>;
  private lockOnly: [THREE.Object3D, number][] = [];
  private tunnelSign!: THREE.Sprite;
  private veilMat!: THREE.MeshBasicMaterial;
  private sliceCaps: THREE.Mesh[] = [];
  private signMarks: THREE.Mesh[] = [];

  // ---- III: the dark tunnel ----
  private doorMeshes: THREE.Mesh[] = [];
  private doorFrames: THREE.MeshBasicMaterial[] = [];
  private doorFlash = [0, 0, 0];
  private echoes: Echo[] = [];
  private ringPool: THREE.Mesh[] = [];
  private verdict: { kind: 'quick' | 'far' | 'open'; at: number; dist: number } | null = null;
  private hemi: THREE.HemisphereLight | null = null;
  private lantern!: THREE.PointLight;
  private dark = 0;

  // ---- breakout ----
  private buckle = 0;
  private spanRope!: THREE.Mesh;
  private spanAmp = -1;
  private arrows: THREE.Mesh[] = [];
  private midMark!: THREE.Mesh;
  private midSign!: THREE.Sprite;

  // ---- scenery ----
  private mist: THREE.Texture[] = [];
  private hoods = new THREE.Group();

  protected sky() {
    return { top: 0x0d1236, horizon: 0x8a5a8c, bottom: 0x231a3a, fog: 0x4a3c66, fogNear: 30, fogFar: 150, sun: 0xffc79a, sunI: 1.9, amb: 0xc4b5fd, ambI: 0.95 };
  }

  protected startPose() {
    return { pos: new THREE.Vector3(0, 0, Z_START), yaw: 0 };
  }

  // ───────────── the world ─────────────

  protected build(): void {
    this.footing = 'wood';
    this.shoulder = 0; // a line has no sideways
    const r = this.root;
    r.add(starField(500, 150, 0xffffff, 0.5));
    // The only floor: the rope (you can never step off it; the breakout bends it sideways)
    this.floors.push({ rect: [-6, 6, Z_END - 4, Z_START + 8], y: 0 });

    // The rope: a long glowing line, with a soft halo
    const len = Z_START + 1 - SPAN_A;
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 8), glowMat(ROPE_GOLD));
    rope.rotation.x = Math.PI / 2;
    rope.position.set(0, -0.05, (Z_START + 1 + SPAN_A) / 2);
    r.add(rope);
    const halo = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, len, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: ROPE_GOLD, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.copy(rope.position);
    r.add(halo);
    this.spanRope = new THREE.Mesh(new THREE.BufferGeometry(), glowMat(ROPE_GOLD));
    r.add(this.spanRope);
    this.rebuildSpan(0);

    // Where you start: a rocky cliff top (the far end is only a post in the mist)
    const cliff = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 2.5, 14, 9), mat(0x5b4d63));
    cliff.position.set(0, -7.02, Z_START + 6);
    cliff.receiveShadow = true;
    r.add(cliff);

    // Gates on the rope: start, the far marker, before the tunnel, and the last span's anchors
    this.gate(Z_START + 1, 0xfde68a);
    this.gate(MARK_I, 0x86efac);
    this.gate(-46, 0xc4b5fd);
    this.gate(SPAN_A, 0xfde68a);
    this.gate(SPAN_B, 0xfde68a);

    this.buildHoops();
    this.buildShapes();
    this.buildTunnel();
    this.buildBreakout();
    this.buildScenery();

    // Labels
    // (Signs for one puzzle only show during it, so none hangs in front of the camera later)
    const keys = textSprite('W FORWARD · S BACK', '#fde68a', 3.0, 'on a line there is no sideways');
    keys.position.set(0, 3.3, Z_START + 1.2);
    r.add(keys);
    const mark = textSprite('THE FAR MARKER', '#86efac', 2.8, 'get past both hoops');
    mark.position.set(0, 4.1, MARK_I);
    r.add(mark);
    const tun = textSprite('THE DARK TUNNEL', '#c4b5fd', 3.4, 'clap (SPACE) and listen');
    tun.position.set(0, 6.9, TUNNEL_A + 0.6);
    r.add(tun);
    this.lockOnly.push([keys, 0], [mark, 0]);
    this.tunnelSign = tun;

    this.lantern = new THREE.PointLight(0xffe2b8, 0, 9, 1.4);
    r.add(this.lantern);
  }

  private gate(z: number, color: number): void {
    const wood = mat(0x4a3428);
    for (const x of [-1.05, 1.05]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 4.2, 8), wood);
      pole.position.set(x, 3.0 - 4.2 / 2 - 0.9, z);
      pole.castShadow = true;
      this.root.add(pole);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), glowMat(color));
      lamp.position.set(x, 2.3, z);
      this.root.add(lamp);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.14, 0.14), wood);
    bar.position.set(0, 2.1, z);
    this.root.add(bar);
    const knot = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.05, 6, 14), glowMat(color));
    knot.position.set(0, -0.05, z);
    this.root.add(knot);
  }

  private buildHoops(): void {
    for (const h of HOOPS) {
      const g = new THREE.Group();
      const rim = new THREE.MeshBasicMaterial({ color: 0xffb86b, transparent: true, opacity: 0.4, depthWrite: false });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(h.r, 0.09, 8, 72), rim);
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
      for (let i = 0; i < 6; i++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(h.r * 2, 0.04, 0.04), rim);
        spoke.rotation.y = (i / 6) * Math.PI;
        g.add(spoke);
      }
      const skin = new THREE.MeshBasicMaterial({ color: 0xffd9a8, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false });
      const disc = new THREE.Mesh(new THREE.CircleGeometry(h.r, 48), skin);
      disc.rotation.x = -Math.PI / 2;
      g.add(disc);
      g.position.set(-HOOP_SPAN, HOOP_Y, h.z);
      this.root.add(g);
      // Its slice on the rope: a wall of light (z-thickness = the hoop's cut)
      const wall = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), glowMat(0xff8a3d, 0.62));
      wall.visible = false;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 1, 10), new THREE.MeshBasicMaterial({ color: 0xffe0b3 }));
      core.rotation.x = Math.PI / 2;
      core.visible = false;
      this.root.add(wall, core);
      this.hoops.push({ g, rim, skin, wall, core });
    }
  }

  private buildShapes(): void {
    // Ghost outlines (shown only once you've named the shape)
    const make = (kind: Shape): THREE.Group => {
      const g = new THREE.Group();
      const outline = new THREE.Shape();
      const hole = new THREE.Path();
      const pts = shapePoints(kind, 1);
      const inner = shapePoints(kind, 0.88);
      outline.setFromPoints(pts.map((p) => new THREE.Vector2(p[0], p[1])));
      hole.setFromPoints(inner.map((p) => new THREE.Vector2(p[0], p[1])).reverse());
      outline.holes.push(hole);
      const col = SIGNS.find((s) => s.kind === kind)!.color;
      const edge = new THREE.Mesh(new THREE.ShapeGeometry(outline), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
      const fill = new THREE.Mesh(
        new THREE.ShapeGeometry(new THREE.Shape(inner.map((p) => new THREE.Vector2(p[0], p[1])))),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })
      );
      // The shape's own (x, z) is drawn in its local (x, y): lay it flat
      edge.rotation.x = Math.PI / 2;
      fill.rotation.x = Math.PI / 2;
      g.add(edge, fill);
      g.position.set(0, HOOP_Y, CROSS_Z);
      g.visible = false;
      this.root.add(g);
      return g;
    };
    this.ghosts = { circle: make('circle'), square: make('square'), triangle: make('triangle') };
    // The slice on the rope, and two bright caps that show its two ends
    this.slice = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), glowMat(0x22d3ee, 0.9));
    this.slice.visible = false;
    this.root.add(this.slice);
    for (const k of ['circle', 'square', 'triangle'] as Shape[]) {
      const lab = textSprite(`IT WAS A ${k.toUpperCase()}!`, SIGNS.find((sg) => sg.kind === k)!.color, 3.2);
      lab.position.set(0, 3.3, CROSS_Z);
      lab.visible = false;
      this.root.add(lab);
      this.revealLabels[k] = lab;
    }
    for (let i = 0; i < 2; i++) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.0, 0.1), new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
      cap.visible = false;
      this.root.add(cap);
      this.sliceCaps.push(cap);
    }
    // The three signs (on the right of the rope) with a ring on the rope where you stand
    for (const s of SIGNS) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.6, 6), mat(0x4a3428));
      pole.position.set(1.5 * s.side, 1.6 - 2.3, s.z);
      this.root.add(pole);
      const board = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.17), new THREE.MeshBasicMaterial({ map: signTexture(s.kind, s.color), side: THREE.DoubleSide, transparent: true }));
      board.position.set(1.5 * s.side, 2.05, s.z);
      board.rotation.y = -0.3 * s.side;
      this.root.add(board);
      const mark = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.045, 8, 32), glowMat(new THREE.Color(s.color).getHex(), 0.55));
      mark.position.set(0, 0.05, s.z);
      this.root.add(mark);
      this.signMarks.push(mark);
    }
    // A soft stop line: the shapes cross just ahead
    const stop = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.05, 8, 32), glowMat(0x22d3ee, 0.35));
    stop.position.set(0, 0.2, STOP_II - BODY);
    this.root.add(stop);
  }

  private buildTunnel(): void {
    const r = this.root;
    const L = TUNNEL_A - TUNNEL_B;
    const zc = (TUNNEL_A + TUNNEL_B) / 2;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(TUNNEL_R, TUNNEL_R, L, 26, 1, true), mat(0x2a2331, { side: THREE.DoubleSide }));
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.8, zc);
    r.add(tube);
    // A mountain of rock round it
    const rockMat = mat(0x4b3f55);
    const masses: [number, number, number, number, number, number][] = [
      [-9, 2, zc, 7, 9, 20], [9, 2, zc, 7, 9, 20], [0, 9, zc, 10, 5, 20], [-6, 6, zc - 6, 7, 7, 12], [6, 7, zc + 7, 7, 7, 12], [0, 12, zc + 4, 7, 5, 10],
    ];
    for (const [x, y, z, sx, sy, sz] of masses) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rockMat);
      m.scale.set(sx, sy, sz);
      m.position.set(x, y, z);
      r.add(m);
    }
    for (const z of [TUNNEL_A, TUNNEL_B]) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(TUNNEL_R, 0.5, 8, 28, Math.PI), mat(0x6b5a76));
      arch.position.set(0, 0.8, z);
      r.add(arch);
    }
    // The far end stays dark until you're nearly there (or the doors would show against the sky)
    this.veilMat = new THREE.MeshBasicMaterial({ color: 0x030208, transparent: true, opacity: 1, fog: false });
    const veil = new THREE.Mesh(new THREE.CircleGeometry(TUNNEL_R + 0.4, 32), this.veilMat);
    veil.position.set(0, 0.8, TUNNEL_B + 0.3);
    r.add(veil);
    // Glow-worms on the walls (just enough to feel the dark)
    const n = 260;
    const pts = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = Math.PI * (0.05 + Math.random() * 0.9);
      const rr = TUNNEL_R - 0.15;
      pts.set([Math.cos(a) * rr, 0.8 + Math.sin(a) * rr, TUNNEL_B + Math.random() * L], i * 3);
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    r.add(new THREE.Points(pg, new THREE.PointsMaterial({ color: 0x67e8f9, size: 0.16, transparent: true, opacity: 0.55, fog: false, depthWrite: false })));
    // The doors: stone slabs that rise out of the void across the rope, and sink again
    DOORS.forEach((d) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(3.6, 3.6, DOOR_HALF * 2), mat(0x3a3344));
      m.position.set(0, 1.6, d.z);
      m.castShadow = true;
      r.add(m);
      this.doorMeshes.push(m);
      // An outline that lights up when your clap hits the door
      const fm = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending });
      const frame = new THREE.Group();
      for (const [w, h, x, y] of [[3.8, 0.1, 0, 1.8], [3.8, 0.1, 0, -1.8], [0.1, 3.7, 1.85, 0], [0.1, 3.7, -1.85, 0]] as [number, number, number, number][]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), fm);
        bar.position.set(x, y, DOOR_HALF + 0.06);
        frame.add(bar);
      }
      const face = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.6), fm);
      face.position.z = DOOR_HALF + 0.05;
      frame.add(face);
      m.add(frame);
      this.doorFrames.push(fm);
    });
    // Sound rings (reused)
    for (let i = 0; i < 4; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.85, 0.04, 6, 40),
        new THREE.MeshBasicMaterial({ color: 0xa5f3fc, transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending })
      );
      ring.visible = false;
      r.add(ring);
      this.ringPool.push(ring);
    }
  }

  private buildBreakout(): void {
    for (const [z, dir] of [[SPAN_A - 0.9, -1], [SPAN_B + 0.9, 1]] as [number, number][]) {
      const a = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 10), glowMat(0xfde68a, 0.3));
      a.rotation.x = dir < 0 ? -Math.PI / 2 : Math.PI / 2;
      a.position.set(0, 0.9, z);
      this.root.add(a);
      this.arrows.push(a);
    }
    this.midMark = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.06, 8, 32), glowMat(0xfde68a, 0.8));
    this.midMark.position.set(0, 0.05, MID);
    this.root.add(this.midMark);
    this.midSign = textSprite('THE MIDDLE', '#fde68a', 2.6, 'hold A + D here');
    this.midSign.position.set(0, 3.0, MID);
    this.root.add(this.midSign);
  }

  private buildScenery(): void {
    const r = this.root;
    // Mist below: two slow layers of soft cloud
    for (const [y, op, rep] of [[-5.5, 0.5, 5], [-9, 0.85, 3]] as [number, number, number][]) {
      const tex = mistTexture();
      tex.repeat.set(rep, rep);
      this.mist.push(tex);
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(420, 420),
        new THREE.MeshBasicMaterial({ map: tex, color: 0xd8c8f0, transparent: true, opacity: op, depthWrite: false })
      );
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(0, y, -50);
      r.add(plane);
    }
    // Ananta's coils, drifting in the mist under the rope
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 26; i++) {
      const z = 30 - i * 7;
      pts.push(new THREE.Vector3(Math.sin(i * 0.9) * 20, -7 + Math.sin(i * 1.7) * 1.6, z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const body = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 320, 1.5, 10),
      mat(0x1e3a5f, { emissive: 0x0e7490, emissiveIntensity: 0.45, roughness: 0.5 })
    );
    r.add(body);
    const scales = new Float32Array(240 * 3);
    for (let i = 0; i < 240; i++) {
      const p = curve.getPointAt(i / 240);
      scales.set([p.x + (Math.random() - 0.5) * 1.6, p.y + 1.35, p.z + (Math.random() - 0.5) * 1.6], i * 3);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(scales, 3));
    r.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xfde68a, size: 0.32, transparent: true, opacity: 0.8, depthWrite: false })));
    // …and far ahead, beyond the end of the rope, his great hoods rise out of the mist
    const hoodMat = mat(0x1e4a6b, { emissive: 0x0e7490, emissiveIntensity: 0.5 });
    const rimMat = glowMat(0xfde68a, 0.7);
    for (let i = 0; i < 7; i++) {
      const a = ((i - 3) / 3) * 0.9;
      const hood = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), hoodMat);
      hood.scale.set(3.2, 5, 0.8);
      hood.position.set(Math.sin(a) * 11, 16 + Math.cos(a) * 6, 0);
      hood.rotation.z = -a;
      this.hoods.add(hood);
      const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 6), rimMat);
      eyeL.position.set(hood.position.x - 0.9 * Math.cos(a), hood.position.y + 1.6, 0.9);
      const eyeR = eyeL.clone();
      eyeR.position.x = hood.position.x + 0.9 * Math.cos(a);
      this.hoods.add(eyeL, eyeR);
    }
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(4, 5.5, 26, 14), hoodMat);
    neck.position.set(0, 2, -1);
    this.hoods.add(neck);
    this.hoods.position.set(0, -6, -175);
    r.add(this.hoods);
    // Floating rocks
    for (let i = 0; i < 16; i++) {
      const k = rock(1.5 + Math.random() * 2.5, 0x5e5170);
      const side = i % 2 ? 1 : -1;
      k.position.set(side * (9 + Math.random() * 24), -3 + Math.random() * 6, 10 - Math.random() * 120);
      r.add(k);
    }
  }

  // ───────────── moving along the rope ─────────────

  update(dt: number, elapsed: number, input: InputState): ChamberUpdateResult {
    const k = input.keys;
    this.fwd = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0);
    this.runHeld = k.has('ShiftLeft') || k.has('ShiftRight');
    this.aHeld = k.has('KeyA');
    this.dHeld = k.has('KeyD');
    // The walker never steps sideways: W / S are handled here, along the rope; A / D only push its ends
    const keys = new Set(k);
    for (const code of ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown']) keys.delete(code);
    return super.update(dt, elapsed, { ...input, keys });
  }

  private moveOnRope(dt: number, t: number): void {
    const z = this.pos.z;
    const buckling = this.lockIndex === 3 && this.buckle > 0.02;
    const speed = buckling ? 0 : this.runHeld ? RUN : WALK;
    let nz = z - this.fwd * speed * dt + this.bounceV * dt;
    this.bounceV *= Math.exp(-dt * 6);
    if (Math.abs(this.bounceV) < 0.05) this.bounceV = 0;
    this.blockedAhead = false;
    for (const [a, b] of this.solids(t)) {
      if (z - BODY >= b - 0.02 && nz - BODY < b) {
        nz = b + BODY;
        this.bump(t);
      } else if (z + BODY <= a + 0.02 && nz + BODY > a) {
        nz = a - BODY;
        this.bounceV = Math.min(this.bounceV, -1.5);
      } else if (nz + BODY > a && nz - BODY < b) {
        // It grew (or shut) right where you stand: out to the nearer side
        nz = nz > (a + b) / 2 ? b + BODY + 0.02 : a - BODY - 0.02;
        this.bounceV = nz > z ? 1.6 : -1.6;
      }
    }
    // The shapes cross just ahead of the signs: name them first
    if (this.lockIndex <= 1 && nz < STOP_II) {
      nz = STOP_II;
      if (this.fwd > 0) this.blockedAhead = true;
    }
    nz = THREE.MathUtils.clamp(nz, Z_END, Z_START + 1.6);
    this.pos.z = nz;
    this.pos.x = this.bowAt(nz);
    if (this.fwd !== 0) {
      const target = this.fwd > 0 ? 0 : Math.PI;
      const dh = Math.atan2(Math.sin(target - this.heading), Math.cos(target - this.heading));
      this.heading += dh * Math.min(1, dt * 10);
    }
  }

  private bump(t: number): void {
    this.bounceV = 2.4;
    if (t - this.lastBump > 1.6) {
      this.lastBump = t;
      this.ctx.audio.playErrorThud();
      this.ctx.notifyCenterToast(this.lockIndex >= 2 ? 'BUMP! A DOOR IS SHUT · CLAP (SPACE) AND LISTEN' : 'BUMP! WAIT FOR THE WALL TO VANISH', 1.4);
    }
  }

  /** Everything solid on the rope right now, as [zMin, zMax]. */
  private solids(t: number): [number, number][] {
    const out: [number, number][] = [];
    HOOPS.forEach((h) => {
      const c = chord(h.r, this.hoopX(h, t));
      if (c > 0.02) out.push([h.z - c / 2, h.z + c / 2]);
    });
    DOORS.forEach((d, i) => {
      if (this.doorShut(i, t)) out.push([d.z - DOOR_HALF, d.z + DOOR_HALF]);
    });
    return out;
  }

  private hoopX(h: (typeof HOOPS)[number], t: number): number {
    const L = HOOP_SPAN * 2;
    const u = ((((t + h.off) * h.v) % L) + L) % L;
    return -HOOP_SPAN + u;
  }

  private doorShut(i: number, t: number): boolean {
    const d = DOORS[i];
    const u = (((t + d.off) % d.period) + d.period) % d.period;
    return u < d.shut;
  }

  private shapeX(t: number): number | null {
    if (t < this.shapeStart) return null;
    const L = SHAPE_SPAN * 2;
    return -SHAPE_SPAN + (((t - this.shapeStart) * SHAPE_V) % L);
  }

  private bowAmp(): number {
    return BOW * smooth(this.completed ? 1 : this.buckle);
  }

  private bowAt(z: number): number {
    if (z > SPAN_A || z < SPAN_B) return 0;
    const u = (SPAN_A - z) / (SPAN_A - SPAN_B);
    return this.bowAmp() * Math.sin(Math.PI * u);
  }

  private rebuildSpan(amp: number): void {
    if (Math.abs(amp - this.spanAmp) < 0.01) return;
    this.spanAmp = amp;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 24; i++) {
      const z = SPAN_A - (i / 24) * (SPAN_A - SPAN_B);
      pts.push(new THREE.Vector3(amp * Math.sin((Math.PI * i) / 24), -0.05, z));
    }
    pts.push(new THREE.Vector3(0, -0.05, SPAN_B - 1.5));
    this.spanRope.geometry.dispose();
    this.spanRope.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 72, 0.05, 6);
  }

  private inTunnel(z = this.pos.z): boolean {
    return z < TUNNEL_A && z > TUNNEL_B;
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    const intro = humanForm(1)?.lockIntros[lock];
    if (intro) this.ctx.narrate([intro]);
    if (lock === 0) this.setCheckpoint(new THREE.Vector3(0, 0, Z_START), 0);
    if (lock === 1) {
      this.shapeStart = this.elapsed + 1.2;
      this.setCheckpoint(new THREE.Vector3(0, 0, MARK_I - 1), 0);
    }
    if (lock === 2) this.setCheckpoint(new THREE.Vector3(0, 0, -45.5), 0);
    if (lock === 3) this.setCheckpoint(new THREE.Vector3(0, 0, SPAN_A - 1), 0);
  }

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    this.moveOnRope(dt, t);
    this.animateWorld(dt, t);

    let prompt: string | undefined;
    let metric = '';
    let strain = 0.04;
    let warp = 0;
    const space = this.pressed(input, 'Space');
    if (space) input.justPressed.delete('Space');
    const z = this.pos.z;

    if (this.completed) return { centerPrompt: 'THE ROPE BENT INTO A NEW DIRECTION ✦', strainLevel: 0.3 };

    if (this.lockIndex === 0) {
      if (space) this.clap(t);
      if (z <= MARK_I + 0.3) this.solve(0);
      const next = HOOPS.find((h) => h.z < z + 1 && h.z > z - 9);
      if (next) {
        const x = this.hoopX(next, t);
        const c = chord(next.r, x);
        const coming = c <= 0.02 && x < -next.r && x > -next.r - 2.6;
        prompt = c > 0.02 ? 'WAIT… THE HOOP’S SLICE IS A WALL ON YOUR ROPE' : coming ? 'WAIT… A HOOP IS ABOUT TO CROSS' : 'GO NOW! WALK FORWARD (W)';
        metric = `HOOP’S SLICE ON YOUR ROPE: ${c > 0.02 ? `${c.toFixed(1)} M THICK` : 'GONE'}\nON A LINE, A ROLLING HOOP IS A WALL THAT GROWS, SHRINKS AND VANISHES`;
      } else {
        prompt = z < HOOPS[1].z ? 'PAST BOTH HOOPS! ON TO THE FAR MARKER (W)' : 'WALK FORWARD (W) · CROSS WHEN THE ORANGE WALL VANISHES';
        metric = 'GET PAST THE TWO HOOPS TO THE FAR MARKER\nON A LINE YOU CAN’T GO ROUND ANYTHING: ONLY WAIT, AND GO';
      }
    } else if (this.lockIndex === 1) {
      ({ prompt, metric } = this.shapesTick(t, space));
      strain = 0.06;
    } else if (this.lockIndex === 2) {
      if (space) this.clap(t);
      if (z <= TUNNEL_B - 0.5) this.solve(2);
      const pending = this.echoes.some((e) => !e.heard && e.dist > 0);
      const v = this.verdict && t - this.verdict.at < 3 ? this.verdict.kind : null;
      if (z > TUNNEL_A) prompt = 'WALK INTO THE DARK TUNNEL (W)';
      else if (pending) prompt = 'LISTEN…';
      else if (v === 'quick') prompt = 'QUICK ECHO! SOMETHING SOLID JUST AHEAD · WAIT, THEN CLAP AGAIN';
      else if (v === 'far') prompt = 'A LATER ECHO… CLEAR FOR A WHILE · WALK A LITTLE, THEN CLAP';
      else if (v === 'open') prompt = 'SLOW ECHO… THE WAY AHEAD IS OPEN · WALK (W)!';
      else prompt = 'CLAP (SPACE) AND LISTEN FOR THE ECHO';
      const passed = DOORS.filter((d) => d.z > z).length;
      metric = `IN THE DARK · DOORS PASSED ${passed} / 3\n${this.verdict ? `LAST ECHO: ${((2 * this.verdict.dist) / SOUND).toFixed(2)} S LATE = ${this.verdict.dist.toFixed(0)} M AWAY` : 'TWICE AS FAR = TWICE AS LATE'}`;
      strain = 0.05 + this.dark * 0.1;
    } else {
      if (space) this.clap(t);
      const at = Math.abs(z - MID) < MID_REACH;
      const pushing = at && this.aHeld && this.dHeld;
      if (pushing) this.buckle = Math.min(1, this.buckle + dt / BUCKLE_SECONDS);
      else this.buckle = Math.max(0, this.buckle - dt * 0.5);
      if (this.buckle >= 1) this.solve(3);
      const pct = Math.round(this.buckle * 100);
      metric = `BOTH ENDS PUSH IN ${'▮'.repeat(Math.round(this.buckle * 10))}${'▯'.repeat(10 - Math.round(this.buckle * 10))} ${pct}%\nSQUASH A LINE FROM BOTH ENDS, AND IT BENDS… SIDEWAYS`;
      prompt = !at
        ? z > MID
          ? 'WALK TO THE MIDDLE OF THE LAST SPAN (W)'
          : 'BACK A LITTLE (S): STAND IN THE MIDDLE'
        : pushing
          ? `THE ROPE IS BUCKLING… ${pct}%`
          : 'HOLD A AND D TOGETHER: PUSH BOTH ENDS IN';
      strain = 0.1 + this.buckle * 0.6;
      warp = this.buckle * 0.3;
    }
    if (this.blockedAhead && this.lockIndex === 1) prompt = 'THE SHAPES CROSS JUST AHEAD · NAME THEM FIRST';
    return { metricText: metric, centerPrompt: prompt, strainLevel: strain, warpPulse: warp };
  }

  private shapesTick(t: number, space: boolean): { prompt: string; metric: string } {
    const kind = ORDER[Math.min(2, this.shapeRound)];
    const x = this.shapeX(t);
    const w = x === null ? 0 : sliceOf(kind, x);
    const sign = SIGNS.find((s) => Math.abs(this.pos.z - s.z) < SIGN_REACH);
    if (space) {
      if (!sign) this.clap(t);
      else if (t < this.shapeStart) this.ctx.notifyCenterToast('WAIT FOR THE NEXT SHAPE…', 1.2);
      else if (sign.kind === kind) {
        this.shapeRound += 1;
        this.revealKind = kind;
        this.revealUntil = t + SHAPE_PAUSE;
        this.shapeStart = t + SHAPE_PAUSE;
        this.ctx.audio.playPulse(660 + this.shapeRound * 110, 0.22, 'triangle');
        this.ctx.notifyCenterToast(`YES! IT WAS A ${kind.toUpperCase()} · ${this.shapeRound} / 3`, 2);
        if (this.shapeRound >= 3) this.solve(1);
      } else {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast(`NOT A ${sign.kind.toUpperCase()} · ${WRONG_HINT[sign.kind]}`, 2.6);
      }
    }
    const bar = Math.round(Math.min(1, w / 4) * 10);
    const metric = `SHAPE ${Math.min(3, this.shapeRound + 1)} / 3 · ITS SLICE: ${'▮'.repeat(bar)}${'▯'.repeat(10 - bar)} ${w > 0.02 ? `${w.toFixed(1)} M` : '—'}\nWIDE IN THE MIDDLE? ALWAYS THE SAME? GROWING, THEN GONE?`;
    let prompt: string;
    if (t < this.revealUntil && this.revealKind) prompt = `IT WAS A ${this.revealKind.toUpperCase()}! HERE COMES THE NEXT ONE…`;
    else if (sign) prompt = `IS IT A ${sign.kind.toUpperCase()}? PRESS SPACE`;
    else if (w > 0.02) prompt = 'WATCH THE BLUE SLICE: HOW DOES ITS WIDTH CHANGE?';
    else prompt = 'WALK TO THE SIGN OF THE SHAPE YOU SAW (W / S), THEN SPACE';
    return { prompt, metric };
  }

  /** Clap: in the tunnel the sound comes back from the next shut door (or from far away if none). */
  private clap(t: number): void {
    this.ctx.audio.playPulse(1150, 0.2, 'square');
    const ring = this.ringPool.find((r) => !this.echoes.some((e) => e.ring === r));
    if (!ring) return;
    let dist = 6;
    let door = -1;
    if (this.pos.z > TUNNEL_B && this.pos.z < TUNNEL_A + 3.5) {
      dist = this.pos.z - TUNNEL_B + 2; // no shut door: it comes back from the rock past the far mouth, however far that is
      for (let i = 0; i < DOORS.length; i++) {
        const d = DOORS[i];
        if (d.z >= this.pos.z - 0.05) continue;
        const dd = this.pos.z - d.z;
        if (this.doorShut(i, t + dd / SOUND)) {
          dist = dd;
          door = i;
          break;
        }
      }
      this.echoes.push({ t0: t, z: this.pos.z, dist, door, hit: false, heard: false, ring });
    } else {
      // Out in the open air: no echo, just your clap running along the rope
      this.echoes.push({ t0: t, z: this.pos.z, dist: -dist, door: -1, hit: true, heard: true, ring });
    }
  }

  // ───────────── animation ─────────────

  private animateWorld(dt: number, t: number): void {
    // Hoops roll across; on the rope, each is a wall as thick as its cut
    HOOPS.forEach((h, i) => {
      const o = this.hoops[i];
      const x = this.hoopX(h, t);
      o.g.position.x = x;
      o.g.rotation.y = -x / h.r;
      const fade = clamp01((HOOP_SPAN - Math.abs(x)) / 2.5);
      o.rim.opacity = 0.42 * fade;
      o.skin.opacity = 0.07 * fade;
      const c = chord(h.r, x);
      o.wall.visible = c > 0.02;
      o.core.visible = c > 0.02;
      if (c > 0.02) {
        o.wall.scale.set(1.1, 2.4, c);
        o.wall.position.set(0, 1.2, h.z);
        o.core.scale.set(1, c, 1);
        o.core.position.set(0, -0.05, h.z);
      }
    });

    // The shape crossing (II): only its slice is shown; the whole shape once you've named it
    const kind = ORDER[Math.min(2, this.shapeRound)];
    const x = this.lockIndex === 1 ? this.shapeX(t) : null;
    const w = x === null ? 0 : sliceOf(kind, x);
    this.slice.visible = w > 0.02;
    this.sliceCaps.forEach((c) => (c.visible = w > 0.02));
    if (w > 0.02) {
      this.slice.scale.set(0.9, 1.3, w);
      this.slice.position.set(0, 0.55, CROSS_Z);
      this.sliceCaps[0].position.set(0, 1.0, CROSS_Z + w / 2);
      this.sliceCaps[1].position.set(0, 1.0, CROSS_Z - w / 2);
    }
    for (const k of ['circle', 'square', 'triangle'] as Shape[]) {
      const g = this.ghosts[k];
      const showing = this.revealKind === k && t < this.revealUntil;
      g.visible = showing;
      this.revealLabels[k].visible = showing;
      if (showing) {
        const f = clamp01((this.revealUntil - t) / 1.2);
        g.children.forEach((m, i) => (((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (i === 0 ? 0.9 : 0.14) * f));
      }
    }
    const atSign = SIGNS.findIndex((s) => Math.abs(this.pos.z - s.z) < SIGN_REACH);
    this.signMarks.forEach((m, i) => {
      const on = i === atSign && this.lockIndex === 1;
      (m.material as THREE.MeshBasicMaterial).opacity = on ? 1 : 0.45;
      m.scale.setScalar(on ? 1.25 + Math.sin(t * 6) * 0.06 : 1);
    });

    // The tunnel: dark inside, lit only near you; doors rise and sink on their timers
    if (!this.hemi) this.hemi = (this.root.children.find((o) => (o as THREE.HemisphereLight).isHemisphereLight) as THREE.HemisphereLight) ?? null;
    const z = this.pos.z;
    const inside = clamp01(Math.min(TUNNEL_A + 1 - z, z - (TUNNEL_B - 1)) / 3);
    this.dark += (inside - this.dark) * Math.min(1, dt * 3);
    const s = this.sky();
    if (this.hemi) this.hemi.intensity = THREE.MathUtils.lerp(s.ambI, 0.06, this.dark);
    this.sun.intensity = THREE.MathUtils.lerp(s.sunI, 0.0, this.dark);
    const fog = this.ctx.scene.fog as THREE.Fog | null;
    if (fog) {
      fog.color.setHex(s.fog).lerp(new THREE.Color(0x030208), this.dark);
      fog.near = THREE.MathUtils.lerp(s.fogNear, 1.5, this.dark);
      fog.far = THREE.MathUtils.lerp(s.fogFar, 22, this.dark);
    }
    this.lantern.intensity = this.dark * 5;
    this.veilMat.opacity = clamp01((z - (TUNNEL_B + 3)) / 5);
    this.veilMat.visible = this.veilMat.opacity > 0.01;
    this.lantern.position.set(this.pos.x, 2.2, this.pos.z + 0.6);
    DOORS.forEach((_, i) => {
      const m = this.doorMeshes[i];
      const target = this.doorShut(i, t) ? 1.6 : -4.4;
      m.position.y += (target - m.position.y) * Math.min(1, dt * 7);
      this.doorFlash[i] = Math.max(0, this.doorFlash[i] - dt * 1.1);
      this.doorFrames[i].opacity = this.doorFlash[i] * 0.85;
    });

    // Echoes: the ring runs ahead along the rope, and back
    for (const e of this.echoes) {
      const age = t - e.t0;
      const d = Math.abs(e.dist);
      const goOut = age < d / SOUND;
      if (e.door >= 0 && !e.hit && !goOut) {
        e.hit = true;
        this.doorFlash[e.door] = 1;
      }
      if (!e.heard && age >= (2 * d) / SOUND) {
        e.heard = true;
        this.ctx.audio.playPulse(990, e.door >= 0 ? 0.13 : 0.05, 'square'); // the echo: a little lower
        this.verdict = { kind: e.door < 0 ? 'open' : e.dist < QUICK ? 'quick' : 'far', at: t, dist: d };
      }
      const back = e.dist > 0 && !goOut;
      const rz = goOut ? e.z - SOUND * age : e.z - d + SOUND * (age - d / SOUND);
      const m = e.ring.material as THREE.MeshBasicMaterial;
      e.ring.visible = true;
      e.ring.position.set(this.bowAt(rz), 0.9, rz);
      const life = e.dist > 0 ? (2 * d) / SOUND : d / SOUND;
      m.opacity = 0.9 * (1 - 0.6 * clamp01(age / life));
      m.color.setHex(back ? (e.door >= 0 ? 0xfdba74 : 0x67e8f9) : 0xe0f2fe);
      const sc = 1 + (goOut ? 0 : 0.25);
      e.ring.scale.set(sc, sc, sc);
    }
    this.echoes = this.echoes.filter((e) => {
      const d = Math.abs(e.dist);
      const life = e.dist > 0 ? (2 * d) / SOUND : d / SOUND;
      const alive = t - e.t0 < life;
      if (!alive) e.ring.visible = false;
      return alive;
    });

    // Breakout: the last span bows sideways
    const amp = this.bowAmp();
    this.rebuildSpan(amp);
    const pushing = this.lockIndex === 3 && this.aHeld && this.dHeld && Math.abs(z - MID) < MID_REACH;
    this.arrows.forEach((a, i) => {
      (a.material as THREE.MeshBasicMaterial).opacity = this.lockIndex === 3 ? (pushing ? 0.95 : 0.45 + Math.sin(t * 3) * 0.15) : 0.2;
      const base = i === 0 ? SPAN_A - 0.9 : SPAN_B + 0.9;
      a.position.z = base + (pushing ? Math.sin(t * 14) * 0.12 * (i === 0 ? -1 : 1) : 0);
    });
    this.midMark.position.x = this.bowAt(MID);
    this.midSign.position.x = this.bowAt(MID);
    this.midMark.visible = this.lockIndex === 3;
    this.midSign.visible = this.lockIndex === 3;
    // Tilt the walker with the bend (a little), so it reads as the rope carrying you
    this.avatarGroup().rotation.z = this.lockIndex === 3 ? -smooth(this.buckle) * 0.12 : 0;

    // Scenery
    this.mist.forEach((tx, i) => {
      tx.offset.x = t * (i ? 0.0016 : 0.003);
      tx.offset.y = t * (i ? 0.001 : -0.002);
    });
    this.hoods.rotation.z = Math.sin(t * 0.25) * 0.03;
    for (const [o, lock] of this.lockOnly) o.visible = this.lockIndex === lock;
    this.tunnelSign.visible = this.lockIndex <= 2 && this.pos.z > TUNNEL_A + 5;
  }

  // ───────────── stage API ─────────────

  protected objective(): THREE.Vector3 | null {
    switch (this.lockIndex) {
      case 0:
        return new THREE.Vector3(0, 0, MARK_I - 0.5);
      case 1:
        return this.pos.z > SIGNS[0].z + 1.5 ? new THREE.Vector3(0, 0, SIGNS[0].z) : null;
      case 2:
        return new THREE.Vector3(0, 0, TUNNEL_B - 1);
      default:
        return Math.abs(this.pos.z - MID) < MID_REACH ? null : new THREE.Vector3(this.bowAt(MID), 0, MID);
    }
  }

  protected hints(): string[] {
    return [
      'Two hoops roll across your rope, again and again. Watch the orange wall on the rope: it appears, grows, shrinks and vanishes. Walk forward (W) just after it vanishes, then do the same at the second hoop.',
      'Watch the blue slice on the rope ahead. Always the same width: a SQUARE. Narrow, wide in the middle, narrow again: a CIRCLE. Grows steadily, then suddenly gone: a TRIANGLE. Walk to that sign (W / S) and press SPACE.',
      'Clap with SPACE. A QUICK echo (the ring comes straight back) means a shut door just ahead: wait a moment and clap again. A SLOW echo means the way is open: walk on (W), then clap again.',
      'Walk to the glowing ring in the middle of the last span and hold A and D together.',
    ];
  }

  protected resetLockState(): void {
    if (this.lockIndex === 1) {
      this.revealKind = null;
      this.shapeStart = this.elapsed + 1.0;
    }
    if (this.lockIndex === 2) {
      for (const e of this.echoes) e.ring.visible = false;
      this.echoes = [];
      this.verdict = null;
    }
    if (this.lockIndex === 3) this.buckle = 0;
    this.bounceV = 0;
  }

  protected stageShared(): SharedField[] {
    return [
      // (Shared, on the world clock: everyone watches the same slice at the same moment)
      { key: 'shapeStart', kind: 'max', get: () => Math.round(this.shapeStart * 100) / 100, set: (v) => (this.shapeStart = Math.max(this.shapeStart, Number(v))) },
      {
        key: 'shapeRound',
        kind: 'max',
        get: () => this.shapeRound,
        set: (v) => {
          const n = Number(v);
          if (n > this.shapeRound) {
            this.revealKind = ORDER[Math.min(2, n - 1)];
            this.revealUntil = this.elapsed + SHAPE_PAUSE;
            this.shapeStart = this.elapsed + SHAPE_PAUSE;
            this.shapeRound = n;
          }
        },
      },
    ];
  }

  teamPart(): string | null {
    const lead = this.team.rank === 0;
    switch (this.lockIndex) {
      case 0:
        return lead ? 'Go first: cross each hoop the moment its wall vanishes.' : 'Watch the wall from behind and shout “NOW!” when it vanishes, then cross too.';
      case 1:
        return lead ? 'Stand at the sign your team agrees on and press SPACE.' : 'Watch the blue slice and call out its shape: same width, swelling, or growing then gone?';
      case 2:
        return lead ? 'Clap (SPACE) and tell your friends what the echo says: quick = wait, slow = go!' : 'Listen to the echoes too (you can clap as well), and keep close behind.';
      default:
        return 'Stand in the middle of the last span and hold A and D together.';
    }
  }

  drawHigherView(c: CanvasRenderingContext2D, w: number, h: number, t: number): HigherView {
    const lock = Math.min(3, this.lockIndex);
    const windows: [number, number][] = [[4, -30], [-24, -48], [-44, -84], [-79, -106]];
    const [zA, zB] = windows[lock];
    const s = (w - 24) / (zA - zB);
    const X = (z: number) => 12 + (zA - z) * s;
    const cy = h / 2 - 4;
    const Y = (x: number) => cy + x * s;
    c.save();
    c.font = '10px "JetBrains Mono", monospace';
    // The rope (bent in the breakout)
    c.strokeStyle = '#fcd34d';
    c.lineWidth = 2.5;
    c.beginPath();
    for (let px = 12; px <= w - 12; px += 2) {
      const z = zA - (px - 12) / s;
      const y = Y(this.bowAt(z));
      if (px === 12) c.moveTo(px, y);
      else c.lineTo(px, y);
    }
    c.stroke();
    if (lock === 0) {
      HOOPS.forEach((hp) => {
        const x = this.hoopX(hp, t);
        c.strokeStyle = 'rgba(255,184,107,0.9)';
        c.fillStyle = 'rgba(255,217,168,0.12)';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(X(hp.z), Y(x), hp.r * s, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        const ch = chord(hp.r, x);
        if (ch > 0.02) {
          c.strokeStyle = '#ff8a3d';
          c.lineWidth = 6;
          c.beginPath();
          c.moveTo(X(hp.z + ch / 2), cy);
          c.lineTo(X(hp.z - ch / 2), cy);
          c.stroke();
        }
      });
      flag(c, X(MARK_I), cy, '#86efac');
    } else if (lock === 1) {
      SIGNS.forEach((sg) => {
        c.strokeStyle = sg.color;
        c.lineWidth = 1.5;
        drawShape(c, sg.kind, X(sg.z), cy - 22, 6);
      });
      const kind = ORDER[Math.min(2, this.shapeRound)];
      const x = this.shapeX(t);
      if (this.revealKind && t < this.revealUntil) {
        c.strokeStyle = SIGNS.find((sg) => sg.kind === this.revealKind)!.color;
        c.lineWidth = 2;
        drawShapeWorld(c, this.revealKind, X(CROSS_Z), cy, s);
        c.fillStyle = '#e2e8f0';
        c.fillText(`A ${this.revealKind.toUpperCase()}!`, X(CROSS_Z) - 30, h - 24);
      } else if (x !== null) {
        // Until you name it, even from above it's hidden in a cloud
        const cx = X(CROSS_Z);
        const yy = Y(x);
        const g = c.createRadialGradient(cx, yy, 2, cx, yy, 2.6 * s);
        g.addColorStop(0, 'rgba(203,213,225,0.55)');
        g.addColorStop(1, 'rgba(203,213,225,0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(cx, yy, 2.6 * s, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#0f172a';
        c.font = 'bold 16px "Space Grotesk", sans-serif';
        c.fillText('?', cx - 4, yy + 6);
        c.font = '10px "JetBrains Mono", monospace';
        const ww = sliceOf(kind, x);
        if (ww > 0.02) {
          c.strokeStyle = '#22d3ee';
          c.lineWidth = 6;
          c.beginPath();
          c.moveTo(X(CROSS_Z + ww / 2), cy);
          c.lineTo(X(CROSS_Z - ww / 2), cy);
          c.stroke();
        }
      }
    } else if (lock === 2) {
      // The tunnel walls; doors only show when an echo finds them
      c.strokeStyle = 'rgba(148,163,184,0.45)';
      c.lineWidth = 1.5;
      for (const sx of [-1, 1]) {
        c.beginPath();
        c.moveTo(X(TUNNEL_A), Y(sx * 3.5));
        c.lineTo(X(TUNNEL_B), Y(sx * 3.5));
        c.stroke();
      }
      DOORS.forEach((d, i) => {
        const f = this.doorFlash[i];
        c.strokeStyle = f > 0.05 ? `rgba(125,211,252,${0.3 + f * 0.7})` : 'rgba(71,85,105,0.5)';
        c.lineWidth = f > 0.05 ? 4 : 2;
        c.beginPath();
        c.moveTo(X(d.z), Y(-1.6));
        c.lineTo(X(d.z), Y(1.6));
        c.stroke();
      });
      c.save();
      c.beginPath();
      c.rect(X(TUNNEL_A), Y(-3.5), X(TUNNEL_B) - X(TUNNEL_A), Y(3.5) - Y(-3.5));
      c.clip();
      for (const e of this.echoes) {
        const age = t - e.t0;
        const rr = SOUND * age * s;
        c.strokeStyle = `rgba(165,243,252,${Math.max(0, 0.8 - age * 0.25)})`;
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(X(e.z), cy, rr, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
      flag(c, X(TUNNEL_B), cy, '#86efac');
    } else {
      for (const [z, dir] of [[SPAN_A, 1], [SPAN_B, -1]] as [number, number][]) {
        c.fillStyle = '#fde68a';
        c.fillRect(X(z) - 2, cy - 10, 4, 20);
        c.fillText(dir > 0 ? '▶' : '◀', X(z) + (dir > 0 ? 4 : -12), cy - 12);
      }
      c.fillStyle = '#cbd5e1';
      c.fillText(this.bowAmp() > 0.3 ? 'SIDEWAYS: A NEW DIRECTION!' : 'PUSH BOTH ENDS IN (A + D)', 20, h - 14);
    }
    // You
    c.beginPath();
    c.arc(X(this.pos.z), Y(this.pos.x), 4.5, 0, Math.PI * 2);
    c.fillStyle = '#ffffff';
    c.shadowColor = '#ffffff';
    c.shadowBlur = 8;
    c.fill();
    c.shadowBlur = 0;
    c.fillStyle = '#94a3b8';
    c.fillText('BACK', 10, 14);
    c.fillText('AHEAD ▶', w - 52, 14);
    c.restore();
    const tags = ['THE HOOP, SEEN WHOLE', 'THE SHAPES, SEEN WHOLE', 'THE TUNNEL FROM ABOVE', 'A NEW DIRECTION: WIDTH'];
    const captions = [
      'From above, it is just a hoop rolling by. On your rope you only meet its slice: a wall that grows, shrinks and vanishes.',
      'From above you could see each whole shape (once you’ve named it!). On the rope, all you ever get is its slice.',
      'From above, your clap spreads out in a circle. On the rope it can only go two ways: ahead, and back.',
      'Push both ends in and the rope bends into a direction it never had: sideways. That is width, the second dimension.',
    ];
    return { title: 'THE VIEW FROM 2D', tag: tags[lock], caption: captions[lock] };
  }
}

// ───────────── helpers ─────────────

const WRONG_HINT: Record<Shape, string> = {
  circle: 'A CIRCLE’S SLICE SWELLS SLOWLY: NARROW, WIDE IN THE MIDDLE, NARROW',
  square: 'A SQUARE’S SLICE STAYS THE SAME WIDTH',
  triangle: 'A TRIANGLE’S SLICE GROWS STEADILY, THEN STOPS SHORT',
};

function chord(r: number, x: number): number {
  return Math.abs(x) < r ? 2 * Math.sqrt(r * r - x * x) : 0;
}

/** How long the shape's cut along the rope is, when its middle is `xc` to the side of the rope. */
function sliceOf(kind: Shape, xc: number): number {
  if (kind === 'circle') return chord(2.2, xc);
  if (kind === 'square') return Math.abs(xc) < 1.8 ? 3.6 : 0;
  // Triangle, point first (it moves +x): apex at +2, a flat back 4 m wide at −1.6
  const u = -xc;
  return u <= 2.0 && u >= -1.6 ? (4.0 * (2.0 - u)) / 3.6 : 0;
}

/** The shape's outline in its own (x = across the rope, y = along the rope) frame, metres. */
function shapePoints(kind: Shape, k: number): [number, number][] {
  if (kind === 'circle') {
    const out: [number, number][] = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      out.push([Math.cos(a) * 2.2 * k, Math.sin(a) * 2.2 * k]);
    }
    return out;
  }
  if (kind === 'square') return [[-1.8 * k, -1.8 * k], [1.8 * k, -1.8 * k], [1.8 * k, 1.8 * k], [-1.8 * k, 1.8 * k]];
  const cx = (2.0 - 1.6 - 1.6) / 3;
  return ([[2.0, 0], [-1.6, 2.0], [-1.6, -2.0]] as [number, number][]).map(([x, y]) => [cx + (x - cx) * k, y * k]);
}

function signTexture(kind: Shape, color: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 320;
  cv.height = 250;
  const c = cv.getContext('2d')!;
  c.fillStyle = 'rgba(8,10,24,0.92)';
  c.beginPath();
  c.roundRect(6, 6, 308, 238, 26);
  c.fill();
  c.strokeStyle = color;
  c.lineWidth = 6;
  c.stroke();
  c.lineWidth = 9;
  drawShape(c, kind, 160, 98, 58);
  c.fillStyle = color;
  c.font = 'bold 46px "Space Grotesk", sans-serif';
  c.textAlign = 'center';
  c.fillText(kind.toUpperCase(), 160, 215);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawShape(c: CanvasRenderingContext2D, kind: Shape, x: number, y: number, r: number): void {
  c.beginPath();
  if (kind === 'circle') c.arc(x, y, r, 0, Math.PI * 2);
  else if (kind === 'square') c.rect(x - r * 0.85, y - r * 0.85, r * 1.7, r * 1.7);
  else {
    c.moveTo(x, y - r);
    c.lineTo(x + r, y + r * 0.8);
    c.lineTo(x - r, y + r * 0.8);
    c.closePath();
  }
  c.stroke();
}

/** A shape as seen from above in the side panel (its true size): across the rope is up/down. */
function drawShapeWorld(c: CanvasRenderingContext2D, kind: Shape, px: number, py: number, s: number): void {
  const pts = shapePoints(kind, 1);
  c.beginPath();
  pts.forEach(([x, y], i) => {
    const X = px - y * s;
    const Y = py + x * s;
    if (i === 0) c.moveTo(X, Y);
    else c.lineTo(X, Y);
  });
  c.closePath();
  c.stroke();
}

function flag(c: CanvasRenderingContext2D, x: number, y: number, col: string): void {
  c.strokeStyle = col;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x, y - 22);
  c.stroke();
  c.fillStyle = col;
  c.beginPath();
  c.moveTo(x, y - 22);
  c.lineTo(x + 10, y - 18);
  c.lineTo(x, y - 14);
  c.fill();
}

/** Soft, tileable cloud for the mist. */
function mistTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const c = cv.getContext('2d')!;
  c.clearRect(0, 0, 256, 256);
  for (let i = 0; i < 44; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 20 + Math.random() * 50;
    for (const dx of [-256, 0, 256]) {
      for (const dy of [-256, 0, 256]) {
        const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        g.addColorStop(0, 'rgba(255,255,255,0.32)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g;
        c.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
