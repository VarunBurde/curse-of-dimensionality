import { ASCENT_SITES, BROKEN, MOUNTAIN, SEA, ground } from './Land';
import { box, drum, type Solid } from './Solid';

/**
 * The twelve ascents. Each is climbed in its own way, and none shares its pieces with another:
 * what a dimension lets you do *is* the way up.
 */
export interface Ascent {
  dim: number;
  x: number;
  z: number;
  /** Where the way begins. */
  gate: { x: number; z: number };
  solids: Solid[];
  /** The light at the top. `on` is the solid it rides, if it moves. */
  summit: { x: number; y: number; z: number };
  /** Resting places, lowest first: Q brings you back to the last one you touched. */
  rests: { x: number; y: number; z: number; on?: Solid }[];
  /** Rising air: glide, or be small, to be carried. */
  winds: { x: number; z: number; r: number; y0: number; y1: number; small?: boolean }[];
}
export interface Lore {
  name: string;
  power: string;
  /** The next thing to do, for the line at the top. */
  goal: string;
  /** What to do, in a sentence or two. */
  how: string;
  /** Nārada, as you arrive, and as the light wakes. */
  come: string;
  lit: string;
}

export const LORE: Lore[] = [
  { name: 'The Drum Hill', power: 'Strike the drum', goal: 'Stand on the drum and strike it (E).', how: 'E strikes a drum. The stones above it exist only while its sound lasts. The first drum rings long, the second comes and goes, the third runs on ahead of you.', come: 'Nārada: Before there was anywhere to stand, there was a drum. Strike it, and stand on the sound.', lit: 'Nārada: A point with nowhere to go, and you went up. The whole valley heard that.' },
  { name: 'Ananta’s Back', power: '', goal: 'Walk up the serpent. Jump each golden shiver.', how: 'The serpent is the road. Walk up its back, and jump the golden shiver each time it runs down at you.', come: 'Nārada: That is not a wall, little spark. It is breathing. Ask nicely and walk along him.', lit: 'Nārada: A line has only forward and back. You found that a line can also climb.' },
  { name: 'The Painted Cliff', power: 'Become a picture', goal: 'Climb the cliff: press E against it to become a picture.', how: 'E against the cliff makes you a painting: painted ledges hold you, but ink stops you. E again steps out onto the stone shelves.', come: 'Nārada: The painter ran out of wall before he ran out of world. Go in and see.', lit: 'Nārada: You were flat, and you were not less. Remember how that felt.' },
  { name: 'Hanumān’s Mountain', power: '', goal: 'Climb the mountain. Rest on its ledges.', how: 'Rest on each ledge before the next wall. The last wall is taller than one breath: go round to the east, where a ledge breaks it, or leap off and press Space again to glide to the rising wind.', come: 'Nārada: He was told to bring one herb and brought the whole mountain. There is no path. That is the gift.', lit: 'Nārada: Look how far it goes. Now jump. The air will hold you.' },
  { name: 'The House of Three Sheets', power: 'Turn to the next sheet', goal: 'Climb the towers. Press E to change to the next one.', how: 'Three towers stand in one place. E turns you to the next one: glassy stones turn solid, and solid walls turn to glass.', come: 'Nārada: Three houses, one address. The door you need is in the one you are not in.', lit: 'Nārada: No wall is closed on every side. You only have to know one more side.' },
  { name: 'The Swelling Tower', power: 'Still the wheel', goal: 'Climb the turning floors. E holds the pink ones still.', how: 'Each floor is a slice of a greater ball turning past you: it swells, shrinks and is gone. E holds the pink ones still for a few breaths, and only then do the blue ones turn.', come: 'Nārada: The floor is not leaving you. It is only turning its face away.', lit: 'Nārada: You stood on a thing you could never see whole. That is most of life.' },
  { name: 'The Wish Tree', power: 'Turn the bud', goal: 'Climb the tree. E chooses which branch is real.', how: 'E chooses which of two branches is real, the pink or the green. Higher up the way crosses from one to the other: turn it in mid-leap.', come: 'Nārada: Every branch it did not grow, it remembers. Ask it for the other one.', lit: 'Nārada: All the ways you did not take came up here with you, holding your sleeve.' },
  { name: 'The Folded Isles', power: 'Fold the sky', goal: 'Stand on a crease, look at another of its colour, and press E.', how: 'Stand on a crease and look at another of the same colour, with as many bars over it. E folds the sky until the two touch. Drifting papers cross to the next colour.', come: 'Nārada: The fish swam a lifetime to the far shore. The other fish folded the pond.', lit: 'Nārada: Far is only a habit of the paper.' },
  { name: 'The Glass Spire', power: 'Set down a stone', goal: 'Build your way up. Press E to set down a stone.', how: 'Nothing here can be climbed. E sets a stone in front of you, or on top of the last. You have three, or two each with friends; the oldest comes back to you. A stone left on a plate makes a pale step solid.', come: 'Nārada: Two scholars once asked how much matter it takes to reach a ledge. Then a monkey stacked some stones.', lit: 'Nārada: You brought your own mountain. He will be proud.' },
  { name: 'The Upward Falls', power: 'Turn the falling', goal: 'Stand inside the falls and press E to fall upward.', how: 'Inside the falls, E turns down into up. Walk under the islands, then fall the way you want to go. You can turn in mid-leap too.', come: 'Nārada: Down is a law here, and laws here can be changed. Mind your head. Mind your feet. Mind which is which.', lit: 'Nārada: You fell all the way to the top. I shall enjoy telling that one.' },
  { name: 'The Lotus Well', power: 'Small, or great', goal: 'Climb the lotus. Press E to be small, or great.', how: 'E makes you small or great. Only the small are lifted by the breath of the lotus and fit its little doors. Only the great can jump the high steps.', come: 'Nārada: Smaller than a grain, greater than the sky, and in the same skin. Go in by the little door.', lit: 'Nārada: The heart of the flower is the size of a thumb. You could have lived there.' },
  { name: 'The Breath', power: '', goal: 'Climb the pillars. Step up as each one rises.', how: 'No power is lent here. The pillars breathe in a wave. Step up as yours rises and the next one sinks to meet you.', come: 'Nārada: I have nothing left to lend you. Breathe out. Now breathe in.', lit: 'Nārada: …Oh. There you are. All of you.' },
];

/**
 * With a friend on the ascent, part of its way up is in their hands.
 */
export const WITH: Partial<Record<number, { goal: string; say: string; no?: string; power?: string }>> = {
  0: { goal: 'Take turns: nobody can strike two drums running.', say: 'Nārada: One drum, one friend; the next drum, the other. A song with one singer is only somebody talking.', no: 'You struck the last one. A friend must strike the next.' },
  1: { goal: 'E calms the shivers for your friends, not for you.', power: 'Hum for your friends', say: 'Nārada: Two of you make him twice as ticklish. Your humming calms him under every foot but your own.', no: 'You need a breath before you can hum again.' },
  2: { goal: 'The stone shelves hold only while a friend is in the picture.', say: 'Nārada: The shelves are only as real as whoever is painted beside them. One stays in, one steps out.' },
  3: { goal: 'A friend standing above you is your rope. Take turns to lead.', say: 'Nārada: One climbs, one waits above and holds. That is all a rope ever was.' },
  4: { goal: 'No flight can carry two. Stand on different sheets.', say: 'Nārada: Paper is thin. A flight that feels two of you will let you both go. Be in different houses.' },
  5: { goal: 'A blue floor will not carry whoever held the wheel last. Hold it for each other.', say: 'Nārada: The hand that holds the wheel cannot also climb on it. Hold it for your friend, and then the other way about.', no: 'The wheel needs a moment before it can be held again.' },
  6: { goal: 'E turns the branch your friend is climbing, not your own.', power: 'Turn your friend’s bud', say: 'Nārada: Nobody sees all of their own choices. Turn the branch under your friend, and let your friend turn yours. Say when you jump.', no: 'No friend is at a bud yet. One of you climbs, the other turns.' },
  7: { goal: 'A fold needs a friend standing on a crease to hold the paper.', say: 'Nārada: You cannot fold a sky nobody is holding. One stands, one folds.', no: 'A friend must stand on a crease to hold the paper.' },
  8: { goal: 'You have two stones each. Build together.', say: 'Nārada: Two stones will not make a stair. Two and two will. I was never good at sums, but the monkeys were.' },
  9: { goal: 'You fall up only while a friend stays down. Take turns.', say: 'Nārada: For each one who falls up, one must stay down. Laws like to be balanced.', no: 'Too many are falling up already. Wait for a friend to come down.' },
  10: { goal: 'The breath lifts the small only beside a friend who is great.', say: 'Nārada: The lotus breathes for the small when somebody great is standing by.' },
  11: { goal: 'The pillars go on only after you all rest together.', say: 'Nārada: Breathe together. The next pillars wait until all of you stand on the golden one.' },
};
/** 1D: how long a hum calms the serpent, and the wait before the next. */
export const HUM_FOR = 4;
export const HUM_REST = 7;
/** 11D: every so many pillars there is one that stays still, wide enough for everyone. */
export const BREATHER = 8;

/** Which ascents answer you: 0D first, then a few at a time, 11D last of all. */
export function isOpen(dim: number, lit: (d: number) => boolean): boolean {
  let n = 0;
  for (let d = 0; d < 12; d++) n += +lit(d);
  return dim === 0 || (dim <= 3 ? lit(0) : dim <= 6 ? n >= 3 : dim <= 10 ? n >= 6 : n >= 11);
}

const TAU = Math.PI * 2;
const at = (dim: number) => ASCENT_SITES[dim];

// ── 0D ─────────────────────────────────────────────────────────────────────
export const DRUMS = 3;
export const PER_DRUM = 6;
/** Each drum's rhythm: seconds between one stone sounding and the next, how long each lasts, and how soon it sounds again. */
export const RHYTHM = [
  [0.42, 4.6, Infinity],
  [1.3, 1.9, 2.6],
  [0.95, 1.8, Infinity],
];
const DRUM_FADES = 18;
/** From the arms going up to the palms on the skin. */
export const BLOW = 0.16;
/** Seconds stone `i` of drum `d` will go on sounding, `since` seconds after the blow; 0 while it is silent. */
export function sounding(d: number, i: number, since: number): number {
  const [step, hold, again] = RHYTHM[d],
    u = since - BLOW - i * step;
  return u < 0 || since > DRUM_FADES ? 0 : Math.max(0, hold - (u % again));
}
function drumHill(): Ascent {
  const { x, z } = at(0),
    solids: Solid[] = [],
    rests = [];
  const put = (k: number, r: number): [number, number, number] => [x + Math.cos(k * 0.5) * r, 1.6 + k * 1.25, z + Math.sin(k * 0.5) * r];
  // solids 0…2 are the drums' own platforms, the first on the grass
  for (let d = 0; d <= DRUMS; d++) {
    const [px, py, pz] = put(d * (PER_DRUM + 1), 9);
    solids.push(drum(0, 'dark', px, d ? py : 1.6, pz, d === DRUMS ? 3.4 : 2.4, d ? 1.2 : 1.6, { slick: true }));
    rests.push({ x: px, y: d ? py : 1.6, z: pz });
  }
  for (let d = 0; d < DRUMS; d++)
    for (let i = 1; i <= PER_DRUM; i++) {
      const [px, py, pz] = put(d * (PER_DRUM + 1) + i, 9);
      solids.push(drum(0, 'light', px, py, pz, 1.35, 0.4, { slick: true, off: true }));
    }
  const top = rests.pop()!;
  return { dim: 0, x, z, gate: { x: x + 15, z }, solids, summit: top, rests, winds: [] };
}

// ── 1D ─────────────────────────────────────────────────────────────────────
export const COILS = 84;
/** Seconds between shivers, and links passed each second. */
export const SHIVER_EVERY = 7;
export const SHIVER_SPEED = 5;
export function serpentAt(i: number, t: number): { x: number; y: number; z: number } {
  const { x, z } = at(1),
    u = i / (COILS - 1),
    a = u * TAU * 2.6 + 0.4,
    r = 13 + 1.6 * Math.sin(u * 14 - t * 0.7) * Math.min(1, u * 6) * Math.min(1, (1 - u) * 6);
  return { x: x + Math.cos(a) * r, y: 1.9 + 27 * u + 0.5 * Math.sin(u * 22 - t * 1.1) * Math.min(1, u * 8), z: z + Math.sin(a) * r };
}
/** Where the shivers are now, in links from the tail. They run from the head down. */
export function shivers(t: number, out: number[], every = SHIVER_EVERY): number[] {
  out.length = 0;
  for (let s = (t % every) * SHIVER_SPEED; s < COILS; s += every * SHIVER_SPEED) out.push(COILS - 1 - s);
  return out;
}
function serpent(): Ascent {
  const { x, z } = at(1);
  const solids = Array.from({ length: COILS }, (_, i) => {
    const p = serpentAt(i, 0);
    return drum(1, 'scale', p.x, p.y, p.z, 1.75, 2.1, { slick: true });
  });
  const crown = solids[COILS - 1];
  crown.r = crown.hx = crown.hz = 3;
  crown.look = 'gold';
  const rests = [0, 28, 56].map((i) => ({ x: solids[i].x, y: solids[i].y1, z: solids[i].z, on: solids[i] }));
  return { dim: 1, x, z, gate: { x: x + 19, z: z + 8 }, solids, summit: { x: crown.x, y: crown.y1, z: crown.z }, rests, winds: [] };
}

// ── 2D ─────────────────────────────────────────────────────────────────────
/** The mural: a wall `W` wide facing south, its painted side at `z`. */
export const MURAL = { x: at(2).x, z: at(2).z + 1.6, w: 23, h: 25 };
function paintedCliff(): Ascent {
  const { x, z } = at(2),
    { w, h } = MURAL,
    solids: Solid[] = [box(2, 'stone', x, h, z, w, 1.6, h + 4, { slick: true })],
    rests = [{ x: x - w + 3, y: 1.2, z: MURAL.z + 1.5 }];
  const paint = (px: number, y: number, half: number) => solids.push(box(2, 'paint', x + px, y, MURAL.z, half, 0.3, 0.35, { paint: true }));
  const ink = (px: number, y: number, tall: number) => solids.push(box(2, 'ink', x + px, y + tall, MURAL.z, 0.35, 0.3, tall, { paint: true, slick: true }));
  const shelf = (px: number, y: number, half: number) => solids.push(box(2, 'stone', x + px, y, MURAL.z + 1.3, half, 1.3, 0.6, { slick: true, shared: true }));
  // Each tier: painted steps up, then ink across the way, passed outside on a stone shelf.
  for (let tier = 0; tier < 3; tier++) {
    const s = tier % 2 ? -1 : 1,
      y = 1.2 + tier * 7;
    for (let i = 0; i < 4; i++) paint(s * (-16 + i * 4.4), y + 1.35 * (i + 1), 1.5);
    const top = y + 5.4;
    paint(s * 1.4, top, 2.4);
    ink(s * 5, y + 3.6, 6.4);
    shelf(s * 5, top + 0.1, 5);
    rests.push({ x: x + s * 1.5, y: top + 0.1, z: MURAL.z + 1.4 });
    paint(s * 10.5, top, 3.2);
    paint(s * 15.5, top + 1.6, 2);
  }
  // Out of the picture and onto the roof
  paint(11, 22.4, 1.6);
  paint(7, 23.7, 1.8);
  return { dim: 2, x, z, gate: { x: x - 16, z: MURAL.z + 5 }, solids, summit: { x, y: h, z }, rests, winds: [] };
}

// ── 3D ─────────────────────────────────────────────────────────────────────
function hanuman(): Ascent {
  const { x, z } = at(3),
    top = ground(x, z);
  // little shrines to rest at, up the south side
  // a shrine on each of the two ledges on the way up from the south, and one on the ledge that breaks the last wall
  const rests = [[1.53, 52], [1.52, 36], [BROKEN, 0]].map(([a, d]) => {
    for (let r = d || 40; !d && r > 12; r -= 0.5) if (ground(x + Math.cos(a) * r, z + Math.sin(a) * r) > 44) { d = r - 1.5; break; }
    const px = x + Math.cos(a) * d,
      pz = z + Math.sin(a) * d;
    return { x: px, y: ground(px, pz), z: pz };
  });
  const winds = [[46, 40], [-52, 22], [30, -56]].map(([dx, dz]) => ({ x: x + dx, z: z + dz, r: 5.5, y0: 19, y1: 68 }));
  return { dim: 3, x, z, gate: { x, z: z + MOUNTAIN.r + 4 }, solids: [], summit: { x, y: top, z }, rests, winds };
}

// ── 4D ─────────────────────────────────────────────────────────────────────
function threeSheets(): Ascent {
  const { x, z } = at(4),
    solids: Solid[] = [box(4, 'dark', x, 30.5, z, 3, 3, 30.5, { slick: true })],
    rests = [{ x: x + 7, y: 1.2, z: z + 7 }],
    side = 5.4;
  // A square stair round the core: each flight is on one sheet, and a wall on that sheet closes its end.
  for (let k = 0; k < 16; k++) {
    const turn = k % 4,
      y = 2.3 + k * 1.75,
      layer = k % 3,
      [cx, cz] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][turn],
      [dx, dz] = [[-1, 0], [0, -1], [1, 0], [0, 1]][turn];
    solids.push(box(4, 'glass', x + cx * side, y, z + cz * side, 2, 2, 0.6, { slick: true, layer }));
    solids.push(box(4, 'glass', x + cx * side + dx * side, y + 0.85, z + cz * side + dz * side, dx ? 2.2 : 1.9, dz ? 2.2 : 1.9, 0.6, { slick: true, layer, shared: true }));
    if (k) solids.push(box(4, 'glass', x + cx * side + dx * 2.6, y + 3.6, z + cz * side + dz * 2.6, dx ? 0.25 : 2, dz ? 0.25 : 2, 3.6, { slick: true, layer: (k + 2) % 3 }));
    if (k % 5 === 4) rests.push({ x: x + cx * side, y, z: z + cz * side });
  }
  solids.push(box(4, 'gold', x, 30.9, z, 3.3, 3.3, 0.8, { slick: true }));
  return { dim: 4, x, z, gate: { x: x + 9, z: z + 9 }, solids, summit: { x, y: 30.9, z }, rests, winds: [] };
}

// ── 5D ─────────────────────────────────────────────────────────────────────
export const BALLS = 16;
export const STILL_FOR = 3.2;
/** The blue floors: they turn only while the others are held still, and so slowly that one you can land on outlasts the hold. */
export const BLUE = [7, 12, 14];
export const BLUE_PACE = 0.66;
/** Radius of floor `i`: the slice of a turning ball that this world can see. */
export function sliceR(i: number, t: number): number {
  if (i % 5 === 0) return 2.6; // the wheel's hubs never leave
  const w = 1.06 * Math.sin(t * 0.75 + i * 2.1);
  return 3.1 * Math.sqrt(Math.max(0, 1 - w * w));
}
function swellingTower(): Ascent {
  const { x, z } = at(5),
    solids: Solid[] = [],
    rests = [];
  for (let i = 0; i < BALLS; i++) {
    const a = i * 0.72,
      y = 2 + i * 1.45;
    solids.push(drum(5, i % 5 ? 'petal' : 'gold', x + Math.cos(a) * 7.5, y, z + Math.sin(a) * 7.5, 2.6, 0.55, { slick: true, shared: BLUE.includes(i) }));
    if (i % 5 === 0) rests.push({ x: x + Math.cos(a) * 7.5, y, z: z + Math.sin(a) * 7.5 });
  }
  const top = rests.pop()!;
  return { dim: 5, x, z, gate: { x: x + 11, z }, solids, summit: top, rests, winds: [] };
}

// ── 6D ─────────────────────────────────────────────────────────────────────
export const BUDS = 5;
/** With friends, seconds a branch turned away still holds: time for “now!” to be heard and answered. */
export const LINGER = 0.9;
const RUNGS = 4;
/** Which side each rung of the way up is on, from each bud (0 green, 1 pink); the rung across from it leans away. */
export const WAY_UP = [
  [1, 1, 1, 1],
  [0, 0, 0, 0],
  [0, 0, 1, 1],
  [1, 0, 0, 1],
  [0, 1, 0, 1],
];
export const budAt = (n: number): { x: number; y: number; z: number } => {
  const a = n * 1.9;
  return { x: at(6).x + Math.cos(a) * 9, y: 2 + n * 5.4, z: at(6).z + Math.sin(a) * 9 };
};
/** The bud whose branches are at this height, or −1. */
export const budOver = (y: number): number => (y < 1.4 ? -1 : Math.min(BUDS - 1, Math.max(0, Math.floor((y - 1.8) / 5.4))));
/** Solid index of rung `i` on `side` of bud `n`. */
export const rung = (n: number, side: number, i: number): number => 1 + (BUDS + 1) + (n * 2 + side) * RUNGS + i;
export const RUNGS_PER = RUNGS;
function wishTree(): Ascent {
  const { x, z } = at(6),
    solids: Solid[] = [drum(6, 'wood', x, 31, z, 3.4, 33, { slick: true })],
    rests = [];
  for (let n = 0; n <= BUDS; n++) {
    const p = budAt(n);
    solids.push(drum(6, n === BUDS ? 'gold' : 'leaf', p.x, p.y, p.z, 2.7, 0.8, { slick: true }));
    rests.push(p);
  }
  for (let n = 0; n < BUDS; n++) {
    const from = budAt(n),
      to = budAt(n + 1),
      a0 = n * 1.9;
    for (let side = 0; side < 2; side++)
      for (let i = 1; i <= RUNGS; i++) {
        const k = i / (RUNGS + 1),
          real = side === WAY_UP[n][i - 1],
          a = a0 + 1.9 * k * (real ? 1 : 0.6),
          r = real ? 9 : 9 + 9 * k, // the other branch leans away, out over the drop
          y = from.y + (to.y - from.y) * k;
        solids.push(drum(6, 'leaf', x + Math.cos(a) * r, y, z + Math.sin(a) * r, 1.3, 0.4, { slick: true, off: side !== 0 }));
      }
  }
  const top = rests.pop()!;
  return { dim: 6, x, z, gate: { x: budAt(0).x + 4, z: budAt(0).z }, solids, summit: top, rests, winds: [] };
}

// ── 7D ─────────────────────────────────────────────────────────────────────
export const FOLD_REACH = 32;
/** Creases: x, height, z about the middle, and the one colour each answers to. */
export const CREASES: [number, number, number, number][] = [
  [0, 1.7, 22, 0],
  [-21, 9, 12, 0],
  [-21, 12, -8, 1],
  [6, 18, -22, 1],
  [24, 21, -13, 2],
  [14, 26, 16, 2],
  [-6, 29, 18, 3],
  [-14, 37, -8, 3],
  // no way on from these: fold back
  [21, 9, 12, 0],
  [0, 20, 4, 1],
  [2, 27, -6, 2],
];
/** How many of them lie on the way up, in order. */
export const FOLD_WAY = 8;
/** Where a colour ends, drifting papers cross to the next: from crease 1 to 2, 3 to 4, 5 to 6. */
export const PAPERS = 3;
export function paperAt(i: number, t: number): { x: number; y: number; z: number } {
  const run = Math.floor(i / PAPERS),
    k = ((i % PAPERS) + 1) / (PAPERS + 1),
    a = CREASES[run * 2 + 1],
    b = CREASES[run * 2 + 2],
    far = Math.hypot(b[0] - a[0], b[2] - a[2]),
    side = (2.2 * Math.sin(t * 0.9 - i * 1.3)) / far; // to and fro across the way
  return { x: at(7).x + a[0] + (b[0] - a[0]) * k - (b[2] - a[2]) * side, y: a[1] + (b[1] - a[1]) * k, z: at(7).z + a[2] + (b[2] - a[2]) * k + (b[0] - a[0]) * side };
}
function foldedIsles(): Ascent {
  const { x, z } = at(7);
  const solids = CREASES.map(([dx, y, dz], i) => drum(7, i === FOLD_WAY - 1 ? 'gold' : 'stone', x + dx, y, z + dz, 3.2, i ? 2.6 : 1.6, { slick: true }));
  const rests = solids.slice(0, FOLD_WAY).map((s) => ({ x: s.x, y: s.y1, z: s.z }));
  const top = rests.pop()!;
  for (let i = 0; i < PAPERS * 3; i++) {
    const p = paperAt(i, 0);
    solids.push(box(7, 'light', p.x, p.y, p.z, 1.45, 1.45, 0.2, { slick: true }));
  }
  return { dim: 7, x, z, gate: { x, z: z + 27 }, solids, summit: { ...top, x: top.x + 1.6 }, rests, winds: [] };
}

// ── 8D ─────────────────────────────────────────────────────────────────────
export const STONES = 3;
/** …and with friends: the last two walls want three, so nobody passes them alone. */
export const STONES_WITH = 2;
export const STONE = 0.8; // half a stone's width
export const STONE_H = 1.25;
/** Each tier of black glass: half its width, and how far its top is above the last. Three stones and a jump reach 5.8 m. */
const TIERS: [number, number][] = [[15.5, 4.7], [12, 6], [8.5, 6], [5, 6]];
/** Plates that want a stone on them: which wall they lie before, and where about the middle. */
const PLATES: [number, number, number][] = [
  [1, -8, 13.75],
  [2, -6, 10.25], [2, 7, 10.25],
  [3, -6.75, 0], [3, 0, -6.75], [3, 6.75, 0],
];
/** Steps on the south walls, there only while their plate is weighed down: plate, x, and height above the tier. */
export const STEPS: [number, number, number][] = [
  [0, 0, 2.9], [0, 2.8, 4.45],
  [1, 0, 2.9], [2, 2.8, 4.45],
  [3, -2.8, 1.5], [4, 0, 3], [5, 2.8, 4.45],
];
const under = (tier: number): number => TIERS.slice(0, tier).reduce((y, t) => y + t[1], 1.2);
export const plates = PLATES.map(([tier, dx, dz]) => ({ x: at(8).x + dx, y: under(tier), z: at(8).z + dz }));
function glassSpire(): Ascent {
  const { x, z } = at(8);
  const solids = TIERS.map(([half], t) => box(8, t === TIERS.length - 1 ? 'gold' : 'glass', x, under(t + 1), z, half, half, under(t + 1), { slick: true }));
  const rests = TIERS.map(([half], t) => ({ x, y: under(t), z: z + half + 1.6 }));
  for (const [p, dx, up] of STEPS) {
    const tier = PLATES[p][0];
    solids.push(box(8, 'light', x + dx, under(tier) + up, z + TIERS[tier][0] + 1.1, 1.1, 1.1, 0.3, { slick: true, off: true }));
  }
  return { dim: 8, x, z, gate: { x, z: z + 19 }, solids, summit: { x, y: under(TIERS.length), z }, rests, winds: [] };
}

// ── 9D ─────────────────────────────────────────────────────────────────────
export const FALLS = { ...at(9), r: 24, top: 52 };
/** Rocks round a ring, 2 m thick: angle, top, radius. You stand on some and under others. */
const ROCKS: [number, number, number][] = [
  [0.4, 15, 5], [1.02, 9, 5], // up, along, and down
  [1.3, 23, 2.2], [1.64, 23, 1.5], [1.98, 23, 1.5], [2.34, 23, 2.2], [2.6, 17, 5], // hop from one underside to the next
  [2.9, 31, 2.6], [4.2, 25, 5], // under the ferry
  [5.22, 39, 4], [5.85, 33, 5], // out over the edge, and turn in mid-leap
];
/** Which rocks are islands to land and rest on, and which one is the ferry. */
const ISLES = [1, 6, 8, 10];
export const FERRY = 7;
/** The ferry swings between the second island and the third. */
export function ferryAt(t: number): { x: number; y: number; z: number } {
  const a = 3.42 - 0.54 * Math.cos(t * 0.7);
  return { x: at(9).x + Math.cos(a) * 13, y: ROCKS[FERRY][1], z: at(9).z + Math.sin(a) * 13 };
}
function upwardFalls(): Ascent {
  const { x, z } = at(9);
  const solids = ROCKS.map(([a, y, r], i) => drum(9, i === FERRY ? 'light' : i === ROCKS.length - 1 ? 'gold' : 'stone', x + Math.cos(a) * 13, y, z + Math.sin(a) * 13, r, 2, { slick: true }));
  const rests = [{ x: x + 14, y: 1.2, z: z + 6 }, ...ISLES.map((i) => ({ x: solids[i].x, y: solids[i].y1, z: solids[i].z }))];
  const top = rests.pop()!;
  return { dim: 9, x, z, gate: { x: x + 18, z: z + 7 }, solids, summit: top, rests, winds: [] };
}

// ── 10D ────────────────────────────────────────────────────────────────────
function lotusWell(): Ascent {
  const { x, z } = at(10),
    solids: Solid[] = [],
    winds: Ascent['winds'] = [],
    deck = SEA + 0.9;
  // lily pads out from the north shore
  for (let i = 0; i < 9; i++) solids.push(drum(10, 'leaf', x + Math.sin(i * 1.1) * 2.5, SEA + 0.35, z - 58 + i * 5.2, 2.3, 0.4));
  solids.push(drum(10, 'petal', x, deck, z, 14, 2.4));
  const rests = [{ x, y: deck, z: z - 11 }];
  let y = deck;
  // Three floors. The breath lifts the small; a wall with a mouse's door; then a step only the great can jump.
  for (let f = 0; f < 3; f++) {
    const s = f % 2 ? -1 : 1,
      up = y + 8;
    winds.push({ x: x - s * 10.6, z, r: 1.7, y0: y, y1: up + 1.6, small: true });
    solids.push(box(10, 'petal', x, up, z, 8.6, 4.4, 0.6, { slick: true }));
    solids.push(box(10, 'dark', x - s * 3, up + 4.4, z, 0.4, 4.4, 3.3, { slick: true })); // the wall: open for its lowest 1.1 m
    solids.push(box(10, 'dark', x - s * 3, up + 1.1, z - 2.6, 0.4, 1.8, 1.1, { slick: true }));
    solids.push(box(10, 'dark', x - s * 3, up + 1.1, z + 2.6, 0.4, 1.8, 1.1, { slick: true }));
    solids.push(box(10, 'petal', x + s * 6.4, up + 1.5, z, 2.2, 4.4, 1.5, { slick: true }));
    // the high step is where the next breath rises from: its lip reaches out past the floor
    y = up + 1.5;
    solids.push(box(10, 'petal', x + s * 10.6, y, z, 2.2, 2.6, 0.6, { slick: true }));
    rests.push({ x: x + s * 7, y, z });
  }
  const end = rests.pop()!;
  return { dim: 10, x, z, gate: { x, z: z - 64 }, solids, summit: end, rests, winds };
}

// ── 11D ────────────────────────────────────────────────────────────────────
export const PILLARS = 24;
export const pillarY = (i: number, t: number): number => 2 + i * 1.05 + (i % 8 && i < PILLARS - 1 ? 2.1 * Math.sin(t * 1.05 - i * 0.95) : 0);
function theBreath(): Ascent {
  const { x, z } = at(11),
    solids: Solid[] = [],
    rests = [];
  for (let i = 0; i < PILLARS; i++) {
    const a = i * 0.46,
      r = 14 - i * 0.28,
      last = i === PILLARS - 1;
    solids.push(drum(11, last ? 'gold' : 'light', x + Math.cos(a) * r, pillarY(i, 0), z + Math.sin(a) * r, last ? 2 : 1.7, 40, { slick: true, shared: i > BREATHER }));
    if (i % BREATHER === 0) rests.push({ x: x + Math.cos(a) * r, y: pillarY(i, 0), z: z + Math.sin(a) * r });
  }
  const top = solids[PILLARS - 1];
  return { dim: 11, x, z, gate: { x: x + 18, z }, solids, summit: { x: top.x, y: top.y1, z: top.z }, rests, winds: [] };
}

export const buildAscents = (): Ascent[] => [drumHill(), serpent(), paintedCliff(), hanuman(), threeSheets(), swellingTower(), wishTree(), foldedIsles(), glassSpire(), upwardFalls(), lotusWell(), theBreath()];
