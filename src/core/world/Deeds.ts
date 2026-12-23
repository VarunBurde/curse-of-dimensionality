import { ASCENT_SITES, SEA, TOWNS, WORLD_R, ground, steep } from './Land';
import { CAMPS, CAMP_R } from './Sites';

/**
 * Forty-eight quests: four beside each ascent. The first wins that dimension's second power, the other three its
 * weapons. One is under way at a time, for everyone in the world together.
 */
export type Deed = 'song' | 'relics' | 'targets' | 'champion' | 'chase' | 'rings' | 'riddle';
export interface Quest48 {
  kind: Deed;
  dim: number;
  name: string;
  ask: string;
  x: number;
  z: number;
  /** Places to reach, strike, play at or answer from, in order where order matters. */
  spots: { x: number; y: number; z: number }[];
  /** Seconds, or 0. */
  limit: number;
}

const HOW: Record<Deed, string> = {
  song: 'Play an instrument (G) at each singing stone until it answers.',
  relics: 'Find every piece. They hum when you are near.',
  targets: 'Strike every lamp before the time runs out. A bow or a chakra reaches the high ones.',
  champion: 'Beat the champion. Every third blow is the great one. Red shows where: jump a ring, step out of a line.',
  chase: 'Catch the golden deer. It is faster than you, so ride, or think.',
  rings: 'Go through every ring in order. Ride, glide or fly.',
  riddle: 'Stand at the lamp with the true answer and press E.',
};
export const howTo = (k: Deed): string => HOW[k];

const PLAN: [kind: Deed, name: string, ask: string][][] = [
  [
    ['song', 'What the drum left', 'Nārada: The drum stopped long ago. Three stones have not noticed. Play, and let them hear it.'],
    ['relics', 'A sword in no pieces', 'Nārada: A point has no parts. Someone dropped this one, and now it has five.'],
    ['targets', 'Put out the sparks', 'Nārada: Every spark thinks it is the first one. Be kind. Be quick.'],
    ['champion', 'The one who said nothing', 'Nārada: He guards the silence. He does it very loudly.'],
  ],
  [
    ['chase', 'The straight-line deer', 'Nārada: She runs a line. It is a long one, and it comes round again.'],
    ['rings', 'Thread the needle', 'Nārada: You are the thread. Those are the needles. Do not stop to think which is sharper.'],
    ['riddle', 'The serpent asks', 'Nārada: Ananta has three questions about lines. He has waited all along one for you.'],
    ['relics', 'Fangs in the grass', 'Nārada: He sheds them. Everyone is polite about it. Bring me five.'],
  ],
  [
    ['riddle', 'The flat scholar', 'Nārada: He has never seen your top. Answer him gently.'],
    ['champion', 'The man with no back', 'Nārada: The painter gave him only a front. He is sensitive about it. Go round.'],
    ['relics', 'Five colours missing', 'Nārada: The wall wants its colours back. They blew away. Colours do.'],
    ['targets', 'Lanterns on the page', 'Nārada: Lamps, painted and lit. Strike them before the paint dries.'],
  ],
  [
    ['rings', 'Over the mountain', 'Nārada: He crossed the sea in one leap. You may use more than one.'],
    ['champion', 'The mountain’s doorman', 'Nārada: He asks everyone who they think they are. Show him.'],
    ['chase', 'The herb with legs', 'Nārada: The right herb ran off. Catch it, and we need not carry the mountain.'],
    ['song', 'Wake the ridges', 'Nārada: Three stones, three echoes. A mountain likes to be sung to from the front.'],
  ],
  [
    ['riddle', 'Which house is this?', 'Nārada: Three houses, one address, and a householder who enjoys questions.'],
    ['rings', 'Before you began', 'Nārada: Someone has already finished this race. It was you. Do not be late.'],
    ['targets', 'Lamps from tomorrow', 'Nārada: They are lit tomorrow. Put them out today and save everyone the trouble.'],
    ['champion', 'Yesterday’s guard', 'Nārada: He remembers every fight but this one.'],
  ],
  [
    ['relics', 'The ball in five slices', 'Nārada: Someone cut a ball that will not fit here. We have found that it still will not fit.'],
    ['song', 'Tune the wheel', 'Nārada: The wheel hums a little flat. Help it, three stones at a time.'],
    ['rings', 'The swelling road', 'Nārada: The rings are all one ring. It is only passing through.'],
    ['riddle', 'Kaluza’s letter', 'Nārada: A man wrote to Einstein about a fifth direction. Einstein took two years to answer. Take less.'],
  ],
  [
    ['riddle', 'The tree’s three maybes', 'Nārada: The tree has three questions. It grew every answer. Only one of each bore fruit.'],
    ['targets', 'Fruit that is not there', 'Nārada: Those lamps hang on branches it did not grow. Strike them anyway.'],
    ['chase', 'The deer who chose both', 'Nārada: At every fork she went both ways. Follow the one you can see.'],
    ['champion', 'The one it might have been', 'Nārada: In another branch he is a gardener. Not in this one.'],
  ],
  [
    ['rings', 'The short way round', 'Nārada: The long way is short, if you fold it. You may fold it.'],
    ['riddle', 'The fish’s sums', 'Nārada: The fish has folded his pond so often that he now sets examinations.'],
    ['relics', 'Paper boats', 'Nārada: Five boats, folded from one sheet. Find them before they unfold.'],
    ['chase', 'Corner to corner', 'Nārada: She crosses the page by its corners. Be at a corner.'],
  ],
  [
    ['targets', 'Shatterlight', 'Nārada: Glass lamps. Break them well. They come back; it is a hobby of theirs.'],
    ['champion', 'The clear knight', 'Nārada: You can see right through him. It does not help.'],
    ['song', 'Ring the crystal', 'Nārada: Eight directions, and it still wants a tune. Three stones will do.'],
    ['rings', 'Facet to facet', 'Nārada: Light goes from face to face and never asks the way. Go like that.'],
  ],
  [
    ['rings', 'Fall up the stairs', 'Nārada: These rings fell. Upward, as things do here. Follow them.'],
    ['chase', 'The deer who fell up', 'Nārada: She keeps landing. It confuses her. Catch her while it does.'],
    ['targets', 'Lamps that dropped upward', 'Nārada: They were on the ground this morning. Reach.'],
    ['relics', 'Laws, mislaid', 'Nārada: Five small laws of nature, lost in the grass. Please do not break them.'],
  ],
  [
    ['chase', 'Smaller than a grain', 'Nārada: She is greater than the great, and she is in that field somewhere, running.'],
    ['riddle', 'The lotus asks its size', 'Nārada: How big is a thing with no ruler beside it? It has two more like that.'],
    ['champion', 'The one of every size', 'Nārada: He could not decide how large to be, so he is cross at all of them.'],
    ['song', 'A tune for the petals', 'Nārada: Lotuses open to light. These three open to music. Nobody told them.'],
  ],
  [
    ['song', 'The long exhale', 'Nārada: Breathe out through something with holes in it. Three stones are listening. So am I.'],
    ['rings', 'The last lap', 'Nārada: Once round, for joy. There is no other reason, and there never was.'],
    ['riddle', 'The last three questions', 'Nārada: I have nothing left to teach you, so let us see if I did.'],
    ['champion', 'The first doubt’s shadow', 'Nārada: This one is not Saṃśaya. It is only the shape he leaves. Send it home.'],
  ],
];
/** Three questions each: what is asked, then three answers, the true one first. */
export const RIDDLES: Record<number, [string, string, string, string][]> = {
  1: [
    ['How many numbers place a bead on a string?', 'One', 'Two', 'None'],
    ['Two beads on a line want to swap places. Can they, without touching?', 'No, one must pass through the other', 'Yes, always', 'Only slowly'],
    ['What is the edge of a stretch of line?', 'Two points', 'One circle', 'Another line'],
  ],
  2: [
    ['A ball sinks through a flat world. What do those who live there see?', 'A circle that grows, then shrinks', 'A ball', 'Nothing'],
    ['How do you look inside a locked flat house?', 'From above', 'Through the door', 'You cannot'],
    ['The angles of a triangle on flat paper add up to…', '180 degrees', '270 degrees', 'It depends on its size'],
  ],
  4: [
    ['How many cubes make the skin of a tesseract?', 'Eight', 'Six', 'Sixteen'],
    ['A moving clock, seen by someone standing still, runs…', 'Slower', 'Faster', 'Just the same'],
    ['A knot in a string can be undone without its ends in…', 'Four dimensions of space', 'Three', 'None at all'],
  ],
  5: [
    ['Kaluza added a fifth dimension to gravity. What fell out of the sums?', 'The equations of light', 'The mass of the sun', 'Nothing'],
    ['Klein said why we never see it. It is…', 'Curled up, very small', 'Very far away', 'Only in the past'],
    ['Of all unit balls, the one with most volume lives in…', 'Five dimensions', 'Three', 'A thousand'],
  ],
  6: [
    ['In string theory, how many dimensions are curled in a Calabi–Yau shape?', 'Six', 'Three', 'Eleven'],
    ['How many regular solids are there in six dimensions?', 'Three', 'Five', 'Six'],
    ['Before it is measured, an electron’s spin can be…', 'Both at once', 'Neither, ever', 'Only up'],
  ],
  7: [
    ['A shortcut that joins two far places in spacetime is called…', 'A wormhole', 'A black hole', 'A horizon'],
    ['Milnor found something odd about spheres in seven dimensions. There are…', '28 ways to be smooth', 'No spheres', 'Two centres'],
    ['Beyond ordinary space, a cross product also works in…', 'Seven dimensions', 'Four dimensions', 'Five dimensions'],
  ],
  10: [
    ['Superstrings ask for how many dimensions, time included?', 'Ten', 'Four', 'Twenty-six'],
    ['A string on a circle of radius R feels the same as one on radius…', '1/R, in the right units', 'R squared', 'Zero'],
    ['What tells one particle from another, if all are strings?', 'How the string vibrates', 'Its colour', 'Its length alone'],
  ],
  11: [
    ['Witten showed five string theories are faces of one theory. In how many dimensions?', 'Eleven', 'Ten', 'Five'],
    ['The most dimensions supergravity can have is…', 'Eleven', 'Seven', 'No limit'],
    ['In a high-dimensional ball, nearly all of the volume is…', 'Just under the skin', 'At the centre', 'Spread evenly'],
  ],
};

// ── where they stand ─────────────────────────────────────────────────────
const taken: { x: number; z: number; r: number }[] = [
  ...ASCENT_SITES.map((s) => ({ x: s.x, z: s.z, r: s.r + 17 })),
  ...TOWNS.map((s) => ({ x: s.x, z: s.z, r: s.r + 8 })),
  ...CAMPS.map((c) => ({ x: c.x, z: c.z, r: CAMP_R + 9 })),
];
const fair = (x: number, z: number, room = 0): boolean => {
  if (Math.hypot(x, z) > WORLD_R - 12) return false;
  for (const t of taken) if (Math.hypot(x - t.x, z - t.z) < t.r + room) return false;
  for (let i = 0; i < 9; i++) {
    const r = i ? 2.5 + room * 0.5 : 0,
      px = x + Math.cos(i * 0.785) * r,
      pz = z + Math.sin(i * 0.785) * r;
    if (ground(px, pz) < SEA + 0.5 || steep(px, pz).ny < 0.84) return false;
  }
  return true;
};
/** The nearest good ground to a wished-for place, looking outward in a spiral. */
function settle(x: number, z: number, room = 0): { x: number; z: number } {
  for (let i = 0; i < 4000; i++) {
    const r = 1.6 * Math.sqrt(i),
      px = x + Math.cos(i * 2.4) * r,
      pz = z + Math.sin(i * 2.4) * r;
    if (fair(px, pz, room)) return { x: Math.round(px * 10) / 10, z: Math.round(pz * 10) / 10 };
  }
  throw new Error(`No room for a quest near ${x}, ${z}`);
}
/** The golden deer's round: a wandering loop, the same for everyone at the same moment. */
export function deerAt(q: Quest48, t: number): { x: number; z: number; face: number } {
  const n = q.spots.length,
    at = (u: number) => {
      const i = Math.floor(u),
        f = u - i,
        a = q.spots[i % n],
        b = q.spots[(i + 1) % n];
      return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f };
    },
    // it pauses to look back at each corner
    pace = (v: number) => {
      const i = Math.floor(v),
        f = Math.min(1, (v - i) / 0.72);
      return i + f * f * (3 - 2 * f);
    },
    p = at(pace(t / 3.4)),
    o = at(pace(t / 3.4 + 0.03));
  return { x: p.x, z: p.z, face: Math.atan2(o.x - p.x || 1e-6, o.z - p.z) };
}

export const DEEDS: Quest48[] = PLAN.flatMap((four, dim) =>
  four.map(([kind, name, ask], i) => {
    const s = ASCENT_SITES[dim],
      a = i * (Math.PI / 2) + dim * 0.9,
      far = s.r + 34 + (i % 2) * 12,
      p = settle(s.x + Math.cos(a) * far, s.z + Math.sin(a) * far, kind === 'champion' ? 11 : 2);
    taken.push({ ...p, r: kind === 'champion' ? 17 : 11 });
    const spots: Quest48['spots'] = [],
      many = { song: 3, relics: 5, targets: 6, champion: 0, chase: 5, rings: 8, riddle: 3 }[kind];
    for (let k = 0; k < many; k++) {
      const turn = a + k * (kind === 'rings' ? 0.8 : (Math.PI * 2) / many),
        r = { song: 16, relics: 24 + (k % 3) * 9, targets: 13, champion: 0, chase: 24, rings: 30, riddle: 5 }[kind];
      // rings go once round, starting beside the stone; the rest stand about it
      let x = p.x + Math.cos(turn) * r - (kind === 'rings' ? Math.cos(a) * r : 0),
        z = p.z + Math.sin(turn) * r - (kind === 'rings' ? Math.sin(a) * r : 0);
      if (kind === 'rings') {
        if (!k) [x, z] = [p.x + Math.cos(a) * 9, p.z + Math.sin(a) * 9];
        // the edge of the world, and unlit ascents, are not to be flown through
        for (const t of ASCENT_SITES) {
          const d = Math.hypot(x - t.x, z - t.z) || 1,
            m = t.r + 20;
          if (d < m) (x = t.x + ((x - t.x) / d) * m), (z = t.z + ((z - t.z) / d) * m);
        }
      } else if (kind !== 'riddle' && kind !== 'targets') ({ x, z } = settle(x, z));
      const y = Math.max(SEA, ground(x, z));
      spots.push({ x, y: y + { song: 0, relics: 0.9, targets: 2 + (k % 3) * 1.6 + (dim === 9 ? 3 : 0), champion: 0, chase: 0, rings: 1.6 + (dim > 2 ? 2.2 * (1 - Math.cos(k * 0.9)) : 0), riddle: 0 }[kind], z });
    }
    return { kind, dim, name, ask, ...p, spots, limit: kind === 'rings' ? 60 : kind === 'targets' ? 40 : 0 };
  })
);
export const CHAMPIONS = DEEDS.flatMap((d, deed) => (d.kind === 'champion' ? [{ deed, dim: d.dim, name: d.name, x: d.x, z: d.z }] : []));
/** Which of a riddle's three lamps holds the truth, by question. */
export const truth = (deed: number, question: number): number => (deed * 7 + question * 5 + 1) % 3;
