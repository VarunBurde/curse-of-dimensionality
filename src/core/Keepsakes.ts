import { Vector3, Euler } from 'three';
import type { StorageLike } from './ProgressStore';

/** Strokes on Tārā's paper, in units of 1/100 of the projection radius.
 * Each vertex is lifted a different distance off the paper when the puzzle opens. */
interface Keepsake {
  name: string;
  lines: number[][];
  letter: string;
}

export const KEEPSAKES: Keepsake[] = [
  {
    name: 'The lamp',
    lines: [[-76,16, -48,55, 0,72, 48,55, 76,16, 0,28, -76,16],
      [0,27, -24,0, -18,-26, 6,-81, 9,-42, 27,-14, 23,5, 0,27], [0,20, 1,-15]],
    letter: 'Ajita, I left the little lamp on the step. I put a cup over it when the wind blew. I thought you might need to see which house was ours. Every night I clap our rhythm on the step, in case you can hear it from wherever you are.',
  },
  {
    name: 'The boat',
    lines: [[-82,24, 85,24, 54,58, -54,58, -82,24],[-7,24, -7,-79, 61,6, -7,6],[-21,-48, -61,6, -21,6, -21,-48]],
    letter: 'Our paper boat made it all the way to the bend. From the bridge I could see both banks at once. I wish you could have seen it. Last night, after I clapped, something answered. Very far away, like a bell under water.',
  },
  {
    name: 'The kite',
    lines: [[-65,-32, -2,-83, 65,-32, 0,39, -65,-32],[-2,-83, 0,39, 23,63, 17,85],[-65,-32, 65,-32],[-5,70, 44,52, 43,72, -6,52, -5,70]],
    letter: 'I drew a door on the kite. You used to say a person made of paper could never climb out of a drawing. I left it open anyway. Grandmother says the first sound in the world was a drum. I think it was someone calling someone home.',
  },
  {
    name: 'The bell',
    lines: [[0,-62, -15,-76, 0,-91, 15,-76, 0,-62, -30,-51, -43,-25, -49,15, -69,43, 69,43, 49,15, 43,-25, 30,-51, 0,-62],
      [-53,17, 53,17],[-18,43, -18,60, 0,75, 18,60, 18,43]],
    letter: 'I tied the knot twice. That way, if you let go of my hand, I could still hear where you were. If you ever hear the bell when I am not ringing it, ring back. Then I will know.',
  },
  {
    name: 'The first mango',
    lines: [[3,-43, -26,-40, -48,-21, -52,15, -39,49, -6,73, 27,78, 56,64, 40,47, 39,20, 49,-10, 36,-31, 3,-43],
      [3,-43, 17,-71, 35,-84],[10,-55, -24,-77, -66,-67, -34,-53, 10,-55]],
    letter: 'The first mango fell today. I ate half and left half for you. Tomorrow I’ll leave another. The monkeys have started to like you very much. Some nights the bell rings by itself, in our rhythm. Mother says it is the wind.',
  },
  {
    name: 'The hourglass',
    lines: [[-52,-72,52,-72, 46,-39, -45,38, -52,72, 52,72, 45,38, -46,-39, -52,-72],[-35,-33,35,-33],[-39,70, 0,45, 39,70],[0,4, 0,30]],
    letter: 'I turned the glass over between the second and third clap. The sand went back. The little silence between the claps didn’t. Who taught us the rhythm first? I cannot remember a time before it.',
  },
  {
    name: 'The tree',
    lines: [[-13,29,-57,28,-79,5,-69,-30,-39,-42,-25,-72,0,-87,25,-72,39,-42,69,-30,79,5,57,28,13,29],
      [-35,77,-13,60,-13,10,-36,-17], [35,77,13,60,13,10,40,-24], [0,20,0,-56],[-35,77,35,77]],
    letter: 'I climbed to our fork in the branches. What if I’d been the one to go? I think you would still have saved me half the fruit. And I think I would still clap for you. The rhythm would find me anyway.',
  },
  {
    name: 'The telescope',
    lines: [[-70,0, 44,-69, 68,-31, -55,22, -70,0], [46,-69,35,-83,30,-79,66,-20,74,-26,68,-31],
      [-8,2,-51,77],[-8,2,38,77],[-8,2,-8,65],[-40,55,23,55]],
    letter: 'Tonight I pointed my new telescope at the gap between two stars. The gap was full of smaller stars. I’ve got more places to look now. One star blinks in our rhythm. My teacher says it is only a pulsar. I say it is answering.',
  },
  {
    name: 'The observatory',
    lines: [[-76,59,76,59,76,9,-76,9,-76,59],[-64,9,-59,-23,-28,-49,0,-54,28,-49,59,-23,64,9],[-15,59,-15,32,0,20,15,32,15,59],
      [-5,-55,-5,-83,33,-70,-5,-61],[-30,8,-23,-19,0,-54,23,-19,30,8]],
    letter: 'The village gave us a roof that turns. When I move the whole building with one hand, I finally understand what you meant by a new direction. When the roof turns, the bell on the gate rings once. Every time, I clap back.',
  },
  {
    name: 'The comet',
    lines: [[-78,41,-54,26,-45,-2,-26,20,3,18,-12,43,-2,67,-33,58,-53,81,-56,51,-78,41],
      [-53,8,21,-72],[-22,3,62,-73],[6,4,79,-52],[15,28,66,-10]],
    letter: 'I used to count the years between comets. Now I count the children who come to class early on the morning one is due. I told them about a boy who climbed every world. They asked who rang the first bell. I said I don’t know yet.',
  },
  {
    name: 'The lotus',
    lines: [[0,59,-35,26,-33,-22,0,-78,33,-22,35,26,0,59], [0,59,-54,37,-71,-30,-33,-12],
      [0,59,54,37,71,-30,33,-12], [-56,12,-90,12,-57,55,0,59,57,55,90,12,56,12],[0,59,0,-41]],
    letter: 'A lotus opened in the old rain barrel this morning. I took a chair outside. I watched the whole slow thing happen. My hands are slow now too. I clap anyway. Someone has to keep the first note going.',
  },
  {
    name: 'The house',
    lines: [[-83,-6,0,-78,83,-6,-83,-6],[-63,-6,-63,63,63,63,63,-6],[-14,63,-14,21,14,21,14,63],
      [-45,10,-30,10,-30,28,-45,28,-45,10],[30,10,45,10,45,28,30,28,30,10],[-25,75,25,75]],
    letter: 'The lamp is on the step. I think I see your shadow coming up the path. Funny how a shadow gets home a little before the person does. Was it you, all along? The first bell I ever heard?',
  },
];

export const LAST_LETTER = 'I used to think your shadow was the part of you that stayed behind. Now I know it was how you reached me.  — Tārā';
const KEY = 'curse-of-dimensionality.keepsakes.v1';

export class KeepsakeStore {
  private flags = 0;
  constructor(private storage: StorageLike | null) {
    try {
      const n = Number(storage?.getItem(KEY));
      if (Number.isInteger(n) && n >= 0 && n < 1 << KEEPSAKES.length) this.flags = n;
    } catch { /* in-memory progress */ }
  }
  has(i: number): boolean {
    return !!(this.flags & (1 << i));
  }
  get count(): number {
    return KEEPSAKES.filter((_, i) => this.has(i)).length;
  }
  collect(stage: number): void {
    if (!KEEPSAKES[stage]) return;
    this.flags |= 1 << stage;
    try { this.storage?.setItem(KEY, String(this.flags)); } catch { /* in-memory progress */ }
  }
}

/** An anamorphic sculpture. Check the actual orthographic shadow of every
 * joint against its pin on the page, so equivalent projections count too. */
export class StarSculpture {
  readonly target: Vector3[] = [];
  readonly image: Vector3[] = [];
  readonly edges: [number, number][] = [];
  private rotation = new Euler(0, 0, 0, 'YXZ');
  yaw: number;
  pitch: number;
  roll: number;
  error = 1;
  private static readonly RANGE = 1.45;

  constructor(readonly stage: number) {
    const ids = new Map<string, number>();
    for (const stroke of KEEPSAKES[stage].lines) {
      let last = -1;
      for (let i = 0; i < stroke.length; i += 2) {
        const key = stroke[i] + '/' + stroke[i + 1];
        let id = ids.get(key);
        if (id === undefined) {
          id = this.target.length;
          ids.set(key, id);
          const z = Math.sin(id * 2.35 + stage - 0.05) * 49;
          this.target.push(new Vector3(stroke[i], stroke[i + 1], z));
          this.image.push(new Vector3());
        }
        if (last >= 0) this.edges.push([last, id]);
        last = id;
      }
    }
    this.yaw = (stage % 2 ? -1 : 1) * (0.84 + 0.16 * (stage % 3));
    this.pitch = stage >= 3 ? (stage % 3 ? 0.75 : -0.98) : 0;
    this.roll = stage >= 9 ? 0.85 : 0;
    this.turn(0, 0, 0);
  }

  get solved(): boolean { return this.error <= 3.75; }

  turn(dx: number, dy: number, twist: number): void {
    const limit = StarSculpture.RANGE;
    const move = (v: number) => Math.max(-limit, Math.min(limit, v));
    this.yaw = move(this.yaw + dx);
    if (this.stage >= 3) this.pitch = move(this.pitch + dy);
    if (this.stage >= 9) this.roll = move(this.roll + twist);
    this.rotation.set(this.pitch, this.yaw, this.roll);
    let sum = 0;
    for (let i = 0; i < this.target.length; i++) {
      const p = this.target[i], s = this.image[i].copy(p).applyEuler(this.rotation);
      sum += (p.x - s.x) ** 2 + (p.y - s.y) ** 2;
    }
    this.error = Math.sqrt(sum / this.target.length);
  }

  hint(): string {
    if (Math.abs(this.roll) > .045) return this.roll > 0 ? 'Twist left with Q' : 'Twist right with E';
    if (Math.abs(this.pitch) > Math.abs(this.yaw)) return this.pitch > 0 ? 'Turn up ↑' : 'Turn down ↓';
    return this.yaw > 0 ? 'Turn left ←' : 'Turn right →';
  }
}
