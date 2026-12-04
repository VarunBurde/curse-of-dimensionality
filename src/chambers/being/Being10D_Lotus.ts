import * as THREE from 'three';
import { ChamberUpdateResult, InputState, PowerId, SharedField } from '../../core/types';
import { BeingStage } from './BeingStage';
import { clamp01, glowMat, lerp, mat, smooth, textSprite } from '../human/WorldKit';
import { bubbleMaterial, miniGalaxy, radiance } from '../human/ocean/Cosmic';
import { calabiYauPoint } from '../../core/mathND';
import { createCalabiYauMaterial } from '../../shaders/manifoldShaders';

/**
 * 10D as a BEING · THE LOTUS OF HIDDEN DIMENSIONS. Six tiny dimensions are curled up inside every
 * point, like the folded petals of a lotus bud, and a 10D being can tune them.
 *
 *  I    Too small to see: three pairs of curled petals in the Calabi–Yau bud, each a different
 *       size, too small to see until probed with a short enough wave (more energy). Choose a pair
 *       (A / D) and give its probe energy (hold Q / E). The three share one budget that is only
 *       just enough: smaller curls need more, so find the least each one needs.
 *       All three seen within the budget: the lotus opens.
 *  II   Walk around the hose: a thin line with a knot on top. Shrink (Z) and the line is a wide
 *       tube; walk AROUND it (A / D) away from the knot, ALONG it (W / S) to the far end, and grow
 *       back there (Z).
 *  III  The shape decides the laws: three curled shapes, three universes. Look into each (SPACE)
 *       and choose (hold SPACE) the one where atoms, stars and planets can form.
 *  BREAKOUT  The open lotus, and the ocean beyond it: hold SPACE.
 */

const LOTUS = new THREE.Vector3(1.2, 0.1, 0);
const PETAL_BASE = 1.0;
const PETAL_LEN = 1.9;
/** Probe energy each pair needs before it shows (smaller curl → more), and the shared budget. */
const NEED = [0.5, 0.25, 0.75];
const BUDGET = 1.62;
const TUNE_SPEED = 0.32;
const START_TUNES = [0.18, 0.85, 0.24];
const PAIR_COLORS = [0x0e7490, 0xbe185d, 0x6d28d9];
const PAIR_CSS = ['#67e8f9', '#f9a8d4', '#c4b5fd'];
const GOLD = 0xca8a04;
const ROMAN = ['I', 'II', 'III'];
const GAUGE_X = 7.8;
const GAUGE_W = 2.8;
const GAUGE_Y = [LOTUS.y + 1.8, LOTUS.y, LOTUS.y - 1.8];

// Lock II: the hose
const HOSE_Y = 0.3;
const HOSE_A = -5.2;
const HOSE_B = 9.6;
const KNOT_X = 2.2;
const KNOT_HL = 1.3; // half its length along the hose
const KNOT_HALF = 1.1; // the knot covers |angle| < this (the top of the tube)
const R_BIG = 0.05;
const R_TINY = 1.5;
const WALK = 2.8;
const ROLL = 2.2;
const SHRINK_S = 0.85; // seconds to shrink or grow
const KNOT_BIG = 0.75; // how big the knot looks from far away
const BIG_STOP = KNOT_X - KNOT_BIG * 0.66 - 0.5; // big, you can't get past here
const TINY_STOP = KNOT_X - KNOT_HL - 0.4; // tiny, on top, you can't get past here
const BIG_POS = new THREE.Vector3(-2.4, 1.4, 15.5);
const BIG_LOOK = new THREE.Vector3(-2.4, 0.4, 0);

// Lock III: three curled shapes (the life one is NOT in the middle)
type Kind = 'apart' | 'holes' | 'life';
const SHAPES: { kind: Kind; name: string; sub: string; title: string; titleSub: string; css: string; color: number; why: string }[] = [
  {
    kind: 'apart',
    name: 'SHAPE 1',
    sub: 'a plain ring',
    title: 'EVERYTHING FLIES APART',
    titleSub: 'no atoms can ever form',
    css: '#93c5fd',
    color: 0x93c5fd,
    why: 'NOT THIS ONE · IN THIS UNIVERSE EVERYTHING FLIES APART, SO NO ATOMS CAN FORM',
  },
  {
    kind: 'holes',
    name: 'SHAPE 2',
    sub: 'a twisted knot',
    title: 'BLACK HOLES ONLY',
    titleSub: 'everything squeezes together',
    css: '#fdba74',
    color: 0xfb923c,
    why: 'NOT THIS ONE · HERE EVERYTHING SQUEEZES INTO BLACK HOLES, SO NO STARS OR PLANETS',
  },
  {
    kind: 'life',
    name: 'SHAPE 3',
    sub: 'a folded flower',
    title: 'ATOMS, STARS AND PLANETS',
    titleSub: 'a universe where life can grow',
    css: '#86efac',
    color: 0x86efac,
    why: '',
  },
];
const SHAPE_X = [-2.3, 2.3, 6.9];
const SHAPE_Y = -1.0;
const CHOOSE_S = 1.5;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const WHITE = new THREE.Color(0xffffff);

interface Petal {
  pivot: THREE.Group;
  tilt: THREE.Group;
  body: THREE.Mesh;
  outline: THREE.Mesh;
  pair: number;
  side: number;
  angle: number;
}

interface Gauge {
  fill: THREE.Mesh;
  knob: THREE.Mesh;
  frame: THREE.LineSegments;
}

interface Preview {
  root: THREE.Group;
  spin: THREE.Group;
  bubble: THREE.ShaderMaterial;
  pts: THREE.Points | null;
  dirs: Float32Array;
  phase: Float32Array;
  label: THREE.Sprite;
  shape: THREE.Object3D;
  selRing: THREE.Mesh;
  chooseRing: THREE.Mesh;
  lookT: number;
}

/** The quintic Calabi–Yau cross-section (the "bud" of six curled dimensions), as 25 sheets. */
function calabiYau(material: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const n = 5;
  const uSteps = 9;
  const vSteps = 7;
  for (let k1 = 0; k1 < n; k1++) {
    for (let k2 = 0; k2 < n; k2++) {
      const positions: number[] = [];
      const indices: number[] = [];
      for (let iu = 0; iu <= uSteps; iu++) {
        const u = (iu / uSteps) * (Math.PI * 0.5);
        for (let iv = 0; iv <= vSteps; iv++) {
          const v = -0.72 + (iv / vSteps) * 1.44;
          const p = calabiYauPoint(u, v, n, k1, k2, 0.65);
          positions.push(p.x * 2.15, p.y * 2.15, p.z * 2.15);
        }
      }
      const stride = vSteps + 1;
      for (let iu = 0; iu < uSteps; iu++) {
        for (let iv = 0; iv < vSteps; iv++) {
          const a = iu * stride + iv;
          const b = (iu + 1) * stride + iv;
          const c = (iu + 1) * stride + (iv + 1);
          const d = iu * stride + (iv + 1);
          indices.push(a, b, d, b, c, d);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      g.add(new THREE.Mesh(geo, material));
    }
  }
  return g;
}

/** The old Calabi–Yau shader, dimmed: it is additive, and the game's bloom would turn it white. */
function dimCalabiYauMaterial(k: number): THREE.ShaderMaterial {
  const m = createCalabiYauMaterial();
  m.fragmentShader = m.fragmentShader.replace('gl_FragColor = vec4(col * intensity,', `gl_FragColor = vec4(col * intensity * ${k.toFixed(2)},`);
  return m;
}

export class Being10D_Lotus extends BeingStage {
  // Lock I
  private tunes = [...START_TUNES];
  private wasInTune = [false, false, false];
  private sel = 0;
  private opening = false;
  private openT = 0;
  // Lock II
  private u = HOSE_A;
  private theta = 0;
  private tiny = false;
  private s = 0;
  private growAtEnd = false;
  private bumped = false;
  private toastCd = 0;
  // Lock III
  private looked = [false, false, false];
  private shapeSel = 0;
  private chooseT = 0;
  private armed = false;
  private chosen = false;
  private chosenT = 0;
  // Breakout
  private x4 = LOTUS.x - 4.4;
  private breakK = 0;

  private beingAt = new THREE.Vector3(LOTUS.x, LOTUS.y + 3.6, 0.6);
  private tmpV = new THREE.Vector3();
  private tmpC = new THREE.Color();

  private lotusGroup = new THREE.Group();
  private gaugeGroup = new THREE.Group();
  private hoseGroup = new THREE.Group();
  private shapesGroup = new THREE.Group();
  private oceanGroup = new THREE.Group();
  private cyMat!: THREE.ShaderMaterial;
  private bud!: THREE.Group;
  private petals: Petal[] = [];
  private extraPetals: THREE.Mesh[] = [];
  private lotusGlow!: THREE.Sprite;
  private lotusLabel!: THREE.Sprite;
  private gauges: Gauge[] = [];
  private tube!: THREE.Mesh;
  private thinLine!: THREE.Line;
  private hoops: THREE.Mesh[] = [];
  private stripes: THREE.Mesh[] = [];
  private knotShell!: THREE.Mesh;
  private knotDeco!: THREE.Mesh;
  private endRings: THREE.Mesh[] = [];
  private knotLabel!: THREE.Sprite;
  private lineLabel!: THREE.Sprite;
  private startLabel!: THREE.Sprite;
  private endLabel!: THREE.Sprite;
  private endStar!: THREE.Mesh;
  private previews: Preview[] = [];
  private oceanBubbles: { m: THREE.Group; mat: THREE.ShaderMaterial; base: THREE.Vector3; ph: number }[] = [];
  private oceanGlow!: THREE.Sprite;

  constructor() {
    super(10);
  }

  // ───────────── build ─────────────

  protected build(): void {
    // Looking a little left of centre puts the scene to the right of the HUD's left column
    this.camPos.copy(BIG_POS);
    this.camLook.copy(BIG_LOOK);
    this.buildLotus();
    this.buildGauges();
    this.buildHose();
    this.buildShapes();
    this.buildOcean();
    this.root.add(this.lotusGroup, this.gaugeGroup, this.hoseGroup, this.shapesGroup, this.oceanGroup);
  }

  private buildLotus(): void {
    const g = this.lotusGroup;
    g.position.copy(LOTUS);
    this.cyMat = dimCalabiYauMaterial(0.5);
    this.bud = calabiYau(this.cyMat);
    this.bud.scale.setScalar(0.36);
    this.bud.position.z = 0.35;
    g.add(this.bud);
    this.lotusGlow = radiance(0xfde68a, 4, 0.08);
    this.lotusGlow.position.z = -0.4;
    g.add(this.lotusGlow);

    const petalGeo = new THREE.SphereGeometry(1, 18, 12);
    petalGeo.translate(0, 1, 0);
    petalGeo.scale(0.42, PETAL_LEN / 2, 0.12);
    for (let pair = 0; pair < 3; pair++) {
      for (let side = 0; side < 2; side++) {
        const angle = Math.PI / 2 + (pair * Math.PI) / 3 + side * Math.PI;
        const pivot = new THREE.Group();
        pivot.position.set(Math.cos(angle) * PETAL_BASE, Math.sin(angle) * PETAL_BASE, 0);
        pivot.rotation.z = angle - Math.PI / 2;
        const tilt = new THREE.Group();
        const outline = new THREE.Mesh(petalGeo, glowMat(0x0b1020));
        outline.position.z = -0.05;
        const body = new THREE.Mesh(petalGeo, glowMat(PAIR_COLORS[pair]));
        tilt.add(outline, body);
        pivot.add(tilt);
        g.add(pivot);
        this.petals.push({ pivot, tilt, body, outline, pair, side, angle });
      }
    }
    // The second ring of petals, only seen once the lotus opens
    for (let k = 0; k < 6; k++) {
      const a = Math.PI / 2 + Math.PI / 6 + (k * Math.PI) / 3;
      const m = new THREE.Mesh(petalGeo, glowMat(0x9d174d));
      m.position.set(Math.cos(a) * 0.6, Math.sin(a) * 0.6, -0.25);
      m.rotation.z = a - Math.PI / 2;
      m.visible = false;
      g.add(m);
      this.extraPetals.push(m);
    }
    this.lotusLabel = textSprite('THE LOTUS BUD', '#fde68a', 2.6, 'six tiny curled-up dimensions');
    this.lotusLabel.position.set(-4.3, 2.9, 0);
    g.add(this.lotusLabel);
  }

  private buildGauges(): void {
    for (let i = 0; i < 3; i++) {
      const gg = new THREE.Group();
      gg.position.set(GAUGE_X, GAUGE_Y[i], 0.2);
      const back = new THREE.Mesh(new THREE.BoxGeometry(GAUGE_W, 0.34, 0.04), glowMat(0x1e293b));
      const fillGeo = new THREE.BoxGeometry(1, 0.24, 0.06);
      fillGeo.translate(0.5, 0, 0);
      const fill = new THREE.Mesh(fillGeo, glowMat(PAIR_COLORS[i]));
      fill.position.set(-GAUGE_W / 2, 0, 0.03);
      const knob = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 0.08), glowMat(0xffffff));
      knob.position.z = 0.05;
      const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(GAUGE_W + 0.5, 1.4, 0.01)), new THREE.LineBasicMaterial({ color: 0xffffff }));
      frame.position.y = 0.2;
      const label = textSprite(`PAIR ${ROMAN[i]}`, PAIR_CSS[i], 2.7);
      label.position.set(-GAUGE_W / 2 + 1.2, 0.66, 0);
      gg.add(back, fill, knob, frame, label);
      if (i === 0) {
        const note = textSprite('PROBE ENERGY ▼', '#fcd34d', 2.6);
        note.position.set(-GAUGE_W / 2 + 1.4, 1.4, 0);
        gg.add(note);
      }
      this.gaugeGroup.add(gg);
      this.gauges.push({ fill, knob, frame });
    }
  }

  private buildHose(): void {
    const g = this.hoseGroup;
    const len = HOSE_B - HOSE_A;
    const cx = (HOSE_A + HOSE_B) / 2;
    const tubeGeo = new THREE.CylinderGeometry(1, 1, len, 48, 1, true);
    tubeGeo.rotateZ(Math.PI / 2);
    this.tube = new THREE.Mesh(
      tubeGeo,
      new THREE.MeshStandardMaterial({ color: 0x0369a1, emissive: 0x0c4a6e, emissiveIntensity: 0.7, roughness: 0.5, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })
    );
    this.tube.position.set(cx, HOSE_Y, 0);
    // From far away: just a thin bright line
    this.thinLine = this.line([new THREE.Vector3(HOSE_A, HOSE_Y, 0), new THREE.Vector3(HOSE_B, HOSE_Y, 0)], 0x7dd3fc, 0.99);
    this.root.remove(this.thinLine);
    g.add(this.tube, this.thinLine);
    // Up close: hoops round the tube and stripes along it, so "around" and "along" are easy to see
    const hoopGeo = new THREE.TorusGeometry(1, 0.025, 6, 48);
    const hoopMat = glowMat(0x7dd3fc, 0.6);
    for (let x = HOSE_A + 0.6; x < HOSE_B - 0.3; x += 1.1) {
      const h = new THREE.Mesh(hoopGeo, hoopMat);
      h.rotation.y = Math.PI / 2;
      h.position.set(x, HOSE_Y, 0);
      g.add(h);
      this.hoops.push(h);
    }
    const stripeGeo = new THREE.BoxGeometry(len, 0.035, 0.035);
    const stripeMat = glowMat(0xbae6fd, 0.5);
    for (let k = 0; k < 6; k++) {
      const m = new THREE.Mesh(stripeGeo, stripeMat);
      m.userData.a = (k * Math.PI) / 3 + Math.PI / 6;
      g.add(m);
      this.stripes.push(m);
    }
    // End rings (in the YZ plane, round the tube)
    for (const x of [HOSE_A, HOSE_B]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 8, 48), glowMat(x === HOSE_B ? 0x34d399 : 0xe0f2fe));
      ring.rotation.y = Math.PI / 2;
      ring.position.set(x, HOSE_Y, 0);
      g.add(ring);
      this.endRings.push(ring);
    }
    // The knot: a thick lump that covers the TOP of the tube (|angle| < KNOT_HALF) around the middle
    const sh = new THREE.Shape();
    const steps = 20;
    for (let i = 0; i <= steps; i++) {
      const a = -KNOT_HALF + (2 * KNOT_HALF * i) / steps;
      const p = [Math.sin(a) * 1.45, Math.cos(a) * 1.45] as const;
      if (i === 0) sh.moveTo(p[0], p[1]);
      else sh.lineTo(p[0], p[1]);
    }
    for (let i = steps; i >= 0; i--) {
      const a = -KNOT_HALF + (2 * KNOT_HALF * i) / steps;
      sh.lineTo(Math.sin(a) * 1.02, Math.cos(a) * 1.02);
    }
    const shellGeo = new THREE.ExtrudeGeometry(sh, { depth: 2 * KNOT_HL, bevelEnabled: false });
    shellGeo.rotateY(-Math.PI / 2); // shape x → world z, depth → world −x
    shellGeo.translate(KNOT_HL, 0, 0);
    this.knotShell = new THREE.Mesh(shellGeo, new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xc2410c, emissiveIntensity: 1.0, roughness: 0.6 }));
    this.knotShell.position.set(KNOT_X, HOSE_Y, 0);
    this.knotDeco = new THREE.Mesh(
      new THREE.TorusKnotGeometry(0.5, 0.16, 90, 10, 2, 3),
      new THREE.MeshStandardMaterial({ color: 0xfb7185, emissive: 0xbe123c, emissiveIntensity: 0.9, roughness: 0.5 })
    );
    g.add(this.knotShell, this.knotDeco);
    this.knotLabel = textSprite('THE KNOT', '#fdba74', 2.6, 'it sits on top');
    this.lineLabel = textSprite('A THIN LINE?', '#bae6fd', 2.8);
    this.lineLabel.position.set(-2.2, HOSE_Y + 1.1, 0);
    this.startLabel = textSprite('START', '#e0f2fe', 2.0);
    this.endLabel = textSprite('FAR END', '#6ee7b7', 2.4);
    this.endStar = this.goalStar();
    this.root.remove(this.endStar);
    g.add(this.knotLabel, this.lineLabel, this.startLabel, this.endLabel, this.endStar);
  }

  private buildShapes(): void {
    SHAPES.forEach((spec, i) => {
      const x = SHAPE_X[i];
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.85, 1.0, 20), mat(0x475569, { emissive: 0x1e293b, emissiveIntensity: 0.6 }));
      ped.position.set(x, SHAPE_Y - 1.25, 0);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.74, 0.74, 0.06, 24), glowMat(0xc4b5fd, 0.85));
      cap.position.set(x, SHAPE_Y - 0.72, 0);
      this.shapesGroup.add(ped, cap);
      let shape: THREE.Object3D;
      if (spec.kind === 'apart') shape = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.2, 16, 40), mat(0x60a5fa, { emissive: 0x1d4ed8, emissiveIntensity: 0.7 }));
      else if (spec.kind === 'holes') shape = new THREE.Mesh(new THREE.TorusKnotGeometry(0.42, 0.13, 110, 12, 2, 3), mat(0xfb923c, { emissive: 0xc2410c, emissiveIntensity: 0.7 }));
      else {
        shape = calabiYau(new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x15803d, emissiveIntensity: 0.8, roughness: 0.5, side: THREE.DoubleSide }));
        shape.scale.setScalar(0.27);
      }
      shape.position.set(x, SHAPE_Y, 0);
      this.shapesGroup.add(shape);
      const name = textSprite(spec.name, '#e9d5ff', 2.5, spec.sub);
      name.position.set(x, SHAPE_Y - 2.3, 0.2);
      this.shapesGroup.add(name);
      const selRing = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.05, 8, 48), glowMat(0xffffff));
      selRing.rotation.x = Math.PI / 2;
      selRing.position.set(x, SHAPE_Y - 0.66, 0);
      const chooseRing = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.09, 8, 48), glowMat(0x34d399, 0.9));
      chooseRing.position.set(x, SHAPE_Y, 0.1);
      this.shapesGroup.add(selRing, chooseRing);

      // The little universe it makes (shown once you look into it)
      const root = new THREE.Group();
      root.position.set(x, SHAPE_Y + 2.45, 0);
      const bubble = bubbleMaterial(spec.color, 1.2);
      root.add(new THREE.Mesh(new THREE.SphereGeometry(1.15, 28, 20), bubble));
      const spin = new THREE.Group();
      root.add(spin);
      let pts: THREE.Points | null = null;
      const count = 44;
      const dirs = new Float32Array(count * 3);
      const phase = new Float32Array(count);
      if (spec.kind === 'life') {
        spin.add(miniGalaxy(0.85, 110, 0xfff1c2));
        const sun = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), glowMat(0xfde047));
        const planet = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), glowMat(0x38bdf8));
        planet.position.set(0.36, 0, 0);
        const orbit = new THREE.Group();
        orbit.add(planet);
        orbit.name = 'orbit';
        sun.position.set(0, 0.15, 0.3);
        orbit.position.copy(sun.position);
        spin.add(sun, orbit);
      } else {
        for (let k = 0; k < count; k++) {
          const z = Math.random() * 2 - 1;
          const th = Math.random() * Math.PI * 2;
          const r = Math.sqrt(1 - z * z);
          dirs.set([r * Math.cos(th), z, r * Math.sin(th)], k * 3);
          phase[k] = Math.random();
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
        pts = new THREE.Points(
          geo,
          new THREE.PointsMaterial({ color: spec.kind === 'apart' ? 0xbfdbfe : 0xfed7aa, size: 0.09, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending })
        );
        pts.frustumCulled = false;
        spin.add(pts);
        if (spec.kind === 'holes') {
          for (const [hx, hy, hz] of [
            [0, 0, 0],
            [-0.5, 0.35, 0.1],
            [0.45, -0.4, 0.15],
          ]) {
            const hole = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), new THREE.MeshBasicMaterial({ color: 0x000000 }));
            hole.position.set(hx, hy, hz);
            const disc = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 6, 28), glowMat(0xf97316));
            disc.position.copy(hole.position);
            disc.rotation.x = 1.2;
            spin.add(hole, disc);
          }
        }
      }
      const label = textSprite(spec.title, spec.css, 3.6, spec.titleSub);
      label.position.set(x, SHAPE_Y + 4.35, 0);
      root.visible = false;
      label.visible = false;
      this.shapesGroup.add(root, label);
      this.previews.push({ root, spin, bubble, pts, dirs, phase, label, shape, selRing, chooseRing, lookT: 0 });
    });
  }

  private buildOcean(): void {
    const g = this.oceanGroup;
    this.oceanGlow = radiance(0x93c5fd, 18, 0.28);
    this.oceanGlow.position.set(LOTUS.x, LOTUS.y, -7);
    g.add(this.oceanGlow);
    const spots: [number, number, number, number, number][] = [
      [-4.5, 3.6, -7, 0.9, 0x9ad7ff],
      [6.8, 4.0, -8, 1.2, 0xf9a8d4],
      [9.5, -1.6, -6, 0.8, 0xa7f3d0],
      [-2.6, -3.2, -9, 1.0, 0xfde68a],
      [4.6, -3.6, -10, 1.4, 0xc4b5fd],
      [10.5, 3.0, -12, 1.0, 0x9ad7ff],
      [-6.5, -0.5, -11, 1.1, 0xfbcfe8],
    ];
    for (const [x, y, z, r, c] of spots) {
      const bm = bubbleMaterial(c, 1.1);
      const b = new THREE.Group();
      b.add(new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), bm));
      b.add(miniGalaxy(r * 0.7, 60, 0xfff1c2));
      b.position.set(x, y, z);
      g.add(b);
      this.oceanBubbles.push({ m: b, mat: bm, base: new THREE.Vector3(x, y, z), ph: x * 0.7 });
    }
    const label = textSprite('THE OCEAN BEYOND', '#bae6fd', 2.6, 'whole universes, floating like bubbles');
    label.position.set(LOTUS.x + 5.6, LOTUS.y + 3.4, 0);
    g.add(label);
  }

  // ───────────── locks ─────────────

  protected onLockStart(lock: number): void {
    if (lock === 0) {
      this.sel = 0;
    } else if (lock === 1) {
      this.ctx.grantPower('curl');
      this.openT = 1;
      this.u = HOSE_A;
      this.theta = 0;
      this.tiny = false;
      this.s = 0;
      this.growAtEnd = false;
    } else if (lock === 2) {
      this.tiny = false;
      this.s = 0;
      this.shapeSel = 0;
      this.chooseT = 0;
      this.armed = false;
    } else if (lock === 3) {
      this.openT = 1;
      this.x4 = LOTUS.x - 4.4;
    }
  }

  protected resetLockState(): void {
    const lock = this.lockIndex;
    if (lock === 0) {
      if (this.opening) return;
      this.tunes = [...START_TUNES];
      this.sel = 0;
    } else if (lock === 1) {
      this.u = HOSE_A;
      this.theta = 0;
      this.tiny = false;
      this.s = 0;
      this.growAtEnd = false;
    } else if (lock === 2) {
      if (this.chosen) return;
      this.looked = [false, false, false];
      this.previews.forEach((p) => (p.lookT = 0));
      this.shapeSel = 0;
      this.chooseT = 0;
      this.armed = false;
    } else {
      this.x4 = LOTUS.x - 4.4;
    }
  }

  protected focus(): THREE.Vector3 {
    return this.beingAt.clone();
  }

  usablePowers(): PowerId[] {
    return this.lockIndex >= 1 ? ['curl'] : [];
  }

  protected hints(): string[] {
    return [
      'Each pair of curls is too small to see until its probe has enough energy (a short enough wave). A / D choose a pair; hold E for more energy, Q for less. Smaller curls need more. The three probes share one budget that is only just enough: if a pair shows, try a little less to see if it still does.',
      'Press Z to shrink: the thin line becomes a wide tube. The knot only covers the TOP of the tube, so hold D (or A) to walk around to the side, then hold W to walk along, past the knot, to the far end. Press Z there to grow back.',
      'Press A or D to choose a shape and SPACE to look inside it. Look into all three. The one that makes ATOMS, STARS AND PLANETS is the right one: hold SPACE on it.',
      'Hold D to go to the open lotus, then hold SPACE.',
    ];
  }

  protected tick(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const lock = this.lockIndex;
    this.toastCd = Math.max(0, this.toastCd - dt);
    this.lotusGroup.visible = lock === 0 || lock === 3;
    this.gaugeGroup.visible = lock === 0;
    this.hoseGroup.visible = lock === 1;
    this.shapesGroup.visible = lock === 2;
    this.oceanGroup.visible = lock === 3;
    this.focusGlow = 0.5;

    let r: Partial<ChamberUpdateResult>;
    if (lock === 0) r = this.tickPetals(dt, t, input);
    else if (lock === 1) r = this.tickHose(dt, t, input);
    else if (lock === 2) r = this.tickShapes(dt, t, input);
    else r = this.tickBreakout(dt, t, input);
    if (lock !== 1) {
      this.camPos.lerp(BIG_POS, Math.min(1, dt * 3));
      this.camLook.lerp(BIG_LOOK, Math.min(1, dt * 3));
    }
    if (this.lotusGroup.visible) this.updateLotus(t);
    return r;
  }

  // Lock I · the six curled petals
  private tickPetals(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    if (!this.opening) {
      if (this.pressed(input, 'KeyD') || this.pressed(input, 'ArrowRight')) {
        this.sel = (this.sel + 1) % 3;
        this.ctx.audio.playPulse(330 + this.sel * 90, 0.14);
      }
      if (this.pressed(input, 'KeyA') || this.pressed(input, 'ArrowLeft')) {
        this.sel = (this.sel + 2) % 3;
        this.ctx.audio.playPulse(330 + this.sel * 90, 0.14);
      }
      const tune = this.axis(input, ['KeyQ'], ['KeyE']) + input.wheelDelta * 0.25;
      if (tune !== 0) {
        this.tunes[this.sel] = clamp01(this.tunes[this.sel] + tune * TUNE_SPEED * dt);
        this.focusGlow = 0.8;
      }
    }
    const used = this.tunes[0] + this.tunes[1] + this.tunes[2];
    const over = used > BUDGET;
    const inTune = this.tunes.map((v, i) => v >= NEED[i] && !over);
    inTune.forEach((ok, i) => {
      if (ok && !this.wasInTune[i] && !this.opening) this.ctx.audio.playPulse(523 + i * 131, 0.2, 'triangle');
      this.wasInTune[i] = ok;
    });
    const nGold = inTune.filter(Boolean).length;
    if (nGold === 3 && !this.opening) {
      this.opening = true;
      this.ctx.audio.playTwoTones(523.25, 784, 1.4, 0.18);
      this.ctx.notifyCenterToast('ALL THREE CURLS SEEN, ON ONE BUDGET · THE LOTUS OPENS!', 2.2);
    }
    if (this.opening) {
      this.openT = Math.min(1, this.openT + dt / 1.8);
      if (this.openT >= 1) this.solve(0);
    }

    // Gauges
    this.gauges.forEach((gg, i) => {
      const v = this.tunes[i];
      gg.fill.scale.x = Math.max(0.02, v * GAUGE_W);
      (gg.fill.material as THREE.MeshBasicMaterial).color.setHex(inTune[i] ? GOLD : PAIR_COLORS[i]);
      gg.knob.position.x = -GAUGE_W / 2 + v * GAUGE_W;
      gg.frame.visible = i === this.sel && !this.opening;
    });

    // The being floats just beyond the chosen pair's first petal
    const a = Math.PI / 2 + (this.sel * Math.PI) / 3;
    const reach = PETAL_BASE + PETAL_LEN * (0.6 + this.tunes[this.sel] * 0.75) * 0.75 + 0.75;
    this.tmpV.set(LOTUS.x + Math.cos(a) * reach, LOTUS.y + Math.sin(a) * reach, 0.9);
    this.beingAt.lerp(this.tmpV, Math.min(1, dt * 6));

    const v = this.tunes[this.sel];
    const name = `PAIR ${ROMAN[this.sel]}`;
    const metric =
      `CURLS SEEN: ${nGold} / 3 · ENERGY ${used.toFixed(2)} OF ${BUDGET}${over ? ' · OVER BUDGET!' : ''}\n` +
      this.tunes.map((x, i) => `${i === this.sel ? '▶' : ' '} ${ROMAN[i]}: ${x.toFixed(2)}${inTune[i] ? ' ✓' : ''}`).join('   ');
    const prompt = this.opening
      ? 'THE LOTUS IS OPENING…'
      : over
        ? `OVER BUDGET (${used.toFixed(2)} OF ${BUDGET}): EVERY PROBE GOES DARK · TAKE ENERGY FROM SOMEWHERE (Q)`
        : inTune[this.sel]
          ? `${name} IS SEEN! · COULD IT BE SEEN WITH LESS? (Q) · A / D FOR ANOTHER PAIR`
          : `${name}: ITS WAVE IS STILL TOO LONG TO SEE IT · HOLD E FOR MORE ENERGY`;
    return { metricText: metric, centerPrompt: prompt, warpPulse: this.opening ? smooth(this.openT) * 0.25 : 0, strainLevel: 0.1 + (nGold / 3) * 0.1 };
  }

  private updateLotus(t: number): void {
    const lock = this.lockIndex;
    const open = smooth(this.openT);
    this.cyMat.uniforms.uTime.value = t;
    let harmony = 0;
    const budgetOk = this.tunes[0] + this.tunes[1] + this.tunes[2] <= BUDGET;
    this.tunes.forEach((v, i) => (harmony += v >= NEED[i] && budgetOk ? 1 / 3 : 0));
    if (lock === 3 || this.opening) harmony = 1;
    this.cyMat.uniforms.uHarmony.value = harmony;
    this.bud.rotation.y = t * 0.32;
    this.bud.rotation.x = Math.sin(t * 0.25) * 0.35;
    const bloom = 1 + this.breakK * 0.25;
    this.lotusGroup.scale.setScalar(bloom);
    for (const p of this.petals) {
      const v = this.tunes[p.pair];
      const seen = v >= NEED[p.pair] && budgetOk;
      const err = seen ? 0 : NEED[p.pair] - v;
      const gold = seen || this.opening || lock === 3;
      const selected = lock === 0 && p.pair === this.sel && !this.opening;
      // unseen, a curl is just a speck; seen, it opens out (smaller curls make smaller petals)
      const len = lerp(gold ? 1.5 - NEED[p.pair] * 0.8 : 0.12, 1.3, open);
      const wide = selected ? 1.08 + Math.sin(t * 6) * 0.06 : 1;
      p.body.scale.set(wide, len, 1);
      p.outline.scale.set(wide * 1.16, len * 1.05 + 0.03, 1);
      const wob = gold ? 0 : Math.sin(t * (7 + p.pair * 1.7) + p.side * 1.3) * Math.min(0.3, err * 0.8);
      p.pivot.rotation.z = p.angle - Math.PI / 2 + wob;
      p.tilt.rotation.x = lerp(0.5, 0.05, open);
      const bm = p.body.material as THREE.MeshBasicMaterial;
      this.tmpC.setHex(gold ? GOLD : PAIR_COLORS[p.pair]);
      if (selected) this.tmpC.lerp(WHITE, 0.12);
      bm.color.copy(this.tmpC);
      (p.outline.material as THREE.MeshBasicMaterial).color.setHex(selected ? 0xffffff : gold ? 0x78350f : 0x0b1020);
    }
    for (const m of this.extraPetals) {
      m.visible = open > 0.02;
      m.scale.setScalar(Math.max(0.01, open * 1.1));
    }
    this.lotusGlow.scale.setScalar(4 + open * 2.5 + this.breakK * 3);
    (this.lotusGlow.material as THREE.SpriteMaterial).opacity = 0.04 + harmony * 0.08 + open * 0.1 + this.breakK * 0.22;
    this.lotusLabel.visible = lock === 0;
  }

  // Lock II · walk around the hose
  private tickHose(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const inKnotX = (x: number) => x > KNOT_X - KNOT_HL - 0.3 && x < KNOT_X + KNOT_HL + 0.3;
    const onKnotSide = (a: number) => Math.abs(wrap(a)) < KNOT_HALF + 0.22;
    const atStart = this.u <= HOSE_A + 0.7;
    const atFar = this.u >= HOSE_B - 0.7;

    // Z: shrink (anywhere on the line) or grow back (only at an end of the tube)
    if (this.pressed(input, 'KeyZ') && (this.s <= 0.001 || this.s >= 0.999)) {
      if (!this.tiny) {
        this.tiny = true;
        this.theta = 0;
        this.u = Math.min(this.u, TINY_STOP);
        this.ctx.audio.playPulse(880, 0.16, 'sine');
      } else if (atFar || atStart) {
        this.tiny = false;
        this.growAtEnd = atFar;
        this.ctx.audio.playPulse(330, 0.16, 'sine');
      } else {
        this.ctx.audio.playErrorThud();
        this.ctx.notifyCenterToast('GROW BACK AT AN END OF THE TUBE', 2);
      }
    }
    this.s = clamp01(this.s + (this.tiny ? 1 : -1) * (dt / SHRINK_S));
    const k = smooth(this.s);
    const R = lerp(R_BIG, R_TINY, k);
    const along = this.axis(input, ['KeyS', 'ArrowDown'], ['KeyW', 'ArrowUp']);
    const around = this.axis(input, ['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);
    this.bumped = false;

    if (this.s <= 0.001) {
      // Big: the line is too thin to walk around, and the knot blocks it
      if (this.growAtEnd) {
        this.growAtEnd = false;
        this.solve(1);
        return { centerPrompt: 'YOU WALKED AROUND A HIDDEN DIRECTION!' };
      }
      const want = this.u + along * WALK * dt;
      if (along > 0 && want > BIG_STOP) this.bumped = true;
      this.u = Math.max(HOSE_A, Math.min(BIG_STOP, want));
    } else if (this.s >= 0.999) {
      // Tiny: the line is a wide tube; walk around it and along it
      const nextTheta = this.theta + around * ROLL * dt;
      if (!(inKnotX(this.u) && onKnotSide(nextTheta))) this.theta = wrap(nextTheta);
      const nextU = Math.max(HOSE_A, Math.min(HOSE_B, this.u + along * WALK * dt));
      if (onKnotSide(this.theta) && inKnotX(nextU) && !inKnotX(this.u)) this.bumped = true;
      else this.u = nextU;
      if (along !== 0 || around !== 0) this.focusGlow = 0.75;
    }
    if (this.bumped && this.toastCd <= 0) {
      this.toastCd = 2.4;
      this.ctx.audio.playErrorThud();
      this.ctx.notifyCenterToast(this.tiny ? 'THE KNOT COVERS THE TOP · WALK AROUND THE TUBE (A / D)' : 'THE KNOT BLOCKS THE THIN LINE · PRESS Z TO SHRINK', 2.2);
    }

    // Draw the hose at the size it looks to you
    this.tube.scale.set(1, R, R);
    (this.thinLine.material as THREE.LineBasicMaterial).opacity = 1 - k;
    this.thinLine.visible = k < 0.95;
    const close = k > 0.3;
    for (const h of this.hoops) {
      h.visible = close;
      h.scale.setScalar(R * 1.01);
    }
    for (const m of this.stripes) {
      m.visible = close;
      const a = m.userData.a as number;
      m.position.set((HOSE_A + HOSE_B) / 2, HOSE_Y + R * 1.01 * Math.cos(a), R * 1.01 * Math.sin(a));
    }
    this.knotShell.scale.set(1, R, R);
    this.knotShell.visible = close;
    this.knotDeco.position.set(KNOT_X, HOSE_Y + lerp(0.42, R_TINY * 1.45 + 0.5, k), 0);
    this.knotDeco.scale.setScalar(lerp(KNOT_BIG, 1.0, k));
    this.knotDeco.rotation.set(t * 0.3, t * 0.6, 0);
    for (const ring of this.endRings) ring.scale.setScalar(Math.max(R * 1.04, 0.12));
    this.knotLabel.position.set(KNOT_X, HOSE_Y + lerp(1.35, R_TINY * 1.45 + 1.75, k), 0);
    this.lineLabel.visible = k < 0.5;
    this.startLabel.position.set(HOSE_A, HOSE_Y - lerp(0.65, R_TINY + 0.75, k), 0);
    this.endLabel.position.set(HOSE_B, HOSE_Y - lerp(0.7, R_TINY + 0.8, k), 0);
    this.endStar.position.set(HOSE_B + lerp(0.6, 0, k), HOSE_Y + lerp(0.75, 0, k), 0);
    this.endStar.rotation.y = t * 2;

    // You: on top of the thin line when big, on the tube's surface when tiny
    const rr = R + 0.32;
    const ang = this.theta * k;
    this.tmpV.set(this.u, HOSE_Y + rr * Math.cos(ang), rr * Math.sin(ang));
    this.beingAt.lerp(this.tmpV, Math.min(1, dt * 12));

    // The camera comes in close while you are tiny
    const tinyLook = this.tmpV.set(this.u + 0.2, HOSE_Y + 0.4, 0);
    this.camLook.lerpVectors(BIG_LOOK, tinyLook, k);
    this.camPos.set(BIG_POS.x + (tinyLook.x - BIG_POS.x) * k, lerp(BIG_POS.y, tinyLook.y + 3.6, k), lerp(BIG_POS.z, 11.5, k));

    const deg = Math.round(((wrap(this.theta) * 180) / Math.PI + 360) % 360);
    const pct = Math.round(((this.u - HOSE_A) / (HOSE_B - HOSE_A)) * 100);
    const metric = this.tiny
      ? `SIZE: TINY · the thin line is really a wide tube\nALONG THE TUBE: ${pct}%   AROUND IT: ${deg}°${onKnotSide(this.theta) ? ' (on top, where the knot is)' : ''}`
      : `SIZE: BIG · the line looks thin, too thin to walk around\nALONG THE LINE: ${pct}%`;
    let prompt: string;
    if (this.s > 0.001 && this.s < 0.999) prompt = this.tiny ? 'SHRINKING…' : 'GROWING BACK…';
    else if (!this.tiny) prompt = this.u >= BIG_STOP - 0.3 ? 'THE KNOT BLOCKS THE THIN LINE · PRESS Z TO SHRINK' : 'PRESS Z TO SHRINK · THE THIN LINE WILL BECOME A WIDE TUBE';
    else if (atFar) prompt = 'YOU GOT PAST THE KNOT! · PRESS Z TO GROW BACK';
    else if (this.u > KNOT_X + KNOT_HL + 0.3) prompt = 'PAST THE KNOT · KEEP WALKING ALONG (W) TO THE FAR END';
    else if (inKnotX(this.u)) prompt = 'GOING PAST THE KNOT · KEEP WALKING ALONG (W)';
    else if (onKnotSide(this.theta)) prompt = 'YOU ARE TINY! · WALK AROUND THE TUBE (A / D), AWAY FROM THE KNOT ON TOP';
    else prompt = 'NOW WALK ALONG THE TUBE (W) · PAST THE KNOT';
    return { metricText: metric, centerPrompt: prompt, activePowers: this.tiny || this.s > 0 ? ['curl'] : [], strainLevel: 0.12 + k * 0.15 };
  }

  // Lock III · the shape decides the laws
  private tickShapes(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    if (!this.chosen) {
      let moved = 0;
      if (this.pressed(input, 'KeyD') || this.pressed(input, 'ArrowRight')) moved = 1;
      if (this.pressed(input, 'KeyA') || this.pressed(input, 'ArrowLeft')) moved = -1;
      if (moved !== 0) {
        const next = Math.max(0, Math.min(2, this.shapeSel + moved));
        if (next !== this.shapeSel) {
          this.shapeSel = next;
          this.ctx.audio.playPulse(392 + next * 98, 0.14);
        }
        this.armed = false;
        this.chooseT = 0;
      }
      if (this.pressed(input, 'Space')) {
        if (!this.looked[this.shapeSel]) {
          this.looked[this.shapeSel] = true;
          this.armed = false;
          this.ctx.audio.playPulse(659, 0.18, 'triangle');
        } else this.armed = true;
      }
      if (this.armed && this.held(input, 'Space')) {
        this.chooseT += dt;
        this.focusGlow = 0.85;
        if (this.chooseT >= CHOOSE_S) {
          const spec = SHAPES[this.shapeSel];
          if (spec.kind === 'life') {
            this.chosen = true;
            this.ctx.audio.playTwoTones(523.25, 659.25, 1.2, 0.18);
          } else {
            this.ctx.audio.playErrorThud();
            this.ctx.notifyCenterToast(spec.why, 3.2);
          }
          this.armed = false;
          this.chooseT = 0;
        }
      } else {
        this.armed = this.armed && this.held(input, 'Space');
        this.chooseT = Math.max(0, this.chooseT - dt * 3);
      }
    }
    if (this.chosen) {
      this.chosenT += dt;
      if (this.chosenT > 1.6) this.solve(2);
    }

    const lifeIdx = SHAPES.findIndex((s) => s.kind === 'life');
    this.previews.forEach((p, i) => {
      const kind = SHAPES[i].kind;
      if (this.looked[i]) p.lookT = Math.min(1, p.lookT + dt * 2.2);
      p.root.visible = p.lookT > 0.01;
      p.label.visible = p.lookT > 0.6;
      const grow = i === lifeIdx && this.chosen ? 1 + Math.min(1, this.chosenT) * 0.35 : 1;
      p.root.scale.setScalar(Math.max(0.01, smooth(p.lookT)) * grow);
      const sel = i === this.shapeSel && !this.chosen;
      p.selRing.visible = sel;
      p.shape.rotation.set(Math.sin(t * 0.5 + i) * 0.4, t * (0.5 + i * 0.12), 0);
      p.shape.scale.setScalar((kind === 'life' ? 0.27 : 1) * (sel ? 1.12 : 1));
      const ck = i === this.shapeSel ? this.chooseT / CHOOSE_S : 0;
      p.chooseRing.visible = ck > 0.01 || (i === lifeIdx && this.chosen);
      p.chooseRing.scale.setScalar(this.chosen && i === lifeIdx ? 1.15 : 0.4 + ck * 0.6);
      p.bubble.uniforms.uTime.value = t;
      if (!p.root.visible) return;
      p.spin.rotation.y = t * 0.35;
      if (p.pts) {
        const a = p.pts.geometry.getAttribute('position') as THREE.BufferAttribute;
        const n = p.phase.length;
        for (let q = 0; q < n; q++) {
          const f = (t * (kind === 'apart' ? 0.45 : 0.32) + p.phase[q]) % 1;
          const rad = kind === 'apart' ? 0.08 + f * 1.0 : 1.0 - f * 0.95;
          const sw = kind === 'holes' ? f * 5 : 0;
          const dx = p.dirs[q * 3];
          const dz = p.dirs[q * 3 + 2];
          a.setXYZ(q, (dx * Math.cos(sw) - dz * Math.sin(sw)) * rad, p.dirs[q * 3 + 1] * rad, (dx * Math.sin(sw) + dz * Math.cos(sw)) * rad);
        }
        a.needsUpdate = true;
      } else {
        const orbit = p.spin.getObjectByName('orbit');
        if (orbit) orbit.rotation.y = t * 1.6;
      }
    });

    this.tmpV.set(SHAPE_X[this.shapeSel] - 1.75, SHAPE_Y + 0.2, 0.9);
    this.beingAt.lerp(this.tmpV, Math.min(1, dt * 6));

    const nLooked = this.looked.filter(Boolean).length;
    const spec = SHAPES[this.shapeSel];
    const metric = `SHAPES LOOKED INTO: ${nLooked} / 3\n${spec.name} (${spec.sub}): ${this.looked[this.shapeSel] ? `${spec.title.toLowerCase()} · ${spec.titleSub}` : 'not looked into yet'}`;
    let prompt: string;
    if (this.chosen) prompt = 'ATOMS, STARS AND PLANETS · A UNIVERSE WHERE LIFE CAN GROW!';
    else if (this.chooseT > 0.02) prompt = `CHOOSING ${spec.name}… ${Math.round((this.chooseT / CHOOSE_S) * 100)}%`;
    else if (!this.looked[this.shapeSel]) prompt = `SPACE · LOOK INTO ${spec.name}`;
    else if (nLooked < 3) prompt = 'A / D · LOOK INTO THE OTHER SHAPES TOO';
    else prompt = 'WHICH SHAPE MAKES ATOMS AND STARS? · HOLD SPACE ON IT';
    return { metricText: metric, centerPrompt: prompt, strainLevel: 0.1 + (this.chooseT / CHOOSE_S) * 0.15 };
  }

  // Breakout · the ocean beyond
  private tickBreakout(dt: number, t: number, input: InputState): Partial<ChamberUpdateResult> {
    const mv = this.axis(input, ['KeyA', 'ArrowLeft'], ['KeyD', 'ArrowRight']);
    this.x4 = Math.max(LOTUS.x - 6, Math.min(LOTUS.x, this.x4 + mv * 3.6 * dt));
    if (mv !== 0) this.focusGlow = 0.75;
    const near = Math.abs(this.x4 - LOTUS.x) < 1.6;
    const k = this.holdToSolve(dt, input, near, 2.5, 3);
    this.breakK = k;
    this.tmpV.set(this.x4, LOTUS.y + (near ? 0.1 : -0.4), 1.6);
    this.beingAt.lerp(this.tmpV, Math.min(1, dt * 6));
    for (const b of this.oceanBubbles) {
      b.mat.uniforms.uTime.value = t;
      b.m.position.set(b.base.x, b.base.y + Math.sin(t * 0.5 + b.ph) * 0.35, b.base.z);
      b.m.rotation.y = t * 0.2;
    }
    (this.oceanGlow.material as THREE.SpriteMaterial).opacity = 0.2 + k * 0.2;
    const prompt = near ? (k > 0 ? `STEPPING OUT INTO THE OCEAN… ${Math.round(k * 100)}%` : 'HOLD SPACE · STEP OUT INTO THE OCEAN BEYOND') : 'GO TO THE OPEN LOTUS (D)';
    return {
      metricText: `THE LOTUS IS OPEN · beyond it, an ocean of universes\n${near ? 'YOU ARE AT THE LOTUS' : 'THE LOTUS IS TO YOUR RIGHT'}`,
      centerPrompt: prompt,
      warpPulse: k * 0.45,
      strainLevel: 0.1 + k * 0.3,
    };
  }

  protected stageShared(): SharedField[] {
    const tuneField = (i: number): SharedField => ({
      key: `tune${i}`,
      kind: 'any',
      get: () => this.tunes[i],
      set: (v) => (this.tunes[i] = clamp01(Number(v))),
    });
    return [
      tuneField(0),
      tuneField(1),
      tuneField(2),
      {
        key: 'looked',
        kind: 'max',
        get: () => [...this.looked],
        set: (v) => (v as boolean[]).forEach((b, i) => i < 3 && (this.looked[i] = this.looked[i] || Boolean(b))),
      },
      { key: 'chosen', kind: 'max', get: () => this.chosen, set: (v) => (this.chosen = this.chosen || Boolean(v)) },
    ];
  }
}
